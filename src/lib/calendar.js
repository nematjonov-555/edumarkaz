const WEEKDAY_CODES = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']
const WEEKDAY_INDEX = new Map([
  ['Du', 0],
  ['Se', 1],
  ['Ch', 2],
  ['Pa', 3],
  ['Ju', 4],
  ['Sh', 5],
  ['Ya', 6]
])

function escapeCalendarText(value) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;')
}

function calendarDate(date) {
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, '0'),
    String(date.getUTCDate()).padStart(2, '0')
  ].join('')
}

function calendarTime(hours, minutes) {
  return `${String(hours).padStart(2, '0')}${String(minutes).padStart(2, '0')}00`
}

function nextTashkentDate(weekdays, hours, minutes, now) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Tashkent',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(now)
  const value = (type) => Number(parts.find((part) => part.type === type)?.value || 0)
  const today = new Date(Date.UTC(value('year'), value('month') - 1, value('day')))
  const currentWeekday = (today.getUTCDay() + 6) % 7
  const daysUntil = Math.min(...weekdays.map((weekday) => {
    let offset = (weekday - currentWeekday + 7) % 7
    if (offset === 0 && (value('hour') > hours || (value('hour') === hours && value('minute') >= minutes))) {
      offset = 7
    }
    return offset
  }))
  today.setUTCDate(today.getUTCDate() + daysUntil)
  return today
}

function scheduleFor(group) {
  const days = [...new Set((Array.isArray(group.days) ? group.days : [])
    .map((day) => WEEKDAY_INDEX.get(day))
    .filter((day) => day !== undefined))]
    .sort((a, b) => a - b)
  const time = String(group.time || '').match(/^\s*(\d{1,2}):(\d{2})(?:\s*[-–]\s*(\d{1,2}):(\d{2}))?\s*$/)
  if (!days.length || !time) return null

  const startHour = Number(time[1])
  const startMinute = Number(time[2])
  const startTime = startHour * 60 + startMinute
  const endTime = time[3] === undefined
    ? startTime + 60
    : Number(time[3]) * 60 + Number(time[4])
  if (
    startHour > 23 || startMinute > 59 || endTime <= startTime || endTime > 1440 ||
    (time[3] !== undefined && (Number(time[3]) > 23 || Number(time[4]) > 59))
  ) return null
  return {
    days,
    startHour,
    startMinute,
    endDayOffset: Math.floor(endTime / 1440),
    endHour: Math.floor((endTime % 1440) / 60),
    endMinute: endTime % 60
  }
}

export function buildWeeklyScheduleIcs(groups, now = new Date()) {
  const events = (Array.isArray(groups) ? groups : [])
    .map((group) => {
      const schedule = scheduleFor(group)
      if (!schedule) return null
      const date = nextTashkentDate(schedule.days, schedule.startHour, schedule.startMinute, now)
      const endDate = new Date(date)
      endDate.setUTCDate(endDate.getUTCDate() + schedule.endDayOffset)
      const uid = escapeCalendarText(group.id || `${group.name}-${group.time}`)
      const summary = escapeCalendarText(group.name || 'EduNur darsi')
      const description = escapeCalendarText([
        group.course,
        group.teacherName,
        group.room ? `Xona: ${group.room}` : ''
      ].filter(Boolean).join(' · '))
      const byDay = schedule.days.map((day) => WEEKDAY_CODES[day]).join(',')
      return [
        'BEGIN:VEVENT',
        `UID:${uid}@edunur`,
        `DTSTAMP:${new Date(now).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`,
        `DTSTART;TZID=Asia/Tashkent:${calendarDate(date)}T${calendarTime(schedule.startHour, schedule.startMinute)}`,
        `DTEND;TZID=Asia/Tashkent:${calendarDate(endDate)}T${calendarTime(schedule.endHour, schedule.endMinute)}`,
        `RRULE:FREQ=WEEKLY;BYDAY=${byDay}`,
        `SUMMARY:${summary}`,
        ...(description ? [`DESCRIPTION:${description}`] : []),
        'END:VEVENT'
      ]
    })
    .filter(Boolean)

  if (!events.length) return ''
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//EduNur//Class Schedule//UZ',
    'CALSCALE:GREGORIAN',
    'BEGIN:VTIMEZONE',
    'TZID:Asia/Tashkent',
    'BEGIN:STANDARD',
    'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0500',
    'TZOFFSETTO:+0500',
    'TZNAME:UZT',
    'END:STANDARD',
    'END:VTIMEZONE',
    ...events.flat(),
    'END:VCALENDAR',
    ''
  ].join('\r\n')
}
