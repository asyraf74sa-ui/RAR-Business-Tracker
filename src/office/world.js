import {
  DESKS,
  CAFE,
  MATS,
  MEETING,
  LIFTS,
  hosts,
  roomScale,
  WUDU,
  cafeDirection,
  ENTRY,
  PLACES,
  stations,
  placeAt,
} from './floors.js'
import { clear, route, safeFooting } from './routes.js'
import { TEAM, shiftFor, scheduled } from './team.js'
import { smallTalk } from './voices.js'

const chairs = stations(9, 'sofa').filter((o) => o.kind === 'sofa')
const quiet = stations(9, 'sofa').filter((o) => o.kind === 'bean')
const coords = (p) => [p.x, p.y]
const target = (floor, point, seat = false, dir = 'front') => ({ floor, point, seat, dir })
const dist = (v, m) => Math.hypot(v.x - m[0], v.y - m[1])
const spots = (a) => a.flatMap((o) => [-66, 66].map((dx) => [o.seat[0] + dx, o.seat[1]]))
const lounge = spots(chairs)
const outside = spots(stations(10, 'sofa'))
const wudu = WUDU.slice(1)
const printers = [2, 3, 4, 7, 8].map((f) => PLACES[f].find((o) => o.kind === 'printer'))
const parked = { floor: 0, point: ENTRY, seat: false, dir: 'front' }
export const MAX_TIME = 1200
export const START_TIME = 455
export function actorState(p) {
  return {
    id: p.id,
    x: ENTRY[0],
    y: ENTRY[1],
    floor: p.id ? p.floor : 1,
    action: p.id ? 'kerja' : 'lambai',
    dir: 'front',
    seat: false,
    start: 0,
    path: [],
    goal: null,
    tag: '',
    meal: null,
    until: 0,
    bubble: null,
    delay: 0,
    stepSound: 0,
    next: null,
    speed: p.id ? 196 + (p.id % 7) * 12 : 339,
  }
}

export class World {
  constructor(emit = () => {}, saved = {}) {
    this.emit = emit
    this.time = 0
    this.minute = Number.isFinite(saved.minute) ? Math.max(START_TIME, Math.min(MAX_TIME, saved.minute)) : 525
    this.day = Math.max(1, Number(saved.day) || 1)
    this.speed = 1
    this.actors = TEAM.map(actorState)
    this.owner = this.actors[0]
    this.meeting = false
    this.speaking = null
    this.liftAt = -10
    this.lastMinute = -1
    this.lastChatter = 0
    this.schedule()
    this.assign(true)
    if (saved.floor > 1 && PLACES[saved.floor]) {
      this.owner.floor = saved.floor
      this.owner.x = LIFTS[saved.floor][0]
      this.owner.y = LIFTS[saved.floor][1]
    }
    this.owner.until = 3
    this.keys = new Set()
    this.lights = true
    this.weather = 'auto'
    this.cat = { floor: 1, x: 567, y: 615, petted: -20 }
  }
  get floor() {
    return this.owner.floor
  }
  get sky() {
    return this.weather === 'auto'
      ? this.minute >= 930 && this.minute < 1000 && this.day % 3 !== 0
        ? 'hujan'
        : 'cerah'
      : this.weather
  }
  get gathering() {
    return this.meeting || (this.minute >= 568 && this.minute < 594)
  }
  get occupied() {
    return this.actors.filter((a) => a.floor === 7 && a.action === 'mesyuarat').length
  }
  schedule() {
    this.shifts = TEAM.map((p) => shiftFor(p, this.day))
  }
  skip(minute, day = this.day) {
    if (this.meeting) return
    this.day = day
    this.minute = Math.max(START_TIME, Math.min(MAX_TIME, minute))
    this.schedule()
    this.assign(true)
    this.emit('time')
  }
  nextDay() {
    this.skip(485, this.day + 1)
    this.speed = 1
    this.visit(1)
    Object.assign(this.owner, {
      x: ENTRY[0],
      y: ENTRY[1],
      dir: 'front',
      action: 'lambai',
      until: this.time + 3,
    })
  }
  // Select a free chair before routing there. Reserve the first café and surau
  // spot for the director. The rest are shared by the rotating departments.
  available(person, floor, list, offset = 0) {
    const taken = new Set(
      this.actors
        .filter((a) => a.id !== person.id && a.goal?.floor === floor && a.goal?.point)
        .map((a) => a.goal.point.join(','))
    )
    for (let i = 0; i < list.length; i++) {
      const choice = list[(person.id + offset + i) % list.length]
      if (!taken.has(choice.join(','))) return choice
    }
    return list[(person.id + offset) % list.length]
  }
  location(p, action) {
    const desk = DESKS[p.id]
    switch (action) {
      case 'masuk':
        return target(1, [594 + (p.id % 5) * 116, 565 + Math.floor(p.id / 5) * 61])
      case 'keluar':
        return parked
      case 'mesyuarat':
        return target(
          7,
          MEETING[p.id],
          !hosts.includes(p.id),
          p.id === 0 ? 'right' : p.id > 11 ? 'up' : 'front'
        )
      case 'makan':
      case 'minum':
      case 'kudap': {
        const point = this.available(p, 5, CAFE.slice(4))
        return target(5, point, true, cafeDirection(point))
      }
      case 'wuduk':
        return target(6, this.available(p, 6, wudu), false, 'up')
      case 'solat':
        return target(6, this.available(p, 6, MATS.slice(1)), false, 'up')
      case 'senam':
        return target(10, [560 + (p.id % 5) * 144, 804])
      case 'bincang':
        return target(9, this.available(p, 9, lounge), true)
      case 'renung':
        return target(10, this.available(p, 10, outside), true)
      case 'rehat':
        return target(9, this.available(p, 9, [...quiet.map((o) => o.seat), ...lounge]), true)
      case 'cetak': {
        const machine = printers[p.id % printers.length]
        return target(machine.floor, [machine.point[0] + (p.id > 10 ? 26 : -26), machine.point[1]], false, 'up')
      }
      default:
        return target(desk.floor, desk.seat, true, desk.dir)
    }
  }
  arrive(v) {
    const g = v.goal
    v.floor = g.floor
    v.x = g.point[0]
    v.y = g.point[1]
    v.action = g.action
    v.dir = g.dir || 'front'
    v.seat = g.seat
    v.start = this.time
    v.meal = g.meal
    v.path = []
    v.delay = 0
    if (v.id === 0) {
      v.until = g.seconds ? this.time + g.seconds : 0
      if (g.chime) this.emit('sound', g.chime)
      if (g.after) this.emit('arrived', g.after)
    } else if (v.seat && v.floor === this.floor && this.time > 3 && !this.meeting && v.id % 5 === 2)
      this.emit('sound', 'kerusi', 0.17)
  }
  plan(v, goal, instant = false, delay = 0) {
    v.goal = goal
    v.delay = delay
    if (instant) {
      this.arrive(v)
      return
    }
    if (!v.floor) {
      Object.assign(v, { floor: 1, x: ENTRY[0], y: ENTRY[1] })
    }
    v.path = route(v.floor, coords(v), v.floor === goal.floor ? goal.point : LIFTS[v.floor])
    if (!v.path.length) {
      v.path = []
      this.arrive(v)
      return
    }
    if (v.floor === goal.floor && dist(v, goal.point) < 2) this.arrive(v)
    else {
      v.seat = false
      v.action = 'jalan'
    }
  }
  assign(instant = false) {
    this.lastMinute = Math.floor(this.minute)
    if (instant) for (const a of this.actors.slice(1)) a.goal = null
    for (let id = 1; id < this.actors.length; id++) {
      const p = TEAM[id],
        v = this.actors[id]
      const slot = scheduled(this.shifts[id], this.minute)
      const action = this.meeting ? 'mesyuarat' : slot.action
      v.next = slot.next
      const key = `${this.day}-${slot.index}-${action}`
      if (!instant && (v.tag === key || (!this.meeting && v.until > this.time))) continue
      v.until = 0
      v.tag = key
      const loc = this.location(p, action)
      this.plan(v, { ...loc, action }, instant, action === 'mesyuarat' ? (id % 10) * 0.18 : (id % 4) * 0.22)
    }
  }
  beginMeeting() {
    this.meeting = true
    this.visit(7)
    this.plan(this.owner, { ...this.location(TEAM[0], 'mesyuarat'), action: 'mesyuarat' })
    this.emit('sound', 'loceng')
    this.assign()
  }
  endMeeting() {
    this.meeting = false
    this.speaking = null
    if (this.minute >= 568 && this.minute < 594) this.minute = 594
    this.assign()
    this.idle()
  }
  visit(n) {
    if (!PLACES[n]) return
    this.keys.clear()
    const v = this.owner
    if (v.floor !== n) {
      Object.assign(v, { floor: n, x: LIFTS[n][0], y: LIFTS[n][1], dir: 'front' })
      this.liftAt = this.time
      this.emit('sound', 'pintu')
    }
    this.idle()
    this.emit('floor', n)
  }
  idle() {
    if (this.owner.seat) [this.owner.x, this.owner.y] = safeFooting(this.floor, this.owner.x, this.owner.y)
    Object.assign(this.owner, {
      seat: false,
      action: 'berdiri',
      start: this.time,
      until: 0,
      path: [],
      goal: null,
      meal: null,
    })
  }
  go(floor, point, action = 'berdiri', extra = {}) {
    if (!PLACES[floor]) return
    if (floor !== this.floor) this.visit(floor)
    const final = extra.seat || clear(floor, ...point) ? point : route(floor, coords(this.owner), point).at(-1)
    if (!final) return
    this.plan(this.owner, { ...target(floor, final), action, ...extra })
  }
  near(o, action, opts = {}) {
    this.go(o.floor, opts.seat && o.seat ? o.seat : o.point, action, { dir: o.dir || 'front', ...opts })
  }
  meal(dish, companion, seat) {
    // Keep a side-by-side pair free. Nearest by x alone can put one person
    // directly behind the other, or even at a different table.
    const taken = new Set(
      this.actors
        .slice(1)
        .filter((a) => a.id !== companion && a.goal?.floor === 5)
        .map((a) => a.goal.point.join(','))
    )
    const requested = Math.max(0, CAFE.indexOf(seat))
    const free = (i) => !taken.has(CAFE[i].join(','))
    const index = free(requested) && (!companion || free(requested ^ 1)) ? requested : 0
    const pos = CAFE[index]
    this.go(5, pos, dish.drink ? 'minum' : dish.group === 2 || dish.group === 3 ? 'kudap' : 'makan', {
      seat: true,
      dir: cafeDirection(pos),
      seconds: 15,
      meal: dish.id,
      chime: dish.drink ? 'minum' : 'kudapan',
      after: { meal: dish.id, companion },
    })
    if (companion) {
      const p = this.actors[companion]
      p.until = this.time + 25
      p.tag = ''
      const seat = CAFE[index ^ 1]
      this.plan(p, {
        ...target(5, seat, true, cafeDirection(seat)),
        action: dish.drink ? 'minum' : 'makan',
        meal: dish.id,
      })
    }
  }
  chatter(id, message, duration = 4) {
    const v = this.actors[id]
    v.bubble = { text: message, till: this.time + duration }
  }
  walk(v, dt) {
    let left = dt * v.speed * (this.meeting ? 1.55 : 1)
    while (v.path.length && left > 0) {
      const [x, y] = v.path[0]
      const a = x - v.x,
        b = y - v.y
      const len = Math.hypot(a, b)
      if (len > 0) {
        v.dir = Math.abs(a) >= Math.abs(b) ? (a > 0 ? 'right' : 'left') : b > 0 ? 'front' : 'up'
        v.x += a * Math.min(1, left / len)
        v.y += b * Math.min(1, left / len)
      }
      left -= len
      if (left >= 0) v.path.shift()
      if (!v.path.length) {
        const g = v.goal
        if (v.floor !== g.floor && g.floor) {
          v.floor = g.floor
          v.x = LIFTS[v.floor][0]
          v.y = LIFTS[v.floor][1]
          v.path = route(v.floor, LIFTS[v.floor], g.point)
          if (v.floor === this.floor) this.liftAt = this.time
          if (v.path.length) return
        }
        this.arrive(v)
      }
    }
  }
  steer(dt) {
    const v = this.owner,
      k = this.keys
    const dx = Number(k.has('right')) - Number(k.has('left')),
      dy = Number(k.has('down')) - Number(k.has('up'))
    if (!dx && !dy) return
    this.idle()
    if (!clear(this.floor, v.x, v.y)) [v.x, v.y] = safeFooting(this.floor, v.x, v.y)
    const d = (v.speed * dt) / (Math.hypot(dx, dy) || 1)
    v.dir = dx ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'front' : 'up'
    for (let i = 0; i < Math.ceil(d); i++) {
      const step = Math.min(1, d - i)
      if (clear(this.floor, v.x + dx * step, v.y)) v.x += dx * step
      if (clear(this.floor, v.x, v.y + dy * step)) v.y += dy * step
    }
    v.action = 'jalan'
  }
  update(dt) {
    this.time += dt
    if (!this.meeting) this.minute = Math.min(MAX_TIME, this.minute + (dt / 4) * this.speed)
    if (this.minute === MAX_TIME) this.speed = 0
    if (Math.floor(this.minute) !== this.lastMinute) {
      if (this.lastMinute < 568 && this.minute >= 568) this.emit('gathering')
      this.assign()
    }
    if (this.keys.size && !this.meeting) this.steer(dt)
    else if (this.owner.action === 'jalan' && !this.owner.path.length) this.idle()
    for (const v of this.actors) {
      if (v.bubble?.till <= this.time) v.bubble = null
      if (v.delay > 0) {
        v.delay -= dt
        continue
      }
      if (v.path.length) this.walk(v, dt)
      else if (v.until && v.until <= this.time) {
        if (!v.id) this.idle()
        else {
          v.until = 0
          this.assign()
        }
      }
    }
    if (this.time - this.lastChatter >= 14 && !this.meeting && this.floor !== 6) {
      const candidates = this.actors.filter((a) => a.floor === this.floor && a.id && !a.path.length)
      const ix = Math.floor(this.time / 14) + this.day
      const agent = candidates[ix % candidates.length]
      if (agent) this.chatter(agent.id, smallTalk[(ix + agent.id) % smallTalk.length])
      this.lastChatter = this.time
    }
    if (this.time - this.cat.petted > 12) {
      const phase = Math.floor(this.minute / 55) % 4
      const [floor, x, y] = [
        [9, 1014, 756],
        [1, 684, 723],
        [8, 835, 737],
        [10, 1239, 692],
      ][phase]
      Object.assign(this.cat, { floor, x: x + Math.sin(this.time * 0.38) * 88, y })
    }
  }
  pick(x, y) {
    if (
      this.floor === this.cat.floor &&
      Math.abs(this.cat.x - x) < 73 &&
      y >= this.cat.y - 111 &&
      y <= this.cat.y + 5
    )
      return {
        kind: 'cat',
        label: 'Oyen',
        action: 'cat',
        floor: this.floor,
        x: this.cat.x,
        y: this.cat.y,
        point: [this.cat.x + 105, this.cat.y + 4],
      }
    const hit = placeAt(this.floor, x, y)
    if (hit?.kind === 'volume') return hit
    if (
      hit?.display &&
      x >= hit.display[0] &&
      x <= hit.display[2] &&
      y >= hit.display[1] &&
      y <= hit.display[3]
    )
      return hit
    const person = this.actors
      .filter(
        (v) =>
          v.floor === this.floor &&
          Math.abs(v.x - x) < roomScale(v.floor, v.y) * 0.19 &&
          y >= v.y - roomScale(v.floor, v.y) * (v.seat ? 0.8 : 1) &&
          y <= v.y + 4
      )
      .sort((a, b) => b.y - a.y)[0]
    if (person)
      return {
        kind: 'person',
        person: person.id,
        action: 'talk',
        floor: person.floor,
        x: person.x,
        y: person.y,
      }
    return hit
  }
}
