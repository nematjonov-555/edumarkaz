import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useLanguage } from '../lib/language.jsx'
import {
  LuVideo, LuVideoOff, LuMic, LuMicOff, LuScreenShare, LuMonitorUp, LuPhoneOff,
  LuCopy, LuExternalLink, LuRefreshCcw, LuUsers, LuCircleAlert, LuCheck
} from 'react-icons/lu'

function randomCode() {
  const block = () => Math.random().toString(36).slice(2, 6).toUpperCase()
  return `EDU-${block()}-${block()}`
}

function jitsiLink(code, displayName) {
  const slug = `EduNur-${String(code || '').replace(/[^a-zA-Z0-9]/g, '')}`
  const name = encodeURIComponent(displayName || 'Mehmon')
  return `https://meet.jit.si/${slug}#config.prejoinPageEnabled=false&config.startWithAudioMuted=false&config.startWithVideoMuted=false&userInfo.displayName=${name}`
}

export default function LiveLessonRoom({ companyName = '', teacherName = '', groups = [] }) {
  const { t } = useLanguage()
  const storageKey = useMemo(() => `edunur-live-room:${companyName || 'markaz'}`, [companyName])
  const [code, setCode] = useState(() => {
    try {
      return window.localStorage.getItem(storageKey) || randomCode()
    } catch {
      return randomCode()
    }
  })
  const [groupName, setGroupName] = useState('')
  const [inRoom, setInRoom] = useState(false)
  const [cameraOn, setCameraOn] = useState(false)
  const [micOn, setMicOn] = useState(false)
  const [sharingScreen, setSharingScreen] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const previewRef = useRef(null)
  const cameraStreamRef = useRef(null)
  const screenStreamRef = useRef(null)

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, code)
    } catch {
      /* ignore storage errors */
    }
  }, [code, storageKey])

  useEffect(() => () => {
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop())
    screenStreamRef.current?.getTracks().forEach((track) => track.stop())
  }, [])

  const attach = (stream) => {
    if (previewRef.current) previewRef.current.srcObject = stream
  }

  const stopCamera = () => {
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop())
    cameraStreamRef.current = null
    setCameraOn(false)
    setMicOn(false)
    if (!screenStreamRef.current && previewRef.current) previewRef.current.srcObject = null
  }

  const startCamera = async () => {
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      cameraStreamRef.current?.getTracks().forEach((track) => track.stop())
      cameraStreamRef.current = stream
      if (!screenStreamRef.current) attach(stream)
      setCameraOn(true)
      setMicOn(true)
    } catch {
      setError(t('Kamera yoki mikrofonga ruxsat berilmadi. Brauzer sozlamalarini tekshiring.'))
    }
  }

  const toggleMic = () => {
    const tracks = cameraStreamRef.current?.getAudioTracks() || []
    if (!tracks.length) {
      void startCamera()
      return
    }
    const next = !micOn
    tracks.forEach((track) => { track.enabled = next })
    setMicOn(next)
  }

  const stopScreen = () => {
    screenStreamRef.current?.getTracks().forEach((track) => track.stop())
    screenStreamRef.current = null
    setSharingScreen(false)
    if (cameraStreamRef.current) attach(cameraStreamRef.current)
    else if (previewRef.current) previewRef.current.srcObject = null
  }

  const shareScreen = async () => {
    if (sharingScreen) {
      stopScreen()
      return
    }
    setError('')
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true })
      screenStreamRef.current = stream
      attach(stream)
      setSharingScreen(true)
      const track = stream.getVideoTracks()[0]
      if (track) track.onended = () => stopScreen()
    } catch {
      setError(t('Ekran namoyishini ulashilmadi. Ruxsat berilganini tekshiring.'))
    }
  }

  const joinRoom = () => {
    stopScreen()
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop())
      cameraStreamRef.current = null
    }
    setCameraOn(false)
    setMicOn(false)
    setInRoom(true)
  }

  const leaveRoom = () => {
    setInRoom(false)
  }

  const studentLink = `${window.location.origin}${window.location.pathname.includes('/uz/') || window.location.pathname.includes('/ru/') || window.location.pathname.includes('/en/') ? window.location.pathname.match(/^\/(uz|ru|en)/)[0] : ''}/jonli/${encodeURIComponent(code)}`

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(studentLink)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error(t('Havolani nusxalab bo‘lmadi.'))
    }
  }

  const newRoom = () => {
    setCode(randomCode())
    setInRoom(false)
    setGroupName('')
    stopScreen()
    stopCamera()
  }

  const link = jitsiLink(code, teacherName)

  return (
    <div className="mt-5 overflow-hidden rounded-3xl border border-slate-200 bg-[#0b1324] shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-3">
          <span className="relative grid h-10 w-10 place-items-center rounded-xl bg-red-500/15 text-red-300">
            <LuVideo className="h-5 w-5" />
            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 animate-pulse rounded-full bg-red-500 ring-2 ring-[#0b1324]" />
          </span>
          <div>
            <p className="text-sm font-extrabold text-white">{t('Jonli efir xonasi')}</p>
            <p className="text-[11px] font-semibold text-white/40">{companyName || t('Onlayn dars')}{groupName ? ` · ${groupName}` : ''}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 font-mono text-xs font-bold tracking-widest text-sky">{code}</span>
          <button type="button" onClick={copyLink} className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-[11px] font-bold text-white transition hover:bg-white/15">
            {copied ? <LuCheck className="h-3.5 w-3.5 text-emerald-300" /> : <LuCopy className="h-3.5 w-3.5" />}{copied ? t('Nusxalandi') : t('Havolani nusxalash')}
          </button>
          <button type="button" onClick={() => window.open(link, '_blank', 'noopener')} className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-[11px] font-bold text-white transition hover:bg-white/15">
            <LuExternalLink className="h-3.5 w-3.5" />{t('Yangi oynada')}
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 border-b border-amber-300/20 bg-amber-400/10 px-4 py-2.5 text-[11px] font-semibold text-amber-200">
          <LuCircleAlert className="h-4 w-4 shrink-0" />{error}
        </div>
      )}

      {inRoom ? (
        <div className="relative">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/30 px-4 py-2">
            <p className="text-[11px] font-semibold text-white/60">{t('Efirdasiz. Mikrofon, kamera va ekran ulashish uchun pastdagi Google Meet uslubidagi boshqaruvlardan foydalaning.')}</p>
            <button type="button" onClick={leaveRoom} className="inline-flex items-center gap-1.5 rounded-lg bg-red-500 px-3 py-2 text-[11px] font-extrabold text-white transition hover:bg-red-600">
              <LuPhoneOff className="h-3.5 w-3.5" />{t('Efirdan chiqish')}
            </button>
          </div>
          <iframe
            title={t('Jonli dars xonasi')}
            src={link}
            allow="camera; microphone; fullscreen; display-capture; autoplay; clipboard-write"
            className="h-[560px] w-full border-0 bg-black sm:h-[640px]"
          />
        </div>
      ) : (
        <div className="grid gap-0 lg:grid-cols-[1.55fr_.85fr]">
          <div className="relative flex min-h-[320px] flex-col items-center justify-center overflow-hidden bg-[#070d1a] p-4">
            <video ref={previewRef} autoPlay playsInline muted className={`w-full max-w-full rounded-2xl object-cover ${cameraOn || sharingScreen ? 'h-[300px] bg-black sm:h-[360px]' : 'hidden'}`} />
            {!cameraOn && !sharingScreen && (
              <div className="flex flex-col items-center justify-center gap-3 text-center">
                <span className="grid h-16 w-16 place-items-center rounded-full bg-white/5 text-white/30"><LuVideoOff className="h-7 w-7" /></span>
                <div>
                  <p className="text-sm font-extrabold text-white/70">{t('Kamera hali yoqilmagan')}</p>
                  <p className="mt-1 text-[11px] leading-5 text-white/35">{t('Darsni boshlashdan oldin kamerani yoqing yoki ekranni ulashing.')}</p>
                </div>
              </div>
            )}
            {(cameraOn || sharingScreen) && (
              <div className="pointer-events-none absolute left-6 top-6 flex items-center gap-2">
                {sharingScreen && <span className="rounded-full bg-sky-500 px-2.5 py-1 text-[10px] font-extrabold text-white">{t('Ekran')}</span>}
                {cameraOn && <span className="rounded-full bg-emerald-500 px-2.5 py-1 text-[10px] font-extrabold text-white">{t('Kamera')}</span>}
                {micOn && <span className="rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-extrabold text-white">{t('Mikrofon')}</span>}
              </div>
            )}
            <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-white/10 bg-[#0b1324]/90 p-2 backdrop-blur">
              <button type="button" onClick={cameraOn ? stopCamera : startCamera} title={t(cameraOn ? 'Kamerani o‘chirish' : 'Kamerani yoqish')} className={`grid h-11 w-11 place-items-center rounded-full transition ${cameraOn ? 'bg-white/15 text-white hover:bg-white/20' : 'bg-red-500 text-white hover:bg-red-600'}`}>
                {cameraOn ? <LuVideo className="h-5 w-5" /> : <LuVideoOff className="h-5 w-5" />}
              </button>
              <button type="button" onClick={toggleMic} title={t(micOn ? 'Mikrofonni o‘chirish' : 'Mikrofonni yoqish')} className={`grid h-11 w-11 place-items-center rounded-full transition ${micOn ? 'bg-white/15 text-white hover:bg-white/20' : 'bg-red-500 text-white hover:bg-red-600'}`}>
                {micOn ? <LuMic className="h-5 w-5" /> : <LuMicOff className="h-5 w-5" />}
              </button>
              <button type="button" onClick={shareScreen} title={t(sharingScreen ? 'Ekran ulashishni to‘xtatish' : 'Ekranni ulashish')} className={`grid h-11 w-11 place-items-center rounded-full transition ${sharingScreen ? 'bg-sky-500 text-white hover:bg-sky-600' : 'bg-white/15 text-white hover:bg-white/20'}`}>
                {sharingScreen ? <LuMonitorUp className="h-5 w-5" /> : <LuScreenShare className="h-5 w-5" />}
              </button>
              <button type="button" onClick={joinRoom} className="ml-1 inline-flex h-11 items-center gap-2 rounded-full bg-emerald-500 px-5 text-xs font-extrabold text-white transition hover:bg-emerald-600">
                <LuVideo className="h-4 w-4" />{t('Efirni boshlash')}
              </button>
            </div>
          </div>

          <div className="border-t border-white/10 p-4 sm:p-5 lg:border-l lg:border-t-0">
            <h3 className="text-sm font-extrabold text-white">{t('Dars sozlamalari')}</h3>
            <p className="mt-1 text-[11px] leading-5 text-white/40">{t('O‘quvchilar havolani ochib, o‘z ekrani va kamerasi bilan darsga qo‘shiladi.')}</p>
            <label className="mt-4 block">
              <span className="text-[10px] font-bold uppercase tracking-wide text-white/35">{t('Guruh')}</span>
              <select value={groupName} onChange={(event) => setGroupName(event.target.value)} className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs font-semibold text-white outline-none focus:border-sky">
                <option value="" className="text-slate-900">{t('Guruhni tanlang')}</option>
                {groups.map((group) => <option key={group.id} value={group.name} className="text-slate-900">{group.name}</option>)}
              </select>
            </label>
            <div className="mt-4 space-y-2">
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] p-3">
                <LuUsers className="h-4 w-4 shrink-0 text-sky" />
                <p className="text-[11px] leading-5 text-white/55">{t('O‘qituvchi va o‘quvchilar bir vaqtda kamera, mikrofon va ekran namoyishini ishlatishi mumkin.')}</p>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] p-3">
                <LuScreenShare className="h-4 w-4 shrink-0 text-emerald-300" />
                <p className="text-[11px] leading-5 text-white/55">{t('Ekranni ulashish tugmasi butun ekran yoki alohida oynani namoyish etadi.')}</p>
              </div>
            </div>
            <div className="mt-4 rounded-xl border border-dashed border-white/15 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-white/30">{t('O‘quvchi havolasi')}</p>
              <p className="mt-1 break-all text-[10px] font-semibold text-sky">{studentLink}</p>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={copyLink} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-white/10 px-2 py-2 text-[10px] font-bold text-white hover:bg-white/15"><LuCopy className="h-3 w-3" />{t('Nusxalash')}</button>
                <button type="button" onClick={newRoom} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white/10 px-2 py-2 text-[10px] font-bold text-white hover:bg-white/15"><LuRefreshCcw className="h-3 w-3" />{t('Yangi xona')}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
