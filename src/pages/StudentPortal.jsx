import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { QRCodeCanvas } from 'qrcode.react'
import { api, API_BASE } from '../lib/api.js'
import { Modal, MonthSelector } from '../components/ui.jsx'
import EduCoinIcon from '../components/EduCoinIcon.jsx'
import RankMedal from '../components/RankMedal.jsx'
import { LanguageSelector, useLanguage } from '../lib/language.jsx'
import {
  LuArrowLeft, LuBookOpen, LuCalendarDays, LuCheck, LuChevronLeft, LuChevronRight,
  LuGraduationCap, LuHouse, LuLoaderCircle, LuMessageCircle, LuQrCode,
  LuRefreshCw, LuShoppingBag, LuStar, LuWallet, LuClipboardList,
  LuPlay, LuCircleCheck, LuCircleX, LuTimer, LuShieldAlert, LuMaximize2, LuTriangleAlert, LuFlame, LuSettings
} from 'react-icons/lu'
import { AchievementIcon, achievementCoins } from '../lib/achievements.jsx'

const BOTTOM_TABS = [
  { id: 'home', title: 'Asosiy', icon: LuHouse },
  { id: 'store', title: 'EduCoin', icon: LuShoppingBag },
  { id: 'messages', title: 'Xabarlar', icon: LuMessageCircle },
  { id: 'settings', title: 'Sozlama', icon: LuSettings }
]

const GROUP_SECTION_TABS = [
  { id: 'group', title: 'Guruh', icon: LuGraduationCap },
  { id: 'homework', title: 'Vazifalar', icon: LuBookOpen },
  { id: 'calendar', title: 'Davomat', icon: LuCalendarDays },
  { id: 'grades', title: 'Baholar', icon: LuStar }
]

const TAB_TITLES = {
  home: 'Bosh sahifa',
  group: 'Guruh',
  homework: 'Vazifalar',
  tests: 'Testlar',
  calendar: 'Davomat',
  grades: 'Baholar',
  achievements: 'Yutuqlar',
  qr: 'QR karta',
  store: 'EduCoin',
  messages: 'Xabarlar',
  settings: 'Sozlamalar'
}

const PREFERENCE_LABELS = {
  homework: 'Yangi uyga vazifalar',
  tests: 'Test va imtihon xabarlari',
  reminders: 'Darsdan 1 soat oldingi eslatma',
  lessonSummary: 'Dars tugagandagi xulosa',
  achievements: 'Yangi yutuq va nishonlar',
  store: 'Do‘kon va EduCoin xabarlari'
}
const TELEGRAM_BOT_USERNAME = import.meta.env.VITE_TELEGRAM_BOT_USERNAME || ''
const STUDENT_ID_KEY = 'edunur-student-id'

function lastStudentId() {
  try {
    return window.localStorage.getItem(STUDENT_ID_KEY) || ''
  } catch {
    return ''
  }
}

function rememberStudentId(value) {
  try {
    if (value) window.localStorage.setItem(STUDENT_ID_KEY, value)
  } catch {
    /* storage mavjud bo‘lmasa ham panel ishlashda davom etadi. */
  }
}

function formatDate(value) {
  if (!value) return '—'
  const language = document.documentElement.lang
  const locale = language === 'ru' ? 'ru-RU' : language === 'en' ? 'en-US' : 'uz-UZ'
  return new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })
}

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function translateNotificationText(value, t) {
  return String(value || '').split('\n').map((line) => {
    let match = line.match(/^Dars yakunlandi: (.*)\.$/)
    if (match) return `${t('Dars yakunlandi')}: ${match[1]}.`

    match = line.match(/^Davomat: (keldi|kechikdi|sababli|kelmadi)\.$/)
    if (match) {
      const attendanceLabel = { keldi: 'Keldi', kechikdi: 'Kechikdi', sababli: 'Sababli', kelmadi: 'Kelmadi' }[match[1]]
      return `${t('Davomat')}: ${t(attendanceLabel)}.`
    }

    match = line.match(/^Baho: (.*)\.$/)
    if (match) return `${t('Baho')}: ${match[1]}.`

    match = line.match(/^Uyga vazifa: (.*)\.$/)
    if (match) return `${t('Uyga vazifa')}: ${t(match[1])}.`

    return t(line)
  }).join(' ')
}

function Card({ children, className = '' }) {
  return <section className={`rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 ${className}`}>{children}</section>
}

function Title({ children, hint }) {
  return <div className="mb-4"><h2 className="text-base font-black text-slate-900">{children}</h2>{hint && <p className="mt-1 text-xs leading-5 text-slate-500">{hint}</p>}</div>
}

function AuthImage({ path, headers, alt, className }) {
  const [url, setUrl] = useState('')
  const headerKey = JSON.stringify(headers)
  useEffect(() => {
    let disposed = false
    let objectUrl = ''
    fetch(`${API_BASE}${path}`, { headers })
      .then((response) => response.ok ? response.blob() : null)
      .then((blob) => {
        if (!blob || disposed) return
        objectUrl = URL.createObjectURL(blob)
        setUrl(objectUrl)
      })
      .catch(() => {})
    return () => {
      disposed = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [path, headerKey])
  if (!url) return null
  return <img src={url} alt={alt} className={className} />
}

function StudentPortal() {
  const { t, language } = useLanguage()
  const locale = language === 'ru' ? 'ru-RU' : language === 'en' ? 'en-US' : 'uz-UZ'
  const [initData, setInitData] = useState('')
  const [studentId, setStudentId] = useState('')
  const [dashboard, setDashboard] = useState(null)
  const [store, setStore] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('home')
  const [selectedGroup, setSelectedGroup] = useState('')
  const [historyMonth, setHistoryMonth] = useState(() => dateKey(new Date()).slice(0, 7))
  const [history, setHistory] = useState(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const [photoUrl, setPhotoUrl] = useState('')
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')
  const [qrModalOpen, setQrModalOpen] = useState(false)
  const [activeTest, setActiveTest] = useState(null)
  const [testAnswers, setTestAnswers] = useState({})
  const [testResult, setTestResult] = useState(null)
  const [testQuestionIndex, setTestQuestionIndex] = useState(0)
  const [testNow, setTestNow] = useState(Date.now())
  const [testBusy, setTestBusy] = useState(false)
  const [violationCount, setViolationCount] = useState(0)
  const [warningOpen, setWarningOpen] = useState(false)
  const [warningReason, setWarningReason] = useState('')
  const submittingTestRef = useRef(false)
  const awayRef = useRef(false)
  const warningBusyRef = useRef(false)
  const immersiveRef = useRef(false)
  const pendingTestRef = useRef(new URLSearchParams(window.location.search).get('test') || '')
  const qrRef = useRef(null)
  const photoUrlRef = useRef('')
  const headers = useMemo(() => ({
    'x-telegram-init-data': initData,
    'x-student-id': studentId
  }), [initData, studentId])

  const loadData = useCallback(async (data = initData, id = studentId) => {
    if (!data) {
      setLoading(false)
      setError(t('Mini App’ni Telegram botdan oching va avval telefon raqamingizni ulashing.'))
      return
    }
    setLoading(true)
    setError('')
    try {
      let auth
      try {
        auth = await api('/student/auth', { method: 'POST', body: { initData: data, studentId: id } })
      } catch (authError) {
        if (!id) throw authError
        auth = await api('/student/auth', { method: 'POST', body: { initData: data, studentId: '' } })
      }
      const requestHeaders = { 'x-telegram-init-data': data, 'x-student-id': auth.studentId }
      setStudentId(auth.studentId)
      rememberStudentId(auth.studentId)
      const profile = await api('/student/dashboard', { headers: requestHeaders })
      const photo = profile.student?.profilePhotoAvailable
        ? await fetch(`${API_BASE}/student/photo`, { headers: requestHeaders })
        : null
      setDashboard({
        ...profile,
        student: { ...profile.student, qrCode: profile.student.qrCode || auth.student?.qrCode || '' }
      })
      const pendingTestId = pendingTestRef.current
      if (pendingTestId) {
        pendingTestRef.current = ''
        const pendingTest = (profile.tests || []).find((test) => test.id === pendingTestId)
        if (pendingTest) void startTest(pendingTest)
        else setMessage(t('Bu test sizga yuborilmagan yoki allaqachon tugagan.'))
      }
      if (photo?.ok) {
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
      setError(t(requestError.message || 'O‘quvchi ma’lumotlarini yuklab bo‘lmadi.'))
    } finally {
      setLoading(false)
    }
  }, [initData, studentId, t])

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
      const id = params.get('student') || lastStudentId() || ''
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

  useEffect(() => {
    if (!dashboard || !initData || !studentId) return undefined

    let disposed = false
    setHistory(null)
    setHistoryLoading(true)
    setHistoryError('')
    api(`/student/history?month=${encodeURIComponent(historyMonth)}`, { headers })
      .then((data) => {
        if (!disposed) setHistory(data)
      })
      .catch(() => {
        if (!disposed) setHistoryError(t('Oylik ma’lumotlarni yuklab bo‘lmadi.'))
      })
      .finally(() => {
        if (!disposed) setHistoryLoading(false)
      })

    return () => { disposed = true }
  }, [historyMonth, dashboard, headers, initData, studentId, t])

  const refresh = () => loadData()
  const currentGroup = dashboard?.groups.find((group) => group.id === selectedGroup) || dashboard?.groups[0]

  async function startTest(test) {
    setMessage('')
    setTestBusy(true)
    setTestResult(null)
    try {
      const result = await api(`/student/tests/${encodeURIComponent(test.id)}/start`, { method: 'POST', headers, body: {} })
      setActiveTest(result.test)
      setTestAnswers({})
      setTestQuestionIndex(0)
      setTestNow(Date.now())
      setViolationCount(Number(result.test.violationCount || 0))
      setWarningOpen(false)
      setWarningReason('')
      awayRef.current = false
      submittingTestRef.current = false
      requestImmersive()
    } catch (requestError) {
      setMessage(t(requestError.message))
    } finally {
      setTestBusy(false)
    }
  }

  async function retryTest(test) {
    setMessage('')
    setTestBusy(true)
    try {
      const attemptId = test.attempts?.find((attempt) => attempt.attemptNumber === 1)?.id
      const result = await api(`/student/tests/${encodeURIComponent(test.id)}/retry`, {
        method: 'POST',
        headers,
        body: { attemptId }
      })
      setActiveTest(result.test)
      setTestResult(null)
      setTestAnswers({})
      setTestQuestionIndex(0)
      setTestNow(Date.now())
      setViolationCount(0)
      setWarningOpen(false)
      setWarningReason('')
      awayRef.current = false
      submittingTestRef.current = false
      requestImmersive()
      await refresh()
    } catch (requestError) {
      setMessage(t(requestError.message))
    } finally {
      setTestBusy(false)
    }
  }

  async function submitTest() {
    if (!activeTest || submittingTestRef.current) return
    const startsAt = new Date(activeTest.startsAt).getTime()
    if (Date.now() < startsAt) return
    submittingTestRef.current = true
    setTestBusy(true)
    try {
      const result = await api(`/student/tests/${encodeURIComponent(activeTest.id)}/submit`, {
        method: 'POST',
        headers,
        body: { answers: testAnswers }
      })
      setTestResult(result.result)
      setActiveTest(null)
      await refresh()
    } catch (requestError) {
      setMessage(t(requestError.message))
      submittingTestRef.current = false
    } finally {
      setTestBusy(false)
    }
  }

  function requestImmersive() {
    immersiveRef.current = false
    try {
      const result = document.documentElement?.requestFullscreen?.()
      if (result && typeof result.then === 'function') {
        result.then(() => { immersiveRef.current = true }).catch(() => {})
      }
    } catch {
      immersiveRef.current = false
    }
    try {
      window.Telegram?.WebApp?.requestFullscreen?.()
    } catch {
      immersiveRef.current = false
    }
    window.scrollTo?.(0, 0)
  }

  async function reportViolation(reason) {
    if (!activeTest || submittingTestRef.current || warningBusyRef.current) return
    warningBusyRef.current = true
    try {
      const result = await api(`/student/tests/${encodeURIComponent(activeTest.id)}/violation`, {
        method: 'POST',
        headers,
        body: { reason }
      })
      setViolationCount(Number(result.count || 0))
      if (result.disqualified) {
        setWarningOpen(false)
        setTestResult(result.result)
        setActiveTest(null)
        await refresh()
      } else {
        setWarningReason(reason)
        setWarningOpen(true)
      }
    } catch (requestError) {
      setMessage(t(requestError.message))
    } finally {
      warningBusyRef.current = false
    }
  }

  function reportLeave(reason) {
    if (!activeTest || testResult || awayRef.current || warningOpen) return
    awayRef.current = true
    void reportViolation(reason)
  }

  useEffect(() => {
    if (!activeTest || testResult) {
      awayRef.current = false
      immersiveRef.current = false
      return undefined
    }
    const onVisibility = () => {
      if (document.hidden) reportLeave('Sahifa yashirildi yoki boshqa ilovaga o‘tildi')
      else awayRef.current = false
    }
    const onBeforeUnload = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('beforeunload', onBeforeUnload)
    }
  }, [activeTest, testResult, warningOpen, headers])

  useEffect(() => {
    if (!activeTest || testResult) return undefined
    const timer = window.setInterval(() => setTestNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [activeTest, testResult])

  useEffect(() => {
    if (!activeTest || testResult) return
    if (testNow >= new Date(activeTest.endsAt).getTime()) void submitTest()
  }, [testNow, activeTest, testResult])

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
      setMessage(t('Xarid so‘rovi yuborildi.'))
      await refresh()
    } catch (requestError) {
      setMessage(t(requestError.message))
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
      setMessage(t(requestError.message))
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
        setMessage(t(result.message))
      } else {
        const link = document.createElement('a')
        link.download = 'edunur-qr-karta.png'
        link.href = image
        link.click()
      }
    } catch (requestError) {
      setMessage(t(requestError.message || 'QR kartani tayyorlab bo‘lmadi.'))
    } finally {
      setBusy('')
    }
  }

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-50 px-4">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-8 shadow-sm">
          <LuLoaderCircle className="h-8 w-8 animate-spin text-blue-600" />
          <p className="text-sm font-bold text-slate-600">{t('O‘quvchi paneli yuklanmoqda...')}</p>
        </div>
      </div>
    )
  }

  if (error || !dashboard) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50 p-5">
        <Card className="w-full max-w-md text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-blue-600"><LuGraduationCap className="h-7 w-7" /></div>
          <h1 className="mt-4 text-xl font-black text-slate-900">{t('O‘quvchi paneli')}</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">{error || t('Ma’lumot yuklanmadi. Qayta urinib ko‘ring.')}</p>
          <button type="button" onClick={refresh} className="mt-4 btn-light mx-auto">{t('Qayta yuklash')}</button>
          {TELEGRAM_BOT_USERNAME
            ? <a href={`https://t.me/${TELEGRAM_BOT_USERNAME}`} className="mt-3 inline-flex rounded-xl bg-blue-600 px-4 py-3 text-sm font-extrabold text-white">{t('Telegram botni ochish')}</a>
            : <p className="mt-4 text-xs font-semibold text-slate-400">{t('Markazingiz yuborgan Telegram bot havolasidan kiring.')}</p>}
        </Card>
      </main>
    )
  }

  if (testResult) {
    const passed = testResult.type !== 'imtihon' || testResult.passed
    return (
      <main className="min-h-screen bg-[#f5f7fb] px-4 py-8">
        <Card className="mx-auto max-w-2xl">
          <div className="text-center">
            <span className={`mx-auto grid h-16 w-16 place-items-center rounded-2xl ${passed ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
              {passed ? <LuCircleCheck className="h-8 w-8" /> : <LuCircleX className="h-8 w-8" />}
            </span>
            <h1 className="mt-4 text-xl font-black text-slate-900">{testResult.title}</h1>
            <p className="mt-2 text-sm text-slate-500">{testResult.type === 'imtihon' ? `${t('Urinish')} ${testResult.attemptNumber}/2 · ${t(testResult.passed ? 'Imtihondan o‘tdingiz' : 'Imtihondan yiqildingiz')}` : t('Raminka yakunlandi')}</p>
            <div className="mt-5 grid grid-cols-3 gap-2">
              <div className="rounded-2xl bg-blue-50 p-3"><p className="text-[10px] font-bold text-blue-600">{t('TO‘G‘RI')}</p><p className="mt-1 text-xl font-black text-blue-700">{testResult.correctCount}/{testResult.total}</p></div>
              <div className="rounded-2xl bg-amber-50 p-3"><p className="text-[10px] font-bold text-amber-600">{t('BALLO')}</p><p className="mt-1 text-xl font-black text-amber-700">{testResult.grade}/10</p></div>
              <div className="rounded-2xl bg-slate-50 p-3"><p className="text-[10px] font-bold text-slate-500">{t('TURI')}</p><p className="mt-1 text-sm font-black text-slate-700">{t(testResult.type === 'imtihon' ? 'Imtihon' : 'Raminka')}</p></div>
            </div>
          </div>
          {testResult.wrongAnswers?.length > 0 && (
            <div className="mt-6">
              <h2 className="text-sm font-black text-slate-900">{t('Xato qilgan savollaringiz')}</h2>
              <div className="mt-3 space-y-2">
                {testResult.wrongAnswers.map((answer) => (
                  <div key={answer.id} className="rounded-2xl border border-red-100 bg-red-50/50 p-3">
                    <p className="text-xs font-extrabold text-slate-800">{answer.text}</p>
                    <p className="mt-2 text-[11px] font-bold text-emerald-700">{t('To‘g‘ri')}: {answer.options[answer.correctIndex]}</p>
                    <p className="mt-1 text-[11px] font-bold text-red-600">{t('Sizning javobingiz')}: {answer.chosenIndex === null ? t('javob berilmadi') : answer.options[answer.chosenIndex]}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="mt-6 flex gap-2">
            {testResult.canRetry && <button type="button" onClick={() => retryTest({ id: testResult.assignmentId, attempts: [{ id: testResult.attemptId, attemptNumber: 1 }] })} className="btn-primary flex-1"><LuRefreshCw className="h-4 w-4" />{t('Qayta sinov')}</button>}
            <button type="button" onClick={() => { setTestResult(null); setTab('tests') }} className="btn-light flex-1">{t('Yopish')}</button>
          </div>
        </Card>
      </main>
    )
  }

  if (activeTest) {
    const questions = activeTest.questions || []
    const question = questions[testQuestionIndex]
    const startsAt = new Date(activeTest.startsAt).getTime()
    const endsAt = new Date(activeTest.endsAt).getTime()
    const waiting = testNow < startsAt
    const startSeconds = Math.max(0, Math.ceil((startsAt - testNow) / 1000))
    const endSeconds = Math.max(0, Math.ceil((endsAt - testNow) / 1000))
    const answered = Object.keys(testAnswers).length
    return (
      <div className="fixed inset-0 z-[9998] overflow-y-auto bg-[#f5f7fb] px-4 py-6">
        <div className="mx-auto max-w-2xl shadow-sm">
          <div className="mb-3 flex items-center gap-2 rounded-2xl border border-blue-100 bg-blue-50 px-3 py-2 text-[11px] font-bold text-blue-800">
            <LuShieldAlert className="h-4 w-4 shrink-0" />
            <span>{t('Test oynasidan chiqish mumkin emas.')} {activeTest.maxViolations || 4} {t('ta ogohlantirishdan keyin testdan chetlashtirilasiz va bahoingiz 0 bo‘ladi.')}</span>
          </div>
          <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm">
            <div className="min-w-0">
              <p className="truncate text-sm font-black text-slate-900">{activeTest.title}</p>
              <p className="mt-1 text-[11px] font-bold text-slate-500">{activeTest.type === 'imtihon' ? `${t('Urinish')} ${activeTest.attemptNumber}/2 · ` : ''}{questions.length} {t('savol')} · {activeTest.optionCount || 4} {t('variant')} · {activeTest.durationMinutes} {t('daqiqa')} · {answered} {t('ta javob berildi')}</p>
              <p className="mt-1 text-[10px] font-bold text-slate-400">{t('Ogohlantirish')}: {violationCount}/{activeTest.maxViolations || 4}</p>
            </div>
            <span className={`shrink-0 rounded-xl px-3 py-2 text-xs font-black ${endSeconds < 60 ? 'bg-red-100 text-red-700' : 'bg-blue-50 text-blue-700'}`}>
              {waiting ? `${Math.floor(startSeconds / 60)}:${String(startSeconds % 60).padStart(2, '0')}` : `${Math.floor(endSeconds / 60)}:${String(endSeconds % 60).padStart(2, '0')}`}
            </span>
          </div>
          {waiting ? (
            <Card className="text-center">
              <LuTimer className="mx-auto h-12 w-12 text-blue-600" />
              <h1 className="mt-4 text-lg font-black text-slate-900">{t('Test boshlanishiga qoldi')}</h1>
              <p className="mt-2 text-4xl font-black text-blue-700">{Math.floor(startSeconds / 60)}:{String(startSeconds % 60).padStart(2, '0')}</p>
              <p className="mt-3 text-xs text-slate-500">{t('Vaqt tugagach savollar avtomatik ochiladi. Sahifani yopmang.')}</p>
            </Card>
          ) : question ? (
            <Card>
              <div className="mb-4 flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-500">{t('Savol')} {testQuestionIndex + 1} / {questions.length}</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-extrabold uppercase text-slate-500">{question.topic}</span>
              </div>
              <h2 className="text-base font-black leading-6 text-slate-900">{question.text}</h2>
              <div className="mt-5 space-y-2">
                {question.options.map((option, index) => (
                  <button key={index} type="button" onClick={() => setTestAnswers((current) => ({ ...current, [question.id]: index }))}
                    className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left text-sm font-bold transition ${testAnswers[question.id] === index ? 'border-blue-500 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>
                    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs ${testAnswers[question.id] === index ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`}>{String.fromCharCode(65 + index)}</span>
                    {option}
                  </button>
                ))}
              </div>
              <div className="mt-6 flex gap-2">
                <button type="button" disabled={testQuestionIndex === 0} onClick={() => setTestQuestionIndex((index) => index - 1)} className="btn-light"><LuChevronLeft className="h-4 w-4" />{t('Oldingi')}</button>
                {testQuestionIndex < questions.length - 1
                  ? <button type="button" onClick={() => setTestQuestionIndex((index) => index + 1)} className="btn-primary flex-1">{t('Keyingi')}<LuChevronRight className="h-4 w-4" /></button>
                  : <button type="button" onClick={submitTest} disabled={testBusy} className="btn-primary flex-1">{testBusy ? t('Yuborilmoqda...') : t('Testni tugatish')}<LuCheck className="h-4 w-4" /></button>}
              </div>
              <p className="mt-4 text-center text-[11px] font-semibold text-slate-400">{t('Javobni istalgan vaqtda o‘zgartirishingiz mumkin. Vaqt tugaganda test avtomatik topshiriladi.')}</p>
            </Card>
          ) : <Card><p className="text-sm text-slate-500">{t('Savollar topilmadi.')}</p></Card>}
        </div>
        {warningOpen && (
          <div className="fixed inset-0 z-[9999] grid place-items-center bg-slate-950/85 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-amber-100 text-amber-700"><LuTriangleAlert className="h-7 w-7" /></div>
              <h2 className="mt-4 text-lg font-black text-slate-900">{t('Ogohlantirish')} {violationCount}/{activeTest.maxViolations || 4}</h2>
              <p className="mt-2 text-sm font-semibold text-slate-600">{t('Test oynasidan chiqishga urindingiz. Yana')} {Math.max(0, (activeTest.maxViolations || 4) - violationCount)} {t('marta chiqishga urinsangiz test 0 baho bilan tugatiladi.')}</p>
              <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-xs font-bold text-slate-500">{warningReason}</p>
              <button type="button" onClick={() => { awayRef.current = false; setWarningOpen(false); requestImmersive() }} className="btn-primary mt-5 w-full"><LuMaximize2 className="h-4 w-4" />{t('Testni davom ettirish')}</button>
            </div>
          </div>
        )}
      </div>
    )
  }

  const student = dashboard.student
  const achievements = dashboard.achievements || []
  const unlockedAchievements = achievements.filter((entry) => entry.unlocked).length
  const awardedAchievements = achievements.filter((entry) => entry.awarded).length
  const today = new Date()
  const todayCode = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'][today.getDay()]
  const todayGroups = (dashboard.groups || []).filter((group) => (group.days || []).includes(todayCode))
  const todayPresent = (dashboard.attendance || []).some((entry) => String(entry.date).slice(0, 10) === dateKey(today) && entry.status === 'present')
  const greeting = today.getHours() < 12 ? 'Xayrli tong' : today.getHours() < 18 ? 'Xayrli kun' : 'Xayrli kech'
  const submittedAttempts = (dashboard.tests || []).flatMap((test) => (test.attempts || [])
    .filter((attempt) => attempt.status === 'submitted')
    .map((attempt) => ({ ...attempt, testTitle: test.title, testType: test.type, groupNames: test.groupNames || [] })))
    .sort((a, b) => String(b.submittedAt || '').localeCompare(String(a.submittedAt || '')))
  const recentAttempts = submittedAttempts.slice(0, 3)
  const availableTests = (dashboard.tests || []).filter((test) => {
    const active = (test.attempts || []).some((attempt) => attempt.status === 'active')
    const completed = (test.attempts || []).some((attempt) => attempt.status === 'submitted' || attempt.status === 'disqualified')
    return active || test.canRetry || (!completed && Date.now() <= new Date(test.endsAt).getTime())
  })
  const experience = (dashboard.attendance || []).filter((entry) => entry.status === 'present').length * 10 +
    (dashboard.grades || []).length * 5 +
    (dashboard.homework || []).filter((entry) => entry.status === 'topshirildi').length * 3 +
    submittedAttempts.length * 20
  const level = Math.floor(experience / 100) + 1
  const levelProgress = experience % 100
  const levelTitle = level >= 10 ? 'Yetakchi' : level >= 7 ? 'Bilimdon' : level >= 4 ? 'Izlanuvchi' : 'Boshlovchi'
  const finishedHomework = (dashboard.homework || [])
    .filter((entry) => entry.status === 'topshirildi')
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 3)
  const tabTitle = t(TAB_TITLES[tab] || 'Bosh sahifa')
  const inGroupSection = GROUP_SECTION_TABS.some((item) => item.id === tab)
  const monthDate = new Date(`${historyMonth}-01T00:00:00`)
  const historyYear = monthDate.getFullYear()
  const historyMonthIndex = monthDate.getMonth()
  const historyMonthLabel = monthDate.toLocaleDateString(locale, { month: 'long', year: 'numeric' })
  const monthStartOffset = (new Date(historyYear, historyMonthIndex, 1).getDay() + 6) % 7
  const daysInHistoryMonth = new Date(historyYear, historyMonthIndex + 1, 0).getDate()
  const monthAttendance = history?.attendance || []
  const monthHomework = history?.homework || []
  const monthGrades = history?.grades || []
  const navTo = (id) => {
    setTab(id)
    setMessage('')
    if (id === 'group') setSelectedGroup((current) => current || dashboard.groups[0]?.id || '')
  }

  return (
    <main className="min-h-screen bg-[#f2f4f7] pb-[calc(84px+env(safe-area-inset-bottom))] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-[#f2f4f7]/85 backdrop-blur-md">
        <div className="mx-auto flex h-12 max-w-lg items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-2">
            <img src="/edunur-logo.png" alt="EduNur" className="h-7 w-7 shrink-0 object-contain" />
            <span className="truncate text-[17px] font-semibold tracking-tight text-slate-900">EduNur</span>
          </div>
          <div className="flex items-center gap-1.5">
            <LanguageSelector flagOnlyAtSmallWidth />
            <button type="button" onClick={() => setQrModalOpen(true)} aria-label={t('QR davomat kartasi')} title={t('QR davomat kartasi')} className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500"><LuQrCode className="h-4 w-4" /></button>
            <button type="button" onClick={refresh} aria-label={t('Yangilash')} title={t('Yangilash')} className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500"><LuRefreshCw className="h-4 w-4" /></button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-lg px-4 pt-3">
        {tab !== 'home' && (
          <div className="mb-4 flex items-center justify-between">
            <button type="button" onClick={() => navTo(inGroupSection && tab !== 'group' ? 'group' : 'home')} className="flex items-center gap-1 text-xs font-extrabold text-slate-500"><LuArrowLeft className="h-4 w-4" />{t('Orqaga')}</button>
            <span className="text-xs font-bold text-slate-400">{tabTitle}</span>
          </div>
        )}

        {message && <div className="mb-4 rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-800">{message}</div>}

        {inGroupSection && (
          <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
            {GROUP_SECTION_TABS.map((item) => (
              <button key={item.id} type="button" onClick={() => navTo(item.id)} className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-extrabold transition ${tab === item.id ? 'bg-blue-600 text-white shadow-sm' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>
                <item.icon className="h-4 w-4" />{t(item.title)}
              </button>
            ))}
          </div>
        )}

        {tab === 'home' && (
          <div className="flex flex-col gap-3">
            <header className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-400">{t(greeting)}</div>
                <h1 className="break-words text-[20px] font-extrabold leading-tight tracking-tight min-[380px]:text-[22px]">{student.fullName}</h1>
              </div>
              <span className="inline-grid shrink-0 rounded-full bg-[conic-gradient(#34d399,#065f46,#a7f3d0,#059669,#34d399)] p-[3px]">
                <span className="rounded-full border-2 border-[#f2f4f7] bg-white">
                  {photoUrl
                    ? <img src={photoUrl} alt={student.fullName} loading="lazy" className="h-11 w-11 rounded-full object-cover" />
                    : <span className="grid h-11 w-11 place-items-center rounded-full bg-blue-600 text-[15px] font-black text-white">{student.fullName?.slice(0, 1)}</span>}
                </span>
              </span>
            </header>

            <button type="button" onClick={() => navTo(todayGroups.length ? 'group' : 'calendar')} className="rounded-2xl border border-transparent bg-[#0f172a] p-3.5 text-left text-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] active:scale-[0.99]">
              <div className="flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-white/10"><LuCalendarDays className="h-4 w-4" /></span>
                <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-white/65">{t('Bugun')}</div>
              </div>
              {todayGroups.length ? (
                <div className="mt-2.5">
                  <div className="break-words text-[15px] font-bold">{todayGroups.map((group) => group.name).join(', ')}</div>
                  <div className="mt-1 text-xs text-white/70">{todayGroups.map((group) => group.time).filter(Boolean).join(' · ') || t('Dars vaqti belgilanmagan')}</div>
                </div>
              ) : <div className="mt-2.5 text-[15px] font-bold">{t('Bugun dars yo‘q')}</div>}
            </button>

            <section className="relative isolate overflow-hidden rounded-2xl bg-[radial-gradient(120%_140%_at_0_0,#3b4a8c,#1e2757_42%,#0b1030)] p-4 text-white">
              <button type="button" onClick={() => navTo('achievements')} className="w-full text-left active:opacity-80">
                <span className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-[18px] font-bold leading-tight">{t(levelTitle)}</span>
                  <LuFlame className="h-6 w-6 shrink-0 text-orange-400" />
                  <span className="text-[20px] font-extrabold leading-none">{level}</span>
                  <LuChevronRight className="h-5 w-5 shrink-0 text-white/70" />
                </span>
                <span className="mt-3 block h-2 overflow-hidden rounded-full bg-white/15">
                  <span className="block h-full rounded-full bg-indigo-300" style={{ width: `${levelProgress}%` }} />
                </span>
                <span className="mt-1.5 flex justify-between gap-2 text-[12px] text-white/75">
                  <span>{level}-{t('daraja')}</span>
                  <span>{t('Keyingi darajaga')} {100 - levelProgress} XP</span>
                </span>
              </button>
              <button type="button" onClick={() => { if (!todayPresent) setQrModalOpen(true) }} disabled={todayPresent} className="mt-1 flex w-full items-center gap-3 border-t border-white/10 bg-black/20 px-1 py-3 text-left active:opacity-80 disabled:opacity-100">
                <span className="flex-1 text-[14px] font-semibold leading-snug">{todayPresent ? t('Bugungi davomat belgilandi') : t('Bugungi davomatni QR orqali belgilash')}</span>
                {todayPresent ? <LuCircleCheck className="h-5 w-5 shrink-0 text-indigo-300" /> : <LuQrCode className="h-5 w-5 shrink-0 text-indigo-300" />}
              </button>
            </section>
            {availableTests.length > 0 && (
              <section className="rounded-2xl border border-blue-100 bg-white p-3.5 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-400">{t('Faol testlar')}</div>
                  <button type="button" onClick={() => navTo('tests')} className="text-[11px] font-bold text-blue-700">{t('Barchasi')}</button>
                </div>
                <div className="mt-2 space-y-2">
                  {availableTests.slice(0, 2).map((test) => {
                    const active = test.attempts?.find((attempt) => attempt.status === 'active')
                    return <div key={test.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold">{test.title}</p>
                        <p className="mt-0.5 text-[10px] font-semibold text-slate-400">{t(test.type === 'imtihon' ? 'Imtihon' : 'Raminka')} · {test.durationMinutes} {t('daqiqa')}</p>
                      </div>
                      <button type="button" disabled={testBusy} onClick={() => (active ? startTest(test) : test.canRetry ? retryTest(test) : startTest(test))} className="shrink-0 rounded-lg bg-blue-600 px-3 py-2 text-[10px] font-extrabold text-white disabled:opacity-40">{active ? t('Davom etish') : test.canRetry ? t('Qayta sinov') : t('Boshlash')}</button>
                    </div>
                  })}
                </div>
              </section>
            )}
            <section>
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-400">{t('O‘tgan testlar')}</div>
                <button type="button" onClick={() => navTo('tests')} className="text-[11px] font-bold text-blue-700">{t('Barchasi')}</button>
              </div>
              <div className="mt-2 space-y-2.5">
                {recentAttempts.map((attempt) => (
                  <button key={attempt.id} type="button" onClick={() => navTo('tests')} className="flex w-full items-center gap-3 rounded-2xl border border-slate-200/70 bg-white p-3.5 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] active:scale-[0.985]">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-400"><LuClipboardList className="h-5 w-5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-[15px] font-bold leading-tight">{attempt.testTitle}</span>
                      <span className="mt-1 block break-words text-xs leading-snug text-slate-400">{(attempt.groupNames || []).join(', ')}{attempt.submittedAt ? ` · ${formatDate(attempt.submittedAt, locale)}` : ''}</span>
                    </span>
                    <span className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold ${attempt.grade >= 8 ? 'bg-emerald-50 text-emerald-700' : attempt.grade >= 6 ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-600'}`}>{t('Baho')}: {attempt.grade}</span>
                  </button>
                ))}
                {!recentAttempts.length && <div className="rounded-2xl border border-slate-200/70 bg-white p-3.5 text-xs font-semibold text-slate-400">{t('Hozircha test topshirilmagan.')}</div>}
              </div>
            </section>
            {dashboard.subscription.educoin && (
              <button type="button" onClick={() => navTo('store')} className="flex w-full items-center gap-3 rounded-2xl border border-amber-400/30 bg-gradient-to-r from-amber-400/15 to-orange-500/10 p-3.5 text-left active:scale-[0.985]">
                <EduCoinIcon className="h-10 w-10 text-[18px]" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-bold uppercase tracking-[0.08em] text-amber-700">{t('EduCoin')}</span>
                  <span className="flex flex-wrap items-baseline gap-2">
                    <span className="text-[22px] font-extrabold leading-tight tabular-nums">{student.coinBalance ?? 0}</span>
                    {dashboard.coinForecast ? <span className="text-[12px] font-bold text-emerald-700">{t('Bu oy')} +{dashboard.coinForecast.amount}</span> : null}
                  </span>
                </span>
                <span className="shrink-0 text-[12px] font-bold text-amber-700">{t('Do‘kon')}</span>
                <LuChevronRight className="h-4 w-4 shrink-0 text-amber-600/70" />
              </button>
            )}
            <section>
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-400">{t('Guruhlarim')}</div>
                <button type="button" onClick={() => navTo('group')} className="text-[11px] font-bold text-blue-700">{t('Barchasi')}</button>
              </div>
              <div className="mt-2 space-y-2.5">
                {dashboard.groups.length ? dashboard.groups.map((group) => {
                  const me = (group.leaderboard || []).find((entry) => entry.isMe)
                  const attended = (group.attendance || []).filter((entry) => entry.status === 'present' || entry.status === 'late').length
                  const attendancePct = (group.attendance || []).length ? Math.round((attended / group.attendance.length) * 100) : 0
                  const latestHomework = [...(group.homework || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)))[0]
                  return (
                    <button key={group.id} type="button" onClick={() => { setSelectedGroup(group.id); navTo('group') }} className="block w-full rounded-2xl border border-slate-200/70 bg-white p-3.5 text-left text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.04)] active:scale-[0.985]">
                      <div className="flex items-center gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600"><LuGraduationCap className="h-5 w-5" /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block break-words text-[15px] font-bold leading-tight">{group.name}</span>
                          <span className="mt-1 block break-words text-xs leading-snug text-slate-400">{student.companyName} · {(group.days || []).join(' ')}{group.time ? ` · ${group.time}` : ''}</span>
                        </span>
                        <LuChevronRight className="h-5 w-5 shrink-0 text-slate-300" />
                      </div>
                      <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                        <div className="rounded-xl bg-amber-400/10 px-1.5 py-2 text-center">
                          <div className="flex items-center justify-center gap-1 text-[14px] font-extrabold tabular-nums">{group.rank ? <><RankMedal rank={group.rank} className="h-3.5 w-3.5 text-[7px]" />{group.rank}/{group.groupSize || '—'}</> : '—'}</div>
                          <div className="mt-0.5 text-[10px] text-slate-400">{t('o‘rin')}</div>
                        </div>
                        <div className="rounded-xl bg-slate-100/70 px-1.5 py-2 text-center">
                          <div className="text-[14px] font-extrabold tabular-nums">{me?.average ?? '—'}</div>
                          <div className="mt-0.5 text-[10px] text-slate-400">{t('O‘rtacha')}</div>
                        </div>
                        <div className="rounded-xl bg-slate-100/70 px-1.5 py-2 text-center">
                          <div className="text-[14px] font-extrabold tabular-nums">{attendancePct}%</div>
                          <div className="mt-0.5 text-[10px] text-slate-400">{t('Davomat')}</div>
                        </div>
                      </div>
                      {latestHomework && (
                        <div className="mt-2.5 rounded-xl bg-slate-50 px-3 py-2.5">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400"><LuBookOpen className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{formatDate(latestHomework.date, locale)} {t('vazifasi')}</span></div>
                          <div className="mt-1 line-clamp-2 whitespace-pre-wrap break-words text-sm">{latestHomework.note || latestHomework.title || t('Uyga vazifa')}</div>
                        </div>
                      )}
                    </button>
                  )
                }) : <div className="rounded-2xl border border-slate-200/70 bg-white p-3.5 text-xs font-semibold text-slate-400">{t('Sizga faol guruh biriktirilmagan.')}</div>}
              </div>
            </section>
            {finishedHomework.length > 0 && (
              <section>
                <div className="px-1 text-[11px] font-bold uppercase tracking-[0.08em] text-slate-400">{t('Tugagan')}</div>
                <div className="mt-2 space-y-2.5">
                  {finishedHomework.map((item) => {
                    const group = dashboard.groups.find((entry) => entry.id === item.groupId)
                    return <button key={item.id} type="button" onClick={() => navTo('homework')} className="flex w-full items-center gap-3 rounded-2xl border border-slate-200/70 bg-white p-3.5 text-left opacity-70 active:scale-[0.985]">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-400"><LuCircleCheck className="h-5 w-5" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block break-words text-[15px] font-bold leading-tight">{group?.name || t('Uyga vazifa')}</span>
                        <span className="mt-1 block break-words text-xs leading-snug text-slate-400">{formatDate(item.date, locale)} · {item.title || t('Uyga vazifa')}</span>
                      </span>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-400">{t(item.status)}</span>
                    </button>
                  })}
                </div>
              </section>
            )}
          </div>
        )}

        {tab === 'group' && (
          <div className="space-y-4">
            {dashboard.groups.length > 1 && <div className="flex flex-wrap gap-2">{dashboard.groups.map((group) => <button key={group.id} type="button" onClick={() => setSelectedGroup(group.id)} className={`rounded-xl px-3 py-2 text-xs font-bold ${currentGroup?.id === group.id ? 'bg-blue-600 text-white' : 'bg-white text-slate-600'}`}>{group.name}</button>)}</div>}
            {currentGroup ? <>
              <Card className="bg-gradient-to-br from-white to-blue-50">
                <Title hint={`${currentGroup.course} · ${t(currentGroup.teacherName || 'O‘qituvchi')}`}>{currentGroup.name}</Title>
                <div className="grid gap-3 sm:grid-cols-3">
                   {[[t('Dars vaqti'), currentGroup.time || t('Belgilanmagan')], [t('Dars kunlari'), currentGroup.days.join(', ') || t('Belgilanmagan')], [t('Guruhdagi o‘rningiz'), currentGroup.rank ? <span className="inline-flex items-center gap-1"><RankMedal rank={currentGroup.rank} className="h-5 w-5 text-[9px]" />{currentGroup.rank} / {currentGroup.groupSize}</span> : t('Baholar kiritilmagan')]].map(([label, value]) => <div key={label} className="rounded-2xl bg-white p-3"><p className="text-[10px] font-bold text-slate-400">{label}</p><p className="mt-1 text-sm font-black">{value}</p></div>)}
                </div>
                {currentGroup.telegramGroupLink && <a className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-extrabold text-white" href={currentGroup.telegramGroupLink} target="_blank" rel="noreferrer">{t('Telegram guruhiga o‘tish')} <LuChevronRight className="h-4 w-4" /></a>}
              </Card>
              <Card><Title hint={t('Joriy oyning o‘rtacha baholari bo‘yicha eng yaxshi 3 o‘quvchi')}>{t('Guruh reytingi')}</Title><div className="space-y-2">{(currentGroup.leaderboard || []).slice(0, 3).map((entry) => <div key={entry.studentId} className={`flex items-center gap-3 rounded-xl p-3 ${entry.isMe ? 'bg-blue-50' : 'bg-slate-50'}`}><RankMedal rank={entry.rank} /><span className="min-w-0 flex-1 truncate text-xs font-extrabold">{entry.fullName}{entry.isMe && <span className="ml-1 text-[10px] text-blue-600">({t('siz')})</span>}</span><span className="text-xs font-black text-slate-600">{entry.average}</span></div>)}{!currentGroup.leaderboard?.length && <p className="text-xs text-slate-400">{t('Reyting uchun hali baholar kiritilmagan.')}</p>}</div></Card>
              <Card><Title hint={t('O‘tilgan va rejalashtirilgan mavzular')}>{t('Dars rejasi')}</Title><div className="space-y-2">{currentGroup.plans.map((plan) => { const completed = currentGroup.attendance.some((entry) => entry.date === plan.date); return <div key={plan.id} className="flex items-start gap-3 rounded-xl bg-slate-50 p-3"><span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full ${completed ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}><LuCheck className="h-4 w-4" /></span><div><p className="text-xs font-black">{plan.title} <span className={`ml-1 text-[10px] ${completed ? 'text-emerald-700' : 'text-blue-700'}`}>{t(completed ? 'O‘tilgan' : 'Rejada')}</span></p><p className="mt-1 text-[10px] text-slate-500">{formatDate(plan.date)}{plan.description ? ` · ${plan.description}` : ''}</p></div></div>})}{!currentGroup.plans.length && <p className="text-xs text-slate-400">{t('Dars rejasi hali kiritilmagan.')}</p>}</div></Card>
              <Card><Title>{t('Vazifalar holati')}</Title><div className="space-y-2">{currentGroup.homework.map((item) => <div key={item.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-3"><span><b className="block text-xs">{t(item.title || 'Uyga vazifa')}</b><span className="text-[10px] text-slate-400">{formatDate(item.date)}</span></span><span className="text-xs font-extrabold text-blue-700">{t(item.status)}</span></div>)}{!currentGroup.homework.length && <p className="text-xs text-slate-400">{t('Vazifa qaydlari yo‘q.')}</p>}</div></Card>
            </> : <Card><p className="text-sm text-slate-500">{t('Guruh ma’lumoti topilmadi.')}</p></Card>}
          </div>
        )}

        {tab === 'homework' && <Card><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-black text-slate-900">{t('Uyga vazifalar')}</h2><p className="mt-1 text-xs leading-5 text-slate-500">{t('Bajarilgan va bajarilmagan uyga vazifalaringiz')}</p></div><MonthSelector value={historyMonth} language={language} onChange={setHistoryMonth} t={t} /></div>{historyLoading ? <p className="text-sm text-slate-400">{t('Yuklanmoqda...')}</p> : historyError ? <p role="alert" className="text-sm text-red-600">{historyError}</p> : <div className="space-y-2">{monthHomework.map((item) => <div key={item.id} className="flex items-start justify-between gap-3 rounded-2xl border border-slate-100 p-3"><div className="min-w-0"><p className="text-sm font-extrabold">{t(item.title || 'Uyga vazifa')}</p><p className="mt-1 text-[11px] text-slate-500">{formatDate(item.date)}{item.note ? ` · ${item.note}` : ''}</p>{item.imageFile && <AuthImage path={`/student/homework-image/${encodeURIComponent(item.imageFile)}`} headers={headers} alt={t('Vazifa rasmi')} className="mt-3 max-h-64 rounded-xl border border-slate-100 object-contain" />}</div><span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${item.status === 'topshirildi' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{t(item.status)}</span></div>)}{!monthHomework.length && <p className="text-sm text-slate-400">{t('Uyga vazifalar hozircha yo‘q.')}</p>}</div>}</Card>}

        {tab === 'tests' && <div className="space-y-4">
          <Card><Title hint={t('O‘qituvchi yuborgan raminkalar va imtihonlar')}>{t('Testlar')}</Title><div className="space-y-2">{(dashboard.tests || []).map((test) => {
            const active = test.attempts?.find((attempt) => attempt.status === 'active')
            const submitted = test.attempts?.filter((attempt) => attempt.status === 'submitted') || []
            const latest = submitted[submitted.length - 1]
            return <div key={test.id} className="rounded-2xl border border-slate-100 p-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold">{test.title}</p>
                  <p className="mt-1 text-[11px] text-slate-500">{test.groupNames?.join(', ')} · {test.questionCount} {t('savol')} · {test.optionCount} {t('variant')} · {test.durationMinutes} {t('daqiqa')}</p>
                  <p className="mt-1 text-[10px] font-bold text-slate-400">{t('Boshlanishi')}: {new Date(test.startsAt).toLocaleString(locale)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${test.type === 'imtihon' ? 'bg-amber-100 text-amber-700' : 'bg-blue-50 text-blue-700'}`}>{t(test.type === 'imtihon' ? 'Imtihon' : 'Raminka')}</span>
                  {active
                    ? <button type="button" disabled={testBusy} onClick={() => startTest(test)} className="rounded-xl bg-blue-600 px-3 py-2 text-[11px] font-extrabold text-white"><LuPlay className="mr-1 inline h-3.5 w-3.5" />{t('Davom etish')}</button>
                    : test.canRetry
                      ? <button type="button" disabled={testBusy} onClick={() => retryTest(test)} className="rounded-xl bg-amber-500 px-3 py-2 text-[11px] font-extrabold text-white"><LuRefreshCw className="mr-1 inline h-3.5 w-3.5" />{t('Qayta sinov')}</button>
                      : latest
                        ? <span className="text-[11px] font-extrabold text-slate-500">{latest.correctCount}/{latest.total} · {latest.grade}/10</span>
                        : <button type="button" disabled={Date.now() > new Date(test.endsAt).getTime()} onClick={() => startTest(test)} className="rounded-xl bg-blue-600 px-3 py-2 text-[11px] font-extrabold text-white disabled:opacity-40">{t('Boshlash')}</button>}
                </div>
              </div>
              {submitted.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{submitted.map((attempt) => <span key={attempt.id} className="rounded-lg bg-slate-50 px-2 py-1 text-[10px] font-bold text-slate-500">{test.type === 'imtihon' ? `${t('Urinish')} ${attempt.attemptNumber}: ` : ''}{attempt.correctCount}/{attempt.total} · {attempt.grade}/10 {attempt.passed === true ? `· ${t('O‘tdi')}` : attempt.passed === false ? `· ${t('Yiqildi')}` : ''}</span>)}</div>}
            </div>
          })}{!(dashboard.tests || []).length && <p className="text-sm text-slate-400">{t('Hozircha testlar yo‘q.')}</p>}</div></Card>
        </div>}

        {tab === 'calendar' && <div className="space-y-4"><Card><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-black capitalize text-slate-900">{historyMonthLabel}</h2><p className="mt-1 text-xs leading-5 text-slate-500">{t('Dars kunlari ramka bilan, qayd qilingan davomat esa holati bilan ko‘rsatiladi.')}</p></div><MonthSelector value={historyMonth} language={language} onChange={setHistoryMonth} t={t} /></div><div className="grid grid-cols-7 gap-1">{['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'].map((day) => <span key={day} className="py-2 text-center text-[10px] font-extrabold text-slate-400">{t(day)}</span>)}{Array.from({ length: monthStartOffset }, (_, index) => <span key={`empty-${index}`} />)}{Array.from({ length: daysInHistoryMonth }, (_, index) => { const dayNumber = index + 1; const date = `${historyMonth}-${String(dayNumber).padStart(2, '0')}`; const dayCode = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'][new Date(historyYear, historyMonthIndex, dayNumber).getDay()]; const scheduled = dashboard.groups.some((group) => group.days.includes(dayCode)); const attendance = monthAttendance.find((entry) => entry.date === date); return <div key={date} className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border text-xs font-bold ${attendance?.status === 'present' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : attendance ? 'border-amber-200 bg-amber-50 text-amber-700' : scheduled ? 'border-blue-300 bg-blue-50 text-blue-700' : 'border-transparent bg-slate-50 text-slate-500'}`}><span>{dayNumber}</span>{scheduled && <span className="mt-0.5 h-1 w-1 rounded-full bg-current" />}</div>})}</div><div className="mt-3 flex flex-wrap gap-3 text-[10px] font-semibold text-slate-500"><span>{t('Ramka — dars kuni')}</span><span className="text-emerald-700">{t('Yashil — keldi')}</span><span className="text-amber-700">{t('Sariq — davomat qaydi')}</span></div></Card><Card><Title hint={t('Oxirgi davomat qaydlari')}>{t('Davomat tarixi')}</Title>{historyLoading ? <p className="text-sm text-slate-400">{t('Yuklanmoqda...')}</p> : historyError ? <p role="alert" className="text-sm text-red-600">{historyError}</p> : <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{monthAttendance.map((entry) => <div key={`${entry.groupId}-${entry.date}`} className="flex items-center justify-between rounded-xl bg-slate-50 p-3"><span className="text-xs font-bold">{formatDate(entry.date)}</span><span className={`rounded-full px-2 py-1 text-[10px] font-black ${entry.status === 'present' ? 'bg-emerald-100 text-emerald-700' : entry.status === 'late' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`}>{t(entry.status === 'present' ? 'Keldi' : entry.status === 'late' ? 'Kechikdi' : entry.status === 'excused' ? 'Sababli' : 'Kelmadi')}</span></div>)}{!monthAttendance.length && <p className="text-sm text-slate-400">{t('Davomat qaydlari yo‘q.')}</p>}</div>}</Card></div>}

        {tab === 'grades' && <Card><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-black text-slate-900">{t('Baholar')}</h2><p className="mt-1 text-xs leading-5 text-slate-500">{t('Sana va dars qaydi bilan')}</p></div><MonthSelector value={historyMonth} language={language} onChange={setHistoryMonth} t={t} /></div>{historyLoading ? <p className="text-sm text-slate-400">{t('Yuklanmoqda...')}</p> : historyError ? <p role="alert" className="text-sm text-red-600">{historyError}</p> : <div className="space-y-2">{monthGrades.map((grade) => <div key={grade.id} className="flex items-center justify-between rounded-2xl bg-slate-50 p-4"><div><p className="text-sm font-extrabold">{t(grade.note || 'Dars bahosi')}</p><p className="mt-1 text-[11px] text-slate-500">{formatDate(grade.date)}</p></div><span className="grid h-11 w-11 place-items-center rounded-2xl bg-amber-100 text-lg font-black text-amber-700">{grade.grade}</span></div>)}{!monthGrades.length && <p className="text-sm text-slate-400">{t('Baholar kiritilmagan.')}</p>}</div>}</Card>}

        {tab === 'achievements' && <Card><Title hint={`${awardedAchievements} ${t('ta berildi')} · ${unlockedAchievements} / ${achievements.length} ${t('shart bajarildi')} · ${t('yutuqlar oy oxirida beriladi')}`}>{t('Yutuqlar va nishonlar')}</Title><div className="grid gap-3 sm:grid-cols-2">{achievements.map((achievement) => {
          const coins = Number.isFinite(Number(achievement.coins)) ? Number(achievement.coins) : achievementCoins(achievement)
          return <div key={achievement.id} className={`rounded-2xl border p-4 ${achievement.unlocked ? 'border-amber-200 bg-amber-50' : 'border-slate-100 bg-slate-50'}`}>
            <div className="flex items-start gap-3">
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${achievement.unlocked ? 'bg-amber-100 text-amber-700' : 'bg-white text-slate-400'}`}><AchievementIcon icon={achievement.icon} id={achievement.id} className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-black">{t(achievement.title)}</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">{t(achievement.description)}</p>
                <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/80 px-2 py-1 text-[10px] font-bold text-amber-800">+{coins}<EduCoinIcon className="h-3 w-3 text-[7px]" />{t('mukofot')}</span>
              </div>
            </div>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white"><div className={`h-full rounded-full ${achievement.unlocked ? 'bg-amber-500' : 'bg-blue-500'}`} style={{ width: `${achievement.progress}%` }} /></div>
            <div className="mt-2 flex items-center justify-between gap-2 text-[10px] font-bold"><span className="text-slate-400">{achievement.current}/{achievement.target} {t(achievement.unit)}</span><span className={achievement.awarded ? 'text-amber-700' : achievement.unlocked ? 'text-blue-700' : 'text-slate-500'}>{achievement.awarded ? t('Berildi') : achievement.unlocked ? t('Oy oxirida beriladi') : `${t('Yana')} ${achievement.remaining} ${t(achievement.unit)} ${t('qoldi')}`}</span></div>
          </div>
        })}</div></Card>}

        {tab === 'qr' && <Card className="mx-auto max-w-lg text-center"><Title hint={t('O‘qituvchi QR-kodni skanerlab davomatni belgilaydi')}>{t('QR davomat kartasi')}</Title>{student.qrCode ? <><div ref={qrRef} className="mx-auto inline-block rounded-2xl border border-slate-100 bg-white p-4"><QRCodeCanvas value={student.qrCode} size={240} level="H" includeMargin /></div><p className="mt-3 text-sm font-black">{student.fullName}</p><p className="mt-1 text-xs text-slate-500">{student.companyName}</p><div className="mt-5 flex flex-wrap justify-center gap-2"><button type="button" disabled={Boolean(busy)} onClick={() => makeQrCard(false)} className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-extrabold text-white disabled:opacity-50">{busy === 'download-qr' ? t('Tayyorlanmoqda...') : t('Rasmni yuklab olish')}</button><button type="button" disabled={Boolean(busy)} onClick={() => makeQrCard(true)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-extrabold text-slate-700 disabled:opacity-50">{busy === 'send-qr' ? t('Yuborilmoqda...') : t('Telegram botga yuborish')}</button></div></> : <p className="text-sm text-slate-500">{t('QR karta tayyor emas. Telegram bot orqali qayta bog‘laning.')}</p>}</Card>}

        {tab === 'store' && <div className="space-y-4"><Card className="bg-gradient-to-r from-amber-500 to-orange-500 text-white"><div className="flex items-center justify-between"><div><p className="text-xs font-bold text-white/75">{t('EduCoin balansingiz')}</p><p className="mt-1 flex items-center gap-2 text-3xl font-black">{store?.balance ?? student.coinBalance} <EduCoinIcon className="h-7 w-7 text-base" /></p>{dashboard.coinForecast && <p className="mt-2 flex items-center gap-1 text-xs font-bold text-white/80">{t('Shu oy uchun kutilayotgan')}: +{dashboard.coinForecast.amount} <EduCoinIcon className="h-3.5 w-3.5 text-[8px]" /></p>}</div><LuWallet className="h-8 w-8 text-white/70" /></div></Card>{!dashboard.subscription.educoin ? <Card><p className="text-sm text-slate-500">{t('EduCoin do‘koni markazingiz tarifida yoqilmagan.')}</p></Card> : <Card><Title hint={t('EduCoin’laringizga mahsulot tanlang')}>{t('Markaz do‘koni')}</Title><div className="grid gap-3 sm:grid-cols-2">{(store?.products || []).map((product) => { const outOfStock = Number.isInteger(product.stock) && product.stock < 1; return <div key={product.id} className="overflow-hidden rounded-2xl border border-slate-100"><div className="h-40 bg-slate-100">{product.image && <img src={`${API_BASE}/public/student-store/photos/${encodeURIComponent(product.image)}`} alt={product.name} className="h-full w-full object-cover" />}</div><div className="p-4"><p className="text-sm font-black">{product.name}</p><p className="mt-1 text-xs leading-5 text-slate-500">{product.description || ' '}</p><div className="mt-4 flex items-center justify-between gap-2"><span className="flex items-center gap-1 text-sm font-black text-amber-700">{product.price} <EduCoinIcon className="h-4 w-4 text-[9px]" /></span><button type="button" disabled={Boolean(busy) || store.balance < product.price || outOfStock} onClick={() => buyProduct(product)} className="rounded-lg bg-blue-600 px-3 py-2 text-[10px] font-extrabold text-white disabled:opacity-40">{busy === product.id ? '...' : outOfStock ? t('Qolmadi') : t('Sotib olish')}</button></div></div></div>})}{!store?.products?.length && <p className="text-sm text-slate-400">{t('Hozircha do‘konda mahsulot yo‘q.')}</p>}</div></Card>}<Card><Title hint={t('Mukofotlar, xaridlar va qaytarimlar')}><span className="inline-flex items-center gap-1">{t('EduCoin tarixi')} <EduCoinIcon className="h-4 w-4 text-[9px]" /></span></Title><div className="space-y-2">{(store?.transactions || []).map((entry) => <div key={entry.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3"><span><b className="block text-xs">{t(entry.reason)}</b><span className="text-[10px] text-slate-400">{formatDate(entry.createdAt, locale)}</span></span><b className={`text-sm ${entry.amount > 0 ? 'text-emerald-700' : 'text-red-600'}`}>{entry.amount > 0 ? '+' : ''}{entry.amount}<EduCoinIcon className="ml-1 inline-grid h-3.5 w-3.5 align-[-2px] text-[8px]" /></b></div>)}{!store?.transactions?.length && <p className="text-xs text-slate-400">{t('EduCoin harakati hozircha yo‘q.')}</p>}</div></Card><Card><Title>{t('Oldingi xaridlar')}</Title><div className="space-y-2">{(store?.purchases || []).map((purchase) => <div key={purchase.id} className="flex justify-between rounded-xl bg-slate-50 p-3 text-xs"><b>{purchase.productName}</b><span className="inline-flex items-center gap-1">{purchase.price} <EduCoinIcon className="h-3.5 w-3.5 text-[8px]" /> · {t(purchase.status)}</span></div>)}{!store?.purchases?.length && <p className="text-xs text-slate-400">{t('Xaridlar yo‘q.')}</p>}</div></Card></div>}

        {tab === 'messages' && <Card><Title hint={t('Markaz va Telegram botdan kelgan xabarlar')}>{t('Xabarlar')}</Title><div className="space-y-2">{dashboard.notifications.map((notification) => <div key={notification.id} className="rounded-2xl bg-slate-50 p-4"><p className="text-sm font-black">{t(notification.title || 'Xabarnoma')}</p><p className="mt-1 text-xs leading-5 text-slate-600">{translateNotificationText(notification.text, t)}</p><p className="mt-2 text-[10px] text-slate-400">{notification.createdAt ? new Date(notification.createdAt).toLocaleString(locale) : ''}</p></div>)}{!dashboard.notifications.length && <p className="text-sm text-slate-400">{t('Yangi xabarlar yo‘q.')}</p>}</div></Card>}

        {tab === 'settings' && <Card><Title hint={t('Telegram botga qaysi xabarlarni olishni tanlang')}>{t('Bildirishnomalar')}</Title><div className="space-y-2">{Object.entries(PREFERENCE_LABELS).map(([key, label]) => {
          const enabled = Boolean(dashboard.preferences?.[key])
          return <div key={key} className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 p-3">
            <span className="text-xs font-bold">{t(label)}</span>
            <button type="button" role="switch" aria-checked={enabled} aria-label={t(label)} onClick={() => savePreferences(key, !enabled)} className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${enabled ? 'bg-blue-600' : 'bg-slate-300'}`}>
              <span className={`absolute left-0 top-1 h-4 w-4 rounded-full bg-white shadow transition-transform ${enabled ? 'translate-x-6' : 'translate-x-1'}`} />
            </button>
          </div>
        })}</div></Card>}
      </div>

      <Modal open={qrModalOpen} onClose={() => setQrModalOpen(false)} title={t('QR davomat kartasi')} description={t('Skanerni kartaga tuting yoki o‘qituvchiga ko‘rsating.')} size="sm">
        <div className="text-center">
          {student.qrCode ? <>
            <div ref={qrRef} className="mx-auto inline-block rounded-2xl border border-slate-100 bg-white p-4"><QRCodeCanvas value={student.qrCode} size={240} level="H" includeMargin /></div>
            <p className="mt-3 text-sm font-black">{student.fullName}</p>
            <p className="mt-1 text-xs text-slate-500">{student.companyName}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button type="button" disabled={Boolean(busy)} onClick={() => makeQrCard(false)} className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-extrabold text-white disabled:opacity-50">{busy === 'download-qr' ? t('Tayyorlanmoqda...') : t('Rasmni yuklab olish')}</button>
              <button type="button" disabled={Boolean(busy)} onClick={() => makeQrCard(true)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-extrabold text-slate-700 disabled:opacity-50">{busy === 'send-qr' ? t('Yuborilmoqda...') : t('Telegram botga yuborish')}</button>
            </div>
          </> : <p className="text-sm text-slate-500">{t('QR karta tayyor emas. Telegram bot orqali qayta bog‘laning.')}</p>}
        </div>
      </Modal>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/85 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-1.5 backdrop-blur-md">
        <div className="mx-auto flex max-w-lg">
          {BOTTOM_TABS.map((item) => (
            <button key={item.id} type="button" onClick={() => navTo(item.id)} className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 px-1 py-1.5 text-[11px] font-bold ${tab === item.id ? 'text-blue-700' : 'text-slate-400'}`}>
              <span className={`grid h-7 w-12 place-items-center rounded-full transition-colors ${tab === item.id ? 'bg-blue-50' : ''}`}>
                {item.id === 'store' ? <EduCoinIcon className="h-[22px] w-[22px] text-[10px]" /> : <item.icon className="h-[22px] w-[22px]" />}
              </span>
              <span className="max-w-full truncate">{t(item.title)}</span>
            </button>
          ))}
        </div>
      </nav>
    </main>
  )
}

export default StudentPortal
