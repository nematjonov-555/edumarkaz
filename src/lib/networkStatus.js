import { useSyncExternalStore } from 'react'

const listeners = new Set()
let snapshot = {
  pending: 0,
  lastErrorAt: 0,
  online: typeof navigator === 'undefined' ? true : navigator.onLine
}

function emit(next = {}) {
  snapshot = { ...snapshot, ...next }
  listeners.forEach((listener) => listener())
}

export function beginRequest() {
  emit({ pending: snapshot.pending + 1 })
}

export function endRequest() {
  emit({ pending: Math.max(0, snapshot.pending - 1) })
}

export function noteNetworkError() {
  emit({ lastErrorAt: Date.now() })
}

export function resetNetworkError() {
  if (snapshot.lastErrorAt) emit({ lastErrorAt: 0 })
}

export function setOnline(online) {
  if (snapshot.online !== online) emit({ online })
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => setOnline(true))
  window.addEventListener('offline', () => setOnline(false))
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot() {
  return snapshot
}

export function useNetworkStatus() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
