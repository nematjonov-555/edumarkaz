import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import Brand from '../components/Brand.jsx'
import ProfileAvatar from '../components/ProfileAvatar.jsx'
import { api, API_BASE } from '../lib/api.js'
import { money } from '../lib/format.js'
import { ButtonSelect } from '../components/ui.jsx'
import EduCoinIcon from '../components/EduCoinIcon.jsx'
import { AchievementIcon, ACHIEVEMENT_LIST, LANDING_ACHIEVEMENT_IDS } from '../lib/achievements.jsx'
import { LanguageSelector, useLanguage } from '../lib/language.jsx'
import { useTheme } from '../lib/theme.jsx'
import {
  LuArrowRight, LuArrowUpRight, LuSparkles, LuCheck, LuShieldCheck, LuUsers, LuWallet,
  LuCalendarCheck, LuChartNoAxesCombined, LuTarget, LuMessageCircle, LuSmartphone, LuLayers,
  LuClock, LuStar, LuQuote, LuChevronDown, LuMenu, LuX, LuTrendingUp, LuZap, LuBellRing,
  LuDatabase, LuLockKeyhole, LuRefreshCcw, LuBadgeCheck, LuBookOpen, LuGraduationCap,
  LuBuilding2, LuPhone, LuMail, LuMapPin, LuSend, LuInstagram, LuCreditCard, LuCheckCheck,
  LuUsersRound, LuFileCheck2, LuClipboardCheck, LuRocket, LuHeartHandshake, LuAward,
  LuGlobe, LuWorkflow, LuPlug, LuGauge, LuUserCheck, LuFileText, LuLoaderCircle, LuNavigation,
  LuMinus, LuPlus, LuNotebookTabs, LuChartPie, LuReceiptText, LuMessagesSquare, LuQrCode,
  LuDoorOpen, LuChevronLeft, LuChevronRight, LuPause, LuPlay
} from 'react-icons/lu'

const NAV = [
  { label: 'Bosh sahifa', href: '#bosh-sahifa' },
  { label: 'Xarita', href: '/xarita' },
  { label: 'Imkoniyatlar', href: '#imkoniyatlar' },
  { label: 'Narxlar', to: '/narxlar' },
  { label: 'Fikrlar', to: '/fikrlar' },
  { label: 'Biz haqimizda', href: '#biz-haqimizda' },
  { label: 'Bog‘lanish', to: '/boglanish' }
]

const IMAGES = {
  classroom: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1200&q=80',
  study: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1200&q=80',
  teacher: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=1200&q=80',
  team: 'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1200&q=80',
  office: 'https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=1200&q=80',
  mobile: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=80',
  books: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=1200&q=80',
  collaboration: 'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=1200&q=80'
}

const DEFAULT_SETTINGS = {
  brandName: 'EduNur',
  tagline: "O'quv markazingiz uchun yagona boshqaruv tizimi",
  phone: '+998 71 200 07 07',
  secondaryPhone: '+998 90 123 45 67',
  email: 'salom@edumarkaz.uz',
  telegram: 'https://t.me/edumarkaz_support',
  address: "Toshkent shahri, Amir Temur ko'chasi 108, 4-qavat",
  workingHours: 'Dushanba–Shanba, 09:00–19:00',
  instagram: 'https://instagram.com/edumarkaz',
  heroStudents: 0,
  heroCenters: 0,
  heroCities: 0,
  pricingTitle: 'Markazingiz hajmiga mos tarif',
  pricingDescription: 'Yashirin to‘lovlar yo‘q. Tarifni istalgan vaqtda o‘zgartirish mumkin.',
  pricingMonthlyLabel: 'Oylik',
  pricingYearlyLabel: 'Yillik',
  pricingYearlyDiscount: 15,
  pricingFootnote: 'Barcha tariflar 14 kunlik bepul sinovni o‘z ichiga oladi. Karta talab qilinmaydi.',
  pricingPlans: [
    { id: 'starter', name: 'Boshlang‘ich', monthlyPrice: 499000, description: 'Endi boshlayotgan kichik markazlar uchun.', features: ['50 tagacha o‘quvchi', '3 ta xodim hisobi', 'CRM va davomat', 'Asosiy moliya hisoboti', 'Telegram qo‘llab-quvvatlash'], studentPortal: false, educoin: false, cta: 'Boshlash', popular: false, badge: 'Eng ommabop' },
    { id: 'standard', name: 'Standart', monthlyPrice: 899000, description: 'O‘sayotgan markazlar uchun eng ommabop tanlov.', features: ['200 tagacha o‘quvchi', '10 ta xodim hisobi', 'To‘liq CRM + ERP', 'Ota-ona eslatmalari', 'Kengaytirilgan hisobotlar', 'Ustuvor qo‘llab-quvvatlash'], studentPortal: true, educoin: false, cta: 'Tanlash', popular: true, badge: 'Eng ommabop' },
    { id: 'premium', name: 'Premium', monthlyPrice: 1490000, description: 'Ko‘p filialli va yirik o‘quv markazlari uchun.', features: ['Cheksiz o‘quvchi', '30 ta xodim hisobi', 'Filiallar boshqaruvi', 'SMS integratsiyasi', 'Shaxsiy menejer', 'API va webhook'], studentPortal: true, educoin: true, cta: 'Bog‘lanish', popular: false, badge: 'Eng ommabop' }
  ]
}

function AnimatedCounter({ value, suffix = '' }) {
  const counterRef = useRef(null)
  const [count, setCount] = useState(0)

  useEffect(() => {
    const target = Math.max(0, Number(value) || 0)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setCount(target)
      return undefined
    }

    let frame = 0
    let started = false
    const element = counterRef.current
    if (!element) return undefined
    const start = () => {
      if (started) return
      started = true
      const startTime = performance.now()
      const animate = (time) => {
        const progress = Math.min((time - startTime) / 1600, 1)
        setCount(target * (1 - (1 - progress) ** 3))
        if (progress < 1) frame = window.requestAnimationFrame(animate)
      }
      frame = window.requestAnimationFrame(animate)
    }

    if (!('IntersectionObserver' in window)) {
      start()
      return () => window.cancelAnimationFrame(frame)
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      start()
    }, { threshold: 0.3 })
    observer.observe(element)
    return () => {
      observer.disconnect()
      window.cancelAnimationFrame(frame)
    }
  }, [value])

  return (
    <span ref={counterRef}>
      {new Intl.NumberFormat('uz-UZ', { maximumFractionDigits: 1 }).format(count)}{suffix}
    </span>
  )
}

function Section({ id, children, className = '' }) {
  return (
    <section id={id} data-reveal className={`relative py-20 sm:py-24 ${className}`}>
      {children}
    </section>
  )
}

function SectionHead({ eyebrow, title, text, center = false, className = '' }) {
  const { t } = useLanguage()
  return (
    <div className={`${center ? 'mx-auto max-w-3xl text-center' : 'max-w-2xl'} ${className}`}>
      {eyebrow && (
        <span className="eyebrow">
          <LuSparkles className="h-3.5 w-3.5" />
          {t(eyebrow)}
        </span>
      )}
      <h2 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl lg:text-[44px]">
        {t(title)}
      </h2>
      {text && <p className="mt-4 text-[15px] leading-7 text-white/55 sm:text-base">{t(text)}</p>}
    </div>
  )
}

function IconTile({ icon: Icon, tone = 'blue' }) {
  const tones = {
    blue: 'bg-electric/15 text-sky',
    green: 'bg-emerald-400/10 text-emerald-300',
    amber: 'bg-amber-400/10 text-amber-300',
    violet: 'bg-violet-400/10 text-violet-300'
  }
  return (
    <div className={`grid h-11 w-11 place-items-center rounded-xl ${tones[tone]}`}>
      <Icon className="h-5 w-5" />
    </div>
  )
}

function FloatingChart() {
  const bars = [42, 58, 49, 72, 64, 88, 78, 96, 84, 108, 99, 122]
  return (
    <div className="mt-5 flex h-28 items-end gap-1.5">
      {bars.map((height, index) => (
        <div key={index} className="group relative flex-1">
          <div
            className={`w-full rounded-t-md transition-all duration-300 group-hover:bg-sky ${index === bars.length - 1 ? 'bg-sky' : 'bg-electric/50'}`}
            style={{ height: `${(height / 122) * 100}%` }}
          />
        </div>
      ))}
    </div>
  )
}

function DashboardPreview() {
  const { t } = useLanguage()
  return (
    <div className="landing-preview-card relative mx-auto max-w-[560px]">
      <div className="absolute -right-4 bottom-20 z-10 hidden rounded-2xl border border-white/15 bg-[#0a1730]/92 p-3.5 shadow-2xl backdrop-blur-xl sm:block animate-float" style={{ animationDelay: '1.2s' }}>
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-electric/20 text-sky">
            <LuUsers className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-white/40">{t("Bugun darsda")}</p>
            <p className="text-sm font-extrabold text-white">{t("186 o‘quvchi")}</p>
          </div>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[26px] border border-white/15 bg-gradient-to-b from-white/[0.12] to-white/[0.035] p-2 shadow-2xl shadow-electric/20 backdrop-blur-2xl">
        <div className="overflow-hidden rounded-[20px] border border-white/10 bg-[#071122]/95">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-400/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
            </div>
            <span className="rounded-md border border-white/10 bg-white/5 px-2 py-1 text-[9px] font-bold text-white/35">{t("app.edumarkaz.uz")}</span>
            <span className="h-5 w-5 rounded-md bg-white/5" />
          </div>
          <div className="flex">
            <div className="hidden w-16 shrink-0 flex-col items-center gap-3 border-r border-white/10 py-4 sm:flex">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-electric text-white"><LuGraduationCap className="h-4 w-4" /></span>
              {[LuLayers, LuUsers, LuCalendarCheck, LuWallet, LuChartNoAxesCombined].map((Icon, i) => (
                <span key={i} className={`grid h-8 w-8 place-items-center rounded-lg ${i === 1 ? 'bg-white/10 text-white' : 'text-white/30'}`}><Icon className="h-4 w-4" /></span>
              ))}
            </div>
            <div className="min-w-0 flex-1 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-white/35">{t("Boshqaruv paneli")}</p>
                  <p className="mt-0.5 text-base font-extrabold text-white">{t("Xush kelibsiz, Muhammadali")}</p>
                </div>
                <span className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[9px] font-bold text-white/45">{t("Sentabr 2026")}</span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {[
                  { label: "O'quvchilar", value: '428', tone: 'text-sky' },
                  { label: 'Faol guruh', value: '24', tone: 'text-emerald-300' },
                  { label: 'Oylik tushum', value: '86.4 mln', tone: 'text-white' }
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border border-white/10 bg-white/[0.045] p-2.5">
                    <p className="text-[8px] font-bold uppercase tracking-wide text-white/35">{t(item.label)}</p>
                    <p className={`mt-1 text-sm font-extrabold ${item.tone}`}>{item.value}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-[1.3fr_.8fr]">
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-bold text-white/70">{t("Tushum dinamikasi")}</p>
                    <span className="rounded bg-emerald-400/10 px-1.5 py-0.5 text-[8px] font-bold text-emerald-300">{t("+18.4%")}</span>
                  </div>
                  <FloatingChart />
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                  <p className="text-[10px] font-bold text-white/70">{t("Yangi lidlar")}</p>
                  <div className="mt-2 space-y-2">
                    {[
                      ['Sardor A.', 'Telegram', 'bg-sky'],
                      ['Madina K.', 'Instagram', 'bg-emerald-400'],
                      ['Javohir T.', 'Tavsiya', 'bg-amber-400']
                    ].map(([name, src, dot]) => (
                      <div key={name} className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-[9px] font-semibold text-white/65"><span className={`h-1.5 w-1.5 rounded-full ${dot}`} />{name}</span>
                        <span className="text-[8px] text-white/30">{t(src)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 rounded-lg bg-electric/15 px-2 py-1.5 text-[8px] font-bold text-sky">{t("+12 ta yangi so‘rov")}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="absolute -bottom-8 left-1/2 h-24 w-4/5 -translate-x-1/2 rounded-full bg-electric/25 blur-3xl" />
    </div>
  )
}

function Hero({ settings }) {
  const { t } = useLanguage()
  const pricingEnabled = settings.pricingEnabled !== false
  const trackPreviewPointer = (event) => {
    if (event.pointerType === 'touch') return
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width
    const y = (event.clientY - bounds.top) / bounds.height
    event.currentTarget.style.setProperty('--tilt-x', `${((0.5 - y) * 9).toFixed(2)}deg`)
    event.currentTarget.style.setProperty('--tilt-y', `${((x - 0.5) * 12).toFixed(2)}deg`)
    event.currentTarget.style.setProperty('--preview-x', `${((x - 0.5) * 8).toFixed(1)}px`)
    event.currentTarget.style.setProperty('--preview-y', `${((y - 0.5) * 8).toFixed(1)}px`)
  }
  const resetPreviewPointer = (event) => {
    event.currentTarget.style.setProperty('--tilt-x', '0deg')
    event.currentTarget.style.setProperty('--tilt-y', '0deg')
    event.currentTarget.style.setProperty('--preview-x', '0px')
    event.currentTarget.style.setProperty('--preview-y', '0px')
  }
  return (
    <section id="bosh-sahifa" className="relative overflow-hidden pt-28 sm:pt-32 lg:pt-36">
      <div className="pointer-events-none absolute inset-0 grid-lines opacity-50 max-[425px]:hidden" />
      <div className="pointer-events-none absolute -left-40 top-20 h-[420px] w-[420px] rounded-full bg-electric/20 blur-[120px]" />
      <div className="pointer-events-none absolute -right-32 top-0 h-[420px] w-[420px] rounded-full bg-sky/10 blur-[120px]" />
      <div className="section relative">
        <div className="grid items-center gap-14 lg:grid-cols-[1.02fr_.98fr]">
          <div data-reveal-item data-reveal-from="left">
            <div className="flex flex-wrap items-center gap-2">
              <span className="eyebrow"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />{t('O‘quv markazlari uchun №1 CRM/ERP')}</span>
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-bold text-white/45">{t('Yangi avlod platformasi')}</span>
            </div>
            <h1 className="mt-6 text-[42px] font-extrabold leading-[1.05] tracking-[-0.04em] text-white sm:text-6xl lg:text-[68px]">
              {t('Markazingizni')}{' '}
              <span className="bg-gradient-to-r from-[#ff8ad8] via-[#ffd23f] to-[#c6f432] bg-clip-text text-transparent">{t('bitta ekranda')}</span>{' '}
              {t('boshqaring.')}
            </h1>
            <p className="mt-6 max-w-xl text-[15px] leading-7 text-white/60 sm:text-lg sm:leading-8">
              {t('Lidlardan to‘lovgacha, davomatdan hisobotgacha — o‘quv markazingizning barcha jarayonlari bir tizimda. Excel, daftar va tarqoq chatlardan voz keching.')}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={pricingEnabled ? '/boglanish' : '/bepul'} className="btn-primary h-12 px-6 text-[15px]">
                {t(pricingEnabled ? 'Bepul demo olish' : 'Bepul ro‘yxatdan o‘tish')} <LuArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/kirish" className="btn-ghost h-12 px-6 text-[15px]">
                {t('Tizimga kirish')} <LuArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-7 flex flex-wrap gap-x-6 gap-y-3 text-xs font-semibold text-white/45">
              {['14 kun bepul sinov', 'Karta talab qilinmaydi', 'O‘zbek tilida qo‘llab-quvvatlash'].map((item) => (
                <span key={item} className="flex items-center gap-1.5"><LuCheck className="h-3.5 w-3.5 text-emerald-300" />{t(item)}</span>
              ))}
            </div>
          </div>
          <div
            data-reveal-item
            data-reveal-from="right"
            className="landing-preview-stage relative"
            onPointerMove={trackPreviewPointer}
            onPointerLeave={resetPreviewPointer}
          >
            <div className="landing-orbit" aria-hidden="true" />
            <div className="landing-orbit landing-orbit-reverse" aria-hidden="true" />
            <DashboardPreview />
          </div>
        </div>

        <div data-reveal-item data-reveal-from="up" className="mb-4 mt-16 grid grid-cols-2 gap-3 border-t border-white/10 pt-8 sm:grid-cols-4 sm:gap-6">
          {[
            { value: Number(settings.heroCenters || 0), label: 'Faol o‘quv markazi' },
            { value: Number(settings.heroStudents || 0), label: 'Boshqarilayotgan o‘quvchi' },
            { value: 99.9, suffix: '%', label: 'Tizim ishonchliligi' },
            { value: Number(settings.heroCities || 0), label: 'Shaharda qo‘llanmoqda' }
          ].map((stat) => (
            <div key={stat.label}>
              <p className="text-2xl font-extrabold text-white sm:text-3xl"><AnimatedCounter value={stat.value} suffix={stat.suffix} /></p>
              <p className="mt-1 text-xs font-medium text-white/40">{t(stat.label)}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function CarouselVisual({ kind, t }) {
  const shell = 'relative mx-auto w-full min-w-0 max-w-[420px]'
  if (kind === 'overview') {
    return (
      <div className={shell}>
        <div className="carousel-clay-halo absolute -inset-4" aria-hidden="true" />
        <div className="carousel-clay-visual p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/35">{t("Bugungi ko‘rsatkichlar")}</p>
              <p className="mt-1 text-base font-extrabold text-white sm:text-lg">{t("Markaz holati")}</p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/20 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-extrabold text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />{t("Real vaqtda")}
            </span>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {[
              { icon: LuUsers, label: 'O‘quvchilar', value: '248' },
              { icon: LuCalendarCheck, label: 'Davomat', value: '94%' },
              { icon: LuWallet, label: 'Tushum', value: '28.4 mln' }
            ].map((item) => (
              <div key={item.label} className="rounded-2xl border border-white/10 bg-white/[0.04] p-2.5 sm:p-3">
                <item.icon className="h-4 w-4 text-sky" aria-hidden="true" />
                <p className="mt-2 text-sm font-extrabold text-white sm:text-base">{t(item.value)}</p>
                <p className="mt-0.5 text-[9px] font-semibold text-white/35">{t(item.label)}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
            <div className="flex items-center justify-between text-[10px] font-bold text-white/40">
              <span>{t("Haftalik o‘sish")}</span><span className="text-sky">+12%</span>
            </div>
            <div className="mt-3 flex h-20 items-end gap-1.5 sm:h-24" aria-hidden="true">
              {[38, 52, 47, 65, 60, 78, 72, 92].map((height, index) => (
                <span key={index} className={`flex-1 rounded-t-md ${index === 7 ? 'bg-gradient-to-t from-electric to-sky' : 'bg-white/15'}`} style={{ height: `${height}%` }} />
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }
  if (kind === 'parents') {
    return (
      <div className={shell}>
        <div className="carousel-clay-halo absolute -inset-4" aria-hidden="true" />
        <div className="carousel-clay-visual p-4 sm:p-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-electric/15 text-sky"><LuSend className="h-4 w-4" aria-hidden="true" /></span>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-white">{t("Telegram xabarlari")}</p>
              <p className="mt-0.5 text-[10px] font-semibold leading-4 text-white/35">{t("Ota-onalar uchun avtomatik xabarlar")}</p>
            </div>
            <span className="ml-auto shrink-0 rounded-full border border-emerald-300/20 bg-emerald-400/10 px-2.5 py-1 text-[9px] font-extrabold text-emerald-300">{t("Avtomatik")}</span>
          </div>
          <div className="mt-4 space-y-2.5">
            {[
              { icon: LuCalendarCheck, title: 'Davomat', text: 'Aziza bugun darsga kirdi', time: '09:02', tone: 'bg-electric/15 text-sky' },
              { icon: LuWallet, title: 'To‘lov eslatmasi', text: 'Sentabr to‘lovi qabul qilindi — 850 000 so‘m', time: '09:05', tone: 'bg-emerald-400/10 text-emerald-300' }
            ].map((message) => (
              <div key={message.time} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${message.tone}`}><message.icon className="h-4 w-4" aria-hidden="true" /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-extrabold uppercase tracking-wide text-white/40">{t(message.title)}</p>
                    <span className="shrink-0 text-[9px] font-bold text-white/30">{message.time}</span>
                  </div>
                  <p className="mt-1 text-xs font-bold leading-5 text-white/75">{t(message.text)}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-300/15 bg-emerald-400/10 px-3 py-2.5 text-[10px] font-bold text-emerald-300">
            <LuCheckCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{t("Ota-ona xabarni darhol oladi")}
            <span className="ml-auto rounded-md bg-white/10 px-2 py-0.5 text-white">24/7</span>
          </div>
        </div>
      </div>
    )
  }
  if (kind === 'finance') {
    return (
      <div className={shell}>
        <div className="carousel-clay-halo absolute -inset-4" aria-hidden="true" />
        <div className="carousel-clay-visual p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/35">{t("Sentabr moliyasi")}</p>
              <p className="mt-2 text-2xl font-extrabold text-white">{t("28.4 mln")} <span className="text-xs font-bold text-white/35">{t("so‘m")}</span></p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-300/20 bg-emerald-400/10 px-2.5 py-1 text-[10px] font-extrabold text-emerald-300">
              <LuTrendingUp className="h-3 w-3" aria-hidden="true" />{t("+18% o‘sish")}
            </span>
          </div>
          <div className="mt-4 flex h-28 items-end gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-3 pb-3 pt-4" aria-hidden="true">
            {[34, 48, 42, 61, 56, 74, 88].map((height, index) => (
              <span key={index} className={`flex-1 rounded-t-lg ${index === 6 ? 'bg-gradient-to-t from-amber-400 to-amber-300' : 'bg-white/15'}`} style={{ height: `${height}%` }} />
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
              <p className="text-[9px] font-bold uppercase tracking-wide text-white/35">{t("Qarzdorlik")}</p>
              <p className="mt-1 text-lg font-extrabold text-emerald-300">-18%</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
              <p className="text-[9px] font-bold uppercase tracking-wide text-white/35">{t("To‘langan")}</p>
              <p className="mt-1 text-lg font-extrabold text-sky">86%</p>
            </div>
          </div>
        </div>
      </div>
    )
  }
  if (kind === 'education') {
    return (
      <div className={shell}>
        <div className="carousel-clay-halo absolute -inset-4" aria-hidden="true" />
        <div className="carousel-clay-visual p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-electric/15 text-sm font-black text-sky">AK</span>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-white">Aziza Karimova</p>
              <p className="mt-0.5 truncate text-[10px] font-semibold text-white/35">{t("Frontend kursi · 2-guruh")}</p>
            </div>
            <span className="ml-auto shrink-0 rounded-full border border-emerald-300/20 bg-emerald-400/10 px-2.5 py-1 text-[9px] font-extrabold text-emerald-300">{t("Faol")}</span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
              <p className="text-[9px] font-bold uppercase tracking-wide text-white/35">{t("Test natijasi")}</p>
              <p className="mt-1 text-2xl font-extrabold text-white">9/10</p>
              <p className="mt-0.5 text-[10px] font-semibold text-white/45">{t("JavaScript asoslari")}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
              <p className="text-[9px] font-bold uppercase tracking-wide text-white/35">EduCoin</p>
              <p className="mt-1 flex items-center gap-1.5 text-2xl font-extrabold text-amber-300"><LuSparkles className="h-4 w-4" aria-hidden="true" />340</p>
              <p className="mt-0.5 text-[10px] font-semibold text-white/45">{t("+120 bu hafta")}</p>
            </div>
          </div>
          <div className="mt-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
            <div className="flex items-center justify-between text-[10px] font-bold text-white/45">
              <span>{t("Kurs davomiyligi")}</span><span className="text-sky">78%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
              <div className="h-full w-[78%] rounded-full bg-gradient-to-r from-electric to-sky" />
            </div>
          </div>
        </div>
      </div>
    )
  }
  return (
    <div className={shell}>
      <div className="carousel-clay-halo absolute -inset-4" aria-hidden="true" />
      <div className="carousel-clay-visual p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-400/10 text-emerald-300"><LuShieldCheck className="h-5 w-5" aria-hidden="true" /></span>
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-white">{t("Tizim himoyasi")}</p>
            <p className="mt-0.5 truncate text-[10px] font-semibold text-white/35">{t("Ma’lumotlar xavfsiz saqlanadi")}</p>
          </div>
          <span className="ml-auto shrink-0 rounded-full border border-emerald-300/20 bg-emerald-400/10 px-2.5 py-1 text-[9px] font-extrabold text-emerald-300">{t("Faol")}</span>
        </div>
        <div className="mt-4 space-y-2">
          {['2FA yoqilgan', '7 ta rol uchun ruxsatlar', 'Har kuni zaxira nusxa'].map((item) => (
            <div key={item} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-3 text-xs font-bold text-white/70">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-400/10 text-emerald-300"><LuCheck className="h-3.5 w-3.5" aria-hidden="true" /></span>
              {t(item)}
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-sky/20 bg-sky/[0.06] px-3 py-2.5 text-[10px] font-bold text-sky">
          <span>{t("Oxirgi tekshiruv: hozir")}</span>
          <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />{t("Barqaror")}</span>
        </div>
      </div>
    </div>
  )
}

const CAROUSEL_AUTOPLAY_MS = 6500

function InfoCarouselSection({ pricingEnabled = true }) {
  const { t } = useLanguage()
  const [activeIndex, setActiveIndex] = useState(0)
  const [direction, setDirection] = useState('next')
  const [paused, setPaused] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [focusPaused, setFocusPaused] = useState(false)
  const [inView, setInView] = useState(true)
  const [pageVisible, setPageVisible] = useState(true)
  const [reduceMotion, setReduceMotion] = useState(false)
  const carouselRef = useRef(null)
  const pointerStartRef = useRef(null)
  const slides = [
    {
      icon: LuLayers,
      visual: 'overview',
      category: 'Boshqaruv',
      title: 'Butun markaz bitta ekranda',
      text: 'Lidlar, o‘quvchilar, guruhlar, davomat, to‘lovlar va hisobotlar bir-biriga bog‘langan yagona tizimda.',
      points: ['CRM va ERP bir platformada', 'Har bir rol uchun alohida panel', 'Ma’lumotlar real vaqtda yangilanadi'],
      stat: { value: '7 ta rol', label: 'bitta tizimda' },
      cta: { label: 'Imkoniyatlarni ko‘rish', href: '#imkoniyatlar' },
      accent: { icon: 'bg-electric/15 text-sky', pill: 'border-sky/30 bg-sky/10 text-sky' }
    },
    {
      icon: LuMessageCircle,
      visual: 'parents',
      category: 'Ota-onalar',
      title: 'Ota-onalar Telegramda xabardor',
      text: 'Davomat, baho va to‘lov eslatmalari ota-onaga avtomatik yuboriladi — qo‘ng‘iroq va daftar kerak emas.',
      points: ['Darsga kirish darhol xabar bo‘ladi', 'To‘lov eslatmalari avtomatik yuboriladi', 'Ota-ona portali barcha qurilmada ishlaydi'],
      stat: { value: '3x tezroq', label: 'ota-ona bilan aloqa' },
      cta: { label: 'Ekotizimni ko‘rish', href: '#ecosystem' },
      accent: { icon: 'bg-emerald-400/10 text-emerald-300', pill: 'border-emerald-300/20 bg-emerald-400/10 text-emerald-300' }
    },
    {
      icon: LuWallet,
      visual: 'finance',
      category: 'Moliya',
      title: 'Har bir so‘m nazoratda',
      text: 'To‘lovlar, qarzdorlik, xarajatlar va oylik hisobotlar avtomatik shakllanadi. Kassa va filiallar bo‘yicha aniq ko‘rinish.',
      points: ['Naqd, karta va onlayn to‘lovlar', 'Qarzdorlar ro‘yxati avtomatik shakllanadi', 'Chek va QR orqali tekshiruv'],
      stat: { value: '100%', label: 'shaffof moliya' },
      cta: { label: 'Panelni jonli ko‘rish', href: '#jonli-panel' },
      accent: { icon: 'bg-amber-400/10 text-amber-300', pill: 'border-amber-300/20 bg-amber-400/10 text-amber-300' }
    },
    {
      icon: LuGraduationCap,
      visual: 'education',
      category: 'Ta’lim',
      title: 'O‘qish natijalari o‘sadi',
      text: 'O‘qituvchilar davomat va baholarni tez kiritadi, o‘quvchilar testlar, jadval va EduCoin orqali motivatsiya oladi.',
      points: ['Onlayn testlar va avtomatik baholash', 'EduCoin va yutuqlar tizimi', 'O‘quvchi portali va qulay jadval'],
      stat: { value: '+24%', label: 'davomat o‘sishi' },
      cta: { label: 'EduCoin haqida', href: '#educoin' },
      accent: { icon: 'bg-violet-400/10 text-violet-300', pill: 'border-violet-300/20 bg-violet-400/10 text-violet-300' }
    },
    {
      icon: LuShieldCheck,
      visual: 'security',
      category: 'Ishonch',
      title: 'Xavfsiz va tez ishga tushadi',
      text: 'Ma’lumotlar himoyalangan, rollar aniq ajratilgan. 14 kunlik bepul sinov va 1 kunda ishga tushirish yordami bilan boshlang.',
      points: ['2FA va rollarga asoslangan ruxsatlar', 'Har bir amal tarixi audit jurnalida', 'Bepul sinov — karta talab qilinmaydi'],
      stat: { value: '99.9%', label: 'tizim ishonchliligi' },
      cta: { label: 'Bepul demo olish', href: '#boglanish' },
      accent: { icon: 'bg-emerald-400/10 text-emerald-300', pill: 'border-emerald-300/20 bg-emerald-400/10 text-emerald-300' }
    }
  ]
  const total = slides.length
  const activeSlide = slides[activeIndex]
  const SlideIcon = activeSlide.icon
  const isLastSlide = activeIndex === total - 1
  const ctaLabel = isLastSlide
    ? (pricingEnabled ? 'Bepul demo olish' : 'Bepul ro‘yxatdan o‘tish')
    : activeSlide.cta.label
  const ctaHref = isLastSlide ? (pricingEnabled ? '/boglanish' : '/bepul') : activeSlide.cta.href
  const autoPaused = paused || hovered || focusPaused || !inView || !pageVisible || reduceMotion
  const isRotating = !autoPaused

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduceMotion(media.matches)
    update()
    media.addEventListener?.('change', update)
    return () => media.removeEventListener?.('change', update)
  }, [])

  useEffect(() => {
    const onVisibilityChange = () => setPageVisible(!document.hidden)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => document.removeEventListener('visibilitychange', onVisibilityChange)
  }, [])

  useEffect(() => {
    const node = carouselRef.current
    if (!node || !('IntersectionObserver' in window)) return undefined
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.2 })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (autoPaused) return undefined
    const timer = window.setTimeout(() => {
      setDirection('next')
      setActiveIndex((current) => (current + 1) % total)
    }, CAROUSEL_AUTOPLAY_MS)
    return () => window.clearTimeout(timer)
  }, [activeIndex, autoPaused, total])

  const goTo = (index) => {
    if (index === activeIndex) return
    setDirection(index > activeIndex ? 'next' : 'prev')
    setActiveIndex(index)
  }
  const showNext = () => {
    setDirection('next')
    setActiveIndex((current) => (current + 1) % total)
  }
  const showPrev = () => {
    setDirection('prev')
    setActiveIndex((current) => (current - 1 + total) % total)
  }
  const handleKeyDown = (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      showPrev()
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      showNext()
    } else if (event.key === 'Home') {
      event.preventDefault()
      goTo(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      goTo(total - 1)
    }
  }
  const handleFocus = (event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setFocusPaused(true)
  }
  const handleBlur = (event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setFocusPaused(false)
  }
  const handlePointerDown = (event) => {
    if (event.target.closest?.('a, button')) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    pointerStartRef.current = { x: event.clientX, y: event.clientY }
  }
  const handlePointerUp = (event) => {
    const start = pointerStartRef.current
    pointerStartRef.current = null
    if (!start || event.target.closest?.('a, button')) return
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return
    setPaused(true)
    if (dx < 0) showNext()
    else showPrev()
  }
  const toggleRotation = () => {
    if (isRotating) {
      setPaused(true)
      return
    }
    setPaused(false)
    setFocusPaused(false)
    setHovered(false)
  }
  const slideClass = reduceMotion ? '' : direction === 'prev' ? 'landing-carousel-slide-prev' : 'landing-carousel-slide-next'

  return (
    <Section id="bir-qarashda" className="scroll-mt-[68px]">
      <div className="section">
        <div
          ref={carouselRef}
          role="region"
          aria-roledescription={t('Karusel')}
          aria-label={t('EduNur haqida foydali ma’lumotlar karuseli')}
          onKeyDown={handleKeyDown}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocus={handleFocus}
          onBlur={handleBlur}
          className="carousel-clay relative overflow-hidden p-5 sm:p-7 lg:p-10"
        >
          <div className="carousel-clay-blob carousel-clay-blob-a" aria-hidden="true" />
          <div className="carousel-clay-blob carousel-clay-blob-b" aria-hidden="true" />

          <div className="relative flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <SectionHead
              eyebrow="Bir qarashda"
              title="EduNur bir qarashda"
              text="Platforma, ota-onalar, moliya va ta’lim jarayoni haqida eng muhim ma’lumotlar — bitta karuselda."
              className="max-w-2xl"
            />
            <span className="carousel-clay-pill self-start lg:self-end" aria-hidden="true">
              <span className="carousel-clay-pill-dot" aria-hidden="true" />
              {t('5 ta bo‘lim')}
            </span>
          </div>

          <div
            className="relative mt-8 touch-pan-y"
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={() => { pointerStartRef.current = null }}
          >
            <div
              key={`${activeIndex}-${direction}`}
              id="landing-carousel-slide"
              role="group"
              aria-roledescription={t('Slayd')}
              aria-label={`${activeIndex + 1} / ${total}: ${t(activeSlide.title)}`}
              className={`grid grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,.98fr)] ${slideClass}`}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`carousel-clay-chip ${activeSlide.accent.pill}`}>
                    <SlideIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    {t(activeSlide.category)}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/30">{t('EduNur bir qarashda')}</span>
                </div>
                <h3 className="mt-4 text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-3xl lg:text-[34px]">{t(activeSlide.title)}</h3>
                <p className="mt-4 max-w-xl text-sm leading-7 text-white/55 sm:text-[15px]">{t(activeSlide.text)}</p>
                <ul className="mt-6 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
                  {activeSlide.points.map((point) => (
                    <li key={point} className="flex items-start gap-2.5 text-xs font-semibold leading-5 text-white/70 sm:text-[13px]">
                      <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${activeSlide.accent.icon}`}>
                        <LuCheck className="h-3 w-3" aria-hidden="true" />
                      </span>
                      <span>{t(point)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-7 flex flex-wrap items-center gap-4">
                  {isLastSlide ? (
                    <Link to={ctaHref} className="btn-primary h-11 gap-2 rounded-2xl px-5 text-xs font-extrabold">
                      {t(ctaLabel)} <LuArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  ) : (
                    <a href={ctaHref} className="btn-primary h-11 gap-2 rounded-2xl px-5 text-xs font-extrabold">
                      {t(ctaLabel)} <LuArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                  <div className="border-l border-white/10 pl-4">
                    <p className="text-xl font-extrabold leading-none text-white sm:text-2xl">{t(activeSlide.stat.value)}</p>
                    <p className="mt-1.5 text-[10px] font-bold uppercase tracking-wide text-white/35">{t(activeSlide.stat.label)}</p>
                  </div>
                </div>
              </div>
              <div className="min-w-0" aria-hidden="true">
                <CarouselVisual kind={activeSlide.visual} t={t} />
              </div>
            </div>
          </div>

          <p className="sr-only" aria-live={autoPaused ? 'polite' : 'off'} aria-atomic="true">
            {t('Slayd')} {activeIndex + 1} / {total}: {t(activeSlide.title)}
          </p>

          <div className="relative mt-8 border-t border-white/10 pt-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap gap-2" role="group" aria-label={t('Slaydlar')}>
                {slides.map((slide, index) => {
                  const active = activeIndex === index
                  return (
                    <button
                      key={slide.category}
                      type="button"
                      onClick={() => goTo(index)}
                      aria-label={`${t('Slayd')} ${index + 1}: ${t(slide.category)}`}
                      aria-pressed={active}
                      aria-controls="landing-carousel-slide"
                      className={`carousel-clay-tab ${active ? 'is-active' : ''}`}
                    >
                      <span>{String(index + 1).padStart(2, '0')}</span>
                      <span className="hidden sm:inline">{t(slide.category)}</span>
                    </button>
                  )
                })}
              </div>
              <div className="flex items-center justify-between gap-2 sm:justify-end">
                <span className="carousel-clay-counter mr-1 sm:mr-2" aria-hidden="true">
                  {String(activeIndex + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={showPrev}
                  aria-label={t('Oldingi slayd')}
                  className="carousel-clay-icon-btn"
                >
                  <LuChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={toggleRotation}
                  disabled={reduceMotion}
                  aria-label={reduceMotion ? t('Harakatni kamaytirish yoqilgan') : isRotating ? t('Aylanishni to‘xtatish') : t('Aylanishni davom ettirish')}
                  title={reduceMotion ? t('Harakatni kamaytirish yoqilgan') : t(isRotating ? 'Aylanishni to‘xtatish' : 'Aylanishni davom ettirish')}
                  className="carousel-clay-icon-btn is-accent"
                >
                  {isRotating ? <LuPause className="h-4 w-4" aria-hidden="true" /> : <LuPlay className="h-4 w-4" aria-hidden="true" />}
                </button>
                <button
                  type="button"
                  onClick={showNext}
                  aria-label={t('Keyingi slayd')}
                  className="carousel-clay-icon-btn"
                >
                  <LuChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="carousel-clay-progress mt-4" aria-hidden="true">
              <div
                className="carousel-clay-progress-fill"
                style={{ width: `${((activeIndex + 1) / total) * 100}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </Section>
  )
}

function OverviewSection() {
  const { t } = useLanguage()
  return (
    <Section className="border-y border-white/[0.07] bg-white/[0.018]">
      <div className="section">
        <div className="grid gap-12 lg:grid-cols-[.95fr_1.05fr] lg:items-center">
          <div>
            <SectionHead
              eyebrow="Bitta platforma"
              title="Tarqoq jarayonlar emas — yagona boshqaruv markazi"
              text="O‘quv markazingiz o‘sgani sari ma’lumotlar ham ko‘payadi. EduNur CRM va ERP modullarini birlashtirib, har bir bo‘limga bir xil, ishonchli manba beradi."
            />
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {[
                { icon: LuTarget, title: 'CRM', text: 'Lidlarni qabul qiling, kuzatib boring va o‘quvchiga aylantiring.' },
                { icon: LuWallet, title: 'ERP', text: 'Moliya, to‘lovlar va qarzdorlikni real vaqtda nazorat qiling.' },
                { icon: LuCalendarCheck, title: 'Ta’lim', text: 'Guruhlar, jadval, davomat va o‘qituvchilar bitta joyda.' },
                { icon: LuChartPie, title: 'Analitika', text: 'Rahbar uchun aniq raqamlar va qaror uchun tayyor hisobotlar.' }
              ].map((item) => (
                <div key={item.title} className="glass rounded-2xl p-5 transition hover:-translate-y-1 hover:border-white/20">
                  <IconTile icon={item.icon} />
                  <p className="mt-3 font-extrabold text-white">{t(item.title)}</p>
                  <p className="mt-1.5 text-sm leading-6 text-white/45">{t(item.text)}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="relative">
            <div className="overflow-hidden rounded-[28px] border border-white/15 p-2">
              <img src={IMAGES.classroom} alt={t('O‘quv markazi jamoasi')} className="h-[390px] w-full rounded-[22px] object-cover sm:h-[460px]" loading="lazy" />
            </div>
            <div className="absolute -bottom-5 left-5 right-5 rounded-2xl border border-white/15 bg-[#08152b]/95 p-4 shadow-2xl backdrop-blur-xl sm:left-8 sm:right-8">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-white/40">{t("Bir oyda tejangan vaqt")}</p>
                  <p className="mt-1 text-2xl font-extrabold text-white">{t("38 soat")}</p>
                </div>
                <div className="flex -space-x-2">
                  {[IMAGES.teacher, IMAGES.study, IMAGES.team].map((src) => (
                    <img key={src} src={src} alt={t('Foydalanuvchi')} className="h-9 w-9 rounded-full border-2 border-[#08152b] object-cover" loading="lazy" />
                  ))}
                  <span className="grid h-9 w-9 place-items-center rounded-full border-2 border-[#08152b] bg-electric text-[10px] font-extrabold text-white">{t("+28")}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Section>
  )
}

function CRMSection() {
  const { t } = useLanguage()
  const columns = [
    { title: 'Yangi', count: 8, tone: 'border-sky/30 bg-sky/5', cards: [['Sardor Aliyev', 'Telegram'], ['Madina Karimova', 'Instagram']] },
    { title: 'Sinov darsi', count: 5, tone: 'border-amber-300/25 bg-amber-300/5', cards: [['Javohir Tursunov', 'Tavsiya'], ['Nilufar Ergasheva', 'Sayt']] },
    { title: 'O‘quvchi', count: 12, tone: 'border-emerald-300/25 bg-emerald-300/5', cards: [['Aziza Rahimova', 'Instagram'], ['Bekzod Nematov', 'Ko‘cha']] }
  ]
  return (
    <Section id="imkoniyatlar">
      <div className="section">
        <div className="grid gap-12 lg:grid-cols-[1.02fr_.98fr] lg:items-center">
          <div className="order-2 lg:order-1">
            <div className="glass rounded-[26px] p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-white/35">{t("CRM · Lidlar oqimi")}</p>
                  <p className="mt-1 text-lg font-extrabold text-white">{t("Bugungi murojaatlar")}</p>
                </div>
                <span className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[10px] font-bold text-white/50">{t("25 ta lid")}</span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
                {columns.map((col) => (
                  <div key={col.title} className={`min-h-[230px] rounded-xl border p-2.5 ${col.tone}`}>
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] font-extrabold text-white/65">{t(col.title)}</p>
                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-[8px] font-bold text-white/45">{col.count}</span>
                    </div>
                    <div className="mt-2 space-y-2">
                      {col.cards.map(([name, source]) => (
                        <div key={name} className="rounded-lg border border-white/10 bg-[#08152b] p-2.5">
                          <p className="truncate text-[9px] font-bold text-white/80">{name}</p>
                          <p className="mt-1 text-[8px] text-white/30">{t(source)}</p>
                          <div className="mt-2 flex items-center justify-between">
                            <span className="h-4 w-4 rounded-full bg-white/10" />
                            <span className="text-[8px] font-bold text-sky">{t("14:30")}</span>
                          </div>
                        </div>
                      ))}
                      <div className="rounded-lg border border-dashed border-white/10 px-2 py-1.5 text-center text-[8px] font-bold text-white/25">{t("+ yana")}</div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between rounded-xl border border-white/10 bg-electric/10 p-3">
                <div className="flex items-center gap-2 text-[10px] font-bold text-sky"><LuZap className="h-3.5 w-3.5" />{t("Avtomatik eslatma yoqilgan")}</div>
                <span className="rounded bg-electric px-2 py-1 text-[8px] font-bold text-white">{t("Faol")}</span>
              </div>
            </div>
          </div>
          <div className="order-1 lg:order-2">
            <SectionHead
              eyebrow="CRM moduli"
              title="Hech bir lid e’tibordan chetda qolmaydi"
              text="Har bir murojaat kimdan kelgani, qaysi bosqichda turgani va kim mas’ulligini aniq ko‘rsatadi. Menejerlar ishini nazorat qilish osonlashadi."
            />
            <div className="mt-7 space-y-3">
              {[
                'Instagram, Telegram, sayt va tavsiyalardan lidlarni bitta joyga yig‘ing.',
                'Har bir lidga mas’ul xodim, eslatma va kuzatuv tarixini biriktiring.',
                'Sinov darsidan o‘quvchiga bir tugma bilan o‘tkazing.',
                'Konversiya va yo‘qotish sabablarini real vaqtda ko‘ring.'
              ].map((item) => (
                <div key={item} className="flex gap-3 text-sm leading-6 text-white/55">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-400/10 text-emerald-300"><LuCheck className="h-3 w-3" /></span>
                  {item}
                </div>
              ))}
            </div>
            <a href="#boglanish" className="btn-ghost mt-7">{t("CRM’ni sinab ko‘rish")}{' '}<LuArrowRight className="h-4 w-4" /></a>
          </div>
        </div>
      </div>
    </Section>
  )
}

function FinanceSection() {
  const { t } = useLanguage()
  return (
    <Section className="border-y border-white/[0.07] bg-white/[0.018]">
      <div className="section">
        <div className="grid gap-12 lg:grid-cols-[1.05fr_.95fr] lg:items-center">
          <div>
            <SectionHead
              eyebrow="ERP va moliya"
              title="Pul qayerga ketayotganini aniq bilin"
              text="To‘lovlar, qarzdorlik, xarajatlar va oylik tushum avtomatik hisoblanadi. Kassadagi chalkashliklar va yo‘qolgan to‘lovlar tarixda qoladi."
            />
            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              {[
                { icon: LuReceiptText, title: 'To‘lov tarixi', text: 'Har bir o‘quvchi bo‘yicha to‘liq moliyaviy tarix.' },
                { icon: LuCreditCard, title: 'Qulay qabul', text: 'Naqd, karta va bank o‘tkazmalarini qayd eting.' },
                { icon: LuGauge, title: 'Qarzdorlik', text: 'Muddati o‘tgan to‘lovlarni avtomatik ajratib ko‘rsatadi.' },
                { icon: LuChartNoAxesCombined, title: 'Prognoz', text: 'Oylik tushum va o‘sish tendensiyasini kuzating.' }
              ].map((item) => (
                <div key={item.title} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <IconTile icon={item.icon} tone="green" />
                  <div>
                    <p className="text-sm font-extrabold text-white">{t(item.title)}</p>
                    <p className="mt-1 text-xs leading-5 text-white/40">{t(item.text)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="relative">
            <div className="absolute inset-8 rounded-full bg-electric/10 blur-3xl" />
            <div className="relative glass-strong rounded-[26px] p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-bold text-white/40">{t("Joriy oy tushumi")}</p>
                  <p className="mt-2 text-3xl font-extrabold text-white">{t("86 450 000")}{' '}<span className="text-sm font-bold text-white/35">{t("so‘m")}</span></p>
                </div>
                <span className="rounded-lg bg-emerald-400/10 px-2 py-1 text-[10px] font-bold text-emerald-300">{t("+18.4%")}</span>
              </div>
              <div className="mt-6 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-white/35">{t("Naqd")}</p>
                  <p className="mt-1.5 text-lg font-extrabold text-white">{t("41.2 mln")}</p>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full w-[48%] rounded-full bg-emerald-400" /></div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-white/35">{t("Karta")}</p>
                  <p className="mt-1.5 text-lg font-extrabold text-white">{t("45.2 mln")}</p>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full w-[52%] rounded-full bg-sky" /></div>
                </div>
              </div>
              <div className="mt-3 rounded-xl border border-white/10 bg-[#071122] p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-white/65">{t("So‘nggi to‘lovlar")}</p>
                  <span className="text-[10px] font-bold text-sky">{t("Barchasi")}</span>
                </div>
                <div className="mt-3 space-y-3">
                  {[
                    ['Aziza Rahimova', '650 000', 'Karta', 'bg-emerald-400'],
                    ['Bekzod Nematov', '550 000', 'Naqd', 'bg-sky'],
                    ['Dilnoza Sobirova', '700 000', 'Bank', 'bg-amber-400']
                  ].map(([name, amount, method, dot]) => (
                    <div key={name} className="flex items-center justify-between border-b border-white/5 pb-2.5 last:border-0 last:pb-0">
                      <div className="flex items-center gap-2.5">
                        <span className={`h-7 w-7 rounded-full ${dot}/15 text-[10px] font-bold grid place-items-center`}>{name[0]}</span>
                        <div>
                          <p className="text-[10px] font-bold text-white/75">{name}</p>
                          <p className="text-[8px] text-white/30">{method}</p>
                        </div>
                      </div>
                      <p className="text-[10px] font-extrabold text-white">{amount} <span className="text-white/30">{t("so‘m")}</span></p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Section>
  )
}

function StudentsSection() {
  const { t } = useLanguage()
  return (
    <Section>
      <div className="section">
        <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
          <div className="relative order-2 lg:order-1">
            <div className="relative overflow-hidden rounded-[26px] border border-white/15 p-2">
              <img src={IMAGES.study} alt={t('O‘quvchilar')} className="h-[420px] w-full rounded-[20px] object-cover" loading="lazy" />
              <div className="absolute inset-0 rounded-[26px] bg-gradient-to-t from-[#050914] via-transparent to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 rounded-2xl border border-white/15 bg-[#08152b]/92 p-4 backdrop-blur-xl">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-white/40">{t("O‘quvchi profili")}</p>
                    <p className="mt-1 text-sm font-extrabold text-white">{t("Aziza Rahimova")}</p>
                    <p className="mt-0.5 text-[10px] text-white/35">{t("Ingliz tili · Intermediate B2")}</p>
                  </div>
                  <span className="rounded-lg bg-emerald-400/10 px-2.5 py-1 text-[10px] font-bold text-emerald-300">{t("Faol")}</span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  {[['Davomat', '96%'], ['To‘lov', 'Yopilgan'], ['Ball', '88/100']].map(([label, value]) => (
                    <div key={label} className="rounded-lg bg-white/[0.04] p-2">
                      <p className="text-[8px] text-white/30">{t(label)}</p>
                      <p className="mt-0.5 text-[10px] font-extrabold text-white/75">{value}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="order-1 lg:order-2">
            <SectionHead
              eyebrow="O‘quvchilar 360°"
              title="Har bir o‘quvchi haqida to‘liq tasavvur"
              text="Telefon, ota-ona, guruh, davomat, to‘lov va izohlar — bitta profil sahifasida. Qo‘ng‘iroqdan oldin barcha kontekstni biling."
            />
            <div className="mt-7 grid grid-cols-2 gap-3">
              {[
                { icon: LuUserCheck, title: 'Yagona profil', text: 'Barcha ma’lumot bir kartada.' },
                { icon: LuMessagesSquare, title: 'Aloqa tarixi', text: 'Qo‘ng‘iroq va xabarlar saqlanadi.' },
                { icon: LuClipboardCheck, title: 'Davomat', text: 'Keldi, kechikdi, kelmadi.' },
                { icon: LuFileCheck2, title: 'Hujjatlar', text: 'Shartnoma va to‘lov cheklari.' }
              ].map((item) => (
                <div key={item.title} className="glass rounded-2xl p-4">
                  <IconTile icon={item.icon} tone="blue" />
                  <p className="mt-3 text-sm font-extrabold text-white">{t(item.title)}</p>
                  <p className="mt-1 text-xs leading-5 text-white/40">{t(item.text)}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Section>
  )
}

function GroupsSection() {
  const { t } = useLanguage()
  return (
    <Section className="border-y border-white/[0.07] bg-white/[0.018]">
      <div className="section">
        <div className="grid gap-12 lg:grid-cols-[.95fr_1.05fr] lg:items-center">
          <div>
            <SectionHead
              eyebrow="Guruhlar va jadval"
              title="Dars jadvali hech qachon to‘qnashmaydi"
              text="O‘qituvchi, xona, kun va vaqtni bir joyda rejalashtiring. Har bir guruhning bandligi va o‘quvchilar sig‘imi avtomatik ko‘rinadi."
            />
            <div className="mt-7 space-y-3">
              {[
                ['IELTS Intensive A1', 'Dilnoza Karimova', 'Du · Se · Ch · Pa', '18/20'],
                ['English Kids Starter', 'Malika Sobirova', 'Du · Se · Ju', '14/16'],
                ['Matematika olimpiada', 'Sardor Qodirov', 'Ch · Sh', '11/12']
              ].map(([name, teacher, days, count]) => (
                <div key={name} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-electric/15 text-sky"><LuBookOpen className="h-5 w-5" /></span>
                    <div>
                      <p className="text-sm font-bold text-white">{name}</p>
                      <p className="mt-0.5 text-[11px] text-white/35">{teacher}{' '}{t("·")}{' '}{days}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-white/35">{count}</span>
                    <div className="h-1.5 w-16 overflow-hidden rounded-full bg-white/10"><div className="h-full w-[80%] rounded-full bg-sky" /></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="relative overflow-hidden rounded-[26px] border border-white/15 p-2">
            <img src={IMAGES.teacher} alt={t('Dars jarayoni')} className="h-[420px] w-full rounded-[20px] object-cover" loading="lazy" />
            <div className="absolute inset-0 rounded-[26px] bg-gradient-to-t from-[#050914]/90 via-transparent to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-[#08152b]/90 p-4 backdrop-blur-xl">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-white/40">{t("Bugungi darslar")}</p>
                <p className="mt-1 text-lg font-extrabold text-white">{t("17 ta guruh")}</p>
              </div>
              <div className="flex -space-x-2">
                {[IMAGES.study, IMAGES.office, IMAGES.collaboration].map((src) => (
                  <img key={src} src={src} alt={t('O‘qituvchi')} className="h-8 w-8 rounded-full border-2 border-[#08152b] object-cover" loading="lazy" />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Section>
  )
}

function TelegramGroupsSection() {
  const { t } = useLanguage()
  const steps = [
    { icon: LuSend, title: 'Telegram guruhi ochiladi', text: 'Nomi va dars jadvali bilan' },
    { icon: LuBadgeCheck, title: 'Logo va o‘qituvchi', text: 'Logotip yuklanadi, o‘qituvchi admin bo‘ladi' },
    { icon: LuUsersRound, title: 'O‘quvchilarga taklif', text: 'Faol o‘quvchilarga havola yuboriladi' },
    { icon: LuRefreshCcw, title: 'Doimiy sinxronlash', text: 'Nom yoki o‘qituvchi o‘zgarsa yangilanadi' }
  ]
  const benefits = [
    { icon: LuClock, title: 'Vaqt tejaladi', text: 'Har bir guruh uchun Telegramda qo‘lda guruh ochish, nomlash va havola tarqatish shart emas.' },
    { icon: LuZap, title: 'Tartib avtomatik', text: 'Guruh nomi, dars jadvali, markaz logotipi va o‘qituvchi huquqlari bir xil qoidalar asosida sozlanadi.' },
    { icon: LuShieldCheck, title: 'Xatolar nazorati', text: 'Qaysi o‘quvchiga taklif yuborilgani, qaysi amal xato bo‘lgani va oxirgi sinxronlash vaqti ko‘rinadi.' },
    { icon: LuLayers, title: 'Xavfsiz ajratish', text: 'Telegram guruhi saytdagi guruhdan ajratilgan: Telegramda o‘chirilsa ham o‘quvchilar va jadval saqlanadi.' }
  ]
  return (
    <Section>
      <div className="section">
        <div className="grid gap-12 lg:grid-cols-[1.02fr_.98fr] lg:items-center">
          <div>
            <SectionHead
              eyebrow="Telegram avtomatizatsiyasi"
              title="Har bir guruh Telegramda o‘zi tayyor bo‘ladi"
              text="Yangi guruh yaratilganda Telegram guruhi avtomatik ochiladi, o‘qituvchi administrator qilinadi va faol o‘quvchilarga taklif havolasi yuboriladi. Har bir qadam panelda kuzatiladi."
            />
            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              {benefits.map((item) => (
                <div key={item.title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex items-center gap-2">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-electric/15 text-sky"><item.icon className="h-4 w-4" /></span>
                    <p className="text-xs font-extrabold text-white">{t(item.title)}</p>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-white/40">{t(item.text)}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 rounded-2xl border border-sky-400/20 bg-sky-400/[0.06] p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-sky-300/70">{t('Tarif moduli')}</p>
              <p className="mt-1.5 text-sm font-extrabold text-white">{t('Telegram guruhlar avtomatizatsiyasi')}</p>
              <p className="mt-1 text-xs leading-5 text-white/45">{t('Imkoniyat tarif moduli sifatida yoqiladi. Standart va Premium tariflarda mavjud, platforma egasi tarif sozlamalarida boshqaradi.')}</p>
              <Link to="/narxlar" className="btn-ghost mt-3 text-xs">{t('Tariflarni ko‘rish')} <LuArrowRight className="h-3.5 w-3.5" /></Link>
            </div>
          </div>

          <div className="glass rounded-[26px] p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.2em] text-white/35">{t('Yangi guruh yaratildi')}</p>
                <p className="mt-1 text-lg font-extrabold text-white">IELTS Intensive A1</p>
                <p className="mt-0.5 text-[11px] text-white/35">{t('Du · Se · Ch · Pa · 18:00 - 19:30')}</p>
              </div>
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-electric to-sky text-white"><LuSend className="h-5 w-5" /></span>
            </div>
            <div className="mt-5 space-y-2.5">
              {steps.map((step, index) => (
                <div key={step.title} className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/5 text-sky"><step.icon className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-white/80">{t(step.title)}</p>
                    <p className="mt-0.5 text-[10px] text-white/35">{t(step.text)}</p>
                  </div>
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-400/10 text-emerald-300"><LuCheck className="h-3.5 w-3.5" /></span>
                  <span className="sr-only">{index + 1}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {['Guruh nomi', 'Logo', 'O‘qituvchi admin', 'Taklif havolasi'].map((label) => (
                <span key={label} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[10px] font-bold text-white/55">
                  <LuCheck className="h-3 w-3 text-emerald-300" />{t(label)}
                </span>
              ))}
            </div>
            <p className="mt-4 rounded-xl border border-white/10 bg-[#071122]/80 p-3 text-[10px] leading-5 text-white/40">
              {t('my.telegram.org orqali ulangan shaxsiy akkaunt xavfsiz ishlaydi. Akkaunt uzilsa, avtomatik amallar to‘xtaydi.')}
            </p>
          </div>
        </div>
      </div>
    </Section>
  )
}

function AttendanceSection() {
  const { t } = useLanguage()
  return (
    <Section>
      <div className="section">
        <div className="grid gap-12 lg:grid-cols-[1.05fr_.95fr] lg:items-center">
          <div className="glass rounded-[26px] p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.2em] text-white/35">{t("Davomat")}</p>
                <p className="mt-1 text-lg font-extrabold text-white">{t("IELTS Intensive A1")}</p>
              </div>
              <span className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[10px] font-bold text-white/50">{t("Bugun, 14:00")}</span>
            </div>
            <div className="mt-4 space-y-2">
              {[
                ['Aziza Rahimova', 'Keldi', 'bg-emerald-400/10 text-emerald-300'],
                ['Bekzod Nematov', 'Keldi', 'bg-emerald-400/10 text-emerald-300'],
                ['Dilnoza Sobirova', 'Kechikdi', 'bg-amber-400/10 text-amber-300'],
                ['Javohir Tursunov', 'Kelmadi', 'bg-red-400/10 text-red-300'],
                ['Madina Karimova', 'Keldi', 'bg-emerald-400/10 text-emerald-300']
              ].map(([name, status, tone]) => (
                <div key={name} className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.025] p-3">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-white/10 text-[10px] font-extrabold text-white/70">{name[0]}</span>
                    <span className="text-xs font-semibold text-white/75">{name}</span>
                  </div>
                  <span className={`rounded-lg px-2.5 py-1 text-[10px] font-bold ${tone}`}>{status}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl bg-electric/10 p-3.5">
              <div className="text-[10px] font-semibold text-white/50">{t("Bugungi davomat: 18/20")}</div>
              <span className="text-[10px] font-extrabold text-emerald-300">{t("90%")}</span>
            </div>
          </div>
          <div>
            <SectionHead
              eyebrow="Davomat"
              title="Bir necha soniyada davomatni yakunlang"
              text="O‘qituvchi yoki administrator guruh bo‘yicha davomatni belgilaydi. Tizim ota-onaga xabar yuborish va hisobot uchun ma’lumotni avtomatik tayyorlaydi."
            />
            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              {[
                ['Tez belgilash', 'Bir bosishda keldi, kechikdi yoki sababli.'],
                ['Avtomatik xabar', 'Kelmagan o‘quvchi ota-onasiga signal.'],
                ['Trend tahlili', 'Har bir guruh va o‘quvchi dinamikasi.'],
                ['Hisobot eksporti', 'Oylik davomat jadvalini yuklab oling.']
              ].map(([title, text]) => (
                <div key={title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-white"><LuCheck className="h-3.5 w-3.5 text-emerald-300" />{t(title)}</div>
                  <p className="mt-2 text-xs leading-5 text-white/40">{t(text)}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Section>
  )
}

function RolesSection() {
  const { t } = useLanguage()
  const roles = [
    { icon: LuShieldCheck, title: 'Boshliq / Rahbar', text: 'Butun markaz, moliya, xodimlar va strategik hisobotlar ustidan to‘liq nazorat.', tone: 'blue' },
    { icon: LuTarget, title: 'Menejer', text: 'CRM, o‘quvchilar, guruhlar va to‘lovlarni boshqaradi. Faqat o‘z vakolati doirasida.', tone: 'violet' },
    { icon: LuUserCheck, title: 'Xodim', text: 'Davomat, o‘z lidlari va guruh ma’lumotlari bilan ishlaydi. Ortiqcha ruxsat yo‘q.', tone: 'green' }
  ]
  return (
    <Section className="border-y border-white/[0.07] bg-white/[0.018]">
      <div className="section">
        <SectionHead
          center
          eyebrow="Rollar va ruxsatlar"
          title="Har kim faqat o‘z ishiga kerakli narsani ko‘radi"
          text="Vakolatlarni aniq ajratish bilan ma’lumot xavfsizligini ta’minlang. Barcha ruxsatlar server tomonda tekshiriladi."
        />
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {roles.map((role, index) => (
            <div key={role.title} className={`glass rounded-2xl p-6 transition hover:-translate-y-1 hover:border-white/20 ${index === 0 ? 'ring-1 ring-electric/25' : ''}`}>
              <IconTile icon={role.icon} tone={role.tone} />
              <p className="mt-4 text-lg font-extrabold text-white">{t(role.title)}</p>
              <p className="mt-2 text-sm leading-6 text-white/45">{t(role.text)}</p>
              <div className="mt-5 flex items-center gap-2 text-[10px] font-bold text-white/30">
                <LuLockKeyhole className="h-3.5 w-3.5" />{' '}{t("Server tomonida himoyalangan")}</div>
            </div>
          ))}
        </div>
        <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.025] p-5 text-center text-sm text-white/45">{t("Platforma egasi alohida administrator bo‘lib, markazlarni yaratadi, obunalarni nazorat qiladi va to‘lovlarni tasdiqlaydi.")}</div>
      </div>
    </Section>
  )
}

function ParentsSection() {
  const { t } = useLanguage()
  return (
    <Section>
      <div className="section">
        <div className="grid gap-12 lg:grid-cols-[.95fr_1.05fr] lg:items-center">
          <div>
            <SectionHead
              eyebrow="Ota-onalar bilan aloqa"
              title="Ishonchli aloqa — markazingiz obro‘si"
              text="Dars jadvali o‘zgarishi, davomat va to‘lov eslatmalari haqida ota-onalarni o‘z vaqtida xabardor qiling. Har bir xabar tarixi saqlanadi."
            />
            <div className="mt-7 space-y-3">
              {[
                { icon: LuBellRing, title: 'Avtomatik eslatmalar', text: 'To‘lov va dars vaqti haqida oldindan signal.' },
                { icon: LuMessageCircle, title: 'Telegram va SMS', text: 'Ota-onaga qulay kanal orqali xabar yuboring.' },
                { icon: LuMessagesSquare, title: 'Muloqot tarixi', text: 'Kim, qachon va nima haqida yozgani saqlanadi.' }
              ].map((item) => (
                <div key={item.title} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <IconTile icon={item.icon} tone="amber" />
                  <div>
                    <p className="text-sm font-extrabold text-white">{t(item.title)}</p>
                    <p className="mt-1 text-xs leading-5 text-white/40">{t(item.text)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="flex justify-center">
            <div className="relative w-full max-w-[330px]">
              <div className="absolute -inset-10 rounded-full bg-electric/15 blur-3xl" />
              <div className="relative rounded-[38px] border border-white/20 bg-[#071122] p-2.5 shadow-2xl">
                <div className="rounded-[30px] border border-white/10 bg-[#0a1730] px-4 pb-5 pt-3">
                  <div className="mx-auto h-1.5 w-20 rounded-full bg-white/15" />
                  <div className="mt-5 flex items-center gap-2.5">
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-electric to-sky text-[11px] font-extrabold text-white">{t("EM")}</span>
                    <div>
                      <p className="text-xs font-extrabold text-white">{t("EduNur")}</p>
                      <p className="text-[8px] text-emerald-300">{t("onlayn")}</p>
                    </div>
                  </div>
                  <div className="mt-5 space-y-2.5">
                    <div className="max-w-[88%] rounded-2xl rounded-tl-sm border border-white/10 bg-white/[0.06] p-3 text-[10px] leading-5 text-white/65">{t("Assalomu alaykum! Aziza bugungi IELTS darsiga qatnashdi. Davomat 96% ni tashkil etmoqda.")}</div>
                    <div className="ml-auto max-w-[88%] rounded-2xl rounded-tr-sm bg-electric p-3 text-[10px] leading-5 text-white">{t("Rahmat! To‘lovni ham keyingi hafta amalga oshiramiz.")}</div>
                    <div className="max-w-[88%] rounded-2xl rounded-tl-sm border border-white/10 bg-white/[0.06] p-3 text-[10px] leading-5 text-white/65">{t("Eslatib o‘tamiz: keyingi oy to‘lovi 5-sentabrgacha. Saytdan karta orqali to‘lashingiz mumkin.")}</div>
                    <div className="max-w-[88%] rounded-2xl rounded-tl-sm border border-emerald-300/15 bg-emerald-400/10 p-3 text-[10px] leading-5 text-emerald-100/80">{t("To‘lov muvaffaqiyatli qabul qilindi. Rahmat!")}</div>
                  </div>
                  <div className="mt-4 flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2">
                    <span className="flex-1 text-[9px] text-white/25">{t("Xabar yozing...")}</span>
                    <LuSend className="h-3.5 w-3.5 text-sky" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Section>
  )
}

function EduCoinSection() {
  const { t } = useLanguage()
  const featuredAchievements = LANDING_ACHIEVEMENT_IDS
    .map((id) => ACHIEVEMENT_LIST.find((item) => item.id === id))
    .filter(Boolean)
  const rules = [
    { icon: LuStar, label: '“10” baho uchun', value: '+2' },
    { icon: LuBookOpen, label: 'Bajarilgan uyga vazifa', value: '+2' },
    { icon: LuCalendarCheck, label: 'Darsga kelgani uchun', value: '+1' },
    { icon: LuAward, label: 'Oylik reyting 1-o‘rin', value: '+10' }
  ]
  const gifts = [
    { name: 'Brendli ruchka', price: 40 },
    { name: 'Ingliz tili kitobi', price: 120 },
    { name: 'Bepul dars', price: 200 }
  ]
  return (
    <Section id="educoin" className="scroll-mt-[68px] border-y border-white/[0.07] bg-white/[0.018]">
      <div className="section">
        <SectionHead eyebrow="EduCoin" title="O‘qigani uchun tanga, tangaga — sovg‘a" text="EduCoin — filial ichidagi o‘yin valyutasi. O‘quvchi har bir yaxshi baho, bajarilgan vazifa, darsga kelgani va reytingdagi o‘rni uchun tanga yig‘adi, so‘ng ularni markaz do‘konidagi sovg‘alarga almashtiradi." />
        <div className="mt-10 grid gap-6 lg:grid-cols-[.82fr_1.18fr] lg:items-start">
          <div className="space-y-4">
            <div className="relative overflow-hidden rounded-[28px] border border-amber-300/20 bg-gradient-to-br from-amber-400/15 via-white/[0.04] to-transparent p-6">
              <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-amber-400/10 blur-2xl" />
              <div className="relative flex items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[.18em] text-amber-200/70">{t("O‘quvchi hamyoni")}</p>
                  <p className="mt-2 flex items-center gap-2 text-4xl font-extrabold text-white">1 240<EduCoinIcon className="h-9 w-9 text-base" /></p>
                  <p className="mt-1 text-xs font-semibold text-emerald-300">{t("Bu oy +180 EduCoin yig‘ildi")}</p>
                </div>
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-400/15 text-amber-300"><LuWallet className="h-6 w-6" /></span>
              </div>
              <div className="relative mt-5 grid grid-cols-2 gap-2">
                {rules.map((rule) => (
                  <div key={rule.label} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] p-2.5">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-amber-400/15 text-amber-300"><rule.icon className="h-3.5 w-3.5" /></span>
                    <span className="min-w-0 flex-1 text-[10px] font-bold leading-4 text-white/60">{t(rule.label)}</span>
                    <span className="text-[10px] font-extrabold text-amber-200">{rule.value}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-extrabold text-white">{t("Markaz do‘koni")}</p>
                <span className="text-[10px] font-bold text-white/35">{t("Sovg‘alar")}</span>
              </div>
              <div className="mt-3 space-y-2">
                {gifts.map((gift) => (
                  <div key={gift.name} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
                    <span className="text-[11px] font-bold text-white/70">{t(gift.name)}</span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-200">{gift.price}<EduCoinIcon className="h-3.5 w-3.5 text-[8px]" /></span>
                  </div>
                ))}
              </div>
            </div>
            <Link to="/boglanish" className="btn-primary h-11 px-6">{t("EduCoin’ni yoqish")}{' '}<LuArrowRight className="h-4 w-4" /></Link>
          </div>
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-extrabold text-white">{t("Yutuq nishonlari")}</p>
                <p className="mt-1 text-[11px] leading-5 text-white/40">{t("Oy davomida 15 xil nishon uchun kurashiladi. Quyida eng qiyin 8 tasi ko‘rsatilgan — har birining sharti, ikonkasi va EduCoin mukofoti bor.")}</p>
              </div>
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[10px] font-bold text-white/50">{t("Tarifga qarab yoqiladi")}</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {featuredAchievements.map((item) => (
                <div key={item.id} className={`rounded-2xl border bg-gradient-to-br p-4 ${item.tone}`}>
                  <div className="flex items-start gap-3">
                    <AchievementIcon id={item.id} icon={item.icon} className="h-5 w-5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-extrabold text-white">{t(item.title)}</p>
                      <p className="mt-1 text-[10px] leading-5 text-white/40">{t(item.description)}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-[9px] font-bold uppercase tracking-wide text-white/30">{t("Nishon mukofoti")}</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/20 px-2 py-1 text-[10px] font-extrabold text-amber-200">+{item.coins}<EduCoinIcon className="h-3 w-3 text-[7px]" /></span>
                  </div>
                </div>
              ))}
              <div className="flex flex-col justify-center rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-4">
                <p className="text-xs font-extrabold text-white">{t("Progress jonli ko‘rinadi")}</p>
                <p className="mt-1 text-[10px] leading-5 text-white/40">{t("A’lochi uchun 3/4 baho, seriya uchun 7/10 dars kabi holat o‘quvchi panelida avtomatik yangilanadi.")}</p>
              </div>
            </div>
            <div className="mt-4 flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <IconTile icon={LuTrendingUp} tone="green" />
              <p className="text-[11px] leading-6 text-white/45">{t("EduCoin naqd pul emas — u faqat markaz ichida ishlaydi. Yutuqlar va coin tizimi tarif orqali yoqiladi, har filialda alohida sozlanadi.")}</p>
            </div>
          </div>
        </div>
      </div>
    </Section>
  )
}

function AnalyticsSection() {
  const { t } = useLanguage()
  const [months, setMonths] = useState('12')
  const bars = [42, 55, 48, 68, 72, 84, 78, 92, 88, 105, 98, 118]
  const visibleBars = months === '12' ? bars : bars.slice(-6)
  return (
    <Section className="border-y border-white/[0.07] bg-white/[0.018]">
      <div className="section">
        <div className="grid gap-12 lg:grid-cols-[1.03fr_.97fr] lg:items-center">
          <div className="glass rounded-[26px] p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.2em] text-white/35">{t("Hisobot markazi")}</p>
                <p className="mt-1.5 text-xl font-extrabold text-white">{t("Oylik ko‘rsatkichlar")}</p>
              </div>
              <ButtonSelect className="w-24" value={months} onChange={(event) => setMonths(event.target.value)} options={[{ value: '12', label: '12 oy' }, { value: '6', label: '6 oy' }]} />
            </div>
            <div className="mt-5 flex items-baseline gap-2">
              <p className="text-3xl font-extrabold text-white">{t("124.8 mln")}</p>
              <span className="rounded bg-emerald-400/10 px-2 py-1 text-[9px] font-bold text-emerald-300">{t("+22.6%")}</span>
            </div>
            <div className="mt-6 flex h-44 items-end gap-2">
              {visibleBars.map((height, i) => (
                <div key={i} className="group flex flex-1 flex-col items-center justify-end gap-1.5" style={{ height: '100%' }}>
                  <div className={`w-full rounded-t-md transition group-hover:bg-sky ${i === visibleBars.length - 1 ? 'bg-sky' : 'bg-electric/50'}`} style={{ height: `${(height / 118) * 100}%` }} />
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-between text-[8px] font-medium text-white/25">
              <span>{t("Okt")}</span><span>{t("Noy")}</span><span>{t("Dek")}</span><span>{t("Yan")}</span><span>{t("Fev")}</span><span>{t("Mar")}</span><span>{t("Apr")}</span><span>{t("May")}</span><span>{t("Iyun")}</span><span>{t("Iyl")}</span><span>{t("Avg")}</span><span>{t("Sen")}</span>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[['O‘rtacha chek', '642 000'], ['Qaytish', '74%'], ['Yangi o‘quvchi', '86']].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                  <p className="text-[8px] text-white/30">{t(label === 'Qaytish' ? 'Qaytish darajasi' : label)}</p>
                  <p className="mt-1 text-xs font-extrabold text-white/80">{value}</p>
                </div>
              ))}
            </div>
          </div>
          <div>
            <SectionHead
              eyebrow="Analitika"
              title="Qarorlar his-tuyg‘u bilan emas, raqamlar bilan"
              text="Har bir guruh, o‘qituvchi va menejerning natijasini ko‘ring. Daromad, davomat, konversiya va qarzdorlik bo‘yicha tayyor hisobotlar bir klikda."
            />
            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              {[
                ['Rahbar paneli', 'Markazning umumiy holati va trendlar.'],
                ['Moliya hisoboti', 'Tushum, xarajat va prognoz.'],
                ['Davomat tahlili', 'Guruhlar va o‘quvchilar kesimida.'],
                ['CRM konversiyasi', 'Manba va menejer samaradorligi.']
              ].map(([title, text]) => (
                <div key={title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <p className="text-sm font-extrabold text-white">{t(title)}</p>
                  <p className="mt-1 text-xs leading-5 text-white/40">{t(text)}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Section>
  )
}

function MobileSection() {
  const { t } = useLanguage()
  return (
    <Section>
      <div className="section">
        <div className="overflow-hidden rounded-[30px] border border-white/12 bg-white/[0.04]">
          <div className="grid lg:grid-cols-2">
            <div className="relative min-h-[340px] overflow-hidden">
              <img src={IMAGES.mobile} alt={t('Mobil boshqaruv')} className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
              <div className="absolute inset-0 bg-gradient-to-r from-transparent to-[#08152b]/80 lg:bg-gradient-to-r" />
              <div className="absolute bottom-5 left-5 right-5 rounded-2xl border border-white/15 bg-[#071122]/90 p-4 backdrop-blur-xl lg:hidden">
                <p className="text-sm font-extrabold text-white">{t("Mobil boshqaruv")}</p>
                <p className="mt-1 text-xs text-white/40">{t("Har qanday qurilmada ishlaydi.")}</p>
              </div>
            </div>
            <div className="p-7 sm:p-10 lg:p-12">
              <span className="eyebrow"><LuSmartphone className="h-3.5 w-3.5" />{t("Mobil qulaylik")}</span>
              <h2 className="mt-4 text-3xl font-extrabold leading-tight text-white sm:text-4xl">{t("Markazingiz cho‘ntagingizda")}</h2>
              <p className="mt-4 text-sm leading-7 text-white/50">{t("Telefon yoki planshet orqali davomatni belgilang, yangi lidni qabul qiling yoki moliyaviy ko‘rsatkichni tekshiring. Interfeys 425px gacha bo‘lgan ekranlar uchun ham qulay.")}</p>
              <div className="mt-6 grid grid-cols-2 gap-3">
                {['Mobil bottom navigatsiya', 'Tez davomat', 'Tezkor to‘lov', 'Onlayn bildirishnoma'].map((item) => (
                  <div key={item} className="flex items-center gap-2 text-xs font-semibold text-white/60"><LuCheck className="h-3.5 w-3.5 text-emerald-300" />{t(item)}</div>
                ))}
              </div>
              <a href="#boglanish" className="btn-primary mt-7">{t("Mobil demo")}{' '}<LuArrowRight className="h-4 w-4" /></a>
            </div>
          </div>
        </div>
      </div>
    </Section>
  )
}

function SecuritySection() {
  const { t } = useLanguage()
  return (
    <Section className="border-y border-white/[0.07] bg-white/[0.018]">
      <div className="section">
        <div className="grid gap-12 lg:grid-cols-[.95fr_1.05fr] lg:items-center">
          <div>
            <SectionHead
              eyebrow="Xavfsizlik"
              title="Ma’lumotlaringiz faqat sizga tegishli"
              text="Har bir markaz ma’lumotlari server darajasida izolyatsiya qilinadi. Boshqa markazning o‘quvchisi, to‘lovi yoki hisobotini ko‘rish imkonsiz."
            />
            <div className="mt-7 space-y-3">
              {[
                { icon: LuLockKeyhole, title: 'Parollar xavfsiz xeshlanadi', text: 'bcrypt orqali saqlanadi, asl parol hech qachon qaytarilmaydi.' },
                { icon: LuDatabase, title: 'Tenant izolyatsiyasi', text: 'Har bir so‘rov markaz IDsi bo‘yicha serverda tekshiriladi.' },
                { icon: LuRefreshCcw, title: 'Atomik saqlash', text: 'Bazaga yozish navbatga qo‘yiladi va atomik almashtiriladi.' },
                { icon: LuShieldCheck, title: 'Rol asosidagi ruxsat', text: 'UI yashirishi emas, backend har bir endpointni himoyalaydi.' }
              ].map((item) => (
                <div key={item.title} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <IconTile icon={item.icon} tone="green" />
                  <div>
                    <p className="text-sm font-extrabold text-white">{t(item.title)}</p>
                    <p className="mt-1 text-xs leading-5 text-white/40">{t(item.text)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="relative flex justify-center">
            <div className="absolute h-64 w-64 rounded-full bg-electric/15 blur-3xl" />
            <div className="relative w-full max-w-md rounded-[26px] border border-white/12 bg-[#071122] p-6">
              <div className="mx-auto grid h-20 w-20 place-items-center rounded-[24px] border border-white/15 bg-electric/15 text-sky shadow-glow">
                <LuShieldCheck className="h-10 w-10" />
              </div>
              <p className="mt-5 text-center text-lg font-extrabold text-white">{t("Xavfsizlik markazi")}</p>
              <p className="mt-1 text-center text-xs text-white/35">{t("Barcha tizimlar faol")}</p>
              <div className="mt-6 space-y-2.5">
                {[
                  ['Ma’lumotlar bazasi', 'Shifrlangan'],
                  ['Sessiyalar', '30 kun amal qiladi'],
                  ['Kirish nazorati', 'Rol bo‘yicha'],
                  ['Chek fayllari', 'Faqat avtorizatsiya bilan']
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] p-3">
                    <span className="text-[10px] font-semibold text-white/50">{t(label)}</span>
                    <span className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-300"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />{t(value)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Section>
  )
}

function SubscriptionSection() {
  const { t } = useLanguage()
  return (
    <Section>
      <div className="section">
        <div className="grid gap-12 lg:grid-cols-[1.05fr_.95fr] lg:items-center">
          <div className="relative order-2 lg:order-1">
            <div className="glass rounded-[26px] p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[.2em] text-white/35">{t("Obuna va to‘lov")}</p>
                  <p className="mt-1.5 text-xl font-extrabold text-white">{t("To‘lovni tasdiqlash")}</p>
                </div>
                <span className="rounded-lg bg-amber-400/10 px-2.5 py-1 text-[10px] font-bold text-amber-300">{t("Ko‘rib chiqilmoqda")}</span>
              </div>
              <div className="mt-4 rounded-2xl border border-white/10 bg-[#071122] p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[10px] text-white/35">{t("To‘lov summasi")}</p>
                    <p className="mt-1 text-2xl font-extrabold text-white">{t("899 000")}{' '}<span className="text-xs text-white/30">{t("so‘m")}</span></p>
                  </div>
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-electric/15 text-sky"><LuCreditCard className="h-5 w-5" /></span>
                </div>
                <div className="mt-4 grid gap-2">
                  {[['Karta raqami', '8600 1234 5678 9012'], ['Karta egasi', 'EDUMARKAZ MCHJ']].map(([label, value]) => (
                    <div key={label} className="flex items-center justify-between rounded-lg bg-white/[0.04] px-3 py-2">
                      <span className="text-[9px] text-white/30">{t(label)}</span>
                      <span className="text-[10px] font-bold text-white/70">{value}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-300/15 bg-emerald-400/10 p-3 text-[10px] font-semibold text-emerald-100/75">
                <LuCheckCheck className="h-4 w-4 shrink-0" />{' '}{t("To‘lov cheki yuborildi. Egasi tasdiqlagach dostup avtomatik tiklanadi.")}</div>
            </div>
          </div>
          <div className="order-1 lg:order-2">
            <SectionHead
              eyebrow="Obuna nazorati"
              title="To‘lov tartibli — tizim ham barqaror"
              text="Har bir markaz uchun oylik obuna, to‘lov sanasi va chek tarixi alohida saqlanadi. Muddati tugasa, panel vaqtincha yopiladi va qulay to‘lov sahifasi ko‘rsatiladi."
            />
            <div className="mt-7 space-y-3">
              {[
                ['Egasi nazorati', 'Platforma egasi oylik to‘lovni va karta ma’lumotlarini sozlaydi.'],
                ['Chek yuborish', 'Markaz chek yoki skrinshot yuklaydi, fayl serverda tekshiriladi.'],
                ['Tasdiqlash', 'Egasi chekni ko‘rib chiqadi, sabab bilan rad etishi ham mumkin.'],
                ['Avtomatik tiklash', 'Tasdiqlangach to‘lov muddati uzayadi va barcha rollar qayta ishlaydi.']
              ].map(([title, text]) => (
                <div key={title} className="flex gap-3">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-electric/30 bg-electric/10 text-[10px] font-extrabold text-sky">{t(title)[0]}</span>
                  <div>
                    <p className="text-sm font-extrabold text-white">{t(title)}</p>
                    <p className="mt-1 text-xs leading-5 text-white/40">{t(text)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Section>
  )
}

function IntegrationsSection() {
  const { t } = useLanguage()
  const integrations = [
    { name: 'Telegram', desc: 'Xabar va eslatmalar', icon: LuSend },
    { name: 'Instagram', desc: 'Lid manbalari', icon: LuInstagram },
    { name: 'Payme', desc: 'Onlayn to‘lov', icon: LuCreditCard },
    { name: 'Click', desc: 'To‘lov qabul qilish', icon: LuWallet },
    { name: 'Google Calendar', desc: 'Dars jadvali', icon: LuCalendarCheck },
    { name: 'Excel', desc: 'Ma’lumot eksporti', icon: LuFileText },
    { name: 'SMS provayder', desc: 'Ota-ona xabarlari', icon: LuMessageCircle },
    { name: 'Webhook', desc: 'Tashqi tizimlar', icon: LuPlug }
  ]
  return (
    <Section className="border-y border-white/[0.07] bg-white/[0.018]">
      <div className="section">
        <SectionHead
          center
          eyebrow="Integratsiyalar"
          title="Allaqachon ishlatayotgan vositalaringiz bilan"
          text="Telegram, to‘lov tizimlari va jadval xizmatlarini ulang. Ma’lumotlar ikki tomonga oqadi, qo‘lda ko‘chirish yo‘qoladi."
        />
        <div className="mt-11 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {integrations.map((item) => (
            <div key={item.name} className="glass group rounded-2xl p-5 text-center transition hover:-translate-y-1 hover:border-white/20">
              <div className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-white/[0.06] text-sky transition group-hover:bg-electric/15">
                <item.icon className="h-5 w-5" />
              </div>
              <p className="mt-3 text-sm font-extrabold text-white">{t(item.name)}</p>
              <p className="mt-1 text-[10px] text-white/35">{t(item.desc)}</p>
            </div>
          ))}
        </div>
      </div>
    </Section>
  )
}

function AutomationSection() {
  const { t } = useLanguage()
  return (
    <Section>
      <div className="section">
        <div className="grid gap-12 lg:grid-cols-[.95fr_1.05fr] lg:items-center">
          <div>
            <SectionHead
              eyebrow="Avtomatlashtirish"
              title="Takroriy ishlarni tizim o‘zi bajaradi"
              text="Eslatmalar, vazifalar va holat o‘zgarishlari avtomatik ishga tushadi. Jamoa vaqtini mijozlar bilan muloqotga sarflaydi."
            />
            <div className="mt-7 space-y-4">
              {[
                { icon: LuBellRing, title: 'To‘lov eslatmasi', text: 'Muddat yaqinlashganda ota-onaga xabar.' },
                { icon: LuTarget, title: 'Lid kuzatuvi', text: '3 kunda aloqa bo‘lmasa, menejerga vazifa.' },
                { icon: LuClipboardCheck, title: 'Davomat signali', text: 'Kelmagan o‘quvchi bo‘yicha avtomatik qayd.' },
                { icon: LuWorkflow, title: 'Holat oqimi', text: 'Sinov darsidan to‘lovgacha avtomatik bosqich.' }
              ].map((item) => (
                <div key={item.title} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <IconTile icon={item.icon} tone="amber" />
                  <div>
                    <p className="text-sm font-extrabold text-white">{t(item.title)}</p>
                    <p className="mt-1 text-xs leading-5 text-white/40">{t(item.text)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="glass rounded-[26px] p-5 sm:p-7">
            <p className="text-[10px] font-bold uppercase tracking-[.2em] text-white/35">{t("Avtomatik oqim")}</p>
            <div className="mt-6 space-y-0">
              {[
                ['Yangi lid keladi', 'Instagram yoki Telegram orqali', '09:00'],
                ['Menejerga biriktiriladi', 'Avtomatik tayinlash qoidasi', '09:01'],
                ['Sinov darsi rejalashtiriladi', 'Kalendarga yoziladi', '09:05'],
                ['Eslatma yuboriladi', 'Ota-onaga 24 soat oldin', 'Kechqurun'],
                ['O‘quvchi yaratiladi', 'Guruh va to‘lov rejasi bilan', 'Darsdan so‘ng']
              ].map(([title, text, time], index) => (
                <div key={title} className="relative flex gap-4 pb-6 last:pb-0">
                  {index < 4 && <span className="absolute left-[13px] top-6 h-full w-px bg-gradient-to-b from-electric/40 to-white/5" />}
                  <span className="relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full border border-electric/35 bg-[#0a1d3d] text-[9px] font-extrabold text-sky">{index + 1}</span>
                  <div className="flex flex-1 items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-white/85">{t(title)}</p>
                      <p className="mt-0.5 text-[11px] text-white/35">{t(text)}</p>
                    </div>
                    <span className="shrink-0 rounded-md bg-white/5 px-2 py-1 text-[9px] font-bold text-white/30">{t(time)}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-300/15 bg-emerald-400/10 p-3 text-[10px] font-semibold text-emerald-100/70">
              <LuZap className="h-4 w-4" />{' '}{t("O‘rtacha 14 soat/hafta vaqt tejaladi")}</div>
          </div>
        </div>
      </div>
    </Section>
  )
}

function EcosystemSection() {
  const { t } = useLanguage()
  const { theme } = useTheme()
  const light = theme === 'light'
  const [activeNode, setActiveNode] = useState(null)
  const [reduceMotion, setReduceMotion] = useState(false)
  const nodes = [
    { key: 'owner', Icon: LuBuilding2, angle: -90, title: 'Boshliq', desc: 'Barcha filiallar, moliya va hisobotlarni bitta joydan boshqaradi.' },
    { key: 'reception', Icon: LuDoorOpen, angle: -90 + 360 / 7, title: 'Resepshin', desc: 'To‘lov qabul qiladi, yangi o‘quvchi va lidlarni ro‘yxatga oladi.' },
    { key: 'teacher', Icon: LuGraduationCap, angle: -90 + (360 / 7) * 2, title: 'O‘qituvchi', desc: 'Davomat, baho va kurs dasturini real vaqtda yuritadi.' },
    { key: 'parent', Icon: LuMessageCircle, angle: -90 + (360 / 7) * 3, title: 'Ota-ona', desc: 'Telegram botda farzandining davomati, bahosi va qarzini ko‘radi.' },
    { key: 'student', Icon: LuUsersRound, angle: -90 + (360 / 7) * 4, title: 'O‘quvchi', desc: 'QR karta orqali darsga kirganda davomat avtomatik belgilanadi.' },
    { key: 'verify', Icon: LuShieldCheck, angle: -90 + (360 / 7) * 5, title: 'Tekshiruv', desc: 'To‘lov cheki va sertifikat QR kod orqali ochiq tekshiriladi.' },
    { key: 'leads', Icon: LuUserCheck, angle: -90 + (360 / 7) * 6, title: 'Lidlar', desc: 'Saytdagi so‘rovnomalardan yangi mijozlar avtomatik tushadi.' }
  ]
  const flows = [
    { key: 'qrAttendance', from: 'student', to: 'parent', label: 'Davomat' },
    { key: 'attendance', from: 'teacher', to: 'parent', label: 'Davomat' },
    { key: 'payment', from: 'reception', to: 'owner', label: 'To‘lov' }
  ]
  const flowSteps = ['O‘qituvchi davomat belgilaydi', 'Ota-ona Telegramda darhol ko‘radi', 'Boshliq hisobotda kuzatadi']
  const stepIcons = [LuGraduationCap, LuMessageCircle, LuBuilding2]
  const VIEW_W = 1080
  const VIEW_H = 620
  const CX = VIEW_W / 2
  const CY = VIEW_H / 2
  const RX = 430
  const RY = 225
  const CORE_RADIUS = 72
  const nodePosition = (angle) => {
    const rad = (angle * Math.PI) / 180
    return { x: CX + Math.cos(rad) * RX, y: CY + Math.sin(rad) * RY }
  }
  const positions = Object.fromEntries(nodes.map((node) => [node.key, nodePosition(node.angle)]))
  const trimToTarget = (from, to, distance) => {
    const dx = to.x - from.x
    const dy = to.y - from.y
    const length = Math.hypot(dx, dy) || 1
    return { x: to.x - (dx / length) * distance, y: to.y - (dy / length) * distance }
  }
  const trimToBox = (from, to) => {
    const dx = to.x - from.x
    const dy = to.y - from.y
    const scale = Math.min(94 / (Math.abs(dx) || 1e-6), 62 / (Math.abs(dy) || 1e-6))
    return { x: from.x + dx * scale, y: from.y + dy * scale }
  }
  const flowPaths = flows.map((flow) => {
    const from = positions[flow.from]
    const to = positions[flow.to]
    const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }
    const control = { x: mid.x + (mid.x - CX) * 0.32, y: mid.y + (mid.y - CY) * 0.32 }
    const start = trimToBox(from, control)
    const end = trimToBox(to, control)
    return {
      ...flow,
      path: `M${start.x},${start.y} Q${control.x},${control.y} ${end.x},${end.y}`,
      labelX: 0.25 * start.x + 0.5 * control.x + 0.25 * end.x,
      labelY: 0.25 * start.y + 0.5 * control.y + 0.25 * end.y,
      labelWidth: Math.max(60, flow.label.length * 6.6 + 22)
    }
  })
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduceMotion(media.matches)
  }, [])
  return (
    <section id="ecosystem" className="w-full border-y border-white/[0.07] bg-white/[0.018] py-20 lg:py-28">
      <div className="section">
        <div className="mx-auto flex max-w-2xl flex-col items-center gap-4 text-center">
          <span className="eyebrow"><LuLayers className="h-3.5 w-3.5" />{t("Ekotizim")}</span>
          <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">{t("Bitta markaz —")}{' '}<span className="text-sky">{t("bitta bog‘langan tizim")}</span></h2>
          <p className="text-base leading-7 text-white/50">{t("EduNur har bir ishtirokchini bir-biriga real vaqtda bog‘laydi: o‘qituvchi davomat belgilaydi, ota-ona Telegramda darhol ko‘radi, boshliq hisobotda kuzatadi. Hech kim alohida ishlamaydi.")}</p>
        </div>

        <div className="mt-16 hidden justify-center md:flex">
          <div className="relative w-full" style={{ maxWidth: VIEW_W }}>
            <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className="h-auto w-full overflow-visible" style={{ aspectRatio: `${VIEW_W} / ${VIEW_H}` }} role="img" aria-label={t('EduNur ekotizimi')}>
              <defs>
                <marker id="eco-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M0,0 L10,5 L0,10 z" fill="#69b7ff" />
                </marker>
              </defs>
              <ellipse cx={CX} cy={CY} rx={RX} ry={RY} fill="none" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="2 7" opacity="0.22" />
              {nodes.map((node) => {
                const from = trimToTarget(positions[node.key], { x: CX, y: CY }, CORE_RADIUS + 4)
                const to = trimToTarget({ x: CX, y: CY }, positions[node.key], 62)
                const active = activeNode === node.key
                const path = `M${from.x},${from.y} L${to.x},${to.y}`
                return (
                  <g key={node.key}>
                    <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={active ? '#69b7ff' : '#64748b'} strokeWidth={active ? 2.5 : 1.75} strokeLinecap="round" className="transition-all duration-200" />
                    {!reduceMotion && (
                      <circle r={active ? 4 : 3} fill="#69b7ff">
                        <animateMotion dur={`${3 + (node.angle % 5) * 0.3}s`} repeatCount="indefinite" path={path} />
                      </circle>
                    )}
                  </g>
                )
              })}
              {flowPaths.map((flow) => {
                const active = activeNode === flow.from || activeNode === flow.to
                return (
                  <g key={flow.key}>
                    <path d={flow.path} fill="none" stroke="#69b7ff" strokeWidth={active ? 2.5 : 2} strokeDasharray="5 5" markerEnd="url(#eco-arrow)" opacity={active ? 1 : 0.55} className="transition-all duration-200" />
                    {!reduceMotion && (
                      <circle r="3.5" fill="#69b7ff">
                        <animateMotion dur="2.6s" repeatCount="indefinite" path={flow.path} />
                      </circle>
                    )}
                    <g transform={`translate(${flow.labelX}, ${flow.labelY})`}>
                      <rect x={-flow.labelWidth / 2} y="-12" width={flow.labelWidth} height="24" rx="12" fill={light ? '#ffffff' : '#08152b'} stroke={active ? '#69b7ff' : light ? '#cbd5e1' : '#264066'} className="transition-all duration-200" />
                      <text x="0" y="4" textAnchor="middle" fontSize="11" fontWeight="600" fill={light ? '#334155' : '#bfdcff'}>{t(flow.label)}</text>
                    </g>
                  </g>
                )
              })}
            </svg>
            <div
              className={`absolute flex flex-col items-center justify-center gap-0.5 rounded-full border shadow-2xl ${light ? 'border-slate-200 bg-white text-slate-950 shadow-slate-900/15' : 'border-white/10 bg-[#071026] text-white shadow-black/30'}`}
              style={{ width: CORE_RADIUS * 2, height: CORE_RADIUS * 2, left: `${(CX / VIEW_W) * 100}%`, top: `${(CY / VIEW_H) * 100}%`, transform: 'translate(-50%, -50%)' }}
            >
              <span className="font-space text-2xl font-bold tracking-tight">{t("EduNur")}</span>
              <span className={`text-[11px] ${light ? 'text-slate-500' : 'text-white/40'}`}>{t("Yagona markaz")}</span>
            </div>
            {nodes.map((node) => {
              const point = positions[node.key]
              const active = activeNode === node.key
              return (
                <button
                  type="button"
                  key={node.key}
                  onMouseEnter={() => setActiveNode(node.key)}
                  onMouseLeave={() => setActiveNode(null)}
                  onFocus={() => setActiveNode(node.key)}
                  onBlur={() => setActiveNode(null)}
                  className={`absolute flex w-44 -translate-x-1/2 -translate-y-1/2 items-start gap-2.5 rounded-2xl border p-3 text-left transition-all duration-200 ${active ? (light ? 'z-10 scale-[1.04] border-electric/40 bg-white shadow-2xl shadow-electric/10' : 'z-10 scale-[1.04] border-sky/60 bg-[#0d1a33] shadow-2xl shadow-sky/10') : (light ? 'border-slate-200 bg-white shadow-xl shadow-slate-900/10' : 'border-white/10 bg-[#071122]/90 shadow-xl shadow-black/20')}`}
                  style={{ left: `${(point.x / VIEW_W) * 100}%`, top: `${(point.y / VIEW_H) * 100}%` }}
                >
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-all duration-200 ${active ? 'bg-sky text-[#041022]' : 'bg-sky/15 text-sky'}`}>
                    <node.Icon className="text-[18px]" />
                  </span>
                  <span className="min-w-0">
                    <span className={`block text-[13px] font-semibold leading-tight ${light ? 'text-slate-900' : 'text-white'}`}>{t(node.title)}</span>
                    <span className={`mt-0.5 block text-[11.5px] leading-snug ${light ? 'text-slate-600' : 'text-white/40'}`}>{t(node.desc)}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="relative mt-10 flex flex-col gap-3 md:hidden">
          <div className="absolute bottom-6 left-[36px] top-6 w-0.5 bg-sky/25 max-[425px]:hidden" aria-hidden="true" />
          {nodes.map((node) => (
            <div key={node.key} className={`relative flex items-start gap-3.5 rounded-2xl border p-4 ${light ? 'border-slate-200 bg-white shadow-sm shadow-slate-900/5' : 'border-white/10 bg-white/[0.035]'}`}>
              <span className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky/15 text-sky">
                <node.Icon className="text-[20px]" />
              </span>
              <div className="min-w-0">
                <p className={`font-semibold ${light ? 'text-slate-900' : 'text-white'}`}>{t(node.title)}</p>
                <p className={`mt-0.5 text-sm leading-relaxed ${light ? 'text-slate-600' : 'text-white/40'}`}>{t(node.desc)}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mx-auto mt-12 flex max-w-3xl flex-col items-stretch justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.035] px-4 py-4 sm:flex-row sm:items-center sm:gap-1">
          {flowSteps.map((step, index) => {
            const StepIcon = stepIcons[index] || LuGraduationCap
            return (
              <div key={step} className="flex flex-1 items-center gap-2">
                <div className="flex items-center gap-2 text-[13px] font-medium text-white/60 sm:text-sm">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/10 bg-[#071122] text-sky">
                    <StepIcon className="text-[14px]" />
                  </span>
                  {t(step)}
                </div>
                {index < flowSteps.length - 1 && <LuArrowRight className="mx-1 hidden shrink-0 text-sky/40 sm:block" />}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

function AiAssistantSection() {
  const { t } = useLanguage()
  const capabilities = [
    {
      icon: LuGraduationCap,
      title: 'O‘quvchi uchun tushunarli izoh',
      text: 'Mavzuni sodda qilib tushuntiradi va masalani yechish yo‘lini ko‘rsatadi.'
    },
    {
      icon: LuUsers,
      title: 'Jamoa uchun amaliy ko‘mak',
      text: 'O‘qituvchi va markaz xodimlariga o‘z panelidagi ishlarni bajarishda yordam beradi.'
    },
    {
      icon: LuShieldCheck,
      title: 'Tasdiq sizning qo‘lingizda',
      text: 'Ma’lumotni o‘zgartirishdan oldin AI amalni ko‘rsatadi. Faqat tasdiqlasangiz bajariladi.'
    }
  ]

  return (
    <Section id="ai-yordamchi" className="overflow-hidden border-y border-white/[0.07] bg-[#071122]">
      <div className="pointer-events-none absolute -right-36 top-8 h-80 w-80 rounded-full bg-electric/15 blur-[100px]" />
      <div className="section relative grid items-center gap-12 lg:grid-cols-[1.05fr_.95fr] lg:gap-20">
        <div>
          <SectionHead
            eyebrow="EduNur AI"
            title="Savolga javob. Kerakli ishga yordam."
            text="EduNur AI saytdan foydalanish va o‘qish bo‘yicha savollarga javob beradi. Markaz jamoasi va platforma egasiga esa kundalik ishlarni bajarishda ko‘maklashadi."
          />
          <div className="mt-9 divide-y divide-white/10">
            {capabilities.map((item) => (
              <div key={item.title} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-sky/15 bg-sky/10 text-sky">
                  <item.icon className="h-[18px] w-[18px]" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-white">{t(item.title)}</h3>
                  <p className="mt-1 max-w-lg text-xs leading-5 text-white/50">{t(item.text)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[500px]">
          <div className="absolute -inset-5 rounded-[32px] border border-sky/10" aria-hidden="true" />
          <div className="relative overflow-hidden rounded-[26px] border border-white/10 bg-[#0b1830] shadow-2xl shadow-black/30">
            <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-600 text-white"><LuSparkles className="h-4 w-4" /></span>
              <div>
                <p className="text-xs font-extrabold text-white">{t('EduNur AI yordamchi')}</p>
                <p className="mt-0.5 text-[10px] font-medium text-white/40">{t('Siz nazorat qilasiz')}</p>
              </div>
              <span className="ml-auto flex items-center gap-1.5 text-[10px] font-bold text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />{t('Javob berishga tayyor')}
              </span>
            </div>
            <div className="space-y-4 p-5 sm:p-6">
              <div className="ml-auto max-w-[88%] rounded-2xl rounded-br-md bg-blue-600 px-4 py-3 text-xs leading-5 text-white">
                {t('Yangi o‘quvchi qo‘shish uchun nimalar kerak?')}
              </div>
              <div className="max-w-[92%] rounded-2xl rounded-bl-md border border-white/10 bg-white/[0.045] px-4 py-3.5 text-xs leading-5 text-white/75">
                {t('Ism-familiya va telefon raqami kerak. Guruh va to‘lov ma’lumotlarini ham qo‘shishingiz mumkin. Xohlasangiz, o‘quvchini hozir qo‘shishga tayyorlayman.')}
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-sky/20 bg-sky/[0.08] px-3 py-2 text-[10px] font-bold text-sky">
                  <LuCheck className="h-3.5 w-3.5" />{t('Saqlashdan oldin sizdan tasdiq so‘raladi')}
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#071122] px-3 py-2.5">
                <span className="h-2 w-2 rounded-full bg-sky/80" />
                <span className="text-[10px] font-medium text-white/35">{t('Savolingizni yozing...')}</span>
                <LuArrowRight className="ml-auto h-3.5 w-3.5 text-white/30" />
              </div>
            </div>
          </div>
          <p className="mt-4 text-center text-[10px] leading-5 text-white/35">{t('AI imkoniyatlari foydalanuvchining roli va ruxsatlariga mos ishlaydi.')}</p>
        </div>
      </div>
    </Section>
  )
}

function LivePanelSection() {
  const { t } = useLanguage()
  const [activeTab, setActiveTab] = useState(0)
  const tabs = [
    { label: 'Dashboard', icon: LuGauge },
    { label: 'Davomat', icon: LuCalendarCheck },
    { label: 'Jadval', icon: LuNotebookTabs },
    { label: 'To‘lovlar', icon: LuWallet }
  ]
  return (
    <section id="jonli-panel" className="border-y border-white/[0.07] bg-white/[0.018] py-20 sm:py-24">
      <div className="section grid gap-10 lg:grid-cols-[1fr_1.5fr] lg:items-start lg:gap-16">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">{t("Panelni jonli ko‘ring")}</h2>
          <p className="mt-3 text-sm leading-7 text-white/50 sm:text-base">{t("Pastdagi bo‘limlarni bosing — real ilova qanday ishlashini shu yerning o‘zida his qiling.")}</p>
          <div className="mt-8 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:flex lg:flex-col">
            {tabs.map((tab, index) => (
              <button
                key={tab.label}
                type="button"
                onClick={() => setActiveTab(index)}
                aria-pressed={activeTab === index}
                className={`flex h-11 items-center justify-center gap-2 rounded-xl px-3 text-xs font-bold transition sm:justify-start sm:px-4 sm:text-sm ${activeTab === index ? 'bg-white text-[#041022]' : 'border border-white/10 bg-white/[0.05] text-white/60 hover:bg-white/[0.1] hover:text-white'}`}
              >
                <tab.icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{t(tab.label)}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="glass w-full overflow-hidden rounded-2xl border-white/10 bg-[#071026] shadow-2xl shadow-black/40">
          <div className="flex h-10 items-center gap-1.5 border-b border-white/10 px-4">
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
            <span className="ml-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white/30">{t("EduNur ·")}{' '}{t(tabs[activeTab].label)}</span>
          </div>
          <div key={activeTab} className="landing-demo-pop p-5 sm:p-6">
            {activeTab === 0 && (
              <div>
                <p className="text-xs text-white/40">{t("Bu oygi tushum")}</p>
                <div className="mt-2 flex items-end gap-3">
                  <p className="text-3xl font-extrabold text-white">{t("27 495 202")}{' '}<span className="text-sm font-normal text-white/40">{t("UZS")}</span></p>
                </div>
                <span className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-emerald-300"><LuTrendingUp className="h-3.5 w-3.5" />{t("+18.4%")}</span>
                <div className="mt-5 flex h-16 items-end gap-2">
                  {[40, 55, 45, 70, 60, 85, 75].map((height, index) => (
                    <div key={height} className="landing-demo-rise flex-1 rounded-t-md bg-gradient-to-t from-blue-600 to-sky" style={{ height: `${height}%`, animationDelay: `${index * 80}ms` }} />
                  ))}
                </div>
                <div className="mt-5 divide-y divide-white/10 border-t border-white/10">
                  <div className="flex items-center justify-between py-3">
                    <div><p className="text-sm font-bold text-white">{t("Yangi to‘lov")}</p><p className="mt-0.5 text-xs text-white/40">{t("Ingliz tili — B2")}</p></div>
                    <span className="text-sm font-bold text-emerald-300">{t("+450 000")}</span>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <div><p className="text-sm font-bold text-white">{t("Davomat belgilandi")}</p><p className="mt-0.5 text-xs text-white/40">{t("12-guruh, bugun")}</p></div>
                    <span className="rounded-full bg-sky/10 px-2.5 py-1 text-[10px] font-bold text-sky">{t("Bajarildi")}</span>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 1 && (
              <div>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-white">{t("12-guruh · bugun")}</p>
                  <span className="rounded-full bg-emerald-400/10 px-3 py-1 text-[11px] font-bold text-emerald-200">{t("18/20 keldi")}</span>
                </div>
                <div className="mt-5 grid gap-2">
                  {[
                    ['Ali Valiyev', 'Keldi', 'bg-emerald-400/10 text-emerald-200'],
                    ['Sardor Rahmatov', 'Keldi', 'bg-emerald-400/10 text-emerald-200'],
                    ['Madinabonu Karimova', 'Kechikdi', 'bg-amber-300/10 text-amber-200'],
                    ['Javohir To‘rayev', 'Kelmadi', 'bg-rose-400/10 text-rose-200']
                  ].map(([name, status, tone], index) => (
                    <div key={name} className="landing-demo-pop flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3" style={{ animationDelay: `${index * 90}ms` }}>
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/[0.06] text-[10px] font-black text-white/60">{name.split(' ').map((part) => part[0]).join('')}</span>
                      <p className="flex-1 text-xs font-bold text-white/80">{name}</p>
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${tone}`}>{status}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 2 && (
              <div>
                <p className="text-sm font-bold text-white">{t("Bugungi darslar")}</p>
                <div className="mt-5 grid gap-2">
                  {[
                    ['09:00', 'Ingliz tili — B2', 'Dilnoza Karimova', '301-xona'],
                    ['11:00', 'Matematika', 'Sardor Aliyev', '204-xona'],
                    ['14:00', 'UX/UI asoslari', 'Nilufar O‘rayeva', 'Lab-2'],
                    ['16:00', 'Test tayyorgarligi', 'Javohir Ergashev', '108-xona']
                  ].map(([time, subject, teacher, room], index) => (
                    <div key={time} className="landing-demo-pop flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3" style={{ animationDelay: `${index * 90}ms` }}>
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sky/10 text-sky"><LuClock className="h-4 w-4" /></span>
                      <div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-white">{subject}</p><p className="mt-0.5 truncate text-[10px] text-white/40">{teacher}{' '}{t("·")}{' '}{room}</p></div>
                      <span className="text-xs font-black text-sky">{time}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 3 && (
              <div>
                <p className="text-xs text-white/40">{t("Jami tushum")}</p>
                <p className="mt-2 text-3xl font-extrabold text-white">{t("27 495 202")}{' '}<span className="text-sm font-normal text-white/40">{t("UZS")}</span></p>
                <div className="mt-5 grid gap-2">
                  {[
                    ['Ingliz tili — B2', 'Ali Valiyev', '+450 000', 'To‘langan'],
                    ['Matematika', 'Madinabonu Karimova', '+380 000', 'To‘langan'],
                    ['UX/UI kursi', 'Javohir To‘rayev', '250 000', 'Qarz'],
                    ['Test tayyorgarligi', 'Sardor Rahmatov', '+320 000', 'To‘langan']
                  ].map(([course, student, amount, status], index) => (
                    <div key={course} className="landing-demo-pop flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3" style={{ animationDelay: `${index * 90}ms` }}>
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sky/10 text-sky"><LuWallet className="h-4 w-4" /></span>
                      <div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-white">{course}</p><p className="mt-0.5 truncate text-[10px] text-white/40">{student}</p></div>
                      <div className="text-right"><p className={`text-xs font-black ${status === 'Qarz' ? 'text-amber-200' : 'text-emerald-300'}`}>{amount}</p><p className="mt-0.5 text-[10px] text-white/35">{status}</p></div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

function OnboardingSection() {
  const { t } = useLanguage()
  const steps = [
    { icon: LuRocket, title: 'Ro‘yxatdan o‘tish', text: 'Platforma egasi markazni yaratadi va rahbarga kirish beradi.' },
    { icon: LuBuilding2, title: 'Markazni sozlash', text: 'Guruhlar, xodimlar, kurslar va to‘lov qoidalari kiritiladi.' },
    { icon: LuUsers, title: 'Ma’lumot ko‘chirish', text: 'Mavjud o‘quvchilar va lidlar Excel yoki API orqali yuklanadi.' },
    { icon: LuBadgeCheck, title: 'Ishga tushirish', text: 'Jamoa o‘qitiladi va tizim kundalik ishga qo‘shiladi.' }
  ]
  return (
    <Section className="border-y border-white/[0.07] bg-white/[0.018]">
      <div className="section">
        <SectionHead
          center
          eyebrow="Ishga tushirish"
          title="3 kunda ishga tayyor"
          text="O‘rnatish uchun murakkab texnik bilim kerak emas. Bizning jamoa har bosqichda yordam beradi."
        />
        <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <div key={step.title} className="relative glass rounded-2xl p-5">
              <span className="absolute right-4 top-4 text-4xl font-extrabold text-white/[0.05]">{t("0")}{index + 1}</span>
              <IconTile icon={step.icon} tone={index === 3 ? 'green' : 'blue'} />
              <p className="mt-4 text-sm font-extrabold text-white">{t(step.title)}</p>
              <p className="mt-2 text-xs leading-5 text-white/40">{t(step.text)}</p>
            </div>
          ))}
        </div>
      </div>
    </Section>
  )
}

function CaseStudySection() {
  const { t } = useLanguage()
  return (
    <Section>
      <div className="section">
        <div className="overflow-hidden rounded-[30px] border border-white/12 bg-white/[0.04]">
          <div className="grid lg:grid-cols-[1.1fr_.9fr]">
            <div className="relative min-h-[360px]">
              <img src={IMAGES.team} alt={t('Markaz jamoasi')} className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#050914] via-[#050914]/30 to-transparent" />
              <div className="absolute bottom-6 left-6 right-6">
                <span className="rounded-full border border-white/15 bg-black/30 px-3 py-1 text-[10px] font-bold text-white/60 backdrop-blur">{t("Muvaffaqiyat tarixi")}</span>
                <p className="mt-3 max-w-md text-2xl font-extrabold leading-tight text-white">{t("“Bilim Ziyo” markazi 6 oyda 2 barobar o‘sdi")}</p>
              </div>
            </div>
            <div className="p-7 sm:p-10">
              <LuQuote className="h-8 w-8 text-sky/50" />
              <p className="mt-5 text-lg font-semibold leading-8 text-white/75">{t("Avval lidlar Instagram directda yo‘qolib ketardi. Endi har bir murojaat tizimda, har bir to‘lov tarixi aniq. Rahbar sifatida markazni boshqarish ancha osonlashdi.")}</p>
              <div className="mt-6 flex items-center gap-3">
                <img src={IMAGES.teacher} alt="Dilnoza Karimova" className="h-11 w-11 rounded-full object-cover" loading="lazy" />
                <div>
                  <p className="text-sm font-extrabold text-white">{t("Dilnoza Karimova")}</p>
                  <p className="text-[11px] text-white/35">{t("Bilim Ziyo markazi rahbari")}</p>
                </div>
              </div>
              <div className="mt-7 grid grid-cols-3 gap-3 border-t border-white/10 pt-6">
                {[['+124%', 'Daromad'], ['68%', 'CRM konversiya'], ['-32%', 'Qo‘lda ish']].map(([value, label]) => (
                  <div key={label}>
                    <p className="text-xl font-extrabold text-sky">{value}</p>
                    <p className="mt-1 text-[10px] text-white/35">{t(label)}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Section>
  )
}

function TestimonialsSection() {
  const { t } = useLanguage()
  const [items, setItems] = useState([])
  useEffect(() => {
    api('/public/reviews')
      .then((result) => setItems(result.reviews || []))
      .catch(() => setItems([]))
  }, [])
  return (
    <Section id="fikrlar" className="scroll-mt-[68px] border-y border-white/[0.07] bg-white/[0.018]">
      <div className="section">
        <SectionHead center eyebrow="Fikrlar" title="Markaz rahbarlari nima deydi?" text="EduNur foydalanuvchilarining baholari va izohlari." />
        <div className="mt-11 grid gap-4 md:grid-cols-3">
          {items.map((item) => (
            <div key={item.id} className="glass rounded-2xl p-6 transition duration-300 hover:-translate-y-1 hover:border-white/20">
              <div className="flex gap-0.5 text-amber-300">
                {[1, 2, 3, 4, 5].map((star) => <LuStar key={star} className={`h-3.5 w-3.5 ${star <= item.rating ? 'fill-current' : 'text-white/15'}`} />)}
              </div>
              <p className="mt-4 min-h-14 text-sm leading-7 text-white/60">{t("“")}{item.comment}{t("”")}</p>
              <div className="mt-6 flex items-center gap-3 border-t border-white/10 pt-5">
                <ProfileAvatar publicPhoto photo={item.profilePhoto} name={item.ownerName} className="h-10 w-10" fallbackClassName="bg-white/10 text-white" />
                <div>
                  <p className="text-xs font-extrabold text-white">{item.ownerName}</p>
                  <p className="mt-0.5 text-[10px] text-white/35">{item.companyName}{' '}{t("rahbari")}</p>
                </div>
              </div>
            </div>
          ))}
          {!items.length && <p className="col-span-full rounded-2xl border border-dashed border-white/10 p-6 text-center text-sm text-white/40">{t("Hali fikrlar yo‘q. Markaz rahbarlari fikrlarini keyinroq shu yerda ko‘rishingiz mumkin.")}</p>}
        </div>
        {items.length > 0 && <div className="mt-8 text-center"><Link to="/fikrlar" className="btn-ghost">{t("Barcha fikrlar")}{' '}<LuArrowRight className="h-4 w-4" /></Link></div>}
      </div>
    </Section>
  )
}

function AddonsSection() {
  const { t } = useLanguage()
  return (
    <Section className="border-y border-white/[0.07] bg-white/[0.018]">
      <div className="section">
        <div className="grid gap-10 lg:grid-cols-[.9fr_1.1fr] lg:items-center">
          <SectionHead eyebrow="Qo‘shimcha imkoniyatlar" title="Kerak bo‘lganda kengaytiring" text="Asosiy tarifga qo‘shib, markazingiz uchun maxsus ishlaydigan modullarni ulang." />
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { icon: LuGlobe, title: 'Shaxsiy landing', text: 'Markazingiz uchun alohida ro‘yxatdan o‘tish sahifasi.' },
              { icon: LuMessagesSquare, title: 'SMS paketi', text: 'Ota-onalarga ishonchli SMS xabarlar.' },
              { icon: LuWorkflow, title: 'Filial boshqaruvi', text: 'Bir nechta filialni yagona panelda boshqaring.' },
              { icon: BarChartPlaceholder, title: 'Maxsus hisobot', text: 'Kerakli kesimda avtomatik hisobot.' }
            ].map((item) => (
              <div key={item.title} className="glass rounded-2xl p-5">
                <IconTile icon={item.icon} tone="violet" />
                <p className="mt-3 text-sm font-extrabold text-white">{t(item.title)}</p>
                <p className="mt-1.5 text-xs leading-5 text-white/40">{t(item.text)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Section>
  )
}

function BarChartPlaceholder(props) {
  return <LuChartNoAxesCombined {...props} />
}

function RoiSection() {
  const { t } = useLanguage()
  const [students, setStudents] = useState(120)
  const [fee, setFee] = useState(600000)
  const monthly = students * fee
  return (
    <Section>
      <div className="section">
        <div className="grid gap-10 rounded-[30px] border border-white/12 bg-gradient-to-br from-electric/10 via-white/[0.035] to-transparent p-6 sm:p-9 lg:grid-cols-2 lg:p-11">
          <div>
            <span className="eyebrow"><LuGauge className="h-3.5 w-3.5" />{t("ROI kalkulyator")}</span>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">{t("Markazingiz qancha tejaydi?")}</h2>
            <p className="mt-4 text-sm leading-7 text-white/50">{t("O‘quvchilar soni va o‘rtacha oylik to‘lovni kiriting. Tizim qo‘lda bajariladigan ishlardan qancha vaqt va pul tejashini taxminiy ko‘rsatadi.")}</p>
            <div className="mt-7 space-y-5">
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-white/60"><span>{t("O‘quvchilar soni")}</span><span className="text-sky">{students}</span></div>
                <input type="range" min="20" max="500" step="10" value={students} onChange={(e) => setStudents(Number(e.target.value))} className="mt-3 w-full accent-electric" />
              </div>
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-white/60"><span>{t("O‘rtacha oylik to‘lov")}</span><span className="text-sky">{money(fee, true, false)}</span></div>
                <input type="range" min="200000" max="2000000" step="50000" value={fee} onChange={(e) => setFee(Number(e.target.value))} className="mt-3 w-full accent-electric" />
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-white/12 bg-[#071122]/80 p-6">
            <p className="text-[10px] font-bold uppercase tracking-[.2em] text-white/35">{t("Taxminiy natija")}</p>
            <div className="mt-5 space-y-3">
              {[
                ['Oylik potensial tushum', money(monthly, true, false)],
                ['Bir oyda tejaladigan vaqt', `${Math.round(students * 0.18)} soat`],
                ['Lid konversiyasi o‘sishi', '+22%'],
                ['Qog‘oz ishlarining kamayishi', '-32%']
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between border-b border-white/10 pb-3 last:border-0 last:pb-0">
                  <span className="text-xs text-white/45">{t(label)}</span>
                  <span className="text-sm font-extrabold text-white">{value}</span>
                </div>
              ))}
            </div>
            <div className="mt-5 rounded-xl border border-emerald-300/15 bg-emerald-400/10 p-4">
              <p className="text-[10px] font-semibold text-emerald-100/60">{t("EduNur tarifi Standart")}</p>
              <p className="mt-1 text-lg font-extrabold text-emerald-200">{students <= 50 ? '499 000' : students <= 200 ? '899 000' : '1 490 000'}{' '}{t("so‘m/oy")}</p>
            </div>
            <a href="#boglanish" className="btn-primary mt-5 w-full">{t("Batafsil hisoblatish")}{' '}<LuArrowRight className="h-4 w-4" /></a>
          </div>
        </div>
      </div>
    </Section>
  )
}

function FaqSection() {
  const { t } = useLanguage()
  const [open, setOpen] = useState(0)
  const faqs = [
    ['Ma’lumotlarimiz xavfsizmi?', 'Ha. Har bir markaz ma’lumotlari server tomonda tenant ID bo‘yicha izolyatsiya qilinadi. Parollar bcrypt orqali xeshlanadi, cheklar faqat avtorizatsiya bilan ochiladi.'],
    ['Tizimni o‘zimiz ishga tushira olamizmi?', 'Ha. Platforma egasi markaz va rahbar hisobini yaratadi. Rahbar xodimlarni qo‘shadi va ma’lumotlarni kiritadi. Kerak bo‘lsa, jamoamiz onlayn yordam beradi.'],
    ['Obuna muddati tugasa nima bo‘ladi?', 'Rahbar, menejer va xodimlar paneli vaqtincha yopiladi va to‘lov sahifasi ko‘rsatiladi. Platforma egasi bloklanmaydi. Chek yuborib, tasdiqlangach dostup avtomatik tiklanadi.'],
    ['Telefon va planshetda ishlaydimi?', 'Ha. Interfeys to‘liq responsiv. 425px gacha bo‘lgan ekranlarda tezkor mobil pastki navigatsiya ko‘rsatiladi.'],
    ['Mavjud Excel ma’lumotlarini ko‘chirsak bo‘ladimi?', 'Ha. O‘quvchilar va lidlarni Excel fayldan import qilish xizmati mavjud. Premium tarifda API orqali avtomatik sinxronizatsiya ham mumkin.'],
    ['To‘lovni qanday amalga oshiramiz?', 'To‘lov sahifasida karta raqami, karta egasi va summa alohida nusxalanadi. To‘lovdan so‘ng chek yoki skrinshot yuklaysiz. Egasi tasdiqlagach obuna uzayadi.'],
    ['Bir nechta filialni boshqara olamizmi?', 'Premium tarifda filiallar moduli mavjud. Har bir filial o‘z guruhi va xodimlariga ega bo‘ladi, rahbar esa konsolidatsiyalangan hisobotni ko‘radi.'],
    ['Telegram guruhlar avtomatizatsiyasi qanday ishlaydi?', 'Markaz Telegram administrator akkauntini ulaydi. Yangi guruh yaratilganda tizim Telegram guruhini ochadi, logotip va o‘qituvchi huquqlarini sozlaydi, faol o‘quvchilarga taklif havolasini yuboradi. Imkoniyat tarif moduli orqali yoqiladi.'],
    ['Yillik to‘lovda chegirma bormi?', 'Ha, yillik tarifda 15% chegirma mavjud. Yakuniy shartlar platforma egasi bilan kelishiladi.']
  ]
  return (
    <Section id="savollar" className="scroll-mt-[68px] border-y border-white/[0.07] bg-white/[0.018]">
      <div className="section">
        <div className="grid gap-10 lg:grid-cols-[.8fr_1.2fr]">
          <div>
            <SectionHead eyebrow="FAQ" title="Ko‘p beriladigan savollar" text="Javob topa olmadingizmi? Bizga yozing — 15 daqiqada javob beramiz." />
            <a href="#boglanish" className="btn-ghost mt-6">{t("Savol yuborish")}{' '}<LuArrowRight className="h-4 w-4" /></a>
          </div>
          <div className="space-y-2">
            {faqs.map(([question, answer], index) => (
              <div key={question} className={`overflow-hidden rounded-2xl border transition ${open === index ? 'border-electric/30 bg-electric/[0.06]' : 'border-white/10 bg-white/[0.03]'}`}>
                <button type="button" onClick={() => setOpen(open === index ? -1 : index)} className="flex w-full items-center justify-between gap-4 p-4 text-left">
                  <span className="text-sm font-bold text-white/80">{t(question)}</span>
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-white/10 bg-white/5 text-white/50">
                    {open === index ? <LuMinus className="h-3.5 w-3.5" /> : <LuPlus className="h-3.5 w-3.5" />}
                  </span>
                </button>
                {open === index && <p className="px-4 pb-4 text-xs leading-6 text-white/45">{t(answer)}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </Section>
  )
}

function VerifySection() {
  const { t } = useLanguage()
  const [code, setCode] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)
  const imageUrl = result?.imageUrl?.startsWith('/api/') ? `${API_BASE}${result.imageUrl.slice(4)}` : result?.imageUrl

  const verify = async (value = code) => {
    const number = String(value || '').trim()
    if (!number) return
    setChecking(true)
    setError('')
    setResult(null)
    try {
      const data = await api(`/public/certificates/${encodeURIComponent(number)}`)
      setResult(data.certificate)
    } catch (err) {
      setError(t(err?.message || 'Sertifikat topilmadi.'))
    } finally {
      setChecking(false)
    }
  }

  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get('cert')
    if (value) {
      setCode(value.toUpperCase())
      void verify(value)
      window.setTimeout(() => document.getElementById('tekshiruv')?.scrollIntoView({ behavior: 'smooth' }), 300)
    }
  }, [])

  const submit = (event) => {
    event.preventDefault()
    void verify()
  }
  const points = [
    { icon: LuZap, text: 'Bir soniyada tekshiruv natijasi' },
    { icon: LuShieldCheck, text: 'Soxtalashtirishdan himoya' },
    { icon: LuBadgeCheck, text: 'Ochiq va tushunarli ma’lumot' }
  ]
  return (
    <Section id="tekshiruv" className="border-y border-white/[0.07] bg-white/[0.018]">
      <div className="section">
        <div className="grid gap-10 lg:grid-cols-[.85fr_1.15fr] lg:items-center">
          <div>
            <SectionHead eyebrow="Tekshiruv" title="Sertifikat haqiqiyligini bir soniyada tekshiring" text="Sertifikat raqamini kiriting yoki sertifikatdagi QR-kodni oching. Markaz nomi, o‘quvchi va yo‘nalish darhol chiqadi." />
            <div className="mt-7 space-y-3">
              {points.map((point) => (
                <div key={point.text} className="flex items-center gap-3 text-sm font-semibold text-white/65">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sky/10 text-sky"><point.icon className="h-4 w-4" /></span>
                  {t(point.text)}
                </div>
              ))}
            </div>
          </div>
          <div className="glass rounded-[26px] p-6 sm:p-8">
            <form onSubmit={submit} className="space-y-4">
              <label className="block">
                <span className="label-dark">{t("Sertifikat raqami yoki QR kodi")}</span>
                <div className="relative mt-1">
                  <LuQrCode className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
                  <input className="input-dark pl-10" placeholder={t('Masalan: EN-2026-004812')} value={code} onChange={(event) => setCode(event.target.value)} required />
                </div>
              </label>
              <button type="submit" className="btn-primary h-12 w-full">{t("Tekshirish")}{' '}<LuArrowRight className="h-4 w-4" />
              </button>
              <p className="text-center text-[10px] leading-5 text-white/25">{t("Hujjatingizdagi QR-kodni kameraga qarating yoki raqamni qo‘lda kiriting.")}</p>
            </form>
            {checking && <p className="mt-4 text-center text-xs font-semibold text-sky">{t("Tekshirilmoqda...")}</p>}
            {error && <p className="mt-4 rounded-xl border border-red-400/20 bg-red-500/10 p-3 text-center text-xs font-bold text-red-300">{error}</p>}
            {result && (
              <div className="mt-5 space-y-3 border-t border-white/10 pt-5">
                <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-3 text-center text-xs font-extrabold text-emerald-300">{t("Sertifikat haqiqiy")}</div>
                {imageUrl && (
                  <a href={imageUrl} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-white/10">
                    <img src={imageUrl} alt={t('Tekshirilgan sertifikat')} className="w-full" />
                  </a>
                )}
                <dl className="grid gap-2 text-xs">
                  <div className="flex justify-between gap-3"><dt className="text-white/35">{t("Sertifikat raqami")}</dt><dd className="font-bold text-white/80">{result.number}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-white/35">{t("O‘quvchi")}</dt><dd className="font-bold text-white/80">{result.studentName}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-white/35">{t("Yo‘nalish")}</dt><dd className="font-bold text-white/80">{result.direction}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-white/35">{t("Markaz")}</dt><dd className="font-bold text-white/80">{result.companyName}</dd></div>
                </dl>
              </div>
            )}
          </div>
        </div>
      </div>
    </Section>
  )
}

function AboutSection() {
  const { t } = useLanguage()
  return (
    <Section id="biz-haqimizda">
      <div className="section">
        <div className="grid gap-12 lg:grid-cols-[1.05fr_.95fr] lg:items-center">
          <div>
            <SectionHead
              eyebrow="Biz haqimizda"
              title="Ta’lim biznesini texnologiya bilan kuchaytiramiz"
              text="EduNur — O‘zbekistondagi o‘quv markazlari uchun yaratilgan mahalliy platforma. Maqsadimiz rahbarlarni qog‘ozbozlikdan xalos qilib, sifatli ta’lim va o‘sishga e’tibor qaratishga yordam berish."
            />
            <div className="mt-7 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[['2021', 'Tashkil topgan'], ['32', 'Faol markaz'], ['9', 'Shahar'], ["24/7", 'Qo‘llab-quvvatlash']].map(([value, label]) => (
                <div key={label}>
                  <p className="text-2xl font-extrabold text-white">{value}</p>
                  <p className="mt-1 text-[10px] text-white/35">{t(label)}</p>
                </div>
              ))}
            </div>
            <div className="mt-7 space-y-3 text-sm leading-7 text-white/45">
              <p>{t("Har bir mahsulot qarori real o‘quv markazlari bilan suhbat asosida qabul qilinadi. Shuning uchun interfeys o‘zbek tilida, jarayonlar esa mahalliy ish tartibiga mos.")}</p>
              <p>{t("Bizning jamoa ta’lim, moliya va dasturiy ta’minot sohasidagi mutaxassislardan iborat.")}</p>
            </div>
          </div>
          <div className="relative overflow-hidden rounded-[26px] border border-white/15 p-2">
            <img src={IMAGES.office} alt={t('EduNur jamoasi')} className="h-[420px] w-full rounded-[20px] object-cover" loading="lazy" />
            <div className="absolute bottom-5 left-5 right-5 rounded-2xl border border-white/15 bg-[#08152b]/92 p-4 backdrop-blur-xl">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-electric/20 text-sky"><LuHeartHandshake className="h-5 w-5" /></span>
                <div>
                  <p className="text-sm font-extrabold text-white">{t("Sizning muvaffaqiyatingiz — bizning missiyamiz")}</p>
                  <p className="mt-0.5 text-[10px] text-white/35">{t("Har bir markaz uchun shaxsiy yondashuv")}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Section>
  )
}

function ValuesSection() {
  const { t } = useLanguage()
  return (
    <Section className="border-y border-white/[0.07] bg-white/[0.018]">
      <div className="section">
        <SectionHead center eyebrow="Qadriyatlarimiz" title="Ishimizning asosidagi 4 tamoyil" />
        <div className="mt-11 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: LuBadgeCheck, title: 'Ishonchlilik', text: 'Ma’lumotlar atomik saqlanadi, tizim barqaror ishlaydi.' },
            { icon: LuHeartHandshake, title: 'Hamkorlik', text: 'Mijoz bilan birga o‘samiz, fikrni darhol hisobga olamiz.' },
            { icon: LuAward, title: 'Sifat', text: 'Har bir detal foydalanuvchi tajribasiga ta’sir qiladi.' },
            { icon: LuGlobe, title: 'Mahalliylik', text: 'O‘zbek tilida, mahalliy to‘lov va ish tartibiga mos.' }
          ].map((item) => (
            <div key={item.title} className="glass rounded-2xl p-6">
              <IconTile icon={item.icon} tone="blue" />
              <p className="mt-4 text-base font-extrabold text-white">{t(item.title)}</p>
              <p className="mt-2 text-xs leading-5 text-white/40">{t(item.text)}</p>
            </div>
          ))}
        </div>
      </div>
    </Section>
  )
}

function RoadmapSection() {
  const { t } = useLanguage()
  return (
    <Section>
      <div className="section">
        <div className="grid gap-10 lg:grid-cols-[.85fr_1.15fr]">
          <SectionHead eyebrow="Yo‘l xaritasi" title="Kelajakda nimalar bo‘ladi?" text="Mahsulotni mijozlar fikri asosida doimiy rivojlantiramiz. Quyida keyingi yirik yo‘nalishlar." />
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              ['2026 Q4', 'Mobil ilova', 'iOS va Android uchun to‘liq native tajriba.'],
              ['2027 Q1', 'AI tahlil', 'Markaz ko‘rsatkichlari asosida shaxsiy tavsiyalar.'],
              ['2027 Q2', 'Onlayn to‘lov', 'Payme va Click bilan avtomatik integratsiya.'],
              ['2027 Q3', 'Filiallar tarmog‘i', 'Ko‘p filialli markazlar uchun konsolidatsiya.']
            ].map(([quarter, title, text]) => (
              <div key={title} className="rounded-2xl border border-white/10 bg-white/[0.035] p-5">
                <span className="rounded-md bg-electric/15 px-2 py-1 text-[9px] font-extrabold text-sky">{quarter}</span>
                <p className="mt-3 text-sm font-extrabold text-white">{t(title)}</p>
                <p className="mt-1.5 text-xs leading-5 text-white/40">{t(text)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Section>
  )
}

function BranchesSection() {
  const { t } = useLanguage()
  return (
    <Section className="border-y border-white/[0.07] bg-white/[0.018]">
      <div className="section">
        <SectionHead center eyebrow="Geografiya" title="O‘zbekiston bo‘ylab ishonch" text="Toshkent, Samarqand, Buxoro, Namangan, Andijon va boshqa shaharlarda markazlar EduNur bilan ishlaydi." />
        <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {['Toshkent', 'Samarqand', 'Buxoro', 'Namangan', 'Andijon', 'Farg‘ona', 'Nukus', 'Qarshi', 'Urganch', 'Jizzax'].map((city) => (
            <div key={city} className="glass flex items-center gap-2 rounded-xl p-3.5 text-xs font-bold text-white/65">
              <LuMapPin className="h-3.5 w-3.5 text-sky" />{city}
            </div>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-6 rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-center">
          <span className="text-sm font-extrabold text-white">{t("Sizning shahringizda ham ishlaymiz.")}</span>
          <a href="#boglanish" className="text-xs font-bold text-sky link-underline">{t("Hududiy menejerga yozish")}</a>
        </div>
      </div>
    </Section>
  )
}

function MapDiscoverySection() {
  const { t } = useLanguage()
  return (
    <Section id="xarita" className="border-y border-white/[0.07] bg-white/[0.018]">
      <div className="section grid items-center gap-10 lg:grid-cols-[.9fr_1.1fr] lg:gap-14">
        <div>
          <SectionHead
            eyebrow="EduNur xaritasi"
            title="O‘zingizga mos o‘quv markazini xaritadan toping"
            text="Markaz manzili, mavjud kurslar va o‘qituvchilar darajasini ko‘ring. Qiziqqan yo‘nalishingizga to‘g‘ridan-to‘g‘ri so‘rov yuboring."
          />
          <div className="mt-7 space-y-3">
            {[
              [LuMapPin, 'Markaz manzili va joylashuvi xaritada'],
              [LuBookOpen, 'Kurslar va o‘qituvchi darajasi'],
              [LuNavigation, 'Yo‘l va taxminiy vaqt']
            ].map(([Icon, text]) => (
              <div key={text} className="flex items-center gap-3 text-sm font-semibold text-white/65">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-electric/15 text-sky"><Icon className="h-4 w-4" /></span>
                {t(text)}
              </div>
            ))}
          </div>
          <Link to="/xarita" className="btn-primary mt-8">{t('Xaritani ko‘rish')} <LuArrowRight className="h-4 w-4" /></Link>
        </div>

        <div className="relative min-h-[330px] overflow-hidden rounded-[28px] border border-white/15 bg-[#344737] shadow-2xl shadow-black/25 sm:min-h-[390px]">
          <img src="https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/10842/15/12248/22690" alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
          <img src="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/15/12248/22690" alt="" loading="lazy" className="pointer-events-none absolute inset-0 h-full w-full object-cover" />
          <div className="absolute left-[27%] top-[31%] grid h-12 w-12 place-items-center rounded-full border-[5px] border-white bg-blue-600 text-white shadow-xl shadow-black/30"><LuMapPin className="h-5 w-5" /></div>
          <div className="absolute right-[20%] top-[56%] grid h-10 w-10 place-items-center rounded-full border-4 border-white bg-amber-500 text-white shadow-xl shadow-black/30"><LuMapPin className="h-4 w-4" /></div>
          <div className="absolute left-4 top-4 flex items-center gap-2 rounded-xl border border-white/70 bg-white/95 px-3 py-2 text-[11px] font-extrabold text-slate-800 shadow-lg">
            <LuMapPin className="h-4 w-4 text-blue-600" />{t('O‘quv markazlari xaritasi')}
          </div>
          <div className="absolute bottom-4 left-4 right-4 rounded-2xl border border-white/70 bg-white/95 p-4 shadow-xl sm:left-auto sm:max-w-[270px]">
            <p className="text-xs font-extrabold text-slate-900">{t('Yaqin markazlarni toping')}</p>
            <p className="mt-1 text-[11px] leading-5 text-slate-500">{t('Kursni tanlang va o‘qishga yozilish uchun so‘rov yuboring.')}</p>
          </div>
          <span className="absolute bottom-1 right-2 rounded bg-white/80 px-1 text-[8px] font-medium text-slate-700">{t('Esri World Imagery Wayback (2026-05-28) · Roads © Esri, HERE, Garmin, OpenStreetMap')}</span>
        </div>
      </div>
    </Section>
  )
}

function UpdatesSection() {
  const { t } = useLanguage()
  return (
    <Section>
      <div className="section">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <SectionHead eyebrow="Yangiliklar" title="Mahsulot yangiliklari" text="Yangi modullar va foydali maslahatlar haqida birinchi bo‘lib biling." className="mb-0" />
          <a href="#boglanish" className="text-xs font-bold text-sky link-underline">{t("Barcha yangiliklar")}</a>
        </div>
        <div className="mt-9 grid gap-4 md:grid-cols-3">
          {[
            { date: '12 sentabr 2026', tag: 'Yangi modul', title: 'Filiallar bo‘yicha konsolidatsiyalangan hisobot', img: IMAGES.books },
            { date: '03 sentabr 2026', tag: 'Yangilanish', title: 'Telegram eslatmalari endi guruh bo‘yicha', img: IMAGES.collaboration },
            { date: '24 avgust 2026', tag: 'Maslahat', title: 'O‘quv markazi uchun 7 ta moliyaviy KPI', img: IMAGES.office }
          ].map((item) => (
            <a key={item.title} href="#boglanish" className="group overflow-hidden rounded-2xl border border-white/10 bg-white/[0.035] transition hover:-translate-y-1 hover:border-white/20">
              <div className="h-40 overflow-hidden">
                <img src={item.img} alt={t(item.title)} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" />
              </div>
              <div className="p-5">
                <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-wide text-white/30"><span className="text-sky">{t(item.tag)}</span><span>{t("·")}</span><span>{t(item.date)}</span></div>
                <p className="mt-2 text-sm font-extrabold leading-6 text-white/80 group-hover:text-white">{t(item.title)}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-[10px] font-bold text-sky">{t("Batafsil")}{' '}<LuArrowUpRight className="h-3 w-3" /></span>
              </div>
            </a>
          ))}
        </div>
      </div>
    </Section>
  )
}

function ContactSection({ settings, onSettingsLoaded }) {
  const { t } = useLanguage()
  const [form, setForm] = useState({ fullName: '', phone: '', telegramUsername: '', centerName: '', message: '' })
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const submit = async (event) => {
    event.preventDefault()
    setLoading(true)
    try {
      const data = await api('/public/contact', { method: 'POST', body: form })
      toast.success(data.message)
      setSent(true)
      setForm({ fullName: '', phone: '', telegramUsername: '', centerName: '', message: '' })
    } catch (error) {
      toast.error(error.message)
    } finally {
      setLoading(false)
    }
  }
  return (
    <Section id="boglanish" className="border-t border-white/10">
      <div className="section">
        <div className="grid gap-10 lg:grid-cols-[.9fr_1.1fr]">
          <div>
            <SectionHead eyebrow="Bog‘lanish" title="Bepul demo va konsultatsiya" text="Formani to‘ldiring yoki qulay kanal orqali bog‘laning. Mutaxassisimiz 30 daqiqa ichida aloqaga chiqadi." />
            <div className="mt-7 space-y-3">
              {[
                { icon: LuPhone, label: 'Telefon', value: settings.phone, href: `tel:${settings.phone?.replace(/\s/g, '')}` },
                { icon: LuMail, label: 'Email', value: settings.email, href: `mailto:${settings.email}` },
                { icon: LuMapPin, label: 'Manzil', value: settings.address },
                { icon: LuClock, label: 'Ish vaqti', value: settings.workingHours }
              ].map((item) => (
                <div key={item.label} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-electric/15 text-sky"><item.icon className="h-4 w-4" /></span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-white/30">{t(item.label)}</p>
                    {item.href ? <a href={item.href} className="mt-0.5 block break-words text-sm font-bold text-white/75 hover:text-white">{item.value}</a> : <p className="mt-0.5 break-words text-sm font-bold text-white/75">{t(item.value)}</p>}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex gap-2">
              <a href={settings.ownerContactLink || settings.telegram} target="_blank" rel="noreferrer" className="btn-ghost flex-1"><LuSend className="h-4 w-4" />{t("Telegram")}</a>
              <a href={settings.instagram} target="_blank" rel="noreferrer" className="btn-ghost flex-1"><LuInstagram className="h-4 w-4" />{t("Instagram")}</a>
            </div>
            <div className="mt-6 overflow-hidden rounded-2xl border border-white/10">
              <img src={IMAGES.collaboration} alt={t('Konsultatsiya')} className="h-44 w-full object-cover" loading="lazy" />
            </div>
          </div>
          <div className="glass rounded-[26px] p-6 sm:p-8">
            {sent ? (
              <div className="flex min-h-[420px] flex-col items-center justify-center text-center">
                <div className="grid h-16 w-16 place-items-center rounded-2xl bg-emerald-400/10 text-emerald-300"><LuCheckCheck className="h-8 w-8" /></div>
                <p className="mt-5 text-xl font-extrabold text-white">{t("Xabaringiz yuborildi!")}</p>
                <p className="mt-2 max-w-sm text-sm leading-6 text-white/45">{t("Mutaxassisimiz tez orada siz bilan bog‘lanadi. Bizga ishonch bildirganingiz uchun rahmat.")}</p>
                <button type="button" onClick={() => { setSent(false); onSettingsLoaded?.() }} className="btn-ghost mt-6">{t("Yana xabar yuborish")}</button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="label-dark">{t("To‘liq ism *")}</span>
                    <input className="input-dark" placeholder={t('Ism Familiya')} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required />
                  </label>
                  <label className="block">
                    <span className="label-dark">{t("Telefon *")}</span>
                    <input className="input-dark" placeholder="+998 90 123 45 67" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
                  </label>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="label-dark">{t("Markaz nomi")}</span>
                    <input className="input-dark" placeholder={t('Markazingiz nomi')} value={form.centerName} onChange={(e) => setForm({ ...form, centerName: e.target.value })} />
                  </label>
                  <label className="block">
                    <span className="label-dark">{t("Telegram username *")}</span>
                    <input className="input-dark" placeholder="@username" value={form.telegramUsername} onChange={(e) => setForm({ ...form, telegramUsername: e.target.value })} required />
                  </label>
                </div>
                <label className="block">
                  <span className="label-dark">{t("Xabar *")}</span>
                  <textarea className="input-dark min-h-[130px] resize-y" placeholder={t('Qanday masalada yordam kerak?')} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required />
                </label>
                <button type="submit" disabled={loading} className="btn-primary w-full h-12">
                  {loading ? <LuLoaderCircle className="h-4 w-4 animate-spin" /> : <LuSend className="h-4 w-4" />}
                  {t(loading ? 'Yuborilmoqda...' : 'Xabar yuborish')}
                </button>
                <p className="text-center text-[10px] leading-5 text-white/25">{t("Formani yuborish orqali Maxfiylik siyosatiga rozilik bildirasiz.")}</p>
              </form>
            )}
          </div>
        </div>
      </div>
    </Section>
  )
}

function CtaSection() {
  const { t } = useLanguage()
  return (
    <Section className="pb-8">
      <div className="section">
        <div className="relative overflow-hidden rounded-[30px] border border-white/15 bg-gradient-to-br from-electric/25 via-[#0c2247] to-[#071122] p-8 text-center sm:p-12">
          <div className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-sky/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 -right-20 h-64 w-64 rounded-full bg-electric/30 blur-3xl" />
          <span className="eyebrow relative">{t("Bugun boshlang")}</span>
          <h2 className="relative mx-auto mt-5 max-w-3xl text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">{t("Markazingizni birinchi kundan to‘g‘ri boshqaring")}</h2>
          <p className="relative mx-auto mt-4 max-w-xl text-sm leading-7 text-white/55">{t("14 kunlik bepul sinov. Karta talab qilinmaydi. O‘rnatishga yordam beramiz.")}</p>
          <div className="relative mt-7 flex flex-wrap justify-center gap-3">
            <a href="#boglanish" className="btn-primary h-12 px-7">{t("Bepul demo")}{' '}<LuArrowRight className="h-4 w-4" /></a>
            <Link to="/kirish" className="btn-ghost h-12 px-7">{t("Tizimga kirish")}</Link>
          </div>
        </div>
      </div>
    </Section>
  )
}

function Footer({ settings }) {
  const { t } = useLanguage()
  const pricingEnabled = settings.pricingEnabled !== false
  return (
    <footer className="border-t border-white/10 bg-[#040811] pb-10 pt-14">
      <div className="section">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Brand light />
            <p className="mt-4 max-w-xs text-xs leading-6 text-white/35">{t(settings.tagline)}{t(". CRM, ERP, davomat va moliya — o‘quv markazingiz uchun yagona platforma.")}</p>
            <div className="mt-5 flex gap-2">
              <a href={settings.ownerContactLink || settings.telegram} target="_blank" rel="noreferrer" aria-label={t('Telegram')} className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/50 transition hover:border-sky/30 hover:text-sky"><LuSend className="h-4 w-4" /></a>
              <a href={settings.instagram} target="_blank" rel="noreferrer" aria-label={t('Instagram')} className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/50 transition hover:border-sky/30 hover:text-sky"><LuInstagram className="h-4 w-4" /></a>
              <a href={`mailto:${settings.email}`} aria-label={t('Email')} className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/50 transition hover:border-sky/30 hover:text-sky"><LuMail className="h-4 w-4" /></a>
              <a href={`tel:${settings.phone?.replace(/\s/g, '')}`} aria-label={t('Telefon')} className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/50 transition hover:border-sky/30 hover:text-sky"><LuPhone className="h-4 w-4" /></a>
            </div>
          </div>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wide text-white/60">{t("Platforma")}</p>
            <div className="mt-4 space-y-2.5">
              {[['Bosh sahifa', '#bosh-sahifa'], ['Imkoniyatlar', '#imkoniyatlar'], ...(pricingEnabled ? [['Narxlar', '/narxlar']] : []), ['Fikrlar', '/fikrlar'], ['Biz haqimizda', '#biz-haqimizda'], ['Bog‘lanish', '/boglanish']].map(([label, href]) => (href.startsWith('/') ? (
                <Link key={label} to={href} className="block text-xs text-white/35 transition hover:text-white">{t(label)}</Link>
              ) : (
                <a key={label} href={href} className="block text-xs text-white/35 transition hover:text-white">{t(label)}</a>
              )))}
            </div>
          </div>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wide text-white/60">{t("Foydali")}</p>
            <div className="mt-4 space-y-2.5">
              <Link to="/oferta" className="block text-xs text-white/35 transition hover:text-white">{t("Ommaviy oferta")}</Link>
              <Link to="/maxfiylik" className="block text-xs text-white/35 transition hover:text-white">{t("Maxfiylik siyosati")}</Link>
              <Link to="/kirish" className="block text-xs text-white/35 transition hover:text-white">{t("Tizimga kirish")}</Link>
              <Link to="/royxatdan-otish" className="block text-xs text-white/35 transition hover:text-white">{t("Ro‘yxatdan o‘tish")}</Link>
              <a href="#boglanish" className="block text-xs text-white/35 transition hover:text-white">{t("Yordam markazi")}</a>
              <a href="#tekshiruv" className="block text-xs text-white/35 transition hover:text-white">{t("Tekshiruv")}</a>
            </div>
          </div>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wide text-white/60">{t("Aloqa")}</p>
            <div className="mt-4 space-y-3 text-xs text-white/35">
              <p className="flex items-start gap-2"><LuMapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky" />{t(settings.address)}</p>
              <p className="flex items-center gap-2"><LuPhone className="h-3.5 w-3.5 shrink-0 text-sky" />{settings.phone}</p>
              <p className="flex items-center gap-2"><LuMail className="h-3.5 w-3.5 shrink-0 text-sky" />{settings.email}</p>
              <p className="flex items-center gap-2"><LuClock className="h-3.5 w-3.5 shrink-0 text-sky" />{t(settings.workingHours)}</p>
            </div>
          </div>
        </div>
        <div className="mt-10 flex flex-col gap-3 border-t border-white/10 pt-6 text-[10px] text-white/25 sm:flex-row sm:items-center sm:justify-between">
          <p>{t("©")}{' '}{new Date().getFullYear()}{' '}{t("EduNur. Barcha huquqlar himoyalangan.")}</p>
          <div className="flex flex-wrap gap-5">
            <a href="https://t.me/naziroff1" target="_blank" rel="noreferrer" className="hover:text-white">{t("Developer: @naziroff1")}</a>
            <Link to="/oferta" className="hover:text-white">{t("Ommaviy oferta")}</Link>
            <Link to="/maxfiylik" className="hover:text-white">{t("Maxfiylik siyosati")}</Link>
            <span>{t("O‘zbekiston Respublikasi qonunchiligiga muvofiq")}</span>
          </div>
        </div>
      </div>
    </footer>
  )
}

export default function LandingPage() {
  const { t } = useLanguage()
  const { theme } = useTheme()
  const lightNav = theme === 'light'
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [menuOpen, setMenuOpen] = useState(false)
  useEffect(() => {
    api('/public/settings')
      .then((data) => setSettings({ ...DEFAULT_SETTINGS, ...data.settings }))
      .catch(() => {})
  }, [])
  useEffect(() => {
    document.documentElement.classList.add('landing-no-scrollbar')
    return () => document.documentElement.classList.remove('landing-no-scrollbar')
  }, [])
  useEffect(() => {
    const targets = document.querySelectorAll('[data-reveal], [data-reveal-item]')
    targets.forEach((target) => target.classList.add('landing-reveal'))
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      targets.forEach((target) => target.classList.add('is-visible'))
      return undefined
    }
    if (!('IntersectionObserver' in window)) {
      targets.forEach((target) => target.classList.add('is-visible'))
      return undefined
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const bounds = entry.target.getBoundingClientRect()
        const center = bounds.left + bounds.width / 2
        const direction = entry.target.dataset.revealFrom
          || (entry.target.hasAttribute('data-reveal') ? 'up' : center < window.innerWidth / 2 ? 'left' : 'right')
        entry.target.dataset.revealDirection = direction
        entry.target.classList.toggle('is-visible', entry.isIntersecting)
      })
    }, { threshold: 0, rootMargin: '0px 0px -8% 0px' })
    targets.forEach((target) => observer.observe(target))
    return () => observer.disconnect()
  }, [])
  const pricingEnabled = settings.pricingEnabled !== false
  const navItems = pricingEnabled ? NAV : NAV.filter((item) => item.label !== 'Narxlar')
  const navActionWidth = pricingEnabled ? 'w-[144px]' : 'w-[200px]'
  const navLoginWidth = pricingEnabled ? 'w-[108px]' : 'w-[164px]'
  return (
    <div className="landing-bg min-h-screen overflow-x-hidden text-white">
      <header
        className="clay-landing-navbar fixed inset-x-0 top-0 z-50"
      >
        <div className="clay-navbar-shell section flex h-[68px] items-center justify-between gap-2 sm:gap-4">
          <Brand light />
          <nav className="site-nav-links hidden items-center gap-1 xl:flex">
            {navItems.map((item) => item.to ? (
              <Link key={item.label} to={item.to} className="site-nav-link text-xs font-bold transition">{t(item.label)}</Link>
            ) : (
              <a key={item.href} href={item.href} className="site-nav-link text-xs font-bold transition">{t(item.label)}</a>
            ))}
          </nav>
          <div className="hidden items-center gap-2 xl:flex">
            <LanguageSelector dark={!lightNav} flagOnlyAtSmallWidth />
            <Link to="/kirish" className={`btn-ghost ${navLoginWidth} h-11 justify-center rounded-2xl px-3 text-xs`}>{t('Kirish')}</Link>
            <Link to={pricingEnabled ? '/boglanish' : '/bepul'} className={`btn-primary ${navActionWidth} h-11 justify-center rounded-2xl px-3 text-xs`}>{t(pricingEnabled ? 'Demo olish' : 'Bepul ro‘yxatdan o‘tish')} <LuArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
          <div className="flex items-center gap-2 xl:hidden">
            <LanguageSelector dark={!lightNav} flagOnlyAtSmallWidth />
            <Link to="/kirish" className="btn-ghost h-9 px-3 text-xs max-[374px]:hidden">{t('Kirish')}</Link>
            <button type="button" onClick={() => setMenuOpen(!menuOpen)} className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/5 text-white/70">
              {menuOpen ? <LuX className="h-5 w-5" /> : <LuMenu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {menuOpen && (
          <div className={`clay-mobile-menu border-t px-5 py-4 backdrop-blur-2xl xl:hidden ${lightNav ? 'border-slate-200/80 bg-white/95' : 'border-white/10 bg-[#050914]/95'}`}>
            <div className="space-y-1">
              {navItems.map((item) => item.to ? (
                <Link key={item.label} to={item.to} onClick={() => setMenuOpen(false)} className="site-nav-mobile-link block text-sm font-bold">{t(item.label)}</Link>
              ) : (
                <a key={item.href} href={item.href} onClick={() => setMenuOpen(false)} className="site-nav-mobile-link block text-sm font-bold">{t(item.label)}</a>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link to="/kirish" className="btn-ghost h-11 w-full justify-center rounded-2xl">{t('Kirish')}</Link>
              <Link to={pricingEnabled ? '/boglanish' : '/bepul'} onClick={() => setMenuOpen(false)} className="btn-primary h-11 w-full justify-center rounded-2xl">{t(pricingEnabled ? 'Demo olish' : 'Bepul ro‘yxatdan o‘tish')}</Link>
            </div>
          </div>
        )}
      </header>

      <Hero settings={settings} />
      <InfoCarouselSection pricingEnabled={pricingEnabled} />
      <EcosystemSection />
      <OverviewSection />
      <LivePanelSection />
      <AiAssistantSection />
      <StudentsSection />
      <CRMSection />
      <FinanceSection />
      <AttendanceSection />
      <GroupsSection />
      <TelegramGroupsSection />
      <RolesSection />
      <ParentsSection />
      <EduCoinSection />
      <AnalyticsSection />
      <MobileSection />
      <AutomationSection />
      <IntegrationsSection />
      <SecuritySection />
      <CaseStudySection />
      <TestimonialsSection />
      <OnboardingSection />
      {pricingEnabled && <SubscriptionSection />}
      {pricingEnabled && <AddonsSection />}
      {pricingEnabled && <RoiSection />}
      <VerifySection />
      <AboutSection />
      <ValuesSection />
      <RoadmapSection />
      <BranchesSection />
      <MapDiscoverySection />
      <UpdatesSection />
      <FaqSection />
      <ContactSection settings={settings} />
      <Footer settings={settings} />
    </div>
  )
}
