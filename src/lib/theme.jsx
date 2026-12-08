import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'

const THEME_KEY = 'edunur-theme'
const APP_SEGMENTS = new Set(['panel', 'owner', 'oqituvchi', 'oquvchi', 'ota-ona', 'tolov'])

function stripLocale(pathname) {
  const segments = pathname.split('/').filter(Boolean)
  if (['uz', 'ru', 'en'].includes(segments[0])) segments.shift()
  return segments
}

export function getSurface(pathname) {
  const [first] = stripLocale(pathname)
  return APP_SEGMENTS.has(first) ? 'app' : 'public'
}

function storedPreference() {
  try {
    const value = window.localStorage.getItem(THEME_KEY)
    return value === 'light' || value === 'dark' ? value : ''
  } catch {
    return ''
  }
}

const ThemeContext = createContext(null)

export function ThemeProvider({ children }) {
  const location = useLocation()
  const surface = getSurface(location.pathname)
  const [preference, setPreference] = useState(storedPreference)
  const theme = preference || (surface === 'public' ? 'dark' : 'light')

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = theme
    root.dataset.surface = surface
    root.classList.toggle('dark', theme === 'dark')
    root.style.colorScheme = theme
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#050914' : '#f5f8ff')
  }, [surface, theme])

  const toggle = useCallback(() => {
    setPreference((current) => {
      const next = (current || (getSurface(window.location.pathname) === 'public' ? 'dark' : 'light')) === 'dark' ? 'light' : 'dark'
      try {
        window.localStorage.setItem(THEME_KEY, next)
      } catch {
        /* The selected theme still applies to the current page if storage is unavailable. */
      }
      return next
    })
  }, [])

  const value = useMemo(() => ({
    theme,
    surface,
    preference,
    toggle
  }), [preference, surface, theme, toggle])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used within ThemeProvider.')
  return context
}
