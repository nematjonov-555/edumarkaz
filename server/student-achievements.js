import { studentGroupIds, tashkentMonthKey } from './student-coins.js'

const ACHIEVEMENTS = [
  { id: 'first-grade', title: 'Birinchi qadam', description: 'Birinchi bahoingizni oling.', icon: 'star', metric: 'grades', target: 1, unit: 'ta baho' },
  { id: 'grades-10', title: 'Baholar ustasi', description: 'Jami 10 ta baho to‘plang.', icon: 'star', metric: 'grades', target: 10, unit: 'ta baho' },
  { id: 'grades-25', title: 'Bilim kolleksiyasi', description: 'Jami 25 ta baho to‘plang.', icon: 'star', metric: 'grades', target: 25, unit: 'ta baho' },
  { id: 'perfect-1', title: 'Mukammal natija', description: 'Birinchi marta 10 baho oling.', icon: 'award', metric: 'perfect', target: 1, unit: 'ta baho' },
  { id: 'perfect-5', title: 'A’lolar klubi', description: '5 ta 10 bahoga ega bo‘ling.', icon: 'award', metric: 'perfect', target: 5, unit: 'ta baho' },
  { id: 'grade-9', title: 'A’lochi', description: '9 yoki undan yuqori baho oling.', icon: 'star', metric: 'high', target: 1, unit: 'ta baho' },
  { id: 'average-9', title: 'Doimiy yuqori baho', description: 'O‘rtacha bahoingizni 9 ga yetkazing.', icon: 'star', metric: 'average', target: 9, unit: 'ball' },
  { id: 'attendance-1', title: 'Birinchi dars', description: 'Darsga qatnashing.', icon: 'calendar', metric: 'attendance', target: 1, unit: 'ta dars' },
  { id: 'attendance-10', title: 'Muntazam qatnashuvchi', description: '10 ta darsga qatnashing.', icon: 'calendar', metric: 'attendance', target: 10, unit: 'ta dars' },
  { id: 'attendance-25', title: 'Darslarga sodiq', description: '25 ta darsga qatnashing.', icon: 'calendar', metric: 'attendance', target: 25, unit: 'ta dars' },
  { id: 'attendance-50', title: 'Davomat chempioni', description: '50 ta darsga qatnashing.', icon: 'calendar', metric: 'attendance', target: 50, unit: 'ta dars' },
  { id: 'homework-1', title: 'Birinchi vazifa', description: 'Birinchi uyga vazifangizni topshiring.', icon: 'book', metric: 'homework', target: 1, unit: 'ta vazifa' },
  { id: 'homework-5', title: 'Vazifalar ustasi', description: '5 ta uyga vazifani topshiring.', icon: 'book', metric: 'homework', target: 5, unit: 'ta vazifa' },
  { id: 'homework-15', title: 'Vazifa qahramoni', description: '15 ta uyga vazifani topshiring.', icon: 'book', metric: 'homework', target: 15, unit: 'ta vazifa' },
  { id: 'rank-1', title: 'Guruh yetakchisi', description: 'Oy yakunida guruhda 1-o‘rin oling.', icon: 'award', metric: 'rankFirst', target: 1, unit: 'marta' },
  { id: 'rank-top3', title: 'Kuchli uchlik', description: 'Oy yakunida top-3 ga kiring.', icon: 'award', metric: 'rankTop3', target: 1, unit: 'marta' },
  { id: 'coins-10', title: 'EduCoin yig‘uvchi', description: 'Jami 10 ta EduCoin ishlab oling.', icon: 'coin', metric: 'coins', target: 10, unit: 'coin' },
  { id: 'coins-50', title: 'EduCoin boyligi', description: 'Jami 50 ta EduCoin ishlab oling.', icon: 'coin', metric: 'coins', target: 50, unit: 'coin' },
  { id: 'purchase-1', title: 'Do‘kon mehmoni', description: 'Do‘kondan birinchi xaridingizni qiling.', icon: 'coin', metric: 'purchases', target: 1, unit: 'ta xarid' },
  { id: 'streak-5', title: 'Beshtalik seriya', description: '5 kun ketma-ket darsga qatnashing.', icon: 'calendar', metric: 'streak', target: 5, unit: 'kun' },
  { id: 'awards-3', title: 'Oylik mukofotlar', description: '3 oy ketma-ket EduCoin mukofoti oling.', icon: 'coin', metric: 'awards', target: 3, unit: 'oy' }
]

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
          average: grades.length ? grades.reduce((sum, grade) => sum + Number(grade.grade || 0), 0) / grades.length : null
        }
      })
      .filter((entry) => entry.average !== null)
      .sort((a, b) => b.average - a.average)
    const position = ranked.findIndex((entry) => entry.id === student.id)
    if (position >= 0 && (!best || position + 1 < best)) best = position + 1
  }
  return best
}

export function studentMetrics(db, company, student) {
  const monthKey = tashkentMonthKey()
  const grades = (db.grades || []).filter((entry) =>
    entry.companyId === company.id && entry.studentId === student.id
  )
  const homework = (db.homeworkChecks || []).filter((entry) =>
    entry.companyId === company.id && entry.studentId === student.id && entry.status === 'topshirildi'
  )
  const groupIds = studentGroupIds(student)
  const presentDates = [...new Set((db.attendance || []).flatMap((entry) => {
    if (entry.companyId !== company.id || !groupIds.includes(entry.groupId)) return []
    return (entry.records || [])
      .filter((record) => record.studentId === student.id && record.status === 'present')
      .map((record) => entry.date)
  }))].sort()
  let streak = 0
  let previousDate = ''
  for (let index = presentDates.length - 1; index >= 0; index -= 1) {
    const date = presentDates[index]
    if (previousDate && (new Date(previousDate) - new Date(date)) / 86_400_000 !== 1) break
    streak += 1
    previousDate = date
  }
  const transactions = (db.studentCoinTransactions || []).filter((entry) =>
    entry.companyId === company.id && entry.studentId === student.id
  )
  const rank = bestRank(db, company, student, monthKey)
  const average = grades.length
    ? grades.reduce((sum, entry) => sum + Number(entry.grade || 0), 0) / grades.length
    : 0
  return {
    grades: grades.length,
    perfect: grades.filter((entry) => Number(entry.grade) === 10).length,
    high: grades.filter((entry) => Number(entry.grade) >= 9).length,
    average: Math.round(average * 10) / 10,
    attendance: presentDates.length,
    homework: homework.length,
    rankFirst: rank === 1 ? 1 : 0,
    rankTop3: rank > 0 && rank <= 3 ? 1 : 0,
    coins: transactions.reduce((sum, entry) => sum + Math.max(0, Number(entry.amount || 0)), 0),
    purchases: (db.studentPurchases || []).filter((entry) =>
      entry.companyId === company.id && entry.studentId === student.id
    ).length,
    awards: (db.studentCoinAwards || []).filter((entry) =>
      entry.companyId === company.id && entry.studentId === student.id
    ).length,
    streak
  }
}

export function studentAchievements(db, company, student, awardedIds = new Set()) {
  const metrics = studentMetrics(db, company, student)
  return ACHIEVEMENTS.map((achievement) => {
    const raw = metrics[achievement.metric] || 0
    const current = Math.min(Math.round(raw * 10) / 10, achievement.target)
    const remaining = Math.max(0, Math.round((achievement.target - current) * 10) / 10)
    const unlocked = remaining === 0
    return {
      ...achievement,
      current,
      remaining,
      unlocked,
      awarded: awardedIds.has(achievement.id),
      progress: Math.round((current / achievement.target) * 100)
    }
  })
}
