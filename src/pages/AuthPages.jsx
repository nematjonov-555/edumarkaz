import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { toast } from 'sonner'
import Brand from '../components/Brand.jsx'
import { login, logout, registerFree, registerOwner, verifyLoginTwoFactor } from '../store/authSlice.js'
import { useSupportTelegramLink } from '../lib/useSupportTelegramLink.js'
import { isConsoleHost, isStandaloneApp, tenantLoginUrl } from '../lib/appEnvironment.js'
import { LanguageSelector, useLanguage } from '../lib/language.jsx'
import { api } from '../lib/api.js'
import {
  LuArrowRight, LuCheck, LuEye, LuEyeOff, LuKeyRound, LuLockKeyhole, LuShieldCheck,
  LuSparkles, LuUserRound, LuPhone, LuCircleHelp, LuX, LuGraduationCap, LuArrowLeft, LuBuilding2
} from 'react-icons/lu'

function accountHome(account, consoleHost = false) {
  if (!account) return consoleHost ? '/kirish' : '/'
  if (account.kind === 'owner' || account.user?.role === 'owner') return '/owner'
  if (consoleHost) return '/kirish'
  if (account.user?.role === 'xodim') return '/oqituvchi'
  if (!account.subscription?.active) return '/tolov'
  return '/panel'
}

function ResetHelp({ open, onClose }) {
  const { t } = useLanguage()
  const [form, setForm] = useState({ login: '', email: '', code: '', password: '', confirm: '' })
  const [challenge, setChallenge] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [complete, setComplete] = useState(false)
  if (!open) return null

  const requestCode = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const result = await api('/auth/password-reset/request', {
        method: 'POST',
        body: { login: form.login, email: form.email }
      })
      setChallenge(result)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  const confirmReset = async (event) => {
    event.preventDefault()
    if (form.password !== form.confirm) {
      setError(t('Parollar mos kelmadi.'))
      return
    }
    setLoading(true)
    setError('')
    try {
      await api('/auth/password-reset/confirm', {
        method: 'POST',
        body: { challengeId: challenge.challengeId, code: form.code, newPassword: form.password }
      })
      setComplete(true)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  const close = () => {
    setForm({ login: '', email: '', code: '', password: '', confirm: '' })
    setChallenge(null)
    setError('')
    setComplete(false)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <button type="button" aria-label={t('Yopish')} className="absolute inset-0 bg-[#020817]/70 backdrop-blur-sm" onClick={close} />
      <div className="clay-auth-card relative w-full max-w-md rounded-2xl border border-white/15 bg-[#0a1730] p-6 shadow-2xl">
        <button type="button" onClick={close} className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-lg bg-white/5 text-white/50 hover:text-white"><LuX className="h-4 w-4" /></button>
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-electric/15 text-sky"><LuKeyRound className="h-5 w-5" /></span>
        <h3 className="mt-4 text-lg font-extrabold text-white">{t('Parolni xavfsiz tiklash')}</h3>
        {complete ? (
          <>
            <p className="mt-3 text-sm leading-6 text-emerald-300">{t('Parol yangilandi. Endi yangi parol bilan tizimga kiring.')}</p>
            <button type="button" onClick={close} className="btn-primary mt-5 w-full">{t('Tizimga kirish')}</button>
          </>
        ) : !challenge ? (
          <form onSubmit={requestCode} className="mt-4 space-y-3">
            <p className="text-sm leading-6 text-white/50">{t('Login va hisobingizga ulangan email manzilini kiriting. Mos kelsa, kod emailga yuboriladi.')}</p>
            <label className="block">
              <span className="label-dark">{t('Login')}</span>
              <input className="input-dark" autoComplete="username" value={form.login} onChange={(event) => setForm({ ...form, login: event.target.value })} required />
            </label>
            <label className="block">
              <span className="label-dark">{t('Hisobga ulangan email')}</span>
              <input className="input-dark" type="email" autoComplete="email" placeholder="name@example.com" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required />
            </label>
            {error && <p role="alert" className="rounded-xl border border-red-400/25 bg-red-400/10 px-3 py-2 text-xs text-red-200">{t(error)}</p>}
            <button type="submit" disabled={loading} className="btn-primary mt-2 w-full">
              {loading ? t('Yuborilmoqda...') : t('Emailga kod yuborish')}
            </button>
          </form>
        ) : (
          <form onSubmit={confirmReset} className="mt-4 space-y-3">
            <p className="text-sm leading-6 text-white/50">
              {t('Agar ma’lumotlar mos bo‘lsa, kod yuborildi:')} <span className="font-bold text-sky">{challenge.maskedEmail}</span>
            </p>
            <label className="block">
              <span className="label-dark">{t('Email kodi')}</span>
              <input className="input-dark text-center tracking-[0.35em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value.replace(/\D/g, '').slice(0, 6) })} required />
            </label>
            <label className="block">
              <span className="label-dark">{t('Yangi parol')}</span>
              <input className="input-dark" type="password" autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required />
            </label>
            <label className="block">
              <span className="label-dark">{t('Yangi parolni takrorlang')}</span>
              <input className="input-dark" type="password" autoComplete="new-password" value={form.confirm} onChange={(event) => setForm({ ...form, confirm: event.target.value })} required />
            </label>
            <p className="text-[11px] leading-5 text-white/35">{t('Parol kamida 8 belgi, harf va raqamdan iborat bo‘lishi kerak. Kod 10 daqiqa amal qiladi.')}</p>
            {error && <p role="alert" className="rounded-xl border border-red-400/25 bg-red-400/10 px-3 py-2 text-xs text-red-200">{t(error)}</p>}
            <button type="submit" disabled={loading} className="btn-primary mt-2 w-full">
              {loading ? t('Tekshirilmoqda...') : t('Parolni yangilash')}
            </button>
            <button type="button" onClick={() => { setChallenge(null); setError('') }} className="w-full py-2 text-xs font-bold text-white/45 hover:text-white">{t('Boshqa email kiritish')}</button>
          </form>
        )}
      </div>
    </div>
  )
}

function AuthLayout({ children, title, subtitle }) {
  const { t } = useLanguage()
  const standaloneApp = isStandaloneApp()
  return (
    <div className="landing-bg relative min-h-screen overflow-hidden text-white">
      <div className="absolute right-4 top-4 z-20 flex items-center gap-2 sm:right-6 sm:top-6">
        <LanguageSelector dark />
      </div>
      <div className="pointer-events-none absolute inset-0 grid-lines opacity-30 max-[425px]:hidden" />
      <div className="pointer-events-none absolute -left-40 top-0 h-[500px] w-[500px] rounded-full bg-electric/20 blur-[130px]" />
      <div className="pointer-events-none absolute -right-40 bottom-0 h-[500px] w-[500px] rounded-full bg-sky/10 blur-[130px]" />
      <div className="section relative flex min-h-screen items-center py-10">
        <div className="grid w-full gap-10 lg:grid-cols-[1fr_1fr] lg:items-center">
          <div className="hidden lg:block">
            <Brand light />
            <div className="mt-10 max-w-lg">
              <span className="eyebrow"><LuSparkles className="h-3.5 w-3.5" />{t('Xavfsiz kirish')}</span>
              <h1 className="mt-5 text-5xl font-extrabold leading-[1.08] tracking-tight">
                {t('Markazingiz boshqaruvi')}{' '}
                <span className="bg-gradient-to-r from-[#ff8ad8] via-[#ffd23f] to-[#c6f432] bg-clip-text text-transparent">{t('shu yerdan boshlanadi')}</span>
              </h1>
              <p className="mt-5 text-[15px] leading-7 text-white/50">
                {t(subtitle || "CRM, moliya, davomat va hisobotlar — bitta himoyalangan platformada. Rolingizga mos panel avtomatik ochiladi.")}
              </p>
              <div className="mt-8 space-y-3">
                {[
                  'Rol bo‘yicha ruxsatlar server tomonda tekshiriladi',
                  'Har bir markaz ma’lumotlari izolyatsiya qilingan',
                  'Parollar bcrypt bilan xavfsiz xeshlanadi'
                ].map((item) => (
                  <div key={item} className="flex items-center gap-2.5 text-sm text-white/55"><span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-400/10 text-emerald-300"><LuCheck className="h-3 w-3" /></span>{t(item)}</div>
                ))}
              </div>
              <div className="mt-9 overflow-hidden rounded-2xl border border-white/10">
                <img src="https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1000&q=80" alt={t('O‘quv markazi')} className="h-56 w-full object-cover opacity-80" />
              </div>
            </div>
          </div>
          <div className="mx-auto w-full max-w-md">
            <div className="mb-7 flex items-center justify-between lg:hidden">
              <Brand light />
              {!standaloneApp && <Link to="/" className="text-xs font-bold text-white/40 hover:text-white">{t('Saytga qaytish')}</Link>}
            </div>
            <div className="clay-auth-card rounded-[26px] border border-white/15 bg-white/[0.07] p-6 shadow-2xl backdrop-blur-2xl sm:p-8">
              {!standaloneApp && (
                <div className="mb-4 flex justify-end">
                  <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-bold text-white/45 transition hover:text-white">
                    <LuArrowLeft className="h-3.5 w-3.5" />{t('Qaytish')}
                  </Link>
                </div>
              )}
              <div className="mb-6">
                <h2 className="text-2xl font-extrabold tracking-tight text-white">{t(title)}</h2>
              </div>
              {children}
            </div>
            <p className="mt-5 text-center text-[11px] text-white/25">{t('Davom etish orqali Ommaviy oferta va Maxfiylik siyosatiga rozilik bildirasiz.')}</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export function LoginPage() {
  const { t } = useLanguage()
  const supportLink = useSupportTelegramLink()
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const consoleHost = isConsoleHost()
  const centerJustCreated = new URLSearchParams(window.location.search).get('registered') === '1'
  const { account, ownerExists } = useSelector((state) => state.auth)
  const [form, setForm] = useState({ login: '', password: '' })
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [resetOpen, setResetOpen] = useState(false)
  const [challenge, setChallenge] = useState(null)
  const [code, setCode] = useState('')

  useEffect(() => {
    if (!account) return
    if (consoleHost && account.user?.role !== 'owner' && account.kind !== 'owner') {
      dispatch(logout())
      return
    }
    navigate(accountHome(account, consoleHost), { replace: true })
  }, [account, consoleHost, dispatch, navigate])

  const submit = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const result = await dispatch(login(form)).unwrap()
      if (result?.twoFactorRequired) {
        setChallenge({ challengeId: result.challengeId, method: result.method || 'totp' })
        setCode('')
        return
      }
      navigate(accountHome(result.account, consoleHost), { replace: true })
    } catch (err) {
      setError(t(err.message || 'Kirishda xatolik.'))
      toast.error(t(err.message || 'Kirishda xatolik.'))
    } finally {
      setLoading(false)
    }
  }

  const submitTwoFactor = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const result = await dispatch(verifyLoginTwoFactor({ challengeId: challenge.challengeId, code })).unwrap()
      navigate(accountHome(result, consoleHost), { replace: true })
    } catch (err) {
      setError(t(err.message || 'Tasdiqlash kodi noto‘g‘ri.'))
      toast.error(t(err.message || 'Tasdiqlash kodi noto‘g‘ri.'))
    } finally {
      setLoading(false)
    }
  }

  const cancelTwoFactor = () => {
    setChallenge(null)
    setCode('')
    setError('')
  }

  return (
    <AuthLayout
      title={consoleHost ? 'Platforma egasi kirishi' : 'Tizimga kirish'}
      subtitle={consoleHost
        ? t('Bu manzil faqat platforma egasi uchun. Markaz hisoblari o‘z domenidan kiradi.')
        : t('Hisobingizga kirib, markazingiz boshqaruv paneliga o‘ting.')}
    >
      {centerJustCreated && (
        <div className="mb-5 rounded-xl border border-emerald-300/20 bg-emerald-300/10 p-4 text-xs leading-5 text-emerald-100">
          {t('Markaz yaratildi. Shu sahifada yangi markaz login va parolingiz bilan tizimga kiring.')}
        </div>
      )}
      {!ownerExists && (
        <div className="mb-5 rounded-xl border border-sky/20 bg-sky/10 p-4">
          <p className="text-xs font-extrabold text-sky">{t('Platforma hali sozlanmagan')}</p>
          <p className="mt-1 text-[11px] leading-5 text-white/45">{t('Birinchi ro‘yxatdan o‘tgan foydalanuvchi platforma egasi bo‘ladi.')}</p>
          <Link to="/royxatdan-otish" className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-white">{t('Egasi hisobini yaratish')} <LuArrowRight className="h-3 w-3" /></Link>
        </div>
      )}
      {challenge ? (
        <form onSubmit={submitTwoFactor} className="space-y-4">
          <div className="rounded-2xl border border-sky/20 bg-sky/10 p-4">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-sky/15 text-sky"><LuShieldCheck className="h-5 w-5" /></span>
            <p className="mt-3 text-sm font-extrabold text-white">{t('Ikki bosqichli tasdiqlash')}</p>
            <p className="mt-1 text-[11px] leading-5 text-white/45">
              {challenge.method === 'password'
                ? t('2FA parolingizni yoki zaxira kodingizni kiriting.')
                : t('Autentifikator ilovangizdagi 6 xonali kodni yoki zaxira kodingizni kiriting.')}
            </p>
          </div>
          <label className="block">
            <span className="label-dark">{t(challenge.method === 'password' ? '2FA paroli' : 'Tasdiqlash kodi')}</span>
            <div className="relative">
              <LuKeyRound className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/25" />
              <input
                type={challenge.method === 'password' ? 'password' : 'text'}
                className={`input-dark pl-10 text-center font-mono text-base font-extrabold ${challenge.method === 'password' ? 'tracking-wide' : 'tracking-[0.28em]'}`}
                autoComplete={challenge.method === 'password' ? 'current-password' : 'one-time-code'}
                inputMode="text"
                autoFocus
                maxLength={challenge.method === 'password' ? 128 : 20}
                value={code}
                onChange={(e) => setCode(challenge.method === 'password' ? e.target.value : e.target.value.toUpperCase())}
                placeholder={challenge.method === 'password' ? t('2FA paroli') : '123456'}
                required
              />
            </div>
          </label>
          {error && <div className="rounded-xl border border-red-400/20 bg-red-400/10 px-3 py-2.5 text-xs font-medium text-red-200">{error}</div>}
          <button type="submit" disabled={loading} className="btn-primary h-11 w-full">
            {loading ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <LuShieldCheck className="h-4 w-4" />}
            {loading ? t('Tekshirilmoqda...') : t('Tasdiqlash')}
          </button>
          <button type="button" onClick={cancelTwoFactor} disabled={loading} className="w-full py-1 text-[11px] font-bold text-white/40 hover:text-white">
            {t('Login va parolga qaytish')}
          </button>
        </form>
      ) : (
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="label-dark">{t('Login')}</span>
          <div className="relative">
            <LuUserRound className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/25" />
            <input className="input-dark pl-10" placeholder={t('login')} autoComplete="username" value={form.login} onChange={(e) => setForm({ ...form, login: e.target.value })} required />
          </div>
        </label>
        <label className="block">
          <span className="label-dark">{t('Parol')}</span>
          <div className="relative">
            <LuLockKeyhole className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/25" />
            <input type={show ? 'text' : 'password'} className="input-dark px-10" placeholder={t('Parol')} autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
            <button type="button" onClick={() => setShow(!show)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/70">
              {show ? <LuEyeOff className="h-4 w-4" /> : <LuEye className="h-4 w-4" />}
            </button>
          </div>
        </label>
        {error && <div className="rounded-xl border border-red-400/20 bg-red-400/10 px-3 py-2.5 text-xs font-medium text-red-200">{error}</div>}
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[10px] font-semibold text-white/30"><LuShieldCheck className="h-3.5 w-3.5" />{t('Xavfsiz ulanish')}</span>
          <button type="button" onClick={() => setResetOpen(true)} className="text-[10px] font-bold text-sky hover:text-white">{t('Parolni unutdingizmi?')}</button>
        </div>
        <button type="submit" disabled={loading} className="btn-primary h-11 w-full">
          {loading ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <LuArrowRight className="h-4 w-4" />}
          {loading ? t('Kirilmoqda...') : t('Kirish')}
        </button>
      </form>
      )}
      <div className="mt-6 border-t border-white/10 pt-5 text-center text-xs text-white/35">
        {consoleHost
          ? (ownerExists
            ? t('Bu manzilga faqat platforma egasi kira oladi.')
            : <Link to="/royxatdan-otish" className="font-bold text-sky hover:text-white">{t('Platforma egasi bo‘lish')}</Link>)
          : <>{t('Hisobingiz yo‘qmi?')} {ownerExists ? t('Markaz hisobini platforma egasi yaratadi.') : <Link to="/royxatdan-otish" className="font-bold text-sky hover:text-white">{t('Platforma egasi bo‘lish')}</Link>}</>}
      </div>
      <div className="mt-3 flex items-center justify-center gap-2 text-[10px] text-white/20">
        <LuCircleHelp className="h-3.5 w-3.5" /> {t('Yordam kerakmi?')} <a href={supportLink} target="_blank" rel="noreferrer" className="text-white/40 hover:text-sky">{t('Qo‘llab-quvvatlash')}</a>
      </div>
      <ResetHelp open={resetOpen} onClose={() => setResetOpen(false)} />
    </AuthLayout>
  )
}

export function RegisterPage() {
  const { t } = useLanguage()
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { account, ownerExists } = useSelector((state) => state.auth)
  const [form, setForm] = useState({ fullName: '', phone: '', email: '', login: '', password: '', confirm: '' })
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (account) navigate(accountHome(account), { replace: true })
  }, [account, navigate])

  const submit = async (event) => {
    event.preventDefault()
    if (form.password !== form.confirm) {
      setError(t('Parollar mos kelmadi.'))
      return
    }
    setLoading(true)
    setError('')
    try {
      await dispatch(registerOwner(form)).unwrap()
      toast.success(t('Platforma egasi hisobi yaratildi.'))
      navigate('/owner', { replace: true })
    } catch (err) {
      setError(t(err.message || 'Ro‘yxatdan o‘tishda xatolik.'))
      toast.error(t(err.message || 'Ro‘yxatdan o‘tishda xatolik.'))
    } finally {
      setLoading(false)
    }
  }

  if (ownerExists) {
    return (
      <AuthLayout title="Ro‘yxatdan o‘tish yopilgan">
        <div className="rounded-2xl border border-amber-300/20 bg-amber-300/10 p-5 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-amber-300/10 text-amber-200"><LuShieldCheck className="h-7 w-7" /></span>
          <p className="mt-4 text-sm font-extrabold text-white">{t('Platforma egasi allaqachon mavjud')}</p>
          <p className="mt-2 text-xs leading-6 text-white/45">{t('Xavfsizlik uchun ommaviy ro‘yxatdan o‘tish yopilgan. Markaz hisobini platforma egasi yaratadi. Agar sizga hisob kerak bo‘lsa, u bilan bog‘laning.')}</p>
          <Link to="/kirish" className="btn-primary mt-5 w-full">{t('Tizimga kirish')} <LuArrowRight className="h-4 w-4" /></Link>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Platforma egasi bo‘lish" subtitle="Birinchi ro‘yxatdan o‘tgan foydalanuvchi platforma egasi bo‘ladi va markazlarni boshqaradi.">
      <form onSubmit={submit} className="space-y-3.5">
        <label className="block">
          <span className="label-dark">{t('To‘liq ism *')}</span>
          <input className="input-dark" placeholder={t('Ism Familiya')} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required />
        </label>
        <label className="block">
          <span className="label-dark">{t('Telefon *')}</span>
          <div className="relative">
            <LuPhone className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/25" />
            <input className="input-dark pl-10" placeholder={t('+998 90 123 45 67')} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
          </div>
        </label>
        <label className="block">
          <span className="label-dark">{t('Email')} *</span>
          <input className="input-dark" type="email" autoComplete="email" placeholder="name@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
        </label>
        <label className="block">
          <span className="label-dark">{t('Login *')}</span>
          <input className="input-dark" placeholder={t('masalan: egasi')} autoComplete="username" value={form.login} onChange={(e) => setForm({ ...form, login: e.target.value })} required />
        </label>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <label className="block">
            <span className="label-dark">{t('Parol')} *</span>
            <div className="relative">
              <input type={show ? 'text' : 'password'} className="input-dark pr-10" placeholder={t('Kamida 8 belgi')} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
              <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/70">{show ? <LuEyeOff className="h-4 w-4" /> : <LuEye className="h-4 w-4" />}</button>
            </div>
          </label>
          <label className="block">
            <span className="label-dark">{t('Tasdiqlash *')}</span>
            <input type="password" className="input-dark" placeholder={t('Yana kiriting')} value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} required />
          </label>
        </div>
        <p className="text-[10px] leading-5 text-white/30">{t('Parolda kamida bitta harf va bitta raqam bo‘lishi kerak. Parol xeshlanadi va asl holatda saqlanmaydi.')}</p>
        {error && <div className="rounded-xl border border-red-400/20 bg-red-400/10 px-3 py-2.5 text-xs font-medium text-red-200">{error}</div>}
        <button type="submit" disabled={loading} className="btn-primary h-11 w-full">
          {loading ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <LuGraduationCap className="h-4 w-4" />}
          {loading ? t('Yaratilmoqda...') : t('Egasi hisobini yaratish')}
        </button>
      </form>
      <div className="mt-5 flex items-start gap-2 rounded-xl border border-white/10 bg-white/[0.04] p-3 text-[10px] leading-5 text-white/35">
        <LuShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky" />
        {t('Bir vaqtda bir nechta ro‘yxatdan o‘tish so‘rovi kelsa ham faqat bittasi egasi bo‘ladi — bu serverda atomik tekshiriladi.')}
      </div>
      <div className="mt-5 border-t border-white/10 pt-4 text-center text-xs text-white/35">
        {t('Hisobingiz bormi?')} <Link to="/kirish" className="font-bold text-sky hover:text-white">{t('Kirish')}</Link>
      </div>
    </AuthLayout>
  )
}

export function FreeSignupPage() {
  const { t } = useLanguage()
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { account } = useSelector((state) => state.auth)
  const [form, setForm] = useState({ companyName: '', firstName: '', lastName: '', phone: '', email: '', login: '', password: '', confirm: '', legalConsentAccepted: false })
  const [code, setCode] = useState('')
  const [challenge, setChallenge] = useState(null)
  const [emailVerified, setEmailVerified] = useState(false)
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!account) return
    if (account.company?.tenantSlug) {
      window.location.replace(`${tenantLoginUrl(account.company.tenantSlug)}?registered=1`)
      return
    }
    navigate(accountHome(account), { replace: true })
  }, [account, navigate])

  const requestEmailCode = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const result = await api('/auth/register-free/email-code/request', {
        method: 'POST',
        body: { email: form.email }
      })
      setChallenge(result)
      toast.success(t('Tasdiqlash kodi emailga yuborildi.'))
    } catch (err) {
      setError(t(err.message || 'Tasdiqlash kodini yuborishda xatolik.'))
    } finally {
      setLoading(false)
    }
  }

  const verifyEmail = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      await api('/auth/register-free/email-code/verify', {
        method: 'POST',
        body: { challengeId: challenge.challengeId, code }
      })
      setEmailVerified(true)
      setCode('')
      toast.success(t('Email manzili tasdiqlandi.'))
    } catch (err) {
      setError(t(err.message || 'Tasdiqlash kodi noto‘g‘ri yoki muddati tugagan.'))
    } finally {
      setLoading(false)
    }
  }

  const changeEmail = () => {
    setChallenge(null)
    setEmailVerified(false)
    setCode('')
    setForm((current) => ({ ...current, legalConsentAccepted: false }))
    setError('')
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!emailVerified || !challenge) {
      setError(t('Avval email manzilingizni tasdiqlang.'))
      return
    }
    if (!form.legalConsentAccepted) {
      setError(t('Markaz yaratish uchun hujjatlarga rozilik bering.'))
      return
    }
    if (form.password !== form.confirm) {
      setError(t('Parollar mos kelmadi.'))
      return
    }
    setLoading(true)
    setError('')
    try {
      const result = await dispatch(registerFree({
        companyName: form.companyName,
        fullName: `${form.firstName} ${form.lastName}`.trim(),
        phone: form.phone,
        email: form.email,
        emailChallengeId: challenge.challengeId,
        legalConsentAccepted: form.legalConsentAccepted,
        login: form.login,
        password: form.password
      })).unwrap()
      toast.success(t('Bepul tarifda hisobingiz yaratildi.'))
      if (result.company?.tenantSlug) {
        window.location.replace(`${tenantLoginUrl(result.company.tenantSlug)}?registered=1`)
        return
      }
      navigate(accountHome(result), { replace: true })
    } catch (err) {
      setError(t(err.message || 'Ro‘yxatdan o‘tishda xatolik.'))
      toast.error(t(err.message || 'Ro‘yxatdan o‘tishda xatolik.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title="Bepul tarifda ro‘yxatdan o‘tish" subtitle="Markazingiz uchun hisob yarating va bepul tarif imkoniyatlaridan foydalanishni boshlang.">
      {!emailVerified ? (
        <form onSubmit={challenge ? verifyEmail : requestEmailCode} className="space-y-3.5">
          <p className="text-xs leading-5 text-white/45">{t('Avval email manzilingizni tasdiqlang. Kod yuboramiz, tasdiqlangach markaz ma’lumotlari ochiladi.')}</p>
          <label className="block">
            <span className="label-dark">{t('Email')} *</span>
            <input className="input-dark" type="email" autoComplete="email" placeholder="name@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} disabled={Boolean(challenge)} required />
          </label>
          {challenge && (
            <label className="block">
              <span className="label-dark">{t('Email kodi')}</span>
              <p className="mb-2 text-[11px] text-white/40">{t('6 xonali kod yuborildi:')} <span className="font-bold text-sky">{challenge.maskedEmail}</span></p>
              <input className="input-dark text-center tracking-[0.35em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} required />
            </label>
          )}
          {error && <div role="alert" className="rounded-xl border border-red-400/20 bg-red-400/10 px-3 py-2.5 text-xs font-medium text-red-200">{error}</div>}
          <button type="submit" disabled={loading} className="btn-primary h-11 w-full">
            {loading ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <LuGraduationCap className="h-4 w-4" />}
            {loading ? t('Tekshirilmoqda...') : challenge ? t('Emailni tasdiqlash') : t('Tasdiqlash kodini yuborish')}
          </button>
          {challenge && <button type="button" onClick={changeEmail} className="w-full py-2 text-xs font-bold text-white/45 hover:text-white">{t('Emailni o‘zgartirish')}</button>}
        </form>
      ) : (
        <form onSubmit={submit} className="space-y-3.5">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-3 py-2.5 text-xs text-emerald-200">
            <span>{t('Email tasdiqlandi:')} <strong>{form.email}</strong></span>
            <button type="button" onClick={changeEmail} className="shrink-0 font-bold text-white/60 hover:text-white">{t('Emailni o‘zgartirish')}</button>
          </div>
          <label className="block">
            <span className="label-dark">{t('Markaz nomi *')}</span>
            <div className="relative">
              <LuBuilding2 className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/25" />
              <input className="input-dark pl-10" placeholder={t('Masalan: Bilim nuri')} value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} required />
            </div>
          </label>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <label className="block">
              <span className="label-dark">{t('Ism *')}</span>
              <input className="input-dark" placeholder={t('Ism')} value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required />
            </label>
            <label className="block">
              <span className="label-dark">{t('Familiya *')}</span>
              <input className="input-dark" placeholder={t('Familiya')} value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} required />
            </label>
          </div>
          <label className="block">
            <span className="label-dark">{t('Telefon *')}</span>
            <div className="relative">
              <LuPhone className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/25" />
              <input className="input-dark pl-10" placeholder={t('+998 90 123 45 67')} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
            </div>
          </label>
          <label className="block">
            <span className="label-dark">{t('Login *')}</span>
            <input className="input-dark" placeholder={t('masalan: markazim')} autoComplete="username" value={form.login} onChange={(e) => setForm({ ...form, login: e.target.value })} required />
          </label>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <label className="block">
              <span className="label-dark">{t('Parol *')}</span>
              <div className="relative">
                <input type={show ? 'text' : 'password'} className="input-dark pr-10" placeholder={t('Kamida 8 belgi')} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
                <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/70">{show ? <LuEyeOff className="h-4 w-4" /> : <LuEye className="h-4 w-4" />}</button>
              </div>
            </label>
            <label className="block">
              <span className="label-dark">{t('Tasdiqlash *')}</span>
              <input type="password" className="input-dark" placeholder={t('Yana kiriting')} value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} required />
            </label>
          </div>
          <p className="text-[10px] leading-5 text-white/30">{t('Parolda kamida bitta harf va bitta raqam bo‘lishi kerak. Bepul tarif imkoniyatlari platforma egasi tomonidan belgilanadi.')}</p>
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.035] p-3 text-[11px] leading-5 text-white/65 transition hover:border-cyan-300/25">
            <input
              type="checkbox"
              checked={form.legalConsentAccepted}
              onChange={(event) => setForm({ ...form, legalConsentAccepted: event.target.checked })}
              required
              className="mt-1 h-4 w-4 shrink-0 accent-sky-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
            />
            <span>
              {t('Quyidagi hujjatlarni o‘qidim va roziman:')}{' '}
              <Link to="/oferta" target="_blank" rel="noreferrer" className="font-bold text-sky underline underline-offset-2 hover:text-white">{t('Ommaviy oferta')}</Link>
              {' '}{t('va')}{' '}
              <Link to="/maxfiylik" target="_blank" rel="noreferrer" className="font-bold text-sky underline underline-offset-2 hover:text-white">{t('Maxfiylik siyosati')}</Link>
            </span>
          </label>
          {error && <div role="alert" className="rounded-xl border border-red-400/20 bg-red-400/10 px-3 py-2.5 text-xs font-medium text-red-200">{error}</div>}
          <button type="submit" disabled={loading} className="btn-primary h-11 w-full">
            {loading ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <LuGraduationCap className="h-4 w-4" />}
            {loading ? t('Yaratilmoqda...') : t('Bepul hisob yaratish')}
          </button>
        </form>
      )}
      <div className="mt-5 border-t border-white/10 pt-4 text-center text-xs text-white/35">
        {t('Hisobingiz bormi?')} <Link to="/kirish" className="font-bold text-sky hover:text-white">{t('Kirish')}</Link>
      </div>
    </AuthLayout>
  )
}
