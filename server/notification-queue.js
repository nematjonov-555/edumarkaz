import { newId } from './db.js'

export const NOTIFICATION_PREFERENCE_MAP = {
  homework: 'homework',
  test: 'tests',
  'test-result': 'tests',
  'lesson-reminder': 'reminders',
  'live-lesson': 'reminders',
  'lesson-summary': 'lessonSummary',
  achievement: 'achievements',
  birthday: 'reminders',
  store: 'store',
  material: 'materials'
}

export function defaultNotificationPreferences() {
  return {
    homework: true,
    tests: true,
    reminders: true,
    lessonSummary: true,
    achievements: true,
    store: true,
    materials: true
  }
}

export function notificationPreferences(student) {
  return { ...defaultNotificationPreferences(), ...(student.notificationPreferences || {}) }
}

export function queueParentNotification(db, student, { type, title, text, dedupeKey }) {
  const chatId = String(student.parentTelegramChatId || student.parentTelegramUserId || '')
  if (!chatId) return null
  db.parentNotifications = db.parentNotifications || []
  if (dedupeKey && db.parentNotifications.some((entry) => entry.dedupeKey === dedupeKey)) return null
  const notification = {
    id: newId(),
    companyId: student.companyId,
    studentId: student.id,
    chatId,
    type,
    title,
    text,
    dedupeKey: dedupeKey || '',
    status: 'queued',
    createdAt: new Date().toISOString()
  }
  db.parentNotifications.push(notification)
  return notification
}

export function queueParentSmsNotification(db, student, { text, dedupeKey }) {
  const phone = String(student.parentPhone || '').trim()
  if (!phone) return null
  db.parentSmsNotifications = db.parentSmsNotifications || []
  if (dedupeKey && db.parentSmsNotifications.some((entry) => entry.dedupeKey === dedupeKey)) return null
  const notification = {
    id: newId(),
    companyId: student.companyId,
    studentId: student.id,
    phone,
    text: String(text || '').slice(0, 900),
    dedupeKey: dedupeKey || '',
    status: 'queued',
    attempts: 0,
    createdAt: new Date().toISOString()
  }
  db.parentSmsNotifications.push(notification)
  return notification
}

export function queueStudentNotification(db, student, { type, title, text, dedupeKey, replyMarkup, photoFile }) {
  const allowKey = NOTIFICATION_PREFERENCE_MAP[type]
  if (allowKey && !notificationPreferences(student)[allowKey]) return null
  db.studentNotifications = db.studentNotifications || []
  if (dedupeKey && db.studentNotifications.some((entry) => entry.dedupeKey === dedupeKey)) return null
  const notification = {
    id: newId(),
    companyId: student.companyId,
    studentId: student.id,
    chatId: student.telegramChatId || '',
    type,
    title,
    text,
    dedupeKey: dedupeKey || '',
    replyMarkup: replyMarkup || null,
    photoFile: photoFile || '',
    status: student.telegramChatId ? 'queued' : 'unlinked',
    createdAt: new Date().toISOString()
  }
  db.studentNotifications.push(notification)
  return notification
}
