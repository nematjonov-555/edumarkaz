import { mutateDatabase, newId, readDatabase } from './db.js'
import { deliverTelegramNotifications } from './telegram.js'
import { calculateMonthReward, previousMonthKey, studentGroupIds, tashkentMonthKey, tashkentParts } from './student-coins.js'
import { studentAchievements } from './student-achievements.js'
import { companyEducoinRules } from './educoin-rules.js'
import { moduleEnabled } from './features.js'
import { notificationPreferences, queueParentNotification, queueParentSmsNotification, queueStudentNotification } from './notification-queue.js'
import { monthlyPaymentInfo } from './student-payment.js'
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
      const studentPortalEnabled = Boolean(company.subscription?.studentPortal)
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
            if (payment.remaining > 0) {
              const name = student.fullName || [student.firstName, student.lastName].filter(Boolean).join(' ') || 'Farzandingiz'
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
