import express from 'express'
import bcrypt from 'bcryptjs'
import crypto from 'node:crypto'
import { readDatabase, mutateDatabase, newId, publicUser, companySummary } from '../db.js'
import {
  normalizeLogin,
  isValidLogin,
  passwordProblem,
  cleanString,
  phoneProblem,
  normalizePhone,
  hashToken,
  logActivity,
  subscriptionState,
  addMonths,
  todayISO
} from '../utils.js'
import { authRequired } from '../auth.js'
import { applyPlanToSubscription } from '../features.js'

const router = express.Router()

function activeLoginTaken(db, login) {
  return Boolean(
    (db.owner && db.owner.login === login) ||
    db.users.some((user) => user.login === login && !user.deletedAt)
  )
}

function issueToken() {
  const token = crypto.randomBytes(32).toString('hex')
  return { token, tokenHash: hashToken(token) }
}

function sessionRecord(tokenHash, userId) {
  return {
    tokenHash,
    userId,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 30 * 86400000).toISOString()
  }
}

function accountPayload(db, user) {
  if (user.role === 'owner') {
    return {
      kind: 'owner',
      user: publicUser(user),
      settings: db.settings
    }
  }
  const company = db.companies.find((c) => c.id === user.companyId && !c.deletedAt)
  return {
    kind: 'company',
    user: publicUser(user),
    company: companySummary(db, company),
    subscription: subscriptionState(company)
  }
}

router.post('/register-owner', async (req, res, next) => {
  try {
    const fullName = cleanString(req.body.fullName, 100)
    const login = normalizeLogin(req.body.login)
    const password = String(req.body.password || '')
    const phone = normalizePhone(req.body.phone)

    if (fullName.length < 3) return res.status(400).json({ error: "To'liq ismingizni kiriting." })
    if (!isValidLogin(login)) {
      return res.status(400).json({ error: "Login 3–32 belgidan iborat bo'lib, faqat harf, raqam, nuqta, chiziqcha va pastki chiziqdan tashkil topsin." })
    }
    const passError = passwordProblem(password)
    if (passError) return res.status(400).json({ error: passError })
    const phoneError = phoneProblem(phone)
    if (phoneError) return res.status(400).json({ error: phoneError })
    const passwordHash = await bcrypt.hash(password, 12)
    const { token, tokenHash } = issueToken()

    const result = await mutateDatabase((db) => {
      if (db.owner) {
        const error = new Error("Platforma egasi allaqachon ro'yxatdan o'tgan. Egasi panelidan hisob oling.")
        error.status = 409
        error.code = 'OWNER_EXISTS'
        throw error
      }
      const owner = {
        id: newId(),
        role: 'owner',
        fullName,
        login,
        phone,
        passwordHash,
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString()
      }
      db.owner = owner
      db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > Date.now())
      db.sessions.push(sessionRecord(tokenHash, owner.id))
      logActivity(db, owner.id, 'owner', 'owner-registered', "Platforma egasi hisobi yaratildi")
      return { owner, payload: accountPayload(db, owner) }
    })
    res.status(201).json({
      message: "Platforma egasi hisobi yaratildi.",
      token,
      account: result.payload
    })
  } catch (error) {
    next(error)
  }
})

router.post('/register-free', async (req, res, next) => {
  try {
    const companyName = cleanString(req.body.companyName, 140)
    const fullName = cleanString(req.body.fullName, 100)
    const login = normalizeLogin(req.body.login)
    const password = String(req.body.password || '')
    const phone = normalizePhone(req.body.phone)

    if (companyName.length < 2) return res.status(400).json({ error: "Markaz nomini kiriting." })
    if (fullName.length < 3) return res.status(400).json({ error: "Ism va familiyani to'liq kiriting." })
    if (!isValidLogin(login)) {
      return res.status(400).json({ error: "Login 3–32 belgidan iborat bo'lib, faqat harf, raqam, nuqta, chiziqcha va pastki chiziqdan tashkil topsin." })
    }
    const passError = passwordProblem(password)
    if (passError) return res.status(400).json({ error: passError })
    const phoneError = phoneProblem(phone)
    if (phoneError) return res.status(400).json({ error: phoneError })

    const passwordHash = await bcrypt.hash(password, 12)
    const { token, tokenHash } = issueToken()

    const result = await mutateDatabase((db) => {
      const plan = (db.settings?.pricingPlans || []).find((entry) => entry.id === 'free')
      if (!plan) {
        const error = new Error('Bepul tarif sozlamalarda topilmadi.')
        error.status = 400
        throw error
      }
      if (activeLoginTaken(db, login)) {
        const error = new Error('Bu login band. Boshqa login tanlang.')
        error.status = 409
        throw error
      }
      const createdAt = new Date().toISOString()
      const companyId = newId()
      const bossId = newId()
      const freeUntil = addMonths(todayISO(), 3)
      const subscription = {
        billingPeriod: 'monthly',
        trial: false,
        paidThrough: freeUntil,
        paymentDetails: {},
        lastPaymentAt: null,
        history: [{
          id: newId(),
          action: 'free-started',
          paidThrough: freeUntil,
          monthlyFee: 0,
          billingAmount: 0,
          billingPeriod: 'monthly',
          at: createdAt,
          by: bossId
        }]
      }
      applyPlanToSubscription(subscription, plan)
      subscription.monthlyFee = 0
      subscription.billingAmount = 0
      const company = {
        id: companyId,
        name: companyName,
        label: cleanString(db.settings?.companyLabel || 'markaz', 30),
        phone,
        address: '',
        status: 'active',
        createdAt,
        createdBy: bossId,
        subscription,
        payments: []
      }
      const boss = {
        id: bossId,
        role: 'boshliq',
        fullName,
        login,
        phone,
        passwordHash,
        companyId,
        createdAt,
        createdBy: bossId,
        lastLoginAt: createdAt
      }
      db.companies.push(company)
      db.users.push(boss)
      db.sessions = db.sessions.filter((session) => new Date(session.expiresAt).getTime() > Date.now())
      db.sessions.push(sessionRecord(tokenHash, boss.id))
      logActivity(db, boss.id, 'boshliq', 'free-registered', `${companyName} markazi bepul tarifda ro'yxatdan o'tdi`)
      return { account: accountPayload(db, boss) }
    })

    res.status(201).json({
      message: "Bepul tarifda hisobingiz yaratildi.",
      token,
      account: result.account
    })
  } catch (error) {
    next(error)
  }
})

router.post('/login', async (req, res, next) => {
  try {
    const login = normalizeLogin(req.body.login)
    const password = String(req.body.password || '')
    if (!login || !password) return res.status(400).json({ error: 'Login va parolni kiriting.' })
    const db = await readDatabase()
    const owner = db.owner && db.owner.login === login ? db.owner : null
    const user = owner || db.users.find((u) => u.login === login && !u.deletedAt)
    if (!user) return res.status(401).json({ error: "Login yoki parol noto'g'ri." })
    const ok = await bcrypt.compare(password, user.passwordHash)
    if (!ok) return res.status(401).json({ error: "Login yoki parol noto'g'ri." })
    if (user.role !== 'owner' && user.deletedAt) {
      return res.status(401).json({ error: 'Hisob faol emas.' })
    }
    const company = user.role !== 'owner' ? db.companies.find((c) => c.id === user.companyId && !c.deletedAt) : null
    if (user.role !== 'owner' && !company) {
      return res.status(403).json({ error: "Markaz hisobi topilmadi yoki o'chirilgan." })
    }
    if (company?.status === 'disabled') {
      return res.status(403).json({ error: "Markaz hisobi to'xtatilgan. Platforma egasi bilan bog'laning." })
    }
    if (user.role !== 'owner' && user.companyId && company && company.subscription) {
      const state = subscriptionState(company)
      if (!state.active) {
        const pending = (company.payments || []).some((p) => p.status === 'pending')
        if (!pending && company.status !== 'active') {
          return res.status(403).json({ error: "Markaz hisobi faol emas." })
        }
      }
    }

    const { token, tokenHash } = issueToken()
    const payload = await mutateDatabase((db2) => {
      const liveOwner = db2.owner && db2.owner.id === user.id ? db2.owner : null
      const liveUser = liveOwner || db2.users.find((u) => u.id === user.id && !u.deletedAt)
      if (!liveUser) {
        const error = new Error('Hisob faol emas.')
        error.status = 401
        throw error
      }
      liveUser.lastLoginAt = new Date().toISOString()
      db2.sessions = db2.sessions.filter((s) => new Date(s.expiresAt).getTime() > Date.now())
      db2.sessions.push(sessionRecord(tokenHash, liveUser.id))
      logActivity(db2, liveUser.id, liveUser.role, 'login', `${liveUser.fullName} tizimga kirdi`)
      return accountPayload(db2, liveUser)
    })
    res.json({ message: 'Tizimga muvaffaqiyatli kirdingiz.', token, account: payload })
  } catch (error) {
    next(error)
  }
})

router.get('/me', authRequired, async (req, res) => {
  res.json({ account: accountPayload(req.db, req.user) })
})

router.post('/logout', authRequired, async (req, res, next) => {
  try {
    await mutateDatabase((db) => {
      db.sessions = db.sessions.filter((s) => s.tokenHash !== req.session.tokenHash)
    })
    res.json({ message: 'Tizimdan chiqdingiz.' })
  } catch (error) {
    next(error)
  }
})

router.post('/change-password', authRequired, async (req, res, next) => {
  try {
    const currentPassword = String(req.body.currentPassword || '')
    const newPassword = String(req.body.newPassword || '')
    const passError = passwordProblem(newPassword)
    if (passError) return res.status(400).json({ error: passError })
    const ok = await bcrypt.compare(currentPassword, req.user.passwordHash)
    if (!ok) return res.status(400).json({ error: "Joriy parol noto'g'ri." })
    if (currentPassword === newPassword) {
      return res.status(400).json({ error: 'Yangi parol joriy paroldan farq qilsin.' })
    }
    const passwordHash = await bcrypt.hash(newPassword, 12)
    await mutateDatabase((db) => {
      const target = req.user.role === 'owner'
        ? db.owner
        : db.users.find((u) => u.id === req.user.id)
      if (!target) {
        const error = new Error('Hisob topilmadi.')
        error.status = 404
        throw error
      }
      target.passwordHash = passwordHash
      target.passwordChangedAt = new Date().toISOString()
      db.sessions = db.sessions.filter((s) => s.userId !== target.id || s.tokenHash === req.session.tokenHash)
      logActivity(db, target.id, target.role, 'password-changed', 'Foydalanuvchi parolni o‘zgartirdi')
    })
    res.json({ message: "Parol yangilandi. Boshqa qurilmalardagi sessiyalar yopildi." })
  } catch (error) {
    next(error)
  }
})

export default router
