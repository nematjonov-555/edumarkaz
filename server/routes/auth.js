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
import { tenantRequestHost, uniqueTenantSlug } from '../tenant-host.js'
import { authRequired } from '../auth.js'
import { applyPlanToSubscription } from '../features.js'
import { sendEmail } from '../email.js'
import {
  encryptTwoFactorSecret,
  decryptTwoFactorSecret,
  generateBase32Secret,
  generateRecoveryCodes,
  hashRecoveryCode,
  hashTwoFactorPassword,
  otpauthUrl,
  publicTwoFactorStatus,
  twoFactorPasswordProblem,
  verifyTotp,
  verifyUserTwoFactorAsync
} from '../two-factor.js'
import {
  findPasswordResetAccount,
  isValidEmail,
  maskResetEmail,
  normalizeEmail,
  passwordResetCodeHash,
  passwordResetCodeMatches
} from '../password-reset.js'

const router = express.Router()
const resetRateLimits = new Map()
const RESET_WINDOW_MS = 15 * 60 * 1000
const RESET_MAX_REQUESTS = 5

function resetSecret() {
  const secret = String(process.env.PASSWORD_RESET_SECRET || '')
  if (secret.length < 32) {
    const error = new Error('Parol tiklash xizmati sozlanmagan.')
    error.status = 503
    throw error
  }
  return secret
}

function checkResetRateLimit(login) {
  const key = normalizeLogin(login)
  const now = Date.now()
  if (resetRateLimits.size > 5000) {
    for (const [storedKey, timestamps] of resetRateLimits) {
      const recent = timestamps.filter((time) => now - time < RESET_WINDOW_MS)
      if (recent.length) resetRateLimits.set(storedKey, recent)
      else resetRateLimits.delete(storedKey)
    }
    if (resetRateLimits.size > 5000) resetRateLimits.delete(resetRateLimits.keys().next().value)
  }
  const requests = (resetRateLimits.get(key) || []).filter((time) => now - time < RESET_WINDOW_MS)
  if (requests.length >= RESET_MAX_REQUESTS) {
    const error = new Error('Juda ko‘p urinish. 15 daqiqadan keyin qayta urinib ko‘ring.')
    error.status = 429
    throw error
  }
  requests.push(now)
  resetRateLimits.set(key, requests)
}

function passwordResetError() {
  const error = new Error('Kod noto‘g‘ri yoki amal qilish muddati tugagan.')
  error.status = 400
  return error
}

function emailVerificationError() {
  const error = new Error('Tasdiqlash kodi noto‘g‘ri yoki amal qilish muddati tugagan.')
  error.status = 400
  return error
}

function activeLoginTaken(db, login) {
  return Boolean(
    (db.owner && db.owner.login === login) ||
    db.users.some((user) => user.login === login && !user.deletedAt)
  )
}

function hostAccountProblem(req, user, company) {
  const host = tenantRequestHost(req)
  if (host.kind === 'console' && user.role !== 'owner') {
    return 'Bu manzilga faqat platforma egasi kira oladi.'
  }
  if (host.kind === 'tenant' && (user.role === 'owner' || company?.tenantSlug !== host.slug)) {
    return 'Bu login ushbu markazga tegishli emas. Markazingiz domenidan kiring.'
  }
  if (host.kind === 'root') {
    return user.role === 'owner'
      ? 'Platforma egasi console.edunur.duckdns.org manzilidan kiradi.'
      : 'Markaz paneliga markaz-nomi.edunur.duckdns.org manzilidan kiring.'
  }
  if (host.kind === 'unknown') return 'O‘quv markazi domeni topilmadi.'
  return ''
}

function issueToken() {
  const token = crypto.randomBytes(32).toString('hex')
  return { token, tokenHash: hashToken(token) }
}

function sessionRecord(tokenHash, userId, persistent = false) {
  return {
    tokenHash,
    userId,
    persistent: Boolean(persistent),
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + (persistent ? 365 : 30) * 86400000).toISOString()
  }
}

function twoFactorError(message = "Ikki bosqichli tasdiqlash kodi yoki paroli noto‘g‘ri yoki muddati tugagan.") {
  const error = new Error(message)
  error.status = 400
  return error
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
    const host = tenantRequestHost(req)
    if (host.kind !== 'local' && host.kind !== 'console') {
      return res.status(403).json({ error: 'Platforma egasi hisobini console.edunur.duckdns.org manzilida yarating.' })
    }
    const fullName = cleanString(req.body.fullName, 100)
    const login = normalizeLogin(req.body.login)
    const password = String(req.body.password || '')
    const phone = normalizePhone(req.body.phone)
    const email = normalizeEmail(req.body.email)

    if (fullName.length < 3) return res.status(400).json({ error: "To'liq ismingizni kiriting." })
    if (!isValidEmail(email)) return res.status(400).json({ error: 'Email manzilini to‘g‘ri kiriting.' })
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
        email,
        passwordHash,
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString()
      }
      db.owner = owner
      db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > Date.now())
      db.sessions.push(sessionRecord(tokenHash, owner.id, req.body?.persistent === true))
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
    if (['console', 'tenant', 'unknown'].includes(tenantRequestHost(req).kind)) {
      return res.status(403).json({ error: 'Bu manzilda ro‘yxatdan o‘tish yopilgan.' })
    }
    if (req.body?.legalConsentAccepted !== true) {
      return res.status(400).json({ error: 'Markaz yaratish uchun ommaviy oferta va maxfiylik siyosatiga rozilik bering.' })
    }
    const companyName = cleanString(req.body.companyName, 140)
    const fullName = cleanString(req.body.fullName, 100)
    const login = normalizeLogin(req.body.login)
    const password = String(req.body.password || '')
    const phone = normalizePhone(req.body.phone)
    const email = normalizeEmail(req.body.email)
    const emailChallengeId = String(req.body.emailChallengeId || '')

    if (companyName.length < 2) return res.status(400).json({ error: "Markaz nomini kiriting." })
    if (fullName.length < 3) return res.status(400).json({ error: "Ism va familiyani to'liq kiriting." })
    if (!isValidEmail(email)) return res.status(400).json({ error: 'Email manzilini to‘g‘ri kiriting.' })
    if (!/^[A-Za-z0-9_-]{32}$/.test(emailChallengeId)) {
      return res.status(400).json({ error: 'Avval email manzilingizni tasdiqlang.' })
    }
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
      const emailChallenge = (db.emailVerificationChallenges || []).find((entry) =>
        entry.id === emailChallengeId && entry.purpose === 'free-signup'
      )
      if (
        !emailChallenge ||
        normalizeEmail(emailChallenge.email) !== email ||
        !emailChallenge.verifiedAt ||
        emailChallenge.usedAt ||
        new Date(emailChallenge.expiresAt).getTime() <= Date.now()
      ) {
        const error = new Error('Avval email manzilingizni tasdiqlang.')
        error.status = 400
        throw error
      }
      const pricingEnabled = db.settings?.pricingEnabled !== false
      const plan = (db.settings?.pricingPlans || []).find((entry) => entry.id === 'free') || (db.settings?.pricingPlans || [])[0]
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
      const freeUntil = pricingEnabled ? addMonths(todayISO(), 3) : addMonths(todayISO(), 1200)
      const subscription = {
        billingPeriod: 'monthly',
        trial: false,
        paidThrough: freeUntil,
        paymentDetails: {},
        lastPaymentAt: null,
        history: [{
          id: newId(),
          action: pricingEnabled ? 'free-started' : 'free-unlimited-started',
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
      subscription.free = true
      subscription.planId = pricingEnabled ? (plan.id || 'free') : 'free-unlimited'
      subscription.planName = pricingEnabled ? (plan.name || 'Bepul') : 'Cheksiz bepul'
      subscription.maxStudents = 0
      subscription.maxTeachers = 0
      subscription.maxBranches = 0
      subscription.modules = Object.fromEntries(Object.keys(plan.modules || {}).map((key) => [key, true]))
      const company = {
        id: companyId,
        name: companyName,
        tenantSlug: uniqueTenantSlug(db.companies, companyName),
        label: cleanString(db.settings?.companyLabel || 'markaz', 30),
        phone,
        email,
        address: '',
        status: 'active',
        createdAt,
        createdBy: bossId,
        legalConsent: {
          publicOfferVersion: '2026-12-17',
          privacyPolicyVersion: '2026-12-17',
          acceptedAt: createdAt,
          acceptedByUserId: bossId
        },
        subscription,
        payments: []
      }
      const boss = {
        id: bossId,
        role: 'boshliq',
        fullName,
        login,
        phone,
        email,
        passwordHash,
        companyId,
        createdAt,
        createdBy: bossId,
        lastLoginAt: createdAt
      }
      db.companies.push(company)
      db.users.push(boss)
      emailChallenge.usedAt = createdAt
      db.sessions = db.sessions.filter((session) => new Date(session.expiresAt).getTime() > Date.now())
      db.sessions.push(sessionRecord(tokenHash, boss.id, req.body?.persistent === true))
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

router.post('/register-free/email-code/request', async (req, res, next) => {
  try {
    if (['console', 'tenant', 'unknown'].includes(tenantRequestHost(req).kind)) {
      return res.status(403).json({ error: 'Bu manzilda ro‘yxatdan o‘tish yopilgan.' })
    }
    const email = normalizeEmail(req.body?.email)
    if (!isValidEmail(email)) return res.status(400).json({ error: 'Email manzilini to‘g‘ri kiriting.' })

    checkResetRateLimit(`free-signup:${email}`)
    const secret = resetSecret()
    const challengeId = crypto.randomBytes(24).toString('base64url')
    const code = String(crypto.randomInt(100000, 1000000))
    await sendEmail(
      email,
      'EduNur — email tasdiqlash kodi',
      `EduNur bepul tarifda ro‘yxatdan o‘tish kodi: ${code}.\nKod 10 daqiqa amal qiladi. Uni hech kimga bermang.`
    )
    await mutateDatabase((db) => {
      db.emailVerificationChallenges = (db.emailVerificationChallenges || [])
        .filter((entry) => new Date(entry.expiresAt).getTime() > Date.now() && !entry.usedAt)
        .slice(-99)
      db.emailVerificationChallenges.push({
        id: challengeId,
        purpose: 'free-signup',
        email,
        codeHash: passwordResetCodeHash(challengeId, code, secret),
        attempts: 0,
        verifiedAt: null,
        usedAt: null,
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString()
      })
    })
    res.json({
      challengeId,
      maskedEmail: maskResetEmail(email),
      message: 'Tasdiqlash kodi email manziliga yuborildi.'
    })
  } catch (error) {
    next(error)
  }
})

router.post('/register-free/email-code/verify', async (req, res, next) => {
  try {
    if (['console', 'tenant', 'unknown'].includes(tenantRequestHost(req).kind)) {
      return res.status(403).json({ error: 'Bu manzilda ro‘yxatdan o‘tish yopilgan.' })
    }
    const challengeId = String(req.body?.challengeId || '')
    const code = String(req.body?.code || '')
    if (!/^[A-Za-z0-9_-]{32}$/.test(challengeId) || !/^\d{6}$/.test(code)) {
      throw emailVerificationError()
    }
    const secret = resetSecret()
    const verified = await mutateDatabase((db) => {
      const challenge = (db.emailVerificationChallenges || []).find((entry) =>
        entry.id === challengeId && entry.purpose === 'free-signup'
      )
      if (
        !challenge ||
        challenge.usedAt ||
        new Date(challenge.expiresAt).getTime() <= Date.now() ||
        challenge.attempts >= 5
      ) return false
      if (!passwordResetCodeMatches(challenge, code, secret)) {
        challenge.attempts += 1
        return false
      }
      challenge.verifiedAt = challenge.verifiedAt || new Date().toISOString()
      return true
    })
    if (!verified) throw emailVerificationError()
    res.json({ verified: true, message: 'Email manzili tasdiqlandi.' })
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
    const hostProblem = hostAccountProblem(req, user, company)
    if (hostProblem) return res.status(403).json({ error: hostProblem })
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

    if (user.twoFactor?.enabled) {
      const challengeId = crypto.randomBytes(24).toString('base64url')
      const method = user.twoFactor.method === 'password' ? 'password' : 'totp'
      await mutateDatabase((db2) => {
        const liveOwner = db2.owner && db2.owner.id === user.id ? db2.owner : null
        const liveUser = liveOwner || db2.users.find((entry) => entry.id === user.id && !entry.deletedAt)
        if (!liveUser) {
          const error = new Error('Hisob faol emas.')
          error.status = 401
          throw error
        }
        if (!liveUser.twoFactor?.enabled) return
        db2.twoFactorChallenges = (db2.twoFactorChallenges || [])
          .filter((entry) => new Date(entry.expiresAt).getTime() > Date.now() && !entry.usedAt)
          .slice(-99)
        db2.twoFactorChallenges.push({
          id: challengeId,
          userId: liveUser.id,
          method,
          persistent: req.body?.persistent === true,
          attempts: 0,
          createdAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString()
        })
      })
      return res.json({
        twoFactorRequired: true,
        challengeId,
        method,
        message: method === 'password'
          ? '2FA parolini kiriting.'
          : 'Ikki bosqichli tasdiqlash kodini kiriting.'
      })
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
      db2.sessions.push(sessionRecord(tokenHash, liveUser.id, req.body?.persistent === true))
      logActivity(db2, liveUser.id, liveUser.role, 'login', `${liveUser.fullName} tizimga kirdi`)
      return accountPayload(db2, liveUser)
    })

    res.json({ message: 'Tizimga muvaffaqiyatli kirdingiz.', token, account: payload })
  } catch (error) {
    next(error)
  }
})

router.post('/login/2fa', async (req, res, next) => {
  try {
    const challengeId = String(req.body?.challengeId || '')
    const code = String(req.body?.code || '')
    if (!/^[A-Za-z0-9_-]{32}$/.test(challengeId) || !code.trim()) {
      throw twoFactorError()
    }
    const { token, tokenHash } = issueToken()
    const outcome = await mutateDatabase(async (db) => {
      const challenge = (db.twoFactorChallenges || []).find((entry) => entry.id === challengeId)
      if (!challenge || challenge.usedAt || new Date(challenge.expiresAt).getTime() <= Date.now() || challenge.attempts >= 5) {
        return { error: 'Tasdiqlash sessiyasi yaroqsiz yoki muddati tugagan. Qaytadan login qiling.' }
      }
      const liveOwner = db.owner && db.owner.id === challenge.userId ? db.owner : null
      const liveUser = liveOwner || db.users.find((entry) => entry.id === challenge.userId && !entry.deletedAt)
      if (!liveUser) return { error: 'Hisob faol emas.' }
      const company = liveUser.role === 'owner'
        ? null
        : db.companies.find((entry) => entry.id === liveUser.companyId && !entry.deletedAt)
      const hostProblem = hostAccountProblem(req, liveUser, company)
      if (hostProblem) {
        const error = new Error(hostProblem)
        error.status = 403
        throw error
      }
      const verified = await verifyUserTwoFactorAsync(liveUser, code)
      if (!verified.ok) {
        challenge.attempts += 1
        if (challenge.attempts >= 5) challenge.usedAt = new Date().toISOString()
        return { error: 'Ikki bosqichli tasdiqlash kodi yoki paroli noto‘g‘ri.' }
      }
      if (verified.method === 'recovery' && Array.isArray(liveUser.twoFactor?.recoveryCodeHashes)) {
        liveUser.twoFactor.recoveryCodeHashes.splice(verified.recoveryIndex, 1)
      }
      challenge.usedAt = new Date().toISOString()
      liveUser.lastLoginAt = new Date().toISOString()
      db.sessions = db.sessions.filter((session) => new Date(session.expiresAt).getTime() > Date.now())
      db.sessions.push(sessionRecord(tokenHash, liveUser.id, challenge.persistent === true))
      logActivity(db, liveUser.id, liveUser.role, 'login', `${liveUser.fullName} tizimga 2FA bilan kirdi`)
      return { payload: accountPayload(db, liveUser) }
    })
    if (outcome.error) throw twoFactorError(outcome.error)
    res.json({ message: 'Tizimga muvaffaqiyatli kirdingiz.', token, account: outcome.payload })
  } catch (error) {
    next(error)
  }
})

router.get('/2fa', authRequired, async (req, res) => {
  res.json({
    twoFactor: publicTwoFactorStatus(req.user),
    account: req.user.login || req.user.fullName || ''
  })
})

router.post('/2fa/setup', authRequired, async (req, res, next) => {
  try {
    if (req.user.twoFactor?.enabled) {
      return res.status(409).json({ error: '2FA allaqachon yoqilgan.' })
    }
    const secret = generateBase32Secret()
    const encrypted = encryptTwoFactorSecret(secret)
    const createdAt = new Date().toISOString()
    await mutateDatabase((db) => {
      const target = req.user.role === 'owner'
        ? db.owner
        : db.users.find((entry) => entry.id === req.user.id && !entry.deletedAt)
      if (!target) {
        const error = new Error('Hisob topilmadi.')
        error.status = 404
        throw error
      }
      target.twoFactorPending = {
        secret: encrypted,
        createdAt,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString()
      }
    })
    res.json({
      message: 'QR kodni skanerlang yoki kalitni qo‘lda kiriting.',
      secret,
      otpauthUrl: otpauthUrl(secret, req.user.login || req.user.fullName || 'account')
    })
  } catch (error) {
    next(error)
  }
})

router.post('/2fa/enable', authRequired, async (req, res, next) => {
  try {
    const code = String(req.body?.code || '')
    if (!/^\d{6}$/.test(code.trim())) {
      return res.status(400).json({ error: '6 xonali tasdiqlash kodini kiriting.' })
    }
    const pending = req.user.twoFactorPending
    if (!pending?.secret || !pending.expiresAt || new Date(pending.expiresAt).getTime() <= Date.now()) {
      return res.status(400).json({ error: '2FA sozlash muddati tugagan. Qaytadan boshlang.' })
    }
    const secret = decryptTwoFactorSecret(pending.secret)
    if (!verifyTotp(secret, code.trim())) {
      return res.status(400).json({ error: 'Tasdiqlash kodi noto‘g‘ri. Autentifikator ilovasidagi yangi kodni kiriting.' })
    }
    const recoveryCodes = generateRecoveryCodes()
    await mutateDatabase((db) => {
      const target = req.user.role === 'owner'
        ? db.owner
        : db.users.find((entry) => entry.id === req.user.id && !entry.deletedAt)
      if (!target) {
        const error = new Error('Hisob topilmadi.')
        error.status = 404
        throw error
      }
      const livePending = target.twoFactorPending
      if (!livePending?.secret || livePending.createdAt !== pending.createdAt) {
        const error = new Error('2FA sozlash sessiyasi o‘zgargan. Qaytadan boshlang.')
        error.status = 409
        throw error
      }
      target.twoFactor = {
        enabled: true,
        method: 'totp',
        secret: livePending.secret,
        recoveryCodeHashes: recoveryCodes.map(hashRecoveryCode),
        enabledAt: new Date().toISOString()
      }
      delete target.twoFactorPending
      logActivity(db, target.id, target.role, 'two-factor-enabled', `${target.fullName} 2FA himoyasini yoqdi`)
    })
    const fresh = await readDatabase()
    const account = fresh.owner?.id === req.user.id ? fresh.owner : fresh.users.find((entry) => entry.id === req.user.id)
    res.json({
      message: '2FA muvaffaqiyatli yoqildi. Zaxira kodlarini xavfsiz joyda saqlang.',
      recoveryCodes,
      twoFactor: publicTwoFactorStatus(account)
    })
  } catch (error) {
    next(error)
  }
})

router.post('/2fa/enable-password', authRequired, async (req, res, next) => {
  try {
    if (req.user.twoFactor?.enabled) {
      return res.status(409).json({ error: '2FA allaqachon yoqilgan.' })
    }
    const password = String(req.body?.password || '')
    const confirmPassword = String(req.body?.confirmPassword ?? req.body?.password ?? '')
    const problem = twoFactorPasswordProblem(password, req.user.login || '')
    if (problem) return res.status(400).json({ error: problem })
    if (password !== confirmPassword) {
      return res.status(400).json({ error: '2FA parollari mos kelmadi.' })
    }
    if (await bcrypt.compare(password, req.user.passwordHash)) {
      return res.status(400).json({ error: '2FA paroli hisob parolidan farq qilishi kerak.' })
    }
    const passwordHash = await hashTwoFactorPassword(password)
    const recoveryCodes = generateRecoveryCodes()
    await mutateDatabase((db) => {
      const target = req.user.role === 'owner'
        ? db.owner
        : db.users.find((entry) => entry.id === req.user.id && !entry.deletedAt)
      if (!target) {
        const error = new Error('Hisob topilmadi.')
        error.status = 404
        throw error
      }
      target.twoFactor = {
        enabled: true,
        method: 'password',
        passwordHash,
        recoveryCodeHashes: recoveryCodes.map(hashRecoveryCode),
        enabledAt: new Date().toISOString()
      }
      delete target.twoFactorPending
      logActivity(db, target.id, target.role, 'two-factor-enabled', `${target.fullName} 2FA parolini yoqdi`)
    })
    const fresh = await readDatabase()
    const account = fresh.owner?.id === req.user.id ? fresh.owner : fresh.users.find((entry) => entry.id === req.user.id)
    res.json({
      message: '2FA paroli yoqildi. Zaxira kodlarini xavfsiz joyda saqlang.',
      recoveryCodes,
      twoFactor: publicTwoFactorStatus(account)
    })
  } catch (error) {
    next(error)
  }
})

router.post('/2fa/disable', authRequired, async (req, res, next) => {
  try {
    const password = String(req.body?.password || '')
    const code = String(req.body?.code || '')
    const passwordOk = await bcrypt.compare(password, req.user.passwordHash)
    if (!passwordOk) return res.status(400).json({ error: 'Joriy parol noto‘g‘ri.' })
    if (!req.user.twoFactor?.enabled) return res.status(409).json({ error: '2FA yoqilmagan.' })
    if (!code.trim()) return res.status(400).json({ error: '2FA kodi, paroli yoki zaxira kodini kiriting.' })
    const verified = await verifyUserTwoFactorAsync(req.user, code)
    if (!verified.ok) return res.status(400).json({ error: '2FA kodi yoki paroli noto‘g‘ri.' })
    await mutateDatabase((db) => {
      const target = req.user.role === 'owner'
        ? db.owner
        : db.users.find((entry) => entry.id === req.user.id && !entry.deletedAt)
      if (!target) {
        const error = new Error('Hisob topilmadi.')
        error.status = 404
        throw error
      }
      delete target.twoFactor
      delete target.twoFactorPending
      logActivity(db, target.id, target.role, 'two-factor-disabled', `${target.fullName} 2FA himoyasini o‘chirdi`)
    })
    res.json({ message: '2FA o‘chirildi.', twoFactor: publicTwoFactorStatus(null) })
  } catch (error) {
    next(error)
  }
})

router.post('/password-reset/request', async (req, res, next) => {
  try {
    const login = normalizeLogin(req.body?.login)
    const email = normalizeEmail(req.body?.email)
    if (!login || login.length > 32 || !isValidEmail(email)) {
      return res.status(400).json({ error: 'Login va hisobga ulangan email manzilini kiriting.' })
    }

    checkResetRateLimit(login)
    const secret = resetSecret()
    const db = await readDatabase()
    const account = findPasswordResetAccount(db, login)
    const emailMatches = account?.email && normalizeEmail(account.email) === email
    const challengeId = crypto.randomBytes(24).toString('base64url')
    const code = String(crypto.randomInt(100000, 1000000))
    const challenge = {
      id: challengeId,
      userId: emailMatches ? account.id : null,
      codeHash: passwordResetCodeHash(challengeId, code, secret),
      attempts: 0,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString()
    }

    if (emailMatches) {
      await sendEmail(
        account.email,
        'EduNur — parolni tiklash kodi',
        `EduNur parolni tiklash kodi: ${code}.\nKod 10 daqiqa amal qiladi. Uni hech kimga bermang.`
      )
    }

    await mutateDatabase((currentDb) => {
      currentDb.passwordResetChallenges = (currentDb.passwordResetChallenges || [])
        .filter((entry) => new Date(entry.expiresAt).getTime() > Date.now())
        .slice(-99)
      currentDb.passwordResetChallenges.push(challenge)
    })

    res.json({
      challengeId,
      maskedEmail: emailMatches ? maskResetEmail(account.email) : maskResetEmail(email),
      message: 'Agar login va email mos bo‘lsa, tiklash kodi email orqali yuborildi.'
    })
  } catch (error) {
    next(error)
  }
})

router.post('/password-reset/confirm', async (req, res, next) => {
  try {
    const challengeId = String(req.body?.challengeId || '')
    const code = String(req.body?.code || '')
    const newPassword = String(req.body?.newPassword || '')
    const passwordError = passwordProblem(newPassword)
    if (!challengeId || !/^[A-Za-z0-9_-]{32}$/.test(challengeId)) {
      return res.status(400).json({ error: 'Tiklash so‘rovi yaroqsiz.' })
    }
    if (passwordError) return res.status(400).json({ error: passwordError })
    const secret = resetSecret()

    const initialDb = await readDatabase()
    const initialChallenge = (initialDb.passwordResetChallenges || []).find((entry) => entry.id === challengeId)
    if (!initialChallenge) throw passwordResetError()
    if (
      !initialChallenge.userId ||
      new Date(initialChallenge.expiresAt).getTime() <= Date.now() ||
      initialChallenge.attempts >= 5 ||
      !passwordResetCodeMatches(initialChallenge, code, secret)
    ) {
      if (initialChallenge.attempts < 5) {
        await mutateDatabase((db) => {
          const challenge = (db.passwordResetChallenges || []).find((entry) => entry.id === challengeId)
          if (challenge && challenge.attempts < 5) challenge.attempts += 1
        })
      }
      throw passwordResetError()
    }

    const passwordHash = await bcrypt.hash(newPassword, 12)
    const updated = await mutateDatabase((db) => {
      const challenge = (db.passwordResetChallenges || []).find((entry) => entry.id === challengeId)
      if (
        !challenge ||
        !challenge.userId ||
        new Date(challenge.expiresAt).getTime() <= Date.now() ||
        challenge.attempts >= 5 ||
        !passwordResetCodeMatches(challenge, code, secret)
      ) {
        if (challenge && challenge.attempts < 5) challenge.attempts += 1
        return false
      }

      const account = challenge.userId === db.owner?.id
        ? db.owner
        : db.users.find((user) => user.id === challenge.userId && !user.deletedAt)
      if (!account) return false

      account.passwordHash = passwordHash
      account.passwordChangedAt = new Date().toISOString()
      db.sessions = db.sessions.filter((session) => session.userId !== account.id)
      db.passwordResetChallenges = (db.passwordResetChallenges || []).filter((entry) => entry.userId !== account.id)
      logActivity(db, account.id, account.role, 'password-reset-by-email', 'Parol email kodi orqali tiklandi')
      return true
    })
    if (!updated) throw passwordResetError()
    res.json({ message: 'Parol yangilandi. Endi yangi parol bilan tizimga kiring.' })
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
