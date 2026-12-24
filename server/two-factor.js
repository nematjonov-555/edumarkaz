import bcrypt from 'bcryptjs'
import crypto from 'node:crypto'

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const TOTP_PERIOD_MS = 30 * 1000
const SIMPLE_TWO_FACTOR_PASSWORDS = new Set([
  '123456', '1234567', '12345678', '123456789', '654321', '111111', '000000',
  '112233', '121212', '123123', 'password', 'password1', 'passwd', 'qwerty',
  'qwerty123', 'qwertyuiop', 'abc123', 'abcd1234', 'admin1', 'admin123',
  'welcome1', 'iloveyou', 'parol123', 'edunur123', 'test123', 'secret123'
])

function safeError(message, status = 400, code = '') {
  const error = new Error(message)
  error.status = status
  error.safeForClient = true
  if (code) error.code = code
  return error
}

function encryptionKey() {
  const secret = String(process.env.TWO_FACTOR_SECRET || process.env.TELEGRAM_ACCOUNT_SECRET || process.env.PASSWORD_RESET_SECRET || '')
  if (secret.length < 16) {
    throw safeError('2FA sirlarini xavfsiz saqlash uchun serverda maxfiy kalit sozlanishi kerak.', 503, 'TWO_FACTOR_SECRET_MISSING')
  }
  return crypto.createHash('sha256').update(`two-factor:${secret}`).digest()
}

export function encryptTwoFactorSecret(value) {
  const key = encryptionKey()
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()])
  return ['v1', iv.toString('base64'), cipher.getAuthTag().toString('base64'), encrypted.toString('base64')].join(':')
}

export function decryptTwoFactorSecret(payload) {
  const key = encryptionKey()
  try {
    const [version, ivEncoded, tagEncoded, dataEncoded] = String(payload || '').split(':')
    if (version !== 'v1' || !ivEncoded || !tagEncoded || !dataEncoded) throw new Error('invalid-format')
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivEncoded, 'base64'))
    decipher.setAuthTag(Buffer.from(tagEncoded, 'base64'))
    const decrypted = Buffer.concat([decipher.update(Buffer.from(dataEncoded, 'base64')), decipher.final()])
    return JSON.parse(decrypted.toString('utf8'))
  } catch {
    throw safeError("2FA ma'lumotini o'qib bo'lmadi. 2FA ni qaytadan sozlang.", 409, 'TWO_FACTOR_SECRET_INVALID')
  }
}

export function generateBase32Secret(bytes = 20) {
  const buffer = crypto.randomBytes(bytes)
  let bits = 0
  let value = 0
  let output = ''
  for (const byte of buffer) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31]
  return output
}

function decodeBase32(secret) {
  const normalized = String(secret || '').toUpperCase().replace(/[\s=-]+/g, '')
  let bits = 0
  let value = 0
  const bytes = []
  for (const char of normalized) {
    const index = BASE32_ALPHABET.indexOf(char)
    if (index < 0) throw new Error('invalid-base32')
    value = (value << 5) | index
    bits += 5
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255)
      bits -= 8
    }
  }
  return Buffer.from(bytes)
}

function hotpCode(secret, counter, digits = 6) {
  const key = decodeBase32(secret)
  const message = Buffer.alloc(8)
  message.writeUInt32BE(Math.floor(counter / 0x100000000), 0)
  message.writeUInt32BE(counter >>> 0, 4)
  const digest = crypto.createHmac('sha1', key).update(message).digest()
  const offset = digest[digest.length - 1] & 0x0f
  const binary = ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff)
  return String(binary % 10 ** digits).padStart(digits, '0')
}

export function totpCode(secret, now = Date.now(), digits = 6) {
  return hotpCode(secret, Math.floor(now / TOTP_PERIOD_MS), digits)
}

export function otpauthUrl(secret, label, issuer = 'EduNur') {
  const safeLabel = encodeURIComponent(label || 'account')
  const safeIssuer = encodeURIComponent(issuer)
  return `otpauth://totp/${safeIssuer}:${safeLabel}?secret=${encodeURIComponent(secret)}&issuer=${safeIssuer}&algorithm=SHA1&digits=6&period=30`
}

export function normalizeTwoFactorCode(value) {
  return String(value ?? '').trim().replace(/\s+/g, '').toUpperCase()
}

function looksSequential(value) {
  const compact = String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '')
  if (compact.length < 4) return false
  let ascending = 1
  let descending = 1
  for (let index = 1; index < compact.length; index += 1) {
    const diff = compact.charCodeAt(index) - compact.charCodeAt(index - 1)
    ascending = diff === 1 ? ascending + 1 : 1
    descending = diff === -1 ? descending + 1 : 1
    if (ascending >= 4 || descending >= 4) return true
  }
  return false
}

export function twoFactorPasswordProblem(value, login = '') {
  const password = String(value ?? '')
  if (password.length < 6) return "2FA paroli kamida 6 belgidan iborat bo‘lishi kerak."
  if (password.length > 128) return "2FA paroli 128 belgidan oshmasligi kerak."
  if (!/[A-Za-z]/.test(password)) return "2FA parolida kamida bitta harf bo‘lishi kerak."
  if (!/[0-9]/.test(password)) return "2FA parolida kamida bitta raqam bo‘lishi kerak."
  const lower = password.toLowerCase()
  if (login && lower === String(login).toLowerCase()) return "2FA paroli logindan farq qilishi kerak."
  if (
    SIMPLE_TWO_FACTOR_PASSWORDS.has(lower) ||
    /^(?:password|admin|qwerty|parol|edunur|welcome|test)\d*$/i.test(password) ||
    /^(.{1,3})\1+$/.test(lower) ||
    looksSequential(lower)
  ) {
    return 'Bu parol juda sodda. Murakkabroq 2FA paroli tanlang.'
  }
  return null
}

export async function hashTwoFactorPassword(password) {
  return bcrypt.hash(String(password), 10)
}

export function verifyTotp(secret, code, now = Date.now(), window = 1) {
  const token = String(code ?? '').trim()
  if (!/^\d{6}$/.test(token)) return false
  let secretValue
  try {
    secretValue = decodeBase32(secret)
  } catch {
    return false
  }
  if (!secretValue.length) return false
  const counter = Math.floor(now / TOTP_PERIOD_MS)
  for (let offset = -window; offset <= window; offset += 1) {
    const expected = hotpCode(secret, counter + offset)
    const a = Buffer.from(expected)
    const b = Buffer.from(token)
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) return true
  }
  return false
}

export function generateRecoveryCodes(count = 8) {
  const codes = []
  for (let index = 0; index < count; index += 1) {
    let raw = ''
    for (let i = 0; i < 8; i += 1) raw += RECOVERY_ALPHABET[crypto.randomInt(RECOVERY_ALPHABET.length)]
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4)}`)
  }
  return codes
}

export function normalizeRecoveryCode(code) {
  return String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
}

export function hashRecoveryCode(code) {
  return crypto.createHash('sha256').update(`edunur-recovery:${normalizeRecoveryCode(code)}`).digest('hex')
}

function verifyRecoveryFactor(factor, code) {
  const normalizedRecovery = normalizeRecoveryCode(code)
  if (normalizedRecovery.length !== 8) return null
  const candidate = Buffer.from(hashRecoveryCode(normalizedRecovery), 'hex')
  const hashes = Array.isArray(factor.recoveryCodeHashes) ? factor.recoveryCodeHashes : []
  const index = hashes.findIndex((hash) => {
    const expected = Buffer.from(String(hash || ''), 'hex')
    return expected.length === candidate.length && crypto.timingSafeEqual(candidate, expected)
  })
  return index >= 0 ? { ok: true, method: 'recovery', recoveryIndex: index } : null
}

function verifyTotpFactor(factor, code, now) {
  const value = normalizeTwoFactorCode(code)
  if (!/^\d{6}$/.test(value)) return null
  try {
    const secret = decryptTwoFactorSecret(factor.secret)
    return verifyTotp(secret, value, now) ? { ok: true, method: 'totp' } : null
  } catch {
    return null
  }
}

export function verifyUserTwoFactor(user, code, now = Date.now()) {
  const factor = user?.twoFactor
  if (!factor?.enabled) return { ok: false, method: '' }
  if (factor.method !== 'password' && factor.secret) {
    const verified = verifyTotpFactor(factor, code, now)
    if (verified) return verified
  }
  const recovery = verifyRecoveryFactor(factor, code)
  if (recovery) return recovery
  return { ok: false, method: '' }
}

export async function verifyUserTwoFactorAsync(user, code, now = Date.now()) {
  const factor = user?.twoFactor
  if (!factor?.enabled) return { ok: false, method: '' }
  if (factor.method === 'password') {
    if (factor.passwordHash && typeof code === 'string' && await bcrypt.compare(code, factor.passwordHash)) {
      return { ok: true, method: 'password' }
    }
  } else if (factor.secret) {
    const verified = verifyTotpFactor(factor, code, now)
    if (verified) return verified
  }
  const recovery = verifyRecoveryFactor(factor, code)
  if (recovery) return recovery
  return { ok: false, method: '' }
}

export function publicTwoFactorStatus(user) {
  const factor = user?.twoFactor
  return {
    enabled: Boolean(factor?.enabled),
    method: factor?.enabled ? (factor.method === 'password' ? 'password' : 'totp') : '',
    enabledAt: factor?.enabledAt || null,
    recoveryCodesRemaining: Array.isArray(factor?.recoveryCodeHashes) ? factor.recoveryCodeHashes.length : 0,
    pendingSetup: Boolean(user?.twoFactorPending?.secret),
    encryptionReady: (() => {
      try {
        encryptionKey()
        return true
      } catch {
        return false
      }
    })()
  }
}
