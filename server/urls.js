export const MINI_APP_URL = String(process.env.TELEGRAM_MINI_APP_URL || '').trim()

export function normalizeStudentMiniAppUrl(value) {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:') return ''

    const path = url.pathname.replace(/\/+$/, '') || '/'
    if (/^\/(?:uz|ru|en)\/oquvchi$/i.test(path)) {
      url.pathname = path
    } else {
      const locale = path.match(/^\/(uz|ru|en)(?:\/|$)/i)
      url.pathname = locale ? `/${locale[1]}/oquvchi` : '/oquvchi'
    }

    return url.toString()
  } catch {
    return ''
  }
}

export function parentMiniAppUrl(studentId) {
  try {
    const url = new URL(MINI_APP_URL)
    if (url.protocol !== 'https:') return ''
    url.pathname = /\/oquvchi\/?$/i.test(url.pathname)
      ? url.pathname.replace(/\/oquvchi\/?$/i, '/ota-ona')
      : '/ota-ona'
    url.search = ''
    url.searchParams.set('student', String(studentId || ''))
    return url.toString()
  } catch {
    return ''
  }
}

export function studentMiniAppUrl(studentId, assignmentId = '') {
  try {
    const normalizedUrl = normalizeStudentMiniAppUrl(MINI_APP_URL)
    if (!normalizedUrl) return ''
    const url = new URL(normalizedUrl)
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

export function appInlineButton() {
  const url = normalizeStudentMiniAppUrl(MINI_APP_URL)
  if (!url) return null
  return { text: 'Dasturga', web_app: { url } }
}
