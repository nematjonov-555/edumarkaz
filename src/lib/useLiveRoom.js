import { useCallback, useEffect, useRef, useState } from 'react'

const FALLBACK_TURN = {
  urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turn:openrelay.metered.ca:443?transport=tcp'],
  username: 'openrelayproject',
  credential: 'openrelayproject'
}

function iceServers() {
  const servers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:global.stun.twilio.com:3478' }
  ]
  const turnUrl = String(import.meta.env.VITE_TURN_URL || '').trim()
  if (turnUrl) {
    servers.push({
      urls: turnUrl.split(',').map((entry) => entry.trim()).filter(Boolean),
      username: import.meta.env.VITE_TURN_USERNAME || '',
      credential: import.meta.env.VITE_TURN_CREDENTIAL || ''
    })
  } else {
    servers.push(FALLBACK_TURN)
  }
  return servers
}

function socketUrls(code, name, role) {
  const explicit = import.meta.env.VITE_WS_URL
  const api = import.meta.env.VITE_API_URL
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  const host = window.location.host
  const bases = []
  if (explicit) {
    bases.push(explicit)
  } else if (api && /^https?:\/\//i.test(api)) {
    const url = new URL(api)
    const origin = `${url.protocol === 'https:' ? 'wss:' : 'ws:'}//${url.host}`
    const prefix = url.pathname.replace(/\/+$/, '')
    if (prefix && prefix !== '/') bases.push(`${origin}${prefix}/ws/live`)
    bases.push(`${origin}/ws/live`)
  } else {
    const prefix = api && api !== '/' ? api.replace(/^\/+|\/+$/g, '') : ''
    if (prefix) bases.push(`${protocol}//${host}/${prefix}/ws/live`)
    bases.push(`${protocol}//${host}/ws/live`)
  }
  const params = new URLSearchParams({ room: code, name, role })
  return [...new Set(bases.map((base) => `${base}?${params.toString()}`))]
}

function emptyPeer(peer) {
  return {
    id: peer.id,
    name: peer.name || 'Mehmon',
    role: peer.role === 'teacher' ? 'teacher' : 'student',
    cameraOn: Boolean(peer.cameraOn),
    micOn: Boolean(peer.micOn),
    screenOn: Boolean(peer.screenOn),
    cameraStream: null,
    micStream: null,
    screenStream: null
  }
}

export function useLiveRoom({ roomCode, displayName, role = 'student', enabled = true }) {
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')
  const [selfId, setSelfId] = useState('')
  const [approved, setApproved] = useState(false)
  const [waitingStudents, setWaitingStudents] = useState([])
  const [participants, setParticipants] = useState([])
  const [cameraOn, setCameraOn] = useState(false)
  const [micOn, setMicOn] = useState(false)
  const [screenOn, setScreenOn] = useState(false)
  const [localCamera, setLocalCamera] = useState(null)
  const [localMic, setLocalMic] = useState(null)
  const [localScreen, setLocalScreen] = useState(null)

  const wsRef = useRef(null)
  const selfIdRef = useRef('')
  const participantsRef = useRef(new Map())
  const pcsRef = useRef(new Map())
  const metaRef = useRef(new Map())
  const pendingRef = useRef(new Map())
  const localCameraRef = useRef(null)
  const localMicRef = useRef(null)
  const localScreenRef = useRef(null)

  const setParticipant = useCallback((id, patch) => {
    if (!id) return
    const current = participantsRef.current.get(id) || emptyPeer({ id })
    const next = { ...current, ...patch }
    participantsRef.current.set(id, next)
    setParticipants([...participantsRef.current.values()])
  }, [])

  const removeParticipant = useCallback((id) => {
    participantsRef.current.delete(id)
    setParticipants([...participantsRef.current.values()])
  }, [])

  const send = useCallback((message) => {
    const ws = wsRef.current
    if (!ws || ws.readyState !== WebSocket.OPEN) return false
    ws.send(JSON.stringify(message))
    return true
  }, [])

  const broadcastMedia = useCallback((extra = {}) => {
    const camera = localCameraRef.current
    const mic = localMicRef.current
    const screen = localScreenRef.current
    send({
      type: 'media',
      cameraOn: Boolean(camera),
      micOn: Boolean(mic),
      screenOn: Boolean(screen),
      cameraStreamId: camera?.id || '',
      micStreamId: mic?.id || '',
      screenStreamId: screen?.id || '',
      ...extra
    })
  }, [send])

  const resolveKind = useCallback((peerId, streamId) => {
    const meta = metaRef.current.get(peerId) || {}
    if (meta.screenStreamId && meta.screenStreamId === streamId) return 'screen'
    if (meta.micStreamId && meta.micStreamId === streamId) return 'mic'
    if (meta.cameraStreamId && meta.cameraStreamId === streamId) return 'camera'
    return null
  }, [])

  const flushPending = useCallback((peerId) => {
    const pending = pendingRef.current.get(peerId)
    if (!pending || pending.size === 0) return
    for (const [streamId, stream] of [...pending.entries()]) {
      const kind = resolveKind(peerId, streamId)
      if (!kind) continue
      const patch = kind === 'screen'
        ? { screenStream: stream }
        : kind === 'mic'
          ? { micStream: stream }
          : { cameraStream: stream }
      const peer = participantsRef.current.get(peerId)
      if (peer) {
        if (kind === 'screen' && peer.cameraStream?.id === streamId) patch.cameraStream = null
        if (kind === 'camera' && peer.screenStream?.id === streamId) patch.screenStream = null
      }
      setParticipant(peerId, patch)
      pending.delete(streamId)
    }
  }, [resolveKind, setParticipant])

  const applyStream = useCallback((peerId, stream, kindHint = '') => {
    const hasAudio = Boolean(stream.getAudioTracks?.().length)
    const hasVideo = Boolean(stream.getVideoTracks?.().length)
    let kind = resolveKind(peerId, stream.id)
    if (!kind && kindHint === 'audio') kind = 'mic'
    else if (!kind && kindHint === 'video') kind = 'camera'
    if (kind === 'mic' && !hasAudio && hasVideo) kind = 'camera'
    if (kind === 'camera' && !hasVideo && hasAudio) kind = 'mic'
    if (kind) {
      const patch = kind === 'screen'
        ? { screenStream: stream }
        : kind === 'mic'
          ? { micStream: stream }
          : { cameraStream: stream }
      if (hasAudio && kind !== 'mic') patch.micStream = stream
      setParticipant(peerId, patch)
      flushPending(peerId)
      return
    }
    const pending = pendingRef.current.get(peerId) || new Map()
    pending.set(stream.id, stream)
    pendingRef.current.set(peerId, pending)
    window.setTimeout(() => {
      const meta = metaRef.current.get(peerId) || {}
      const stillPending = pendingRef.current.get(peerId)
      if (!stillPending?.has(stream.id)) return
      if (meta.cameraStreamId || meta.micStreamId || meta.screenStreamId) return
      const peer = participantsRef.current.get(peerId)
      if (peer) {
        if (hasAudio && !peer.micStream) setParticipant(peerId, { micStream: stream })
        if (hasVideo && !peer.cameraStream) setParticipant(peerId, { cameraStream: stream })
      }
      stillPending.delete(stream.id)
    }, 1500)
  }, [flushPending, resolveKind, setParticipant])

  const ensurePc = useCallback((peer) => {
    if (!peer?.id) return null
    const existing = pcsRef.current.get(peer.id)
    if (existing) return existing

    const pc = new RTCPeerConnection({ iceServers: iceServers(), bundlePolicy: 'max-bundle', iceTransportPolicy: 'all' })
    const entry = {
      pc,
      polite: selfIdRef.current < peer.id,
      makingOffer: false,
      ignoreOffer: false
    }
    pcsRef.current.set(peer.id, entry)

    const addStream = (stream) => {
      if (!stream) return
      for (const track of stream.getTracks()) {
        if (!pc.getSenders().some((sender) => sender.track === track)) {
          pc.addTrack(track, stream)
        }
      }
    }

    pc.onnegotiationneeded = async () => {
      try {
        entry.makingOffer = true
        await pc.setLocalDescription()
        send({ type: 'offer', to: peer.id, description: pc.localDescription })
      } catch (err) {
        console.error('[live] offer', err)
      } finally {
        entry.makingOffer = false
      }
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) send({ type: 'ice', to: peer.id, candidate: event.candidate })
    }

    pc.ontrack = (event) => {
      const stream = event.streams[0] || new MediaStream([event.track])
      applyStream(peer.id, stream, event.track?.kind)
    }

    addStream(localCameraRef.current)
    addStream(localMicRef.current)
    addStream(localScreenRef.current)
    return entry
  }, [applyStream, send])

  const attachStream = useCallback((stream) => {
    for (const { pc } of pcsRef.current.values()) {
      for (const track of stream.getTracks()) {
        if (!pc.getSenders().some((sender) => sender.track === track)) {
          pc.addTrack(track, stream)
        }
      }
    }
  }, [])

  const detachStream = useCallback((stream) => {
    for (const { pc } of pcsRef.current.values()) {
      for (const sender of pc.getSenders()) {
        if (sender.track && stream.getTracks().includes(sender.track)) {
          pc.removeTrack(sender)
        }
      }
    }
  }, [])

  const startCamera = useCallback(async () => {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Brauzeringiz kamerani qo‘llab-quvvatlamaydi.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: false
      })
      const previous = localCameraRef.current
      if (previous) {
        detachStream(previous)
        previous.getTracks().forEach((track) => track.stop())
      }
      localCameraRef.current = stream
      setLocalCamera(stream)
      setCameraOn(true)
      attachStream(stream)
      broadcastMedia()
    } catch (err) {
      setError(err?.name === 'NotAllowedError'
        ? 'Kameraga ruxsat berilmadi. Brauzer sozlamalarini tekshiring.'
        : 'Kamerani yoqib bo‘lmadi. Qayta urinib ko‘ring.')
    }
  }, [attachStream, broadcastMedia, detachStream])

  const stopCamera = useCallback(() => {
    const stream = localCameraRef.current
    if (!stream) return
    detachStream(stream)
    stream.getTracks().forEach((track) => track.stop())
    localCameraRef.current = null
    setLocalCamera(null)
    setCameraOn(false)
    broadcastMedia()
  }, [broadcastMedia, detachStream])

  const startMic = useCallback(async () => {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Brauzeringiz mikrofonni qo‘llab-quvvatlamaydi.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: false
      })
      const previous = localMicRef.current
      if (previous) {
        detachStream(previous)
        previous.getTracks().forEach((track) => track.stop())
      }
      localMicRef.current = stream
      setLocalMic(stream)
      setMicOn(true)
      attachStream(stream)
      broadcastMedia()
    } catch (err) {
      setError(err?.name === 'NotAllowedError'
        ? 'Mikrofonga ruxsat berilmadi. Brauzer sozlamalarini tekshiring.'
        : 'Mikrofonni yoqib bo‘lmadi. Qayta urinib ko‘ring.')
    }
  }, [attachStream, broadcastMedia, detachStream])

  const stopMic = useCallback(() => {
    const stream = localMicRef.current
    if (!stream) return
    detachStream(stream)
    stream.getTracks().forEach((track) => track.stop())
    localMicRef.current = null
    setLocalMic(null)
    setMicOn(false)
    broadcastMedia()
  }, [broadcastMedia, detachStream])

  const toggleMic = useCallback(() => {
    if (localMicRef.current) stopMic()
    else void startMic()
  }, [startMic, stopMic])

  const stopScreen = useCallback(() => {
    const stream = localScreenRef.current
    if (!stream) return
    detachStream(stream)
    stream.getTracks().forEach((track) => track.stop())
    localScreenRef.current = null
    setLocalScreen(null)
    setScreenOn(false)
    broadcastMedia()
  }, [broadcastMedia, detachStream])

  const startScreen = useCallback(async () => {
    setError('')
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setError('Brauzeringiz ekran ulashishni qo‘llab-quvvatlamaydi.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 15 } },
        audio: false
      })
      localScreenRef.current = stream
      setLocalScreen(stream)
      setScreenOn(true)
      const track = stream.getVideoTracks()[0]
      if (track) track.onended = () => stopScreen()
      attachStream(stream)
      broadcastMedia()
    } catch {
      setError('Ekran namoyishini ulashib bo‘lmadi. Ruxsat berilganini tekshiring.')
    }
  }, [attachStream, broadcastMedia, stopScreen])

  const closeSession = useCallback(() => {
    const ws = wsRef.current
    if (ws) {
      try {
        ws.onclose = null
        ws.onmessage = null
        ws.onerror = null
        ws.close()
      } catch { /* ignore */ }
      wsRef.current = null
    }
    for (const { pc } of pcsRef.current.values()) {
      try { pc.close() } catch { /* ignore */ }
    }
    pcsRef.current.clear()
    participantsRef.current.clear()
    metaRef.current.clear()
    pendingRef.current.clear()
    selfIdRef.current = ''
    setParticipants([])
    setSelfId('')
    setApproved(false)
    setWaitingStudents([])
  }, [])

  const leave = useCallback(() => {
    stopScreen()
    stopCamera()
    stopMic()
    closeSession()
    setStatus('idle')
    setError('')
  }, [closeSession, stopCamera, stopMic, stopScreen])

  const reconnect = useCallback(() => {
    closeSession()
    setAttempt((value) => value + 1)
  }, [closeSession])

  const approveParticipant = useCallback((id) => {
    if (!id) return false
    return send({ type: 'approve', id })
  }, [send])

  const rejectParticipant = useCallback((id) => {
    if (!id) return false
    return send({ type: 'reject', id })
  }, [send])

  useEffect(() => {
    if (!enabled || !roomCode || !displayName) {
      setStatus('idle')
      return undefined
    }

    closeSession()
    setStatus('connecting')
    setError('')

    let disposed = false
    let ws
    let socketIndex = 0
    let fallbackTimer = 0
    const urls = socketUrls(roomCode, displayName, role)

    const openSocket = () => {
      if (disposed) return
      if (socketIndex >= urls.length) {
        setStatus('error')
        setError('Serverga ulanishda xatolik yuz berdi.')
        return
      }
      try {
        ws = new WebSocket(urls[socketIndex])
      } catch {
        socketIndex += 1
        fallbackTimer = window.setTimeout(openSocket, 120)
        return
      }
      wsRef.current = ws

      ws.onopen = () => {
        if (!disposed) {
          setStatus('connected')
          setError('')
        }
      }

      ws.onerror = () => {
        if (!disposed) setStatus('connecting')
      }

      ws.onclose = (event) => {
        if (disposed) return
        if (socketIndex < urls.length - 1 && (event.code !== 1000 || event.wasClean === false)) {
          socketIndex += 1
          fallbackTimer = window.setTimeout(openSocket, 180)
          return
        }
        setStatus('closed')
        setApproved(false)
        setWaitingStudents([])
      }

      ws.onmessage = async (event) => {
        let message
        try {
          message = JSON.parse(event.data)
        } catch {
          return
        }
        if (!message || disposed) return

        if (message.type === 'welcome') {
          selfIdRef.current = message.id
          setSelfId(message.id)
          const isApproved = role === 'teacher' || message.approved !== false
          setApproved(isApproved)
          setStatus(isApproved ? 'connected' : 'waiting')
          setWaitingStudents(Array.isArray(message.students) ? message.students : [])
          if (!isApproved) return
          const peers = Array.isArray(message.peers) ? message.peers : []
          for (const peer of peers) {
            metaRef.current.set(peer.id, {
              cameraStreamId: peer.cameraStreamId || '',
              micStreamId: peer.micStreamId || '',
              screenStreamId: peer.screenStreamId || ''
            })
            setParticipant(peer.id, emptyPeer(peer))
            ensurePc(peer)
          }
          broadcastMedia()
          return
        }

        if (message.type === 'waiting') {
          setApproved(false)
          setStatus('waiting')
          setError('')
          return
        }

        if (message.type === 'rejected') {
          setApproved(false)
          setStatus('error')
          setError(message.message || 'Siz darsga kiritilmadingiz.')
          return
        }

        if (message.type === 'waiting-list') {
          setWaitingStudents(Array.isArray(message.students) ? message.students : [])
          return
        }

        if (message.type === 'approved') {
          setApproved(true)
          setStatus('connected')
          setError('')
          const peers = Array.isArray(message.peers) ? message.peers : []
          for (const peer of peers) {
            if (!peer?.id || participantsRef.current.has(peer.id)) continue
            metaRef.current.set(peer.id, {
              cameraStreamId: peer.cameraStreamId || '',
              micStreamId: peer.micStreamId || '',
              screenStreamId: peer.screenStreamId || ''
            })
            setParticipant(peer.id, emptyPeer(peer))
            ensurePc(peer)
          }
          broadcastMedia()
          return
        }

        if (message.type === 'peer-joined') {
          const peer = message.peer
          if (!peer?.id) return
          metaRef.current.set(peer.id, {
            cameraStreamId: peer.cameraStreamId || '',
            micStreamId: peer.micStreamId || '',
            screenStreamId: peer.screenStreamId || ''
          })
          setParticipant(peer.id, emptyPeer(peer))
          ensurePc(peer)
          broadcastMedia()
          return
        }

        if (message.type === 'peer-left') {
          const entry = pcsRef.current.get(message.id)
          if (entry) {
            try { entry.pc.close() } catch { /* ignore */ }
            pcsRef.current.delete(message.id)
          }
          metaRef.current.delete(message.id)
          pendingRef.current.delete(message.id)
          removeParticipant(message.id)
          return
        }

        if (message.type === 'peer-media') {
          const previous = metaRef.current.get(message.id) || {}
          metaRef.current.set(message.id, {
            cameraStreamId: message.cameraStreamId || previous.cameraStreamId || '',
            micStreamId: message.micStreamId || '',
            screenStreamId: message.screenStreamId || ''
          })
          const patch = {
            cameraOn: Boolean(message.cameraOn),
            micOn: Boolean(message.micOn),
            screenOn: Boolean(message.screenOn)
          }
          if (!message.screenOn) patch.screenStream = null
          if (!message.cameraOn) patch.cameraStream = null
          if (!message.micOn) patch.micStream = null
          setParticipant(message.id, patch)
          flushPending(message.id)
          return
        }

        const from = message.from
        if (!from) return

        if (message.type === 'offer' || message.type === 'answer') {
          let entry = pcsRef.current.get(from)
          if (!entry) {
            const peer = participantsRef.current.get(from) || { id: from }
            entry = ensurePc(peer)
          }
          if (!entry || !message.description) return
          const pc = entry.pc
          const description = message.description
          try {
            if (description.type === 'offer') {
              const collision = entry.makingOffer || pc.signalingState !== 'stable'
              entry.ignoreOffer = !entry.polite && collision
              if (entry.ignoreOffer) return
              await pc.setRemoteDescription(description)
              await pc.setLocalDescription()
              send({ type: 'answer', to: from, description: pc.localDescription })
            } else {
              await pc.setRemoteDescription(description)
            }
          } catch (err) {
            console.error('[live] sdp', err)
          }
          return
        }

        if (message.type === 'ice') {
          const entry = pcsRef.current.get(from)
          if (!entry || !message.candidate) return
          try {
            await entry.pc.addIceCandidate(message.candidate)
          } catch (err) {
            if (!entry.ignoreOffer) console.warn('[live] ice', err)
          }
        }
      }
    }

    openSocket()

    return () => {
      disposed = true
      window.clearTimeout(fallbackTimer)
      try { ws?.close() } catch { /* ignore */ }
      if (wsRef.current === ws) wsRef.current = null
      for (const { pc } of pcsRef.current.values()) {
        try { pc.close() } catch { /* ignore */ }
      }
      pcsRef.current.clear()
    }
  }, [
    enabled, roomCode, displayName, role, attempt,
    broadcastMedia, closeSession, ensurePc, flushPending,
    removeParticipant, send, setParticipant
  ])

  useEffect(() => () => {
    localCameraRef.current?.getTracks().forEach((track) => track.stop())
    localMicRef.current?.getTracks().forEach((track) => track.stop())
    localScreenRef.current?.getTracks().forEach((track) => track.stop())
  }, [])

  return {
    status,
    error,
    selfId,
    approved,
    waitingStudents,
    participants,
    cameraOn,
    micOn,
    screenOn,
    localCamera,
    localMic,
    localScreen,
    startCamera,
    stopCamera,
    startMic,
    stopMic,
    toggleMic,
    startScreen,
    stopScreen,
    leave,
    reconnect,
    approveParticipant,
    rejectParticipant
  }
}
