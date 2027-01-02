export function teacherGroupRosterSummary(students, companyId, groupId) {
  const groupStudents = students.filter((student) => {
    const groupIds = Array.isArray(student.groupIds) ? student.groupIds : [student.groupId]
    return student.companyId === companyId
      && !student.deletedAt
      && student.status === 'faol'
      && groupIds.includes(groupId)
  })

  return {
    studentCount: groupStudents.length,
    topStudents: groupStudents.slice(0, 3).map(({ id, fullName }) => ({ id, fullName: fullName || '' }))
  }
}
