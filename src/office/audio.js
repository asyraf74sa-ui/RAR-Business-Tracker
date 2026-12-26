export const TRACKS = [
  { id: 'kopi', name: 'Sarapan di Seremban', subtitle: '1:36 · Kafe Selera', color: '#f4ac6a' },
  { id: 'awan', name: 'Awan Senawang', subtitle: '2:00 · Meja kerja', color: '#78cdec' },
  { id: 'neon', name: 'Lampu Jalan Dato’ Bandar Tunggal', subtitle: '1:42 · Kelab Santai', color: '#d388c7' },
  { id: 'hujan', name: 'Hujan di Paroi', subtitle: '2:08 · Waktu tumpuan', color: '#8092e7' },
  { id: 'taman', name: 'Angin di Taman', subtitle: '1:52 · Taman Bumbung', color: '#72cda8' },
]
export const defaults = {
  effects: true,
  ambient: false,
  playing: false,
  track: 0,
  repeat: false,
  music: 0.38,
  sfx: 0.65,
  room: 0.3,
}
// Remember the mix on this device. Enter every session with music and
// ambience paused until the user chooses to start them.
export function deviceMix(value) {
  const s = { ...defaults }
  for (const key of ['sfx', 'music', 'room']) {
    if (Number.isFinite(value?.[key])) s[key] = Math.max(0, Math.min(1, value[key]))
  }
  for (const key of ['repeat', 'effects']) if (typeof value?.[key] === 'boolean') s[key] = value[key]
  if (Number.isInteger(value?.track) && TRACKS[value.track]) s.track = value.track
  return s
}
export class OfficeAudio {
  constructor(onError, onNext) {
    this.error = onError
    this.next = onNext
    this.bank = new Map()
    this.requests = new Map()
    this.sources = new Map()
    this.cooldowns = new Map()
    this.settings = { ...defaults }
    this.quiet = false
    this.loaded = false
    this.blocked = false
    this.lastStep = -10
    this.lastType = -10
    this.lastRoom = -10
    this.closed = false
    this.position = 0
    this.selection = ''
    this.started = 0
  }
  unlock() {
    if (this.ctx?.state === 'running' || this.closed) return
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) {
      this.blocked = true
      return
    }
    if (!this.ctx) {
      try {
        this.ctx = new Ctx()
        this.bus = {}
        const limiter = this.ctx.createDynamicsCompressor()
        limiter.connect(this.ctx.destination)
        for (const id of ['sfx', 'music', 'room']) {
          const gain = this.ctx.createGain()
          if (id === 'music') {
            this.spectrum = this.ctx.createAnalyser()
            this.spectrum.fftSize = 512
            this.spectrum.smoothingTimeConstant = 0.82
            this.frequencies = new Uint8Array(this.spectrum.frequencyBinCount)
            gain.connect(this.spectrum)
            this.spectrum.connect(limiter)
          } else gain.connect(limiter)
          this.bus[id] = gain
        }
        this.set(this.settings)
      } catch {
        this.blocked = true
        return
      }
    }
    this.ctx
      .resume()
      .then(() => {
        if (this.closed) return
        this.blocked = false
        this.loaded = true
        this.sync()
      })
      .catch(() => {
        this.blocked = true
      })
  }
  set(opts) {
    this.settings = opts
    if (!this.bus) return
    for (const [group, control] of [
      ['music', 'playing'],
      ['sfx', 'effects'],
      ['room', 'ambient'],
    ]) {
      const out = opts[control] && !this.quiet ? opts[group] : 0
      this.bus[group].gain.setTargetAtTime(out, this.ctx.currentTime, 0.035)
    }
    if (this.loaded) this.sync()
  }
  fetch(id) {
    if (!this.bank.has(id)) {
      // Keep at most one decoded music buffer. On mobile a two-minute
      // stereo track at 48 kHz uses about 44 MiB after decoding.
      if (TRACKS.some((t) => t.id === id)) {
        for (const track of TRACKS) {
          if (track.id === id) continue
          this.requests.get(track.id)?.abort()
          this.bank.delete(track.id)
        }
      }
      const request = new AbortController()
      this.requests.set(id, request)
      const promise = fetch(`/office/${id}.mp3`, { signal: request.signal })
        .then((r) => {
          if (!r.ok) throw new Error('Tak dapat mainkan bunyi')
          return r.arrayBuffer()
        })
        .then((buf) => (this.closed || request.signal.aborted ? null : this.ctx.decodeAudioData(buf)))
        .catch(() => {
          if (this.bank.get(id) === promise) this.bank.delete(id)
          if (
            !this.closed &&
            !request.signal.aborted &&
            [...this.sources.values()].some((slot) => slot.id === id)
          )
            this.error(id)
          return null
        })
        .finally(() => {
          if (this.requests.get(id) === request) this.requests.delete(id)
        })
      this.bank.set(id, promise)
    }
    return this.bank.get(id)
  }
  bands() {
    if (this.closed || this.quiet || !this.sources.get('song')?.node || !this.spectrum) return null
    this.spectrum.getByteFrequencyData(this.frequencies)
    return this.frequencies
  }
  playback() {
    const node = this.sources.get('song')?.node
    return {
      duration: node?.buffer.duration || this.duration || 0,
      elapsed: node ? Math.max(0, this.ctx.currentTime - this.started) : this.position,
    }
  }
  seek(seconds) {
    const { duration } = this.playback()
    if (!duration || !Number.isFinite(seconds)) return
    this.stop('song', 0.018)
    this.position = Math.max(0, Math.min(duration - 0.05, seconds))
    this.sync()
  }
  stop(channel, fade = 0.09) {
    const entry = this.sources.get(channel)
    if (!entry) return
    this.sources.delete(channel)
    if (!entry.node) return
    const t = this.ctx.currentTime
    if (channel === 'song') this.position = (t - this.started) % entry.node.buffer.duration
    entry.node.onended = null
    entry.gain.gain.setTargetAtTime(0, t, Math.max(0.002, fade / 4))
    entry.node.stop(t + fade)
  }
  async play(channel, id, bus, level, loop = false) {
    if (this.closed || !this.loaded || this.quiet || document.hidden) return
    const slot = { id }
    this.sources.set(channel, slot)
    const buffer = await this.fetch(id)
    if (this.closed || this.sources.get(channel) !== slot) return
    if (!buffer) {
      this.sources.delete(channel)
      return
    }
    const ctx = this.ctx
    const node = (slot.node = ctx.createBufferSource())
    node.buffer = buffer
    node.loop = loop
    const gain = (slot.gain = ctx.createGain())
    node.connect(gain)
    gain.connect(this.bus[bus])
    gain.gain.value = level
    if (bus === 'music' || bus === 'room') {
      gain.gain.setValueAtTime(0, ctx.currentTime)
      gain.gain.linearRampToValueAtTime(level, ctx.currentTime + 0.42)
    }
    node.onended = () => {
      if (this.sources.get(channel) !== slot) return
      this.sources.delete(channel)
      if (channel === 'song') {
        this.position = 0
        if (!this.settings.repeat) this.next()
        else this.sync()
      }
    }
    if (channel === 'song') {
      this.duration = buffer.duration
      this.started = ctx.currentTime - this.position
      node.start(0, this.position)
    } else node.start()
  }
  sync() {
    if (!this.loaded || this.closed) return
    const { playing, track, ambient } = this.settings
    const id = TRACKS[track].id
    if (this.quiet || !playing || this.selection !== id) this.stop('song', 0.45)
    if (this.selection !== id) {
      this.position = 0
      this.duration = 0
      this.selection = id
    }
    if (this.quiet || !ambient || this.sources.get('room')?.id !== this.bed) this.stop('room', 0.4)
    if (document.hidden || this.quiet) return
    if (playing && !this.sources.has('song')) void this.play('song', id, 'music', 1)
    if (ambient && this.bed && !this.sources.has('room')) void this.play('room', this.bed, 'room', 1, true)
  }
  sound(id, gain = 1) {
    if (!this.loaded || !this.settings.effects || this.quiet || document.hidden || this.closed) return
    const now = this.ctx.currentTime
    if ((this.cooldowns.get(id) ?? -5) > now - 0.18) return
    this.cooldowns.set(id, now)
    this.stop(id, 0.03)
    void this.play(id, id, 'sfx', gain)
  }
  tick(w) {
    if (!this.loaded || this.closed) return
    const quiet = w.floor === 6
    const bed = w.sky === 'hujan' ? 'hujanbunyi' : w.floor === 10 ? '' : 'suasana'
    if (this.bed !== bed || this.quiet !== quiet) {
      this.bed = bed
      this.quiet = quiet
      this.set(this.settings)
      if (quiet) for (const key of Array.from(this.sources.keys())) this.stop(key)
    }
    const t = w.time
    if (w.owner.action === 'jalan') {
      if (t - this.lastStep > 2.15) {
        this.sound('kaki', 0.43)
        this.lastStep = t
      }
    } else if (this.sources.has('kaki')) {
      this.stop('kaki')
      this.lastStep = -10
    }
    if (
      t - this.lastType > 13 &&
      w.actors.some((a) => a.floor === w.floor && ['taip', 'kerja', 'fokus'].includes(a.action))
    ) {
      this.sound('kekunci', w.owner.seat ? 0.56 : 0.22)
      this.lastType = t
    }
    if (t - this.lastRoom > 21) {
      if (w.floor === 5) this.sound('cawan', 0.25)
      if (w.floor === 1 || w.floor === 10) this.sound('air', 0.23)
      this.lastRoom = t
    }
  }
  visibility() {
    if (!this.loaded || this.closed) return
    if (document.hidden) this.ctx.suspend().catch(() => {})
    else
      this.ctx
        .resume()
        .then(() => this.sync())
        .catch(() => {})
  }
  dispose() {
    this.closed = true
    for (const request of this.requests.values()) request.abort()
    this.requests.clear()
    for (const k of Array.from(this.sources.keys())) this.stop(k, 0)
    this.bank.clear()
    this.ctx?.close().catch(() => {})
    this.loaded = false
    this.ctx = null
    this.spectrum = null
    this.frequencies = null
    this.bus = null
  }
}
