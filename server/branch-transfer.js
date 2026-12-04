export function branchIdsForGroups(db, companyId, groupIds) {
  const groups = new Map((db.groups || [])
    .filter((group) => group.companyId === companyId && !group.deletedAt)
    .map((group) => [group.id, group]))
  return [...new Set((groupIds || [])
    .map((groupId) => groups.get(groupId)?.branchId)
    .filter(Boolean))]
}

export function selectedStudentBranch(db, companyId, groupIds) {
  const branchIds = branchIdsForGroups(db, companyId, groupIds)
  return branchIds.length === 1 ? branchIds[0] : ''
}

export function branchTransferProblem(db, companyId, groupIds) {
  const branchIds = branchIdsForGroups(db, companyId, groupIds)
  return branchIds.length > 1
    ? "Bir vaqtda faqat bitta filial guruhlarini tanlash mumkin. Filialni o‘zgartirish uchun avvalgi guruhlarni olib tashlang."
    : ''
}

export function branchName(db, companyId, branchId) {
  if (!branchId) return ''
  return (db.branches || []).find((branch) =>
    branch.id === branchId && branch.companyId === companyId && !branch.deletedAt
  )?.name || ''
}
