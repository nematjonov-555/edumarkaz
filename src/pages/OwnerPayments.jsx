import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { api, previewReceipt } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { money, dateTimeUz, BILLING_STATUS } from '../lib/format.js'
import { PageHeader, PageLoader, ErrorState, EmptyState, Modal, Spinner, StatusBadge, ConfirmDialog } from '../components/ui.jsx'
import { useLanguage } from '../lib/language.jsx'
import {
  LuCreditCard, LuFileText, LuCheck, LuX, LuSearch, LuClock3, LuCircleCheck,
  LuCircleX, LuRefreshCcw, LuBuilding2, LuDownload
} from 'react-icons/lu'

const TABS = [
  { value: 'all', label: 'Barchasi' },
  { value: 'pending', label: 'Kutilmoqda' },
  { value: 'approved', label: 'Tasdiqlangan' },
  { value: 'rejected', label: 'Rad etilgan' }
]

export default function OwnerPayments() {
  const { t } = useLanguage()
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('pending')
  const [query, setQuery] = useState('')
  const [review, setReview] = useState(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [approveConfirm, setApproveConfirm] = useState(null)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api('/owner/payments')
      setPayments(data.payments)
    } catch (err) {
      setError(handleError(err, false))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const counts = useMemo(() => ({
    all: payments.length,
    pending: payments.filter((p) => p.status === 'pending').length,
    approved: payments.filter((p) => p.status === 'approved').length,
    rejected: payments.filter((p) => p.status === 'rejected').length
  }), [payments])

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return payments.filter((payment) => {
      const matchTab = tab === 'all' || payment.status === tab
      const matchQuery = !term || [payment.companyName, payment.amount, payment.planName, payment.billingPeriod, payment.rejectionReason]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
      return matchTab && matchQuery
    })
  }, [payments, tab, query])

  const openReceipt = async (payment) => {
    try {
      await previewReceipt(`/owner/payments/${payment.id}/receipt`)
    } catch (err) {
      handleError(err, false)
    }
  }

  const submitReview = async (payment, decision) => {
    if (decision === 'rejected' && reason.trim().length < 3) {
      toast.error(t('Rad etish sababini ko‘rsating.'))
      return
    }
    setBusy(true)
    try {
      const result = await api(`/owner/payments/${payment.id}/review`, {
        method: 'POST',
        body: { decision, reason: decision === 'rejected' ? reason : '' }
      })
      toast.success(result.message)
      setReview(null)
      setApproveConfirm(null)
      setReason('')
      await load()
    } catch (err) {
      handleError(err, false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="To‘lovlar"
        title="Obuna to‘lovlarini tekshirish"
        description="Markazlar yuborgan cheklarni ko‘ring, tasdiqlang yoki aniq sabab bilan rad eting. Tasdiqlash obunani avtomatik uzaytiradi."
        action={<button type="button" onClick={load} className="btn-light"><LuRefreshCcw className="h-4 w-4" />{t('Yangilash')}</button>}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        {[
            { label: t('Kutilmoqda'), value: counts.pending, icon: LuClock3, tone: 'bg-amber-50 text-amber-600' },
            { label: t('Tasdiqlangan'), value: counts.approved, icon: LuCircleCheck, tone: 'bg-emerald-50 text-emerald-600' },
            { label: t('Rad etilgan'), value: counts.rejected, icon: LuCircleX, tone: 'bg-red-50 text-red-600' }
        ].map((item) => (
          <div key={item.label} className="card flex items-center justify-between p-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{item.label}</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">{item.value}</p>
            </div>
            <span className={`grid h-11 w-11 place-items-center rounded-xl ${item.tone}`}><item.icon className="h-5 w-5" /></span>
          </div>
        ))}
      </div>

      <div className="card mt-4 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="owner-payment-filters no-scrollbar flex gap-[5px] overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-1">
            {TABS.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setTab(item.value)}
                aria-pressed={tab === item.value}
                className={`owner-payment-filter shrink-0 px-3 py-2 text-[11px] font-bold transition ${tab === item.value ? 'is-active bg-white text-electric shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
              >
                {t(item.label)} <span className="ml-1 text-[9px] text-slate-400">{counts[item.value]}</span>
              </button>
            ))}
          </div>
          <div className="relative w-full max-w-xs">
            <LuSearch className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input className="input pl-10" placeholder={t('Markaz yoki summa...')} value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>
      </div>

      {loading ? (
        <PageLoader label="To‘lovlar yuklanmoqda..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            icon={LuCreditCard}
            title="To‘lov topilmadi"
            description={t(tab === 'pending' ? 'Hozircha ko‘rib chiqilishi kerak bo‘lgan to‘lov yo‘q.' : 'Tanlangan holat bo‘yicha yozuvlar mavjud emas.')}
          />
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {filtered.map((payment) => (
            <div key={payment.id} className="card p-4 sm:p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${payment.status === 'pending' ? 'bg-amber-50 text-amber-600' : payment.status === 'approved' ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'}`}>
                    <LuBuilding2 className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/owner/markazlar/${payment.companyId}`} className="text-sm font-extrabold text-slate-900 hover:text-electric">{payment.companyName}</Link>
                      <StatusBadge status={payment.status} map={BILLING_STATUS} />
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-400">
                      {payment.planName && (
                        <span>{t(payment.planName)} · {t(payment.billingPeriod === 'yearly' ? 'yillik' : 'oylik')}</span>
                      )}
                      <span>{t('Yuborilgan:')} {dateTimeUz(payment.submittedAt)}</span>
                      <span>{t('Amal qiladi:')} {payment.paidThrough || '—'}</span>
                      {payment.reviewedAt && <span>{t('Ko‘rilgan:')} {dateTimeUz(payment.reviewedAt)}</span>}
                    </div>
                    {payment.status === 'rejected' && payment.rejectionReason && (
                      <p className="mt-2 inline-flex rounded-lg border border-red-100 bg-red-50 px-2.5 py-1.5 text-[10px] font-semibold text-red-600">{t('Sabab:')} {payment.rejectionReason}</p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                  <div className="mr-2 text-right">
                    <p className="text-[10px] uppercase tracking-wide text-slate-400">{t('Summa')}</p>
                    <p className="text-base font-extrabold text-slate-900">{money(payment.amount)}</p>
                  </div>
                  {payment.receiptFile && (
                    <button type="button" onClick={() => openReceipt(payment)} className="btn-light text-xs"><LuFileText className="h-3.5 w-3.5" />{t('Chekni ko‘rish')}</button>
                  )}
                  {payment.status === 'pending' && (
                    <>
                      <button type="button" onClick={() => setApproveConfirm(payment)} className="btn-primary text-xs"><LuCheck className="h-3.5 w-3.5" />{t('Tasdiqlash')}</button>
                      <button type="button" onClick={() => { setReview(payment); setReason('') }} className="btn-danger text-xs"><LuX className="h-3.5 w-3.5" />{t('Rad etish')}</button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(review)}
        onClose={() => { setReview(null); setReason('') }}
        title={t('To‘lovni rad etish')}
        description={t('Rad etish sababi markazga to‘lov sahifasida aniq ko‘rsatiladi.')}
        size="sm"
        footer={
          <>
            <button type="button" className="btn-light" onClick={() => { setReview(null); setReason('') }}>{t('Bekor qilish')}</button>
            <button type="button" disabled={busy} onClick={() => submitReview(review, 'rejected')} className="btn-danger">
              {busy && <Spinner className="h-4 w-4" />}
              {t('Rad etish')}
            </button>
          </>
        }
      >
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs">
          <p className="font-extrabold text-slate-800">{review?.companyName}</p>
          <p className="mt-1 text-slate-500">
            {money(review?.amount)}{review?.planName ? ` · ${t(review.planName)}` : ''} · {dateTimeUz(review?.submittedAt)}
          </p>
        </div>
        <label className="mt-4 block">
          <span className="label">{t('Rad etish sababi *')}</span>
          <textarea className="input min-h-[100px] resize-y" placeholder={t('Masalan: chekdagi summa obuna to‘loviga mos emas.')} value={reason} onChange={(e) => setReason(e.target.value)} required />
        </label>
      </Modal>

      <ConfirmDialog
        open={Boolean(approveConfirm)}
        onClose={() => setApproveConfirm(null)}
        onConfirm={() => submitReview(approveConfirm, 'approved')}
        loading={busy}
        danger={false}
        title={t('To‘lovni tasdiqlash')}
        description={`${approveConfirm?.companyName || ''} — ${money(approveConfirm?.amount)}${approveConfirm?.planName ? ` · ${t(approveConfirm.planName)}` : ''}. ${t('Tasdiqlangach obuna')} ${t(approveConfirm?.billingPeriod === 'yearly' ? '1 yilga' : '1 oyga')} ${t('uzayadi va markaz dostupi tiklanadi.')}`}
        confirmText={t('Tasdiqlash')}
      />
    </div>
  )
}
