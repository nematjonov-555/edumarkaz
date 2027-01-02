import { useEffect, useMemo, useState } from 'react'
import { useSelector } from 'react-redux'
import { toast } from 'sonner'
import { useLanguage } from '../lib/language.jsx'
import { api } from '../lib/api.js'
import MoneyInput from '../components/MoneyInput.jsx'
import { handleError } from '../lib/handleError.js'
import { money, dateUz, todayInput, PAYMENT_METHODS } from '../lib/format.js'
import { PageHeader, PageLoader, ErrorState, EmptyState, Modal, Field, Spinner, ButtonSelect, MonthSelector, DatePicker } from '../components/ui.jsx'
import {
  LuWallet, LuSearch, LuDownload, LuRefreshCcw, LuTrendingUp, LuUsers,
  LuCircleAlert, LuReceipt, LuBanknote, LuCreditCard, LuLandmark, LuCircleCheck, LuSend
} from 'react-icons/lu'

const emptyForm = {
  studentId: '',
  amount: '',
  method: 'naqd',
  paidAt: todayInput(),
  note: ''
}

const METHOD_ICONS = {
  naqd: LuBanknote,
  karta: LuCreditCard,
  bank: LuLandmark,
  boshqa: LuReceipt
}

export default function CompanyFinance({ monthlyOnly = false }) {
  const { t, language } = useLanguage()
  const { account } = useSelector((state) => state.auth)
  const canManage = ['boshliq', 'menejer'].includes(account?.user?.role)

  const [payments, setPayments] = useState([])
  const [students, setStudents] = useState([])
  const [monthlyGroups, setMonthlyGroups] = useState([])
  const [month, setMonth] = useState(todayInput().slice(0, 7))
  const [monthlyQuery, setMonthlyQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [method, setMethod] = useState('all')
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [remindOpen, setRemindOpen] = useState(false)
  const [reminding, setReminding] = useState(false)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api(`/company/payments?month=${encodeURIComponent(month)}`)
      setPayments(data.payments)
      setStudents(data.students || [])
      setMonthlyGroups(data.monthlyGroups || [])
    } catch (err) {
      setError(handleError(err, false))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [month])

  const monthKey = month
  const stats = useMemo(() => ({
    month: payments.filter((p) => String(p.paidAt || '').slice(0, 7) === monthKey).reduce((sum, p) => sum + Number(p.amount || 0), 0),
    total: payments.reduce((sum, p) => sum + Number(p.amount || 0), 0),
    count: payments.length
  }), [payments, monthKey])

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return payments.filter((payment) => {
      const matchMethod = method === 'all' || payment.method === method
      const matchQuery = !term || [payment.studentName, payment.groupName, payment.receiptNo, payment.note, payment.amount, payment.recordedByName]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
      return matchMethod && matchQuery
    })
  }, [payments, query, method])
  const monthlyDebtStats = useMemo(() => {
    const debtorIds = new Set()
    let total = 0
    for (const group of monthlyGroups) {
      for (const student of group.students) {
        if (student.fee > 0 && student.remaining > 0) {
          debtorIds.add(student.id)
          total += Number(student.remaining || 0)
        }
      }
    }
    return { students: debtorIds.size, total }
  }, [monthlyGroups])

  const monthlyStudents = useMemo(() => {
    const term = monthlyQuery.trim().toLowerCase()
    const studentMap = new Map()
    for (const group of monthlyGroups) {
      for (const student of group.students) {
        if (!studentMap.has(student.id)) {
          studentMap.set(student.id, { id: student.id, fullName: student.fullName, groups: [] })
        }
        studentMap.get(student.id).groups.push({ group, payment: student })
      }
    }
    return [...studentMap.values()]
      .filter((student) => !term || student.fullName.toLowerCase().includes(term))
      .sort((a, b) => a.fullName.localeCompare(b.fullName))
  }, [monthlyGroups, monthlyQuery])

  const openMonthlyPayment = (student, group) => {
    setForm({
      ...emptyForm,
      studentId: student.id,
      groupId: group.id,
      monthKey: month,
      monthlyPayment: true,
      amount: String(student.remaining),
      note: `${month} oyi uchun ${group.name}`
    })
    setOpen(true)
  }

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    if (!form.studentId) return toast.error(t('O‘quvchini tanlang.'))
    if (Number(form.amount) <= 0) return toast.error(t("To‘lov summasini kiriting."))
    setSaving(true)
    try {
      const data = await api('/company/payments', { method: 'POST', body: { ...form, amount: Number(form.amount) } })
      if (data.receipt?.receiptNo) {
        toast.success(`${data.message} Kvitansiya ${data.receipt.receiptNo} ${data.receipt.notificationStatus === 'queued' ? 'Telegram botga' : 'o‘quvchi kabinetiga'} yuborildi.`)
      } else {
        toast.success(data.message)
      }
      setOpen(false)
      await load()
    } catch (err) {
      handleError(err, false)
    } finally {
      setSaving(false)
    }
  }

  const sendDebtReminders = async () => {
    setReminding(true)
    try {
      const data = await api('/company/payments/remind-debtors', { method: 'POST', body: { month } })
      if (data.telegramStarted) toast.success(data.message)
      else toast.warning(data.message)
      setRemindOpen(false)
    } catch (err) {
      handleError(err, false)
    } finally {
      setReminding(false)
    }
  }

  const exportCsv = () => {
    const rows = [['Sana', 'O‘quvchi', 'Guruh', 'Summa', 'Usul', 'Qabul qilgan', 'Kvitansiya raqami', 'Izoh'].map(t)]
    filtered.forEach((p) => rows.push([p.paidAt, p.studentName, p.groupName, p.amount, p.method, p.recordedByName, p.receiptNo || '', p.note || '']))
    const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `tolovlar-${todayInput()}.csv`
    link.click()
    URL.revokeObjectURL(url)
    toast.success(t('CSV fayl yuklandi.'))
  }

  return (
    <div>
      <PageHeader
        title={monthlyOnly ? 'Oylik to‘lovlar' : 'To‘lovlar'}
        action={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={load} className="btn-light"><LuRefreshCcw className="h-4 w-4" />{t('Yangilash')}</button>
            {!monthlyOnly && <button type="button" onClick={exportCsv} className="btn-light"><LuDownload className="h-4 w-4" />CSV</button>}
          </div>
        }
      />

      {!monthlyOnly && <div className="card mt-1 grid grid-cols-1 divide-y divide-slate-100 overflow-hidden sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {[
          { label: t('Joriy oy tushumi'), value: money(stats.month), icon: LuTrendingUp },
          { label: t('Tranzaksiyalar'), value: stats.count, icon: LuReceipt },
          { label: t('O‘rtacha to‘lov'), value: money(stats.count ? Math.round(stats.total / stats.count) : 0), icon: LuWallet }
        ].map((item) => (
          <div key={item.label} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold text-slate-500">{item.label}</p>
              <p className="mt-1 truncate text-base font-extrabold text-slate-900">{item.value}</p>
            </div>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-700"><item.icon className="h-4 w-4" aria-hidden="true" /></span>
          </div>
        ))}
      </div>}

      {monthlyOnly && <section className="card mt-4 overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-end sm:justify-between sm:p-5">
          <div>
            <h2 className="text-sm font-bold text-slate-900">{t('Oylik to‘lov')}</h2>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <span className="label">{t('Hisob-kitob oyi')}</span>
              <MonthSelector value={month} language={language} onChange={setMonth} t={t} />
            </div>
            {canManage && (
              <button
                type="button"
                onClick={() => setRemindOpen(true)}
                disabled={monthlyDebtStats.students === 0}
                className="btn-primary px-3 py-2 text-xs disabled:opacity-50"
                title={monthlyDebtStats.students === 0 ? t('Qarzdor o‘quvchilar yo‘q') : undefined}
              >
                <LuSend className="h-4 w-4" />{t('Qarzdorlarga xabar berish')}
              </button>
            )}
          </div>
        </div>
        <div className="border-b border-slate-100 p-4">
          <div className="relative">
            <LuSearch className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input className="input pl-10" placeholder={t('O‘quvchi ism-familiyasi bo‘yicha qidirish...')} value={monthlyQuery} onChange={(event) => setMonthlyQuery(event.target.value)} />
          </div>
        </div>
        {loading ? (
          <div className="p-5 text-sm text-slate-500">{t('Oylik to‘lovlar yuklanmoqda...')}</div>
        ) : error ? (
          <div className="p-5"><ErrorState message={error} onRetry={load} /></div>
        ) : monthlyStudents.length === 0 ? (
          <div className="p-5"><EmptyState icon={LuUsers} title="O‘quvchi topilmadi" description={monthlyQuery ? 'Boshqa ism-familiya bilan qidirib ko‘ring.' : 'Tanlangan oyda oylik to‘lov biriktirilgan guruh va o‘quvchilar yo‘q.'} /></div>
        ) : (
          <div className="space-y-3 p-4 sm:p-5">
            {monthlyStudents.map((student) => {
              const isDebtor = student.groups.some(({ payment }) => payment.status === 'overdue' || (payment.remaining > 0 && payment.status !== 'not_set'))
              return (
              <section key={student.id} className={`overflow-hidden rounded-2xl border ${isDebtor ? 'border-red-200 bg-red-50/60 shadow-[0_4px_0_rgba(220,38,38,0.08)]' : 'border-slate-100 bg-white'}`}>
                <div className={`flex items-center gap-2 px-4 py-3 ${isDebtor ? 'border-b border-red-100 bg-red-100/70' : 'bg-slate-50'}`}>
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-xs font-extrabold ${isDebtor ? 'bg-white text-red-700 shadow-sm' : 'bg-white text-slate-600 shadow-sm'}`}>
                    {student.fullName.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}
                  </span>
                  <h3 className={`text-xs font-extrabold ${isDebtor ? 'text-red-800' : 'text-slate-700'}`}>{student.fullName}</h3>
                  <span className={`badge ${isDebtor ? 'border border-red-200 bg-white text-red-700' : 'bg-white text-slate-500'}`}>{student.groups.length} {t('guruh')}</span>
                </div>
                <div className="divide-y divide-slate-100">
                  {student.groups.map(({ group, payment }) => {
                    const status = {
                      paid: { label: t('To‘lov qilindi'), tone: 'bg-emerald-50 text-emerald-700' },
                      pending: { label: t('Kutilmoqda'), tone: 'bg-amber-50 text-amber-700' },
                      overdue: { label: t('Qarzdor'), tone: 'bg-red-50 text-red-700' },
                      not_set: { label: t('Summa belgilanmagan'), tone: 'bg-slate-100 text-slate-600' }
                    }[payment.status]
                    return (
                      <div
                        key={group.id}
                        role={payment.remaining > 0 && payment.fee > 0 ? 'button' : undefined}
                        tabIndex={payment.remaining > 0 && payment.fee > 0 ? 0 : undefined}
                        onClick={() => {
                          if (canManage && payment.remaining > 0 && payment.fee > 0) openMonthlyPayment(payment, group)
                        }}
                        onKeyDown={(event) => {
                          if ((event.key === 'Enter' || event.key === ' ') && canManage && payment.remaining > 0 && payment.fee > 0) {
                            event.preventDefault()
                            openMonthlyPayment(payment, group)
                          }
                        }}
                        className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center transition ${payment.remaining > 0 ? 'cursor-pointer bg-red-50/70 hover:bg-red-100/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-500' : 'hover:bg-slate-50'}`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-slate-800">{group.name}</p>
                          <p className={`mt-1 text-[10px] ${payment.remaining > 0 ? 'font-bold text-red-600' : 'text-slate-500'}`}>{t('Oylik')}: {money(payment.fee)} · {t('To‘langan')}: {money(payment.paid)} · {t('Qoldi')}: {money(payment.remaining)}</p>
                        </div>
                        <span className={`badge w-fit ${status.tone}`}>{status.label}</span>
                        {canManage && payment.remaining > 0 && payment.fee > 0 && (
                          <button type="button" onClick={(event) => { event.stopPropagation(); openMonthlyPayment(payment, group) }} className="btn-primary shrink-0 px-3 py-2 text-[11px]">
                            <LuCircleCheck className="h-4 w-4" />{t('To‘lov qabul qilish')}
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>
              </section>
              )
            })}
          </div>
        )}
      </section>}

      {!monthlyOnly && <>
      <div className="card mt-4 grid gap-2 p-3 md:grid-cols-[minmax(0,1.4fr)_minmax(170px,.8fr)_minmax(170px,.8fr)]">
        <div className="relative flex-1">
          <LuSearch className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-10" placeholder={t('O‘quvchi, guruh yoki izoh...')} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <ButtonSelect className="sm:max-w-[190px]" value={method} onChange={(event) => setMethod(event.target.value)} options={[{ value: 'all', label: 'Barcha usullar' }, ...PAYMENT_METHODS]} />
        <MonthSelector value={month} language={language} onChange={setMonth} t={t} />
      </div>

      {loading ? (
        <PageLoader label="To‘lovlar yuklanmoqda..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <div className="mt-4">
          <EmptyState icon={LuWallet} title="To‘lov topilmadi" description={payments.length ? "Filtrlarni o‘zgartirib ko‘ring." : "Oylik to‘lovlarni «Oylik to‘lov» bo‘limidan qabul qiling."} />
        </div>
      ) : (
        <div className="card mt-4 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead className="border-b border-slate-100 bg-slate-50/70">
                <tr className="text-[10px] font-bold text-slate-500">
                  <th className="px-4 py-3">{t('Sana')}</th>
                  <th className="px-4 py-3">{t('O‘quvchi')}</th>
                  <th className="px-4 py-3">{t('Guruh')}</th>
                  <th className="px-4 py-3">{t('Usul')}</th>
                  <th className="px-4 py-3">{t('Qabul qilgan')}</th>
                  <th className="px-4 py-3 text-right">{t('Summa')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((payment) => {
                  const Icon = METHOD_ICONS[payment.method] || LuReceipt
                  return (
                    <tr key={payment.id} className="text-xs transition-colors hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-500">{dateUz(payment.paidAt)}</td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-800">{payment.studentName}</p>
                        {payment.note && <p className="mt-0.5 max-w-[220px] truncate text-[10px] text-slate-400">{payment.note}</p>}
                        {payment.receiptNo && <p className="mt-0.5 font-mono text-[9px] font-bold tracking-wide text-slate-400">{payment.receiptNo}</p>}
                      </td>
                      <td className="px-4 py-3"><span className="badge bg-slate-100 text-slate-600">{payment.groupName}</span></td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600"><Icon className="h-3.5 w-3.5 text-slate-400" />{t(PAYMENT_METHODS.find((m) => m.value === payment.method)?.label || payment.method)}</span>
                      </td>
                      <td className="px-4 py-3 text-slate-500">{payment.recordedByName}</td>
                      <td className="px-4 py-3 text-right font-extrabold text-emerald-700">+{money(payment.amount)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-[11px] font-semibold text-slate-500">
            <span>{filtered.length} {t('ta yozuv')}</span>
            <span>{t('Jami')}: <strong className="text-slate-800">{money(filtered.reduce((sum, p) => sum + Number(p.amount || 0), 0))}</strong></span>
          </div>
        </div>
      )}
      </>}

      <Modal
        open={remindOpen}
        onClose={() => setRemindOpen(false)}
        title="Qarzdorlarga xabar berish"
        description="Tanlangan oy uchun har bir qarzdorga shaxsiy Telegram xabari yuboriladi."
        size="md"
        footer={
          <>
            <button type="button" className="btn-light" onClick={() => setRemindOpen(false)}>{t('Bekor qilish')}</button>
            <button type="button" onClick={sendDebtReminders} disabled={reminding || monthlyDebtStats.students === 0} className="btn-primary">
              {reminding ? <Spinner className="h-4 w-4" /> : <LuSend className="h-4 w-4" />}
              {t('Xabar yuborish')}
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="rounded-xl border border-red-100 bg-red-50 p-4 text-xs text-red-800">
            <div className="flex items-center justify-between gap-3">
              <span>{t('Hisob-kitob oyi')}</span>
              <strong>{month}</strong>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3">
              <span>{t('Qarzdor o‘quvchilar')}</span>
              <strong>{monthlyDebtStats.students}</strong>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3">
              <span>{t('Jami qarz')}</span>
              <strong>{money(monthlyDebtStats.total)}</strong>
            </div>
          </div>
          <p className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-[11px] leading-5 text-blue-800">
            <LuCircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            {t('Xabar ulangan Telegram administratori akkaunti orqali o‘quvchining shaxsiy chatiga yuboriladi. Har bir guruh uchun guruh nomi, qarzdorlik oyi, qarzdorlik yili va qarzdorlik summasi ko‘rsatiladi.')}
          </p>
        </div>
      </Modal>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={form.monthlyPayment ? 'Oylik to‘lovni qabul qilish' : 'To‘lov qabul qilish'}
        description={form.monthlyPayment ? `${month}${t(' uchun o‘quvchi to‘lovi guruh kesimida hisobga olinadi.')}` : 'To‘lov summasi o‘quvchi balansidan avtomatik ayiriladi.'}
        size="md"
        footer={
          <>
            <button type="button" className="btn-light" onClick={() => setOpen(false)}>{t('Bekor qilish')}</button>
            <button type="submit" form="payment-form" disabled={saving} className="btn-primary">
              {saving ? <Spinner className="h-4 w-4" /> : <LuCircleCheck className="h-4 w-4" />}
              {t('Qabul qilish')}
            </button>
          </>
        }
      >
        <form id="payment-form" onSubmit={submit} className="grid gap-3">
          {form.monthlyPayment ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Guruh"><input className="input" value={monthlyGroups.find((group) => group.id === form.groupId)?.name || ''} readOnly /></Field>
              <Field label="O‘quvchi"><input className="input" value={students.find((student) => student.id === form.studentId)?.fullName || ''} readOnly /></Field>
              <Field label="Hisob-kitob oyi"><input className="input" value={month} readOnly /></Field>
            </div>
          ) : (
            <Field label="O‘quvchi *">
              <ButtonSelect value={form.studentId} onChange={set('studentId')} options={[{ value: '', label: 'O‘quvchini tanlang' }, ...students.map((student) => ({ value: student.id, label: `${student.fullName} — balans: ${money(student.balance)}` }))]} />
            </Field>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Summa (so‘m) *"><MoneyInput className="input" value={form.amount} onValueChange={(value) => setForm((current) => ({ ...current, amount: value }))} required /></Field>
            <div><span className="label">{t('To‘lov sanasi')}</span><DatePicker value={form.paidAt} onChange={(value) => setForm((current) => ({ ...current, paidAt: value }))} /></div>
            <Field label="To‘lov usuli">
              <ButtonSelect value={form.method} onChange={set('method')} options={PAYMENT_METHODS} />
            </Field>
            <Field label="Izoh"><input className="input" placeholder={t('Masalan: oktyabr oyi uchun')} value={form.note} onChange={set('note')} /></Field>
          </div>
        </form>
      </Modal>
    </div>
  )
}
