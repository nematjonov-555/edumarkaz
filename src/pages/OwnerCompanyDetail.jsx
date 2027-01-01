import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { api, previewReceipt } from '../lib/api.js'
import MoneyInput from '../components/MoneyInput.jsx'
import { handleError } from '../lib/handleError.js'
import { money, dateUz, dateTimeUz, ROLE_LABELS, BILLING_STATUS } from '../lib/format.js'
import {
  PageLoader, ErrorState, Modal, Field, Spinner, CredentialModal, ConfirmDialog, CopyButton, StatusBadge, ButtonSelect, DatePicker
} from '../components/ui.jsx'
import { useLanguage } from '../lib/language.jsx'
import {
  LuArrowLeft, LuBuilding2, LuUsers, LuCalendarCheck, LuWallet, LuCreditCard, LuKeyRound,
  LuTrash2, LuFileText, LuCheck, LuCircleAlert, LuPhone, LuMapPin, LuSettings,
  LuUserRound, LuClock3, LuPause, LuPlay
} from 'react-icons/lu'

function nextPeriodDate(period = 'monthly') {
  const date = new Date()
  date.setMonth(date.getMonth() + (period === 'yearly' ? 12 : 1))
  return date.toISOString().slice(0, 10)
}

export default function OwnerCompanyDetail() {
  const { t } = useLanguage()
  const { id } = useParams()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [plans, setPlans] = useState([])
  const [yearlyDiscount, setYearlyDiscount] = useState(15)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [profile, setProfile] = useState({ companyName: '', label: '', address: '', phone: '', status: 'active' })
  const [subscription, setSubscription] = useState({ monthlyFee: 0, trial: false, paidThrough: '', cardNumber: '', cardholderName: '', note: '' })
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingSubscription, setSavingSubscription] = useState(false)
  const [credentials, setCredentials] = useState(null)
  const [resetConfirm, setResetConfirm] = useState(null)
  const [deleteUser, setDeleteUser] = useState(null)
  const [deleteCompany, setDeleteCompany] = useState(false)
  const [busy, setBusy] = useState(false)
  const [freezeConfirm, setFreezeConfirm] = useState(false)
  const [savingFreeze, setSavingFreeze] = useState(false)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [result, settingsResult] = await Promise.all([
        api(`/owner/companies/${id}`),
        api('/owner/settings')
      ])
      setData(result)
      setPlans(settingsResult.settings.pricingPlans || [])
      setYearlyDiscount(Number(settingsResult.settings.pricingYearlyDiscount || 0))
      setProfile({
        companyName: result.company.name,
        label: result.company.label,
        address: result.company.address || '',
        phone: result.company.phone || '',
        status: result.company.status || 'active'
      })
      setSubscription({
        monthlyFee: result.company.subscription.monthlyFee,
        planId: result.company.subscription.planId || '',
        billingPeriod: result.company.subscription.billingPeriod || 'monthly',
        trial: Boolean(result.company.subscription.trial),
        paidThrough: result.company.subscription.paidThrough || '',
        cardNumber: result.company.subscription.paymentDetails.cardNumber || '',
        cardholderName: result.company.subscription.paymentDetails.cardholderName || '',
        note: result.company.subscription.paymentDetails.note || ''
      })
    } catch (err) {
      setError(handleError(err, false))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [id])

  const saveProfile = async (event) => {
    event.preventDefault()
    setSavingProfile(true)
    try {
      const result = await api(`/owner/companies/${id}`, { method: 'PATCH', body: profile })
      toast.success(result.message)
      await load()
    } catch (err) {
      handleError(err, false)
    } finally {
      setSavingProfile(false)
    }
  }

  const saveSubscription = async (event) => {
    event.preventDefault()
    setSavingSubscription(true)
    try {
      const result = await api(`/owner/companies/${id}/subscription`, {
        method: 'PATCH',
        body: {
          monthlyFee: subscription.monthlyFee,
          planId: subscription.planId,
          billingPeriod: subscription.billingPeriod,
          trial: subscription.trial,
          paidThrough: subscription.paidThrough || null,
          paymentDetails: {
            cardNumber: subscription.cardNumber,
            cardholderName: subscription.cardholderName,
            note: subscription.note
          }
        }
      })
      toast.success(result.message)
      await load()
    } catch (err) {
      handleError(err, false)
    } finally {
      setSavingSubscription(false)
    }
  }

  const toggleSubscriptionFreeze = async () => {
    if (!data) return
    const frozen = data.company.subscription.frozen
    setSavingFreeze(true)
    try {
      await api(`/owner/companies/${id}/subscription/freeze`, {
        method: 'PATCH',
        body: { frozen: !frozen }
      })
      toast.success(t(frozen ? 'Obuna davom ettirildi' : 'Obuna muzlatildi'))
      setFreezeConfirm(false)
      await load()
    } catch (err) {
      handleError(err, false)
    } finally {
      setSavingFreeze(false)
    }
  }

  const resetPassword = async (user) => {
    setBusy(true)
    try {
      const result = await api(`/owner/users/${user.id}/reset-password`, { method: 'POST' })
      setCredentials({ login: user.login, password: result.password })
      setResetConfirm(null)
      toast.success(t('Vaqtinchalik parol yaratildi.'))
    } catch (err) {
      handleError(err, false)
    } finally {
      setBusy(false)
    }
  }

  const removeUser = async () => {
    if (!deleteUser) return
    setBusy(true)
    try {
      const result = await api(`/owner/users/${deleteUser.id}`, { method: 'DELETE' })
      toast.success(result.message)
      setDeleteUser(null)
      await load()
    } catch (err) {
      handleError(err, false)
    } finally {
      setBusy(false)
    }
  }

  const removeCompany = async () => {
    setBusy(true)
    try {
      const result = await api(`/owner/companies/${id}`, { method: 'DELETE' })
      toast.success(result.message)
      navigate('/owner/markazlar')
    } catch (err) {
      handleError(err, false)
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <PageLoader label={t('Markaz ma’lumotlari yuklanmoqda...')} />
  if (error) return <ErrorState message={error} onRetry={load} />
  if (!data) return null
  const { company, users, payments } = data

  return (
    <div>
      <div className="mb-6">
        <Link to="/owner/markazlar" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-electric"><LuArrowLeft className="h-3.5 w-3.5" />{t('Markazlar ro‘yxati')}</Link>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-electric to-sky text-white shadow-lg shadow-electric/20"><LuBuilding2 className="h-6 w-6" /></span>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">{company.name}</h1>
              <p className="mt-0.5 text-xs font-semibold text-slate-400">{t(company.label)} · {company.boss?.fullName || t('Rahbar tayinlanmagan')}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className={`badge ${company.subscription.frozen ? 'bg-amber-100 text-amber-800' : company.subscription.active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
              {company.subscription.frozen
                ? `${t('Obuna muzlatilgan')} · ${dateTimeUz(company.subscription.frozenAt)}`
                : company.subscription.active
                ? `${t(company.subscription.trial ? 'Demo faol' : 'Obuna faol')} · ${dateUz(company.subscription.paidThrough)}`
                : `${t(company.subscription.trial ? 'Demo muddati tugagan' : 'Obuna tugagan')}`}
            </span>
            {company.subscription.frozen ? (
              <button type="button" onClick={() => setFreezeConfirm(true)} className="btn-primary text-xs">
                <LuPlay className="h-3.5 w-3.5" />{t('Davom ettirish')}
              </button>
            ) : company.subscription.active ? (
              <button type="button" onClick={() => setFreezeConfirm(true)} className="btn-light text-xs">
                <LuPause className="h-3.5 w-3.5" />{t('Obunani muzlatish')}
              </button>
            ) : null}
            <button type="button" onClick={() => setDeleteCompany(true)} className="btn-danger text-xs"><LuTrash2 className="h-3.5 w-3.5" />{t('Markazni o‘chirish')}</button>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { icon: LuUsers, label: t('O‘quvchilar'), value: company.studentCount, tone: 'bg-blue-50 text-electric' },
          { icon: LuCalendarCheck, label: t('Guruhlar'), value: company.groupCount, tone: 'bg-emerald-50 text-emerald-600' },
          { icon: LuUserRound, label: t('O‘qituvchilar'), value: users.filter((user) => user.role === 'xodim').length, tone: 'bg-violet-50 text-violet-600' },
          { icon: LuWallet, label: t(company.subscription.trial ? 'Demo sinovi' : company.subscription.billingPeriod === 'yearly' ? 'Yillik to‘lov' : 'Oylik obuna'), value: company.subscription.trial ? t('14 kun bepul') : money(company.subscription.billingAmount ?? company.subscription.monthlyFee), tone: 'bg-amber-50 text-amber-600' }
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

      <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-xs font-semibold text-blue-700">
        {t(company.subscription.planName) || t('Maxsus tarif')} · {t('O‘quvchilar:')} {company.studentCount}/{company.subscription.maxStudents || t('cheksiz')} ·
        {' '}{t('O‘qituvchilar:')} {users.filter((user) => user.role === 'xodim').length}/{company.subscription.maxTeachers || t('cheksiz')} · {t('Filiallar:')} {company.branchCount || 0}/{company.subscription.maxBranches || t('cheksiz')}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <form onSubmit={saveSubscription} className="card p-5">
          <div className="mb-4 flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-600"><LuCreditCard className="h-4 w-4" /></span>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">{t('Obuna va to‘lov sozlamalari')}</h2>
              <p className="text-[10px] text-slate-400">{t('Tarif, to‘lov davri, amal qilish muddati va karta rekvizitlari')}</p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {company.subscription.trial && (
              <div className="sm:col-span-2">
                <span className="label">{t('Sinov holati')}</span>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setSubscription((current) => ({ ...current, trial: true }))}
                    className={`rounded-xl border p-3 text-xs font-extrabold transition ${subscription.trial ? 'border-electric bg-blue-50 text-electric ring-2 ring-electric/10' : 'border-slate-200 bg-white text-slate-500'}`}>
                    {t('Demo · 14 kunlik sinov')}
                  </button>
                  <button type="button" onClick={() => setSubscription((current) => ({ ...current, trial: false, paidThrough: nextPeriodDate(current.billingPeriod) }))}
                    className={`rounded-xl border p-3 text-xs font-extrabold transition ${!subscription.trial ? 'border-electric bg-blue-50 text-electric ring-2 ring-electric/10' : 'border-slate-200 bg-white text-slate-500'}`}>
                    {t('Pullik tarifga o‘tkazish')}
                  </button>
                </div>
                {subscription.trial && <p className="mt-2 text-[11px] leading-5 text-slate-500">{t('Sinov')} {dateUz(company.subscription.paidThrough)} {t('kuni tugaydi. Markaz yoqqan bo‘lsa, pullik tarifga o‘tkazib, tanlangan tarif bo‘yicha to‘lovni kiriting.')}</p>}
              </div>
            )}
            <Field label="Tarif">
              <ButtonSelect value={subscription.planId} onChange={(event) => {
                const plan = plans.find((item) => item.id === event.target.value)
                setSubscription((current) => ({ ...current, planId: event.target.value, monthlyFee: plan?.monthlyPrice ?? current.monthlyFee }))
              }} options={[{ value: '', label: t('Maxsus narx') }, ...plans.map((plan) => ({ value: plan.id, label: `${plan.name} · ${money(plan.monthlyPrice)} / ${t('oy')}` }))]} />
            </Field>
            <Field label="Oylik narx (so‘m)"><MoneyInput className="input" value={subscription.monthlyFee} onValueChange={(value) => setSubscription((current) => ({ ...current, monthlyFee: value, planId: '' }))} /></Field>
            <div className="sm:col-span-2">
              <span className="label">{t('To‘lov davri')}</span>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { value: 'monthly', label: t('Oylik') },
                  { value: 'yearly', label: `${t('Yillik')}${yearlyDiscount ? ` · ${yearlyDiscount}% ${t('chegirma')}` : ''}` }
                ].map((item) => (
                  <button type="button" key={item.value} onClick={() => setSubscription((current) => ({
                    ...current,
                    billingPeriod: item.value,
                    ...(!current.trial ? { paidThrough: nextPeriodDate(item.value) } : {})
                  }))}
                    className={`rounded-xl border p-3 text-xs font-extrabold transition ${subscription.billingPeriod === item.value ? 'border-electric bg-blue-50 text-electric ring-2 ring-electric/10' : 'border-slate-200 bg-white text-slate-500 hover:border-electric/40'}`}>
                    {item.label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] font-semibold text-slate-500">
                {t('Keyingi to‘lov:')} {money(subscription.billingPeriod === 'yearly'
                  ? Math.round((Number(subscription.monthlyFee || 0) * 12 * (1 - yearlyDiscount / 100)) / 1000) * 1000
                  : Number(subscription.monthlyFee || 0))}
              </p>
              <p className="mt-1 text-[10px] text-slate-400">
                {t('Limit:')} {(plans.find((plan) => plan.id === subscription.planId)?.maxStudents ?? company.subscription.maxStudents) || t('cheksiz')} {t('o‘quvchi')} · {(plans.find((plan) => plan.id === subscription.planId)?.maxTeachers ?? company.subscription.maxTeachers) || t('cheksiz')} {t('o‘qituvchi')}
                {' '}· {(plans.find((plan) => plan.id === subscription.planId)?.maxBranches ?? company.subscription.maxBranches) || t('cheksiz')} {t('filial')}
              </p>
            </div>
            <div><span className="label">{t(subscription.trial ? 'Demo tugash sanasi' : 'To‘langan muddat')}</span><DatePicker value={subscription.paidThrough} disabled={subscription.trial} onChange={(value) => setSubscription((current) => ({ ...current, paidThrough: value }))} /></div>
            <Field label="Karta raqami"><input className="input" value={subscription.cardNumber} onChange={(e) => setSubscription({ ...subscription, cardNumber: e.target.value })} /></Field>
            <Field label="Karta egasi"><input className="input" value={subscription.cardholderName} onChange={(e) => setSubscription({ ...subscription, cardholderName: e.target.value })} /></Field>
            <Field label="To‘lov izohi" className="sm:col-span-2"><input className="input" value={subscription.note} onChange={(e) => setSubscription({ ...subscription, note: e.target.value })} /></Field>
          </div>
          {!company.subscription.active && !company.subscription.frozen && (
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] leading-5 text-amber-800">
              <LuCircleAlert className="mt-0.5 h-4 w-4 shrink-0" />{t('Obuna tugagan: rahbar, menejer va xodimlar faqat to‘lov sahifasini ko‘ra oladi.')}
            </div>
          )}
          <button type="submit" disabled={savingSubscription} className="btn-primary mt-4 w-full sm:w-auto">
            {savingSubscription ? <Spinner className="h-4 w-4" /> : <LuCheck className="h-4 w-4" />}
            {t('Obunani saqlash')}
          </button>
        </form>

        <form onSubmit={saveProfile} className="card p-5">
          <div className="mb-4 flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-50 text-electric"><LuSettings className="h-4 w-4" /></span>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">{t('Markaz profili')}</h2>
              <p className="text-[10px] text-slate-400">{t('Nomi, manzili, telefoni va holati')}</p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Markaz nomi"><input className="input" value={profile.companyName} onChange={(e) => setProfile({ ...profile, companyName: e.target.value })} /></Field>
            <Field label="Turi / yorliq"><input className="input" value={profile.label} onChange={(e) => setProfile({ ...profile, label: e.target.value })} /></Field>
            <Field label="Telefon"><input className="input" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /></Field>
            <Field label="Holat"><ButtonSelect value={profile.status} onChange={(event) => setProfile({ ...profile, status: event.target.value })} options={[{ value: 'active', label: 'Faol' }, { value: 'disabled', label: 'To‘xtatilgan' }]} /></Field>
            <Field label="Manzil" className="sm:col-span-2"><input className="input" value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} /></Field>
          </div>
          <button type="submit" disabled={savingProfile} className="btn-dark mt-4 w-full sm:w-auto">
            {savingProfile ? <Spinner className="h-4 w-4" /> : <LuCheck className="h-4 w-4" />}
            {t('Profilni saqlash')}
          </button>
        </form>
      </div>

      <div className="card mt-4 overflow-hidden">
        <div className="flex flex-col gap-2 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">{t('Xodimlar hisoblari')}</h2>
            <p className="mt-0.5 text-xs text-slate-400">{t('Rahbar va uning jamoasi. Parolni tiklash — bir martalik ko‘rsatiladi.')}</p>
          </div>
          <span className="badge bg-slate-100 text-slate-500">{users.length} {t('hisob')}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-left">
            <thead className="bg-slate-50/80">
              <tr className="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">
                <th className="px-5 py-3">{t('Xodim')}</th>
                <th className="px-5 py-3">{t('Login')}</th>
                <th className="px-5 py-3">{t('Rol')}</th>
                <th className="px-5 py-3">{t('Telefon')}</th>
                <th className="px-5 py-3">{t('Oxirgi kirish')}</th>
                <th className="px-5 py-3 text-right">{t('Amallar')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((user) => (
                <tr key={user.id} className="text-xs">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-electric to-sky text-[10px] font-extrabold text-white">{user.fullName?.slice(0, 1)}</span>
                      <span className="font-bold text-slate-800">{user.fullName}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 font-mono text-[11px] text-slate-500">{user.login}</td>
                  <td className="px-5 py-3.5"><span className="badge bg-blue-50 text-electric">{t(ROLE_LABELS[user.role])}</span></td>
                  <td className="px-5 py-3.5 text-slate-500">{user.phone || '—'}</td>
                  <td className="px-5 py-3.5 text-slate-400">{user.lastLoginAt ? dateTimeUz(user.lastLoginAt) : t('Kirmagan')}</td>
                  <td className="px-5 py-3.5">
                    <div className="flex justify-end gap-1.5">
                      <button type="button" onClick={() => setResetConfirm(user)} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:border-electric/30 hover:text-electric" title={t('Parolni tiklash')}><LuKeyRound className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={() => setDeleteUser(user)} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-500" title={t('Hisobni o‘chirish')}><LuTrash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr><td colSpan="6" className="px-5 py-8 text-center text-xs text-slate-400">{t('Xodimlar mavjud emas.')}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">{t('To‘lov tarixi')}</h2>
              <p className="mt-0.5 text-xs text-slate-400">{t('Markaz yuborgan cheklar')}</p>
            </div>
            <Link to="/owner/tolovlar" className="text-xs font-bold text-electric">{t('Barchasi')}</Link>
          </div>
          <div className="mt-3 space-y-2">
            {payments.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">{t('Hali to‘lov yuborilmagan.')}</p>
            ) : payments.slice(0, 5).map((payment) => (
              <div key={payment.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                <div>
                  <p className="text-xs font-extrabold text-slate-800">{money(payment.amount)}</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">{dateTimeUz(payment.submittedAt)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={payment.status} map={BILLING_STATUS} />
                  {payment.receiptFile && (
                    <button type="button" onClick={() => previewReceipt(`/owner/payments/${payment.id}/receipt`).catch((err) => handleError(err, false))} className="grid h-7 w-7 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-electric" title={t('Chekni ochish')}><LuFileText className="h-3.5 w-3.5" /></button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <h2 className="text-base font-extrabold text-slate-900">{t('Obuna tarixi')}</h2>
          <p className="mt-0.5 text-xs text-slate-400">{t('Amal qilish muddati o‘zgarishlari')}</p>
          <div className="mt-3 space-y-2">
            {(company.subscription.paymentDetails ? [] : []).length === 0 && (
              <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-700">{t('Joriy holat')}</p>
                  <span className={`badge ${company.subscription.frozen ? 'bg-amber-100 text-amber-800' : company.subscription.active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>{t(company.subscription.frozen ? 'Obuna muzlatilgan' : company.subscription.active ? 'Faol' : 'Tugagan')}</span>
                </div>
                <p className="mt-1.5 text-[10px] text-slate-400">{t('To‘langan muddat:')} {dateUz(company.subscription.paidThrough)}</p>
              </div>
            )}
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-100 p-3">
                <p className="text-[10px] text-slate-400">{t('Karta raqami')}</p>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold text-slate-700">{subscription.cardNumber || '—'}</span>
                  {subscription.cardNumber && <CopyButton value={subscription.cardNumber} label="" />}
                </div>
              </div>
              <div className="rounded-xl border border-slate-100 p-3">
                <p className="text-[10px] text-slate-400">{t('Karta egasi')}</p>
                <p className="mt-1 text-[11px] font-bold text-slate-700">{subscription.cardholderName || '—'}</p>
              </div>
            </div>
            <div className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-[11px] leading-5 text-blue-700">
              {t('To‘lovni')} <Link to="/owner/tolovlar" className="font-bold underline">{t('To‘lovlar bo‘limida')}</Link> {t('tasdiqlang yoki rad eting. Tasdiqlanganda obuna avtomatik 1 oyga uzayadi.')}
            </div>
          </div>
        </div>
      </div>

      <Modal
        open={Boolean(resetConfirm)}
        onClose={() => setResetConfirm(null)}
        title={t('Parolni tiklash')}
        description={t('Yangi vaqtinchalik parol yaratiladi va faqat bir marta ko‘rsatiladi. Foydalanuvchining barcha sessiyalari yopiladi.')}
        size="sm"
        footer={
          <>
            <button type="button" className="btn-light" onClick={() => setResetConfirm(null)}>{t('Bekor qilish')}</button>
            <button type="button" disabled={busy} className="btn-primary" onClick={() => resetPassword(resetConfirm)}>
              {busy && <Spinner className="h-4 w-4" />}
              {t('Parolni yaratish')}
            </button>
          </>
        }
      >
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-sm font-extrabold text-slate-800">{resetConfirm?.fullName}</p>
          <p className="mt-1 text-xs text-slate-500">{t('Login:')} <span className="font-mono font-bold">{resetConfirm?.login}</span></p>
        </div>
      </Modal>

      <CredentialModal open={Boolean(credentials)} credentials={credentials} onClose={() => setCredentials(null)} title={t('Vaqtinchalik parol')} />

      <ConfirmDialog
        open={Boolean(deleteUser)}
        onClose={() => setDeleteUser(null)}
        onConfirm={removeUser}
        loading={busy}
        title={t('Hisobni o‘chirish')}
        description={`${deleteUser?.fullName || ''} ${t('hisobi o‘chiriladi va login boshqa hisob uchun bo‘shatiladi.')}`}
      />

      <ConfirmDialog
        open={deleteCompany}
        onClose={() => setDeleteCompany(false)}
        onConfirm={removeCompany}
        loading={busy}
        title={t('Markazni o‘chirish')}
        description={t('Markaz va unga tegishli barcha foydalanuvchilar o‘chiriladi. Bu amalni qaytarish mumkin emas.')}
      />

      <Modal
        open={freezeConfirm}
        onClose={() => setFreezeConfirm(false)}
        title={t(company.subscription.frozen ? 'Muzlatilgan obunani davom ettirish' : 'Obunani muzlatish')}
        description={t(company.subscription.frozen ? 'Muzlatilgan obunani davom ettirmoqchimisiz?' : 'Obunani muzlatmoqchimisiz?')}
        size="sm"
        footer={
          <>
            <button type="button" className="btn-light" onClick={() => setFreezeConfirm(false)}>{t('Bekor qilish')}</button>
            <button
              type="button"
              onClick={toggleSubscriptionFreeze}
              disabled={savingFreeze}
              className={company.subscription.frozen ? 'btn-primary' : 'btn-danger'}
            >
              {savingFreeze && <Spinner className="h-4 w-4" />}
              {t(company.subscription.frozen ? 'Davom ettirish' : 'Muzlatish')}
            </button>
          </>
        }
      >
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-medium text-amber-800">
          <LuCircleAlert className="mt-0.5 h-5 w-5 shrink-0" />
          <p>{t(company.subscription.frozen
            ? 'Davom ettirilganda muzlatilgan kunlar to‘langan muddatga qo‘shiladi.'
            : 'Obuna muzlatilganda markaz foydalanuvchilarining platformaga kirishi vaqtincha to‘xtaydi. Davom ettirilganda pauza kunlari to‘langan muddatga qo‘shiladi.')}</p>
        </div>
      </Modal>
    </div>
  )
}
