export function isStandaloneApp() {
  if (typeof window === 'undefined') return false
  const isCapacitorApp = window.Capacitor?.isNativePlatform?.() || false
  const isElectronApp = /\bElectron\//.test(window.navigator.userAgent)
  return Boolean(isCapacitorApp || isElectronApp)
}
