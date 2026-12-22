import { Api } from 'telegram'
import { mutateDatabase, readDatabase } from './db.js'
import { cleanString, logActivity } from './utils.js'
import { aiConfigured } from './ai-assistant.js'
import {
  assertTelegramEncryptionReady,
  checkTelegramPassword,
  createTelegramClient,
  decryptTelegramSecret,
  disconnectClient,
  encryptTelegramSecret,
  isPasswordNeededError,
  normalizeTelegramPhone,
  publicTelegramAccount,
  rawTelegramCode,
  resolveApiCredentials,
  revokeStoredTelegramSession,
  telegramError,
  telegramPhoneProblem
} from './telegram-account.js'

const LOGIN_PENDING_TTL_MS = 15 * 60 * 1000

function ownerAccountError(message, status = 400, code = '') {
  const error = new Error(message)
  error.status = status
  error.safeForClient = true
  if (code) error.code = code
  return error
}

function pendingExpired(pending) {
  const created = new Date(pending?.createdAt || 0).getTime()
  return !Number.isFinite(created) || Date.now() - created > LOGIN_PENDING_TTL_MS
}

function maskTelegramPhone(value) {
  const digits = String(value ?? '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.length <= 4) return `+${digits}`
  return `+${digits.slice(0, 3)} *** ** ${digits.slice(-2)}`
}

export function publicOwnerTelegramAccount(db) {
  return {
    ...publicTelegramAccount({ telegramAccount: db?.ownerTelegramAccount }),
    aiConfigured: aiConfigured()
  }
}

async function loadOwnerTelegramStatus() {
  const db = await readDatabase()
  return publicOwnerTelegramAccount(db)
}

async function updateOwnerPendingLogin(pendingData, requiresPassword) {
  await mutateDatabase((db) => {
    const pending = db.ownerTelegramAccount?.pending
    if (!pending) {
      throw ownerAccountError("Telegram ulanish sessiyasi topilmadi. Yangi kod so'rang.", 409, 'TELEGRAM_PENDING_MISSING')
    }
    pending.data = encryptTelegramSecret(pendingData)
    pending.requiresPassword = Boolean(requiresPassword)
    pending.updatedAt = new Date().toISOString()
  })
}

export async function requestOwnerTelegramLoginCode({ apiId: inputApiId, apiHash: inputApiHash, phone: inputPhone } = {}) {
  assertTelegramEncryptionReady()
  const phoneIssue = telegramPhoneProblem(inputPhone)
  if (phoneIssue) throw ownerAccountError(phoneIssue, 400, 'TELEGRAM_PHONE_INVALID')
  const phone = normalizeTelegramPhone(inputPhone)
  const credentials = resolveApiCredentials(inputApiId, inputApiHash)
  const db = await readDatabase()
  if (db.ownerTelegramAccount?.connected) {
    throw ownerAccountError("Avval ulangan Telegram akkauntni uzing, keyin boshqa akkauntni ulang.", 409, 'TELEGRAM_ACCOUNT_ALREADY_CONNECTED')
  }
  const client = createTelegramClient(credentials.apiId, credentials.apiHash)
  try {
    await client.connect()
    const sent = await client.sendCode({ apiId: credentials.apiId, apiHash: credentials.apiHash }, phone, false)
    const phoneCodeHash = String(sent?.phoneCodeHash || '')
    if (!phoneCodeHash) {
      throw ownerAccountError("Telegram tasdiqlash kodini yuborib bo‘lmadi. Qayta urinib ko‘ring.", 502, 'TELEGRAM_CODE_HASH_MISSING')
    }
    const session = client.session.save()
    if (!session) {
      throw ownerAccountError("Telegram sessiyasini saqlab bo‘lmadi. Qayta urinib ko‘ring.", 500, 'TELEGRAM_SESSION_MISSING')
    }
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
      if (targetDb.ownerTelegramAccount?.connected) {
        throw ownerAccountError("Avval ulangan Telegram akkauntni uzing, keyin boshqa akkauntni ulang.", 409, 'TELEGRAM_ACCOUNT_ALREADY_CONNECTED')
      }
      targetDb.ownerTelegramAccount = { ...(targetDb.ownerTelegramAccount || {}), connected: false, pending }
    })
    return { telegram: await loadOwnerTelegramStatus() }
  } catch (error) {
    throw telegramError(error)
  } finally {
    await disconnectClient(client)
  }
}

export async function resendOwnerTelegramLoginCode() {
  assertTelegramEncryptionReady()
  const db = await readDatabase()
  if (db.ownerTelegramAccount?.connected) {
    throw ownerAccountError('Telegram akkaunt allaqachon ulangan.', 409, 'TELEGRAM_ACCOUNT_ALREADY_CONNECTED')
  }
  const pending = db.ownerTelegramAccount?.pending
  if (!pending) {
    throw ownerAccountError("Avval telefon raqamga tasdiqlash kodini so'rang.", 400, 'TELEGRAM_PENDING_MISSING')
  }
  if (pendingExpired(pending)) {
    await mutateDatabase((targetDb) => {
      if (targetDb.ownerTelegramAccount?.pending?.createdAt === pending.createdAt) {
        targetDb.ownerTelegramAccount = { connected: false, pending: null }
      }
    })
    throw ownerAccountError("Tasdiqlash kodi muddati tugadi. Yangi kod so'rang.", 400, 'TELEGRAM_CODE_EXPIRED')
  }
  if (pending.requiresPassword) {
    throw ownerAccountError("Ikki bosqichli parol bosqichida kodni qayta yuborish mumkin emas. Parolni kiriting.", 409, 'TELEGRAM_CODE_RESEND_UNAVAILABLE')
  }
  const pendingData = decryptTelegramSecret(pending.data)
  const phone = normalizeTelegramPhone(pendingData.phone)
  const apiId = Number(pendingData.apiId)
  const apiHash = String(pendingData.apiHash || '')
  const phoneCodeHash = String(pendingData.phoneCodeHash || '')
  const session = String(pendingData.session || '')
  if (!phone || !Number.isInteger(apiId) || apiId <= 0 || !/^[0-9a-f]{32}$/.test(apiHash) || !phoneCodeHash || !session) {
    throw ownerAccountError("Telegram ulanish ma'lumotlari yaroqsiz. Yangi kod so'rang.", 400, 'TELEGRAM_PENDING_INVALID')
  }
  let client
  try {
    client = createTelegramClient(apiId, apiHash, session)
    await client.connect()
    const resent = await client.invoke(new Api.auth.ResendCode({ phoneNumber: phone, phoneCodeHash }))
    if (resent instanceof Api.auth.SentCodeSuccess) {
      throw ownerAccountError('Telegram akkaunti allaqachon tasdiqlangan. Sahifani yangilang.', 409, 'TELEGRAM_ACCOUNT_ALREADY_CONNECTED')
    }
    const nextCodeHash = String(resent?.phoneCodeHash || phoneCodeHash)
    const nextSession = client.session.save() || session
    const now = new Date().toISOString()
    const nextData = { apiId, apiHash, phone, phoneCodeHash: nextCodeHash, session: nextSession }
    await mutateDatabase((targetDb) => {
      if (targetDb.ownerTelegramAccount?.connected) {
        throw ownerAccountError("Avval ulangan Telegram akkauntni uzing, keyin boshqa akkauntni ulang.", 409, 'TELEGRAM_ACCOUNT_ALREADY_CONNECTED')
      }
      const currentPending = targetDb.ownerTelegramAccount?.pending
      if (!currentPending) {
        throw ownerAccountError("Telegram ulanish sessiyasi topilmadi. Yangi kod so'rang.", 409, 'TELEGRAM_PENDING_MISSING')
      }
      targetDb.ownerTelegramAccount = {
        ...(targetDb.ownerTelegramAccount || {}),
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
    return { telegram: await loadOwnerTelegramStatus() }
  } catch (error) {
    const code = rawTelegramCode(error)
    if (code === 'PHONE_CODE_EXPIRED' || code === 'AUTH_RESTART') {
      await disconnectClient(client)
      client = null
      return requestOwnerTelegramLoginCode({ apiId, apiHash, phone })
    }
    throw telegramError(error)
  } finally {
    await disconnectClient(client)
  }
}

export async function submitOwnerTelegramLoginCode({ code, password, actor } = {}) {
  assertTelegramEncryptionReady()
  const db = await readDatabase()
  if (db.ownerTelegramAccount?.connected) {
    throw ownerAccountError('Telegram akkaunt allaqachon ulangan.', 409, 'TELEGRAM_ACCOUNT_ALREADY_CONNECTED')
  }
  const pending = db.ownerTelegramAccount?.pending
  if (!pending) {
    throw ownerAccountError("Avval telefon raqamga tasdiqlash kodini so'rang.", 400, 'TELEGRAM_PENDING_MISSING')
  }
  if (pendingExpired(pending)) {
    await mutateDatabase((targetDb) => {
      if (targetDb.ownerTelegramAccount?.pending?.createdAt === pending.createdAt) {
        targetDb.ownerTelegramAccount = { connected: false, pending: null }
      }
    })
    throw ownerAccountError("Tasdiqlash kodi muddati tugadi. Yangi kod so'rang.", 400, 'TELEGRAM_CODE_EXPIRED')
  }
  const pendingData = decryptTelegramSecret(pending.data)
  const phone = normalizeTelegramPhone(pendingData.phone)
  const apiId = Number(pendingData.apiId)
  const apiHash = String(pendingData.apiHash || '')
  const phoneCodeHash = String(pendingData.phoneCodeHash || '')
  if (!phone || !apiId || !apiHash || !phoneCodeHash) {
    throw ownerAccountError("Telegram ulanish ma'lumotlari yaroqsiz. Yangi kod so'rang.", 400, 'TELEGRAM_PENDING_INVALID')
  }
  const cleanCode = cleanString(code, 12).replace(/\s+/g, '')
  if (!pending.requiresPassword && !/^\d{4,8}$/.test(cleanCode)) {
    throw ownerAccountError('Telegram tasdiqlash kodini kiriting.', 400, 'TELEGRAM_CODE_INVALID')
  }
  const cleanPassword = String(password ?? '')
  const client = createTelegramClient(apiId, apiHash, pendingData.session || '')
  try {
    await client.connect()
    let user = null
    if (pending.requiresPassword) {
      if (!cleanPassword) {
        return { requiresPassword: true, connected: false, telegram: await loadOwnerTelegramStatus() }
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
          throw ownerAccountError(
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
          throw ownerAccountError('Ikki bosqichli parolni kiriting.', 409, 'TELEGRAM_PASSWORD_REQUIRED')
        }
        await updateOwnerPendingLogin({ ...pendingData, session: partialSession }, true)
        if (!cleanPassword) {
          return { requiresPassword: true, connected: false, telegram: await loadOwnerTelegramStatus() }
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
      throw ownerAccountError("Telegram akkaunt ma'lumotlarini olib bo'lmadi.", 502, 'TELEGRAM_ACCOUNT_INFO_MISSING')
    }
    const session = client.session.save()
    if (!session) {
      throw ownerAccountError("Telegram sessiyasini saqlab bo'lmadi. Qayta urinib ko'ring.", 500, 'TELEGRAM_SESSION_MISSING')
    }
    const accountPhone = normalizeTelegramPhone(user.phone || pending.phone) || phone
    const displayName = [user.firstName, user.lastName].filter(Boolean).join(' ').trim() || accountPhone
    const username = String(user.username || '')
    const telegramUserId = String(user.id)
    const now = new Date().toISOString()
    const savedAccount = await mutateDatabase((targetDb) => {
      targetDb.ownerTelegramAccount = {
        connected: true,
        apiId,
        apiHash: encryptTelegramSecret(apiHash),
        session: encryptTelegramSecret(session),
        phone: accountPhone,
        displayName,
        username,
        telegramUserId,
        connectedAt: now,
        connectedBy: actor?.id || '',
        connectedByName: cleanString(actor?.fullName, 100),
        pending: null
      }
      logActivity(
        targetDb,
        actor?.id || telegramUserId,
        actor?.role || 'owner',
        'owner-telegram-account-connected',
        `${displayName} Telegram shaxsiy akkaunti ulandi`
      )
      return targetDb.ownerTelegramAccount
    })
    return {
      requiresPassword: false,
      connected: true,
      telegram: publicOwnerTelegramAccount({ ownerTelegramAccount: savedAccount })
    }
  } catch (error) {
    throw telegramError(error)
  } finally {
    await disconnectClient(client)
  }
}

export async function disconnectOwnerTelegramAccount(actor = null) {
  const snapshot = await readDatabase()
  const account = snapshot.ownerTelegramAccount
  const updated = await mutateDatabase((db) => {
    db.ownerTelegramAccount = null
    if (account) {
      logActivity(
        db,
        actor?.id || account.connectedBy || '',
        actor?.role || 'owner',
        'owner-telegram-account-disconnected',
        'Platforma egasi Telegram shaxsiy akkaunti uzildi'
      )
    }
    return db
  })
  if (account?.connected) {
    void revokeStoredTelegramSession(account).catch(() => {})
  }
  return publicOwnerTelegramAccount(updated)
}
