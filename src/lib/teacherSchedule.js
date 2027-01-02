export const TEACHER_WEEKDAY_CODES = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh']

export function teacherUpcomingClasses(groups, currentDate = new Date()) {
  const today = new Date(currentDate)
  today.setHours(12, 0, 0, 0)

  return groups
    .map((group) => {
      const days = Array.isArray(group.days) ? group.days : []
      for (let offset = 0; offset < 7; offset += 1) {
        const date = new Date(today)
        date.setDate(today.getDate() + offset)
        if (days.includes(TEACHER_WEEKDAY_CODES[date.getDay()])) return { group, date, offset }
      }
      return null
    })
    .filter(Boolean)
    .sort((a, b) => a.date - b.date || String(a.group.time || '').localeCompare(String(b.group.time || '')))
}

export function teacherGroupClassStatus(group, now = new Date()) {
  const days = Array.isArray(group?.days) ? group.days : []
  if (!days.includes(TEACHER_WEEKDAY_CODES[now.getDay()])) return null

  const match = String(group.time || '').match(/(\d{1,2}):(\d{2})\s*[-–—]\s*(\d{1,2}):(\d{2})/)
  if (!match) return null

  const [startHour, startMinute, endHour, endMinute] = match.slice(1).map(Number)
  if ([startHour, endHour].some((hour) => hour > 23) || [startMinute, endMinute].some((minute) => minute > 59)) return null

  const start = startHour * 60 + startMinute
  const end = endHour * 60 + endMinute
  const current = now.getHours() * 60 + now.getMinutes()
  if (end <= start) return null
  if (current >= start && current < end) return 'ongoing'
  if (current < start && start - current <= 15) return 'startingSoon'
  return null
}
