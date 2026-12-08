import crypto from 'node:crypto'
import { normalizeLogin } from './utils.js'

export function resetPhoneDigits(value) {
  const digits = String(value || '').replace(/\D/g, '')
  if (digits.length === 12 && digits.startsWith('998')) return digits.slice(3)
  return digits
}

export function maskResetPhone(value) {
  const digits = String(value || '').replace(/\D/g, '')
  const localDigits = digits.length === 12 && digits.startsWith('998') ? digits.slice(3) : digits
  if (localDigits.length < 3) return ''
  return `+998 ** *** ** ${localDigits.slice(-2)}`
}

export function passwordResetCodeHash(challengeId, code, secret) {
  return crypto.createHmac('sha256', secret).update(`${challengeId}:${code}`).digest('hex')
}

export function passwordResetCodeMatches(challenge, code, secret) {
  if (!challenge?.codeHash || !/^\d{6}$/.test(String(code || ''))) return false
  const candidate = Buffer.from(passwordResetCodeHash(challenge.id, code, secret), 'hex')
  const expected = Buffer.from(challenge.codeHash, 'hex')
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected)
}

export function findPasswordResetAccount(db, login) {
  const normalized = normalizeLogin(login)
  if (db.owner && normalizeLogin(db.owner.login) === normalized) return db.owner
  return db.users.find((user) => normalizeLogin(user.login) === normalized && !user.deletedAt) || null
}
