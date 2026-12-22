import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { api } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { useLanguage } from '../lib/language.jsx'
import { dateTimeUz } from '../lib/format.js'
import { Field, Spinner } from './ui.jsx'
import {
  LuCircleCheck, LuKeyRound, LuPhone, LuRefreshCw, LuSend, LuShieldCheck,
  LuTriangleAlert, LuUnplug, LuExternalLink
} from 'react-icons/lu'

export default function TelegramAccountCard({ endpoint = '/company/telegram-account', variant = 'company' }) {
  const { t } = useLanguage()
  const ownerMode = variant === 'owner'
  const [telegram, setTelegram] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [busy, setBusy] = useState('')
  const [form, setForm] = useState({ apiId: '', apiHash: '', phone: '' })
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')

  const load = async () => {
    setLoading(true)
    setLoadError('')
    try {
      const data = await api(endpoint)
      setTelegram(data.telegram)
    } catch (err) {
      setLoadError(handleError(err, false))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const sendCode = async (event) => {
    event.preventDefault()
    if (!form.phone.trim()) return toast.error(t('Telefon raqamini kiriting.'))
    const hasInputCredentials = Boolean(form.apiId.trim() || form.apiHash.trim())
    if (!telegram?.serverCredentials && !hasInputCredentials) {
      return toast.error(t('API ID va API Hash ni kiriting.'))
    }
    if (hasInputCredentials && (!form.apiId.trim() || !form.apiHash.trim())) {
      return toast.error(t('API ID va API Hash ikkalasi kerak.'))
    }
    setBusy('send')
    try {
      const data = await api(`${endpoint}/send-code`, { method: 'POST', body: form })
      setTelegram(data.telegram)
      setCode('')
      setPassword('')
      toast.success(data.message)
    } catch (err) {
      handleError(err, false)
    } finally {
      setBusy('')
    }
  }

  const resendCode = async () => {
    setBusy('resend')
    try {
      const data = await api(`${endpoint}/resend-code`, { method: 'POST' })
      setTelegram(data.telegram)
      setCode('')
      setPassword('')
      toast.success(t(data.message))
    } catch (err) {
      handleError(err, false)
    } finally {
      setBusy('')
    }
  }

  const signIn = async (event) => {
    event.preventDefault()
    const needsPassword = Boolean(telegram?.pending?.requiresPassword)
    if (!needsPassword && !code.trim()) return toast.error(t('Tasdiqlash kodini kiriting.'))
    if (needsPassword && !password) return toast.error(t('Ikki bosqichli parolni kiriting.'))
    setBusy('signin')
    try {
      const data = await api(`${endpoint}/sign-in`, {
        method: 'POST',
        body: { code: needsPassword ? '' : code.trim(), password }
      })
      setTelegram(data.telegram)
      if (data.connected) {
        setForm({ apiId: '', apiHash: '', phone: '' })
        setCode('')
        setPassword('')
        toast.success(data.message)
      } else {
        toast.info(data.message)
      }
    } catch (err) {
      handleError(err, false)
    } finally {
      setBusy('')
    }
  }

  const disconnect = async (pending = false) => {
    const text = pending
      ? t('Telegram ulanish jarayonini bekor qilmoqchimisiz?')
      : ownerMode
        ? t('Telegram akkauntini uzmoqchimisiz? AI avtomatik javob berish to‘xtaydi.')
        : t('Telegram administrator akkauntini uzmoqchimisiz? Guruhlarga avtomatik yuborish to‘xtaydi.')
    if (!window.confirm(text)) return
    setBusy('disconnect')
    try {
      const data = await api(endpoint, { method: 'DELETE' })
      setTelegram(data.telegram)
      setCode('')
      setPassword('')
      toast.success(data.message)
    } catch (err) {
      handleError(err, false)
    } finally {
      setBusy('')
    }
  }

  const field = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  return (
    <div className="card p-5">
      <div className="mb-3 flex items-center gap-2">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-sky-50 text-sky-600"><LuSend className="h-4 w-4" /></span>
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">{ownerMode ? t('Telegram shaxsiy akkaunti') : t('Telegram administrator akkaunti')}</h2>
          <p className="text-[10px] text-slate-400">{ownerMode ? t('Shaxsiy Telegram xabarlariga AI platforma egasi nomidan avtomatik javob beradi') : t('Shaxsiy Telegram akkaunt orqali guruh va takliflarni avtomatlashtirish')}</p>
        </div>
      </div>

      {loading ? (
        <div className="grid min-h-24 place-items-center"><Spinner className="h-5 w-5 text-electric" /></div>
      ) : loadError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <p>{loadError}</p>
          <button type="button" onClick={load} className="btn-light mt-2 text-xs">{t('Qayta urinish')}</button>
        </div>
      ) : telegram ? (
        <>
          {!telegram.encryptionReady && (
            <p className="mb-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-[11px] font-semibold leading-5 text-red-700">
              <LuTriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
              {t("Serverda TELEGRAM_ACCOUNT_SECRET yoki PASSWORD_RESET_SECRET sozlanmagan. Ulanishdan oldin administrator sozlashi kerak.")}
            </p>
          )}
          {ownerMode && telegram.aiConfigured === false && (
            <p className="mb-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] font-semibold leading-5 text-amber-800">
              <LuTriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
              {t('Serverda GEMINI_API_KEY sozlanmagan. AI avtomatik javob ishlamaydi.')}
            </p>
          )}

          {telegram.connected ? (
            <>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-800"><LuCircleCheck className="h-4 w-4" />{t('Akkaunt ulangan')}</p>
                <p className="mt-2 text-sm font-extrabold text-slate-900">{telegram.displayName}</p>
                <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                  {telegram.username ? `@${telegram.username} · ` : ''}{telegram.phoneMasked || telegram.phone}
                </p>
                {ownerMode && telegram.aiConfigured !== false && (
                  <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-1 text-[10px] font-extrabold text-emerald-700">{t('AI avtomatik javob faol')}</p>
                )}
                {telegram.connectedAt && <p className="mt-1 text-[10px] text-slate-400">{t('Ulangan vaqt')}: {dateTimeUz(telegram.connectedAt)}</p>}
                {telegram.connectedByName && <p className="text-[10px] text-slate-400">{ownerMode ? t('Ulangan hisob') : t('Ulangan xodim')}: {telegram.connectedByName}</p>}
              </div>
              <div className="mt-3 rounded-xl bg-slate-50 p-3 text-[11px] leading-5 text-slate-500">
                {ownerMode
                  ? t('Ulangan akkauntga kelgan barcha shaxsiy chatlarga AI javob beradi. Guruh xabarlariga javob berilmaydi. Tungi 23:00–08:00 oralig‘ida “hozir bandman yoki uxlayapman” degan javob yuboriladi.')
                  : t("Guruhlar bo‘limida yangi guruh yaratilganda Telegram guruhi ochiladi, o‘qituvchi qo‘shiladi va o‘quvchilarga taklif havolasi yuboriladi.")}
              </div>
              <div className="mt-3 flex gap-2">
                {!ownerMode && <Link to="/panel/guruhlar" className="btn-light flex-1 text-xs"><LuExternalLink className="h-3.5 w-3.5" />{t('Guruhlarga o‘tish')}</Link>}
                <button type="button" onClick={() => disconnect(false)} disabled={busy === 'disconnect'} className="btn-danger flex-1 text-xs">
                  {busy === 'disconnect' ? <Spinner className="h-3.5 w-3.5" /> : <LuUnplug className="h-3.5 w-3.5" />}
                  {t('Akkauntni uzish')}
                </button>
              </div>
            </>
          ) : telegram.pending ? (
            <form onSubmit={signIn} className="grid gap-3">
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] leading-5 text-amber-800">
                <p className="font-extrabold">{t('Tasdiqlash kodi yuborildi')}: {telegram.pending.phone}</p>
                <p className="mt-1">
                  {telegram.pending.requiresPassword
                    ? t('Ikki bosqichli parolingizni kiriting.')
                    : t('Telegram ilovangizga kelgan kodni kiriting.')}
                </p>
              </div>
              {!telegram.pending.requiresPassword && (
                <Field label={t('Tasdiqlash kodi *')}>
                  <input className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={code} onChange={(event) => setCode(event.target.value)} placeholder="12345" />
                </Field>
              )}
              {telegram.pending.requiresPassword && (
                <Field label={t('Ikki bosqichli parol *')}>
                  <input className="input" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••••" />
                </Field>
              )}
              <button type="submit" disabled={Boolean(busy) || !telegram.encryptionReady} className="btn-primary text-xs">
                {busy === 'signin' ? <Spinner className="h-4 w-4" /> : <LuShieldCheck className="h-4 w-4" />}
                {t('Tasdiqlash')}
              </button>
              <div className="flex gap-2">
                {!telegram.pending.requiresPassword && (
                  <button type="button" onClick={resendCode} disabled={Boolean(busy) || !telegram.encryptionReady} className="btn-light flex-1 text-xs">
                    {busy === 'resend' ? <Spinner className="h-4 w-4" /> : <LuRefreshCw className="h-4 w-4" />}
                    {t('Kodni qayta yuborish')}
                  </button>
                )}
                <button type="button" onClick={() => disconnect(true)} disabled={Boolean(busy)} className="btn-light flex-1 text-xs">
                  {busy === 'disconnect' ? <Spinner className="h-4 w-4" /> : <LuUnplug className="h-4 w-4" />}
                  {t('Bekor qilish')}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={sendCode} className="grid gap-3">
              <div className="rounded-xl bg-slate-50 p-3 text-[11px] leading-5 text-slate-500">
                <p className="flex items-start gap-1.5">
                  <LuKeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-electric" />
                  {t("my.telegram.org saytidan API ID va API Hash oling. Kod shu raqamga ulangan Telegram ilovasiga keladi.")}
                </p>
                {telegram.serverCredentials && (
                  <p className="mt-1.5 font-semibold text-emerald-700">{t("Serverda API ma’lumotlari sozlangan. Bo‘sh qoldirsangiz ular ishlatiladi.")}</p>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={telegram.serverCredentials ? t('API ID (ixtiyoriy)') : `${t('API ID')} *`}>
                  <input className="input" inputMode="numeric" autoComplete="off" value={form.apiId} onChange={field('apiId')} placeholder="1234567" />
                </Field>
                <Field label={telegram.serverCredentials ? t('API Hash (ixtiyoriy)') : `${t('API Hash')} *`}>
                  <input className="input" type="password" autoComplete="off" value={form.apiHash} onChange={field('apiHash')} placeholder="32 ta belgi" />
                </Field>
              </div>
              <Field label={t('Telegram telefon raqami *')}>
                <div className="relative">
                  <LuPhone className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input className="input pl-10" inputMode="tel" autoComplete="tel" value={form.phone} onChange={field('phone')} placeholder="+998 90 123 45 67" />
                </div>
              </Field>
              <button type="submit" disabled={busy === 'send' || !telegram.encryptionReady} className="btn-primary text-xs">
                {busy === 'send' ? <Spinner className="h-4 w-4" /> : <LuSend className="h-4 w-4" />}
                {t('Tasdiqlash kodini yuborish')}
              </button>
              <a href="https://my.telegram.org" target="_blank" rel="noreferrer" className="text-center text-[10px] font-bold text-electric hover:underline">
                {t('my.telegram.org sahifasini ochish')}
              </a>
            </form>
          )}
        </>
      ) : null}
    </div>
  )
}
