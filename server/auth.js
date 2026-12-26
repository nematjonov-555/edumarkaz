import { readDatabase, publicUser, companySummary } from './db.js'
import { moduleEnabled } from './features.js'
import { hashToken, subscriptionState } from './utils.js'
import { tenantRequestHost } from './tenant-host.js'

export const COMPANY_ROLES = ['boshliq', 'menejer', 'xodim']

export async function authRequired(req, res, next) {
  try {
    const header = req.headers.authorization || ''
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
    if (!token) return res.status(401).json({ error: 'Avtorizatsiya talab qilinadi.' })
    const db = await readDatabase()
    const tokenHash = hashToken(token)
    const session = db.sessions.find((s) => s.tokenHash === tokenHash)
    if (!session) return res.status(401).json({ error: 'Sessiya topilmadi. Qayta kiring.' })
    if (new Date(session.expiresAt).getTime() < Date.now()) {
      return res.status(401).json({ error: 'Sessiya muddati tugadi. Qayta kiring.' })
    }
    const owner = db.owner && db.owner.id === session.userId ? db.owner : null
    const user = owner || db.users.find((u) => u.id === session.userId)
    if (!user || user.deletedAt) return res.status(401).json({ error: 'Hisob faol emas.' })
    let company = null
    if (user.role !== 'owner') {
      company = db.companies.find((c) => c.id === user.companyId && !c.deletedAt)
      if (!company) return res.status(401).json({ error: 'Markaz topilmadi.' })
    }
    const host = tenantRequestHost(req)
    if (host.kind === 'console' && user.role !== 'owner') {
      return res.status(403).json({ error: 'Bu manzil faqat platforma egasi uchun.' })
    }
    if (host.kind === 'tenant' && (user.role === 'owner' || company?.tenantSlug !== host.slug)) {
      return res.status(403).json({ error: 'Bu sessiya ushbu o‘quv markazi uchun emas. Markazingiz manzilidan kiring.' })
    }
    if (host.kind === 'root' && user.role !== 'owner') {
      return res.status(403).json({ error: 'Markaz paneliga markazning shaxsiy domenidan kiring.' })
    }
    if (host.kind === 'root' && user.role === 'owner') {
      return res.status(403).json({ error: 'Platforma boshqaruviga console domeni orqali kiring.' })
    }
    if (host.kind === 'unknown') {
      return res.status(404).json({ error: 'O‘quv markazi domeni topilmadi.' })
    }
    req.db = db
    req.user = user
    req.company = company
    req.session = session
    next()
  } catch (error) {
    next(error)
  }
}

export function ownerOnly(req, res, next) {
  if (req.user?.role !== 'owner') {
    return res.status(403).json({ error: "Bu amal faqat platforma egasi uchun." })
  }
  next()
}

export function roleRequired(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      return res.status(403).json({ error: "Bu amal uchun ruxsat yo'q." })
    }
    next()
  }
}

export function companyOnly(req, res, next) {
  if (!COMPANY_ROLES.includes(req.user?.role) || !req.company) {
    return res.status(403).json({ error: "Bu amal faqat o'quv markazi hisoblari uchun." })
  }
  next()
}

export function featureRequired(feature) {
  return (req, res, next) => {
    if (req.user?.role === 'owner') return next()
    if (!req.company) return res.status(403).json({ error: 'Markaz topilmadi.' })
    if (!moduleEnabled(req.company.subscription, feature)) {
      return res.status(403).json({
        error: "Bu imkoniyat joriy tarifda yoqilmagan. Markaz rahbari tarifni yangilashi mumkin.",
        code: 'FEATURE_DISABLED',
        feature
      })
    }
    next()
  }
}

export function subscriptionActive(req, res, next) {
  if (req.user?.role === 'owner') return next()
  if (!req.company) return res.status(403).json({ error: 'Markaz topilmadi.' })
  if (req.company.status === 'disabled') {
    return res.status(403).json({ error: "Markaz hisobi egasi tomonidan to'xtatilgan.", code: 'COMPANY_DISABLED' })
  }
  const state = subscriptionState(req.company)
  if (!state.active) {
    return res.status(402).json({
      error: "Obuna muddati tugagan. CRM/ERP panelidan foydalanish uchun to'lovni amalga oshiring.",
      code: 'SUBSCRIPTION_EXPIRED',
      subscription: {
        ...state,
        amountDue: state.billingAmount
      }
    })
  }
  req.subscription = state
  next()
}

export function companyPayload(req) {
  return {
    ...companySummary(req.db, req.company),
    role: req.user.role,
    user: publicUser(req.user),
    subscription: subscriptionState(req.company)
  }
}
