import express from 'express'
import { mutateDatabase, readDatabase } from '../db.js'
import { moduleEnabled } from '../features.js'
import { studentAchievements } from '../student-achievements.js'
import { studentGroupIds, tashkentMonthKey } from '../student-coins.js'
import { monthlyPaymentInfo } from '../student-payment.js'
import { phoneDigits, telegramInitDataValid } from '../telegram.js'
import { subscriptionState } from '../utils.js'
import { buildParentAssistantContext } from '../ai-assistant.js'
import { aiBriefingHandler, aiChatHandler, aiHistoryClearHandler, aiHistoryHandler, aiReportHandler } from '../ai-http.js'

const router = express.Router()

function featureAllowed(company) {
  if (!company || company.deletedAt || company.status !== 'active') return false
  return subscriptionState(company).active && moduleEnabled(company.subscription, 'studentPortal')
}

function studentName(student) {
  return student.fullName || [student.firstName, student.lastName].filter(Boolean).join(' ') || 'O‘quvchi'
}

function parentMatches(db, digits) {
  if (digits.length < 7) return []
  return db.students.filter((student) => {
    if (student.deletedAt || student.status !== 'faol') return false
    const company = db.companies.find((entry) => entry.id === student.companyId && !entry.deletedAt)
    if (!featureAllowed(company)) return false
    return [student.phone, student.parentPhone].some((phone) => phoneDigits(phone) === digits)
  })
}

function groupSummary(db, company, student) {
  return studentGroupIds(student)
    .map((id) => db.groups.find((group) =>
      group.id === id && group.companyId === company.id && !group.deletedAt && group.status === 'faol'
    ))
    .filter(Boolean)
    .map((group) => {
      const teacher = db.users.find((entry) => entry.id === group.teacherId && !entry.deletedAt)
      return {
        id: group.id,
        name: group.name,
        teacherName: teacher?.fullName || '',
        days: group.days || [],
        time: group.time || '',
        room: group.room || ''
      }
    })
}

export function parentDashboard(db, company, student) {
  const groups = groupSummary(db, company, student)
  const groupIds = groups.map((group) => group.id)
  const month = tashkentMonthKey()
  const rawGroups = studentGroupIds(student)
    .map((id) => db.groups.find((group) => group.id === id && group.companyId === company.id && !group.deletedAt && group.status === 'faol'))
    .filter(Boolean)
  const groupNameMap = new Map(rawGroups.map((group) => [group.id, group.name]))
  const paymentsEnabled = moduleEnabled(company.subscription, 'finance') || moduleEnabled(company.subscription, 'receipts')
  const monthlyPayments = paymentsEnabled
    ? rawGroups.map((group) => ({
      groupId: group.id,
      groupName: group.name,
      ...monthlyPaymentInfo(db, company.id, student, group, month)
    }))
    : []
  const studentPayments = (db.payments || [])
    .filter((payment) => payment.companyId === company.id && payment.studentId === student.id)
    .sort((a, b) => String(b.paidAt || b.createdAt || '').localeCompare(String(a.paidAt || a.createdAt || '')))
  const paymentHistory = paymentsEnabled
    ? studentPayments.slice(0, 40).map((payment) => ({
      id: payment.id,
      amount: Number(payment.amount || 0),
      method: payment.method || '',
      paidAt: payment.paidAt || '',
      monthKey: payment.monthKey || '',
      receiptNo: payment.receiptNo || '',
      note: payment.note || '',
      paymentType: payment.paymentType || 'other',
      groupName: groupNameMap.get(payment.groupId) || ''
    }))
    : []
  const parentNotifications = (db.parentNotifications || [])
    .filter((entry) => entry.companyId === company.id && entry.studentId === student.id)
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .slice(0, 30)
    .map((entry) => ({
      id: entry.id,
      type: entry.type || '',
      title: entry.title || '',
      text: entry.text || '',
      createdAt: entry.createdAt || ''
    }))
  const grades = (db.grades || [])
    .filter((entry) => entry.companyId === company.id && entry.studentId === student.id && groupIds.includes(entry.groupId))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
  const attendance = (db.attendance || []).flatMap((entry) => {
    if (entry.companyId !== company.id || !groupIds.includes(entry.groupId)) return []
    return (entry.records || [])
      .filter((record) => record.studentId === student.id)
      .map((record) => ({ date: entry.date, groupId: entry.groupId, status: record.status }))
  }).sort((a, b) => String(b.date).localeCompare(String(a.date)))
  const homework = (db.homeworkChecks || [])
    .filter((entry) => entry.companyId === company.id && entry.studentId === student.id && groupIds.includes(entry.groupId))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
  const assignments = (db.testAssignments || [])
    .filter((entry) => !entry.deletedAt && entry.companyId === company.id && (entry.groupIds || []).some((id) => groupIds.includes(id)))
  const attempts = (db.testAttempts || [])
    .filter((entry) => entry.companyId === company.id && entry.studentId === student.id)
  const completedAttempts = attempts.filter((entry) => entry.submittedAt || entry.status === 'submitted')
  const gradeAverage = grades.length
    ? Math.round((grades.reduce((sum, entry) => sum + Number(entry.grade || 0), 0) / grades.length) * 10) / 10
    : 0
  const testAverage = completedAttempts.length
    ? Math.round((completedAttempts.reduce((sum, entry) => sum + Number(entry.grade || 0), 0) / completedAttempts.length) * 10) / 10
    : 0
  const present = attendance.filter((entry) => entry.status === 'present').length
  const late = attendance.filter((entry) => entry.status === 'late').length
  const excused = attendance.filter((entry) => entry.status === 'excused').length
  const absent = attendance.filter((entry) => entry.status === 'absent' || entry.status === 'kelmadi').length
  const attendanceTotal = attendance.length
  const awardedIds = new Set((db.studentAchievementAwards || [])
    .filter((entry) => entry.companyId === company.id && entry.studentId === student.id)
    .map((entry) => entry.achievementId))
  const achievements = moduleEnabled(company.subscription, 'achievements')
    ? studentAchievements(db, company, student, awardedIds)
    : []
  const homeworkSubmitted = homework.filter((entry) => entry.status === 'topshirildi').length

  return {
    student: {
      id: student.id,
      fullName: studentName(student),
      firstName: student.firstName || '',
      lastName: student.lastName || '',
      phone: student.phone || '',
      parentPhone: student.parentPhone || '',
      companyName: company.name,
      photo: student.photo || student.photoUrl || ''
    },
    company: { id: company.id, name: company.name },
    groups,
    month,
    stats: {
      attendance: { present, late, excused, absent, total: attendanceTotal, rate: attendanceTotal ? Math.round(((present + late) / attendanceTotal) * 100) : 0 },
      grades: { count: grades.length, average: gradeAverage },
      homework: { total: homework.length, submitted: homeworkSubmitted, pending: Math.max(0, homework.length - homeworkSubmitted) },
      tests: { total: assignments.length, completed: completedAttempts.length, average: testAverage }
    },
    grades: moduleEnabled(company.subscription, 'grades') ? grades.slice(0, 30) : [],
    attendance: moduleEnabled(company.subscription, 'attendance') ? attendance.slice(0, 40) : [],
    homework: moduleEnabled(company.subscription, 'homework')
      ? homework.slice(0, 30).map((entry) => ({
        id: entry.id,
        date: entry.date,
        title: entry.title || '',
        status: entry.status,
        note: entry.note || ''
      }))
      : [],
    achievements: achievements.map((item) => ({
      id: item.id,
      title: item.title,
      description: item.description,
      icon: item.icon,
      coins: item.coins,
      target: item.target,
      current: item.current,
      unit: item.unit,
      progress: item.progress,
      unlocked: item.unlocked,
      awarded: item.awarded
    })),
    payments: {
      month,
      monthly: monthlyPayments,
      history: paymentHistory,
      totalPaid: paymentsEnabled ? studentPayments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0) : 0
    },
    notifications: parentNotifications,
    subscription: {
      educoin: Boolean(company.subscription?.educoin),
      achievements: Boolean(moduleEnabled(company.subscription, 'achievements')),
      payments: paymentsEnabled
    }
  }
}

router.post('/auth', async (req, res, next) => {
  try {
    const db = await readDatabase()
    const verified = telegramInitDataValid(String(req.body?.initData || req.get('x-telegram-init-data') || ''))
    if (!verified) return res.status(401).json({ error: 'Telegram orqali tasdiqlash amalga oshmadi. Botni qayta oching.' })
    const digits = phoneDigits(req.body?.phone || '')
    if (digits.length < 7) return res.status(400).json({ error: 'Telefon raqamni to‘g‘ri kiriting.' })
    let matches = parentMatches(db, digits)
    if (req.body?.studentId) matches = matches.filter((student) => student.id === String(req.body.studentId))
    if (!matches.length) {
      return res.status(404).json({ error: 'Bu telefon raqami bo‘yicha faol o‘quvchi topilmadi. Markazingizga murojaat qiling.' })
    }
    if (matches.length > 1 && !req.body?.studentId) {
      return res.json({
        requiresSelection: true,
        matches: matches.map((student) => {
          const company = db.companies.find((entry) => entry.id === student.companyId)
          const group = (db.groups || []).find((entry) => studentGroupIds(student).includes(entry.id) && !entry.deletedAt)
          return {
            studentId: student.id,
            fullName: studentName(student),
            companyName: company?.name || '',
            groupName: group?.name || ''
          }
        })
      })
    }
    const student = matches[0]
    const company = db.companies.find((entry) => entry.id === student.companyId && !entry.deletedAt)
    const telegramId = String(verified.user.id)
    const linkedParent = String(student.parentTelegramUserId || '')
    const linkedStudent = String(student.telegramUserId || '')
    if (linkedParent && linkedParent !== telegramId && linkedStudent !== telegramId) {
      return res.status(403).json({ error: 'Bu o‘quvchi profili boshqa Telegram akkauntga bog‘langan.' })
    }
    if (!linkedParent && linkedStudent !== telegramId) {
      await mutateDatabase((current) => {
        const target = current.students.find((entry) => entry.id === student.id && !entry.deletedAt)
        if (target && !target.parentTelegramUserId) {
          target.parentTelegramUserId = telegramId
          target.parentLinkedAt = new Date().toISOString()
        }
      })
    }
    res.json({ dashboard: parentDashboard(db, company, student) })
  } catch (error) {
    next(error)
  }
})

function parentError(message, status) {
  const error = new Error(message)
  error.status = status
  return error
}

async function parentAiResolver(req) {
  const db = await readDatabase()
  const verified = telegramInitDataValid(String(req.body?.initData || req.get('x-telegram-init-data') || ''))
  if (!verified) throw parentError('Telegram orqali tasdiqlash amalga oshmadi. Botni qayta oching.', 401)
  const digits = phoneDigits(req.body?.phone || '')
  if (digits.length < 7) throw parentError('Telefon raqamni to‘g‘ri kiriting.', 400)
  let matches = parentMatches(db, digits)
  if (req.body?.studentId) matches = matches.filter((student) => student.id === String(req.body.studentId))
  if (!matches.length) throw parentError('Bu telefon raqami bo‘yicha faol o‘quvchi topilmadi.', 404)
  const student = matches[0]
  const telegramId = String(verified.user.id)
  const linkedParent = String(student.parentTelegramUserId || '')
  const linkedStudent = String(student.telegramUserId || '')
  if (linkedParent && linkedParent !== telegramId && linkedStudent !== telegramId) {
    throw parentError('Bu o‘quvchi profili boshqa Telegram akkauntga bog‘langan.', 403)
  }
  const company = db.companies.find((entry) => entry.id === student.companyId && !entry.deletedAt)
  return {
    role: 'parent',
    actorRole: 'parent',
    identityKey: `parent:${student.id}:${telegramId}`,
    context: buildParentAssistantContext(student, db, company),
    companyId: student.companyId,
    student,
    company,
    db
  }
}

router.post('/ai/chat', aiChatHandler(parentAiResolver))
router.post('/ai/history', aiHistoryHandler(parentAiResolver))
router.post('/ai/history/clear', aiHistoryClearHandler(parentAiResolver))
router.post('/ai/briefing', aiBriefingHandler(parentAiResolver))
router.post('/ai/report', aiReportHandler(parentAiResolver))

export default router
