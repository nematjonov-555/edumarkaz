import { useEffect, useRef, useState } from 'react'
import { API_BASE } from '../lib/api.js'
import { resetNetworkError, setOnline, useNetworkStatus } from '../lib/networkStatus.js'
import PanelSkeleton from './PanelSkeleton.jsx'

const MIN_VISIBLE_MS = 900
const RETRY_MS = 15000
const HEALTH_TIMEOUT_MS = 5000

export default function RouteSkeleton({ guardKey, kind = 'panel', children }) {
  const { pending, lastErrorAt, online } = useNetworkStatus()
  const [activeGuard, setActiveGuard] = useState(guardKey)
  const [status, setStatus] = useState('loading')
  const [minElapsed, setMinElapsed] = useState(false)
  const [retryTick, setRetryTick] = useState(0)
  const [refreshKey, setRefreshKey] = useState(0)
  const routeStartRef = useRef(Date.now())
  const minTimerRef = useRef(null)
  const retryTimerRef = useRef(null)
  const checkingRef = useRef(false)
  const onlineRef = useRef(online)
  onlineRef.current = online

  const loading = status === 'loading' || activeGuard !== guardKey

  const startMinTimer = () => {
    window.clearTimeout(minTimerRef.current)
    setMinElapsed(false)
    minTimerRef.current = window.setTimeout(() => setMinElapsed(true), MIN_VISIBLE_MS)
  }

  const clearRetry = () => {
    window.clearTimeout(retryTimerRef.current)
    retryTimerRef.current = null
  }

  const scheduleRetry = () => {
    if (retryTimerRef.current) return
    retryTimerRef.current = window.setTimeout(() => {
      retryTimerRef.current = null
      setRetryTick((value) => value + 1)
    }, RETRY_MS)
  }

  useEffect(() => {
    routeStartRef.current = Date.now()
    setActiveGuard(guardKey)
    setStatus('loading')
    clearRetry()
    startMinTimer()
    return () => {
      window.clearTimeout(minTimerRef.current)
      window.clearTimeout(retryTimerRef.current)
    }
  }, [guardKey])

  useEffect(() => {
    if (!loading || activeGuard !== guardKey || !minElapsed) return
    if (pending > 0) return
    if (checkingRef.current) return

    let disposed = false
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS)
    checkingRef.current = true

    fetch(`${API_BASE}/public/health`, { cache: 'no-store', signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error('health check failed')
        if (disposed) return
        const failedThisRoute = lastErrorAt >= routeStartRef.current
        if (failedThisRoute) {
          resetNetworkError()
          routeStartRef.current = Date.now()
          setRefreshKey((value) => value + 1)
          startMinTimer()
          return
        }
        resetNetworkError()
        clearRetry()
        setStatus('ready')
      })
      .catch(() => {
        if (disposed) return
        if (!navigator.onLine) setOnline(false)
        scheduleRetry()
      })
      .finally(() => {
        window.clearTimeout(timeout)
        checkingRef.current = false
      })

    return () => {
      disposed = true
      window.clearTimeout(timeout)
      controller.abort()
      checkingRef.current = false
    }
  }, [activeGuard, guardKey, lastErrorAt, loading, minElapsed, online, pending, retryTick])

  return (
    <div className="relative min-h-[55vh]">
      <div key={refreshKey} aria-hidden={loading || undefined} className={loading ? 'pointer-events-none select-none' : ''}>
        {children}
      </div>
      {loading && (
        <div className="absolute inset-0 z-20 min-h-full overflow-hidden rounded-2xl bg-slate-50">
          <div className="mx-auto w-full max-w-[1440px]">
            <PanelSkeleton kind={kind} />
          </div>
        </div>
      )}
    </div>
  )
}
