import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { api } from '../lib/api.js'
import MoneyInput from '../components/MoneyInput.jsx'
import TelegramAccountCard from '../components/TelegramAccountCard.jsx'
import { handleError } from '../lib/handleError.js'
import { PageHeader, PageLoader, ErrorState, Field, Spinner, CopyButton } from '../components/ui.jsx'
import { PLAN_MODULE_GROUPS, planModuleEnabled } from '../lib/planModules.js'
import { useLanguage } from '../lib/language.jsx'
import {
  LuSettings, LuBuilding2, LuPhone, LuCreditCard, LuSave, LuExternalLink, LuCheck,
  LuGlobe, LuMail, LuMapPin, LuClock3, LuInstagram, LuSend, LuMonitorDown, LuHeadphones
} from 'react-icons/lu'

const UBUNTU_APP_URL = 'https://github.com/nematjonov-555/edumarkaz/releases/latest/download/EduNur.AppImage'

const empty = {
  brandName: '',
  tagline: '',
  phone: '',
  secondaryPhone: '',
  email: '',
  telegram: '',
  supportTelegramLink: 'https://t.me/edumarkaz_support',
  ownerContactLink: '',
  address: '',
  workingHours: '',
  instagram: '',
  cardNumber: '',
  cardholderName: '',
  paymentNote: '',
  companyLabel: 'markaz',
  pricingTitle: '',
  pricingDescription: '',
  pricingMonthlyLabel: '',
  pricingYearlyLabel: '',
  pricingYearlyDiscount: 15,
  pricingFootnote: '',
  pricingEnabled: true,
  pricingPlans: []
}

export default function OwnerSettings() {
  const { t } = useLanguage()
  const [form, setForm] = useState(empty)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [autoSaving, setAutoSaving] = useState(false)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api('/owner/settings')
      setForm({ ...empty, ...data.settings })
    } catch (err) {
      setError(handleError(err, false))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      const data = await api('/owner/settings', { method: 'PUT', body: form })
      setForm({ ...empty, ...data.settings })
      window.dispatchEvent(new CustomEvent('edumarkaz:support-link-updated', { detail: data.settings.supportTelegramLink }))
      toast.success(data.message)
    } catch (err) {
      handleError(err, false)
    } finally {
      setSaving(false)
    }
  }

  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value })
  const setPlan = (index, key, value) => {
    setForm((current) => ({
      ...current,
      pricingPlans: current.pricingPlans.map((plan, planIndex) => planIndex === index
        ? { ...plan, [key]: value, ...(key === 'studentPortal' && !value ? { educoin: false } : {}) }
        : plan)
    }))
  }
  const autoSavePlans = async (plans, previousPlans) => {
    setAutoSaving(true)
    try {
      const data = await api('/owner/settings', { method: 'PUT', body: { pricingPlans: plans } })
      setForm((current) => ({ ...current, pricingPlans: data.settings.pricingPlans }))
      toast.success(t('Tarif imkoniyatlari saqlandi.'))
    } catch (err) {
      setForm((current) => ({ ...current, pricingPlans: previousPlans }))
      handleError(err, false)
    } finally {
      setAutoSaving(false)
    }
  }
  const setPlanModule = (index, key, value) => {
    const previousPlans = form.pricingPlans
    const pricingPlans = previousPlans.map((plan, planIndex) => {
      if (planIndex !== index) return plan
      const modules = { ...(plan.modules || {}), [key]: value }
      const next = { ...plan, modules }
      if (key === 'studentPortal') {
        next.studentPortal = value
        if (!value) {
          next.educoin = false
          modules.educoin = false
        }
      }
      if (key === 'educoin') {
        next.educoin = value
        if (value) {
          next.studentPortal = true
          modules.studentPortal = true
        }
      }
      if (key === 'faceAttendance') next.faceAttendance = value
      return next
    })
    setForm((current) => ({ ...current, pricingPlans }))
    autoSavePlans(pricingPlans, previousPlans)
  }
  const removePlan = (index) => {
    setForm((current) => ({ ...current, pricingPlans: current.pricingPlans.filter((_, planIndex) => planIndex !== index) }))
  }
  const addPlan = () => {
    const id = globalThis.crypto?.randomUUID?.() || `plan-${Date.now()}`
    setForm((current) => ({
      ...current,
      pricingEnabled: true,
      pricingPlans: [...current.pricingPlans, {
        id,
        name: 'Yangi tarif',
        description: '',
        monthlyPrice: 0,
        maxStudents: 0,
        maxTeachers: 0,
        maxBranches: 0,
        faceAttendance: false,
        studentPortal: false,
        educoin: false,
        modules: {},
        features: [],
        cta: 'Tanlash',
        popular: false,
        badge: 'Eng ommabop'
      }]
    }))
  }

  if (loading) return <PageLoader label={t('Sayt sozlamalari yuklanmoqda...')} />
  if (error) return <ErrorState message={error} onRetry={load} />

  return (
    <div>
      <form onSubmit={submit}>
      <PageHeader
        eyebrow={t('Sayt sozlamalari')}
        title={t('Ommaviy ma’lumotlar va to‘lov rekvizitlari')}
        description={t('Bu ma’lumotlar landing sahifada, bog‘lanish bo‘limida va to‘lov sahifasida ko‘rsatiladi.')}
        action={
          <div className="flex gap-2">
            <a href="/" target="_blank" rel="noreferrer" className="btn-light"><LuExternalLink className="h-4 w-4" />{t('Saytni ko‘rish')}</a>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? <Spinner className="h-4 w-4" /> : <LuSave className="h-4 w-4" />}
              {t('Saqlash')}
            </button>
          </div>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1.25fr_.75fr]">
        <div className="space-y-4">
          <div className="card p-5">
            <div className="mb-4 flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-50 text-electric"><LuGlobe className="h-4 w-4" /></span>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">{t('Brend va asosiy matnlar')}</h2>
                <p className="text-[10px] text-slate-400">{t('Landing sahifa hero qismida ko‘rinadi')}</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('Brend nomi')}><input className="input" value={form.brandName} onChange={set('brandName')} /></Field>
              <Field label={t('Markaz yorlig‘i')}><input className="input" placeholder={t('markaz / do‘kon')} value={form.companyLabel} onChange={set('companyLabel')} /></Field>
              <Field label={t('Shior / tavsif')} className="sm:col-span-2"><input className="input" value={form.tagline} onChange={set('tagline')} /></Field>
              <p className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-[11px] leading-5 text-blue-700 sm:col-span-2">
                {t('Landing sahifadagi markaz, o‘quvchi va shaharlar soni bazadagi haqiqiy ma’lumotlardan avtomatik hisoblanadi.')}
              </p>
            </div>
          </div>

          <div className="card p-5">
            <div className="mb-4 flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-sky-50 text-sky-600"><LuHeadphones className="h-4 w-4" /></span>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">{t('Qo‘llab-quvvatlash tugmasi')}</h2>
                <p className="text-[10px] text-slate-400">{t('Ilovadagi qo‘llab-quvvatlash tugmasi shu Telegram manzilini ochadi.')}</p>
              </div>
            </div>
            <Field label={t('Qo‘llab-quvvatlash Telegram havolasi *')} hint={t('Shaxsiy Telegram profilingiz yoki username havolasini kiriting.')}>
              <input type="url" className="input" placeholder="https://t.me/username" value={form.supportTelegramLink} onChange={set('supportTelegramLink')} required />
            </Field>
          </div>

          <div className="card p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">{t('Landing sahifa tariflari')}</h2>
                <p className="mt-1 text-[10px] text-slate-400">{t('Narxlar, matnlar, imtiyozlar va yillik chegirma shu yerda boshqariladi.')}</p>
              </div>
              <div className="flex items-center gap-3">
                {autoSaving && <span className="flex items-center gap-1.5 text-[10px] font-bold text-blue-600"><Spinner className="h-3.5 w-3.5" />{t('Saqlanmoqda...')}</span>}
                <button type="button" onClick={addPlan} className="btn-light h-9 text-xs">{t('Tarif qo‘shish')}</button>
              </div>
            </div>
            <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
              <div>
                <p className="text-xs font-extrabold text-slate-800">{t('Barcha tariflarni butunlay tekin qilish')}</p>
                <p className="mt-1 text-[10px] leading-5 text-slate-500">{t('Yoqilsa: landing’da narxlar/obuna bo‘limlari yashiriladi va “Bepul ro‘yxatdan o‘tish” orqali cheksiz markaz ochiladi.')}</p>
              </div>
              <button type="button" role="switch" aria-checked={!form.pricingEnabled} aria-label={t('Barcha tariflarni butunlay tekin qilish')} onClick={() => setForm((current) => ({ ...current, pricingEnabled: !current.pricingEnabled }))} className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${!form.pricingEnabled ? 'bg-emerald-500' : 'bg-slate-300'}`}>
                <span className={`absolute left-0 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${!form.pricingEnabled ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </button>
            </div>
            {!form.pricingEnabled ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">
                {t('Bepul rejim yoqilgan. Yangi markazlar /bepul orqali ro‘yxatdan o‘tadi va cheksiz foydalanadi.')}
              </div>
            ) : (<>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('Bo‘lim sarlavhasi')}><input className="input" value={form.pricingTitle} onChange={set('pricingTitle')} /></Field>
              <Field label={t('Yillik chegirma (%)')}><input type="number" min="0" max="100" className="input" value={form.pricingYearlyDiscount} onChange={set('pricingYearlyDiscount')} /></Field>
              <Field label={t('Tavsif')} className="sm:col-span-2"><textarea className="input min-h-[72px] resize-y" value={form.pricingDescription} onChange={set('pricingDescription')} /></Field>
              <Field label={t('Oylik tugma matni')}><input className="input" value={form.pricingMonthlyLabel} onChange={set('pricingMonthlyLabel')} /></Field>
              <Field label={t('Yillik tugma matni')}><input className="input" value={form.pricingYearlyLabel} onChange={set('pricingYearlyLabel')} /></Field>
              <Field label={t('Pastki izoh')} className="sm:col-span-2"><input className="input" value={form.pricingFootnote} onChange={set('pricingFootnote')} /></Field>
            </div>
            <div className="mt-4 space-y-3">
              {form.pricingPlans.map((plan, index) => (
                <div key={plan.id} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs font-extrabold text-slate-700">{t('Tarif')} {index + 1}</p>
                    <button type="button" onClick={() => removePlan(index)} disabled={form.pricingPlans.length === 1} className="text-xs font-bold text-red-500 disabled:opacity-40">{t('O‘chirish')}</button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label={t('Nomi')}><input className="input" value={plan.name} onChange={(event) => setPlan(index, 'name', event.target.value)} required /></Field>
                    <Field label={t('Oylik narx (so‘m)')}><MoneyInput className="input" value={plan.monthlyPrice} onValueChange={(value) => setPlan(index, 'monthlyPrice', value)} required /></Field>
                    <Field label={t('Maksimal o‘quvchi soni')} hint={t('0 — cheklanmagan')}><input type="number" min="0" step="1" className="input" value={plan.maxStudents ?? 0} onChange={(event) => setPlan(index, 'maxStudents', event.target.value)} required /></Field>
                    <Field label={t('Maksimal o‘qituvchi soni')} hint={t('0 — cheklanmagan')}><input type="number" min="0" step="1" className="input" value={plan.maxTeachers ?? 0} onChange={(event) => setPlan(index, 'maxTeachers', event.target.value)} required /></Field>
                    <Field label={t('Maksimal filial soni')} hint={t('0 — cheklanmagan')}><input type="number" min="0" step="1" className="input" value={plan.maxBranches ?? 0} onChange={(event) => setPlan(index, 'maxBranches', event.target.value)} required /></Field>
                    <div className="space-y-3 sm:col-span-2">
                      <p className="text-xs font-extrabold text-slate-700">{t('Tarifdagi imkoniyatlar')}</p>
                      {PLAN_MODULE_GROUPS.map((group) => (
                        <div key={group.title} className="rounded-xl border border-slate-200 bg-white p-3">
                          <p className="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">{t(group.title)}</p>
                          <div className="mt-2 grid gap-2 sm:grid-cols-2">
                            {group.items.map((item) => {
                              const enabled = planModuleEnabled(plan, item.key)
                              const disabled = item.key === 'educoin' && !planModuleEnabled(plan, 'studentPortal')
                              return (
                                <div key={item.key} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
                                  <span className={`text-[11px] font-semibold ${disabled ? 'text-slate-400' : 'text-slate-600'}`}>{t(item.label)}</span>
                                  <button type="button" role="switch" aria-checked={enabled} aria-label={item.label} disabled={disabled || autoSaving} onClick={() => setPlanModule(index, item.key, !enabled)} className={`relative h-5 w-9 shrink-0 rounded-full transition-colors disabled:opacity-40 ${enabled ? 'bg-blue-600' : 'bg-slate-300'}`}>
                                    <span className={`absolute left-0 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${enabled ? 'translate-x-4' : 'translate-x-0.5'}`} />
                                  </button>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                    <Field label={t('Tavsif')} className="sm:col-span-2"><input className="input" value={plan.description} onChange={(event) => setPlan(index, 'description', event.target.value)} /></Field>
                    <Field label={t('Tugma matni')}><input className="input" value={plan.cta} onChange={(event) => setPlan(index, 'cta', event.target.value)} /></Field>
                    <Field label={t('Tanlangan tarif belgisi')}><input className="input" value={plan.badge} onChange={(event) => setPlan(index, 'badge', event.target.value)} /></Field>
                    <Field label={t('Xususiyatlar (har birini yangi qatordan)')} className="sm:col-span-2">
                      <textarea className="input min-h-[100px] resize-y" value={plan.features.join('\n')} onChange={(event) => setPlan(index, 'features', event.target.value.split('\n'))} />
                    </Field>
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 sm:col-span-2">
                      <input type="checkbox" checked={Boolean(plan.popular)} onChange={(event) => setPlan(index, 'popular', event.target.checked)} />
                      {t('Eng ommabop tarif sifatida ajratib ko‘rsatish')}
                    </label>
                  </div>
                </div>
              ))}
            </div>
            </>)}
          </div>

          <div className="card p-5">
            <div className="mb-4 flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-50 text-emerald-600"><LuPhone className="h-4 w-4" /></span>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">{t('Bog‘lanish ma’lumotlari')}</h2>
                <p className="text-[10px] text-slate-400">{t('Footer, kontakt bo‘limi va to‘lov sahifasidagi “Bog‘lanish” tugmasi')}</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('Asosiy telefon')}><input className="input" value={form.phone} onChange={set('phone')} /></Field>
              <Field label={t('Qo‘shimcha telefon')}><input className="input" value={form.secondaryPhone} onChange={set('secondaryPhone')} /></Field>
              <Field label={t('Email')}><input type="email" className="input" value={form.email} onChange={set('email')} /></Field>
              <Field label={t('Ish vaqti')}><input className="input" value={form.workingHours} onChange={set('workingHours')} /></Field>
              <Field label={t('Telegram havolasi')}><input className="input" value={form.telegram} onChange={set('telegram')} /></Field>
              <Field label={t('Instagram havolasi')}><input className="input" value={form.instagram} onChange={set('instagram')} /></Field>
              <Field label={t('Manzil')} className="sm:col-span-2"><input className="input" value={form.address} onChange={set('address')} /></Field>
              <Field label={t('Shaxsiy bog‘lanish havolasi *')} hint={t('To‘lov sahifasidagi “Bog‘lanish” tugmasi shu manzilni ochadi.')} className="sm:col-span-2">
                <input className="input" placeholder="https://t.me/..." value={form.ownerContactLink} onChange={set('ownerContactLink')} />
              </Field>
            </div>
          </div>

          <div className="card p-5">
            <div className="mb-4 flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-600"><LuCreditCard className="h-4 w-4" /></span>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">{t('Standart to‘lov rekvizitlari')}</h2>
                <p className="text-[10px] text-slate-400">{t('Har bir markaz uchun alohida rekvizit kiritilmagan bo‘lsa, shular ishlatiladi')}</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('Karta raqami')}><input className="input" value={form.cardNumber} onChange={set('cardNumber')} /></Field>
              <Field label={t('Karta egasi')}><input className="input" value={form.cardholderName} onChange={set('cardholderName')} /></Field>
              <Field label={t('To‘lov izohi')} className="sm:col-span-2"><input className="input" value={form.paymentNote} onChange={set('paymentNote')} /></Field>
            </div>
            <p className="mt-3 rounded-xl border border-blue-100 bg-blue-50 p-3 text-[11px] leading-5 text-blue-700">
              {t('Har bir markazning individual karta ma’lumotini “Markazlar” → markaz sahifasida o‘zgartirishingiz mumkin.')}
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="card overflow-hidden">
            <div className="bg-[#071122] p-5 text-white">
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.15em] text-sky"><LuBuilding2 className="h-3.5 w-3.5" />{t('Ommaviy profil')}</div>
              <p className="mt-3 text-xl font-extrabold">{form.brandName || 'EduNur'}</p>
              <p className="mt-1 text-xs leading-5 text-white/40">{form.tagline}</p>
            </div>
            <div className="space-y-3 p-5 text-xs">
              <p className="flex items-start gap-2 text-slate-600"><LuPhone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-electric" />{form.phone}</p>
              <p className="flex items-start gap-2 text-slate-600"><LuMail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-electric" />{form.email}</p>
              <p className="flex items-start gap-2 text-slate-600"><LuMapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-electric" />{form.address}</p>
              <p className="flex items-start gap-2 text-slate-600"><LuClock3 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-electric" />{form.workingHours}</p>
              <div className="flex gap-2 border-t border-slate-100 pt-3">
                <a href={form.ownerContactLink || form.telegram} target="_blank" rel="noreferrer" className="btn-light flex-1 text-[11px]"><LuSend className="h-3.5 w-3.5" />Telegram</a>
                <a href={form.instagram} target="_blank" rel="noreferrer" className="btn-light flex-1 text-[11px]"><LuInstagram className="h-3.5 w-3.5" />Instagram</a>
              </div>
            </div>
          </div>

          <div className="card p-5">
            <h2 className="text-sm font-extrabold text-slate-900">{t('To‘lov kartasi')}</h2>
            <p className="mt-0.5 text-[10px] text-slate-400">{t('Markazlar to‘lov sahifasida ko‘radi')}</p>
            <div className="mt-3 rounded-2xl bg-gradient-to-br from-[#071122] to-[#0c2247] p-4 text-white">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wide text-white/30">EduNur</span>
                <LuCreditCard className="h-5 w-5 text-sky" />
              </div>
              <p className="mt-5 font-mono text-base font-bold tracking-wider">{form.cardNumber || '8600 0000 0000 0000'}</p>
              <p className="mt-2 text-[10px] font-semibold uppercase text-white/40">{form.cardholderName || 'KARTA EGASI'}</p>
            </div>
            <div className="mt-3 flex items-center justify-between rounded-xl border border-slate-100 p-3">
              <span className="text-[10px] font-semibold text-slate-500">{t('Bog‘lanish havolasi')}</span>
              <CopyButton value={form.ownerContactLink} label={t('Nusxa')} />
            </div>
            <p className="mt-2 break-all text-[10px] text-slate-400">{form.ownerContactLink || t('Havola kiritilmagan')}</p>
          </div>

          <div className="card p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-electric"><LuMonitorDown className="h-5 w-5" /></span>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">{t('Ubuntu kompyuter ilovasi')}</h2>
                <p className="mt-1 text-xs leading-5 text-slate-500">{t('EduNur ilovasining Ubuntu uchun AppImage paketini yuklab oling.')}</p>
              </div>
            </div>
            <a href={UBUNTU_APP_URL} className="btn-light mt-4 w-full justify-center">
              <LuMonitorDown className="h-4 w-4" />{t('Ubuntu AppImage yuklab olish')}
            </a>
          </div>

          <button type="submit" disabled={saving} className="btn-primary w-full">
            {saving ? <Spinner className="h-4 w-4" /> : <LuCheck className="h-4 w-4" />}
            {t('Barcha sozlamalarni saqlash')}
          </button>
        </div>
      </div>
      </form>
      <div className="mt-4">
        <TelegramAccountCard endpoint="/owner/telegram-account" variant="owner" />
      </div>
    </div>
  )
}
