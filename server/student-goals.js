import { moduleEnabled } from './features.js'
import { studentGroupIds, tashkentParts } from './student-coins.js'
import { getStudentTests } from './test-service.js'

const WEEKDAY_CODES = { Mon: 'Du', Tue: 'Se', Wed: 'Ch', Thu: 'Pa', Fri: 'Ju', Sat: 'Sh', Sun: 'Ya' }

function dateKeyFromDate(date) {
  const parts = tashkentParts(date)
  return `${parts.year}-${parts.month}-${parts.day}`
}

function todayInfo() {
  const now = new Date()
  const parts = tashkentParts(now)
  return {
    now,
    today: `${parts.year}-${parts.month}-${parts.day}`,
    dayCode: WEEKDAY_CODES[parts.weekday] || ''
  }
}

export function studentDailyGoals(db, company, student, rawGroups, tests = null) {
  const { now, today, dayCode } = todayInfo()
  const groupIds = studentGroupIds(student)
  const todayGroups = rawGroups.filter((group) => (group.days || []).includes(dayCode))

  const attendanceRecords = (db.attendance || [])
    .filter((entry) => entry.companyId === company.id && entry.date === today && todayGroups.some((group) => group.id === entry.groupId))
    .flatMap((entry) => (entry.records || []).filter((record) => record.studentId === student.id))
  const attendanceApplicable = todayGroups.length > 0
  const attendanceDone = attendanceRecords.some((record) => ['present', 'late'].includes(record.status))

  const todayHomework = (db.homeworkChecks || []).filter((entry) =>
    entry.companyId === company.id && entry.studentId === student.id && entry.date === today && groupIds.includes(entry.groupId)
  )
  const homeworkApplicable = moduleEnabled(company.subscription, 'homework') && todayHomework.length > 0
  const homeworkDone = todayHomework.some((entry) => entry.status === 'topshirildi' || Boolean(entry.submittedAt))

  const studentTests = tests || getStudentTests(db, student)
  const nowMs = now.getTime()
  const submittedToday = (db.testAttempts || []).some((attempt) =>
    attempt.companyId === company.id && attempt.studentId === student.id && attempt.submittedAt &&
    dateKeyFromDate(new Date(attempt.submittedAt)) === today
  )
  const availableTests = studentTests.filter((test) => {
    const startMs = new Date(test.startsAt).getTime()
    const endMs = new Date(test.endsAt).getTime()
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < nowMs) return false
    if (test.attempts?.some((attempt) => attempt.status === 'active')) return true
    if (test.canRetry) return true
    const finished = test.attempts?.some((attempt) => attempt.status === 'submitted' || attempt.status === 'disqualified')
    return startMs <= nowMs && !finished
  })
  const testApplicable = submittedToday || availableTests.length > 0
  const testDone = submittedToday

  return [
    {
      id: 'attendance',
      label: 'Darsga qatnashish',
      done: attendanceApplicable && attendanceDone,
      applicable: attendanceApplicable,
      detail: !attendanceApplicable
        ? 'Bugun dars kuni emas'
        : attendanceDone
          ? 'Davomat qayd etildi'
          : attendanceRecords.length
            ? 'Kelmadi deb belgilangan'
            : 'Davomat hali belgilanmagan'
    },
    {
      id: 'homework',
      label: 'Uyga vazifani topshirish',
      done: homeworkApplicable && homeworkDone,
      applicable: homeworkApplicable,
      detail: !homeworkApplicable
        ? 'Bugun vazifa yo‘q'
        : homeworkDone
          ? 'Vazifa topshirildi'
          : 'Vazifa kutilmoqda'
    },
    {
      id: 'test',
      label: 'Test topshirish',
      done: testDone,
      applicable: testApplicable,
      detail: testDone
        ? 'Bugun test topshirildi'
        : availableTests.length
          ? `${availableTests.length} ta test mavjud`
          : 'Bugun test yo‘q'
    }
  ]
}

export function studentReminders(db, company, student, rawGroups) {
  const { now, today, dayCode } = todayInfo()
  const groupIds = studentGroupIds(student)
  const items = []

  for (const group of rawGroups) {
    if (!(group.days || []).includes(dayCode)) continue
    items.push({
      id: `lesson:${group.id}`,
      type: 'lesson',
      title: `Bugun dars: ${group.name}`,
      text: `${group.time || 'Vaqt belgilanmagan'}${group.room ? ` · ${group.room}-xona` : ''}`,
      groupId: group.id,
      time: group.time || ''
    })
  }

  const nowMs = now.getTime()
  const nextDayMs = nowMs + 24 * 60 * 60 * 1000
  for (const test of getStudentTests(db, student)) {
    const startMs = new Date(test.startsAt).getTime()
    if (Number.isNaN(startMs) || startMs <= nowMs || startMs > nextDayMs) continue
    items.push({
      id: `test:${test.id}`,
      type: 'test',
      title: `Test: ${test.title}`,
      text: `${test.questionCount} savol · ${test.durationMinutes} daqiqa`,
      startsAt: test.startsAt,
      testId: test.id
    })
  }

  if (moduleEnabled(company.subscription, 'homework')) {
    const groupName = new Map(rawGroups.map((group) => [group.id, group.name]))
    const pending = (db.homeworkChecks || [])
      .filter((entry) =>
        entry.companyId === company.id && entry.studentId === student.id && groupIds.includes(entry.groupId) &&
        String(entry.date || '') <= today && !['topshirildi', 'yuborildi'].includes(entry.status)
      )
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
      .slice(0, 3)
    for (const entry of pending) {
      items.push({
        id: `homework:${entry.id}`,
        type: 'homework',
        title: `Uyga vazifa: ${entry.title || 'Vazifa'}`,
        text: `${entry.date}${groupName.get(entry.groupId) ? ` · ${groupName.get(entry.groupId)}` : ''}`,
        date: entry.date,
        homeworkId: entry.id
      })
    }
  }

  return items.slice(0, 5)
}
