import { LuMoon, LuSun } from 'react-icons/lu'
import { useLanguage } from '../lib/language.jsx'
import { useTheme } from '../lib/theme.jsx'

export default function ThemeToggle() {
  const { t } = useLanguage()
  const { theme, setTheme } = useTheme()
  const nextTheme = theme === 'light' ? 'dark' : 'light'
  const label = t(nextTheme === 'light' ? 'Kunduzgi rejimga o‘tish' : 'Tungi rejimga o‘tish')

  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={label}
      aria-pressed={theme === 'light'}
      title={label}
      onClick={() => setTheme(nextTheme)}
    >
      {theme === 'light' ? <LuMoon aria-hidden="true" className="h-[18px] w-[18px]" /> : <LuSun aria-hidden="true" className="h-[18px] w-[18px]" />}
    </button>
  )
}
