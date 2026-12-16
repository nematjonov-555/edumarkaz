import { companyEducoinRules } from './educoin-rules.js'

export function tashkentParts(date = new Date()) {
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

export function tashkentMonthKey(date = new Date()) {
  const parts = tashkentParts(date)
  return `${parts.year}-${parts.month}`
}

export function previousMonthKey(date = new Date()) {
  const parts = tashkentParts(date)
  const previous = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 2, 1))
  return previous.toISOString().slice(0, 7)
}

export function studentGroupIds(student) {
  return (Array.isArray(student.groupIds) ? student.groupIds : [student.groupId]).filter(Boolean)
}

export function calculateMonthReward(db, company, student, monthKey) {
  const rules = companyEducoinRules(company)
  const students = (db.students || []).filter((entry) =>
    entry.companyId === company.id && !entry.deletedAt && entry.status === 'faol'
  )
  const groupIds = studentGroupIds(student)
  const grades = (db.grades || []).filter((entry) =>
    entry.companyId === company.id && entry.studentId === student.id && String(entry.date).startsWith(monthKey)
  )
  const homework = (db.homeworkChecks || []).filter((entry) =>
    entry.companyId === company.id && entry.studentId === student.id &&
    String(entry.date).startsWith(monthKey) && entry.status === 'topshirildi'
  )
  const attendance = (db.attendance || []).flatMap((entry) => {
    if (entry.companyId !== company.id || !groupIds.includes(entry.groupId) || !String(entry.date).startsWith(monthKey)) return []
    return (entry.records || []).filter((record) =>
      record.studentId === student.id && ['present', 'late'].includes(record.status)
    )
  })
  let ranking = 0
  for (const groupId of groupIds) {
    const ranked = students
      .filter((entry) => studentGroupIds(entry).includes(groupId))
      .map((entry) => {
        const groupGrades = (db.grades || []).filter((grade) =>
          grade.companyId === company.id && grade.groupId === groupId &&
          grade.studentId === entry.id && String(grade.date).startsWith(monthKey)
        )
        return {
          id: entry.id,
          average: groupGrades.length
            ? groupGrades.reduce((sum, grade) => sum + Number(grade.grade || 0), 0) / groupGrades.length
            : null
        }
      })
      .filter((entry) => entry.average !== null)
      .sort((a, b) => b.average - a.average)
    const position = ranked.findIndex((entry) => entry.id === student.id)
    if (position >= 0) ranking += position === 0 ? rules.rankFirst : position === 1 ? rules.rankSecond : position === 2 ? rules.rankThird : 0
  }
  const topGrades = grades.filter((entry) => Number(entry.grade) >= 9)
  const breakdown = {
    grades: topGrades.length * rules.grade,
    homework: homework.length * rules.homework,
    attendance: attendance.length * rules.attendance,
    ranking
  }
  return {
    monthKey,
    ...breakdown,
    rules,
    amount: breakdown.grades + breakdown.homework + breakdown.attendance + breakdown.ranking
  }
}
