import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { QRCodeCanvas } from 'qrcode.react'
import { api, API_BASE } from '../lib/api.js'
import { Modal, MonthSelector } from '../components/ui.jsx'
import EduCoinIcon from '../components/EduCoinIcon.jsx'
import RankMedal from '../components/RankMedal.jsx'
import AiAssistant from '../components/AiAssistant.jsx'
import ChatPanel from '../components/ChatPanel.jsx'
import { buildWeeklyScheduleIcs } from '../lib/calendar.js'
import { money } from '../lib/format.js'
import { LanguageSelector, localizedPath, useLanguage } from '../lib/language.jsx'
import {
  LuArrowLeft, LuArrowRight, LuAward, LuBookOpen, LuCalendarDays, LuCheck, LuChevronLeft, LuChevronRight, LuClock3,
  LuGraduationCap, LuHouse, LuLoaderCircle, LuMapPin, LuMessageCircle, LuQrCode,
  LuRefreshCw, LuShoppingBag, LuSparkles, LuStar, LuUserRound, LuWallet, LuClipboardList,
  LuPlay, LuCircleCheck, LuCircleX, LuTimer, LuShieldAlert, LuMaximize2, LuTriangleAlert, LuFlame, LuCalendarPlus, LuMessagesSquare,
  LuCamera, LuDownload, LuFileText, LuPhone
} from 'react-icons/lu'
import { AchievementIcon, achievementCoins } from '../lib/achievements.jsx'
import './student-portal.css'

const BOTTOM_TABS = [
  { id: 'home', title: 'Bosh sahifa', icon: LuHouse },
  { id: 'achievements', title: 'Yutuqlar', icon: LuAward },
  { id: 'store', title: 'EduCoin', icon: LuShoppingBag },
  { id: 'messages', title: 'Chat', icon: LuMessagesSquare },
  { id: 'settings', title: 'Sozlamalar', icon: LuUserRound }
]

const GROUP_SECTION_TABS = [
  { id: 'group', title: 'Guruh', icon: LuGraduationCap },
  { id: 'homework', title: 'Vazifalar', icon: LuBookOpen },
  { id: 'materials', title: 'Materiallar', icon: LuFileText },
  { id: 'calendar', title: 'Davomat', icon: LuCalendarDays },
  { id: 'grades', title: 'Baholar', icon: LuStar }
]

const TAB_TITLES = {
  home: 'Bosh sahifa',
  group: 'Guruh',
  homework: 'Vazifalar',
  materials: 'Materiallar',
  tests: 'Testlar',
  calendar: 'Davomat',
  grades: 'Baholar',
  achievements: 'Yutuqlar',
  qr: 'QR karta',
  store: 'EduCoin',
  messages: 'Chat',
  profile: 'Profil',
  payments: 'To‘lovlar',
  certificates: 'Sertifikatlar',
  settings: 'Sozlamalar'
}

const PREFERENCE_LABELS = {
  homework: 'Yangi uyga vazifalar',
  tests: 'Test va imtihon xabarlari',
  reminders: 'Darsdan 1 soat oldingi eslatma',
  lessonSummary: 'Dars tugagandagi xulosa',
  achievements: 'Yangi yutuq va nishonlar',
  store: 'Do‘kon va EduCoin xabarlari',
  materials: 'Yangi o‘quv materiallari'
}
const TELEGRAM_BOT_USERNAME = 'edunuruzbot'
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

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Fayl o‘qilmadi.'))
    reader.readAsDataURL(file)
  })
}

function formatFileSize(bytes) {
  const value = Number(bytes || 0)
  if (!value) return ''
  if (value >= 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`
  return `${Math.max(1, Math.round(value / 1024))} KB`
}

const MONTH_NAMES = {
  uz: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'],
  ru: ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'],
  ruGenitive: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
}

function resolveLanguage(language) {
  const code = String(language || document.documentElement.lang || 'uz').slice(0, 2).toLowerCase()
  return code === 'ru' || code === 'en' ? code : 'uz'
}

function monthName(language, index, { genitive = false } = {}) {
  const names = language === 'ru' && genitive ? MONTH_NAMES.ruGenitive : MONTH_NAMES[language]
  return names?.[index] || MONTH_NAMES.uz[index] || ''
}

function formatDate(value, language) {
  if (!value) return '—'
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`)
  if (Number.isNaN(date.getTime())) return '—'
  const lang = resolveLanguage(language)
  const month = monthName(lang, date.getMonth(), { genitive: true })
  const day = date.getDate()
  const year = date.getFullYear()
  return lang === 'en' ? `${month} ${day}, ${year}` : `${day} ${month} ${year}`
}

function formatMonthYear(value, language) {
  const [yearRaw, monthRaw] = String(value).slice(0, 7).split('-')
  const year = Number(yearRaw)
  const month = Number(monthRaw)
  if (!year || month < 1 || month > 12) return String(value)
  return `${monthName(resolveLanguage(language), month - 1)} ${year}`
}

function formatDateTime(value, language) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  const lang = resolveLanguage(language)
  const month = monthName(lang, date.getMonth(), { genitive: true })
  const day = date.getDate()
  const year = date.getFullYear()
  const dateText = lang === 'en' ? `${month} ${day}, ${year}` : `${day} ${month} ${year}`
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  return `${dateText}, ${time}`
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

function Card({ children, className = '', as: Tag = 'section' }) {
  return <Tag className={`sp-card p-4 sm:p-5 ${className}`}>{children}</Tag>
}

function Title({ children, hint }) {
  return <div className="mb-4"><h2 className="sp-heading text-base font-black text-slate-900">{children}</h2>{hint && <p className="mt-1 text-xs leading-5 text-slate-500">{hint}</p>}</div>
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
  const [messagesView, setMessagesView] = useState('chat')
  const [homeTestFilter, setHomeTestFilter] = useState('all')
  const [selectedGroup, setSelectedGroup] = useState('')
  const [historyMonth, setHistoryMonth] = useState(() => dateKey(new Date()).slice(0, 7))
  const [history, setHistory] = useState(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const [photoUrl, setPhotoUrl] = useState('')
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')
  const [homeworkDrafts, setHomeworkDrafts] = useState({})
  const [homeworkBusy, setHomeworkBusy] = useState('')
  const [materials, setMaterials] = useState(null)
  const [materialsLoading, setMaterialsLoading] = useState(false)
  const [certificates, setCertificates] = useState(null)
  const [certificatesLoading, setCertificatesLoading] = useState(false)
  const [payments, setPayments] = useState(null)
  const [paymentsLoading, setPaymentsLoading] = useState(false)
  const [testHistory, setTestHistory] = useState(null)
  const [testHistoryLoading, setTestHistoryLoading] = useState(false)
  const [expandedAttempt, setExpandedAttempt] = useState('')
  const [profilePhone, setProfilePhone] = useState('')
  const [profileSaving, setProfileSaving] = useState('')
  const [profilePhotoBusy, setProfilePhotoBusy] = useState(false)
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
  const profilePhotoInputRef = useRef(null)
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
    if (!dashboard) return
    setProfilePhone(dashboard.student?.phone || '')
  }, [dashboard?.student?.phone])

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

  useEffect(() => {
    if (tab !== 'materials' || !dashboard || !initData || !studentId) return undefined
    let disposed = false
    setMaterialsLoading(true)
    api('/student/materials', { headers })
      .then((data) => { if (!disposed) setMaterials(data.materials || []) })
      .catch((requestError) => { if (!disposed) setMessage(t(requestError.message || 'Materiallarni yuklab bo‘lmadi.')) })
      .finally(() => { if (!disposed) setMaterialsLoading(false) })
    return () => { disposed = true }
  }, [tab, dashboard, headers, initData, studentId, t])

  useEffect(() => {
    if (tab !== 'certificates' || !dashboard || !initData || !studentId) return undefined
    let disposed = false
    setCertificatesLoading(true)
    api('/student/certificates', { headers })
      .then((data) => { if (!disposed) setCertificates(data) })
      .catch((requestError) => { if (!disposed) setMessage(t(requestError.message || 'Sertifikatlarni yuklab bo‘lmadi.')) })
      .finally(() => { if (!disposed) setCertificatesLoading(false) })
    return () => { disposed = true }
  }, [tab, dashboard, headers, initData, studentId, t])

  useEffect(() => {
    if (tab !== 'payments' || !dashboard || !initData || !studentId) return undefined
    let disposed = false
    setPaymentsLoading(true)
    api('/student/payments', { headers })
      .then((data) => { if (!disposed) setPayments(data) })
      .catch((requestError) => { if (!disposed) setMessage(t(requestError.message || 'To‘lov ma’lumotlarini yuklab bo‘lmadi.')) })
      .finally(() => { if (!disposed) setPaymentsLoading(false) })
    return () => { disposed = true }
  }, [tab, dashboard, headers, initData, studentId, t])

  useEffect(() => {
    if (tab !== 'tests' || !dashboard || !initData || !studentId) return undefined
    let disposed = false
    setTestHistoryLoading(true)
    api('/student/test-history', { headers })
      .then((data) => { if (!disposed) setTestHistory(data.history || []) })
      .catch(() => { if (!disposed) setTestHistory([]) })
      .finally(() => { if (!disposed) setTestHistoryLoading(false) })
    return () => { disposed = true }
  }, [tab, dashboard, headers, initData, studentId])

  const openAuthenticatedFile = async (path, filename = '') => {
    setMessage('')
    try {
      const response = await fetch(`${API_BASE}${path}`, { headers })
      if (!response.ok) throw new Error('Faylni ochib bo‘lmadi.')
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      if (String(blob.type || '').startsWith('image/')) {
        const win = window.open(url, '_blank', 'noopener,noreferrer')
        if (!win) {
          const link = document.createElement('a')
          link.href = url
          link.download = filename || 'rasm'
          link.click()
        }
        window.setTimeout(() => URL.revokeObjectURL(url), 60000)
        return
      }
      const link = document.createElement('a')
      link.href = url
      link.download = filename || 'fayl'
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (requestError) {
      setMessage(t(requestError.message || 'Faylni ochib bo‘lmadi.'))
    }
  }

  const pickHomeworkFile = async (event, homeworkId) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (file.size > 6 * 1024 * 1024) {
      setMessage(t('Fayl hajmi 6 MB dan oshmasligi kerak.'))
      return
    }
    try {
      const dataUrl = await readFileAsDataUrl(file)
      setHomeworkDrafts((current) => ({
        ...current,
        [homeworkId]: { ...(current[homeworkId] || {}), file: dataUrl, fileName: file.name }
      }))
    } catch (requestError) {
      setMessage(t(requestError.message || 'Faylni o‘qib bo‘lmadi.'))
    }
  }

  const submitHomework = async (homeworkId) => {
    const draft = homeworkDrafts[homeworkId] || {}
    const note = String(draft.note || '').trim()
    if (!note && !draft.file) {
      setMessage(t('Fayl yoki izoh yuboring.'))
      return
    }
    setHomeworkBusy(homeworkId)
    setMessage('')
    try {
      const result = await api(`/student/homework/${encodeURIComponent(homeworkId)}/submit`, {
        method: 'POST',
        headers,
        body: { note, file: draft.file || '' }
      })
      setMessage(t(result.message || 'Uyga vazifa yuborildi.'))
      setHomeworkDrafts((current) => {
        const next = { ...current }
        delete next[homeworkId]
        return next
      })
      await refresh()
    } catch (requestError) {
      setMessage(t(requestError.message || 'Vazifani yuborib bo‘lmadi.'))
    } finally {
      setHomeworkBusy('')
    }
  }

  const uploadProfilePhoto = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (file.size > 3 * 1024 * 1024) {
      setMessage(t('Rasm hajmi 3 MB dan oshmasligi kerak.'))
      return
    }
    setProfilePhotoBusy(true)
    setMessage('')
    try {
      const dataUrl = await readFileAsDataUrl(file)
      const result = await api('/student/profile/photo', { method: 'POST', headers, body: { dataUrl } })
      setMessage(t(result.message || 'Profil rasmi yangilandi.'))
      await refresh()
    } catch (requestError) {
      setMessage(t(requestError.message || 'Rasmni yuklab bo‘lmadi.'))
    } finally {
      setProfilePhotoBusy(false)
    }
  }

  const saveProfile = async (event) => {
    event.preventDefault()
    setProfileSaving('profile')
    setMessage('')
    try {
      const result = await api('/student/profile', { method: 'PATCH', headers, body: { phone: profilePhone } })
      setMessage(t(result.message || 'Profil saqlandi.'))
      await refresh()
    } catch (requestError) {
      setMessage(t(requestError.message || 'Profilni saqlab bo‘lmadi.'))
    } finally {
      setProfileSaving('')
    }
  }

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

  const downloadScheduleCalendar = () => {
    const calendar = buildWeeklyScheduleIcs(dashboard?.groups || [])
    if (!calendar) {
      setMessage(t('Kalendarga qo‘shish uchun guruh jadvali kiritilmagan.'))
      return
    }
    const url = URL.createObjectURL(new Blob([calendar], { type: 'text/calendar;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'edunur-dars-jadvali.ics'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMessage(t('Dars jadvali kalendar fayli yuklab olindi.'))
  }

  if (loading) {
    return (
      <div className="student-clay grid min-h-screen place-items-center px-4">
        <div className="sp-card flex flex-col items-center gap-3 px-7 py-8">
          <span className="sp-loading-mark">
            <LuLoaderCircle className="h-8 w-8 animate-spin" />
          </span>
          <p className="text-sm font-bold text-slate-600">{t('O‘quvchi paneli yuklanmoqda...')}</p>
        </div>
      </div>
    )
  }

  if (error || !dashboard) {
    return (
      <main className="student-clay grid min-h-screen place-items-center p-5">
        <Card className="w-full max-w-md text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-blue-600"><LuGraduationCap className="h-7 w-7" /></div>
          <h1 className="sp-heading mt-4 text-xl font-black text-slate-900">{t('O‘quvchi paneli')}</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">{error || t('Ma’lumot yuklanmadi. Qayta urinib ko‘ring.')}</p>
          <button type="button" onClick={refresh} className="sp-btn sp-btn--sun mx-auto mt-4">{t('Qayta yuklash')}</button>
          {TELEGRAM_BOT_USERNAME
            ? <a href={`https://t.me/${TELEGRAM_BOT_USERNAME}`} className="sp-btn mt-3">{t('Telegram botni ochish')}</a>
            : <p className="mt-4 text-xs font-semibold text-slate-400">{t('Markazingiz yuborgan Telegram bot havolasidan kiring.')}</p>}
        </Card>
      </main>
    )
  }

  if (testResult) {
    const passed = testResult.type !== 'imtihon' || testResult.passed
    return (
      <main className="student-clay min-h-screen px-4 py-8">
        <Card className="sp-tone-lavender mx-auto max-w-2xl">
          <div className="text-center">
            <span className={`mx-auto grid h-16 w-16 place-items-center rounded-2xl ${passed ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
              {passed ? <LuCircleCheck className="h-8 w-8" /> : <LuCircleX className="h-8 w-8" />}
            </span>
            <h1 className="sp-heading mt-4 text-xl font-black text-slate-900">{testResult.title}</h1>
            <p className="mt-2 text-sm text-slate-500">{testResult.type === 'imtihon' ? `${t('Urinish')} ${testResult.attemptNumber}/2 · ${t(testResult.passed ? 'Imtihondan o‘tdingiz' : 'Imtihondan yiqildingiz')}` : t('Raminka yakunlandi')}</p>
            <div className="mt-5 grid grid-cols-3 gap-2">
              <div className="sp-soft-tile p-3"><p className="text-[10px] font-bold text-blue-600">{t('TO‘G‘RI')}</p><p className="mt-1 text-xl font-black text-blue-700">{testResult.correctCount}/{testResult.total}</p></div>
              <div className="sp-soft-tile p-3"><p className="text-[10px] font-bold text-amber-600">{t('BALLO')}</p><p className="mt-1 text-xl font-black text-amber-700">{testResult.grade}/10</p></div>
              <div className="sp-soft-tile p-3"><p className="text-[10px] font-bold text-slate-500">{t('TURI')}</p><p className="mt-1 text-sm font-black text-slate-700">{t(testResult.type === 'imtihon' ? 'Imtihon' : 'Raminka')}</p></div>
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
            {testResult.canRetry && <button type="button" onClick={() => retryTest({ id: testResult.assignmentId, attempts: [{ id: testResult.attemptId, attemptNumber: 1 }] })} className="sp-btn sp-btn--sun flex-1"><LuRefreshCw className="h-4 w-4" />{t('Qayta sinov')}</button>}
            <button type="button" onClick={() => { setTestResult(null); setTab('tests') }} className="sp-btn sp-btn--soft flex-1">{t('Yopish')}</button>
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
      <div className="student-clay fixed inset-0 z-[9998] overflow-y-auto px-4 py-6">
        <div className="mx-auto max-w-2xl shadow-sm">
          <div className="mb-3 flex items-center gap-2 rounded-2xl border border-blue-100 bg-blue-50 px-3 py-2 text-[11px] font-bold text-blue-800">
            <LuShieldAlert className="h-4 w-4 shrink-0" />
            <span>{t('Test oynasidan chiqish mumkin emas.')} {activeTest.maxViolations || 4} {t('ta ogohlantirishdan keyin testdan chetlashtirilasiz va bahoingiz 0 bo‘ladi.')}</span>
          </div>
          <div className="sp-card mb-4 flex items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="sp-heading truncate text-sm font-black text-slate-900">{activeTest.title}</p>
              <p className="mt-1 text-[11px] font-bold text-slate-500">{activeTest.type === 'imtihon' ? `${t('Urinish')} ${activeTest.attemptNumber}/2 · ` : ''}{questions.length} {t('savol')} · {activeTest.optionCount || 4} {t('variant')} · {activeTest.durationMinutes} {t('daqiqa')} · {answered} {t('ta javob berildi')}</p>
              <p className="mt-1 text-[10px] font-bold text-slate-400">{t('Ogohlantirish')}: {violationCount}/{activeTest.maxViolations || 4}</p>
            </div>
            <span className={`shrink-0 rounded-xl px-3 py-2 text-xs font-black ${endSeconds < 60 ? 'bg-red-100 text-red-700' : 'bg-blue-50 text-blue-700'}`}>
              {waiting ? `${Math.floor(startSeconds / 60)}:${String(startSeconds % 60).padStart(2, '0')}` : `${Math.floor(endSeconds / 60)}:${String(endSeconds % 60).padStart(2, '0')}`}
            </span>
          </div>
          {waiting ? (
            <Card className="sp-tone-sun text-center">
              <LuTimer className="mx-auto h-12 w-12 text-blue-600" />
              <h1 className="mt-4 text-lg font-black text-slate-900">{t('Test boshlanishiga qoldi')}</h1>
              <p className="mt-2 text-4xl font-black text-blue-700">{Math.floor(startSeconds / 60)}:{String(startSeconds % 60).padStart(2, '0')}</p>
              <p className="mt-3 text-xs text-slate-500">{t('Vaqt tugagach savollar avtomatik ochiladi. Sahifani yopmang.')}</p>
            </Card>
          ) : question ? (
            <Card className="sp-tone-lavender">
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
                <button type="button" disabled={testQuestionIndex === 0} onClick={() => setTestQuestionIndex((index) => index - 1)} className="sp-btn sp-btn--soft"><LuChevronLeft className="h-4 w-4" />{t('Oldingi')}</button>
                {testQuestionIndex < questions.length - 1
                  ? <button type="button" onClick={() => setTestQuestionIndex((index) => index + 1)} className="sp-btn flex-1">{t('Keyingi')}<LuChevronRight className="h-4 w-4" /></button>
                  : <button type="button" onClick={submitTest} disabled={testBusy} className="sp-btn flex-1">{testBusy ? t('Yuborilmoqda...') : t('Testni tugatish')}<LuCheck className="h-4 w-4" /></button>}
              </div>
              <p className="mt-4 text-center text-[11px] font-semibold text-slate-400">{t('Javobni istalgan vaqtda o‘zgartirishingiz mumkin. Vaqt tugaganda test avtomatik topshiriladi.')}</p>
            </Card>
          ) : <Card><p className="text-sm text-slate-500">{t('Savollar topilmadi.')}</p></Card>}
        </div>
        {warningOpen && (
          <div className="fixed inset-0 z-[9999] grid place-items-center bg-slate-950/85 p-4 backdrop-blur-sm">
            <div className="sp-card w-full max-w-sm p-6 text-center shadow-2xl">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-amber-100 text-amber-700"><LuTriangleAlert className="h-7 w-7" /></div>
              <h2 className="sp-heading mt-4 text-lg font-black text-slate-900">{t('Ogohlantirish')} {violationCount}/{activeTest.maxViolations || 4}</h2>
              <p className="mt-2 text-sm font-semibold text-slate-600">{t('Test oynasidan chiqishga urindingiz. Yana')} {Math.max(0, (activeTest.maxViolations || 4) - violationCount)} {t('marta chiqishga urinsangiz test 0 baho bilan tugatiladi.')}</p>
              <p className="sp-soft-tile mt-2 px-3 py-2 text-xs font-bold text-slate-500">{warningReason}</p>
              <button type="button" onClick={() => { awayRef.current = false; setWarningOpen(false); requestImmersive() }} className="sp-btn mt-5 w-full"><LuMaximize2 className="h-4 w-4" />{t('Testni davom ettirish')}</button>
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
  const presentDates = new Set(dashboard.attendance.filter((entry) => entry.status === 'present').map((entry) => String(entry.date).slice(0, 10)))
  let streakDays = 0
  const streakCursor = new Date()
  streakCursor.setHours(0, 0, 0, 0)
  if (!presentDates.has(dateKey(streakCursor))) streakCursor.setDate(streakCursor.getDate() - 1)
  while (presentDates.has(dateKey(streakCursor))) {
    streakDays += 1
    streakCursor.setDate(streakCursor.getDate() - 1)
  }
  const homeTests = (dashboard.tests || []).filter((test) => {
    if (homeTestFilter === 'active') return test.attempts?.some((attempt) => attempt.status === 'active')
    if (homeTestFilter === 'done') return test.attempts?.some((attempt) => attempt.status === 'submitted' || attempt.status === 'disqualified')
    return true
  })
  const tabTitle = t(TAB_TITLES[tab] || 'Bosh sahifa')
  const inGroupSection = GROUP_SECTION_TABS.some((item) => item.id === tab)
  const monthDate = new Date(`${historyMonth}-01T00:00:00`)
  const historyYear = monthDate.getFullYear()
  const historyMonthIndex = monthDate.getMonth()
  const historyMonthLabel = formatMonthYear(historyMonth, language)
  const monthStartOffset = (new Date(historyYear, historyMonthIndex, 1).getDay() + 6) % 7
  const daysInHistoryMonth = new Date(historyYear, historyMonthIndex + 1, 0).getDate()
  const monthAttendance = history?.attendance || []
  const monthHomework = history?.homework || []
  const monthGrades = history?.grades || []
  const allHomework = (dashboard.groups || []).flatMap((group) =>
    (group.homework || []).map((item) => ({ ...item, groupName: group.name }))
  )
  const navTo = (id) => {
    setTab(id)
    setMessage('')
    if (id === 'messages') setMessagesView('chat')
    if (id === 'group') setSelectedGroup((current) => current || dashboard.groups[0]?.id || '')
  }
  const enrollmentUrl = localizedPath('/xarita', language)
  const hasScheduleCalendar = (dashboard.groups || []).some((group) => group.days?.length && group.time)

  const renderHomeworkItem = (item) => {
    const draft = homeworkDrafts[item.id] || {}
    const canSubmit = item.status !== 'topshirildi'
    const submitted = item.submissionFile
    const imageSubmission = Boolean(submitted && /\.(png|jpe?g|webp)$/i.test(submitted))
    return (
      <div key={item.id} className="sp-soft-tile p-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-extrabold">{t(item.title || 'Uyga vazifa')}</p>
            <p className="mt-1 text-[11px] text-slate-500">{formatDate(item.date, language)}{item.note ? ` · ${item.note}` : ''}</p>
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${item.status === 'topshirildi' ? 'bg-emerald-100 text-emerald-700' : item.status === 'yuborildi' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'}`}>{t(item.status)}</span>
        </div>
        {item.imageFile && <AuthImage path={`/student/homework-image/${encodeURIComponent(item.imageFile)}`} headers={headers} alt={t('Vazifa rasmi')} className="mt-3 max-h-64 rounded-xl border border-slate-100 object-contain" />}
        {submitted && (
          <div className="mt-3 rounded-2xl bg-white/70 p-3">
            <p className="text-[11px] font-extrabold text-slate-600">{t('Siz yuborgan ish')}{item.submittedAt ? ` · ${formatDateTime(item.submittedAt, language)}` : ''}</p>
            {item.submissionNote && <p className="mt-1 text-xs text-slate-600">{item.submissionNote}</p>}
            {imageSubmission
              ? <AuthImage path={`/student/homework-submission/${encodeURIComponent(submitted)}`} headers={headers} alt={t('Topshirilgan ish')} className="mt-2 max-h-56 rounded-xl border border-slate-100 object-contain" />
              : <button type="button" onClick={() => openAuthenticatedFile(`/student/homework-submission/${encodeURIComponent(submitted)}`, submitted)} className="sp-btn sp-btn--compact sp-btn--soft mt-2"><LuDownload className="h-4 w-4" />{t('Topshirilgan faylni yuklab olish')}</button>}
          </div>
        )}
        {item.teacherFeedback && (
          <div className="mt-3 rounded-2xl border border-emerald-100 bg-emerald-50/70 p-3">
            <p className="text-[11px] font-extrabold text-emerald-700">{t('O‘qituvchi izohi')}{item.feedbackAt ? ` · ${formatDateTime(item.feedbackAt, language)}` : ''}</p>
            <p className="mt-1 text-xs leading-5 text-emerald-900">{item.teacherFeedback}</p>
          </div>
        )}
        {canSubmit && (
          <div className="mt-3 space-y-2 rounded-2xl border border-slate-200/70 bg-white/70 p-3">
            <textarea className="input min-h-[70px] w-full resize-y text-xs" value={draft.note || ''} onChange={(event) => setHomeworkDrafts((current) => ({ ...current, [item.id]: { ...(current[item.id] || {}), note: event.target.value } }))} placeholder={t('Izoh yozing (ixtiyoriy)')} />
            <div className="flex flex-wrap items-center gap-2">
              <label className="sp-btn sp-btn--compact sp-btn--soft cursor-pointer">
                <LuFileText className="h-4 w-4" />{t('Fayl tanlash')}
                <input type="file" accept="image/png,image/jpeg,image/webp,application/pdf,.pdf" className="hidden" onChange={(event) => pickHomeworkFile(event, item.id)} />
              </label>
              {draft.fileName && <span className="max-w-[160px] truncate text-[11px] font-bold text-slate-500">{draft.fileName}</span>}
              {draft.file && <button type="button" onClick={() => setHomeworkDrafts((current) => ({ ...current, [item.id]: { ...(current[item.id] || {}), file: '', fileName: '' } }))} className="text-[11px] font-bold text-red-600">{t('O‘chirish')}</button>}
              <button type="button" disabled={homeworkBusy === item.id} onClick={() => submitHomework(item.id)} className="sp-btn sp-btn--compact ml-auto disabled:opacity-50">
                {homeworkBusy === item.id ? t('Yuborilmoqda...') : t('Vazifani topshirish')}
              </button>
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <main className="student-clay min-h-screen pb-40 text-slate-900 md:pb-28">
      <header className="sp-header">
        <div className="sp-header-bar mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="sp-avatar">
              {photoUrl ? <img src={photoUrl} alt="" /> : student.fullName?.slice(0, 1)}
            </span>
            <div className="min-w-0">
              <p className="sp-heading truncate text-sm font-black">{student.fullName}</p>
              <p className="truncate text-[11px] font-bold text-violet-600">{student.companyName}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <LanguageSelector />
            <button type="button" onClick={refresh} aria-label={t('Yangilash')} title={t('Yangilash')} className="sp-icon-button"><LuRefreshCw className="h-4 w-4" /></button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 py-5 sm:py-7">
        <div className="mb-5 flex items-center justify-between gap-3">
          {tab !== 'home'
            ? <button type="button" onClick={() => navTo(inGroupSection && tab !== 'group' ? 'group' : 'home')} className="sp-back-button"><LuArrowLeft className="h-4 w-4" />{t('Orqaga')}</button>
            : <p className="sp-eyebrow"><LuSparkles className="h-3.5 w-3.5" />{t('O‘quvchi kabineti')}</p>}
          <span className="sp-tab-chip">{tabTitle}</span>
        </div>

        {message && <div role="status" className="sp-alert mb-4 px-4 py-3 text-sm font-bold">{message}</div>}

        {inGroupSection && (
          <div className="sp-tab-strip mb-5 grid grid-cols-2 gap-2 px-1 pb-2 sm:grid-cols-4">
            {GROUP_SECTION_TABS.map((item) => (
              <button key={item.id} type="button" onClick={() => navTo(item.id)} className={`sp-subtab ${tab === item.id ? 'is-active' : ''}`}>
                <item.icon className="h-4 w-4" />{t(item.title)}
              </button>
            ))}
          </div>
        )}

        {tab === 'messages' && (
          <div className="sp-segment mb-5 w-fit">
            <button type="button" onClick={() => setMessagesView('chat')} className={`sp-mini-tab ${messagesView === 'chat' ? 'is-active' : ''}`}>
              <LuMessagesSquare className="h-4 w-4" />{t('Chat')}
            </button>
            <button type="button" onClick={() => setMessagesView('notifications')} className={`sp-mini-tab ${messagesView === 'notifications' ? 'is-active' : ''}`}>
              <LuMessageCircle className="h-4 w-4" />{t('Bildirishnomalar')}
              {dashboard.notifications.length > 0 && <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-black ${messagesView === 'notifications' ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-700'}`}>{dashboard.notifications.length}</span>}
            </button>
          </div>
        )}

        {tab === 'home' && (
          <div className="space-y-5 sm:space-y-6">
            <section className="sp-hero">
              <span className="sp-hero__shape sp-hero__shape--one" aria-hidden="true" />
              <span className="sp-hero__shape sp-hero__shape--two" aria-hidden="true" />
              <span className="sp-hero__shape sp-hero__shape--three" aria-hidden="true" />
              <div className="relative z-10">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <span className="sp-hero__badge"><LuGraduationCap className="h-3.5 w-3.5" />{t('Xush kelibsiz!')}</span>
                    <h1 className="sp-hero__title">{student.fullName}</h1>
                    <p className="sp-hero__company">{student.companyName}</p>
                  </div>
                  <div className="sp-hero__profile">
                    {photoUrl ? <img src={photoUrl} alt="" /> : student.fullName?.slice(0, 1)}
                  </div>
                </div>
                <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    [t('Guruhlar'), dashboard.groups.length],
                    [t('Baholar'), dashboard.grades.length],
                    [t('Davomat'), `${dashboard.attendance.filter((entry) => entry.status === 'present').length} ${t('dars')}`],
                    ['EduCoin', dashboard.subscription.educoin ? student.coinBalance : '—']
                  ].map(([label, value]) => (
                    <div key={label} className="sp-stat">
                      <p className="sp-stat__label">{label === t('EduCoin') && <EduCoinIcon className="mr-1 inline-grid h-3 w-3 align-[-2px] text-[8px]" />}{label}</p>
                      <p className="sp-stat__value">{value}</p>
                    </div>
                  ))}
                </div>
                <a href={enrollmentUrl} target="_blank" rel="noreferrer" className="sp-enroll-cta mt-5" aria-label={t('Kursga yozilish')}>
                  <span className="sp-enroll-cta__icon"><LuMapPin className="h-5 w-5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="sp-enroll-cta__title">{t('Kursga yozilish')}</span>
                    <span className="sp-enroll-cta__sub">{t('Yaqin o‘quv markazini toping va mos yo‘nalishga yozilish so‘rovini yuboring.')}</span>
                  </span>
                  <span className="sp-enroll-cta__arrow"><LuArrowRight className="h-4 w-4" /></span>
                </a>
              </div>
            </section>
            <div className={`grid gap-3 ${hasScheduleCalendar ? 'sm:grid-cols-2' : ''}`}>
              <button type="button" onClick={() => setQrModalOpen(true)} className="sp-action-btn">
                <LuQrCode className="h-5 w-5" />{t('QR kartani ko‘rsatish')}
              </button>
              {hasScheduleCalendar && (
                <button type="button" onClick={downloadScheduleCalendar} className="sp-action-btn sp-action-btn--soft">
                  <LuCalendarPlus className="h-5 w-5" />
                  {t('Dars jadvalini kalendarga qo‘shish')}
                </button>
              )}
            </div>
            <Card className="sp-tone-sun">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-[220px] flex-1">
                  <p className="sp-heading text-[10px] font-black uppercase tracking-[.15em] text-orange-700">{t('O‘qish zanjiri')}</p>
                  <h2 className="sp-heading mt-1 flex items-center gap-2 text-lg font-black text-slate-900"><LuFlame className="h-5 w-5 text-orange-500" />{streakDays} {t('kun ketma-ket davomat')}</h2>
                  <p className="mt-1 text-xs font-semibold text-slate-500">{t('Kichik qadamlar har kuni natija beradi. Bugungi maqsad — davomat va bitta vazifa.')}</p>
                </div>
                <div className="flex gap-1.5">
                  {Array.from({ length: 5 }, (_, index) => {
                    const day = new Date()
                    day.setHours(0, 0, 0, 0)
                    day.setDate(day.getDate() - (4 - index))
                    const done = presentDates.has(dateKey(day))
                    return <span key={dateKey(day)} className={`sp-day-chip ${done ? 'is-done' : ''}`}>{done ? <LuCheck className="h-4 w-4" /> : day.getDate()}</span>
                  })}
                </div>
              </div>
            </Card>
            {(dashboard.tests || []).length > 0 && (
              <Card className="sp-tone-sky">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Title hint={t('O‘qituvchi yuborgan testlar shu yerda ko‘rinadi')}>{t('Siz uchun testlar')}</Title>
                  <div className="flex gap-1.5">
                    {[['all', 'Barcha'], ['active', 'Faol'], ['done', 'Tugagan']].map(([value, label]) => (
                      <button key={value} type="button" onClick={() => setHomeTestFilter(value)} className={`sp-mini-tab ${homeTestFilter === value ? 'is-active' : ''}`}>{t(label)}</button>
                    ))}
                  </div>
                </div>
                <div className="mt-3 space-y-2.5">
                  {homeTests.length > 0 ? homeTests.map((test) => {
                    const active = test.attempts?.find((attempt) => attempt.status === 'active')
                    const submitted = (test.attempts || []).filter((attempt) => attempt.status === 'submitted')
                    const disqualified = (test.attempts || []).some((attempt) => attempt.status === 'disqualified')
                    return <div key={test.id} className="sp-soft-tile flex flex-wrap items-center justify-between gap-3 p-3.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-black text-slate-900">{test.title}</p>
                        <p className="mt-1 text-[11px] font-bold text-slate-500">{test.groupNames?.join(', ')} · {test.questionCount} {t('savol')} · {test.optionCount} {t('variant')} · {test.durationMinutes} {t('daqiqa')}</p>
                        <p className="mt-1 text-[10px] font-bold text-slate-400">{t('Boshlanishi')}: {formatDateTime(test.startsAt, language)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${test.type === 'imtihon' ? 'bg-amber-100 text-amber-700' : 'bg-blue-50 text-blue-700'}`}>{t(test.type === 'imtihon' ? 'Imtihon' : 'Raminka')}</span>
                        {active
                          ? <button type="button" disabled={testBusy} onClick={() => startTest(test)} className="sp-btn sp-btn--compact"><LuPlay className="mr-1 inline h-3.5 w-3.5" />{t('Davom etish')}</button>
                          : disqualified
                            ? <span className="rounded-lg bg-red-100 px-2.5 py-1 text-[10px] font-extrabold text-red-700">{t('Chetlashtirildi')}</span>
                            : test.canRetry
                              ? <button type="button" disabled={testBusy} onClick={() => retryTest(test)} className="sp-btn sp-btn--compact sp-btn--sun"><LuRefreshCw className="mr-1 inline h-3.5 w-3.5" />{t('Qayta sinov')}</button>
                              : submitted.length
                                ? <span className="text-[11px] font-extrabold text-slate-500">{submitted[submitted.length - 1].correctCount}/{submitted[submitted.length - 1].total} · {submitted[submitted.length - 1].grade}/10</span>
                                : <button type="button" disabled={testBusy || Date.now() > new Date(test.endsAt).getTime()} onClick={() => startTest(test)} className="sp-btn sp-btn--compact disabled:opacity-40"><LuPlay className="mr-1 inline h-3.5 w-3.5" />{t('Testni boshlash')}</button>}
                      </div>
                    </div>
                  })
                    : <p className="sp-soft-tile p-4 text-center text-xs font-bold text-slate-500">{t('Bu turdagi test hozircha yo‘q.')}</p>}
                </div>
              </Card>
            )}
            {dashboard.groups.length > 0 && (
              <div className="space-y-3">
                {dashboard.groups.map((group, index) => (
                  <button key={`shortcut-${group.id}`} type="button" onClick={() => { setSelectedGroup(group.id); navTo('group') }} className={`sp-group-shortcut sp-group-shortcut--${index % 4}`}>
                    <span className="flex min-w-0 items-center gap-2"><LuGraduationCap className="h-5 w-5 shrink-0" /><span className="truncate">{group.name}</span></span>
                    <LuChevronRight className="h-5 w-5 shrink-0" />
                  </button>
                ))}
              </div>
            )}
            {dashboard.subscription.educoin && dashboard.coinForecast && (
              <Card className="sp-tone-sun">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-wider text-amber-700">{t('Shu oy uchun oldindan')}</p>
                    <h2 className="sp-heading mt-1 text-base font-black text-slate-900">{t('Kutilayotgan EduCoin')}</h2>
                    <p className="mt-1 max-w-md text-xs leading-5 text-slate-500">{t('Joriy oy natijalaringiz bo‘yicha hisoblanadi va keyingi oyning 1-kunida balansingizga qo‘shiladi.')}</p>
                  </div>
                  <div className="sp-soft-tile px-4 py-3 text-center text-amber-800"><p className="sp-heading text-2xl font-black">+{dashboard.coinForecast.amount}</p><EduCoinIcon className="mx-auto mt-1 h-5 w-5 text-[11px]" /></div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    ['Baholar', dashboard.coinForecast.grades],
                    ['Vazifalar', dashboard.coinForecast.homework],
                    ['Davomat', dashboard.coinForecast.attendance],
                    ['Reyting', dashboard.coinForecast.ranking]
                  ].map(([label, value]) => (
                    <div key={label} className="sp-soft-tile p-3">
                      <p className="text-[10px] font-bold text-slate-400">{t(label)}</p>
                      <p className="mt-1 text-sm font-black text-slate-700">{value}</p>
                    </div>
                  ))}
                </div>
                <button type="button" onClick={() => navTo('store')} className="sp-btn sp-btn--compact sp-btn--sun mt-4 w-full sm:w-auto">{t('Do‘konga o‘tish')} <LuChevronRight className="h-4 w-4" /></button>
              </Card>
            )}
            {dashboard.groups.length ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {dashboard.groups.map((group, index) => (
                  <button key={group.id} type="button" onClick={() => { setSelectedGroup(group.id); navTo('group') }} className="text-left">
                    <Card as="div" className={`sp-hover sp-group-card sp-group-card--${index % 4} h-full`}>
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0"><p className="sp-heading truncate text-base font-black">{group.name}</p><p className="mt-1 text-xs font-bold text-slate-500">{group.course}</p></div>
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl border-2 border-white bg-white/75 text-slate-700"><LuChevronRight className="h-5 w-5" /></span>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-bold text-slate-600">
                        <span className="sp-soft-tile flex items-center gap-1 px-2.5 py-1.5"><LuClock3 className="h-3.5 w-3.5" />{group.time || t('Vaqt belgilanmagan')}</span>
                        <span className="sp-soft-tile flex items-center gap-1 px-2.5 py-1.5">{group.rank ? <><RankMedal rank={group.rank} className="h-4 w-4 text-[8px]" />{t('Guruhda')} {group.rank}-{t('o‘rin')}</> : <><LuAward className="h-3.5 w-3.5" />{t('Reyting hali yo‘q')}</>}</span>
                      </div>
                    </Card>
                  </button>
                ))}
              </div>
            ) : <Card><p className="text-sm text-slate-500">{t('Sizga faol guruh biriktirilmagan.')}</p></Card>}
            <div className="grid gap-4 md:grid-cols-2">
              <Card className="sp-tone-mint">
                <Title hint={t('Oxirgi qayd etilgan baholaringiz')}>{t('So‘nggi baholar')}</Title>
                <div className="space-y-2">
                  {dashboard.grades.slice(0, 4).map((grade) => (
                    <div key={grade.id} className="sp-soft-tile flex items-center justify-between p-3">
                      <span><span className="block text-xs font-bold">{t(grade.note || grade.groupName || 'Dars bahosi')}</span><span className="text-[10px] text-slate-400">{formatDate(grade.date, locale)}</span></span>
                      <b className="sp-heading text-lg text-blue-700">{grade.grade}</b>
                    </div>
                  ))}
                  {!dashboard.grades.length && <p className="text-xs text-slate-400">{t('Hozircha baholar yo‘q.')}</p>}
                </div>
              </Card>
              <Card className="sp-tone-pink">
                <Title hint={t('Bajarish holati bilan')}>{t('Yaqin vazifalar')}</Title>
                <div className="space-y-2">
                  {allHomework.slice(0, 4).map((item) => (
                    <div key={item.id} className="sp-soft-tile flex items-center justify-between gap-2 p-3">
                      <span><span className="block text-xs font-bold">{t(item.title || 'Uyga vazifa')}</span><span className="text-[10px] text-slate-400">{item.groupName ? `${item.groupName} · ` : ''}{formatDate(item.date, locale)}</span></span>
                      <span className="rounded-full bg-blue-100 px-2 py-1 text-[10px] font-bold text-blue-700">{t(item.status)}</span>
                    </div>
                  ))}
                  {!allHomework.length && <p className="text-xs text-slate-400">{t('Hozircha vazifalar yo‘q.')}</p>}
                </div>
              </Card>
            </div>
          </div>
        )}

        {tab === 'group' && (
          <div className="space-y-5">
            {dashboard.groups.length > 1 && <div className="flex flex-wrap gap-2">{dashboard.groups.map((group) => <button key={group.id} type="button" onClick={() => setSelectedGroup(group.id)} className={`sp-subtab max-w-full ${currentGroup?.id === group.id ? 'is-active' : ''}`}><span className="truncate">{group.name}</span></button>)}</div>}
            {currentGroup ? <>
              <Card className="sp-tone-lavender">
                <Title hint={`${currentGroup.course} · ${t(currentGroup.teacherName || 'O‘qituvchi')}`}>{currentGroup.name}</Title>
                <div className="grid gap-3 sm:grid-cols-3">
                   {[[t('Dars vaqti'), currentGroup.time || t('Belgilanmagan')], [t('Dars kunlari'), currentGroup.days.join(', ') || t('Belgilanmagan')], [t('Guruhdagi o‘rningiz'), currentGroup.rank ? <span className="inline-flex items-center gap-1"><RankMedal rank={currentGroup.rank} className="h-5 w-5 text-[9px]" />{currentGroup.rank} / {currentGroup.groupSize}</span> : t('Baholar kiritilmagan')]].map(([label, value]) => <div key={label} className="sp-soft-tile p-3"><p className="text-[10px] font-bold text-slate-400">{label}</p><p className="mt-1 text-sm font-black">{value}</p></div>)}
                </div>
                {currentGroup.telegramGroupLink && <a className="sp-btn sp-btn--compact mt-4" href={currentGroup.telegramGroupLink} target="_blank" rel="noreferrer">{t('Telegram guruhiga o‘tish')} <LuChevronRight className="h-4 w-4" /></a>}
              </Card>
              <Card className="sp-tone-sky"><Title hint={t('Joriy oyning o‘rtacha baholari bo‘yicha eng yaxshi 5 o‘quvchi')}>{t('Guruh reytingi')}</Title><div className="sp-leaderboard">{(currentGroup.leaderboard || []).slice(0, 5).map((entry) => <div key={entry.studentId} className={`sp-leaderboard__row ${entry.rank <= 3 ? `is-top is-rank-${entry.rank}` : ''} ${entry.isMe ? 'is-me' : ''}`}><span className="sp-leaderboard__place">{entry.rank <= 3 ? <RankMedal rank={entry.rank} /> : <span className="sp-leaderboard__number">{entry.rank}</span>}</span><span className="sp-leaderboard__name">{entry.fullName}{entry.isMe && <span className="sp-leaderboard__you">({t('siz')})</span>}</span><span className="sp-leaderboard__average">{entry.average}</span></div>)}{!currentGroup.leaderboard?.length && <p className="text-xs text-slate-400">{t('Reyting uchun hali baholar kiritilmagan.')}</p>}</div></Card>
              <Card className="sp-tone-mint"><Title hint={t('O‘tilgan va rejalashtirilgan mavzular')}>{t('Dars rejasi')}</Title><div className="space-y-2">{currentGroup.plans.map((plan) => { const completed = currentGroup.attendance.some((entry) => entry.date === plan.date); return <div key={plan.id} className="sp-soft-tile flex items-start gap-3 p-3"><span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full ${completed ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}><LuCheck className="h-4 w-4" /></span><div><p className="text-xs font-black">{plan.title} <span className={`ml-1 text-[10px] ${completed ? 'text-emerald-700' : 'text-blue-700'}`}>{t(completed ? 'O‘tilgan' : 'Rejada')}</span></p><p className="mt-1 text-[10px] text-slate-500">{formatDate(plan.date)}{plan.description ? ` · ${plan.description}` : ''}</p></div></div>})}{!currentGroup.plans.length && <p className="text-xs text-slate-400">{t('Dars rejasi hali kiritilmagan.')}</p>}</div></Card>
              <Card className="sp-tone-sun"><Title>{t('Vazifalar holati')}</Title><div className="space-y-2">{currentGroup.homework.map((item) => <div key={item.id} className="sp-soft-tile flex items-center justify-between gap-2 p-3"><span><b className="block text-xs">{t(item.title || 'Uyga vazifa')}</b><span className="text-[10px] text-slate-400">{formatDate(item.date)}</span></span><span className="text-xs font-extrabold text-blue-700">{t(item.status)}</span></div>)}{!currentGroup.homework.length && <p className="text-xs text-slate-400">{t('Vazifa qaydlari yo‘q.')}</p>}</div></Card>
            </> : <Card><p className="text-sm text-slate-500">{t('Guruh ma’lumoti topilmadi.')}</p></Card>}
          </div>
        )}

        {tab === 'homework' && <Card className="sp-tone-lavender"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="sp-heading text-base font-black text-slate-900">{t('Uyga vazifalar')}</h2><p className="mt-1 text-xs leading-5 text-slate-500">{t('Bajarilgan va bajarilmagan uyga vazifalaringiz')}</p></div><MonthSelector value={historyMonth} language={language} onChange={setHistoryMonth} t={t} /></div>{historyLoading ? <p className="text-sm text-slate-400">{t('Yuklanmoqda...')}</p> : historyError ? <p role="alert" className="text-sm text-red-600">{historyError}</p> : <div className="space-y-2">{monthHomework.map((item) => <div key={item.id} className="sp-soft-tile flex items-start justify-between gap-3 p-3"><div className="min-w-0"><p className="text-sm font-extrabold">{t(item.title || 'Uyga vazifa')}</p><p className="mt-1 text-[11px] text-slate-500">{formatDate(item.date)}{item.note ? ` · ${item.note}` : ''}</p>{item.imageFile && <AuthImage path={`/student/homework-image/${encodeURIComponent(item.imageFile)}`} headers={headers} alt={t('Vazifa rasmi')} className="mt-3 max-h-64 rounded-xl border border-slate-100 object-contain" />}</div><span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${item.status === 'topshirildi' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{t(item.status)}</span></div>)}{!monthHomework.length && <p className="text-sm text-slate-400">{t('Uyga vazifalar hozircha yo‘q.')}</p>}</div>}</Card>}

        {tab === 'tests' && <div className="space-y-4">
          <Card className="sp-tone-sky"><Title hint={t('O‘qituvchi yuborgan raminkalar va imtihonlar')}>{t('Testlar')}</Title><div className="space-y-2.5">{(dashboard.tests || []).map((test) => {
            const active = test.attempts?.find((attempt) => attempt.status === 'active')
            const submitted = test.attempts?.filter((attempt) => attempt.status === 'submitted') || []
            const latest = submitted[submitted.length - 1]
            return <div key={test.id} className="sp-soft-tile p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold">{test.title}</p>
                  <p className="mt-1 text-[11px] text-slate-500">{test.groupNames?.join(', ')} · {test.questionCount} {t('savol')} · {test.optionCount} {t('variant')} · {test.durationMinutes} {t('daqiqa')}</p>
                  <p className="mt-1 text-[10px] font-bold text-slate-400">{t('Boshlanishi')}: {formatDateTime(test.startsAt, language)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${test.type === 'imtihon' ? 'bg-amber-100 text-amber-700' : 'bg-blue-50 text-blue-700'}`}>{t(test.type === 'imtihon' ? 'Imtihon' : 'Raminka')}</span>
                  {active
                    ? <button type="button" disabled={testBusy} onClick={() => startTest(test)} className="sp-btn sp-btn--compact"><LuPlay className="mr-1 inline h-3.5 w-3.5" />{t('Davom etish')}</button>
                    : test.canRetry
                      ? <button type="button" disabled={testBusy} onClick={() => retryTest(test)} className="sp-btn sp-btn--compact sp-btn--sun"><LuRefreshCw className="mr-1 inline h-3.5 w-3.5" />{t('Qayta sinov')}</button>
                      : latest
                        ? <span className="text-[11px] font-extrabold text-slate-500">{latest.correctCount}/{latest.total} · {latest.grade}/10</span>
                        : <button type="button" disabled={Date.now() > new Date(test.endsAt).getTime()} onClick={() => startTest(test)} className="sp-btn sp-btn--compact disabled:opacity-40">{t('Boshlash')}</button>}
                </div>
              </div>
              {submitted.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{submitted.map((attempt) => <span key={attempt.id} className="rounded-lg bg-slate-50 px-2 py-1 text-[10px] font-bold text-slate-500">{test.type === 'imtihon' ? `${t('Urinish')} ${attempt.attemptNumber}: ` : ''}{attempt.correctCount}/{attempt.total} · {attempt.grade}/10 {attempt.passed === true ? `· ${t('O‘tdi')}` : attempt.passed === false ? `· ${t('Yiqildi')}` : ''}</span>)}</div>}
            </div>
          })}{!(dashboard.tests || []).length && <p className="text-sm text-slate-400">{t('Hozircha testlar yo‘q.')}</p>}</div></Card>
        </div>}

        {tab === 'calendar' && <div className="space-y-4"><Card className="sp-tone-sky"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="sp-heading text-base font-black capitalize text-slate-900">{historyMonthLabel}</h2><p className="mt-1 text-xs leading-5 text-slate-500">{t('Dars kunlari ramka bilan, qayd qilingan davomat esa holati bilan ko‘rsatiladi.')}</p></div><MonthSelector value={historyMonth} language={language} onChange={setHistoryMonth} t={t} /></div><div className="grid grid-cols-7 gap-1">{['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'].map((day) => <span key={day} className="py-2 text-center text-[10px] font-extrabold text-slate-400">{t(day)}</span>)}{Array.from({ length: monthStartOffset }, (_, index) => <span key={`empty-${index}`} />)}{Array.from({ length: daysInHistoryMonth }, (_, index) => { const dayNumber = index + 1; const date = `${historyMonth}-${String(dayNumber).padStart(2, '0')}`; const dayCode = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'][new Date(historyYear, historyMonthIndex, dayNumber).getDay()]; const scheduled = dashboard.groups.some((group) => group.days.includes(dayCode)); const attendance = monthAttendance.find((entry) => entry.date === date); return <div key={date} className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border text-xs font-bold ${attendance?.status === 'present' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : attendance ? 'border-amber-200 bg-amber-50 text-amber-700' : scheduled ? 'border-blue-300 bg-blue-50 text-blue-700' : 'border-transparent bg-slate-50 text-slate-500'}`}><span>{dayNumber}</span>{scheduled && <span className="mt-0.5 h-1 w-1 rounded-full bg-current" />}</div>})}</div><div className="mt-3 flex flex-wrap gap-3 text-[10px] font-semibold text-slate-500"><span>{t('Ramka — dars kuni')}</span><span className="text-emerald-700">{t('Yashil — keldi')}</span><span className="text-amber-700">{t('Sariq — davomat qaydi')}</span></div></Card><Card className="sp-tone-lavender"><Title hint={t('Oxirgi davomat qaydlari')}>{t('Davomat tarixi')}</Title>{historyLoading ? <p className="text-sm text-slate-400">{t('Yuklanmoqda...')}</p> : historyError ? <p role="alert" className="text-sm text-red-600">{historyError}</p> : <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{monthAttendance.map((entry) => <div key={`${entry.groupId}-${entry.date}`} className="sp-soft-tile flex items-center justify-between p-3"><span className="text-xs font-bold">{formatDate(entry.date)}</span><span className={`rounded-full px-2 py-1 text-[10px] font-black ${entry.status === 'present' ? 'bg-emerald-100 text-emerald-700' : entry.status === 'late' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`}>{t(entry.status === 'present' ? 'Keldi' : entry.status === 'late' ? 'Kechikdi' : entry.status === 'excused' ? 'Sababli' : 'Kelmadi')}</span></div>)}{!monthAttendance.length && <p className="text-sm text-slate-400">{t('Davomat qaydlari yo‘q.')}</p>}</div>}</Card></div>}

        {tab === 'grades' && <Card className="sp-tone-mint"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="sp-heading text-base font-black text-slate-900">{t('Baholar')}</h2><p className="mt-1 text-xs leading-5 text-slate-500">{t('Sana va dars qaydi bilan')}</p></div><MonthSelector value={historyMonth} language={language} onChange={setHistoryMonth} t={t} /></div>{historyLoading ? <p className="text-sm text-slate-400">{t('Yuklanmoqda...')}</p> : historyError ? <p role="alert" className="text-sm text-red-600">{historyError}</p> : <div className="space-y-2">{monthGrades.map((grade) => <div key={grade.id} className="sp-soft-tile flex items-center justify-between p-4"><div><p className="text-sm font-extrabold">{t(grade.note || 'Dars bahosi')}</p><p className="mt-1 text-[11px] text-slate-500">{formatDate(grade.date)}</p></div><span className="grid h-11 w-11 place-items-center rounded-2xl border-2 border-white bg-amber-100 text-lg font-black text-amber-700 shadow-[0_4px_0_rgba(217,119,6,0.12)]">{grade.grade}</span></div>)}{!monthGrades.length && <p className="text-sm text-slate-400">{t('Baholar kiritilmagan.')}</p>}</div>}</Card>}

        {tab === 'achievements' && <Card className="sp-tone-lavender"><Title hint={`${awardedAchievements} ${t('ta berildi')} · ${unlockedAchievements} / ${achievements.length} ${t('shart bajarildi')} · ${t('yutuqlar oy oxirida beriladi')}`}>{t('Yutuqlar va nishonlar')}</Title><div className="grid gap-3 sm:grid-cols-2">{achievements.map((achievement) => {
          const coins = Number.isFinite(Number(achievement.coins)) ? Number(achievement.coins) : achievementCoins(achievement)
          return <div key={achievement.id} className={`sp-achievement ${achievement.unlocked ? 'is-unlocked' : ''}`}>
            <div className="flex items-start gap-3">
              <AchievementIcon icon={achievement.icon} id={achievement.id} className="h-5 w-5" />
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

        {tab === 'qr' && <Card className="sp-tone-sky mx-auto max-w-lg text-center"><Title hint={t('O‘qituvchi QR-kodni skanerlab davomatni belgilaydi')}>{t('QR davomat kartasi')}</Title>{student.qrCode ? <><div ref={qrRef} className="sp-qr-frame mx-auto inline-block"><QRCodeCanvas value={student.qrCode} size={240} level="H" includeMargin /></div><p className="mt-3 text-sm font-black">{student.fullName}</p><p className="mt-1 text-xs text-slate-500">{student.companyName}</p><div className="mt-5 flex flex-wrap justify-center gap-2"><button type="button" disabled={Boolean(busy)} onClick={() => makeQrCard(false)} className="sp-btn sp-btn--compact disabled:opacity-50">{busy === 'download-qr' ? t('Tayyorlanmoqda...') : t('Rasmni yuklab olish')}</button><button type="button" disabled={Boolean(busy)} onClick={() => makeQrCard(true)} className="sp-btn sp-btn--compact sp-btn--soft disabled:opacity-50">{busy === 'send-qr' ? t('Yuborilmoqda...') : t('Telegram botga yuborish')}</button></div></> : <p className="text-sm text-slate-500">{t('QR karta tayyor emas. Telegram bot orqali qayta bog‘laning.')}</p>}</Card>}

        {tab === 'store' && <div className="space-y-5"><Card className="sp-wallet-card"><div className="flex items-center justify-between"><div><p className="text-xs font-bold text-white/75">{t('EduCoin balansingiz')}</p><p className="sp-heading mt-1 flex items-center gap-2 text-3xl font-black">{store?.balance ?? student.coinBalance} <EduCoinIcon className="h-7 w-7 text-base" /></p>{dashboard.coinForecast && <p className="mt-2 flex items-center gap-1 text-xs font-bold text-white/80">{t('Shu oy uchun kutilayotgan')}: +{dashboard.coinForecast.amount} <EduCoinIcon className="h-3.5 w-3.5 text-[8px]" /></p>}</div><LuWallet className="h-8 w-8 text-white/70" /></div></Card>{!dashboard.subscription.educoin ? <Card><p className="text-sm text-slate-500">{t('EduCoin do‘koni markazingiz tarifida yoqilmagan.')}</p></Card> : <Card className="sp-tone-lavender"><Title hint={t('EduCoin’laringizga mahsulot tanlang')}>{t('Markaz do‘koni')}</Title><div className="grid gap-3 sm:grid-cols-2">{(store?.products || []).map((product) => { const outOfStock = Number.isInteger(product.stock) && product.stock < 1; return <div key={product.id} className="sp-product-card"><div className="h-40 bg-slate-100">{product.image && <img src={`${API_BASE}/public/student-store/photos/${encodeURIComponent(product.image)}`} alt={product.name} className="h-full w-full object-cover" />}</div><div className="p-4"><p className="text-sm font-black">{product.name}</p><p className="mt-1 text-xs leading-5 text-slate-500">{product.description || ' '}</p><div className="mt-4 flex items-center justify-between gap-2"><span className="flex items-center gap-1 text-sm font-black text-amber-700">{product.price} <EduCoinIcon className="h-4 w-4 text-[9px]" /></span><button type="button" disabled={Boolean(busy) || store.balance < product.price || outOfStock} onClick={() => buyProduct(product)} className="sp-btn sp-btn--compact disabled:opacity-40">{busy === product.id ? '...' : outOfStock ? t('Qolmadi') : t('Sotib olish')}</button></div></div></div>})}{!store?.products?.length && <p className="text-sm text-slate-400">{t('Hozircha do‘konda mahsulot yo‘q.')}</p>}</div></Card>}<Card><Title hint={t('Mukofotlar, xaridlar va qaytarimlar')}><span className="inline-flex items-center gap-1">{t('EduCoin tarixi')} <EduCoinIcon className="h-4 w-4 text-[9px]" /></span></Title><div className="space-y-2">{(store?.transactions || []).map((entry) => <div key={entry.id} className="flex items-center justify-between gap-3 sp-soft-tile p-3"><span><b className="block text-xs">{t(entry.reason)}</b><span className="text-[10px] text-slate-400">{formatDate(entry.createdAt, locale)}</span></span><b className={`text-sm ${entry.amount > 0 ? 'text-emerald-700' : 'text-red-600'}`}>{entry.amount > 0 ? '+' : ''}{entry.amount}<EduCoinIcon className="ml-1 inline-grid h-3.5 w-3.5 align-[-2px] text-[8px]" /></b></div>)}{!store?.transactions?.length && <p className="text-xs text-slate-400">{t('EduCoin harakati hozircha yo‘q.')}</p>}</div></Card><Card><Title>{t('Oldingi xaridlar')}</Title><div className="space-y-2">{(store?.purchases || []).map((purchase) => <div key={purchase.id} className="flex justify-between sp-soft-tile p-3 text-xs"><b>{purchase.productName}</b><span className="inline-flex items-center gap-1">{purchase.price} <EduCoinIcon className="h-3.5 w-3.5 text-[8px]" /> · {t(purchase.status)}</span></div>)}{!store?.purchases?.length && <p className="text-xs text-slate-400">{t('Xaridlar yo‘q.')}</p>}</div></Card></div>}

        {tab === 'messages' && messagesView === 'chat' && (
          <ChatPanel
            basePath="/student"
            headers={headers}
            own={{ id: student.id, role: 'student', fullName: student.fullName, profilePhoto: student.profilePhoto || '' }}
          />
        )}

        {tab === 'messages' && messagesView === 'notifications' && <Card className="sp-tone-lavender"><Title hint={t('Markaz va Telegram botdan kelgan xabarlar')}>{t('Xabarlar')}</Title><div className="space-y-2">{dashboard.notifications.map((notification) => <div key={notification.id} className="sp-soft-tile p-4"><p className="text-sm font-black">{t(notification.title || 'Xabarnoma')}</p><p className="mt-1 text-xs leading-5 text-slate-600">{translateNotificationText(notification.text, t)}</p><p className="mt-2 text-[10px] text-slate-400">{notification.createdAt ? formatDateTime(notification.createdAt, language) : ''}</p></div>)}{!dashboard.notifications.length && <p className="text-sm text-slate-400">{t('Yangi xabarlar yo‘q.')}</p>}</div></Card>}

        {tab === 'settings' && <Card className="sp-tone-sky"><Title hint={t('Telegram botga qaysi xabarlarni olishni tanlang')}>{t('Bildirishnomalar')}</Title><div className="space-y-2">{Object.entries(PREFERENCE_LABELS).map(([key, label]) => {
          const enabled = Boolean(dashboard.preferences?.[key])
          return <div key={key} className="flex items-center justify-between gap-4 sp-soft-tile p-3">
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
            <div ref={qrRef} className="sp-qr-frame mx-auto inline-block"><QRCodeCanvas value={student.qrCode} size={240} level="H" includeMargin /></div>
            <p className="mt-3 text-sm font-black">{student.fullName}</p>
            <p className="mt-1 text-xs text-slate-500">{student.companyName}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button type="button" disabled={Boolean(busy)} onClick={() => makeQrCard(false)} className="sp-btn sp-btn--compact disabled:opacity-50">{busy === 'download-qr' ? t('Tayyorlanmoqda...') : t('Rasmni yuklab olish')}</button>
              <button type="button" disabled={Boolean(busy)} onClick={() => makeQrCard(true)} className="sp-btn sp-btn--compact sp-btn--soft disabled:opacity-50">{busy === 'send-qr' ? t('Yuborilmoqda...') : t('Telegram botga yuborish')}</button>
            </div>
          </> : <p className="text-sm text-slate-500">{t('QR karta tayyor emas. Telegram bot orqali qayta bog‘laning.')}</p>}
        </div>
      </Modal>

      <nav className="sp-bottom-nav">
        <div className="sp-bottom-nav__bar mx-auto max-w-2xl">
          {BOTTOM_TABS.map((item) => (
            <button key={item.id} type="button" onClick={() => navTo(item.id)} className={`sp-bottom-tab ${tab === item.id ? 'is-active' : ''}`}>
              {item.id === 'store' ? <EduCoinIcon className="h-5 w-5 text-[10px]" /> : <item.icon className="h-5 w-5" />}
              {t(item.title)}
            </button>
          ))}
        </div>
      </nav>

      <AiAssistant
        endpoint="/student/ai/chat"
        headers={{ 'x-telegram-init-data': initData, 'x-student-id': studentId }}
        ready={Boolean(initData && studentId)}
        cacheId={studentId}
        pageContext={`student/${tab}`}
      />
    </main>
  )
}

export default StudentPortal
