const LOCK_PREFIX = 'edunur_app_lock_v1:'
const ACTIVE_PREFIX = 'edunur_app_lock_active_v1:'
export const APP_LOCK_CHANGED_EVENT = 'edunur:app-lock-changed'
const PBKDF2_ITERATIONS = 120000

export const APP_LOCK_METHODS = [
  { value: 'pin', label: 'PIN kod (4 yoki 6 raqam)', shortLabel: 'PIN kod' },
  { value: 'password', label: 'Parol (harflar qatnashgan)', shortLabel: 'Parol' },
  { value: 'pattern', label: '9 nuqtali naqsh', shortLabel: 'Naqsh' }
]

function configKey(userId) {
  return `${LOCK_PREFIX}${userId || 'anon'}`
}

function activeKey(userId) {
  return `${ACTIVE_PREFIX}${userId || 'anon'}`
}

function bytesToBase64(bytes) {
  let binary = ''
  const view = new Uint8Array(bytes)
  for (let index = 0; index < view.length; index += 1) binary += String.fromCharCode(view[index])
  return btoa(binary)
}

function base64ToBytes(value) {
  const binary = atob(String(value || ''))
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return bytes
}

function lockError(message) {
  const error = new Error(message)
  error.userMessage = message
  return error
}

export function isValidPattern(pattern) {
  if (!Array.isArray(pattern)) return false
  if (pattern.length < 4 || pattern.length > 9) return false
  const seen = new Set()
  for (const dot of pattern) {
    if (!Number.isInteger(dot) || dot < 0 || dot > 8 || seen.has(dot)) return false
    seen.add(dot)
  }
  return true
}

export function validateLockSecret(method, secret) {
  if (method === 'pin') {
    if (!/^\d{4}$/.test(String(secret)) && !/^\d{6}$/.test(String(secret))) {
      return 'PIN kod 4 yoki 6 xonali raqam bo‘lishi kerak.'
    }
    return ''
  }
  if (method === 'password') {
    const value = String(secret || '')
    if (value.length < 6) return 'Parol kamida 6 belgidan iborat bo‘lishi kerak.'
    if (!/[A-Za-z]/.test(value)) return 'Parolda kamida bitta harf qatnashishi kerak.'
    return ''
  }
  if (method === 'pattern') {
    if (!Array.isArray(secret) || !isValidPattern(secret)) {
      return 'Naqsh kamida 4 ta turli nuqtadan iborat bo‘lishi kerak.'
    }
    return ''
  }
  return 'Qulf usulini tanlang.'
}

function serializeSecret(method, secret) {
  if (method === 'pattern') return (Array.isArray(secret) ? secret : []).join('-')
  if (method === 'pin') return String(secret ?? '').trim()
  return String(secret ?? '')
}

async function deriveHash(secret, saltBytes) {
  if (!globalThis.crypto?.subtle) throw lockError('Ilova qulfi uchun xavfsiz kontekst (HTTPS) kerak.')
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    'PBKDF2',
    false,
    ['deriveBits']
  )
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    256
  )
  return bytesToBase64(bits)
}

function equalStrings(a, b) {
  const left = String(a || '')
  const right = String(b || '')
  let diff = left.length ^ right.length
  const length = Math.max(left.length, right.length)
  for (let index = 0; index < length; index += 1) {
    diff |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0)
  }
  return diff === 0
}

function normalizeMinutes(value) {
  const minutes = Number(value)
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) return null
  return minutes
}

export function getAppLockConfig(userId) {
  if (!userId) return null
  try {
    const parsed = JSON.parse(localStorage.getItem(configKey(userId)) || 'null')
    if (!parsed || parsed.version !== 1 || !parsed.method || !parsed.hash || !parsed.salt) return null
    if (!APP_LOCK_METHODS.some((entry) => entry.value === parsed.method)) return null
    return parsed
  } catch {
    return null
  }
}

export async function saveAppLockConfig(userId, { method, secret, autoLockMinutes }) {
  if (!userId) throw lockError('Foydalanuvchi aniqlanmadi.')
  if (!APP_LOCK_METHODS.some((entry) => entry.value === method)) throw lockError('Qulf usuli noto‘g‘ri.')
  const validation = validateLockSecret(method, secret)
  if (validation) throw lockError(validation)
  const minutes = normalizeMinutes(autoLockMinutes)
  if (minutes === null) throw lockError('Avtomatik qulflash vaqti 1 daqiqadan 1440 daqiqagacha bo‘lishi kerak.')
  const existing = getAppLockConfig(userId)
  const saltBytes = crypto.getRandomValues(new Uint8Array(16))
  const hash = await deriveHash(serializeSecret(method, secret), saltBytes)
  const now = new Date().toISOString()
  const config = {
    version: 1,
    method,
    salt: bytesToBase64(saltBytes),
    hash,
    pinLength: method === 'pin' ? String(secret).trim().length : undefined,
    patternLength: method === 'pattern' ? secret.length : undefined,
    autoLockMinutes: minutes,
    createdAt: existing?.createdAt || now,
    updatedAt: now
  }
  localStorage.setItem(configKey(userId), JSON.stringify(config))
  markAppLockActive(userId)
  return config
}

export async function verifyAppLockSecret(userId, method, secret) {
  const config = getAppLockConfig(userId)
  if (!config) return true
  if (config.method !== method) return false
  const validation = validateLockSecret(method, secret)
  if (validation) return false
  try {
    const candidate = await deriveHash(serializeSecret(method, secret), base64ToBytes(config.salt))
    return equalStrings(candidate, config.hash)
  } catch {
    return false
  }
}

export function disableAppLock(userId) {
  if (!userId) return
  localStorage.removeItem(configKey(userId))
  localStorage.removeItem(activeKey(userId))
}

export function markAppLockActive(userId, timestamp = Date.now()) {
  if (!userId) return
  try {
    localStorage.setItem(activeKey(userId), String(timestamp))
  } catch {
    /* storage may be unavailable */
  }
}

export function getAppLockLastActive(userId) {
  if (!userId) return 0
  const value = Number(localStorage.getItem(activeKey(userId)) || 0)
  return Number.isFinite(value) ? value : 0
}

export function appLockTimeoutMs(config) {
  const minutes = normalizeMinutes(config?.autoLockMinutes)
  return minutes === null ? 0 : minutes * 60000
}

export function isAppLockDue(userId, now = Date.now()) {
  const config = getAppLockConfig(userId)
  if (!config) return false
  const timeout = appLockTimeoutMs(config)
  if (!timeout) return false
  const lastActive = getAppLockLastActive(userId)
  if (!lastActive) return true
  return now - lastActive >= timeout
}

export function remainingAppLockMs(userId, now = Date.now()) {
  const config = getAppLockConfig(userId)
  if (!config) return null
  const timeout = appLockTimeoutMs(config)
  const lastActive = getAppLockLastActive(userId)
  if (!lastActive) return 0
  return Math.max(0, timeout - (now - lastActive))
}

export function notifyAppLockChanged(userId, detail = {}) {
  try {
    window.dispatchEvent(new CustomEvent(APP_LOCK_CHANGED_EVENT, { detail: { userId, ...detail } }))
  } catch {
    /* ignore custom event failures */
  }
}

export function resetAppLockForLogout(userId) {
  markAppLockActive(userId)
}

export function updateAppLockMinutes(userId, autoLockMinutes) {
  const config = getAppLockConfig(userId)
  if (!config) throw lockError('Avval ilova qulfini yoqing.')
  const minutes = normalizeMinutes(autoLockMinutes)
  if (minutes === null) throw lockError('Avtomatik qulflash vaqti 1 daqiqadan 1440 daqiqagacha bo‘lishi kerak.')
  const next = { ...config, autoLockMinutes: minutes, updatedAt: new Date().toISOString() }
  localStorage.setItem(configKey(userId), JSON.stringify(next))
  markAppLockActive(userId)
  return next
}
