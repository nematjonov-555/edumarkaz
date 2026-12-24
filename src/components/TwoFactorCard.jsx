import { useEffect, useState } from 'react'
import { useDispatch } from 'react-redux'
import { toast } from 'sonner'
import { QRCodeSVG } from 'qrcode.react'
import { api } from '../lib/api.js'
import { useLanguage } from '../lib/language.jsx'
import { refreshMe } from '../store/authSlice.js'
import { CopyButton, Spinner } from './ui.jsx'
import {
  LuCircleCheck, LuKeyRound, LuShieldCheck, LuTriangleAlert
} from 'react-icons/lu'

export default function TwoFactorCard() {
  const { t } = useLanguage()
  const dispatch = useDispatch()
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [setup, setSetup] = useState(null)
  const [setupMode, setSetupMode] = useState('')
  const [code, setCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [recoveryCodes, setRecoveryCodes] = useState([])
  const [disableOpen, setDisableOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [disableCode, setDisableCode] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const data = await api('/auth/2fa')
      setStatus(data.twoFactor)
    } catch (loadError) {
      setError(loadError.message || '2FA holatini yuklab bo‘lmadi.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const startSetup = async () => {
    setBusy(true)
    setError('')
    try {
      const data = await api('/auth/2fa/setup', { method: 'POST', body: {} })
      setSetup({ secret: data.secret, otpauthUrl: data.otpauthUrl })
      setSetupMode('totp')
      setCode('')
      setRecoveryCodes([])
      setDisableOpen(false)
    } catch (setupError) {
      setError(setupError.message || '2FA sozlashni boshlab bo‘lmadi.')
    } finally {
      setBusy(false)
    }
  }

  const startPasswordSetup = () => {
    setError('')
    setSetup(null)
    setSetupMode('password')
    setNewPassword('')
    setConfirmPassword('')
    setRecoveryCodes([])
    setDisableOpen(false)
  }

  const enablePassword = async (event) => {
    event.preventDefault()
    if (newPassword.length < 6) {
      setError(t('2FA paroli kamida 6 belgidan iborat bo‘lishi kerak.'))
      return
    }
    if (newPassword !== confirmPassword) {
      setError(t('2FA parollari mos kelmadi.'))
      return
    }
    setBusy(true)
    setError('')
    try {
      const data = await api('/auth/2fa/enable-password', {
        method: 'POST',
        body: { password: newPassword, confirmPassword }
      })
      setStatus(data.twoFactor)
      setRecoveryCodes(data.recoveryCodes || [])
      setSetupMode('')
      setNewPassword('')
      setConfirmPassword('')
      dispatch(refreshMe())
      toast.success(data.message || t('2FA paroli yoqildi.'))
    } catch (enableError) {
      setError(enableError.message || '2FA parolini yoqib bo‘lmadi.')
    } finally {
      setBusy(false)
    }
  }

  const confirmSetup = async (event) => {
    event.preventDefault()
    if (!/^\d{6}$/.test(code.trim())) {
      setError(t('6 xonali tasdiqlash kodini kiriting.'))
      return
    }
    setBusy(true)
    setError('')
    try {
      const data = await api('/auth/2fa/enable', { method: 'POST', body: { code: code.trim() } })
      setStatus(data.twoFactor)
      setRecoveryCodes(data.recoveryCodes || [])
      setSetup(null)
      setCode('')
      dispatch(refreshMe())
      toast.success(data.message || t('2FA yoqildi.'))
    } catch (enableError) {
      setError(enableError.message || '2FA ni yoqib bo‘lmadi.')
    } finally {
      setBusy(false)
    }
  }

  const disableTwoFactor = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const data = await api('/auth/2fa/disable', { method: 'POST', body: { password, code: disableCode } })
      setStatus(data.twoFactor)
      setDisableOpen(false)
      setPassword('')
      setDisableCode('')
      dispatch(refreshMe())
      toast.success(data.message || t('2FA o‘chirildi.'))
    } catch (disableError) {
      setError(disableError.message || '2FA ni o‘chirib bo‘lmadi.')
    } finally {
      setBusy(false)
    }
  }

  const cancelSetup = () => {
    setSetup(null)
    setSetupMode('')
    setCode('')
    setNewPassword('')
    setConfirmPassword('')
    setError('')
  }

  return (
    <section className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-electric"><LuShieldCheck className="h-4 w-4" /></span>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">{t('Ikki bosqichli tasdiqlash (2FA)')}</h2>
            <p className="mt-0.5 text-[10px] leading-5 text-slate-400">{t('Autentifikator ilovasi yoki o‘zingiz tanlagan 2FA paroli bilan hisobni qo‘shimcha himoyalang.')}</p>
          </div>
        </div>
        {status && (
          <span className={`badge shrink-0 ${status.enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
            {t(status.enabled ? 'Yoqilgan' : 'O‘chirilgan')}
          </span>
        )}
      </div>

      {loading ? (
        <div className="mt-4 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-3 text-xs font-semibold text-slate-500">
          <Spinner className="h-4 w-4" />{t('Yuklanmoqda...')}
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {status && !status.encryptionReady && (
            <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] leading-5 text-amber-700">
              <LuTriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {t('Serverda 2FA uchun maxfiy kalit sozlanmagan. Administrator bilan bog‘laning.')}
            </p>
          )}

          {recoveryCodes.length > 0 && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-800"><LuCircleCheck className="h-4 w-4" />{t('Zaxira kodlaringiz')}</p>
              <p className="mt-1 text-[10px] leading-5 text-emerald-700">{t('Bu kodlar faqat bir marta ko‘rsatiladi. Telefoningizni yo‘qotsangiz, ular bilan tizimga kirishingiz mumkin.')}</p>
              <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl border border-emerald-200 bg-white p-3 font-mono text-xs font-bold tracking-wide text-slate-700">
                {recoveryCodes.map((recoveryCode) => <span key={recoveryCode}>{recoveryCode}</span>)}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <CopyButton value={recoveryCodes.join('\n')} label="Barchasini nusxalash" />
                <button type="button" onClick={() => setRecoveryCodes([])} className="btn-light text-xs">{t('Saqladim, yopish')}</button>
              </div>
            </div>
          )}

          {status?.enabled && !disableOpen && (
            <>
              <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs">
                <span className="font-semibold text-slate-500">{t('Faol usul')}</span>
                <span className="flex items-center gap-1.5 font-extrabold text-slate-800"><LuKeyRound className="h-3.5 w-3.5 text-emerald-600" />{t(status.method === 'password' ? '2FA paroli + zaxira kodlar' : 'Autentifikator ilovasi + zaxira kodlar')}</span>
              </div>
              <p className="text-[11px] leading-5 text-slate-500">
                {t(status.method === 'password'
                  ? 'Login qilganda hisob parolidan so‘ng 2FA parolingiz yoki zaxira kodingiz so‘raladi. Qolgan zaxira kodlar:'
                  : 'Login qilganda paroldan so‘ng 6 xonali kod yoki zaxira kodi so‘raladi. Qolgan zaxira kodlar:')} <strong className="text-slate-700">{status.recoveryCodesRemaining}</strong>
              </p>
              <button type="button" onClick={() => { setDisableOpen(true); setError(''); setPassword(''); setDisableCode('') }} className="btn-light text-xs text-red-600">
                {t('2FA ni o‘chirish')}
              </button>
            </>
          )}

          {status?.enabled && disableOpen && (
            <form onSubmit={disableTwoFactor} className="rounded-2xl border border-red-200 bg-red-50/50 p-4">
              <p className="text-xs font-extrabold text-red-700">{t('2FA ni o‘chirish')}</p>
              <p className="mt-1 text-[10px] leading-5 text-red-600/80">
                {t(status.method === 'password'
                  ? 'Tasdiqlash uchun joriy parolingiz va 2FA parolingizni (yoki zaxira kodini) kiriting.'
                  : 'Tasdiqlash uchun joriy parolingiz va autentifikator kodini (yoki zaxira kodini) kiriting.')}
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="label">{t('Joriy parol')}</span>
                  <input type="password" autoComplete="current-password" className="input" value={password} onChange={(event) => setPassword(event.target.value)} required />
                </label>
                <label className="block">
                  <span className="label">{t(status.method === 'password' ? '2FA paroli yoki zaxira kodi' : '2FA kodi yoki zaxira kodi')}</span>
                  <input
                    type={status.method === 'password' ? 'password' : 'text'}
                    className="input"
                    autoComplete={status.method === 'password' ? 'current-password' : 'one-time-code'}
                    value={disableCode}
                    onChange={(event) => setDisableCode(event.target.value)}
                    placeholder={status.method === 'password' ? t('2FA paroli') : '123456'}
                    required
                  />
                </label>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="submit" disabled={busy} className="btn-danger text-xs">{busy ? t('Tekshirilmoqda...') : t('2FA ni o‘chirish')}</button>
                <button type="button" onClick={() => { setDisableOpen(false); setError('') }} className="btn-light text-xs">{t('Bekor qilish')}</button>
              </div>
            </form>
          )}

          {!status?.enabled && !setupMode && (
            <>
              <p className="text-[11px] leading-5 text-slate-500">{t('2FA yoqilgach, har safar tizimga kirishda autentifikator kodi yoki o‘zingiz tanlagan 2FA paroli so‘raladi. Bu hisob paroli o‘g‘irlansa ham himoya beradi.')}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={startSetup} disabled={busy || (status && !status.encryptionReady)} className="btn-primary text-xs">
                  {busy ? <Spinner className="h-4 w-4" /> : <LuShieldCheck className="h-4 w-4" />}
                  {t('Autentifikator bilan yoqish')}
                </button>
                <button type="button" onClick={startPasswordSetup} disabled={busy} className="btn-light text-xs">
                  <LuKeyRound className="h-4 w-4" />
                  {t('2FA paroli bilan yoqish')}
                </button>
              </div>
            </>
          )}

          {setupMode === 'password' && (
            <form onSubmit={enablePassword} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-extrabold text-slate-800">{t('2FA parolini o‘zingiz tanlang')}</p>
              <p className="mt-1 text-[10px] leading-5 text-slate-500">{t('Kamida 6 belgi, harf va raqam qatnashsin. 123456 kabi sodda, ketma-ket yoki takroriy parollar qabul qilinmaydi. Hisob parolidan farq qilsin.')}</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="label">{t('Yangi 2FA paroli')}</span>
                  <input
                    type="password"
                    className="input"
                    autoComplete="new-password"
                    minLength={6}
                    maxLength={128}
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    required
                  />
                </label>
                <label className="block">
                  <span className="label">{t('2FA parolini tasdiqlang')}</span>
                  <input
                    type="password"
                    className="input"
                    autoComplete="new-password"
                    minLength={6}
                    maxLength={128}
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    required
                  />
                </label>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="submit" disabled={busy} className="btn-primary text-xs">
                  {busy ? <Spinner className="h-4 w-4" /> : <LuShieldCheck className="h-4 w-4" />}
                  {t('Saqlash va yoqish')}
                </button>
                <button type="button" onClick={cancelSetup} disabled={busy} className="btn-light text-xs">{t('Bekor qilish')}</button>
              </div>
            </form>
          )}

          {setup && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-extrabold text-slate-800">{t('Autentifikator ilovasiga ulash')}</p>
              <p className="mt-1 text-[10px] leading-5 text-slate-500">{t('Google Authenticator, Microsoft Authenticator yoki Authy ilovasida QR kodni skanerlang.')}</p>
              <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row sm:items-start">
                <div className="rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm">
                  <QRCodeSVG value={setup.otpauthUrl} size={176} bgColor="#ffffff" fgColor="#071122" level="M" />
                </div>
                <div className="min-w-0 flex-1 space-y-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{t('Yoki kalitni qo‘lda kiriting')}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <code className="break-all rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-[11px] font-bold tracking-wider text-slate-700">{setup.secret}</code>
                      <CopyButton value={setup.secret} label="Kalitni nusxalash" />
                    </div>
                  </div>
                  <form onSubmit={confirmSetup} className="space-y-2.5">
                    <label className="block">
                      <span className="label">{t('Ilovadagi 6 xonali kod')}</span>
                      <input
                        className="input text-center font-mono text-lg font-extrabold tracking-[0.35em]"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={code}
                        onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="000000"
                        required
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button type="submit" disabled={busy} className="btn-primary text-xs">
                        {busy ? <Spinner className="h-4 w-4" /> : <LuShieldCheck className="h-4 w-4" />}
                        {t('Tasdiqlash va yoqish')}
                      </button>
                      <button type="button" onClick={cancelSetup} disabled={busy} className="btn-light text-xs">{t('Bekor qilish')}</button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          )}

          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-600">{error}</p>}
        </div>
      )}
    </section>
  )
}
