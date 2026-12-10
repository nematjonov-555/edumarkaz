import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LuArrowRight, LuMenu, LuX } from 'react-icons/lu'
import Brand from './Brand.jsx'
import ThemeToggle from './ThemeToggle.jsx'
import { LanguageSelector, useLanguage } from '../lib/language.jsx'
import { useTheme } from '../lib/theme.jsx'
import { api } from '../lib/api.js'

const NAV = [
  { label: 'Bosh sahifa', to: '/' },
  { label: 'Imkoniyatlar', href: '/#imkoniyatlar' },
  { label: 'Narxlar', to: '/narxlar' },
  { label: 'Fikrlar', to: '/fikrlar' },
  { label: 'Biz haqimizda', href: '/#biz-haqimizda' },
  { label: 'Bog‘lanish', to: '/boglanish' }
]

export default function PublicHeader({ active = '' }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [pricingEnabled, setPricingEnabled] = useState(true)
  const { t } = useLanguage()
  const { theme } = useTheme()
  const light = theme === 'light'

  useEffect(() => {
    api('/public/settings').then((data) => setPricingEnabled(data?.settings?.pricingEnabled !== false)).catch(() => {})
  }, [])

  const navItems = pricingEnabled ? NAV : NAV.filter((item) => item.label !== 'Narxlar')
  return (
    <header className={`sticky top-0 z-50 border-b backdrop-blur-xl ${light ? 'border-slate-200/80 bg-white/90' : 'border-white/10 bg-[#0b1324]/90'}`}>
      <div className="section flex h-[68px] items-center justify-between gap-4">
        <Brand light />
        <nav className="hidden items-center gap-7 lg:flex">
          {navItems.map((item) => {
            const className = `text-xs font-bold transition ${active === item.label ? 'text-white' : 'text-white/50 hover:text-white'}`
            return item.to ? (
              <Link key={item.label} to={item.to} className={className}>{t(item.label)}</Link>
            ) : (
              <a key={item.label} href={item.href} className={className}>{t(item.label)}</a>
            )
          })}
        </nav>
        <div className="hidden items-center gap-2 sm:flex">
          <ThemeToggle tone={light ? 'light' : 'dark'} />
          <LanguageSelector dark={!light} flagOnlyAtSmallWidth />
          <Link to="/kirish" className="btn-ghost h-9 px-4 text-xs">{t('Kirish')}</Link>
          <Link to={pricingEnabled ? '/boglanish' : '/bepul'} className="btn-primary h-9 px-4 text-xs">{t(pricingEnabled ? 'Bepul demo' : 'Bepul ro‘yxatdan o‘tish')} <LuArrowRight className="h-3.5 w-3.5" /></Link>
        </div>
        <div className="flex items-center gap-2 sm:hidden">
          <ThemeToggle tone={light ? 'light' : 'dark'} />
          <button type="button" onClick={() => setMenuOpen((value) => !value)} aria-label={t('Menyu')} className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/5 text-white/70">
            {menuOpen ? <LuX className="h-5 w-5" /> : <LuMenu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {menuOpen && (
        <div className={`border-t px-5 py-4 sm:hidden ${light ? 'border-slate-200/80 bg-white/95' : 'border-white/10 bg-[#0b1324]/95'}`}>
          <div className="space-y-1">
            {navItems.map((item) => item.to ? (
              <Link key={item.label} to={item.to} onClick={() => setMenuOpen(false)} className={`block rounded-xl px-3 py-2.5 text-sm font-bold hover:bg-white/5 hover:text-white ${active === item.label ? 'text-white' : 'text-white/60'}`}>{t(item.label)}</Link>
            ) : (
              <a key={item.label} href={item.href} onClick={() => setMenuOpen(false)} className="block rounded-xl px-3 py-2.5 text-sm font-bold text-white/60 hover:bg-white/5 hover:text-white">{t(item.label)}</a>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between">
            <LanguageSelector dark={!light} flagOnlyAtSmallWidth />
            <Link to={pricingEnabled ? '/kirish' : '/bepul'} onClick={() => setMenuOpen(false)} className="btn-primary">{t(pricingEnabled ? 'Kirish' : 'Bepul ro‘yxatdan o‘tish')}</Link>
          </div>
        </div>
      )}
    </header>
  )
}
