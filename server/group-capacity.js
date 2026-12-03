function groupIdsForStudent(student) {
  if (Array.isArray(student.groupIds)) return student.groupIds
  return student.groupId ? [student.groupId] : []
}

export function groupStudentCount(db, companyId, groupId, excludeStudentId = '') {
  if (!groupId) return 0
  return db.students.filter((student) => (
    student.companyId === companyId &&
    !student.deletedAt &&
    student.status === 'faol' &&
    student.id !== excludeStudentId &&
    groupIdsForStudent(student).includes(groupId)
  )).length
}

export function groupCapacityProblem(db, companyId, groupId, excludeStudentId = '') {
  if (!groupId) return null
  const group = db.groups.find((entry) => (
    entry.id === groupId &&
    entry.companyId === companyId &&
    !entry.deletedAt
  ))
  if (!group) return 'Guruh topilmadi.'
  const capacity = Number(group.capacity || 0)
  if (capacity <= 0) return null
  const count = groupStudentCount(db, companyId, groupId, excludeStudentId)
  if (count >= capacity) {
    return `${group.name} guruhi to‘lgan (${count}/${capacity}). Bo‘sh joy chiqishini kuting yoki boshqa guruh tanlang.`
  }
  return null
}
