import { useEffect, useRef, useState } from 'react'

const CENTERS = Array.from({ length: 9 }, (_, index) => ({
  x: 50 + (index % 3) * 100,
  y: 50 + Math.floor(index / 3) * 100
}))

function nearestDot(x, y, exclude = []) {
  let bestIndex = -1
  let bestDistance = Infinity
  CENTERS.forEach((center, index) => {
    if (exclude.includes(index)) return
    const distance = Math.hypot(center.x - x, center.y - y)
    if (distance < bestDistance && distance <= 58) {
      bestDistance = distance
      bestIndex = index
    }
  })
  return bestIndex
}

export default function PatternLock({ onSelect, onComplete, clearSignal = 0, disabled = false, dark = false }) {
  const containerRef = useRef(null)
  const selectedRef = useRef([])
  const drawingRef = useRef(false)
  const [selected, setSelected] = useState([])
  const [cursor, setCursor] = useState(null)

  const publish = (next) => {
    selectedRef.current = next
    setSelected(next)
    if (onSelect) onSelect(next)
  }

  useEffect(() => {
    publish([])
    setCursor(null)
    drawingRef.current = false
  }, [clearSignal])

  const pointFromEvent = (event) => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect?.width || !rect?.height) return null
    return {
      x: ((event.clientX - rect.left) / rect.width) * 300,
      y: ((event.clientY - rect.top) / rect.height) * 300
    }
  }

  const handlePointerDown = (event) => {
    if (disabled) return
    const point = pointFromEvent(event)
    if (!point) return
    const index = nearestDot(point.x, point.y)
    if (index < 0) return
    event.preventDefault()
    drawingRef.current = true
    if (containerRef.current?.setPointerCapture) {
      try { containerRef.current.setPointerCapture(event.pointerId) } catch { /* ignore */ }
    }
    setCursor(point)
    publish([index])
  }

  const handlePointerMove = (event) => {
    if (disabled || !drawingRef.current) return
    const point = pointFromEvent(event)
    if (!point) return
    setCursor(point)
    const next = [...selectedRef.current]
    const index = nearestDot(point.x, point.y, next)
    if (index >= 0) publish([...next, index])
  }

  const finish = () => {
    if (!drawingRef.current) return
    drawingRef.current = false
    setCursor(null)
    const pattern = selectedRef.current
    if (pattern.length && onComplete) onComplete(pattern)
  }

  const linePoints = selected.map((index) => `${CENTERS[index].x},${CENTERS[index].y}`)
  if (drawingRef.current && cursor && selected.length) linePoints.push(`${cursor.x},${cursor.y}`)

  return (
    <div
      ref={containerRef}
      role="application"
      aria-label="9 nuqtali naqsh"
      className={`relative mx-auto aspect-square w-full max-w-[280px] touch-none select-none ${disabled ? 'pointer-events-none opacity-60' : 'cursor-pointer'}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finish}
      onPointerCancel={finish}
    >
      <svg viewBox="0 0 300 300" className="pointer-events-none absolute inset-0 h-full w-full">
        {linePoints.length > 1 && (
          <polyline
            points={linePoints.join(' ')}
            fill="none"
            stroke="#38bdf8"
            strokeWidth="10"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.85"
          />
        )}
      </svg>
      {CENTERS.map((center, index) => {
        const active = selected.includes(index)
        const order = selected.indexOf(index) + 1
        return (
          <span
            key={index}
            className={`pointer-events-none absolute grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 text-[11px] font-extrabold transition-all duration-100 ${
              active
                ? 'scale-110 border-[#38bdf8] bg-[#38bdf8] text-white shadow-lg shadow-sky-400/40'
                : dark
                  ? 'border-white/25 bg-white/10 text-transparent'
                  : 'border-slate-300 bg-white text-transparent'
            }`}
            style={{ left: `${(center.x / 300) * 100}%`, top: `${(center.y / 300) * 100}%` }}
          >
            {active ? order : ''}
          </span>
        )
      })}
    </div>
  )
}
