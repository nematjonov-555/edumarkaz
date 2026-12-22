import { NewMessage } from 'telegram/events/index.js'
import { mutateDatabase, readDatabase } from './db.js'
import { aiConfigured, replyToOwnerTelegram } from './ai-assistant.js'
import {
  createTelegramClient,
  decryptTelegramSecret,
  disconnectClient,
  isTelegramEncryptionConfigured,
  isTelegramSessionError,
  normalizeTelegramError
} from './telegram-account.js'

const SYNC_INTERVAL_MS = 15_000
const CONNECT_RETRY_DELAY_MS = 30_000
const RELATED_TTL_MS = 30 * 60 * 1000
const MAX_CONVERSATIONS = 200
const MAX_CONTEXT_MESSAGES = 10
const MAX_USER_MESSAGE_LENGTH = 1500
const MAX_REPLY_LENGTH = 3500
const CHAT_REPLY_COOLDOWN_MS = 1500
const GLOBAL_REPLY_WINDOW_MS = 60_000
const GLOBAL_REPLY_LIMIT = 12

const RELEVANCE_PATTERNS = [
  /\bedu[\s-]*nur\b/i,
  /\bedumarkaz\b/i,
  /duckdns\.org/i,
  /\b(?:crm|erp)\b/i,
  /\bmini[\s-]*app\b/i,
  /платформ/i,
  /\bplatforma\w*\b/i,
  /\b(?:sayt|saytimiz|saytingiz|saytni|saytda|saytga|saytlar|website|web[\s-]*sayt|site)\w*\b/i,
  /сайт/i,
  /учебн\w*\s+центр/i,
  /\bo'quv\s+markaz\w*\b/i,
  /\b(?:markaz|markazlar)\s+(?:panel\w*|uchun\s+dastur\w*|dastur\w*|boshqaruv\w*)\b/i,
  /\b(?:o'quvchi|ota-ona|o'qituvchi|owner|admin|boshqaruv)\s+panel\w*\b/i,
  /\b(?:student|teacher|parent|admin|owner)\s+(?:panel|portal)\b/i,
  /личн\w+\s+кабинет|панел\w*|кабинет\w*/i,
  /\b(?:tarif\w*|obuna\w*|subscription|тариф\w*|подписк\w*)\b/i,
  /\b(?:bepul\s+sinov|bepul\s+boshlash|bepul\s+ro'yxatdan|free\s+trial|bepul\s+tarif)\b/i,
  /\b(?:ro'yxatdan\s+o't\w*|регистрац\w*|sign[\s-]*up|register)\b/i,
  /\b(?:educoin|edu[\s-]*coin)\b/i,
  /\b(?:davomat|qarzdor\w*|oylik\s+to'lov|hisobot\w*|sertifikat\w*|lidlar|filial\w*|jonli\s+efir|uy\s+vazifa\w*|test\s+yarat\w*|telegram\s+bot)\b/i
]

let activeConnection = null
let syncTimer = null
let syncInProgress = false
let nextConnectRetryAt = 0
const conversations = new Map()
const inFlightChats = new Set()
const globalReplyTimes = []

function normalizeRelevanceText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[‘’ʻʼ`´]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

export function isOwnerTelegramMessageRelevant(text) {
  const normalized = normalizeRelevanceText(text)
  if (!normalized) return false
  return RELEVANCE_PATTERNS.some((pattern) => pattern.test(normalized))
}

function pruneConversations(now = Date.now()) {
  for (const [key, entry] of conversations) {
    if (!entry || now - entry.updatedAt > RELATED_TTL_MS) conversations.delete(key)
  }
  while (conversations.size > MAX_CONVERSATIONS) {
    conversations.delete(conversations.keys().next().value)
  }
}

function pruneGlobalReplyTimes(now = Date.now()) {
  while (globalReplyTimes.length && now - globalReplyTimes[0] > GLOBAL_REPLY_WINDOW_MS) {
    globalReplyTimes.shift()
  }
}

function canReplyNow(chatKey, entry, now = Date.now()) {
  if (entry?.lastReplyAt && now - entry.lastReplyAt < CHAT_REPLY_COOLDOWN_MS) return false
  pruneGlobalReplyTimes(now)
  return globalReplyTimes.length < GLOBAL_REPLY_LIMIT
}

function clearConversationState() {
  conversations.clear()
  inFlightChats.clear()
  globalReplyTimes.length = 0
}

async function clearOwnerSessionIfMatches(sessionPayload) {
  await mutateDatabase((db) => {
    if (!db.ownerTelegramAccount || db.ownerTelegramAccount.session !== sessionPayload) return
    db.ownerTelegramAccount = null
  })
}

async function connectOwnerTelegramClient(account) {
  if (!isTelegramEncryptionConfigured()) throw new Error('TELEGRAM_SECRET_MISSING')
  const apiId = Number(account.apiId)
  const apiHash = decryptTelegramSecret(account.apiHash)
  const session = decryptTelegramSecret(account.session)
  if (!Number.isInteger(apiId) || !apiHash || !session) throw new Error('TELEGRAM_SESSION_INVALID')
  const client = createTelegramClient(apiId, String(apiHash), String(session))
  try {
    await client.connect()
    let me = null
    try {
      me = await client.getMe()
    } catch (error) {
      throw error
    }
    return { client, me }
  } catch (error) {
    await disconnectClient(client)
    throw error
  }
}

async function handleOwnerTelegramMessage(event, connection) {
  const message = event?.message
  if (!message || message.out || !message.isPrivate) return
  if (message.post || message.action) return
  const senderId = message.senderId
  if (senderId === undefined || senderId === null) return
  if (connection.meId && String(senderId) === String(connection.meId)) return
  const messageTime = Number(message.date) * 1000
  if (Number.isFinite(messageTime) && messageTime > 0 && messageTime < connection.connectedAt - 60_000) return
  const text = String(message.message || '').trim()
  if (!text) return

  const now = Date.now()
  pruneConversations(now)
  const chatKey = String(senderId)
  const entry = conversations.get(chatKey)
  const activeRelated = Boolean(entry && now - entry.updatedAt <= RELATED_TTL_MS)
  if (!isOwnerTelegramMessageRelevant(text) && !activeRelated) return
  if (inFlightChats.has(chatKey) || !canReplyNow(chatKey, entry, now)) return
  if (!aiConfigured()) return

  inFlightChats.add(chatKey)
  try {
    const sender = await message.getSender().catch(() => null)
    if (sender?.bot || sender?.className === 'Bot') return
    if (activeConnection !== connection || !connection.client?.connected) return

    const history = activeRelated ? entry.messages.slice(-MAX_CONTEXT_MESSAGES) : []
    const userMessage = { role: 'user', content: text.slice(0, MAX_USER_MESSAGE_LENGTH) }
    const reply = await replyToOwnerTelegram({ messages: [...history, userMessage] })
    if (!reply) return
    if (activeConnection !== connection || !connection.client?.connected) return

    await message.respond({ message: reply.slice(0, MAX_REPLY_LENGTH) })
    const repliedAt = Date.now()
    const nextMessages = [
      ...history,
      userMessage,
      { role: 'assistant', content: reply.slice(0, MAX_USER_MESSAGE_LENGTH) }
    ].slice(-MAX_CONTEXT_MESSAGES)
    conversations.delete(chatKey)
    conversations.set(chatKey, { messages: nextMessages, updatedAt: repliedAt, lastReplyAt: repliedAt })
    globalReplyTimes.push(repliedAt)
    pruneConversations(repliedAt)
  } catch (error) {
    if (isTelegramSessionError(error)) {
      await clearOwnerSessionIfMatches(connection.sessionPayload)
      void stopActiveConnection('session-invalid')
      return
    }
    const normalized = normalizeTelegramError(error)
    console.error('[Owner Telegram AI]', normalized.code || 'ERROR', normalized.message || '')
  } finally {
    inFlightChats.delete(chatKey)
  }
}

async function stopActiveConnection(reason = '') {
  const connection = activeConnection
  if (!connection) return
  activeConnection = null
  clearConversationState()
  await disconnectClient(connection.client)
}

export async function stopOwnerTelegramAssistant(reason = 'stopped') {
  await stopActiveConnection(reason)
}

export async function syncOwnerTelegramAssistant() {
  if (syncInProgress) return
  syncInProgress = true
  try {
    const db = await readDatabase()
    const account = db.ownerTelegramAccount
    const usable = account?.connected && account.session && account.apiHash
    if (!usable) {
      await stopActiveConnection('disconnected')
      return
    }
    if (!aiConfigured()) {
      await stopActiveConnection('ai-not-configured')
      return
    }
    const fingerprint = `${account.session}|${account.apiId}|${account.connectedAt || ''}`
    if (activeConnection?.fingerprint === fingerprint && activeConnection.client && !activeConnection.client.disconnected) return
    await stopActiveConnection('refresh')
    const now = Date.now()
    if (now < nextConnectRetryAt) return
    try {
      const { client, me } = await connectOwnerTelegramClient(account)
      const connection = {
        fingerprint,
        sessionPayload: account.session,
        meId: String(me?.id || account.telegramUserId || ''),
        client,
        connectedAt: Date.now()
      }
      client.addEventHandler(
        (event) => handleOwnerTelegramMessage(event, connection),
        new NewMessage({ incoming: true })
      )
      activeConnection = connection
      nextConnectRetryAt = 0
      console.log('[Owner Telegram AI] listener started')
    } catch (error) {
      const normalized = normalizeTelegramError(error)
      console.error('[Owner Telegram AI] connect failed', normalized.code || 'ERROR')
      nextConnectRetryAt = Date.now() + CONNECT_RETRY_DELAY_MS
      if (isTelegramSessionError(error)) await clearOwnerSessionIfMatches(account.session)
    }
  } catch (error) {
    console.error('[Owner Telegram AI] sync failed', error?.message || '')
  } finally {
    syncInProgress = false
  }
}

export async function refreshOwnerTelegramAssistant() {
  nextConnectRetryAt = 0
  await syncOwnerTelegramAssistant()
}

export function startOwnerTelegramAssistant() {
  if (syncTimer) return
  void syncOwnerTelegramAssistant()
  syncTimer = setInterval(() => {
    void syncOwnerTelegramAssistant()
  }, SYNC_INTERVAL_MS)
  syncTimer.unref?.()
}
