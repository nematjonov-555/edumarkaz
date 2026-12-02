import { Fragment, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LuArrowRight, LuCheck, LuMenu, LuX, LuSend, LuInstagram, LuMail, LuPhone, LuMapPin, LuClock } from 'react-icons/lu'
import Brand from '../components/Brand.jsx'
import { api } from '../lib/api.js'

const NAV = [
  { label: 'Imkoniyatlar', href: '/#imkoniyatlar' },
  { label: 'Narxlar', to: '/narxlar' },
  { label: 'Biz haqimizda', href: '/#biz-haqimizda' },
  { label: 'Savollar', href: '/#savollar' },
  { label: 'Bog‘lanish', href: '/#boglanish' }
]

const DEFAULT_SETTINGS = {
  phone: '+998 71 200 07 07',
  email: 'salom@edumarkaz.uz',
  telegram: 'https://t.me/edumarkaz_support',
  instagram: 'https://instagram.com/edumarkaz',
  address: "Toshkent shahri, Amir Temur ko'chasi 108, 4-qavat",
  workingHours: 'Dushanba–Shanba, 09:00–19:00',
  ownerContactLink: ''
}

const PLANS = [
  {
    name: 'Start',
    price: '199 000',
    period: "so'm/oy",
    badge: '',
    trial: '',
    popular: false,
    limits: [
      ['Filial', '1'],
      ["O'quvchi", '100'],
      ["O'qituvchi", '2'],
      ['Resepshin/menejer', '1']
    ],
    groups: [
      {
        title: "O'quv jarayoni",
        items: [
          'Baholash (10 ballik) va guruh reytingi',
          'Uyga vazifa',
          'Kurs dasturi va dars rejasi',
          'QR kod orqali davomat',
          'Yuz (FaceID) orqali davomat',
          "O'quvchi yutuqlari va oylik medallar",
          "WECOIN tangalari va sovg'alar do'koni",
          'Sertifikat generatsiyasi',
          "O'quvchini guruhga ko'chirish",
          'Xona va jadval boshqaruvi'
        ]
      },
      {
        title: 'Moliya',
        items: [
          'QR tasdiqli to‘lov cheki',
          'To‘lovni qaytarish',
          'Xarajatlar hisobi',
          'Moliyaviy hisobotlar',
          "Excel'ga eksport"
        ]
      },
      {
        title: 'Hodimlar va oylik',
        items: [
          "Qat'iy oylik",
          'Foizli ish haqi',
          'Avans va oldindan to‘lov',
          'Bonus va rag‘batlantirish',
          "O'qituvchilar samaradorligi",
          "O'qituvchiga dars eslatmalari"
        ]
      },
      {
        title: 'Hisobot va xabarlar',
        items: ['Davomat hisobotlari', 'Telegram orqali avtomatik hisobot']
      }
    ]
  },
  {
    name: 'Pro',
    price: '299 000',
    period: "so'm/oy",
    badge: '',
    trial: '',
    popular: false,
    limits: [
      ['Filial', '2'],
      ["O'quvchi", '300'],
      ["O'qituvchi", '4'],
      ['Resepshin/menejer', '2']
    ],
    groups: [
      {
        title: "O'quv jarayoni",
        items: [
          'Baholash (10 ballik) va guruh reytingi',
          'Uyga vazifa',
          'Kurs dasturi va dars rejasi',
          'QR kod orqali davomat',
          'Yuz (FaceID) orqali davomat',
          "O'quvchi yutuqlari va oylik medallar",
          "WECOIN tangalari va sovg'alar do'koni",
          'Sertifikat generatsiyasi',
          "O'quvchini guruhga ko'chirish",
          'Xona va jadval boshqaruvi'
        ]
      },
      {
        title: 'Moliya',
        items: [
          'QR tasdiqli to‘lov cheki',
          'To‘lovni qaytarish',
          'Xarajatlar hisobi',
          'Moliyaviy hisobotlar',
          "Excel'ga eksport"
        ]
      },
      {
        title: 'Hodimlar va oylik',
        items: [
          "Qat'iy oylik",
          'Foizli ish haqi',
          'Avans va oldindan to‘lov',
          'Bonus va rag‘batlantirish',
          "O'qituvchilar samaradorligi",
          "O'qituvchiga dars eslatmalari"
        ]
      },
      {
        title: 'Hisobot va xabarlar',
        items: ['Davomat hisobotlari', 'Telegram orqali avtomatik hisobot']
      }
    ]
  },
  {
    name: 'Super+',
    price: '499 000',
    period: "so'm/oy",
    badge: 'Eng ommabop',
    trial: '7 kun bepul sinov',
    popular: true,
    limits: [
      ['Filial', '4'],
      ["O'quvchi", '3 000'],
      ["O'qituvchi", '20'],
      ['Resepshin/menejer', '10']
    ],
    groups: [
      {
        title: "O'quv jarayoni",
        items: [
          'Baholash (10 ballik) va guruh reytingi',
          'Uyga vazifa',
          'Kurs dasturi va dars rejasi',
          'QR kod orqali davomat',
          'Yuz (FaceID) orqali davomat',
          "O'quvchi yutuqlari va oylik medallar",
          "WECOIN tangalari va sovg'alar do'koni",
          'Sertifikat generatsiyasi',
          "O'quvchini guruhga ko'chirish",
          'Xona va jadval boshqaruvi'
        ]
      },
      {
        title: 'Moliya',
        items: [
          'QR tasdiqli to‘lov cheki',
          'To‘lovni qaytarish',
          'Xarajatlar hisobi',
          'Moliyaviy hisobotlar',
          "Excel'ga eksport"
        ]
      },
      {
        title: 'Hodimlar va oylik',
        items: [
          "Qat'iy oylik",
          'Foizli ish haqi',
          'Avans va oldindan to‘lov',
          'Bonus va rag‘batlantirish',
          "O'qituvchilar samaradorligi",
          "O'qituvchiga dars eslatmalari"
        ]
      },
      {
        title: 'Hisobot va xabarlar',
        items: ['Davomat hisobotlari', 'Telegram orqali avtomatik hisobot']
      }
    ]
  }
]

const COMPARE_ROWS = [
  { group: 'Limitlar', rows: [
    ['Filial', ['1', '2', '4']],
    ["O'quvchi", ['100', '300', '3 000']],
    ["O'qituvchi", ['2', '4', '20']],
    ['Resepshin/menejer', ['1', '2', '10']]
  ]},
  { group: "O'quv jarayoni", rows: [
    ['Baholash (10 ballik) va guruh reytingi', [true, true, true]],
    ['Uyga vazifa', [true, true, true]],
    ['Kurs dasturi va dars rejasi', [true, true, true]],
    ['QR kod orqali davomat', [true, true, true]],
    ['Yuz (FaceID) orqali davomat', [true, true, true]],
    ["O'quvchi yutuqlari va oylik medallar", [true, true, true]],
    ["WECOIN tangalari va sovg'alar do'koni", [true, true, true]],
    ['Sertifikat generatsiyasi', [true, true, true]],
    ["O'quvchini guruhga ko'chirish", [true, true, true]],
    ['Xona va jadval boshqaruvi', [true, true, true]]
  ]},
  { group: 'Moliya', rows: [
    ['QR tasdiqli to‘lov cheki', [true, true, true]],
    ['To‘lovni qaytarish', [true, true, true]],
    ['Xarajatlar hisobi', [true, true, true]],
    ['Moliyaviy hisobotlar', [true, true, true]],
    ["Excel'ga eksport", [true, true, true]]
  ]},
  { group: 'Hodimlar va oylik', rows: [
    ["Qat'iy oylik", [true, true, true]],
    ['Foizli ish haqi', [true, true, true]],
    ['Avans va oldindan to‘lov', [true, true, true]],
    ['Bonus va rag‘batlantirish', [true, true, true]],
    ["O'qituvchilar samaradorligi", [true, true, true]],
    ["O'qituvchiga dars eslatmalari", [true, true, true]]
  ]},
  { group: 'Hisobot va xabarlar', rows: [
    ['Davomat hisobotlari', [true, true, true]],
    ['Telegram orqali avtomatik hisobot', [true, true, true]]
  ]}
]

function CheckCell({ value }) {
  if (value === true) return <span className="mx-auto grid h-6 w-6 place-items-center rounded-full bg-emerald-400/15 text-emerald-300"><LuCheck className="h-4 w-4" /></span>
  if (value === false) return <span className="text-white/20">—</span>
  return <span className="text-sm font-bold text-white/80">{value}</span>
}

export default function PricingPage() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    api('/public/settings').then((data) => setSettings({ ...DEFAULT_SETTINGS, ...data.settings })).catch(() => {})
  }, [])

  return (
    <div className="landing-bg min-h-screen text-white">
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#050914]/85 backdrop-blur-xl">
        <div className="section flex h-[68px] items-center justify-between gap-4">
          <Brand light />
          <nav className="hidden items-center gap-7 lg:flex">
            {NAV.map((item) => item.to ? (
              <Link key={item.label} to={item.to} className="text-xs font-bold text-white transition">{item.label}</Link>
            ) : (
              <a key={item.label} href={item.href} className="text-xs font-bold text-white/50 transition hover:text-white">{item.label}</a>
            ))}
          </nav>
          <div className="hidden items-center gap-2 sm:flex">
            <Link to="/kirish" className="btn-ghost h-9 px-4 text-xs">Kirish</Link>
            <a href="/#boglanish" className="btn-primary h-9 px-4 text-xs">Bepul demo <LuArrowRight className="h-3.5 w-3.5" /></a>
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
            <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">Oddiy va tushunarli narx</h1>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-white/55 sm:text-base">
              Oylik obuna, yashirin to‘lovsiz. Barcha tariflarda eski ma’lumotingizni biz ko‘chirib beramiz va qo‘llab-quvvatlash bepul.
            </p>
          </div>

          <div className="mt-12 grid gap-5 xl:grid-cols-3">
            {PLANS.map((plan) => (
              <article key={plan.name} className={`relative rounded-[28px] border p-6 sm:p-7 ${plan.popular ? 'border-electric/40 bg-gradient-to-b from-electric/15 to-white/[0.04] shadow-2xl shadow-electric/15' : 'border-white/10 bg-white/[0.035]'}`}>
                {plan.badge && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-electric px-3 py-1 text-[10px] font-extrabold text-white">{plan.badge}</span>}
                <h2 className="text-2xl font-extrabold text-white">{plan.name}</h2>
                <div className="mt-3 flex items-end gap-1.5">
                  <span className="text-4xl font-extrabold text-white">{plan.price}</span>
                  <span className="pb-1 text-sm text-white/45">{plan.period}</span>
                </div>
                {plan.trial && <p className="mt-2 text-xs font-bold text-emerald-300">{plan.trial}</p>}

                <div className="mt-6 space-y-2 border-t border-white/10 pt-5">
                  {plan.limits.map(([label, value]) => (
                    <div key={label} className="flex items-center justify-between text-sm">
                      <span className="text-white/55">{label}:</span>
                      <span className="font-extrabold text-white">{value}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-6 space-y-5">
                  {plan.groups.map((group) => (
                    <div key={group.title}>
                      <p className="text-xs font-extrabold uppercase tracking-wide text-white/40">{group.title}</p>
                      <div className="mt-2.5 space-y-2">
                        {group.items.map((item) => (
                          <div key={item} className="flex items-start gap-2 text-sm text-white/65">
                            <LuCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                            <span>{item}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <a href="/#boglanish" className={`mt-7 w-full ${plan.popular ? 'btn-primary' : 'btn-ghost'}`}>Shu tarifni tanlash</a>
              </article>
            ))}
          </div>
        </section>

        <section className="section pb-8">
          <div className="rounded-[28px] border border-white/10 bg-white/[0.035] p-6 sm:p-8">
            <h2 className="text-2xl font-extrabold text-white">Har bir tarifda</h2>
            <p className="mt-2 text-sm text-white/45">Tarifdan qat'i nazar, markazingiz asosiy ishini birinchi kundan yuritadi.</p>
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
          <div className="mt-8 overflow-x-auto rounded-[28px] border border-white/10 bg-white/[0.03]">
            <table className="min-w-[760px] w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.03]">
                  <th className="px-5 py-4 text-xs font-extrabold uppercase tracking-wide text-white/40">Imkoniyat</th>
                  <th className="px-5 py-4 text-center text-xs font-extrabold text-white">Start<span className="mt-1 block text-[10px] font-semibold text-white/35">199 000 so'm/oy</span></th>
                  <th className="px-5 py-4 text-center text-xs font-extrabold text-white">Pro<span className="mt-1 block text-[10px] font-semibold text-white/35">299 000 so'm/oy</span></th>
                  <th className="px-5 py-4 text-center text-xs font-extrabold text-sky">Super+<span className="mt-1 block text-[10px] font-semibold text-white/35">499 000 so'm/oy</span></th>
                </tr>
              </thead>
              <tbody>
                {COMPARE_ROWS.map((section) => (
                  <Fragment key={section.group}>
                    <tr className="border-b border-white/10 bg-white/[0.02]">
                      <td colSpan={4} className="px-5 py-3 text-[11px] font-extrabold uppercase tracking-[0.14em] text-white/45">{section.group}</td>
                    </tr>
                    {section.rows.map(([label, values]) => (
                      <tr key={label} className="border-b border-white/[0.07] last:border-0">
                        <td className="px-5 py-3.5 text-sm text-white/70">{label}</td>
                        {values.map((value, i) => (
                          <td key={i} className="px-5 py-3.5 text-center"><CheckCell value={value} /></td>
                        ))}
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-5 text-center text-xs text-white/35">Barcha narxlar so'mda va QQS'siz ko'rsatilgan. Obuna tugagach markaz o'chirilmaydi — faqat ko'rish rejimiga o'tadi, ma'lumotingiz saqlanib qoladi.</p>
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
                {[['Imkoniyatlar', '/#imkoniyatlar'], ['Narxlar', '/narxlar'], ['Savollar', '/#savollar'], ['Bog‘lanish', '/#boglanish']].map(([label, href]) => href.startsWith('/') && !href.startsWith('/#') ? (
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
