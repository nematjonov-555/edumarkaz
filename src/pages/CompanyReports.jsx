import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { useLanguage } from '../lib/language.jsx'
import { api, apiBlob } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { money, compact, LEAD_STATUSES, STUDENT_STATUSES, todayInput } from '../lib/format.js'
import { PageHeader, PageLoader, ErrorState, EmptyState } from '../components/ui.jsx'
import {
  LuChartNoAxesCombined, LuTrendingUp, LuUsers, LuCalendarCheck, LuTarget,
  LuWallet, LuDownload, LuRefreshCcw, LuCircleAlert, LuPrinter
} from 'react-icons/lu'

function LeadPerformance({ title, items = [], t }) {
  return (
    <section className="card p-4">
      <h2 className="text-sm font-extrabold text-slate-800">{t(title)}</h2>
      {items.length ? (
        <div className="mt-3 divide-y divide-slate-100">
          {items.slice(0, 8).map((item) => (
            <div key={item.key} className="flex items-center justify-between gap-3 py-2.5 first:pt-0">
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-700">{t(item.label)}</p>
                <p className="mt-0.5 text-[10px] text-slate-400">{item.converted}/{item.total} {t('o‘quvchiga yozildi')}</p>
              </div>
              <span className="shrink-0 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-extrabold text-electric">{item.conversion}%</span>
            </div>
          ))}
        </div>
      ) : <p className="mt-3 text-xs text-slate-400">{t('Tahlil uchun lidlar yetarli emas.')}</p>}
    </section>
  )
}

export default function CompanyReports() {
  const { t } = useLanguage()
  const [reports, setReports] = useState(null)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')
  const [studentId, setStudentId] = useState('')
  const [reportMonth, setReportMonth] = useState(todayInput().slice(0, 7))
  const [studentReport, setStudentReport] = useState(null)
  const [studentReportLoading, setStudentReportLoading] = useState(false)
  const [studentReportError, setStudentReportError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api('/company/reports')
      setReports(data.reports)
      setStudentId((current) =>
        data.reports.studentOptions?.some((student) => student.id === current)
          ? current
          : data.reports.studentOptions?.[0]?.id || ''
      )
    } catch (err) {
      setError(handleError(err, false))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  useEffect(() => {
    if (!studentId || !reportMonth) {
      setStudentReport(null)
      return
    }
    let active = true
    setStudentReport(null)
    setStudentReportLoading(true)
    setStudentReportError('')
    api(`/company/reports/student-progress?studentId=${encodeURIComponent(studentId)}&month=${encodeURIComponent(reportMonth)}`)
      .then(({ report }) => {
        if (active) setStudentReport(report)
      })
      .catch((requestError) => {
        if (!active) return
        setStudentReport(null)
        setStudentReportError(handleError(requestError, false))
      })
      .finally(() => {
        if (active) setStudentReportLoading(false)
      })
    return () => { active = false }
  }, [studentId, reportMonth])

  const maxRevenue = Math.max(1, ...(reports?.revenueSeries || []).map((item) => item.total))
  const maxFunnel = Math.max(1, ...(reports?.leadFunnel || []).map((item) => item.count))

  const totalLeads = useMemo(() => (reports?.leadFunnel || []).reduce((sum, item) => sum + item.count, 0), [reports])

  const exportData = async () => {
    setExporting(true)
    try {
      const blob = await apiBlob(`/company/reports/export?language=${encodeURIComponent(document.documentElement.lang || 'uz')}`)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `edumarkaz-export-${todayInput()}.xlsx`
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast.success(t('Ma’lumotlar eksport qilindi.'))
    } catch (err) {
      toast.error(handleError(err, false))
    } finally {
      setExporting(false)
    }
  }

  const exportReport = () => {
    if (!reports) return
    const rows = [
      ['Ko‘rsatkich', 'Qiymat'].map(t),
      [t('Jami tushum'), reports.totalRevenue],
      [t('Joriy oy tushumi'), reports.currentMonthRevenue],
      [t('Qarzdorlik'), reports.debt],
      [t('O‘quvchilar'), reports.students],
      [t('Guruhlar'), reports.groups.length],
      [t('Konversiya (%)'), reports.conversion],
      [],
      ['Guruh', 'O‘quvchilar', 'Sig‘im', 'Oylik to‘lov'].map(t),
      ...reports.groups.map((g) => [g.name, g.studentCount, g.capacity, g.monthlyFee])
    ]
    const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `markaz-hisobot-${todayInput()}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  if (loading) return <PageLoader label="Hisobot tayyorlanmoqda..." />
  if (error) return <ErrorState message={error} onRetry={load} />
  if (!reports) return null

  return (
    <div>
      <PageHeader
        eyebrow="Tahlil"
        title="Markaz hisobotlari"
        description={t('Tushum, lid manbalari va kampaniyalari, o‘quvchi rivoji va guruhlar samaradorligi.')}
        action={
          <div className="flex gap-2">
            <button type="button" onClick={load} className="btn-light"><LuRefreshCcw className="h-4 w-4" />{t('Yangilash')}</button>
            <button type="button" onClick={exportReport} className="btn-light"><LuDownload className="h-4 w-4" />{t('CSV yuklash')}</button>
            <button type="button" onClick={exportData} disabled={exporting} className="btn-primary"><LuDownload className="h-4 w-4" />{t(exporting ? 'Eksport qilinmoqda...' : 'Ma’lumotlarni eksport qilish')}</button>
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {[
          { label: t('Joriy oy tushumi'), value: money(reports.currentMonthRevenue), icon: LuWallet, tone: 'bg-emerald-50 text-emerald-600' },
          { label: t('Umumiy tushum'), value: money(reports.totalRevenue), icon: LuTrendingUp, tone: 'bg-blue-50 text-electric' },
          { label: t('Qarzdorlik'), value: money(reports.debt), icon: LuCircleAlert, tone: 'bg-red-50 text-red-600' }
        ].map((item) => (
          <div key={item.label} className="card flex items-center justify-between p-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{item.label}</p>
              <p className="mt-1 text-lg font-extrabold text-slate-900">{item.value}</p>
            </div>
            <span className={`grid h-10 w-10 place-items-center rounded-xl ${item.tone}`}><item.icon className="h-5 w-5" /></span>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.35fr_.65fr]">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">{t('Oylik tushum')}</h2>
              <p className="mt-0.5 text-xs text-slate-400">{t('Oxirgi 6 oy, qabul qilingan to‘lovlar')}</p>
            </div>
            <span className="badge bg-blue-50 text-electric"><LuChartNoAxesCombined className="h-3 w-3" />6 {t('oy')}</span>
          </div>
          <div className="mt-6 flex h-56 items-end gap-2 sm:gap-4">
            {reports.revenueSeries.map((item) => (
              <div key={item.key} className="group flex flex-1 flex-col items-center justify-end gap-2" style={{ height: '100%' }}>
                <span className="text-[9px] font-bold text-slate-400 opacity-0 transition group-hover:opacity-100">{compact(item.total)}</span>
                <div className="w-full rounded-t-lg bg-gradient-to-t from-electric to-sky transition group-hover:from-blue-700" style={{ height: `${Math.max(4, (item.total / maxRevenue) * 100)}%` }} />
                <span className="text-[10px] font-bold text-slate-400">{item.month}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <h2 className="text-base font-extrabold text-slate-900">{t('Lidlar konversiyasi')}</h2>
          <p className="mt-0.5 text-xs text-slate-400">{t('Jami')} {totalLeads} {t('ta lid')}</p>
          <div className="mt-4 space-y-3">
            {reports.leadFunnel.map((item) => {
              const meta = LEAD_STATUSES.find((s) => s.value === item.status)
              return (
                <div key={item.status}>
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                    <span>{t(meta?.label || item.status)}</span>
                    <span className="font-extrabold text-slate-800">{item.count}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${item.status === 'yozildi' ? 'bg-emerald-500' : item.status === "yo'qotilgan" ? 'bg-red-400' : 'bg-electric'}`} style={{ width: `${(item.count / maxFunnel) * 100}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
          <div className="mt-5 flex items-center justify-between rounded-xl bg-blue-50 p-3">
            <span className="flex items-center gap-2 text-[11px] font-bold text-blue-700"><LuTarget className="h-4 w-4" />{t('Konversiya')}</span>
            <span className="text-lg font-extrabold text-electric">{reports.conversion}%</span>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <LeadPerformance title="Lidlar manba bo‘yicha" items={reports.leadSourcePerformance} t={t} />
        <LeadPerformance title="Reklama kampaniyalari" items={reports.leadCampaignPerformance} t={t} />
        <LeadPerformance title="Mas’ullar samaradorligi" items={reports.leadManagerPerformance} t={t} />
      </div>

      <section id="student-progress-report" className="card mt-4 p-5">
        <style>{`@media print { body * { visibility: hidden !important; } #student-progress-report, #student-progress-report * { visibility: visible !important; } #student-progress-report { position: absolute; inset: 0; width: 100%; box-shadow: none; } .progress-report-controls { display: none !important; } }`}</style>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">{t('O‘quvchi rivojlanish hisoboti')}</h2>
            <p className="mt-1 text-xs text-slate-500">{t('Davomat, baholar va uy vazifalari bo‘yicha ota-onaga beriladigan oylik hisobot.')}</p>
          </div>
          <button type="button" onClick={() => window.print()} disabled={!studentReport} className="btn-light progress-report-controls"><LuPrinter className="h-4 w-4" />{t('Hisobotni chop etish')}</button>
        </div>
        <div className="progress-report-controls mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="label">{t('O‘quvchi')}</span>
            <select className="input" value={studentId} onChange={(event) => setStudentId(event.target.value)} disabled={!reports.studentOptions?.length}>
              {(reports.studentOptions || []).map((student) => <option key={student.id} value={student.id}>{student.fullName}{student.groupName ? ` · ${student.groupName}` : ''}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="label">{t('Hisobot oyi')}</span>
            <input className="input" type="month" value={reportMonth} onChange={(event) => setReportMonth(event.target.value)} />
          </label>
        </div>
        {studentReportLoading ? (
          <p className="mt-4 text-xs font-semibold text-slate-500">{t('Hisobot tayyorlanmoqda...')}</p>
        ) : studentReportError ? (
          <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">{studentReportError}</p>
        ) : studentReport ? (
          <>
            <div className="mt-4 border-b border-slate-200 pb-3">
              <p className="text-lg font-extrabold text-slate-900">{studentReport.student.fullName}</p>
              <p className="text-xs text-slate-500">{studentReport.student.groupName} · {studentReport.month}</p>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-3"><p className="text-[11px] text-slate-500">{t('Davomat')}</p><p className="mt-1 text-lg font-extrabold text-slate-900">{studentReport.attendance.rate === null ? '—' : `${studentReport.attendance.rate}%`}</p><p className="text-[10px] text-slate-500">{studentReport.attendance.attended}/{studentReport.attendance.total} {t('dars')}</p></div>
              <div className="rounded-xl bg-slate-50 p-3"><p className="text-[11px] text-slate-500">{t('O‘rtacha baho')}</p><p className="mt-1 text-lg font-extrabold text-slate-900">{studentReport.grades.average === null ? '—' : `${studentReport.grades.average}/10`}</p><p className="text-[10px] text-slate-500">{studentReport.grades.change === null ? t('Taqqoslash uchun oldingi oy ma’lumoti yo‘q.') : `${studentReport.grades.change > 0 ? '+' : ''}${studentReport.grades.change} ${t('oldingi oyga nisbatan')}`}</p></div>
              <div className="rounded-xl bg-slate-50 p-3"><p className="text-[11px] text-slate-500">{t('Uy vazifalari')}</p><p className="mt-1 text-lg font-extrabold text-slate-900">{studentReport.homework.completed}/{studentReport.homework.total}</p><p className="text-[10px] text-slate-500">{studentReport.homework.missed} {t('topshirilmagan')}</p></div>
            </div>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <div>
                <h3 className="mb-2 text-xs font-extrabold text-slate-700">{t('O‘tilgan mavzular')}</h3>
                {studentReport.topics.length ? <ul className="space-y-1">{studentReport.topics.slice(0, 8).map((topic, index) => <li key={`${topic.date}-${index}`} className="flex justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-[11px]"><span className="min-w-0 truncate font-semibold text-slate-700">{topic.title || t('Mavzu nomi kiritilmagan')}</span><span className="shrink-0 text-slate-500">{topic.date} · {t(topic.status)}</span></li>)}</ul> : <p className="text-xs text-slate-400">{t('Bu oy uchun uy vazifasi yoki mavzu ma’lumoti yo‘q.')}</p>}
              </div>
              <div>
                <h3 className="mb-2 text-xs font-extrabold text-slate-700">{t('So‘nggi baholar')}</h3>
                {studentReport.recentGrades.length ? <ul className="space-y-1">{studentReport.recentGrades.slice(0, 8).map((grade, index) => <li key={`${grade.date}-${index}`} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-[11px]"><span className="text-slate-500">{grade.date}{grade.note ? ` · ${grade.note}` : ''}</span><span className="font-extrabold text-slate-800">{grade.grade}/10</span></li>)}</ul> : <p className="text-xs text-slate-400">{t('Bu oy uchun baho kiritilmagan.')}</p>}
              </div>
            </div>
          </>
        ) : (
          <EmptyState icon={LuUsers} title={t('O‘quvchi tanlanmagan')} description={t('Hisobot yaratish uchun avval o‘quvchi qo‘shing.')} />
        )}
      </section>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.3fr_.7fr]">
        <div className="card overflow-hidden">
          <div className="border-b border-slate-100 p-5">
            <h2 className="text-base font-extrabold text-slate-900">{t('Guruhlar kesimi')}</h2>
            <p className="mt-0.5 text-xs text-slate-400">{t('Guruh sig‘imi va oylik to‘lov')}</p>
          </div>
          {reports.groups.length === 0 ? (
            <EmptyState icon={LuCalendarCheck} title="Guruhlar yo‘q" description="Hisobot uchun avval guruhlar yarating." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[500px] text-left">
                <thead className="bg-slate-50/70">
                  <tr className="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">
                    <th className="px-5 py-3">{t('Guruh')}</th>
                    <th className="px-5 py-3">{t('Bandlik')}</th>
                    <th className="px-5 py-3">{t('Oylik')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reports.groups.map((group) => {
                    const fill = group.capacity ? Math.round((group.studentCount / group.capacity) * 100) : 0
                    return (
                      <tr key={group.id} className="text-xs">
                        <td className="px-5 py-3">
                          <p className="font-bold text-slate-800">{group.name}</p>
                          <p className="mt-0.5 text-[10px] text-slate-400">{group.course}</p>
                        </td>
                        <td className="px-5 py-3">
                          <p className="font-semibold text-slate-600">{group.studentCount}/{group.capacity}</p>
                          <div className="mt-1 h-1 w-24 overflow-hidden rounded-full bg-slate-100"><div className={`h-full ${fill >= 90 ? 'bg-amber-500' : 'bg-electric'}`} style={{ width: `${Math.min(100, fill)}%` }} /></div>
                        </td>
                        <td className="px-5 py-3 font-semibold text-slate-600">{money(group.monthlyFee)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="card p-5">
            <h2 className="text-base font-extrabold text-slate-900">{t('O‘quvchilar holati')}</h2>
            <p className="mt-0.5 text-xs text-slate-400">{t('Jami')} {reports.students} {t('ta')}</p>
            <div className="mt-4 space-y-2">
              {reports.statusCounts.map((item) => {
                const meta = STUDENT_STATUSES.find((s) => s.value === item.status)
                return (
                  <div key={item.status} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                    <span className="flex items-center gap-2 text-[11px] font-semibold text-slate-600"><span className={`h-2 w-2 rounded-full ${item.status === 'faol' ? 'bg-emerald-500' : item.status === 'muzlatilgan' ? 'bg-amber-500' : 'bg-slate-400'}`} />{t(meta?.label || item.status)}</span>
                    <span className="text-sm font-extrabold text-slate-800">{item.count}</span>
                  </div>
                )
              })}
            </div>
          </div>

        </div>
      </div>
    </div>
  )
}
