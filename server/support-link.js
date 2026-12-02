export function isValidSupportTelegramLink(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' &&
      ['t.me', 'telegram.me'].includes(url.hostname) &&
      !url.username &&
      !url.password &&
      !url.port &&
      url.pathname !== '/'
  } catch {
    return false
  }
}
