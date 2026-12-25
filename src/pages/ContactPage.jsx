import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import PublicHeader from '../components/PublicHeader.jsx'
import PublicFooter from '../components/PublicFooter.jsx'
import { api } from '../lib/api.js'
import { useLanguage } from '../lib/language.jsx'
import {
  LuCheckCheck, LuClock, LuInstagram, LuLoaderCircle, LuMail, LuMapPin, LuPhone, LuSend
} from 'react-icons/lu'

const DEFAULT_SETTINGS = {
  phone: '+998 71 200 07 07',
  email: 'salom@edumarkaz.uz',
  telegram: 'https://t.me/edumarkaz_support',
  instagram: 'https://instagram.com/edumarkaz',
  address: "Toshkent shahri, Amir Temur ko'chasi 108, 4-qavat",
  workingHours: 'Dushanba–Shanba, 09:00–19:00',
  ownerContactLink: ''
}

const IMAGE = 'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=1200&q=80'

export default function ContactPage() {
  const { t } = useLanguage()
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [form, setForm] = useState({ fullName: '', phone: '', telegramUsername: '', centerName: '', message: '' })
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  useEffect(() => {
    api('/public/settings').then((data) => setSettings({ ...DEFAULT_SETTINGS, ...data.settings })).catch(() => {})
  }, [])

  const submit = async (event) => {
    event.preventDefault()
    setLoading(true)
    try {
      const data = await api('/public/contact', { method: 'POST', body: form })
      toast.success(data.message)
      setSent(true)
      setForm({ fullName: '', phone: '', telegramUsername: '', centerName: '', message: '' })
    } catch (error) {
      toast.error(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="landing-bg min-h-screen text-white">
      <PublicHeader active="Bog‘lanish" />
      <main className="section py-16 sm:py-20">
        <div className="mx-auto max-w-3xl text-center">
          <span className="eyebrow">{t('Bog‘lanish')}</span>
          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-white sm:text-5xl">{t('Bepul demo va konsultatsiya')}</h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-white/55 sm:text-base">{t('Formani to‘ldiring yoki qulay kanal orqali bog‘laning. Mutaxassisimiz 30 daqiqa ichida aloqaga chiqadi.')}</p>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-[.9fr_1.1fr]">
          <div>
            <div className="space-y-3">
              {[
                { icon: LuPhone, label: 'Telefon', value: settings.phone, href: `tel:${settings.phone?.replace(/\s/g, '')}` },
                { icon: LuMail, label: 'Email', value: settings.email, href: `mailto:${settings.email}` },
                { icon: LuMapPin, label: 'Manzil', value: settings.address },
                { icon: LuClock, label: 'Ish vaqti', value: settings.workingHours }
              ].map((item) => (
                <div key={item.label} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-electric/15 text-sky"><item.icon className="h-4 w-4" /></span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-white/30">{t(item.label)}</p>
                    {item.href ? <a href={item.href} className="mt-0.5 block break-words text-sm font-bold text-white/75 hover:text-white">{item.value}</a> : <p className="mt-0.5 break-words text-sm font-bold text-white/75">{item.value}</p>}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex gap-2">
              <a href={settings.ownerContactLink || settings.telegram} target="_blank" rel="noreferrer" className="btn-ghost flex-1"><LuSend className="h-4 w-4" />Telegram</a>
              <a href={settings.instagram} target="_blank" rel="noreferrer" className="btn-ghost flex-1"><LuInstagram className="h-4 w-4" />Instagram</a>
            </div>
            <div className="mt-6 overflow-hidden rounded-2xl border border-white/10">
              <img src={IMAGE} alt={t('Konsultatsiya')} className="h-48 w-full object-cover" loading="lazy" />
            </div>
          </div>

          <div className="glass rounded-[26px] p-6 sm:p-8">
            {sent ? (
              <div className="flex min-h-[420px] flex-col items-center justify-center text-center">
                <div className="grid h-16 w-16 place-items-center rounded-2xl bg-emerald-400/10 text-emerald-300"><LuCheckCheck className="h-8 w-8" /></div>
                <p className="mt-5 text-xl font-extrabold text-white">{t('Xabaringiz yuborildi!')}</p>
                <p className="mt-2 max-w-sm text-sm leading-6 text-white/45">{t('Mutaxassisimiz tez orada siz bilan bog‘lanadi. Bizga ishonch bildirganingiz uchun rahmat.')}</p>
                <button type="button" onClick={() => setSent(false)} className="btn-ghost mt-6">{t('Yana xabar yuborish')}</button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="label-dark">{t('To‘liq ism *')}</span>
                    <input className="input-dark" placeholder={t('Ism Familiya')} value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} required />
                  </label>
                  <label className="block">
                    <span className="label-dark">{t('Telefon *')}</span>
                    <input className="input-dark" placeholder="+998 90 123 45 67" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} required />
                  </label>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="label-dark">{t('Markaz nomi')}</span>
                    <input className="input-dark" placeholder={t('Markazingiz nomi')} value={form.centerName} onChange={(event) => setForm({ ...form, centerName: event.target.value })} />
                  </label>
                  <label className="block">
                    <span className="label-dark">{t('Telegram username *')}</span>
                    <input className="input-dark" placeholder="@username" value={form.telegramUsername} onChange={(event) => setForm({ ...form, telegramUsername: event.target.value })} required />
                  </label>
                </div>
                <label className="block">
                  <span className="label-dark">{t('Xabar *')}</span>
                  <textarea className="input-dark min-h-[130px] resize-y" placeholder={t('Qanday masalada yordam kerak?')} value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} required />
                </label>
                <button type="submit" disabled={loading} className="btn-primary h-12 w-full">
                  {loading ? <LuLoaderCircle className="h-4 w-4 animate-spin" /> : <LuSend className="h-4 w-4" />}
                  {loading ? t('Yuborilmoqda...') : t('Xabar yuborish')}
                </button>
                <p className="text-center text-[10px] leading-5 text-white/25">{t('Formani yuborish orqali Maxfiylik siyosatiga rozilik bildirasiz.')}</p>
              </form>
            )}
          </div>
        </div>
      </main>
      <PublicFooter settings={settings} />
    </div>
  )
}
