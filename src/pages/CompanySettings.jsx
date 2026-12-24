import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { useLanguage } from '../lib/language.jsx'
import { api } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { money, dateUz, ROLE_LABELS } from '../lib/format.js'
import { PageHeader, PageLoader, ErrorState, Field, Spinner, CopyButton } from '../components/ui.jsx'
import AppDownloadPanel from '../components/AppDownloadPanel.jsx'
import TelegramAccountCard from '../components/TelegramAccountCard.jsx'
import TwoFactorCard from '../components/TwoFactorCard.jsx'
import AppLockSettingsCard from '../components/AppLockSettingsCard.jsx'
import AuditLogCard from '../components/AuditLogCard.jsx'
import PasswordChangeModal from '../components/PasswordChangeModal.jsx'
import {
  LuSettings, LuBuilding2, LuSave, LuCreditCard, LuPhone, LuMapPin, LuShieldCheck,
  LuUsersRound, LuCalendarCheck, LuCircleCheck, LuClock3, LuArrowRight, LuExternalLink, LuKeyRound
} from 'react-icons/lu'

export default function CompanySettings() {
  const { t } = useLanguage()
  const { account } = useSelector((state) => state.auth)
  const isBoss = account?.user?.role === 'boshliq'
  const canManageTelegram = ['boshliq', 'menejer'].includes(account?.user?.role)
  const [passwordOpen, setPasswordOpen] = useState(false)

  const [company, setCompany] = useState(null)
  const [settings, setSettings] = useState({})
  const [form, setForm] = useState({ name: '', address: '', phone: '', email: '' })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api('/company/settings')
      setCompany(data.company)
      setSettings(data.settings || {})
      setForm({ name: data.company.name || '', address: data.company.address || '', phone: data.company.phone || '', email: data.company.email || '' })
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
      const data = await api('/company/settings', { method: 'PATCH', body: form })
      toast.success(data.message)
      setCompany(data.company)
    } catch (err) {
      handleError(err, false)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <PageLoader label="Sozlamalar yuklanmoqda..." />
  if (error) return <ErrorState message={error} onRetry={load} />
  if (!company) return null

  const sub = company.subscription || {}
  const telegramGroupsEnabled = Boolean(sub.modules?.telegramGroups)
  const cardNumber = sub.paymentDetails?.cardNumber || settings.cardNumber || ''
  const cardholderName = sub.paymentDetails?.cardholderName || settings.cardholderName || ''

  return (
    <div>
      <PageHeader
        eyebrow="Sozlamalar"
        title="Markaz profili va obuna"
        description="Markaz profili, ilovalar va hisob xavfsizligi sozlamalari."
        action={
          <Link to="/tolov" className="btn-light"><LuCreditCard className="h-4 w-4" />{t('Obuna va to‘lov')}</Link>
        }
      />

      {!isBoss && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs font-semibold text-blue-700">
          <LuShieldCheck className="h-4 w-4" />{t('Profil sozlamalarini faqat markaz rahbari o‘zgartiradi.')}
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[1.15fr_.85fr]">
        <div className="space-y-4">
          <form onSubmit={submit} className="card p-5">
            <div className="mb-4 flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-50 text-electric"><LuBuilding2 className="h-4 w-4" /></span>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">{t('Markaz profili')}</h2>
                <p className="text-[10px] text-slate-400">{t('Landing sahifa va hisobotlarda ishlatiladigan nom')}</p>
              </div>
            </div>
            <div className="grid gap-3">
              <Field label="Markaz nomi *"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} disabled={!isBoss} required /></Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Telefon"><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} disabled={!isBoss} /></Field>
                <Field label="Email *"><input className="input" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} disabled={!isBoss} required /></Field>
                <Field label="Manzil"><input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} disabled={!isBoss} /></Field>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-xl bg-slate-50 p-3"><p className="flex items-center gap-1 text-[9px] font-bold uppercase text-slate-400"><LuUsersRound className="h-3 w-3" />{t('Xodimlar')}</p><p className="mt-1 text-base font-extrabold text-slate-900">{company.userCount}</p></div>
              <div className="rounded-xl bg-slate-50 p-3"><p className="flex items-center gap-1 text-[9px] font-bold uppercase text-slate-400"><LuUsersRound className="h-3 w-3" />{t('O‘quvchi')}</p><p className="mt-1 text-base font-extrabold text-slate-900">{company.studentCount}</p></div>
              <div className="rounded-xl bg-slate-50 p-3"><p className="flex items-center gap-1 text-[9px] font-bold uppercase text-slate-400"><LuCalendarCheck className="h-3 w-3" />{t('Guruh')}</p><p className="mt-1 text-base font-extrabold text-slate-900">{company.groupCount}</p></div>
              <div className="rounded-xl bg-slate-50 p-3"><p className="flex items-center gap-1 text-[9px] font-bold uppercase text-slate-400"><LuBuilding2 className="h-3 w-3" />{t('Filial')}</p><p className="mt-1 text-base font-extrabold text-slate-900">{company.branchCount || 0}/{company.subscription?.maxBranches || '∞'}</p></div>
            </div>
            {isBoss && (
              <button type="submit" disabled={saving} className="btn-primary mt-4">
                {saving ? <Spinner className="h-4 w-4" /> : <LuSave className="h-4 w-4" />}
                {t('Profilni saqlash')}
              </button>
            )}
          </form>

          <div className="card p-5">
            <div className="mb-3 flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-50 text-emerald-600"><LuPhone className="h-4 w-4" /></span>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">{t('Platforma aloqa ma’lumotlari')}</h2>
                <p className="text-[10px] text-slate-400">{t('Platforma egasi tomonidan belgilanadi')}</p>
              </div>
            </div>
            <div className="grid gap-2 text-xs">
              <p className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5"><span className="text-slate-400">{t('Telefon')}</span><span className="font-bold text-slate-700">{settings.phone || '—'}</span></p>
              <p className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5"><span className="text-slate-400">{t('Email')}</span><span className="font-bold text-slate-700">{settings.email || '—'}</span></p>
              <p className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5"><span className="text-slate-400">{t('Ish vaqti')}</span><span className="font-bold text-slate-700">{settings.workingHours || '—'}</span></p>
              <p className="flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2.5"><LuMapPin className="mt-0.5 h-3.5 w-3.5 text-slate-400" /><span className="text-slate-600">{settings.address || t('Manzil kiritilmagan')}</span></p>
            </div>
            {settings.ownerContactLink && (
              <a href={settings.ownerContactLink} target="_blank" rel="noreferrer" className="btn-light mt-3 w-full text-xs"><LuExternalLink className="h-3.5 w-3.5" />{t('Platforma egasi bilan bog‘lanish')}</a>
            )}
          </div>

          {canManageTelegram && telegramGroupsEnabled && <TelegramAccountCard />}
          {canManageTelegram && !telegramGroupsEnabled && (
            <div className="card p-5">
              <div className="mb-2 flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-slate-100 text-slate-500"><LuShieldCheck className="h-4 w-4" /></span>
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">{t('Telegram guruhlar avtomatizatsiyasi')}</h2>
                  <p className="text-[10px] text-slate-400">{t('Tarifga bog‘langan imkoniyat')}</p>
                </div>
              </div>
              <p className="text-[11px] leading-5 text-slate-500">{t('Joriy tarifda guruhlarni Telegramda avtomatik yaratish va sinxronlash yoqilmagan. Tarifni yangilaganingizdan so‘ng administrator akkauntini ulashingiz mumkin.')}</p>
              <Link to="/tolov" className="btn-light mt-3 text-xs">{t('Tarifni ko‘rish')}</Link>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className={`card p-5 ${sub.active ? '' : 'border-red-200'}`}>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900">{t('Obuna holati')}</h2>
              <span className={`badge ${sub.active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>{t(sub.active ? 'Faol' : 'Tugagan')}</span>
            </div>
            <div className="mt-4 rounded-2xl bg-gradient-to-br from-[#071122] to-[#0c2247] p-4 text-white">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wide text-white/30">{t(sub.billingPeriod === 'yearly' ? 'Yillik to‘lov' : 'Oylik obuna')}</span>
                <LuCreditCard className="h-5 w-5 text-sky" />
              </div>
              <p className="mt-3 text-2xl font-extrabold">{money(sub.billingAmount ?? sub.monthlyFee)}</p>
              <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3 text-[10px] font-semibold text-white/50">
                <span>{t('Amal qiladi')}</span>
                <span className="text-white/80">{sub.paidThrough ? dateUz(sub.paidThrough) : '—'}</span>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2.5 text-[11px]">
              <span className="flex items-center gap-1.5 text-slate-500"><LuClock3 className="h-3.5 w-3.5" />{t('Qolgan kun')}</span>
              <span className="font-extrabold text-slate-800">{sub.active ? `${Math.ceil((new Date(`${sub.paidThrough}T23:59:59Z`) - new Date()) / 86400000)} ${t('kun')}` : `0 ${t('kun')}`}</span>
            </div>
            {sub.lastPaymentAt && <p className="mt-2 text-[10px] text-slate-400">{t('Oxirgi to‘lov')}: {dateUz(sub.lastPaymentAt)}</p>}
            <Link to="/tolov" className="btn-primary mt-3 w-full">{t(sub.active ? 'Obunani uzaytirish' : 'To‘lov qilish')} <LuArrowRight className="h-4 w-4" /></Link>
          </div>

          <div className="card p-5">
            <h2 className="text-sm font-extrabold text-slate-900">{t('To‘lov rekvizitlari')}</h2>
            <p className="mt-0.5 text-[10px] text-slate-400">{t('Platforma egasi tomonidan berilgan karta')}</p>
            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="font-mono text-sm font-bold tracking-wider text-slate-800">{cardNumber || t('Karta kiritilmagan')}</p>
              <p className="mt-1 text-[10px] font-semibold uppercase text-slate-400">{cardholderName || '—'}</p>
              {cardNumber && <div className="mt-2"><CopyButton value={cardNumber} label="Kartani nusxalash" /></div>}
            </div>
            {sub.paymentDetails?.note && <p className="mt-2 text-[10px] leading-5 text-slate-400">{sub.paymentDetails.note}</p>}
          </div>

          <div className="card p-5">
            <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900"><LuKeyRound className="h-4 w-4 text-electric" />{t('Xavfsizlik')}</h2>
            <p className="mt-1 text-[11px] leading-5 text-slate-500">{t('Hisobingiz parolini o‘zgartiring. Hisob turi:')} <strong className="text-slate-700">{t(ROLE_LABELS[account?.user?.role])}</strong>.</p>
            <button type="button" onClick={() => setPasswordOpen(true)} className="btn-light mt-3 w-full justify-center"><LuKeyRound className="h-4 w-4" />{t('Parolni almashtirish')}</button>
            <p className="mt-2 flex items-center gap-1 text-[10px] font-semibold text-emerald-600"><LuCircleCheck className="h-3.5 w-3.5" />{t('Sessiyalar serverda xavfsiz saqlanadi')}</p>
          </div>
          <TwoFactorCard />
          <AppLockSettingsCard />
          {isBoss && <AppDownloadPanel enabled={Boolean(sub.modules?.appDownloads)} />}
        </div>
      </div>
      <div className="mt-4">
        <AuditLogCard />
      </div>
      <PasswordChangeModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </div>
  )
}
