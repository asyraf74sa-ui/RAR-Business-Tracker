import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Pause, Play, RotateCcw } from 'lucide-react'
import { Dish, Icon, Press, Segments } from './ui.jsx'
import { MENU } from './menu.js'
import { World } from './world.js'
import { FOOD } from './menu.js'
import { renderer } from './renderer.js'
import { WIDTH, HEIGHT, DESKS, CAFE, stations } from './floors.js'

function shuffle(list) {
  const a = list.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const deal = (n) => {
  const batch = shuffle(MENU).slice(0, n)
  return shuffle([...batch, ...batch])
}
export function Memory({ g }) {
  const [board, reset] = useState(() => deal(6))
  const [opened, open] = useState([])
  const [won, match] = useState([])
  const [turns, move] = useState(0)
  const timer = useRef()
  const pairs = board.length / 2
  const best = g.live.entries['best:memory' + pairs]?.n
  const start = (n) => {
    clearTimeout(timer.current)
    open([])
    match([])
    move(0)
    reset(deal(n))
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  const flip = (index) => {
    if (won.includes(index) || opened.includes(index) || opened.length > 1) return
    g.audio.sound('halaman', 0.4)
    if (!opened.length) {
      open([index])
      return
    }
    const first = opened[0]
    move(turns + 1)
    if (board[index].id === board[first].id) {
      match([...won, index, first])
      open([])
      g.audio.sound('ting', 0.6)
      if (won.length + 2 === board.length) {
        g.stamp('memory', 'Dah jumpa semua pasangan!')
        if (!best || turns + 1 < best) g.live.save('best:memory' + pairs, { at: g.live.now, n: turns + 1 })
      }
    } else {
      open([first, index])
      timer.current = setTimeout(() => open([]), 850)
    }
  }
  return (
    <div className="hq-stack">
      <Segments
        label="Bilangan pasangan"
        options={[
          [4, '4 pasang'],
          [6, '6 pasang'],
          [10, '10 pasang'],
        ]}
        value={pairs}
        set={start}
      />
      <p>
        Buka dua kad setiap kali. Cuba ingat hidangan kat belakang kad tu dan cari pasangannya. Lagi sikit
        cubaan, lagi bagus.
      </p>
      <div className="hq-inline spread">
        <b>
          {won.length / 2} / {pairs} pasang
        </b>
        <small>
          {turns} cubaan · Rekod {best || '—'}
        </small>
      </div>
      <div className="hq-memory">
        {board.map((d, i) => {
          const show = won.includes(i) || opened.includes(i)
          return (
            <button
              key={i}
              type="button"
              disabled={won.includes(i)}
              className={show ? 'flipped' : ''}
              onClick={() => flip(i)}
              aria-label={show ? d.name : 'Kad ' + (i + 1)}
            >
              {show ? (
                <Dish item={d} size={86} />
              ) : (
                <span>
                  MR<span>/</span>RAR
                </span>
              )}
            </button>
          )
        })}
      </div>
      {won.length === board.length && (
        <div className="hq-note accent" role="status">
          <h3>Tahniah, bos!</h3>
          <p>
            Bos dah jumpa semua {pairs} pasangan dalam {turns} cubaan.
          </p>
        </div>
      )}
      <Press onClick={() => start(pairs)}>
        <RotateCcw /> Main semula
      </Press>
    </div>
  )
}
const clamp = (n, a, b) => Math.max(a, Math.min(n, b))
const serve = (points = [0, 0], direction = 1) => ({
  points,
  x: 210,
  y: 238,
  px: 210,
  ax: 210,
  aim: 210,
  vx: (Math.random() * 2 - 1) * 150,
  vy: direction * 248,
  wait: 0.68,
  spin: 0,
  rally: 0,
  best: 0,
})
export function Ping({ g }) {
  const recent = useRef(g)
  recent.current = g
  const [level, set] = useState(1)
  const [state, change] = useState('ready')
  const [points, score] = useState([0, 0])
  const [rally, count] = useState(0)
  const court = useRef(null)
  const ball = useRef(serve())
  const playing = state === 'play'
  const done = state === 'end'
  const result = points[0] > points[1]
  const pace = [165, 245, 340][level]
  const start = () => {
    if (playing) {
      change('pause')
      return
    }
    if (state !== 'pause') {
      ball.current = serve()
      score([0, 0])
      count(0)
    }
    change('play')
    court.current.focus({ preventScroll: true })
  }
  useEffect(() => {
    const canvas = court.current
    const c = canvas.getContext('2d')
    const held = new Set()
    let frame = 0,
      last = performance.now(),
      finished = false
    const paint = (b) => {
      c.setTransform(2, 0, 0, 2, 0, 0)
      const glow = c.createLinearGradient(0, 0, 0, 480)
      glow.addColorStop(0, '#123c4b')
      glow.addColorStop(0.5, '#256369')
      glow.addColorStop(1, '#135165')
      c.fillStyle = glow
      c.fillRect(0, 0, 420, 480)
      c.strokeStyle = '#deffef9a'
      c.lineWidth = 2
      c.strokeRect(9, 12, 402, 456)
      c.fillStyle = '#d4fff652'
      c.fillRect(209, 13, 2, 454)
      c.fillStyle = '#0d202dad'
      c.fillRect(0, 238, 420, 12)
      c.fillStyle = '#ebf5ef'
      c.fillRect(0, 237, 420, 3)
      for (let i = 3; i < 420; i += 5) c.fillRect(i, 240, 1, 4)
      const pad = (x, y, col) => {
        c.beginPath()
        c.roundRect(x - 44, y - 8, 88, 17, 8)
        c.fillStyle = '#0b1a2b'
        c.fill()
        c.beginPath()
        c.roundRect(x - 41, y - 9, 82, 13, 8)
        c.fillStyle = col
        c.fill()
        c.beginPath()
        c.roundRect(x - 34, y - 6, 68, 2, 2)
        c.fillStyle = '#ffffff70'
        c.fill()
      }
      pad(b.ax, 28, '#ff947e')
      pad(b.px, 452, '#ffda91')
      const h = 8 + Math.abs(Math.sin(((b.y - 35) / 405) * Math.PI)) * 10
      c.beginPath()
      c.ellipse(b.x + 3, b.y + 7, 10, 6, 0, 0, Math.PI * 2)
      c.fillStyle = '#00182078'
      c.fill()
      c.beginPath()
      c.arc(b.x, b.y - h * 0.36, 8.3 + h * 0.08, 0, Math.PI * 2)
      c.fillStyle = '#fff4d9'
      c.fill()
      c.beginPath()
      c.arc(b.x - 2, b.y - h * 0.36 - 2, 4.8, 0, Math.PI * 2)
      c.fillStyle = '#fff'
      c.fill()
    }
    const physics = (b, dt) => {
      const g = recent.current
      if (held.size)
        b.aim = clamp(
          b.aim + (Number(held.has('ArrowRight')) - Number(held.has('ArrowLeft'))) * 490 * dt,
          50,
          370
        )
      const prev = b.px
      b.px += clamp(b.aim - b.px, -dt * 1050, dt * 1050)
      b.ax = clamp(b.ax + clamp((b.vy < 0 ? b.x + b.vx * 0.052 : 210) - b.ax, -dt * pace, dt * pace), 50, 370)
      if (b.wait > 0) {
        b.wait -= dt
        return
      }
      b.x += b.vx * dt
      b.y += b.vy * dt
      if (b.x < 18 || b.x > 402) {
        b.vx *= -1
        b.x = clamp(b.x, 18, 402)
        g.audio.sound('klik', 0.24)
      }
      const us = b.vy > 0,
        bat = us ? b.px : b.ax
      if ((us ? b.y >= 435 && b.y < 449 : b.y <= 45 && b.y > 31) && Math.abs(b.x - bat) < 50) {
        b.vx = clamp(
          (b.x - bat) * 5.6 + (us ? ((b.px - prev) / dt) * 0.16 : Math.random() * 85 - 42),
          -355,
          355
        )
        b.vy = (us ? -1 : 1) * Math.min(565, Math.abs(b.vy) * 1.058)
        b.y = us ? 434 : 46
        b.rally++
        g.audio.sound(us ? 'klik' : 'ting', 0.34)
        count(b.rally)
      }
      if (b.y < 1 || b.y > 479) {
        const index = b.y < 1 ? 0 : 1
        const points = b.points.slice()
        points[index]++
        score(points)
        if (points[index] === 5) {
          finished = true
          change('end')
          if (index === 0) {
            g.stamp('ping', 'Bos menang pingpong!')
            g.audio.sound('loceng')
          }
          return
        }
        count(0)
        Object.assign(b, serve(points, index === 0 ? -1 : 1))
      }
    }
    const tick = (t) => {
      const b = ball.current
      let dt = Math.min(0.06, (t - last) / 1000)
      last = t
      while (dt > 0 && playing && !finished) {
        const sub = Math.min(dt, 1 / 180)
        physics(b, sub)
        dt -= sub
      }
      paint(b)
      if (playing && !finished) frame = requestAnimationFrame(tick)
    }
    const key = (e) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key) || !playing) return
      e.preventDefault()
      if (e.type === 'keydown') held.add(e.key)
      else held.delete(e.key)
    }
    const leave = () => {
      if (playing) change('pause')
    }
    const hide = () => {
      if (document.hidden) leave()
    }
    window.addEventListener('blur', leave)
    document.addEventListener('visibilitychange', hide)
    canvas.addEventListener('keydown', key)
    canvas.addEventListener('keyup', key)
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('blur', leave)
      document.removeEventListener('visibilitychange', hide)
      canvas.removeEventListener('keydown', key)
      canvas.removeEventListener('keyup', key)
    }
  }, [state, pace, playing])
  const aim = (e) => {
    const r = court.current.getBoundingClientRect()
    ball.current.aim = clamp(((e.clientX - r.left) / r.width) * 420, 50, 370)
  }
  return (
    <div className="hq-stack">
      {!playing && (
        <Segments
          value={level}
          label="Tahap lawan"
          options={[
            [0, 'Santai'],
            [1, 'Biasa'],
            [2, 'Mahir'],
          ]}
          set={(n) => {
            set(n)
            change('ready')
            ball.current = serve()
            score([0, 0])
            count(0)
          }}
        />
      )}
      <div className="hq-inline spread">
        <b>
          {g.team[0].name} · {points[0]}
        </b>
        <small>{rally} pukulan</small>
        <b>
          {points[1]} · {g.team[20].name}
        </b>
      </div>
      <div className="hq-court">
        <canvas
          aria-label="Meja pingpong. Gerakkan bet dengan jari atau kekunci anak panah kiri dan kanan."
          tabIndex={0}
          ref={court}
          width="840"
          height="960"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            aim(e)
          }}
          onPointerMove={aim}
        />
        {!playing && (
          <button aria-label={done ? 'Main lagi' : state === 'pause' ? 'Sambung' : 'Mula'} onClick={start}>
            <b>
              {done
                ? result
                  ? 'Bos menang!'
                  : g.team[20].name + ' menang!'
                : state === 'pause'
                  ? 'Rehat kejap'
                  : 'Siapa dapat 5 mata dulu, dia menang'}
            </b>
            <span>
              <Play />
              {done ? 'Main lagi' : state === 'pause' ? 'Sambung' : 'Mula'}
            </span>
          </button>
        )}
      </div>
      <small>Gerakkan bet kuning dengan jari, tetikus atau kekunci anak panah kiri dan kanan.</small>
      {playing && (
        <Press onClick={start}>
          <Pause /> Jeda
        </Press>
      )}
    </div>
  )
}
const story = [
  [
    1,
    524,
    'Pagi pertama',
    'Dulu saya selalu bayangkan macam mana rasanya masuk kerja di pejabat sendiri. Pagi ni, pintu lif terbuka. “Selamat pagi, bos!”',
  ],
  [
    2,
    541,
    'Jualan pertama',
    'Masih ingat lagi masa pesanan pertama masuk. Kecil je nilainya, tapi satu hari saya senyum.',
  ],
  [
    3,
    563,
    'Cukup tak stok?',
    '“Kira sekali lagi, bos.” Dulu semua saya buat sendiri. Sekarang dah ada kawan nak semak sama-sama.',
  ],
  [
    7,
    570,
    'Duduk semeja',
    'Paling saya suka bila ada yang angkat tangan dan cakap, “Bos, apa kata kita cuba cara ni pula?”',
  ],
  [
    4,
    637,
    'Di sebalik skrin',
    'Benda yang dulu kena buat sepuluh kali, sekarang tekan sekali je. Patutlah senyap satu sudut tu dari pagi tadi.',
  ],
  [
    5,
    749,
    'Makan ramai-ramai',
    '“Tak pedas pun,” katanya. Tengok-tengok dah tiga gelas air dia minum. Itulah masak lemak cili api Nogori.',
  ],
  [6, 814, 'Syukur', 'Dulu, tempat ni cuma ada dalam doa. Alhamdulillah.'],
  [
    9,
    908,
    'Satu lagi',
    'Katanya nak main pingpong satu pusingan je. Dah tiga kali kami dengar, “Sekali lagi, bos!”',
  ],
  [
    10,
    1095,
    'Di atas bumbung',
    'Dari sini nampak lampu Seremban satu-satu mula menyala. Tak sangka kita dah sampai sejauh ni.',
  ],
  [
    8,
    1145,
    'Sebelum balik',
    'Saya pandang sekejap meja yang dah kosong. Esok riuh balik tempat ni. Semoga rezeki kita semua sentiasa diberkati.',
  ],
]
export function Cinema({ g }) {
  const screen = useRef(null),
    latest = useRef(g)
  latest.current = g
  const [page, cut] = useState(0),
    [play, set] = useState(!g.gentle)
  const [stage] = useState(() => new World())
  const art = useRef(null)
  const [floor, minute, title, line] = story[page]
  useEffect(() => {
    const w = stage
    if (!art.current) art.current = renderer(screen.current)
    w.speed = 0
    w.meeting = false
    w.skip(minute)
    w.visit(floor)
    const chair = stations(floor, 'sofa')[0]
    if (floor === 7) {
      w.beginMeeting()
      w.arrive(w.owner)
      w.speaking = 3
    } else if (floor === 5) w.meal(FOOD.salai, null, CAFE[0])
    else if (floor === 6) w.near(chair, 'rehat', { seat: true })
    else if (floor === 8) w.near(DESKS[0], 'taip', { seat: true })
    else if (chair && floor !== 1) w.near(chair, 'baca', { seat: true })
    else w.go(floor, floor === 1 ? [852, 585] : [867, 788], 'lambai')
    if (w.owner.goal) w.arrive(w.owner)
    if (floor !== 6) latest.current.audio.sound('halaman', 0.22)
  }, [floor, minute, stage])
  useEffect(() => {
    let frame,
      prev = performance.now(),
      elapsed = 0
    const step = (t) => {
      frame = requestAnimationFrame(step)
      if (document.hidden) {
        prev = t
        return
      }
      if (t - prev < (latest.current.gentle ? 120 : 50)) return
      const dt = Math.min(0.1, (t - prev) * 0.001)
      prev = t
      if (play) {
        stage.update(dt)
        elapsed += dt
        if (elapsed >= 6.5) {
          if (page + 1 < story.length) cut(page + 1)
          else set(false)
        }
      }
      art.current(stage, {
        ...latest.current.visual,
        lighting: 'auto',
        hide: true,
        labels: false,
        hints: false,
        hover: null,
      })
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [stage, page, play])
  const change = (i) => cut((i + story.length) % story.length)
  return (
    <div className="hq-stack">
      <div className="hq-screen">
        <canvas ref={screen} width={WIDTH} height={HEIGHT} aria-label={title} />
      </div>
      <div className="hq-inline spread">
        <small>
          Sehari di Seremban · {page + 1} / {story.length}
        </small>
        <div className="hq-inline">
          <Icon label="Bab sebelumnya" onClick={() => change(page - 1)}>
            <ArrowLeft />
          </Icon>
          <Icon
            label={play ? 'Jeda' : 'Mainkan'}
            onClick={() => {
              if (!play && page === story.length - 1) cut(0)
              set(!play)
            }}
          >
            {play ? <Pause /> : <Play />}
          </Icon>
          <Icon label="Bab seterusnya" onClick={() => change(page + 1)}>
            <ArrowRight />
          </Icon>
        </div>
      </div>
      <h3>{title}</h3>
      <p>{line}</p>
    </div>
  )
}
