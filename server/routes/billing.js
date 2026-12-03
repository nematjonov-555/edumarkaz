import express from 'express'
import multer from 'multer'
import crypto from 'node:crypto'
import path from 'node:path'
import fs from 'node:fs/promises'
import { mutateDatabase, newId, RECEIPT_DIR } from '../db.js'
import { authRequired, companyOnly } from '../auth.js'
import { cleanString, logActivity, subscriptionState, todayISO } from '../utils.js'
import { billingPeriod, billingPlanAmount, billingPlansForCompany, findBillingPlan } from '../billing-plans.js'

const router = express.Router()

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp']
    if (!allowed.includes(file.mimetype)) {
      const error = new Error("Faqat JPG, PNG yoki WEBP formatidagi rasm yuklash mumkin.")
      error.status = 400
      return cb(error)
    }
    cb(null, true)
  }
})

function hasValidSignature(buffer, mime) {
  if (!buffer || buffer.length < 12) return false
  if (mime === 'image/jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  if (mime === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47
  }
  if (mime === 'image/webp') {
    return buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP'
  }
  return false
}

function extForMime(mime) {
  if (mime === 'image/jpeg') return 'jpg'
  if (mime === 'image/png') return 'png'
  return 'webp'
}

function amountDue(db, company) {
  const subscription = company.subscription || {}
  if (!subscription.trial) return Number(subscription.billingAmount ?? subscription.monthlyFee ?? 0)
  const monthlyFee = Number(subscription.monthlyFee || 0)
  if (subscription.billingPeriod !== 'yearly') return monthlyFee
  const discount = Number(db.settings?.pricingYearlyDiscount || 0)
  return Math.round((monthlyFee * 12 * (1 - discount / 100)) / 1000) * 1000
}

function billingPayload(db, company) {
  const settings = db.settings || {}
  const payments = (company.payments || [])
    .slice()
    .sort((a, b) => String(b.submittedAt).localeCompare(String(a.submittedAt)))
  const latest = payments[0] || null
  const details = company.subscription?.paymentDetails || {}
  const plans = billingPlansForCompany(db, company)
  return {
    company: {
      id: company.id,
      name: company.name,
      label: company.label || 'markaz',
      status: company.status || 'active'
    },
    subscription: subscriptionState(company),
    amountDue: amountDue(db, company),
    billingPeriod: company.subscription?.billingPeriod || 'monthly',
    currentPlanId: company.subscription?.planId || '',
    currentPlanName: company.subscription?.planName || '',
    yearlyDiscount: Math.min(100, Math.max(0, Number(settings.pricingYearlyDiscount || 0))),
    plans,
    paymentDetails: {
      cardNumber: details.cardNumber || settings.cardNumber || '',
      cardholderName: details.cardholderName || settings.cardholderName || '',
      note: details.note || settings.paymentNote || ''
    },
    contactLink: settings.ownerContactLink || '',
    contactPhone: settings.phone || '',
    payments: payments.map((p) => ({
      id: p.id,
      amount: p.amount,
      planId: p.planId || '',
      planName: p.planName || '',
      billingPeriod: p.billingPeriod || '',
      monthlyFee: Number(p.monthlyFee || 0),
      provider: p.provider || 'manual',
      status: p.status,
      submittedAt: p.submittedAt,
      reviewedAt: p.reviewedAt || null,
      rejectionReason: p.rejectionReason || '',
      receiptOriginalName: p.receiptOriginalName || '',
      hasReceipt: Boolean(p.receiptFile),
      history: p.history || []
    })),
    latestPayment: latest
      ? {
          id: latest.id,
          amount: latest.amount,
          planId: latest.planId || '',
          planName: latest.planName || '',
          billingPeriod: latest.billingPeriod || '',
          provider: latest.provider || 'manual',
          status: latest.status,
          submittedAt: latest.submittedAt,
          reviewedAt: latest.reviewedAt || null,
          rejectionReason: latest.rejectionReason || '',
          receiptOriginalName: latest.receiptOriginalName || '',
          hasReceipt: Boolean(latest.receiptFile)
        }
      : null,
    canSubmit: !latest || latest.status !== 'pending',
    paymentHistory: company.subscription?.history || []
  }
}

router.use(authRequired, companyOnly)

router.get('/', async (req, res) => {
  res.json(billingPayload(req.db, req.company))
})

router.get('/check', async (req, res) => {
  const latest = (req.company.payments || [])
    .slice()
    .sort((a, b) => String(b.submittedAt).localeCompare(String(a.submittedAt)))[0] || null
  const state = subscriptionState(req.company)
  res.json({
    status: latest?.status || 'none',
    payment: latest
      ? {
          id: latest.id,
          amount: latest.amount,
          status: latest.status,
          submittedAt: latest.submittedAt,
          reviewedAt: latest.reviewedAt || null,
          rejectionReason: latest.rejectionReason || ''
        }
      : null,
    subscription: state,
    amountDue: amountDue(req.db, req.company),
    checkedAt: new Date().toISOString(),
    message: latest
      ? latest.status === 'approved'
        ? "To'lov tasdiqlangan. Obuna faol."
        : latest.status === 'rejected'
          ? `To'lov rad etilgan${latest.rejectionReason ? `: ${latest.rejectionReason}` : '.'}`
          : "To'lov ko'rib chiqilmoqda."
      : "Hali to'lov yuborilmagan."
  })
})

router.post('/submit', (req, res, next) => {
  upload.single('receipt')(req, res, (error) => {
    if (error) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: "Chek fayli 5 MB dan oshmasligi kerak." })
      }
      return res.status(error.status || 400).json({ error: error.message || "Fayl yuklashda xatolik." })
    }
    next()
  })
}, async (req, res, next) => {
  let savedPath = null
  try {
    if (!['boshliq', 'menejer'].includes(req.user.role)) {
      return res.status(403).json({ error: "To'lov chekini rahbar yoki menejer yuborishi mumkin." })
    }
    const file = req.file
    if (!file) return res.status(400).json({ error: "To'lov chekini (rasm yoki skrinshot) yuklang." })
    if (!hasValidSignature(file.buffer, file.mimetype)) {
      return res.status(400).json({ error: "Fayl mazmuni rasm formatiga mos emas." })
    }
    const note = cleanString(req.body.note, 500)
    const selectedPeriod = billingPeriod(req.body.billingPeriod || req.company.subscription?.billingPeriod)
    const requestedPlanId = cleanString(req.body.planId, 80)
    const selectedPlan = requestedPlanId
      ? findBillingPlan(req.db, requestedPlanId)
      : findBillingPlan(req.db, req.company.subscription?.planId)
    if (requestedPlanId && !selectedPlan) {
      return res.status(400).json({ error: "Tanlangan tarif topilmadi." })
    }
    const amount = selectedPlan
      ? billingPlanAmount(req.db, selectedPlan, selectedPeriod)
      : amountDue(req.db, req.company)
    if (amount <= 0) {
      return res.status(400).json({ error: "Tanlangan tarif uchun to‘lov summasi noto‘g‘ri." })
    }
    const pending = (req.company.payments || []).some((p) => p.status === 'pending')
    if (pending) return res.status(409).json({ error: "Avvalgi to'lov hali ko'rib chiqilmoqda. Tasdiqlanishini kuting." })
    const filename = `${crypto.randomUUID()}.${extForMime(file.mimetype)}`
    const filePath = path.join(RECEIPT_DIR, filename)
    await fs.writeFile(filePath, file.buffer, { mode: 0o600 })
    savedPath = filePath
    const payment = await mutateDatabase((db) => {
      const company = db.companies.find((c) => c.id === req.company.id && !c.deletedAt)
      if (!company) {
        const error = new Error('Markaz topilmadi.')
        error.status = 404
        throw error
      }
      const stillPending = (company.payments || []).some((p) => p.status === 'pending')
      if (stillPending) {
        const error = new Error("Avvalgi to'lov hali ko'rib chiqilmoqda.")
        error.status = 409
        throw error
      }
      const at = new Date().toISOString()
      const entry = {
        id: newId(),
        amount,
        currency: 'UZS',
        planId: selectedPlan?.id || req.company.subscription?.planId || '',
        planName: selectedPlan?.name || req.company.subscription?.planName || '',
        billingPeriod: selectedPeriod,
        monthlyFee: Number(selectedPlan?.monthlyPrice ?? req.company.subscription?.monthlyFee ?? 0),
        provider: 'manual',
        status: 'pending',
        note,
        submittedAt: at,
        submittedBy: req.user.id,
        reviewedAt: null,
        reviewedBy: null,
        rejectionReason: '',
        receiptFile: filename,
        receiptOriginalName: cleanString(file.originalname, 160),
        receiptMime: file.mimetype,
        receiptSize: file.size,
        history: [{ status: 'pending', at, by: req.user.id, reason: '' }]
      }
      company.payments = company.payments || []
      company.payments.push(entry)
      logActivity(db, req.user.id, req.user.role, 'payment-submitted', `${company.name} to'lov cheki yuborildi (${amount} so'm)`)
      return entry
    })
    savedPath = null
    res.status(201).json({
      message: "To'lov cheki yuborildi. Egasi ko'rib chiqqach holat yangilanadi.",
      payment: {
        id: payment.id,
        amount: payment.amount,
        status: payment.status,
        submittedAt: payment.submittedAt
      }
    })
  } catch (error) {
    if (savedPath) {
      try {
        await fs.unlink(savedPath)
      } catch {
        // file cleanup is best effort
      }
    }
    next(error)
  }
})

router.get('/receipts/:id', async (req, res, next) => {
  try {
    const payment = (req.company.payments || []).find((p) => p.id === req.params.id)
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

export default router
