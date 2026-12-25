import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useLanguage } from '../lib/language.jsx'
import { initials } from '../lib/format.js'
import { api } from '../lib/api.js'
import { useLiveRoom } from '../lib/useLiveRoom.js'
import { useActiveSpeaker } from '../lib/useActiveSpeaker.js'
import {
  LuVideo, LuVideoOff, LuMic, LuMicOff, LuScreenShare, LuMonitorUp, LuPhoneOff,
  LuCopy, LuCheck, LuRefreshCcw, LuUsers, LuCircleAlert, LuChevronDown,
  LuMaximize2, LuX, LuLoader, LuWifi, LuWifiOff, LuLink, LuAudioLines, LuUserCheck, LuUserX,
  LuImage, LuBlend
} from 'react-icons/lu'

const LIVE_BACKGROUNDS = [
  { id: 'bg-1', src: '/live-backgrounds/bg-1.svg', label: 'Moviy nur' },
  { id: 'bg-2', src: '/live-backgrounds/bg-2.svg', label: 'Quyosh botishi' },
  { id: 'bg-3', src: '/live-backgrounds/bg-3.svg', label: 'Kutubxona' },
  { id: 'bg-4', src: '/live-backgrounds/bg-4.svg', label: 'To‘lqinlar' },
  { id: 'bg-5', src: '/live-backgrounds/bg-5.svg', label: 'Koinot' },
  { id: 'bg-6', src: '/live-backgrounds/bg-6.svg', label: 'Iliq chiroqlar' }
]

const BACKGROUND_KEY = 'edunur-live-background'

function readBackground() {
  try {
    const value = window.localStorage.getItem(BACKGROUND_KEY) || ''
    return value === 'blur' || LIVE_BACKGROUNDS.some((entry) => entry.id === value) ? value : ''
  } catch {
    return ''
  }
}

function randomCode() {
  const block = () => Math.random().toString(36).slice(2, 6).toUpperCase()
  return `EDU-${block()}-${block()}`
}

function studentUrl(code) {
  const match = window.location.pathname.match(/^\/(uz|ru|en)(?=\/|$)/)
  const locale = match ? match[0] : ''
  return `${window.location.origin}${locale}/jonli/${encodeURIComponent(code)}`
}

function VideoStream({ stream, className = '', mirror = false }) {
  const ref = useRef(null)
  useEffect(() => {
    const element = ref.current
    if (!element) return undefined
    element.srcObject = stream || null
    const play = () => element.play?.().catch(() => {})
    play()
    return () => { element.srcObject = null }
  }, [stream])
  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted
      className={className}
      style={mirror ? { transform: 'scaleX(-1)' } : undefined}
    />
  )
}

function StageBackdrop({ stream, mode }) {
  if (!mode) return null
  if (mode === 'blur') {
    return (
      <>
        {stream ? (
          <VideoStream stream={stream} className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-40 blur-2xl" />
        ) : (
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,#1e3a8a,transparent_55%),radial-gradient(circle_at_80%_80%,#0e7490,transparent_50%),#070d17]" />
        )}
        <div className="pointer-events-none absolute inset-0 bg-[#050914]/45" />
      </>
    )
  }
  const preset = LIVE_BACKGROUNDS.find((entry) => entry.id === mode)
  if (!preset) return null
  return <img src={preset.src} alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover" />
}

function RemoteAudio({ stream }) {
  const ref = useRef(null)
  useEffect(() => {
    const element = ref.current
    if (!element || !stream) return undefined
    element.srcObject = stream
    const tryPlay = () => {
      element.play?.().catch(() => {
        const resume = () => {
          element.play?.().catch(() => {})
          document.removeEventListener('click', resume)
        }
        document.addEventListener('click', resume, { once: true })
      })
    }
    tryPlay()
    return () => { element.srcObject = null }
  }, [stream])
  return <audio ref={ref} autoPlay />
}

function Avatar({ name, role, size = 'h-12 w-12' }) {
  const teacher = role === 'teacher'
  return (
    <div className={`grid shrink-0 place-items-center rounded-full text-sm font-extrabold text-white ${size} ${teacher ? 'bg-gradient-to-br from-amber-400 to-orange-500' : 'bg-gradient-to-br from-electric to-sky'}`}>
      {initials(name || '?')}
    </div>
  )
}

function GroupPicker({ groups = [], value, onChange, t }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="live-picker-trigger inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-[11px] font-bold text-white transition hover:bg-white/15"
      >
        <LuUsers className="h-3.5 w-3.5" />
        <span className="max-w-[140px] truncate">{value || t('Guruh tanlash')}</span>
        <LuChevronDown className={`h-3.5 w-3.5 shrink-0 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <>
          <button type="button" aria-label={t('Yopish')} className="fixed inset-0 z-[150] cursor-default" onClick={() => setOpen(false)} />
          <div role="listbox" className="absolute right-0 top-full z-[151] mt-1 max-h-56 w-56 overflow-y-auto rounded-2xl border border-white/10 bg-[#33136e] p-1.5 shadow-2xl">
            <button type="button" role="option" aria-selected={!value} onClick={() => { onChange(''); setOpen(false) }} className={`block w-full rounded-lg px-3 py-2 text-left text-[11px] font-semibold transition ${!value ? 'bg-sky-500/20 text-sky-200' : 'text-white/70 hover:bg-white/10'}`}>{t('Guruhsiz')}</button>
            {groups.map((group) => (
              <button key={group.id} type="button" role="option" aria-selected={value === group.name} onClick={() => { onChange(group.name); setOpen(false) }} className={`block w-full rounded-lg px-3 py-2 text-left text-[11px] font-semibold transition ${value === group.name ? 'bg-sky-500/20 text-sky-200' : 'text-white/70 hover:bg-white/10'}`}>
                {group.name}
              </button>
            ))}
            {!groups.length && <p className="px-3 py-2 text-[11px] text-white/40">{t('Guruhlar mavjud emas.')}</p>}
          </div>
        </>
      )}
    </div>
  )
}

function BackgroundPicker({ value, onChange, t }) {
  const [open, setOpen] = useState(false)
  const preset = LIVE_BACKGROUNDS.find((entry) => entry.id === value)
  const label = value === 'blur' ? t('Xira fon') : preset ? t(preset.label) : t('Fon')
  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="live-picker-trigger inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-[11px] font-bold text-white transition hover:bg-white/15"
      >
        {value === 'blur' ? <LuBlend className="h-3.5 w-3.5" /> : <LuImage className="h-3.5 w-3.5" />}
        <span className="max-w-[110px] truncate">{label}</span>
        <LuChevronDown className={`h-3.5 w-3.5 shrink-0 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <>
          <button type="button" aria-label={t('Yopish')} className="fixed inset-0 z-[150] cursor-default" onClick={() => setOpen(false)} />
          <div role="dialog" className="absolute right-0 top-full z-[151] mt-1 w-64 rounded-2xl border border-white/10 bg-[#33136e] p-2.5 shadow-2xl">
            <p className="px-1 pb-2 text-[10px] font-extrabold uppercase tracking-wide text-white/40">{t('Orqa fon')}</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => { onChange(''); setOpen(false) }} className={`rounded-lg border p-2 text-left text-[11px] font-bold transition ${!value ? 'border-sky-400/60 bg-sky-500/20 text-sky-100' : 'border-white/10 bg-white/5 text-white/70 hover:bg-white/10'}`}>{t('Oddiy')}</button>
              <button type="button" onClick={() => { onChange('blur'); setOpen(false) }} className={`flex items-center gap-1.5 rounded-lg border p-2 text-left text-[11px] font-bold transition ${value === 'blur' ? 'border-sky-400/60 bg-sky-500/20 text-sky-100' : 'border-white/10 bg-white/5 text-white/70 hover:bg-white/10'}`}><LuBlend className="h-3.5 w-3.5" />{t('Xira')}</button>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {LIVE_BACKGROUNDS.map((item) => (
                <button key={item.id} type="button" onClick={() => { onChange(item.id); setOpen(false) }} className={`group relative overflow-hidden rounded-lg border transition ${value === item.id ? 'border-sky-400 ring-2 ring-sky-400/40' : 'border-white/10 hover:border-white/30'}`}>
                  <img src={item.src} alt="" className="h-16 w-full object-cover" />
                  <span className="absolute inset-x-0 bottom-0 truncate bg-black/55 px-1.5 py-1 text-left text-[9px] font-bold text-white">{t(item.label)}</span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function WaitingList({ students, onApprove, onReject, t }) {
  if (!students?.length) return null
  return (
    <div className="live-waiting-list rounded-2xl border border-amber-300/25 bg-amber-400/10 p-3">
      <p className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-200"><LuUsers className="h-3.5 w-3.5" />{t('Kutish xonasi')} · {students.length}</p>
      <div className="mt-2 space-y-1.5">
        {students.map((student) => (
          <div key={student.id} className="live-waiting-row flex items-center gap-2 rounded-xl bg-black/20 px-2 py-1.5">
            <Avatar name={student.name} role="student" size="h-7 w-7 text-[10px]" />
            <span className="min-w-0 flex-1 truncate text-[11px] font-bold text-white">{student.name}</span>
            <button type="button" onClick={() => onApprove(student.id)} title={t('Kiritish')} aria-label={t('Kiritish')} className="live-waiting-approve grid h-11 w-11 place-items-center rounded-xl bg-emerald-500 text-white transition hover:bg-emerald-600"><LuUserCheck className="h-4 w-4" /></button>
            <button type="button" onClick={() => onReject(student.id)} title={t('Rad qilish')} aria-label={t('Rad qilish')} className="live-waiting-reject grid h-11 w-11 place-items-center rounded-xl bg-white/10 text-white/70 transition hover:bg-red-500 hover:text-white"><LuUserX className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
    </div>
  )
}

function ParticipantTile({ name, role, stream, cameraOn, screenOn, isSelf, onClick, t, badge, speaking }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={`live-participant-tile group relative overflow-hidden rounded-2xl border border-white/10 bg-[#271052] text-left transition ${speaking ? 'live-speaker-border' : ''} ${onClick ? 'cursor-pointer hover:border-sky-400/50' : 'cursor-default'}`}
      style={{ aspectRatio: '16 / 10' }}
    >
      {stream ? (
        <VideoStream stream={stream} className="h-full w-full object-cover" mirror={isSelf && cameraOn && !screenOn} />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-[#3b1a72] to-[#271052]">
          <Avatar name={name} role={role} />
        </div>
      )}
      <div className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-gradient-to-t from-black/80 to-transparent px-2 pb-1.5 pt-4">
        <span className="min-w-0 flex-1 truncate text-[10px] font-bold text-white">{isSelf ? `${name} (Siz)` : name}</span>
        {role === 'teacher' && <span className="rounded bg-amber-400/90 px-1 py-0.5 text-[8px] font-extrabold text-amber-950">{t('Ustoz')}</span>}
        {badge && <span className="rounded bg-sky-500 px-1 py-0.5 text-[8px] font-extrabold text-white">{badge}</span>}
        {speaking && <span className="flex items-center gap-0.5 rounded bg-emerald-400 px-1 py-0.5 text-[8px] font-extrabold text-emerald-950"><LuAudioLines className="h-2.5 w-2.5" />{t('Gapirayapti')}</span>}
        {!cameraOn && <LuVideoOff className="h-3 w-3 shrink-0 text-white/60" />}
      </div>
      {screenOn && <span className="absolute left-1.5 top-1.5 rounded bg-sky-500 px-1.5 py-0.5 text-[8px] font-extrabold text-white">{t('Ekran')}</span>}
      {onClick && <span className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-lg bg-black/50 text-white opacity-0 transition group-hover:opacity-100"><LuMaximize2 className="h-3 w-3" /></span>}
    </button>
  )
}

export default function LiveLessonRoom({
  companyName = '',
  teacherName = '',
  groups = [],
  isHost = true,
  roomCode = '',
  displayName = '',
  onLeave
}) {
  const { t } = useLanguage()
  const storageKey = useMemo(() => `edunur-live-room:${companyName || 'markaz'}`, [companyName])
  const [code, setCode] = useState(() => {
    if (!isHost && roomCode) return roomCode
    try {
      return window.localStorage.getItem(storageKey) || randomCode()
    } catch {
      return randomCode()
    }
  })
  const [groupName, setGroupName] = useState('')
  const [active, setActive] = useState(!isHost)
  const [background, setBackground] = useState(readBackground)

  useEffect(() => {
    try {
      if (background) window.localStorage.setItem(BACKGROUND_KEY, background)
      else window.localStorage.removeItem(BACKGROUND_KEY)
    } catch {
      /* storage mavjud bo‘lmasa fon faqat shu sessiyada ishlaydi. */
    }
  }, [background])
  const [focus, setFocus] = useState(null)
  const [copied, setCopied] = useState(false)
  const selfName = displayName || teacherName || 'Mehmon'

  useEffect(() => {
    if (!isHost && roomCode) setCode(roomCode)
  }, [isHost, roomCode])

  useEffect(() => {
    if (!isHost) return
    try { window.localStorage.setItem(storageKey, code) } catch { /* ignore */ }
  }, [code, isHost, storageKey])

  const {
    status, error, participants, selfId, approved, waitingStudents, approveParticipant, rejectParticipant,
    cameraOn, micOn, screenOn, localCamera, localMic, localScreen,
    startCamera, stopCamera, startMic, toggleMic, startScreen, stopScreen,
    leave, reconnect
  } = useLiveRoom({
    roomCode: code,
    displayName: selfName,
    role: isHost ? 'teacher' : 'student',
    enabled: active && Boolean(code)
  })

  const speakingId = useActiveSpeaker({
    selfId,
    selfStream: micOn ? localMic : null,
    participants,
    enabled: active && approved
  })

  const remoteScreens = participants.filter((peer) => peer.screenOn && peer.screenStream)
  const remoteCameras = participants.filter((peer) => peer.cameraOn && peer.cameraStream)
  const teacherPeer = remoteCameras.find((peer) => peer.role === 'teacher')

  const main = useMemo(() => {
    if (localScreen) return { key: 'self-screen', stream: localScreen, name: selfName, self: true, screen: true, camera: false, speaking: speakingId === (selfId || 'self') }
    if (remoteScreens[0]) {
      const peer = remoteScreens[0]
      return { key: `${peer.id}:screen`, stream: peer.screenStream, name: peer.name, self: false, screen: true, camera: false, speaking: speakingId === peer.id }
    }
    if (!isHost) {
      if (teacherPeer) return { key: `${teacherPeer.id}:camera`, stream: teacherPeer.cameraStream, name: teacherPeer.name, self: false, screen: false, camera: true, speaking: speakingId === teacherPeer.id }
      if (remoteCameras[0]) {
        const peer = remoteCameras[0]
        return { key: `${peer.id}:camera`, stream: peer.cameraStream, name: peer.name, self: false, screen: false, camera: true, speaking: speakingId === peer.id }
      }
    }
    if (localCamera) return { key: 'self-camera', stream: localCamera, name: selfName, self: true, screen: false, camera: true, speaking: speakingId === (selfId || 'self') }
    if (remoteCameras[0]) {
      const peer = remoteCameras[0]
      return { key: `${peer.id}:camera`, stream: peer.cameraStream, name: peer.name, self: false, screen: false, camera: true, speaking: speakingId === peer.id }
    }
    return null
  }, [isHost, localCamera, localScreen, remoteCameras, remoteScreens, selfId, selfName, speakingId, teacherPeer])

  const focusData = useMemo(() => {
    if (!focus) return null
    if (focus === 'self-screen') return localScreen ? { stream: localScreen, label: `${selfName} — ${t('Ekran')}` } : null
    if (focus === 'self-camera') return localCamera ? { stream: localCamera, label: `${selfName} (Siz)` } : null
    const [id, kind] = focus.split(':')
    const peer = participants.find((entry) => entry.id === id)
    if (!peer) return null
    const stream = kind === 'screen' ? peer.screenStream : peer.cameraStream
    return stream ? { stream, label: `${peer.name}${kind === 'screen' ? ` — ${t('Ekran')}` : ''}` } : null
  }, [focus, localCamera, localScreen, participants, selfName, t])

  useEffect(() => {
    if (focus && !focusData) setFocus(null)
  }, [focus, focusData])

  const selfPreview = localCamera || localScreen
  const selfFocus = localCamera ? 'self-camera' : localScreen ? 'self-screen' : null

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(studentUrl(code))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error(t('Havolani nusxalab bo‘lmadi.'))
    }
  }

  const handleStart = async () => {
    setActive(true)
    if (!cameraOn) void startCamera()
    if (!micOn) void startMic()
    if (isHost && groupName) {
      const group = groups.find((entry) => entry.name === groupName)
      void api('/company/live-lesson/notify', {
        method: 'POST',
        body: { groupId: group?.id || '', groupName, roomCode: code, link: studentUrl(code) }
      }).then((data) => toast.success(data.message)).catch(() => toast.error(t('O‘quvchilarga xabar yuborilmadi.')))
    }
  }

  const handleLeave = () => {
    leave()
    setFocus(null)
    setActive(false)
    if (!isHost && onLeave) onLeave()
  }

  const handleNewRoom = () => {
    leave()
    setFocus(null)
    setActive(false)
    setGroupName('')
    setCode(randomCode())
  }

  const statusLabel = status === 'connecting'
    ? t('Ulanmoqda...')
    : status === 'closed' || status === 'error'
      ? t('Ulanish uzildi')
      : t('Jonli efirdasiz')

  if (active && !isHost && !approved) {
    return (
      <div className="live-room fixed inset-0 z-[120] grid place-items-center bg-[#070d17] p-5 text-center text-white">
        <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#0b1324] p-6 shadow-2xl">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-amber-400/15 text-amber-300"><LuLoader className="h-7 w-7 animate-spin" /></span>
          <h2 className="mt-4 text-lg font-extrabold">{t('Ustoz tasdiqlashini kuting')}</h2>
          <p className="mt-2 text-[12px] leading-5 text-white/45">{t('Darsga faqat o‘qituvchi sizni kiritgandan keyin qo‘shilasiz.')}</p>
          {error && <p className="mt-3 rounded-xl border border-amber-300/20 bg-amber-400/10 p-3 text-[11px] text-amber-200">{error}</p>}
          <button type="button" onClick={handleLeave} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-[11px] font-bold text-white hover:bg-white/15"><LuPhoneOff className="h-4 w-4" />{t('Chiqish')}</button>
        </div>
      </div>
    )
  }

  if (!active) {
    return (
      <div className="live-setup-shell mt-5 overflow-hidden rounded-[28px] border border-slate-200 bg-[#0b1324] shadow-xl">
        <div className="live-setup-header flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <span className="relative grid h-10 w-10 place-items-center rounded-xl bg-red-500/15 text-red-300">
              <LuVideo className="h-5 w-5" />
              <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 animate-pulse rounded-full bg-red-500 ring-2 ring-[#0b1324]" />
            </span>
            <div>
              <p className="live-setup-title text-sm font-extrabold text-white">{t('Jonli efir xonasi')}</p>
              <p className="live-setup-subtitle text-[11px] font-semibold text-white/40">{companyName || t('Onlayn dars')}{groupName ? ` · ${groupName}` : ''}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="live-room-code rounded-xl border border-white/10 bg-white/5 px-3 py-2 font-mono text-xs font-bold tracking-widest text-sky">{code}</span>
            {isHost && <GroupPicker groups={groups} value={groupName} onChange={setGroupName} t={t} />}
            <BackgroundPicker value={background} onChange={setBackground} t={t} />
            <button type="button" onClick={copyLink} className="live-setup-action inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-[11px] font-bold text-white transition hover:bg-white/15">
              {copied ? <LuCheck className="h-3.5 w-3.5 text-emerald-300" /> : <LuCopy className="h-3.5 w-3.5" />}{copied ? t('Nusxalandi') : t('Havola')}
            </button>
          </div>
        </div>
        <div className="grid gap-0 lg:grid-cols-[1.5fr_.9fr]">
          <div className="live-preview-stage relative flex min-h-[320px] flex-col items-center justify-center overflow-hidden bg-[#070d1a] p-4">
            <StageBackdrop stream={selfPreview} mode={background} />
            {selfPreview ? (
              <VideoStream stream={selfPreview} className="relative z-10 h-[300px] w-full rounded-2xl bg-black object-cover sm:h-[380px]" mirror={Boolean(localCamera)} />
            ) : (
              <div className="relative z-10 flex flex-col items-center justify-center gap-3 text-center">
                <span className="grid h-16 w-16 place-items-center rounded-full bg-white/5 text-white/30"><LuVideoOff className="h-7 w-7" /></span>
                <div>
                  <p className="text-sm font-extrabold text-white/70">{t('Kamera hali yoqilmagan')}</p>
                  <p className="mt-1 text-[11px] leading-5 text-white/35">{t('Darsni boshlashdan oldin kamerani yoqing yoki ekranni ulashing.')}</p>
                </div>
              </div>
            )}
            <div className="live-control-dock absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-white/10 bg-[#0b1324]/90 p-2 backdrop-blur">
              <button type="button" onClick={cameraOn ? stopCamera : startCamera} title={t(cameraOn ? 'Kamerani o‘chirish' : 'Kamerani yoqish')} aria-label={t(cameraOn ? 'Kamerani o‘chirish' : 'Kamerani yoqish')} className={`grid h-11 w-11 place-items-center rounded-full transition ${cameraOn ? 'bg-white/15 text-white hover:bg-white/20' : 'bg-red-500 text-white hover:bg-red-600'}`}>
                {cameraOn ? <LuVideo className="h-5 w-5" /> : <LuVideoOff className="h-5 w-5" />}
              </button>
              <button type="button" onClick={toggleMic} title={t(micOn ? 'Mikrofonni o‘chirish' : 'Mikrofonni yoqish')} aria-label={t(micOn ? 'Mikrofonni o‘chirish' : 'Mikrofonni yoqish')} className={`grid h-11 w-11 place-items-center rounded-full transition ${micOn ? 'bg-white/15 text-white hover:bg-white/20' : 'bg-red-500 text-white hover:bg-red-600'}`}>
                {micOn ? <LuMic className="h-5 w-5" /> : <LuMicOff className="h-5 w-5" />}
              </button>
              <button type="button" onClick={screenOn ? stopScreen : startScreen} title={t(screenOn ? 'Ekran ulashishni to‘xtatish' : 'Ekranni ulashish')} aria-label={t(screenOn ? 'Ekran ulashishni to‘xtatish' : 'Ekranni ulashish')} className={`grid h-11 w-11 place-items-center rounded-full transition ${screenOn ? 'bg-sky-500 text-white hover:bg-sky-600' : 'bg-white/15 text-white hover:bg-white/20'}`}>
                {screenOn ? <LuMonitorUp className="h-5 w-5" /> : <LuScreenShare className="h-5 w-5" />}
              </button>
              <button type="button" onClick={handleStart} className="live-start-button ml-1 inline-flex h-11 items-center gap-2 rounded-full bg-emerald-500 px-5 text-xs font-extrabold text-white transition hover:bg-emerald-600">
                <LuVideo className="h-4 w-4" /><span className="max-[400px]:hidden">{t('Efirni boshlash')}</span>
              </button>
            </div>
          </div>
          <div className="live-setup-sidebar border-t border-white/10 p-4 sm:p-5 lg:border-l lg:border-t-0">
            <h3 className="live-setup-title text-sm font-extrabold text-white">{t('Dars sozlamalari')}</h3>
            <p className="live-setup-subtitle mt-1 text-[11px] leading-5 text-white/40">{t('O‘quvchilar havolani ochib, ustoz tasdiqlagandan keyin darsga qo‘shiladi.')}</p>
            <div className="mt-3">
              <WaitingList students={waitingStudents} onApprove={approveParticipant} onReject={rejectParticipant} t={t} />
            </div>
            {error && <p className="mt-3 flex items-start gap-2 rounded-xl border border-amber-300/20 bg-amber-400/10 p-3 text-[11px] leading-5 text-amber-200"><LuCircleAlert className="mt-0.5 h-4 w-4 shrink-0" />{error}</p>}
            <div className="live-setup-link-card mt-4 rounded-2xl border border-dashed border-white/15 p-3">
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-white/30"><LuLink className="h-3 w-3" />{t('O‘quvchi havolasi')}</p>
              <p className="mt-1 break-all text-[10px] font-semibold text-sky">{studentUrl(code)}</p>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={copyLink} className="live-setup-action inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/10 px-2 py-2 text-[10px] font-bold text-white hover:bg-white/15"><LuCopy className="h-3 w-3" />{t('Nusxalash')}</button>
                <button type="button" onClick={handleNewRoom} className="live-setup-action inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-white/10 px-2 py-2 text-[10px] font-bold text-white hover:bg-white/15"><LuRefreshCcw className="h-3 w-3" />{t('Yangi xona')}</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="live-room fixed inset-0 z-[120] flex flex-col bg-[#1a0b3d] text-white">
      <header className="live-room-header flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-2 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-red-500/15 text-red-300">
            <LuVideo className="h-4 w-4" />
            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 animate-pulse rounded-full bg-red-500 ring-2 ring-[#0b1324]" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-extrabold sm:text-sm">{t('Jonli efir')}{groupName ? ` · ${groupName}` : ''}</p>
            <p className="flex items-center gap-1 text-[10px] font-semibold text-white/40">
              {status === 'connected' ? <LuWifi className="h-3 w-3 text-emerald-400" /> : <LuWifiOff className="h-3 w-3 text-amber-400" />}
              {statusLabel}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="live-room-code hidden rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 font-mono text-[11px] font-bold tracking-widest text-sky sm:inline">{code}</span>
          {isHost && <GroupPicker groups={groups} value={groupName} onChange={setGroupName} t={t} />}
          <BackgroundPicker value={background} onChange={setBackground} t={t} />
          <button type="button" onClick={copyLink} className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-[10px] font-bold text-white transition hover:bg-white/15">
            {copied ? <LuCheck className="h-3.5 w-3.5 text-emerald-300" /> : <LuCopy className="h-3.5 w-3.5" />}<span className="hidden sm:inline">{copied ? t('Nusxalandi') : t('Havola')}</span>
          </button>
          {isHost && <button type="button" onClick={handleNewRoom} title={t('Yangi xona')} aria-label={t('Yangi xona')} className="grid h-11 w-11 place-items-center rounded-xl bg-white/10 text-white transition hover:bg-white/15"><LuRefreshCcw className="h-4 w-4" /></button>}
          <button type="button" onClick={handleLeave} className="inline-flex items-center gap-1.5 rounded-lg bg-red-500 px-2.5 py-1.5 text-[10px] font-extrabold text-white transition hover:bg-red-600"><LuPhoneOff className="h-3.5 w-3.5" />{t('Chiqish')}</button>
        </div>
      </header>

      {(error || status === 'closed' || status === 'error') && (
        <div className="live-room-alert flex flex-wrap items-center justify-between gap-2 border-b border-amber-300/20 bg-amber-400/10 px-3 py-1.5 text-[11px] font-semibold text-amber-200 sm:px-4">
          <span className="flex items-center gap-1.5"><LuCircleAlert className="h-3.5 w-3.5" />{error || t('Ulanish uzildi. Qayta ulanishingiz mumkin.')}</span>
          <button type="button" onClick={reconnect} className="inline-flex items-center gap-1 rounded-md bg-amber-400/20 px-2 py-1 text-[10px] font-bold text-amber-100 hover:bg-amber-400/30"><LuLoader className="h-3 w-3" />{t('Qayta ulanish')}</button>
        </div>
      )}

      {participants.map((peer) => {
        const stream = peer.micStream || (peer.cameraStream?.getAudioTracks?.().length ? peer.cameraStream : null)
        return stream ? <RemoteAudio key={peer.id} stream={stream} /> : null
      })}

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <section className="live-main-stage relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-black/60 p-2 sm:p-3">
          {main ? (
            <div className={`relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl border border-transparent bg-black ${main.speaking ? 'live-speaker-border' : ''}`}>
              <StageBackdrop stream={main.stream} mode={background} />
              <VideoStream stream={main.stream} className="relative h-full w-full object-contain" mirror={main.self && main.camera} />
              <div className={`pointer-events-none absolute left-3 top-3 z-20 flex items-center gap-1.5 rounded-lg bg-black/55 px-2.5 py-1.5 backdrop-blur ${main.speaking ? 'ring-2 ring-emerald-400/80 shadow-[0_0_20px_rgba(52,211,153,0.45)]' : ''}`}>
                {main.screen ? <LuScreenShare className="h-3.5 w-3.5 text-sky-300" /> : <LuVideo className="h-3.5 w-3.5 text-emerald-300" />}
                <span className="text-[11px] font-bold text-white">{main.self ? `${main.name} (Siz)` : main.name}</span>
                {main.screen && <span className="rounded bg-sky-500 px-1 py-0.5 text-[8px] font-extrabold">{t('Ekran')}</span>}
                {main.speaking && <span className="flex items-center gap-0.5 rounded bg-emerald-400 px-1 py-0.5 text-[8px] font-extrabold text-emerald-950"><LuAudioLines className="h-2.5 w-2.5" />{t('Gapirayapti')}</span>}
              </div>
              <button type="button" onClick={() => setFocus(main.key)} className="absolute right-3 top-3 z-20 grid h-7 w-7 place-items-center rounded-lg bg-black/50 text-white/80 transition hover:bg-black/70 hover:text-white"><LuMaximize2 className="h-3.5 w-3.5" /></button>
            </div>
          ) : (
            <div className="relative z-10 flex flex-col items-center justify-center gap-3 text-center">
              <span className="grid h-16 w-16 place-items-center rounded-full bg-white/5 text-white/30"><LuVideoOff className="h-7 w-7" /></span>
              <div>
                <p className="text-sm font-extrabold text-white/70">{t('Hozircha hech kim kamerani yoqmadi')}</p>
                <p className="mt-1 text-[11px] text-white/35">{t('Kamera yoki ekran ulashilganda shu yerda ko‘rinadi.')}</p>
              </div>
            </div>
          )}

          <div className="live-control-dock absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-white/10 bg-[#0b1324]/90 p-2 backdrop-blur">
            <button type="button" onClick={cameraOn ? stopCamera : startCamera} title={t(cameraOn ? 'Kamerani o‘chirish' : 'Kamerani yoqish')} aria-label={t(cameraOn ? 'Kamerani o‘chirish' : 'Kamerani yoqish')} className={`grid h-10 w-10 place-items-center rounded-full transition sm:h-11 sm:w-11 ${cameraOn ? 'bg-white/15 text-white hover:bg-white/20' : 'bg-red-500 text-white hover:bg-red-600'}`}>
              {cameraOn ? <LuVideo className="h-4 w-4 sm:h-5 sm:w-5" /> : <LuVideoOff className="h-4 w-4 sm:h-5 sm:w-5" />}
            </button>
            <button type="button" onClick={toggleMic} title={t(micOn ? 'Mikrofonni o‘chirish' : 'Mikrofonni yoqish')} aria-label={t(micOn ? 'Mikrofonni o‘chirish' : 'Mikrofonni yoqish')} className={`grid h-10 w-10 place-items-center rounded-full transition sm:h-11 sm:w-11 ${micOn ? 'bg-white/15 text-white hover:bg-white/20' : 'bg-red-500 text-white hover:bg-red-600'}`}>
              {micOn ? <LuMic className="h-4 w-4 sm:h-5 sm:w-5" /> : <LuMicOff className="h-4 w-4 sm:h-5 sm:w-5" />}
            </button>
            <button type="button" onClick={screenOn ? stopScreen : startScreen} title={t(screenOn ? 'Ekran ulashishni to‘xtatish' : 'Ekranni ulashish')} aria-label={t(screenOn ? 'Ekran ulashishni to‘xtatish' : 'Ekranni ulashish')} className={`grid h-10 w-10 place-items-center rounded-full transition sm:h-11 sm:w-11 ${screenOn ? 'bg-sky-500 text-white hover:bg-sky-600' : 'bg-white/15 text-white hover:bg-white/20'}`}>
              {screenOn ? <LuMonitorUp className="h-4 w-4 sm:h-5 sm:w-5" /> : <LuScreenShare className="h-4 w-4 sm:h-5 sm:w-5" />}
            </button>
            <button type="button" onClick={handleLeave} title={t('Efirdan chiqish')} aria-label={t('Efirdan chiqish')} className="grid h-10 w-10 place-items-center rounded-full bg-red-500 text-white transition hover:bg-red-600 sm:h-11 sm:w-11">
              <LuPhoneOff className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
          </div>
        </section>

        <aside className="live-participants-panel flex h-[34vh] min-h-[180px] shrink-0 flex-col border-t border-white/10 bg-[#2a125c] max-lg:landscape:h-[42vh] lg:h-auto lg:w-[25%] lg:min-w-[280px] lg:max-w-[380px] lg:border-l lg:border-t-0">
          <div className="shrink-0 border-b border-white/10 p-2">
            <WaitingList students={waitingStudents} onApprove={approveParticipant} onReject={rejectParticipant} t={t} />
          </div>
          <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-3 py-2.5">
            <span className="flex items-center gap-1.5 text-[11px] font-extrabold text-white/70"><LuUsers className="h-3.5 w-3.5" />{t('Ishtirokchilar')}</span>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white/70">{participants.length + 1}</span>
          </div>
          <div className="grid min-h-0 flex-1 auto-rows-min grid-cols-2 gap-2 overflow-y-auto p-2 lg:grid-cols-1">
            <ParticipantTile
              name={selfName}
              role={isHost ? 'teacher' : 'student'}
              stream={selfPreview}
              cameraOn={cameraOn}
              screenOn={screenOn}
              isSelf
              onClick={selfFocus ? () => setFocus(selfFocus) : undefined}
              t={t}
              badge={screenOn && cameraOn ? t('Ekran') : ''}
              speaking={speakingId === (selfId || 'self')}
            />
            {participants.map((peer) => {
              const stream = peer.screenOn && peer.screenStream ? peer.screenStream : peer.cameraStream
              const target = peer.screenOn && peer.screenStream ? `${peer.id}:screen` : peer.cameraStream ? `${peer.id}:camera` : null
              return (
                <ParticipantTile
                  key={peer.id}
                  name={peer.name}
                  role={peer.role}
                  stream={stream}
                  cameraOn={peer.cameraOn}
                  screenOn={peer.screenOn}
                  onClick={target ? () => setFocus(target) : undefined}
                  t={t}
                  speaking={speakingId === peer.id}
                />
              )
            })}
            {!participants.length && (
              <div className="col-span-2 rounded-xl border border-dashed border-white/15 p-3 text-center lg:col-span-1">
                <p className="text-[11px] font-semibold text-white/45">{t('O‘quvchilar havola orqali qo‘shiladi.')}</p>
                <p className="mt-1 break-all text-[9px] text-sky/80">{studentUrl(code)}</p>
              </div>
            )}
          </div>
        </aside>
      </div>

      {focusData && (
        <div className="live-room-focus fixed inset-0 z-[140] flex flex-col bg-black">
          <div className="flex items-center justify-between gap-3 bg-black/70 px-3 py-2 text-white sm:px-4">
            <p className="truncate text-xs font-extrabold">{focusData.label}</p>
            <button type="button" onClick={() => setFocus(null)} aria-label={t('Yopish')} className="grid h-11 w-11 place-items-center rounded-xl bg-white/10 text-white hover:bg-white/20"><LuX className="h-4 w-4" /></button>
          </div>
          <button type="button" onClick={() => setFocus(null)} className="flex min-h-0 flex-1 items-center justify-center bg-black p-0">
            <VideoStream stream={focusData.stream} className="h-full w-full object-contain" />
          </button>
        </div>
      )}
    </div>
  )
}
