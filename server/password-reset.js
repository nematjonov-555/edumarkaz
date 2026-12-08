import crypto from 'node:crypto'
import { normalizeLogin } from './utils.js'

export function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase()
}

export function isValidEmail(value) {
  const email = normalizeEmail(value)
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export function maskResetEmail(value) {
  const [name, domain] = normalizeEmail(value).split('@')
  if (!name || !domain) return ''
  return `${name.slice(0, 1)}***@${domain}`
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
