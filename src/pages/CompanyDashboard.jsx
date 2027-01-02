import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { money, compact, dateUz, STUDENT_STATUSES, initials } from '../lib/format.js'
import { StatCard, PageLoader, ErrorState, EmptyState, ButtonSelect } from '../components/ui.jsx'
import { useLanguage } from '../lib/language.jsx'
import {
  LuUsers, LuCalendarCheck, LuWallet, LuCreditCard, LuTarget, LuTrendingUp, LuArrowRight, LuPlus,
  LuClock3, LuCircleAlert, LuChartNoAxesCombined, LuSparkles
} from 'react-icons/lu'

export default function CompanyDashboard() {
  const { t, language } = useLanguage()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [revenuePeriod, setRevenuePeriod] = useState('monthly')
  const [revenuePointIndex, setRevenuePointIndex] = useState(null)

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

  const subscription = data.subscription
  const revenueSeries = data.revenueTrends?.[revenuePeriod] || []
  const locale = { uz: 'uz-UZ', ru: 'ru-RU', en: 'en-US' }[language] || 'uz-UZ'
  const revenuePoints = revenueSeries.map((item, index) => {
    const pointDate = new Date(`${revenuePeriod === 'yearly' ? `${item.key}-01` : item.key}T12:00:00.000Z`)
    const label = revenuePeriod === 'weekly'
      ? pointDate.toLocaleDateString(locale, { weekday: 'short', timeZone: 'UTC' })
      : revenuePeriod === 'yearly'
        ? pointDate.toLocaleDateString(locale, { month: 'short', timeZone: 'UTC' })
        : String(pointDate.getUTCDate())
    const fullLabel = pointDate.toLocaleDateString(locale, revenuePeriod === 'yearly'
      ? { month: 'long', year: 'numeric', timeZone: 'UTC' }
      : { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    return { ...item, index, x: 48 + (index * 656) / Math.max(1, revenueSeries.length - 1), label, fullLabel }
  })
  const revenueMax = Math.max(1, ...revenuePoints.map((point) => point.total))
  const chartTop = 12
  const chartBottom = 184
  const chartHeight = 220
  const chartPoints = revenuePoints.map((point) => ({
    ...point,
    y: chartBottom - (point.total / revenueMax) * (chartBottom - chartTop)
  }))
  const activePointIndex = revenuePointIndex === null ? chartPoints.length - 1 : revenuePointIndex
  const selectedRevenuePoint = chartPoints[activePointIndex]
  const linePath = chartPoints
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
    .join(' ')
  const areaPath = chartPoints.length
    ? `${linePath} L ${chartPoints.at(-1).x} ${chartBottom} L ${chartPoints[0].x} ${chartBottom} Z`
    : ''
  const chartTicks = Array.from({ length: 4 }, (_, index) => {
    const fraction = index / 3
    return {
      value: Math.round(revenueMax * (1 - fraction)),
      y: chartTop + fraction * (chartBottom - chartTop)
    }
  })
  const revenuePeriodOptions = [
    { value: 'weekly', label: t('Haftalik') },
    { value: 'monthly', label: t('Oylik') },
    { value: 'yearly', label: t('Yillik') }
  ]
  const monthLabelIndexes = new Set([0, 4, 9, 14, 19, 24, chartPoints.length - 1])
  const attendanceRisks = data.attendanceRisks || []
  const canShowAttendanceWatch = Boolean(data.subscription?.modules?.students && data.subscription?.modules?.attendance)

  return (
    <div>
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
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">{t('Tushum dinamikasi')}</h2>
              <p className="mt-0.5 text-xs text-slate-400">{t('Qabul qilingan o‘quvchi to‘lovlari')}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ButtonSelect
                className="w-32 shrink-0"
                value={revenuePeriod}
                onChange={(event) => {
                  setRevenuePeriod(event.target.value)
                  setRevenuePointIndex(null)
                }}
                options={revenuePeriodOptions}
                ariaLabel={`${t('Tushum davri')}: ${revenuePeriodOptions.find((option) => option.value === revenuePeriod)?.label}`}
              />
              <Link to="/panel/hisobotlar" className="flex items-center gap-1 text-xs font-bold text-electric">{t('Hisobot')} <LuArrowRight className="h-3 w-3" /></Link>
            </div>
          </div>
          {chartPoints.length > 0 ? (
            <>
              <div className="relative mt-5 h-44 sm:h-52">
                <svg
                  viewBox={`0 0 720 ${chartHeight}`}
                  preserveAspectRatio="none"
                  className="absolute inset-0 h-full w-full overflow-visible text-electric"
                  role="group"
                  aria-label={`${t('Tushum dinamikasi')}: ${revenuePeriodOptions.find((option) => option.value === revenuePeriod)?.label}`}
                >
                  <defs>
                    <linearGradient id="revenue-area-gradient" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="currentColor" stopOpacity="0.2" />
                      <stop offset="100%" stopColor="currentColor" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>
                  {chartTicks.map((tick) => (
                    <line key={tick.y} x1="48" x2="704" y1={tick.y} y2={tick.y} stroke="currentColor" strokeDasharray="3 5" strokeOpacity="0.14" vectorEffect="non-scaling-stroke" />
                  ))}
                  {areaPath && <path d={areaPath} fill="url(#revenue-area-gradient)" className="text-electric" />}
                  {linePath && <path d={linePath} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="text-electric" />}
                  {chartPoints.map((point) => (
                    <circle
                      key={point.key}
                      cx={point.x}
                      cy={point.y}
                      r={point.index === activePointIndex ? 4 : 2.5}
                      fill="white"
                      stroke="currentColor"
                      strokeWidth={point.index === activePointIndex ? 2.5 : 1.5}
                      vectorEffect="non-scaling-stroke"
                      className="cursor-pointer text-electric"
                      tabIndex={0}
                      role="img"
                      aria-label={`${point.fullLabel}: ${money(point.total)}`}
                      onMouseEnter={() => setRevenuePointIndex(point.index)}
                      onFocus={() => setRevenuePointIndex(point.index)}
                    >
                      <title>{`${point.fullLabel}: ${money(point.total)}`}</title>
                    </circle>
                  ))}
                </svg>
                {chartTicks.map((tick) => (
                  <span key={tick.y} className="absolute left-0 -translate-y-1/2 pr-1 text-[9px] font-medium text-slate-400" style={{ top: `${(tick.y / chartHeight) * 100}%` }}>
                    {compact(tick.value)}
                  </span>
                ))}
                {selectedRevenuePoint && (
                  <div className="absolute right-0 top-0 rounded-lg border border-slate-100 bg-white/95 px-2.5 py-1.5 text-right shadow-sm" aria-live="polite">
                    <p className="text-[9px] font-medium text-slate-400">{selectedRevenuePoint.fullLabel}</p>
                    <p className="text-xs font-extrabold text-slate-800">{money(selectedRevenuePoint.total)}</p>
                  </div>
                )}
              </div>
              <div className="relative ml-[6.67%] mr-[2.22%] mt-1 h-4">
                {chartPoints
                  .filter((point) => revenuePeriod !== 'monthly' || monthLabelIndexes.has(point.index))
                  .map((point) => (
                    <span key={point.key} className="absolute -translate-x-1/2 whitespace-nowrap text-[9px] font-semibold text-slate-400" style={{ left: `${((point.x - 48) / 656) * 100}%` }}>
                      {point.label}
                    </span>
                  ))}
              </div>
            </>
          ) : (
            <div className="mt-5 flex h-44 items-center justify-center text-sm text-slate-400">{t('Daromad ma’lumotlari mavjud emas')}</div>
          )}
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
          {canShowAttendanceWatch && (
            <section className={`rounded-2xl border p-5 ${attendanceRisks.length ? 'border-amber-200 bg-amber-50/80' : 'border-emerald-100 bg-emerald-50/70'}`}>
              <div className="flex items-start gap-3">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${attendanceRisks.length ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                  {attendanceRisks.length ? <LuCircleAlert className="h-5 w-5" aria-hidden="true" /> : <LuCalendarCheck className="h-5 w-5" aria-hidden="true" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className={`text-sm font-extrabold ${attendanceRisks.length ? 'text-amber-950' : 'text-emerald-950'}`}>{t('Davomat kuzatuvi')}</h2>
                    <span className={`rounded-full px-2 py-1 text-[10px] font-extrabold ${attendanceRisks.length ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                      {attendanceRisks.length}
                    </span>
                  </div>
                  <p className={`mt-1 text-[11px] leading-5 ${attendanceRisks.length ? 'text-amber-800' : 'text-emerald-800'}`}>
                    {attendanceRisks.length
                      ? t('Oxirgi 14 kunda 3 yoki undan ko‘p dars qoldirgan o‘quvchilar.')
                      : t('Oxirgi 14 kunda ketma-ket ko‘p dars qoldirgan o‘quvchi aniqlanmadi.')}
                  </p>
                  {attendanceRisks.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {attendanceRisks.slice(0, 3).map((student) => (
                        <Link
                          key={student.id}
                          to="/panel/oquvchilar"
                          className="flex items-center justify-between gap-3 rounded-xl border border-amber-100 bg-white/80 px-3 py-2 text-[11px] font-bold text-amber-950 transition hover:border-amber-300"
                        >
                          <span className="min-w-0 truncate">{student.fullName}</span>
                          <span className="shrink-0 rounded-full bg-amber-100 px-2 py-1 text-[10px]">{student.absenceCount} {t('marta')}</span>
                        </Link>
                      ))}
                    </div>
                  )}
                  <Link
                    to="/panel/davomat"
                    className={`mt-3 inline-flex items-center gap-1 text-[11px] font-extrabold ${attendanceRisks.length ? 'text-amber-900' : 'text-emerald-900'}`}
                  >
                    {t('Davomatni ko‘rish')} <LuArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </section>
          )}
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
