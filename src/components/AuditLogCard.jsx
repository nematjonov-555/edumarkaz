import { useEffect, useMemo, useState } from 'react'
import { api } from '../lib/api.js'
import { dateTimeUz } from '../lib/format.js'
import { useLanguage } from '../lib/language.jsx'
import { ButtonSelect, Spinner } from './ui.jsx'
import {
  LuChevronLeft, LuChevronRight, LuClock3, LuHistory, LuRefreshCw, LuSearch, LuShieldCheck, LuUsers
} from 'react-icons/lu'

const PAGE_SIZE = 25

const ACTION_LABELS = {
  login: 'Tizimga kirish',
  logout: 'Tizimdan chiqish',
  'student-created': 'O‘quvchi qo‘shildi',
  'student-updated': 'O‘quvchi tahrirlandi',
  'student-deleted': 'O‘quvchi o‘chirildi',
  'student-payment': 'O‘quvchi to‘lovi',
  'payment-receipt': 'To‘lov kvitansiyasi',
  'two-factor-enabled': '2FA yoqildi',
  'two-factor-disabled': '2FA o‘chirildi',
  'group-created': 'Guruh yaratildi',
  'group-updated': 'Guruh tahrirlandi',
  'group-deleted': 'Guruh o‘chirildi',
  'attendance-saved': 'Davomat saqlandi',
  'grades-saved': 'Baholar saqlandi',
  'homework-checked': 'Uy vazifasi tekshirildi',
  'lead-created': 'Lid qo‘shildi',
  'lead-updated': 'Lid tahrirlandi',
  'lead-deleted': 'Lid o‘chirildi',
  'lead-converted': 'Lid o‘quvchiga aylandi',
  'user-created': 'Xodim qo‘shildi',
  'user-updated': 'Xodim tahrirlandi',
  'user-deleted': 'Xodim o‘chirildi',
  'branch-created': 'Filial qo‘shildi',
  'branch-updated': 'Filial tahrirlandi',
  'branch-deleted': 'Filial o‘chirildi',
  'company-settings': 'Markaz sozlamalari',
  'settings-updated': 'Sozlamalar yangilandi',
  'password-changed': 'Parol o‘zgartirildi',
  'password-reset': 'Parol tiklandi',
  'password-reset-by-email': 'Parol email orqali tiklandi',
  'profile-photo-updated': 'Profil rasmi yangilandi',
  'student-photo-updated': 'O‘quvchi rasmi yangilandi',
  'excel-import': 'Excel import qilindi',
  'educoin-rules': 'EduCoin qoidalari',
  'teacher-compensation-updated': 'O‘qituvchi maoshi yangilandi',
  'teacher-plan-created': 'O‘qituvchi rejasi yaratildi',
  'teacher-plan-deleted': 'O‘qituvchi rejasi o‘chirildi',
  'teacher-plan-progress': 'O‘qituvchi rejasi yangilandi',
  'waitlist-created': 'Kutish ro‘yxati yozuvi',
  'waitlist-updated': 'Kutish ro‘yxati yangilandi',
  'waitlist-deleted': 'Kutish ro‘yxati o‘chirildi',
  'lesson-reminder-created': 'Dars eslatmasi yaratildi',
  'live-lesson-notify': 'Jonli dars xabari',
  'payment-submitted': 'Obuna to‘lovi yuborildi',
  'subscription-updated': 'Obuna yangilandi',
  'company-created': 'Markaz yaratildi',
  'company-updated': 'Markaz yangilandi',
  'company-deleted': 'Markaz o‘chirildi'
}

function actionLabel(action, t) {
  return t(ACTION_LABELS[action] || String(action || '').replaceAll('-', ' '))
}

function actionTone(action) {
  const value = String(action || '')
  if (value.includes('deleted')) return 'bg-red-50 text-red-600'
  if (value.includes('two-factor') || value === 'login' || value.includes('password')) return 'bg-blue-50 text-electric'
  if (value.includes('payment') || value === 'payment-receipt') return 'bg-emerald-50 text-emerald-700'
  if (value.includes('updated') || value.includes('settings')) return 'bg-amber-50 text-amber-700'
  return 'bg-slate-100 text-slate-600'
}

function roleLabel(role, t) {
  if (role === 'boshliq') return t('Boshliq')
  if (role === 'menejer') return t('Menejer')
  if (role === 'xodim') return t('O‘qituvchi')
  if (role === 'owner') return t('Platforma egasi')
  return role || t('Tizim')
}

export default function AuditLogCard({ endpoint = '/company/audit-log', title = 'Audit jurnali' }) {
  const { t } = useLanguage()
  const [entries, setEntries] = useState([])
  const [total, setTotal] = useState(0)
  const [actions, setActions] = useState([])
  const [actors, setActors] = useState([])
  const [scope, setScope] = useState('company')
  const [offset, setOffset] = useState(0)
  const [filters, setFilters] = useState({ action: '', actorId: '', from: '', to: '', q: '' })
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    const params = new URLSearchParams()
    params.set('limit', String(PAGE_SIZE))
    params.set('offset', String(offset))
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.set(key, value)
    })
    api(`${endpoint}?${params.toString()}`)
      .then((data) => {
        if (cancelled) return
        setEntries(Array.isArray(data.entries) ? data.entries : [])
        setTotal(Number(data.total || 0))
        setActions(Array.isArray(data.actions) ? data.actions : [])
        setActors(Array.isArray(data.actors) ? data.actors : [])
        setScope(data.scope || 'company')
      })
      .catch((loadError) => {
        if (cancelled) return
        setError(loadError.message || 'Audit jurnalini yuklab bo‘lmadi.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [endpoint, filters, offset, reloadKey])

  const hasFilters = useMemo(() => Object.values(filters).some(Boolean), [filters])
  const actionOptions = useMemo(() => [
    { value: '', label: 'Barcha amallar' },
    ...actions.map((action) => ({ value: action, label: actionLabel(action, t) }))
  ], [actions, t])
  const actorOptions = useMemo(() => [
    { value: '', label: 'Barcha xodimlar' },
    ...actors.map((actor) => ({
      value: String(actor.id),
      label: actor.fullName || actor.login || t('Xodim')
    }))
  ], [actors, t])
  const pageEnd = Math.min(offset + PAGE_SIZE, total)

  const updateFilter = (key, value) => {
    setOffset(0)
    setFilters((current) => ({ ...current, [key]: value }))
  }

  const submitSearch = (event) => {
    event.preventDefault()
    updateFilter('q', search.trim())
  }

  const resetFilters = () => {
    setSearch('')
    setOffset(0)
    setFilters({ action: '', actorId: '', from: '', to: '', q: '' })
  }

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-5">
        <div className="flex items-start gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-electric"><LuHistory className="h-4 w-4" /></span>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">{t(title)}</h2>
            <p className="mt-0.5 text-[10px] leading-5 text-slate-400">
              {scope === 'self'
                ? t('Sizning harakatlaringiz tarixi. Faqat o‘zingizga tegishli yozuvlar ko‘rinadi.')
                : scope === 'platform'
                  ? t('Platformadagi barcha markazlar va foydalanuvchilar harakatlari tarixi.')
                  : t('Markazdagi barcha muhim harakatlar tarixi: kim, qachon va nimani o‘zgartirgani.')}
            </p>
          </div>
        </div>
        <button type="button" onClick={() => setReloadKey((value) => value + 1)} className="btn-light text-xs" disabled={loading}>
          <LuRefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />{t('Yangilash')}
        </button>
      </div>

      <div className="border-b border-slate-100 bg-slate-50/60 p-4">
        <div className="grid gap-2.5 lg:grid-cols-12">
          <form onSubmit={submitSearch} className="lg:col-span-4">
            <div className="relative">
              <LuSearch className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                className="input py-2 pl-9 text-xs"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t('Ism, amal yoki tafsilot bo‘yicha qidirish...')}
              />
            </div>
          </form>
          <ButtonSelect
            value={filters.action}
            onChange={(event) => updateFilter('action', event.target.value)}
            options={actionOptions}
            className="lg:col-span-3"
            ariaLabel={t('Amal bo‘yicha filtr')}
          />
          {scope !== 'self' && actors.length > 0 && (
            <ButtonSelect
              value={filters.actorId}
              onChange={(event) => updateFilter('actorId', event.target.value)}
              options={actorOptions}
              className="lg:col-span-2"
              ariaLabel={t('Xodim bo‘yicha filtr')}
            />
          )}
          <input type="date" className="input py-2 text-xs lg:col-span-1" value={filters.from} onChange={(event) => updateFilter('from', event.target.value)} aria-label={t('Boshlanish sanasi')} />
          <input type="date" className="input py-2 text-xs lg:col-span-1" value={filters.to} onChange={(event) => updateFilter('to', event.target.value)} aria-label={t('Tugash sanasi')} />
          {hasFilters && (
            <button type="button" onClick={resetFilters} className="btn-light py-2 text-xs lg:col-span-1">{t('Tozalash')}</button>
          )}
        </div>
      </div>

      {loading && !entries.length ? (
        <div className="flex items-center justify-center gap-2 p-10 text-xs font-semibold text-slate-500">
          <Spinner className="h-5 w-5 text-electric" />{t('Audit jurnali yuklanmoqda...')}
        </div>
      ) : error ? (
        <div className="p-6 text-center">
          <p className="text-xs font-semibold text-red-600">{error}</p>
          <button type="button" onClick={() => setReloadKey((value) => value + 1)} className="btn-light mt-3 text-xs">{t('Qayta urinish')}</button>
        </div>
      ) : !entries.length ? (
        <div className="p-10 text-center">
          <span className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-slate-100 text-slate-400"><LuHistory className="h-5 w-5" /></span>
          <p className="mt-3 text-xs font-bold text-slate-600">{t('Yozuvlar topilmadi')}</p>
          <p className="mt-1 text-[10px] text-slate-400">{hasFilters ? t('Filtrlarni o‘zgartirib qayta urinib ko‘ring.') : t('Hozircha audit yozuvlari yo‘q.')}</p>
        </div>
      ) : (
        <div className={`divide-y divide-slate-100 ${loading ? 'opacity-60' : ''}`}>
          {entries.map((entry) => (
            <div key={entry.id} className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-400">
                  {['boshliq', 'menejer'].includes(entry.role) ? <LuShieldCheck className="h-4 w-4" /> : <LuUsers className="h-4 w-4" />}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-extrabold text-slate-800">{entry.actorName || t('Tizim')}</span>
                    {(entry.actorLogin || entry.role) && (
                      <span className="text-[10px] font-semibold text-slate-400">
                        {entry.actorLogin ? `@${entry.actorLogin}` : ''}{entry.actorLogin && entry.role ? ' · ' : ''}{roleLabel(entry.role, t)}
                      </span>
                    )}
                    {entry.companyName && (
                      <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-bold text-slate-500">{entry.companyName}</span>
                    )}
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-[9px] font-extrabold ${actionTone(entry.action)}`}>
                      {actionLabel(entry.action, t)}
                    </span>
                  </div>
                  {entry.detail && <p className="mt-1 break-words text-[11px] leading-5 text-slate-500">{entry.detail}</p>}
                </div>
              </div>
              <span className="flex shrink-0 items-center gap-1.5 text-[10px] font-semibold text-slate-400 sm:pl-4">
                <LuClock3 className="h-3 w-3" />{dateTimeUz(entry.at)}
              </span>
            </div>
          ))}
        </div>
      )}

      {total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/50 px-5 py-3">
          <p className="text-[10px] font-semibold text-slate-400">
            {offset + 1}–{pageEnd} / {total} {t('yozuv')}
          </p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))} disabled={offset === 0 || loading} className="btn-light px-2.5 py-1.5 text-[11px]">
              <LuChevronLeft className="h-3.5 w-3.5" />{t('Oldingi')}
            </button>
            <button type="button" onClick={() => setOffset(offset + PAGE_SIZE)} disabled={pageEnd >= total || loading} className="btn-light px-2.5 py-1.5 text-[11px]">
              {t('Keyingi')}<LuChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
