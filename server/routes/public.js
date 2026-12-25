import express from 'express'
import path from 'node:path'
import { readDatabase, mutateDatabase, newId, DEFAULT_SETTINGS, PROFILE_IMAGE_DIR, PRODUCT_IMAGE_DIR } from '../db.js'
import { cleanString, phoneProblem, logActivity, isValidISODate } from '../utils.js'
import { getPublicCertificate, getPublicCertificateImage } from '../certificate-service.js'
import { isLearningCenterPhotoFilename, validateCenterInquiry } from '../learning-centers.js'
import { moduleEnabled } from '../features.js'
import { aiChatHandler, aiHistoryClearHandler, aiHistoryHandler } from '../ai-http.js'

const router = express.Router()

function visitorAiResolver(req) {
  return {
    role: 'visitor',
    actorRole: 'visitor',
    identityKey: `visitor:${req.ip || 'unknown'}`,
    context: ''
  }
}

router.post('/ai/chat', aiChatHandler(visitorAiResolver))
router.post('/ai/history', aiHistoryHandler(visitorAiResolver))
router.post('/ai/history/clear', aiHistoryClearHandler(visitorAiResolver))

function publicStats(db) {
  const companies = db.companies.filter((company) => !company.deletedAt && company.status !== 'disabled')
  const companyIds = new Set(companies.map((company) => company.id))
  const students = db.students.filter((student) => !student.deletedAt && companyIds.has(student.companyId))
  const cities = new Set(
    companies
      .map((company) => String(company.address || '')
        .split(',')[0]
        .trim()
        .toLocaleLowerCase('uz-UZ')
        .replace(/\s+(shahri|shahar|sh\.)$/, '')
        .replace(/\s+/g, ' '))
      .filter(Boolean)
  )
  return {
    heroCenters: companies.length,
    heroStudents: students.length,
    heroCities: cities.size
  }
}

router.get('/settings', async (req, res, next) => {
  try {
    const db = await readDatabase()
    const settings = db.settings || DEFAULT_SETTINGS
    res.json({
      settings: {
        brandName: settings.brandName,
        tagline: settings.tagline,
        phone: settings.phone,
        secondaryPhone: settings.secondaryPhone,
        email: settings.email,
        telegram: settings.telegram,
        supportTelegramLink: settings.supportTelegramLink || DEFAULT_SETTINGS.supportTelegramLink,
        ownerContactLink: settings.ownerContactLink,
        address: settings.address,
        workingHours: settings.workingHours,
        instagram: settings.instagram,
        companyLabel: settings.companyLabel,
        ...publicStats(db),
        pricingEnabled: settings.pricingEnabled !== false,
        pricingTitle: settings.pricingTitle,
        pricingDescription: settings.pricingDescription,
        pricingMonthlyLabel: settings.pricingMonthlyLabel,
        pricingYearlyLabel: settings.pricingYearlyLabel,
        pricingYearlyDiscount: settings.pricingYearlyDiscount,
        pricingFootnote: settings.pricingFootnote,
        pricingPlans: settings.pricingPlans
      },
      ownerExists: Boolean(db.owner)
    })
  } catch (error) {
    next(error)
  }
})

router.get('/status', async (req, res, next) => {
  try {
    const db = await readDatabase()
    res.json({
      ownerExists: Boolean(db.owner),
      brandName: db.settings?.brandName || DEFAULT_SETTINGS.brandName,
      centers: db.companies.filter((c) => !c.deletedAt).length
    })
  } catch (error) {
    next(error)
  }
})

router.get('/reviews', async (req, res, next) => {
  try {
    const db = await readDatabase()
    const companies = new Map(db.companies.filter((company) => !company.deletedAt).map((company) => [company.id, company]))
    const users = new Map(db.users.filter((user) => !user.deletedAt).map((user) => [user.id, user]))
    const all = String(req.query.all || '') === '1'
    let reviews = (db.reviews || [])
      .filter((review) => companies.has(review.companyId))
      .sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)))
    if (!all) reviews = reviews.slice(0, 3)
    reviews = reviews.map((review) => ({
        id: review.id,
        rating: review.rating,
        comment: review.comment,
        ownerName: review.ownerName,
        companyName: companies.get(review.companyId)?.name || review.companyName,
        profilePhoto: users.get(review.userId)?.profilePhoto || '',
        createdAt: review.updatedAt || review.createdAt
      }))
    res.json({ reviews })
  } catch (error) {
    next(error)
  }
})

router.get('/reviews/photos/:filename', async (req, res, next) => {
  try {
    const filename = String(req.params.filename || '')
    if (!/^[\da-f-]{36}\.(?:jpg|png|webp)$/.test(filename)) return res.status(404).json({ error: 'Rasm topilmadi.' })
    const db = await readDatabase()
    const activeCompanyIds = new Set(db.companies.filter((company) => !company.deletedAt).map((company) => company.id))
    const publicReviewers = new Set((db.reviews || [])
      .filter((review) => activeCompanyIds.has(review.companyId))
      .map((review) => review.userId))
    const isPublic = db.users.some((user) => publicReviewers.has(user.id) && user.profilePhoto === filename && !user.deletedAt)
    if (!isPublic) return res.status(404).json({ error: 'Rasm topilmadi.' })
    res.sendFile(path.join(PROFILE_IMAGE_DIR, filename), (error) => {
      if (error && !res.headersSent) next(error)
    })
  } catch (error) {
    next(error)
  }
})

router.get('/student-store/photos/:filename', async (req, res, next) => {
  try {
    const filename = String(req.params.filename || '')
    if (!/^[\da-f-]{36}\.(?:jpg|png|webp)$/.test(filename)) return res.status(404).json({ error: 'Mahsulot rasmi topilmadi.' })
    const db = await readDatabase()
    const isUsed = (db.studentStoreProducts || []).some((product) => product.image === filename)
    if (!isUsed) return res.status(404).json({ error: 'Mahsulot rasmi topilmadi.' })
    res.sendFile(path.join(PRODUCT_IMAGE_DIR, filename), (error) => {
      if (error && !res.headersSent) next(error)
    })
  } catch (error) {
    next(error)
  }
})

router.get('/learning-centers', async (req, res, next) => {
  try {
    const db = await readDatabase()
    const companies = new Map((db.companies || [])
      .filter((company) => !company.deletedAt && company.status !== 'disabled' &&
        moduleEnabled(company.subscription, 'learningCenterMap'))
      .map((company) => [company.id, company]))
    const teachers = new Map((db.users || [])
      .filter((user) => !user.deletedAt && user.role === 'xodim')
      .map((user) => [user.id, user]))
    const groups = (db.groups || []).filter((group) =>
      !group.deletedAt && group.status === 'faol' && Array.isArray(group.days) && group.days.length && group.time
    )
    const centers = [...companies.values()].flatMap((company) => {
      const profile = company.learningCenterProfile
      const latitude = Number(profile?.latitude)
      const longitude = Number(profile?.longitude)
      if (!profile?.published || profile.latitude == null || profile.longitude == null ||
        profile.latitude === '' || profile.longitude === '' ||
        !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
        !Number.isFinite(longitude) || longitude < -180 || longitude > 180) return []
      const courses = (profile.courses || []).flatMap((course) => {
        const teacher = teachers.get(course.teacherId)
        if (teacher?.companyId !== company.id) return []
        const teacherGroups = groups
          .filter((group) => group.companyId === company.id && group.teacherId === course.teacherId)
          .map((group) => ({
            id: group.id,
            name: group.name,
            course: group.course || '',
            days: group.days || [],
            time: group.time || '',
            room: group.room || ''
          }))
        return [{ ...course, teacherName: teacher.fullName || 'O‘qituvchi', groups: teacherGroups }]
      })
      if (!courses.length) return []
      return [{
        id: company.id,
        name: company.name,
        address: profile.address || company.address || '',
        latitude,
        longitude,
        photo: isLearningCenterPhotoFilename(profile.photo) ? profile.photo : '',
        courses
      }]
    })
    res.json({ centers })
  } catch (error) {
    next(error)
  }
})

router.get('/learning-center-photos/:filename', async (req, res, next) => {
  const filename = String(req.params.filename || '')
  if (!isLearningCenterPhotoFilename(filename)) return res.status(404).json({ error: 'Markaz rasmi topilmadi.' })
  try {
    const db = await readDatabase()
    const isPublicPhoto = (db.companies || []).some((company) =>
      !company.deletedAt && company.status !== 'disabled' &&
      moduleEnabled(company.subscription, 'learningCenterMap') &&
      company.learningCenterProfile?.published &&
      company.learningCenterProfile.photo === filename
    )
    if (!isPublicPhoto) return res.status(404).json({ error: 'Markaz rasmi topilmadi.' })
    res.sendFile(path.join(PROFILE_IMAGE_DIR, filename), (error) => {
      if (error && !res.headersSent) next(error)
    })
  } catch (error) {
    next(error)
  }
})

router.post('/learning-center-inquiries', async (req, res, next) => {
  try {
    const db = await readDatabase()
    const company = (db.companies || []).find((entry) =>
      entry.id === String(req.body?.centerId || '') && !entry.deletedAt && entry.status !== 'disabled' &&
      moduleEnabled(entry.subscription, 'learningCenterMap') &&
      entry.learningCenterProfile?.published
    )
    if (!company) return res.status(404).json({ error: 'Tanlangan o‘quv markazi xaritada topilmadi.' })

    const teacherById = new Map((db.users || [])
      .filter((user) => !user.deletedAt && user.role === 'xodim')
      .map((user) => [user.id, user]))
    const center = {
      company,
      groups: (db.groups || []).filter((group) =>
        group.companyId === company.id && !group.deletedAt && group.status === 'faol'
      ),
      profile: {
        ...company.learningCenterProfile,
        courses: (company.learningCenterProfile.courses || []).flatMap((course) => {
          const teacher = teacherById.get(course.teacherId)
          return teacher?.companyId === company.id
            ? [{ ...course, teacherName: teacher.fullName || 'O‘qituvchi' }]
            : []
        })
      }
    }
    const result = validateCenterInquiry(req.body, center, newId)
    if (result.error) return res.status(400).json({ error: result.error })
    const saved = await mutateDatabase((current) => {
      current.learningCenterInquiries ||= []
      current.leads ||= []
      const leadId = newId()
      const assignedTo = (current.users || []).find((user) =>
        user.companyId === company.id && !user.deletedAt && ['boshliq', 'menejer'].includes(user.role)
      )?.id || ''
      const inquiry = { ...result.inquiry, leadId }
      const lead = {
        id: leadId,
        companyId: company.id,
        fullName: inquiry.fullName,
        phone: inquiry.phone,
        source: 'sayt',
        campaign: 'Xarita: sinov darsi',
        trialDate: inquiry.trialDate,
        status: 'sinov',
        note: `${inquiry.courseType} · ${inquiry.groupName} · ${inquiry.trialDate}`,
        assignedTo,
        createdAt: inquiry.createdAt,
        createdBy: null
      }
      current.learningCenterInquiries.unshift(inquiry)
      current.leads.unshift(lead)
      logActivity(current, null, 'public', 'learning-center-inquiry', `${inquiry.fullName} ${company.name} markaziga sinov darsi so‘rovini yubordi`)
      return inquiry
    })
    res.status(201).json({ message: 'So‘rovingiz markazga yuborildi.', inquiry: saved })
  } catch (error) {
    next(error)
  }
})

router.post('/contact', async (req, res, next) => {
  try {
    const fullName = cleanString(req.body.fullName, 100)
    const phone = cleanString(req.body.phone, 30)
    const rawTelegramUsername = cleanString(req.body.telegramUsername, 34)
    const telegramUsername = rawTelegramUsername.startsWith('@') ? rawTelegramUsername : `@${rawTelegramUsername}`
    const centerName = cleanString(req.body.centerName, 140)
    const message = cleanString(req.body.message, 1500)
    if (fullName.length < 3) return res.status(400).json({ error: "Ismingizni to'liq kiriting." })
    const phoneError = phoneProblem(phone)
    if (phoneError) return res.status(400).json({ error: phoneError })
    if (!/^@[A-Za-z][A-Za-z0-9_]{4,31}$/.test(telegramUsername)) {
      return res.status(400).json({ error: "Telegram username noto‘g‘ri. Masalan: @username." })
    }
    if (message.length < 5) return res.status(400).json({ error: "Xabar kamida 5 belgi bo'lishi kerak." })
    const saved = await mutateDatabase((db) => {
      const entry = {
        id: newId(),
        fullName,
        phone,
        telegramUsername,
        centerName,
        message,
        status: 'yangi',
        createdAt: new Date().toISOString()
      }
      db.contactMessages.unshift(entry)
      logActivity(db, null, 'public', 'contact', `${fullName} bog'lanish so'rovini yubordi`)
      return entry
    })
    res.status(201).json({ message: "Xabaringiz yuborildi. Tez orada bog'lanamiz.", entry: saved })
  } catch (error) {
    next(error)
  }
})

router.get('/certificates/image/:number/:filename', async (req, res, next) => {
  try {
    const buffer = await getPublicCertificateImage(req.params.number, req.params.filename)
    if (!buffer) return res.status(404).json({ error: 'Sertifikat rasmi topilmadi.' })
    const ext = String(req.params.filename || '').split('.').pop()
    const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg'
    res.setHeader('Content-Type', mime)
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cache-Control', 'private, max-age=3600')
    res.send(buffer)
  } catch (error) {
    next(error)
  }
})

router.get('/certificates/:number', async (req, res, next) => {
  try {
    res.json(await getPublicCertificate(req.params.number))
  } catch (error) {
    next(error)
  }
})

router.get('/health', (req, res) => {
  res.json({ ok: true, at: new Date().toISOString() })
})

export default router
