import { CENTER_COURSE_LEVELS, CENTER_COURSE_TYPES, LEARNING_DAYS } from '../shared/learning-center-options.js'
import { isValidISODate, phoneProblem } from './utils.js'

export { CENTER_COURSE_LEVELS, CENTER_COURSE_TYPES, LEARNING_DAYS }

export function isLearningCenterPhotoFilename(value) {
  return typeof value === 'string' &&
    /^[\da-f]{8}-[\da-f]{4}-[1-8][\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}\.(?:jpg|png|webp)$/i.test(value)
}

function coordinateValue(value) {
  if (value == null) return null
  if (typeof value !== 'number' && typeof value !== 'string') return Number.NaN
  if (typeof value === 'string' && !value.trim()) return null
  return Number(value)
}

export function normalizeCenterProfile(input, teachers, fallbackAddress = '') {
  const address = String(input?.address || fallbackAddress || '').trim().slice(0, 220)
  const published = input?.published === true
  const latitude = coordinateValue(input?.latitude)
  const longitude = coordinateValue(input?.longitude)
  const rawCourses = Array.isArray(input?.courses) ? input.courses : []
  const errors = []
  const courseIds = new Set()
  const hasLatitude = latitude !== null
  const hasLongitude = longitude !== null

  if (!address) errors.push('Markaz manzilini kiriting.')
  if (published && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) {
    errors.push('Xaritadagi kenglik koordinatasi noto‘g‘ri.')
  }
  if (published && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) {
    errors.push('Xaritadagi uzunlik koordinatasi noto‘g‘ri.')
  }
  if (hasLatitude && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) {
    errors.push('Xaritadagi kenglik koordinatasi noto‘g‘ri.')
  }
  if (hasLongitude && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) {
    errors.push('Xaritadagi uzunlik koordinatasi noto‘g‘ri.')
  }
  if (published && !rawCourses.length) errors.push('Xaritaga chiqarishdan oldin kamida bitta yo‘nalish qo‘shing.')
  if (rawCourses.length > 30) errors.push('Ko‘pi bilan 30 ta yo‘nalish qo‘shish mumkin.')

  const teacherById = new Map(teachers.map((teacher) => [teacher.id, teacher]))
  const courses = rawCourses.slice(0, 30).map((rawCourse) => {
    const rawType = String(rawCourse?.type || '').trim().replace(/\s+/g, ' ')
    const type = rawType.slice(0, 80)
    const id = String(rawCourse?.id || '')
    const teacherId = String(rawCourse?.teacherId || '')
    const rawQualification = String(rawCourse?.qualification || '').trim().replace(/\s+/g, ' ')
    const qualification = rawQualification.slice(0, 60)
    if (!/^[a-z0-9][a-z0-9_-]{7,63}$/i.test(id) || courseIds.has(id)) errors.push('Yo‘nalish identifikatori noto‘g‘ri yoki takrorlangan.')
    courseIds.add(id)
    if (!type || rawType.length > 80) errors.push('Yo‘nalish nomini 1–80 ta belgida kiriting.')
    if (!teacherById.has(teacherId)) errors.push('Har bir yo‘nalishga faol o‘qituvchi biriktiring.')
    if (!qualification || rawQualification.length > 60) errors.push('O‘qituvchi darajasini 1–60 ta belgida kiriting.')
    return {
      id,
      type,
      teacherId,
      qualification
    }
  })

  if (errors.length) return { error: errors[0] }
  return {
    profile: {
      address: address || String(fallbackAddress || '').trim().slice(0, 220),
      published,
      latitude: Number.isFinite(latitude) ? latitude : null,
      longitude: Number.isFinite(longitude) ? longitude : null,
      courses
    }
  }
}

function groupTimeRange(value) {
  const matches = [...String(value || '').matchAll(/(?:^|\D)([01]?\d|2[0-3]):([0-5]\d)/g)]
  if (matches.length < 2) return null
  const toTime = (match) => `${String(match[1]).padStart(2, '0')}:${match[2]}`
  const startTime = toTime(matches[0])
  const endTime = toTime(matches[1])
  if (startTime >= endTime) return null
  return { startTime, endTime }
}

export function validateCenterInquiry(input, center, newId, now = new Date().toISOString()) {
  const fullName = String(input?.fullName || '').trim().replace(/\s+/g, ' ')
  const phone = String(input?.phone || '').trim()
  const courseId = String(input?.courseId || '')
  const groupId = String(input?.groupId || '')
  const trialDate = String(input?.trialDate || '')
  const course = center?.profile?.courses?.find((entry) => entry.id === courseId)
  const group = groupId
    ? (center?.groups || []).find((entry) =>
      entry.id === groupId && entry.teacherId === course?.teacherId && !entry.deletedAt && entry.status === 'faol'
    )
    : null
  let days = [...new Set(Array.isArray(input?.days) ? input.days.map(String) : [])]
  let startTime = String(input?.startTime || '')
  let endTime = String(input?.endTime || '')

  if (fullName.length < 3 || fullName.length > 100) return { error: 'Ism-familiyangizni to‘liq kiriting.' }
  const phoneError = phoneProblem(phone)
  if (phoneError) return { error: phoneError }
  if (!course) return { error: 'Tanlangan yo‘nalish topilmadi.' }
  if (groupId && !group) return { error: 'Tanlangan guruh topilmadi yoki o‘qituvchiga biriktirilmagan.' }
  if (!trialDate || !isValidISODate(trialDate) || trialDate < now.slice(0, 10)) {
    return { error: 'Sinov darsi sanasini bugun yoki undan keyingi kun uchun tanlang.' }
  }
  if (group) {
    days = [...new Set((group.days || []).map(String))]
    const range = groupTimeRange(group.time)
    if (!range) return { error: 'Tanlangan guruhning dars vaqti hali kiritilmagan.' }
    startTime = range.startTime
    endTime = range.endTime
    if (trialDate === now.slice(0, 10) && startTime <= now.slice(11, 16)) {
      return { error: 'Bugungi sinov darsi vaqti o‘tib ketgan.' }
    }
  }
  if (!days.length || days.some((day) => !LEARNING_DAYS.includes(day))) return { error: 'Kamida bitta dars kunini tanlang.' }
  if (group) {
    const dayCode = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'][new Date(`${trialDate}T12:00:00.000Z`).getUTCDay()]
    if (!days.includes(dayCode)) return { error: 'Tanlangan sana guruhning dars kunlariga mos emas.' }
  }
  const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/
  if (!timePattern.test(startTime) || !timePattern.test(endTime) || startTime >= endTime) {
    return { error: 'Dars vaqtining oralig‘ini to‘g‘ri tanlang.' }
  }

  return {
    inquiry: {
      id: newId(),
      companyId: center.company.id,
      centerName: center.company.name,
      courseId: course.id,
      courseType: course.type,
      teacherName: course.teacherName,
      qualification: course.qualification,
      groupId: group?.id || '',
      groupName: group?.name || '',
      fullName,
      phone,
      trialDate,
      days,
      startTime,
      endTime,
      status: 'yangi',
      createdAt: now
    }
  }
}
