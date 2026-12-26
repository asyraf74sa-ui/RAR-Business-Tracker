import { useEffect, useRef, useState } from 'react'
import { Focus, Minus, Plus, Scan } from 'lucide-react'
import { renderer } from './renderer.js'
import { WIDTH as W, HEIGHT as H, PLACES, roomArt } from './floors.js'
import { FLOORS } from './team.js'

const clamp = (x, min, max) => Math.min(max, Math.max(min, x))
const distance = ([a, b]) => Math.hypot(a.x - b.x, a.y - b.y)
const bindings = {
  w: 'up',
  a: 'left',
  s: 'down',
  d: 'right',
  arrowup: 'up',
  arrowleft: 'left',
  arrowdown: 'down',
  arrowright: 'right',
}

export default function Stage({ game: g }) {
  const { w, audio } = g
  const canvas = useRef(null),
    viewport = useRef(null),
    mini = useRef(null)
  const current = useRef(g)
  current.current = g
  const controls = useRef({})
  const [zoom, setZoom] = useState(100)
  useEffect(() => {
    const plane = viewport.current,
      screen = canvas.current
    const render = renderer(screen)
    let frame = 0,
      last = performance.now(),
      hover = null,
      moved = false,
      anchor = 0
    let viewWidth = 0,
      viewHeight = 0,
      fit = 1,
      ratio = 1,
      initial = true,
      camX = W / 2,
      camY = H / 2,
      follow = true,
      lastFloor = 0
    let lastView = '',
      pinch = false,
      attendance = -1,
      camera
    const roomView = () =>
      !w.meeting && viewWidth / viewHeight < 1.23 ? Math.min(viewHeight / H, fit * 4.45) : fit
    const tips = new Map()
    const focus = () => {
      camX = w.owner.x
      camY = w.owner.y - 118
      follow = true
    }
    const resize = () => {
      const width = Math.max(1, plane.clientWidth),
        height = Math.max(1, plane.clientHeight)
      const change = Math.abs(width - viewWidth) > 60 || Math.abs(height - viewHeight) > 80
      viewWidth = width
      viewHeight = height
      const z = ratio / fit
      fit = Math.min(width / W, height / H)
      if (initial || change) {
        ratio = roomView()
        focus()
      } else ratio = fit * z
      initial = false
      sync()
    }
    const sync = () => {
      const width = W * ratio,
        height = H * ratio
      const xb = Math.min(W / 2, viewWidth / (ratio * 2)),
        yb = Math.min(H / 2, viewHeight / (ratio * 2))
      camX = clamp(camX, xb, W - xb)
      camY = clamp(camY, yb, H - yb)
      const dx = Math.round(viewWidth / 2 - camX * ratio),
        dy = Math.round(viewHeight / 2 - camY * ratio)
      const scene = roomArt(w.floor, w.minute, current.current.prefs.lighting)
      const next = `${scene} ${dx} ${dy} ${width} ${height} ${w.floor} ${viewWidth} ${viewHeight} ${window.devicePixelRatio}`
      if (next === lastView) return
      lastView = next
      // Rasterize only the visible slice. A phone at 4x zoom still gets crisp
      // faces and text without allocating a 6,000 px-wide offscreen canvas.
      const cw = Math.min(width, viewWidth),
        ch = Math.min(height, viewHeight)
      if (cw + 2 < viewWidth || ch + 2 < viewHeight) plane.style.setProperty('--surround', `url(${scene})`)
      else plane.style.removeProperty('--surround')
      const density = Math.min(
        Math.sqrt(4_100_000 / (cw * ch)),
        Math.max(1, window.devicePixelRatio || 1, Math.min(1.75, 1 / ratio))
      )
      const pw = Math.max(1, Math.round(cw * density)),
        ph = Math.max(1, Math.round(ch * density))
      if (screen.width !== pw) screen.width = pw
      if (screen.height !== ph) screen.height = ph
      screen.style.width = cw + 'px'
      screen.style.height = ch + 'px'
      screen.style.transform = `translate3d(${Math.max(0, dx)}px,${Math.max(0, dy)}px,0)`
      const ox = Math.min(0, dx),
        oy = Math.min(0, dy)
      camera = {
        ox,
        oy,
        transform: [(ratio * pw) / cw, 0, 0, (ratio * ph) / ch, (ox * pw) / cw, (oy * ph) / ch],
      }
      const map = mini.current
      if (map) {
        map.style.display = ratio > fit * 1.08 ? 'block' : 'none'
        map.style.backgroundImage = `url(${scene})`
        const box = map.firstElementChild
        box.style.width = (xb * 200) / W + '%'
        box.style.height = (yb * 200) / H + '%'
        box.style.left = ((camX - xb) * 100) / W + '%'
        box.style.top = ((camY - yb) * 100) / H + '%'
      }
      setZoom(Math.round((ratio / fit) * 100))
    }
    const scale = (factor) => {
      ratio = clamp(ratio * factor, fit, fit * 4.5)
      if (follow) focus()
      sync()
    }
    controls.current = {
      plus: () => scale(1.28),
      minus: () => scale(1 / 1.28),
      fit: () => scale(0.01),
      focus: () => {
        current.current.stopTracking()
        focus()
        if (ratio <= fit * 1.08) scale(viewWidth < 700 ? 2.2 : 1.6)
        sync()
      },
    }
    const point = (e) => {
      const rect = screen.getBoundingClientRect()
      return { x: (e.clientX - rect.left - camera.ox) / ratio, y: (e.clientY - rect.top - camera.oy) / ratio }
    }
    const down = (e) => {
      if (e.button > 0) return
      if (!tips.size) {
        pinch = false
        moved = false
      }
      screen.setPointerCapture(e.pointerId)
      tips.set(e.pointerId, { x: e.clientX, y: e.clientY, downX: e.clientX, downY: e.clientY })
      if (tips.size === 2) {
        anchor = distance([...tips.values()])
        pinch = true
        moved = true
        hover = null
      }
    }
    const move = (e) => {
      const p = tips.get(e.pointerId)
      if (!p) {
        if (e.pointerType === 'mouse') {
          const xy = point(e)
          hover = render.pick(w, xy.x, xy.y)
          screen.style.cursor = hover ? 'pointer' : 'grab'
        }
        return
      }
      const dx = e.clientX - p.x,
        dy = e.clientY - p.y
      p.x = e.clientX
      p.y = e.clientY
      if (Math.hypot(p.downX - p.x, p.downY - p.y) > 6) moved = true
      if (!moved) return
      if (current.current.lookAt) current.current.stopTracking()
      follow = false
      hover = null
      screen.style.cursor = 'grabbing'
      if (tips.size >= 2) {
        const d = distance([...tips.values()])
        if (anchor > 4) scale(d / anchor)
        anchor = d
      } else if (!pinch) {
        camX -= dx / ratio
        camY -= dy / ratio
      }
      sync()
    }
    const up = (e) => {
      const id = e.pointerId
      if (!tips.has(id)) return
      tips.delete(id)
      screen.style.cursor = 'grab'
      if (moved || pinch || e.type !== 'pointerup' || current.current.blocked) return
      const { x, y } = point(e)
      const o = render.pick(w, x, y)
      hover = null
      if (o) current.current.interact(o)
      else {
        follow = true
        w.go(w.floor, [x, y])
        current.current.onMove()
      }
    }
    const wheel = (e) => {
      if (e.ctrlKey || e.metaKey) return
      e.preventDefault()
      scale(e.deltaY > 0 ? 1 / 1.1 : 1.1)
    }
    const over = () => {
      hover = null
    }
    const clearKeys = () => {
      w.keys.clear()
      hover = null
    }
    const visibility = () => {
      last = performance.now()
      clearKeys()
      audio.visibility()
    }
    const keydown = (e) => {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.target.closest('input,select,textarea,[contenteditable="true"]')
      )
        return
      if (current.current.blocked) {
        if (!e.repeat && !current.current.panel && w.meeting && e.key === 'Escape') {
          e.preventDefault()
          current.current.leaveMeeting()
        }
        return
      }
      const key = e.key.toLowerCase(),
        dir = bindings[key]
      if (dir) {
        e.preventDefault()
        w.keys.add(dir)
        follow = true
        audio.unlock()
        if (!e.repeat) current.current.onMove()
      } else if (!e.repeat) {
        if (key === 'e') {
          const nearest = PLACES[w.floor]
            .map((o) => ({ o, d: Math.hypot(w.owner.x - o.point[0], w.owner.y - o.point[1]) }))
            .sort((a, b) => a.d - b.d)[0]
          current.current.interact(nearest.o)
        }
        if (key === 'l') current.current.open('lift')
        if (key === 'm') current.current.open('audio')
        if (key === 't') current.current.open('team')
        if (key === 'j') current.current.open('agenda')
        if (key === 'f') current.current.toggleFull()
        if (key === '?') current.current.open('guide')
        if (key === '+' || key === '=') scale(1.25)
        if (key === '-') scale(0.8)
        if (key === '0') scale(0.01)
        if (key === 'escape') current.current.escape()
      }
    }
    const keyup = (e) => w.keys.delete(bindings[e.key.toLowerCase()])
    const tick = (now) => {
      frame = requestAnimationFrame(tick)
      if (document.hidden) return
      const state = current.current
      if (now - last < (state.gentle ? 75 : 31)) return
      const dt = Math.min(0.12, (now - last) * 0.001)
      last = now
      if (state.blocked) clearKeys()
      if (w.floor !== lastFloor) {
        if (lastFloor) ratio = roomView()
        lastFloor = w.floor
        focus()
        hover = null
      }
      if (state.lookAt) {
        const a = w.actors[state.lookAt]
        if (a.floor === w.floor && !tips.size) {
          camX = a.x
          camY = a.y - 130
          follow = false
        }
      }
      if (state.follow.current) {
        state.follow.current = false
        follow = true
      }
      w.update(dt)
      if (!w.meeting) attendance = -1
      if (w.meeting && w.occupied !== attendance) {
        if (attendance < 0) {
          ratio = fit
          camX = W / 2
          camY = H / 2
          follow = false
        }
        attendance = w.occupied
        state.update()
      }
      if (follow && !tips.size) {
        const k = 1 - Math.exp(-7 * dt)
        const friend = w.owner.goal?.after?.companion
        const together = friend && w.actors[friend].goal?.floor === w.floor && w.owner.seat
        const x = together ? (w.owner.x + w.actors[friend].goal.point[0]) * 0.5 : w.owner.x
        camX += (x - camX) * k
        camY += (w.owner.y - 134 - camY) * k
      }
      if (w.meeting && !state.panel && !tips.size && !w.owner.path.length && follow) {
        camX = W / 2
        camY = H / 2
        follow = false
      }
      sync()
      audio.tick(w)
      const opts = { ...state.visual, hover, bands: w.floor === 9 ? audio.bands() : null }
      render(w, opts, camera)
    }
    const obs = new ResizeObserver(resize)
    obs.observe(plane)
    const events = [
      [screen, 'pointerdown', down],
      [screen, 'pointermove', move],
      [screen, 'pointerup', up],
      [screen, 'pointercancel', up],
      [screen, 'lostpointercapture', up],
      [screen, 'pointerleave', over],
      [screen, 'wheel', wheel],
      [window, 'keydown', keydown],
      [window, 'keyup', keyup],
      [window, 'blur', clearKeys],
      [document, 'visibilitychange', visibility],
    ]
    for (const [el, event, fn] of events) el.addEventListener(event, fn, { passive: false })
    resize()
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      obs.disconnect()
      for (const [el, event, fn] of events) el.removeEventListener(event, fn)
      clearKeys()
    }
  }, [audio, w])
  return (
    <div className="hq-stage" ref={viewport} data-room={w.floor}>
      <canvas
        ref={canvas}
        width={W}
        height={H}
        tabIndex={0}
        aria-label={`${FLOORS[w.floor][0]}. Tekan lantai atau guna anak panah untuk berjalan. Tekan E untuk guna barang terdekat.`}
      />
      <button
        ref={mini}
        className="hq-map"
        title="Seluruh tingkat"
        aria-label="Seluruh tingkat"
        onClick={() => controls.current.fit?.()}
      >
        <i />
      </button>
      <div className="hq-zoom">
        <button
          aria-label="Zum keluar"
          title="Zum keluar"
          disabled={zoom < 102}
          onClick={() => controls.current.minus()}
        >
          <Minus />
        </button>
        <button
          aria-label="Tunjuk satu tingkat penuh"
          title="Tunjuk satu tingkat penuh"
          onClick={() => controls.current.fit()}
        >
          <Scan />
        </button>
        <button
          aria-label="Zum masuk"
          title="Zum masuk"
          disabled={zoom > 447}
          onClick={() => controls.current.plus()}
        >
          <Plus />
        </button>
        <button aria-label="Cari watak saya" title="Cari watak saya" onClick={() => controls.current.focus()}>
          <Focus />
        </button>
      </div>
    </div>
  )
}

export function useFullscreen() {
  const [immersive, setImmersive] = useState(false)
  const [fallback, setFallback] = useState(false)
  useEffect(() => {
    const native = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement)
    const change = () => {
      setImmersive(native())
      setFallback(false)
    }
    document.addEventListener('fullscreenchange', change)
    document.addEventListener('webkitfullscreenchange', change)
    return () => {
      document.removeEventListener('fullscreenchange', change)
      document.removeEventListener('webkitfullscreenchange', change)
      if (native())
        (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {})
    }
  }, [])
  async function toggleFull() {
    const root = document.documentElement
    const fullscreen = root.requestFullscreen || root.webkitRequestFullscreen
    const exit = document.exitFullscreen || document.webkitExitFullscreen
    const active = document.fullscreenElement || document.webkitFullscreenElement
    if (active || immersive) {
      if (active)
        try {
          await exit.call(document)
        } catch {
          /* Restore controls even if browser changes mode first. */
        }
      setImmersive(false)
      setFallback(false)
      return
    }
    try {
      if (!fullscreen) throw new Error('Skrin penuh tak tersedia')
      await fullscreen.call(root, { navigationUI: 'hide' })
      setFallback(false)
      setImmersive(true)
    } catch {
      setFallback(true)
      setImmersive(true)
    }
  }
  return { immersive, fallback, toggleFull }
}
