import { Fragment, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LuArrowRight, LuCheck, LuMenu, LuX, LuSend, LuInstagram, LuMail, LuPhone, LuMapPin, LuClock } from 'react-icons/lu'
import Brand from '../components/Brand.jsx'
import { api } from '../lib/api.js'
import { money } from '../lib/format.js'
import { DEFAULT_PRICING_PLANS, PLAN_MODULE_GROUPS, planModuleEnabled } from '../lib/planModules.js'
import { LanguageSelector, useLanguage } from '../lib/language.jsx'

const NAV = [
  { label: 'Imkoniyatlar', href: '/#imkoniyatlar' },
  { label: 'Narxlar', to: '/narxlar' },
  { label: 'Fikrlar', to: '/fikrlar' },
  { label: 'Biz haqimizda', href: '/#biz-haqimizda' },
  { label: 'Savollar', href: '/#savollar' },
  { label: 'Bog‘lanish', to: '/boglanish' }
]

const PUBLIC_PLAN_MODULE_GROUPS = PLAN_MODULE_GROUPS
  .map((group) => ({ ...group, items: group.items.filter((item) => item.key !== 'ubuntuDownloads') }))
  .filter((group) => group.items.length)

const PLAN_CARD_MODULE_GROUPS = PUBLIC_PLAN_MODULE_GROUPS
  .map((group) => ({ ...group, items: group.items.filter((item) => item.key !== 'learningCenterMap') }))
  .filter((group) => group.items.length)

const DEFAULT_SETTINGS = {
  phone: '+998 71 200 07 07',
  email: 'salom@edumarkaz.uz',
  telegram: 'https://t.me/edumarkaz_support',
  instagram: 'https://instagram.com/edumarkaz',
  address: "Toshkent shahri, Amir Temur ko'chasi 108, 4-qavat",
  workingHours: 'Dushanba–Shanba, 09:00–19:00',
  ownerContactLink: '',
  pricingTitle: 'Markazingiz hajmiga mos tarif',
  pricingDescription: 'Yashirin to‘lovlar yo‘q. Tarifni istalgan vaqtda o‘zgartirish mumkin.',
  pricingMonthlyLabel: 'Oylik',
  pricingYearlyLabel: 'Yillik',
  pricingYearlyDiscount: 15,
  pricingFootnote: 'Barcha tariflar 14 kunlik bepul sinovni o‘z ichiga oladi. Karta talab qilinmaydi.',
  pricingPlans: DEFAULT_PRICING_PLANS
}

function planLimit(value, t) {
  return value ? Number(value).toLocaleString('uz-UZ') : t('Cheksiz')
}

function CheckCell({ value, t }) {
  if (value === true) return <LuCheck aria-label={t('Yoqilgan')} className="mx-auto h-4 w-4 text-sky" />
  if (value === false) return <span aria-label={t('O‘chirilgan')} className="text-white/25">−</span>
  return <span className="text-sm font-bold text-white/80">{value}</span>
}

export default function PricingPage() {
  const { t } = useLanguage()
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [menuOpen, setMenuOpen] = useState(false)
  const [billingPeriod, setBillingPeriod] = useState('monthly')

  useEffect(() => {
    api('/public/settings').then((data) => setSettings({ ...DEFAULT_SETTINGS, ...data.settings })).catch(() => {})
  }, [])

  const plans = settings.pricingPlans?.length ? settings.pricingPlans : DEFAULT_PRICING_PLANS
  const markedPopularIndex = plans.findIndex((plan) => plan.popular)
  const popularPlanIndex = markedPopularIndex >= 0 ? markedPopularIndex : Math.min(1, plans.length - 1)
  const yearlyDiscount = Math.min(100, Math.max(0, Number(settings.pricingYearlyDiscount) || 0))
  const yearlyTotal = (monthlyPrice) => Math.round(Number(monthlyPrice || 0) * 12 * (1 - yearlyDiscount / 100))
  const displayPrice = (monthlyPrice) => billingPeriod === 'yearly' ? yearlyTotal(monthlyPrice) : Number(monthlyPrice || 0)

  return (
    <div className="landing-bg min-h-screen text-white">
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#050914]/85 backdrop-blur-xl">
        <div className="section flex h-[68px] items-center justify-between gap-4">
          <Brand light />
          <nav className="hidden items-center gap-7 lg:flex">
            {NAV.map((item) => item.to ? (
              <Link key={item.label} to={item.to} className={`text-xs font-bold transition ${item.label === 'Narxlar' ? 'text-white' : 'text-white/50 hover:text-white'}`}>{t(item.label)}</Link>
            ) : (
              <a key={item.label} href={item.href} className="text-xs font-bold text-white/50 transition hover:text-white">{t(item.label)}</a>
            ))}
          </nav>
          <div className="hidden items-center gap-2 sm:flex">
            <LanguageSelector dark flagOnlyAtSmallWidth />
            <Link to="/kirish" className="btn-ghost h-9 px-4 text-xs">{t('Kirish')}</Link>
            <Link to="/boglanish" className="btn-primary h-9 px-4 text-xs">{t('Bepul demo')} <LuArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
          <button type="button" onClick={() => setMenuOpen(!menuOpen)} className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/5 text-white/70 sm:hidden">
            {menuOpen ? <LuX className="h-5 w-5" /> : <LuMenu className="h-5 w-5" />}
          </button>
        </div>
        {menuOpen && (
          <div className="border-t border-white/10 bg-[#050914]/95 px-5 py-4 sm:hidden">
            <div className="space-y-1">
              {NAV.map((item) => item.to ? (
                <Link key={item.label} to={item.to} onClick={() => setMenuOpen(false)} className="block rounded-xl px-3 py-2.5 text-sm font-bold text-white/70 hover:bg-white/5 hover:text-white">{t(item.label)}</Link>
              ) : (
                <a key={item.label} href={item.href} onClick={() => setMenuOpen(false)} className="block rounded-xl px-3 py-2.5 text-sm font-bold text-white/60 hover:bg-white/5 hover:text-white">{t(item.label)}</a>
              ))}
            </div>
            <div className="mt-3"><LanguageSelector dark flagOnlyAtSmallWidth /></div>
          </div>
        )}
      </header>

      <main>
        <section className="section py-16 sm:py-20">
          <div className="mx-auto max-w-3xl text-center">
            <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">{t(settings.pricingTitle || 'Markazingiz hajmiga mos tarif')}</h1>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-white/55 sm:text-base">
              {t(settings.pricingDescription || 'Yashirin to‘lovlar yo‘q. Tarifni istalgan vaqtda o‘zgartirish mumkin.')}
            </p>
            <div className="mt-6 inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] p-1">
              <button type="button" onClick={() => setBillingPeriod('monthly')} aria-pressed={billingPeriod === 'monthly'}
                className={`rounded-lg px-4 py-2 text-sm font-bold transition ${billingPeriod === 'monthly' ? 'bg-electric text-white shadow' : 'text-white/55 hover:text-white'}`}>
                {t(settings.pricingMonthlyLabel || 'Oylik')}
              </button>
              <button type="button" onClick={() => setBillingPeriod('yearly')} aria-pressed={billingPeriod === 'yearly'}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition ${billingPeriod === 'yearly' ? 'bg-electric text-white shadow' : 'text-white/55 hover:text-white'}`}>
                {t(settings.pricingYearlyLabel || 'Yillik')}
                {yearlyDiscount > 0 && <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${billingPeriod === 'yearly' ? 'bg-white/20 text-white' : 'bg-emerald-400/10 text-emerald-300'}`}>−{yearlyDiscount}%</span>}
              </button>
            </div>
          </div>

          <div className={`mt-12 grid gap-5 ${plans.length === 1 ? 'max-w-md mx-auto' : plans.length === 2 ? 'md:grid-cols-2' : 'xl:grid-cols-3'}`}>
            {plans.map((plan, index) => {
              const isPopular = index === popularPlanIndex
              const isFree = plan.id === 'free'
              const mapIncluded = planModuleEnabled(plan, 'learningCenterMap')
              return (
                <article key={plan.id || plan.name} className={`relative rounded-[28px] border p-6 sm:p-7 ${isPopular ? 'border-electric/40 bg-gradient-to-b from-electric/15 to-white/[0.04] shadow-2xl shadow-electric/15' : 'border-white/10 bg-white/[0.035]'}`}>
                  {isPopular && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-electric px-3 py-1 text-[10px] font-extrabold text-white">{t('Eng ommabop')}</span>}
                  <h2 className="text-2xl font-extrabold text-white">{t(plan.name)}</h2>
                  <div className="mt-3 flex items-end gap-1.5">
                    <div>
                      {billingPeriod === 'yearly' && yearlyDiscount > 0 && <p className="mb-1 text-sm font-extrabold text-emerald-300">{yearlyDiscount}% {t('chegirma')}</p>}
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                        <span className="text-4xl font-extrabold text-white">{money(displayPrice(plan.monthlyPrice), false, false)}</span>
                        <span className="text-sm text-white/45">{t('so‘m')}/{billingPeriod === 'yearly' ? t('yil') : t('oy')}</span>
                        {billingPeriod === 'yearly' && yearlyDiscount > 0 && (
                          <span className="text-sm font-semibold text-white/35 line-through">{money(Number(plan.monthlyPrice || 0) * 12, false, false)} {t('so‘m')}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  {plan.description && <p className="mt-2 text-xs leading-5 text-white/40">{t(plan.description)}</p>}

                  <div className={`mt-4 flex items-center gap-3 rounded-xl border px-3 py-3 ${mapIncluded ? 'border-sky-400/20 bg-sky-400/[0.06]' : 'border-white/10 bg-white/[0.02]'}`}>
                    <LuMapPin className={`h-4 w-4 shrink-0 ${mapIncluded ? 'text-sky' : 'text-white/30'}`} />
                    <span className="min-w-0 flex-1 text-xs font-bold text-white/75">{t('Ommaviy o‘quv markazlari xaritasi')}</span>
                    {mapIncluded
                      ? <LuCheck aria-label={t('Yoqilgan')} className="h-4 w-4 shrink-0 text-emerald-300" />
                      : <LuX aria-label={t('O‘chirilgan')} className="h-4 w-4 shrink-0 text-white/25" />}
                  </div>

                  <div className="mt-6 space-y-2 border-t border-white/10 pt-5">
                    {[
                      [t('Filial'), planLimit(plan.maxBranches, t)],
                      [t('O‘quvchi'), planLimit(plan.maxStudents, t)],
                      [t('O‘qituvchi'), planLimit(plan.maxTeachers, t)]
                    ].map(([label, value]) => (
                      <div key={label} className="flex items-center justify-between text-sm">
                        <span className="text-white/55">{label}:</span>
                        <span className="font-extrabold text-white">{value}</span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-6">
                    <p className="text-xs font-extrabold uppercase tracking-wide text-white/40">{t('Asosiy imkoniyatlar')}</p>
                    <div className="mt-3 space-y-4">
                      {PLAN_CARD_MODULE_GROUPS.map((group) => (
                        <div key={group.title}>
                          <p className="mb-2 text-[10px] font-extrabold uppercase tracking-wide text-white/35">{t(group.title)}</p>
                          <div className="space-y-2">
                            {group.items.map((item) => {
                              const enabled = planModuleEnabled(plan, item.key)
                              return (
                                <div key={item.key} className={`flex items-start gap-2 text-sm ${enabled ? 'text-white/70' : 'text-white/30'}`}>
                                  {enabled
                                    ? <LuCheck aria-label={t('Yoqilgan')} className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                                    : <LuX aria-label={t('O‘chirilgan')} title={t('O‘chirilgan')} className="mt-0.5 h-4 w-4 shrink-0 text-white/25" />}
                                  <span>{t(item.label)}</span>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <Link to={isFree ? '/bepul' : '/boglanish'} className={`mt-7 w-full text-center ${isPopular || isFree ? 'btn-primary' : 'btn-ghost'}`}>{t(plan.cta || 'Shu tarifni tanlash')}</Link>
                </article>
              )
            })}
          </div>
        </section>

        <section className="section pb-8">
          <div className="rounded-[28px] border border-white/10 bg-white/[0.035] p-6 sm:p-8">
            <h2 className="text-2xl font-extrabold text-white">{t('Har bir tarifda')}</h2>
            <p className="mt-2 text-sm text-white/45">{t('Tarifdan qat’i nazar, markazingiz asosiy ishini birinchi kundan yuritadi.')}</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {["O'quvchi, guruh va fanlar", 'Davomat (kunlik va oylik)', 'To‘lov va qarzdorlik nazorati', 'Ota-onalar uchun Telegram bot va ilova', 'Hodimlar va rollar bo‘yicha ruxsatlar', 'Lidlar bilan ishlash'].map((item) => (
                <div key={item} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white/70">
                  <LuCheck className="h-4 w-4 shrink-0 text-sky" />{t(item)}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="section py-12 sm:py-16">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">{t('Tariflarni taqqoslash')}</h2>
            <p className="mt-3 text-sm text-white/50">{t('Har bir tarifga nima kirishi — limitlar va barcha imkoniyatlar bitta jadvalda.')}</p>
          </div>
          <div className="mt-8 overflow-x-auto rounded-[28px] border border-white/10 bg-white/[0.03]">
            <table className="min-w-[860px] w-full border-collapse text-left text-white">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.03]">
                  <th className="w-[34%] px-6 py-5 text-xs font-extrabold uppercase tracking-wide text-white/45">{t('Imkoniyat')}</th>
                  {plans.map((plan) => (
                    <th key={plan.id || plan.name} className="border-l border-white/10 px-5 py-5 text-center text-sm font-extrabold text-white">
                      <span className="block">{t(plan.name)}</span>
                      <span className="mt-1 block text-xs font-semibold text-white/40">{money(displayPrice(plan.monthlyPrice), false, false)} {t('so‘m')}/{billingPeriod === 'yearly' ? t('yil') : t('oy')}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-white/10 bg-white/[0.02]">
                  <td colSpan={plans.length + 1} className="px-6 py-3 text-[11px] font-extrabold uppercase tracking-[0.14em] text-white/45">{t('Limitlar')}</td>
                </tr>
                {[
                  [t('Filial'), plans.map((plan) => planLimit(plan.maxBranches, t))],
                  [t('O‘quvchi'), plans.map((plan) => planLimit(plan.maxStudents, t))],
                  [t('O‘qituvchi'), plans.map((plan) => planLimit(plan.maxTeachers, t))]
                ].map(([label, values]) => (
                  <tr key={label} className="border-b border-white/[0.07]">
                    <td className="px-6 py-3 text-sm text-white/70">{label}</td>
                    {values.map((value, index) =>                     <td key={index} className="border-l border-white/[0.07] px-5 py-3 text-center"><CheckCell value={value} t={t} /></td>)}
                  </tr>
                ))}
                {PUBLIC_PLAN_MODULE_GROUPS.map((section) => (
                  <Fragment key={section.title}>
                    <tr className="border-b border-white/10 bg-white/[0.02]">
                      <td colSpan={plans.length + 1} className="px-6 py-3 text-[11px] font-extrabold uppercase tracking-[0.14em] text-white/45">{t(section.title)}</td>
                    </tr>
                    {section.items.map((item) => (
                      <tr key={item.key} className="border-b border-white/[0.07] last:border-0">
                        <td className="px-6 py-3 text-sm text-white/70">{t(item.label)}</td>
                        {plans.map((plan) => (
                          <td key={plan.id || plan.name} className="border-l border-white/[0.07] px-5 py-3 text-center"><CheckCell value={planModuleEnabled(plan, item.key)} t={t} /></td>
                        ))}
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-5 text-center text-xs text-white/45">{t(settings.pricingFootnote || 'Barcha tariflar 14 kunlik bepul sinovni o‘z ichiga oladi. Karta talab qilinmaydi.')}</p>
        </section>
      </main>

      <footer className="border-t border-white/10 bg-[#040811] pb-10 pt-14">
        <div className="section">
          <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div>
              <Brand light />
              <p className="mt-4 max-w-xs text-xs leading-6 text-white/35">{t('O‘quv markazlari uchun yagona boshqaruv tizimi.')}</p>
              <div className="mt-5 flex gap-2">
                <a href={settings.ownerContactLink || settings.telegram} target="_blank" rel="noreferrer" aria-label="Telegram" className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/50 hover:text-sky"><LuSend className="h-4 w-4" /></a>
                <a href={settings.instagram} target="_blank" rel="noreferrer" aria-label="Instagram" className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/50 hover:text-sky"><LuInstagram className="h-4 w-4" /></a>
                <a href={`mailto:${settings.email}`} aria-label={t('Email')} className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/50 hover:text-sky"><LuMail className="h-4 w-4" /></a>
                <a href={`tel:${settings.phone?.replace(/\s/g, '')}`} aria-label={t('Telefon')} className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/50 hover:text-sky"><LuPhone className="h-4 w-4" /></a>
              </div>
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-white/60">{t('Mahsulot')}</p>
              <div className="mt-4 space-y-2.5">
                {[['Imkoniyatlar', '/#imkoniyatlar'], ['Narxlar', '/narxlar'], ['Fikrlar', '/fikrlar'], ['Savollar', '/#savollar'], ['Bog‘lanish', '/boglanish']].map(([label, href]) => href.startsWith('/') && !href.startsWith('/#') ? (
                  <Link key={label} to={href} className="block text-xs text-white/35 hover:text-white">{t(label)}</Link>
                ) : (
                  <a key={label} href={href} className="block text-xs text-white/35 hover:text-white">{t(label)}</a>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-white/60">{t('Huquqiy')}</p>
              <div className="mt-4 space-y-2.5">
                <Link to="/maxfiylik" className="block text-xs text-white/35 hover:text-white">{t('Maxfiylik siyosati')}</Link>
                <Link to="/oferta" className="block text-xs text-white/35 hover:text-white">{t('Ommaviy oferta')}</Link>
              </div>
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-white/60">{t('Bog‘lanish')}</p>
              <div className="mt-4 space-y-3 text-xs text-white/35">
                <p className="flex items-start gap-2"><LuMapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky" />{settings.address}</p>
                <p className="flex items-center gap-2"><LuPhone className="h-3.5 w-3.5 shrink-0 text-sky" />{settings.phone}</p>
                <p className="flex items-center gap-2"><LuMail className="h-3.5 w-3.5 shrink-0 text-sky" />{settings.email}</p>
                <p className="flex items-center gap-2"><LuClock className="h-3.5 w-3.5 shrink-0 text-sky" />{settings.workingHours}</p>
              </div>
            </div>
          </div>
          <div className="mt-10 border-t border-white/10 pt-6 text-[10px] text-white/25">© {new Date().getFullYear()} EduNur. {t('Barcha huquqlar himoyalangan.')}</div>
        </div>
      </footer>
    </div>
  )
}
