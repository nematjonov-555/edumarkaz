import { mutateDatabase, newId, readDatabase } from './db.js'
import { deliverTelegramNotifications } from './telegram.js'

const WEEKDAY_CODES = { Mon: 'Du', Tue: 'Se', Wed: 'Ch', Thu: 'Pa', Fri: 'Ju', Sat: 'Sh', Sun: 'Ya' }
let schedulerStarted = false
let lastAchievementScanDate = ''
let lastAwardMonth = ''

function tashkentParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Tashkent',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hourCycle: 'h23'
  }).formatToParts(date)
  return Object.fromEntries(parts.map(({ type, value }) => [type, value]))
}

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

function queueAchievements(db, company, student) {
  const groupIds = Array.isArray(student.groupIds) ? student.groupIds : [student.groupId]
  const presentCount = db.attendance.reduce((count, entry) =>
    count + (entry.companyId === company.id && groupIds.includes(entry.groupId)
      ? (entry.records || []).filter((record) => record.studentId === student.id && record.status === 'present').length
      : 0), 0)
  const hasHighGrade = db.grades.some((entry) =>
    entry.companyId === company.id && entry.studentId === student.id && Number(entry.grade) >= 9
  )
  const completedHomework = db.homeworkChecks.filter((entry) =>
    entry.companyId === company.id && entry.studentId === student.id && entry.status === 'topshirildi'
  ).length
  if (presentCount >= 10) {
    queueStudentNotification(db, student, {
      type: 'achievement',
      title: 'Yangi yutuq: Muntazam qatnashuvchi',
      text: '10 ta darsda qatnashib, yangi nishonga ega bo‘ldingiz.',
      dedupeKey: `achievement:${company.id}:${student.id}:attendance-10`
    })
  }
  if (hasHighGrade) {
    queueStudentNotification(db, student, {
      type: 'achievement',
      title: 'Yangi yutuq: A’lochi',
      text: '9 yoki undan yuqori baho olib, yangi nishonga ega bo‘ldingiz.',
      dedupeKey: `achievement:${company.id}:${student.id}:grade-9`
    })
  }
  if (completedHomework >= 5) {
    queueStudentNotification(db, student, {
      type: 'achievement',
      title: 'Yangi yutuq: Vazifalar ustasi',
      text: '5 ta uyga vazifani bajarib, yangi nishonga ega bo‘ldingiz.',
      dedupeKey: `achievement:${company.id}:${student.id}:homework-5`
    })
  }
}

async function awardPreviousMonth() {
  const parts = tashkentParts()
  if (parts.day !== '01') return
  const year = Number(parts.year)
  const monthNumber = Number(parts.month)
  const previous = new Date(Date.UTC(year, monthNumber - 2, 1))
  const monthKey = previous.toISOString().slice(0, 7)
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
        const groupIds = Array.isArray(student.groupIds) ? student.groupIds : [student.groupId]
        const grades = db.grades.filter((entry) =>
          entry.companyId === company.id && entry.studentId === student.id && String(entry.date).startsWith(monthKey)
        )
        const homework = db.homeworkChecks.filter((entry) =>
          entry.companyId === company.id && entry.studentId === student.id &&
          String(entry.date).startsWith(monthKey) && entry.status === 'topshirildi'
        )
        const attendance = db.attendance.flatMap((entry) => {
          if (entry.companyId !== company.id || !groupIds.includes(entry.groupId) || !String(entry.date).startsWith(monthKey)) return []
          return (entry.records || []).filter((record) =>
            record.studentId === student.id && ['present', 'late'].includes(record.status)
          )
        })
        let rankingBonus = 0
        for (const groupId of groupIds.filter(Boolean)) {
          const ranked = students
            .filter((entry) => (Array.isArray(entry.groupIds) ? entry.groupIds : [entry.groupId]).includes(groupId))
            .map((entry) => {
              const groupGrades = db.grades.filter((grade) =>
                grade.companyId === company.id && grade.groupId === groupId &&
                grade.studentId === entry.id && String(grade.date).startsWith(monthKey)
              )
              return {
                id: entry.id,
                average: groupGrades.length ? groupGrades.reduce((sum, grade) => sum + Number(grade.grade || 0), 0) / groupGrades.length : null
              }
            })
            .filter((entry) => entry.average !== null)
            .sort((a, b) => b.average - a.average)
          const position = ranked.findIndex((entry) => entry.id === student.id)
          if (position >= 0) rankingBonus += position === 0 ? 5 : position === 1 ? 3 : position === 2 ? 1 : 0
        }
        const amount = grades.length + homework.length + attendance.length + rankingBonus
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
      if (scanAchievements) students.forEach((student) => queueAchievements(db, company, student))
      for (const group of groups) {
        const times = parseTimes(group.time)
        if (!times.length) continue
        const start = times[0]
        const end = times[1] ?? start + 90
        const groupStudents = students.filter((student) =>
          student.companyId === company.id && !student.deletedAt && student.status === 'faol' &&
          (Array.isArray(student.groupIds) ? student.groupIds : [student.groupId]).includes(group.id)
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
