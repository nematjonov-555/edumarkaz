import express from 'express'
import path from 'node:path'
import crypto from 'node:crypto'
import { mutateDatabase, newId, PROFILE_IMAGE_DIR, HOMEWORK_IMAGE_DIR, readDatabase } from '../db.js'
import { subscriptionState } from '../utils.js'
import { sendTelegramPhoto, telegramBotReady, telegramInitDataValid } from '../telegram.js'
import { calculateMonthReward, studentGroupIds, tashkentMonthKey } from '../student-coins.js'
import { studentAchievements } from '../student-achievements.js'
import { moduleEnabled } from '../features.js'
import { isHomeworkImageFilename } from '../homework-image.js'
import { defaultNotificationPreferences } from '../notification-queue.js'
import { studentHistoryForMonth } from '../student-history.js'
import { createRetryAttempt, getStudentTests, recordViolation, startAssignment, submitAssignment } from '../test-service.js'
import { buildStudentAssistantContext } from '../ai-assistant.js'
import { aiBriefingHandler, aiChatHandler, aiHistoryClearHandler, aiHistoryHandler, aiReportHandler } from '../ai-http.js'
import { saveHomeworkSubmission, removeHomeworkSubmission, isHomeworkSubmissionFilename, homeworkSubmissionContentType } from '../homework-submission.js'
import { saveMaterialFile, removeMaterialFile, isMaterialFilename, materialContentType, normalizeMaterialLink } from '../lesson-material.js'
import { normalizePhone, phoneProblem } from '../utils.js'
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

const router = express.Router()

function studentGroups(student) {
  return [...new Set(studentGroupIds(student))]
}

function featureAllowed(company, feature = 'studentPortal') {
  if (!company || company.status === 'disabled') return false
  const subscription = subscriptionState(company)
  return subscription.active && moduleEnabled(company.subscription, feature)
}

function loadStudent(db, initData, requestedId) {
  const verified = telegramInitDataValid(initData)
  if (!verified) return null
  const telegramId = String(verified.user.id)
  const student = db.students.find((entry) =>
    !entry.deletedAt &&
    entry.status === 'faol' &&
    String(entry.telegramUserId || '') === telegramId &&
    (!requestedId || entry.id === requestedId)
  )
  if (!student) return null
  const company = db.companies.find((entry) => entry.id === student.companyId && !entry.deletedAt)
  if (!featureAllowed(company)) return { student, company, user: verified.user, blocked: true }
  return { student, company, user: verified.user }
}

async function ensureQrToken(student) {
  if (/^[a-f0-9]{48}$/.test(String(student.qrToken || ''))) return student.qrToken
  return mutateDatabase((db) => {
    const target = db.students.find((entry) => entry.id === student.id && entry.companyId === student.companyId)
    if (!target) return ''
    if (!/^[a-f0-9]{48}$/.test(String(target.qrToken || ''))) {
      target.qrToken = crypto.randomBytes(24).toString('hex')
    }
    return target.qrToken
  })
}

function studentAuth(req, res, next) {
  readDatabase().then((db) => {
    const identity = loadStudent(db, req.get('x-telegram-init-data') || '', req.get('x-student-id') || '')
    if (!identity) return res.status(401).json({ error: 'Telegram orqali bog‘langan faol o‘quvchi topilmadi. Botdan raqamingizni ulashing.' })
    if (identity.blocked) return res.status(403).json({ error: 'O‘quvchi paneli ushbu markaz tarifida yoqilmagan yoki obuna faol emas.' })
    req.db = db
    req.student = identity.student
    req.company = identity.company
    req.telegramUser = identity.user
    next()
  }).catch(next)
}

function groupData(db, student, company, group) {
  const teacher = db.users.find((entry) => entry.id === group.teacherId && !entry.deletedAt)
  const grades = db.grades
    .filter((entry) => entry.companyId === company.id && entry.groupId === group.id && entry.studentId === student.id)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
  const attendance = db.attendance
    .filter((entry) => entry.companyId === company.id && entry.groupId === group.id)
    .flatMap((entry) => (entry.records || [])
      .filter((record) => record.studentId === student.id)
      .map((record) => ({ date: entry.date, status: record.status })))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
  const homework = db.homeworkChecks
    .filter((entry) => entry.companyId === company.id && entry.groupId === group.id && entry.studentId === student.id)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
  const plans = db.teacherPlans
    .filter((entry) => entry.companyId === company.id &&
      (entry.groupId === group.id || (!entry.groupId && entry.teacherId === group.teacherId)))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
  const month = tashkentMonthKey()
  const ranking = db.students
    .filter((entry) => entry.companyId === company.id && !entry.deletedAt && entry.status === 'faol' && studentGroups(entry).includes(group.id))
    .map((entry) => {
      const monthGrades = db.grades.filter((grade) =>
        grade.companyId === company.id && grade.groupId === group.id &&
        grade.studentId === entry.id && String(grade.date).startsWith(month)
      )
      const average = monthGrades.length
        ? monthGrades.reduce((sum, grade) => sum + Number(grade.grade || 0), 0) / monthGrades.length
        : null
      return { id: entry.id, fullName: entry.fullName || [entry.firstName, entry.lastName].filter(Boolean).join(' ') || 'O‘quvchi', average }
    })
    .filter((entry) => entry.average !== null)
    .sort((a, b) => b.average - a.average)
  const groupSize = db.students.filter((entry) =>
    entry.companyId === company.id && !entry.deletedAt && entry.status === 'faol' && studentGroups(entry).includes(group.id)
  ).length
  const rankIndex = ranking.findIndex((entry) => entry.id === student.id)
  return {
    id: group.id,
    name: group.name,
    course: group.course,
    days: group.days || [],
    time: group.time || '',
    room: group.room || '',
    teacherName: teacher?.fullName || '',
    telegramGroupLink: group.telegramGroupLink || '',
    rank: rankIndex < 0 ? 0 : rankIndex + 1,
    groupSize,
    leaderboard: ranking.map((entry, index) => ({
      rank: index + 1,
      studentId: entry.id,
      fullName: entry.fullName,
      average: Math.round(entry.average * 10) / 10,
      isMe: entry.id === student.id
    })),
    grades: grades.slice(0, 100),
    attendance: attendance.slice(0, 100),
    homework: homework.slice(0, 100).map((entry) => ({
      id: entry.id,
      date: entry.date,
      title: entry.title || '',
      status: entry.status,
      note: entry.note || '',
      imageFile: entry.imageFile || ''
    })),
    plans: plans.slice(-100).reverse()
  }
}

router.post('/auth', async (req, res, next) => {
  try {
    const db = await readDatabase()
    const identity = loadStudent(db, String(req.body?.initData || ''), String(req.body?.studentId || ''))
    if (!identity) return res.status(401).json({ error: 'O‘quvchi akkaunti topilmadi. Telegram botda telefon raqamingizni ulashing.' })
    if (identity.blocked) return res.status(403).json({ error: 'O‘quvchi paneli ushbu markaz tarifida yoqilmagan yoki obuna faol emas.' })
    const qrToken = await ensureQrToken(identity.student)
    res.json({
      studentId: identity.student.id,
      student: {
        id: identity.student.id,
        fullName: identity.student.fullName || [identity.student.firstName, identity.student.lastName].filter(Boolean).join(' '),
        photo: identity.student.photo || identity.student.photoUrl || '',
        profilePhoto: identity.student.profilePhoto || '',
        companyName: identity.company.name,
        qrCode: qrToken ? `EDU:${identity.student.id}:${qrToken}` : ''
      }
    })
  } catch (error) {
    next(error)
  }
})

router.use(studentAuth)

function studentAiResolver(req) {
  return {
    role: 'student',
    actorRole: 'student',
    identityKey: `student:${req.student?.id || ''}`,
    context: buildStudentAssistantContext(req.student, req.db, req.company),
    companyId: req.company?.id || null,
    student: req.student,
    company: req.company,
    db: req.db
  }
}

router.post('/ai/chat', aiChatHandler(studentAiResolver))
router.post('/ai/history', aiHistoryHandler(studentAiResolver))
router.post('/ai/history/clear', aiHistoryClearHandler(studentAiResolver))
router.post('/ai/briefing', aiBriefingHandler(studentAiResolver))
router.post('/ai/report', aiReportHandler(studentAiResolver))

router.get('/photo', (req, res) => {
  const filename = String(req.student.profilePhoto || '')
  if (!/^[a-zA-Z0-9-]+\.(?:jpg|png|webp)$/.test(filename)) {
    return res.status(404).json({ error: 'O‘quvchi rasmi topilmadi.' })
  }
  res.sendFile(path.resolve(PROFILE_IMAGE_DIR, filename), (error) => {
    if (error && !res.headersSent) res.status(404).json({ error: 'O‘quvchi rasmi topilmadi.' })
  })
})

router.get('/history', (req, res) => {
  const month = String(req.query.month || '')
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return res.status(400).json({ error: 'Oy YYYY-MM formatida bo‘lishi kerak.' })
  }

  const history = studentHistoryForMonth(req.db, req.company.id, req.student.id, month)
  res.json({
    attendance: moduleEnabled(req.company.subscription, 'attendance') ? history.attendance : [],
    grades: moduleEnabled(req.company.subscription, 'grades') ? history.grades : [],
    homework: moduleEnabled(req.company.subscription, 'homework') ? history.homework : []
  })
})

router.get('/dashboard', (req, res) => {
  const groups = studentGroups(req.student)
    .map((id) => req.db.groups.find((entry) =>
      entry.id === id && entry.companyId === req.company.id && !entry.deletedAt && entry.status === 'faol'
    ))
    .filter(Boolean)
    .map((group) => groupData(req.db, req.student, req.company, group))
  const gradeHistory = req.db.grades
    .filter((entry) => entry.companyId === req.company.id && entry.studentId === req.student.id)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 20)
  const attendance = req.db.attendance.flatMap((entry) => {
    if (entry.companyId !== req.company.id || !groups.some((group) => group.id === entry.groupId)) return []
    return (entry.records || [])
      .filter((record) => record.studentId === req.student.id)
      .map((record) => ({ date: entry.date, groupId: entry.groupId, status: record.status }))
  }).sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 40)
  const homework = req.db.homeworkChecks
    .filter((entry) => entry.companyId === req.company.id && entry.studentId === req.student.id)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 30)
  const coinTransactions = (req.db.studentCoinTransactions || [])
    .filter((entry) => entry.companyId === req.company.id && entry.studentId === req.student.id)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
  const coinEnabled = moduleEnabled(req.company.subscription, 'educoin')
  const coinForecast = featureAllowed(req.company, 'educoin')
    ? calculateMonthReward(req.db, req.company, req.student, tashkentMonthKey())
    : null
  const awardedIds = new Set((req.db.studentAchievementAwards || [])
    .filter((entry) => entry.companyId === req.company.id && entry.studentId === req.student.id)
    .map((entry) => entry.achievementId))
  res.json({
    student: {
      id: req.student.id,
      fullName: req.student.fullName || [req.student.firstName, req.student.lastName].filter(Boolean).join(' '),
      photo: req.student.photo || req.student.photoUrl || '',
      profilePhoto: req.student.profilePhoto || '',
      profilePhotoAvailable: Boolean(req.student.profilePhoto),
      phone: req.student.phone || '',
      companyName: req.company.name,
      coinBalance: coinEnabled ? coinTransactions.reduce((sum, entry) => sum + Number(entry.amount || 0), 0) : null,
      qrCode: req.student.qrToken ? `EDU:${req.student.id}:${req.student.qrToken}` : ''
    },
    company: { id: req.company.id, name: req.company.name },
    groups,
    grades: moduleEnabled(req.company.subscription, 'grades') ? gradeHistory : [],
    attendance: moduleEnabled(req.company.subscription, 'attendance') ? attendance : [],
    homework: moduleEnabled(req.company.subscription, 'homework') ? homework.map((entry) => ({
      id: entry.id,
      groupId: entry.groupId,
      date: entry.date,
      title: entry.title || '',
      status: entry.status,
      note: entry.note || '',
      imageFile: entry.imageFile || ''
    })) : [],
    tests: getStudentTests(req.db, req.student),
    achievements: moduleEnabled(req.company.subscription, 'achievements')
      ? studentAchievements(req.db, req.company, req.student, awardedIds)
      : [],
    coinForecast,
    notifications: req.db.studentNotifications
      .filter((entry) => entry.companyId === req.company.id && entry.studentId === req.student.id && (entry.status !== 'failed' || entry.type === 'payment-receipt'))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .slice(0, 30)
      .map(({ id, title, text, createdAt, type, status }) => ({ id, title, text, createdAt, type, status })),
    preferences: { ...defaultNotificationPreferences(), ...(req.student.notificationPreferences || {}) },
    subscription: {
      studentPortal: Boolean(req.company.subscription?.studentPortal),
      educoin: Boolean(req.company.subscription?.educoin)
    }
  })
})

router.get('/groups/:id', (req, res) => {
  const group = req.db.groups.find((entry) =>
    entry.id === req.params.id &&
    entry.companyId === req.company.id &&
    !entry.deletedAt &&
    studentGroups(req.student).includes(entry.id)
  )
  if (!group) return res.status(404).json({ error: 'Guruh topilmadi.' })
  res.json({ group: groupData(req.db, req.student, req.company, group) })
})

router.get('/store', (req, res) => {
  if (!featureAllowed(req.company, 'educoin')) {
    return res.status(403).json({ error: 'EduCoin va do‘kon ushbu markaz tarifida yoqilmagan.' })
  }
  const transactions = (req.db.studentCoinTransactions || []).filter((entry) =>
    entry.companyId === req.company.id && entry.studentId === req.student.id
  ).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
  res.json({
    balance: transactions.reduce((sum, entry) => sum + Number(entry.amount || 0), 0),
    transactions: transactions.slice(0, 100),
    products: (req.db.studentStoreProducts || [])
      .filter((entry) => entry.companyId === req.company.id && entry.active !== false)
      .sort((a, b) => String(a.name).localeCompare(String(b.name))),
    purchases: (req.db.studentPurchases || [])
      .filter((entry) => entry.companyId === req.company.id && entry.studentId === req.student.id)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .slice(0, 50)
  })
})

router.post('/store/:productId/purchase', async (req, res, next) => {
  try {
    if (!featureAllowed(req.company, 'educoin')) return res.status(403).json({ error: 'EduCoin ushbu markaz tarifida yoqilmagan.' })
    const result = await mutateDatabase((db) => {
      const product = (db.studentStoreProducts || []).find((entry) =>
        entry.id === req.params.productId && entry.companyId === req.company.id && entry.active !== false
      )
      if (!product) {
        const error = new Error('Mahsulot topilmadi yoki sotuvda yo‘q.')
        error.status = 404
        throw error
      }
      const balance = (db.studentCoinTransactions || [])
        .filter((entry) => entry.companyId === req.company.id && entry.studentId === req.student.id)
        .reduce((sum, entry) => sum + Number(entry.amount || 0), 0)
      if (balance < product.price) {
        const error = new Error('EduCoin yetarli emas.')
        error.status = 409
        throw error
      }
      if (Number.isInteger(product.stock) && product.stock >= 0 && product.stock < 1) {
        const error = new Error('Mahsulot qolmagan.')
        error.status = 409
        throw error
      }
      const at = new Date().toISOString()
      const purchase = {
        id: newId(),
        companyId: req.company.id,
        studentId: req.student.id,
        productId: product.id,
        productName: product.name,
        price: product.price,
        status: 'pending',
        createdAt: at
      }
      db.studentPurchases = db.studentPurchases || []
      db.studentPurchases.push(purchase)
      db.studentCoinTransactions = db.studentCoinTransactions || []
      db.studentCoinTransactions.push({
        id: newId(),
        companyId: req.company.id,
        studentId: req.student.id,
        amount: -product.price,
        reason: `Do‘kon xaridi: ${product.name}`,
        type: 'purchase',
        createdAt: at
      })
      if (Number.isInteger(product.stock) && product.stock >= 0) product.stock -= 1
      return { purchase, balance: balance - product.price }
    })
    res.status(201).json({ message: 'Xarid so‘rovi yuborildi.', ...result })
  } catch (error) {
    next(error)
  }
})

router.get('/messages', (req, res) => {
  const messages = req.db.studentNotifications
    .filter((entry) => entry.companyId === req.company.id && entry.studentId === req.student.id)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, 100)
    .map(({ id, title, text, type, createdAt, status }) => ({ id, title, text, type, createdAt, status }))
  res.json({ messages })
})

router.get('/chat/contacts', (req, res) => {
  res.json({
    contacts: chatContacts(req.db, {
      companyId: req.company.id,
      role: 'student',
      id: req.student.id
    })
  })
})

router.get('/chat/messages', async (req, res, next) => {
  try {
    const target = {
      companyId: req.company.id,
      role: 'student',
      id: req.student.id,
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

router.post('/chat/messages', async (req, res, next) => {
  try {
    const result = await mutateDatabase((db) => sendChatMessage(db, {
      companyId: req.company.id,
      role: 'student',
      id: req.student.id,
      toRole: req.body?.toRole,
      toId: req.body?.toId,
      text: req.body?.text
    }))
    res.status(201).json({ message: 'Xabar yuborildi.', ...result })
  } catch (error) {
    next(error)
  }
})

router.get('/chat/photo/:role/:id', (req, res) => {
  const peerRole = normalizeChatRole(req.params.role)
  const peerId = String(req.params.id || '')
  const isSelf = peerRole === 'student' && peerId === req.student.id
  if (!isSelf && !canChat(req.db, {
    companyId: req.company.id,
    fromRole: 'student',
    fromId: req.student.id,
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

router.get('/homework-image/:filename', (req, res) => {
  const filename = String(req.params.filename || '')
  if (!isHomeworkImageFilename(filename)) return res.status(404).json({ error: 'Rasm topilmadi.' })
  const owned = (req.db.homeworkChecks || []).some((entry) =>
    entry.companyId === req.company.id && entry.studentId === req.student.id && entry.imageFile === filename
  )
  if (!owned) return res.status(404).json({ error: 'Rasm topilmadi.' })
  res.sendFile(path.resolve(HOMEWORK_IMAGE_DIR, filename), (error) => {
    if (error && !res.headersSent) res.status(404).json({ error: 'Rasm topilmadi.' })
  })
})

router.get('/tests', (req, res) => {
  res.json({ tests: getStudentTests(req.db, req.student) })
})

router.post('/tests/:id/start', async (req, res, next) => {
  try {
    const result = await startAssignment({
      assignmentId: String(req.params.id),
      student: req.student,
      attemptId: String(req.body?.attemptId || '')
    })
    res.json(result)
  } catch (error) {
    next(error)
  }
})

router.post('/tests/:id/submit', async (req, res, next) => {
  try {
    const result = await submitAssignment({
      assignmentId: String(req.params.id),
      student: req.student,
      answers: req.body?.answers || {}
    })
    res.json(result)
  } catch (error) {
    next(error)
  }
})

router.post('/tests/:id/violation', async (req, res, next) => {
  try {
    const result = await recordViolation({
      assignmentId: String(req.params.id),
      student: req.student,
      reason: String(req.body?.reason || '')
    })
    res.json(result)
  } catch (error) {
    next(error)
  }
})

router.post('/tests/:id/retry', async (req, res, next) => {
  try {
    const result = await createRetryAttempt({
      assignmentId: String(req.params.id),
      student: req.student,
      previousAttemptId: String(req.body?.attemptId || '')
    })
    res.json(result)
  } catch (error) {
    next(error)
  }
})

router.patch('/settings', async (req, res, next) => {
  try {
    const allowed = ['homework', 'tests', 'reminders', 'lessonSummary', 'achievements', 'store']
    const entries = req.body && typeof req.body === 'object'
      ? Object.entries(req.body).filter(([key]) => allowed.includes(key))
      : []
    if (!entries.length || entries.some(([, value]) => typeof value !== 'boolean')) {
      return res.status(400).json({ error: 'Bildirishnoma sozlamalari noto‘g‘ri.' })
    }
    const preferences = await mutateDatabase((db) => {
      const student = db.students.find((entry) =>
        entry.id === req.student.id && entry.companyId === req.company.id && String(entry.telegramUserId) === String(req.telegramUser.id)
      )
      if (!student) {
        const error = new Error('O‘quvchi profili topilmadi.')
        error.status = 404
        throw error
      }
      student.notificationPreferences = { ...defaultNotificationPreferences(), ...(student.notificationPreferences || {}), ...Object.fromEntries(entries) }
      return student.notificationPreferences
    })
    res.json({ message: 'Sozlamalar saqlandi.', preferences })
  } catch (error) {
    next(error)
  }
})

router.post('/qr/send', async (req, res, next) => {
  const chatId = req.student.telegramChatId
  if (!chatId || !req.student.qrToken) return res.status(409).json({ error: 'QR karta tayyor emas yoki Telegram akkaunt bog‘lanmagan.' })
  if (!telegramBotReady()) return res.status(503).json({ error: 'Telegram bot serverda sozlanmagan.' })
  try {
    await sendTelegramPhoto(
      chatId,
      req.body?.image,
      `${req.student.fullName || 'O‘quvchi'} — QR davomat kartasi`
    )
    res.json({ message: 'QR karta rasmi Telegram botga yuborildi.' })
  } catch (error) {
    next(error)
  }
})

router.get('/materials', (req, res, next) => {
  try {
    const materials = (req.db.lessonMaterials || [])
      .filter(m => m.companyId === req.company.id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(m => ({
        id: m.id,
        title: m.title,
        description: m.description,
        kind: m.kind,
        fileName: m.fileName,
        originalName: m.originalName,
        mime: m.mime,
        size: Number(m.size || 0),
        createdAt: m.createdAt,
        fileUrl: m.kind === 'file' && m.fileName ? `/api/company/teacher/materials/${encodeURIComponent(m.id)}/file` : ''
      }))
    res.json({ materials })
  } catch (error) {
    next(error)
  }
})

router.get('/materials/:id/file', (req, res, next) => {
  try {
    const material = (req.db.lessonMaterials || [])
      .find(m => m.id === req.params.id && m.companyId === req.company.id)
    if (!material || material.kind !== 'file' || !isMaterialFilename(material.fileName)) return res.status(404).json({ error: 'Material topilmadi.' })
    const group = req.db.groups?.find(g => g.id === material.groupId)
    if (!group) return res.status(404).json({ error: 'Guruh topilmadi.' })
    res.setHeader('Content-Type', materialContentType(material.fileName))
    res.setHeader('Content-Disposition', `inline; filename="${material.fileName}"`)
    const filePath = path.resolve(MATERIAL_DIR, material.fileName)
    res.sendFile(filePath, (err) => {
      if (err) return next(err)
    })
  } catch (error) {
    next(error)
  }
})

router.patch('/profile', async (req, res, next) => {
  try {
    const phone = String(req.body?.phone || '')
    const phoneError = phoneProblem(phone)
    if (phoneError) return res.status(400).json({ error: phoneError })
    const student = req.db.students.find(s => s.id === req.student.id && !s.deletedAt)
    if (!student) return res.status(404).json({ error: 'O‘quvchi topilmadi.' })
    student.phone = phone
    await mutateDatabase(() => {})
    res.json({ message: 'Telefon raqami yangilandi.', phone })
  } catch (error) {
    next(error)
  }
})

router.post('/profile/photo', async (req, res, next) => {
  try {
    const dataUrl = String(req.body?.dataUrl || '')
    if (!dataUrl) return res.status(400).json({ error: 'Rasm ma'lumotlari yo‘q.' })
    const fileResult = await saveProfileImage(dataUrl)
    const student = req.db.students.find(s => s.id === req.student.id && !s.deletedAt)
    if (!student) { await removeProfileImage(fileResult.filename); return res.status(404).json({ error: 'O‘quvchi topilmadi.' }) }
    student.profilePhoto = fileResult.filename
    student.profilePhotoAvailable = true
    await mutateDatabase(() => {})
    res.json({ message: 'Profil rasmi yangilandi.', filename: fileResult.filename })
  } catch (error) {
    next(error)
  }
})

router.get('/test-history', (req, res, next) => {
  try {
    const history = testHistoryForStudent(req.db, req.student)
    res.json({ history })
  } catch (error) {
    next(error)
  }
})

router.get('/certificates', (req, res, next) => {
  try {
    const certificates = (req.db.certificates || [])
      .filter(c => c.companyId === req.company.id && (!c.studentId || String(c.studentId) === String(req.student.id) || (c.studentName && (c.studentName + ' ').toLowerCase().includes((req.student.fullName || '').toLowerCase()))))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(c => ({
        id: c.id,
        studentName: c.studentName,
        direction: c.direction,
        studentId: c.studentId,
        createdAt: c.createdAt,
        template: c.template
      }))
    res.json({ certificates })
  } catch (error) {
    next(error)
  }
})

router.get('/payments', (req, res, next) => {
  try {
    const company = req.db.companies.find(c => c.id === req.company.id && !c.deletedAt)
    if (!company) return res.status(404).json({ error: 'Markaz topilmadi.' })
    const activeGroups = (req.db.groups || [])
      .filter(g => g.companyId === req.company.id && !g.deletedAt && g.status === 'active')
    let totalPaid = 0, totalMonths = 0
    const history = (company.payments || [])
      .filter(p => !p.deletedAt)
      .sort((a, b) => new Date(b.at) - new Date(a.at))
    let monthly = { fee: 0, paid: 0, remaining: 0, status: 'not_set', month: '' }
    const activeGroup = activeGroups[0]
    if (activeGroup) {
      const subState = subscriptionState(company)
      monthly = monthlyPaymentInfo(subState, activeGroup.id)
      totalPaid = (company.payments || []).reduce((sum, p) => sum + (Number(p.amount || 0) || 0), 0)
      totalMonths = company.payments.length
    }
    res.json({ monthly, history, totalPaid, totalMonths })
  } catch (error) {
    next(error)
  }
})

router.post('/homework/:id/submit', async (req, res, next) => {
  try {
    const homeworkId = req.params.id
    const { note, file } = req.body || {}
    const student = req.db.students.find(s => s.id === req.student.id && s.companyId === req.company.id && !s.deletedAt)
    if (!student) return res.status(404).json({ error: 'O‘quvchi topilmadi.' })
    const homeworkEntry = (db.homeworkChecks || []).find(h => h.id === homeworkId && h.companyId === req.company.id)
    if (!homeworkEntry) return res.status(404).json({ error: 'Vazifa topilmadi.' })
    if (homeworkEntry.status === 'topshirildi') return res.status(400).json({ error: 'Vazifa avval topshirilgan.' })
    const now = new Date().toISOString()
    const updated = {
      ...homeworkEntry,
      status: 'yuborildi',
      note: note || homeworkEntry.note || '',
      submissionFile: file || homeworkEntry.submissionFile || '',
      submissionNote: note || homeworkEntry.submissionNote || '',
      submittedAt: now,
      teacherFeedback: '',
      feedbackAt: '',
      feedbackBy: ''
    }
    const index = (db.homeworkChecks || []).findIndex(h => h.id === homeworkId && h.companyId === req.company.id)
    if (index >= 0) db.homeworkChecks[index] = updated
    // clear old feedback files if submission file replaced
    if (file && homeworkEntry.submissionFile && homeworkEntry.submissionFile !== file) {
      await removeHomeworkSubmission(homeworkEntry.submissionFile).catch(() => {})
    }
    res.json({ message: 'Uyga vazifa yuborildi.', homework: { id: updated.id, title: updated.title, status: updated.status, note: updated.note, submissionFile: updated.submissionFile, submittedAt: updated.submittedAt, teacherFeedback: updated.teacherFeedback, feedbackAt: updated.feedbackAt } })
  } catch (error) {
    next(error)
  }
})

export default router
