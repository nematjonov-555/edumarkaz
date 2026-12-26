export function isStandaloneApp() {
  if (typeof window === 'undefined') return false
  const isCapacitorApp = window.Capacitor?.isNativePlatform?.() || false
  const isElectronApp = /\bElectron\//.test(window.navigator.userAgent)
  return Boolean(isCapacitorApp || isElectronApp)
}

export function isConsoleHost() {
  if (typeof window === 'undefined') return false
  return String(window.location.hostname || '').toLowerCase() === `console.${TENANT_BASE_DOMAIN}`
}

export const TENANT_BASE_DOMAIN = String(import.meta.env.VITE_TENANT_BASE_DOMAIN || 'edunur.duckdns.org')
  .trim()
  .toLowerCase()
  .replace(/^\.+|\.+$/g, '')

export function isRootHost() {
  if (typeof window === 'undefined') return false
  const hostname = String(window.location.hostname || '').toLowerCase()
  return hostname === TENANT_BASE_DOMAIN || isLocalHost()
}

export function isLocalHost() {
  if (typeof window === 'undefined') return false
  const hostname = String(window.location.hostname || '').toLowerCase()
  return hostname === 'localhost' || hostname === '::1' || /^127(?:\.\d{1,3}){3}$/.test(hostname)
}

export function isTenantHost() {
  if (typeof window === 'undefined') return false
  const hostname = String(window.location.hostname || '').toLowerCase()
  return hostname.endsWith(`.${TENANT_BASE_DOMAIN}`) &&
    hostname !== `console.${TENANT_BASE_DOMAIN}`
}

export function tenantLoginUrl(slug) {
  return `https://${slug}.${TENANT_BASE_DOMAIN}/kirish`
}

export function consoleUrl(path = '/kirish') {
  return `https://console.${TENANT_BASE_DOMAIN}${path}`
}
