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

export function canAssignGradeForAttendance(status) {
  return status !== 'absent' && status !== 'excused'
}

function scheduleMinutes(value) {
  const match = String(value || '').match(/^\s*(\d{1,2})[:.](\d{2})\s*(?:[-–—]|\s+)\s*(\d{1,2})[:.](\d{2})\s*$/)
  if (!match) return null
  const [, startHour, startMinute, endHour, endMinute] = match
  const start = Number(startHour) * 60 + Number(startMinute)
  const end = Number(endHour) * 60 + Number(endMinute)
  if (
    Number(startHour) > 23 || Number(endHour) > 23 ||
    Number(startMinute) > 59 || Number(endMinute) > 59 ||
    start >= end
  ) return null
  return { start, end }
}

export function isValidGroupScheduleTime(value) {
  const text = String(value ?? '').trim()
  if (!text) return true
  return Boolean(scheduleMinutes(text))
}

export function findGroupScheduleConflict(groups, candidate, ignoreId = '') {
  if (!candidate || candidate.status === 'yakunlangan') return null
  const candidateTime = scheduleMinutes(candidate.time)
  if (!candidateTime || !Array.isArray(candidate.days) || !candidate.days.length) return null
  const candidateRoom = String(candidate.room || '').trim().toLocaleLowerCase()
  const candidateDays = new Set(candidate.days)
  const candidateStart = candidate.startDate || '0000-01-01'
  const candidateEnd = candidate.endDate || '9999-12-31'

  return groups.find((group) => {
    if (!group || group.id === ignoreId || group.status === 'yakunlangan') return false
    const sameTeacher = Boolean(candidate.teacherId && group.teacherId === candidate.teacherId)
    const sameRoom = Boolean(candidateRoom && String(group.room || '').trim().toLocaleLowerCase() === candidateRoom)
    if (!sameTeacher && !sameRoom) return false
    if (!(group.days || []).some((day) => candidateDays.has(day))) return false
    if ((group.startDate || '0000-01-01') > candidateEnd || (group.endDate || '9999-12-31') < candidateStart) return false
    const groupTime = scheduleMinutes(group.time)
    return Boolean(groupTime && candidateTime.start < groupTime.end && groupTime.start < candidateTime.end)
  }) || null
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

export function freezeSubscription(subscription, at = new Date().toISOString()) {
  const frozenDate = String(at).slice(0, 10)
  if (!subscription) return { error: 'Obuna topilmadi.', status: 404 }
  if (subscription.frozenAt) return { error: 'Obuna allaqachon muzlatilgan.', status: 409 }
  if (
    !Number.isFinite(Date.parse(at)) ||
    !isValidISODate(subscription.paidThrough) ||
    !isValidISODate(frozenDate) ||
    subscription.paidThrough < frozenDate
  ) {
    return { error: 'Faqat muddati amalda bo‘lgan obunani muzlatish mumkin.', status: 409 }
  }
  subscription.frozenAt = at
  return { frozenAt: at, pausedDays: 0 }
}

export function resumeSubscription(subscription, at = new Date().toISOString()) {
  if (!subscription?.frozenAt) return { error: 'Obuna muzlatilmagan.', status: 409 }
  const frozenAt = Date.parse(subscription.frozenAt)
  const resumedAt = Date.parse(at)
  const frozenDate = String(subscription.frozenAt).slice(0, 10)
  const resumedDate = String(at).slice(0, 10)
  if (
    !Number.isFinite(frozenAt) ||
    !Number.isFinite(resumedAt) ||
    resumedAt < frozenAt ||
    !isValidISODate(subscription.paidThrough) ||
    !isValidISODate(frozenDate) ||
    !isValidISODate(resumedDate)
  ) {
    return { error: 'Obunani davom ettirish uchun muzlatish ma’lumoti noto‘g‘ri.', status: 409 }
  }
  const pausedDays = Math.max(0, Math.floor(
    (Date.parse(`${resumedDate}T00:00:00.000Z`) - Date.parse(`${frozenDate}T00:00:00.000Z`)) / 86400000
  ))
  subscription.paidThrough = addDays(subscription.paidThrough, pausedDays)
  subscription.frozenAt = null
  return { pausedDays, paidThrough: subscription.paidThrough }
}

export function subscriptionState(company) {
  const paidThrough = company?.subscription?.paidThrough || null
  const today = todayISO()
  const frozenAt = company?.subscription?.frozenAt || null
  const free = Boolean(company?.subscription?.free || company?.subscription?.planId === 'free')
  const frozen = Boolean(frozenAt)
  const referenceTime = frozen && Number.isFinite(Date.parse(frozenAt)) ? new Date(frozenAt) : new Date()
  const active = Boolean(!frozen && paidThrough && paidThrough >= today)
  return {
    active,
    frozen,
    frozenAt,
    free,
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
    daysLeft: paidThrough ? Math.ceil((new Date(`${paidThrough}T23:59:59Z`) - referenceTime) / 86400000) : 0,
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
  const actor = actorId
    ? (db.owner?.id === actorId ? db.owner : (db.users || []).find((user) => user.id === actorId)) || null
    : null
  if (!Array.isArray(db.activity)) db.activity = []
  db.activity.unshift({
    id: crypto.randomUUID(),
    actorId,
    role,
    action,
    detail,
    at: new Date().toISOString(),
    companyId: actor?.companyId || null,
    actorName: actor?.fullName || '',
    actorLogin: actor?.login || ''
  })
  if (db.activity.length > 5000) db.activity.length = 5000
}
