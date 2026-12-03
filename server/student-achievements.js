import { previousMonthKey, studentGroupIds, tashkentMonthKey } from './student-coins.js'
import { companyEducoinRules } from './educoin-rules.js'
import { todayISO } from './utils.js'

const WEEKDAY_CODES = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh']

const ACHIEVEMENTS = [
  { id: 'attendance-perfect', title: 'Mukammal davomat', description: 'Oy davomida barcha darslarda qatnashing.', icon: 'calendar', metric: 'attendancePerfect', target: 6, unit: 'ta dars' },
  { id: 'excellent', title: "A'lochi", description: 'Oy davomida barcha baholar 9 va undan yuqori bo‘lsin.', icon: 'star', metric: 'high', target: 4, unit: 'ta baho' },
  { id: 'perfect', title: 'Mukammal', description: 'Oy davomida barcha baholar 10 bo‘lsin.', icon: 'award', metric: 'perfect', target: 3, unit: 'ta baho' },
  { id: 'attendance-streak', title: 'Feniks', description: '10 ta darsga ketma-ket qatnashing.', icon: 'flame', metric: 'streak', target: 10, unit: 'ta dars' },
  { id: 'ten-streak', title: '10 lar seriyasi', description: 'Ketma-ket 10 ta “10” baho oling.', icon: 'zap', metric: 'tenStreak', target: 10, unit: 'ta baho' },
  { id: 'group-champion', title: 'Guruh chempioni', description: 'Oylik reytingda 1-o‘rinni egallang.', icon: 'trophy', metric: 'rankFirst', target: 1, unit: 'marta' },
  { id: 'most-growth', title: 'Eng ko‘p o‘sgan', description: 'O‘tgan oyga nisbatan o‘rtacha bahoni kamida 1 ballga yaxshilang.', icon: 'trending', metric: 'growth', target: 1, unit: 'ball' },
  { id: 'top3-streak', title: 'Zafar yo‘li', description: 'Ketma-ket 3 oy guruh reytingida kuchli uchlikdan joy oling.', icon: 'medal', metric: 'top3Streak', target: 3, unit: 'oy' },
  { id: 'rank-first-streak', title: 'Taxt vorisi', description: 'Ketma-ket 3 oy guruh reytingida 1-o‘rinni egallang.', icon: 'crown', metric: 'firstStreak', target: 3, unit: 'oy' },
  { id: 'iron-discipline', title: 'Temir iroda', description: '25 ta darsga ketma-ket qatnashing.', icon: 'shield', metric: 'streak', target: 25, unit: 'ta dars' },
  { id: 'knowledge-master', title: 'Bilim donishmandi', description: 'Bir oy ichida 30 ta 9 yoki undan yuqori baho oling.', icon: 'target', metric: 'high', target: 30, unit: 'ta baho' },
  { id: 'homework-hero', title: 'Vazifa qahramoni', description: 'Bir oy ichida kamida 10 ta uy vazifasini topshiring.', icon: 'gem', metric: 'homeworkPerfect', target: 10, unit: 'ta vazifa' },
  { id: 'perfect-marathon', title: 'Mukammallik marafoni', description: 'Bir oy ichida 20 ta “10” baho oling.', icon: 'sparkles', metric: 'perfect', target: 20, unit: 'ta baho' },
  { id: 'growth-master', title: 'Yuksalish ustasi', description: 'O‘tgan oyga nisbatan o‘rtacha bahoni 2 ballga yaxshilang.', icon: 'rocket', metric: 'growth', target: 2, unit: 'ball' },
  { id: 'top3-club', title: 'Sof top-3', description: 'Oylik reytingda kuchli uchlikka kiring.', icon: 'award', metric: 'rankTop3', target: 1, unit: 'marta' }
]

function monthAverage(grades) {
  if (!grades.length) return 0
  return grades.reduce((sum, entry) => sum + Number(entry.grade || 0), 0) / grades.length
}

function bestRank(db, company, student, monthKey) {
  const groupIds = studentGroupIds(student)
  const students = (db.students || []).filter((entry) =>
    entry.companyId === company.id && !entry.deletedAt && entry.status === 'faol'
  )
  let best = 0
  for (const groupId of groupIds) {
    const ranked = students
      .filter((entry) => studentGroupIds(entry).includes(groupId))
      .map((entry) => {
        const grades = (db.grades || []).filter((grade) =>
          grade.companyId === company.id && grade.groupId === groupId &&
          grade.studentId === entry.id && String(grade.date).startsWith(monthKey)
        )
        return {
          id: entry.id,
          average: grades.length ? monthAverage(grades) : null
        }
      })
      .filter((entry) => entry.average !== null)
      .sort((a, b) => b.average - a.average)
    const position = ranked.findIndex((entry) => entry.id === student.id)
    if (position >= 0 && (!best || position + 1 < best)) best = position + 1
  }
  return best
}

function shiftMonth(monthKey, offset) {
  const [year, month] = monthKey.split('-').map(Number)
  const value = new Date(Date.UTC(year, month - 1 + offset, 1))
  return value.toISOString().slice(0, 7)
}

function rankStreak(db, company, student, predicate, length = 3) {
  const currentMonth = tashkentMonthKey()
  let streak = 0
  for (let offset = 1; offset <= length; offset += 1) {
    const rank = bestRank(db, company, student, shiftMonth(currentMonth, -offset))
    if (rank > 0 && predicate(rank)) streak += 1
    else break
  }
  return streak
}

function scheduledLessonDates(db, company, student, monthKey) {
  const groupIds = studentGroupIds(student)
  const groups = (db.groups || []).filter((group) =>
    group.companyId === company.id && !group.deletedAt && groupIds.includes(group.id)
  )
  const days = new Set(groups.flatMap((group) => group.days || []))
  if (!days.size) return []
  const [year, month] = monthKey.split('-').map(Number)
  const dayCount = new Date(year, month, 0).getDate()
  const today = todayISO()
  const dates = []
  for (let day = 1; day <= dayCount; day += 1) {
    const value = new Date(year, month - 1, day)
    const code = WEEKDAY_CODES[value.getDay()]
    const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    if (days.has(code) && date.startsWith(monthKey) && date <= today) dates.push(date)
  }
  return dates
}

function longestTenStreak(grades) {
  let best = 0
  let current = 0
  for (const grade of grades) {
    if (Number(grade.grade) === 10) {
      current += 1
      best = Math.max(best, current)
    } else {
      current = 0
    }
  }
  return best
}

function attendanceStreak(attendanceRecords) {
  const byDate = new Map()
  for (const entry of attendanceRecords) {
    const attended = ['present', 'late'].includes(entry.status)
    byDate.set(entry.date, Boolean(byDate.get(entry.date)) || attended)
  }
  const ordered = [...byDate.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  let streak = 0
  for (let index = ordered.length - 1; index >= 0; index -= 1) {
    if (!ordered[index][1]) break
    streak += 1
  }
  return streak
}

export function studentMetrics(db, company, student) {
  const monthKey = tashkentMonthKey()
  const previousKey = previousMonthKey()
  const groupIds = studentGroupIds(student)
  const gradesAll = (db.grades || [])
    .filter((entry) => entry.companyId === company.id && entry.studentId === student.id)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.createdAt || '').localeCompare(String(b.createdAt || '')))
  const monthGrades = gradesAll.filter((entry) => String(entry.date).startsWith(monthKey))
  const previousGrades = gradesAll.filter((entry) => String(entry.date).startsWith(previousKey))
  const attendanceRecords = (db.attendance || []).flatMap((entry) => {
    if (entry.companyId !== company.id || !groupIds.includes(entry.groupId)) return []
    return (entry.records || [])
      .filter((record) => record.studentId === student.id)
      .map((record) => ({ date: entry.date, status: record.status }))
  })
  const attendedDates = new Set(attendanceRecords
    .filter((entry) => ['present', 'late'].includes(entry.status))
    .map((entry) => entry.date))
  const scheduled = scheduledLessonDates(db, company, student, monthKey)
  const attendancePerfectTarget = scheduled.length || [...attendedDates].filter((date) => date.startsWith(monthKey)).length || 1
  const attendancePerfectCurrent = scheduled.length
    ? scheduled.filter((date) => attendedDates.has(date)).length
    : [...attendedDates].filter((date) => date.startsWith(monthKey)).length
  const currentAverage = monthAverage(monthGrades)
  const previousAverage = monthAverage(previousGrades)
  const growth = previousGrades.length ? Math.max(0, currentAverage - previousAverage) : 0
  const rank = bestRank(db, company, student, monthKey)
  const homeworkPerfect = (db.homeworkChecks || []).filter((entry) =>
    entry.companyId === company.id && entry.studentId === student.id &&
    String(entry.date).startsWith(monthKey) && entry.status === 'topshirildi'
  ).length
  return {
    attendancePerfect: attendancePerfectCurrent,
    attendancePerfectTarget,
    high: monthGrades.filter((entry) => Number(entry.grade) >= 9).length,
    perfect: monthGrades.filter((entry) => Number(entry.grade) === 10).length,
    streak: attendanceStreak(attendanceRecords),
    tenStreak: longestTenStreak(gradesAll),
    rankFirst: rank === 1 ? 1 : 0,
    rankTop3: rank > 0 && rank <= 3 ? 1 : 0,
    top3Streak: rankStreak(db, company, student, (position) => position <= 3),
    firstStreak: rankStreak(db, company, student, (position) => position === 1),
    homeworkPerfect,
    growth: Math.round(growth * 10) / 10
  }
}

export function studentAchievements(db, company, student, awardedIds = new Set()) {
  const metrics = studentMetrics(db, company, student)
  const rules = companyEducoinRules(company)
  return ACHIEVEMENTS.map((achievement) => {
    const target = achievement.metric === 'attendancePerfect'
      ? Math.max(1, metrics.attendancePerfectTarget)
      : achievement.target
    const raw = metrics[achievement.metric] || 0
    const current = Math.min(Math.round(raw * 10) / 10, target)
    const remaining = Math.max(0, Math.round((target - current) * 10) / 10)
    const unlocked = remaining === 0
    return {
      ...achievement,
      coins: rules.achievements[achievement.id] ?? 0,
      target,
      current,
      remaining,
      unlocked,
      awarded: awardedIds.has(achievement.id),
      progress: Math.round((current / target) * 100)
    }
  })
}
