import { Fragment, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LuArrowRight, LuCheck, LuMenu, LuX, LuSend, LuInstagram, LuMail, LuPhone, LuMapPin, LuClock } from 'react-icons/lu'
import Brand from '../components/Brand.jsx'
import { api } from '../lib/api.js'
import { money } from '../lib/format.js'
import { DEFAULT_PRICING_PLANS, PLAN_MODULE_GROUPS, planModuleEnabled } from '../lib/planModules.js'

const NAV = [
  { label: 'Imkoniyatlar', href: '/#imkoniyatlar' },
  { label: 'Narxlar', to: '/narxlar' },
  { label: 'Fikrlar', to: '/fikrlar' },
  { label: 'Biz haqimizda', href: '/#biz-haqimizda' },
  { label: 'Savollar', href: '/#savollar' },
  { label: 'Bog‘lanish', to: '/boglanish' }
]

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
  pricingFootnote: 'Barcha tariflar 14 kunlik bepul sinovni o‘z ichiga oladi. Karta talab qilinmaydi.',
  pricingPlans: DEFAULT_PRICING_PLANS
}

function planLimit(value) {
  return value ? Number(value).toLocaleString('uz-UZ') : 'Cheksiz'
}

function CheckCell({ value }) {
  if (value === true) return <LuCheck aria-label="Yoqilgan" className="mx-auto h-4 w-4 text-blue-600" />
  if (value === false) return <span aria-label="O‘chirilgan" className="text-slate-300">−</span>
  return <span className="text-sm font-bold text-slate-800">{value}</span>
}

export default function PricingPage() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    api('/public/settings').then((data) => setSettings({ ...DEFAULT_SETTINGS, ...data.settings })).catch(() => {})
  }, [])

  const plans = settings.pricingPlans?.length ? settings.pricingPlans : DEFAULT_PRICING_PLANS

  return (
    <div className="landing-bg min-h-screen text-white">
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#050914]/85 backdrop-blur-xl">
        <div className="section flex h-[68px] items-center justify-between gap-4">
          <Brand light />
          <nav className="hidden items-center gap-7 lg:flex">
            {NAV.map((item) => item.to ? (
              <Link key={item.label} to={item.to} className={`text-xs font-bold transition ${item.label === 'Narxlar' ? 'text-white' : 'text-white/50 hover:text-white'}`}>{item.label}</Link>
            ) : (
              <a key={item.label} href={item.href} className="text-xs font-bold text-white/50 transition hover:text-white">{item.label}</a>
            ))}
          </nav>
          <div className="hidden items-center gap-2 sm:flex">
            <Link to="/kirish" className="btn-ghost h-9 px-4 text-xs">Kirish</Link>
            <Link to="/boglanish" className="btn-primary h-9 px-4 text-xs">Bepul demo <LuArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
          <button type="button" onClick={() => setMenuOpen(!menuOpen)} className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/5 text-white/70 sm:hidden">
            {menuOpen ? <LuX className="h-5 w-5" /> : <LuMenu className="h-5 w-5" />}
          </button>
        </div>
        {menuOpen && (
          <div className="border-t border-white/10 bg-[#050914]/95 px-5 py-4 sm:hidden">
            <div className="space-y-1">
              {NAV.map((item) => item.to ? (
                <Link key={item.label} to={item.to} onClick={() => setMenuOpen(false)} className="block rounded-xl px-3 py-2.5 text-sm font-bold text-white/70 hover:bg-white/5 hover:text-white">{item.label}</Link>
              ) : (
                <a key={item.label} href={item.href} onClick={() => setMenuOpen(false)} className="block rounded-xl px-3 py-2.5 text-sm font-bold text-white/60 hover:bg-white/5 hover:text-white">{item.label}</a>
              ))}
            </div>
          </div>
        )}
      </header>

      <main>
        <section className="section py-16 sm:py-20">
          <div className="mx-auto max-w-3xl text-center">
            <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">{settings.pricingTitle || 'Oddiy va tushunarli narx'}</h1>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-white/55 sm:text-base">
              {settings.pricingDescription || 'Oylik obuna, yashirin to‘lovsiz. Barcha tariflarda ma’lumotingizni biz ko‘chirib beramiz va qo‘llab-quvvatlash bepul.'}
            </p>
          </div>

          <div className={`mt-12 grid gap-5 ${plans.length === 1 ? 'max-w-md mx-auto' : plans.length === 2 ? 'md:grid-cols-2' : 'xl:grid-cols-3'}`}>
            {plans.map((plan) => {
              const enabledItems = PLAN_MODULE_GROUPS.flatMap((group) => group.items).filter((item) => planModuleEnabled(plan, item.key))
              return (
                <article key={plan.id || plan.name} className={`relative rounded-[28px] border p-6 sm:p-7 ${plan.popular ? 'border-electric/40 bg-gradient-to-b from-electric/15 to-white/[0.04] shadow-2xl shadow-electric/15' : 'border-white/10 bg-white/[0.035]'}`}>
                  {plan.badge && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-electric px-3 py-1 text-[10px] font-extrabold text-white">{plan.badge}</span>}
                  <h2 className="text-2xl font-extrabold text-white">{plan.name}</h2>
                  <div className="mt-3 flex items-end gap-1.5">
                    <span className="text-4xl font-extrabold text-white">{money(plan.monthlyPrice)}</span>
                    <span className="pb-1 text-sm text-white/45">/oy</span>
                  </div>
                  {plan.description && <p className="mt-2 text-xs leading-5 text-white/40">{plan.description}</p>}

                  <div className="mt-6 space-y-2 border-t border-white/10 pt-5">
                    {[
                      ['Filial', planLimit(plan.maxBranches)],
                      ["O'quvchi", planLimit(plan.maxStudents)],
                      ["O'qituvchi", planLimit(plan.maxTeachers)]
                    ].map(([label, value]) => (
                      <div key={label} className="flex items-center justify-between text-sm">
                        <span className="text-white/55">{label}:</span>
                        <span className="font-extrabold text-white">{value}</span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-6">
                    <p className="text-xs font-extrabold uppercase tracking-wide text-white/40">Asosiy imkoniyatlar</p>
                    <div className="mt-2.5 space-y-2">
                      {(plan.features || []).slice(0, 8).map((item) => (
                        <div key={item} className="flex items-start gap-2 text-sm text-white/65">
                          <LuCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5">
                    <p className="text-xs font-extrabold uppercase tracking-wide text-white/40">Modullar</p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {enabledItems.slice(0, 10).map((item) => (
                        <span key={item.key} className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] font-bold text-white/55">{item.label}</span>
                      ))}
                      {enabledItems.length > 10 && <span className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] font-bold text-white/35">+{enabledItems.length - 10} ta</span>}
                    </div>
                  </div>

                  <Link to="/boglanish" className={`mt-7 w-full text-center ${plan.popular ? 'btn-primary' : 'btn-ghost'}`}>{plan.cta || 'Shu tarifni tanlash'}</Link>
                </article>
              )
            })}
          </div>
        </section>

        <section className="section pb-8">
          <div className="rounded-[28px] border border-white/10 bg-white/[0.035] p-6 sm:p-8">
            <h2 className="text-2xl font-extrabold text-white">Har bir tarifda</h2>
            <p className="mt-2 text-sm text-white/45">Tarifdan qat’i nazar, markazingiz asosiy ishini birinchi kundan yuritadi.</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {["O'quvchi, guruh va fanlar", 'Davomat (kunlik va oylik)', 'To‘lov va qarzdorlik nazorati', 'Ota-onalar uchun Telegram bot va ilova', 'Hodimlar va rollar bo‘yicha ruxsatlar', 'Lidlar bilan ishlash'].map((item) => (
                <div key={item} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white/70">
                  <LuCheck className="h-4 w-4 shrink-0 text-sky" />{item}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="section py-12 sm:py-16">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Tariflarni taqqoslash</h2>
            <p className="mt-3 text-sm text-white/50">Har bir tarifga nima kirishi — limitlar va barcha imkoniyatlar bitta jadvalda.</p>
          </div>
          <div className="mt-8 overflow-x-auto bg-white shadow-[0_12px_40px_rgba(2,8,23,0.12)]">
            <table className="min-w-[860px] w-full border-collapse text-left text-slate-800">
              <thead>
                <tr className="border-b border-slate-200 bg-white">
                  <th className="w-[34%] px-6 py-5 text-xs font-extrabold uppercase tracking-wide text-slate-500">Imkoniyat</th>
                  {plans.map((plan) => (
                    <th key={plan.id || plan.name} className="border-l border-slate-100 px-5 py-5 text-center text-sm font-extrabold text-slate-900">
                      <span className="block">{plan.name}</span>
                      <span className="mt-1 block text-xs font-semibold text-slate-500">{money(plan.monthlyPrice)} so‘m/oy</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-slate-100 bg-slate-50/70">
                  <td colSpan={plans.length + 1} className="px-6 py-3 text-[11px] font-extrabold uppercase tracking-[0.14em] text-slate-500">Limitlar</td>
                </tr>
                {[
                  ['Filial', plans.map((plan) => planLimit(plan.maxBranches))],
                  ["O'quvchi", plans.map((plan) => planLimit(plan.maxStudents))],
                  ["O'qituvchi", plans.map((plan) => planLimit(plan.maxTeachers))]
                ].map(([label, values]) => (
                  <tr key={label} className="border-b border-slate-100">
                    <td className="px-6 py-3 text-sm text-slate-700">{label}</td>
                    {values.map((value, index) => <td key={index} className="border-l border-slate-100 px-5 py-3 text-center"><CheckCell value={value} /></td>)}
                  </tr>
                ))}
                {PLAN_MODULE_GROUPS.map((section) => (
                  <Fragment key={section.title}>
                    <tr className="border-b border-slate-100 bg-slate-50/70">
                      <td colSpan={plans.length + 1} className="px-6 py-3 text-[11px] font-extrabold uppercase tracking-[0.14em] text-slate-500">{section.title}</td>
                    </tr>
                    {section.items.map((item) => (
                      <tr key={item.key} className="border-b border-slate-100 last:border-0">
                        <td className="px-6 py-3 text-sm text-slate-700">{item.label}</td>
                        {plans.map((plan) => (
                          <td key={plan.id || plan.name} className="border-l border-slate-100 px-5 py-3 text-center"><CheckCell value={planModuleEnabled(plan, item.key)} /></td>
                        ))}
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-5 text-center text-xs text-white/45">{settings.pricingFootnote || 'Barcha narxlar so‘mda va QQS’siz ko‘rsatilgan. Obuna tugagach markaz o‘chirilmaydi — faqat ko‘rish rejimiga o‘tadi, ma’lumotingiz saqlanib qoladi.'}</p>
        </section>
      </main>

      <footer className="border-t border-white/10 bg-[#040811] pb-10 pt-14">
        <div className="section">
          <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div>
              <Brand light />
              <p className="mt-4 max-w-xs text-xs leading-6 text-white/35">O‘quv markazlari uchun yagona boshqaruv tizimi.</p>
              <div className="mt-5 flex gap-2">
                <a href={settings.ownerContactLink || settings.telegram} target="_blank" rel="noreferrer" aria-label="Telegram" className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/50 hover:text-sky"><LuSend className="h-4 w-4" /></a>
                <a href={settings.instagram} target="_blank" rel="noreferrer" aria-label="Instagram" className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/50 hover:text-sky"><LuInstagram className="h-4 w-4" /></a>
                <a href={`mailto:${settings.email}`} aria-label="Email" className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/50 hover:text-sky"><LuMail className="h-4 w-4" /></a>
                <a href={`tel:${settings.phone?.replace(/\s/g, '')}`} aria-label="Telefon" className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/50 hover:text-sky"><LuPhone className="h-4 w-4" /></a>
              </div>
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-white/60">Mahsulot</p>
              <div className="mt-4 space-y-2.5">
                {[['Imkoniyatlar', '/#imkoniyatlar'], ['Narxlar', '/narxlar'], ['Fikrlar', '/fikrlar'], ['Savollar', '/#savollar'], ['Bog‘lanish', '/boglanish']].map(([label, href]) => href.startsWith('/') && !href.startsWith('/#') ? (
                  <Link key={label} to={href} className="block text-xs text-white/35 hover:text-white">{label}</Link>
                ) : (
                  <a key={label} href={href} className="block text-xs text-white/35 hover:text-white">{label}</a>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-white/60">Huquqiy</p>
              <div className="mt-4 space-y-2.5">
                <Link to="/maxfiylik" className="block text-xs text-white/35 hover:text-white">Maxfiylik siyosati</Link>
                <Link to="/oferta" className="block text-xs text-white/35 hover:text-white">Ommaviy oferta</Link>
              </div>
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-white/60">Bog‘lanish</p>
              <div className="mt-4 space-y-3 text-xs text-white/35">
                <p className="flex items-start gap-2"><LuMapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky" />{settings.address}</p>
                <p className="flex items-center gap-2"><LuPhone className="h-3.5 w-3.5 shrink-0 text-sky" />{settings.phone}</p>
                <p className="flex items-center gap-2"><LuMail className="h-3.5 w-3.5 shrink-0 text-sky" />{settings.email}</p>
                <p className="flex items-center gap-2"><LuClock className="h-3.5 w-3.5 shrink-0 text-sky" />{settings.workingHours}</p>
              </div>
            </div>
          </div>
          <div className="mt-10 border-t border-white/10 pt-6 text-[10px] text-white/25">© {new Date().getFullYear()} EduNur. Barcha huquqlar himoyalangan.</div>
        </div>
      </footer>
    </div>
  )
}
