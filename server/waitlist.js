export const WAITLIST_STATUSES = ['kutmoqda', 'aloqada', 'yozildi', 'bekor']

export function waitlistStatus(value) {
  return WAITLIST_STATUSES.includes(value) ? value : 'kutmoqda'
}

export function waitlistDuplicate(entries, { companyId, phone, groupId, excludeId = '' }) {
  return (entries || []).find((entry) =>
    entry.companyId === companyId &&
    !entry.deletedAt &&
    entry.phone === phone &&
    entry.groupId === groupId &&
    entry.id !== excludeId &&
    !['bekor', 'yozildi'].includes(entry.status)
  ) || null
}

export function waitlistCounts(entries, companyId) {
  const counts = new Map()
  for (const entry of entries || []) {
    if (entry.companyId !== companyId || entry.deletedAt || !['kutmoqda', 'aloqada'].includes(entry.status)) continue
    counts.set(entry.groupId, (counts.get(entry.groupId) || 0) + 1)
  }
  return counts
}
