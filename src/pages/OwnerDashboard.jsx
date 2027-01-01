import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { api } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { money, dateTimeUz, dateUz } from '../lib/format.js'
import { PageHeader, StatCard, PageLoader, ErrorState, EmptyState } from '../components/ui.jsx'
import { useLanguage } from '../lib/language.jsx'
import {
  LuBuilding2, LuUsers, LuCreditCard, LuWallet, LuPlus, LuArrowRight, LuCircleAlert,
  LuMessagesSquare, LuChartNoAxesCombined, LuClock3, LuCheckCheck, LuSettings, LuActivity
} from 'react-icons/lu'

export default function OwnerDashboard() {
  const { t } = useLanguage()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const overviewRes = await api('/owner/overview')
      setData(overviewRes.overview)
    } catch (err) {
      setError(handleError(err, false))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  if (loading) return <PageLoader label={t('Platforma ko‘rsatkichlari yuklanmoqda...')} />
  if (error) return <ErrorState message={error} onRetry={load} />

  return (
    <div className="min-w-0 w-full">
      <PageHeader
        eyebrow="Platforma egasi"
        title="Boshqaruv paneli"
        description="Markazlar, obunalar va to‘lovlar bo‘yicha umumiy holat."
        action={
          <div className="flex flex-wrap gap-2">
            <Link to="/owner/markazlar?create=1" className="btn-primary"><LuPlus className="h-4 w-4" />{t('Markaz qo‘shish')}</Link>
            <Link to="/owner/tolovlar" className="btn-light"><LuCreditCard className="h-4 w-4" />{t('To‘lovlar')}</Link>
          </div>
        }
      />

      <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard variant="workspace" icon={LuBuilding2} label="Jami markazlar" value={data.companies} hint={`${data.activeSubscriptions} ${t('ta faol obuna')} · ${t('Muzlatilgan:')} ${data.frozenSubscriptions}`} />
        <StatCard variant="workspace" icon={LuUsers} label="Foydalanuvchilar" value={data.totalUsers} hint={`${data.totalStudents} ${t('ta o‘quvchi')}`} tone="green" />
        <StatCard variant="workspace" icon={LuClock3} label="Kutilayotgan to‘lov" value={data.pendingPayments} hint="Egasi tasdiqlashi kerak" tone="amber" />
        <StatCard variant="workspace" icon={LuWallet} label="Oylik tasdiqlangan" value={money(data.monthlyRevenue)} hint="Joriy oy bo‘yicha" tone="slate" />
      </div>

      {data.newMessages > 0 && (
        <Link to="/owner/xabarlar" className="mt-4 flex items-center justify-between gap-4 rounded-2xl border border-sky-200 bg-gradient-to-r from-blue-50 to-white p-4 transition hover:border-electric/40">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-electric/10 text-electric"><LuMessagesSquare className="h-5 w-5" /></span>
            <div>
              <p className="text-sm font-extrabold text-slate-900">{data.newMessages} {t('ta yangi bog‘lanish so‘rovi')}</p>
              <p className="mt-0.5 text-xs text-slate-500">{t('Landing sahifadagi forma orqali kelgan xabarlar')}</p>
            </div>
          </div>
          <LuArrowRight className="h-4 w-4 text-electric" />
        </Link>
      )}

      <div className="mt-4 grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,.75fr)]">
        <div className="card min-w-0 p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">{t('Faol markazlar')}</h2>
              <p className="mt-0.5 text-xs text-slate-400">{t('Obuna holati va asosiy ko‘rsatkichlar')}</p>
            </div>
            <Link to="/owner/markazlar" className="text-xs font-bold text-electric hover:text-blue-700">{t('Barchasi')}</Link>
          </div>
          <div className="mt-4 min-w-0">
            {data.recentCompanies.length === 0
              ? <EmptyState icon={LuBuilding2} title="Hali markaz qo‘shilmagan" description="Birinchi o‘quv markazini yarating va rahbar hisobini oching." action={<Link to="/owner/markazlar?create=1" className="btn-primary"><LuPlus className="h-4 w-4" />{t('Markaz qo‘shish')}</Link>} />
              : <>
                <div className="space-y-2 sm:hidden">
                  {data.recentCompanies.map((company) => (
                    <div key={company.id} className="min-w-0 rounded-xl border border-slate-100 bg-slate-50 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="break-words text-xs font-extrabold text-slate-800">{company.name}</p>
                          <p className="text-[10px] text-slate-400">{company.label}</p>
                        </div>
                        <span className={`badge shrink-0 ${company.subscription.frozen ? 'bg-amber-100 text-amber-800' : company.subscription.active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                          {t(company.subscription.frozen ? 'Obuna muzlatilgan' : company.subscription.active ? 'Faol' : 'Tugagan')}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-slate-500">
                        <span className="min-w-0 break-words">{company.boss?.fullName || '—'}</span>
                        <span className="shrink-0">{company.studentCount} {t('O‘quvchi')}</span>
                      </div>
                      <Link to={`/owner/markazlar/${company.id}`} className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-electric">
                        {t('Batafsil')} <LuArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                  ))}
                </div>
                <div className="hidden min-w-0 max-w-full overflow-x-auto overscroll-x-contain sm:block">
                  <table className="w-full min-w-[600px] text-left">
                    <thead>
                      <tr className="border-b border-slate-100 text-[10px] font-extrabold uppercase tracking-wide text-slate-400">
                        <th className="pb-3">{t('Markaz')}</th>
                        <th className="pb-3">{t('Rahbar')}</th>
                        <th className="pb-3">{t('O‘quvchi')}</th>
                        <th className="pb-3">{t('Obuna')}</th>
                        <th className="pb-3 text-right">{t('Amal')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.recentCompanies.map((company) => (
                        <tr key={company.id} className="group">
                          <td className="py-3.5">
                            <div className="flex items-center gap-2.5">
                              <span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-50 text-electric"><LuBuilding2 className="h-4 w-4" /></span>
                              <div>
                                <p className="text-xs font-extrabold text-slate-800">{company.name}</p>
                                <p className="text-[10px] text-slate-400">{company.label}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 text-xs text-slate-600">{company.boss?.fullName || '—'}</td>
                          <td className="py-3.5 text-xs font-bold text-slate-700">{company.studentCount}</td>
                          <td className="py-3.5">
                            <span className={`badge ${company.subscription.frozen ? 'bg-amber-100 text-amber-800' : company.subscription.active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                              {t(company.subscription.frozen ? 'Obuna muzlatilgan' : company.subscription.active ? 'Faol' : 'Tugagan')}
                            </span>
                          </td>
                          <td className="py-3.5 text-right">
                            <Link to={`/owner/markazlar/${company.id}`} className="inline-flex items-center gap-1 text-[11px] font-bold text-electric hover:text-blue-700">{t('Batafsil')} <LuArrowRight className="h-3 w-3" /></Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>}
          </div>
        </div>

        <div className="min-w-0 space-y-4">
          <div className="card min-w-0 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-slate-900">{t('To‘lovlar navbati')}</h2>
              <Link to="/owner/tolovlar" className="text-xs font-bold text-electric">{t('Ko‘rish')}</Link>
            </div>
            <div className="mt-3 space-y-2">
              {data.recentPayments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center">
                  <LuCheckCheck className="mx-auto h-6 w-6 text-emerald-400" />
                  <p className="mt-2 text-xs font-bold text-slate-600">{t('Kutilayotgan to‘lov yo‘q')}</p>
                  <p className="mt-1 text-[10px] text-slate-400">{t('Barcha cheklar ko‘rib chiqilgan.')}</p>
                </div>
              ) : data.recentPayments.map((payment) => (
                <div key={payment.id} className="rounded-xl border border-amber-100 bg-amber-50/60 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-extrabold text-slate-800">{payment.companyName}</p>
                    <span className="text-[11px] font-extrabold text-amber-700">{money(payment.amount)}</span>
                  </div>
                  <p className="mt-1 text-[10px] text-slate-400">{dateTimeUz(payment.submittedAt)}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="card min-w-0 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-slate-900">{t('Tezkor amallar')}</h2>
              <LuActivity className="h-4 w-4 text-slate-300" />
            </div>
            <div className="mt-3 grid min-w-0 grid-cols-2 gap-2">
              <Link to="/owner/sozlamalar" className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3 transition hover:border-electric/30 hover:bg-white">
                <LuSettings className="h-4 w-4 text-electric" />
                <p className="mt-2 break-words text-[11px] font-bold text-slate-700">{t('Sayt sozlamalari')}</p>
              </Link>
              <Link to="/owner/hisobot" className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3 transition hover:border-electric/30 hover:bg-white">
                <LuChartNoAxesCombined className="h-4 w-4 text-electric" />
                <p className="mt-2 break-words text-[11px] font-bold text-slate-700">{t('Moliyaviy hisobot')}</p>
              </Link>
              <Link to="/owner/tolovlar" className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3 transition hover:border-electric/30 hover:bg-white">
                <LuCreditCard className="h-4 w-4 text-electric" />
                <p className="mt-2 break-words text-[11px] font-bold text-slate-700">{t('Cheklarni tekshirish')}</p>
              </Link>
              <Link to="/owner/markazlar?create=1" className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3 transition hover:border-electric/30 hover:bg-white">
                <LuPlus className="h-4 w-4 text-electric" />
                <p className="mt-2 break-words text-[11px] font-bold text-slate-700">{t('Yangi markaz')}</p>
              </Link>
            </div>
          </div>
        </div>
      </div>

    </div>
  )
}
