function isInMonth(date, month) {
  return String(date || '').slice(0, 7) === month
}

export function studentHistoryForMonth(db, companyId, studentId, month) {
  const attendance = (db.attendance || [])
    .filter((entry) => entry.companyId === companyId && isInMonth(entry.date, month))
    .flatMap((entry) => (entry.records || [])
      .filter((record) => record.studentId === studentId)
      .map((record) => ({ date: entry.date, groupId: entry.groupId, status: record.status })))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))

  const grades = (db.grades || [])
    .filter((entry) => entry.companyId === companyId && entry.studentId === studentId && isInMonth(entry.date, month))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))

  const homework = (db.homeworkChecks || [])
    .filter((entry) => entry.companyId === companyId && entry.studentId === studentId && isInMonth(entry.date, month))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .map((entry) => ({
      id: entry.id,
      groupId: entry.groupId,
      date: entry.date,
      title: entry.title || '',
      status: entry.status,
      note: entry.note || '',
      imageFile: entry.imageFile || '',
      ...(entry.submissionFile ? { submissionFile: entry.submissionFile } : {}),
      ...(entry.submissionNote ? { submissionNote: entry.submissionNote } : {}),
      ...(entry.submittedAt ? { submittedAt: entry.submittedAt } : {}),
      ...(entry.teacherFeedback ? { teacherFeedback: entry.teacherFeedback } : {}),
      ...(entry.feedbackAt ? { feedbackAt: entry.feedbackAt } : {})
    }))

  return { attendance, grades, homework }
}
