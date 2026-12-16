import { createContext, useContext, useEffect, useMemo } from 'react'
import { useLocation } from 'react-router-dom'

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

const ThemeContext = createContext(null)

export function ThemeProvider({ children }) {
  const location = useLocation()
  const surface = getSurface(location.pathname)
  const theme = surface === 'public' ? 'dark' : 'light'

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = theme
    root.dataset.surface = surface
    root.classList.toggle('dark', theme === 'dark')
    root.style.colorScheme = theme
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#050914' : '#f5f8ff')
  }, [surface, theme])

  const value = useMemo(() => ({ theme, surface }), [surface, theme])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used within ThemeProvider.')
  return context
}
