import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { toast } from 'sonner'
import Brand from './Brand.jsx'
import { AppMobileBar } from './MobileTabBar.jsx'
import { refreshMe, logout, setAccount } from '../store/authSlice.js'
import { api } from '../lib/api.js'
import { useSupportTelegramLink } from '../lib/useSupportTelegramLink.js'
import ProfileAvatar from './ProfileAvatar.jsx'
import { ROLE_LABELS, initials, money } from '../lib/format.js'
import {
  LuLayoutDashboard, LuUsers, LuCalendarCheck, LuTarget, LuWallet,
  LuChartNoAxesCombined, LuSettings, LuCreditCard, LuBuilding2, LuMessagesSquare,
  LuLogOut, LuMenu, LuX, LuChevronRight, LuChevronDown, LuShieldCheck, LuHeadphones,
  LuClock3, LuCircleAlert, LuStar, LuCamera, LuScanFace, LuShoppingBag, LuAward, LuMapPin, LuEye, LuEyeOff, LuClipboardList, LuCalendarDays
} from 'react-icons/lu'
import { Modal, Spinner } from './ui.jsx'
import { LanguageSelector, localizedPath, useLanguage } from '../lib/language.jsx'
import { isStandaloneApp } from '../lib/appEnvironment.js'
import { toggleAmountsHidden, useAmountsHidden } from '../lib/amountVisibility.js'

const companyNavGroups = [
  {
    id: 'workspace',
    label: 'Ish maydoni',
    icon: LuLayoutDashboard,
    items: [
      { to: '/panel', label: 'Boshqaruv', icon: LuLayoutDashboard, end: true },
      { to: '/panel/kalendar', label: 'Kalendar', icon: LuCalendarDays, feature: 'students', bossOnly: true },
      { to: '/panel/jadval', label: 'Haftalik jadval', icon: LuCalendarDays, feature: 'students', bossOnly: true }
    ]
  },
  {
    id: 'learning',
    label: 'O‘quv jarayoni',
    icon: LuCalendarCheck,
    items: [
      { to: '/panel/oquvchilar', label: "O'quvchilar", icon: LuUsers, feature: 'students' },
      { to: '/panel/guruhlar', label: 'Guruhlar', icon: LuCalendarCheck, feature: 'students' },
      { to: '/panel/individual', label: 'Individual darslar', icon: LuUsers, feature: 'students', bossOnly: true },
      { to: '/panel/davomat', label: 'Davomat', icon: LuScanFace, feature: 'attendance' },
      { to: '/panel/educoin-dokon', label: 'EduCoin do‘koni', icon: LuShoppingBag, feature: 'educoin' },
      { to: '/panel/sertifikatlar', label: 'Sertifikatlar', icon: LuAward, feature: 'certificates' }
    ]
  },
  {
    id: 'finance',
    label: 'Moliya va hisobot',
    icon: LuWallet,
    items: [
      { to: '/panel/oylik-tolov', label: 'Oylik to‘lov', icon: LuCreditCard, feature: 'finance' },
      { to: '/panel/moliya', label: 'Moliya', icon: LuWallet, feature: 'finance' },
      { to: '/panel/hisobotlar', label: 'Hisobotlar', icon: LuChartNoAxesCombined, feature: 'reports' }
    ]
  },
  {
    id: 'growth',
    label: 'Markaz rivoji',
    icon: LuTarget,
    items: [
      { to: '/panel/lidlar', label: 'Lidlar', icon: LuTarget, feature: 'leads' },
      { to: '/panel/xarita', label: 'Xarita', icon: LuMapPin, feature: 'learningCenterMap' },
      { to: '/panel/xarita-arizalar', label: 'Xarita arizalari', icon: LuMapPin, feature: 'learningCenterMap' }
    ]
  },
  {
    id: 'team',
    label: 'Jamoa va filiallar',
    icon: LuShieldCheck,
    items: [
      { to: '/panel/jamoa', label: 'Jamoa', icon: LuShieldCheck, feature: 'team' },
      { to: '/panel/vazifalar', label: 'Xodimlar vazifalari', icon: LuClipboardList, feature: 'team' },
      { to: '/panel/filiallar', label: 'Filiallar', icon: LuBuilding2, feature: 'branches' }
    ]
  },
  {
    id: 'account',
    label: 'Hisob va sozlamalar',
    icon: LuSettings,
    items: [
      { to: '/panel/sozlamalar', label: 'Sozlamalar', icon: LuSettings },
      { to: '/tolov', label: 'Obuna va to‘lov', icon: LuCreditCard }
    ]
  }
]

const ownerNavGroups = [
  {
    id: 'overview',
    label: 'Platforma',
    icon: LuLayoutDashboard,
    items: [{ to: '/owner', label: 'Boshqaruv', icon: LuLayoutDashboard, end: true }]
  },
  {
    id: 'centers',
    label: 'Markazlar',
    icon: LuBuilding2,
    items: [
      { to: '/owner/markazlar', label: 'Markazlar', icon: LuBuilding2 },
      { to: '/owner/xarita-arizalar', label: 'Xarita arizalari', icon: LuMapPin }
    ]
  },
  {
    id: 'operations',
    label: 'Moliya va aloqa',
    icon: LuCreditCard,
    items: [
      { to: '/owner/tolovlar', label: "To'lovlar", icon: LuCreditCard },
      { to: '/owner/xabarlar', label: 'Xabarlar', icon: LuMessagesSquare },
      { to: '/owner/hisobot', label: 'Hisobot', icon: LuChartNoAxesCombined }
    ]
  },
  {
    id: 'settings',
    label: 'Sozlamalar',
    icon: LuSettings,
    items: [{ to: '/owner/sozlamalar', label: 'Sayt sozlamalari', icon: LuSettings }]
  }
]

function SidebarNav({ kind, userRole, subscription, pendingInquiries = 0, onNavigate }) {
  const { language, t } = useLanguage()
  const [collapsed, setCollapsed] = useState({})
  const inquiryPath = kind === 'owner' ? '/owner/xarita-arizalar' : '/panel/xarita-arizalar'
  const groups = kind === 'owner' ? ownerNavGroups : companyNavGroups
  const visibleGroups = groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => kind === 'owner'
        ? true
        : userRole === 'xodim' || !subscription?.active
          ? item.to === '/tolov'
          : (!item.feature || Boolean(subscription?.modules?.[item.feature] ?? subscription?.[item.feature])) &&
            (item.feature !== 'learningCenterMap' || userRole === 'boshliq') &&
            (!item.bossOnly || userRole === 'boshliq'))
    }))
    .filter((group) => group.items.length > 0)
  return (
    <nav className="space-y-2">
      {visibleGroups.map((group) => {
        const isCollapsed = Boolean(collapsed[group.id])
        const groupId = `sidebar-${kind}-${group.id}`
        return (
          <section key={group.id} className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-1.5">
            <button
              type="button"
              aria-expanded={!isCollapsed}
              aria-controls={groupId}
              onClick={() => setCollapsed((current) => ({ ...current, [group.id]: !current[group.id] }))}
              className="flex min-h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-[10px] font-extrabold text-white/55 transition hover:bg-white/[0.05] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky"
            >
              <group.icon className="h-3.5 w-3.5 shrink-0 text-sky/80" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">{t(group.label)}</span>
              <span className="grid h-5 min-w-5 place-items-center rounded-md bg-white/[0.07] px-1 text-[9px] font-bold text-white/40">{group.items.length}</span>
              <LuChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${isCollapsed ? '-rotate-90' : ''}`} aria-hidden="true" />
            </button>
            {!isCollapsed && (
              <div id={groupId} className="mt-1 space-y-0.5">
                {group.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={localizedPath(item.to, language)}
                    end={item.end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `group flex items-center gap-3 rounded-lg px-2.5 py-2 text-[12px] font-bold transition-all duration-200 ${
                        isActive
                          ? 'nav-active'
                          : 'text-white/45 hover:bg-white/[0.06] hover:text-white'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-white/35 group-hover:text-sky'}`} aria-hidden="true" />
                        <span className="flex-1">{t(item.label)}</span>
                        {item.to === inquiryPath && pendingInquiries > 0 && (
                          <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1.5 py-0.5 text-[9px] font-extrabold leading-none text-white shadow-sm" aria-label={`${pendingInquiries} ${t('yangi ariza')}`}>
                            {pendingInquiries > 99 ? '99+' : pendingInquiries}
                          </span>
                        )}
                        {isActive && <LuChevronRight className="h-3.5 w-3.5 text-white/60" aria-hidden="true" />}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            )}
          </section>
        )
      })}
    </nav>
  )
}

function SidebarContent({ kind, account, pendingInquiries = 0, onNavigate }) {
  const { t } = useLanguage()
  const supportLink = useSupportTelegramLink()
  const isOwner = kind === 'owner'
  const subscription = account?.subscription
  return (
    <div className="flex h-full flex-col">
      <div className="px-5 pb-6 pt-5">
        <Brand light to={isOwner ? '/owner' : '/panel'} />
        <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.04] p-3">
          <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-white/30">{t(isOwner ? 'Platforma' : 'Markaz')}</p>
          <p className="mt-1 truncate text-sm font-extrabold text-white">{isOwner ? t('Boshqaruv markazi') : account?.company?.name}</p>
          <div className="mt-1.5 flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span className="text-[10px] font-semibold text-white/40">{t(ROLE_LABELS[account?.user?.role])}</span>
          </div>
        </div>
      </div>
      <div className="no-scrollbar flex-1 overflow-y-auto px-3 pb-4">
        <p className="mb-2 px-3 text-[9px] font-extrabold uppercase tracking-[0.18em] text-white/20">{t('Navigatsiya')}</p>
        <SidebarNav kind={kind} userRole={account?.user?.role} subscription={subscription} pendingInquiries={pendingInquiries} onNavigate={onNavigate} />
      </div>
      <div className="border-t border-white/10 p-4">
        {!isOwner && subscription && (
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[10px] font-bold text-white/35"><LuClock3 className="h-3.5 w-3.5" />{t('Obuna')}</span>
              <span className={`badge ${subscription.frozen ? 'bg-amber-400/10 text-amber-200' : subscription.active ? 'bg-emerald-400/10 text-emerald-300' : 'bg-red-400/10 text-red-300'}`}>{t(subscription.frozen ? 'Obuna muzlatilgan' : subscription.active ? 'Faol' : 'Tugagan')}</span>
            </div>
            <p className="mt-2 text-[11px] font-bold text-white/65">{subscription.frozen ? t('Muzlatilgan') : subscription.active ? `${subscription.daysLeft} ${t('kun qoldi')}` : `${money(subscription.billingAmount ?? subscription.monthlyFee)} ${t('to‘lanishi kerak')}`}</p>
            <Link to="/tolov" className="mt-2 flex items-center gap-1 text-[10px] font-bold text-sky hover:text-white">{t('To‘lov sahifasi')} <LuChevronRight className="h-3 w-3" /></Link>
          </div>
        )}
        <a href={supportLink} target="_blank" rel="noreferrer" className="mt-3 flex items-center gap-2 rounded-xl px-2 py-2 text-[11px] font-semibold text-white/35 transition hover:bg-white/5 hover:text-white">
          <LuHeadphones className="h-4 w-4 text-sky" /> {t('Qo‘llab-quvvatlash')}
        </a>
      </div>
    </div>
  )
}

export default function AppShell({ kind = 'company' }) {
  const { language, t } = useLanguage()
  const { account } = useSelector((state) => state.auth)
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const location = useLocation()
  const amountsHidden = useAmountsHidden()
  const [drawer, setDrawer] = useState(false)
  const [reviewInfo, setReviewInfo] = useState(null)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [reviewDismissed, setReviewDismissed] = useState(false)
  const [reviewRating, setReviewRating] = useState(0)
  const [reviewComment, setReviewComment] = useState('')
  const [savingReview, setSavingReview] = useState(false)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [pendingInquiries, setPendingInquiries] = useState(0)
  const photoInput = useRef(null)
  const isOwner = kind === 'owner'

  useEffect(() => {
    const canSee = isOwner || account?.user?.role === 'boshliq'
    if (!canSee) {
      setPendingInquiries(0)
      return undefined
    }
    let active = true
    const load = async () => {
      try {
        const result = isOwner
          ? await api('/owner/learning-center-inquiries')
          : await api('/company/learning-center')
        if (!active) return
        const list = Array.isArray(result?.inquiries) ? result.inquiries : []
        setPendingInquiries(list.filter((item) => item.status === 'yangi').length)
      } catch {
        /* ignore badge refresh errors */
      }
    }
    load()
    const timer = window.setInterval(load, 60000)
    const refresh = () => load()
    window.addEventListener('focus', refresh)
    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [isOwner, account?.user?.role, location.pathname])

  useEffect(() => {
    dispatch(refreshMe())
  }, [dispatch, location.pathname])

  useEffect(() => {
    if (isOwner || account?.user?.role !== 'boshliq') return undefined
    let active = true
    api('/company/review')
      .then((result) => {
        if (!active) return
        setReviewInfo(result)
        if (result.eligible && !result.review && !reviewDismissed) setReviewOpen(true)
      })
      .catch(() => {})
    return () => { active = false }
  }, [isOwner, account?.user?.role, account?.company?.id, reviewDismissed, location.pathname])

  useEffect(() => {
    setDrawer(false)
  }, [location.pathname])

  const onLogout = async () => {
    await dispatch(logout())
    navigate(isStandaloneApp() ? localizedPath('/kirish', language) : '/')
  }

  const saveReview = async (event) => {
    event.preventDefault()
    setSavingReview(true)
    try {
      const result = await api('/company/review', { method: 'POST', body: { rating: reviewRating, comment: reviewComment } })
      setReviewInfo((current) => ({ ...current, eligible: true, review: result.review }))
      setReviewOpen(false)
      setReviewDismissed(true)
      toast.success(result.message)
    } catch (error) {
      toast.error(error.message)
    } finally {
      setSavingReview(false)
    }
  }

  const uploadProfilePhoto = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 3 * 1024 * 1024) {
      toast.error(t('JPG, PNG yoki WEBP rasm tanlang (3 MB gacha).'))
      return
    }
    const formData = new FormData()
    formData.append('photo', file)
    setUploadingPhoto(true)
    try {
      const result = await api('/company/profile/photo', { method: 'POST', body: formData, isForm: true })
      dispatch(setAccount({ ...account, user: result.user }))
      toast.success(result.message)
    } catch (error) {
      toast.error(error.message)
    } finally {
      setUploadingPhoto(false)
    }
  }

  return (
    <div className={`page-bg min-h-screen ${isOwner ? 'owner-workspace' : 'center-workspace'}`}>
      <aside className="app-sidebar fixed inset-y-0 left-0 z-40 hidden w-[258px] overflow-hidden border-r border-white/10 bg-[#061022] lg:block">
        <div className="pointer-events-none absolute -left-24 top-24 h-72 w-72 rounded-full bg-electric/20 blur-3xl" />
        <div className="relative h-full">
          <SidebarContent kind={kind} account={account} pendingInquiries={pendingInquiries} />
        </div>
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-[90] lg:hidden">
          <button type="button" aria-label={t('Yopish')} className="absolute inset-0 bg-[#020817]/70 backdrop-blur-sm" onClick={() => setDrawer(false)} />
          <div className="app-sidebar mobile-drawer absolute inset-y-0 left-0 w-[280px] bg-[#061022] shadow-2xl">
            <button type="button" onClick={() => setDrawer(false)} className="absolute right-3 top-3 z-10 grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-white/70"><LuX className="h-4 w-4" /></button>
            <SidebarContent kind={kind} account={account} pendingInquiries={pendingInquiries} onNavigate={() => setDrawer(false)} />
          </div>
        </div>
      )}

      <div className="lg:pl-[270px]">
        <header className="app-topbar sticky top-0 z-30 border-b border-white/70 bg-white/70 backdrop-blur-2xl">
          <div className="flex h-[76px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button type="button" onClick={() => setDrawer(true)} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 lg:hidden">
                <LuMenu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-slate-900">{isOwner ? t('Platforma boshqaruvi') : account?.company?.name}</p>
                <p className="truncate text-[10px] font-semibold text-slate-400">{isOwner ? t('EduNur egasi paneli') : `${t(ROLE_LABELS[account?.user?.role])} · ${account?.company?.label || t('markaz')}`}</p>
              </div>
              <button
                type="button"
                onClick={toggleAmountsHidden}
                title={t(amountsHidden ? 'Summalarni ko‘rsatish' : 'Summalarni yashirish')}
                aria-label={t(amountsHidden ? 'Summalarni ko‘rsatish' : 'Summalarni yashirish')}
                aria-pressed={amountsHidden}
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border transition ${amountsHidden ? 'border-electric/30 bg-blue-50 text-electric' : 'border-slate-200 bg-white text-slate-500 hover:border-electric/30 hover:text-electric'}`}
              >
                {amountsHidden ? <LuEyeOff className="h-5 w-5" /> : <LuEye className="h-5 w-5" />}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <LanguageSelector flagOnlyAtSmallWidth />
              {!isOwner && account?.subscription && (
                <div className={`hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[10px] font-bold sm:flex ${account.subscription.frozen ? 'bg-amber-50 text-amber-700' : account.subscription.active ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'}`}>
                  {account.subscription.active ? <LuShieldCheck className="h-3.5 w-3.5" /> : <LuCircleAlert className="h-3.5 w-3.5" />}
                  {account.subscription.frozen ? t('Obuna muzlatilgan') : account.subscription.active ? `${account.subscription.daysLeft} ${t('kun')}` : t('Obuna tugagan')}
                </div>
              )}
              {!isOwner && account?.user?.role === 'boshliq' && reviewInfo?.eligible && (
                <button type="button" onClick={() => {
                  setReviewRating(reviewInfo.review?.rating || 0)
                  setReviewComment(reviewInfo.review?.comment || '')
                  setReviewOpen(true)
                }} className="hidden items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[10px] font-bold text-amber-700 sm:flex">
                  <LuStar className="h-3.5 w-3.5" />{t(reviewInfo.review ? 'Fikrni tahrirlash' : 'Baholash')}
                </button>
              )}
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white py-1 pl-1 pr-2">
                {!isOwner ? (
                  <>
                    <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" capture="user" className="hidden" onChange={uploadProfilePhoto} />
                    <button type="button" onClick={() => photoInput.current?.click()} title={t('Profil rasmini o‘zgartirish')} disabled={uploadingPhoto} className="relative rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric">
                      <ProfileAvatar photo={account?.user?.profilePhoto} name={account?.user?.fullName} className="h-7 w-7" fallbackClassName="bg-gradient-to-br from-electric to-sky text-white" />
                      <span className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full border border-white bg-white text-electric">{uploadingPhoto ? <Spinner className="h-3 w-3" /> : <LuCamera className="h-2.5 w-2.5" />}</span>
                    </button>
                  </>
                ) : (
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-electric to-sky text-[10px] font-extrabold text-white">{initials(account?.user?.fullName)}</span>
                )}
                <div className="hidden max-w-[120px] sm:block">
                  <p className="truncate text-[10px] font-extrabold text-slate-800">{account?.user?.fullName}</p>
                  <p className="text-[9px] text-slate-400">{account?.user?.login}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onLogout}
                title={t('Chiqish')}
                aria-label={t('Chiqish')}
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-500 sm:px-2.5"
              >
                <LuLogOut className="h-4 w-4" />
                <span className="hidden text-[11px] font-bold sm:inline">{t('Chiqish')}</span>
              </button>
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1440px] p-4 pb-24 sm:p-6 sm:pb-24 md:pb-10 lg:p-8">
          <Outlet />
        </main>
      </div>
      <AppMobileBar kind={kind} />
      <Modal
        open={reviewOpen}
        onClose={() => { setReviewOpen(false); setReviewDismissed(true) }}
        title={t('EduNur’ni baholang')}
        description={t('Markazingizdan foydalanish tajribasi haqida qisqacha fikr qoldiring.')}
        size="md"
        footer={
          <>
            <button type="button" className="btn-light" onClick={() => { setReviewOpen(false); setReviewDismissed(true) }}>{t('Keyinroq')}</button>
            <button type="submit" form="company-review-form" disabled={savingReview || !reviewRating} className="btn-primary">
              {savingReview ? <Spinner className="h-4 w-4" /> : <LuStar className="h-4 w-4" />}{t('Fikrni yuborish')}
            </button>
          </>
        }
      >
        <form id="company-review-form" onSubmit={saveReview}>
          <p className="text-center text-[11px] leading-5 text-slate-500">{t('Baho, izoh, ismingiz va markazingiz nomi landing sahifada ommaga ko‘rsatiladi.')}</p>
          <div className="flex justify-center gap-2 py-3" role="group" aria-label={t('1 dan 5 gacha baho')}>
            {[1, 2, 3, 4, 5].map((star) => (
              <button type="button" key={star} onClick={() => setReviewRating(star)} aria-label={`${star} ${t('yulduz')}`} aria-pressed={reviewRating === star}>
                <LuStar className={`h-9 w-9 transition ${star <= reviewRating ? 'fill-amber-400 text-amber-400' : 'text-slate-300 hover:text-amber-300'}`} />
              </button>
            ))}
          </div>
          <label className="mt-3 block">
            <span className="label">{t('Izoh')}</span>
            <textarea className="input min-h-[110px] resize-y" value={reviewComment} onChange={(event) => setReviewComment(event.target.value)} minLength={10} maxLength={1000} placeholder={t('Tajribangiz haqida yozing...')} required />
          </label>
        </form>
      </Modal>
    </div>
  )
}
