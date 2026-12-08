import { LuMoon, LuSun } from 'react-icons/lu'
import { useLanguage } from '../lib/language.jsx'
import { useTheme } from '../lib/theme.jsx'

export default function ThemeToggle({ tone = 'light', className = '' }) {
  const { t } = useLanguage()
  const { theme, toggle } = useTheme()
  const isDark = theme === 'dark'
  const Icon = isDark ? LuSun : LuMoon
  const label = isDark ? 'Kun rejimiga o‘tish' : 'Tun rejimiga o‘tish'
  const toneClass = tone === 'dark'
    ? 'border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/[0.08] hover:text-white'
    : 'border-slate-200 bg-white text-slate-500 hover:border-electric/40 hover:text-electric'

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={t(label)}
      title={t(label)}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric/50 ${toneClass} ${className}`}
    >
      <Icon className="h-4 w-4" />
    </button>
  )
}
