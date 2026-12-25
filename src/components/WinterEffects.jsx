import { useEffect, useRef } from 'react'

const MAX_FLAKES = 78
const ACTIVE_FLAKES = 18
const SNOW_SURFACES = '.btn-primary, .btn-ghost, .btn-light, .site-nav-link, .app-sidebar, .app-topbar, .clay-auth-card, [data-winter-snow]'
const LIGHT_COLORS = ['#ff5d73', '#ffd23f', '#45d483', '#41c7ed', '#a78bfa', '#ff84c6']

function isNewYearSeason(date) {
  const month = date.getMonth()
  return month === 11 || (month === 0 && date.getDate() <= 10)
}

function makeFlake(width, height) {
  return {
    x: Math.random() * width,
    y: Math.random() * height,
    radius: Math.random() < 0.06 ? 2.2 + Math.random() * 1.8 : 0.8 + Math.random() * 1.2,
    alpha: 0.35 + Math.random() * 0.55,
    speed: 0.35 + Math.random() * 0.8,
    drift: 0.2 + Math.random() * 0.45,
    phase: Math.random() * Math.PI * 2,
    settled: false,
    resting: null,
    surface: null,
    surfaceOffset: 0
  }
}

function resetFlake(flake, width, height) {
  flake.x = Math.random() * width
  flake.y = -8 - Math.random() * Math.min(height * 0.15, 140)
  flake.settled = false
  flake.resting = null
  flake.surface = null
}

export default function WinterEffects() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return undefined

    const root = document.documentElement
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reducedMotion = motionPreference.matches
    let width = window.innerWidth
    let height = window.innerHeight
    let frameId = 0
    let lastFrame = 0
    let lastSurfaceScan = 0
    let lastSpawn = 0
    let surfacesDirty = true
    let surfaces = []
    let surfaceRects = new Map()
    let pointerDrag = null
    let suppressNextClick = false
    let disposed = false
    const flakes = Array.from({ length: MAX_FLAKES }, () => makeFlake(width, height))

    function resizeCanvas() {
      width = window.innerWidth
      height = window.innerHeight
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.round(width * pixelRatio)
      canvas.height = Math.round(height * pixelRatio)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
      surfacesDirty = true
      refreshSurfaces(performance.now(), true)
      draw()
    }

    function refreshSurfaces(time, force = false) {
      if (!force && !surfacesDirty && time - lastSurfaceScan < 650) return
      surfaces = Array.from(document.querySelectorAll(SNOW_SURFACES))
        .map((element) => ({ element, rect: element.getBoundingClientRect() }))
        .filter(({ element, rect }) => (
          element.isConnected &&
          rect.width > 36 &&
          rect.height > 22 &&
          rect.bottom > 0 &&
          rect.top < height
        ))
        .slice(0, 64)
      surfaceRects = new Map(surfaces.map(({ element, rect }) => [element, rect]))
      surfacesDirty = false
      lastSurfaceScan = time

      flakes.forEach((flake) => {
        if (!flake.surface) return
        const rect = surfaceRects.get(flake.surface)
        if (!rect) {
          flake.surface = null
          flake.settled = false
          flake.resting = null
          return
        }
        flake.x = rect.left + flake.surfaceOffset
        flake.y = rect.top + 0.5
      })
    }

    function draw() {
      context.clearRect(0, 0, width, height)
      const lightMode = root.dataset.theme === 'light'
      context.lineWidth = 0.6
      context.shadowBlur = lightMode ? 3 : 2
      context.shadowColor = lightMode ? 'rgba(76, 29, 149, 0.48)' : 'rgba(255, 255, 255, 0.42)'
      const settledOnSurfaces = new Map()

      flakes.forEach((flake) => {
        context.globalAlpha = flake.alpha
        context.fillStyle = lightMode ? '#fff' : '#f4f8ff'
        context.strokeStyle = lightMode ? 'rgba(76, 29, 149, 0.28)' : 'rgba(255, 255, 255, 0.46)'
        context.beginPath()
        context.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2)
        context.fill()
        if (lightMode) context.stroke()
        if (flake.surface) {
          const positions = settledOnSurfaces.get(flake.surface) || []
          positions.push(flake.x)
          settledOnSurfaces.set(flake.surface, positions)
        }
      })

      context.globalAlpha = 1
      context.fillStyle = lightMode ? 'rgba(255, 255, 255, 0.94)' : 'rgba(248, 252, 255, 0.92)'
      settledOnSurfaces.forEach((positions, element) => {
        const rect = surfaceRects.get(element)
        if (!rect) return
        const center = positions.reduce((sum, position) => sum + position, 0) / positions.length
        const capWidth = Math.min(10 + positions.length * 3, 34)
        const capHeight = Math.min(1.5 + positions.length * 0.35, 4)
        const left = Math.max(rect.left + 1, center - capWidth / 2)
        const right = Math.min(rect.right - 1, center + capWidth / 2)
        const top = rect.top + 0.5
        context.beginPath()
        context.moveTo(left, top + capHeight)
        context.quadraticCurveTo(center, top - 0.5, right, top + capHeight)
        context.lineTo(right, top + capHeight + 0.5)
        context.lineTo(left, top + capHeight + 0.5)
        context.closePath()
        context.fill()
      })
      context.shadowBlur = 0
    }

    function animate(time) {
      if (disposed || reducedMotion) return
      if (time - lastFrame < 32) {
        frameId = window.requestAnimationFrame(animate)
        return
      }
      const step = Math.min((time - (lastFrame || time - 16)) / 16, 2)
      lastFrame = time
      refreshSurfaces(time)

      let activeCount = 0
      flakes.forEach((flake) => {
        if (flake.surface) {
          const rect = surfaceRects.get(flake.surface)
          if (rect) {
            flake.x = rect.left + flake.surfaceOffset
            flake.y = rect.top + 0.5
            return
          }
          flake.surface = null
          flake.settled = false
        }

        if (flake.settled) {
          return
        }

        activeCount += 1
        const previousY = flake.y
        flake.x += Math.sin(time * 0.0007 + flake.phase) * flake.drift * step
        flake.y += flake.speed * step

        if (flake.x < -4) flake.x = width + 3
        if (flake.x > width + 4) flake.x = -3

        const surface = surfaces.find(({ rect }) => (
          flake.x >= rect.left + flake.radius &&
          flake.x <= rect.right - flake.radius &&
          previousY + flake.radius <= rect.top &&
          flake.y + flake.radius >= rect.top
        ))
        if (surface) {
          flake.settled = true
          flake.resting = 'surface'
          flake.surface = surface.element
          flake.surfaceOffset = flake.x - surface.rect.left
          flake.y = surface.rect.top + 0.5
        } else if (flake.y > height + 8) {
          resetFlake(flake, width, height)
        }
      })

      if (activeCount < ACTIVE_FLAKES && time - lastSpawn > 800) {
        const collected = flakes.find((flake) => flake.resting === 'surface')
        if (collected) {
          resetFlake(collected, width, height)
          lastSpawn = time
        }
      }

      draw()
      frameId = window.requestAnimationFrame(animate)
    }

    function onPointerDown(event) {
      if (event.button !== 0 || event.pointerType === 'touch') return
      let nearest = null
      let nearestDistance = 15
      flakes.forEach((flake) => {
        const distance = Math.hypot(flake.x - event.clientX, flake.y - event.clientY)
        if (distance <= nearestDistance) {
          nearest = flake
          nearestDistance = distance
        }
      })
      if (nearest) {
        pointerDrag = {
          pointerId: event.pointerId,
          flake: nearest,
          startX: event.clientX,
          startY: event.clientY,
          moved: false
        }
      }
    }

    function onPointerMove(event) {
      if (!pointerDrag) {
        if (event.pointerType === 'touch') return
        const overSnow = flakes.some((flake) => Math.hypot(flake.x - event.clientX, flake.y - event.clientY) <= 15)
        root.classList.toggle('winter-snow-grabbable', overSnow)
        return
      }
      if (pointerDrag.pointerId !== event.pointerId) return
      const distance = Math.hypot(event.clientX - pointerDrag.startX, event.clientY - pointerDrag.startY)
      if (!pointerDrag.moved && distance < 4) return
      pointerDrag.moved = true
      event.preventDefault()
      pointerDrag.flake.x = event.clientX
      pointerDrag.flake.y = event.clientY
      pointerDrag.flake.surface = null
      pointerDrag.flake.settled = true
      pointerDrag.flake.resting = 'drag'
      root.classList.add('winter-snow-dragging')
      window.getSelection()?.removeAllRanges()
      draw()
    }

    function onPointerUp(event) {
      if (!pointerDrag || pointerDrag.pointerId !== event.pointerId) return
      if (pointerDrag.moved) {
        suppressNextClick = true
        window.requestAnimationFrame(() => { suppressNextClick = false })
      }
      pointerDrag.flake.surface = null
      pointerDrag.flake.settled = pointerDrag.moved
      if (!pointerDrag.moved) pointerDrag.flake.resting = null
      pointerDrag = null
      root.classList.remove('winter-snow-dragging')
      root.classList.remove('winter-snow-grabbable')
      draw()
    }

    function onClick(event) {
      if (!suppressNextClick) return
      suppressNextClick = false
      event.preventDefault()
      event.stopPropagation()
      event.stopImmediatePropagation()
    }

    function onScroll() {
      surfacesDirty = true
      if (reducedMotion) {
        refreshSurfaces(performance.now(), true)
        draw()
      }
    }

    function onMotionPreferenceChange(event) {
      reducedMotion = event.matches
      window.cancelAnimationFrame(frameId)
      lastFrame = 0
      if (reducedMotion) draw()
      else frameId = window.requestAnimationFrame(animate)
    }

    function onThemeChange() {
      draw()
    }

    const themeObserver = new MutationObserver(onThemeChange)
    themeObserver.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    motionPreference.addEventListener('change', onMotionPreferenceChange)
    window.addEventListener('resize', resizeCanvas)
    window.addEventListener('scroll', onScroll, { capture: true, passive: true })
    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('pointermove', onPointerMove, { capture: true, passive: false })
    window.addEventListener('pointerup', onPointerUp, true)
    window.addEventListener('pointercancel', onPointerUp, true)
    window.addEventListener('click', onClick, true)

    resizeCanvas()
    refreshSurfaces(performance.now(), true)
    if (!reducedMotion) frameId = window.requestAnimationFrame(animate)

    return () => {
      disposed = true
      window.cancelAnimationFrame(frameId)
      root.classList.remove('winter-snow-dragging')
      root.classList.remove('winter-snow-grabbable')
      themeObserver.disconnect()
      motionPreference.removeEventListener('change', onMotionPreferenceChange)
      window.removeEventListener('resize', resizeCanvas)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('pointermove', onPointerMove, true)
      window.removeEventListener('pointerup', onPointerUp, true)
      window.removeEventListener('pointercancel', onPointerUp, true)
      window.removeEventListener('click', onClick, true)
    }
  }, [])

  if (!isNewYearSeason(new Date())) return null

  const lights = Array.from({ length: 14 }, (_, index) => {
    const position = index / 13
    const wave = Math.sin(position * Math.PI)
    return {
      left: `${4 + position * 92}%`,
      top: `${7 + wave * 11}px`,
      color: LIGHT_COLORS[index % LIGHT_COLORS.length],
      delay: `${index * -0.19}s`
    }
  })

  return (
    <>
      <div className="winter-garland" aria-hidden="true">
        <svg className="winter-garland-wire" viewBox="0 0 1000 34" preserveAspectRatio="none">
          <path d="M0 3 C170 30 310 -2 500 18 S820 34 1000 5" />
        </svg>
        {lights.map((light, index) => (
          <span
            key={index}
            className="winter-garland-bulb"
            style={{
              left: light.left,
              top: light.top,
              '--bulb-color': light.color,
              '--blink-delay': light.delay
            }}
          />
        ))}
      </div>
      <canvas
        ref={canvasRef}
        className="winter-snow-canvas"
        aria-hidden="true"
      />
    </>
  )
}
