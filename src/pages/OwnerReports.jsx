import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { money, compact, dateUz } from '../lib/format.js'
import { PageHeader, PageLoader, ErrorState, EmptyState } from '../components/ui.jsx'
import AuditLogCard from '../components/AuditLogCard.jsx'
import { useLanguage } from '../lib/language.jsx'
import { LuChartNoAxesCombined, LuBuilding2, LuWallet, LuUsers, LuTrendingUp, LuCircleCheck, LuClock3, LuArrowRight } from 'react-icons/lu'

function monthKey(date) {
  return new Date(date).toISOString().slice(0, 7)
}

export default function OwnerReports() {
  const { language, t } = useLanguage()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [overview, companies, payments, activity, reports] = await Promise.all([
        api('/owner/overview'),
        api('/owner/companies'),
        api('/owner/payments'),
        api('/owner/activity'),
        api('/owner/reports')
      ])
      setData({
        overview: overview.overview,
        companies: companies.companies,
        payments: payments.payments,
        activity: activity.activity,
        reports: reports.reports || []
      })
    } catch (err) {
      setError(handleError(err, false))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const series = useMemo(() => {
    if (!data) return []
    const months = []
    const now = new Date()
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1))
      const key = d.toISOString().slice(0, 7)
      const total = data.payments
        .filter((p) => p.status === 'approved' && monthKey(p.reviewedAt || p.submittedAt) === key)
        .reduce((sum, p) => sum + Number(p.amount || 0), 0)
      months.push({
        key,
        label: d.toLocaleString(language === 'ru' ? 'ru-RU' : language === 'en' ? 'en-US' : 'uz-UZ', { month: 'short' }),
        total
      })
    }
    return months
  }, [data, language])

  const max = Math.max(1, ...series.map((item) => item.total))

  if (loading) return <PageLoader label={t('Hisobot tayyorlanmoqda...')} />
  if (error) return <ErrorState message={error} onRetry={load} />
  if (!data) return null

  const totalApproved = data.payments.filter((p) => p.status === 'approved').reduce((sum, p) => sum + Number(p.amount || 0), 0)
  const active = data.companies.filter((c) => c.subscription.active).length
  const frozen = data.companies.filter((c) => c.subscription.frozen).length
  const expired = data.companies.filter((c) => !c.subscription.active && !c.subscription.frozen).length
  const activePercent = data.companies.length ? Math.round((active / data.companies.length) * 100) : 0
  const topCompanies = data.companies
    .map((company) => ({
      ...company,
      revenue: data.payments
        .filter((p) => p.companyId === company.id && p.status === 'approved')
        .reduce((sum, p) => sum + Number(p.amount || 0), 0)
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6)

  return (
    <div>
      <PageHeader eyebrow={t('Hisobot')} title={t('Platforma hisoboti')} description={t('Obunalar, tushumlar va markazlar samaradorligi bo‘yicha umumiy tahlil.')} />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {[
          { label: t('Jami tasdiqlangan tushum'), value: money(totalApproved), icon: LuWallet, tone: 'bg-emerald-50 text-emerald-600' },
          { label: t('Faol markazlar'), value: active, icon: LuCircleCheck, tone: 'bg-blue-50 text-electric' },
          { label: t('Muzlatilgan obunalar'), value: frozen, icon: LuClock3, tone: 'bg-amber-50 text-amber-600' },
          { label: t('Tugagan obunalar'), value: expired, icon: LuClock3, tone: 'bg-amber-50 text-amber-600' },
          { label: t('Jami o‘quvchilar'), value: data.overview.totalStudents, icon: LuUsers, tone: 'bg-violet-50 text-violet-600' }
        ].map((item) => (
          <div key={item.label} className="card flex items-center justify-between p-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{item.label}</p>
              <p className="mt-1.5 text-xl font-extrabold text-slate-900">{item.value}</p>
            </div>
            <span className={`grid h-10 w-10 place-items-center rounded-xl ${item.tone}`}><item.icon className="h-5 w-5" /></span>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.3fr_.7fr]">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">{t('Tushum dinamikasi')}</h2>
              <p className="mt-0.5 text-xs text-slate-400">{t('Tasdiqlangan to‘lovlar, oxirgi 6 oy')}</p>
            </div>
            <span className="badge bg-blue-50 text-electric"><LuChartNoAxesCombined className="h-3 w-3" />{t('6 oy')}</span>
          </div>
          {series.every((item) => item.total === 0) ? (
            <EmptyState icon={LuChartNoAxesCombined} title={t('Tushum ma’lumotlari yo‘q')} description={t('To‘lovlar tasdiqlangach dinamika shu yerda ko‘rinadi.')} />
          ) : (
            <>
              <div className="mt-6 flex h-56 items-end gap-2 sm:gap-4">
                {series.map((item) => (
                  <div key={item.key} className="group flex flex-1 flex-col items-center justify-end gap-2" style={{ height: '100%' }}>
                    <span className="text-[9px] font-bold text-slate-400 opacity-0 transition group-hover:opacity-100">{compact(item.total)}</span>
                    <div
                      className="w-full rounded-t-lg bg-gradient-to-t from-electric to-sky transition group-hover:from-blue-700"
                      style={{ height: `${Math.max(4, (item.total / max) * 100)}%` }}
                    />
                    <span className="text-[10px] font-bold text-slate-400">{item.label}</span>
                  </div>
                ))}
              </div>
              <p className="mt-4 rounded-xl border border-blue-100 bg-blue-50 p-3 text-[11px] text-blue-700">{t('Har bir ustun — shu oyda tasdiqlangan obuna to‘lovlari yig‘indisi.')}</p>
            </>
          )}
        </div>

        <div className="card p-5">
          <h2 className="text-base font-extrabold text-slate-900">{t('Obuna holati')}</h2>
          <p className="mt-0.5 text-xs text-slate-400">{t('Faol va tugagan markazlar nisbati')}</p>
          <div className="mt-6 flex justify-center">
            <div
              className="relative grid h-40 w-40 place-items-center rounded-full"
              style={{ background: `conic-gradient(#1d6bff ${activePercent * 3.6}deg, #e2e8f0 0deg)` }}
            >
              <div className="grid h-28 w-28 place-items-center rounded-full bg-white text-center">
                <div>
                  <p className="text-2xl font-extrabold text-slate-900">{activePercent}%</p>
                  <p className="text-[9px] font-bold uppercase text-slate-400">{t('Faol')}</p>
                </div>
              </div>
            </div>
          </div>
          <div className="mt-5 space-y-2">
            <div className="flex items-center justify-between rounded-lg bg-blue-50 px-3 py-2 text-[11px]"><span className="font-semibold text-slate-600">{t('Faol')}</span><span className="font-extrabold text-electric">{active}</span></div>
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-[11px]"><span className="font-semibold text-slate-600">{t('Tugagan')}</span><span className="font-extrabold text-slate-700">{expired}</span></div>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.1fr_.9fr]">
        <div className="card overflow-hidden">
          <div className="border-b border-slate-100 p-5">
            <h2 className="text-base font-extrabold text-slate-900">{t('Eng faol markazlar')}</h2>
            <p className="mt-0.5 text-xs text-slate-400">{t('Tasdiqlangan to‘lovlar bo‘yicha')}</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left">
              <thead className="bg-slate-50/70">
                <tr className="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">
                  <th className="px-5 py-3">{t('Markaz')}</th>
                  <th className="px-5 py-3">{t('O‘quvchi')}</th>
                  <th className="px-5 py-3">{t('Obuna')}</th>
                  <th className="px-5 py-3 text-right">{t('Tushum')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topCompanies.map((company) => (
                  <tr key={company.id} className="text-xs">
                    <td className="px-5 py-3">
                      <Link to={`/owner/markazlar/${company.id}`} className="flex items-center gap-2 font-bold text-slate-800 hover:text-electric">
                        <span className="grid h-7 w-7 place-items-center rounded-lg bg-blue-50 text-electric"><LuBuilding2 className="h-3.5 w-3.5" /></span>
                        {company.name}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-slate-500">{company.studentCount}</td>
                    <td className="px-5 py-3">
                      <span className={`badge ${company.subscription.frozen ? 'bg-amber-100 text-amber-800' : company.subscription.active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>{t(company.subscription.frozen ? 'Obuna muzlatilgan' : company.subscription.active ? 'Faol' : 'Tugagan')}</span>
                    </td>
                    <td className="px-5 py-3 text-right font-extrabold text-slate-800">{money(company.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="text-base font-extrabold text-slate-900">{t('To‘lov nazorati')}</h2>
          <p className="mt-0.5 text-xs text-slate-400">{t('Holatlar bo‘yicha umumiy ko‘rinish')}</p>
          <div className="mt-4 space-y-2">
            {[
              [t('Kutilmoqda'), data.payments.filter((p) => p.status === 'pending').length, 'bg-amber-500'],
              [t('Tasdiqlangan'), data.payments.filter((p) => p.status === 'approved').length, 'bg-emerald-500'],
              [t('Rad etilgan'), data.payments.filter((p) => p.status === 'rejected').length, 'bg-red-500']
            ].map(([label, count, color]) => (
              <div key={label} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-[11px] font-semibold text-slate-600"><span className={`h-2 w-2 rounded-full ${color}`} />{label}</span>
                  <span className="text-sm font-extrabold text-slate-800">{count}</span>
                </div>
              </div>
            ))}
          </div>
          <Link to="/owner/tolovlar" className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-600 hover:border-electric/30 hover:text-electric">
            {t('To‘lovlarni ko‘rish')} <LuArrowRight className="h-3.5 w-3.5" />
          </Link>
          <div className="mt-4 rounded-xl border border-slate-100 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{t('Oylik tasdiqlangan')}</p>
            <p className="mt-1 text-lg font-extrabold text-slate-900">{money(data.overview.monthlyRevenue)}</p>
            <p className="mt-1 text-[10px] text-slate-400">{t('Joriy oy bo‘yicha')}</p>
          </div>
        </div>
      </div>
      <div className="mt-4 card p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">{t('Kunlik va haftalik hisobotlar')}</h2>
            <p className="mt-0.5 text-xs text-slate-400">{t('Har kuni soat 20:00 da avtomatik yaratiladi va Telegram orqali rahbarga yuboriladi.')}</p>
          </div>
          <span className="badge bg-blue-50 text-electric">{t('Avtomatik')}</span>
        </div>
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          {(data.reports || []).slice(0, 6).map((report) => (
            <div key={report.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-xs font-extrabold text-slate-800">{report.title}</p>
                <span className={`badge shrink-0 ${
                  report.delivery === 'sent'
                    ? 'bg-emerald-100 text-emerald-700'
                    : report.delivery === 'failed'
                      ? 'bg-red-100 text-red-700'
                      : 'bg-amber-100 text-amber-700'
                }`}>
                  {t(report.delivery === 'sent' ? 'Yuborilgan' : report.delivery === 'failed' ? 'Xatolik' : 'Kutilmoqda')}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-line text-[11px] leading-5 text-slate-500">{report.text}</p>
            </div>
          ))}
          {!(data.reports || []).length && (
            <p className="text-xs text-slate-400">{t('Hisobotlar hali yaratilmagan. Birinchi hisobot bugun soat 20:00 da tayyorlanadi.')}</p>
          )}
        </div>
      </div>
      <div className="mt-4">
        <AuditLogCard endpoint="/owner/activity" title="Platforma audit jurnali" />
      </div>
    </div>
  )
}
