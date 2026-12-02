import crypto from 'node:crypto'
import { subscriptionModules } from './features.js'

export function normalizeLogin(value) {
  return String(value || '').trim().toLowerCase()
}

export function isValidLogin(value) {
  return /^[a-z0-9][a-z0-9._-]{2,31}$/.test(value)
}

export function passwordProblem(value) {
  const password = String(value || '')
  if (password.length < 8) return "Parol kamida 8 belgidan iborat bo'lishi kerak."
  if (!/[A-Za-z]/.test(password)) return "Parolda kamida bitta harf bo'lishi kerak."
  if (!/[0-9]/.test(password)) return "Parolda kamida bitta raqam bo'lishi kerak."
  return null
}

export function passwordLooksStrong(value) {
  return !passwordProblem(value)
}

export function cleanString(value, max = 300) {
  return String(value ?? '').trim().slice(0, max)
}

export function normalizePhone(value) {
  return String(value || '').trim().replace(/\s+/g, ' ')
}

export function phoneProblem(value, required = true) {
  const phone = normalizePhone(value)
  if (!phone) return required ? 'Telefon raqamini kiriting.' : null
  const digits = phone.replace(/\D/g, '')
  if (digits.length < 7 || digits.length > 15) return "Telefon raqami noto'g'ri."
  return null
}

export function isValidISODate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) && !Number.isNaN(new Date(value).getTime())
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10)
}

export function addMonths(dateString, months) {
  const date = new Date(`${dateString}T00:00:00.000Z`)
  const day = date.getUTCDate()
  date.setUTCMonth(date.getUTCMonth() + Number(months))
  if (date.getUTCDate() < day) date.setUTCDate(0)
  return date.toISOString().slice(0, 10)
}

export function addDays(dateString, days) {
  const date = new Date(`${dateString}T00:00:00.000Z`)
  date.setUTCDate(date.getUTCDate() + Number(days))
  return date.toISOString().slice(0, 10)
}

export function subscriptionState(company) {
  const paidThrough = company?.subscription?.paidThrough || null
  const today = todayISO()
  const active = Boolean(paidThrough && paidThrough >= today)
  return {
    active,
    paidThrough,
    monthlyFee: Number(company?.subscription?.monthlyFee || 0),
    billingAmount: Number(company?.subscription?.billingAmount ?? company?.subscription?.monthlyFee ?? 0),
    billingPeriod: company?.subscription?.billingPeriod || 'monthly',
    trial: Boolean(company?.subscription?.trial),
    planId: company?.subscription?.planId || '',
    planName: company?.subscription?.planName || '',
    maxStudents: Number(company?.subscription?.maxStudents ?? 0),
    maxTeachers: Number(company?.subscription?.maxTeachers ?? 0),
    maxBranches: Number(company?.subscription?.maxBranches ?? 0),
    faceAttendance: Boolean(company?.subscription?.faceAttendance),
    studentPortal: Boolean(company?.subscription?.studentPortal),
    educoin: Boolean(company?.subscription?.educoin),
    modules: subscriptionModules(company?.subscription),
    daysLeft: paidThrough ? Math.ceil((new Date(`${paidThrough}T23:59:59Z`) - new Date()) / 86400000) : 0,
    paymentDetails: company?.subscription?.paymentDetails || {}
  }
}

export function safeNumber(value, fallback = 0) {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

export function nonNegativeNumberProblem(value, label) {
  if (value === '' || value === null || value === undefined) return `${label}ni kiriting.`
  const number = Number(value)
  if (!Number.isFinite(number) || number < 0) return `${label} noto'g'ri.`
  return null
}

export function formatMoney(value) {
  return new Intl.NumberFormat('uz-UZ').format(Number(value || 0))
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export function randomPassword() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  let result = ''
  for (let i = 0; i < 10; i += 1) result += alphabet[crypto.randomInt(alphabet.length)]
  return `${result}${crypto.randomInt(10, 99)}`
}

export function maskLogin(login) {
  return login
}

export function logActivity(db, actorId, role, action, detail) {
  db.activity.unshift({
    id: crypto.randomUUID(),
    actorId,
    role,
    action,
    detail,
    at: new Date().toISOString()
  })
  if (db.activity.length > 250) db.activity.length = 250
}
