export const MINI_APP_URL = String(process.env.TELEGRAM_MINI_APP_URL || '').trim()

export function studentMiniAppUrl(studentId, assignmentId = '') {
  try {
    const url = new URL(MINI_APP_URL)
    if (url.protocol !== 'https:') return ''
    url.searchParams.set('student', String(studentId || ''))
    if (assignmentId) url.searchParams.set('test', String(assignmentId))
    return url.toString()
  } catch {
    return ''
  }
}

export function testInlineButton(studentId, assignmentId) {
  const url = studentMiniAppUrl(studentId, assignmentId)
  if (!url) return null
  return { text: 'Testni boshlash', web_app: { url } }
}
