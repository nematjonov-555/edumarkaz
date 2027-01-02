import express from 'express'
import { isLearningCenterPhotoFilename, normalizeCenterProfile } from '../learning-centers.js'
import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'
import multer from 'multer'
import fs from 'node:fs/promises'
import path from 'node:path'
import {
  mutateDatabase,
  newId,
  publicUser,
  companySummary,
  PROFILE_IMAGE_DIR,
  PRODUCT_IMAGE_DIR,
  HOMEWORK_IMAGE_DIR,
  HOMEWORK_SUBMISSION_DIR,
  MATERIAL_DIR
} from '../db.js'
import { authRequired, companyOnly, featureRequired, subscriptionActive } from '../auth.js'
import { buildAssistantContext } from '../ai-assistant.js'
import { aiBriefingHandler, aiChatHandler, aiHistoryClearHandler, aiHistoryHandler, aiReportHandler } from '../ai-http.js'
import { executeAiAction, listAiActions, undoAiAction } from '../ai-actions.js'
import { companyFeatureForRequest, moduleEnabled } from '../features.js'
import { recordMonthlyDebtReminders, validPaymentMonth } from '../payment-reminders.js'
import { createPaymentReceiptNo, monthlyPaymentReceiptText } from '../payment-receipts.js'
import { queueStudentNotification } from '../student-notifications.js'
import { deliverTelegramNotifications, telegramBotReady } from '../telegram.js'
import {
  debtReminderDispatchActive,
  deleteTelegramGroup,
  disconnectTelegramAccount,
  publicTelegramAccount,
  requestTelegramLoginCode,
  resendTelegramLoginCode,
  scheduleDebtReminderDispatch,
  scheduleGroupLinkDispatch,
  submitTelegramLoginCode,
  syncGroupTelegram,
  telegramGroupSummary,
  telegramGroupTitle,
  normalizeTelegramPhone,
  telegramPhoneProblem
} from '../telegram-account.js'
import { isHomeworkImageFilename, removeHomeworkImage, saveHomeworkImage } from '../homework-image.js'
import { homeworkSubmissionContentType, isHomeworkSubmissionFilename } from '../homework-submission.js'
import { isMaterialFilename, materialContentType, normalizeMaterialLink, removeMaterialFile, saveMaterialFile } from '../lesson-material.js'
import { buildImportTemplateBuffer, parseImportWorkbook } from '../excel-import.js'
import { buildCompanyExportWorkbook } from '../company-export.js'
import { studentAchievements } from '../student-achievements.js'
import { companyEducoinRules, mergeEducoinRules } from '../educoin-rules.js'
import { attendanceRiskAlerts, retentionRiskAlerts } from '../student-insights.js'
import { studentHistoryForMonth } from '../student-history.js'
import { groupCapacityProblem, groupStudentCount } from '../group-capacity.js'
import { teacherGroupRosterSummary } from '../teacher-group-roster.js'
import { INQUIRY_STATUSES, updateLearningCenterInquiry } from '../learning-center-inquiries.js'
import { revenueTrendSeries } from '../revenue-series.js'
import { WAITLIST_STATUSES, waitlistCounts, waitlistDuplicate, waitlistStatus } from '../waitlist.js'
import { addStudentMovement, studentMovementsFor } from '../student-movements.js'
import { branchName, branchTransferProblem, selectedStudentBranch } from '../branch-transfer.js'
import { isValidEmail, normalizeEmail } from '../password-reset.js'
import { notificationPreferences } from '../notification-queue.js'
import {
  canChat,
  chatActor,
  chatContacts,
  chatThread,
  hasUnreadChatMessages,
  markChatRead,
  normalizeChatRole,
  sendChatMessage
} from '../chat-service.js'
import {
  createAssignment,
  createTestCategory,
  deleteManualQuestion,
  deleteManualQuestionsByIds,
  deleteManualQuestionsByTopic,
  deleteTestCategory,
  getTeacherTestData,
  listTestCategories,
  saveManualQuestions,
  validateOptionCount
} from '../test-service.js'
import {
  createTeacherPlanCategory,
  deleteTeacherPlanCategory,
  listTeacherPlanCategories,
  prepareTeacherPlanTopics
} from '../teacher-plan-service.js'
import {
  createCertificate,
  deleteCertificate,
  getTemplate as getCertificateTemplate,
  listCertificates,
  saveCertificateImageFor,
  saveTemplate as saveCertificateTemplate
} from '../certificate-service.js'
import {
  cleanString,
  normalizeLogin,
  isValidLogin,
  passwordProblem,
  phoneProblem,
  normalizePhone,
  todayISO,
  isValidISODate,
  canAssignGradeForAttendance,
  safeNumber,
  nonNegativeNumberProblem,
  findGroupScheduleConflict,
  isValidGroupScheduleTime,
  randomPassword,
  logActivity,
  subscriptionState
} from '../utils.js'

const router = express.Router()
router.use(authRequired, companyOnly, subscriptionActive)
router.use((req, res, next) => {
  const feature = companyFeatureForRequest(req.path, req.method, req.query)
  return feature ? featureRequired(feature)(req, res, next) : next()
})
const profileUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, callback) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      const error = new Error('Faqat JPG, PNG yoki WEBP formatidagi rasm yuklash mumkin.')
      error.status = 400
      return callback(error)
    }
    callback(null, true)
  }
})

function receiveProfilePhoto(req, res, next) {
  profileUpload.single('photo')(req, res, (error) => {
    if (error) return res.status(error.status || 400).json({ error: error.message || 'Rasmni yuklab bo‘lmadi.' })
    const buffer = req.file?.buffer
    const mime = req.file?.mimetype
    const valid = buffer && (
      (mime === 'image/jpeg' && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) ||
      (mime === 'image/png' && buffer.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) ||
      (mime === 'image/webp' && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP')
    )
    if (!valid) return res.status(400).json({ error: 'Rasm faylining mazmuni noto‘g‘ri.' })
    next()
  })
}

function photoExtension(mime) {
  return mime === 'image/jpeg' ? 'jpg' : mime === 'image/png' ? 'png' : 'webp'
}

const excelUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, callback) => {
    const extension = path.extname(file.originalname || '').toLowerCase()
    const allowedExtensions = ['.xlsx', '.xls', '.csv']
    const allowedMime = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'text/csv',
      'application/octet-stream'
    ]
    if (!allowedExtensions.includes(extension) && !allowedMime.includes(file.mimetype)) {
      const error = new Error('Faqat XLSX, XLS yoki CSV fayli yuklash mumkin.')
      error.status = 400
      return callback(error)
    }
    callback(null, true)
  }
})

function receiveExcel(req, res, next) {
  excelUpload.single('file')(req, res, (error) => {
    if (error) return res.status(error.status || 400).json({ error: error.message || 'Faylni yuklab bo‘lmadi.' })
    if (!req.file?.buffer) return res.status(400).json({ error: 'Excel faylini tanlang.' })
    next()
  })
}

const TRANSLIT = {
  o: 'o', 'o\'': 'o', 'g': 'g', 'sh': 'sh', 'ch': 'ch', 'ng': 'ng',
  a: 'a', b: 'b', d: 'd', e: 'e', f: 'f', h: 'h', i: 'i', j: 'j',
  k: 'k', l: 'l', m: 'm', n: 'n', p: 'p', q: 'q', r: 'r', s: 's',
  t: 't', u: 'u', v: 'v', x: 'x', y: 'y', z: 'z'
}

function loginFromImport(name, phone) {
  const source = String(name || '')
    .toLowerCase()
    .replace(/[‘’`´']/g, '')
    .replace(/[^\p{L}\p{N} ]/gu, ' ')
  const parts = source.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => {
    if (TRANSLIT[part]) return TRANSLIT[part]
    return [...part].map((char) => TRANSLIT[char] || char).join('')
  })
  const digits = String(phone || '').replace(/\D/g, '').slice(-4)
  const login = normalizeLogin([...parts, digits].filter(Boolean).join('.'))
  return isValidLogin(login) ? login : `user${digits || Date.now().toString().slice(-6)}`
}

const canManage = (req) => ['boshliq', 'menejer'].includes(req.user.role)
const bossOnly = (req, res, next) => {
  if (req.user.role !== 'boshliq') return res.status(403).json({ error: "Bu amal faqat rahbar uchun." })
  next()
}
const manageOnly = (req, res, next) => {
  if (!canManage(req)) return res.status(403).json({ error: "Bu amal uchun rahbar yoki menejer ruxsati kerak." })
  next()
}
const teacherOnly = (req, res, next) => {
  if (req.user.role !== 'xodim') return res.status(403).json({ error: "Bu bo‘lim faqat o‘qituvchilar uchun." })
  next()
}
const attendanceAccess = (req, res, next) => {
  if (canManage(req) || req.user.role === 'xodim') return next()
  return res.status(403).json({ error: 'Davomat uchun ruxsat yo‘q.' })
}

function activeStudents(db, companyId) {
  return db.students.filter((s) => s.companyId === companyId && !s.deletedAt)
}
function activeGroups(db, companyId) {
  return db.groups.filter((g) => g.companyId === companyId && !g.deletedAt)
}
function branchOptions(db, companyId) {
  return (db.branches || [])
    .filter((branch) => branch.companyId === companyId && !branch.deletedAt)
    .map((branch) => ({ id: branch.id, name: branch.name }))
    .sort((a, b) => String(a.name).localeCompare(String(b.name)))
}
function userBranchId(req) {
  return req.user.branchId || ''
}
function groupVisibleToUser(req, group) {
  const branchId = userBranchId(req)
  return !branchId || group.branchId === branchId
}
function studentBranchIdFor(db, companyId, student) {
  return student.branchId || selectedStudentBranch(db, companyId, studentGroupIds(student))
}
function studentVisibleToUser(req, student) {
  const branchId = userBranchId(req)
  if (!branchId) return true
  return studentBranchIdFor(req.db, req.company.id, student) === branchId
}
function companyPayments(db, companyId) {
  return db.payments.filter((p) => p.companyId === companyId)
}
function studentGroupIds(student) {
  const ids = Array.isArray(student.groupIds) ? student.groupIds : [student.groupId]
  return [...new Set(ids.filter(Boolean))]
}
function studentInGroup(student, groupId) {
  return studentGroupIds(student).includes(groupId)
}
function groupMonthlyFee(student, group) {
  const studentFee = Number(student.monthlyFeesByGroup?.[group.id] ?? student.monthlyFee ?? 0)
  return studentFee > 0 ? studentFee : Number(group.monthlyFee || 0)
}
function monthlyPaymentInfo(db, companyId, student, group, month) {
  const fee = groupMonthlyFee(student, group)
  const groupIds = studentGroupIds(student)
  const paid = companyPayments(db, companyId)
    .filter((payment) => {
      const monthMatches = String(payment.monthKey || payment.paidAt || '').slice(0, 7) === month
      const groupMatches = payment.groupId
        ? payment.groupId === group.id
        : groupIds.length === 1 && groupIds[0] === group.id
      const isMonthly = payment.paymentType === 'monthly' || !payment.paymentType
      return payment.studentId === student.id && monthMatches && groupMatches && isMonthly
    })
    .reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
  const remaining = Math.max(0, fee - paid)
  const today = todayISO()
  const beforeDeadline = month > today.slice(0, 7) || (month === today.slice(0, 7) && Number(today.slice(8, 10)) <= 15)
  const status = fee <= 0 ? 'not_set' : remaining === 0 ? 'paid' : beforeDeadline ? 'pending' : 'overdue'
  return { fee, paid, remaining, status, month }
}

router.get('/learning-center', bossOnly, (req, res) => {
  const profile = req.company.learningCenterProfile || {
    address: req.company.address || '',
    published: false,
    latitude: null,
    longitude: null,
    courses: []
  }
  const teachers = req.db.users
    .filter((user) => user.companyId === req.company.id && !user.deletedAt && user.role === 'xodim')
    .map((user) => ({ id: user.id, fullName: user.fullName || '' }))
  const inquiries = (req.db.learningCenterInquiries || [])
    .filter((entry) => entry.companyId === req.company.id)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
  res.json({
    profile,
    teachers,
    inquiries,
    canPublish: moduleEnabled(req.company.subscription, 'learningCenterMap')
  })
})

router.get('/learning-center/photo/:filename', bossOnly, (req, res, next) => {
  const filename = String(req.params.filename || '')
  if (!isLearningCenterPhotoFilename(filename) || req.company.learningCenterProfile?.photo !== filename) {
    return res.status(404).json({ error: 'Markaz rasmi topilmadi.' })
  }
  res.sendFile(path.join(PROFILE_IMAGE_DIR, filename), (error) => {
    if (error && !res.headersSent) next(error)
  })
})

router.post('/learning-center/photo', bossOnly, receiveProfilePhoto, async (req, res, next) => {
  let filename
  try {
    await fs.mkdir(PROFILE_IMAGE_DIR, { recursive: true })
    filename = `${newId()}.${photoExtension(req.file.mimetype)}`
    await fs.writeFile(path.join(PROFILE_IMAGE_DIR, filename), req.file.buffer, { mode: 0o600 })
    const result = await mutateDatabase((db) => {
      const company = db.companies.find((entry) => entry.id === req.company.id && !entry.deletedAt)
      if (!company) {
        const error = new Error('Markaz topilmadi.')
        error.status = 404
        throw error
      }
      const profile = company.learningCenterProfile || {
        address: company.address || '',
        published: false,
        latitude: null,
        longitude: null,
        courses: []
      }
      const previous = profile.photo || ''
      company.learningCenterProfile = { ...profile, photo: filename }
      logActivity(db, req.user.id, req.user.role, 'learning-center-photo', `${company.name} markazining tashqi ko‘rinish rasmi yangilandi`)
      return previous
    })
    if (isLearningCenterPhotoFilename(result)) {
      await fs.unlink(path.join(PROFILE_IMAGE_DIR, result)).catch((error) => {
        if (error.code !== 'ENOENT') console.error('Markaz rasmini o‘chirishda xatolik:', error)
      })
    }
    res.json({ message: 'Markaz rasmi yuklandi.', photo: filename })
  } catch (error) {
    if (filename) await fs.unlink(path.join(PROFILE_IMAGE_DIR, filename)).catch(() => {})
    next(error)
  }
})

router.put('/learning-center', bossOnly, async (req, res, next) => {
  try {
    const teachers = req.db.users.filter((user) =>
      user.companyId === req.company.id && !user.deletedAt && user.role === 'xodim'
    )
    const result = normalizeCenterProfile(req.body, teachers, req.company.address)
    if (result.error) return res.status(400).json({ error: result.error })
    if (result.profile.published && !moduleEnabled(req.company.subscription, 'learningCenterMap')) {
      return res.status(403).json({ error: 'Xarita moduli hozirgi tarifingizda yoqilmagan.' })
    }
    const profile = await mutateDatabase((db) => {
      const company = db.companies.find((entry) => entry.id === req.company.id && !entry.deletedAt)
      if (!company) {
        const error = new Error('Markaz topilmadi.')
        error.status = 404
        throw error
      }
      company.learningCenterProfile = {
        ...result.profile,
        photo: company.learningCenterProfile?.photo || ''
      }
      return company.learningCenterProfile
    })
    res.json({ message: 'Markaz xaritasi va yo‘nalishlari saqlandi.', profile })
  } catch (error) {
    next(error)
  }
})

router.patch('/learning-center-inquiries/:id', bossOnly, async (req, res, next) => {
  try {
    const status = String(req.body?.status || '')
    if (!INQUIRY_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Ariza holati noto‘g‘ri.' })
    }
    const inquiry = await mutateDatabase((db) => {
      const entry = (db.learningCenterInquiries || []).find((item) =>
        item.id === req.params.id && item.companyId === req.company.id
      )
      if (!entry) {
        const error = new Error('Ariza topilmadi.')
        error.status = 404
        throw error
      }
      // Convert 'keldi' or 'kelmadi' statuses which may trigger conversion
      if (status === 'keldi' || status === 'kelmadi') {
        const result = updateLearningCenterInquiry(db, {
          inquiryId: entry.id,
          status,
          actorId: req.user?.id || '',
          actorRole: req.user?.role || ''
        })
        return result.inquiry
      }
      entry.status = status
      entry.updatedAt = new Date().toISOString()
      return entry
    })
    res.json({ message: 'Ariza holati yangilandi.', inquiry })
  } catch (error) {
    if (error.status === 400 || error.status === 404 || error.status === 409) {
      return res.status(error.status).json({ error: error.message || error.code || 'Ariza holati noto‘g‘ri.' })
    }
    next(error)
  }
})

router.get('/branches', manageOnly, (req, res) => {
  const usersById = new Map(req.db.users.map((user) => [user.id, user]))
  const branches = (req.db.branches || [])
    .filter((branch) => branch.companyId === req.company.id && !branch.deletedAt)
    .sort((a, b) => String(a.name).localeCompare(String(b.name)))
    .map((branch) => ({
      ...branch,
      adminName: usersById.get(branch.adminUserId)?.fullName || '',
      adminLogin: usersById.get(branch.adminUserId)?.login || ''
    }))
  res.json({ branches, maxBranches: Number(req.company.subscription?.maxBranches || 0) })
})

router.post('/branches', manageOnly, async (req, res, next) => {
  try {
    const name = cleanString(req.body.name, 120)
    const address = cleanString(req.body.address, 220)
    const phone = normalizePhone(req.body.phone)
    const adminFullName = cleanString(req.body.adminFullName, 100)
    const adminPhone = normalizePhone(req.body.adminPhone)
    const login = normalizeLogin(req.body.adminLogin)
    const password = String(req.body.adminPassword || '')
    if (name.length < 2) return res.status(400).json({ error: 'Filial nomini kiriting.' })
    if (phone && phoneProblem(phone)) return res.status(400).json({ error: phoneProblem(phone) })
    if (adminFullName.length < 3) return res.status(400).json({ error: 'Filial administratorining F.I.Sh.ini kiriting.' })
    if (!isValidLogin(login)) return res.status(400).json({ error: 'Login 3–32 belgidan iborat bo‘lsin.' })
    const passErr = passwordProblem(password)
    if (passErr) return res.status(400).json({ error: passErr })
    if (adminPhone && phoneProblem(adminPhone)) return res.status(400).json({ error: phoneProblem(adminPhone) })
    const passwordHash = await bcrypt.hash(password, 12)
    const branch = await mutateDatabase((db) => {
      const activeBranches = (db.branches || []).filter((item) => item.companyId === req.company.id && !item.deletedAt)
      const limit = Number(req.company.subscription?.maxBranches || 0)
      if (limit > 0 && activeBranches.length >= limit) {
        const error = new Error(`Tanlangan tarif bo‘yicha ko‘pi bilan ${limit} ta filial yaratish mumkin.`)
        error.status = 409
        throw error
      }
      if (activeBranches.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
        const error = new Error('Bunday nomli filial mavjud.')
        error.status = 409
        throw error
      }
      if ((db.owner && db.owner.login === login) || db.users.some((user) => user.login === login && !user.deletedAt)) {
        const error = new Error('Bu login band. Boshqa login tanlang.')
        error.status = 409
        throw error
      }
      const createdAt = new Date().toISOString()
      const admin = {
        id: newId(),
        role: 'menejer',
        fullName: adminFullName,
        login,
        phone: adminPhone || phone,
        passwordHash,
        companyId: req.company.id,
        branchId: null,
        createdAt,
        createdBy: req.user.id,
        lastLoginAt: null
      }
      const entry = {
        id: newId(),
        companyId: req.company.id,
        name,
        address,
        phone,
        adminUserId: admin.id,
        createdAt,
        createdBy: req.user.id
      }
      admin.branchId = entry.id
      db.branches = db.branches || []
      db.branches.push(entry)
      db.users.push(admin)
      logActivity(db, req.user.id, req.user.role, 'branch-created', `${name} filiali yaratildi`)
      return { ...entry, adminName: admin.fullName, adminLogin: admin.login }
    })
    res.status(201).json({ message: 'Filial va uning administratori yaratildi.', branch, credentials: { login, password } })
  } catch (error) {
    next(error)
  }
})

router.patch('/branches/:id', manageOnly, async (req, res, next) => {
  try {
    const name = cleanString(req.body.name, 120)
    const address = cleanString(req.body.address, 220)
    const phone = normalizePhone(req.body.phone)
    if (req.body.name !== undefined && name.length < 2) return res.status(400).json({ error: 'Filial nomini kiriting.' })
    if (phone && phoneProblem(phone)) return res.status(400).json({ error: phoneProblem(phone) })
    const branch = await mutateDatabase((db) => {
      const target = (db.branches || []).find((item) => item.id === req.params.id && item.companyId === req.company.id && !item.deletedAt)
      if (!target) {
        const error = new Error('Filial topilmadi.')
        error.status = 404
        throw error
      }
      if (name && (db.branches || []).some((item) => item.id !== target.id && item.companyId === req.company.id && !item.deletedAt && item.name.toLowerCase() === name.toLowerCase())) {
        const error = new Error('Bunday nomli filial mavjud.')
        error.status = 409
        throw error
      }
      if (req.body.name !== undefined) target.name = name
      if (req.body.address !== undefined) target.address = address
      if (req.body.phone !== undefined) target.phone = phone
      target.updatedAt = new Date().toISOString()
      logActivity(db, req.user.id, req.user.role, 'branch-updated', `${target.name} filiali ma'lumotlari yangilandi`)
      return target
    })
    res.json({ message: 'Filial ma’lumotlari yangilandi.', branch })
  } catch (error) {
    next(error)
  }
})

router.delete('/branches/:id', manageOnly, async (req, res, next) => {
  try {
    await mutateDatabase((db) => {
      const target = (db.branches || []).find((item) => item.id === req.params.id && item.companyId === req.company.id && !item.deletedAt)
      if (!target) {
        const error = new Error('Filial topilmadi.')
        error.status = 404
        throw error
      }
      target.deletedAt = new Date().toISOString()
      const branchAdmin = db.users.find((user) => user.id === target.adminUserId && !user.deletedAt)
      if (branchAdmin) {
        branchAdmin.deletedAt = target.deletedAt
        db.sessions = db.sessions.filter((session) => session.userId !== branchAdmin.id)
      }
      logActivity(db, req.user.id, req.user.role, 'branch-deleted', `${target.name} filiali o'chirildi`)
    })
    res.json({ message: 'Filial o‘chirildi.' })
  } catch (error) {
    next(error)
  }
})

function companyAiResolver(req) {
  const role = req.user?.role === 'xodim' ? 'teacher' : 'company'
  const actorRole = req.user?.role || ''
  return {
    role,
    actorRole,
    identityKey: `company:${req.company?.id || ''}:${req.user?.id || ''}`,
    context: buildAssistantContext(role, actorRole, req.db, req.company, role === 'teacher' ? { teacherId: req.user?.id } : {}),
    companyId: req.company?.id || null,
    userId: req.user?.id || null,
    company: req.company,
    db: req.db
  }
}

router.post('/ai/chat', aiChatHandler(companyAiResolver))
router.post('/ai/history', aiHistoryHandler(companyAiResolver))
router.post('/ai/history/clear', aiHistoryClearHandler(companyAiResolver))
router.post('/ai/briefing', aiBriefingHandler(companyAiResolver))
router.post('/ai/report', aiReportHandler(companyAiResolver))

router.post('/ai/actions', async (req, res, next) => {
  try {
    const resolved = companyAiResolver(req)
    const result = await executeAiAction({
      req,
      role: resolved.role,
      actorRole: resolved.actorRole,
      action: req.body?.action,
      scope: { kind: 'company', companyId: req.company.id, userId: req.user.id }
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
    const canSeeAll = ['boshliq', 'menejer'].includes(req.user.role)
    const actions = await listAiActions({
      kind: 'company',
      companyId: req.company.id,
      userId: req.user.id,
      canSeeAll
    })
    res.json({ actions })
  } catch (error) {
    next(error)
  }
})

router.post('/ai/actions/:id/undo', async (req, res, next) => {
  try {
    const canUndoAll = ['boshliq', 'menejer'].includes(req.user.role)
    const result = await undoAiAction({
      id: req.params.id,
      kind: 'company',
      companyId: req.company.id,
      userId: req.user.id,
      canUndoAll,
      actorRole: req.user.role
    })
    res.json(result)
  } catch (error) {
    next(error)
  }
})

router.use((req, res, next) => {
  const profileRoute = req.path === '/profile/photo' || req.path.startsWith('/profile/photos/')
  const teacherRoutes = ['/teacher', '/attendance', '/test-categories', '/certificates', '/chat', '/audit-log', '/tasks']
  const allowed = teacherRoutes.some((route) => req.path.startsWith(route)) || profileRoute
  if (req.user.role === 'xodim' && !allowed) {
    return res.status(403).json({ error: 'O‘qituvchi faqat o‘ziga biriktirilgan guruhlarni ko‘ra oladi.' })
  }
  next()
})

router.get('/import/template/:mode', manageOnly, (req, res, next) => {
  try {
    const mode = ['students', 'groups', 'users'].includes(req.params.mode) ? req.params.mode : 'students'
    const buffer = buildImportTemplateBuffer(mode)
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    res.setHeader('Content-Disposition', `attachment; filename="${mode}-template.xlsx"`)
    res.send(buffer)
  } catch (error) {
    next(error)
  }
})

router.post('/import/excel', manageOnly, receiveExcel, async (req, res, next) => {
  try {
    const mode = String(req.body?.mode || 'all')
    if (!['all', 'students', 'groups', 'users'].includes(mode)) {
      return res.status(400).json({ error: 'Import turi noto‘g‘ri.' })
    }
    if (mode !== 'students' && mode !== 'groups' && req.user.role !== 'boshliq') {
      return res.status(403).json({ error: 'Xodimlarni faqat rahbar import qila oladi.' })
    }
    const parsed = parseImportWorkbook(req.file.buffer, mode, String(req.body?.sheet || ''))
    const errors = []
    const skipped = []
    const nameKey = (value) => String(value || '').trim().toLowerCase().replace(/\s+/g, ' ')
    const phoneKey = (value) => String(value || '').replace(/\D/g, '')
    const addError = (kind, row, message) => errors.push({ kind, row, message })

    const students = parsed.students.map((entry) => {
      const fullName = cleanString(entry.fullName, 100)
      const phone = normalizePhone(entry.phone)
      const parentPhone = normalizePhone(entry.parentPhone)
      if (fullName.length < 3) addError('students', entry.row, 'Ism va familiya to‘liq yozilishi kerak.')
      const phoneErr = phoneProblem(phone)
      if (phoneErr) addError('students', entry.row, phoneErr)
      if (parentPhone && phoneProblem(parentPhone)) addError('students', entry.row, 'Ota-ona telefon raqami noto‘g‘ri.')
      if (!['faol', 'muzlatilgan', 'bitirgan'].includes(entry.status)) addError('students', entry.row, 'Holat noto‘g‘ri.')
      if (!isValidISODate(entry.joinedAt)) addError('students', entry.row, 'Qabul sanasi noto‘g‘ri.')
      if (entry.birthDate && !isValidISODate(entry.birthDate)) addError('students', entry.row, 'Tug‘ilgan sana noto‘g‘ri.')
      if (entry.balance < 0 || entry.monthlyFee < 0) addError('students', entry.row, 'Balans yoki oylik summa noto‘g‘ri.')
      return {
        ...entry,
        fullName,
        phone,
        parentName: cleanString(entry.parentName, 100),
        parentPhone,
        notes: cleanString(entry.notes, 800),
        valid: fullName.length >= 3 && !phoneErr && (!parentPhone || !phoneProblem(parentPhone)) &&
          ['faol', 'muzlatilgan', 'bitirgan'].includes(entry.status) && isValidISODate(entry.joinedAt) &&
          (!entry.birthDate || isValidISODate(entry.birthDate)) && entry.balance >= 0 && entry.monthlyFee >= 0
      }
    })

    const groups = parsed.groups.map((entry) => {
      if (entry.name.length < 2) addError('groups', entry.row, 'Guruh nomi yozilishi kerak.')
      if (!entry.course) addError('groups', entry.row, 'Kurs yo‘nalishi yozilishi kerak.')
      if (entry.monthlyFee < 0) addError('groups', entry.row, 'Oylik to‘lov noto‘g‘ri.')
      if (!isValidGroupScheduleTime(cleanString(entry.time, 40))) addError('groups', entry.row, "Dars vaqti noto‘g‘ri. Masalan: 18:00 - 19:00.")
      if (!validTelegramGroupLink(entry.telegramGroupLink)) addError('groups', entry.row, 'Telegram havolasi noto‘g‘ri.')
      if (!isValidISODate(entry.startDate)) addError('groups', entry.row, 'Boshlanish sanasi noto‘g‘ri.')
      if (entry.endDate && !isValidISODate(entry.endDate)) addError('groups', entry.row, 'Tugash sanasi noto‘g‘ri.')
      if (!['faol', 'yakunlangan', 'kutilmoqda'].includes(entry.status)) addError('groups', entry.row, 'Holat noto‘g‘ri.')
      return {
        ...entry,
        name: cleanString(entry.name, 100),
        course: cleanString(entry.course, 100),
        teacherName: cleanString(entry.teacherName, 100),
        time: cleanString(entry.time, 40),
        room: cleanString(entry.room, 60),
        telegramGroupLink: cleanString(entry.telegramGroupLink, 200),
        valid: entry.name.length >= 2 && Boolean(entry.course) && entry.monthlyFee >= 0 &&
          isValidGroupScheduleTime(cleanString(entry.time, 40)) &&
          validTelegramGroupLink(entry.telegramGroupLink) && isValidISODate(entry.startDate) &&
          (!entry.endDate || isValidISODate(entry.endDate)) &&
          ['faol', 'yakunlangan', 'kutilmoqda'].includes(entry.status)
      }
    })

    const users = []
    for (const entry of parsed.users) {
      const fullName = cleanString(entry.fullName, 100)
      const phone = normalizePhone(entry.phone)
      if (fullName.length < 3) addError('users', entry.row, 'Xodim ismi to‘liq yozilishi kerak.')
      const phoneErr = phoneProblem(phone)
      if (phoneErr) addError('users', entry.row, phoneErr)
      let login = normalizeLogin(entry.login) || loginFromImport(fullName, phone)
      const password = entry.password || randomPassword()
      const passErr = passwordProblem(password)
      if (passErr) addError('users', entry.row, passErr)
      const valid = fullName.length >= 3 && !phoneErr && !passErr
      if (!valid) continue
      users.push({
        ...entry,
        fullName,
        phone,
        login,
        password,
        passwordHash: await bcrypt.hash(password, 12),
        role: entry.role,
        valid
      })
    }

    if (!students.length && !groups.length && !users.length) {
      return res.status(400).json({ error: 'Faylda import qilinadigan ma’lumot topilmadi.', errors })
    }

    const importedGroupIds = new Set()
    const telegramStudentGroupIds = new Set()
    const result = await mutateDatabase((db) => {
      const imported = { students: 0, groups: 0, users: 0 }
      const credentials = []
      const groupByName = new Map(activeGroups(db, req.company.id).map((group) => [nameKey(group.name), group]))
      const userByName = new Map(db.users
        .filter((user) => user.companyId === req.company.id && !user.deletedAt)
        .map((user) => [nameKey(user.fullName), user]))
      const loginTaken = new Set(db.users.filter((user) => !user.deletedAt).map((user) => user.login))
      if (db.owner?.login) loginTaken.add(db.owner.login)
      const studentKeys = new Set(activeStudents(db, req.company.id).map((student) => `${nameKey(student.fullName)}|${phoneKey(student.phone)}`))
      let currentStudents = activeStudents(db, req.company.id).length
      let currentTeachers = db.users.filter((user) => user.companyId === req.company.id && user.role === 'xodim' && !user.deletedAt).length
      const maxStudents = Number(req.company.subscription?.maxStudents || 0)
      const maxTeachers = Number(req.company.subscription?.maxTeachers || 0)

      for (const entry of users) {
        if (!entry.valid) continue
        if (loginTaken.has(entry.login)) {
          const base = entry.login
          let suffix = 2
          while (loginTaken.has(`${base}${suffix}`)) suffix += 1
          entry.login = `${base}${suffix}`
        }
        if (db.users.some((user) => user.companyId === req.company.id && !user.deletedAt && phoneKey(user.phone) && phoneKey(user.phone) === phoneKey(entry.phone))) {
          skipped.push({ kind: 'users', row: entry.row, message: 'Bu telefon raqamli xodim allaqachon bor.' })
          continue
        }
        if (entry.role === 'xodim' && maxTeachers > 0 && currentTeachers >= maxTeachers) {
          addError('users', entry.row, 'Tarif bo‘yicha o‘qituvchi limiti to‘ldi.')
          continue
        }
        const user = {
          id: newId(),
          role: entry.role,
          fullName: entry.fullName,
          login: entry.login,
          phone: entry.phone,
          passwordHash: entry.passwordHash,
          companyId: req.company.id,
          ...(entry.role === 'xodim' ? { compensation: { type: 'percentage', value: 0 } } : {}),
          createdAt: new Date().toISOString(),
          createdBy: req.user.id,
          lastLoginAt: null
        }
        db.users.push(user)
        loginTaken.add(entry.login)
        userByName.set(nameKey(entry.fullName), user)
        if (entry.role === 'xodim') currentTeachers += 1
        imported.users += 1
        credentials.push({ row: entry.row, fullName: entry.fullName, login: entry.login, password: entry.password })
      }

      for (const entry of groups) {
        if (!entry.valid) continue
        if (groupByName.has(nameKey(entry.name))) {
          skipped.push({ kind: 'groups', row: entry.row, message: 'Bu nomli guruh allaqachon bor.' })
          continue
        }
        let teacherId = ''
        if (entry.teacherName) {
          const teacher = userByName.get(nameKey(entry.teacherName)) || db.users.find((user) =>
            user.companyId === req.company.id && !user.deletedAt && user.role === 'xodim' &&
            nameKey(user.fullName).includes(nameKey(entry.teacherName))
          )
          if (!teacher) {
            addError('groups', entry.row, `"${entry.teacherName}" nomli o‘qituvchi topilmadi.`)
            continue
          }
          teacherId = teacher.id
        }
        const conflict = findGroupScheduleConflict(
          db.groups.filter((group) => group.companyId === req.company.id && !group.deletedAt),
          { ...entry, teacherId }
        )
        if (conflict) {
          addError('groups', entry.row, `Jadval "${conflict.name}" guruhi bilan to‘qnashmoqda. Boshqa vaqt, o‘qituvchi yoki xona tanlang.`)
          continue
        }
        const group = {
          id: newId(),
          companyId: req.company.id,
          name: entry.name,
          course: entry.course,
          teacherId,
          days: entry.days,
          time: entry.time,
          room: entry.room,
          monthlyFee: entry.monthlyFee,
          telegramGroupLink: moduleEnabled(req.company.subscription, 'telegramGroups') ? entry.telegramGroupLink : '',
          capacity: entry.capacity,
          startDate: entry.startDate,
          endDate: entry.endDate,
          status: entry.status,
          createdAt: new Date().toISOString(),
          createdBy: req.user.id
        }
        db.groups.push(group)
        groupByName.set(nameKey(entry.name), group)
        importedGroupIds.add(group.id)
        imported.groups += 1
      }

      for (const entry of students) {
        if (!entry.valid) continue
        const key = `${nameKey(entry.fullName)}|${phoneKey(entry.phone)}`
        if (studentKeys.has(key)) {
          skipped.push({ kind: 'students', row: entry.row, message: 'Bu o‘quvchi allaqachon bor.' })
          continue
        }
        if (maxStudents > 0 && currentStudents >= maxStudents) {
          addError('students', entry.row, 'Tarif bo‘yicha o‘quvchi limiti to‘ldi.')
          continue
        }
        const groupIds = []
        for (const groupName of entry.groups) {
          const group = groupByName.get(nameKey(groupName))
          if (!group) {
            addError('students', entry.row, `"${groupName}" nomli guruh topilmadi.`)
            break
          }
          groupIds.push(group.id)
        }
        if (entry.groups.length && groupIds.length !== entry.groups.length) continue
        const student = {
          id: newId(),
          companyId: req.company.id,
          fullName: entry.fullName,
          phone: entry.phone,
          parentName: entry.parentName,
          parentPhone: entry.parentPhone,
          groupId: groupIds[0] || null,
          groupIds,
          status: entry.status,
          balance: entry.balance,
          monthlyFee: entry.monthlyFee,
          joinedAt: entry.joinedAt,
          birthDate: entry.birthDate,
          notes: entry.notes,
          createdAt: new Date().toISOString(),
          createdBy: req.user.id
        }
        db.students.push(student)
        studentKeys.add(key)
        for (const groupId of groupIds) telegramStudentGroupIds.add(groupId)
        currentStudents += 1
        imported.students += 1
      }

      const total = imported.students + imported.groups + imported.users
      if (total > 0) {
        logActivity(db, req.user.id, req.user.role, 'excel-import', `Excel orqali ${imported.students} o‘quvchi, ${imported.groups} guruh, ${imported.users} xodim qo‘shildi`)
      }
      return { imported, credentials, total }
    })

    const telegramGroupsEnabled = moduleEnabled(req.company.subscription, 'telegramGroups')
    if (telegramGroupsEnabled && req.company.telegramAccount?.connected) {
      for (const groupId of importedGroupIds) {
        void syncGroupTelegram(req.company.id, groupId).catch(() => {})
      }
    }
    scheduleTelegramForGroups(req.company, [
      ...importedGroupIds,
      ...telegramStudentGroupIds
    ])

    const hasImport = result.total > 0
    res.status(hasImport || errors.length === 0 ? 201 : 400).json({
      message: hasImport
        ? `Import tugadi: ${result.imported.students} o‘quvchi, ${result.imported.groups} guruh, ${result.imported.users} xodim qo‘shildi.`
        : 'Hech qanday ma’lumot import qilinmadi.',
      ...result,
      skipped,
      errors
    })
  } catch (error) {
    next(error)
  }
})

function dailyRevenueSeries(payments, months = 6) {
  const now = new Date()
  const series = []
  for (let i = months - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1))
    const key = d.toISOString().slice(0, 7)
    const total = payments
      .filter((p) => String(p.paidAt || '').slice(0, 7) === key)
      .reduce((sum, p) => sum + Number(p.amount || 0), 0)
    series.push({
      month: d.toLocaleString('uz-UZ', { month: 'short' }),
      key,
      total
    })
  }
  return series
}

router.get('/overview', async (req, res) => {
  const db = req.db
  const companyId = req.company.id
  const studentsEnabled = moduleEnabled(req.company.subscription, 'students')
  const financeEnabled = moduleEnabled(req.company.subscription, 'finance')
  const leadsEnabled = moduleEnabled(req.company.subscription, 'leads')
  const reportsEnabled = moduleEnabled(req.company.subscription, 'reports')
  const attendanceEnabled = moduleEnabled(req.company.subscription, 'attendance')
  const students = activeStudents(db, companyId)
  const groups = activeGroups(db, companyId)
  const payments = companyPayments(db, companyId)
  const leads = db.leads.filter((l) => l.companyId === companyId && !l.deletedAt)
  const monthKey = todayISO().slice(0, 7)
  const revenue = payments
    .filter((p) => String(p.paidAt || '').slice(0, 7) === monthKey)
    .reduce((sum, p) => sum + Number(p.amount || 0), 0)
  const debt = students.reduce((sum, s) => sum + Math.max(0, Number(s.balance || 0)), 0)
  const activeLeads = leads.filter((l) => !['yozildi', "yo'qotilgan"].includes(l.status)).length
  const recentStudents = students
    .slice()
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, 5)
  const groupMap = new Map(groups.map((g) => [g.id, g.name]))
  res.json({
    overview: {
      students: studentsEnabled ? students.length : 0,
      activeStudents: studentsEnabled ? students.filter((s) => s.status === 'faol').length : 0,
      groups: studentsEnabled ? groups.length : 0,
      revenue: financeEnabled ? revenue : 0,
      debt: financeEnabled ? debt : 0,
      activeLeads: leadsEnabled ? activeLeads : 0,
      totalLeads: leadsEnabled ? leads.length : 0,
      conversion: leadsEnabled && leads.length
        ? Math.round((leads.filter((l) => l.status === 'yozildi').length / leads.length) * 100)
        : 0,
      revenueSeries: reportsEnabled ? dailyRevenueSeries(payments) : [],
      revenueTrends: reportsEnabled ? revenueTrendSeries(payments) : { weekly: [], monthly: [], yearly: [] },
      recentStudents: studentsEnabled ? recentStudents.map((s) => ({
        ...s,
        groupIds: studentGroupIds(s),
        groupName: studentGroupIds(s).map((id) => groupMap.get(id)).filter(Boolean).join(', ') || "Guruhsiz"
      })) : [],
      groupsSummary: studentsEnabled ? groups.slice(0, 5).map((g) => ({
        ...g,
        studentCount: students.filter((s) => studentInGroup(s, g.id)).length
      })) : [],
      attendanceRisks: studentsEnabled && attendanceEnabled
        ? attendanceRiskAlerts(
          students,
          db.attendance.filter((record) => record.companyId === companyId),
          todayISO()
        )
        : [],
      retentionRisks: studentsEnabled && attendanceEnabled
        ? retentionRiskAlerts(
          students.filter((student) => studentVisibleToUser(req, student)),
          db.attendance.filter((record) => record.companyId === companyId),
          moduleEnabled(req.company.subscription, 'homework')
            ? db.homeworkChecks.filter((record) => record.companyId === companyId)
            : [],
          todayISO()
        )
        : [],
      subscription: subscriptionState(req.company)
    }
  })
})

router.get('/students', async (req, res) => {
  const branches = branchOptions(req.db, req.company.id)
  const branchMap = new Map(branches.map((branch) => [branch.id, branch.name]))
  const allGroups = activeGroups(req.db, req.company.id)
  const groups = allGroups.filter((group) => groupVisibleToUser(req, group))
  const groupMap = new Map(allGroups.map((g) => [g.id, g.name]))
  const students = activeStudents(req.db, req.company.id)
    .filter((student) => studentVisibleToUser(req, student))
    .map((s) => {
      const branchId = s.branchId || selectedStudentBranch(req.db, req.company.id, studentGroupIds(s))
      return {
        ...s,
        branchId,
        branchName: branchMap.get(branchId) || "Filial tanlanmagan",
        groupIds: studentGroupIds(s),
        groupName: studentGroupIds(s).map((id) => groupMap.get(id)).filter(Boolean).join(', ') || "Guruhsiz"
      }
    })
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
  res.json({
    students,
    branches,
    groups: groups.map((g) => ({ id: g.id, name: g.name, monthlyFee: g.monthlyFee, branchId: g.branchId || '', branchName: g.branchId ? branchMap.get(g.branchId) || '' : '' }))
  })
})

function validateGroupForCompany(db, companyId, groupId) {
  if (!groupId) return null
  return db.groups.find((g) => g.id === groupId && g.companyId === companyId && !g.deletedAt) || null
}

function validateBranchForCompany(db, companyId, branchId) {
  if (!branchId) return null
  return (db.branches || []).find((branch) => branch.id === branchId && branch.companyId === companyId && !branch.deletedAt) || null
}

function groupNamesFor(db, companyId, groupIds) {
  return (groupIds || []).map((groupId) =>
    db.groups.find((group) => group.id === groupId && group.companyId === companyId && !group.deletedAt)?.name
  ).filter(Boolean)
}

function scheduleTelegramForGroups(company, groupIds) {
  if (!moduleEnabled(company?.subscription, 'telegramGroups')) return
  for (const groupId of new Set(groupIds || [])) {
    if (groupId) void scheduleGroupLinkDispatch(company.id, groupId)
  }
}

router.post('/students', manageOnly, async (req, res, next) => {
  try {
    const fullName = cleanString(req.body.fullName, 100)
    const phone = normalizePhone(req.body.phone)
    const parentName = cleanString(req.body.parentName, 100)
    const parentPhone = normalizePhone(req.body.parentPhone)
    const groupIds = Array.isArray(req.body.groupIds)
      ? [...new Set(req.body.groupIds.map((id) => cleanString(id, 80)).filter(Boolean))]
      : [cleanString(req.body.groupId, 80)].filter(Boolean)
    const status = String(req.body.status || 'faol')
    const balance = safeNumber(req.body.balance, 0)
    const monthlyFee = safeNumber(req.body.monthlyFee, 0)
    const joinedAt = cleanString(req.body.joinedAt, 10) || todayISO()
    const birthDate = cleanString(req.body.birthDate, 10)
    const notes = cleanString(req.body.notes, 800)
    if (fullName.length < 3) return res.status(400).json({ error: "O'quvchi ismini to'liq kiriting." })
    if (!phone) return res.status(400).json({ error: "O'quvchi telefonini kiriting." })
    const phoneErr = phoneProblem(phone)
    if (phoneErr) return res.status(400).json({ error: phoneErr })
    if (!['faol', 'muzlatilgan', 'bitirgan'].includes(status)) return res.status(400).json({ error: "Holat noto'g'ri." })
    if (!isValidISODate(joinedAt)) return res.status(400).json({ error: "Qabul sanasi noto'g'ri." })
    if (birthDate && !isValidISODate(birthDate)) return res.status(400).json({ error: "Tug'ilgan sana noto'g'ri." })
    if (balance < 0 || monthlyFee < 0) return res.status(400).json({ error: "Summa noto'g'ri." })
    const student = await mutateDatabase((db) => {
      const maxStudents = Number(req.company.subscription?.maxStudents || 0)
      const currentStudents = db.students.filter((entry) => entry.companyId === req.company.id && !entry.deletedAt).length
      if (maxStudents > 0 && currentStudents >= maxStudents) {
        const error = new Error(`Tanlangan tarif bo‘yicha ko‘pi bilan ${maxStudents} nafar o‘quvchi qo‘shish mumkin.`)
        error.status = 409
        error.code = 'STUDENT_PLAN_LIMIT'
        throw error
      }
      if (groupIds.some((groupId) => !validateGroupForCompany(db, req.company.id, groupId))) {
        const error = new Error('Guruh topilmadi.')
        error.status = 400
        throw error
      }
      const branchProblem = branchTransferProblem(db, req.company.id, groupIds)
      if (branchProblem) {
        const error = new Error(branchProblem)
        error.status = 400
        throw error
      }
      const branchId = selectedStudentBranch(db, req.company.id, groupIds) || userBranchId(req)
      if (branchId && !validateBranchForCompany(db, req.company.id, branchId)) {
        const error = new Error('Filial topilmadi.')
        error.status = 400
        throw error
      }
      if (userBranchId(req) && groupIds.some((groupId) => {
        const group = db.groups.find((entry) => entry.id === groupId && entry.companyId === req.company.id && !entry.deletedAt)
        return group?.branchId !== userBranchId(req)
      })) {
        const error = new Error('Faqat o‘z filialingiz guruhlarini tanlashingiz mumkin.')
        error.status = 403
        throw error
      }
      if (status === 'faol') {
        for (const groupId of groupIds) {
          const problem = groupCapacityProblem(db, req.company.id, groupId)
          if (problem) {
            const error = new Error(problem)
            error.status = 409
            error.code = 'GROUP_CAPACITY'
            throw error
          }
        }
      }
      const entry = {
        id: newId(),
        companyId: req.company.id,
        fullName,
        phone,
        parentName,
        parentPhone,
        groupId: groupIds[0] || null,
        groupIds,
        branchId,
        status,
        balance,
        monthlyFee,
        joinedAt,
        birthDate,
        notes,
        createdAt: new Date().toISOString(),
        createdBy: req.user.id
      }
      db.students.push(entry)
      addStudentMovement(db, {
        companyId: req.company.id,
        studentId: entry.id,
        type: 'created',
        toGroups: groupNamesFor(db, req.company.id, groupIds),
        toBranches: branchId ? [branchName(db, req.company.id, branchId)].filter(Boolean) : [],
        toStatus: status,
        createdBy: req.user.id
      })
      logActivity(db, req.user.id, req.user.role, 'student-created', `${fullName} o'quvchi sifatida qo'shildi`)
      return entry
    })
    scheduleTelegramForGroups(req.company, studentGroupIds(student))
    res.status(201).json({ message: "O'quvchi qo'shildi.", student })
  } catch (error) {
    next(error)
  }
})

router.get('/students/:id/movements', async (req, res) => {
  const student = req.db.students.find((entry) => entry.id === req.params.id && entry.companyId === req.company.id && !entry.deletedAt)
  if (!student || !studentVisibleToUser(req, student)) return res.status(404).json({ error: 'O‘quvchi topilmadi.' })
  res.json({ movements: studentMovementsFor(req.db, req.company.id, student.id) })
})

router.patch('/students/:id', manageOnly, async (req, res, next) => {
  try {
    const fields = {
      fullName: cleanString(req.body.fullName, 100),
      phone: normalizePhone(req.body.phone),
      parentName: cleanString(req.body.parentName, 100),
      parentPhone: normalizePhone(req.body.parentPhone),
      groupIds: req.body.groupIds === undefined && req.body.groupId === undefined
        ? undefined
        : Array.isArray(req.body.groupIds)
          ? [...new Set(req.body.groupIds.map((id) => cleanString(id, 80)).filter(Boolean))]
          : req.body.groupId === null
            ? []
            : [cleanString(req.body.groupId, 80)].filter(Boolean),
      status: String(req.body.status || ''),
      balance: req.body.balance === undefined ? undefined : safeNumber(req.body.balance, 0),
      monthlyFee: req.body.monthlyFee === undefined ? undefined : safeNumber(req.body.monthlyFee, 0),
      joinedAt: cleanString(req.body.joinedAt, 10),
      birthDate: cleanString(req.body.birthDate, 10),
      notes: cleanString(req.body.notes, 800)
    }
    if (!fields.fullName || fields.fullName.length < 3) return res.status(400).json({ error: "O'quvchi ismini kiriting." })
    const phoneErr = phoneProblem(fields.phone)
    if (phoneErr) return res.status(400).json({ error: phoneErr })
    if (!['faol', 'muzlatilgan', 'bitirgan'].includes(fields.status)) return res.status(400).json({ error: "Holat noto'g'ri." })
    if (fields.joinedAt && !isValidISODate(fields.joinedAt)) return res.status(400).json({ error: "Qabul sanasi noto'g'ri." })
    if (fields.birthDate && !isValidISODate(fields.birthDate)) return res.status(400).json({ error: "Tug'ilgan sana noto'g'ri." })
    const student = await mutateDatabase((db) => {
      const target = db.students.find((s) => s.id === req.params.id && s.companyId === req.company.id && !s.deletedAt)
      if (!target) {
        const error = new Error("O'quvchi topilmadi.")
        error.status = 404
        throw error
      }
      if (userBranchId(req) && studentBranchIdFor(db, req.company.id, target) !== userBranchId(req)) {
        const error = new Error("O'quvchi topilmadi.")
        error.status = 404
        throw error
      }
      if (fields.groupIds?.some((groupId) => !validateGroupForCompany(db, req.company.id, groupId))) {
        const error = new Error('Guruh topilmadi.')
        error.status = 400
        throw error
      }
      const nextStatus = fields.status || target.status
      const previousStatus = target.status
      const previousGroupIds = studentGroupIds(target)
      const currentGroupIds = new Set(previousGroupIds)
      const requestedGroupIds = fields.groupIds || [...currentGroupIds]
      const branchProblem = branchTransferProblem(db, req.company.id, requestedGroupIds)
      if (branchProblem) {
        const error = new Error(branchProblem)
        error.status = 400
        throw error
      }
      if (userBranchId(req) && fields.groupIds?.some((groupId) => {
        const group = db.groups.find((entry) => entry.id === groupId && entry.companyId === req.company.id && !entry.deletedAt)
        return group?.branchId !== userBranchId(req)
      })) {
        const error = new Error('Faqat o‘z filialingiz guruhlarini tanlashingiz mumkin.')
        error.status = 403
        throw error
      }
      const previousBranchId = studentBranchIdFor(db, req.company.id, target)
      const nextBranchId = fields.groupIds
        ? selectedStudentBranch(db, req.company.id, requestedGroupIds) || userBranchId(req)
        : previousBranchId
      if (nextBranchId && !validateBranchForCompany(db, req.company.id, nextBranchId)) {
        const error = new Error('Filial topilmadi.')
        error.status = 400
        throw error
      }
      if (userBranchId(req) && nextBranchId !== userBranchId(req)) {
        const error = new Error('O‘quvchini boshqa filialga ko‘chirish uchun markaz rahbariga murojaat qiling.')
        error.status = 403
        throw error
      }
      if (nextStatus === 'faol') {
        for (const groupId of requestedGroupIds) {
          if (currentGroupIds.has(groupId) && target.status === 'faol') continue
          const problem = groupCapacityProblem(db, req.company.id, groupId, target.id)
          if (problem) {
            const error = new Error(problem)
            error.status = 409
            error.code = 'GROUP_CAPACITY'
            throw error
          }
        }
      }
      const { groupIds, ...otherFields } = fields
      Object.assign(target, otherFields, {
        ...(groupIds ? { groupIds, groupId: groupIds[0] || null } : {}),
        ...(fields.groupIds ? { branchId: nextBranchId || '' } : {}),
        updatedAt: new Date().toISOString()
      })
      if (nextBranchId !== previousBranchId) {
        addStudentMovement(db, {
          companyId: req.company.id,
          studentId: target.id,
          type: 'branch',
          fromBranches: previousBranchId ? [branchName(db, req.company.id, previousBranchId)].filter(Boolean) : [],
          toBranches: nextBranchId ? [branchName(db, req.company.id, nextBranchId)].filter(Boolean) : [],
          createdBy: req.user.id
        })
      }
      if (nextStatus !== previousStatus) {
        addStudentMovement(db, {
          companyId: req.company.id,
          studentId: target.id,
          type: 'status',
          fromStatus: previousStatus,
          toStatus: nextStatus,
          createdBy: req.user.id
        })
      }
      if (groupIds && [...requestedGroupIds].sort().join('|') !== [...previousGroupIds].sort().join('|')) {
        addStudentMovement(db, {
          companyId: req.company.id,
          studentId: target.id,
          type: 'groups',
          fromGroups: groupNamesFor(db, req.company.id, previousGroupIds),
          toGroups: groupNamesFor(db, req.company.id, requestedGroupIds),
          createdBy: req.user.id
        })
      }
      logActivity(db, req.user.id, req.user.role, 'student-updated', `${target.fullName} ma'lumotlari yangilandi`)
      return target
    })
    scheduleTelegramForGroups(req.company, studentGroupIds(student))
    res.json({ message: "O'quvchi ma'lumotlari yangilandi.", student })
  } catch (error) {
    next(error)
  }
})

router.delete('/students/:id', manageOnly, async (req, res, next) => {
  try {
    await mutateDatabase((db) => {
      const target = db.students.find((s) => s.id === req.params.id && s.companyId === req.company.id && !s.deletedAt)
      if (!target || (userBranchId(req) && studentBranchIdFor(db, req.company.id, target) !== userBranchId(req))) {
        const error = new Error("O'quvchi topilmadi.")
        error.status = 404
        throw error
      }
      const targetBranchId = studentBranchIdFor(db, req.company.id, target)
      target.deletedAt = new Date().toISOString()
      addStudentMovement(db, {
        companyId: req.company.id,
        studentId: target.id,
        type: 'deleted',
        fromGroups: groupNamesFor(db, req.company.id, studentGroupIds(target)),
        fromBranches: targetBranchId ? [branchName(db, req.company.id, targetBranchId)].filter(Boolean) : [],
        createdBy: req.user.id
      })
      logActivity(db, req.user.id, req.user.role, 'student-deleted', `${target.fullName} o'quvchilar ro'yxatidan chiqarildi`)
      return true
    })
    res.json({ message: "O'quvchi o'chirildi." })
  } catch (error) {
    next(error)
  }
})

router.get('/waitlist', async (req, res) => {
  const groups = activeGroups(req.db, req.company.id)
  const groupMap = new Map(groups.map((group) => [group.id, group.name]))
  const entries = (req.db.waitlist || [])
    .filter((entry) => entry.companyId === req.company.id && !entry.deletedAt)
    .map((entry) => ({ ...entry, groupName: groupMap.get(entry.groupId) || "Guruh o‘chirilgan" }))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
  res.json({ entries })
})

router.post('/waitlist', manageOnly, async (req, res, next) => {
  try {
    const fullName = cleanString(req.body.fullName, 100)
    const phone = normalizePhone(req.body.phone)
    const parentName = cleanString(req.body.parentName, 100)
    const parentPhone = normalizePhone(req.body.parentPhone)
    const groupId = cleanString(req.body.groupId, 80)
    const note = cleanString(req.body.note, 500)
    if (fullName.length < 3) return res.status(400).json({ error: "O‘quvchi ismini to‘liq kiriting." })
    const phoneErr = phoneProblem(phone)
    if (phoneErr) return res.status(400).json({ error: phoneErr })
    if (!validateGroupForCompany(req.db, req.company.id, groupId)) return res.status(400).json({ error: 'Guruh topilmadi.' })
    if (waitlistDuplicate(req.db.waitlist, { companyId: req.company.id, phone, groupId })) {
      return res.status(409).json({ error: 'Bu telefon raqami ushbu guruh navbatida allaqachon bor.' })
    }
    const entry = await mutateDatabase((db) => {
      const target = {
        id: newId(),
        companyId: req.company.id,
        fullName,
        phone,
        parentName,
        parentPhone,
        groupId,
        note,
        status: 'kutmoqda',
        createdAt: new Date().toISOString(),
        createdBy: req.user.id
      }
      db.waitlist = db.waitlist || []
      db.waitlist.push(target)
      logActivity(db, req.user.id, req.user.role, 'waitlist-created', `${fullName} guruh navbatiga qo‘shildi`)
      return target
    })
    res.status(201).json({ message: 'Navbatga qo‘shildi.', entry })
  } catch (error) {
    next(error)
  }
})

router.patch('/waitlist/:id', manageOnly, async (req, res, next) => {
  try {
    const targetStatus = String(req.body.status || '')
    if (!WAITLIST_STATUSES.includes(targetStatus)) return res.status(400).json({ error: 'Navbat holati noto‘g‘ri.' })
    const entry = await mutateDatabase((db) => {
      const target = (db.waitlist || []).find((entry) => entry.id === req.params.id && entry.companyId === req.company.id && !entry.deletedAt)
      if (!target) {
        const error = new Error('Navbat yozuvi topilmadi.')
        error.status = 404
        throw error
      }
      target.status = waitlistStatus(targetStatus)
      const note = cleanString(req.body.note, 500)
      if (note || req.body.note === '') target.note = note
      target.updatedAt = new Date().toISOString()
      if (target.status === 'yozildi') target.enrolledAt = target.updatedAt
      if (target.status === 'bekor') target.cancelledAt = target.updatedAt
      logActivity(db, req.user.id, req.user.role, 'waitlist-updated', `${target.fullName} navbat holati yangilandi`)
      return target
    })
    res.json({ message: 'Navbat yangilandi.', entry })
  } catch (error) {
    next(error)
  }
})

router.delete('/waitlist/:id', manageOnly, async (req, res, next) => {
  try {
    await mutateDatabase((db) => {
      const target = (db.waitlist || []).find((entry) => entry.id === req.params.id && entry.companyId === req.company.id && !entry.deletedAt)
      if (!target) {
        const error = new Error('Navbat yozuvi topilmadi.')
        error.status = 404
        throw error
      }
      target.deletedAt = new Date().toISOString()
      logActivity(db, req.user.id, req.user.role, 'waitlist-deleted', `${target.fullName} navbatdan chiqarildi`)
    })
    res.json({ message: 'Navbatdan chiqarildi.' })
  } catch (error) {
    next(error)
  }
})

router.get('/groups', async (req, res) => {
  const students = activeStudents(req.db, req.company.id)
  const teachers = req.db.users.filter((u) => u.companyId === req.company.id && !u.deletedAt)
  const teacherMap = new Map(teachers.map((t) => [t.id, t.fullName]))
  const teacherOptions = teachers.filter((t) => t.role === 'xodim')
  const planMap = new Map((req.db.teacherPlans || [])
    .filter((plan) => plan.companyId === req.company.id)
    .map((plan) => [plan.id, plan]))
  const waitlistByGroup = waitlistCounts(req.db.waitlist, req.company.id)
  const branches = branchOptions(req.db, req.company.id)
  const branchMap = new Map(branches.map((branch) => [branch.id, branch.name]))
  const groups = activeGroups(req.db, req.company.id)
    .filter((group) => groupVisibleToUser(req, group))
    .map((g) => {
      const currentPlan = planMap.get(g.currentPlanId) || null
      return {
        ...g,
        branchId: g.branchId || '',
        branchName: branchMap.get(g.branchId) || "Filial tanlanmagan",
        studentCount: students.filter((s) => studentInGroup(s, g.id)).length,
        waitlistCount: waitlistByGroup.get(g.id) || 0,
        teacherName: teacherMap.get(g.teacherId) || "Tayinlanmagan",
        currentPlanId: currentPlan?.id || '',
        currentPlan,
        telegramSummary: telegramGroupSummary(g, students)
      }
    })
    .sort((a, b) => String(a.name).localeCompare(String(b.name)))
  res.json({
    groups,
    branches,
    teachers: teacherOptions.map((t) => ({ id: t.id, fullName: t.fullName, role: t.role })),
    telegramAccountConnected: Boolean(req.company.telegramAccount?.connected),
    telegramGroupsEnabled: moduleEnabled(req.company.subscription, 'telegramGroups')
  })
})

router.get('/telegram-account', manageOnly, (req, res) => {
  res.json({ telegram: publicTelegramAccount(req.company) })
})

router.post('/telegram-account/send-code', manageOnly, async (req, res, next) => {
  try {
    const result = await requestTelegramLoginCode(req.company.id, {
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

router.post('/telegram-account/resend-code', manageOnly, async (req, res, next) => {
  try {
    const result = await resendTelegramLoginCode(req.company.id)
    res.json({
      message: 'Tasdiqlash kodi qayta yuborildi.',
      telegram: result.telegram
    })
  } catch (error) {
    next(error)
  }
})

router.post('/telegram-account/sign-in', manageOnly, async (req, res, next) => {
  try {
    const result = await submitTelegramLoginCode(req.company.id, {
      code: req.body?.code,
      password: req.body?.password,
      actor: req.user
    })
    res.json({
      message: result.requiresPassword
        ? 'Ikki bosqichli parolni kiriting.'
        : 'Telegram administrator akkaunti ulandi.',
      ...result
    })
  } catch (error) {
    next(error)
  }
})

router.delete('/telegram-account', manageOnly, async (req, res, next) => {
  try {
    const telegram = await disconnectTelegramAccount(req.company.id, req.user)
    res.json({ message: "Telegram administrator akkaunti uzildi.", telegram })
  } catch (error) {
    next(error)
  }
})

function groupPayload(req) {
  const days = Array.isArray(req.body.days)
    ? req.body.days.filter((d) => ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'].includes(d))
    : []
  return {
    name: cleanString(req.body.name, 100),
    course: cleanString(req.body.course, 100),
    teacherId: cleanString(req.body.teacherId, 80),
    days,
    time: cleanString(req.body.time, 40),
    room: cleanString(req.body.room, 60),
    monthlyFee: safeNumber(req.body.monthlyFee, 0),
    telegramGroupLink: cleanString(req.body.telegramGroupLink, 200),
    branchId: cleanString(req.body.branchId, 80),
    capacity: Math.max(1, safeNumber(req.body.capacity, 20)),
    startDate: cleanString(req.body.startDate, 10) || todayISO(),
    endDate: cleanString(req.body.endDate, 10),
    status: String(req.body.status || 'faol')
  }
}

function validTelegramGroupLink(value) {
  if (!value) return true
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && ['t.me', 'telegram.me'].includes(url.hostname.toLowerCase())
  } catch {
    return false
  }
}

router.post('/groups', manageOnly, async (req, res, next) => {
  try {
    const telegramGroupsEnabled = moduleEnabled(req.company.subscription, 'telegramGroups')
    const data = groupPayload(req)
    if (!telegramGroupsEnabled) data.telegramGroupLink = ''
    if (data.name.length < 2) return res.status(400).json({ error: 'Guruh nomini kiriting.' })
    if (!data.course) return res.status(400).json({ error: "Kurs yo'nalishini kiriting." })
    if (data.monthlyFee < 0) return res.status(400).json({ error: "Oylik to'lov noto'g'ri." })
    if (!isValidGroupScheduleTime(data.time)) return res.status(400).json({ error: "Dars vaqti noto'g'ri. Masalan: 14:00 - 15:30 yoki 14:00 15:30." })
    if (!validTelegramGroupLink(data.telegramGroupLink)) return res.status(400).json({ error: 'Telegram guruh havolasi noto‘g‘ri.' })
    if (!isValidISODate(data.startDate)) return res.status(400).json({ error: 'Boshlanish sanasi noto‘g‘ri.' })
    if (data.endDate && !isValidISODate(data.endDate)) return res.status(400).json({ error: 'Tugash sanasi noto‘g‘ri.' })
    if (!['faol', 'yakunlangan', 'kutilmoqda'].includes(data.status)) return res.status(400).json({ error: "Guruh holati noto'g'ri." })
    if (userBranchId(req)) data.branchId = userBranchId(req)
    if (data.branchId && !validateBranchForCompany(req.db, req.company.id, data.branchId)) return res.status(400).json({ error: 'Filial topilmadi.' })
    const group = await mutateDatabase((db) => {
      if (data.branchId && !validateBranchForCompany(db, req.company.id, data.branchId)) {
        const error = new Error('Filial topilmadi.')
        error.status = 400
        throw error
      }
      const conflict = findGroupScheduleConflict(
        db.groups.filter((entry) => entry.companyId === req.company.id && !entry.deletedAt),
        data
      )
      if (conflict) {
        const error = new Error(`Jadval ${conflict.name} guruhi bilan to‘qnashmoqda. Boshqa vaqt, o‘qituvchi yoki xona tanlang.`)
        error.status = 409
        throw error
      }
      if (data.teacherId) {
        const teacher = db.users.find(
          (u) => u.id === data.teacherId && u.companyId === req.company.id && !u.deletedAt && u.role === 'xodim'
        )
        if (!teacher) {
          const error = new Error("O'qituvchi topilmadi. Guruhga faqat o‘qituvchi hisobini biriktirish mumkin.")
          error.status = 400
          throw error
        }
      }
      const entry = {
        id: newId(),
        companyId: req.company.id,
        ...data,
        createdAt: new Date().toISOString(),
        createdBy: req.user.id
      }
      db.groups.push(entry)
      logActivity(db, req.user.id, req.user.role, 'group-created', `${data.name} guruhi yaratildi`)
      return entry
    })
    let telegramGroup = group
    let telegramWarning = ''
    if (telegramGroupsEnabled && req.company.telegramAccount?.connected) {
      try {
        const result = await syncGroupTelegram(req.company.id, group.id)
        if (result?.group) telegramGroup = result.group
        telegramWarning = result?.warning || ''
      } catch (error) {
        telegramWarning = error?.safeForClient ? error.message : 'Telegram guruhini yaratib bo‘lmadi.'
      }
    }
    res.status(201).json({
      message: 'Guruh yaratildi.',
      group: telegramGroup,
      ...(telegramWarning ? { telegramWarning } : {})
    })
  } catch (error) {
    next(error)
  }
})

router.patch('/groups/:id', manageOnly, async (req, res, next) => {
  try {
    const telegramGroupsEnabled = moduleEnabled(req.company.subscription, 'telegramGroups')
    const data = groupPayload(req)
    if (data.name.length < 2) return res.status(400).json({ error: 'Guruh nomini kiriting.' })
    if (!data.course) return res.status(400).json({ error: "Kurs yo'nalishini kiriting." })
    if (!isValidGroupScheduleTime(data.time)) return res.status(400).json({ error: "Dars vaqti noto'g'ri. Masalan: 14:00 - 15:30 yoki 14:00 15:30." })
    if (!validTelegramGroupLink(data.telegramGroupLink)) return res.status(400).json({ error: 'Telegram guruh havolasi noto‘g‘ri.' })
    let telegramAction = ''
    const group = await mutateDatabase((db) => {
      const target = db.groups.find((g) => g.id === req.params.id && g.companyId === req.company.id && !g.deletedAt)
      if (!target || !groupVisibleToUser(req, target)) {
        const error = new Error('Guruh topilmadi.')
        error.status = 404
        throw error
      }
      if (userBranchId(req)) data.branchId = userBranchId(req)
      if (data.branchId && !validateBranchForCompany(db, req.company.id, data.branchId)) {
        const error = new Error('Filial topilmadi.')
        error.status = 400
        throw error
      }
      const enrolled = groupStudentCount(db, req.company.id, target.id)
      if (data.branchId !== (target.branchId || '') && enrolled > 0) {
        const error = new Error(`Guruhda ${enrolled} nafar o‘quvchi bor. Filialni o‘zgartirish uchun avval ularni boshqa filial guruhiga ko‘chiring.`)
        error.status = 409
        throw error
      }
      if (data.capacity < enrolled) {
        const error = new Error(`Sig‘imni ${enrolled} dan kam qilib bo‘lmaydi: guruhda ${enrolled} nafar faol o‘quvchi bor.`)
        error.status = 409
        error.code = 'GROUP_CAPACITY'
        throw error
      }
      const conflict = findGroupScheduleConflict(
        db.groups.filter((entry) => entry.companyId === req.company.id && !entry.deletedAt),
        data,
        target.id
      )
      if (conflict) {
        const error = new Error(`Jadval ${conflict.name} guruhi bilan to‘qnashmoqda. Boshqa vaqt, o‘qituvchi yoki xona tanlang.`)
        error.status = 409
        throw error
      }
      if (data.teacherId) {
        const teacher = db.users.find(
          (u) => u.id === data.teacherId && u.companyId === req.company.id && !u.deletedAt && u.role === 'xodim'
        )
        if (!teacher) {
          const error = new Error("O'qituvchi topilmadi. Guruhga faqat o‘qituvchi hisobini biriktirish mumkin.")
          error.status = 400
          throw error
        }
      }
      if (!telegramGroupsEnabled) data.telegramGroupLink = target.telegramGroupLink || ''
      const previousLink = cleanString(target.telegramGroupLink, 200)
      const previousSync = target.telegramSync || {}
      const linkChanged = data.telegramGroupLink !== previousLink
      const titleChanged = telegramGroupTitle(data) !== telegramGroupTitle(target)
      const teacherChanged = (data.teacherId || '') !== (target.teacherId || '')
      const company = db.companies.find((entry) => entry.id === req.company.id && !entry.deletedAt)
      Object.assign(target, data, { updatedAt: new Date().toISOString() })
      if (linkChanged) {
        target.telegramLinkDelivery = null
        if (company?.telegramChats) delete company.telegramChats[target.id]
        if (data.telegramGroupLink) {
          target.telegramSync = {
            status: 'manual',
            linkSource: 'manual',
            teacherStatus: 'manual',
            error: '',
            teacherError: "Qo‘lda kiritilgan havolada o‘qituvchi avtomatik qo‘shilmaydi.",
            updatedAt: new Date().toISOString()
          }
          if (req.company.telegramAccount?.connected) telegramAction = 'dispatch'
        } else {
          delete target.telegramSync
        }
      } else if (
        telegramGroupsEnabled &&
        req.company.telegramAccount?.connected &&
        data.telegramGroupLink &&
        previousSync.linkSource === 'auto' &&
        (titleChanged || teacherChanged)
      ) {
        telegramAction = 'sync'
      }
      logActivity(db, req.user.id, req.user.role, 'group-updated', `${target.name} guruhi yangilandi`)
      return target
    })
    let telegramGroup = group
    let telegramWarning = ''
    if (telegramAction === 'sync') {
      try {
        const result = await syncGroupTelegram(req.company.id, group.id)
        if (result?.group) telegramGroup = result.group
        telegramWarning = result?.warning || ''
      } catch (error) {
        telegramWarning = error?.safeForClient ? error.message : 'Telegram guruhini sinxronlab bo‘lmadi.'
      }
    } else if (telegramAction === 'dispatch') {
      void scheduleGroupLinkDispatch(req.company.id, group.id)
    }
    res.json({
      message: 'Guruh yangilandi.',
      group: telegramGroup,
      ...(telegramWarning ? { telegramWarning } : {})
    })
  } catch (error) {
    next(error)
  }
})

router.post('/groups/:id/telegram-sync', manageOnly, async (req, res, next) => {
  try {
    const result = await syncGroupTelegram(req.company.id, req.params.id)
    res.json({
      message: result.warning
        ? "Guruh sinxronlandi, lekin ogohlantirishlar bor."
        : 'Telegram guruhi sinxronlandi.',
      group: result.group,
      warning: result.warning || ''
    })
  } catch (error) {
    next(error)
  }
})

router.delete('/groups/:id/telegram-group', manageOnly, async (req, res, next) => {
  try {
    const result = await deleteTelegramGroup(req.company.id, req.params.id)
    res.json(result)
  } catch (error) {
    next(error)
  }
})

router.delete('/groups/:id', manageOnly, async (req, res, next) => {
  try {
    const result = await mutateDatabase((db) => {
      const target = db.groups.find((g) => g.id === req.params.id && g.companyId === req.company.id && !g.deletedAt)
      if (!target || !groupVisibleToUser(req, target)) {
        const error = new Error('Guruh topilmadi.')
        error.status = 404
        throw error
      }
      const count = db.students.filter((s) => studentInGroup(s, target.id) && s.companyId === req.company.id && !s.deletedAt).length
      if (count > 0) {
        const error = new Error(`Guruhda ${count} o'quvchi bor. Avval ularni boshqa guruhga o'tkazing.`)
        error.status = 409
        throw error
      }
      target.deletedAt = new Date().toISOString()
      const company = db.companies.find((entry) => entry.id === req.company.id && !entry.deletedAt)
      if (company?.telegramChats) delete company.telegramChats[target.id]
      logActivity(db, req.user.id, req.user.role, 'group-deleted', `${target.name} guruhi o'chirildi`)
      return true
    })
    res.json({ message: "Guruh o'chirildi.", deleted: result })
  } catch (error) {
    next(error)
  }
})

router.post('/teacher/groups/:id/reminder', teacherOnly, async (req, res, next) => {
  try {
    const groupId = String(req.params.id)
    const title = cleanString(req.body.title, 120)
    const text = cleanString(req.body.text, 900)
    if (title.length < 3) return res.status(400).json({ error: 'Eslatma sarlavhasini kiriting.' })
    if (text.length < 3) return res.status(400).json({ error: 'Eslatma matnini kiriting.' })
    const result = await mutateDatabase((db) => {
      const group = teacherGroup(db, req, groupId)
      if (!group) {
        const error = new Error('Guruh topilmadi yoki sizga biriktirilmagan.')
        error.status = 404
        throw error
      }
      const students = teacherStudents(db, req, groupId)
      let queued = 0
      let unlinked = 0
      for (const student of students) {
        const notification = queueStudentNotification(db, student, {
          type: 'lesson-reminder',
          title,
          text: `${text}\n${group.name}`,
          dedupeKey: `reminder:${req.user.id}:${groupId}:${title}:${text}:${todayISO()}`
        })
        if (notification?.status === 'queued') queued += 1
        else unlinked += 1
      }
      logActivity(db, req.user.id, req.user.role, 'lesson-reminder-created', `${group.name} — ${title}`)
      return { queued, unlinked, students: students.length }
    })
    void deliverTelegramNotifications().catch((error) => {
      console.error('[Telegram eslatmalari] Yetkazib berish xatosi:', error)
    })
    res.status(201).json({
      message: `${result.queued} o‘quvchiga eslatma navbatga qo‘yildi.`,
      ...result
    })
  } catch (error) {
    next(error)
  }
})

router.post('/live-lesson/notify', attendanceAccess, async (req, res, next) => {
  try {
    const groupId = cleanString(req.body.groupId, 80)
    const groupName = cleanString(req.body.groupName, 120)
    const roomCode = cleanString(req.body.roomCode, 80)
    if (!roomCode) return res.status(400).json({ error: 'Xona kodi topilmadi.' })

    const group = req.db.groups.find((entry) =>
      entry.companyId === req.company.id && !entry.deletedAt &&
      (!groupId || entry.id === groupId) && (!groupName || entry.name === groupName)
    )
    if (!group || !groupVisibleToUser(req, group)) return res.status(404).json({ error: 'Guruh topilmadi.' })

    let link = cleanString(req.body.link, 600)
    if (link) {
      let parsed
      try { parsed = new URL(link) } catch { return res.status(400).json({ error: 'Havola noto‘g‘ri.' }) }
      if (!['http:', 'https:'].includes(parsed.protocol)) return res.status(400).json({ error: 'Havola noto‘g‘ri.' })
      const path = decodeURIComponent(parsed.pathname)
      if (!path.includes(`/jonli/${roomCode}`)) return res.status(400).json({ error: 'Havola jonli dars xonasiga tegishli emas.' })
    } else {
      const base = String(process.env.PUBLIC_BASE_URL || '').trim().replace(/\/+$/, '')
      if (base) link = `${base}/jonli/${encodeURIComponent(roomCode)}`
    }
    if (!link) return res.status(400).json({ error: 'Jonli dars havolasi topilmadi.' })

    const students = req.db.students.filter((student) =>
      student.companyId === req.company.id && !student.deletedAt && studentInGroup(student, group.id)
    )
    let queued = 0
    let unlinked = 0
    await mutateDatabase((db) => {
      for (const student of students) {
        const notification = queueStudentNotification(db, student, {
          type: 'live-lesson',
          title: 'Onlayn dars boshlandi',
          text: `${group.name} guruhi uchun onlayn dars boshlandi. Darsga qo‘shilish: ${link}`,
          dedupeKey: `live-lesson:${group.id}:${roomCode}`
        })
        if (notification?.status === 'queued') queued += 1
        else unlinked += 1
      }
      logActivity(db, req.user.id, req.user.role, 'live-lesson-notify', `${group.name} guruhi uchun onlayn dars xabari yuborildi`)
    })
    void deliverTelegramNotifications()
    res.json({ message: `${queued} o‘quvchiga xabar yuborildi.`, notified: queued, unlinked, students: students.length, link })
  } catch (error) {
    next(error)
  }
})

router.get('/attendance', attendanceAccess, async (req, res) => {
  const groupId = String(req.query.groupId || '')
  const date = String(req.query.date || todayISO())
  if (!isValidISODate(date)) return res.status(400).json({ error: "Sana noto'g'ri." })
  if (!groupId) return res.status(400).json({ error: 'Guruhni tanlang.' })
  if (groupId === '__all__') {
    if (!canManage(req)) return res.status(403).json({ error: 'Barcha o‘quvchilar bo‘yicha davomat faqat administratorga ochiq.' })
    const students = req.db.students
      .filter((student) => student.companyId === req.company.id && !student.deletedAt && student.status === 'faol')
      .map((student) => ({ id: student.id, fullName: student.fullName, phone: student.phone, profilePhoto: student.profilePhoto || '' }))
    const recordsMap = new Map()
    for (const doc of req.db.attendance.filter((entry) => entry.companyId === req.company.id && entry.date === date)) {
      for (const record of doc.records || []) {
        if (!recordsMap.has(record.studentId)) recordsMap.set(record.studentId, record.status)
      }
    }
    const updatedDocs = req.db.attendance.filter((entry) => entry.companyId === req.company.id && entry.date === date)
    return res.json({
      group: { id: '__all__', name: 'Barcha o‘quvchilar' },
      date,
      students,
      records: [...recordsMap].map(([studentId, status]) => ({ studentId, status })),
      updatedAt: updatedDocs.map((entry) => entry.updatedAt).filter(Boolean).sort().at(-1) || null
    })
  }
  const group = teacherGroup(req.db, req, groupId) || (canManage(req) ? req.db.groups.find((g) => g.id === groupId && g.companyId === req.company.id && !g.deletedAt) : null)
  if (!group) return res.status(404).json({ error: 'Guruh topilmadi.' })
  const students = teacherStudents(req.db, req, groupId)
    .map((s) => ({ id: s.id, fullName: s.fullName, phone: s.phone, profilePhoto: s.profilePhoto || '' }))
  const doc = req.db.attendance.find((a) => a.companyId === req.company.id && a.groupId === groupId && a.date === date)
  res.json({
    group: { id: group.id, name: group.name },
    date,
    students,
    records: doc?.records || [],
    updatedAt: doc?.updatedAt || null
  })
})

router.post('/attendance/qr', attendanceAccess, async (req, res, next) => {
  try {
    if (!moduleEnabled(req.company.subscription, 'studentPortal')) {
      return res.status(403).json({ error: 'QR davomat o‘quvchi paneli yoqilgan tarifda mavjud.' })
    }
    const qrCode = cleanString(req.body.qrCode, 300)
    const date = cleanString(req.body.date, 10) || todayISO()
    let groupId = cleanString(req.body.groupId, 80)
    const match = /^EDU:([a-zA-Z0-9_-]+):([a-f0-9]{48})$/.exec(qrCode)
    if (!match) return res.status(400).json({ error: 'QR kod noto‘g‘ri.' })
    if (!isValidISODate(date)) return res.status(400).json({ error: 'Davomat sanasi noto‘g‘ri.' })
    const student = req.db.students.find((entry) =>
      entry.id === match[1] && entry.companyId === req.company.id && !entry.deletedAt && entry.status === 'faol'
    )
    if (!student || !/^[a-f0-9]{48}$/.test(String(student.qrToken || ''))) {
      return res.status(404).json({ error: 'QR kodga mos faol o‘quvchi topilmadi.' })
    }
    const providedToken = Buffer.from(match[2], 'hex')
    const savedToken = Buffer.from(student.qrToken, 'hex')
    if (providedToken.length !== savedToken.length || !crypto.timingSafeEqual(providedToken, savedToken)) {
      return res.status(404).json({ error: 'QR kod yaroqsiz.' })
    }
    const groupIds = studentGroupIds(student)
    if (groupId && !groupIds.includes(groupId) && groupIds.length === 1) groupId = groupIds[0]
    if (!groupId && groupIds.length === 1) groupId = groupIds[0]
    if (!groupId || !groupIds.includes(groupId)) {
      return res.status(400).json({ error: 'O‘quvchi bir nechta guruhda. Skanerdan oldin guruhni tanlang.' })
    }
    const group = req.db.groups.find((entry) =>
      entry.id === groupId && entry.companyId === req.company.id && !entry.deletedAt && entry.status === 'faol'
    )
    if (!group) return res.status(404).json({ error: 'Guruh faol emas yoki topilmadi.' })
    if (req.user.role === 'xodim' && !teacherGroup(req.db, req, groupId)) {
      return res.status(403).json({ error: 'Bu guruhga davomat kiritish huquqi yo‘q.' })
    }
    const attendance = await mutateDatabase((db) => {
      let document = db.attendance.find((entry) =>
        entry.companyId === req.company.id && entry.groupId === groupId && entry.date === date
      )
      if (!document) {
        document = {
          id: newId(),
          companyId: req.company.id,
          groupId,
          date,
          records: [],
          updatedAt: new Date().toISOString(),
          updatedBy: req.user.id
        }
        db.attendance.push(document)
      }
      const record = document.records.find((entry) => entry.studentId === student.id)
      if (record) {
        record.status = 'present'
        record.updatedAt = new Date().toISOString()
      } else {
        document.records.push({ studentId: student.id, status: 'present', updatedAt: new Date().toISOString() })
      }
      document.updatedAt = new Date().toISOString()
      document.updatedBy = req.user.id
      return document
    })
    res.json({
      message: 'Davomat saqlandi.',
      attendance,
      student: { id: student.id, fullName: student.fullName },
      group: { id: group.id, name: group.name }
    })
  } catch (error) {
    next(error)
  }
})

router.post('/attendance', attendanceAccess, async (req, res, next) => {
  try {
    const groupId = cleanString(req.body.groupId, 80)
    const date = String(req.body.date || todayISO())
    const source = cleanString(req.body.source, 20)
    const records = Array.isArray(req.body.records) ? req.body.records : []
    if (source && source !== 'face') return res.status(400).json({ error: 'Davomat manbasi noto‘g‘ri.' })
    if (source === 'face' && !moduleEnabled(req.company.subscription, 'faceAttendance')) {
      return res.status(403).json({ error: 'Face ID davomat tanlangan tarifda mavjud emas.' })
    }
    if (!groupId) return res.status(400).json({ error: 'Guruhni tanlang.' })
    if (!isValidISODate(date)) return res.status(400).json({ error: "Sana noto'g'ri." })
    if (date > todayISO()) return res.status(400).json({ error: "Kelajakdagi sanaga davomat belgilab bo'lmaydi." })
    if (!records.length) return res.status(400).json({ error: "Davomat uchun o'quvchilarni belgilang." })
    if (groupId === '__all__') {
      if (!canManage(req)) return res.status(403).json({ error: 'Barcha o‘quvchilar bo‘yicha davomat faqat administratorga ochiq.' })
      const result = await mutateDatabase((db) => {
        const students = db.students.filter((student) =>
          student.companyId === req.company.id && !student.deletedAt && student.status === 'faol'
        )
        const studentMap = new Map(students.map((student) => [student.id, student]))
        const cleanRecords = []
        for (const record of records) {
          if (!studentMap.has(record.studentId) || !['present', 'absent', 'late', 'excused'].includes(record.status)) {
            const error = new Error("Davomat holati yoki o'quvchi noto'g'ri.")
            error.status = 400
            throw error
          }
          cleanRecords.push({ studentId: record.studentId, status: record.status })
        }
        const at = new Date().toISOString()
        const touchedGroups = new Set()
        for (const record of cleanRecords) {
          const student = studentMap.get(record.studentId)
          const groupIds = studentGroupIds(student)
          for (const studentGroupId of groupIds) {
            const group = db.groups.find((entry) => entry.id === studentGroupId && entry.companyId === req.company.id && !entry.deletedAt)
            if (!group) continue
            let doc = db.attendance.find((entry) => entry.companyId === req.company.id && entry.groupId === studentGroupId && entry.date === date)
            if (!doc) {
              doc = { id: newId(), companyId: req.company.id, groupId: studentGroupId, date, records: [], createdAt: at, updatedAt: at, updatedBy: req.user.id }
              db.attendance.push(doc)
            }
            const existing = doc.records.find((entry) => entry.studentId === record.studentId)
            if (existing) existing.status = record.status
            else doc.records.push({ studentId: record.studentId, status: record.status })
            doc.updatedAt = at
            doc.updatedBy = req.user.id
            touchedGroups.add(group.name)
          }
        }
        logActivity(db, req.user.id, req.user.role, 'attendance-saved', `Barcha o‘quvchilar — ${date} davomati saqlandi`)
        return { updatedAt: at, touchedGroups: [...touchedGroups] }
      })
      return res.json({ message: 'Davomat saqlandi.', attendance: result })
    }
    const result = await mutateDatabase((db) => {
      const group = teacherGroup(db, req, groupId) || (canManage(req) ? db.groups.find((g) => g.id === groupId && g.companyId === req.company.id && !g.deletedAt) : null)
      if (!group) {
        const error = new Error('Guruh topilmadi.')
        error.status = 404
        throw error
      }
      const studentMap = new Map(teacherStudents(db, req, groupId).map((s) => [s.id, s]))
      const cleanRecords = []
      for (const record of records) {
        const student = studentMap.get(record.studentId)
        if (!student || !studentInGroup(student, groupId)) {
          const error = new Error("O'quvchi bu guruhga tegishli emas.")
          error.status = 400
          throw error
        }
        if (!['present', 'absent', 'late', 'excused'].includes(record.status)) {
          const error = new Error("Davomat holati noto'g'ri.")
          error.status = 400
          throw error
        }
        cleanRecords.push({ studentId: record.studentId, status: record.status })
      }
      let doc = db.attendance.find((a) => a.companyId === req.company.id && a.groupId === groupId && a.date === date)
      const at = new Date().toISOString()
      if (doc) {
        doc.records = cleanRecords
        doc.updatedAt = at
        doc.updatedBy = req.user.id
      } else {
        doc = {
          id: newId(),
          companyId: req.company.id,
          groupId,
          date,
          records: cleanRecords,
          createdAt: at,
          updatedAt: at,
          updatedBy: req.user.id
        }
        db.attendance.push(doc)
      }
      logActivity(db, req.user.id, req.user.role, 'attendance-saved', `${group.name} — ${date} davomati saqlandi`)
      return doc
    })
    res.json({ message: 'Davomat saqlandi.', attendance: result })
  } catch (error) {
    next(error)
  }
})

router.get('/leads', async (req, res) => {
  const users = req.db.users.filter((u) => u.companyId === req.company.id && !u.deletedAt)
  const userMap = new Map(users.map((u) => [u.id, u.fullName]))
  const leads = req.db.leads
    .filter((l) => l.companyId === req.company.id && !l.deletedAt)
    .map((l) => ({ ...l, assignedName: userMap.get(l.assignedTo) || "Tayinlanmagan" }))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
  res.json({
    leads,
    team: users.map((u) => ({ id: u.id, fullName: u.fullName, role: u.role }))
  })
})

router.post('/leads', async (req, res, next) => {
  try {
    const fullName = cleanString(req.body.fullName, 100)
    const phone = normalizePhone(req.body.phone)
    const source = cleanString(req.body.source, 50) || 'boshqa'
    const campaign = cleanString(req.body.campaign, 100)
    const status = String(req.body.status || 'yangi')
    const note = cleanString(req.body.note, 800)
    const assignedTo = cleanString(req.body.assignedTo, 80)
    if (fullName.length < 3) return res.status(400).json({ error: "Lid ismini to'liq kiriting." })
    const phoneErr = phoneProblem(phone)
    if (phoneErr) return res.status(400).json({ error: phoneErr })
    if (!['yangi', 'aloqa', 'sinov', 'yozildi', "yo'qotilgan"].includes(status)) {
      return res.status(400).json({ error: 'Lid holati noto‘g‘ri.' })
    }
    if (!['instagram', 'telegram', 'tavsiya', 'ko\'cha', 'sayt', 'boshqa'].includes(source)) {
      return res.status(400).json({ error: 'Manba noto‘g‘ri.' })
    }
    const lead = await mutateDatabase((db) => {
      if (assignedTo) {
        const member = db.users.find((u) => u.id === assignedTo && u.companyId === req.company.id && !u.deletedAt)
        if (!member) {
          const error = new Error("Mas'ul xodim topilmadi.")
          error.status = 400
          throw error
        }
      }
      const entry = {
        id: newId(),
        companyId: req.company.id,
        fullName,
        phone,
        source,
        campaign,
        status,
        note,
        assignedTo: assignedTo || req.user.id,
        createdAt: new Date().toISOString(),
        createdBy: req.user.id
      }
      db.leads.push(entry)
      logActivity(db, req.user.id, req.user.role, 'lead-created', `${fullName} lid sifatida qo'shildi`)
      return entry
    })
    res.status(201).json({ message: "Lid qo'shildi.", lead })
  } catch (error) {
    next(error)
  }
})

router.patch('/leads/:id', async (req, res, next) => {
  try {
    const fullName = cleanString(req.body.fullName, 100)
    const phone = normalizePhone(req.body.phone)
    const source = cleanString(req.body.source, 50)
    const campaign = cleanString(req.body.campaign, 100)
    const status = String(req.body.status || '')
    const note = cleanString(req.body.note, 800)
    const assignedTo = cleanString(req.body.assignedTo, 80)
    if (fullName && fullName.length < 3) return res.status(400).json({ error: "Lid ismini to'liq kiriting." })
    if (phone) {
      const phoneErr = phoneProblem(phone)
      if (phoneErr) return res.status(400).json({ error: phoneErr })
    }
    if (status && !['yangi', 'aloqa', 'sinov', 'yozildi', "yo'qotilgan"].includes(status)) {
      return res.status(400).json({ error: 'Lid holati noto‘g‘ri.' })
    }
    const lead = await mutateDatabase((db) => {
      const target = db.leads.find((l) => l.id === req.params.id && l.companyId === req.company.id && !l.deletedAt)
      if (!target) {
        const error = new Error('Lid topilmadi.')
        error.status = 404
        throw error
      }
      if (req.user.role === 'xodim' && target.assignedTo !== req.user.id) {
        const error = new Error("Xodim faqat o'ziga biriktirilgan lidni yangilay oladi.")
        error.status = 403
        throw error
      }
      if (assignedTo) {
        const member = db.users.find((u) => u.id === assignedTo && u.companyId === req.company.id && !u.deletedAt)
        if (!member) {
          const error = new Error("Mas'ul xodim topilmadi.")
          error.status = 400
          throw error
        }
      }
      if (fullName) target.fullName = fullName
      if (phone) target.phone = phone
      if (source) target.source = source
      if (req.body.campaign !== undefined) target.campaign = campaign
      if (status) target.status = status
      if (req.body.note !== undefined) target.note = note
      if (assignedTo) target.assignedTo = assignedTo
      target.updatedAt = new Date().toISOString()
      logActivity(db, req.user.id, req.user.role, 'lead-updated', `${target.fullName} lid holati yangilandi`)
      return target
    })
    res.json({ message: 'Lid yangilandi.', lead })
  } catch (error) {
    next(error)
  }
})

router.delete('/leads/:id', manageOnly, async (req, res, next) => {
  try {
    await mutateDatabase((db) => {
      const target = db.leads.find((l) => l.id === req.params.id && l.companyId === req.company.id && !l.deletedAt)
      if (!target) {
        const error = new Error('Lid topilmadi.')
        error.status = 404
        throw error
      }
      target.deletedAt = new Date().toISOString()
      logActivity(db, req.user.id, req.user.role, 'lead-deleted', `${target.fullName} lid ro'yxatidan chiqarildi`)
      return true
    })
    res.json({ message: "Lid o'chirildi." })
  } catch (error) {
    next(error)
  }
})

router.post('/leads/:id/convert', manageOnly, async (req, res, next) => {
  try {
    const groupId = cleanString(req.body.groupId, 80)
    const monthlyFee = safeNumber(req.body.monthlyFee, 0)
    const result = await mutateDatabase((db) => {
      const lead = db.leads.find((l) => l.id === req.params.id && l.companyId === req.company.id && !l.deletedAt)
      if (!lead) {
        const error = new Error('Lid topilmadi.')
        error.status = 404
        throw error
      }
      if (lead.convertedStudentId) {
        const error = new Error("Bu lid allaqachon o'quvchiga aylantirilgan.")
        error.status = 409
        throw error
      }
      if (groupId && !validateGroupForCompany(db, req.company.id, groupId)) {
        const error = new Error('Guruh topilmadi.')
        error.status = 400
        throw error
      }
      const student = {
        id: newId(),
        companyId: req.company.id,
        fullName: lead.fullName,
        phone: lead.phone,
        parentName: '',
        parentPhone: '',
        groupId: groupId || null,
        status: 'faol',
        balance: 0,
        monthlyFee,
        joinedAt: todayISO(),
        birthDate: '',
        notes: lead.note ? `Liddan: ${lead.note}` : 'Liddan yaratilgan',
        createdAt: new Date().toISOString(),
        createdBy: req.user.id
      }
      db.students.push(student)
      lead.status = 'yozildi'
      lead.convertedStudentId = student.id
      lead.convertedAt = new Date().toISOString()
      logActivity(db, req.user.id, req.user.role, 'lead-converted', `${lead.fullName} o'quvchiga aylandi`)
      return { lead, student }
    })
    scheduleTelegramForGroups(req.company, studentGroupIds(result.student))
    res.status(201).json({ message: "Lid o'quvchiga aylandi.", ...result })
  } catch (error) {
    next(error)
  }
})

router.get('/payments', async (req, res) => {
  const month = String(req.query.month || todayISO().slice(0, 7))
  if (!/^\d{4}-\d{2}$/.test(month) || Number(month.slice(5, 7)) < 1 || Number(month.slice(5, 7)) > 12) {
    return res.status(400).json({ error: 'Oylik to‘lov sanasi noto‘g‘ri.' })
  }
  const students = activeStudents(req.db, req.company.id)
  const studentMap = new Map(students.map((s) => [s.id, s]))
  const users = req.db.users.filter((u) => u.companyId === req.company.id)
  const userMap = new Map(users.map((u) => [u.id, u.fullName]))
  const groups = activeGroups(req.db, req.company.id)
  const groupMap = new Map(groups.map((g) => [g.id, g.name]))
  const payments = companyPayments(req.db, req.company.id)
    .map((p) => {
      const student = studentMap.get(p.studentId)
      return {
        ...p,
        studentName: student?.fullName || p.studentName || "O'chirilgan o'quvchi",
        groupName: groupMap.get(p.groupId) || groupMap.get(studentGroupIds(student || {})[0]) || "Guruhsiz",
        recordedByName: userMap.get(p.createdBy) || 'Tizim'
      }
    })
    .sort((a, b) => String(b.paidAt).localeCompare(String(a.paidAt)))
  res.json({
    month,
    payments,
    students: students.map((s) => ({
      id: s.id,
      fullName: s.fullName,
      balance: s.balance,
      groupId: s.groupId,
      groupIds: studentGroupIds(s)
    })),
    monthlyGroups: groups.map((group) => ({
      id: group.id,
      name: group.name,
      students: students
        .filter((student) => student.status === 'faol' && studentInGroup(student, group.id))
        .map((student) => ({
          id: student.id,
          fullName: student.fullName,
          ...monthlyPaymentInfo(req.db, req.company.id, student, group, month)
        }))
    }))
  })
})

router.post('/payments/remind-debtors', manageOnly, async (req, res, next) => {
  try {
    const month = String(req.body?.month || '')
    if (!validPaymentMonth(month)) {
      return res.status(400).json({ error: 'Oylik to‘lov sanasi noto‘g‘ri.' })
    }
    if (debtReminderDispatchActive(req.company.id, month)) {
      return res.status(409).json({ error: 'Bu oy uchun qarzdorlarga xabarlar allaqachon yuborilmoqda.' })
    }
    const result = await mutateDatabase((db) => {
      const recorded = recordMonthlyDebtReminders(db, req.company.id, month)
      if (recorded.totalDebtors > 0) {
        logActivity(
          db,
          req.user.id,
          req.user.role,
          'debt-reminders-sent',
          `${month} oyi uchun ${recorded.totalDebtors} ta qarzdorga shaxsiy xabar yuborildi`
        )
      }
      return recorded
    })
    if (!result.totalDebtors) {
      return res.status(400).json({ error: 'Tanlangan oy uchun qarzdor o‘quvchilar topilmadi.' })
    }
    const telegramStarted = Boolean(req.company.telegramAccount?.connected)
    if (telegramStarted) scheduleDebtReminderDispatch(req.company.id, month)
    const message = telegramStarted
      ? `${result.totalDebtors} ta qarzdorga shaxsiy Telegram xabari yuborilmoqda.`
      : `${result.totalDebtors} ta qarzdorga shaxsiy kabinetda xabar yuborildi. Telegram administratori akkaunti ulanmaganligi sababli Telegramga yuborilmadi.`
    res.json({ message, ...result, telegramStarted })
  } catch (error) {
    next(error)
  }
})

router.post('/payments', manageOnly, async (req, res, next) => {
  try {
    const studentId = cleanString(req.body.studentId, 80)
    const amount = safeNumber(req.body.amount, 0)
    const method = String(req.body.method || 'naqd')
    const paidAt = cleanString(req.body.paidAt, 10) || todayISO()
    const note = cleanString(req.body.note, 500)
    const monthlyPayment = req.body.monthlyPayment === true
    const groupId = cleanString(req.body.groupId, 80)
    const monthKey = cleanString(req.body.monthKey, 7)
    if (!studentId) return res.status(400).json({ error: "O'quvchini tanlang." })
    if (amount <= 0) return res.status(400).json({ error: "To'lov summasi 0 dan katta bo'lishi kerak." })
    if (!['naqd', 'karta', 'bank', 'boshqa'].includes(method)) return res.status(400).json({ error: "To'lov usuli noto'g'ri." })
    if (!isValidISODate(paidAt)) return res.status(400).json({ error: "To'lov sanasi noto'g'ri." })
    if (monthlyPayment && (
      !groupId ||
      !/^\d{4}-\d{2}$/.test(monthKey) ||
      Number(monthKey.slice(5, 7)) < 1 ||
      Number(monthKey.slice(5, 7)) > 12
    )) return res.status(400).json({ error: 'Oylik to‘lov uchun guruh va oy tanlanishi kerak.' })
    const result = await mutateDatabase((db) => {
      const student = db.students.find((s) => s.id === studentId && s.companyId === req.company.id && !s.deletedAt)
      if (!student) {
        const error = new Error("O'quvchi topilmadi.")
        error.status = 404
        throw error
      }
      let group = null
      if (monthlyPayment) {
        group = validateGroupForCompany(db, req.company.id, groupId)
        if (!group || !studentInGroup(student, groupId)) {
          const error = new Error("O‘quvchi tanlangan guruhga biriktirilmagan.")
          error.status = 400
          throw error
        }
        const monthly = monthlyPaymentInfo(db, req.company.id, student, group, monthKey)
        if (monthly.fee <= 0) {
          const error = new Error('Tanlangan guruh uchun oylik to‘lov miqdori belgilanmagan.')
          error.status = 400
          throw error
        }
        if (amount > monthly.remaining) {
          const error = new Error(`Qabul qilinishi mumkin bo‘lgan qolgan summa ${monthly.remaining} so‘m.`)
          error.status = 409
          throw error
        }
      }
      const entry = {
        id: newId(),
        companyId: req.company.id,
        studentId,
        paymentType: monthlyPayment ? 'monthly' : 'other',
        ...(monthlyPayment ? { groupId, monthKey, receiptNo: createPaymentReceiptNo() } : {}),
        amount,
        method,
        paidAt,
        note,
        createdAt: new Date().toISOString(),
        createdBy: req.user.id
      }
      db.payments.push(entry)
      student.balance = Math.max(0, Number(student.balance || 0) - amount)
      logActivity(db, req.user.id, req.user.role, 'student-payment', `${student.fullName} uchun ${amount} so'm${group ? ` (${group.name})` : ''} to'lov qabul qilindi`)
      let receipt=null
      if (monthlyPayment && group) {
        const updated = monthlyPaymentInfo(db, req.company.id, student, group, monthKey)
        const text = monthlyPaymentReceiptText({
          companyName: req.company.name,
          receiptNo: entry.receiptNo,
          studentName: student.fullName,
          groupName: group.name,
          month: monthKey,
          amount,
          method,
          paidAt,
          remaining: updated.remaining,
          note
        })
        const notification = queueStudentNotification(db, student, {
          type: 'payment-receipt',
          title: 'Oylik to‘lov tasdiqlandi',
          text,
          dedupeKey: `payment-receipt:${entry.id}`
        })
        const status = notification?.status || 'unlinked'
        logActivity(
          db,
          req.user.id,
          req.user.role,
          'payment-receipt',
          `${student.fullName} uchun ${entry.receiptNo} kvitansiyasi ${status === 'queued' ? 'Telegram botga' : 'o‘quvchi kabinetiga'} yuborildi`
        )
        receipt = { receiptNo: entry.receiptNo, notificationStatus: status, text }
      }
      return { entry, receipt }
    })
    if (receipt?.notificationStatus === 'queued') {
      void deliverTelegramNotifications().catch((error) => {
        console.error('[Telegram kvitansiya] Yuborish xatosi:', error.message)
      })
    }
    res.status(201).json({ message: "To'lov qabul qilindi.", payment: result.entry, receipt: result.receipt })
  } catch (error) {
    next(error)
  }
})

router.get('/reports/export', manageOnly, (req, res) => {
  const language = ['uz', 'ru', 'en'].includes(String(req.query.language)) ? String(req.query.language) : 'uz'
  const buffer = buildCompanyExportWorkbook(req.db, req.company.id, language)
  const date = todayISO().replace(/-/g, '')
  res.set({
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': `attachment; filename="edumarkaz-export-${date}.xlsx"`,
    'Cache-Control': 'private, no-store'
  })
  res.send(buffer)
})

router.get('/reports', async (req, res) => {
  const db = req.db
  const companyId = req.company.id
  const students = activeStudents(db, companyId)
  const groups = activeGroups(db, companyId)
  const payments = companyPayments(db, companyId)
  const leads = db.leads.filter((l) => l.companyId === companyId && !l.deletedAt)
  const groupMap = new Map(groups.map((g) => [g.id, g.name]))
  const groupStats = groups.map((g) => {
    const list = students.filter((s) => studentInGroup(s, g.id))
    return {
      id: g.id,
      name: g.name,
      course: g.course,
      studentCount: list.length,
      capacity: g.capacity,
      monthlyFee: g.monthlyFee
    }
  })
  const statusCounts = ['faol', 'muzlatilgan', 'bitirgan'].map((status) => ({
    status,
    count: students.filter((s) => s.status === status).length
  }))
  const leadFunnel = ['yangi', 'aloqa', 'sinov', 'yozildi', "yo'qotilgan"].map((status) => ({
    status,
    count: leads.filter((l) => l.status === status).length
  }))
  const usersById = new Map(db.users
    .filter((user) => user.companyId === companyId && !user.deletedAt)
    .map((user) => [user.id, user.fullName || 'Xodim']))
  const leadPerformance = (keyFor, labelFor) => {
    const grouped = new Map()
    for (const lead of leads) {
      const key = keyFor(lead)
      const item = grouped.get(key) || { key, label: labelFor(lead), total: 0, converted: 0 }
      item.total += 1
      if (lead.status === 'yozildi' || lead.convertedStudentId) item.converted += 1
      grouped.set(key, item)
    }
    return [...grouped.values()]
      .map((item) => ({ ...item, conversion: item.total ? Math.round((item.converted / item.total) * 100) : 0 }))
      .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label))
  }
  res.json({
    reports: {
      revenueSeries: dailyRevenueSeries(payments),
      totalRevenue: payments.reduce((sum, p) => sum + Number(p.amount || 0), 0),
      currentMonthRevenue: payments
        .filter((p) => String(p.paidAt || '').slice(0, 7) === todayISO().slice(0, 7))
        .reduce((sum, p) => sum + Number(p.amount || 0), 0),
      debt: students.reduce((sum, s) => sum + Math.max(0, Number(s.balance || 0)), 0),
      students: students.length,
      groups: groupStats,
      statusCounts,
      leadFunnel,
      conversion: leads.length ? Math.round((leads.filter((l) => l.status === 'yozildi').length / leads.length) * 100) : 0,
      leadSourcePerformance: leadPerformance(
        (lead) => lead.source || 'boshqa',
        (lead) => lead.source || 'boshqa'
      ),
      leadCampaignPerformance: leadPerformance(
        (lead) => lead.campaign || '',
        (lead) => lead.campaign || 'Kampaniyasiz'
      ),
      leadManagerPerformance: leadPerformance(
        (lead) => lead.assignedTo || '',
        (lead) => usersById.get(lead.assignedTo) || 'Tayinlanmagan'
      ),
      studentOptions: students.filter((student) => studentVisibleToUser(req, student)).map((student) => ({
        id: student.id,
        fullName: student.fullName,
        groupName: studentGroupIds(student).map((id) => groupMap.get(id)).filter(Boolean).join(', ')
      })),
      groupMap: Object.fromEntries(groupMap)
    }
  })
})

router.get('/reports/student-progress', featureRequired('reports'), manageOnly, async (req, res) => {
  const studentId = cleanString(req.query.studentId, 80)
  const month = String(req.query.month || '').trim()
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return res.status(400).json({ error: 'Hisobot oyi noto‘g‘ri.' })
  }
  const student = req.db.students.find((entry) =>
    entry.id === studentId && entry.companyId === req.company.id && !entry.deletedAt
  )
  if (!student || !studentVisibleToUser(req, student)) {
    return res.status(404).json({ error: 'O‘quvchi topilmadi.' })
  }
  const history = studentHistoryForMonth(req.db, req.company.id, student.id, month)
  const attended = history.attendance.filter((entry) => ['present', 'late'].includes(entry.status)).length
  const average = (grades) => grades.length
    ? Math.round((grades.reduce((sum, entry) => sum + Number(entry.grade || 0), 0) / grades.length) * 10) / 10
    : null
  const monthDate = new Date(`${month}-01T12:00:00.000Z`)
  monthDate.setUTCMonth(monthDate.getUTCMonth() - 1)
  const previousMonth = monthDate.toISOString().slice(0, 7)
  const previousGrades = (req.db.grades || []).filter((entry) =>
    entry.companyId === req.company.id && entry.studentId === student.id &&
    String(entry.date || '').slice(0, 7) === previousMonth
  )
  const groupMap = new Map(activeGroups(req.db, req.company.id).map((group) => [group.id, group.name]))
  const currentAverage = average(history.grades)
  const previousAverage = average(previousGrades)
  res.json({
    report: {
      student: {
        id: student.id,
        fullName: student.fullName,
        groupName: studentGroupIds(student).map((id) => groupMap.get(id)).filter(Boolean).join(', ') || 'Guruhsiz'
      },
      month,
      attendance: {
        total: history.attendance.length,
        attended,
        rate: history.attendance.length ? Math.round((attended / history.attendance.length) * 100) : null
      },
      grades: {
        count: history.grades.length,
        average: currentAverage,
        previousAverage,
        change: currentAverage === null || previousAverage === null
          ? null
          : Math.round((currentAverage - previousAverage) * 10) / 10
      },
      homework: {
        total: history.homework.length,
        completed: history.homework.filter((entry) => ['topshirildi', 'kechikdi'].includes(entry.status)).length,
        missed: history.homework.filter((entry) => entry.status === 'topshirilmadi').length
      },
      topics: history.homework.map((entry) => ({
        date: entry.date,
        title: entry.title,
        status: entry.status
      })),
      recentGrades: history.grades.map((entry) => ({
        date: entry.date,
        grade: entry.grade,
        note: entry.note || ''
      }))
    }
  })
})

router.get('/tasks', featureRequired('team'), (req, res) => {
  const branchId = userBranchId(req)
  const users = (req.db.users || []).filter((user) =>
    user.companyId === req.company.id && !user.deletedAt && ['menejer', 'xodim'].includes(user.role) &&
    (!branchId || user.branchId === branchId)
  )
  const usersById = new Map(users.map((user) => [user.id, user.fullName || 'Xodim']))
  const tasks = (req.db.staffTasks || [])
    .filter((task) => task.companyId === req.company.id &&
      (!branchId || task.branchId === branchId) &&
      (canManage(req) || task.assignedTo === req.user.id))
    .map((task) => ({ ...task, assignedName: usersById.get(task.assignedTo) || 'Xodim' }))
    .sort((a, b) => {
      if (a.status === 'bajarildi' && b.status !== 'bajarildi') return 1
      if (a.status !== 'bajarildi' && b.status === 'bajarildi') return -1
      return String(a.dueDate || '9999-12-31').localeCompare(String(b.dueDate || '9999-12-31')) ||
        String(b.createdAt).localeCompare(String(a.createdAt))
    })
  res.json({ tasks, team: canManage(req) ? users : [] })
})

router.post('/tasks', featureRequired('team'), manageOnly, async (req, res, next) => {
  try {
    const title = cleanString(req.body.title, 120)
    const description = cleanString(req.body.description, 500)
    const assignedTo = cleanString(req.body.assignedTo, 80)
    const dueDate = cleanString(req.body.dueDate, 10)
    if (title.length < 3) return res.status(400).json({ error: 'Vazifa nomini kamida 3 ta belgida kiriting.' })
    if (!assignedTo) return res.status(400).json({ error: 'Vazifaga xodim biriktiring.' })
    if (dueDate && !isValidISODate(dueDate)) return res.status(400).json({ error: 'Vazifa muddati noto‘g‘ri.' })
    const task = await mutateDatabase((db) => {
      const assignee = (db.users || []).find((user) =>
        user.id === assignedTo && user.companyId === req.company.id &&
        !user.deletedAt && ['menejer', 'xodim'].includes(user.role)
      )
      if (!assignee) {
        const error = new Error('Tanlangan xodim topilmadi.')
        error.status = 400
        throw error
      }
      if (userBranchId(req) && assignee.branchId !== userBranchId(req)) {
        const error = new Error('Faqat o‘z filialingizdagi xodimga vazifa biriktirishingiz mumkin.')
        error.status = 403
        throw error
      }
      db.staffTasks ||= []
      const entry = {
        id: newId(),
        companyId: req.company.id,
        branchId: assignee.branchId || '',
        title,
        description,
        assignedTo,
        dueDate,
        status: 'yangi',
        createdBy: req.user.id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
      db.staffTasks.unshift(entry)
      logActivity(db, req.user.id, req.user.role, 'staff-task-created', `${assignee.fullName}: ${title}`)
      return { ...entry, assignedName: assignee.fullName || 'Xodim' }
    })
    res.status(201).json({ message: 'Vazifa xodimga biriktirildi.', task })
  } catch (error) {
    next(error)
  }
})

router.patch('/tasks/:id', featureRequired('team'), async (req, res, next) => {
  try {
    const status = String(req.body.status || '')
    if (!['yangi', 'jarayonda', 'bajarildi'].includes(status)) {
      return res.status(400).json({ error: 'Vazifa holati noto‘g‘ri.' })
    }
    const task = await mutateDatabase((db) => {
      const entry = (db.staffTasks || []).find((item) =>
        item.id === req.params.id && item.companyId === req.company.id
      )
      if (!entry) {
        const error = new Error('Vazifa topilmadi.')
        error.status = 404
        throw error
      }
      if (!canManage(req) && entry.assignedTo !== req.user.id) {
        const error = new Error('Bu vazifani yangilash huquqingiz yo‘q.')
        error.status = 403
        throw error
      }
      if (userBranchId(req) && entry.branchId !== userBranchId(req)) {
        const error = new Error('Vazifa topilmadi.')
        error.status = 404
        throw error
      }
      entry.status = status
      entry.completedAt = status === 'bajarildi' ? new Date().toISOString() : ''
      entry.updatedAt = new Date().toISOString()
      logActivity(db, req.user.id, req.user.role, 'staff-task-updated', `${entry.title}: ${status}`)
      const assignee = (db.users || []).find((user) => user.id === entry.assignedTo)
      return { ...entry, assignedName: assignee?.fullName || 'Xodim' }
    })
    res.json({ message: 'Vazifa holati yangilandi.', task })
  } catch (error) {
    next(error)
  }
})

router.get('/users', async (req, res) => {
  const month = String(req.query.month || todayISO().slice(0, 7))
  if (!/^\d{4}-\d{2}$/.test(month) || Number(month.slice(5, 7)) < 1 || Number(month.slice(5, 7)) > 12) {
    return res.status(400).json({ error: 'Maosh hisob-kitobi oyi noto‘g‘ri.' })
  }
  const users = req.db.users
    .filter((u) => u.companyId === req.company.id && !u.deletedAt)
    .map((user) => ({
      ...publicUser(user),
      ...(req.user.role === 'boshliq' && user.role === 'xodim' ? {
        compensation: {
          type: user.compensation?.type === 'fixed' ? 'fixed' : 'percentage',
          value: Number(user.compensation?.value || 0)
        },
        payroll: teacherPayrollSummary(req.db, req.company.id, user, month)
      } : {})
    }))
  res.json({ users, month })
})

router.post('/users', bossOnly, async (req, res, next) => {
  try {
    const fullName = cleanString(req.body.fullName, 100)
    const login = normalizeLogin(req.body.login)
    const password = String(req.body.password || '')
    const phone = normalizePhone(req.body.phone)
    const role = String(req.body.role || '')
    if (!['menejer', 'xodim'].includes(role)) return res.status(400).json({ error: "Faqat menejer yoki xodim yaratish mumkin." })
    if (fullName.length < 3) return res.status(400).json({ error: "Xodim ismini to'liq kiriting." })
    if (!isValidLogin(login)) return res.status(400).json({ error: "Login 3–32 belgidan iborat bo‘lsin." })
    const passErr = passwordProblem(password)
    if (passErr) return res.status(400).json({ error: passErr })
    const phoneErr = phoneProblem(phone)
    if (phoneErr) return res.status(400).json({ error: phoneErr })
    const telegramPhoneInput = cleanString(req.body.telegramPhone, 40)
    const telegramPhoneErr = telegramPhoneInput ? telegramPhoneProblem(telegramPhoneInput) : ''
    if (telegramPhoneErr) return res.status(400).json({ error: telegramPhoneErr })
    const telegramPhone = telegramPhoneInput ? normalizeTelegramPhone(telegramPhoneInput) : ''
    const passwordHash = await bcrypt.hash(password, 12)
    const user = await mutateDatabase((db) => {
      const taken = (db.owner && db.owner.login === login) || db.users.some((u) => u.login === login && !u.deletedAt)
      if (taken) {
        const error = new Error('Bu login band. Boshqa login tanlang.')
        error.status = 409
        throw error
      }
      if (role === 'xodim') {
        const maxTeachers = Number(req.company.subscription?.maxTeachers || 0)
        const currentTeachers = db.users.filter((entry) => entry.companyId === req.company.id && entry.role === 'xodim' && !entry.deletedAt).length
        if (maxTeachers > 0 && currentTeachers >= maxTeachers) {
          const error = new Error(`Tanlangan tarif bo‘yicha ko‘pi bilan ${maxTeachers} nafar o‘qituvchi qo‘shish mumkin.`)
          error.status = 409
          error.code = 'TEACHER_PLAN_LIMIT'
          throw error
        }
      }
      const entry = {
        id: newId(),
        role,
        fullName,
        login,
        phone,
        telegramPhone,
        passwordHash,
        companyId: req.company.id,
        ...(role === 'xodim' ? { compensation: { type: 'percentage', value: 0 } } : {}),
        createdAt: new Date().toISOString(),
        createdBy: req.user.id,
        lastLoginAt: null
      }
      db.users.push(entry)
      logActivity(db, req.user.id, req.user.role, 'user-created', `${fullName} (${role}) hisobi yaratildi`)
      return entry
    })
    res.status(201).json({
      message: "Xodim hisobi yaratildi. Parolni hoziroq saqlang — u boshqa ko'rsatilmaydi.",
      user: publicUser(user),
      credentials: { login, password }
    })
  } catch (error) {
    next(error)
  }
})

router.put('/users/:id', bossOnly, async (req, res, next) => {
  try {
    const fullName = cleanString(req.body.fullName, 100)
    const phone = normalizePhone(req.body.phone)
    if (fullName.length < 3) return res.status(400).json({ error: "Xodim ismini to'liq kiriting." })
    if (phone && phoneProblem(phone)) return res.status(400).json({ error: phoneProblem(phone) })
    const telegramPhoneInput = cleanString(req.body.telegramPhone, 40)
    const telegramPhoneErr = telegramPhoneInput ? telegramPhoneProblem(telegramPhoneInput) : ''
    if (telegramPhoneErr) return res.status(400).json({ error: telegramPhoneErr })
    const telegramPhone = telegramPhoneInput ? normalizeTelegramPhone(telegramPhoneInput) : ''
    const user = await mutateDatabase((db) => {
      const target = db.users.find((entry) => entry.id === req.params.id && entry.companyId === req.company.id && !entry.deletedAt)
      if (!target) {
        const error = new Error('Xodim topilmadi.')
        error.status = 404
        throw error
      }
      if (target.role === 'boshliq' || target.id === req.user.id) {
        const error = new Error('Rahbar hisobini bu yerdan tahrirlab bo‘lmaydi.')
        error.status = 400
        throw error
      }
      target.fullName = fullName
      target.phone = phone
      if (req.body.telegramPhone !== undefined) target.telegramPhone = telegramPhone
      target.updatedAt = new Date().toISOString()
      logActivity(db, req.user.id, req.user.role, 'user-updated', `${fullName} xodim ma’lumotlari yangilandi`)
      return target
    })
    res.json({ message: 'Xodim ma’lumotlari yangilandi.', user: publicUser(user) })
  } catch (error) {
    next(error)
  }
})

router.put('/users/:id/compensation', bossOnly, async (req, res, next) => {
  try {
    const type = String(req.body.type || '')
    const value = Number(req.body.value)
    if (!['percentage', 'fixed'].includes(type)) return res.status(400).json({ error: 'Maosh turi noto‘g‘ri.' })
    const invalidValue = type === 'percentage'
      ? !Number.isFinite(value) || value < 0 || value > 100
      : !Number.isSafeInteger(value) || value < 0
    if (invalidValue) {
      return res.status(400).json({ error: type === 'percentage' ? 'Foiz 0 dan 100 gacha bo‘lishi kerak.' : 'Oylik summa noto‘g‘ri.' })
    }
    const user = await mutateDatabase((db) => {
      const target = db.users.find((entry) => entry.id === req.params.id && entry.companyId === req.company.id && !entry.deletedAt && entry.role === 'xodim')
      if (!target) {
        const error = new Error('O‘qituvchi topilmadi.')
        error.status = 404
        throw error
      }
      target.compensation = { type, value, updatedAt: new Date().toISOString(), updatedBy: req.user.id }
      logActivity(db, req.user.id, req.user.role, 'teacher-compensation-updated', `${target.fullName} o‘qituvchisining maosh sharti yangilandi`)
      return target
    })
    res.json({ message: 'O‘qituvchi maoshi saqlandi.', user: publicUser(user) })
  } catch (error) {
    next(error)
  }
})

router.post('/users/:id/reset-password', bossOnly, async (req, res, next) => {
  try {
    const tempPassword = randomPassword()
    const passwordHash = await bcrypt.hash(tempPassword, 12)
    const user = await mutateDatabase((db) => {
      const target = db.users.find(
        (u) => u.id === req.params.id && u.companyId === req.company.id && !u.deletedAt && u.role !== 'boshliq'
      )
      if (!target) {
        const error = new Error('Xodim topilmadi.')
        error.status = 404
        throw error
      }
      target.passwordHash = passwordHash
      target.passwordChangedAt = new Date().toISOString()
      target.mustChangePassword = true
      db.sessions = db.sessions.filter((s) => s.userId !== target.id)
      logActivity(db, req.user.id, req.user.role, 'password-reset', `${target.fullName} paroli yangilandi`)
      return target
    })
    res.json({ message: "Vaqtinchalik parol yaratildi. Uni xodimga xavfsiz yetkazing.", password: tempPassword, user: publicUser(user) })
  } catch (error) {
    next(error)
  }
})

router.delete('/users/:id', bossOnly, async (req, res, next) => {
  try {
    await mutateDatabase((db) => {
      const target = db.users.find((u) => u.id === req.params.id && u.companyId === req.company.id && !u.deletedAt)
      if (!target) {
        const error = new Error('Xodim topilmadi.')
        error.status = 404
        throw error
      }
      if (target.role === 'boshliq' || target.id === req.user.id) {
        const error = new Error("Rahbar o'z hisobini bu yerdan o'chira olmaydi.")
        error.status = 400
        throw error
      }
      target.deletedAt = new Date().toISOString()
      db.sessions = db.sessions.filter((s) => s.userId !== target.id)
      logActivity(db, req.user.id, req.user.role, 'user-deleted', `${target.fullName} hisobi o'chirildi`)
      return true
    })
    res.json({ message: "Xodim hisobi o'chirildi. Login bo'shatildi." })
  } catch (error) {
    next(error)
  }
})

router.get('/audit-log', async (req, res, next) => {
  try {
    const role = req.user.role
    const isTeacher = role === 'xodim'
    const action = cleanString(req.query.action, 80)
    const actorId = isTeacher ? req.user.id : cleanString(req.query.actorId, 80)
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
    const owner = req.db.owner || null
    const companyId = req.company.id
    const scoped = (req.db.activity || []).map((item) => {
      const actor = item.actorId === owner?.id ? owner : users.get(item.actorId)
      const entryCompanyId = item.companyId || actor?.companyId || ''
      return {
        id: item.id,
        actorId: item.actorId || null,
        actorName: item.actorName || actor?.fullName || (item.role === 'public' ? 'Tashrif buyuruvchi' : 'Tizim'),
        actorLogin: item.actorLogin || actor?.login || '',
        role: item.role || actor?.role || '',
        action: item.action || '',
        detail: item.detail || '',
        at: item.at || '',
        companyId: entryCompanyId
      }
    }).filter((item) => item.companyId === companyId)
    const actions = [...new Set(scoped.map((item) => item.action).filter(Boolean))].sort()
    const actors = [...new Map(scoped
      .filter((item) => item.actorId)
      .map((item) => [item.actorId, { id: item.actorId, fullName: item.actorName, login: item.actorLogin }])
    ).values()].sort((a, b) => a.fullName.localeCompare(b.fullName))
    const filtered = scoped.filter((item) => {
      if (action && item.action !== action) return false
      if (actorId && item.actorId !== actorId) return false
      const date = String(item.at).slice(0, 10)
      if (from && date < from) return false
      if (to && date > to) return false
      if (query) {
        const haystack = `${item.actorName} ${item.actorLogin} ${item.action} ${item.detail}`.toLocaleLowerCase()
        if (!haystack.includes(query)) return false
      }
      return true
    }).sort((a, b) => String(b.at).localeCompare(String(a.at)))
    res.json({
      entries: filtered.slice(offset, offset + limit),
      total: filtered.length,
      offset,
      limit,
      actions,
      actors,
      scope: isTeacher ? 'self' : 'company'
    })
  } catch (error) {
    next(error)
  }
})

router.get('/settings', async (req, res) => {
  res.json({
    company: companySummary(req.db, req.company),
    settings: req.db.settings
  })
})

router.patch('/settings', bossOnly, async (req, res, next) => {
  try {
    const name = cleanString(req.body.name, 140)
    const address = cleanString(req.body.address, 220)
    const phone = normalizePhone(req.body.phone)
    const email = normalizeEmail(req.body.email)
    if (name && name.length < 2) return res.status(400).json({ error: "Markaz nomi juda qisqa." })
    if (phone && phoneProblem(phone)) return res.status(400).json({ error: phoneProblem(phone) })
    if (req.body.email !== undefined && !isValidEmail(email)) return res.status(400).json({ error: 'Email manzilini to‘g‘ri kiriting.' })
    const company = await mutateDatabase((db) => {
      const target = db.companies.find((c) => c.id === req.company.id && !c.deletedAt)
      const boss = db.users.find((user) => user.id === req.user.id && user.companyId === req.company.id && !user.deletedAt)
      if (!target) {
        const error = new Error('Markaz topilmadi.')
        error.status = 404
        throw error
      }
      if (!boss) {
        const error = new Error('Rahbar hisobi topilmadi.')
        error.status = 404
        throw error
      }
      if (name) target.name = name
      if (req.body.address !== undefined) target.address = address
      if (req.body.phone !== undefined) target.phone = phone
      if (req.body.email !== undefined) {
        target.email = email
        boss.email = email
      }
      logActivity(db, req.user.id, req.user.role, 'company-settings', "Markaz profili yangilandi")
      return companySummary(db, target)
    })
    res.json({ message: 'Markaz profili yangilandi.', company })
  } catch (error) {
    next(error)
  }
})

router.post('/profile/photo', receiveProfilePhoto, async (req, res, next) => {
  let filename
  try {
    await fs.mkdir(PROFILE_IMAGE_DIR, { recursive: true })
    filename = `${newId()}.${photoExtension(req.file.mimetype)}`
    await fs.writeFile(path.join(PROFILE_IMAGE_DIR, filename), req.file.buffer, { mode: 0o600 })
    const user = await mutateDatabase((db) => {
      const target = db.users.find((entry) => entry.id === req.user.id && entry.companyId === req.company.id && !entry.deletedAt)
      if (!target) {
        const error = new Error('Foydalanuvchi topilmadi.')
        error.status = 404
        throw error
      }
      const previous = target.profilePhoto || ''
      target.profilePhoto = filename
      target.profilePhotoUpdatedAt = new Date().toISOString()
      logActivity(db, req.user.id, req.user.role, 'profile-photo-updated', `${target.fullName} profil rasmini yangiladi`)
      return { user: publicUser(target), previous }
    })
    if (user.previous) {
      await fs.unlink(path.join(PROFILE_IMAGE_DIR, user.previous)).catch((error) => {
        if (error.code !== 'ENOENT') console.error('Profil rasmini o‘chirishda xatolik:', error)
      })
    }
    res.json({ message: 'Profil rasmi yangilandi.', user: user.user })
  } catch (error) {
    if (filename) await fs.unlink(path.join(PROFILE_IMAGE_DIR, filename)).catch(() => {})
    next(error)
  }
})

router.get('/profile/photos/:filename', async (req, res, next) => {
  const filename = String(req.params.filename || '')
  if (!/^[\da-f-]{36}\.(?:jpg|png|webp)$/.test(filename)) return res.status(404).json({ error: 'Rasm topilmadi.' })
  const user = req.db.users.find((entry) => entry.companyId === req.company.id && entry.profilePhoto === filename && !entry.deletedAt)
  const student = req.db.students.find((entry) => entry.companyId === req.company.id && entry.profilePhoto === filename && !entry.deletedAt)
  if (!user && !student) return res.status(404).json({ error: 'Rasm topilmadi.' })
  if (student && req.user.role === 'xodim' && !teacherGroups(req.db, req).some((group) => studentInGroup(student, group.id))) {
    return res.status(403).json({ error: 'Bu o‘quvchining rasmiga ruxsat yo‘q.' })
  }
  res.sendFile(path.join(PROFILE_IMAGE_DIR, filename), (error) => {
    if (error && !res.headersSent) next(error)
  })
})

router.get('/review', (req, res) => {
  if (req.user.role !== 'boshliq') return res.status(403).json({ error: 'Fikr qoldirish faqat markaz rahbari uchun.' })
  const availableAt = new Date(new Date(req.company.createdAt).getTime() + 24 * 60 * 60 * 1000)
  const review = (req.db.reviews || []).find((entry) => entry.companyId === req.company.id) || null
  res.json({ eligible: Date.now() >= availableAt.getTime(), availableAt: availableAt.toISOString(), review })
})

router.post('/review', async (req, res, next) => {
  if (req.user.role !== 'boshliq') return res.status(403).json({ error: 'Fikr qoldirish faqat markaz rahbari uchun.' })
  const rating = Number(req.body.rating)
  const comment = cleanString(req.body.comment, 1000)
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: 'Baho 1 dan 5 gacha bo‘lishi kerak.' })
  if (comment.trim().length < 10) return res.status(400).json({ error: 'Fikr kamida 10 ta belgidan iborat bo‘lsin.' })
  try {
    const review = await mutateDatabase((db) => {
      const company = db.companies.find((entry) => entry.id === req.company.id && !entry.deletedAt)
      if (!company) {
        const error = new Error('Markaz topilmadi.')
        error.status = 404
        throw error
      }
      const availableAt = new Date(company.createdAt).getTime() + 24 * 60 * 60 * 1000
      if (Date.now() < availableAt) {
        const error = new Error('Fikr qoldirish uchun markaz yaratilganidan 24 soat o‘tishi kerak.')
        error.status = 403
        throw error
      }
      const at = new Date().toISOString()
      const existing = (db.reviews || []).find((entry) => entry.companyId === company.id)
      if (existing) {
        Object.assign(existing, { rating, comment, ownerName: req.user.fullName, updatedAt: at })
        return existing
      }
      const entry = {
        id: newId(),
        companyId: company.id,
        userId: req.user.id,
        companyName: company.name,
        ownerName: req.user.fullName,
        rating,
        comment,
        createdAt: at,
        updatedAt: at
      }
      db.reviews = db.reviews || []
      db.reviews.push(entry)
      return entry
    })
    res.json({ message: 'Fikringiz saqlandi. Rahmat!', review })
  } catch (error) {
    next(error)
  }
})

function teacherGroups(db, req) {
  const groups = activeGroups(db, req.company.id)
  if (canManage(req)) return groups.sort((a, b) => String(a.name).localeCompare(String(b.name)))
  return groups
    .filter((g) => g.teacherId === req.user.id)
    .sort((a, b) => String(a.name).localeCompare(String(b.name)))
}

function teacherGroup(db, req, groupId) {
  return teacherGroups(db, req).find((g) => g.id === groupId) || null
}

function publicTeacherMaterial(material) {
  return {
    id: material.id,
    groupId: material.groupId,
    title: material.title || '',
    description: material.description || '',
    kind: material.kind === 'file' ? 'file' : 'link',
    url: material.url || '',
    originalName: material.originalName || '',
    mime: material.mime || '',
    size: Number(material.size || 0),
    createdAt: material.createdAt || '',
    fileUrl: material.kind === 'file' && material.fileName
      ? `/api/company/teacher/materials/${encodeURIComponent(material.id)}/file`
      : ''
  }
}

function teacherPlanEntries(db, req) {
  const categories = new Map((db.teacherPlanCategories || [])
    .filter((category) => category.companyId === req.company.id && category.teacherId === req.user.id)
    .map((category) => [category.id, category.name]))
  return (db.teacherPlans || [])
    .filter((plan) => plan.companyId === req.company.id && plan.teacherId === req.user.id)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.createdAt).localeCompare(String(b.createdAt)))
    .map((plan) => ({ ...plan, categoryName: categories.get(plan.categoryId) || '' }))
}

function teacherStudents(db, req, groupId) {
  return activeStudents(db, req.company.id)
    .filter((s) => studentInGroup(s, groupId) && s.status === 'faol')
    .map((s) => ({
      id: s.id,
      fullName: s.fullName,
      profilePhoto: s.profilePhoto || '',
      phone: s.phone,
      parentName: s.parentName,
      parentPhone: s.parentPhone,
      telegramLinked: Boolean(s.telegramChatId || s.telegramUserId),
      parentTelegramLinked: Boolean(s.parentTelegramChatId || s.parentTelegramUserId)
    }))
}

function teacherPayrollSummary(db, companyId, teacher, month) {
  const groups = activeGroups(db, companyId)
    .filter((group) => group.teacherId === teacher.id)
  const groupIds = new Set(groups.map((group) => group.id))
  const students = activeStudents(db, companyId)
    .filter((student) => student.status === 'faol' && groups.some((group) => studentInGroup(student, group.id)))
  const collectedAmount = groups.reduce((sum, group) =>
    sum + students
      .filter((student) => studentInGroup(student, group.id))
      .reduce((groupSum, student) => groupSum + monthlyPaymentInfo(db, companyId, student, group, month).paid, 0), 0)
  const monthlyTuitionDue = groups.reduce((sum, group) =>
    sum + students
      .filter((student) => studentInGroup(student, group.id))
      .reduce((groupSum, student) => groupSum + groupMonthlyFee(student, group), 0), 0)
  const type = teacher.compensation?.type === 'fixed' ? 'fixed' : 'percentage'
  const value = Number(teacher.compensation?.value || 0)
  const salaryAmount = type === 'fixed' ? value : Math.round(collectedAmount * value / 100)
  return {
    month,
    studentCount: students.length,
    groupCount: groupIds.size,
    monthlyTuitionDue,
    collectedAmount,
    compensation: { type, value },
    salaryAmount
  }
}

router.get('/teacher/groups', teacherOnly, (req, res) => {
  const planEntries = teacherPlanEntries(req.db, req)
  const planMap = new Map(planEntries.map((plan, index) => [plan.id, { ...plan, lessonNo: index + 1 }]))
  const groups = teacherGroups(req.db, req).map((g) => {
    const currentPlan = planMap.get(g.currentPlanId) || null
    const roster = teacherGroupRosterSummary(req.db.students, req.company.id, g.id)
    return {
      id: g.id,
      name: g.name,
      course: g.course,
      days: g.days || [],
      time: g.time || '',
      room: g.room || '',
      telegramGroupLink: g.telegramGroupLink || '',
      startDate: g.startDate,
      endDate: g.endDate,
      status: g.status,
      studentCount: roster.studentCount,
      topStudents: roster.topStudents,
      currentPlanId: currentPlan?.id || '',
      currentPlan,
      progress: { reached: currentPlan ? currentPlan.lessonNo : 0, total: planEntries.length }
    }
  })
  res.json({ groups })
})

router.get('/teacher/payroll', teacherOnly, (req, res) => {
  const month = String(req.query.month || todayISO().slice(0, 7))
  if (!/^\d{4}-\d{2}$/.test(month) || Number(month.slice(5, 7)) < 1 || Number(month.slice(5, 7)) > 12) {
    return res.status(400).json({ error: 'Maosh hisob-kitobi oyi noto‘g‘ri.' })
  }
  res.json({ payroll: teacherPayrollSummary(req.db, req.company.id, req.user, month) })
})

router.patch('/teacher/groups/:id/telegram-link', teacherOnly, async (req, res, next) => {
  try {
    const telegramGroupLink = cleanString(req.body.telegramGroupLink, 200)
    if (!validTelegramGroupLink(telegramGroupLink)) {
      return res.status(400).json({ error: 'Faqat t.me yoki telegram.me havolasini kiriting.' })
    }
    const group = await mutateDatabase((db) => {
      const target = teacherGroup(db, req, String(req.params.id))
      if (!target) {
        const error = new Error('Guruh topilmadi yoki sizga biriktirilmagan.')
        error.status = 404
        throw error
      }
      const previousLink = cleanString(target.telegramGroupLink, 200)
      const company = db.companies.find((entry) => entry.id === req.company.id && !entry.deletedAt)
      target.telegramGroupLink = telegramGroupLink
      if (telegramGroupLink !== previousLink) {
        target.telegramLinkDelivery = null
        if (company?.telegramChats) delete company.telegramChats[target.id]
        target.telegramSync = {
          status: 'manual',
          linkSource: 'manual',
          teacherStatus: 'manual',
          error: '',
          teacherError: "Qo‘lda kiritilgan havolada o‘qituvchi avtomatik qo‘shilmaydi.",
          updatedAt: new Date().toISOString()
        }
      }
      target.updatedAt = new Date().toISOString()
      return target
    })
    if (req.company.telegramAccount?.connected) void scheduleGroupLinkDispatch(req.company.id, group.id)
    res.json({ message: 'Telegram guruh havolasi saqlandi.', telegramGroupLink: group.telegramGroupLink })
  } catch (error) {
    next(error)
  }
})

router.get('/teacher/plans', teacherOnly, (req, res) => {
  const month = String(req.query.month || todayISO().slice(0, 7))
  if (!/^\d{4}-\d{2}$/.test(month) || Number(month.slice(5, 7)) < 1 || Number(month.slice(5, 7)) > 12) {
    return res.status(400).json({ error: 'Ish reja oyi noto‘g‘ri.' })
  }
  const plans = teacherPlanEntries(req.db, req)
    .filter((plan) => plan.date.startsWith(month))
    .map((plan, index) => ({ ...plan, lessonNo: index + 1, groupName: 'Barcha guruhlar' }))
  const categories = listTeacherPlanCategories(req.db, req.company.id, req.user.id)
  res.json({ plans, categories })
})

router.post('/teacher/plan-categories', teacherOnly, async (req, res, next) => {
  try {
    const category = await mutateDatabase((db) => createTeacherPlanCategory(db, {
      companyId: req.company.id,
      teacherId: req.user.id,
      name: req.body.name
    }))
    res.status(201).json({ message: 'Ish reja bo‘limi yaratildi.', category })
  } catch (error) {
    next(error)
  }
})

router.delete('/teacher/plan-categories/:id', teacherOnly, async (req, res, next) => {
  try {
    const result = await mutateDatabase((db) => deleteTeacherPlanCategory(db, {
      companyId: req.company.id,
      teacherId: req.user.id,
      categoryId: String(req.params.id)
    }))
    res.json({ message: 'Ish reja bo‘limi o‘chirildi.', ...result })
  } catch (error) {
    next(error)
  }
})

router.get('/teacher/groups/:id/month', teacherOnly, (req, res) => {
  const month = String(req.query.month || todayISO().slice(0, 7))
  if (!/^\d{4}-\d{2}$/.test(month) || Number(month.slice(5, 7)) < 1 || Number(month.slice(5, 7)) > 12) {
    return res.status(400).json({ error: 'Oylik ma’lumot sanasi noto‘g‘ri.' })
  }
  const group = teacherGroup(req.db, req, String(req.params.id))
  if (!group) return res.status(404).json({ error: 'Guruh topilmadi yoki sizga biriktirilmagan.' })
  const students = teacherStudents(req.db, req, group.id)
    .map((student) => ({
      ...student,
      monthlyPayment: moduleEnabled(req.company.subscription, 'finance')
        ? monthlyPaymentInfo(req.db, req.company.id, student, group, month)
        : null
    }))
  const attendance = req.db.attendance
    .filter((entry) => entry.companyId === req.company.id && entry.groupId === group.id && entry.date.startsWith(month))
    .map((entry) => ({ date: entry.date, records: entry.records || [] }))
  const homeworkByDate = new Map()
  for (const entry of req.db.homeworkChecks.filter((item) =>
    item.companyId === req.company.id && item.groupId === group.id && item.date.startsWith(month)
  )) {
    if (!homeworkByDate.has(entry.date)) homeworkByDate.set(entry.date, { date: entry.date, title: entry.title || '', records: [] })
    const day = homeworkByDate.get(entry.date)
    if (!day.title && entry.title) day.title = entry.title
    day.records.push({
      studentId: entry.studentId,
      status: entry.status,
      note: entry.note || '',
      submissionFile: entry.submissionFile || '',
      submissionNote: entry.submissionNote || '',
      submittedAt: entry.submittedAt || '',
      teacherFeedback: entry.teacherFeedback || '',
      feedbackAt: entry.feedbackAt || ''
    })
    if (entry.imageFile && !day.imageFile) day.imageFile = entry.imageFile
  }
  const gradesByDate = new Map()
  for (const entry of req.db.grades.filter((item) =>
    item.companyId === req.company.id && item.groupId === group.id && item.date.startsWith(month)
  )) {
    if (!gradesByDate.has(entry.date)) gradesByDate.set(entry.date, { date: entry.date, records: [] })
    gradesByDate.get(entry.date).records.push({ studentId: entry.studentId, grade: entry.grade, note: entry.note || '' })
  }
  const planEntries = teacherPlanEntries(req.db, req)
  const currentPlanEntry = planEntries.find((plan) => plan.id === group.currentPlanId) || null
  const currentPlan = currentPlanEntry
    ? { ...currentPlanEntry, lessonNo: planEntries.findIndex((plan) => plan.id === currentPlanEntry.id) + 1 }
    : null
  const attendanceEnabled = moduleEnabled(req.company.subscription, 'attendance')
  const homeworkEnabled = moduleEnabled(req.company.subscription, 'homework')
  const gradesEnabled = moduleEnabled(req.company.subscription, 'grades')
  const lessonPlansEnabled = moduleEnabled(req.company.subscription, 'lessonPlans')
  res.json({
    group: {
      id: group.id,
      name: group.name,
      course: group.course,
      days: group.days || [],
      time: group.time || '',
      room: group.room || '',
      studentCount: students.length,
      currentPlanId: lessonPlansEnabled ? currentPlan?.id || '' : '',
      currentPlan: lessonPlansEnabled ? currentPlan : null,
      progress: lessonPlansEnabled ? { reached: currentPlan ? currentPlan.lessonNo : 0, total: planEntries.length } : null
    },
    month,
    students,
    attendance: attendanceEnabled ? attendance : [],
    homework: homeworkEnabled ? [...homeworkByDate.values()] : [],
    grades: gradesEnabled ? [...gradesByDate.values()] : []
  })
})

router.post('/teacher/plans', teacherOnly, async (req, res, next) => {
  try {
    const topics = prepareTeacherPlanTopics(req.body.topics, req.body)
    const categoryId = cleanString(req.body.categoryId, 80)
    const plan = await mutateDatabase((db) => {
      const category = categoryId
        ? (db.teacherPlanCategories || []).find((entry) =>
          entry.id === categoryId && entry.companyId === req.company.id && entry.teacherId === req.user.id
        )
        : null
      if (categoryId && !category) {
        const error = new Error('Ish reja bo‘limi topilmadi.')
        error.status = 404
        throw error
      }
      db.teacherPlans = db.teacherPlans || []
      const entries = topics.map(({ date, title, description }) => {
        const at = new Date().toISOString()
        return {
          id: newId(),
          companyId: req.company.id,
          teacherId: req.user.id,
          groupId: '',
          scope: 'all',
          ...(category ? { categoryId: category.id } : {}),
          date,
          title,
          description,
          createdAt: at,
          updatedAt: at
        }
      })
      db.teacherPlans.push(...entries)
      const sortedPlans = teacherPlanEntries(db, req)
      const savedPlans = entries.map((entry) => ({
        ...entry,
        lessonNo: sortedPlans.filter((item) => item.date.startsWith(entry.date.slice(0, 7))).findIndex((item) => item.id === entry.id) + 1,
        categoryName: category?.name || '',
        groupName: 'Barcha guruhlar'
      }))
      logActivity(db, req.user.id, req.user.role, 'teacher-plan-created', `${entries.length} ta ish rejasi mavzusi saqlandi`)
      return savedPlans
    })
    res.status(201).json({
      message: `${plan.length} ta mavzu ish rejaga saqlandi.`,
      plans: plan,
      plan: plan[0]
    })
  } catch (error) {
    next(error)
  }
})

router.post('/teacher/groups/:id/progress', teacherOnly, async (req, res, next) => {
  try {
    const groupId = String(req.params.id)
    const planId = cleanString(req.body.planId, 80)
    const plan = await mutateDatabase((db) => {
      const group = teacherGroup(db, req, groupId)
      if (!group) {
        const error = new Error('Guruh topilmadi yoki sizga biriktirilmagan.')
        error.status = 404
        throw error
      }
      let nextPlan = null
      if (planId) {
        nextPlan = teacherPlanEntries(db, req).find((item) => item.id === planId) || null
        if (!nextPlan) {
          const error = new Error('Ish reja topilmadi.')
          error.status = 404
          throw error
        }
      }
      group.currentPlanId = nextPlan ? nextPlan.id : ''
      group.currentPlanSetAt = new Date().toISOString()
      logActivity(db, req.user.id, req.user.role, 'teacher-plan-progress', `${group.name} — ${nextPlan ? nextPlan.title : 'mavzu tozalandi'}`)
      return nextPlan
    })
    res.json({ message: plan ? 'Guruh mavzusi belgilandi.' : 'Guruh mavzusi tozalandi.', plan })
  } catch (error) {
    next(error)
  }
})

router.delete('/teacher/plans/:id', teacherOnly, async (req, res, next) => {
  try {
    await mutateDatabase((db) => {
      const index = (db.teacherPlans || []).findIndex((plan) =>
        plan.id === req.params.id && plan.companyId === req.company.id && plan.teacherId === req.user.id
      )
      if (index < 0) {
        const error = new Error('Ish reja topilmadi.')
        error.status = 404
        throw error
      }
      const [plan] = db.teacherPlans.splice(index, 1)
      for (const group of db.groups) {
        if (group.companyId === req.company.id && group.currentPlanId === plan.id) group.currentPlanId = ''
      }
      logActivity(db, req.user.id, req.user.role, 'teacher-plan-deleted', `${plan.date} ish rejasi o‘chirildi`)
    })
    res.json({ message: 'Ish reja o‘chirildi.' })
  } catch (error) {
    next(error)
  }
})

router.post('/teacher/students/:id/photo', receiveProfilePhoto, async (req, res, next) => {
  let filename
  try {
    await fs.mkdir(PROFILE_IMAGE_DIR, { recursive: true })
    filename = `${newId()}.${photoExtension(req.file.mimetype)}`
    await fs.writeFile(path.join(PROFILE_IMAGE_DIR, filename), req.file.buffer, { mode: 0o600 })
    const result = await mutateDatabase((db) => {
      const student = db.students.find((entry) => entry.id === req.params.id && entry.companyId === req.company.id && !entry.deletedAt)
      if (!student) {
        const error = new Error('O‘quvchi topilmadi.')
        error.status = 404
        throw error
      }
      if (req.user.role === 'xodim' && !teacherGroups(db, req).some((group) => studentInGroup(student, group.id))) {
        const error = new Error('Bu o‘quvchi sizga biriktirilgan guruhda emas.')
        error.status = 403
        throw error
      }
      const previous = student.profilePhoto || ''
      student.profilePhoto = filename
      student.profilePhotoUpdatedAt = new Date().toISOString()
      logActivity(db, req.user.id, req.user.role, 'student-photo-updated', `${student.fullName} o‘quvchisining rasmi yangilandi`)
      return { studentId: student.id, profilePhoto: filename, previous }
    })
    if (result.previous) {
      await fs.unlink(path.join(PROFILE_IMAGE_DIR, result.previous)).catch((error) => {
        if (error.code !== 'ENOENT') console.error('O‘quvchi rasmini o‘chirishda xatolik:', error)
      })
    }
    res.json({ message: 'O‘quvchi rasmi yangilandi.', studentId: result.studentId, profilePhoto: result.profilePhoto })
  } catch (error) {
    if (filename) await fs.unlink(path.join(PROFILE_IMAGE_DIR, filename)).catch(() => {})
    next(error)
  }
})

router.get('/teacher/groups/:id', teacherOnly, (req, res) => {
  const date = String(req.query.date || todayISO())
  if (!isValidISODate(date)) return res.status(400).json({ error: "Sana noto'g'ri." })
  const group = teacherGroup(req.db, req, String(req.params.id))
  if (!group) return res.status(404).json({ error: 'Guruh topilmadi yoki sizga biriktirilmagan.' })
  const students = teacherStudents(req.db, req, group.id)
  const attendance = req.db.attendance.find(
    (a) => a.companyId === req.company.id && a.groupId === group.id && a.date === date
  )
  const homework = req.db.homeworkChecks
    .filter((h) => h.companyId === req.company.id && h.groupId === group.id && h.date === date)
  const grades = req.db.grades
    .filter((g) => g.companyId === req.company.id && g.groupId === group.id && g.date === date)
  const attendanceEnabled = moduleEnabled(req.company.subscription, 'attendance')
  const homeworkEnabled = moduleEnabled(req.company.subscription, 'homework')
  const gradesEnabled = moduleEnabled(req.company.subscription, 'grades')
  res.json({
    group: {
      id: group.id,
      name: group.name,
      course: group.course,
      days: group.days || [],
      time: group.time || '',
      room: group.room || '',
      studentCount: students.length
    },
    date,
    students,
    attendance: attendanceEnabled ? {
      records: attendance?.records || [],
      updatedAt: attendance?.updatedAt || null
    } : { records: [], updatedAt: null },
    homework: homeworkEnabled ? {
      title: homework[0]?.title || '',
      imageFile: homework.find((h) => h.imageFile)?.imageFile || '',
      records: homework.map((h) => ({
        studentId: h.studentId,
        status: h.status,
        note: h.note || '',
        submissionFile: h.submissionFile || '',
        submissionNote: h.submissionNote || '',
        submittedAt: h.submittedAt || '',
        teacherFeedback: h.teacherFeedback || '',
        feedbackAt: h.feedbackAt || ''
      })),
      updatedAt: homework.reduce((latest, h) => String(h.updatedAt || '') > latest ? String(h.updatedAt) : latest, '') || null
    } : { title: '', imageFile: '', records: [], updatedAt: null },
    grades: gradesEnabled ? {
      records: grades.map((g) => ({ studentId: g.studentId, grade: g.grade, note: g.note || '' })),
      updatedAt: grades.reduce((latest, g) => String(g.updatedAt || '') > latest ? String(g.updatedAt) : latest, '') || null
    } : { records: [], updatedAt: null }
  })
})

router.get('/teacher/students/:id', teacherOnly, (req, res) => {
  const student = activeStudents(req.db, req.company.id).find((entry) =>
    entry.id === String(req.params.id) &&
    entry.status === 'faol' &&
    teacherGroups(req.db, req).some((group) => studentInGroup(entry, group.id))
  )
  if (!student) return res.status(404).json({ error: 'O‘quvchi topilmadi yoki sizga biriktirilmagan.' })
  const groupIds = studentGroupIds(student).filter((id) => teacherGroup(req.db, req, id))
  const groupMap = new Map(activeGroups(req.db, req.company.id).map((group) => [group.id, group.name]))
  const attendance = moduleEnabled(req.company.subscription, 'attendance')
    ? req.db.attendance
      .filter((entry) => entry.companyId === req.company.id && groupIds.includes(entry.groupId))
      .flatMap((entry) => (entry.records || [])
        .filter((record) => record.studentId === student.id)
        .map((record) => ({ date: entry.date, status: record.status })))
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    : []
  const homework = moduleEnabled(req.company.subscription, 'homework')
    ? (req.db.homeworkChecks || [])
      .filter((entry) => entry.companyId === req.company.id && entry.studentId === student.id && groupIds.includes(entry.groupId))
      .map((entry) => ({
        date: entry.date,
        title: entry.title || '',
        status: entry.status,
        note: entry.note || '',
        submissionFile: entry.submissionFile || '',
        submissionNote: entry.submissionNote || '',
        submittedAt: entry.submittedAt || '',
        teacherFeedback: entry.teacherFeedback || '',
        feedbackAt: entry.feedbackAt || ''
      }))
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    : []
  const grades = moduleEnabled(req.company.subscription, 'grades')
    ? (req.db.grades || [])
      .filter((entry) => entry.companyId === req.company.id && entry.studentId === student.id && groupIds.includes(entry.groupId))
      .map((entry) => ({ date: entry.date, grade: entry.grade, note: entry.note || '' }))
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    : []
  const coinTransactions = moduleEnabled(req.company.subscription, 'educoin')
    ? (req.db.studentCoinTransactions || [])
      .filter((entry) => entry.companyId === req.company.id && entry.studentId === student.id)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .slice(0, 20)
    : []
  const achievements = moduleEnabled(req.company.subscription, 'achievements')
    ? studentAchievements(req.db, req.company, student)
    : []
  res.json({
    student: {
      id: student.id,
      fullName: student.fullName,
      profilePhoto: student.profilePhoto || '',
      phone: student.phone || '',
      parentName: student.parentName || '',
      parentPhone: student.parentPhone || '',
      groups: groupIds.map((id) => groupMap.get(id)).filter(Boolean)
    },
    attendance,
    homework,
    grades,
    educoin: moduleEnabled(req.company.subscription, 'educoin') ? {
      balance: coinTransactions.reduce((sum, entry) => sum + Number(entry.amount || 0), 0),
      transactions: coinTransactions
    } : null,
    achievements
  })
})

router.post('/teacher/groups/:id/attendance', teacherOnly, async (req, res, next) => {
  try {
    const groupId = String(req.params.id)
    const date = String(req.body.date || todayISO())
    const records = Array.isArray(req.body.records) ? req.body.records : []
    if (!isValidISODate(date)) return res.status(400).json({ error: "Sana noto'g'ri." })
    if (!records.length) return res.status(400).json({ error: "Davomat uchun o'quvchilarni belgilang." })
    const attendance = await mutateDatabase((db) => {
      const group = teacherGroup(db, req, groupId)
      if (!group) {
        const error = new Error('Guruh topilmadi yoki sizga biriktirilmagan.')
        error.status = 404
        throw error
      }
      const studentMap = new Map(teacherStudents(db, req, groupId).map((s) => [s.id, s]))
      const cleanRecords = records.map((record) => {
        if (!studentMap.has(record.studentId)) {
          const error = new Error("O'quvchi bu guruhga tegishli emas.")
          error.status = 400
          throw error
        }
        if (!['present', 'absent', 'late', 'excused'].includes(record.status)) {
          const error = new Error("Davomat holati noto'g'ri.")
          error.status = 400
          throw error
        }
        return { studentId: record.studentId, status: record.status }
      })
      const at = new Date().toISOString()
      let doc = db.attendance.find(
        (a) => a.companyId === req.company.id && a.groupId === groupId && a.date === date
      )
      if (doc) {
        doc.records = cleanRecords
        doc.updatedAt = at
        doc.updatedBy = req.user.id
      } else {
        doc = {
          id: newId(),
          companyId: req.company.id,
          groupId,
          date,
          records: cleanRecords,
          createdAt: at,
          updatedAt: at,
          updatedBy: req.user.id
        }
        db.attendance.push(doc)
      }
      logActivity(db, req.user.id, req.user.role, 'attendance-saved', `${group.name} — ${date} davomati saqlandi`)
      return doc
    })
    res.json({ message: 'Davomat saqlandi.', attendance })
  } catch (error) {
    next(error)
  }
})

router.post('/teacher/groups/:id/homework', teacherOnly, async (req, res, next) => {
  try {
    const groupId = String(req.params.id)
    const date = String(req.body.date || todayISO())
    const title = cleanString(req.body.title, 120)
    const records = Array.isArray(req.body.records) ? req.body.records : []
    if (!isValidISODate(date)) return res.status(400).json({ error: "Sana noto'g'ri." })
    if (date > todayISO()) return res.status(400).json({ error: "Kelajakdagi sanaga vazifa belgilab bo'lmaydi." })
    let imageFile = ''
    try {
      if (req.body.image) imageFile = await saveHomeworkImage(req.body.image)
    } catch (error) {
      return res.status(400).json({ error: error.message })
    }
    const checked = await mutateDatabase((db) => {
      const group = teacherGroup(db, req, groupId)
      if (!group) {
        const error = new Error('Guruh topilmadi yoki sizga biriktirilmagan.')
        error.status = 404
        throw error
      }
      const studentMap = new Map(teacherStudents(db, req, groupId).map((s) => [s.id, s]))
      const previous = (db.homeworkChecks || []).filter(
        (h) => h.companyId === req.company.id && h.groupId === groupId && h.date === date
      )
      const keptImage = imageFile || (req.body.removeImage ? '' : previous.find((entry) => entry.imageFile)?.imageFile || '')
      const oldImages = [...new Set(previous.map((entry) => entry.imageFile).filter(Boolean))]
        .filter((file) => file !== keptImage)
      const previousByStudent = new Map(previous.map((entry) => [entry.studentId, entry]))
      const at = new Date().toISOString()
      const entries = records
        .filter((record) => record.studentId)
        .map((record) => {
          if (!studentMap.has(record.studentId)) {
            const error = new Error("O'quvchi bu guruhga tegishli emas.")
            error.status = 400
            throw error
          }
          if (!['yuborildi', 'topshirildi', 'kechikdi', 'topshirilmadi', 'tekshirilmagan'].includes(record.status)) {
            const error = new Error('Vazifa holati noto‘g‘ri.')
            error.status = 400
            throw error
          }
          const existing = previousByStudent.get(record.studentId)
          return {
            id: existing?.id || newId(),
            companyId: req.company.id,
            groupId,
            studentId: record.studentId,
            date,
            title,
            status: record.status,
            note: cleanString(record.note, 200),
            imageFile: keptImage,
            submissionFile: existing?.submissionFile || '',
            submissionNote: existing?.submissionNote || '',
            submittedAt: existing?.submittedAt || '',
            teacherFeedback: existing?.teacherFeedback || '',
            feedbackAt: existing?.feedbackAt || '',
            feedbackBy: existing?.feedbackBy || '',
            checkedBy: req.user.id,
            checkedAt: at,
            updatedAt: at
          }
        })
      db.homeworkChecks = db.homeworkChecks.filter(
        (h) => !(h.companyId === req.company.id && h.groupId === groupId && h.date === date)
      )
      db.homeworkChecks.push(...entries)
      if (title) {
        for (const student of studentMap.values()) {
          queueStudentNotification(db, student, {
            type: 'homework',
            title: 'Yangi uyga vazifa',
            text: `${title}\n${date} · ${group.name}${keptImage ? '\n(Rasmli vazifa)' : ''}`,
            photoFile: keptImage,
            dedupeKey: `homework:${req.company.id}:${groupId}:${student.id}:${date}:${title}:${keptImage}`
          })
        }
      }
      logActivity(db, req.user.id, req.user.role, 'homework-checked', `${group.name} — ${date} vazifalari tekshirildi`)
      return { entries, oldImages }
    })
    for (const file of checked.oldImages) await removeHomeworkImage(file)
    void deliverTelegramNotifications().catch((error) => {
      console.error('[Telegram bildirishnomalari] Yetkazib berish xatosi:', error)
    })
    res.json({ message: 'Vazifa tekshiruvi saqlandi.', records: checked.entries })
  } catch (error) {
    next(error)
  }
})

router.post('/teacher/groups/:id/homework/:homeworkId/feedback', teacherOnly, async (req, res, next) => {
  try {
    const groupId = String(req.params.id)
    const status = String(req.body?.status || '')
    if (!['yuborildi', 'topshirildi', 'kechikdi', 'topshirilmadi'].includes(status)) {
      return res.status(400).json({ error: 'Vazifa holati noto‘g‘ri.' })
    }
    const feedback = cleanString(req.body?.feedback, 500)
    const entry = await mutateDatabase((db) => {
      const group = teacherGroup(db, req, groupId)
      if (!group) {
        const error = new Error('Guruh topilmadi yoki sizga biriktirilmagan.')
        error.status = 404
        throw error
      }
      const record = (db.homeworkChecks || []).find((item) =>
        item.id === req.params.homeworkId && item.companyId === req.company.id && item.groupId === groupId
      )
      if (!record) {
        const error = new Error('Uyga vazifa topilmadi.')
        error.status = 404
        throw error
      }
      const at = new Date().toISOString()
      record.status = status
      record.teacherFeedback = feedback
      record.feedbackAt = at
      record.feedbackBy = req.user.id
      record.checkedBy = req.user.id
      record.checkedAt = at
      record.updatedAt = at
      const student = db.students.find((item) =>
        item.id === record.studentId && item.companyId === req.company.id && !item.deletedAt
      )
      if (student) {
        queueStudentNotification(db, student, {
          type: 'homework',
          title: status === 'topshirildi' ? 'Vazifa qabul qilindi' : 'Uyga vazifa javobi',
          text: `${record.title || 'Uyga vazifa'}${feedback ? `\n${feedback}` : ''}`,
          dedupeKey: `homework-feedback:${record.id}:${at}`
        })
      }
      logActivity(db, req.user.id, req.user.role, 'homework-feedback', `${group.name} — ${record.title || 'uyga vazifa'} javobi saqlandi`)
      return record
    })
    void deliverTelegramNotifications().catch((error) => {
      console.error('[Telegram bildirishnomalari] Yetkazib berish xatosi:', error)
    })
    res.json({
      message: feedback ? 'Vazifa javobi saqlandi.' : 'Vazifa holati saqlandi.',
      record: {
        studentId: entry.studentId,
        status: entry.status,
        note: entry.note || '',
        submissionFile: entry.submissionFile || '',
        submissionNote: entry.submissionNote || '',
        submittedAt: entry.submittedAt || '',
        teacherFeedback: entry.teacherFeedback || '',
        feedbackAt: entry.feedbackAt || ''
      }
    })
  } catch (error) {
    next(error)
  }
})

router.get('/teacher/homework-submission/:filename', teacherOnly, (req, res) => {
  const filename = String(req.params.filename || '')
  if (!isHomeworkSubmissionFilename(filename)) {
    return res.status(404).json({ error: 'Fayl topilmadi.' })
  }
  const groupIds = new Set(teacherGroups(req.db, req).map((group) => group.id))
  const owned = (req.db.homeworkChecks || []).some((entry) =>
    entry.companyId === req.company.id && groupIds.has(entry.groupId) && entry.submissionFile === filename
  )
  if (!owned) return res.status(404).json({ error: 'Fayl topilmadi.' })
  res.setHeader('Content-Type', homeworkSubmissionContentType(filename))
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`)
  res.sendFile(path.resolve(HOMEWORK_SUBMISSION_DIR, filename), (error) => {
    if (error && !res.headersSent) res.status(404).json({ error: 'Fayl topilmadi.' })
  })
})

router.get('/teacher/groups/:id/materials', teacherOnly, (req, res) => {
  const group = teacherGroup(req.db, req, String(req.params.id))
  if (!group) return res.status(404).json({ error: 'Guruh topilmadi yoki sizga biriktirilmagan.' })
  const materials = (req.db.lessonMaterials || [])
    .filter((material) => material.companyId === req.company.id && material.groupId === group.id)
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .map(publicTeacherMaterial)
  res.json({ materials })
})

router.post('/teacher/groups/:id/materials', teacherOnly, async (req, res, next) => {
  let savedFile = null
  try {
    const groupId = String(req.params.id)
    const group = teacherGroup(req.db, req, groupId)
    if (!group) return res.status(404).json({ error: 'Guruh topilmadi yoki sizga biriktirilmagan.' })
    const title = cleanString(req.body?.title, 120)
    const description = cleanString(req.body?.description, 500)
    const kind = req.body?.kind === 'file' ? 'file' : 'link'
    if (title.length < 2) return res.status(400).json({ error: 'Material nomini kiriting.' })
    let url = ''
    let originalName = ''
    let mime = ''
    let size = 0
    let fileName = ''
    if (kind === 'link') {
      try {
        url = normalizeMaterialLink(req.body?.url)
      } catch (error) {
        return res.status(400).json({ error: error.message })
      }
    } else {
      const dataUrl = String(req.body?.dataUrl || '')
      if (!dataUrl) return res.status(400).json({ error: 'Material faylini tanlang.' })
      try {
        savedFile = await saveMaterialFile(dataUrl)
      } catch (error) {
        return res.status(400).json({ error: error.message })
      }
      fileName = savedFile.filename
      mime = savedFile.mime
      size = savedFile.size
      originalName = cleanString(req.body?.fileName, 160) || fileName
    }
    const material = await mutateDatabase((db) => {
      const liveGroup = teacherGroup(db, req, groupId)
      if (!liveGroup) {
        const error = new Error('Guruh topilmadi yoki sizga biriktirilmagan.')
        error.status = 404
        throw error
      }
      db.lessonMaterials = db.lessonMaterials || []
      const at = new Date().toISOString()
      const record = {
        id: newId(),
        companyId: req.company.id,
        groupId,
        teacherId: req.user.id,
        title,
        description,
        kind,
        url,
        fileName,
        originalName,
        mime,
        size,
        createdBy: req.user.id,
        createdAt: at,
        updatedAt: at
      }
      db.lessonMaterials.push(record)
      for (const student of teacherStudents(db, req, groupId)) {
        const liveStudent = db.students.find((item) => item.id === student.id)
        if (!liveStudent) continue
        queueStudentNotification(db, liveStudent, {
          type: 'material',
          title: `Yangi material: ${title}`,
          text: `${liveGroup.name}${description ? `\n${description}` : ''}`,
          dedupeKey: `material:${record.id}:${liveStudent.id}`
        })
      }
      logActivity(db, req.user.id, req.user.role, 'material-added', `${liveGroup.name} — ${title}`)
      return record
    })
    void deliverTelegramNotifications().catch((error) => {
      console.error('[Telegram bildirishnomalari] Yetkazib berish xatosi:', error)
    })
    res.status(201).json({ message: 'Material qo‘shildi.', material: publicTeacherMaterial(material) })
  } catch (error) {
    if (savedFile?.filename) await removeMaterialFile(savedFile.filename).catch(() => {})
    next(error)
  }
})

router.delete('/teacher/groups/:id/materials/:materialId', teacherOnly, async (req, res, next) => {
  try {
    const groupId = String(req.params.id)
    const removed = await mutateDatabase((db) => {
      const group = teacherGroup(db, req, groupId)
      if (!group) {
        const error = new Error('Guruh topilmadi yoki sizga biriktirilmagan.')
        error.status = 404
        throw error
      }
      const materials = db.lessonMaterials || []
      const index = materials.findIndex((item) =>
        item.id === req.params.materialId && item.companyId === req.company.id && item.groupId === groupId
      )
      if (index < 0) {
        const error = new Error('Material topilmadi.')
        error.status = 404
        throw error
      }
      const [record] = materials.splice(index, 1)
      logActivity(db, req.user.id, req.user.role, 'material-deleted', `${group.name} — ${record.title || 'material'} o‘chirildi`)
      return record
    })
    if (removed.fileName) await removeMaterialFile(removed.fileName)
    res.json({ message: 'Material o‘chirildi.' })
  } catch (error) {
    next(error)
  }
})

router.get('/teacher/materials/:id/file', teacherOnly, (req, res) => {
  const material = (req.db.lessonMaterials || []).find((item) =>
    item.id === req.params.id && item.companyId === req.company.id
  )
  if (!material || material.kind !== 'file' || !isMaterialFilename(material.fileName) || !teacherGroup(req.db, req, material.groupId)) {
    return res.status(404).json({ error: 'Material fayli topilmadi.' })
  }
  res.setHeader('Content-Type', material.mime || materialContentType(material.fileName))
  res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(material.originalName || material.fileName)}`)
  res.sendFile(path.resolve(MATERIAL_DIR, material.fileName), (error) => {
    if (error && !res.headersSent) res.status(404).json({ error: 'Material fayli topilmadi.' })
  })
})

router.get('/teacher/homework-image/:filename', teacherOnly, (req, res) => {
  if (!isHomeworkImageFilename(req.params.filename)) {
    return res.status(404).json({ error: 'Rasm topilmadi.' })
  }
  res.sendFile(path.resolve(HOMEWORK_IMAGE_DIR, req.params.filename), (error) => {
    if (error && !res.headersSent) res.status(404).json({ error: 'Rasm topilmadi.' })
  })
})

router.post('/teacher/groups/:id/grades', teacherOnly, async (req, res, next) => {
  try {
    const groupId = String(req.params.id)
    const date = String(req.body.date || todayISO())
    const records = Array.isArray(req.body.records) ? req.body.records : []
    if (!isValidISODate(date)) return res.status(400).json({ error: "Sana noto'g'ri." })
    if (date > todayISO()) return res.status(400).json({ error: "Kelajakdagi sanaga baho qo'yib bo'lmaydi." })
    const saved = await mutateDatabase((db) => {
      const group = teacherGroup(db, req, groupId)
      if (!group) {
        const error = new Error('Guruh topilmadi yoki sizga biriktirilmagan.')
        error.status = 404
        throw error
      }
      const studentMap = new Map(teacherStudents(db, req, groupId).map((s) => [s.id, s]))
      const attendance = db.attendance.find((entry) =>
        entry.companyId === req.company.id && entry.groupId === groupId && entry.date === date
      )
      const absentStudentIds = new Set((attendance?.records || [])
        .filter((record) => !canAssignGradeForAttendance(record.status))
        .map((record) => record.studentId))
      if (records.some((record) => record.studentId && Number(record.grade) > 0 && absentStudentIds.has(record.studentId))) {
        const error = new Error('Davomatda kelmagan o‘quvchiga baho qo‘yib bo‘lmaydi.')
        error.status = 400
        throw error
      }
      const at = new Date().toISOString()
      const entries = records
        .filter((record) => record.studentId && Number(record.grade) > 0)
        .map((record) => {
          if (!studentMap.has(record.studentId)) {
            const error = new Error("O'quvchi bu guruhga tegishli emas.")
            error.status = 400
            throw error
          }
          const grade = Number(record.grade)
          if (!Number.isInteger(grade) || grade < 1 || grade > 10) {
            const error = new Error('Baho 1 dan 10 gacha bo‘lishi kerak.')
            error.status = 400
            throw error
          }
          return {
            id: newId(),
            companyId: req.company.id,
            groupId,
            studentId: record.studentId,
            date,
            grade,
            note: cleanString(record.note, 200),
            createdBy: req.user.id,
            createdAt: at,
            updatedAt: at
          }
        })
      db.grades = db.grades.filter(
        (g) => !(g.companyId === req.company.id && g.groupId === groupId && g.date === date)
      )
      db.grades.push(...entries)
      logActivity(db, req.user.id, req.user.role, 'grades-saved', `${group.name} — ${date} baholari saqlandi`)
      return entries
    })
    res.json({ message: 'Baholar saqlandi.', records: saved })
  } catch (error) {
    next(error)
  }
})

router.get('/teacher/tests', teacherOnly, (req, res) => {
  res.json(getTeacherTestData(req.db, { companyId: req.company.id, teacherId: req.user.id }))
})

router.get('/teacher/tests/:id/monitoring', teacherOnly, (req, res, next) => {
  try {
    const data = getTeacherTestData(req.db, { companyId: req.company.id, teacherId: req.user.id })
    const assignment = data.assignments.find((item) => item.id === String(req.params.id))
    if (!assignment) return res.status(404).json({ message: 'Test topilmadi.' })
    res.json({ assignment, students: assignment.students })
  } catch (error) {
    next(error)
  }
})

router.post('/teacher/tests/questions', teacherOnly, async (req, res, next) => {
  try {
    const count = await saveManualQuestions({
      companyId: req.company.id,
      teacherId: req.user.id,
      topic: String(req.body.topic || '').toLowerCase(),
      questions: req.body.questions || req.body.question
    })
    res.status(201).json({ message: `${count} ta savol saqlandi.`, count })
  } catch (error) {
    next(error)
  }
})

router.delete('/teacher/tests/questions', teacherOnly, async (req, res, next) => {
  try {
    const count = await deleteManualQuestionsByIds({
      companyId: req.company.id,
      teacherId: req.user.id,
      topic: String(req.body?.topic || '').toLowerCase(),
      ids: req.body?.ids || []
    })
    res.json({ message: `${count} ta savol o‘chirildi.`, count })
  } catch (error) {
    next(error)
  }
})

router.delete('/teacher/tests/questions/all/:topic', teacherOnly, async (req, res, next) => {
  try {
    const count = await deleteManualQuestionsByTopic({
      companyId: req.company.id,
      teacherId: req.user.id,
      topic: String(req.params.topic || '').toLowerCase()
    })
    res.json({ message: `${count} ta savol o‘chirildi.`, count })
  } catch (error) {
    next(error)
  }
})

router.delete('/teacher/tests/questions/:id', teacherOnly, async (req, res, next) => {
  try {
    const removed = await deleteManualQuestion({
      companyId: req.company.id,
      teacherId: req.user.id,
      questionId: String(req.params.id)
    })
    if (!removed) return res.status(404).json({ error: 'Savol topilmadi.' })
    res.json({ message: 'Savol o‘chirildi.' })
  } catch (error) {
    next(error)
  }
})

router.get('/test-categories', teacherOnly, (req, res) => {
  res.json({ categories: listTestCategories(req.db, req.company.id) })
})

router.post('/test-categories', teacherOnly, async (req, res, next) => {
  try {
    const category = await createTestCategory({
      companyId: req.company.id,
      name: req.body.name,
      createdBy: req.user.id
    })
    res.status(201).json({ message: 'Bo‘lim yaratildi.', category })
  } catch (error) {
    next(error)
  }
})

router.delete('/test-categories/:topic', teacherOnly, async (req, res, next) => {
  try {
    const result = await deleteTestCategory({
      companyId: req.company.id,
      topic: String(req.params.topic || '').toLowerCase(),
      createdBy: req.user.id
    })
    res.json({ message: 'Bo‘lim o‘chirildi.', ...result })
  } catch (error) {
    next(error)
  }
})

router.post('/teacher/tests/assign', teacherOnly, async (req, res, next) => {
  try {
    const groupIds = Array.isArray(req.body.groupIds) ? req.body.groupIds : [req.body.groupId]
    const groups = teacherGroups(req.db, req).filter((group) => groupIds.includes(group.id))
    if (!groups.length) {
      const error = new Error('Guruh topilmadi yoki sizga biriktirilmagan.')
      error.status = 404
      throw error
    }
    if (!telegramBotReady()) {
      return res.status(503).json({ error: 'Test yuborish uchun Telegram bot sozlanmagan. Administrator TELEGRAM_BOT_TOKEN ni sozlashi kerak.' })
    }
    const activeStudents = req.db.students.filter((student) =>
      !student.deletedAt && student.status === 'faol' && student.companyId === req.company.id &&
      studentGroupIds(student).some((id) => groups.some((group) => group.id === id))
    )
    if (!activeStudents.length) {
      return res.status(400).json({ error: 'Tanlangan guruhlarda faol o‘quvchilar yo‘q.' })
    }
    const linkedStudents = activeStudents.filter((student) => student.telegramChatId)
    if (!linkedStudents.length) {
      return res.status(400).json({ error: 'Tanlangan guruhdagi o‘quvchilar Telegram botga ulanmagan. O‘quvchilar avval EduNur botda telefon raqami bilan /start orqali bog‘lansin.' })
    }
    const enabledLinkedStudents = linkedStudents.filter((student) => notificationPreferences(student).tests)
    if (!enabledLinkedStudents.length) {
      return res.status(400).json({ error: 'Ulangan o‘quvchilar test xabarnomalarini o‘chirib qo‘ygan. Ular profil sozlamalaridan test xabarlarini yoqishlari kerak.' })
    }
    validateOptionCount(req.body.optionCount)
    const { assignment, studentCount, queuedStudentCount, unlinkedStudentCount, skippedPreferenceCount } = await createAssignment({
      companyId: req.company.id,
      teacherId: req.user.id,
      groups,
      payload: req.body
    })
    await deliverTelegramNotifications()
    const message = `Test ${studentCount} faol o‘quvchiga tayyorlandi; ${queuedStudentCount} Telegram xabari navbatga qo‘yildi.${unlinkedStudentCount ? ` ${unlinkedStudentCount} o‘quvchi botga ulanmagan.` : ''}${skippedPreferenceCount ? ` ${skippedPreferenceCount} o‘quvchi test xabarlarini o‘chirgan.` : ''}`
    res.status(201).json({ message, assignment, studentCount, queuedStudentCount, unlinkedStudentCount, skippedPreferenceCount })
  } catch (error) {
    next(error)
  }
})

const certificateAccess = (req, res, next) => {
  if (canManage(req) || req.user.role === 'xodim') return next()
  return res.status(403).json({ error: 'Sertifikatlar bo‘limiga kirish ruxsati yo‘q.' })
}

router.get('/certificates', certificateAccess, async (req, res, next) => {
  try {
    res.json(await listCertificates({ companyId: req.company.id }))
  } catch (error) {
    next(error)
  }
})

router.get('/certificates/students', certificateAccess, (req, res) => {
  const students = (req.db.students || [])
    .filter((student) => student.companyId === req.company.id && !student.deletedAt)
    .map((student) => ({
      id: student.id,
      fullName: student.fullName || [student.firstName, student.lastName].filter(Boolean).join(' '),
      phone: student.phone || '',
      status: student.status || ''
    }))
    .sort((a, b) => String(a.fullName).localeCompare(String(b.fullName)))
  res.json({ students })
})

router.get('/certificates/template', certificateAccess, async (req, res, next) => {
  try {
    res.json(await getCertificateTemplate({ companyId: req.company.id }))
  } catch (error) {
    next(error)
  }
})

router.post('/certificates/template', certificateAccess, async (req, res, next) => {
  try {
    res.json(await saveCertificateTemplate({
      companyId: req.company.id,
      dataUrl: req.body.dataUrl,
      name: req.body.name,
      uploadedBy: req.user.id
    }))
  } catch (error) {
    next(error)
  }
})

router.post('/certificates', certificateAccess, async (req, res, next) => {
  try {
    res.status(201).json(await createCertificate({
      companyId: req.company.id,
      studentId: req.body.studentId,
      studentName: req.body.studentName,
      direction: req.body.direction,
      createdBy: req.user.id
    }))
  } catch (error) {
    next(error)
  }
})

router.patch('/certificates/:id/image', certificateAccess, async (req, res, next) => {
  try {
    res.json(await saveCertificateImageFor({
      companyId: req.company.id,
      id: String(req.params.id),
      dataUrl: req.body.dataUrl
    }))
  } catch (error) {
    next(error)
  }
})

router.delete('/certificates/:id', certificateAccess, async (req, res, next) => {
  try {
    res.json(await deleteCertificate({
      companyId: req.company.id,
      id: String(req.params.id)
    }))
  } catch (error) {
    next(error)
  }
})

function requireEducoin(req, res, next) {
  if (!moduleEnabled(req.company.subscription, 'educoin')) {
    return res.status(403).json({ error: 'EduCoin va do‘kon ushbu markaz tarifida yoqilmagan.' })
  }
  next()
}

router.get('/educoin-rules', bossOnly, requireEducoin, (req, res) => {
  res.json({ rules: companyEducoinRules(req.company) })
})

router.patch('/educoin-rules', bossOnly, requireEducoin, async (req, res, next) => {
  try {
    const company = await mutateDatabase((db) => {
      const target = db.companies.find((entry) => entry.id === req.company.id && !entry.deletedAt)
      if (!target) {
        const error = new Error('Markaz topilmadi.')
        error.status = 404
        throw error
      }
      target.educoinRules = mergeEducoinRules(target.educoinRules, req.body)
      logActivity(db, req.user.id, req.user.role, 'educoin-rules', 'EduCoin mukofot qiymatlari yangilandi')
      return target
    })
    res.json({ message: 'EduCoin mukofot qiymatlari saqlandi.', rules: companyEducoinRules(company) })
  } catch (error) {
    next(error)
  }
})

function storeProductPayload(body) {
  const name = cleanString(body?.name, 80)
  const description = cleanString(body?.description, 300)
  const price = Number(body?.price)
  const stock = body?.stock === '' || body?.stock === undefined || body?.stock === null
    ? null
    : Number(body.stock)
  if (name.length < 2 || !Number.isSafeInteger(price) || price < 1 || price > 1_000_000 ||
      (stock !== null && (!Number.isSafeInteger(stock) || stock < 0))) {
    return { error: 'Mahsulot nomi, EduCoin narxi yoki qoldiq noto‘g‘ri.' }
  }
  return { name, description, price, stock }
}

router.get('/student-store', manageOnly, requireEducoin, (req, res) => {
  const products = (req.db.studentStoreProducts || [])
    .filter((entry) => entry.companyId === req.company.id)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
  const students = new Map(req.db.students.map((student) => [student.id, student.fullName]))
  const purchases = (req.db.studentPurchases || [])
    .filter((entry) => entry.companyId === req.company.id)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .map((purchase) => ({ ...purchase, studentName: students.get(purchase.studentId) || 'O‘quvchi' }))
  res.json({ products, purchases })
})

router.post('/student-store/products', manageOnly, requireEducoin, receiveProfilePhoto, async (req, res, next) => {
  let filename
  try {
    if (!req.file) return res.status(400).json({ error: 'Mahsulot rasmini yuklang.' })
    const data = storeProductPayload(req.body)
    if (data.error) return res.status(400).json({ error: data.error })
    await fs.mkdir(PRODUCT_IMAGE_DIR, { recursive: true })
    filename = `${newId()}.${photoExtension(req.file.mimetype)}`
    await fs.writeFile(path.join(PRODUCT_IMAGE_DIR, filename), req.file.buffer, { mode: 0o600 })
    const product = await mutateDatabase((db) => {
      db.studentStoreProducts = db.studentStoreProducts || []
      const entry = {
        id: newId(),
        companyId: req.company.id,
        ...data,
        image: filename,
        active: true,
        createdAt: new Date().toISOString(),
        createdBy: req.user.id
      }
      db.studentStoreProducts.push(entry)
      return entry
    })
    res.status(201).json({ message: 'Mahsulot qo‘shildi.', product })
  } catch (error) {
    if (filename) await fs.unlink(path.join(PRODUCT_IMAGE_DIR, filename)).catch(() => {})
    next(error)
  }
})

router.patch('/student-store/products/:id', manageOnly, requireEducoin, receiveProfilePhoto, async (req, res, next) => {
  let filename
  let previousImage = ''
  try {
    const data = storeProductPayload(req.body)
    if (data.error) return res.status(400).json({ error: data.error })
    if (req.file) {
      await fs.mkdir(PRODUCT_IMAGE_DIR, { recursive: true })
      filename = `${newId()}.${photoExtension(req.file.mimetype)}`
      await fs.writeFile(path.join(PRODUCT_IMAGE_DIR, filename), req.file.buffer, { mode: 0o600 })
    }
    const product = await mutateDatabase((db) => {
      const target = (db.studentStoreProducts || []).find((entry) =>
        entry.id === req.params.id && entry.companyId === req.company.id
      )
      if (!target) {
        const error = new Error('Mahsulot topilmadi.')
        error.status = 404
        throw error
      }
      previousImage = target.image || ''
      Object.assign(target, data, {
        ...(filename ? { image: filename } : {}),
        updatedAt: new Date().toISOString()
      })
      return target
    })
    if (filename && previousImage) {
      await fs.unlink(path.join(PRODUCT_IMAGE_DIR, previousImage)).catch((error) => {
        if (error.code !== 'ENOENT') console.error('Mahsulot rasmini o‘chirishda xatolik:', error)
      })
    }
    res.json({ message: 'Mahsulot yangilandi.', product })
  } catch (error) {
    if (filename) await fs.unlink(path.join(PRODUCT_IMAGE_DIR, filename)).catch(() => {})
    next(error)
  }
})

router.delete('/student-store/products/:id', manageOnly, requireEducoin, async (req, res, next) => {
  try {
    await mutateDatabase((db) => {
      const target = (db.studentStoreProducts || []).find((entry) =>
        entry.id === req.params.id && entry.companyId === req.company.id
      )
      if (!target) {
        const error = new Error('Mahsulot topilmadi.')
        error.status = 404
        throw error
      }
      target.active = false
      target.updatedAt = new Date().toISOString()
    })
    res.json({ message: 'Mahsulot do‘kondan yashirildi.' })
  } catch (error) {
    next(error)
  }
})

router.patch('/student-store/purchases/:id', manageOnly, requireEducoin, async (req, res, next) => {
  try {
    const status = String(req.body.status || '')
    if (!['ready', 'cancelled'].includes(status)) return res.status(400).json({ error: 'Xarid holati noto‘g‘ri.' })
    const purchase = await mutateDatabase((db) => {
      const target = (db.studentPurchases || []).find((entry) =>
        entry.id === req.params.id && entry.companyId === req.company.id
      )
      if (!target) {
        const error = new Error('Xarid topilmadi.')
        error.status = 404
        throw error
      }
      if (target.status !== 'pending') {
        const error = new Error('Bu xarid allaqachon ko‘rib chiqilgan.')
        error.status = 409
        throw error
      }
      target.status = status
      target.reviewedAt = new Date().toISOString()
      target.reviewedBy = req.user.id
      if (status === 'cancelled') {
        db.studentCoinTransactions = db.studentCoinTransactions || []
        db.studentCoinTransactions.push({
          id: newId(),
          companyId: req.company.id,
          studentId: target.studentId,
          amount: Number(target.price || 0),
          reason: `Bekor qilingan xarid qaytarimi: ${target.productName}`,
          type: 'refund',
          createdAt: target.reviewedAt
        })
        const product = (db.studentStoreProducts || []).find((entry) => entry.id === target.productId && entry.companyId === req.company.id)
        if (product && Number.isInteger(product.stock)) product.stock += 1
      }
      const student = db.students.find((entry) => entry.id === target.studentId && entry.companyId === req.company.id)
      if (student) {
        queueStudentNotification(db, student, {
          type: 'store',
          title: status === 'ready' ? 'Do‘kon xaridingiz tayyor' : 'Xarid bekor qilindi',
          text: status === 'ready'
            ? `${target.productName} mahsulotini markazdan olishingiz mumkin.`
            : `${target.productName} xaridi bekor qilindi. ${target.price} EduCoin hisobingizga qaytarildi.`,
          dedupeKey: `store-purchase:${target.id}:${status}`
        })
      }
      return target
    })
    res.json({ message: status === 'ready' ? 'Xarid tayyor deb belgilandi.' : 'Xarid bekor qilindi va EduCoin qaytarildi.', purchase })
  } catch (error) {
    next(error)
  }
})

router.get('/chat/contacts', teacherOnly, (req, res) => {
  res.json({
    contacts: chatContacts(req.db, {
      companyId: req.company.id,
      role: 'teacher',
      id: req.user.id
    })
  })
})

router.get('/chat/messages', teacherOnly, async (req, res, next) => {
  try {
    const target = {
      companyId: req.company.id,
      role: 'teacher',
      id: req.user.id,
      peerRole: String(req.query.peerRole || ''),
      peerId: String(req.query.peerId || '')
    }
    if (!canChat(req.db, {
      companyId: target.companyId,
      fromRole: target.role,
      fromId: target.id,
      toRole: target.peerRole,
      toId: target.peerId
    })) {
      return res.status(403).json({ error: 'Bu foydalanuvchi bilan muloqot qilish mumkin emas.' })
    }
    let db = req.db
    if (hasUnreadChatMessages(db, target)) {
      db = await mutateDatabase((current) => {
        markChatRead(current, target)
        return current
      })
    }
    const thread = chatThread(db, target)
    if (!thread) return res.status(403).json({ error: 'Bu foydalanuvchi bilan muloqot qilish mumkin emas.' })
    res.json(thread)
  } catch (error) {
    next(error)
  }
})

router.post('/chat/messages', teacherOnly, async (req, res, next) => {
  try {
    const result = await mutateDatabase((db) => sendChatMessage(db, {
      companyId: req.company.id,
      role: 'teacher',
      id: req.user.id,
      toRole: req.body?.toRole,
      toId: req.body?.toId,
      text: req.body?.text
    }))
    res.status(201).json({ message: 'Xabar yuborildi.', ...result })
  } catch (error) {
    next(error)
  }
})

router.get('/chat/photo/:role/:id', teacherOnly, (req, res) => {
  const peerRole = normalizeChatRole(req.params.role)
  const peerId = String(req.params.id || '')
  const isSelf = peerRole === 'teacher' && peerId === req.user.id
  if (!isSelf && !canChat(req.db, {
    companyId: req.company.id,
    fromRole: 'teacher',
    fromId: req.user.id,
    toRole: peerRole,
    toId: peerId
  })) {
    return res.status(403).json({ error: 'Bu rasmga ruxsat yo‘q.' })
  }
  const actor = chatActor(req.db, req.company.id, peerRole, peerId)
  const filename = String(actor?.profilePhoto || '')
  if (!/^[a-zA-Z0-9-]+\.(?:jpg|png|webp)$/.test(filename)) {
    return res.status(404).json({ error: 'Profil rasmi topilmadi.' })
  }
  res.sendFile(path.resolve(PROFILE_IMAGE_DIR, filename), (error) => {
    if (error && !res.headersSent) res.status(404).json({ error: 'Profil rasmi topilmadi.' })
  })
})

export default router
