import { NavLink } from 'react-router-dom'
import {
  LuLayoutDashboard, LuUsers, LuCalendarCheck, LuTarget, LuWallet,
  LuCreditCard, LuBuilding2, LuSettings, LuChartNoAxesCombined
} from 'react-icons/lu'
import { localizedPath, useLanguage } from '../lib/language.jsx'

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
    <nav className="app-mobile-bar fixed inset-x-3 bottom-3 z-50 hidden items-center justify-between rounded-2xl border border-slate-200/80 bg-white/95 px-1.5 py-1.5 pb-[max(env(safe-area-inset-bottom),6px)] shadow-2xl shadow-slate-900/15 backdrop-blur-2xl max-[767px]:flex">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={localizedPath(item.to, language)}
          end={item.end}
          className={({ isActive }) =>
            `flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[10px] font-bold transition active:scale-95 ${
              isActive ? 'mobile-tab-active' : 'text-slate-500 hover:bg-slate-50'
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
