import { mutateDatabase, newId, readDatabase } from './db.js'
import { deliverTelegramNotifications } from './telegram.js'
import { calculateMonthReward, previousMonthKey, studentGroupIds, tashkentMonthKey, tashkentParts } from './student-coins.js'
import { studentAchievements } from './student-achievements.js'
import { companyEducoinRules } from './educoin-rules.js'
import { moduleEnabled } from './features.js'
import { notificationPreferences, queueParentNotification, queueParentSmsNotification, queueStudentNotification } from './notification-queue.js'
import { monthlyPaymentInfo } from './student-payment.js'
import { attendanceRiskAlerts } from './student-insights.js'
import { smsReady } from './sms.js'
import { deliverSmsNotifications } from './sms-notifications.js'

export { defaultNotificationPreferences, notificationPreferences, queueStudentNotification } from './notification-queue.js'

const WEEKDAY_CODES = { Mon: 'Du', Tue: 'Se', Wed: 'Ch', Thu: 'Pa', Fri: 'Ju', Sat: 'Sh', Sun: 'Ya' }
let schedulerStarted = false
let lastAchievementScanDate = ''
let lastAwardMonth = ''
let lastAchievementAwardMonth = ''
let lastPaymentSmsScanDate = ''

function groupDatesMatch(group, dayCode) {
  return Array.isArray(group.days) && group.days.includes(dayCode)
}

function parseTimes(value) {
  return [...String(value || '').matchAll(/(?:^|\D)([01]?\d|2[0-3]):([0-5]\d)/g)]
    .map((match) => Number(match[1]) * 60 + Number(match[2]))
}

export function isBirthdayOnDate(birthDate, date = new Date()) {
  const value = String(birthDate || '')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parts = tashkentParts(date)
  return value.slice(5, 7) === parts.month && value.slice(8, 10) === parts.day
}

function studentDisplayName(student) {
  return String(student?.fullName || [student?.firstName, student?.lastName].filter(Boolean).join(' ') || '').trim()
}

function absentStatus(status) {
  return status === 'absent' || status === 'kelmadi'
}

function lessonSummaryText(db, companyId, group, student, date) {
  const attendance = db.attendance.find((entry) =>
    entry.companyId === companyId && entry.groupId === group.id && entry.date === date
  )?.records?.find((entry) => entry.studentId === student.id)
  const grade = db.grades.find((entry) =>
    entry.companyId === companyId && entry.groupId === group.id && entry.date === date && entry.studentId === student.id
  )
  const homework = db.homeworkChecks.find((entry) =>
    entry.companyId === companyId && entry.groupId === group.id && entry.date === date && entry.studentId === student.id
  )
  const parts = [
    `Dars yakunlandi: ${group.name}.`,
    attendance ? `Davomat: ${attendance.status === 'present' ? 'keldi' : attendance.status === 'late' ? 'kechikdi' : attendance.status === 'excused' ? 'sababli' : 'kelmadi'}.` : '',
    grade ? `Baho: ${grade.grade}/10${grade.note ? ` (${grade.note})` : ''}.` : '',
    homework ? `Uyga vazifa: ${homework.status}.` : ''
  ].filter(Boolean)
  return parts.join('\n')
}

async function awardMonthlyAchievements() {
  const parts = tashkentParts()
  if (parts.day !== '01') return
  const monthKey = previousMonthKey()
  if (lastAchievementAwardMonth === monthKey) return
  await mutateDatabase((db) => {
    db.studentAchievementAwards = db.studentAchievementAwards || []
    for (const company of db.companies) {
      if (company.deletedAt || company.status !== 'active' || !company.subscription?.studentPortal) continue
      const awardedIds = new Set(db.studentAchievementAwards
        .filter((entry) => entry.companyId === company.id)
        .map((entry) => `${entry.studentId}:${entry.achievementId}`))
      const rules = companyEducoinRules(company)
      const students = db.students.filter((student) =>
        student.companyId === company.id && !student.deletedAt && student.status === 'faol'
      )
      for (const student of students) {
        for (const achievement of studentAchievements(db, company, student)) {
          if (!achievement.unlocked) continue
          const identity = `${student.id}:${achievement.id}`
          if (awardedIds.has(identity)) continue
          const key = `${company.id}:${student.id}:${achievement.id}`
          const at = new Date().toISOString()
          const coins = Number(rules.achievements[achievement.id] || 0)
          db.studentAchievementAwards.push({
            id: newId(),
            key,
            companyId: company.id,
            studentId: student.id,
            monthKey,
            achievementId: achievement.id,
            title: achievement.title,
            coins,
            createdAt: at
          })
          if (coins > 0 && company.subscription?.educoin) {
            db.studentCoinTransactions = db.studentCoinTransactions || []
            db.studentCoinTransactions.push({
              id: newId(),
              companyId: company.id,
              studentId: student.id,
              amount: coins,
              reason: `“${achievement.title}” yutug‘i uchun`,
              type: 'achievement-award',
              createdAt: at
            })
          }
          awardedIds.add(identity)
          queueStudentNotification(db, student, {
            type: 'achievement',
            title: `Oylik yutuq: ${achievement.title}`,
            text: `${monthKey} oyidagi natijalaringiz uchun “${achievement.title}” yutug‘i berildi.${coins > 0 ? ` +${coins} EduCoin.` : ''}`,
            dedupeKey: `monthly-achievement:${key}`
          })
        }
      }
    }
  })
  lastAchievementAwardMonth = monthKey
}

async function awardPreviousMonth() {
  const parts = tashkentParts()
  if (parts.day !== '01') return
  const monthKey = previousMonthKey()
  if (lastAwardMonth === monthKey) return
  await mutateDatabase((db) => {
    db.studentCoinAwards = db.studentCoinAwards || []
    db.studentCoinTransactions = db.studentCoinTransactions || []
    for (const company of db.companies) {
      if (company.deletedAt || company.status !== 'active' || !company.subscription?.educoin) continue
      const students = db.students.filter((student) =>
        student.companyId === company.id && !student.deletedAt && student.status === 'faol'
      )
      for (const student of students) {
        const key = `${company.id}:${student.id}:${monthKey}`
        if (db.studentCoinAwards.some((award) => award.key === key)) continue
        const { amount } = calculateMonthReward(db, company, student, monthKey)
        const at = new Date().toISOString()
        db.studentCoinAwards.push({ id: newId(), key, companyId: company.id, studentId: student.id, monthKey, amount, createdAt: at })
        if (amount > 0) {
          db.studentCoinTransactions.push({
            id: newId(),
            companyId: company.id,
            studentId: student.id,
            amount,
            reason: `${monthKey} oyi uchun EduCoin mukofoti`,
            type: 'monthly-award',
            createdAt: at
          })
          queueStudentNotification(db, student, {
            type: 'achievement',
            title: 'Oylik EduCoin mukofoti',
            text: `${monthKey} oyidagi natijalaringiz uchun ${amount} EduCoin berildi.`,
            dedupeKey: `monthly-coin:${key}`
          })
        }
      }
    }
  })
  lastAwardMonth = monthKey
}

async function scheduleLessonMessages() {
  const parts = tashkentParts()
  const date = `${parts.year}-${parts.month}-${parts.day}`
  const dayCode = WEEKDAY_CODES[parts.weekday]
  const minute = Number(parts.hour) * 60 + Number(parts.minute)
  const snapshot = await readDatabase()
  const scanAchievements = lastAchievementScanDate !== date
  const dueGroups = snapshot.groups.filter((group) => {
    if (group.deletedAt || group.status !== 'faol' || !groupDatesMatch(group, dayCode)) return false
    const times = parseTimes(group.time)
    if (!times.length) return false
    return minute === times[0] - 60 || minute === (times[1] ?? times[0] + 90)
  })
  if (!scanAchievements && !dueGroups.length) return
  await mutateDatabase((db) => {
    for (const company of db.companies) {
      const studentPortalEnabled = moduleEnabled(company.subscription, 'studentPortal')
      const paymentSmsEnabled = process.env.SMS_PAYMENT_REMINDERS_ENABLED === 'true' &&
        moduleEnabled(company.subscription, 'sms') && smsReady()
      if (company.deletedAt || company.status !== 'active' || (!studentPortalEnabled && !paymentSmsEnabled)) continue
      const groups = dueGroups.filter((group) => group.companyId === company.id)
      const students = db.students.filter((student) =>
        student.companyId === company.id && !student.deletedAt && student.status === 'faol'
      )
      for (const group of groups) {
        const times = parseTimes(group.time)
        if (!times.length) continue
        const start = times[0]
        const end = times[1] ?? start + 90
        const groupStudents = students.filter((student) =>
          student.companyId === company.id && !student.deletedAt && student.status === 'faol' &&
          studentGroupIds(student).includes(group.id)
        )
        for (const student of groupStudents) {
          if (minute === start - 60) {
            if (studentPortalEnabled) {
              queueStudentNotification(db, student, {
                type: 'lesson-reminder',
                title: 'Dars eslatmasi',
                text: `Bir soatdan keyin ${group.name} darsi boshlanadi (${group.time}).`,
                dedupeKey: `lesson-reminder:${company.id}:${group.id}:${student.id}:${date}`
              })
            }
            const payment = monthlyPaymentInfo(db, company.id, student, group, tashkentMonthKey())
            const name = studentDisplayName(student) || 'Farzandingiz'
            if (payment.remaining > 0) {
              const reminder = `Hurmatli ota-ona, ${name} uchun ${payment.month} oyi to‘lovidan ${payment.remaining.toLocaleString('uz-UZ')} so‘m qarz qoldi.`
              if (studentPortalEnabled) {
                queueParentNotification(db, student, {
                  type: 'parent-payment-reminder',
                  title: 'To‘lov eslatmasi',
                  text: `${reminder} ${group.name} darsi bir soatdan keyin boshlanadi (${group.time}).`,
                  dedupeKey: `parent-payment:${company.id}:${group.id}:${student.id}:${date}`
                })
              }
              if (paymentSmsEnabled && payment.status === 'overdue') {
                queueParentSmsNotification(db, student, {
                  text: reminder,
                  dedupeKey: `parent-payment-sms:${company.id}:${student.id}:${payment.month}`
                })
              }
            } else if (studentPortalEnabled) {
              queueParentNotification(db, student, {
                type: 'parent-lesson-reminder',
                title: 'Dars eslatmasi',
                text: `Hurmatli ota-ona, ${name}ning ${group.name} darsi bir soatdan keyin boshlanadi (${group.time}).`,
                dedupeKey: `parent-lesson-reminder:${company.id}:${group.id}:${student.id}:${date}`
              })
            }
          }
          if (studentPortalEnabled && minute === end) {
            queueStudentNotification(db, student, {
              type: 'lesson-summary',
              title: 'Dars yakunlandi',
              text: lessonSummaryText(db, company.id, group, student, date),
              dedupeKey: `lesson-summary:${company.id}:${group.id}:${student.id}:${date}`
            })
          }
        }
      }
    }
  })
  if (scanAchievements) lastAchievementScanDate = date
}

async function scheduleAttendanceAlerts() {
  const parts = tashkentParts()
  const today = `${parts.year}-${parts.month}-${parts.day}`
  const monthKey = `${parts.year}-${parts.month}`
  const snapshot = await readDatabase()
  const companies = new Map((snapshot.companies || [])
    .filter((company) => !company.deletedAt && company.status === 'active')
    .map((company) => [company.id, company]))
  const groups = new Map((snapshot.groups || []).map((group) => [group.id, group]))
  const students = new Map((snapshot.students || []).map((student) => [student.id, student]))
  const existingKeys = new Set((snapshot.parentNotifications || []).map((entry) => entry.dedupeKey).filter(Boolean))
  const absentAlerts = []

  for (const record of snapshot.attendance || []) {
    if (record.date !== today) continue
    const company = companies.get(record.companyId)
    if (!company || !moduleEnabled(company.subscription, 'studentPortal') || !moduleEnabled(company.subscription, 'attendance')) continue
    const group = groups.get(record.groupId)
    if (!group || group.deletedAt) continue
    for (const item of record.records || []) {
      if (!absentStatus(item.status)) continue
      const student = students.get(item.studentId)
      if (!student || student.deletedAt || student.status !== 'faol' || student.companyId !== company.id) continue
      if (!student.parentTelegramChatId && !student.parentTelegramUserId) continue
      const dedupeKey = `attendance-absent:${company.id}:${group.id}:${student.id}:${today}`
      if (existingKeys.has(dedupeKey)) continue
      existingKeys.add(dedupeKey)
      absentAlerts.push({ studentId: student.id, groupName: group.name, date: today, dedupeKey })
    }
  }

  if (absentAlerts.length) {
    await mutateDatabase((db) => {
      for (const alert of absentAlerts) {
        const student = db.students.find((entry) => entry.id === alert.studentId && !entry.deletedAt && entry.status === 'faol')
        if (!student) continue
        const name = studentDisplayName(student) || 'Farzandingiz'
        queueParentNotification(db, student, {
          type: 'parent-attendance-alert',
          title: 'Davomat ogohlantirishi',
          text: `Hurmatli ota-ona, ${name} bugun (${alert.date}) ${alert.groupName} darsiga kelmadi. Iltimos, sababini markaz administratoriga ma’lum qiling.`,
          dedupeKey: alert.dedupeKey
        })
      }
    })
  }

  const riskAlerts = []
  for (const company of companies.values()) {
    if (!moduleEnabled(company.subscription, 'studentPortal') || !moduleEnabled(company.subscription, 'attendance')) continue
    const companyStudents = (snapshot.students || []).filter((student) =>
      student.companyId === company.id && !student.deletedAt && student.status === 'faol'
    )
    const companyAttendance = (snapshot.attendance || []).filter((record) => record.companyId === company.id)
    for (const risk of attendanceRiskAlerts(companyStudents, companyAttendance, today)) {
      const student = students.get(risk.id)
      if (!student || (!student.parentTelegramChatId && !student.parentTelegramUserId)) continue
      const dedupeKey = `attendance-risk:${company.id}:${student.id}:${monthKey}`
      if (existingKeys.has(dedupeKey)) continue
      existingKeys.add(dedupeKey)
      riskAlerts.push({ studentId: student.id, absenceCount: risk.absenceCount, dedupeKey })
    }
  }

  if (riskAlerts.length) {
    await mutateDatabase((db) => {
      for (const alert of riskAlerts) {
        const student = db.students.find((entry) => entry.id === alert.studentId && !entry.deletedAt && entry.status === 'faol')
        if (!student) continue
        const name = studentDisplayName(student) || 'Farzandingiz'
        queueParentNotification(db, student, {
          type: 'parent-attendance-risk',
          title: 'Davomat bo‘yicha ogohlantirish',
          text: `Hurmatli ota-ona, ${name} so‘nggi 14 kunda ${alert.absenceCount} marta darsga kelmadi. Iltimos, davomatni nazorat qiling va markaz bilan bog‘laning.`,
          dedupeKey: alert.dedupeKey
        })
      }
    })
  }
}

async function scheduleBirthdayGreetings() {
  const now = new Date()
  const parts = tashkentParts(now)
  const date = `${parts.year}-${parts.month}-${parts.day}`
  const snapshot = await readDatabase()
  const companies = new Map((snapshot.companies || [])
    .filter((company) => !company.deletedAt && company.status === 'active')
    .map((company) => [company.id, company]))
  const existingKeys = new Set([
    ...(snapshot.parentNotifications || []),
    ...(snapshot.studentNotifications || [])
  ].map((entry) => entry.dedupeKey).filter(Boolean))
  const due = []

  for (const student of snapshot.students || []) {
    if (!student || student.deletedAt || student.status !== 'faol' || !isBirthdayOnDate(student.birthDate, now)) continue
    const company = companies.get(student.companyId)
    if (!company || !moduleEnabled(company.subscription, 'studentPortal')) continue
    const parentKey = `parent-birthday:${company.id}:${student.id}:${date}`
    const studentKey = `student-birthday:${company.id}:${student.id}:${date}`
    const needParent = Boolean(student.parentTelegramChatId || student.parentTelegramUserId) && !existingKeys.has(parentKey)
    const needStudent = Boolean(student.telegramChatId && notificationPreferences(student).reminders) && !existingKeys.has(studentKey)
    if (!needParent && !needStudent) continue
    existingKeys.add(parentKey)
    existingKeys.add(studentKey)
    due.push({ studentId: student.id, parentKey, studentKey, needParent, needStudent })
  }

  if (!due.length) return
  await mutateDatabase((db) => {
    for (const item of due) {
      const student = db.students.find((entry) => entry.id === item.studentId && !entry.deletedAt && entry.status === 'faol')
      if (!student) continue
      const fullName = studentDisplayName(student)
      if (item.needParent) {
        queueParentNotification(db, student, {
          type: 'birthday',
          title: 'Tug‘ilgan kun muborak!',
          text: fullName
            ? `Hurmatli ota-ona, bugun ${fullName}ning tug‘ilgan kuni. Chin dildan tabriklaymiz, sog‘liq, baxt va muvaffaqiyat tilaymiz!`
            : 'Hurmatli ota-ona, bugun farzandingizning tug‘ilgan kuni. Chin dildan tabriklaymiz, sog‘liq, baxt va muvaffaqiyat tilaymiz!',
          dedupeKey: item.parentKey
        })
      }
      if (item.needStudent) {
        queueStudentNotification(db, student, {
          type: 'birthday',
          title: 'Tug‘ilgan kun muborak!',
          text: `Hurmatli ${fullName || 'o‘quvchi'}, tug‘ilgan kuningiz bilan! Sizga sog‘liq, baxt va katta muvaffaqiyatlar tilaymiz.`,
          dedupeKey: item.studentKey
        })
      }
    }
  })
}

async function scheduleOverduePaymentSms() {
  const parts = tashkentParts()
  const date = `${parts.year}-${parts.month}-${parts.day}`
  if (Number(parts.day) <= 15 || lastPaymentSmsScanDate === date ||
      process.env.SMS_PAYMENT_REMINDERS_ENABLED !== 'true' || !smsReady()) return

  const month = tashkentMonthKey()
  await mutateDatabase((db) => {
    for (const company of db.companies) {
      if (company.deletedAt || company.status !== 'active' || !moduleEnabled(company.subscription, 'sms')) continue
      const groups = db.groups.filter((group) =>
        group.companyId === company.id && !group.deletedAt && group.status === 'faol'
      )
      const students = db.students.filter((student) =>
        student.companyId === company.id && !student.deletedAt && student.status === 'faol'
      )
      for (const student of students) {
        for (const group of groups) {
          if (!studentGroupIds(student).includes(group.id)) continue
          const payment = monthlyPaymentInfo(db, company.id, student, group, month)
          if (payment.status !== 'overdue' || payment.remaining <= 0) continue
          const name = student.fullName || [student.firstName, student.lastName].filter(Boolean).join(' ') || 'Farzandingiz'
          queueParentSmsNotification(db, student, {
            text: `Hurmatli ota-ona, ${name} uchun ${payment.month} oyi to‘lovidan ${payment.remaining.toLocaleString('uz-UZ')} so‘m qarz qoldi.`,
            dedupeKey: `parent-payment-sms:${company.id}:${student.id}:${payment.month}`
          })
        }
      }
    }
  })
  lastPaymentSmsScanDate = date
}

async function runScheduler() {
  try {
    await awardPreviousMonth()
    await awardMonthlyAchievements()
    await scheduleLessonMessages()
    await scheduleAttendanceAlerts()
    await scheduleBirthdayGreetings()
    await scheduleOverduePaymentSms()
    await deliverTelegramNotifications()
    await deliverSmsNotifications()
  } catch (error) {
    console.error('[Student scheduler] Xatolik:', error)
  }
}

export function startStudentScheduler() {
  if (schedulerStarted) return
  schedulerStarted = true
  void runScheduler()
  const timer = setInterval(runScheduler, 60_000)
  timer.unref?.()
}
