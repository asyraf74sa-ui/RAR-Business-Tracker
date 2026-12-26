import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowUpDown,
  Armchair,
  AudioLines,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronRight,
  CircleHelp,
  CirclePause,
  CirclePlay,
  ClipboardCheck,
  CloudRain,
  Coffee,
  Flower2,
  Headphones,
  Laptop,
  Minimize,
  MoonStar,
  Package,
  Presentation,
  Settings2,
  Sparkles,
  Sun,
  Users,
  Utensils,
  X,
  LocateFixed,
  Timer,
  ChevronDown,
  Maximize,
  BookOpen,
} from 'lucide-react'
import Stage, { useFullscreen } from './Stage.jsx'
import { OfficeAudio, deviceMix, TRACKS } from './audio.js'
import { actualTime } from './briefing.js'
import { currentBook } from './library.js'
import { nightScene } from './floors.js'
import { FLOORS, makeTeam, timeText, activities } from './team.js'
import { FOOD } from './menu.js'
import { World } from './world.js'
import { useOffice } from './useOffice.js'
import { CloudState, Face, Icon, slots } from './ui.jsx'
import Panels from './Panels.jsx'
import { Session } from './Meetings.jsx'
import './office.css'

const floorIcons = [
  null,
  Building2,
  ChartNoAxesCombined,
  Package,
  Laptop,
  Coffee,
  MoonStar,
  Presentation,
  BriefcaseBusiness,
  Armchair,
  Flower2,
]
export function Elevator({ g }) {
  return (
    <nav className="hq-lift" aria-label="Tingkat pejabat">
      {FLOORS.slice(1).map(([label, desc], i) => {
        const n = i + 1,
          Glyph = floorIcons[n]
        const count = g.w.actors.filter((a) => a.floor === n && a.id).length
        return (
          <button
            key={label}
            onClick={() => g.visit(n)}
            title={desc}
            aria-current={g.w.floor === n ? 'location' : undefined}
          >
            <span>{String(n).padStart(2, '0')}</span>
            <Glyph />
            <b>{label}</b>
            {count > 0 && <i>{count}</i>}
          </button>
        )
      })}
    </nav>
  )
}
const pick = (entries, type) =>
  Object.fromEntries(
    Object.entries(entries)
      .filter(([k]) => k.startsWith(type + ':'))
      .map(([k, v]) => [k.split(':')[1], v])
  )
const loadPref = () => {
  try {
    return JSON.parse(localStorage.getItem('office-appearance') || '{}') || {}
  } catch {
    return {}
  }
}
export default function Headquarters({ user, data, onExit, onNavigate }) {
  const live = useOffice(user, data)
  const team = useMemo(() => makeTeam(user, pick(live.entries, 'avatar')), [user, live.entries])
  const recent = useRef({})
  const follow = useRef(false)
  const [w] = useState(() => new World((...args) => recent.current.event?.(...args)))
  const [sound, setSound] = useState(() => {
    const { mix, effects } = loadPref()
    return deviceMix({ ...mix, effects })
  })
  const [audio] = useState(
    () =>
      new OfficeAudio(
        (id) => {
          recent.current.notice?.('Bunyi tak keluar. Cuba tekan sekali lagi.')
          if (TRACKS.some((t) => t.id === id)) setSound((prev) => ({ ...prev, playing: false }))
        },
        () => setSound((prev) => ({ ...prev, track: (prev.track + 1) % TRACKS.length }))
      )
  )
  const [panel, setPanel] = useState(null)
  const [session, setSession] = useState(null)
  const [tip, setTip] = useState(null)
  const [aim, setAim] = useState(0)
  const [hint, setHint] = useState(true)
  const [focusEnd, setFocusEnd] = useState(null)
  const [prefs, setPrefs] = useState(() => ({
    labels: true,
    hide: false,
    hints: false,
    gentle: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    ...loadPref(),
  }))
  const { immersive, fallback, toggleFull } = useFullscreen()
  const [, tick] = useState(0)
  const update = () => tick((i) => i + 1)
  const tipTimeout = useRef()
  const floorTimeout = useRef()
  const restored = useRef(false),
    changed = useRef(false)
  const activeVisit = useRef(0),
    savedVisit = useRef(''),
    restoring = useRef(false)
  const conversations = useRef({})
  const closeGuard = useRef(null)
  const entrance = useRef(null)
  const adjust = (change) => {
    const next = { ...prefs, ...change }
    setPrefs(next)
    try {
      localStorage.setItem('office-appearance', JSON.stringify({ ...loadPref(), ...change }))
    } catch {
      /* optional */
    }
  }
  const configure = (change) => {
    if (change.effects != null) adjust({ effects: change.effects })
    audio.unlock()
    if (audio.blocked) notice('Peranti ni tak dapat mainkan bunyi.')
    setSound((prev) => ({ ...prev, ...change }))
  }
  function notice(text, go = null, duration = 3600) {
    clearTimeout(tipTimeout.current)
    setTip({ text, go })
    tipTimeout.current = setTimeout(() => setTip(null), duration)
  }
  function checkpoint() {
    if (!restored.current || restoring.current) return
    // A background tab must never overwrite a newer visit from a phone.
    if (!changed.current && (Date.now() > activeVisit.current || !document.hasFocus())) return
    const minute = Math.floor(w.minute)
    const key = [w.day, w.floor, minute].join('.')
    if (savedVisit.current !== key) {
      savedVisit.current = key
      live.save('day:shift', { minute, day: Math.min(9999, w.day), floor: w.floor, at: live.now })
    }
    changed.current = false
  }
  function event(type, key, level) {
    if (restoring.current) return
    if (type === 'sound') audio.sound(key, level)
    if (type === 'gathering') {
      audio.sound('loceng', 0.34)
      notice('Semua tengah berkumpul kat tingkat 7. Jom?', 'agenda', 14000)
    }
    if (type === 'time') {
      changed.current = true
      checkpoint()
    }
    if (type === 'floor') {
      changed.current = true
      clearTimeout(floorTimeout.current)
      floorTimeout.current = setTimeout(() => recent.current.checkpoint(), 350)
      update()
    }
    if (type === 'arrived') {
      if (key.meal) {
        const item = FOOD[key.meal]
        const entry = live.entries['meal:' + item.id]
        live.save('meal:' + item.id, { at: live.now, n: (entry?.n || 0) + 1 })
        if (key.companion) {
          const p = team[key.companion]
          bond(p.id, item.id === p.food || item.id === p.drink ? 3 : 1)
          w.chatter(
            p.id,
            item.id === p.food || item.id === p.drink ? 'Ha, yang ni saya suka!' : 'Terima kasih, bos!'
          )
        }
        notice(item.name + ' dah sampai. ' + (item.drink ? 'Jemput minum' : 'Jemput makan') + ', bos!')
      } else if (key.achievement) stamp(key.achievement, key.label)
      else if (key.message) notice(key.message)
    }
  }
  function stamp(key, label) {
    const tag = 'stamp:' + key
    const item = live.entries[tag]
    live.save(tag, { n: (item?.n || 0) + 1, at: live.now, label })
    notice(label)
  }
  function bond(id, extra = 1) {
    if (!id) return
    const slot = 'friend:' + id
    live.save(slot, { at: live.now, n: Math.min((live.entries[slot]?.n || 0) + extra, 999) })
  }
  function close() {
    w.keys.clear()
    setPanel(null)
    update()
  }
  function open(type, props = {}) {
    if (
      w.meeting &&
      !['leaveSession', 'sync', 'audio', 'settings', 'clock', 'focus', 'connection'].includes(type)
    )
      return
    setPanel({ type, ...props })
    w.keys.clear()
    if (
      [
        'agenda',
        'packs',
        'monitor',
        'stats',
        'tasks',
        'mail',
        'meeting',
        'minutes',
        'report',
        'task',
        'chat',
      ].includes(type)
    )
      void live.refresh()
  }
  function move() {
    changed.current = true
    activeVisit.current = Date.now() + 120_000
    setHint(false)
    setAim(0)
    follow.current = true
  }
  function visit(floor) {
    move()
    w.visit(floor)
    close()
    if (floor === 6) notice('Bunyi dan muzik dah dimatikan sepanjang di surau.')
  }
  function perform(o, action, extra = {}) {
    move()
    w.near(o, action, extra)
    close()
  }
  function locate(id) {
    const person = w.actors[id]
    if (!person.floor) {
      visit(team[id].floor)
      notice(team[id].name + ' dah balik. Kat sini meja dia.')
      return
    }
    if (id && w.floor !== person.floor) visit(person.floor)
    close()
    if (!id) {
      follow.current = true
      setAim(0)
      return
    }
    setHint(false)
    setAim(id)
    w.chatter(id, 'Sini, bos!', 3)
    notice(team[id].name + ' · ' + team[id].role, null, 2500)
  }
  function interact(o) {
    if (!o) return
    setHint(false)
    const action = o.action
    if (action === 'reception') audio.sound('loceng', 0.48)
    if (action === 'talk') {
      if (w.actors[o.person].action === 'solat') {
        close()
        notice('Dia tengah solat. Kita tunggu sekejap.')
        return
      }
      if (o.person === 0) {
        open('profile', { id: 0 })
        return
      }
      w.chatter(o.person, 'Ya, bos?')
      open('chat', { id: o.person })
      return
    }
    if (action === 'agent' || action === 'desk') {
      open('monitor', { id: o.person })
      return
    }
    if (action === 'lift') {
      open('lift')
      return
    }
    if (
      action === 'menu' ||
      action === 'drink' ||
      action === 'eat' ||
      action === 'snack' ||
      action === 'daily'
    ) {
      open('cafe', { item: o, section: action === 'drink' ? 4 : action === 'snack' ? 2 : -1 })
      return
    }
    if (action === 'lamp') {
      setPanel(null)
      w.lights = !w.lights
      notice(w.lights ? 'Lampu dah menyala.' : 'Lampu dah malap.')
      audio.sound('klik')
      return
    }
    const pages = {
      library: 'library',
      board: 'mail',
      stats: 'stats',
      tasks: 'tasks',
      mail: 'mail',
      agenda: 'agenda',
      meeting: 'agenda',
      minutes: 'minutes',
      music: 'audio',
      journal: 'journal',
      focus: 'focus',
      arcade: 'memory',
      ping: 'ping',
      vision: 'vision',
      award: 'awards',
      clock: 'clock',
      quiet: 'clock',
      reception: 'team',
      packages: 'packs',
      entrance: 'exit',
      books: 'books',
      garden: 'garden',
      print: 'print',
      view: 'view',
      cinema: 'cinema',
    }
    open(pages[action] || 'object', { item: o })
  }
  function meeting(plan) {
    move()
    setPanel(null)
    w.beginMeeting()
    setSession(plan)
  }
  function recordMeeting(slot, memo) {
    live.save(slot, memo)
    setSession((prev) => (prev ? { ...prev, saved: memo } : prev))
  }
  function leaveMeeting() {
    if (session?.saved) finish()
    else open('leaveSession')
  }
  function finish() {
    w.endMeeting()
    setPanel(null)
    setSession(null)
    update()
  }
  function exit(page, workspace, query) {
    checkpoint()
    if (page) onNavigate(page, workspace, query)
    else onExit()
  }
  useEffect(() => {
    if (!live.at || restored.current) return
    const progress = live.entries['day:shift']
    restoring.current = true
    if (progress && !changed.current && !w.meeting) {
      if (Number.isInteger(progress.day) && Number.isFinite(progress.minute)) {
        w.skip(progress.minute, Math.min(9999, Math.max(1, progress.day)))
        if (Number.isInteger(progress.floor) && progress.floor > 1) w.visit(progress.floor)
      }
      changed.current = false
      savedVisit.current = [w.day, w.floor, Math.floor(w.minute)].join('.')
      update()
    }
    restoring.current = false
    restored.current = true
  }, [live.at, live.entries, w])
  useEffect(() => {
    const handle = recent.current
    const isHidden = () => {
      if (document.hidden) {
        recent.current.checkpoint()
        activeVisit.current = 0
      }
    }
    const resetActivity = () => {
      activeVisit.current = 0
    }
    const every = setInterval(() => {
      if (document.hidden) return
      const ctx = recent.current
      const snapshot = [
        w.floor,
        Math.floor(w.minute),
        w.owner.action,
        w.occupied,
        w.actors.map((a) => a.floor + ':' + a.action).join(','),
      ].join('|')
      if (snapshot !== ctx.last) {
        update()
        ctx.last = snapshot
      }
    }, 280)
    const saveTimer = setInterval(() => {
      if (!document.hidden) recent.current.checkpoint()
    }, 20000)
    document.addEventListener('visibilitychange', isHidden)
    window.addEventListener('blur', resetActivity)
    const onPageHide = () => {
      recent.current.checkpoint()
      activeVisit.current = 0
    }
    window.addEventListener('pagehide', onPageHide)
    entrance.current?.focus({ preventScroll: true })
    return () => {
      clearInterval(every)
      clearInterval(saveTimer)
      clearTimeout(tipTimeout.current)
      clearTimeout(floorTimeout.current)
      document.removeEventListener('visibilitychange', isHidden)
      window.removeEventListener('blur', resetActivity)
      window.removeEventListener('pagehide', onPageHide)
      handle.checkpoint()
      audio.dispose()
    }
  }, [audio, w])
  useEffect(() => {
    audio.set(sound)
    try {
      const current = loadPref()
      current.mix = deviceMix(sound)
      localStorage.setItem('office-appearance', JSON.stringify(current))
    } catch {
      /* Device settings are optional. */
    }
  }, [sound, audio])
  useEffect(() => {
    if (focusEnd && focusEnd <= live.now) {
      setFocusEnd(null)
      audio.sound('loceng')
      recent.current.stamp('focus', 'Masa dah habis, bos. Jom rehat kejap.')
    }
  }, [audio, live.now, focusEnd])
  useEffect(() => {
    if (fallback) notice('Dah guna seluruh ruang yang ada. Tekan ikon kecilkan untuk kembali.', null, 4200)
  }, [fallback])
  function startAudio(e) {
    audio.unlock()
    if (e.target.closest('button') && sound.effects && !e.target.closest('[data-silent]'))
      audio.sound('klik', 0.22)
  }
  recent.current.event = event
  recent.current.notice = notice
  recent.current.checkpoint = checkpoint
  recent.current.stamp = stamp
  const [title, subtitle] = FLOORS[w.floor]
  const defaultName = useMemo(() => makeTeam(user)[0].name, [user])
  useEffect(() => {
    if (!hint) return
    const timer = setTimeout(() => setHint(false), 6000)
    return () => clearTimeout(timer)
  }, [hint])
  const bgAudio = sound.playing && w.floor !== 6
  const g = {
    closeGuard,
    userId: user.id,
    defaultName,
    w,
    team,
    live,
    audio,
    sound,
    configure,
    notice,
    tip,
    setTip,
    visit,
    move,
    open,
    perform,
    locate,
    close,
    interact,
    bond,
    stamp,
    panel,
    meeting,
    finish,
    exit,
    session,
    recordMeeting,
    leaveMeeting,
    update,
    prefs,
    adjust,
    focusEnd,
    setFocusEnd,
    immersive,
    toggleFull,
    conversations,
    follow,
    lookAt: aim,
    gentle: prefs.gentle,
    blocked: !!panel || !!session,
    escape: () => (immersive ? toggleFull() : open('exit')),
    onMove: move,
    stopTracking: () => setAim(0),
    visual: {
      ...prefs,
      volume: currentBook(live.entries)?.slug,
      now: live.now,
      brief: session?.b || live.brief,
      team,
      topic: session?.topic,
      music: bgAudio,
      trackName: TRACKS[sound.track].name,
      fresh: live.fresh,
      hide: prefs.hide || !live.at,
    },
  }
  const count = slots(g, 'mission').filter((m) => !m.done).length
  const openTasks = slots(g, 'request').filter((r) => !r.seen && r.due <= live.now).length
  const fullLabel = immersive ? 'Keluar skrin penuh' : 'Skrin penuh'
  const dock = [
    ['team', 'Pasukan', Users],
    ['agenda', 'Mesyuarat', Presentation],
    ['tasks', 'Tugasan', ClipboardCheck, count + openTasks],
    ['stats', 'Prestasi', ChartNoAxesCombined],
    ['cafe', 'Kafe', Utensils],
    ['guide', 'Teroka', Sparkles],
  ]
  return (
    <section
      ref={entrance}
      tabIndex={-1}
      className={`hq ${immersive ? 'immersive' : ''} ${session ? 'meeting-now' : ''}`}
      lang="ms"
      onPointerDownCapture={startAudio}
      aria-label="Ibu pejabat MR dan RAR"
    >
      <header className="hq-mainhead">
        <div className="hq-identity">
          <button
            type="button"
            className="hq-icon hq-back"
            onClick={() => (session ? leaveMeeting() : focusEnd || live.pending ? open('exit') : exit())}
            aria-label={session ? 'Kembali ke pejabat' : 'Kembali ke MR/RAR'}
            title={session ? 'Kembali ke pejabat' : 'Kembali ke MR/RAR'}
          >
            <ArrowLeft />
          </button>
          <div>
            <h1>
              Ibu Pejabat <strong>MR / RAR</strong>
            </h1>
            <small>Seremban · Negeri Sembilan</small>
          </div>
        </div>
        <div className="hq-right">
          <button
            className="hq-status"
            aria-label={live.fresh && !live.pending ? 'Data dah dikemas kini' : 'Semak status data'}
            onClick={() => open('sync')}
          >
            <CloudState g={g} compact />
          </button>
          <button className="hq-real" onClick={() => open('clock')} aria-label="Waktu Malaysia">
            <b>{actualTime(live.now)}</b>
            <small>Waktu Malaysia</small>
          </button>
          <Icon
            label="Bunyi dan muzik"
            onClick={() => open('audio')}
            className={bgAudio ? 'on hq-audio' : 'hq-audio'}
          >
            {bgAudio ? <AudioLines /> : <Headphones />}
          </Icon>
          <Icon label="Tetapan pejabat" onClick={() => open('settings')} className="hq-settings">
            <Settings2 />
          </Icon>
          <Icon label={fullLabel} onClick={toggleFull} className="hq-full">
            {immersive ? <Minimize /> : <Maximize />}
          </Icon>
        </div>
      </header>
      <div className="hq-body">
        {!session && (
          <aside className="hq-sidebar">
            <div className="hq-kicker">
              <ArrowUpDown /> Lif utama
            </div>
            <Elevator g={g} />
            <button type="button" className="hq-idcard" onClick={() => open('profile', { id: 0 })}>
              <Face p={team[0]} size={43} />
              <span>
                <b>{team[0].name}</b>
                <small>Pengarah</small>
              </span>
              <ChevronRight />
            </button>
          </aside>
        )}
        <section className="hq-scene">
          <header className="hq-room">
            <button
              type="button"
              className="hq-room-name"
              onClick={() => open(session ? 'sync' : 'lift')}
              aria-label={session ? 'Status data' : 'Pilih tingkat'}
            >
              <span className="hq-level">{String(w.floor).padStart(2, '0')}</span>
              <div>
                <small>
                  Tingkat {w.floor} · {subtitle}
                </small>
                <h2>{title}</h2>
              </div>
              {!session && <ChevronDown />}
            </button>
            <div className="hq-track">
              {w.floor === 8 && !session && (
                <Icon className="hq-bookmark" label="Rak buku saya" onClick={() => open('library')}>
                  <BookOpen />
                </Icon>
              )}
              {focusEnd && (
                <button onClick={() => open('focus')}>
                  <Timer />
                  {String(Math.floor(Math.max(0, focusEnd - live.now) / 60000)).padStart(2, '0')}:
                  {String(Math.floor(Math.max(0, focusEnd - live.now) / 1000) % 60).padStart(2, '0')}
                </button>
              )}
              <button onClick={() => open('clock')} className="hq-time" aria-label="Jadual dan waktu pejabat">
                {w.sky === 'hujan' ? (
                  <CloudRain />
                ) : nightScene(w.minute, prefs.lighting) ? (
                  <MoonStar />
                ) : (
                  <Sun />
                )}
                <span>
                  <small>Hari {w.day} · Pejabat</small>
                  <b>
                    {timeText(w.minute)}
                    <i>{w.meeting ? 'Sesi' : w.speed === 0 ? 'Rehat' : w.speed + '×'}</i>
                  </b>
                </span>
              </button>
              {!session && (
                <Icon
                  label={w.speed ? 'Hentikan jam pejabat sekejap' : 'Sambung jam pejabat'}
                  onClick={() => {
                    w.speed = w.speed ? 0 : 1
                    update()
                  }}
                >
                  {w.speed ? <CirclePause /> : <CirclePlay />}
                </Icon>
              )}
            </div>
          </header>
          <Stage game={g} />
          {!session && (
            <div className="hq-bar">
              <button onClick={() => open('profile', { id: 0 })}>
                <Face p={team[0]} size={33} />
                <b>{team[0].name}</b> <span>{activities[w.owner.action] || 'Di pejabat'}</span>
              </button>
              <button className="hq-do" onClick={() => open('nearby')}>
                <LocateFixed /> Sekitar saya
              </button>
              <button className="hq-next" onClick={() => open('clock')}>
                <CalendarDays />
                {w.gathering
                  ? 'Jom masuk mesyuarat'
                  : w.minute < 568
                    ? '09:28 · Mesyuarat'
                    : w.minute < 765
                      ? '12:45 · Makan tengah hari'
                      : 'Jadual hari ini'}
                <ChevronRight />
              </button>
            </div>
          )}
          {tip && !panel && (
            <div role="status" className="hq-alert">
              <button
                onClick={() => {
                  if (tip.go) open(tip.go)
                  setTip(null)
                }}
              >
                {tip.text}
              </button>
              <Icon label="Tutup" onClick={() => setTip(null)}>
                <X />
              </Icon>
            </div>
          )}
          {!tip && !session && !immersive && hint && (
            <button
              className="hq-welcome"
              onClick={() => {
                setHint(false)
                open('guide')
              }}
            >
              <span>Tekan lantai untuk berjalan. Seret untuk tengok sekeliling.</span>
              <CircleHelp />
            </button>
          )}
        </section>
        {session && <Session g={g} />}
      </div>
      {!session && (
        <footer className="hq-dock">
          {dock.map(([key, label, Symbol, n]) => (
            <button
              key={key}
              type="button"
              title={label}
              aria-label={label}
              aria-description={n ? `${n} perlu disemak` : undefined}
              onClick={() => open(key)}
              className={key === 'agenda' ? 'invite' : ''}
            >
              <Symbol />
              <span>{label}</span>
              {!!n && <i>{n}</i>}
            </button>
          ))}
          <button type="button" className="hq-config" onClick={() => open('settings')}>
            <Settings2 />
            <span>Tetapan</span>
          </button>
        </footer>
      )}
      {panel && <Panels key={panel.type + String(panel.id ?? '')} g={g} />}
    </section>
  )
}
