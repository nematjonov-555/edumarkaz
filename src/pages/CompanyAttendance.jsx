import { useEffect, useMemo, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { useLanguage } from '../lib/language.jsx'
import { api, API_BASE } from '../lib/api.js'
import { handleError } from '../lib/handleError.js'
import { todayInput, dateUz, ATTENDANCE_STATUSES } from '../lib/format.js'
import { PageHeader, PageLoader, ErrorState, EmptyState, ButtonSelect, DatePicker } from '../components/ui.jsx'
import ProfileAvatar from '../components/ProfileAvatar.jsx'
import {
  LuCalendarCheck, LuCheck, LuClock3, LuX, LuShieldCheck, LuUsers, LuRefreshCcw,
  LuChevronLeft, LuChevronRight, LuCamera, LuScanFace, LuCircleAlert, LuQrCode
} from 'react-icons/lu'

let faceApiPromise
const faceDescriptorCache = new Map()
function loadFaceApi() {
  if (window.faceapi) return Promise.resolve(window.faceapi)
  if (!faceApiPromise) {
    faceApiPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://cdn.jsdelivr.net/npm/face-api.js@0.22.2/dist/face-api.min.js'
      script.async = true
      script.onload = () => (window.faceapi ? resolve(window.faceapi) : reject(new Error('Face API yuklanmadi')))
      script.onerror = () => reject(new Error('Face API yuklanmadi'))
      document.head.appendChild(script)
    })
  }
  return faceApiPromise
}
const FACE_MODELS = 'https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@0.22.2/weights'
const FACE_SCAN_WINDOW_MS = 5_000
const FACE_BUTTON_POSITION_KEY = 'edumarkaz-face-attendance-button-pos'

function readFaceButtonPosition() {
  try {
    const position = JSON.parse(window.localStorage.getItem(FACE_BUTTON_POSITION_KEY) || 'null')
    if (Number.isFinite(position?.x) && Number.isFinite(position?.y)) return position
  } catch {
    // Position persistence is optional in embedded browsers.
  }
  return null
}

function snapFaceButtonToEdge(position, width, height) {
  const maxX = Math.max(0, window.innerWidth - width)
  const maxY = Math.max(0, window.innerHeight - height)
  return {
    x: position.x + width / 2 <= window.innerWidth / 2 ? 0 : maxX,
    y: Math.min(Math.max(position.y, 0), maxY)
  }
}

function clampFaceButtonValue(value, min, max) {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

async function ensureFaceModels() {
  const faceapi = await loadFaceApi()
  if (!ensureFaceModels.ready) {
    ensureFaceModels.ready = Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(FACE_MODELS),
      faceapi.nets.faceLandmark68TinyNet.loadFromUri(FACE_MODELS),
      faceapi.nets.faceRecognitionNet.loadFromUri(FACE_MODELS)
    ])
  }
  await ensureFaceModels.ready
  return faceapi
}

export default function CompanyAttendance() {
  const { t } = useLanguage()
  const { subscription } = useSelector((state) => state.auth.account || {})
  const faceAttendanceEnabled = Boolean(subscription?.faceAttendance)
  const qrAttendanceEnabled = Boolean(subscription?.studentPortal)
  const [groups, setGroups] = useState([])
  const [groupId, setGroupId] = useState('')
  const [date, setDate] = useState(todayInput())
  const [students, setStudents] = useState([])
  const [marks, setMarks] = useState({})
  const [updatedAt, setUpdatedAt] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [faceOpen, setFaceOpen] = useState(false)
  const [facePanelHidden, setFacePanelHidden] = useState(false)
  const [faceButtonPosition, setFaceButtonPosition] = useState(readFaceButtonPosition)
  const [faceStatus, setFaceStatus] = useState('Kamera o‘chirilgan')
  const [faceReady, setFaceReady] = useState(false)
  const [faceBusy, setFaceBusy] = useState(false)
  const [lastMatch, setLastMatch] = useState('')
  const [qrOpen, setQrOpen] = useState(false)
  const [qrCode, setQrCode] = useState('')
  const [qrBusy, setQrBusy] = useState(false)
  const [qrStatus, setQrStatus] = useState('')
  const videoRef = useRef(null)
  const qrVideoRef = useRef(null)
  const streamRef = useRef(null)
  const qrStreamRef = useRef(null)
  const scanRef = useRef(null)
  const qrScanRef = useRef(null)
  const qrProcessingRef = useRef(false)
  const lastQrValueRef = useRef('')
  const matcherRef = useRef(null)
  const savingFaceRef = useRef(false)
  const faceScanWindowRef = useRef(null)
  const noFaceToastShownRef = useRef(false)
  const attendanceSaveQueueRef = useRef(Promise.resolve())
  const marksRef = useRef({})
  const savedMarksRef = useRef({})
  const faceButtonRef = useRef(null)
  const faceButtonPositionRef = useRef(faceButtonPosition)
  const faceButtonDragRef = useRef(null)
  const faceButtonMovedRef = useRef(false)

  useEffect(() => {
    faceButtonPositionRef.current = faceButtonPosition
  }, [faceButtonPosition])

  useEffect(() => {
    const move = (event) => {
      const drag = faceButtonDragRef.current
      if (!drag || event.pointerId !== drag.pointerId) return
      const dx = event.clientX - drag.startX
      const dy = event.clientY - drag.startY
      if (!faceButtonMovedRef.current && Math.hypot(dx, dy) < 5) return
      faceButtonMovedRef.current = true
      const rect = faceButtonRef.current?.getBoundingClientRect()
      const width = rect?.width || 160
      const height = rect?.height || 44
      const next = {
        x: clampFaceButtonValue(drag.originX + dx, 0, window.innerWidth - width),
        y: clampFaceButtonValue(drag.originY + dy, 0, window.innerHeight - height)
      }
      faceButtonPositionRef.current = next
      setFaceButtonPosition(next)
    }

    const finish = (event) => {
      if (!faceButtonDragRef.current || event.pointerId !== faceButtonDragRef.current.pointerId) return
      faceButtonDragRef.current = null
      if (!faceButtonMovedRef.current) return
      const rect = faceButtonRef.current?.getBoundingClientRect()
      const next = snapFaceButtonToEdge(faceButtonPositionRef.current, rect?.width || 160, rect?.height || 44)
      faceButtonPositionRef.current = next
      setFaceButtonPosition(next)
      try {
        window.localStorage.setItem(FACE_BUTTON_POSITION_KEY, JSON.stringify(next))
      } catch {
        // Position persistence is optional in embedded browsers.
      }
    }

    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
    }
  }, [])

  useEffect(() => {
    if (!faceButtonPosition) return undefined
    const clampToViewport = () => {
      const rect = faceButtonRef.current?.getBoundingClientRect()
      const next = snapFaceButtonToEdge(faceButtonPositionRef.current, rect?.width || 160, rect?.height || 44)
      faceButtonPositionRef.current = next
      setFaceButtonPosition(next)
      try {
        window.localStorage.setItem(FACE_BUTTON_POSITION_KEY, JSON.stringify(next))
      } catch {
        // Position persistence is optional in embedded browsers.
      }
    }
    window.addEventListener('resize', clampToViewport)
    return () => window.removeEventListener('resize', clampToViewport)
  }, [faceButtonPosition])

  const startFaceButtonDrag = (event) => {
    if (event.button !== 0) return
    const rect = event.currentTarget.getBoundingClientRect()
    faceButtonDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: faceButtonPositionRef.current?.x ?? rect.left,
      originY: faceButtonPositionRef.current?.y ?? rect.top
    }
    faceButtonMovedRef.current = false
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  const toggleFacePanel = () => {
    if (faceButtonMovedRef.current) {
      faceButtonMovedRef.current = false
      return
    }
    setFacePanelHidden(false)
  }

  const loadGroups = async () => {
    try {
      const data = await api('/company/groups')
      const active = data.groups.filter((g) => g.status !== 'yakunlangan')
      setGroups(active)
      if (!groupId && active.length) setGroupId(active[0].id)
    } catch (err) {
      setError(handleError(err, false))
      setLoading(false)
    }
  }

  useEffect(() => {
    loadGroups()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const loadAttendance = async () => {
    if (!groupId) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const data = await api(`/company/attendance?groupId=${encodeURIComponent(groupId)}&date=${encodeURIComponent(date)}`)
      setStudents(data.students)
      const existing = Object.fromEntries((data.records || []).map((r) => [r.studentId, r.status]))
      savedMarksRef.current = existing
      setMarks(Object.fromEntries(data.students.map((s) => [s.id, existing[s.id] || 'present'])))
      setUpdatedAt(data.updatedAt)
    } catch (err) {
      setError(handleError(err, false))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAttendance()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, date])

  useEffect(() => { marksRef.current = marks }, [marks])

  useEffect(() => {
    if (!faceAttendanceEnabled) {
      matcherRef.current = null
      setFaceReady(false)
      return
    }
    let cancelled = false
    const buildMatcher = async () => {
      matcherRef.current = null
      const withPhoto = students.filter((student) => student.profilePhoto)
      if (!withPhoto.length) { setFaceReady(false); return }
      try {
        setFaceStatus(t('Yuzlar tayyorlanmoqda...'))
        const faceapi = await ensureFaceModels()
        const descriptors = new Array(withPhoto.length)
        let nextIndex = 0
        const buildDescriptor = async () => {
          while (!cancelled) {
            const index = nextIndex++
            if (index >= withPhoto.length) return
            const student = withPhoto[index]
            try {
              const cached = faceDescriptorCache.get(student.profilePhoto)
              if (cached) {
                descriptors[index] = cached
                continue
              }
              const img = await faceapi.fetchImage(`${API_BASE}/company/profile/photos/${encodeURIComponent(student.profilePhoto)}`)
              const detection = await faceapi.detectSingleFace(img, new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 }))
                .withFaceLandmarks(true)
                .withFaceDescriptor()
              if (detection) {
                faceDescriptorCache.set(student.profilePhoto, detection.descriptor)
                descriptors[index] = detection.descriptor
              }
            } catch {}
          }
        }
        await Promise.all(Array.from({ length: Math.min(3, withPhoto.length) }, buildDescriptor))
        if (cancelled) return
        const labeled = withPhoto.flatMap((student, index) => descriptors[index]
          ? [new faceapi.LabeledFaceDescriptors(student.id, [descriptors[index]])]
          : [])
        matcherRef.current = labeled.length ? new faceapi.FaceMatcher(labeled, 0.48) : null
        setFaceReady(Boolean(matcherRef.current))
        setFaceStatus(matcherRef.current
          ? `Kamera tayyor. ${labeled.length} ta yuz tanildi.`
          : t('Profil rasmi aniqlanmadi (yuz topilmadi).'))
      } catch (err) {
        if (!cancelled) { setFaceReady(false); setFaceStatus(t('Face ID yuklanmadi. Internetni tekshiring.')) }
      }
    }
    buildMatcher()
    return () => { cancelled = true }
  }, [students, faceAttendanceEnabled])

  useEffect(() => () => {
    if (scanRef.current) clearInterval(scanRef.current)
    if (streamRef.current) streamRef.current.getTracks().forEach((track) => track.stop())
  }, [])

  const saveAttendance = async (nextMarks = marksRef.current, silent = false, partial = false) => {
    if (!students.length || (partial && !Object.keys(nextMarks).length)) {
      if (!silent) toast.error(t('Bu guruhda faol o‘quvchi yo‘q.'))
      return false
    }
    setSaving(true)
    try {
      const data = await api('/company/attendance', {
        method: 'POST',
        body: {
          groupId,
          date,
          ...(partial ? { source: 'face' } : {}),
          records: partial
            ? Object.entries(nextMarks).map(([studentId, status]) => ({ studentId, status }))
            : students.map((s) => ({ studentId: s.id, status: nextMarks[s.id] || 'present' }))
        }
      })
      if (!silent) toast.success(data.message)
      setUpdatedAt(data.attendance.updatedAt)
      return true
    } catch (err) {
      if (!silent) handleError(err, false)
      return false
    } finally {
      setSaving(false)
    }
  }

  const queueAttendanceSave = (nextMarks) => {
    attendanceSaveQueueRef.current = attendanceSaveQueueRef.current.then(async () => {
      const saved = await saveAttendance(nextMarks, true)
      if (saved) {
        savedMarksRef.current = nextMarks
      } else {
        toast.error(t('Davomat saqlanmadi. Qayta urinib ko‘ring.'))
      }
    })
  }

  const changeMark = (studentId, status) => {
    const nextMarks = { ...marksRef.current, [studentId]: status }
    marksRef.current = nextMarks
    setMarks(nextMarks)
    queueAttendanceSave(nextMarks)
  }

  const markByFace = async (studentId) => {
    if (savingFaceRef.current) return
    const student = students.find((s) => s.id === studentId)
    if (!student) return
    if (savedMarksRef.current[studentId] === 'present') return
    savingFaceRef.current = true
    try {
      const nextSavedMarks = { ...savedMarksRef.current, [studentId]: 'present' }
      const saved = await saveAttendance(nextSavedMarks, true, true)
      if (saved) {
        savedMarksRef.current = nextSavedMarks
        const nextMarks = { ...marksRef.current, [studentId]: 'present' }
        marksRef.current = nextMarks
        setMarks(nextMarks)
        setLastMatch(`${student.fullName} — ${t('keldi deb belgilandi')}`)
        toast.success(t('Davomat saqlandi.'))
      } else {
        setFaceStatus(t('Yuz mos kelmadi.'))
      }
    } finally {
      savingFaceRef.current = false
    }
  }

  const scanFace = async () => {
    if (faceBusy || !videoRef.current || !matcherRef.current || videoRef.current.readyState < 2) return
    if (!faceScanWindowRef.current) {
      faceScanWindowRef.current = { startedAt: Date.now(), votes: {}, sawUnknown: false, sawFace: false }
    }
    setFaceBusy(true)
    try {
      const faceapi = await ensureFaceModels()
      const detection = await faceapi.detectSingleFace(
        videoRef.current,
        new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 })
      ).withFaceLandmarks(true).withFaceDescriptor()
      const window = faceScanWindowRef.current
      if (!window) return
      if (detection) {
        window.sawFace = true
        noFaceToastShownRef.current = false
        const best = matcherRef.current.findBestMatch(detection.descriptor)
        if (best.label === 'unknown') window.sawUnknown = true
        else window.votes[best.label] = (window.votes[best.label] || 0) + 1
      }
      const elapsed = Date.now() - window.startedAt
      const secondsLeft = Math.max(0, Math.ceil((FACE_SCAN_WINDOW_MS - elapsed) / 1000))
      setFaceStatus(window.sawUnknown && !Object.keys(window.votes).length
        ? `${t('Yuz mos kelmadi')} · ${secondsLeft} ${t('soniya qoldi')}`
        : `${t('Yuz 5 soniya tekshirilmoqda')} · ${secondsLeft} ${t('soniya qoldi')}`)
      if (elapsed < FACE_SCAN_WINDOW_MS) return

      const [studentId, confirmations] = Object.entries(window.votes)
        .sort((a, b) => b[1] - a[1])[0] || []
      faceScanWindowRef.current = { startedAt: Date.now(), votes: {}, sawUnknown: false, sawFace: false }
      if (studentId && confirmations >= 2) {
        setFaceStatus(t('Yuz tasdiqlandi. Davomat saqlanmoqda...'))
        await markByFace(studentId)
      } else if (!window.sawFace) {
        setFaceStatus(t('Yuz topilmadi. Qayta tekshiryapman...'))
        if (!noFaceToastShownRef.current) {
          toast.error(t('Yuz topilmadi.'))
          noFaceToastShownRef.current = true
        }
      } else {
        setFaceStatus(t('Yuz mos kelmadi. Qayta tekshiryapman...'))
      }
    } catch {} finally {
      setFaceBusy(false)
    }
  }

  const stopFaceCamera = () => {
    if (scanRef.current) clearInterval(scanRef.current)
    scanRef.current = null
    if (streamRef.current) streamRef.current.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    faceScanWindowRef.current = null
    setFaceOpen(false)
    setFaceStatus(t('Kamera o‘chirilgan'))
  }

  const startFaceCamera = async () => {
    if (!faceAttendanceEnabled) return toast.error(t('Face ID davomat tanlangan tarifda mavjud emas.'))
    if (!students.some((s) => s.profilePhoto)) return toast.error(t('Bu guruhda profil rasmi yuklangan o‘quvchi yo‘q. O‘qituvchi rasm yuklashi kerak.'))
    try {
      setFaceOpen(true)
      setFaceStatus(t('Kamera ochilmoqda...'))
      await ensureFaceModels()
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      faceScanWindowRef.current = null
      setFaceStatus(t(matcherRef.current ? 'Yuz 5 soniya davomida tekshiriladi.' : 'Profil yuzlari tayyorlanmoqda...'))
      scanRef.current = setInterval(scanFace, 400)
    } catch (err) {
      stopFaceCamera()
      toast.error(t(err?.name === 'NotAllowedError' ? 'Kameraga ruxsat berilmadi.' : 'Kamerani ochib bo‘lmadi.'))
    }
  }

  const counts = useMemo(() => {
    const values = Object.values(marks)
    return {
      total: students.length,
      present: values.filter((v) => v === 'present').length,
      late: values.filter((v) => v === 'late').length,
      absent: values.filter((v) => v === 'absent').length,
      excused: values.filter((v) => v === 'excused').length
    }
  }, [marks, students])

  const rate = counts.total ? Math.round(((counts.present + counts.late) / counts.total) * 100) : 0

  const shiftDate = (days) => {
    const d = new Date(`${date}T12:00:00`)
    d.setDate(d.getDate() + days)
    setDate(d.toISOString().slice(0, 10))
  }

  const markAll = (status) => {
    const nextMarks = Object.fromEntries(students.map((student) => [student.id, status]))
    marksRef.current = nextMarks
    setMarks(nextMarks)
    queueAttendanceSave(nextMarks)
  }

  const group = groups.find((g) => g.id === groupId)

  const stopQrCamera = () => {
    if (qrScanRef.current) clearInterval(qrScanRef.current)
    qrScanRef.current = null
    qrStreamRef.current?.getTracks().forEach((track) => track.stop())
    qrStreamRef.current = null
    setQrOpen(false)
  }

  const markQrAttendance = async (value) => {
    if (qrProcessingRef.current) return
    const code = String(value || '').trim()
    if (!code) return toast.error(t('QR kodni skaner qiling yoki kiriting.'))
    qrProcessingRef.current = true
    setQrBusy(true)
    setQrStatus(t('QR kod tekshirilmoqda...'))
    try {
      const result = await api('/company/attendance/qr', { method: 'POST', body: { qrCode: code, groupId, date } })
      toast.success(t('Davomat saqlandi.'))
      setQrStatus(`${result.student.fullName} — ${t('davomat saqlandi.')}`)
      setQrCode('')
      stopQrCamera()
      if (result.group?.id && result.group.id !== groupId) setGroupId(result.group.id)
      else await loadAttendance()
    } catch (err) {
      setQrStatus(err.message || t('QR kod noto‘g‘ri.'))
      toast.error(err.message || t('QR kod noto‘g‘ri.'))
    } finally {
      qrProcessingRef.current = false
      setQrBusy(false)
    }
  }

  const startQrCamera = async () => {
    if (!qrAttendanceEnabled) return toast.error(t('QR davomat ushbu tarifda mavjud emas.'))
    if (!('BarcodeDetector' in window)) {
      setQrStatus(t('Bu brauzer kameradan QR o‘qishni qo‘llamaydi. Skaner qurilmasidan foydalaning.'))
      setQrOpen(false)
      return
    }
    try {
      const detector = new window.BarcodeDetector({ formats: ['qr_code'] })
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      lastQrValueRef.current = ''
      qrStreamRef.current = stream
      setQrOpen(true)
      setQrStatus(t('QR kodni kamera oldida tuting.'))
      if (qrVideoRef.current) {
        qrVideoRef.current.srcObject = stream
        await qrVideoRef.current.play()
      }
      qrScanRef.current = setInterval(async () => {
        if (qrProcessingRef.current || !qrVideoRef.current || qrVideoRef.current.readyState < 2) return
        try {
          const codes = await detector.detect(qrVideoRef.current)
          const value = codes[0]?.rawValue
          if (value && value !== lastQrValueRef.current) {
            lastQrValueRef.current = value
            await markQrAttendance(value)
          }
        } catch {
          setQrStatus(t('QR kodni o‘qib bo‘lmadi. Kamerani to‘g‘rilab ko‘ring.'))
        }
      }, 400)
    } catch (err) {
      setQrStatus(err.message || t('Kamerani ochib bo‘lmadi.'))
      stopQrCamera()
    }
  }

  useEffect(() => () => {
    if (qrScanRef.current) clearInterval(qrScanRef.current)
    qrStreamRef.current?.getTracks().forEach((track) => track.stop())
  }, [])

  return (
    <div>
      <PageHeader
        title={t('Davomat')}
        action={
          <button type="button" onClick={loadAttendance} className="btn-light"><LuRefreshCcw className="h-4 w-4" />{t('Yangilash')}</button>
        }
      />

      <div className="card p-3 sm:p-4">
        <div className="grid gap-3 lg:grid-cols-[1.2fr_.8fr]">
          <div className="min-w-0">
            <span className="label">{t('Guruh')}</span>
            <ButtonSelect
              value={groupId}
              onChange={(event) => setGroupId(event.target.value)}
              options={groups.length ? groups.map((group) => ({ value: group.id, label: `${group.name} · ${group.course}` })) : [{ value: '', label: t('Guruh mavjud emas') }]}
            />
          </div>
          <div className="min-w-0">
            <span className="label">{t('Sana')}</span>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => shiftDate(-1)} className="btn-light shrink-0 px-3"><LuChevronLeft className="h-4 w-4" /></button>
              <div className="min-w-0 flex-1"><DatePicker value={date} onChange={setDate} className="min-w-0" /></div>
              <button type="button" onClick={() => shiftDate(1)} className="btn-light shrink-0 px-3"><LuChevronRight className="h-4 w-4" /></button>
            </div>
          </div>
        </div>
        {group && (
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 pt-3 text-[11px] font-medium text-slate-500">
            <span className="flex items-center gap-1"><LuUsers className="h-3.5 w-3.5" />{group.studentCount} {t('o‘quvchi')}</span>
            <span className="flex items-center gap-1"><LuClock3 className="h-3.5 w-3.5" />{group.time || t('Vaqt kiritilmagan')}</span>
            <span>{group.teacherName}</span>
            <span className="ml-auto">{dateUz(date)}</span>
          </div>
        )}
      </div>

      {qrAttendanceEnabled ? (
        <div className="card mt-4 flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="flex items-center gap-2 text-sm font-bold text-slate-800"><LuQrCode className="h-4 w-4 text-emerald-600" />{t('QR davomat')}</p>
            {qrStatus && <p role="status" className="mt-1 text-[11px] text-slate-500">{qrStatus}</p>}
          </div>
          <div className="flex gap-2">
            <input className="input min-w-0 sm:w-56" value={qrCode} onChange={(event) => setQrCode(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && markQrAttendance(qrCode)} placeholder={t('QR skaner kodini kiriting')} />
            <button type="button" disabled={qrBusy} onClick={() => markQrAttendance(qrCode)} className="btn-primary shrink-0">{qrBusy ? t('Tekshirilmoqda') : t('Belgilash')}</button>
            <button type="button" onClick={qrOpen ? stopQrCamera : startQrCamera} className="btn-light shrink-0"><LuCamera className="h-4 w-4" />{t(qrOpen ? 'Yopish' : 'Kamera')}</button>
          </div>
          {qrOpen && <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/70 p-4"><div className="w-full max-w-sm rounded-3xl bg-white p-4"><div className="mb-3 flex items-center justify-between"><p className="text-sm font-extrabold">{t('QR kodni skaner qiling')}</p><button type="button" onClick={stopQrCamera} className="text-xs font-bold text-red-600">{t('Yopish')}</button></div><video ref={qrVideoRef} muted playsInline className="aspect-video w-full rounded-2xl bg-slate-900 object-cover" /><p className="mt-2 text-xs text-slate-500">{qrStatus}</p></div></div>}
        </div>
      ) : (
        <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-3 text-xs text-slate-500">{t('QR davomat ushbu tarifda mavjud emas.')}</div>
      )}

      {loading ? (
        <PageLoader label={t('Davomat yuklanmoqda...')} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadAttendance} />
      ) : !groups.length ? (
        <div className="mt-4"><EmptyState icon={LuCalendarCheck} title={t('Guruh mavjud emas')} description={t('Avval guruh yarating, keyin davomat belgilang.')} /></div>
      ) : studentEmpty(students) ? (
        <div className="mt-4"><EmptyState icon={LuUsers} title={t('Guruhda o‘quvchi yo‘q')} description={t('O‘quvchilar bo‘limidan faol o‘quvchilarni shu guruhga biriktiring.')} /></div>
      ) : (
        <>
          <div className="card mt-4 grid grid-cols-2 divide-y divide-slate-100 overflow-hidden sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            {[
              { label: t('Keldi'), value: counts.present, tone: 'bg-emerald-500' },
              { label: t('Kechikdi'), value: counts.late, tone: 'bg-amber-500' },
              { label: t('Kelmadi'), value: counts.absent, tone: 'bg-red-500' },
              { label: t('Sababli'), value: counts.excused, tone: 'bg-slate-400' }
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between gap-2 px-4 py-3">
                <span className="flex items-center gap-2 text-xs font-semibold text-slate-600"><span className={`h-2 w-2 rounded-full ${item.tone}`} />{item.label}</span>
                <strong className="text-base text-slate-900">{item.value}</strong>
              </div>
            ))}
          </div>

          <div className="card mt-4 overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-slate-100 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">{t('O‘quvchilar')} <span className="ml-1 text-xs font-medium text-slate-400">{counts.total}</span></h2>
                <p role="status" aria-live="polite" className="mt-0.5 text-[10px] text-slate-500">{saving ? t('Saqlanmoqda...') : updatedAt ? `${t('Saqlangan')}: ${dateUz(updatedAt)}` : t('Avtomatik saqlanadi')}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => markAll('present')} className="btn-light text-[11px]"><LuCheck className="h-3.5 w-3.5" />{t('Hammasi keldi')}</button>
                <button type="button" onClick={() => markAll('absent')} className="btn-light text-[11px]"><LuX className="h-3.5 w-3.5" />{t('Hammasi kelmadi')}</button>
              </div>
            </div>
            <div className="hidden grid-cols-[minmax(0,1fr)_auto] items-center border-b border-slate-100 bg-slate-50/70 px-4 py-2 text-[10px] font-bold text-slate-500 sm:grid">
              <span>{t('O‘quvchi')}</span>
              <span>{t('Davomat holati')}</span>
            </div>
            <div className="divide-y divide-slate-100">
              {students.map((student) => (
                <div key={student.id} className="flex flex-col gap-2.5 px-3 py-3 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4 sm:px-4">
                  <div className="flex items-center gap-3">
                    <ProfileAvatar photo={student.profilePhoto} name={student.fullName} className="h-9 w-9" fallbackClassName="bg-emerald-100 text-emerald-700" />
                    <div>
                      <p className="text-xs font-bold text-slate-800">{student.fullName}</p>
                      <p className="mt-0.5 text-[10px] text-slate-500">{student.phone}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 sm:justify-end">
                    {ATTENDANCE_STATUSES.map((status) => {
                      const active = (marks[student.id] || 'present') === status.value
                      const StatusIcon = {
                        present: LuCheck,
                        absent: LuX,
                        late: LuClock3,
                        excused: LuShieldCheck
                      }[status.value] || LuCheck
                      const activeTone = {
                        present: 'border-emerald-200 bg-emerald-50 text-emerald-700',
                        absent: 'border-red-200 bg-red-50 text-red-700',
                        late: 'border-amber-200 bg-amber-50 text-amber-700',
                        excused: 'border-slate-200 bg-slate-100 text-slate-700'
                      }[status.value]
                      return (
                        <button
                          key={status.value}
                          type="button"
                          onClick={() => changeMark(student.id, status.value)}
                          aria-label={`${student.fullName}: ${t(status.label)}`}
                          aria-pressed={active}
                          title={t(status.label)}
                          className={`attendance-status-button inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-2.5 text-[10px] font-semibold transition ${active ? `${activeTone} is-active` : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'}`}
                        >
                          <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t(status.label)}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/50 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="relative grid h-12 w-12 place-items-center rounded-full" style={{ background: `conic-gradient(#0b9f74 ${rate * 3.6}deg, #e2e8f0 0deg)` }}>
                  <div className="grid h-9 w-9 place-items-center rounded-full bg-white text-[10px] font-extrabold text-slate-900">{rate}%</div>
                </div>
                <p className="text-xs font-bold text-slate-700">{t('Davomat')}</p>
              </div>
            </div>
          </div>

          {faceAttendanceEnabled ? (
            <div className="fixed bottom-4 right-0 z-40 flex items-end">
              {facePanelHidden && (
                <button
                  ref={faceButtonRef}
                  type="button"
                  onPointerDown={startFaceButtonDrag}
                  onClick={toggleFacePanel}
                  style={faceButtonPosition ? { left: `${faceButtonPosition.x}px`, top: `${faceButtonPosition.y}px`, right: 'auto', bottom: 'auto' } : undefined}
                  className="fixed bottom-44 right-4 z-40 flex touch-none cursor-grab items-center gap-2 rounded-full border border-blue-200/70 bg-white/95 px-4 py-3 text-[10px] font-extrabold text-slate-700 shadow-[0_12px_35px_rgba(15,23,42,0.18)] backdrop-blur-xl transition hover:-translate-y-0.5 hover:border-electric/40 hover:text-electric active:cursor-grabbing md:bottom-28"
                  title={t('Ko‘rsatish')}
                  aria-label={t('Ko‘rsatish')}
                >
                  <LuChevronLeft className="h-4 w-4 text-electric" />
                  <LuCamera className="h-4 w-4 text-electric" />
                  <span>{t('Face ID davomat')}</span>
                </button>
              )}
              <div style={{ display: facePanelHidden ? 'none' : 'block' }} className="mr-4 w-[280px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
                  <p className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800"><LuScanFace className="h-4 w-4 text-electric" />{t('Face ID davomat')}</p>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={faceOpen ? stopFaceCamera : startFaceCamera} className={`rounded-lg px-2 py-1.5 text-[10px] font-bold ${faceOpen ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-electric'}`}>{t(faceOpen ? 'Yopish' : 'Kamerani yoqish')}</button>
                    <button type="button" onClick={() => setFacePanelHidden(true)} className="grid h-7 w-7 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50" title={t('Yashirish')} aria-label={t('Yashirish')}><LuChevronRight className="h-4 w-4" /></button>
                  </div>
                </div>
                <div className="p-3">
                  <div className="relative overflow-hidden rounded-xl bg-slate-900" style={{ aspectRatio: '4 / 3' }}>
                    <video ref={videoRef} muted playsInline className={`h-full w-full object-cover ${faceOpen ? 'opacity-100' : 'opacity-0'}`} />
                    {!faceOpen && <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-300"><LuCamera className="h-8 w-8" /><span className="text-[10px] font-semibold">{t('Kamera o‘chirilgan')}</span></div>}
                  </div>
                  <p className="mt-2 text-[10px] font-semibold text-slate-600">{faceStatus}</p>
                  {lastMatch && <p className="mt-1 text-[10px] font-bold text-emerald-600">{lastMatch}</p>}
                  <p className="mt-2 flex items-start gap-1 text-[10px] text-slate-400"><LuCircleAlert className="mt-0.5 h-3 w-3 shrink-0" />{t('O‘qituvchi profilga yuklagan rasm bilan yuz mos kelsa, davomat avtomatik belgilanadi.')}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="fixed bottom-4 right-0 z-40 flex items-end">
              {facePanelHidden ? (
                <button
                  ref={faceButtonRef}
                  type="button"
                  onPointerDown={startFaceButtonDrag}
                  onClick={toggleFacePanel}
                  style={faceButtonPosition ? { left: `${faceButtonPosition.x}px`, top: `${faceButtonPosition.y}px`, right: 'auto', bottom: 'auto' } : undefined}
                  className="fixed bottom-44 right-4 z-40 flex touch-none cursor-grab items-center gap-2 rounded-full border border-blue-200/70 bg-white/95 px-4 py-3 text-[10px] font-extrabold text-slate-700 shadow-[0_12px_35px_rgba(15,23,42,0.18)] backdrop-blur-xl transition hover:-translate-y-0.5 hover:border-electric/40 hover:text-electric active:cursor-grabbing md:bottom-28"
                  title={t('Ko‘rsatish')}
                  aria-label={t('Ko‘rsatish')}
                >
                  <LuChevronLeft className="h-4 w-4 text-electric" />
                  <LuScanFace className="h-4 w-4 text-electric" />
                  <span>{t('Face ID davomat')}</span>
                </button>
              ) : (
                <div className="mr-4 w-[280px] rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl">
                  <div className="flex items-start justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800"><LuScanFace className="h-4 w-4 text-slate-400" />{t('Face ID davomat')}</p>
                    <button type="button" onClick={() => setFacePanelHidden(true)} className="grid h-7 w-7 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50" title={t('Yashirish')} aria-label={t('Yashirish')}><LuChevronRight className="h-4 w-4" /></button>
                  </div>
                  <p className="mt-2 text-[10px] leading-5 text-slate-500">{t('Bu imkoniyat joriy tarifga kiritilmagan.')}</p>
                  <Link to="/tolov" className="mt-3 inline-flex text-[10px] font-bold text-electric hover:underline">{t('Tarifni ko‘rish')}</Link>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function studentEmpty(students) {
  return Array.isArray(students) && students.length === 0
}
