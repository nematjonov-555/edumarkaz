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
