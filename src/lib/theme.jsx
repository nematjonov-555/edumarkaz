import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'

const APP_SEGMENTS = new Set(['panel', 'owner', 'oqituvchi', 'oquvchi', 'ota-ona', 'tolov'])
const THEME_KEY = 'edumarkaz-theme'
const DEFAULT_THEMES = { public: 'dark', app: 'light' }

function stripLocale(pathname) {
  const segments = pathname.split('/').filter(Boolean)
  if (['uz', 'ru', 'en'].includes(segments[0])) segments.shift()
  return segments
}

export function getSurface(pathname) {
  const [first] = stripLocale(pathname)
  return APP_SEGMENTS.has(first) ? 'app' : 'public'
}

function readThemePreference(surface) {
  if (typeof window === 'undefined') return DEFAULT_THEMES[surface]
  try {
    const preference = window.localStorage.getItem(`${THEME_KEY}-${surface}`)
    return preference === 'light' || preference === 'dark' ? preference : DEFAULT_THEMES[surface]
  } catch (error) {
    console.warn('Theme preference could not be loaded; using the default theme.', error)
    return DEFAULT_THEMES[surface]
  }
}

const ThemeContext = createContext(null)

export function ThemeProvider({ children }) {
  const location = useLocation()
  const surface = getSurface(location.pathname)
  const [themes, setThemes] = useState(() => ({
    public: readThemePreference('public'),
    app: readThemePreference('app')
  }))
  const theme = themes[surface]
  const setTheme = useCallback((nextTheme) => {
    if (nextTheme !== 'light' && nextTheme !== 'dark') {
      throw new Error(`Unsupported theme: ${nextTheme}`)
    }
    setThemes((current) => ({ ...current, [surface]: nextTheme }))
    try {
      window.localStorage.setItem(`${THEME_KEY}-${surface}`, nextTheme)
    } catch (error) {
      console.warn('Theme preference could not be saved; it will last for this session only.', error)
    }
  }, [surface])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = theme
    root.dataset.surface = surface
    root.classList.toggle('dark', theme === 'dark')
    root.style.colorScheme = theme
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#1a0b3d' : '#f7f2ff')
  }, [surface, theme])

  const value = useMemo(() => ({ theme, surface, setTheme }), [surface, theme, setTheme])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used within ThemeProvider.')
  return context
}
