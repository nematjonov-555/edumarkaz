import { addDays } from './utils.js'

export function attendanceRiskAlerts(students, attendance, today) {
  const firstDay = addDays(today, -13)
  const absencesByStudent = new Map()

  for (const record of attendance) {
    if (record.date < firstDay || record.date > today) continue
    for (const entry of record.records || []) {
      if (entry.status !== 'absent') continue
      absencesByStudent.set(entry.studentId, (absencesByStudent.get(entry.studentId) || 0) + 1)
    }
  }

  return students
    .filter((student) => student.status === 'faol' && !student.deletedAt)
    .map((student) => ({
      id: student.id,
      fullName: student.fullName,
      absenceCount: absencesByStudent.get(student.id) || 0
    }))
    .filter((student) => student.absenceCount >= 3)
    .sort((a, b) => b.absenceCount - a.absenceCount || a.fullName.localeCompare(b.fullName))
}

export function retentionRiskAlerts(students, attendance, homeworkChecks, today) {
  const attendanceStart = addDays(today, -13)
  const homeworkStart = addDays(today, -29)
  const absencesByStudent = new Map()
  const missedHomeworkByStudent = new Map()

  for (const record of attendance) {
    if (record.date < attendanceStart || record.date > today) continue
    for (const entry of record.records || []) {
      if (entry.status !== 'absent') continue
      absencesByStudent.set(entry.studentId, (absencesByStudent.get(entry.studentId) || 0) + 1)
    }
  }

  for (const entry of homeworkChecks) {
    if (entry.date < homeworkStart || entry.date > today || entry.status !== 'topshirilmadi') continue
    missedHomeworkByStudent.set(entry.studentId, (missedHomeworkByStudent.get(entry.studentId) || 0) + 1)
  }

  return students
    .filter((student) => student.status === 'faol' && !student.deletedAt)
    .map((student) => {
      const absenceCount = absencesByStudent.get(student.id) || 0
      const missedHomeworkCount = missedHomeworkByStudent.get(student.id) || 0
      const hasDebt = Number(student.balance || 0) > 0
      const reasons = []
      let score = 0

      if (absenceCount >= 3) {
        reasons.push('davomat')
        score += 2
      } else if (absenceCount >= 2) {
        reasons.push('davomat')
        score += 1
      }
      if (missedHomeworkCount >= 2) {
        reasons.push('homework')
        score += 2
      } else if (missedHomeworkCount === 1) {
        reasons.push('homework')
        score += 1
      }
      if (hasDebt) {
        reasons.push('debt')
        score += 1
      }

      return {
        id: student.id,
        fullName: student.fullName,
        absenceCount,
        missedHomeworkCount,
        hasDebt,
        score,
        risk: score >= 3 ? 'high' : 'medium',
        reasons
      }
    })
    .filter((student) => student.score >= 2)
    .sort((a, b) => b.score - a.score || b.absenceCount - a.absenceCount || a.fullName.localeCompare(b.fullName))
}
