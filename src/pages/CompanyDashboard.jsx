import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { money, compact, dateUz, STUDENT_STATUSES, initials } from '../lib/format.js'
import { PageHeader, StatCard, PageLoader, ErrorState, EmptyState } from '../components/ui.jsx'
import { useLanguage } from '../lib/language.jsx'
import {
  LuUsers, LuCalendarCheck, LuWallet, LuCreditCard, LuTarget, LuTrendingUp, LuArrowRight, LuPlus,
  LuClock3, LuCircleAlert, LuChartNoAxesCombined, LuSparkles
} from 'react-icons/lu'

export default function CompanyDashboard() {
  const { t } = useLanguage()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await api('/company/overview')
      setData(result.overview)
    } catch (err) {
      setError(handleError(err, false))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  if (loading) return <PageLoader label={t('Boshqaruv paneli yuklanmoqda...')} />
  if (error) return <ErrorState message={error} onRetry={load} />

  const maxRevenue = Math.max(1, ...data.revenueSeries.map((item) => item.total))
  const subscription = data.subscription

  return (
    <div>
      <PageHeader
        eyebrow={t('Boshqaruv')}
        title={t('Markaz holati')}
        description={t('O‘quvchilar, moliya va CRM ko‘rsatkichlari. Har bir raqam serverdan real vaqtda olinadi.')}
        action={
          <div className="flex flex-wrap gap-2">
            <Link to="/panel/oquvchilar" className="btn-primary"><LuPlus className="h-4 w-4" />{t('O‘quvchi qo‘shish')}</Link>
          </div>
        }
      />

      {subscription && !subscription.active && !subscription.frozen && (
        <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-red-100 text-red-600"><LuCircleAlert className="h-5 w-5" /></span>
            <div>
              <p className="text-sm font-extrabold text-red-800">{t('Obuna muddati tugagan')}</p>
              <p className="mt-0.5 text-xs text-red-600">{money(subscription.billingAmount ?? subscription.monthlyFee)} {t('to‘lov qiling va chek yuboring.')}</p>
            </div>
          </div>
          <Link to="/tolov" className="btn-primary shrink-0">{t('To‘lov sahifasi')} <LuArrowRight className="h-4 w-4" /></Link>
        </div>
      )}

      {subscription?.frozen && (
        <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-100 text-amber-700"><LuCircleAlert className="h-5 w-5" /></span>
          <div>
            <p className="text-sm font-extrabold text-amber-900">{t('Obuna muzlatilgan')}</p>
            <p className="mt-0.5 text-xs text-amber-700">{t('Obuna muzlatilgan. CRM bo‘limlari vaqtincha bloklangan. Davom ettirish uchun platforma egasiga murojaat qiling.')}</p>
          </div>
        </div>
      )}

      {subscription?.active && subscription.daysLeft <= 7 && (
        <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-100 text-amber-600"><LuClock3 className="h-5 w-5" /></span>
            <div>
              <p className="text-sm font-extrabold text-amber-800">{t('Obuna')} {subscription.daysLeft} {t('kundan so‘ng tugaydi')}</p>
              <p className="mt-0.5 text-xs text-amber-600">{t('To‘lovni oldindan amalga oshirib, uzluksiz ishlashni ta’minlang.')}</p>
            </div>
          </div>
          <Link to="/tolov" className="btn-primary shrink-0">{t('Obunani yangilash')}</Link>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard variant="workspace" icon={LuUsers} label={t('Faol o‘quvchilar')} value={data.activeStudents} hint={`${t('Jami')} ${data.students} ${t('ta o‘quvchi')}`} />
        <StatCard variant="workspace" icon={LuCalendarCheck} label={t('Guruhlar')} value={data.groups} hint={t('Faol guruhlar soni')} tone="green" />
        <StatCard variant="workspace" icon={LuWallet} label={t('Oylik tushum')} value={money(data.revenue)} hint={t('Joriy oy qabul qilingan')} tone="slate" />
        <StatCard variant="workspace" icon={LuClock3} label={t('Qarzdorlik')} value={money(data.debt)} hint={t('O‘quvchilar balansi bo‘yicha')} tone="amber" />
      </div>

      {data.retentionRisks?.length > 0 && (
        <section className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5" aria-labelledby="retention-risk-title">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700"><LuCircleAlert className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <h2 id="retention-risk-title" className="text-sm font-extrabold text-amber-900">{t('O‘quvchi holatiga e’tibor kerak')}</h2>
              <p className="mt-1 text-xs leading-5 text-amber-800">{t('Davomat, uy vazifalari va qarzdorlik signallari bo‘yicha xavf ostidagi faol o‘quvchilar.')}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {data.retentionRisks.slice(0, 8).map((student) => (
                  <Link key={student.id} to="/panel/oquvchilar" className="inline-flex max-w-full flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs font-bold text-amber-900 transition hover:border-amber-400">
                    <span className="max-w-48 truncate">{student.fullName}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${student.risk === 'high' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'}`}>{t(student.risk === 'high' ? 'Yuqori xavf' : 'Kuzatish kerak')}</span>
                    <span className="text-[10px] font-semibold text-amber-800">{student.reasons.map((reason) => t(reason === 'davomat' ? 'Davomat' : reason === 'homework' ? 'Uy vazifasi' : 'Qarzdorlik')).join(', ')}</span>
                  </Link>
                ))}
                {data.retentionRisks.length > 8 && <span className="self-center text-xs font-semibold text-amber-800">{t('yana')} {data.retentionRisks.length - 8}</span>}
              </div>
            </div>
          </div>
        </section>
      )}

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.3fr_.7fr]">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">{t('Tushum dinamikasi')}</h2>
              <p className="mt-0.5 text-xs text-slate-400">{t('Qabul qilingan o‘quvchi to‘lovlari, 6 oy')}</p>
            </div>
            <Link to="/panel/hisobotlar" className="flex items-center gap-1 text-xs font-bold text-electric">{t('Hisobot')} <LuArrowRight className="h-3 w-3" /></Link>
          </div>
          <div className="mt-6 flex h-52 items-end gap-2 sm:gap-4">
            {data.revenueSeries.map((item) => (
              <div key={item.key} className="group flex flex-1 flex-col items-center justify-end gap-2" style={{ height: '100%' }}>
                <span className="text-[9px] font-bold text-slate-400 opacity-0 transition group-hover:opacity-100">{compact(item.total)}</span>
                <div className="w-full rounded-t-lg bg-gradient-to-t from-electric to-sky transition group-hover:from-blue-700" style={{ height: `${Math.max(4, (item.total / maxRevenue) * 100)}%` }} />
                <span className="text-[10px] font-bold text-slate-400">{item.month}</span>
              </div>
            ))}
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[9px] font-bold uppercase text-slate-400">{t('Faol lidlar')}</p>
              <p className="mt-1 text-lg font-extrabold text-slate-900">{data.activeLeads}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[9px] font-bold uppercase text-slate-400">{t('Konversiya')}</p>
              <p className="mt-1 text-lg font-extrabold text-slate-900">{data.conversion}%</p>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="card p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-slate-900">{t('Tezkor havolalar')}</h2>
              <LuSparkles className="h-4 w-4 text-slate-300" />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {[
                { to: '/panel/lidlar', icon: LuTarget, label: t('Yangi lid') },
                { to: '/panel/moliya', icon: LuWallet, label: t('To‘lov qabul') },
                { to: '/panel/guruhlar', icon: LuCalendarCheck, label: t('Guruh yaratish') },
                { to: '/panel/hisobotlar', icon: LuChartNoAxesCombined, label: t('Hisobotlar') }
              ].map((item) => (
                <Link key={item.to} to={item.to} className="rounded-xl border border-slate-200 bg-slate-50 p-3 transition hover:border-electric/30 hover:bg-white">
                  <item.icon className="h-4 w-4 text-electric" />
                  <p className="mt-2 text-[11px] font-bold text-slate-700">{item.label}</p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">{t('Yangi o‘quvchilar')}</h2>
              <p className="mt-0.5 text-xs text-slate-400">{t('Eng so‘nggi qo‘shilganlar')}</p>
            </div>
            <Link to="/panel/oquvchilar" className="text-xs font-bold text-electric">{t('Barchasi')}</Link>
          </div>
          {data.recentStudents.length === 0 ? (
            <EmptyState icon={LuUsers} title={t('Hali o‘quvchi yo‘q')} description={t('Birinchi o‘quvchini qo‘shib, guruhga biriktiring.')} action={<Link to="/panel/oquvchilar" className="btn-primary"><LuPlus className="h-4 w-4" />{t('O‘quvchi qo‘shish')}</Link>} />
          ) : (
            <div className="mt-3 space-y-2">
              {data.recentStudents.map((student) => (
                <div key={student.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-electric to-sky text-[10px] font-extrabold text-white">{initials(student.fullName)}</span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-800">{student.fullName}</p>
                      <p className="mt-0.5 text-[10px] text-slate-400">{student.groupName} · {dateUz(student.joinedAt)}</p>
                    </div>
                  </div>
                  <span className={`badge shrink-0 ${STUDENT_STATUSES.find((s) => s.value === student.status)?.color || 'bg-slate-100 text-slate-600'}`}>
                    {STUDENT_STATUSES.find((s) => s.value === student.status)?.label || student.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">{t('Guruhlar')}</h2>
              <p className="mt-0.5 text-xs text-slate-400">{t('O‘quvchilar bilan bandlik')}</p>
            </div>
            <Link to="/panel/guruhlar" className="text-xs font-bold text-electric">{t('Barchasi')}</Link>
          </div>
          {data.groupsSummary.length === 0 ? (
            <EmptyState icon={LuCalendarCheck} title={t('Guruh yaratilmagan')} description={t('Guruh yaratib, o‘quvchilarni biriktiring.')} action={<Link to="/panel/guruhlar" className="btn-primary"><LuPlus className="h-4 w-4" />{t('Guruh yaratish')}</Link>} />
          ) : (
            <div className="mt-3 space-y-2">
              {data.groupsSummary.map((group) => {
                const percent = group.capacity ? Math.min(100, Math.round((group.studentCount / group.capacity) * 100)) : 0
                return (
                  <div key={group.id} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-800">{group.name}</p>
                      <span className="text-[10px] font-bold text-slate-400">{group.studentCount}/{group.capacity}</span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
                      <div className={`h-full rounded-full ${percent >= 90 ? 'bg-amber-500' : 'bg-electric'}`} style={{ width: `${percent}%` }} />
                    </div>
                    <p className="mt-1.5 text-[10px] text-slate-400">{group.course} · {group.time || t('Vaqt kiritilmagan')}</p>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white/70 p-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2 text-xs text-slate-500"><LuCreditCard className="h-4 w-4 text-electric" />{t('Obuna')}: <span className="font-bold text-slate-800">{subscription?.frozen ? t('Obuna muzlatilgan') : subscription?.active ? `${t('faol')}, ${subscription.daysLeft} ${t('kun')}` : t('tugagan')}</span> · {money(subscription?.billingAmount ?? subscription?.monthlyFee)} / {subscription?.billingPeriod === 'yearly' ? t('yil') : t('oy')}</div>
        <Link to="/tolov" className="text-xs font-bold text-electric hover:text-blue-700">{t('To‘lov va tarix')} <LuArrowRight className="inline h-3 w-3" /></Link>
      </div>
    </div>
  )
}
