import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { api } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { money, dateUz, todayInput, initials } from '../lib/format.js'
import { PageHeader, PageLoader, ErrorState, EmptyState, Modal, Field, Spinner, CredentialModal, CopyButton, DatePicker } from '../components/ui.jsx'
import { tenantLoginUrl } from '../lib/appEnvironment.js'
import { useLanguage } from '../lib/language.jsx'
import {
  LuBuilding2, LuPlus, LuSearch, LuArrowRight, LuUsers, LuCalendarCheck, LuWallet,
  LuCircleAlert, LuCheck, LuCreditCard, LuUserRound
} from 'react-icons/lu'

function nextPeriod(period = 'monthly') {
  const date = new Date()
  date.setMonth(date.getMonth() + (period === 'yearly' ? 12 : 1))
  return date.toISOString().slice(0, 10)
}

function dateAfterDays(days) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return date.toISOString().slice(0, 10)
}

const emptyForm = {
  companyName: '',
  label: 'markaz',
  address: '',
  bossFullName: '',
  bossPhone: '',
  bossEmail: '',
  login: '',
  password: '',
  monthlyFee: 899000,
  planId: 'standard',
  billingPeriod: 'monthly',
  paidThrough: nextPeriod(),
  subscriptionType: 'paid',
  cardNumber: '',
  cardholderName: '',
  paymentNote: ''
}

export default function OwnerCompanies() {
  const { t } = useLanguage()
  const [searchParams, setSearchParams] = useSearchParams()
  const [companies, setCompanies] = useState([])
  const [plans, setPlans] = useState([])
  const [yearlyDiscount, setYearlyDiscount] = useState(15)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [createOpen, setCreateOpen] = useState(searchParams.get('create') === '1')
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [credentials, setCredentials] = useState(null)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api('/owner/companies')
      setCompanies(data.companies)
    } catch (err) {
      setError(handleError(err, false))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    api('/owner/settings')
      .then((data) => {
        const availablePlans = data.settings.pricingPlans || []
        setPlans(availablePlans)
        setYearlyDiscount(Number(data.settings.pricingYearlyDiscount || 0))
        if (availablePlans.length) {
          setForm((current) => {
            const plan = availablePlans.find((item) => item.id === current.planId) || availablePlans[0]
            return { ...current, planId: plan.id, monthlyFee: plan.monthlyPrice }
          })
        }
      })
      .catch((err) => handleError(err, false))
  }, [])

  useEffect(() => {
    if (searchParams.get('create') === '1') setCreateOpen(true)
  }, [searchParams])

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return companies
    return companies.filter((company) =>
      [company.name, company.boss?.fullName, company.boss?.login, company.phone]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
    )
  }, [companies, query])

  const closeCreate = () => {
    setCreateOpen(false)
    const plan = plans.find((item) => item.id === emptyForm.planId) || plans[0]
    setForm({ ...emptyForm, planId: plan?.id || '', monthlyFee: plan?.monthlyPrice || 0, paidThrough: nextPeriod() })
    if (searchParams.get('create')) {
      searchParams.delete('create')
      setSearchParams(searchParams, { replace: true })
    }
  }

  const choosePlan = (plan) => setForm((current) => ({ ...current, planId: plan.id, monthlyFee: plan.monthlyPrice }))
  const choosePeriod = (period) => setForm((current) => ({
    ...current,
    billingPeriod: period,
    paidThrough: current.subscriptionType === 'demo' ? dateAfterDays(14) : nextPeriod(period)
  }))
  const chooseSubscriptionType = (subscriptionType) => setForm((current) => ({
    ...current,
    subscriptionType,
    paidThrough: subscriptionType === 'demo' ? dateAfterDays(14) : nextPeriod(current.billingPeriod)
  }))

  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      const data = await api('/owner/companies', { method: 'POST', body: form })
      toast.success(t('Markaz va rahbar hisobi yaratildi.'))
      setCredentials({ ...data.credentials, tenantSlug: data.company.tenantSlug })
      setCreateOpen(false)
      setForm({ ...emptyForm, paidThrough: nextPeriod() })
      if (searchParams.get('create')) {
        searchParams.delete('create')
        setSearchParams(searchParams, { replace: true })
      }
      await load()
    } catch (err) {
      handleError(err, false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Markazlar"
        title="O‘quv markazlari"
        description="Har bir markaz uchun rahbar hisobi, obuna to‘lovi va to‘lov rekvizitlarini boshqaring."
        action={<button type="button" onClick={() => setCreateOpen(true)} className="btn-primary"><LuPlus className="h-4 w-4" />{t('Markaz qo‘shish')}</button>}
      />

      <div className="card mb-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-sm">
          <LuSearch className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-10" placeholder={t('Markaz, rahbar yoki login...')} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-bold text-slate-500">
          <span className="badge bg-slate-100 text-slate-600">{t('Jami:')} {companies.length}</span>
          <span className="badge bg-emerald-50 text-emerald-600">{t('Faol:')} {companies.filter((c) => c.subscription.active).length}</span>
          <span className="badge bg-red-50 text-red-600">{t('Tugagan:')} {companies.filter((c) => !c.subscription.active).length}</span>
        </div>
      </div>

      {loading ? (
        <PageLoader label="Markazlar yuklanmoqda..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={LuBuilding2}
          title={companies.length === 0 ? 'Hali markaz qo‘shilmagan' : 'Qidiruv natijasi topilmadi'}
          description={companies.length === 0 ? "Birinchi o‘quv markazini yaratib, rahbarga kirish ma’lumotlarini bering." : "Boshqa nom yoki login bilan qayta urinib ko‘ring."}
          action={companies.length === 0 ? <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary"><LuPlus className="h-4 w-4" />{t('Birinchi markazni yaratish')}</button> : null}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((company) => (
            <div key={company.id} className="card group p-5 transition hover:-translate-y-0.5 hover:border-electric/30">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-blue-50 to-sky-50 text-electric"><LuBuilding2 className="h-5 w-5" /></span>
                  <div>
                    <p className="text-sm font-extrabold text-slate-900">{company.name}</p>
                    <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">{company.label}</p>
                  </div>
                </div>
                <span className={`badge ${company.subscription.active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                  {t(company.subscription.trial ? company.subscription.active ? 'Demo · Faol' : 'Demo tugagan' : company.subscription.active ? 'Faol' : 'Tugagan')}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2">
                <div className="rounded-lg bg-slate-50 p-2.5 text-center">
                  <p className="text-[9px] font-bold uppercase text-slate-400">{t('O‘quvchi')}</p>
                  <p className="mt-1 text-sm font-extrabold text-slate-800">{company.studentCount}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5 text-center">
                  <p className="text-[9px] font-bold uppercase text-slate-400">{t('Guruh')}</p>
                  <p className="mt-1 text-sm font-extrabold text-slate-800">{company.groupCount}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5 text-center">
                  <p className="text-[9px] font-bold uppercase text-slate-400">{t('Xodim')}</p>
                  <p className="mt-1 text-sm font-extrabold text-slate-800">{company.userCount}</p>
                </div>
              </div>

              <div className="mt-4 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">{t('Kirish manzili')}</span>
                  <a className="max-w-[220px] truncate font-bold text-electric hover:underline" href={tenantLoginUrl(company.tenantSlug)} target="_blank" rel="noreferrer">
                    {tenantLoginUrl(company.tenantSlug).replace(/^https:\/\//, '')}
                  </a>
                  <CopyButton value={tenantLoginUrl(company.tenantSlug)} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">{t('Rahbar')}</span>
                  <span className="max-w-[160px] truncate font-bold text-slate-700">{company.boss?.fullName || '—'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">{t('Oylik to‘lov')}</span>
                  <span className="font-bold text-slate-700">{company.subscription.trial ? t('14 kun bepul') : `${money(company.subscription.billingAmount ?? company.subscription.monthlyFee)} / ${t(company.subscription.billingPeriod === 'yearly' ? 'yil' : 'oy')}`}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">{t('Amal qiladi')}</span>
                  <span className={`font-bold ${company.subscription.active ? 'text-emerald-600' : 'text-red-600'}`}>{dateUz(company.subscription.paidThrough)}</span>
                </div>
              </div>

              <Link to={`/owner/markazlar/${company.id}`} className="mt-4 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-600 transition group-hover:border-electric/30 group-hover:text-electric">
                {t('Batafsil boshqarish')} <LuArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={closeCreate}
        title={t('Yangi o‘quv markazi')}
        description={t('Markaz va uning rahbari uchun hisob yarating. Login butun platformada noyob bo‘lishi shart.')}
        size="lg"
        footer={
          <>
            <button type="button" className="btn-light" onClick={closeCreate}>{t('Bekor qilish')}</button>
            <button type="submit" form="create-company-form" className="btn-primary" disabled={saving}>
              {saving ? <Spinner className="h-4 w-4" /> : <LuPlus className="h-4 w-4" />}
              {t(saving ? 'Yaratilmoqda...' : 'Markazni yaratish')}
            </button>
          </>
        }
      >
        <form id="create-company-form" onSubmit={submit} className="space-y-5">
          <div>
            <p className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-slate-500"><LuBuilding2 className="h-4 w-4 text-electric" />{t('Markaz ma’lumotlari')}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Markaz nomi *"><input className="input" placeholder={t('Bilim Ziyo o‘quv markazi')} value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} required /></Field>
              <Field label="Turi / yorliq"><input className="input" placeholder={t('markaz')} value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} /></Field>
              <Field label="Manzil" className="sm:col-span-2"><input className="input" placeholder={t('Toshkent sh., Chilonzor tumani...')} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5">
            <p className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-slate-500"><LuUserRound className="h-4 w-4 text-electric" />{t('Rahbar hisobi')}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Rahbar F.I.Sh. *"><input className="input" placeholder={t('Dilnoza Karimova')} value={form.bossFullName} onChange={(e) => setForm({ ...form, bossFullName: e.target.value })} required /></Field>
              <Field label="Telefon *"><input className="input" placeholder={t('+998 90 123 45 67')} value={form.bossPhone} onChange={(e) => setForm({ ...form, bossPhone: e.target.value })} required /></Field>
              <Field label="Email *"><input className="input" type="email" placeholder="name@example.com" autoComplete="email" value={form.bossEmail} onChange={(e) => setForm({ ...form, bossEmail: e.target.value })} required /></Field>
              <Field label="Login *" hint="Faqat lotin harflari, raqamlar va . _ -"><input className="input" placeholder="bilimziyo" autoComplete="off" value={form.login} onChange={(e) => setForm({ ...form, login: e.target.value })} required /></Field>
              <Field label="Parol *" hint="Kamida 8 belgi, harf va raqam"><input className="input" placeholder={t('Kuchli parol')} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required /></Field>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5">
            <p className="mb-3 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-slate-500"><LuCreditCard className="h-4 w-4 text-electric" />{t('Obuna va to‘lov')}</p>
            <div className="space-y-4">
              <div>
                <span className="label">{t('Obuna turini tanlang *')}</span>
                <div className="grid gap-2 sm:grid-cols-2">
                  <button type="button" onClick={() => chooseSubscriptionType('paid')}
                    className={`rounded-xl border p-3 text-left transition ${form.subscriptionType === 'paid' ? 'border-electric bg-blue-50 ring-2 ring-electric/10' : 'border-slate-200 bg-white hover:border-electric/40'}`}>
                    <span className="block text-xs font-extrabold text-slate-800">{t('Pullik tarif')}</span>
                    <span className="mt-1 block text-[10px] text-slate-500">{t('Tanlangan tarif narxi bo‘yicha')}</span>
                  </button>
                  <button type="button" onClick={() => chooseSubscriptionType('demo')}
                    className={`rounded-xl border p-3 text-left transition ${form.subscriptionType === 'demo' ? 'border-electric bg-blue-50 ring-2 ring-electric/10' : 'border-slate-200 bg-white hover:border-electric/40'}`}>
                    <span className="block text-xs font-extrabold text-slate-800">{t('Demo · 14 kun bepul')}</span>
                    <span className="mt-1 block text-[10px] text-slate-500">{t('Tanlangan tarif imkoniyatlarini sinash')}</span>
                  </button>
                </div>
              </div>
              <div>
                <span className="label">{t('Sinov yoki pullik tarifni tanlang *')}</span>
                <div className="grid gap-2 sm:grid-cols-3">
                  {plans.map((plan) => (
                    <button type="button" key={plan.id} onClick={() => choosePlan(plan)}
                      className={`rounded-xl border p-3 text-left transition ${form.planId === plan.id ? 'border-electric bg-blue-50 ring-2 ring-electric/10' : 'border-slate-200 bg-white hover:border-electric/40'}`}>
                      <span className="block text-xs font-extrabold text-slate-800">{t(plan.name)}</span>
                      <span className="mt-1 block text-[10px] text-slate-500">{form.subscriptionType === 'demo' ? t('14 kun bepul sinov') : `${money(plan.monthlyPrice)} / ${t('oy')}`}</span>
                      <span className="mt-1 block text-[10px] font-semibold text-slate-400">
                      {plan.maxStudents ? `${plan.maxStudents} ${t('o‘quvchi')}` : t('Cheksiz o‘quvchi')} · {plan.maxTeachers ? `${plan.maxTeachers} ${t('o‘qituvchi')}` : t('Cheksiz o‘qituvchi')} · {plan.maxBranches ? `${plan.maxBranches} ${t('filial')}` : t('Cheksiz filial')}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              {plans.length > 0 && form.subscriptionType === 'paid' && (
                <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
                  <p className="text-sm font-extrabold text-slate-800">{t(plans.find((plan) => plan.id === form.planId)?.name)}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">{t(plans.find((plan) => plan.id === form.planId)?.description)}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(plans.find((plan) => plan.id === form.planId)?.features || []).map((feature) => <span key={feature} className="badge bg-white text-slate-600">{t(feature)}</span>)}
                  </div>
                  <p className="mt-3 text-[11px] font-bold text-electric">
                    {t('Limit:')} {plans.find((plan) => plan.id === form.planId)?.maxStudents
                      ? `${plans.find((plan) => plan.id === form.planId).maxStudents} ${t('o‘quvchi')}`
                      : t('cheklanmagan o‘quvchi')} · {plans.find((plan) => plan.id === form.planId)?.maxTeachers
                      ? `${plans.find((plan) => plan.id === form.planId).maxTeachers} ${t('o‘qituvchi')}`
                      : t('cheklanmagan o‘qituvchi')}
                    {' '}· {plans.find((plan) => plan.id === form.planId)?.maxBranches
                      ? `${plans.find((plan) => plan.id === form.planId).maxBranches} ${t('filial')}`
                      : t('cheklanmagan filial')}
                  </p>
                </div>
              )}
              {form.subscriptionType === 'paid' && <div>
                <span className="label">{t('To‘lov davri *')}</span>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { value: 'monthly', label: t('Oylik'), price: Number(form.monthlyFee || 0) },
                    { value: 'yearly', label: `${t('Yillik')}${yearlyDiscount ? ` · ${yearlyDiscount}% ${t('chegirma')}` : ''}`, price: Math.round((Number(form.monthlyFee || 0) * 12 * (1 - yearlyDiscount / 100)) / 1000) * 1000 }
                  ].map((period) => (
                    <button type="button" key={period.value} onClick={() => choosePeriod(period.value)}
                      className={`rounded-xl border p-3 text-left transition ${form.billingPeriod === period.value ? 'border-electric bg-blue-50 ring-2 ring-electric/10' : 'border-slate-200 bg-white hover:border-electric/40'}`}>
                      <span className="block text-xs font-extrabold text-slate-800">{period.label}</span>
                      <span className="mt-1 block text-[11px] text-slate-500">{money(period.price)} / {t(period.value === 'yearly' ? 'yil' : 'oy')}</span>
                    </button>
                  ))}
                </div>
              </div>}
              <div className="grid gap-3 sm:grid-cols-2">
              <div><span className="label">{t(form.subscriptionType === 'demo' ? 'Demo tugash sanasi (14 kun)' : 'Obuna amal qilish sanasi')}</span><DatePicker value={form.paidThrough} disabled={form.subscriptionType === 'demo'} onChange={(value) => setForm((current) => ({ ...current, paidThrough: value }))} /></div>
              {form.subscriptionType === 'paid' && <>
                <Field label="Karta raqami"><input className="input" placeholder={t('8600 0000 0000 0000')} value={form.cardNumber} onChange={(e) => setForm({ ...form, cardNumber: e.target.value })} /></Field>
                <Field label="Karta egasi"><input className="input" placeholder={t('MCHJ nomi')} value={form.cardholderName} onChange={(e) => setForm({ ...form, cardholderName: e.target.value })} /></Field>
                <Field label="To‘lov izohi" className="sm:col-span-2"><input className="input" placeholder={t('To‘lov izohida markaz nomini yozing')} value={form.paymentNote} onChange={(e) => setForm({ ...form, paymentNote: e.target.value })} /></Field>
              </>}
              </div>
            </div>
          </div>
          <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-[11px] leading-5 text-blue-700">
            <LuCircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            {t('Yaratilgandan so‘ng parol faqat bir marta ko‘rsatiladi. Uni rahbarga xavfsiz kanal orqali yetkazing.')}
          </div>
        </form>
      </Modal>

      <CredentialModal
        open={Boolean(credentials)}
        credentials={credentials}
        onClose={() => setCredentials(null)}
        title={t('Rahbar hisobi yaratildi')}
      />
    </div>
  )
}
