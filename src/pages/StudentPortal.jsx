import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { QRCodeCanvas } from 'qrcode.react'
import { api, API_BASE } from '../lib/api.js'
import { Modal } from '../components/ui.jsx'
import EduCoinIcon from '../components/EduCoinIcon.jsx'
import RankMedal from '../components/RankMedal.jsx'
import {
  LuArrowLeft, LuAward, LuBookOpen, LuCalendarDays, LuCheck, LuChevronRight, LuClock3,
  LuGraduationCap, LuHouse, LuLoaderCircle, LuMessageCircle, LuMessageSquare, LuQrCode, LuRefreshCw,
  LuSend, LuShoppingBag, LuStar, LuUserRound, LuWallet
} from 'react-icons/lu'

const TABS = [
  { id: 'home', title: 'Asosiy', icon: LuHouse },
  { id: 'group', title: 'Guruh', icon: LuGraduationCap },
  { id: 'homework', title: 'Vazifalar', icon: LuBookOpen },
  { id: 'calendar', title: 'Davomat', icon: LuCalendarDays },
  { id: 'grades', title: 'Baholar', icon: LuStar },
  { id: 'achievements', title: 'Yutuqlar', icon: LuAward },
  { id: 'qr', title: 'QR karta', icon: LuQrCode },
  { id: 'store', title: 'Do‘kon', icon: LuShoppingBag },
  { id: 'feedback', title: 'Fikrlar', icon: LuMessageSquare },
  { id: 'messages', title: 'Xabarlar', icon: LuMessageCircle },
  { id: 'settings', title: 'Sozlamalar', icon: LuUserRound }
]

const PREFERENCE_LABELS = {
  homework: 'Yangi uyga vazifalar',
  reminders: 'Darsdan 1 soat oldingi eslatma',
  lessonSummary: 'Dars tugagandagi xulosa',
  achievements: 'Yangi yutuq va nishonlar',
  store: 'Do‘kon va EduCoin xabarlari'
}
const TELEGRAM_BOT_USERNAME = import.meta.env.VITE_TELEGRAM_BOT_USERNAME || ''

function formatDate(value) {
  if (!value) return '—'
  return new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString('uz-UZ', { day: 'numeric', month: 'long', year: 'numeric' })
}

function Card({ children, className = '' }) {
  return <section className={`rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 ${className}`}>{children}</section>
}

function Title({ children, hint }) {
  return <div className="mb-4"><h2 className="text-base font-black text-slate-900">{children}</h2>{hint && <p className="mt-1 text-xs leading-5 text-slate-500">{hint}</p>}</div>
}

function StudentPortal() {
  const [initData, setInitData] = useState('')
  const [studentId, setStudentId] = useState('')
  const [dashboard, setDashboard] = useState(null)
  const [store, setStore] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('home')
  const [selectedGroup, setSelectedGroup] = useState('')
  const [photoUrl, setPhotoUrl] = useState('')
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')
  const [qrModalOpen, setQrModalOpen] = useState(false)
  const [feedback, setFeedback] = useState([])
  const [feedbackText, setFeedbackText] = useState('')
  const [feedbackRating, setFeedbackRating] = useState(5)
  const qrRef = useRef(null)
  const photoUrlRef = useRef('')
  const headers = useMemo(() => ({
    'x-telegram-init-data': initData,
    'x-student-id': studentId
  }), [initData, studentId])

  const loadData = useCallback(async (data = initData, id = studentId) => {
    if (!data) {
      setLoading(false)
      setError('Mini App’ni Telegram botdan oching va avval telefon raqamingizni ulashing.')
      return
    }
    setLoading(true)
    setError('')
    const requestHeaders = { 'x-telegram-init-data': data, 'x-student-id': id }
    try {
      const auth = await api('/student/auth', { method: 'POST', body: { initData: data, studentId: id } })
      setStudentId(auth.studentId)
      const [profile, photo, feedbackData] = await Promise.all([
        api('/student/dashboard', { headers: requestHeaders }),
        fetch(`${API_BASE}/student/photo`, { headers: requestHeaders }),
        api('/student/feedback', { headers: requestHeaders })
      ])
      setDashboard({
        ...profile,
        student: { ...profile.student, qrCode: profile.student.qrCode || auth.student?.qrCode || '' }
      })
      setFeedback(feedbackData.feedback || [])
      if (photo.ok) {
        const nextPhotoUrl = URL.createObjectURL(await photo.blob())
        if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current)
        photoUrlRef.current = nextPhotoUrl
        setPhotoUrl(nextPhotoUrl)
      } else {
        if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current)
        photoUrlRef.current = ''
        setPhotoUrl('')
      }
      if (profile.subscription.educoin) {
        setStore(await api('/student/store', { headers: requestHeaders }))
      } else {
        setStore(null)
      }
      setError('')
    } catch (requestError) {
      setError(requestError.message || 'O‘quvchi ma’lumotlarini yuklab bo‘lmadi.')
    } finally {
      setLoading(false)
    }
  }, [initData, studentId])

  useEffect(() => {
    let timer
    let disposed = false
    const startedAt = Date.now()
    const start = () => {
      if (disposed) return
      const webApp = window.Telegram?.WebApp
      if (!webApp && Date.now() - startedAt < 5000) {
        timer = window.setTimeout(start, 100)
        return
      }
      webApp?.ready()
      webApp?.expand()
      const params = new URLSearchParams(window.location.search)
      const rawInitData = webApp?.initData || ''
      const id = params.get('student') || ''
      setInitData(rawInitData)
      setStudentId(id)
      void loadData(rawInitData, id)
    }
    start()
    return () => {
      disposed = true
      window.clearTimeout(timer)
      if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current)
    }
  }, [])

  const refresh = () => loadData()
  const currentGroup = dashboard?.groups.find((group) => group.id === selectedGroup) || dashboard?.groups[0]
  const allHomework = useMemo(() => dashboard?.homework || [], [dashboard])

  useEffect(() => {
    if (tab !== 'store' || !dashboard?.subscription?.educoin) return
    let disposed = false
    api('/student/store', { headers }).then((data) => {
      if (!disposed) setStore(data)
    }).catch(() => {})
    return () => { disposed = true }
  }, [tab, dashboard?.subscription?.educoin, headers])

  const buyProduct = async (product) => {
    setBusy(product.id)
    setMessage('')
    try {
      await api(`/student/store/${encodeURIComponent(product.id)}/purchase`, { method: 'POST', headers, body: {} })
      setMessage('Xarid so‘rovi yuborildi.')
      await refresh()
    } catch (requestError) {
      setMessage(requestError.message)
    } finally {
      setBusy('')
    }
  }

  const submitFeedback = async (event) => {
    event.preventDefault()
    setBusy('feedback')
    setMessage('')
    try {
      const result = await api('/student/feedback', {
        method: 'POST',
        headers,
        body: { rating: feedbackRating, text: feedbackText }
      })
      setMessage(result.message)
      setFeedbackText('')
      setFeedbackRating(5)
      setFeedback((await api('/student/feedback', { headers })).feedback)
    } catch (requestError) {
      setMessage(requestError.message)
    } finally {
      setBusy('')
    }
  }

  const savePreferences = async (key, value) => {
    const preferences = { ...dashboard.preferences, [key]: value }
    setDashboard((current) => ({ ...current, preferences }))
    try {
      await api('/student/settings', { method: 'PATCH', headers, body: preferences })
    } catch (requestError) {
      setDashboard((current) => ({ ...current, preferences: dashboard.preferences }))
      setMessage(requestError.message)
    }
  }

  const makeQrCard = async (sendToTelegram) => {
    const source = qrRef.current?.querySelector('canvas')
    if (!source || !dashboard?.student.qrCode) return
    setBusy(sendToTelegram ? 'send-qr' : 'download-qr')
    setMessage('')
    try {
      const canvas = document.createElement('canvas')
      canvas.width = 900
      canvas.height = 1120
      const context = canvas.getContext('2d')
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.fillStyle = '#0f172a'
      context.textAlign = 'center'
      context.font = 'bold 42px sans-serif'
      context.fillText('EduNur — QR davomat kartasi', 450, 110)
      const qrSize = 570
      context.drawImage(source, (900 - qrSize) / 2, 185, qrSize, qrSize)
      context.font = 'bold 36px sans-serif'
      context.fillText(dashboard.student.fullName, 450, 840, 780)
      context.font = '26px sans-serif'
      context.fillStyle = '#475569'
      context.fillText(dashboard.student.companyName, 450, 900, 780)
      context.fillText(currentGroup?.name || 'O‘quvchi', 450, 950, 780)
      context.font = '20px sans-serif'
      context.fillText('Davomat uchun QR-kodni skaner qiling', 450, 1030)
      const image = canvas.toDataURL('image/png')
      if (sendToTelegram) {
        const result = await api('/student/qr/send', { method: 'POST', headers, body: { image } })
        setMessage(result.message)
      } else {
        const link = document.createElement('a')
        link.download = 'edunur-qr-karta.png'
        link.href = image
        link.click()
      }
    } catch (requestError) {
      setMessage(requestError.message || 'QR kartani tayyorlab bo‘lmadi.')
    } finally {
      setBusy('')
    }
  }

  if (loading) {
    return <div className="grid min-h-screen place-items-center bg-slate-50"><div className="flex items-center gap-3 text-sm font-bold text-slate-500"><LuLoaderCircle className="h-5 w-5 animate-spin text-blue-600" />O‘quvchi paneli yuklanmoqda...</div></div>
  }

  if (error || !dashboard) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50 p-5">
        <Card className="w-full max-w-md text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-blue-600"><LuGraduationCap className="h-7 w-7" /></div>
          <h1 className="mt-4 text-xl font-black text-slate-900">O‘quvchi paneli</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">{error}</p>
          {TELEGRAM_BOT_USERNAME
            ? <a href={`https://t.me/${TELEGRAM_BOT_USERNAME}`} className="mt-5 inline-flex rounded-xl bg-blue-600 px-4 py-3 text-sm font-extrabold text-white">Telegram botni ochish</a>
            : <p className="mt-5 text-xs font-semibold text-slate-400">Markazingiz yuborgan Telegram bot havolasidan kiring.</p>}
        </Card>
      </main>
    )
  }

  const student = dashboard.student
  const achievements = dashboard.achievements || []
  const unlockedAchievements = achievements.filter((entry) => entry.unlocked).length
  const awardedAchievements = achievements.filter((entry) => entry.awarded).length
  const tabTitle = TABS.find((item) => item.id === tab)?.title || 'Asosiy'
  const navTo = (id) => {
    setTab(id)
    setMessage('')
    if (id === 'group') setSelectedGroup(dashboard.groups[0]?.id || '')
  }

  return (
    <main className="min-h-screen bg-[#f5f7fb] pb-24 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 px-4 py-3 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {photoUrl
              ? <img src={photoUrl} alt="" className="h-10 w-10 rounded-2xl object-cover" />
              : <span className="grid h-10 w-10 place-items-center rounded-2xl bg-blue-600 text-sm font-black text-white">{student.fullName?.slice(0, 1)}</span>}
            <div className="min-w-0">
              <p className="truncate text-sm font-black">{student.fullName}</p>
              <p className="truncate text-[11px] font-semibold text-slate-500">{student.companyName}</p>
            </div>
          </div>
          <button type="button" onClick={refresh} aria-label="Yangilash" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-600"><LuRefreshCw className="h-4 w-4" /></button>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 py-5 sm:py-7">
        <div className="mb-5 flex items-center justify-between">
          {tab !== 'home' ? <button type="button" onClick={() => navTo('home')} className="flex items-center gap-1 text-xs font-extrabold text-slate-500"><LuArrowLeft className="h-4 w-4" />Orqaga</button> : <p className="text-xs font-bold uppercase tracking-[.15em] text-blue-600">O‘quvchi kabineti</p>}
          <span className="text-xs font-bold text-slate-400">{tabTitle}</span>
        </div>

        {message && <div className="mb-4 rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-800">{message}</div>}

        {tab === 'home' && (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-[28px] bg-gradient-to-br from-[#0d2b63] via-blue-700 to-cyan-500 p-5 text-white shadow-xl shadow-blue-900/10 sm:p-7">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-bold text-white/65">Xush kelibsiz!</p>
                  <h1 className="mt-2 max-w-xl text-2xl font-black leading-tight sm:text-3xl">{student.fullName}</h1>
                  <p className="mt-2 text-sm text-white/70">{student.companyName}</p>
                </div>
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/15"><LuGraduationCap className="h-6 w-6" /></div>
              </div>
              <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  ['Guruhlar', dashboard.groups.length],
                  ['Baholar', dashboard.grades.length],
                  ['Davomat', `${dashboard.attendance.filter((entry) => entry.status === 'present').length} dars`],
                  ['EduCoin', dashboard.subscription.educoin ? student.coinBalance : '—']
                ].map(([label, value]) => <div key={label} className="rounded-2xl bg-white/10 p-3"><p className="text-[10px] font-bold text-white/60">{label === 'EduCoin' && <EduCoinIcon className="mr-1 inline-grid h-3 w-3 align-[-2px] text-[8px]" />}{label}</p><p className="mt-1 text-lg font-black">{value}</p></div>)}
              </div>
            </div>
            <button type="button" onClick={() => setQrModalOpen(true)} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-4 py-3 text-sm font-black text-white shadow-sm"><LuQrCode className="h-5 w-5" />QR kartani ko‘rsatish</button>
            {dashboard.subscription.educoin && dashboard.coinForecast && <Card className="border-amber-200 bg-gradient-to-br from-amber-50 to-white">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-wider text-amber-700">Shu oy uchun oldindan</p>
                  <h2 className="mt-1 text-base font-black text-slate-900">Kutilayotgan EduCoin</h2>
                  <p className="mt-1 max-w-md text-xs leading-5 text-slate-500">Joriy oy natijalaringiz bo‘yicha hisoblanadi va keyingi oyning 1-kunida balansingizga qo‘shiladi.</p>
                </div>
                <div className="rounded-2xl bg-amber-100 px-4 py-3 text-center text-amber-800"><p className="text-2xl font-black">+{dashboard.coinForecast.amount}</p><EduCoinIcon className="mx-auto mt-1 h-5 w-5 text-[11px]" /></div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  ['Baholar', dashboard.coinForecast.grades],
                  ['Vazifalar', dashboard.coinForecast.homework],
                  ['Davomat', dashboard.coinForecast.attendance],
                  ['Reyting', dashboard.coinForecast.ranking]
                ].map(([label, value]) => <div key={label} className="rounded-xl bg-white p-3"><p className="text-[10px] font-bold text-slate-400">{label}</p><p className="mt-1 text-sm font-black text-slate-700">{value}</p></div>)}
              </div>
              <button type="button" onClick={() => navTo('store')} className="mt-4 inline-flex items-center gap-1 text-xs font-extrabold text-amber-700">Do‘konga o‘tish <LuChevronRight className="h-4 w-4" /></button>
            </Card>}
            {dashboard.groups.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {dashboard.groups.map((group) => (
                  <button key={group.id} type="button" onClick={() => { setSelectedGroup(group.id); navTo('group') }} className="text-left">
                    <Card className="h-full transition hover:-translate-y-0.5 hover:shadow-md">
                      <div className="flex items-center justify-between gap-2">
                        <div><p className="text-sm font-black">{group.name}</p><p className="mt-1 text-xs text-slate-500">{group.course}</p></div>
                        <LuChevronRight className="h-5 w-5 text-slate-400" />
                      </div>
                      <div className="mt-4 flex flex-wrap gap-3 text-[11px] font-bold text-slate-500">
                        <span className="flex items-center gap-1"><LuClock3 className="h-3.5 w-3.5" />{group.time || 'Vaqt belgilanmagan'}</span>
                        <span className="flex items-center gap-1">{group.rank ? <><RankMedal rank={group.rank} className="h-4 w-4 text-[8px]" />Guruhda {group.rank}-o‘rin</> : <><LuAward className="h-3.5 w-3.5" />Reyting hali yo‘q</>}</span>
                      </div>
                    </Card>
                  </button>
                ))}
              </div>
            ) : <Card><p className="text-sm text-slate-500">Sizga faol guruh biriktirilmagan.</p></Card>}
            <div className="grid gap-4 md:grid-cols-2">
              <Card><Title hint="Oxirgi qayd etilgan baholaringiz">So‘nggi baholar</Title><div className="space-y-2">{dashboard.grades.slice(0, 4).map((grade) => <div key={grade.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-3"><span><span className="block text-xs font-bold">{grade.note || grade.groupName || 'Dars bahosi'}</span><span className="text-[10px] text-slate-400">{formatDate(grade.date)}</span></span><b className="text-lg text-blue-700">{grade.grade}</b></div>)}{!dashboard.grades.length && <p className="text-xs text-slate-400">Hozircha baholar yo‘q.</p>}</div></Card>
              <Card><Title hint="Bajarish holati bilan">Yaqin vazifalar</Title><div className="space-y-2">{allHomework.slice(0, 4).map((item) => <div key={item.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-3"><span><span className="block text-xs font-bold">{item.title || 'Uyga vazifa'}</span><span className="text-[10px] text-slate-400">{formatDate(item.date)}</span></span><span className="rounded-full bg-blue-100 px-2 py-1 text-[10px] font-bold text-blue-700">{item.status}</span></div>)}{!allHomework.length && <p className="text-xs text-slate-400">Hozircha vazifalar yo‘q.</p>}</div></Card>
            </div>
          </div>
        )}

        {tab === 'group' && (
          <div className="space-y-4">
            {dashboard.groups.length > 1 && <div className="flex flex-wrap gap-2">{dashboard.groups.map((group) => <button key={group.id} type="button" onClick={() => setSelectedGroup(group.id)} className={`rounded-xl px-3 py-2 text-xs font-bold ${currentGroup?.id === group.id ? 'bg-blue-600 text-white' : 'bg-white text-slate-600'}`}>{group.name}</button>)}</div>}
            {currentGroup ? <>
              <Card className="bg-gradient-to-br from-white to-blue-50">
                <Title hint={`${currentGroup.course} · ${currentGroup.teacherName || 'O‘qituvchi'}`}>{currentGroup.name}</Title>
                <div className="grid gap-3 sm:grid-cols-3">
                   {[['Dars vaqti', currentGroup.time || 'Belgilanmagan'], ['Dars kunlari', currentGroup.days.join(', ') || 'Belgilanmagan'], ['Guruhdagi o‘rningiz', currentGroup.rank ? <span className="inline-flex items-center gap-1"><RankMedal rank={currentGroup.rank} className="h-5 w-5 text-[9px]" />{currentGroup.rank} / {currentGroup.groupSize}</span> : 'Baholar kiritilmagan']].map(([label, value]) => <div key={label} className="rounded-2xl bg-white p-3"><p className="text-[10px] font-bold text-slate-400">{label}</p><p className="mt-1 text-sm font-black">{value}</p></div>)}
                </div>
                {currentGroup.telegramGroupLink && <a className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-extrabold text-white" href={currentGroup.telegramGroupLink} target="_blank" rel="noreferrer">Telegram guruhiga o‘tish <LuChevronRight className="h-4 w-4" /></a>}
              </Card>
              <Card><Title hint="Joriy oyning o‘rtacha baholari bo‘yicha eng yaxshi 3 o‘quvchi">Guruh reytingi</Title><div className="space-y-2">{(currentGroup.leaderboard || []).slice(0, 3).map((entry) => <div key={entry.studentId} className={`flex items-center gap-3 rounded-xl p-3 ${entry.isMe ? 'bg-blue-50' : 'bg-slate-50'}`}><RankMedal rank={entry.rank} /><span className="min-w-0 flex-1 truncate text-xs font-extrabold">{entry.fullName}{entry.isMe && <span className="ml-1 text-[10px] text-blue-600">(siz)</span>}</span><span className="text-xs font-black text-slate-600">{entry.average}</span></div>)}{!currentGroup.leaderboard?.length && <p className="text-xs text-slate-400">Reyting uchun hali baholar kiritilmagan.</p>}</div></Card>
              <Card><Title hint="O‘tilgan va rejalashtirilgan mavzular">Dars rejasi</Title><div className="space-y-2">{currentGroup.plans.map((plan) => { const completed = currentGroup.attendance.some((entry) => entry.date === plan.date); return <div key={plan.id} className="flex items-start gap-3 rounded-xl bg-slate-50 p-3"><span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full ${completed ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}><LuCheck className="h-4 w-4" /></span><div><p className="text-xs font-black">{plan.title} <span className={`ml-1 text-[10px] ${completed ? 'text-emerald-700' : 'text-blue-700'}`}>{completed ? 'O‘tilgan' : 'Rejada'}</span></p><p className="mt-1 text-[10px] text-slate-500">{formatDate(plan.date)}{plan.description ? ` · ${plan.description}` : ''}</p></div></div>})}{!currentGroup.plans.length && <p className="text-xs text-slate-400">Dars rejasi hali kiritilmagan.</p>}</div></Card>
              <Card><Title>Vazifalar holati</Title><div className="space-y-2">{currentGroup.homework.map((item) => <div key={item.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-3"><span><b className="block text-xs">{item.title || 'Uyga vazifa'}</b><span className="text-[10px] text-slate-400">{formatDate(item.date)}</span></span><span className="text-xs font-extrabold text-blue-700">{item.status}</span></div>)}{!currentGroup.homework.length && <p className="text-xs text-slate-400">Vazifa qaydlari yo‘q.</p>}</div></Card>
            </> : <Card><p className="text-sm text-slate-500">Guruh ma’lumoti topilmadi.</p></Card>}
          </div>
        )}

        {tab === 'homework' && <Card><Title hint="Bajarilgan va bajarilmagan uyga vazifalaringiz">Uyga vazifalar</Title><div className="space-y-2">{allHomework.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 p-3"><div><p className="text-sm font-extrabold">{item.title || 'Uyga vazifa'}</p><p className="mt-1 text-[11px] text-slate-500">{formatDate(item.date)}{item.note ? ` · ${item.note}` : ''}</p></div><span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${item.status === 'topshirildi' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{item.status}</span></div>)}{!allHomework.length && <p className="text-sm text-slate-400">Uyga vazifalar hozircha yo‘q.</p>}</div></Card>}

        {tab === 'calendar' && <div className="space-y-4"><Card><Title hint="Dars kunlari ramka bilan, qayd qilingan davomat esa holati bilan ko‘rsatiladi.">{new Date().toLocaleDateString('uz-UZ', { month: 'long', year: 'numeric' })}</Title><div className="grid grid-cols-7 gap-1">{['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'].map((day) => <span key={day} className="py-2 text-center text-[10px] font-extrabold text-slate-400">{day}</span>)}{Array.from({ length: (new Date(new Date().getFullYear(), new Date().getMonth(), 1).getDay() + 6) % 7 }, (_, index) => <span key={`empty-${index}`} />)}{Array.from({ length: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate() }, (_, index) => { const dayNumber = index + 1; const date = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(dayNumber).padStart(2, '0')}`; const dayCode = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'][new Date(new Date().getFullYear(), new Date().getMonth(), dayNumber).getDay()]; const scheduled = dashboard.groups.some((group) => group.days.includes(dayCode)); const attendance = dashboard.attendance.find((entry) => entry.date === date); return <div key={date} className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border text-xs font-bold ${attendance?.status === 'present' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : attendance ? 'border-amber-200 bg-amber-50 text-amber-700' : scheduled ? 'border-blue-300 bg-blue-50 text-blue-700' : 'border-transparent bg-slate-50 text-slate-500'}`}><span>{dayNumber}</span>{scheduled && <span className="mt-0.5 h-1 w-1 rounded-full bg-current" />}</div>})}</div><div className="mt-3 flex flex-wrap gap-3 text-[10px] font-semibold text-slate-500"><span>Ramka — dars kuni</span><span className="text-emerald-700">Yashil — keldi</span><span className="text-amber-700">Sariq — davomat qaydi</span></div></Card><Card><Title hint="Oxirgi davomat qaydlari">Davomat tarixi</Title><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{dashboard.attendance.map((entry) => <div key={`${entry.groupId}-${entry.date}`} className="flex items-center justify-between rounded-xl bg-slate-50 p-3"><span className="text-xs font-bold">{formatDate(entry.date)}</span><span className={`rounded-full px-2 py-1 text-[10px] font-black ${entry.status === 'present' ? 'bg-emerald-100 text-emerald-700' : entry.status === 'late' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`}>{entry.status === 'present' ? 'Keldi' : entry.status === 'late' ? 'Kechikdi' : entry.status === 'excused' ? 'Sababli' : 'Kelmadi'}</span></div>)}{!dashboard.attendance.length && <p className="text-sm text-slate-400">Davomat qaydlari yo‘q.</p>}</div></Card></div>}

        {tab === 'grades' && <Card><Title hint="Sana va dars qaydi bilan">Baholar</Title><div className="space-y-2">{dashboard.grades.map((grade) => <div key={grade.id} className="flex items-center justify-between rounded-2xl bg-slate-50 p-4"><div><p className="text-sm font-extrabold">{grade.note || 'Dars bahosi'}</p><p className="mt-1 text-[11px] text-slate-500">{formatDate(grade.date)}</p></div><span className="grid h-11 w-11 place-items-center rounded-2xl bg-amber-100 text-lg font-black text-amber-700">{grade.grade}</span></div>)}{!dashboard.grades.length && <p className="text-sm text-slate-400">Baholar kiritilmagan.</p>}</div></Card>}

        {tab === 'achievements' && <Card><Title hint={`${awardedAchievements} ta berildi · ${unlockedAchievements} / ${achievements.length} shart bajarildi · yutuqlar oy oxirida beriladi`}>Yutuqlar va nishonlar</Title><div className="grid gap-3 sm:grid-cols-2">{achievements.map((achievement) => <div key={achievement.id} className={`rounded-2xl border p-4 ${achievement.unlocked ? 'border-amber-200 bg-amber-50' : 'border-slate-100 bg-slate-50'}`}><div className="flex items-start gap-3"><span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${achievement.unlocked ? 'bg-amber-100 text-amber-700' : 'bg-white text-slate-400'}`}><LuAward className="h-5 w-5" /></span><div className="min-w-0"><p className="text-sm font-black">{achievement.title}</p><p className="mt-1 text-xs leading-5 text-slate-500">{achievement.description}</p></div></div><div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white"><div className={`h-full rounded-full ${achievement.unlocked ? 'bg-amber-500' : 'bg-blue-500'}`} style={{ width: `${achievement.progress}%` }} /></div><div className="mt-2 flex items-center justify-between gap-2 text-[10px] font-bold"><span className="text-slate-400">{achievement.current}/{achievement.target} {achievement.unit}</span><span className={achievement.awarded ? 'text-amber-700' : achievement.unlocked ? 'text-blue-700' : 'text-slate-500'}>{achievement.awarded ? 'Berildi' : achievement.unlocked ? 'Oy oxirida beriladi' : `Yana ${achievement.remaining} ${achievement.unit} qoldi`}</span></div></div>)}</div></Card>}

        {tab === 'qr' && <Card className="mx-auto max-w-lg text-center"><Title hint="O‘qituvchi QR-kodni skanerlab davomatni belgilaydi">QR davomat kartasi</Title>{student.qrCode ? <><div ref={qrRef} className="mx-auto inline-block rounded-2xl border border-slate-100 bg-white p-4"><QRCodeCanvas value={student.qrCode} size={240} level="H" includeMargin /></div><p className="mt-3 text-sm font-black">{student.fullName}</p><p className="mt-1 text-xs text-slate-500">{student.companyName}</p><div className="mt-5 flex flex-wrap justify-center gap-2"><button type="button" disabled={Boolean(busy)} onClick={() => makeQrCard(false)} className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-extrabold text-white disabled:opacity-50">{busy === 'download-qr' ? 'Tayyorlanmoqda...' : 'Rasmni yuklab olish'}</button><button type="button" disabled={Boolean(busy)} onClick={() => makeQrCard(true)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-extrabold text-slate-700 disabled:opacity-50">{busy === 'send-qr' ? 'Yuborilmoqda...' : 'Telegram botga yuborish'}</button></div></> : <p className="text-sm text-slate-500">QR karta tayyor emas. Telegram bot orqali qayta bog‘laning.</p>}</Card>}

        {tab === 'store' && <div className="space-y-4"><Card className="bg-gradient-to-r from-amber-500 to-orange-500 text-white"><div className="flex items-center justify-between"><div><p className="text-xs font-bold text-white/75">EduCoin balansingiz</p><p className="mt-1 flex items-center gap-2 text-3xl font-black">{store?.balance ?? student.coinBalance} <EduCoinIcon className="h-7 w-7 text-base" /></p>{dashboard.coinForecast && <p className="mt-2 flex items-center gap-1 text-xs font-bold text-white/80">Shu oy uchun kutilayotgan: +{dashboard.coinForecast.amount} <EduCoinIcon className="h-3.5 w-3.5 text-[8px]" /></p>}</div><LuWallet className="h-8 w-8 text-white/70" /></div></Card>{!dashboard.subscription.educoin ? <Card><p className="text-sm text-slate-500">EduCoin do‘koni markazingiz tarifida yoqilmagan.</p></Card> : <Card><Title hint="EduCoin’laringizga mahsulot tanlang">Markaz do‘koni</Title><div className="grid gap-3 sm:grid-cols-2">{(store?.products || []).map((product) => { const outOfStock = Number.isInteger(product.stock) && product.stock < 1; return <div key={product.id} className="overflow-hidden rounded-2xl border border-slate-100"><div className="h-40 bg-slate-100">{product.image && <img src={`${API_BASE}/public/student-store/photos/${encodeURIComponent(product.image)}`} alt={product.name} className="h-full w-full object-cover" />}</div><div className="p-4"><p className="text-sm font-black">{product.name}</p><p className="mt-1 text-xs leading-5 text-slate-500">{product.description || ' '}</p><div className="mt-4 flex items-center justify-between gap-2"><span className="flex items-center gap-1 text-sm font-black text-amber-700">{product.price} <EduCoinIcon className="h-4 w-4 text-[9px]" /></span><button type="button" disabled={Boolean(busy) || store.balance < product.price || outOfStock} onClick={() => buyProduct(product)} className="rounded-lg bg-blue-600 px-3 py-2 text-[10px] font-extrabold text-white disabled:opacity-40">{busy === product.id ? '...' : outOfStock ? 'Qolmadi' : 'Sotib olish'}</button></div></div></div>})}{!store?.products?.length && <p className="text-sm text-slate-400">Hozircha do‘konda mahsulot yo‘q.</p>}</div></Card>}<Card><Title hint="Mukofotlar, xaridlar va qaytarimlar"><span className="inline-flex items-center gap-1">EduCoin tarixi <EduCoinIcon className="h-4 w-4 text-[9px]" /></span></Title><div className="space-y-2">{(store?.transactions || []).map((entry) => <div key={entry.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3"><span><b className="block text-xs">{entry.reason}</b><span className="text-[10px] text-slate-400">{new Date(entry.createdAt).toLocaleDateString('uz-UZ')}</span></span><b className={`text-sm ${entry.amount > 0 ? 'text-emerald-700' : 'text-red-600'}`}>{entry.amount > 0 ? '+' : ''}{entry.amount}<EduCoinIcon className="ml-1 inline-grid h-3.5 w-3.5 align-[-2px] text-[8px]" /></b></div>)}{!store?.transactions?.length && <p className="text-xs text-slate-400">EduCoin harakati hozircha yo‘q.</p>}</div></Card><Card><Title>Oldingi xaridlar</Title><div className="space-y-2">{(store?.purchases || []).map((purchase) => <div key={purchase.id} className="flex justify-between rounded-xl bg-slate-50 p-3 text-xs"><b>{purchase.productName}</b><span className="inline-flex items-center gap-1">{purchase.price} <EduCoinIcon className="h-3.5 w-3.5 text-[8px]" /> · {purchase.status}</span></div>)}{!store?.purchases?.length && <p className="text-xs text-slate-400">Xaridlar yo‘q.</p>}</div></Card></div>}

        {tab === 'feedback' && <div className="space-y-4">
          <Card>
            <Title hint="Darslar, o‘qituvchilar yoki markaz haqidagi fikringizni yozing">Fikr yozish</Title>
            <form onSubmit={submitFeedback} className="space-y-3">
              <div>
                <p className="mb-2 text-xs font-bold text-slate-500">Baholang</p>
                <div className="flex gap-1">{[1, 2, 3, 4, 5].map((star) => <button key={star} type="button" onClick={() => setFeedbackRating(star)} aria-label={`${star} yulduz`} className={`rounded-lg p-1.5 transition ${star <= feedbackRating ? 'text-amber-500' : 'text-slate-300'}`}><LuStar className="h-7 w-7 fill-current" /></button>)}</div>
              </div>
              <textarea className="input min-h-[110px] resize-y" value={feedbackText} onChange={(event) => setFeedbackText(event.target.value)} placeholder="Fikringizni shu yerga yozing..." maxLength={1500} required minLength={5} />
              <button type="submit" disabled={busy === 'feedback'} className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-extrabold text-white disabled:opacity-50"><LuSend className="h-4 w-4" />{busy === 'feedback' ? 'Yuborilmoqda...' : 'Fikrni yuborish'}</button>
            </form>
          </Card>
          <Card>
            <Title hint="Siz yuborgan fikrlar va markaz javoblari">Fikrlarim</Title>
            <div className="space-y-2">{feedback.map((item) => <div key={item.id} className="rounded-2xl bg-slate-50 p-4"><div className="flex items-center justify-between gap-2"><span className="flex items-center gap-1 text-amber-500">{[1, 2, 3, 4, 5].map((star) => <LuStar key={star} className={`h-3.5 w-3.5 ${star <= item.rating ? 'fill-current' : 'text-slate-300'}`} />)}</span><span className="text-[10px] font-bold text-slate-400">{new Date(item.createdAt).toLocaleString('uz-UZ')}</span></div><p className="mt-2 text-xs leading-5 text-slate-600">{item.text}</p>{item.adminReply && <p className="mt-2 rounded-xl bg-white p-2 text-xs font-semibold text-blue-700">Javob: {item.adminReply}</p>}</div>)}{!feedback.length && <p className="text-sm text-slate-400">Hali fikr yubormagansiz.</p>}</div>
          </Card>
        </div>}

        {tab === 'messages' && <Card><Title hint="Markaz va Telegram botdan kelgan xabarlar">Xabarlar</Title><div className="space-y-2">{dashboard.notifications.map((notification) => <div key={notification.id} className="rounded-2xl bg-slate-50 p-4"><p className="text-sm font-black">{notification.title || 'Xabarnoma'}</p><p className="mt-1 text-xs leading-5 text-slate-600">{notification.text}</p><p className="mt-2 text-[10px] text-slate-400">{notification.createdAt ? new Date(notification.createdAt).toLocaleString('uz-UZ') : ''}</p></div>)}{!dashboard.notifications.length && <p className="text-sm text-slate-400">Yangi xabarlar yo‘q.</p>}</div></Card>}

        {tab === 'settings' && <Card><Title hint="Telegram botga qaysi xabarlarni olishni tanlang">Bildirishnomalar</Title><div className="space-y-2">{Object.entries(PREFERENCE_LABELS).map(([key, label]) => <label key={key} className="flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-slate-50 p-3"><span className="text-xs font-bold">{label}</span><input type="checkbox" checked={Boolean(dashboard.preferences?.[key])} onChange={(event) => savePreferences(key, event.target.checked)} className="h-5 w-5 accent-blue-600" /></label>)}</div></Card>}
      </div>

      <Modal open={qrModalOpen} onClose={() => setQrModalOpen(false)} title="QR davomat kartasi" description="Skanerni kartaga tuting yoki o‘qituvchiga ko‘rsating." size="sm">
        <div className="text-center">
          {student.qrCode ? <>
            <div ref={qrRef} className="mx-auto inline-block rounded-2xl border border-slate-100 bg-white p-4"><QRCodeCanvas value={student.qrCode} size={240} level="H" includeMargin /></div>
            <p className="mt-3 text-sm font-black">{student.fullName}</p>
            <p className="mt-1 text-xs text-slate-500">{student.companyName}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button type="button" disabled={Boolean(busy)} onClick={() => makeQrCard(false)} className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-extrabold text-white disabled:opacity-50">{busy === 'download-qr' ? 'Tayyorlanmoqda...' : 'Rasmni yuklab olish'}</button>
              <button type="button" disabled={Boolean(busy)} onClick={() => makeQrCard(true)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-extrabold text-slate-700 disabled:opacity-50">{busy === 'send-qr' ? 'Yuborilmoqda...' : 'Telegram botga yuborish'}</button>
            </div>
          </> : <p className="text-sm text-slate-500">QR karta tayyor emas. Telegram bot orqali qayta bog‘laning.</p>}
        </div>
      </Modal>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl gap-1 overflow-x-auto">
          {TABS.map((item) => <button key={item.id} type="button" onClick={() => navTo(item.id)} className={`flex min-w-[68px] flex-1 flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-[9px] font-extrabold ${tab === item.id ? 'bg-blue-50 text-blue-700' : 'text-slate-400'}`}><item.icon className="h-4 w-4" />{item.title}</button>)}
        </div>
      </nav>
    </main>
  )
}

export default StudentPortal
