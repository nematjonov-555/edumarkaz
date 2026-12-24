import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'
import { LanguageSelector, useLanguage } from '../lib/language.jsx'
import { daysLabel, money } from '../lib/format.js'
import { AchievementIcon } from '../lib/achievements.jsx'
import AiAssistant from '../components/AiAssistant.jsx'
import {
  LuArrowLeft, LuAward, LuBell, LuBookOpen, LuCalendarCheck, LuChevronRight, LuClipboardList,
  LuGraduationCap, LuHouse, LuLoaderCircle, LuPhone, LuRefreshCw, LuStar, LuUsers, LuWallet
} from 'react-icons/lu'

const TABS = [
  { id: 'home', title: 'Umumiy', icon: LuHouse },
  { id: 'payments', title: 'To‘lovlar', icon: LuWallet },
  { id: 'attendance', title: 'Davomat', icon: LuCalendarCheck },
  { id: 'grades', title: 'Baholar', icon: LuStar },
  { id: 'homework', title: 'Vazifalar', icon: LuBookOpen },
  { id: 'notifications', title: 'Xabarlar', icon: LuBell },
  { id: 'achievements', title: 'Yutuqlar', icon: LuAward }
]

function formatDate(value, locale) {
  if (!value) return '—'
  return new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })
}

function formatDateTime(value, locale) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString(locale, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

const PAYMENT_METHODS = {
  naqd: 'Naqd',
  karta: 'Plastik karta',
  bank: 'Bank o‘tkazmasi',
  boshqa: 'Boshqa'
}

const PAYMENT_STATUS_TONE = {
  paid: 'bg-emerald-100 text-emerald-700',
  overdue: 'bg-red-100 text-red-700',
  pending: 'bg-amber-100 text-amber-700',
  not_set: 'bg-slate-100 text-slate-500'
}

function paymentStatusText(status, t) {
  if (status === 'paid') return t('To‘langan')
  if (status === 'overdue') return t('Qarzdor')
  if (status === 'pending') return t('Kutilmoqda')
  return t('Belgilanmagan')
}

const PARENT_SESSION_KEY = 'edunur-parent-session'

function readParentSession() {
  try {
    const value = JSON.parse(window.localStorage.getItem(PARENT_SESSION_KEY) || '{}')
    return value && typeof value === 'object' ? value : {}
  } catch {
    return {}
  }
}

function saveParentSession(session) {
  try {
    window.localStorage.setItem(PARENT_SESSION_KEY, JSON.stringify(session))
  } catch {
    /* refresh davomida telefon qayta so‘ralishi mumkin. */
  }
}

function StatCard({ label, value, hint, tone = 'bg-blue-50 text-blue-700' }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-3">
      <p className="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">{label}</p>
      <p className={`mt-1 inline-flex rounded-lg px-2 py-0.5 text-lg font-black ${tone}`}>{value}</p>
      {hint && <p className="mt-1 text-[10px] font-semibold text-slate-400">{hint}</p>}
    </div>
  )
}

export default function ParentPortal() {
  const { t, language } = useLanguage()
  const locale = language === 'ru' ? 'ru-RU' : language === 'en' ? 'en-US' : 'uz-UZ'
  const [initData, setInitData] = useState('')
  const [phone, setPhone] = useState(() => readParentSession().phone || '')
  const [dashboard, setDashboard] = useState(null)
  const [matches, setMatches] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('home')
  const autoLoginRef = useRef(false)
  const urlStudentIdRef = useRef(new URLSearchParams(window.location.search).get('student') || '')

  useEffect(() => {
    let timer
    const startedAt = Date.now()
    const start = () => {
      const webApp = window.Telegram?.WebApp
      if (!webApp && Date.now() - startedAt < 5000) {
        timer = window.setTimeout(start, 100)
        return
      }
      webApp?.ready()
      webApp?.expand()
      setInitData(webApp?.initData || '')
    }
    start()
    return () => window.clearTimeout(timer)
  }, [])

  const authenticate = async (data, phoneValue, chosenId = '') => {
    if (!data) {
      setError(t('Ota-ona panelini Telegram botdagi “Ota-ona paneli” tugmasi orqali oching.'))
      return
    }
    if (String(phoneValue).replace(/\D/g, '').length < 7) {
      setError(t('Telefon raqamni to‘liq kiriting.'))
      return
    }
    setLoading(true)
    setError('')
    try {
      const result = await api('/parent/auth', {
        method: 'POST',
        body: { initData: data, phone: phoneValue, studentId: chosenId || '' }
      })
      if (result.requiresSelection) {
        setMatches(result.matches || [])
        setDashboard(null)
      } else {
        const nextId = result.dashboard?.student?.id || chosenId || ''
        setDashboard(result.dashboard)
        setMatches([])
        saveParentSession({ phone: phoneValue, studentId: nextId })
      }
    } catch (requestError) {
      setError(t(requestError.message || 'Ma’lumotlarni yuklab bo‘lmadi.'))
    } finally {
      setLoading(false)
    }
  }

  const login = async (event, chosenId = '') => {
    event?.preventDefault?.()
    await authenticate(initData, phone, chosenId || urlStudentIdRef.current)
  }

  useEffect(() => {
    if (!initData || autoLoginRef.current) return
    const session = readParentSession()
    if (!session.phone) return
    autoLoginRef.current = true
    void authenticate(initData, session.phone, session.studentId || '')
  }, [initData])

  const stats = dashboard?.stats
  const groupText = useMemo(() => (dashboard?.groups || []).map((group) => `${group.name} · ${daysLabel(group.days)} ${group.time}`).join(' | '), [dashboard])

  return (
    <main className="min-h-[100dvh] bg-[radial-gradient(circle_at_top,#eaf2ff,transparent_55%)] px-3 py-4 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-4xl">
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Link to="/" className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm"><LuArrowLeft className="h-4 w-4" /></Link>
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[.18em] text-blue-600">EduNur</p>
              <h1 className="text-lg font-black text-slate-900">{t('Ota-ona paneli')}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <LanguageSelector />
          </div>
        </header>

        {!dashboard && (
          <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <div className="mx-auto max-w-md text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-blue-600"><LuUsers className="h-7 w-7" /></span>
              <h2 className="mt-4 text-xl font-black text-slate-900">{t('Farzandingiz natijalarini kuzating')}</h2>
              <p className="mt-2 text-xs leading-5 text-slate-500">{t('Markazda qayd etilgan telefon raqamingizni kiriting. Mos o‘quvchi topilsa, uning davomati, baholari, vazifalari va yutuqlari ochiladi. Test savollari yuborilmaydi.')}</p>
            </div>
            <form onSubmit={login} className="mx-auto mt-5 max-w-md space-y-3">
              <label className="block">
                <span className="mb-1 block text-[11px] font-extrabold text-slate-500">{t('Telefon raqam')}</span>
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3">
                  <LuPhone className="h-4 w-4 text-slate-400" />
                  <input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+998 90 123 45 67" className="w-full bg-transparent py-3 text-sm font-bold text-slate-800 outline-none" required />
                </div>
              </label>
              {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">{error}</p>}
              {matches.length > 0 && (
                <div className="space-y-2 rounded-2xl border border-blue-100 bg-blue-50 p-3">
                  <p className="text-[11px] font-extrabold text-blue-800">{t('Farzandingizni tanlang')}</p>
                  {matches.map((match) => (
                    <button key={match.studentId} type="button" onClick={() => login(null, match.studentId)} className="flex w-full items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 text-left">
                      <span className="min-w-0"><b className="block truncate text-xs text-slate-800">{match.fullName}</b><span className="text-[10px] text-slate-400">{[match.companyName, match.groupName].filter(Boolean).join(' · ')}</span></span>
                      <LuChevronRight className="h-4 w-4 shrink-0 text-blue-500" />
                    </button>
                  ))}
                </div>
              )}
              <button type="submit" disabled={loading} className="btn-primary w-full">{loading ? <LuLoaderCircle className="h-4 w-4 animate-spin" /> : <LuChevronRight className="h-4 w-4" />}{t('Kirish')}</button>
              <p className="text-center text-[10px] leading-4 text-slate-400">{t('Yoki Telegram botga /ota-ona buyrug‘ini yuborib, telefon raqamni ulashing.')}</p>
            </form>
          </section>
        )}

        {dashboard && (
          <div className="mt-5 space-y-4">
            <section className="rounded-3xl bg-gradient-to-br from-blue-700 via-blue-600 to-sky-500 p-5 text-white shadow-xl shadow-blue-600/15">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[.18em] text-white/60">{t('Farzandingiz')}</p>
                  <h2 className="mt-1 text-2xl font-black">{dashboard.student.fullName}</h2>
                  <p className="mt-1 text-xs font-semibold text-white/70">{dashboard.company.name}</p>
                  {groupText && <p className="mt-2 text-[11px] font-semibold text-white/60">{groupText}</p>}
                </div>
                <button type="button" onClick={() => setDashboard(null)} className="rounded-xl bg-white/15 px-3 py-2 text-[10px] font-extrabold text-white">{t('Almashtirish')}</button>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-xl bg-white/10 p-2.5"><p className="text-[9px] font-bold uppercase text-white/50">{t('Davomat')}</p><p className="mt-0.5 text-lg font-black">{stats.attendance.rate}%</p></div>
                <div className="rounded-xl bg-white/10 p-2.5"><p className="text-[9px] font-bold uppercase text-white/50">{t('O‘rtacha baho')}</p><p className="mt-0.5 text-lg font-black">{stats.grades.average}</p></div>
                <div className="rounded-xl bg-white/10 p-2.5"><p className="text-[9px] font-bold uppercase text-white/50">{t('Vazifalar')}</p><p className="mt-0.5 text-lg font-black">{stats.homework.submitted}/{stats.homework.total}</p></div>
                <div className="rounded-xl bg-white/10 p-2.5"><p className="text-[9px] font-bold uppercase text-white/50">{t('Testlar')}</p><p className="mt-0.5 text-lg font-black">{stats.tests.completed}/{stats.tests.total}</p></div>
              </div>
            </section>

            <nav className="flex gap-1.5 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
              {TABS.map((item) => (
                <button key={item.id} type="button" onClick={() => setTab(item.id)} className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-extrabold transition ${tab === item.id ? 'bg-blue-600 text-white' : 'text-slate-500 hover:bg-slate-50'}`}>
                  <item.icon className="h-3.5 w-3.5" />{t(item.title)}
                </button>
              ))}
            </nav>

            {tab === 'home' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                  <h3 className="flex items-center gap-2 text-sm font-black text-slate-900"><LuGraduationCap className="h-4 w-4 text-blue-600" />{t('Guruhlar')}</h3>
                  <div className="mt-3 space-y-2">
                    {(dashboard.groups || []).map((group) => (
                      <div key={group.id} className="rounded-xl bg-slate-50 p-3">
                        <p className="text-xs font-extrabold text-slate-800">{group.name}</p>
                        <p className="mt-0.5 text-[10px] text-slate-500">{daysLabel(group.days)} · {group.time}{group.room ? ` · ${group.room}` : ''}</p>
                        <p className="mt-0.5 text-[10px] font-semibold text-slate-400">{group.teacherName}</p>
                      </div>
                    ))}
                    {!(dashboard.groups || []).length && <p className="text-xs text-slate-400">{t('Faol guruh yo‘q.')}</p>}
                  </div>
                </section>
                <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                  <h3 className="flex items-center gap-2 text-sm font-black text-slate-900"><LuClipboardList className="h-4 w-4 text-emerald-600" />{t('Qisqa holat')}</h3>
                  <div className="mt-3 grid gap-2">
                    <StatCard label={t('Kelgan darslar')} value={stats.attendance.present + stats.attendance.late} hint={`${stats.attendance.absent} ${t('kelmagan')}`} tone="bg-emerald-50 text-emerald-700" />
                    <StatCard label={t('Topshirilgan vazifalar')} value={stats.homework.submitted} hint={`${stats.homework.pending} ${t('kutilmoqda')}`} tone="bg-amber-50 text-amber-700" />
                    <StatCard label={t('Test natijalari')} value={stats.tests.completed} hint={`${t('o‘rtacha')} ${stats.tests.average}`} tone="bg-violet-50 text-violet-700" />
                  </div>
                </section>
              </div>
            )}

            {tab === 'payments' && (
              <div className="space-y-3">
                <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                  <h3 className="flex items-center gap-2 text-sm font-black text-slate-900">
                    <LuWallet className="h-4 w-4 text-emerald-600" />{t('Joriy oy to‘lovi')}
                    <span className="ml-auto text-[10px] font-bold text-slate-400">{dashboard.payments?.month || dashboard.month}</span>
                  </h3>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {(dashboard.payments?.monthly || []).map((item) => (
                      <div key={item.groupId} className="rounded-2xl border border-slate-100 bg-slate-50 p-3">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-extrabold text-slate-800">{item.groupName}</p>
                          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-black ${PAYMENT_STATUS_TONE[item.status] || PAYMENT_STATUS_TONE.not_set}`}>{paymentStatusText(item.status, t)}</span>
                        </div>
                        <div className="mt-2 grid grid-cols-3 gap-2 text-[10px]">
                          <div><p className="font-semibold text-slate-400">{t('Oylik')}</p><p className="mt-0.5 font-extrabold text-slate-700">{item.fee > 0 ? money(item.fee) : '—'}</p></div>
                          <div><p className="font-semibold text-slate-400">{t('To‘langan')}</p><p className="mt-0.5 font-extrabold text-emerald-700">{money(item.paid)}</p></div>
                          <div><p className="font-semibold text-slate-400">{t('Qolgan')}</p><p className={`mt-0.5 font-extrabold ${item.remaining > 0 ? 'text-red-600' : 'text-slate-700'}`}>{money(item.remaining)}</p></div>
                        </div>
                      </div>
                    ))}
                    {!(dashboard.payments?.monthly || []).length && <p className="text-xs text-slate-400">{t('Oylik to‘lov ma’lumotlari mavjud emas.')}</p>}
                  </div>
                </section>
                <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                  <h3 className="flex items-center gap-2 text-sm font-black text-slate-900">
                    <LuWallet className="h-4 w-4 text-blue-600" />{t('To‘lovlar tarixi')}
                    <span className="ml-auto text-[10px] font-bold text-slate-400">{t('Jami')}: {money(dashboard.payments?.totalPaid || 0)}</span>
                  </h3>
                  <div className="mt-3 space-y-2">
                    {(dashboard.payments?.history || []).map((entry) => (
                      <div key={entry.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-extrabold text-slate-700">{entry.groupName || entry.monthKey || t('To‘lov')}</p>
                          <p className="mt-0.5 text-[10px] text-slate-400">{formatDate(entry.paidAt, locale)} · {t(PAYMENT_METHODS[entry.method] || 'To‘lov')}</p>
                          {entry.receiptNo && <p className="mt-0.5 font-mono text-[9px] font-bold text-slate-400">{entry.receiptNo}</p>}
                        </div>
                        <span className="shrink-0 text-sm font-black text-emerald-700">{money(entry.amount)}</span>
                      </div>
                    ))}
                    {!(dashboard.payments?.history || []).length && <p className="text-xs text-slate-400">{t('To‘lovlar tarixi bo‘sh.')}</p>}
                  </div>
                </section>
              </div>
            )}

            {tab === 'notifications' && (
              <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                <h3 className="flex items-center gap-2 text-sm font-black text-slate-900">
                  <LuBell className="h-4 w-4 text-blue-600" />{t('Xabarlar')}
                  <span className="ml-auto text-[10px] font-bold text-slate-400">{(dashboard.notifications || []).length}</span>
                </h3>
                <div className="mt-3 space-y-2">
                  {(dashboard.notifications || []).map((entry) => (
                    <div key={entry.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-extrabold text-slate-800">{t(entry.title)}</p>
                        <span className="shrink-0 text-[9px] font-semibold text-slate-400">{formatDateTime(entry.createdAt, locale)}</span>
                      </div>
                      <p className="mt-1 text-[11px] leading-5 text-slate-500">{entry.text}</p>
                    </div>
                  ))}
                  {!(dashboard.notifications || []).length && <p className="text-xs text-slate-400">{t('Hozircha xabarlar yo‘q.')}</p>}
                </div>
              </section>
            )}

            {tab === 'attendance' && (
              <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                <h3 className="flex items-center gap-2 text-sm font-black text-slate-900"><LuCalendarCheck className="h-4 w-4 text-emerald-600" />{t('Davomat tarixi')}</h3>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">{(dashboard.attendance || []).map((entry) => (
                  <div key={`${entry.groupId}-${entry.date}`} className="flex items-center justify-between rounded-xl bg-slate-50 p-2.5">
                    <span className="text-[11px] font-bold text-slate-600">{formatDate(entry.date, locale)}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[9px] font-black ${['present', 'late'].includes(entry.status) ? 'bg-emerald-100 text-emerald-700' : entry.status === 'excused' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`}>{t(entry.status === 'present' ? 'Keldi' : entry.status === 'late' ? 'Kechikdi' : entry.status === 'excused' ? 'Sababli' : 'Kelmadi')}</span>
                  </div>
                ))}{!(dashboard.attendance || []).length && <p className="text-xs text-slate-400">{t('Davomat qaydlari yo‘q.')}</p>}</div>
              </section>
            )}

            {tab === 'grades' && (
              <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                <h3 className="flex items-center gap-2 text-sm font-black text-slate-900"><LuStar className="h-4 w-4 text-amber-500" />{t('Baholar')}</h3>
                <div className="mt-3 space-y-2">{(dashboard.grades || []).map((grade) => (
                  <div key={grade.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                    <div><p className="text-xs font-extrabold text-slate-700">{grade.note || t('Dars bahosi')}</p><p className="mt-0.5 text-[10px] text-slate-400">{formatDate(grade.date, locale)}</p></div>
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-100 text-base font-black text-amber-700">{grade.grade}</span>
                  </div>
                ))}{!(dashboard.grades || []).length && <p className="text-xs text-slate-400">{t('Baholar kiritilmagan.')}</p>}</div>
              </section>
            )}

            {tab === 'homework' && (
              <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                <h3 className="flex items-center gap-2 text-sm font-black text-slate-900"><LuBookOpen className="h-4 w-4 text-blue-600" />{t('Uyga vazifalar')}</h3>
                <div className="mt-3 space-y-2">{(dashboard.homework || []).map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
                    <div className="min-w-0"><p className="truncate text-xs font-extrabold text-slate-700">{entry.title || t('Uyga vazifa')}</p><p className="mt-0.5 text-[10px] text-slate-400">{formatDate(entry.date, locale)}</p></div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-black ${entry.status === 'topshirildi' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{t(entry.status === 'topshirildi' ? 'Topshirilgan' : 'Kutilmoqda')}</span>
                  </div>
                ))}{!(dashboard.homework || []).length && <p className="text-xs text-slate-400">{t('Vazifalar yo‘q.')}</p>}</div>
              </section>
            )}

            {tab === 'achievements' && (
              <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                <h3 className="flex items-center gap-2 text-sm font-black text-slate-900"><LuAward className="h-4 w-4 text-amber-500" />{t('Yutuqlar va nishonlar')}<span className="ml-auto text-[10px] font-bold text-slate-400">{(dashboard.achievements || []).filter((item) => item.awarded).length}/{dashboard.achievements.length}</span></h3>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">{(dashboard.achievements || []).map((item) => (
                  <div key={item.id} className={`rounded-2xl border p-3 ${item.awarded ? 'border-amber-200 bg-amber-50' : item.unlocked ? 'border-blue-100 bg-blue-50/60' : 'border-slate-100 bg-slate-50'}`}>
                    <div className="flex items-start gap-2.5">
                      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${item.awarded ? 'bg-amber-100 text-amber-700' : 'bg-white text-slate-400'}`}><AchievementIcon id={item.id} icon={item.icon} className="h-4 w-4" /></span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-extrabold text-slate-800">{t(item.title)}</p>
                        <p className="mt-0.5 text-[10px] leading-4 text-slate-400">{t(item.description)}</p>
                        <p className="mt-1 text-[9px] font-bold text-slate-500">{item.current}/{item.target} · {item.awarded ? t('Berildi') : item.unlocked ? t('Oy oxirida beriladi') : `${item.remaining} ${t('qoldi')}`}</p>
                      </div>
                    </div>
                    <div className="mt-2 h-1 overflow-hidden rounded-full bg-white"><div className={`h-full rounded-full ${item.awarded ? 'bg-amber-500' : 'bg-blue-500'}`} style={{ width: `${item.progress}%` }} /></div>
                  </div>
                ))}{!(dashboard.achievements || []).length && <p className="text-xs text-slate-400">{t('Yutuqlar moduli yoqilmagan.')}</p>}</div>
              </section>
            )}

            <div className="flex flex-wrap gap-2 pb-6">
              <button type="button" onClick={(event) => login(event)} disabled={loading} className="btn-light text-xs">{loading ? <LuLoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <LuRefreshCw className="h-3.5 w-3.5" />}{t('Yangilash')}</button>
              <p className="flex items-center gap-1 text-[10px] font-semibold text-slate-400"><LuPhone className="h-3 w-3" />{dashboard.student.parentPhone || dashboard.student.phone}</p>
            </div>
          </div>
        )}
      </div>

      <AiAssistant
        endpoint="/parent/ai/chat"
        extraBody={{ initData, phone, studentId: dashboard?.student?.id || '' }}
        ready={Boolean(initData && dashboard && phone)}
        cacheId={dashboard?.student?.id || phone}
        pageContext={`parent/${tab}`}
      />
    </main>
  )
}
