import { useEffect, useRef, useState } from 'react'

function analyseStream(stream, onLevel) {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext
  if (!AudioContextClass || !stream?.getAudioTracks().length) return () => {}

  const context = new AudioContextClass()
  const source = context.createMediaStreamSource(stream)
  const analyser = context.createAnalyser()
  const sink = context.createGain()
  const samples = new Uint8Array(analyser.fftSize)
  analyser.fftSize = 512
  analyser.smoothingTimeConstant = 0.7
  sink.gain.value = 0
  source.connect(analyser)
  analyser.connect(sink)
  sink.connect(context.destination)

  let frame = 0
  const tick = () => {
    analyser.getByteTimeDomainData(samples)
    let sum = 0
    for (const sample of samples) {
      const value = (sample - 128) / 128
      sum += value * value
    }
    onLevel(Math.sqrt(sum / samples.length))
    frame = window.requestAnimationFrame(tick)
  }
  void context.resume().catch(() => {})
  tick()

  return () => {
    window.cancelAnimationFrame(frame)
    source.disconnect()
    analyser.disconnect()
    sink.disconnect()
    void context.close().catch(() => {})
  }
}

export function useActiveSpeaker({ selfId = '', selfStream = null, participants = [], enabled = true }) {
  const [speakingId, setSpeakingId] = useState('')
  const levelsRef = useRef(new Map())
  const activeUntilRef = useRef(new Map())
  const streamKey = participants.map((peer) => `${peer.id}:${peer.micStream?.id || peer.cameraStream?.id || ''}`).join('|')

  useEffect(() => {
    if (!enabled) {
      setSpeakingId('')
      return undefined
    }

    const setLevel = (id, level) => {
      levelsRef.current.set(id, level)
      if (level > 0.035) {
        activeUntilRef.current.set(id, Date.now() + 450)
      }
    }

    const selfKey = selfId || 'self'
    const cleanups = [analyseStream(selfStream, (level) => setLevel(selfKey, level))]

    for (const peer of participants) {
      cleanups.push(analyseStream(peer.micStream || peer.cameraStream, (level) => setLevel(peer.id, level)))
    }

    const timer = window.setInterval(() => {
      const now = Date.now()
      const entries = [...activeUntilRef.current.entries()].filter(([, until]) => until > now)
      activeUntilRef.current = new Map(entries)
      for (const id of [...levelsRef.current.keys()]) {
        if (!activeUntilRef.current.has(id)) levelsRef.current.set(id, 0)
      }
      let winner = ''
      let loudest = 0
      for (const [id, until] of entries) {
        const level = levelsRef.current.get(id) || 0
        if (until > now && level > loudest) {
          winner = id
          loudest = level
        }
      }
      setSpeakingId(winner)
    }, 140)

    return () => {
      window.clearInterval(timer)
      for (const cleanup of cleanups) cleanup()
      activeUntilRef.current.clear()
      levelsRef.current.clear()
      setSpeakingId('')
    }
  }, [enabled, selfId, selfStream?.id, streamKey])

  return speakingId
}
