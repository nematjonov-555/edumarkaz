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
const CONVERSATION_TTL_MS = 30 * 60 * 1000
const MAX_CONVERSATIONS = 200
const MAX_CONTEXT_MESSAGES = 10
const MAX_USER_MESSAGE_LENGTH = 1500
const MAX_REPLY_LENGTH = 3500
const CHAT_REPLY_COOLDOWN_MS = 1500
const GLOBAL_REPLY_WINDOW_MS = 60_000
const GLOBAL_REPLY_LIMIT = 12
const QUIET_REPLY_COOLDOWN_MS = 30 * 60 * 1000
const MAX_QUIET_REPLY_ENTRIES = 500

export const OWNER_TELEGRAM_TIME_ZONE = 'Asia/Tashkent'
export const OWNER_TELEGRAM_QUIET_REPLY = 'Kechirasiz, hozir bandman yoki uxlayapman. Iltimos, bezovta qilmang.'

const quietHourFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: OWNER_TELEGRAM_TIME_ZONE,
  hour: '2-digit',
  hourCycle: 'h23'
})

let activeConnection = null
let syncTimer = null
let syncInProgress = false
let nextConnectRetryAt = 0
const conversations = new Map()
const quietReplyTimes = new Map()
const inFlightChats = new Set()
const globalReplyTimes = []

export function isOwnerTelegramQuietTime(date = new Date()) {
  const parsed = date instanceof Date ? date : new Date(date)
  if (!Number.isFinite(parsed.getTime())) return false
  const hour = Number(quietHourFormatter.format(parsed))
  return hour >= 23 || hour < 8
}

function pruneConversations(now = Date.now()) {
  for (const [key, entry] of conversations) {
    if (!entry || now - entry.updatedAt > CONVERSATION_TTL_MS) conversations.delete(key)
  }
  while (conversations.size > MAX_CONVERSATIONS) {
    conversations.delete(conversations.keys().next().value)
  }
}

function pruneQuietReplyTimes(now = Date.now()) {
  for (const [key, repliedAt] of quietReplyTimes) {
    if (now - repliedAt > QUIET_REPLY_COOLDOWN_MS * 2) quietReplyTimes.delete(key)
  }
  while (quietReplyTimes.size > MAX_QUIET_REPLY_ENTRIES) {
    quietReplyTimes.delete(quietReplyTimes.keys().next().value)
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
  quietReplyTimes.clear()
  inFlightChats.clear()
  globalReplyTimes.length = 0
}

function isBotSender(sender) {
  return Boolean(sender?.bot || sender?.className === 'Bot')
}

async function clearOwnerSessionIfMatches(sessionPayload) {
  await mutateDatabase((db) => {
    if (!db.ownerTelegramAccount || db.ownerTelegramAccount.session !== sessionPayload) return
    db.ownerTelegramAccount = null
  })
}

async function handleTelegramActionError(error, connection) {
  if (isTelegramSessionError(error)) {
    await clearOwnerSessionIfMatches(connection.sessionPayload)
    void stopActiveConnection('session-invalid')
    return
  }
  const normalized = normalizeTelegramError(error)
  console.error('[Owner Telegram AI]', normalized.code || 'ERROR', normalized.message || '')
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
    const me = await client.getMe()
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

  const chatKey = String(senderId)
  const now = Date.now()
  if (inFlightChats.has(chatKey)) return

  if (isOwnerTelegramQuietTime(new Date(now))) {
    pruneQuietReplyTimes(now)
    const lastQuietReply = quietReplyTimes.get(chatKey) || 0
    if (now - lastQuietReply < QUIET_REPLY_COOLDOWN_MS) return
    inFlightChats.add(chatKey)
    try {
      const sender = await message.getSender().catch(() => null)
      if (isBotSender(sender)) return
      if (activeConnection !== connection || !connection.client?.connected) return
      await message.respond({ message: OWNER_TELEGRAM_QUIET_REPLY })
      quietReplyTimes.set(chatKey, Date.now())
      pruneQuietReplyTimes(Date.now())
    } catch (error) {
      await handleTelegramActionError(error, connection)
    } finally {
      inFlightChats.delete(chatKey)
    }
    return
  }

  pruneConversations(now)
  const entry = conversations.get(chatKey)
  if (!canReplyNow(chatKey, entry, now)) return
  if (!aiConfigured()) return

  inFlightChats.add(chatKey)
  try {
    const sender = await message.getSender().catch(() => null)
    if (isBotSender(sender)) return
    if (activeConnection !== connection || !connection.client?.connected) return

    const history = entry && now - entry.updatedAt <= CONVERSATION_TTL_MS
      ? entry.messages.slice(-MAX_CONTEXT_MESSAGES)
      : []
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
    await handleTelegramActionError(error, connection)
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

export async function sendOwnerTelegramMessage(text) {
  const connection = activeConnection
  if (!connection?.client || connection.client.disconnected) return false
  const message = String(text || '').trim()
  if (!message) return false
  await connection.client.sendMessage('me', { message: message.slice(0, 3500) })
  return true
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
