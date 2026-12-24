import { useState } from 'react'
import { useSelector } from 'react-redux'
import { toast } from 'sonner'
import { useLanguage } from '../lib/language.jsx'
import PatternLock from './PatternLock.jsx'
import {
  APP_LOCK_METHODS, disableAppLock, getAppLockConfig, isValidPattern,
  notifyAppLockChanged, saveAppLockConfig, updateAppLockMinutes, validateLockSecret
} from '../lib/appLock.js'
import { LuClock3, LuGrid3X3, LuKeyRound, LuLockKeyhole, LuSave, LuShieldCheck, LuTrash2 } from 'react-icons/lu'

export default function AppLockSettingsCard() {
  const { t } = useLanguage()
  const { account } = useSelector((state) => state.auth)
  const userId = account?.user?.id || ''
  const [config, setConfig] = useState(() => getAppLockConfig(userId))
  const [editing, setEditing] = useState(() => !getAppLockConfig(userId))
  const [method, setMethod] = useState(() => getAppLockConfig(userId)?.method || 'pin')
  const [minutes, setMinutes] = useState(() => String(getAppLockConfig(userId)?.autoLockMinutes || 5))
  const [minutesOnly, setMinutesOnly] = useState(() => String(getAppLockConfig(userId)?.autoLockMinutes || 5))
  const [pinLength, setPinLength] = useState(() => getAppLockConfig(userId)?.pinLength || 4)
  const [pin, setPin] = useState('')
  const [pinConfirm, setPinConfirm] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [pattern, setPattern] = useState([])
  const [clearSignal, setClearSignal] = useState(0)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [confirmDisable, setConfirmDisable] = useState(false)

  const resetSecrets = () => {
    setPin('')
    setPinConfirm('')
    setPassword('')
    setPasswordConfirm('')
    setPattern([])
    setClearSignal((value) => value + 1)
    setError('')
  }

  const startEditing = () => {
    setMethod(config?.method || 'pin')
    setMinutes(String(config?.autoLockMinutes || 5))
    setEditing(true)
    resetSecrets()
  }

  const save = async (event) => {
    event.preventDefault()
    setError('')
    let secret = ''
    if (method === 'pin') {
      if (pin !== pinConfirm) {
        setError(t('PIN kodlar mos kelmadi.'))
        return
      }
      secret = pin
    } else if (method === 'password') {
      if (password !== passwordConfirm) {
        setError(t('Parollar mos kelmadi.'))
        return
      }
      secret = password
    } else {
      secret = pattern
    }
    const validation = validateLockSecret(method, secret)
    if (validation) {
      setError(t(validation))
      return
    }
    if (method === 'pattern' && !isValidPattern(pattern)) {
      setError(t('Naqsh kamida 4 ta turli nuqtadan iborat bo‘lishi kerak.'))
      return
    }
    setSaving(true)
    try {
      const saved = await saveAppLockConfig(userId, { method, secret, autoLockMinutes: Number(minutes) })
      setConfig(saved)
      setMinutesOnly(String(saved.autoLockMinutes))
      setEditing(false)
      resetSecrets()
      notifyAppLockChanged(userId, { saved: true })
      toast.success(t('Ilova qulfi sozlandi.'))
    } catch (saveError) {
      setError(t(saveError.userMessage || saveError.message || 'Qulfni saqlashda xatolik.'))
    } finally {
      setSaving(false)
    }
  }

  const saveMinutes = (event) => {
    event.preventDefault()
    setError('')
    try {
      const saved = updateAppLockMinutes(userId, Number(minutesOnly))
      setConfig(saved)
      notifyAppLockChanged(userId, { saved: true })
      toast.success(t('Avtomatik qulflash vaqti yangilandi.'))
    } catch (updateError) {
      setError(t(updateError.userMessage || updateError.message || 'Vaqtni saqlashda xatolik.'))
    }
  }

  const turnOff = () => {
    disableAppLock(userId)
    setConfig(null)
    setEditing(true)
    setConfirmDisable(false)
    resetSecrets()
    notifyAppLockChanged(userId, { disabled: true })
    toast.success(t('Ilova qulfi o‘chirildi.'))
  }

  const methodMeta = APP_LOCK_METHODS.find((entry) => entry.value === config?.method)

  return (
    <section className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-electric"><LuLockKeyhole className="h-4 w-4" /></span>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">{t('Ilova qulfi')}</h2>
            <p className="mt-0.5 text-[10px] leading-5 text-slate-400">{t('Ilovaga qayta kirganda PIN, parol yoki naqsh bilan qulflash.')}</p>
          </div>
        </div>
        <span className={`badge shrink-0 ${config ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
          {t(config ? 'Yoqilgan' : 'O‘chirilgan')}
        </span>
      </div>

      {config && !editing && (
        <div className="mt-4 space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-slate-500"><LuShieldCheck className="h-3.5 w-3.5 text-emerald-600" />{t('Qulf usuli')}</span>
            <span className="font-extrabold text-slate-800">{t(methodMeta?.shortLabel || '')}</span>
          </div>
          <form onSubmit={saveMinutes} className="rounded-xl border border-slate-100 p-3">
            <label className="block">
              <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-400"><LuClock3 className="h-3.5 w-3.5" />{t('Harakatsizlikdan keyin qulflash (daqiqa)')}</span>
              <div className="mt-2 flex gap-2">
                <input
                  type="number"
                  min="1"
                  max="1440"
                  step="1"
                  className="input"
                  value={minutesOnly}
                  onChange={(event) => setMinutesOnly(event.target.value)}
                  required
                />
                <button type="submit" className="btn-primary shrink-0"><LuSave className="h-4 w-4" />{t('Saqlash')}</button>
              </div>
            </label>
            <p className="mt-2 text-[10px] leading-5 text-slate-400">{t('Belgilangan vaqt o‘tgach ilovaga qayta kirganda qulf so‘raladi.')}</p>
          </form>
          {error && <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-600">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={startEditing} className="btn-light text-xs"><LuKeyRound className="h-3.5 w-3.5" />{t('Usul yoki kodni o‘zgartirish')}</button>
            {!confirmDisable ? (
              <button type="button" onClick={() => setConfirmDisable(true)} className="btn-light text-xs text-red-600"><LuTrash2 className="h-3.5 w-3.5" />{t('Qulfni o‘chirish')}</button>
            ) : (
              <span className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-2 py-1">
                <span className="text-[10px] font-bold text-red-600">{t('Ishonchingiz komilmi?')}</span>
                <button type="button" onClick={turnOff} className="rounded-lg bg-red-600 px-2.5 py-1 text-[10px] font-extrabold text-white">{t('O‘chirish')}</button>
                <button type="button" onClick={() => setConfirmDisable(false)} className="rounded-lg px-2 py-1 text-[10px] font-bold text-slate-500">{t('Bekor qilish')}</button>
              </span>
            )}
          </div>
        </div>
      )}

      {editing && (
        <form onSubmit={save} className="mt-4 space-y-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{t('Qulf usuli')}</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {APP_LOCK_METHODS.map((entry) => (
                <button
                  key={entry.value}
                  type="button"
                  onClick={() => { setMethod(entry.value); setError('') }}
                  className={`rounded-xl border px-3 py-2.5 text-left text-[11px] font-extrabold transition ${
                    method === entry.value
                      ? 'border-electric bg-blue-50 text-electric shadow-sm'
                      : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    {entry.value === 'pin' && <LuKeyRound className="h-3.5 w-3.5" />}
                    {entry.value === 'password' && <LuLockKeyhole className="h-3.5 w-3.5" />}
                    {entry.value === 'pattern' && <LuGrid3X3 className="h-3.5 w-3.5" />}
                    {t(entry.shortLabel)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {method === 'pin' && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{t('PIN uzunligi')}</span>
                {[4, 6].map((length) => (
                  <button
                    key={length}
                    type="button"
                    onClick={() => { setPinLength(length); setPin(''); setPinConfirm('') }}
                    className={`rounded-lg px-3 py-1.5 text-[11px] font-extrabold transition ${pinLength === length ? 'bg-[#071122] text-white' : 'bg-slate-100 text-slate-500'}`}
                  >
                    {length} {t('xona')}
                  </button>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="label">{t('PIN kod')}</span>
                  <input type="password" inputMode="numeric" autoComplete="new-password" className="input mt-1 text-center tracking-[0.35em]" maxLength={pinLength} value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, pinLength))} placeholder={pinLength === 4 ? '••••' : '••••••'} required />
                </label>
                <label className="block">
                  <span className="label">{t('PIN tasdiqlash')}</span>
                  <input type="password" inputMode="numeric" autoComplete="new-password" className="input mt-1 text-center tracking-[0.35em]" maxLength={pinLength} value={pinConfirm} onChange={(event) => setPinConfirm(event.target.value.replace(/\D/g, '').slice(0, pinLength))} placeholder={pinLength === 4 ? '••••' : '••••••'} required />
                </label>
              </div>
            </div>
          )}

          {method === 'password' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="label">{t('Ilova paroli')}</span>
                <input type="password" autoComplete="new-password" className="input mt-1" value={password} onChange={(event) => setPassword(event.target.value)} placeholder={t('Kamida 6 belgi, harf bilan')} required />
              </label>
              <label className="block">
                <span className="label">{t('Parolni tasdiqlash')}</span>
                <input type="password" autoComplete="new-password" className="input mt-1" value={passwordConfirm} onChange={(event) => setPasswordConfirm(event.target.value)} placeholder={t('Yana kiriting')} required />
              </label>
            </div>
          )}

          {method === 'pattern' && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="mb-3 text-center text-[11px] font-semibold text-slate-500">
                {t('9 nuqta ichidan naqsh chizing (kamida 4 nuqta)')} {pattern.length > 0 ? `· ${pattern.length}` : ''}
              </p>
              <PatternLock clearSignal={clearSignal} onSelect={setPattern} />
              <div className="mt-3 text-center">
                <button type="button" onClick={() => { setPattern([]); setClearSignal((value) => value + 1) }} className="text-[11px] font-bold text-slate-500 hover:text-slate-800">{t('Naqshni tozalash')}</button>
              </div>
            </div>
          )}

          <label className="block">
            <span className="label">{t('Harakatsizlikdan keyin qulflash (daqiqa)')}</span>
            <input type="number" min="1" max="1440" step="1" className="input mt-1" value={minutes} onChange={(event) => setMinutes(event.target.value)} required />
            <span className="mt-1 block text-[10px] leading-5 text-slate-400">{t('Belgilangan vaqt o‘tgach ilovaga qayta kirganda qulf so‘raladi.')}</span>
          </label>

          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-600">{error}</p>}

          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={saving} className="btn-primary text-xs">
              <LuSave className="h-4 w-4" />{saving ? t('Saqlanmoqda...') : t('Qulfni yoqish')}
            </button>
            {config && (
              <button type="button" onClick={() => { setEditing(false); resetSecrets() }} className="btn-light text-xs">{t('Bekor qilish')}</button>
            )}
          </div>
        </form>
      )}

      <p className="mt-4 flex items-start gap-1.5 border-t border-slate-100 pt-3 text-[10px] leading-5 text-slate-400">
        <LuShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
        {t('Qulf faqat shu qurilmada ishlaydi. Kodni unutib qo‘ysangiz, hisobdan chiqib login va parol bilan qayta kirishingiz mumkin.')}
      </p>
    </section>
  )
}
