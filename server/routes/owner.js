import express from 'express'
import bcrypt from 'bcryptjs'
import path from 'node:path'
import fs from 'node:fs/promises'
import { readDatabase, mutateDatabase, newId, publicUser, companySummary, RECEIPT_DIR } from '../db.js'
import { authRequired, ownerOnly } from '../auth.js'
import { buildAssistantContext } from '../ai-assistant.js'
import { aiBriefingHandler, aiChatHandler, aiHistoryClearHandler, aiHistoryHandler, aiReportHandler } from '../ai-http.js'
import { executeAiAction, listAiActions, undoAiAction } from '../ai-actions.js'
import {
  MODULE_KEYS,
  applyPlanModules,
  applyPlanToSubscription,
  cleanModuleMap,
  planModules,
  replaceLegacyCoinName
} from '../features.js'
import {
  normalizeLogin,
  isValidLogin,
  passwordProblem,
  cleanString,
  phoneProblem,
  normalizePhone,
  todayISO,
  addDays,
  addMonths,
  isValidISODate,
  safeNumber,
  nonNegativeNumberProblem,
  randomPassword,
  logActivity,
  subscriptionState,
  freezeSubscription,
  resumeSubscription
} from '../utils.js'
import { isValidSupportTelegramLink } from '../support-link.js'
import { billingPeriod as normalizeBillingPeriod, billingPlanAmount, findBillingPlan } from '../billing-plans.js'
import { isValidEmail, normalizeEmail } from '../password-reset.js'
import { seedDemoCenter } from '../demo-center-seed.js'
import {
  disconnectOwnerTelegramAccount,
  publicOwnerTelegramAccount,
  requestOwnerTelegramLoginCode,
  resendOwnerTelegramLoginCode,
  submitOwnerTelegramLoginCode
} from '../owner-telegram-account.js'
import { refreshOwnerTelegramAssistant, stopOwnerTelegramAssistant } from '../owner-telegram-assistant.js'

const router = express.Router()
router.use(authRequired, ownerOnly)
function ownerAiResolver(req) {
  return {
    role: 'owner',
    actorRole: 'owner',
    identityKey: `owner:${req.user?.id || ''}`,
    context: buildAssistantContext('owner', 'owner', req.db),
    userId: req.user?.id || null,
    db: req.db
  }
}

router.post('/ai/chat', aiChatHandler(ownerAiResolver))
router.post('/ai/history', aiHistoryHandler(ownerAiResolver))
router.post('/ai/history/clear', aiHistoryClearHandler(ownerAiResolver))
router.post('/ai/briefing', aiBriefingHandler(ownerAiResolver))
router.post('/ai/report', aiReportHandler(ownerAiResolver))

router.post('/ai/actions', async (req, res, next) => {
  try {
    const result = await executeAiAction({
      req,
      role: 'owner',
      actorRole: 'owner',
      action: req.body?.action,
      scope: { kind: 'owner', userId: req.user.id }
    })
    res.json({
      message: result.message,
      result: result.result,
      undoId: result.undoId,
      changeCount: result.changeCount
    })
  } catch (error) {
    next(error)
  }
})

router.get('/ai/actions', async (req, res, next) => {
  try {
    const actions = await listAiActions({ kind: 'owner', userId: req.user.id, canSeeAll: true })
    res.json({ actions })
  } catch (error) {
    next(error)
  }
})

router.post('/ai/actions/:id/undo', async (req, res, next) => {
  try {
    const result = await undoAiAction({
      id: req.params.id,
      kind: 'owner',
      userId: req.user.id,
      canUndoAll: true,
      actorRole: 'owner'
    })
    res.json(result)
  } catch (error) {
    next(error)
  }
})

function activeLoginTaken(db, login) {
  return Boolean(
    (db.owner && db.owner.login === login) ||
    db.users.some((u) => u.login === login && !u.deletedAt)
  )
}

function ownerOverview(db) {
  const companies = db.companies.filter((c) => !c.deletedAt)
  const statuses = companies.map((company) => subscriptionState(company))
  const active = statuses.filter((status) => status.active)
  const frozen = statuses.filter((status) => status.frozen)
  const expired = statuses.filter((status) => !status.active && !status.frozen)
  const allPayments = companies.flatMap((c) => (c.payments || []).map((p) => ({ ...p, companyId: c.id, companyName: c.name })))
  const pending = allPayments.filter((p) => p.status === 'pending')
  const approved = allPayments.filter((p) => p.status === 'approved')
  const monthPrefix = todayISO().slice(0, 7)
  const monthlyRevenue = approved
    .filter((p) => String(p.reviewedAt || p.submittedAt || '').slice(0, 7) === monthPrefix)
    .reduce((sum, p) => sum + Number(p.amount || 0), 0)
  const totalStudents = db.students.filter((s) => !s.deletedAt).length
  return {
    companies: companies.length,
    activeSubscriptions: active.length,
    frozenSubscriptions: frozen.length,
    expiredSubscriptions: expired.length,
    pendingPayments: pending.length,
    monthlyRevenue,
    totalStudents,
    totalUsers: db.users.filter((u) => !u.deletedAt).length,
    newMessages: db.contactMessages.filter((m) => m.status === 'yangi').length,
    recentCompanies: companies
      .slice()
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .slice(0, 5)
      .map((c) => companySummary(db, c)),
    recentPayments: pending
      .slice()
      .sort((a, b) => String(b.submittedAt).localeCompare(String(a.submittedAt)))
      .slice(0, 5)
  }
}

router.get('/overview', async (req, res) => {
  res.json({ overview: ownerOverview(req.db) })
})

router.get('/reports', async (req, res) => {
  const reports = (req.db.ownerReports || [])
    .slice()
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .slice(0, 30)
  res.json({ reports })
})

router.get('/companies', async (req, res) => {
  const companies = req.db.companies
    .filter((c) => !c.deletedAt)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .map((c) => companySummary(req.db, c))
  res.json({ companies })
})

router.post('/companies', async (req, res, next) => {
  try {
    const companyName = cleanString(req.body.companyName, 140)
    const bossFullName = cleanString(req.body.bossFullName, 100)
    const bossPhone = normalizePhone(req.body.bossPhone)
    const bossEmail = normalizeEmail(req.body.bossEmail)
    const login = normalizeLogin(req.body.login)
    const password = String(req.body.password || '')
    const label = cleanString(req.body.label || 'markaz', 30)
    const address = cleanString(req.body.address, 220)
    const paidThroughInput = cleanString(req.body.paidThrough, 10)
    const planId = cleanString(req.body.planId, 40)
    const billingPeriod = String(req.body.billingPeriod || 'monthly')
    const subscriptionType = String(req.body.subscriptionType || 'paid')
    if (!['paid', 'demo'].includes(subscriptionType)) return res.status(400).json({ error: "Obuna turini tanlang." })
    const pricingPlans = req.db.settings?.pricingPlans || []
    const selectedPlan = pricingPlans.find((plan) => plan.id === planId)
    if (!selectedPlan) return res.status(400).json({ error: "Tarifni tanlang yoki tarif sozlamalarini tekshiring." })
    if (!['monthly', 'yearly'].includes(billingPeriod)) return res.status(400).json({ error: "To‘lov davrini tanlang." })
    const monthlyFee = safeNumber(selectedPlan.monthlyPrice, 0)
    const yearlyDiscount = Number(req.db.settings?.pricingYearlyDiscount || 0)
    const billingAmount = subscriptionType === 'demo' ? 0 : billingPeriod === 'yearly'
      ? Math.round((monthlyFee * 12 * (1 - yearlyDiscount / 100)) / 1000) * 1000
      : monthlyFee
    const cardNumber = cleanString(req.body.cardNumber, 40)
    const cardholderName = cleanString(req.body.cardholderName, 100)
    const paymentNote = cleanString(req.body.paymentNote, 300)

    if (companyName.length < 2) return res.status(400).json({ error: "Markaz nomini kiriting." })
    if (bossFullName.length < 3) return res.status(400).json({ error: "Rahbar ismini to'liq kiriting." })
    const phoneErr = phoneProblem(bossPhone)
    if (phoneErr) return res.status(400).json({ error: phoneErr.replace('Telefon', 'Rahbar telefoni') })
    if (!isValidEmail(bossEmail)) return res.status(400).json({ error: 'Rahbar email manzilini to‘g‘ri kiriting.' })
    if (!isValidLogin(login)) {
      return res.status(400).json({ error: "Login 3–32 belgidan iborat bo'lib, faqat harf, raqam, nuqta, chiziqcha va pastki chiziqdan tashkil topsin." })
    }
    const passErr = passwordProblem(password)
    if (passErr) return res.status(400).json({ error: passErr })
    if (paidThroughInput && !isValidISODate(paidThroughInput)) {
      return res.status(400).json({ error: "To'lov amal qilish sanasi noto'g'ri." })
    }
    const passwordHash = await bcrypt.hash(password, 12)
    const result = await mutateDatabase((db) => {
      if (activeLoginTaken(db, login)) {
        const error = new Error('Bu login band. Boshqa login tanlang.')
        error.status = 409
        throw error
      }
      const createdAt = new Date().toISOString()
      const periodMonths = billingPeriod === 'yearly' ? 12 : 1
      const paidThrough = subscriptionType === 'demo'
        ? addDays(todayISO(), 14)
        : paidThroughInput || addMonths(todayISO(), periodMonths)
      const company = {
        id: newId(),
        name: companyName,
        label: label || 'markaz',
        phone: bossPhone,
        email: bossEmail,
        address,
        status: 'active',
        createdAt,
        createdBy: req.user.id,
        subscription: {
          monthlyFee,
          billingAmount,
          billingPeriod,
          trial: subscriptionType === 'demo',
          free: selectedPlan.id === 'free',
          trialStartedAt: subscriptionType === 'demo' ? createdAt : null,
          planId: selectedPlan.id,
          planName: selectedPlan.name,
          maxStudents: Number(selectedPlan.maxStudents ?? 0),
          maxTeachers: Number(selectedPlan.maxTeachers ?? 0),
          maxBranches: Number(selectedPlan.maxBranches ?? 0),
          faceAttendance: Boolean(selectedPlan.faceAttendance),
          studentPortal: Boolean(selectedPlan.studentPortal),
          educoin: Boolean(selectedPlan.educoin),
          modules: planModules(selectedPlan),
          paidThrough,
          paymentDetails: {
            cardNumber: cardNumber || req.db.settings.cardNumber,
            cardholderName: cardholderName || req.db.settings.cardholderName,
            note: paymentNote || req.db.settings.paymentNote
          },
          lastPaymentAt: null,
          history: [
            {
              id: newId(),
              action: subscriptionType === 'demo' ? 'demo-started' : 'created',
              paidThrough,
              monthlyFee,
              billingAmount,
              billingPeriod,
              at: createdAt,
              by: req.user.id
            }
          ]
        },
        payments: []
      }
      const boss = {
        id: newId(),
        role: 'boshliq',
        fullName: bossFullName,
        login,
        phone: bossPhone,
        email: bossEmail,
        passwordHash,
        companyId: company.id,
        createdAt,
        createdBy: req.user.id,
        lastLoginAt: null
      }
      db.companies.push(company)
      db.users.push(boss)
      if (subscriptionType === 'demo') seedDemoCenter(db, company, boss, createdAt)
      logActivity(db, req.user.id, 'owner', 'company-created', `${companyName} markazi va ${bossFullName} rahbari yaratildi`)
      return { company: companySummary(db, company), credentials: { login, password } }
    })
    res.status(201).json({
      message: "Markaz va rahbar hisobi yaratildi. Parolni hoziroq saqlang — u boshqa ko'rsatilmaydi.",
      ...result
    })
  } catch (error) {
    next(error)
  }
})

router.get('/companies/:id', async (req, res, next) => {
  try {
    const company = req.db.companies.find((c) => c.id === req.params.id && !c.deletedAt)
    if (!company) return res.status(404).json({ error: 'Markaz topilmadi.' })
    const users = req.db.users
      .filter((u) => u.companyId === company.id && !u.deletedAt)
      .map(publicUser)
    res.json({
      company: companySummary(req.db, company),
      users,
      payments: (company.payments || [])
        .slice()
        .sort((a, b) => String(b.submittedAt).localeCompare(String(a.submittedAt)))
    })
  } catch (error) {
    next(error)
  }
})

router.patch('/companies/:id', async (req, res, next) => {
  try {
    const companyName = cleanString(req.body.companyName, 140)
    const label = cleanString(req.body.label, 30)
    const address = cleanString(req.body.address, 220)
    const phone = normalizePhone(req.body.phone)
    const status = req.body.status
    if (companyName && companyName.length < 2) return res.status(400).json({ error: "Markaz nomi juda qisqa." })
    if (phone) {
      const err = phoneProblem(phone)
      if (err) return res.status(400).json({ error: err })
    }
    if (status && !['active', 'disabled'].includes(status)) {
      return res.status(400).json({ error: "Holat noto'g'ri." })
    }
    const company = await mutateDatabase((db) => {
      const target = db.companies.find((c) => c.id === req.params.id && !c.deletedAt)
      if (!target) {
        const error = new Error('Markaz topilmadi.')
        error.status = 404
        throw error
      }
      if (companyName) target.name = companyName
      if (label) target.label = label
      if (req.body.address !== undefined) target.address = address
      if (req.body.phone !== undefined) target.phone = phone
      if (status) target.status = status
      logActivity(db, req.user.id, 'owner', 'company-updated', `${target.name} ma'lumotlari yangilandi`)
      return companySummary(db, target)
    })
    res.json({ message: 'Markaz ma’lumotlari yangilandi.', company })
  } catch (error) {
    next(error)
  }
})

router.patch('/companies/:id/subscription', async (req, res, next) => {
  try {
    const monthlyFee = req.body.monthlyFee
    const planId = req.body.planId === undefined ? undefined : cleanString(req.body.planId, 40)
    const selectedPlan = planId ? (req.db.settings?.pricingPlans || []).find((plan) => plan.id === planId) : null
    if (planId && !selectedPlan) return res.status(400).json({ error: "Tarif topilmadi." })
    const billingPeriod = req.body.billingPeriod
    if (billingPeriod !== undefined && !['monthly', 'yearly'].includes(billingPeriod)) {
      return res.status(400).json({ error: "To‘lov davri noto‘g‘ri." })
    }
    const paidThrough = req.body.paidThrough === null || req.body.paidThrough === '' ? null : String(req.body.paidThrough || '')
    const paymentDetails = req.body.paymentDetails || {}
    if (monthlyFee !== undefined) {
      const err = nonNegativeNumberProblem(monthlyFee, "Oylik to'lov")
      if (err) return res.status(400).json({ error: err })
    }
    if (paidThrough && !isValidISODate(paidThrough)) {
      return res.status(400).json({ error: "Amal qilish sanasi noto'g'ri." })
    }
    const cardNumber = cleanString(paymentDetails.cardNumber, 40)
    const cardholderName = cleanString(paymentDetails.cardholderName, 100)
    const note = cleanString(paymentDetails.note, 300)
    const result = await mutateDatabase((db) => {
      const target = db.companies.find((c) => c.id === req.params.id && !c.deletedAt)
      if (!target) {
        const error = new Error('Markaz topilmadi.')
        error.status = 404
        throw error
      }
      if (!target.subscription) target.subscription = {}
      const wasTrial = Boolean(target.subscription.trial)
      const isTrial = typeof req.body.trial === 'boolean' ? req.body.trial : wasTrial
      if (isTrial && !wasTrial) {
        const error = new Error('Demo sinovini faqat markaz yaratilganda boshlash mumkin.')
        error.status = 400
        throw error
      }
      if (selectedPlan) {
        applyPlanToSubscription(target.subscription, selectedPlan)
      } else if (monthlyFee !== undefined) {
        target.subscription.monthlyFee = Number(monthlyFee)
      }
      if (billingPeriod !== undefined) target.subscription.billingPeriod = billingPeriod
      target.subscription.billingPeriod ||= 'monthly'
      const discount = Number(db.settings?.pricingYearlyDiscount || 0)
      target.subscription.trial = isTrial
      if (isTrial) {
        target.subscription.billingAmount = 0
        target.subscription.trialStartedAt ||= new Date().toISOString()
        if (!wasTrial) target.subscription.paidThrough = addDays(todayISO(), 14)
      } else {
        target.subscription.trialStartedAt = null
        target.subscription.billingAmount = target.subscription.billingPeriod === 'yearly'
          ? Math.round((Number(target.subscription.monthlyFee || 0) * 12 * (1 - discount / 100)) / 1000) * 1000
          : Number(target.subscription.monthlyFee || 0)
        target.subscription.paidThrough = paidThrough
      }
      target.subscription.paymentDetails = {
        cardNumber,
        cardholderName,
        note
      }
      target.subscription.history = target.subscription.history || []
      target.subscription.history.unshift({
        id: newId(),
        action: wasTrial && !isTrial ? 'demo-converted-to-paid' : isTrial ? 'demo-updated' : 'subscription-updated',
        paidThrough,
        monthlyFee: Number(target.subscription.monthlyFee || 0),
        billingAmount: Number(target.subscription.billingAmount || 0),
        billingPeriod: target.subscription.billingPeriod,
        at: new Date().toISOString(),
        by: req.user.id
      })
      logActivity(db, req.user.id, 'owner', 'subscription-updated', `${target.name} obunasi yangilandi`)
      return companySummary(db, target)
    })
    res.json({ message: 'Obuna sozlamalari yangilandi.', company: result })
  } catch (error) {
    next(error)
  }
})

router.patch('/companies/:id/subscription/freeze', async (req, res, next) => {
  try {
    if (typeof req.body?.frozen !== 'boolean') {
      return res.status(400).json({ error: 'Muzlatilgan holat true yoki false bo‘lishi kerak.' })
    }
    const result = await mutateDatabase((db) => {
      const target = db.companies.find((company) => company.id === req.params.id && !company.deletedAt)
      if (!target) {
        const error = new Error('Markaz topilmadi.')
        error.status = 404
        throw error
      }
      if (!target.subscription) target.subscription = {}
      const at = new Date().toISOString()
      const transition = req.body.frozen
        ? freezeSubscription(target.subscription, at)
        : resumeSubscription(target.subscription, at)
      if (transition.error) {
        const error = new Error(transition.error)
        error.status = transition.status || 409
        throw error
      }
      const action = req.body.frozen ? 'subscription-frozen' : 'subscription-resumed'
      target.subscription.history ||= []
      target.subscription.history.unshift({
        id: newId(),
        action,
        paidThrough: target.subscription.paidThrough || null,
        frozenAt: target.subscription.frozenAt || null,
        pausedDays: transition.pausedDays,
        at,
        by: req.user.id
      })
      logActivity(
        db,
        req.user.id,
        'owner',
        action,
        `${target.name} obunasi ${req.body.frozen ? 'muzlatildi' : 'davom ettirildi'}`
      )
      return companySummary(db, target)
    })
    res.json({
      message: req.body.frozen ? 'Obuna muzlatildi.' : 'Obuna davom ettirildi.',
      company: result
    })
  } catch (error) {
    next(error)
  }
})

router.delete('/companies/:id', async (req, res, next) => {
  try {
    const result = await mutateDatabase((db) => {
      const target = db.companies.find((c) => c.id === req.params.id && !c.deletedAt)
      if (!target) {
        const error = new Error('Markaz topilmadi.')
        error.status = 404
        throw error
      }
      target.deletedAt = new Date().toISOString()
      for (const user of db.users) {
        if (user.companyId === target.id) user.deletedAt = new Date().toISOString()
      }
      db.sessions = db.sessions.filter((s) => {
        const user = db.users.find((u) => u.id === s.userId)
        return !user || !user.deletedAt
      })
      logActivity(db, req.user.id, 'owner', 'company-deleted', `${target.name} markazi o'chirildi`)
      return true
    })
    res.json({ message: "Markaz o'chirildi. Loginlar bo'shatildi.", deleted: result })
  } catch (error) {
    next(error)
  }
})

router.post('/users/:id/reset-password', async (req, res, next) => {
  try {
    const tempPassword = randomPassword()
    const passwordHash = await bcrypt.hash(tempPassword, 12)
    const user = await mutateDatabase((db) => {
      const target = db.users.find((u) => u.id === req.params.id && !u.deletedAt)
      if (!target) {
        const error = new Error('Foydalanuvchi topilmadi.')
        error.status = 404
        throw error
      }
      target.passwordHash = passwordHash
      target.passwordChangedAt = new Date().toISOString()
      target.mustChangePassword = true
      db.sessions = db.sessions.filter((s) => s.userId !== target.id)
      logActivity(db, req.user.id, 'owner', 'password-reset', `${target.fullName} parolini egasi yangiladi`)
      return publicUser(target)
    })
    res.json({
      message: "Yangi vaqtinchalik parol yaratildi. Uni foydalanuvchiga xavfsiz kanal orqali yetkazing.",
      password: tempPassword,
      user
    })
  } catch (error) {
    next(error)
  }
})

router.delete('/users/:id', async (req, res, next) => {
  try {
    const result = await mutateDatabase((db) => {
      const target = db.users.find((u) => u.id === req.params.id && !u.deletedAt)
      if (!target) {
        const error = new Error('Foydalanuvchi topilmadi.')
        error.status = 404
        throw error
      }
      target.deletedAt = new Date().toISOString()
      db.sessions = db.sessions.filter((s) => s.userId !== target.id)
      logActivity(db, req.user.id, 'owner', 'user-deleted', `${target.fullName} hisobi o'chirildi`)
      return true
    })
    res.json({ message: "Hisob o'chirildi. Login boshqa hisob uchun bo'sh.", deleted: result })
  } catch (error) {
    next(error)
  }
})

router.get('/payments', async (req, res) => {
  const status = String(req.query.status || 'all')
  const payments = req.db.companies
    .filter((c) => !c.deletedAt)
    .flatMap((company) =>
      (company.payments || []).map((payment) => ({
        ...payment,
        companyId: company.id,
        companyName: company.name,
        monthlyFee: company.subscription?.monthlyFee || 0,
        paidThrough: company.subscription?.paidThrough || null
      }))
    )
    .filter((p) => status === 'all' || p.status === status)
    .sort((a, b) => String(b.submittedAt).localeCompare(String(a.submittedAt)))
  res.json({ payments })
})

router.post('/payments/:id/review', async (req, res, next) => {
  try {
    const decision = String(req.body.decision || '')
    const reason = cleanString(req.body.reason, 500)
    if (!['approved', 'rejected'].includes(decision)) {
      return res.status(400).json({ error: "Qaror noto'g'ri. Faqat tasdiqlash yoki rad etish mumkin." })
    }
    if (decision === 'rejected' && reason.length < 3) {
      return res.status(400).json({ error: "Rad etish sababini ko'rsating." })
    }
    const result = await mutateDatabase((db) => {
      const company = db.companies.find((c) => (c.payments || []).some((p) => p.id === req.params.id) && !c.deletedAt)
      if (!company) {
        const error = new Error("To'lov topilmadi.")
        error.status = 404
        throw error
      }
      const payment = company.payments.find((p) => p.id === req.params.id)
      if (payment.status !== 'pending') {
        const error = new Error("Bu to'lov allaqachon ko'rib chiqilgan.")
        error.status = 409
        throw error
      }
      const at = new Date().toISOString()
      payment.status = decision
      payment.reviewedAt = at
      payment.reviewedBy = req.user.id
      payment.rejectionReason = decision === 'rejected' ? reason : ''
      payment.history = payment.history || []
      payment.history.push({
        status: decision,
        at,
        by: req.user.id,
        reason: decision === 'rejected' ? reason : ''
      })
      if (decision === 'approved') {
        if (!company.subscription) company.subscription = {}
        const selectedPlan = findBillingPlan(db, payment.planId)
          || findBillingPlan(db, company.subscription.planId)
        if (selectedPlan) applyPlanToSubscription(company.subscription, selectedPlan)
        const period = normalizeBillingPeriod(payment.billingPeriod || company.subscription.billingPeriod)
        company.subscription.billingPeriod = period
        const base = company.subscription.paidThrough && company.subscription.paidThrough > todayISO()
          ? company.subscription.paidThrough
          : todayISO()
        const periodMonths = period === 'yearly' ? 12 : 1
        company.subscription.paidThrough = addMonths(base, periodMonths)
        company.subscription.lastPaymentAt = at
        company.subscription.trial = false
        company.subscription.trialStartedAt = null
        const monthlyFee = Number(selectedPlan?.monthlyPrice ?? company.subscription.monthlyFee ?? payment.monthlyFee ?? 0)
        company.subscription.monthlyFee = monthlyFee
        company.subscription.billingAmount = selectedPlan
          ? billingPlanAmount(db, selectedPlan, period)
          : Number(payment.amount || monthlyFee)
        payment.planId = selectedPlan?.id || payment.planId || company.subscription.planId || ''
        payment.planName = selectedPlan?.name || payment.planName || company.subscription.planName || ''
        payment.billingPeriod = period
        payment.monthlyFee = monthlyFee
        company.subscription.history = company.subscription.history || []
        company.subscription.history.unshift({
          id: newId(),
          action: 'payment-approved',
          paymentId: payment.id,
          amount: payment.amount,
          planId: payment.planId,
          planName: payment.planName,
          paidThrough: company.subscription.paidThrough,
          billingPeriod: period,
          at,
          by: req.user.id
        })
        company.status = 'active'
      }
      logActivity(
        db,
        req.user.id,
        'owner',
        decision === 'approved' ? 'payment-approved' : 'payment-rejected',
        `${company.name} to'lovi ${decision === 'approved' ? 'tasdiqlandi' : 'rad etildi'}`
      )
      return {
        payment,
        company: companySummary(db, company),
        subscription: subscriptionState(company)
      }
    })
    res.json({
      message: decision === 'approved'
        ? result.subscription.frozen
          ? 'To‘lov tasdiqlandi. Obuna muzlatilgan, markaz kirishi platforma egasi davom ettirgandan keyin tiklanadi.'
          : "To'lov tasdiqlandi va markaz dostupi tiklandi."
        : "To'lov rad etildi. Sabab markazga ko'rsatiladi.",
      ...result
    })
  } catch (error) {
    next(error)
  }
})

router.get('/payments/:id/receipt', async (req, res, next) => {
  try {
    const company = req.db.companies.find((c) => (c.payments || []).some((p) => p.id === req.params.id) && !c.deletedAt)
    const payment = company?.payments.find((p) => p.id === req.params.id)
    if (!payment || !payment.receiptFile) return res.status(404).json({ error: 'Chek topilmadi.' })
    const filePath = path.join(RECEIPT_DIR, path.basename(payment.receiptFile))
    await fs.access(filePath)
    res.setHeader('Content-Type', payment.receiptMime || 'application/octet-stream')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Content-Disposition', `inline; filename="${path.basename(payment.receiptOriginalName || 'chek')}"`)
    res.sendFile(filePath)
  } catch (error) {
    if (error.code === 'ENOENT') return res.status(404).json({ error: 'Chek fayli topilmadi.' })
    next(error)
  }
})

router.get('/telegram-account', (req, res) => {
  res.json({ telegram: publicOwnerTelegramAccount(req.db) })
})

router.post('/telegram-account/send-code', async (req, res, next) => {
  try {
    const result = await requestOwnerTelegramLoginCode({
      apiId: req.body?.apiId,
      apiHash: req.body?.apiHash,
      phone: req.body?.phone
    })
    res.json({
      message: 'Tasdiqlash kodi Telegram ilovangizga yuborildi.',
      telegram: result.telegram
    })
  } catch (error) {
    next(error)
  }
})

router.post('/telegram-account/resend-code', async (req, res, next) => {
  try {
    const result = await resendOwnerTelegramLoginCode()
    res.json({
      message: 'Tasdiqlash kodi qayta yuborildi.',
      telegram: result.telegram
    })
  } catch (error) {
    next(error)
  }
})

router.post('/telegram-account/sign-in', async (req, res, next) => {
  try {
    const result = await submitOwnerTelegramLoginCode({
      code: req.body?.code,
      password: req.body?.password,
      actor: req.user
    })
    if (result.connected) {
      void refreshOwnerTelegramAssistant().catch(() => {})
    }
    res.json({
      message: result.requiresPassword
        ? 'Ikki bosqichli parolni kiriting.'
        : 'Telegram shaxsiy akkaunti ulandi. AI avtomatik javob faol.',
      ...result
    })
  } catch (error) {
    next(error)
  }
})

router.delete('/telegram-account', async (req, res, next) => {
  try {
    const telegram = await disconnectOwnerTelegramAccount(req.user)
    await stopOwnerTelegramAssistant('disconnected')
    res.json({ message: 'Telegram shaxsiy akkaunti uzildi.', telegram })
  } catch (error) {
    next(error)
  }
})

router.get('/settings', async (req, res) => {
  res.json({ settings: req.db.settings })
})

router.put('/settings', async (req, res, next) => {
  try {
    const fields = [
      'brandName', 'tagline', 'phone', 'secondaryPhone', 'email', 'telegram',
      'supportTelegramLink', 'ownerContactLink', 'address', 'workingHours', 'instagram', 'cardNumber',
      'cardholderName', 'paymentNote', 'companyLabel', 'heroStudents', 'heroCenters', 'heroCities',
      'pricingTitle', 'pricingDescription', 'pricingMonthlyLabel', 'pricingYearlyLabel', 'pricingFootnote'
    ]
    const limits = {
      brandName: 60, tagline: 160, phone: 30, secondaryPhone: 30, email: 120, telegram: 300,
      supportTelegramLink: 300, ownerContactLink: 300, address: 250, workingHours: 80, instagram: 300, cardNumber: 40,
      cardholderName: 100, paymentNote: 300, companyLabel: 30, heroStudents: 20, heroCenters: 20, heroCities: 20,
      pricingTitle: 120, pricingDescription: 400, pricingMonthlyLabel: 30, pricingYearlyLabel: 30, pricingFootnote: 300
    }
    const nextSettings = {}
    for (const field of fields) {
      if (req.body[field] !== undefined) nextSettings[field] = cleanString(req.body[field], limits[field])
    }
    if (req.body.pricingYearlyDiscount !== undefined) {
      const discount = Number(req.body.pricingYearlyDiscount)
      if (!Number.isInteger(discount) || discount < 0 || discount > 100) {
        return res.status(400).json({ error: "Yillik chegirma 0 dan 100 gacha bo'lishi kerak." })
      }
      nextSettings.pricingYearlyDiscount = discount
    }

    if (req.body.pricingEnabled !== undefined) {
      nextSettings.pricingEnabled = Boolean(req.body.pricingEnabled)
    }
    if (req.body.pricingPlans !== undefined) {
      if (!Array.isArray(req.body.pricingPlans) || req.body.pricingPlans.length < 1 || req.body.pricingPlans.length > 8) {
        return res.status(400).json({ error: "Kamida bitta va ko'pi bilan 8 ta tarif bo'lishi kerak." })
      }
      const ids = new Set()
      const plans = []
      for (const rawPlanInput of req.body.pricingPlans) {
        const rawPlan = replaceLegacyCoinName(rawPlanInput)
        const id = cleanString(rawPlan?.id, 40)
        const name = cleanString(rawPlan?.name, 60)
        const monthlyPrice = Number(rawPlan?.monthlyPrice)
        const features = Array.isArray(rawPlan?.features)
          ? rawPlan.features.map((feature) => cleanString(feature, 120)).filter(Boolean).slice(0, 12)
          : null
        const maxStudents = Number(rawPlan?.maxStudents)
        const maxTeachers = Number(rawPlan?.maxTeachers)
        const maxBranches = Number(rawPlan?.maxBranches)
        if (!id || ids.has(id) || !name || !Number.isSafeInteger(monthlyPrice) || monthlyPrice < 0 || !features ||
          !Number.isSafeInteger(maxStudents) || maxStudents < 0 || !Number.isSafeInteger(maxTeachers) || maxTeachers < 0 ||
          !Number.isSafeInteger(maxBranches) || maxBranches < 0) {
          return res.status(400).json({ error: "Tarif ma'lumotlari noto'g'ri. Nomi, narxi, limitlari va xususiyatlarini tekshiring." })
        }
        const providedModules = cleanModuleMap(rawPlan?.modules)
        const modules = Object.fromEntries(MODULE_KEYS.map((key) => [key, Boolean(providedModules[key])]))
        const faceAttendance = rawPlan?.faceAttendance !== undefined ? Boolean(rawPlan.faceAttendance) : Boolean(modules.faceAttendance)
        const studentPortal = rawPlan?.studentPortal !== undefined ? Boolean(rawPlan.studentPortal) : Boolean(modules.studentPortal)
        const educoin = rawPlan?.educoin !== undefined ? Boolean(rawPlan.educoin) : Boolean(modules.educoin)
        if (educoin && !studentPortal) {
          return res.status(400).json({ error: 'EduCoin ishlashi uchun tarifda o‘quvchi paneli ham yoqilgan bo‘lishi kerak.' })
        }
        modules.faceAttendance = faceAttendance
        modules.studentPortal = studentPortal
        modules.educoin = educoin
        ids.add(id)
        plans.push({
          id,
          name,
          description: cleanString(rawPlan?.description, 200),
          monthlyPrice,
          maxStudents,
          maxTeachers,
          maxBranches,
          faceAttendance,
          studentPortal,
          educoin,
          modules,
          features,
          cta: cleanString(rawPlan?.cta, 40),
          popular: Boolean(rawPlan?.popular),
          badge: cleanString(rawPlan?.badge, 40)
        })
      }
      nextSettings.pricingPlans = plans
    }
    if (nextSettings.phone) {
      const err = phoneProblem(nextSettings.phone)
      if (err) return res.status(400).json({ error: err })
    }
    if (nextSettings.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextSettings.email)) {
      return res.status(400).json({ error: "Email manzili noto'g'ri." })
    }
    if (nextSettings.ownerContactLink && !/^https?:\/\//.test(nextSettings.ownerContactLink)) {
      return res.status(400).json({ error: "Bog'lanish havolasi http yoki https bilan boshlanishi kerak." })
    }
    if (nextSettings.supportTelegramLink && !isValidSupportTelegramLink(nextSettings.supportTelegramLink)) {
      return res.status(400).json({ error: 'Qo‘llab-quvvatlash uchun xavfsiz Telegram havolasini kiriting.' })
    }
    const settings = await mutateDatabase((db) => {
      db.settings = { ...db.settings, ...nextSettings }
      if (nextSettings.pricingPlans) {
        const planMap = new Map(nextSettings.pricingPlans.map((plan) => [plan.id, plan]))
        for (const company of db.companies) {
          if (company.deletedAt || !company.subscription?.planId) continue
          const plan = planMap.get(company.subscription.planId)
          if (plan) applyPlanModules(company.subscription, plan)
        }
      }
      logActivity(db, req.user.id, 'owner', 'settings-updated', "Ommaviy aloqa ma'lumotlari yangilandi")
      return db.settings
    })
    res.json({ message: 'Sayt sozlamalari yangilandi.', settings })
  } catch (error) {
    next(error)
  }
})

router.get('/messages', async (req, res) => {
  const messages = req.db.contactMessages
    .slice()
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
  res.json({ messages })
})

router.patch('/messages/:id', async (req, res, next) => {
  try {
    const status = String(req.body.status || '')
    if (!['yangi', 'javob berildi'].includes(status)) {
      return res.status(400).json({ error: "Xabar holati noto'g'ri." })
    }
    const message = await mutateDatabase((db) => {
      const target = db.contactMessages.find((m) => m.id === req.params.id)
      if (!target) {
        const error = new Error('Xabar topilmadi.')
        error.status = 404
        throw error
      }
      target.status = status
      target.updatedAt = new Date().toISOString()
      return target
    })
    res.json({ message: 'Xabar holati yangilandi.', entry: message })
  } catch (error) {
    next(error)
  }
})

router.get('/learning-center-inquiries', (req, res) => {
  const companyNames = new Map((req.db.companies || []).map((company) => [company.id, company.name]))
  const inquiries = (req.db.learningCenterInquiries || [])
    .slice()
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .map((entry) => ({ ...entry, centerName: companyNames.get(entry.companyId) || entry.centerName }))
  res.json({ inquiries })
})

router.patch('/learning-center-inquiries/:id', async (req, res, next) => {
  try {
    const status = String(req.body?.status || '')
    if (!['yangi', 'javob berildi'].includes(status)) {
      return res.status(400).json({ error: 'Ariza holati noto‘g‘ri.' })
    }
    const inquiry = await mutateDatabase((db) => {
      const entry = (db.learningCenterInquiries || []).find((item) => item.id === req.params.id)
      if (!entry) {
        const error = new Error('Ariza topilmadi.')
        error.status = 404
        throw error
      }
      entry.status = status
      entry.updatedAt = new Date().toISOString()
      return entry
    })
    res.json({ message: 'Ariza holati yangilandi.', inquiry })
  } catch (error) {
    next(error)
  }
})

router.get('/activity', async (req, res) => {
  const action = cleanString(req.query.action, 80)
  const actorId = cleanString(req.query.actorId, 80)
  const from = cleanString(req.query.from, 10)
  const to = cleanString(req.query.to, 10)
  const query = cleanString(req.query.q, 120).toLocaleLowerCase()
  if (from && !isValidISODate(from)) return res.status(400).json({ error: 'Boshlanish sanasi noto‘g‘ri.' })
  if (to && !isValidISODate(to)) return res.status(400).json({ error: 'Tugash sanasi noto‘g‘ri.' })
  if (from && to && from > to) return res.status(400).json({ error: 'Sana oralig‘i noto‘g‘ri.' })
  const limitRaw = Number(req.query.limit)
  const offsetRaw = Number(req.query.offset)
  const limit = Number.isSafeInteger(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 200) : 50
  const offset = Number.isSafeInteger(offsetRaw) && offsetRaw >= 0 ? offsetRaw : 0
  const users = new Map((req.db.users || []).map((user) => [user.id, user]))
  const companies = new Map((req.db.companies || []).map((company) => [company.id, company]))
  const owner = req.db.owner || null
  const scoped = (req.db.activity || []).map((item) => {
    const actor = item.actorId === owner?.id ? owner : users.get(item.actorId)
    const companyId = item.companyId || actor?.companyId || ''
    return {
      ...item,
      companyId: companyId || null,
      companyName: companies.get(companyId)?.name || '',
      actorName: item.actorName || actor?.fullName || (item.role === 'public' ? 'Tashrif buyuruvchi' : 'Tizim'),
      actorLogin: item.actorLogin || actor?.login || ''
    }
  })
  const actions = [...new Set(scoped.map((item) => item.action).filter(Boolean))].sort()
  const actors = [...new Map(scoped
    .filter((item) => item.actorId)
    .map((item) => [item.actorId, { id: item.actorId, fullName: item.actorName, login: item.actorLogin }])
  ).values()].sort((a, b) => a.fullName.localeCompare(b.fullName))
  const filtered = scoped.filter((item) => {
    if (action && item.action !== action) return false
    if (actorId && item.actorId !== actorId) return false
    const date = String(item.at || '').slice(0, 10)
    if (from && date < from) return false
    if (to && date > to) return false
    if (query) {
      const haystack = `${item.actorName} ${item.actorLogin} ${item.companyName} ${item.action} ${item.detail}`.toLocaleLowerCase()
      if (!haystack.includes(query)) return false
    }
    return true
  }).sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')))
  res.json({
    activity: filtered.slice(0, 40),
    entries: filtered.slice(offset, offset + limit),
    total: filtered.length,
    offset,
    limit,
    actions,
    actors,
    scope: 'platform'
  })
})

export default router
