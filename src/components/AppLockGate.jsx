import { useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import Brand from './Brand.jsx'
import PatternLock from './PatternLock.jsx'
import { logout } from '../store/authSlice.js'
import { useLanguage } from '../lib/language.jsx'
import {
  APP_LOCK_CHANGED_EVENT, APP_LOCK_METHODS, getAppLockConfig, isAppLockDue,
  markAppLockActive, verifyAppLockSecret
} from '../lib/appLock.js'
import { LuDelete, LuKeyRound, LuLockKeyhole, LuLogOut, LuShieldCheck } from 'react-icons/lu'

function PinDots({ length, expected }) {
  return (
    <div className="flex items-center justify-center gap-3" aria-label="PIN uzunligi">
      {Array.from({ length: expected }).map((_, index) => (
        <span
          key={index}
          className={`h-3.5 w-3.5 rounded-full border-2 transition ${
            index < length
              ? 'scale-110 border-sky bg-sky shadow-[0_0_14px_rgba(56,189,248,0.7)]'
              : 'border-white/25 bg-transparent'
          }`}
        />
      ))}
    </div>
  )
}

export default function AppLockGate() {
  const { account } = useSelector((state) => state.auth)
  const dispatch = useDispatch()
  const { t } = useLanguage()
  const userId = account?.user?.id || ''
  const [config, setConfig] = useState(() => getAppLockConfig(userId))
  const [locked, setLocked] = useState(() => Boolean(userId) && isAppLockDue(userId))
  const [input, setInput] = useState('')
  const [pattern, setPattern] = useState([])
  const [error, setError] = useState('')
  const [verifying, setVerifying] = useState(false)
  const [clearSignal, setClearSignal] = useState(0)
  const lockedRef = useRef(locked)
  const verifyingRef = useRef(verifying)
  lockedRef.current = locked
  verifyingRef.current = verifying

  const methodInfo = APP_LOCK_METHODS.find((entry) => entry.value === config?.method)
  const method = config?.method || ''

  const clearEntry = () => {
    setInput('')
    setPattern([])
    setError('')
    setClearSignal((value) => value + 1)
  }

  useEffect(() => {
    if (!userId) {
      setConfig(null)
      setLocked(false)
      clearEntry()
      return
    }
    const nextConfig = getAppLockConfig(userId)
    setConfig(nextConfig)
    setLocked(Boolean(nextConfig) && isAppLockDue(userId))
    clearEntry()
  }, [userId])

  useEffect(() => {
    const onConfigChanged = (event) => {
      if (!userId || event.detail?.userId !== userId) return
      const nextConfig = getAppLockConfig(userId)
      setConfig(nextConfig)
      setLocked(false)
      setInput('')
      setPattern([])
      setError('')
      setClearSignal((value) => value + 1)
    }
    window.addEventListener(APP_LOCK_CHANGED_EVENT, onConfigChanged)
    return () => window.removeEventListener(APP_LOCK_CHANGED_EVENT, onConfigChanged)
  }, [userId])

  useEffect(() => {
    if (!userId || !config) return undefined
    let lastActivityWrite = 0
    const touch = () => {
      if (lockedRef.current) return
      const now = Date.now()
      if (now - lastActivityWrite > 4000) {
        lastActivityWrite = now
        markAppLockActive(userId, now)
      }
    }
    const checkLock = () => {
      if (lockedRef.current) return
      const current = getAppLockConfig(userId)
      if (!current) return
      if (isAppLockDue(userId)) {
        setLocked(true)
        setInput('')
        setPattern([])
        setError('')
        setClearSignal((value) => value + 1)
      }
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') checkLock()
    }
    const events = ['pointerdown', 'keydown', 'touchstart', 'wheel', 'scroll']
    events.forEach((name) => window.addEventListener(name, touch, { passive: true }))
    window.addEventListener('focus', checkLock)
    document.addEventListener('visibilitychange', onVisibility)
    const timer = window.setInterval(checkLock, 1000)
    return () => {
      events.forEach((name) => window.removeEventListener(name, touch))
      window.removeEventListener('focus', checkLock)
      document.removeEventListener('visibilitychange', onVisibility)
      window.clearInterval(timer)
    }
  }, [userId, config])

  const unlock = () => {
    markAppLockActive(userId)
    setLocked(false)
    setInput('')
    setPattern([])
    setError('')
  }

  const verify = async (attemptMethod, secret) => {
    if (verifyingRef.current) return
    setVerifying(true)
    setError('')
    try {
      const ok = await verifyAppLockSecret(userId, attemptMethod, secret)
      if (ok) {
        unlock()
      } else {
        setError(t('Qulf kodi noto‘g‘ri. Qaytadan urinib ko‘ring.'))
        setInput('')
        setPattern([])
        setClearSignal((value) => value + 1)
      }
    } catch {
      setError(t('Qulfni tekshirishda xatolik yuz berdi.'))
      setInput('')
      setPattern([])
      setClearSignal((value) => value + 1)
    } finally {
      setVerifying(false)
    }
  }

  const pressPin = (digit) => {
    if (verifying || !config) return
    setError('')
    const expected = config.pinLength || 4
    const next = `${input}${digit}`.slice(0, expected)
    setInput(next)
    if (next.length === expected) void verify('pin', next)
  }

  const erasePin = () => {
    if (verifying) return
    setInput((value) => value.slice(0, -1))
    setError('')
  }

  const submitPassword = (event) => {
    event.preventDefault()
    if (!input || verifying) return
    void verify('password', input)
  }

  const handleLogout = async () => {
    if (userId) markAppLockActive(userId)
    setLocked(false)
    await dispatch(logout())
  }

  return (
    <>
      {locked && config && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto bg-[#061022] p-4 text-white"
          role="dialog"
          aria-modal="true"
          aria-label={t('Ilova qulflangan')}
        >
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute -left-32 top-0 h-[420px] w-[420px] rounded-full bg-electric/20 blur-[120px]" />
            <div className="absolute -right-32 bottom-0 h-[420px] w-[420px] rounded-full bg-sky/10 blur-[120px]" />
            <div className="absolute inset-0 grid-lines opacity-20" />
          </div>
          <div className="relative w-full max-w-sm">
            <div className="mb-7 text-center">
              <div className="flex justify-center"><Brand light /></div>
              <span className="mx-auto mt-6 grid h-14 w-14 place-items-center rounded-2xl border border-sky/25 bg-sky/10 text-sky">
                <LuLockKeyhole className="h-7 w-7" />
              </span>
              <h1 className="mt-4 text-2xl font-extrabold tracking-tight">{t('Ilova qulflangan')}</h1>
              <p className="mt-1.5 text-xs leading-6 text-white/45">
                {t('Davom etish uchun qulfni oching:')} <span className="font-bold text-sky">{t(methodInfo?.shortLabel || '')}</span>
              </p>
              <p className="mt-1 text-[10px] font-semibold text-white/30">{account?.user?.fullName || account?.user?.login}</p>
            </div>

            <form onSubmit={submitPassword} className="rounded-[26px] border border-white/15 bg-white/[0.07] p-6 shadow-2xl backdrop-blur-2xl">
              {method === 'pin' && (
                <>
                  <PinDots length={input.length} expected={config.pinLength || 4} />
                  <div className="mx-auto mt-6 grid max-w-[250px] grid-cols-3 gap-2.5">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                      <button
                        key={digit}
                        type="button"
                        disabled={verifying}
                        onClick={() => pressPin(digit)}
                        className="h-14 rounded-2xl border border-white/10 bg-white/[0.06] text-xl font-extrabold transition active:scale-95 hover:border-sky/40 hover:bg-sky/10 disabled:opacity-50"
                      >
                        {digit}
                      </button>
                    ))}
                    <button type="button" disabled={verifying || !input.length} onClick={clearEntry} className="h-14 rounded-2xl border border-white/10 bg-white/[0.03] text-[10px] font-extrabold text-white/45 transition hover:bg-white/10 hover:text-white disabled:opacity-30">C</button>
                    <button type="button" disabled={verifying} onClick={() => pressPin('0')} className="h-14 rounded-2xl border border-white/10 bg-white/[0.06] text-xl font-extrabold transition active:scale-95 hover:border-sky/40 hover:bg-sky/10 disabled:opacity-50">0</button>
                    <button type="button" disabled={verifying || !input.length} onClick={erasePin} aria-label={t('O‘chirish')} className="grid h-14 place-items-center rounded-2xl border border-white/10 bg-white/[0.03] text-white/55 transition hover:bg-white/10 hover:text-white disabled:opacity-30">
                      <LuDelete className="h-5 w-5" />
                    </button>
                  </div>
                </>
              )}

              {method === 'password' && (
                <>
                  <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-sky/10 text-sky"><LuKeyRound className="h-6 w-6" /></span>
                  <label className="mt-5 block">
                    <span className="label-dark">{t('Ilova paroli')}</span>
                    <input
                      type="password"
                      className="input-dark text-center tracking-[0.18em]"
                      autoComplete="current-password"
                      autoFocus
                      value={input}
                      onChange={(event) => setInput(event.target.value)}
                      placeholder={t('Parolni kiriting')}
                      disabled={verifying}
                    />
                  </label>
                  <button type="submit" disabled={verifying || !input} className="btn-primary mt-4 h-11 w-full">
                    {verifying ? t('Tekshirilmoqda...') : t('Qulfni ochish')}
                  </button>
                </>
              )}

              {method === 'pattern' && (
                <>
                  <p className="mb-4 text-center text-[11px] font-semibold text-white/40">
                    {t('Naqshni barmoq yoki sichqoncha bilan chizing')} {pattern.length > 0 ? `· ${pattern.length}` : ''}
                  </p>
                  <PatternLock
                    dark
                    disabled={verifying}
                    clearSignal={clearSignal}
                    onSelect={setPattern}
                    onComplete={(nextPattern) => {
                      setPattern(nextPattern)
                      void verify('pattern', nextPattern)
                    }}
                  />
                </>
              )}

              {error && (
                <p role="alert" className="mt-4 rounded-xl border border-red-400/25 bg-red-400/10 px-3 py-2.5 text-center text-xs font-semibold text-red-200">
                  {error}
                </p>
              )}
              {verifying && method !== 'password' && (
                <p className="mt-4 text-center text-[11px] font-semibold text-sky">{t('Tekshirilmoqda...')}</p>
              )}
            </form>

            <div className="mt-5 flex items-center justify-between gap-3 px-1 text-[10px] text-white/35">
              <span className="flex items-center gap-1.5"><LuShieldCheck className="h-3.5 w-3.5 text-emerald-300" />{t('Qurilma ichida xavfsiz saqlanadi')}</span>
              <button type="button" onClick={handleLogout} className="inline-flex items-center gap-1.5 font-bold text-white/45 transition hover:text-white">
                <LuLogOut className="h-3.5 w-3.5" />{t('Hisobdan chiqish')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
