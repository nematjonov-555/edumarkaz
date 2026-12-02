import { NavLink } from 'react-router-dom'
import { LuHouse, LuSparkles, LuWallet, LuInfo, LuMessageCircle, LuStar, LuLayoutDashboard, LuUsers, LuCalendarCheck, LuTarget, LuCreditCard, LuBuilding2, LuSettings, LuChartNoAxesCombined } from 'react-icons/lu'
import { localizedPath, useLanguage } from '../lib/language.jsx'

const landingItems = [
  { href: '/#bosh-sahifa', label: 'Asosiy', icon: LuHouse },
  { href: '/#imkoniyatlar', label: 'Imkoniyat', icon: LuSparkles },
  { to: '/narxlar', label: 'Narxlar', icon: LuWallet },
  { to: '/fikrlar', label: 'Fikrlar', icon: LuStar },
  { href: '/#biz-haqimizda', label: 'Biz', icon: LuInfo },
  { to: '/boglanish', label: 'Aloqa', icon: LuMessageCircle }
]

export function LandingMobileBar() {
  const { language, t } = useLanguage()
  return (
    <nav className="fixed inset-x-3 bottom-3 z-50 hidden max-[425px]:flex items-center justify-between rounded-2xl border border-white/15 bg-[#081226]/95 px-1.5 py-1.5 shadow-2xl backdrop-blur-2xl">
      {landingItems.map((item) => item.to ? (
        <NavLink
          key={item.label}
          to={localizedPath(item.to, language)}
          className="flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[10px] font-bold text-white/55 transition hover:bg-white/5 hover:text-white active:scale-95"
        >
          <item.icon className="h-[18px] w-[18px]" />
          <span className="truncate">{t(item.label)}</span>
        </NavLink>
      ) : (
        <a
          key={item.label}
          href={item.href}
          className="flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[10px] font-bold text-white/55 transition hover:bg-white/5 hover:text-white active:scale-95"
        >
          <item.icon className="h-[18px] w-[18px]" />
          <span className="truncate">{t(item.label)}</span>
        </a>
      ))}
    </nav>
  )
}

const companyItems = [
  { to: '/panel', label: 'Asosiy', icon: LuLayoutDashboard, end: true },
  { to: '/panel/oquvchilar', label: "O'quvchi", icon: LuUsers },
  { to: '/panel/guruhlar', label: 'Guruh', icon: LuCalendarCheck },
  { to: '/panel/lidlar', label: 'Lidlar', icon: LuTarget },
  { to: '/panel/oylik-tolov', label: 'Oylik', icon: LuWallet },
  { to: '/tolov', label: "To'lov", icon: LuCreditCard }
]

const ownerItems = [
  { to: '/owner', label: 'Asosiy', icon: LuLayoutDashboard, end: true },
  { to: '/owner/markazlar', label: 'Markaz', icon: LuBuilding2 },
  { to: '/owner/tolovlar', label: "To'lov", icon: LuCreditCard },
  { to: '/owner/hisobot', label: 'Hisobot', icon: LuChartNoAxesCombined },
  { to: '/owner/sozlamalar', label: 'Sozlama', icon: LuSettings }
]

export function AppMobileBar({ kind }) {
  const { language, t } = useLanguage()
  const items = kind === 'owner' ? ownerItems : companyItems
  return (
    <nav className="fixed inset-x-3 bottom-3 z-50 hidden max-[767px]:flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white/95 px-1.5 py-1.5 shadow-2xl shadow-slate-900/15 backdrop-blur-2xl">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={localizedPath(item.to, language)}
          end={item.end}
          className={({ isActive }) =>
            `flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[10px] font-bold transition active:scale-95 ${
              isActive ? 'bg-blue-50 text-electric' : 'text-slate-500 hover:bg-slate-50'
            }`
          }
        >
          <item.icon className="h-[18px] w-[18px]" />
          <span className="truncate">{t(item.label)}</span>
        </NavLink>
      ))}
    </nav>
  )
}
