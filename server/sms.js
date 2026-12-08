const ESKIZ_API_BASE = String(process.env.ESKIZ_API_BASE || 'https://notify.eskiz.uz/api').replace(/\/+$/, '')
let cachedToken = ''
let tokenExpiresAt = 0

export function smsReady() {
  return Boolean(String(process.env.ESKIZ_EMAIL || '').trim() && process.env.ESKIZ_PASSWORD)
}

async function eskizToken() {
  const email = String(process.env.ESKIZ_EMAIL || '').trim()
  const password = String(process.env.ESKIZ_PASSWORD || '')
  if (!email || !password) throw new Error('SMS xizmati sozlanmagan.')
  if (cachedToken && tokenExpiresAt > Date.now()) return cachedToken

  const response = await fetch(`${ESKIZ_API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ email, password }),
    signal: AbortSignal.timeout(10000)
  })
  const result = await response.json().catch(() => null)
  const token = result?.data?.token
  if (!response.ok || !token) throw new Error('SMS xizmatiga ulanish muvaffaqiyatsiz.')

  cachedToken = token
  tokenExpiresAt = Date.now() + 25 * 86400000
  return cachedToken
}

export async function sendSms(phone, message) {
  const token = await eskizToken()
  const mobilePhone = String(phone || '').replace(/\D/g, '').replace(/^998/, '')
  if (!/^\d{9}$/.test(mobilePhone)) throw new Error('Telefon raqami noto‘g‘ri.')

  const response = await fetch(`${ESKIZ_API_BASE}/message/sms/send`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({
      mobile_phone: mobilePhone,
      message: String(message).slice(0, 900),
      from: String(process.env.ESKIZ_FROM || '4546')
    }),
    signal: AbortSignal.timeout(10000)
  })
  const result = await response.json().catch(() => null)
  if (!response.ok || result?.status !== 'waiting') {
    cachedToken = ''
    tokenExpiresAt = 0
    throw new Error('SMS yuborilmadi. Eskiz hisobingiz, balansi va jo‘natuvchi nomini tekshiring.')
  }
}
