import { useEffect, useMemo, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { useLanguage } from '../lib/language.jsx'
import { api, previewReceipt } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { money, dateUz, dateTimeUz, BILLING_STATUS } from '../lib/format.js'
import { PageHeader, PageLoader, ErrorState, Spinner, StatusBadge, CopyButton, EmptyState } from '../components/ui.jsx'
import { refreshMe } from '../store/authSlice.js'
import {
  LuCreditCard, LuUpload, LuShieldCheck, LuClock3, LuCircleCheck, LuCircleX, LuFileText,
  LuRefreshCcw, LuExternalLink, LuWallet, LuCalendarCheck, LuBadgeCheck, LuX, LuImage
} from 'react-icons/lu'

export default function BillingPage() {
  const { t } = useLanguage()
  const { account } = useSelector((state) => state.auth)
  const dispatch = useDispatch()
  const canSubmit = ['boshliq', 'menejer'].includes(account?.user?.role)

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState('')
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [checking, setChecking] = useState(false)
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [receiptUploadOpen, setReceiptUploadOpen] = useState(false)
  const [selectedPlanId, setSelectedPlanId] = useState('')
  const [selectedPeriod, setSelectedPeriod] = useState('monthly')
  const fileRef = useRef(null)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const result = await api('/billing')
      setData(result)
      const resultPlans = result.plans || []
      const initialPlan = resultPlans.find((plan) => plan.id === result.currentPlanId) || resultPlans[0] || null
      setSelectedPlanId((current) => resultPlans.some((plan) => plan.id === current) ? current : initialPlan?.id || '')
      setSelectedPeriod((current) => ['monthly', 'yearly'].includes(current) ? current : result.subscription?.billingPeriod || 'monthly')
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
    if (!file) {
      setPreview('')
      return undefined
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const plans = data?.plans || []
  const selectedPlan = plans.find((plan) => plan.id === selectedPlanId) || plans[0] || null
  const selectedAmount = selectedPlan
    ? Number(selectedPeriod === 'yearly' ? selectedPlan.yearlyPrice : selectedPlan.monthlyPrice) || 0
    : Number(data?.amountDue || 0)
  const selectedPeriodLabel = selectedPeriod === 'yearly' ? t('yillik') : t('oylik')

  const chooseFile = (event) => {
    const selected = event.target.files?.[0]
    if (!selected) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(selected.type)) {
      toast.error(t('Faqat JPG, PNG yoki WEBP rasm yuklang.'))
      event.target.value = ''
      return
    }
    if (selected.size > 5 * 1024 * 1024) {
      toast.error(t('Fayl hajmi 5 MB dan oshmasligi kerak.'))
      event.target.value = ''
      return
    }
    setFile(selected)
  }

  const clearFile = () => {
    setFile(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!file) return toast.error(t('To‘lov chekini yuklang.'))
    if (plans.length && !selectedPlan) return toast.error(t('Tarifni tanlang.'))
    setSubmitting(true)
    try {
      const formData = new FormData()
      formData.append('receipt', file)
      formData.append('note', note)
      formData.append('planId', selectedPlan?.id || '')
      formData.append('billingPeriod', selectedPeriod)
      const result = await api('/billing/submit', { method: 'POST', body: formData, isForm: true })
      toast.success(result.message)
      setFile(null)
      setNote('')
      setReceiptUploadOpen(false)
      if (fileRef.current) fileRef.current.value = ''
      await load()
    } catch (err) {
      handleError(err, false)
    } finally {
      setSubmitting(false)
    }
  }

  const checkStatus = async () => {
    setChecking(true)
    try {
      const result = await api('/billing/check')
      toast.info(result.message)
      if (result.subscription.active) await dispatch(refreshMe())
      await load()
    } catch (err) {
      handleError(err, false)
    } finally {
      setChecking(false)
    }
  }

  const openReceipt = async (id) => {
    try {
      await previewReceipt(`/billing/receipts/${id}`)
    } catch (err) {
      handleError(err, false)
    }
  }

  const pending = useMemo(() => data?.payments.find((p) => p.status === 'pending'), [data])

  if (loading) return <PageLoader label={t('Obuna ma’lumotlari yuklanmoqda...')} />
  if (error) return <ErrorState message={error} onRetry={load} />
  if (!data) return null

  const sub = data.subscription
  const latest = data.latestPayment

  return (
    <div>
      <PageHeader
        eyebrow={t('Obuna')}
        title={t('Obuna va to‘lov')}
        description={t('Tarifni tanlang, karta orqali to‘lang va chekni yuboring. Egasi tasdiqlagach obuna avtomatik uzayadi.')}
        action={<div className="flex flex-wrap gap-2">
          {sub?.active && data.company.status !== 'disabled' && <Link to={account?.user?.role === 'xodim' ? '/oqituvchi' : '/panel'} className="btn-primary">{t('Panelga qaytish')}</Link>}
          <button type="button" onClick={checkStatus} disabled={checking} className="btn-light">{checking ? <Spinner className="h-4 w-4" /> : <LuRefreshCcw className="h-4 w-4" />}{t('Holatni tekshirish')}</button>
        </div>}
      />

      <div className="grid gap-4 xl:grid-cols-[1.15fr_.85fr]">
        <div className="space-y-4">
          <div className={`card overflow-hidden ${sub.active ? '' : 'border-red-200'}`}>
            <div className="bg-gradient-to-br from-[#071122] via-[#0a1930] to-[#0c2247] p-5 text-white sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-sky">{t('Platforma obunasi')}</p>
                  <p className="mt-2 text-lg font-extrabold">{data.company.name}</p>
                </div>
                <span className={`badge ${sub.active ? 'bg-emerald-400/15 text-emerald-300' : 'bg-red-400/15 text-red-300'}`}>
                  {sub.active ? <LuBadgeCheck className="h-3.5 w-3.5" /> : <LuCircleX className="h-3.5 w-3.5" />}
                  {t(sub.active ? 'Faol' : 'Tugagan')}
                </span>
              </div>
              <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-white/35">{t(selectedPeriod === 'yearly' ? 'Yillik to‘lov' : 'Oylik to‘lov')}</p>
                  <p className="mt-1 text-3xl font-extrabold">{money(selectedAmount)}</p>
                  {sub.planName && <p className="mt-1 text-xs text-white/45">{sub.planName} {t('tarifi')}</p>}
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-white/35">{t('Amal qiladi')}</p>
                  <p className="mt-1 text-sm font-bold text-white/85">{sub.paidThrough ? dateUz(sub.paidThrough) : '—'}</p>
                  <p className="mt-0.5 text-[10px] text-white/40">{sub.frozen ? t('Muzlatilgan') : sub.active ? `${Math.ceil((new Date(`${sub.paidThrough}T23:59:59Z`) - new Date()) / 86400000)} ${t('kun qoldi')}` : t('To‘lov talab qilinadi')}</p>
                </div>
              </div>
              {!sub.active && (
                <div className={`mt-5 flex items-start gap-2 rounded-xl border p-3 text-[11px] font-semibold ${sub.frozen ? 'border-amber-300/25 bg-amber-400/10 text-amber-100' : 'border-red-300/25 bg-red-400/10 text-red-200'}`}>
                  <LuCircleX className="mt-0.5 h-4 w-4 shrink-0" />{t(sub.frozen ? 'Obuna muzlatilgan. CRM bo‘limlari vaqtincha bloklangan. Davom ettirish uchun platforma egasiga murojaat qiling.' : 'Obuna tugagan. CRM bo‘limlari bloklangan, faqat to‘lov sahifasi ochiq.')}
                </div>
              )}
            </div>
            <div className="grid grid-cols-3 divide-x divide-slate-100">
              <div className="p-4 text-center"><LuWallet className="mx-auto h-4 w-4 text-electric" /><p className="mt-1 text-[9px] font-bold uppercase text-slate-400">{t(selectedPeriod === 'yearly' ? 'Yillik' : 'Oylik')}</p><p className="text-xs font-extrabold text-slate-800">{money(selectedAmount)}</p></div>
              <div className="p-4 text-center"><LuCalendarCheck className="mx-auto h-4 w-4 text-electric" /><p className="mt-1 text-[9px] font-bold uppercase text-slate-400">{t('To‘lovlar')}</p><p className="text-xs font-extrabold text-slate-800">{data.payments.length}</p></div>
              <div className="p-4 text-center"><LuShieldCheck className="mx-auto h-4 w-4 text-electric" /><p className="mt-1 text-[9px] font-bold uppercase text-slate-400">{t('Holat')}</p><p className="text-xs font-extrabold text-slate-800">{t(sub.frozen ? 'Muzlatilgan' : sub.active ? 'Xavfsiz' : 'Bloklangan')}</p></div>
            </div>
          </div>

          {latest && (
            <div className={`card p-4 ${latest.status === 'rejected' ? 'border-red-200' : latest.status === 'approved' ? 'border-emerald-200' : 'border-amber-200'}`}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <span className={`grid h-10 w-10 place-items-center rounded-xl ${latest.status === 'approved' ? 'bg-emerald-50 text-emerald-600' : latest.status === 'rejected' ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'}`}>
                    {latest.status === 'approved' ? <LuCircleCheck className="h-5 w-5" /> : latest.status === 'rejected' ? <LuCircleX className="h-5 w-5" /> : <LuClock3 className="h-5 w-5" />}
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-extrabold text-slate-800">{t('Oxirgi to‘lov')}: {money(latest.amount)}</p>
                      <StatusBadge status={latest.status} map={BILLING_STATUS} />
                    </div>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {latest.planName ? `${t(latest.planName)} · ${t(latest.billingPeriod === 'yearly' ? 'yillik' : 'oylik')} · ` : ''}
                      {t('Yuborilgan')}: {dateTimeUz(latest.submittedAt)}
                      {latest.reviewedAt ? ` · ${t('Ko‘rilgan')}: ${dateTimeUz(latest.reviewedAt)}` : ''}
                    </p>
                    {latest.status === 'rejected' && latest.rejectionReason && <p className="mt-1.5 rounded-lg bg-red-50 px-2 py-1 text-[10px] font-semibold text-red-600">{latest.rejectionReason}</p>}
                  </div>
                </div>
                {latest.hasReceipt && <button type="button" onClick={() => openReceipt(latest.id)} className="btn-light shrink-0 text-xs"><LuFileText className="h-3.5 w-3.5" />{t('Chekni ko‘rish')}</button>}
              </div>
            </div>
          )}
          {data.company.status === 'disabled' && (
            <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
              {t('Markaz platforma egasi tomonidan vaqtincha to‘xtatilgan. Yordam uchun bog‘laning.')}
            </div>
          )}

          {pending ? (
            <div className="card p-5">
              <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <LuClock3 className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div>
                  <p className="text-sm font-extrabold text-amber-800">{t('To‘lov ko‘rib chiqilmoqda')}</p>
                  <p className="mt-1 text-xs leading-5 text-amber-700">{t('Yuborilgan chek platforma egasi tomonidan tekshirilmoqda. Tasdiqlangach obuna avtomatik uzayadi. Holatni “Holatni tekshirish” orqali yangilang.')}</p>
                </div>
              </div>
              <button type="button" onClick={checkStatus} disabled={checking} className="btn-light mt-3 w-full">{checking ? <Spinner className="h-4 w-4" /> : <LuRefreshCcw className="h-4 w-4" />}{t('Holatni tekshirish')}</button>
            </div>
          ) : canSubmit ? (
            <section className="card p-5">
              <p className="text-[10px] font-bold uppercase tracking-wide text-electric">{t('Obuna to‘lovi')}</p>
              <h2 className="mt-2 text-lg font-extrabold text-slate-900">{t('Obunani davom ettirish')}</h2>
              <p className="mt-1 text-xs text-slate-500">{data.company.name} {t('uchun tarif va to‘lov davrini tanlang.')}</p>
              {plans.length > 0 && (
                <div className="mt-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{t('Tarif')}</span>
                    <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
                      {['monthly', 'yearly'].map((period) => (
                        <button
                          key={period}
                          type="button"
                          onClick={() => setSelectedPeriod(period)}
                          className={`rounded-md px-3 py-1.5 text-[10px] font-extrabold transition ${selectedPeriod === period ? 'bg-white text-electric shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                        >
                          {period === 'yearly'
                            ? `${t('Yillik')}${data.yearlyDiscount ? ` −${data.yearlyDiscount}%` : ''}`
                            : t('Oylik')}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className={`grid gap-2 ${plans.length === 1 ? 'sm:grid-cols-1' : plans.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
                    {plans.map((plan) => {
                      const active = selectedPlan?.id === plan.id
                      const price = Number(selectedPeriod === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice) || 0
                      return (
                        <button
                          key={plan.id}
                          type="button"
                          onClick={() => setSelectedPlanId(plan.id)}
                          className={`rounded-xl border p-3 text-left transition ${active ? 'border-electric bg-blue-50 ring-2 ring-electric/10' : 'border-slate-200 bg-white hover:border-electric/40'}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-slate-900">{t(plan.name)}</span>
                            {plan.current && <span className="badge bg-emerald-50 text-emerald-600">{t('Joriy')}</span>}
                          </div>
                          <p className="mt-2 text-sm font-extrabold text-slate-900">
                            {money(price)}
                            <span className="text-[10px] font-semibold text-slate-400">/{selectedPeriod === 'yearly' ? t('yil') : t('oy')}</span>
                          </p>
                          <p className="mt-1 text-[10px] leading-4 text-slate-400">
                            {plan.maxStudents ? `${plan.maxStudents} ${t('o‘quvchi')}` : t('cheksiz o‘quvchi')}
                            {' · '}
                            {plan.maxTeachers ? `${plan.maxTeachers} ${t('o‘qituvchi')}` : t('cheksiz o‘qituvchi')}
                          </p>
                        </button>
                      )
                    })}
                  </div>
                  {selectedPlan?.features?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedPlan.features.slice(0, 4).map((feature) => (
                        <span key={feature} className="badge bg-slate-100 text-slate-500">{t(feature)}</span>
                      ))}
                    </div>
                  )}
                </div>
              )}
              <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
                <span className="text-xs text-slate-500">{selectedPlan ? `${t(selectedPlan.name)} · ${selectedPeriodLabel}` : t('To‘lanishi kerak')}</span>
                <span className="text-base font-extrabold text-slate-900">{money(selectedAmount)}</span>
              </div>
              {latest?.status === 'rejected' && (
                <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                  <p className="font-extrabold">{t('To‘lov rad etildi')}</p>
                  <p className="mt-1">{latest.rejectionReason || t('Chekni tekshirib qayta yuboring.')}</p>
                  <button type="button" onClick={() => { setPaymentOpen(true); setReceiptUploadOpen(true) }} className="mt-2 font-bold underline">{t('Chekni qayta yuborish')}</button>
                </div>
              )}
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {data.contactLink && <a href={data.contactLink} target="_blank" rel="noreferrer" className="btn-light justify-center"><LuExternalLink className="h-4 w-4" />{t('Bog‘lanish')}</a>}
                {data.contactPhone && <a href={`tel:${data.contactPhone}`} className="btn-light justify-center"><LuCreditCard className="h-4 w-4" />{data.contactPhone}</a>}
                <button type="button" onClick={() => setPaymentOpen((current) => !current)} className="btn-primary justify-center">
                  <LuCreditCard className="h-4 w-4" />{t(paymentOpen ? 'Yopish' : 'Saytda to‘lash')}
                </button>
              </div>

              {paymentOpen && (
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <p className="text-xs leading-5 text-slate-500">{t('To‘lovni amalga oshiring. Keyin “To‘lov qildim” tugmasi orqali chek rasmini yuboring.')}</p>
                  <div className="mt-3 rounded-2xl bg-gradient-to-br from-[#071122] to-[#0c2247] p-4 text-white">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-white/45">{t('Karta raqami')}</p>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <p className="font-mono text-sm font-bold tracking-wider">{data.paymentDetails.cardNumber || t('Karta kiritilmagan')}</p>
                      {data.paymentDetails.cardNumber && <CopyButton value={data.paymentDetails.cardNumber} label={t('Nusxalash')} />}
                    </div>
                    <p className="mt-3 text-[10px] text-white/55">{t('Karta egasi')}: <span className="font-bold text-white">{data.paymentDetails.cardholderName || '—'}</span></p>
                    <p className="mt-3 text-[10px] font-bold uppercase tracking-wide text-white/45">{t('To‘lov summasi')}</p>
                    <p className="mt-1 text-sm font-extrabold">{money(selectedAmount)}</p>
                    <p className="mt-2 text-[10px] text-white/55">
                      {selectedPlan ? `${t(selectedPlan.name)} · ${selectedPeriodLabel}` : data.company.name}
                    </p>
                    <p className="mt-1 text-[10px] text-white/55">{t('Izoh')}: {data.company.name}</p>
                  </div>
                  {data.paymentDetails.note && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-[10px] leading-5 text-slate-500">{data.paymentDetails.note}</p>}
                  {!receiptUploadOpen ? (
                    <button type="button" onClick={() => setReceiptUploadOpen(true)} className="btn-light mt-3 w-full justify-center">{t('To‘lov qildim')}</button>
                  ) : (
                    <form onSubmit={submit} className="mt-4">
                      <input ref={fileRef} id="receipt-file" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={chooseFile} />
                      {preview ? (
                        <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                          <img src={preview} alt={t('To‘lov cheki')} className="max-h-64 w-full object-contain" />
                          <button type="button" onClick={clearFile} className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-lg bg-white/90 text-slate-500 shadow hover:text-red-600"><LuX className="h-4 w-4" /></button>
                          <div className="border-t border-slate-200 bg-white px-3 py-2 text-[10px] font-semibold text-slate-600">{file?.name}</div>
                        </div>
                      ) : (
                        <label htmlFor="receipt-file" className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/60 px-5 py-7 text-center transition hover:border-electric/50 hover:bg-blue-50/40">
                          <LuImage className="h-6 w-6 text-electric" />
                          <span className="mt-2 text-sm font-extrabold text-slate-800">{t('Chek rasmini tanlang')}</span>
                          <span className="mt-1 text-[11px] text-slate-400">{t('JPG, PNG yoki WEBP · 5 MB gacha')}</span>
                        </label>
                      )}
                      <label className="mt-3 block">
                        <span className="label">{t('Izoh (ixtiyoriy)')}</span>
                        <input className="input" placeholder={t('To‘lov izohi')} value={note} onChange={(event) => setNote(event.target.value)} />
                      </label>
                      {file && <button type="submit" disabled={submitting} className="btn-primary mt-3 w-full justify-center">
                        {submitting ? <Spinner className="h-4 w-4" /> : <LuUpload className="h-4 w-4" />}{t('Yuborish')}
                      </button>}
                    </form>
                  )}
                </div>
              )}
            </section>
          ) : (
            <div className="card p-5">
              <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] font-semibold text-slate-600">
                <LuShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />{t('Chekni faqat rahbar yoki menejer yuborishi mumkin.')}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="card p-5">
            <h2 className="text-base font-extrabold text-slate-900">{t('To‘lovlar tarixi')}</h2>
            <p className="mt-0.5 text-xs text-slate-400">{t('Barcha yuborilgan cheklar')}</p>
            {data.payments.length === 0 ? (
              <div className="mt-4"><EmptyState icon={LuWallet} title={t('To‘lov yo‘q')} description={t('Birinchi chekni yuborganingizda tarix shu yerda paydo bo‘ladi.')} /></div>
            ) : (
              <div className="mt-4 space-y-2">
                {data.payments.map((payment) => (
                  <div key={payment.id} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-extrabold text-slate-800">{money(payment.amount)}</p>
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {payment.planName ? `${t(payment.planName)} · ${t(payment.billingPeriod === 'yearly' ? 'yillik' : 'oylik')} · ` : ''}
                          {dateTimeUz(payment.submittedAt)}
                        </p>
                      </div>
                      <StatusBadge status={payment.status} map={BILLING_STATUS} />
                    </div>
                    {payment.status === 'rejected' && payment.rejectionReason && <p className="mt-2 rounded-lg bg-red-50 px-2 py-1 text-[10px] font-semibold text-red-600">{payment.rejectionReason}</p>}
                    {payment.hasReceipt && <button type="button" onClick={() => openReceipt(payment.id)} className="mt-2 flex items-center gap-1 text-[10px] font-bold text-electric"><LuFileText className="h-3 w-3" />{t('Chekni ko‘rish')}</button>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {data.paymentHistory.length > 0 && (
            <div className="card p-5">
              <h2 className="text-base font-extrabold text-slate-900">{t('Obuna tarixi')}</h2>
              <div className="mt-3 space-y-2">
                {data.paymentHistory.map((item) => (
                  <div key={item.id} className="flex items-start gap-2 rounded-xl border border-slate-100 p-3">
                    <LuCircleCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                    <div>
                      <p className="text-[11px] font-bold text-slate-700">{money(item.amount)} · {dateUz(item.at)}</p>
                      <p className="text-[10px] text-slate-400">{t('Amal qiladi')}: {dateUz(item.paidThrough)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
