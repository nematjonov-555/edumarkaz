import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { returnBigInt } from 'telegram/Helpers.js'
import { Api, TelegramClient } from 'telegram'
import { CustomFile } from 'telegram/client/uploads.js'
import { StringSession } from 'telegram/sessions/index.js'
import { computeCheck } from 'telegram/Password.js'
import { Logger, LogLevel } from 'telegram/extensions/Logger.js'
import { mutateDatabase, readDatabase } from './db.js'
import { cleanString, logActivity } from './utils.js'
import { debtReminderText, monthlyDebtors } from './payment-reminders.js'

const SITE_LOGO_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'edunur-app-icon-512.png')

const LOGIN_PENDING_TTL_MS = 15 * 60 * 1000
const DEFAULT_SEND_DELAY_MS = 1200
const COMPANY_LOCK_TTL_MS = 10 * 60 * 1000

const companyLocks = new Map()
const activeGroupDispatches = new Map()
const queuedGroupDispatches = new Set()
const activeDebtReminderDispatches = new Map()

const ERROR_MESSAGES = {
  PHONE_CODE_INVALID: "Telegram tasdiqlash kodi noto'g'ri.",
  PHONE_CODE_EXPIRED: "Tasdiqlash kodi muddati tugadi. Yangi kod so'rang.",
  PHONE_CODE_EMPTY: "Telegram tasdiqlash kodini kiriting.",
  PASSWORD_HASH_INVALID: "Ikki bosqichli parol noto'g'ri.",
  PASSWORD_EMPTY: "Ikki bosqichli parolni kiriting.",
  SESSION_PASSWORD_NEEDED: "Bu akkauntda ikki bosqichli parol yoqilgan.",
  PHONE_NUMBER_INVALID: "Telefon raqamini xalqaro formatda kiriting.",
  PHONE_NUMBER_BANNED: "Bu telefon raqami Telegram tomonidan bloklangan.",
  PHONE_PASSWORD_FLOOD: "Telegram parolni tekshirishni vaqtincha chekladi. Birozdan so'ng urinib ko'ring.",
  API_ID_INVALID: "API ID yoki API Hash noto'g'ri.",
  API_ID_PUBLISHED_FLOOD: "Bu API ID boshqa joylarda ko'p ishlatilgan. my.telegram.org da yangi ilova yarating.",
  API_ID_RETRY_FLOOD: "API ID vaqtincha cheklandi. Birozdan so'ng qayta urinib ko'ring.",
  AUTH_KEY_UNREGISTERED: "Telegram sessiyasi yaroqsiz yoki bekor qilingan. Akkauntni qaytadan ulang.",
  AUTH_KEY_INVALID: "Telegram sessiyasi yaroqsiz. Akkauntni qaytadan ulang.",
  SESSION_REVOKED: "Telegram sessiyasi bekor qilingan. Akkauntni qaytadan ulang.",
  SESSION_EXPIRED: "Telegram sessiyasi muddati tugagan. Akkauntni qaytadan ulang.",
  USER_DEACTIVATED: "Telegram akkaunti o'chirilgan yoki bloklangan.",
  USER_DEACTIVATED_BAN: "Telegram akkaunti bloklangan.",
  USER_PRIVACY_RESTRICTED: "Telegram maxfiylik sozlamalari bu amalga ruxsat bermaydi.",
  USER_NOT_MUTUAL_CONTACT: "Telegram bu foydalanuvchini telefon orqali topishga ruxsat bermadi.",
  USER_RESTRICTED: "Telegram akkauntingiz shikoyat (spamreport) sababli cheklangan va guruh/kanal yarata olmaydi. Telegram ilovasida @SpamBot orqali cheklovni olib tashlang yoki boshqa akkaunt ulang. Muqobil: guruhni qo'lda ochib, havolasini guruh sozlamalarida kiriting.",
  CHANNELS_TOO_MUCH: "Telegram akkaunti juda ko'p kanal va guruhga a'zo bo'lgan yoki limitga yetgan. Keraksiz guruhlarni tark eting yoki boshqa akkaunt ulang.",
  CHAT_TITLE_EMPTY: "Telegram guruhi nomi bo'sh bo'lishi mumkin emas.",
  CHAT_ABOUT_TOO_LONG: "Telegram guruhi tavsifi juda uzun.",
  CHAT_ADMIN_REQUIRED: "Ulangan Telegram akkaunti bu guruhda administrator bo'lishi kerak.",
  CHAT_WRITE_FORBIDDEN: "Bu Telegram guruhida yozish taqiqlangan.",
  CHANNEL_PRIVATE: "Telegram guruhi yopiq yoki akkaunt unga a'zo emas.",
  CHANNEL_INVALID: "Telegram guruhi topilmadi yoki akkaunt unga a'zo emas.",
  PEER_ID_INVALID: "Telegram guruhi topilmadi.",
  CHAT_ID_INVALID: "Telegram guruhi topilmadi.",
  USER_BANNED_IN_CHANNEL: "Akkaunt bu Telegram guruhida bloklangan.",
  USER_CHANNELS_TOO_MUCH: "Bu Telegram akkaunti juda ko'p kanal va guruhga a'zo bo'lgan.",
  CHAT_TOO_BIG: "Telegram guruhi juda katta.",
  CHAT_OCCUPY_PRIVACY: "Telegram maxfiylik sozlamalari guruhga qo'shilishga ruxsat bermadi.",
  INVITE_HASH_INVALID: "Telegram taklif havolasi yaroqsiz.",
  INVITE_HASH_EXPIRED: "Telegram taklif havolasi muddati tugagan.",
  AUTH_RESTART: "Telegram ulanishni qaytadan boshlashni so‘radi. Yana kod yuborishni urinib ko‘ring.",
  PHONE_NUMBER_FLOOD: "Bu raqamga kod yuborish vaqtincha cheklandi. Birozdan so‘ng qayta urinib ko‘ring.",
  PEER_FLOOD: "Telegram akkauntni vaqtincha chekladi. Birozdan so‘ng qayta urinib ko‘ring.",
  SEND_CODE_UNAVAILABLE: "Telegram hozir bu raqamga kod yubora olmaydi. Birozdan so‘ng qayta urinib ko‘ring.",
  AUTH_KEY_DUPLICATED: "Telegram sessiyasi ziddiyatli. Akkauntni qaytadan ulashga urinib ko‘ring."
}

const SESSION_ERROR_CODES = new Set([
  'AUTH_KEY_UNREGISTERED',
  'AUTH_KEY_INVALID',
  'SESSION_REVOKED',
  'SESSION_EXPIRED',
  'USER_DEACTIVATED',
  'USER_DEACTIVATED_BAN',
  'AUTH_KEY_DUPLICATED'
])

const RATE_LIMIT_CODES = new Set([
  'PHONE_NUMBER_FLOOD',
  'PEER_FLOOD',
  'PHONE_PASSWORD_FLOOD'
])

const FORBIDDEN_CODES = new Set([
  'USER_RESTRICTED'
])

const MISSING_GROUP_CODES = new Set([
  'CHANNEL_PRIVATE',
  'CHANNEL_INVALID',
  'PEER_ID_INVALID',
  'CHAT_ID_INVALID'
])

const AUTH_SETUP_CODES = new Set([
  'API_ID_INVALID',
  'API_ID_PUBLISHED_FLOOD',
  'API_ID_RETRY_FLOOD',
  'PHONE_PASSWORD_FLOOD'
])

function safeError(message, status = 400, code = '') {
  const error = new Error(message)
  error.status = status
  error.safeForClient = true
  if (code) error.code = code
  return error
}

export function rawTelegramCode(error) {
  if (!error) return ''
  const direct = String(error.errorMessage || '').trim()
  if (direct) return direct
  const message = String(error.message || '')
  const match = message.match(/\b(?:FLOOD_(?:PREMIUM_)?WAIT_\d+|(?:PHONE|PASSWORD|SESSION|AUTH|API|USER|CHAT|PEER|CHANNEL|USERNAME|CONTACT|INVITE)_[A-Z0-9_]+)\b/)
  return match?.[0] || ''
}

export function isPasswordNeededError(error) {
  const code = rawTelegramCode(error)
  return code === 'SESSION_PASSWORD_NEEDED' || /SESSION_PASSWORD_NEEDED/.test(String(error?.message || ''))
}

function isAlreadyParticipantError(error) {
  const code = rawTelegramCode(error)
  return code === 'USER_ALREADY_PARTICIPANT' || /USER_ALREADY_PARTICIPANT/.test(String(error?.message || ''))
}

function isMissingTelegramGroupError(error) {
  return MISSING_GROUP_CODES.has(rawTelegramCode(error))
}

export function isTelegramSessionError(error) {
  const code = rawTelegramCode(error)
  if (SESSION_ERROR_CODES.has(code)) return true
  return /AUTH_KEY_UNREGISTERED|AUTH_KEY_INVALID|SESSION_REVOKED|SESSION_EXPIRED|USER_DEACTIVATED/.test(String(error?.message || ''))
}

export function normalizeTelegramError(error) {
  if (error?.safeForClient) {
    return {
      message: error.message,
      status: error.status || 400,
      code: error.code || '',
      seconds: null
    }
  }
  const code = rawTelegramCode(error)
  const text = `${code} ${String(error?.message || '')}`.trim()
  const floodMatch = text.match(/FLOOD_(?:PREMIUM_)?WAIT_(\d+)/)
  const seconds = floodMatch
    ? Number(floodMatch[1])
    : Number.isFinite(Number(error?.seconds)) && Number(error?.seconds) > 0
      ? Number(error.seconds)
      : null
  if (floodMatch || /FLOOD_WAIT/.test(code) || seconds) {
    return {
      message: seconds
        ? `Telegram vaqtincha cheklov qo'ydi. ${seconds} soniyadan so'ng qayta urinib ko'ring.`
        : "Telegram vaqtincha cheklov qo'ydi. Birozdan so'ng qayta urinib ko'ring.",
      status: 429,
      code: code || 'FLOOD_WAIT',
      seconds
    }
  }
  if (code && ERROR_MESSAGES[code]) {
    return {
      message: ERROR_MESSAGES[code],
      status: AUTH_SETUP_CODES.has(code) ? 409 : RATE_LIMIT_CODES.has(code) ? 429 : FORBIDDEN_CODES.has(code) ? 403 : 400,
      code,
      seconds: null
    }
  }
  if (/Cannot find any entity|No user has|PHONE_NOT_OCCUPIED|USERNAME_NOT_OCCUPIED/i.test(text)) {
    return {
      message: "Bu telefon raqami bo'yicha Telegram foydalanuvchisi topilmadi. Raqam to'g'riligini va Telegramda ro'yxatdan o'tganligini tekshiring.",
      status: 400,
      code: 'TELEGRAM_USER_NOT_FOUND',
      seconds: null
    }
  }
  if (/could not connect|Connection closed|Cannot send requests while disconnected|not connected|CONNECTION_NOT_INITED|Maximum reconnection|Request was unsuccessful|TimedOut|Timed out|timeout|ECONN|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|EPIPE|ECONNRESET|socket hang up|socket|WebSocket|network/i.test(text)) {
    return {
      message: "Telegram serveriga ulanib bo'lmadi. Internet aloqasini tekshirib, qayta urinib ko'ring.",
      status: 502,
      code: 'TELEGRAM_CONNECTION_ERROR',
      seconds: null
    }
  }
  console.error('[EduNur Telegram]', code || error?.constructor?.name || error?.name || 'UNKNOWN', cleanString(error?.message, 300))
  return {
    message: "Telegram bilan aloqa xatosi yuz berdi. Birozdan so'ng qayta urinib ko'ring.",
    status: 502,
    code: code || 'TELEGRAM_ERROR',
    seconds: null
  }
}

export function telegramError(error) {
  const normalized = normalizeTelegramError(error)
  return safeError(normalized.message, normalized.status, normalized.code)
}

export function assertTelegramEncryptionReady() {
  telegramEncryptionKey()
}

function telegramEncryptionKey() {
  const secret = String(process.env.TELEGRAM_ACCOUNT_SECRET || process.env.PASSWORD_RESET_SECRET || '')
  if (secret.length < 16) {
    throw safeError(
      "Telegram akkauntini xavfsiz saqlash uchun serverda TELEGRAM_ACCOUNT_SECRET yoki PASSWORD_RESET_SECRET sozlanishi kerak.",
      503,
      'TELEGRAM_SECRET_MISSING'
    )
  }
  return crypto.createHash('sha256').update(secret).digest()
}

export function encryptTelegramSecret(value) {
  const key = telegramEncryptionKey()
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return ['v1', iv.toString('base64'), tag.toString('base64'), encrypted.toString('base64')].join(':')
}

export function decryptTelegramSecret(payload) {
  const key = telegramEncryptionKey()
  try {
    const [version, ivEncoded, tagEncoded, dataEncoded] = String(payload || '').split(':')
    if (version !== 'v1' || !ivEncoded || !tagEncoded || !dataEncoded) throw new Error('invalid-secret-format')
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivEncoded, 'base64'))
    decipher.setAuthTag(Buffer.from(tagEncoded, 'base64'))
    const decrypted = Buffer.concat([decipher.update(Buffer.from(dataEncoded, 'base64')), decipher.final()])
    return JSON.parse(decrypted.toString('utf8'))
  } catch {
    throw safeError(
      "Saqlangan Telegram ma'lumotini o'qib bo'lmadi. Akkauntni qaytadan ulang.",
      409,
      'TELEGRAM_SECRET_INVALID'
    )
  }
}

export function normalizeTelegramPhone(value) {
  const digits = String(value ?? '').replace(/\D/g, '')
  if (digits.length < 9 || digits.length > 15) return ''
  return `+${digits}`
}

export function telegramPhoneProblem(value) {
  if (!String(value ?? '').trim()) return 'Telegram telefon raqamini kiriting.'
  const digits = String(value ?? '').replace(/\D/g, '')
  if (digits.length < 9 || digits.length > 15) {
    return "Telefon raqamini xalqaro formatda kiriting. Masalan: +998 90 123 45 67."
  }
  return ''
}

function maskTelegramPhone(value) {
  const digits = String(value ?? '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.length <= 4) return `+${digits}`
  return `+${digits.slice(0, 3)} *** ** ${digits.slice(-2)}`
}

export function telegramTeacherContact(fullName) {
  const lastName = cleanString(fullName, 64).replace(/\s+/g, ' ')
  return {
    firstName: 'EduNur',
    lastName: lastName || "O'qituvchi"
  }
}

export function telegramGroupTitle(group) {
  const name = cleanString(group?.name, 80).replace(/\s+/g, ' ') || 'Guruh'
  const days = Array.isArray(group?.days) ? group.days.filter(Boolean).join('/') : ''
  const time = cleanString(group?.time, 40).replace(/\s+/g, ' ')
  const schedule = [days, time].filter(Boolean).join(' ')
  return `${name}${schedule ? ` — ${schedule}` : ''}`.slice(0, 128).trim()
}

export function telegramGroupLinkMessage(group, link) {
  const name = cleanString(group?.name, 100).replace(/\s+/g, ' ') || 'Guruh'
  const days = Array.isArray(group?.days) ? group.days.filter(Boolean).join('/') : ''
  const time = cleanString(group?.time, 40).replace(/\s+/g, ' ')
  const schedule = [days, time].filter(Boolean).join(' ')
  const lines = [
    'Assalomu alaykum!',
    `"${name}" guruhining Telegram havolasi:`,
    String(link || ''),
    ...(schedule ? [`Dars vaqti: ${schedule}`] : []),
    'EduNur o‘quv markazi'
  ]
  return lines.join('\n')
}

function telegramUserIdsForStudent(student) {
  const ids = Array.isArray(student?.groupIds) ? student.groupIds : [student?.groupId]
  return [...new Set(ids.filter(Boolean))]
}

export function telegramGroupSummary(group, students = []) {
  const sync = group?.telegramSync || {}
  const link = cleanString(group?.telegramGroupLink, 200)
  const delivery = group?.telegramLinkDelivery?.link === link ? group.telegramLinkDelivery : null
  const sent = new Set(delivery?.sentStudentIds || [])
  const activeStudents = (students || []).filter((student) =>
    student && !student.deletedAt && student.status === 'faol' && telegramUserIdsForStudent(student).includes(group.id)
  )
  const pending = activeStudents.filter((student) => !sent.has(student.id))
  const pendingIds = new Set(pending.map((student) => student.id))
  const failures = (delivery?.failures || []).filter((failure) => pendingIds.has(failure.studentId))
  const status = sync.status || (link ? 'manual' : 'idle')
  return {
    status,
    linkSource: sync.linkSource || (link ? 'manual' : ''),
    teacherStatus: sync.teacherStatus || '',
    error: sync.error || '',
    teacherError: sync.teacherError || '',
    lastAttemptAt: sync.lastAttemptAt || '',
    link,
    studentCount: activeStudents.length,
    sentCount: activeStudents.length - pending.length,
    pendingCount: pending.length,
    failedCount: failures.length,
    failures: failures.slice(-5),
    photoError: sync.photoError || '',
    studentInvite: sync.studentInvite || null,
    lastError: delivery?.lastError || '',
    lastDeliveryAt: delivery?.lastCompletedAt || delivery?.lastAttemptAt || ''
  }
}

function pendingExpired(pending) {
  const created = new Date(pending?.createdAt || 0).getTime()
  return !Number.isFinite(created) || Date.now() - created > LOGIN_PENDING_TTL_MS
}

export function publicTelegramAccount(company) {
  const account = company?.telegramAccount
  const serverCredentials = isTelegramServerCredentialsConfigured()
  const encryptionReady = isTelegramEncryptionConfigured()
  if (!account?.connected) {
    const pending = account?.pending && !pendingExpired(account.pending)
      ? {
          phone: account.pending.phoneMasked || '',
          requiresPassword: Boolean(account.pending.requiresPassword),
          createdAt: account.pending.createdAt || ''
        }
      : null
    return {
      connected: false,
      encryptionReady,
      serverCredentials,
      pending
    }
  }
  const phone = String(account.phone || '')
  return {
    connected: true,
    encryptionReady,
    serverCredentials,
    phone,
    phoneMasked: maskTelegramPhone(phone),
    displayName: String(account.displayName || phone),
    username: String(account.username || ''),
    telegramUserId: String(account.telegramUserId || ''),
    connectedAt: account.connectedAt || '',
    connectedBy: account.connectedBy || '',
    connectedByName: account.connectedByName || '',
    pending: null
  }
}

export function isTelegramEncryptionConfigured() {
  const secret = String(process.env.TELEGRAM_ACCOUNT_SECRET || process.env.PASSWORD_RESET_SECRET || '')
  return secret.length >= 16
}

export function isTelegramServerCredentialsConfigured() {
  const apiId = Number(process.env.TELEGRAM_API_ID)
  const apiHash = String(process.env.TELEGRAM_API_HASH || '').trim()
  return Number.isInteger(apiId) && apiId > 0 && /^[a-fA-F0-9]{32}$/.test(apiHash)
}

export function resolveApiCredentials(inputApiId, inputApiHash) {
  const hasInput = inputApiId !== undefined && inputApiId !== null && String(inputApiId).trim() !== ''
    || inputApiHash !== undefined && inputApiHash !== null && String(inputApiHash).trim() !== ''
  const rawId = hasInput ? inputApiId : process.env.TELEGRAM_API_ID
  const rawHash = hasInput ? inputApiHash : process.env.TELEGRAM_API_HASH
  if ((rawId === undefined || rawId === null || String(rawId).trim() === '') ||
      (rawHash === undefined || rawHash === null || String(rawHash).trim() === '')) {
    throw safeError('API ID va API Hash ikkalasi kerak.', 400, 'TELEGRAM_API_CREDENTIALS_REQUIRED')
  }
  const apiId = Number(rawId)
  const apiHash = String(rawHash).trim().toLowerCase()
  if (!Number.isInteger(apiId) || apiId <= 0 || apiId > 2147483647) {
    throw safeError("API ID noto'g'ri. my.telegram.org dagi ilova API ID raqamini kiriting.", 400, 'TELEGRAM_API_ID_INVALID')
  }
  if (!/^[0-9a-f]{32}$/.test(apiHash)) {
    throw safeError('API Hash 32 ta harf va raqamdan iborat bo‘lishi kerak.', 400, 'TELEGRAM_API_HASH_INVALID')
  }
  return { apiId, apiHash }
}

export function createTelegramClient(apiId, apiHash, session = '') {
  const client = new TelegramClient(new StringSession(session), apiId, apiHash, {
    connectionRetries: 2,
    requestRetries: 5,
    floodSleepThreshold: 0,
    baseLogger: new Logger(LogLevel.NONE),
    deviceModel: 'EduNur',
    systemVersion: '1.0',
    appVersion: '1.0'
  })
  client.setLogLevel(LogLevel.NONE)
  return client
}

export async function disconnectClient(client) {
  if (!client) return
  try {
    await client.disconnect()
  } catch {
    /* ignore */
  }
}

function withTelegramLock(companyId, task) {
  const key = String(companyId)
  const previous = companyLocks.get(key) || Promise.resolve()
  const run = previous.catch(() => undefined).then(task)
  let settled
  const timer = setTimeout(() => {
    if (companyLocks.get(key) === settled) companyLocks.delete(key)
  }, COMPANY_LOCK_TTL_MS)
  timer.unref?.()
  settled = run.then(() => undefined, () => undefined).then(() => {
    clearTimeout(timer)
    if (companyLocks.get(key) === settled) companyLocks.delete(key)
  })
  companyLocks.set(key, settled)
  return run
}

function findCompany(db, companyId) {
  return db.companies.find((company) => company.id === companyId && !company.deletedAt)
}

function findGroup(db, companyId, groupId) {
  return db.groups.find((group) => group.id === groupId && group.companyId === companyId && !group.deletedAt)
}

function mappingForCompany(company, groupId, accountUserId) {
  const mapping = company?.telegramChats?.[groupId]
  if (!mapping || !mapping.chatId || mapping.accessHash === undefined || mapping.accessHash === null) return null
  if (String(mapping.accountUserId || '') !== String(accountUserId || '')) return null
  return mapping
}

function channelInputFromMapping(mapping) {
  return new Api.InputChannel({
    channelId: returnBigInt(String(mapping.chatId)),
    accessHash: returnBigInt(String(mapping.accessHash))
  })
}

function peerChannelFromMapping(mapping) {
  return new Api.InputPeerChannel({
    channelId: returnBigInt(String(mapping.chatId)),
    accessHash: returnBigInt(String(mapping.accessHash))
  })
}

function teacherAdminRights() {
  return new Api.ChatAdminRights({
    changeInfo: true,
    postMessages: true,
    editMessages: true,
    deleteMessages: true,
    banUsers: true,
    inviteUsers: true,
    pinMessages: true,
    addAdmins: true,
    anonymous: false,
    manageCall: true
  })
}

function telegramSendDelay() {
  const raw = process.env.TELEGRAM_ACCOUNT_SEND_DELAY_MS
  if (raw === undefined || raw === '') return DEFAULT_SEND_DELAY_MS
  const number = Number(raw)
  if (!Number.isFinite(number)) return DEFAULT_SEND_DELAY_MS
  return Math.min(Math.max(0, number), 10000)
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function invalidateTelegramAccount(companyId, expectedSession = null) {
  await mutateDatabase((db) => {
    const target = findCompany(db, companyId)
    if (!target?.telegramAccount?.connected) return
    if (expectedSession && target.telegramAccount.session !== expectedSession) return
    target.telegramAccount = null
    target.telegramChats = {}
  })
}

async function clearStoredTelegramAccount(companyId, expectedSession = null) {
  return invalidateTelegramAccount(companyId, expectedSession)
}

async function connectStoredTelegramClient(companyId) {
  const db = await readDatabase()
  const company = findCompany(db, companyId)
  if (!company) throw safeError('Markaz topilmadi.', 404, 'COMPANY_NOT_FOUND')
  const account = company.telegramAccount
  if (!account?.connected || !account.session || !account.apiHash) {
    throw safeError("Telegram administrator akkaunti ulanmagan. Sozlamalar bo'limida akkauntni ulang.", 400, 'TELEGRAM_ACCOUNT_NOT_CONNECTED')
  }
  assertTelegramEncryptionReady()
  let apiId
  let apiHash
  let session
  try {
    apiId = Number(account.apiId)
    apiHash = decryptTelegramSecret(account.apiHash)
    session = decryptTelegramSecret(account.session)
  } catch (error) {
    if (error?.safeForClient) throw error
    throw safeError("Telegram akkaunt ma'lumotlarini o'qib bo'lmadi. Akkauntni qaytadan ulang.", 409, 'TELEGRAM_SECRET_INVALID')
  }
  if (!Number.isInteger(apiId) || !apiHash || !session) {
    await clearStoredTelegramAccount(companyId, account.session)
    throw safeError("Telegram akkaunt ma'lumotlari yaroqsiz. Akkauntni qaytadan ulang.", 409, 'TELEGRAM_SESSION_INVALID')
  }
  const client = createTelegramClient(apiId, String(apiHash), String(session))
  try {
    await client.connect()
  } catch (error) {
    await disconnectClient(client)
    if (isTelegramSessionError(error)) await clearStoredTelegramAccount(companyId, account.session)
    throw telegramError(error)
  }
  return { client, company, account, db }
}

async function resolveTelegramUserByPhone(client, phone) {
  const resolved = await client.invoke(new Api.contacts.ResolvePhone({ phone }))
  const users = Array.isArray(resolved?.users) ? resolved.users : []
  const user = users.find((entry) => entry?.className === 'User' && entry?.id != null && entry?.accessHash != null) ||
    users.find((entry) => entry?.id != null && entry?.accessHash != null)
  if (!user) {
    throw safeError("Bu telefon raqami bo'yicha Telegram foydalanuvchisi topilmadi.", 400, 'TELEGRAM_USER_NOT_FOUND')
  }
  return new Api.InputUser({ userId: user.id, accessHash: user.accessHash })
}

export async function checkTelegramPassword(client, password) {
  if (!String(password || '')) {
    throw safeError('Ikki bosqichli parolni kiriting.', 400, 'TELEGRAM_PASSWORD_REQUIRED')
  }
  const passwordInfo = await client.invoke(new Api.account.GetPassword())
  const srpCheck = await computeCheck(passwordInfo, String(password))
  const authorization = await client.invoke(new Api.auth.CheckPassword({ password: srpCheck }))
  return authorization?.user || null
}

async function updatePendingTelegramLogin(companyId, pendingData, requiresPassword) {
  await mutateDatabase((db) => {
    const target = findCompany(db, companyId)
    const pending = target?.telegramAccount?.pending
    if (!pending) {
      throw safeError("Telegram ulanish sessiyasi topilmadi. Yangi kod so'rang.", 409, 'TELEGRAM_PENDING_MISSING')
    }
    pending.data = encryptTelegramSecret(pendingData)
    pending.requiresPassword = Boolean(requiresPassword)
    pending.updatedAt = new Date().toISOString()
  })
}

async function loadTelegramStatus(companyId) {
  const db = await readDatabase()
  return publicTelegramAccount(findCompany(db, companyId))
}

export async function requestTelegramLoginCode(companyId, { apiId: inputApiId, apiHash: inputApiHash, phone: inputPhone } = {}) {
  assertTelegramEncryptionReady()
  const phoneIssue = telegramPhoneProblem(inputPhone)
  if (phoneIssue) throw safeError(phoneIssue, 400, 'TELEGRAM_PHONE_INVALID')
  const phone = normalizeTelegramPhone(inputPhone)
  const credentials = resolveApiCredentials(inputApiId, inputApiHash)
  const db = await readDatabase()
  const company = findCompany(db, companyId)
  if (!company) throw safeError('Markaz topilmadi.', 404, 'COMPANY_NOT_FOUND')
  if (company.telegramAccount?.connected) {
    throw safeError("Avval ulangan Telegram akkauntni uzing, keyin boshqa akkauntni ulang.", 409, 'TELEGRAM_ACCOUNT_ALREADY_CONNECTED')
  }
  const client = createTelegramClient(credentials.apiId, credentials.apiHash)
  try {
    await client.connect()
    const sent = await client.sendCode({ apiId: credentials.apiId, apiHash: credentials.apiHash }, phone, false)
    const phoneCodeHash = String(sent?.phoneCodeHash || '')
    if (!phoneCodeHash) throw safeError("Telegram tasdiqlash kodini yuborib bo‘lmadi. Qayta urinib ko‘ring.", 502, 'TELEGRAM_CODE_HASH_MISSING')
    const session = client.session.save()
    if (!session) throw safeError("Telegram sessiyasini saqlab bo‘lmadi. Qayta urinib ko‘ring.", 500, 'TELEGRAM_SESSION_MISSING')
    const pendingData = {
      apiId: credentials.apiId,
      apiHash: credentials.apiHash,
      phone,
      phoneCodeHash,
      session
    }
    const pending = {
      data: encryptTelegramSecret(pendingData),
      phoneMasked: maskTelegramPhone(phone),
      requiresPassword: false,
      createdAt: new Date().toISOString()
    }
    await mutateDatabase((targetDb) => {
      const target = findCompany(targetDb, companyId)
      if (!target) throw safeError('Markaz topilmadi.', 404, 'COMPANY_NOT_FOUND')
      if (target.telegramAccount?.connected) {
        throw safeError("Avval ulangan Telegram akkauntni uzing, keyin boshqa akkauntni ulang.", 409, 'TELEGRAM_ACCOUNT_ALREADY_CONNECTED')
      }
      target.telegramAccount = { ...(target.telegramAccount || {}), connected: false, pending }
    })
    return { telegram: await loadTelegramStatus(companyId) }
  } catch (error) {
    throw telegramError(error)
  } finally {
    await disconnectClient(client)
  }
}

export async function resendTelegramLoginCode(companyId) {
  assertTelegramEncryptionReady()
  const db = await readDatabase()
  const company = findCompany(db, companyId)
  if (!company) throw safeError('Markaz topilmadi.', 404, 'COMPANY_NOT_FOUND')
  if (company.telegramAccount?.connected) {
    throw safeError('Telegram akkaunt allaqachon ulangan.', 409, 'TELEGRAM_ACCOUNT_ALREADY_CONNECTED')
  }
  const pending = company.telegramAccount?.pending
  if (!pending) {
    throw safeError("Avval telefon raqamga tasdiqlash kodini so'rang.", 400, 'TELEGRAM_PENDING_MISSING')
  }
  if (pendingExpired(pending)) {
    await mutateDatabase((targetDb) => {
      const target = findCompany(targetDb, companyId)
      if (target?.telegramAccount?.pending?.createdAt === pending.createdAt) {
        target.telegramAccount = { connected: false, pending: null }
      }
    })
    throw safeError("Tasdiqlash kodi muddati tugadi. Yangi kod so'rang.", 400, 'TELEGRAM_CODE_EXPIRED')
  }
  if (pending.requiresPassword) {
    throw safeError("Ikki bosqichli parol bosqichida kodni qayta yuborish mumkin emas. Parolni kiriting.", 409, 'TELEGRAM_CODE_RESEND_UNAVAILABLE')
  }
  const pendingData = decryptTelegramSecret(pending.data)
  const phone = normalizeTelegramPhone(pendingData.phone)
  const apiId = Number(pendingData.apiId)
  const apiHash = String(pendingData.apiHash || '')
  const phoneCodeHash = String(pendingData.phoneCodeHash || '')
  const session = String(pendingData.session || '')
  if (!phone || !Number.isInteger(apiId) || apiId <= 0 || !/^[0-9a-f]{32}$/.test(apiHash) || !phoneCodeHash || !session) {
    throw safeError("Telegram ulanish ma'lumotlari yaroqsiz. Yangi kod so'rang.", 400, 'TELEGRAM_PENDING_INVALID')
  }
  let client
  try {
    client = createTelegramClient(apiId, apiHash, session)
    await client.connect()
    const resent = await client.invoke(new Api.auth.ResendCode({ phoneNumber: phone, phoneCodeHash }))
    if (resent instanceof Api.auth.SentCodeSuccess) {
      throw safeError('Telegram akkaunti allaqachon tasdiqlangan. Sahifani yangilang.', 409, 'TELEGRAM_ACCOUNT_ALREADY_CONNECTED')
    }
    const nextCodeHash = String(resent?.phoneCodeHash || phoneCodeHash)
    const nextSession = client.session.save() || session
    const now = new Date().toISOString()
    const nextData = { apiId, apiHash, phone, phoneCodeHash: nextCodeHash, session: nextSession }
    await mutateDatabase((targetDb) => {
      const target = findCompany(targetDb, companyId)
      if (!target) throw safeError('Markaz topilmadi.', 404, 'COMPANY_NOT_FOUND')
      if (target.telegramAccount?.connected) {
        throw safeError("Avval ulangan Telegram akkauntni uzing, keyin boshqa akkauntni ulang.", 409, 'TELEGRAM_ACCOUNT_ALREADY_CONNECTED')
      }
      const currentPending = target.telegramAccount?.pending
      if (!currentPending) throw safeError("Telegram ulanish sessiyasi topilmadi. Yangi kod so'rang.", 409, 'TELEGRAM_PENDING_MISSING')
      target.telegramAccount = {
        ...(target.telegramAccount || {}),
        connected: false,
        pending: {
          ...currentPending,
          data: encryptTelegramSecret(nextData),
          phoneMasked: maskTelegramPhone(phone),
          requiresPassword: false,
          createdAt: now,
          updatedAt: now
        }
      }
    })
    return { telegram: await loadTelegramStatus(companyId) }
  } catch (error) {
    const code = rawTelegramCode(error)
    if (code === 'PHONE_CODE_EXPIRED' || code === 'AUTH_RESTART') {
      await disconnectClient(client)
      client = null
      return requestTelegramLoginCode(companyId, { apiId, apiHash, phone })
    }
    throw telegramError(error)
  } finally {
    await disconnectClient(client)
  }
}

export async function submitTelegramLoginCode(companyId, { code, password, actor } = {}) {
  assertTelegramEncryptionReady()
  const db = await readDatabase()
  const company = findCompany(db, companyId)
  if (!company) throw safeError('Markaz topilmadi.', 404, 'COMPANY_NOT_FOUND')
  if (company.telegramAccount?.connected) {
    throw safeError('Telegram akkaunt allaqachon ulangan.', 409, 'TELEGRAM_ACCOUNT_ALREADY_CONNECTED')
  }
  const pending = company.telegramAccount?.pending
  if (!pending) {
    throw safeError("Avval telefon raqamga tasdiqlash kodini so'rang.", 400, 'TELEGRAM_PENDING_MISSING')
  }
  if (pendingExpired(pending)) {
    await mutateDatabase((targetDb) => {
      const target = findCompany(targetDb, companyId)
      if (target?.telegramAccount?.pending?.createdAt === pending.createdAt) {
        target.telegramAccount = { connected: false, pending: null }
      }
    })
    throw safeError("Tasdiqlash kodi muddati tugadi. Yangi kod so'rang.", 400, 'TELEGRAM_CODE_EXPIRED')
  }
  const pendingData = decryptTelegramSecret(pending.data)
  const phone = normalizeTelegramPhone(pendingData.phone)
  const apiId = Number(pendingData.apiId)
  const apiHash = String(pendingData.apiHash || '')
  const phoneCodeHash = String(pendingData.phoneCodeHash || '')
  if (!phone || !apiId || !apiHash || !phoneCodeHash) {
    throw safeError("Telegram ulanish ma'lumotlari yaroqsiz. Yangi kod so'rang.", 400, 'TELEGRAM_PENDING_INVALID')
  }
  const cleanCode = cleanString(code, 12).replace(/\s+/g, '')
  if (!pending.requiresPassword && !/^\d{4,8}$/.test(cleanCode)) {
    throw safeError('Telegram tasdiqlash kodini kiriting.', 400, 'TELEGRAM_CODE_INVALID')
  }
  const cleanPassword = String(password ?? '')
  const client = createTelegramClient(apiId, apiHash, pendingData.session || '')
  try {
    await client.connect()
    let user = null
    if (pending.requiresPassword) {
      if (!cleanPassword) {
        return { requiresPassword: true, connected: false, telegram: await loadTelegramStatus(companyId) }
      }
      user = await checkTelegramPassword(client, cleanPassword)
    } else {
      try {
        const result = await client.invoke(new Api.auth.SignIn({
          phoneNumber: phone,
          phoneCodeHash,
          phoneCode: cleanCode
        }))
        if (result instanceof Api.auth.AuthorizationSignUpRequired) {
          throw safeError(
            "Bu telefon raqami Telegramda ro'yxatdan o'tmagan. Avval Telegram ilovasida akkaunt yarating.",
            400,
            'TELEGRAM_SIGNUP_REQUIRED'
          )
        }
        user = result?.user || null
      } catch (error) {
        if (!isPasswordNeededError(error)) throw error
        const partialSession = client.session.save()
        if (!partialSession) {
          throw safeError('Ikki bosqichli parolni kiriting.', 409, 'TELEGRAM_PASSWORD_REQUIRED')
        }
        await updatePendingTelegramLogin(
          companyId,
          { ...pendingData, session: partialSession },
          true
        )
        if (!cleanPassword) {
          return { requiresPassword: true, connected: false, telegram: await loadTelegramStatus(companyId) }
        }
        user = await checkTelegramPassword(client, cleanPassword)
      }
    }
    if (!user) {
      try {
        user = await client.getMe()
      } catch {
        user = null
      }
    }
    if (!user?.id) {
      throw safeError("Telegram akkaunt ma'lumotlarini olib bo'lmadi.", 502, 'TELEGRAM_ACCOUNT_INFO_MISSING')
    }
    const session = client.session.save()
    if (!session) {
      throw safeError("Telegram sessiyasini saqlab bo'lmadi. Qayta urinib ko'ring.", 500, 'TELEGRAM_SESSION_MISSING')
    }
    const accountPhone = normalizeTelegramPhone(user.phone || pending.phone) || phone
    const displayName = [user.firstName, user.lastName].filter(Boolean).join(' ').trim() || accountPhone
    const username = String(user.username || '')
    const telegramUserId = String(user.id)
    const now = new Date().toISOString()
    const encryptedApiHash = encryptTelegramSecret(apiHash)
    const encryptedSession = encryptTelegramSecret(session)
    const savedAccount = await mutateDatabase((targetDb) => {
      const target = findCompany(targetDb, companyId)
      if (!target) throw safeError('Markaz topilmadi.', 404, 'COMPANY_NOT_FOUND')
      target.telegramAccount = {
        connected: true,
        apiId,
        apiHash: encryptedApiHash,
        session: encryptedSession,
        phone: accountPhone,
        displayName,
        username,
        telegramUserId,
        connectedAt: now,
        connectedBy: actor?.id || '',
        connectedByName: cleanString(actor?.fullName, 100),
        pending: null
      }
      target.telegramChats = {}
      logActivity(
        targetDb,
        actor?.id || telegramUserId,
        actor?.role || 'company',
        'telegram-account-connected',
        `${displayName} Telegram administrator akkaunti ulandi`
      )
      return target.telegramAccount
    })
    return {
      requiresPassword: false,
      connected: true,
      telegram: publicTelegramAccount({ telegramAccount: savedAccount })
    }
  } catch (error) {
    throw telegramError(error)
  } finally {
    await disconnectClient(client)
  }
}

export async function revokeStoredTelegramSession(account) {
  if (!account?.connected || !account.apiHash || !account.session) return
  let client
  try {
    const apiId = Number(account.apiId)
    const apiHash = decryptTelegramSecret(account.apiHash)
    const session = decryptTelegramSecret(account.session)
    client = createTelegramClient(apiId, String(apiHash), String(session))
    await client.connect()
    await client.invoke(new Api.auth.LogOut())
  } catch {
    /* local session is still removed */
  } finally {
    await disconnectClient(client)
  }
}

export async function disconnectTelegramAccount(companyId, actor = null) {
  const snapshot = await readDatabase()
  const company = findCompany(snapshot, companyId)
  if (!company) throw safeError('Markaz topilmadi.', 404, 'COMPANY_NOT_FOUND')
  const account = company.telegramAccount
  const updated = await mutateDatabase((db) => {
    const target = findCompany(db, companyId)
    if (!target) throw safeError('Markaz topilmadi.', 404, 'COMPANY_NOT_FOUND')
    target.telegramAccount = null
    target.telegramChats = {}
    if (account) {
      logActivity(
        db,
        actor?.id || account.connectedBy || '',
        actor?.role || 'company',
        'telegram-account-disconnected',
        `${target.name} Telegram administrator akkaunti uzildi`
      )
    }
    return target
  })
  if (account?.connected) {
    void revokeStoredTelegramSession(account).catch(() => {})
  }
  return publicTelegramAccount(updated)
}

async function setGroupSync(companyId, groupId, syncPatch) {
  return mutateDatabase((db) => {
    const target = findGroup(db, companyId, groupId)
    if (!target) return null
    target.telegramSync = {
      ...(target.telegramSync || {}),
      ...syncPatch,
      updatedAt: new Date().toISOString()
    }
    return target
  })
}

async function saveTelegramChatMapping(companyId, groupId, mapping) {
  await mutateDatabase((db) => {
    const target = findCompany(db, companyId)
    if (!target) return
    target.telegramChats = { ...(target.telegramChats || {}), [groupId]: mapping }
  })
}

async function ensureTelegramGroupTeacher(client, group, account, mapping, db) {
  if (!group.teacherId) {
    return { ok: true, status: 'no_teacher', error: '' }
  }
  const teacher = db.users.find((user) =>
    user.id === group.teacherId &&
    user.companyId === group.companyId &&
    !user.deletedAt &&
    user.role === 'xodim'
  )
  if (!teacher) {
    return {
      ok: false,
      status: 'missing_teacher',
      error: "Guruhga biriktirilgan o'qituvchi topilmadi. Guruhni tahrirlab, o'qituvchini qayta tanlang."
    }
  }
  const teacherPhoneValue = teacher.telegramPhone || teacher.phone
  const teacherPhoneIssue = telegramPhoneProblem(teacherPhoneValue)
  if (teacherPhoneIssue || !normalizeTelegramPhone(teacherPhoneValue)) {
    return {
      ok: false,
      status: 'missing_phone',
      error: "O'qituvchining Telegram telefon raqami to'g'ri kiritilmagan. Jamoa bo'limida yangilang."
    }
  }
  const teacherPhone = normalizeTelegramPhone(teacherPhoneValue)
  const accountPhone = normalizeTelegramPhone(account.phone)
  if (accountPhone && accountPhone.replace(/\D/g, '') === teacherPhone.replace(/\D/g, '')) {
    return { ok: true, status: 'admin', error: '' }
  }
  try {
    const inputUser = await resolveTelegramUserByPhone(client, teacherPhone)
    const contact = telegramTeacherContact(teacher.fullName)
    try {
      await client.invoke(new Api.contacts.AddContact({
        id: inputUser,
        firstName: contact.firstName,
        lastName: contact.lastName,
        phone: teacherPhone,
        addPhonePrivacyException: false
      }))
    } catch {
      /* contact creation is helpful, but invitation still has to be attempted */
    }
    try {
      await client.invoke(new Api.channels.InviteToChannel({
        channel: channelInputFromMapping(mapping),
        users: [inputUser]
      }))
    } catch (error) {
      if (!isAlreadyParticipantError(error)) throw error
    }
    await client.invoke(new Api.channels.EditAdmin({
      channel: channelInputFromMapping(mapping),
      userId: inputUser,
      adminRights: teacherAdminRights(),
      rank: 'EduNur'
    }))
    return { ok: true, status: 'admin', error: '' }
  } catch (error) {
    const normalized = normalizeTelegramError(error)
    return {
      ok: false,
      status: 'failed',
      error: normalized.message,
      sessionInvalid: isTelegramSessionError(error)
    }
  }
}

async function ensureTelegramGroupLogo(client, mapping) {
  let stat
  try {
    stat = await fs.stat(SITE_LOGO_PATH)
  } catch {
    return { ok: false, error: 'Sayt logotipi fayli serverda topilmadi.', missingGroup: false }
  }
  try {
    const file = await client.uploadFile({
      file: new CustomFile('edunur-logo.png', stat.size, SITE_LOGO_PATH),
      workers: 1
    })
    await client.invoke(new Api.channels.EditPhoto({
      channel: channelInputFromMapping(mapping),
      photo: new Api.InputChatUploadedPhoto({ file })
    }))
    return { ok: true, error: '', missingGroup: false }
  } catch (error) {
    const normalized = normalizeTelegramError(error)
    return {
      ok: false,
      error: normalized.message,
      missingGroup: isMissingTelegramGroupError(error),
      sessionInvalid: isTelegramSessionError(error)
    }
  }
}

async function telegramGroupExists(client, mapping) {
  try {
    await client.invoke(new Api.channels.GetParticipants({
      channel: channelInputFromMapping(mapping),
      filter: new Api.ChannelParticipantsRecent(),
      offset: 0,
      limit: 1,
      hash: 0
    }))
    return true
  } catch (error) {
    if (isMissingTelegramGroupError(error)) return false
    if (isTelegramSessionError(error)) throw error
    return true
  }
}

async function ensureTelegramGroupStudents(client, group, mapping, db) {
  const activeStudents = (db.students || []).filter((student) =>
    student &&
    !student.deletedAt &&
    student.status === 'faol' &&
    telegramUserIdsForStudent(student).includes(group.id)
  )
  const result = {
    ok: true,
    total: activeStudents.length,
    invited: 0,
    already: 0,
    failed: 0,
    errors: [],
    sessionInvalid: false
  }
  if (!activeStudents.length) return result
  const channel = channelInputFromMapping(mapping)
  const existingIds = new Set()
  try {
    const participants = await client.invoke(new Api.channels.GetParticipants({
      channel,
      filter: new Api.ChannelParticipantsRecent(),
      offset: 0,
      limit: 200,
      hash: 0
    }))
    for (const user of participants?.users || []) {
      if (user?.id !== undefined && user?.id !== null) existingIds.add(String(user.id))
    }
  } catch (error) {
    if (isMissingTelegramGroupError(error)) throw error
    if (isTelegramSessionError(error)) {
      const normalized = normalizeTelegramError(error)
      result.ok = false
      result.failed = result.total
      result.sessionInvalid = true
      result.errors.push({ studentId: '', name: '', error: normalized.message })
      return result
    }
  }
  const addError = (student, message) => {
    if (result.errors.length < 5) {
      result.errors.push({ studentId: student.id, name: cleanString(student.fullName, 100), error: message })
    }
  }
  let stopped = false
  for (let index = 0; index < activeStudents.length; index += 1) {
    const student = activeStudents[index]
    const phoneValue = student.telegramPhone || student.phone
    const phoneIssue = telegramPhoneProblem(phoneValue)
    const phone = normalizeTelegramPhone(phoneValue)
    if (phoneIssue || !phone) {
      result.failed += 1
      addError(student, "O'quvchining telefon raqami to'g'ri kiritilmagan.")
      continue
    }
    try {
      const inputUser = await resolveTelegramUserByPhone(client, phone)
      if (existingIds.has(String(inputUser.userId))) {
        result.already += 1
        continue
      }
      await client.invoke(new Api.channels.InviteToChannel({
        channel,
        users: [inputUser]
      }))
      existingIds.add(String(inputUser.userId))
      result.invited += 1
    } catch (error) {
      if (isMissingTelegramGroupError(error)) throw error
      if (isAlreadyParticipantError(error)) {
        result.already += 1
      } else {
        const normalized = normalizeTelegramError(error)
        result.failed += 1
        addError(student, normalized.message)
        if (isTelegramSessionError(error)) {
          result.sessionInvalid = true
          stopped = true
        } else if (normalized.status === 429) {
          stopped = true
        }
      }
    }
    if (stopped) break
    if (index < activeStudents.length - 1) {
      const waitMs = telegramSendDelay()
      if (waitMs > 0) await delay(waitMs)
    }
  }
  if (stopped) result.failed = Math.max(result.failed, result.total - result.invited - result.already)
  result.ok = result.failed === 0
  return result
}

function telegramGroupDeletedError() {
  return safeError(
    "Telegram guruhi o'chirilgan yoki akkaunt unga kira olmaydi. Saytdagi guruh saqlanib qoldi. Qaytadan yaratish uchun Sinxronlash tugmasini bosing.",
    409,
    'TELEGRAM_GROUP_DELETED'
  )
}

async function clearTelegramGroupState(companyId, groupId, patch = {}) {
  const now = new Date().toISOString()
  await mutateDatabase((db) => {
    const company = findCompany(db, companyId)
    if (company?.telegramChats && Object.prototype.hasOwnProperty.call(company.telegramChats, groupId)) {
      delete company.telegramChats[groupId]
    }
    const target = findGroup(db, companyId, groupId)
    if (!target) return
    target.telegramGroupLink = ''
    target.telegramLinkDelivery = null
    target.telegramSync = {
      ...(target.telegramSync || {}),
      status: 'deleted',
      linkSource: '',
      error: '',
      teacherStatus: '',
      teacherError: '',
      photoError: '',
      studentInvite: null,
      chatCreated: false,
      lastAttemptAt: now,
      updatedAt: now,
      ...patch
    }
  })
}

async function recordDeliveryAbort(companyId, groupId, link, message) {
  await mutateDatabase((db) => {
    const target = findGroup(db, companyId, groupId)
    if (!target || target.telegramGroupLink !== link) return
    if (!target.telegramLinkDelivery || target.telegramLinkDelivery.link !== link) {
      target.telegramLinkDelivery = { link, sentStudentIds: [], failures: [], lastAttemptAt: null, lastCompletedAt: null }
    }
    target.telegramLinkDelivery.lastError = message || ''
    target.telegramLinkDelivery.lastAttemptAt = new Date().toISOString()
  })
}

async function recordDeliveryOutcome(companyId, groupId, link, student, errorMessage = '') {
  return mutateDatabase((db) => {
    const target = findGroup(db, companyId, groupId)
    if (!target || target.telegramGroupLink !== link) return false
    if (!target.telegramLinkDelivery || target.telegramLinkDelivery.link !== link) {
      target.telegramLinkDelivery = {
        link,
        sentStudentIds: [],
        failures: [],
        lastAttemptAt: null,
        lastCompletedAt: null
      }
    }
    const delivery = target.telegramLinkDelivery
    delivery.sentStudentIds = Array.isArray(delivery.sentStudentIds) ? delivery.sentStudentIds : []
    delivery.failures = Array.isArray(delivery.failures) ? delivery.failures : []
    const now = new Date().toISOString()
    if (!errorMessage) {
      if (!delivery.sentStudentIds.includes(student.id)) delivery.sentStudentIds.push(student.id)
      delivery.failures = delivery.failures.filter((failure) => failure.studentId !== student.id)
      delivery.lastError = delivery.failures.length
        ? String(delivery.failures[delivery.failures.length - 1]?.error || '')
        : ''
    } else {
      const failure = {
        studentId: student.id,
        name: cleanString(student.fullName, 100),
        error: errorMessage,
        at: now
      }
      const index = delivery.failures.findIndex((entry) => entry.studentId === student.id)
      if (index >= 0) delivery.failures[index] = failure
      else delivery.failures.push(failure)
      if (delivery.failures.length > 200) delivery.failures = delivery.failures.slice(-200)
      delivery.lastError = errorMessage
    }
    delivery.lastAttemptAt = now
    return true
  })
}

async function finishGroupDelivery(companyId, groupId, link) {
  await mutateDatabase((db) => {
    const target = findGroup(db, companyId, groupId)
    if (!target || target.telegramLinkDelivery?.link !== link) return
    target.telegramLinkDelivery.lastCompletedAt = new Date().toISOString()
  })
}

async function runGroupLinkDispatch(companyId, groupId) {
  const db = await readDatabase()
  const company = findCompany(db, companyId)
  const group = findGroup(db, companyId, groupId)
  if (!company || !group) return
  const link = cleanString(group.telegramGroupLink, 200)
  if (!link || !company.telegramAccount?.connected) return
  const delivery = group.telegramLinkDelivery?.link === link ? group.telegramLinkDelivery : null
  const sent = new Set(delivery?.sentStudentIds || [])
  const activeStudents = db.students.filter((student) =>
    student.companyId === companyId &&
    !student.deletedAt &&
    student.status === 'faol' &&
    telegramUserIdsForStudent(student).includes(groupId) &&
    !sent.has(student.id)
  )
  if (!activeStudents.length) return
  let client
  try {
    const connected = await connectStoredTelegramClient(companyId)
    client = connected.client
  } catch (error) {
    const normalized = normalizeTelegramError(error)
    await recordDeliveryAbort(companyId, groupId, link, normalized.message)
    throw error
  }
  const message = telegramGroupLinkMessage(group, link)
  let stopped = false
  try {
    for (let index = 0; index < activeStudents.length; index += 1) {
      const student = activeStudents[index]
      if (stopped) break
      const phoneIssue = telegramPhoneProblem(student.phone)
      const phone = normalizeTelegramPhone(student.phone)
      if (phoneIssue || !phone) {
        const saved = await recordDeliveryOutcome(
          companyId,
          groupId,
          link,
          student,
          "O'quvchining telefon raqami to'g'ri kiritilmagan."
        )
        if (!saved) break
        continue
      }
      try {
        const inputUser = await resolveTelegramUserByPhone(client, phone)
        await client.sendMessage(inputUser, {
          message,
          linkPreview: false,
          formattingEntities: []
        })
        const saved = await recordDeliveryOutcome(companyId, groupId, link, student, '')
        if (!saved) break
      } catch (error) {
        const normalized = normalizeTelegramError(error)
        const saved = await recordDeliveryOutcome(companyId, groupId, link, student, normalized.message)
        if (!saved) break
        if (isTelegramSessionError(error)) {
          await clearStoredTelegramAccount(companyId, company.telegramAccount?.session || null)
          await recordDeliveryAbort(companyId, groupId, link, normalized.message)
          stopped = true
        } else if (normalized.status === 429) {
          await recordDeliveryAbort(companyId, groupId, link, normalized.message)
          stopped = true
        }
      }
      if (!stopped && index < activeStudents.length - 1) {
        const waitMs = telegramSendDelay()
        if (waitMs > 0) await delay(waitMs)
      }
    }
  } finally {
    await finishGroupDelivery(companyId, groupId, link)
    await disconnectClient(client)
  }
}

function debtReminderPhoneCandidates(student) {
  const phones = []
  for (const value of [student?.phone, student?.parentPhone]) {
    if (telegramPhoneProblem(value)) continue
    const phone = normalizeTelegramPhone(value)
    if (phone && !phones.includes(phone)) phones.push(phone)
  }
  return phones
}

async function runDebtReminderDispatch(companyId, month) {
  return withTelegramLock(companyId, async () => {
    const db = await readDatabase()
    const company = findCompany(db, companyId)
    if (!company) throw safeError('Markaz topilmadi.', 404, 'COMPANY_NOT_FOUND')
    if (!company.telegramAccount?.connected) {
      throw safeError(
        "Telegram administrator akkaunti ulanmagan. Sozlamalar bo'limida akkauntni ulang.",
        400,
        'TELEGRAM_ACCOUNT_NOT_CONNECTED'
      )
    }
    const debtors = monthlyDebtors(db, companyId, month)
    if (!debtors.length) return { total: 0, sent: 0, failed: 0, failures: [] }
    const connected = await connectStoredTelegramClient(companyId)
    const client = connected.client
    const failures = []
    let sent = 0
    let stopped = false
    let stopReason = ''
    try {
      for (let index = 0; index < debtors.length; index += 1) {
        const debtor = debtors[index]
        if (stopped) {
          failures.push({ studentId: debtor.studentId, fullName: debtor.fullName, error: stopReason })
          continue
        }
        const student = db.students.find((entry) =>
          entry.id === debtor.studentId && entry.companyId === companyId && !entry.deletedAt
        )
        const phones = debtReminderPhoneCandidates(student)
        if (!phones.length) {
          failures.push({
            studentId: debtor.studentId,
            fullName: debtor.fullName,
            error: "O'quvchining telefon raqami Telegram uchun to'g'ri emas."
          })
          continue
        }
        const text = debtReminderText(debtor, month)
        let delivered = false
        let lastError = ''
        for (const phone of phones) {
          try {
            const inputUser = await resolveTelegramUserByPhone(client, phone)
            await client.sendMessage(inputUser, {
              message: text,
              linkPreview: false,
              formattingEntities: []
            })
            delivered = true
            break
          } catch (error) {
            const normalized = normalizeTelegramError(error)
            lastError = normalized.message
            if (isTelegramSessionError(error)) {
              await clearStoredTelegramAccount(companyId, company.telegramAccount?.session || null)
              stopped = true
              stopReason = normalized.message
              break
            }
            if (normalized.status === 429) {
              stopped = true
              stopReason = normalized.message
              break
            }
          }
        }
        if (delivered) sent += 1
        else failures.push({
          studentId: debtor.studentId,
          fullName: debtor.fullName,
          error: lastError || "Telegram foydalanuvchisi topilmadi."
        })
        if (!stopped && index < debtors.length - 1) {
          const waitMs = telegramSendDelay()
          if (waitMs > 0) await delay(waitMs)
        }
      }
    } finally {
      await disconnectClient(client)
    }
    const result = { total: debtors.length, sent, failed: failures.length, failures }
    await mutateDatabase((current) => {
      const target = findCompany(current, companyId)
      if (target) target.debtReminderLastRun = {
        month,
        ...result,
        completedAt: new Date().toISOString()
      }
    })
    console.log(`[Qarzdorlar eslatmasi] ${companyId} ${month}: ${sent}/${debtors.length} yuborildi, ${failures.length} xato.`)
    return result
  })
}

export function debtReminderDispatchActive(companyId, month) {
  return activeDebtReminderDispatches.has(`${companyId}:${month}`)
}

export function scheduleDebtReminderDispatch(companyId, month) {
  if (!companyId || !month) return Promise.resolve(null)
  const key = `${companyId}:${month}`
  if (activeDebtReminderDispatches.has(key)) return activeDebtReminderDispatches.get(key)
  const task = runDebtReminderDispatch(companyId, month)
    .catch(async (error) => {
      const normalized = normalizeTelegramError(error)
      console.error(`[Qarzdorlar eslatmasi] ${normalized.message}`)
      await mutateDatabase((current) => {
        const target = findCompany(current, companyId)
        if (target) target.debtReminderLastRun = {
          month,
          total: 0,
          sent: 0,
          failed: 0,
          failures: [],
          error: normalized.message,
          completedAt: new Date().toISOString()
        }
      })
      return { total: 0, sent: 0, failed: 0, failures: [], error: normalized.message }
    })
    .finally(() => {
      activeDebtReminderDispatches.delete(key)
    })
  activeDebtReminderDispatches.set(key, task)
  return task
}

export function scheduleGroupLinkDispatch(companyId, groupId) {
  if (!companyId || !groupId) return Promise.resolve()
  const key = `${companyId}:${groupId}`
  if (activeGroupDispatches.has(key)) {
    queuedGroupDispatches.add(key)
    return activeGroupDispatches.get(key)
  }
  const task = runGroupLinkDispatch(companyId, groupId)
    .catch((error) => {
      const normalized = normalizeTelegramError(error)
      console.error(`[Telegram guruh havolasi] ${normalized.message}`)
    })
    .finally(() => {
      activeGroupDispatches.delete(key)
      if (queuedGroupDispatches.delete(key)) scheduleGroupLinkDispatch(companyId, groupId)
    })
  activeGroupDispatches.set(key, task)
  return task
}

export async function syncGroupTelegram(companyId, groupId) {
  return withTelegramLock(companyId, async () => {
    const db = await readDatabase()
    const company = findCompany(db, companyId)
    const group = findGroup(db, companyId, groupId)
    if (!company || !group) throw safeError('Guruh topilmadi.', 404, 'GROUP_NOT_FOUND')
    const account = company.telegramAccount
    if (!account?.connected) {
      await setGroupSync(companyId, groupId, {
        status: 'not_connected',
        error: "Telegram administrator akkaunti ulanmagan.",
        lastAttemptAt: new Date().toISOString()
      })
      throw safeError("Avval Sozlamalar bo'limida Telegram administrator akkauntini ulang.", 400, 'TELEGRAM_ACCOUNT_NOT_CONNECTED')
    }
    let mapping = mappingForCompany(company, groupId, account.telegramUserId)
    if (group.telegramGroupLink && !mapping) {
      const warning = "Guruh havolasi qo'lda kiritilgan. O'qituvchini Telegram guruhiga qo'lda administrator qiling."
      await setGroupSync(companyId, groupId, {
        status: 'manual',
        linkSource: 'manual',
        teacherStatus: 'manual',
        error: '',
        teacherError: warning,
        lastAttemptAt: new Date().toISOString()
      })
      scheduleGroupLinkDispatch(companyId, groupId)
      const refreshed = (await readDatabase()).groups.find((entry) => entry.id === groupId && !entry.deletedAt) || group
      return { group: refreshed, warning }
    }
    let connected
    try {
      connected = await connectStoredTelegramClient(companyId)
    } catch (error) {
      const normalized = normalizeTelegramError(error)
      await setGroupSync(companyId, groupId, {
        status: 'failed',
        error: normalized.message,
        lastAttemptAt: new Date().toISOString()
      })
      throw telegramError(error)
    }
    const { client } = connected
    const attemptAt = new Date().toISOString()
    let link = cleanString(group.telegramGroupLink, 200)
    let createdChat = false
    let logo = { ok: true, error: '', missingGroup: false, sessionInvalid: false }
    try {
      const title = telegramGroupTitle(group)
      if (mapping && !(await telegramGroupExists(client, mapping))) {
        await clearTelegramGroupState(companyId, groupId)
        throw telegramGroupDeletedError()
      }
      if (!mapping) {
        const created = await client.invoke(new Api.channels.CreateChannel({
          title,
          about: cleanString(`EduNur — ${group.course || group.name || 'oquv guruhi'}`, 255),
          megagroup: true
        }))
        const chats = Array.isArray(created?.chats) ? created.chats : []
        const channel = chats.find((entry) => entry?.className === 'Channel' && entry.id != null && entry.accessHash != null) ||
          chats.find((entry) => entry?.id != null && entry?.accessHash != null)
        if (!channel) {
          throw safeError("Telegram guruhi yaratildi, lekin uning ma'lumotlari olinmadi.", 502, 'TELEGRAM_CHANNEL_MISSING')
        }
        mapping = {
          accountUserId: String(account.telegramUserId || ''),
          chatId: String(channel.id),
          accessHash: String(channel.accessHash),
          title,
          createdAt: attemptAt,
          updatedAt: attemptAt
        }
        await saveTelegramChatMapping(companyId, groupId, mapping)
        createdChat = true
      } else if (mapping.title !== title) {
        await client.invoke(new Api.channels.EditTitle({
          channel: channelInputFromMapping(mapping),
          title
        }))
        mapping = { ...mapping, title, updatedAt: attemptAt }
        await saveTelegramChatMapping(companyId, groupId, mapping)
      }
      if (!link) {
        const invite = await client.invoke(new Api.messages.ExportChatInvite({
          peer: peerChannelFromMapping(mapping),
          title: "EduNur o'quvchilari"
        }))
        link = String(invite?.link || '')
        if (!link) {
          throw safeError("Telegram guruhga taklif havolasi yaratilmadi.", 502, 'TELEGRAM_INVITE_LINK_MISSING')
        }
      }
      if (!mapping.logoSet) {
        logo = await ensureTelegramGroupLogo(client, mapping)
        if (logo.missingGroup) {
          await clearTelegramGroupState(companyId, groupId)
          throw telegramGroupDeletedError()
        }
        if (logo.ok) {
          mapping = { ...mapping, logoSet: true, updatedAt: attemptAt }
          await saveTelegramChatMapping(companyId, groupId, mapping).catch(() => {})
        }
      }
    } catch (error) {
      if (error?.code === 'TELEGRAM_GROUP_DELETED') {
        await disconnectClient(client)
        throw error
      }
      const normalized = normalizeTelegramError(error)
      await setGroupSync(companyId, groupId, {
        status: link ? 'partial' : 'failed',
        linkSource: mapping ? 'auto' : '',
        error: normalized.message,
        lastAttemptAt: attemptAt
      })
      await disconnectClient(client)
      if (isTelegramSessionError(error)) await clearStoredTelegramAccount(companyId, account.session || null)
      throw telegramError(error)
    }
    let teacher
    let studentInvite = { ok: true, total: 0, invited: 0, already: 0, failed: 0, errors: [], sessionInvalid: false }
    try {
      teacher = await ensureTelegramGroupTeacher(client, group, account, mapping, db)
      try {
        studentInvite = await ensureTelegramGroupStudents(client, group, mapping, db)
      } catch (error) {
        if (isMissingTelegramGroupError(error)) {
          await clearTelegramGroupState(companyId, groupId)
          throw telegramGroupDeletedError()
        }
        if (error?.code === 'TELEGRAM_GROUP_DELETED') throw error
        const normalized = normalizeTelegramError(error)
        studentInvite = {
          ...studentInvite,
          ok: false,
          failed: Math.max(1, studentInvite.failed || 0),
          errors: [...(studentInvite.errors || []), { studentId: '', name: '', error: normalized.message }]
        }
      }
    } catch (error) {
      if (error?.code === 'TELEGRAM_GROUP_DELETED') {
        await disconnectClient(client)
        throw error
      }
      const normalized = normalizeTelegramError(error)
      teacher = teacher || {
        ok: false,
        status: 'failed',
        error: normalized.message,
        sessionInvalid: isTelegramSessionError(error)
      }
    } finally {
      await disconnectClient(client)
    }
    if (teacher.sessionInvalid || studentInvite.sessionInvalid) {
      await clearStoredTelegramAccount(companyId, account.session || null)
    }
    const warningMessages = []
    if (!teacher.ok) warningMessages.push(teacher.error)
    if (!logo.ok) warningMessages.push(`Guruh logotipi: ${logo.error}`)
    if (studentInvite.failed > 0) {
      warningMessages.push(`O‘quvchilarni guruhga qo‘shishda xato: ${studentInvite.errors?.[0]?.error || `${studentInvite.failed} nafar o‘quvchi qo‘shilmadi.`}`)
    }
    const warning = warningMessages.filter(Boolean).join(' ')
    const fullySynced = teacher.ok && logo.ok && studentInvite.failed === 0
    const studentInviteRecord = {
      total: studentInvite.total,
      invited: studentInvite.invited,
      already: studentInvite.already,
      failed: studentInvite.failed,
      errors: (studentInvite.errors || []).slice(0, 5),
      updatedAt: attemptAt
    }
    const nextSync = {
      status: fullySynced ? 'synced' : 'partial',
      linkSource: 'auto',
      chatCreated: Boolean(group.telegramSync?.chatCreated || createdChat),
      teacherStatus: teacher.status,
      error: '',
      teacherError: teacher.ok ? '' : teacher.error,
      photoError: logo.ok ? '' : logo.error,
      studentInvite: studentInviteRecord,
      lastAttemptAt: attemptAt,
      lastSyncedAt: fullySynced ? attemptAt : (group.telegramSync?.lastSyncedAt || '')
    }
    let updatedGroup = null
    try {
      updatedGroup = await mutateDatabase((targetDb) => {
        const target = findGroup(targetDb, companyId, groupId)
        if (!target) return null
        if (link && !target.telegramGroupLink) target.telegramGroupLink = link
        target.telegramSync = {
          ...(target.telegramSync || {}),
          ...nextSync,
          updatedAt: new Date().toISOString()
        }
        return target
      })
    } catch (error) {
      const normalized = normalizeTelegramError(error)
      await setGroupSync(companyId, groupId, {
        status: 'partial',
        linkSource: 'auto',
        error: normalized.message,
        lastAttemptAt: attemptAt
      })
      throw telegramError(error)
    }
    if (link) scheduleGroupLinkDispatch(companyId, groupId)
    const refreshed = updatedGroup || (await readDatabase()).groups.find((entry) => entry.id === groupId && !entry.deletedAt) || group
    return {
      group: refreshed,
      warning
    }
  })
}

export async function deleteTelegramGroup(companyId, groupId) {
  return withTelegramLock(companyId, async () => {
    const db = await readDatabase()
    const company = findCompany(db, companyId)
    const group = findGroup(db, companyId, groupId)
    if (!company || !group) throw safeError('Guruh topilmadi.', 404, 'GROUP_NOT_FOUND')
    const account = company.telegramAccount
    if (!account?.connected) {
      throw safeError("Telegram administrator akkaunti ulanmagan.", 400, 'TELEGRAM_ACCOUNT_NOT_CONNECTED')
    }
    const mapping = mappingForCompany(company, groupId, account.telegramUserId)
    if (!mapping) {
      if (group.telegramSync?.status === 'deleted') {
        return {
          message: "Telegram guruhi allaqachon o'chirilgan. Saytdagi guruh saqlanib qoldi.",
          group
        }
      }
      throw safeError("Bu guruh Telegramga avtomatik ulanmagan.", 400, 'TELEGRAM_GROUP_NOT_LINKED')
    }
    let client
    try {
      const connected = await connectStoredTelegramClient(companyId)
      client = connected.client
    } catch (error) {
      throw telegramError(error)
    }
    try {
      await client.invoke(new Api.channels.DeleteChannel({
        channel: channelInputFromMapping(mapping)
      }))
    } catch (error) {
      await disconnectClient(client)
      if (isMissingTelegramGroupError(error)) {
        await clearTelegramGroupState(companyId, groupId)
        const refreshed = (await readDatabase()).groups.find((entry) => entry.id === groupId && !entry.deletedAt) || group
        return {
          message: "Telegram guruhi allaqachon o'chirilgan. Saytdagi guruh saqlanib qoldi.",
          group: refreshed
        }
      }
      if (isTelegramSessionError(error)) {
        await clearStoredTelegramAccount(companyId, account.session || null)
      }
      throw telegramError(error)
    }
    await disconnectClient(client)
    await clearTelegramGroupState(companyId, groupId)
    const refreshed = (await readDatabase()).groups.find((entry) => entry.id === groupId && !entry.deletedAt) || group
    return {
      message: "Telegram guruhi o'chirildi. Saytdagi guruh saqlanib qoldi.",
      group: refreshed
    }
  })
}
