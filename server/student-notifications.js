import { mutateDatabase, newId, readDatabase } from './db.js'
import { deliverTelegramNotifications } from './telegram.js'
import { calculateMonthReward, previousMonthKey, studentGroupIds, tashkentParts } from './student-coins.js'
import { studentAchievements } from './student-achievements.js'

const WEEKDAY_CODES = { Mon: 'Du', Tue: 'Se', Wed: 'Ch', Thu: 'Pa', Fri: 'Ju', Sat: 'Sh', Sun: 'Ya' }
let schedulerStarted = false
let lastAchievementScanDate = ''
let lastAwardMonth = ''
let lastAchievementAwardMonth = ''

function preferences(student) {
  return {
    homework: true,
    reminders: true,
    lessonSummary: true,
    achievements: true,
    store: true,
    ...(student.notificationPreferences || {})
  }
}

export function queueStudentNotification(db, student, { type, title, text, dedupeKey }) {
  const allowKey = type === 'homework' ? 'homework'
    : type === 'lesson-reminder' ? 'reminders'
      : type === 'lesson-summary' ? 'lessonSummary'
        : type === 'achievement' ? 'achievements'
          : type === 'store' ? 'store'
            : null
  if (allowKey && !preferences(student)[allowKey]) return null
  db.studentNotifications = db.studentNotifications || []
  if (dedupeKey && db.studentNotifications.some((entry) => entry.dedupeKey === dedupeKey)) return null
  const notification = {
    id: newId(),
    companyId: student.companyId,
    studentId: student.id,
    chatId: student.telegramChatId || '',
    type,
    title,
    text,
    dedupeKey: dedupeKey || '',
    status: student.telegramChatId ? 'queued' : 'unlinked',
    createdAt: new Date().toISOString()
  }
  db.studentNotifications.push(notification)
  return notification
}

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
      const students = db.students.filter((student) =>
        student.companyId === company.id && !student.deletedAt && student.status === 'faol'
      )
      for (const student of students) {
        for (const achievement of studentAchievements(db, company, student)) {
          if (!achievement.unlocked) continue
          const identity = `${student.id}:${achievement.id}`
          if (awardedIds.has(identity)) continue
          const key = `${company.id}:${student.id}:${achievement.id}`
          db.studentAchievementAwards.push({
            id: newId(),
            key,
            companyId: company.id,
            studentId: student.id,
            monthKey,
            achievementId: achievement.id,
            title: achievement.title,
            createdAt: new Date().toISOString()
          })
          awardedIds.add(identity)
          queueStudentNotification(db, student, {
            type: 'achievement',
            title: `Oylik yutuq: ${achievement.title}`,
            text: `${monthKey} oyidagi natijalaringiz uchun “${achievement.title}” yutug‘i berildi.`,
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
      if (company.deletedAt || company.status !== 'active' || !company.subscription?.studentPortal) continue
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
            queueStudentNotification(db, student, {
              type: 'lesson-reminder',
              title: 'Dars eslatmasi',
              text: `Bir soatdan keyin ${group.name} darsi boshlanadi (${group.time}).`,
              dedupeKey: `lesson-reminder:${company.id}:${group.id}:${student.id}:${date}`
            })
          }
          if (minute === end) {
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

async function runScheduler() {
  try {
    await awardPreviousMonth()
    await awardMonthlyAchievements()
    await scheduleLessonMessages()
    await deliverTelegramNotifications()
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
