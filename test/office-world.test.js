import test from 'node:test'
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { STAFF, TEAM, activities, makeTeam, shiftFor, scheduled } from '../src/office/team.js'
import {
  ALL,
  CAFE,
  DESKS,
  LIFTS,
  MATS,
  MEETING,
  PLACES,
  WUDU,
  roomArt,
  nightScene,
  NIGHT_AT,
} from '../src/office/floors.js'
import { spriteUrl, spriteStyle } from '../src/office/atlas.js'
import { clear, route, safeFooting } from '../src/office/routes.js'
import { MAX_TIME, START_TIME, World } from '../src/office/world.js'
import { chatLines, scriptFor } from '../src/office/voices.js'
import { MENU, FOOD, specials } from '../src/office/menu.js'
import { TRACKS, deviceMix, defaults } from '../src/office/audio.js'

const advance = (w, seconds) => {
  for (let i = 0; i < Math.round(seconds * 20); i++) w.update(0.05)
}
const asset = (path) => assert.ok(statSync(new URL('../public' + path, import.meta.url)).size > 2048, path)

test('every role has a named seat, a portrait, a display, working favourites and authored dialogue', () => {
  assert.equal(TEAM.length, 21)
  assert.equal(STAFF.length, 20)
  for (const field of ['name', 'source', 'face', 'bio'])
    assert.equal(new Set(TEAM.map((p) => p[field])).size, TEAM.length)
  assert.equal(new Set(DESKS.map((d) => d.floor + ' ' + d.seat.join(','))).size, TEAM.length)
  for (const p of TEAM) {
    const desk = DESKS[p.id]
    assert.equal(desk.person, p.id)
    assert.equal(desk.floor, p.floor)
    assert.ok(desk.display)
    assert.equal(FOOD[p.food].drink, false)
    assert.equal(FOOD[p.drink].drink, true)
    if (!p.id) continue
    const s = scriptFor(p.id)
    assert.equal(s.options.length, 2)
    assert.equal(s.answers.length, 2)
    assert.ok(
      Object.values(s)
        .flat()
        .every((line) => typeof line === 'string' && line.length > 1)
    )
    const responses = chatLines(p, 'makan', 2, 9, [900, 'taip'], 826)
    assert.equal(responses.length, new Set(responses).size)
    assert.ok(responses.length >= 10)
  }
  for (const field of ['hello', 'question', 'story', 'meeting']) {
    assert.equal(new Set(STAFF.map((p) => scriptFor(p.id)[field])).size, STAFF.length)
  }
  const custom = makeTeam(
    { user_metadata: { display_name: 'Bos Baru' } },
    { 1: { name: '<Rakan>\n', face: 23 }, 2: { face: 24, color: 'invalid' } }
  )
  assert.equal(custom[0].name, 'Bos')
  assert.equal(custom[1].name, 'Rakan')
  assert.equal(custom[1].face, 23)
  assert.equal(custom[2].face, 2)
  assert.equal(custom[2].color, TEAM[2].color)
  assert.equal(TEAM[1].name, 'Didi')
})

test('all ten floors have high-resolution day and night art and reachable activity points', () => {
  assert.equal(Object.keys(PLACES).length, 10)
  assert.ok(ALL.length >= 160)
  assert.equal(nightScene(NIGHT_AT - 1), false)
  assert.equal(nightScene(NIGHT_AT), true)
  assert.equal(nightScene(NIGHT_AT, 'day'), false)
  assert.equal(nightScene(START_TIME, 'night'), true)
  for (const floor of Object.keys(PLACES)) {
    for (const minute of [START_TIME, MAX_TIME]) asset(roomArt(floor, minute))
    assert.ok(clear(floor, ...safeFooting(floor, ...LIFTS[floor])))
    for (const spot of PLACES[floor]) {
      assert.ok(spot.label)
      const path = route(floor, LIFTS[floor], spot.point)
      assert.ok(path.length, spot.label)
      assert.ok(
        path.every((point) => clear(floor, ...point)),
        spot.label
      )
    }
  }
  const w = new World()
  w.visit(8)
  assert.equal(w.pick(836, 345).action, 'library', 'book is selectable in front of the desk')
  assert.equal(w.pick(702, 309).action, 'desk')
  assert.equal(w.pick(1320, 75).action, 'library')
  w.go(8, [838, 438])
  advance(w, 7)
  assert.ok(clear(8, w.owner.x, w.owner.y), 'a floor tap inside furniture resolves to a walkable point')
})

test('all five shift rotations keep scheduled staff in separate places including the surau', () => {
  const w = new World()
  const observed = new Set()
  for (let day = 1; day <= 5; day++) {
    const times = new Set([START_TIME, 525, MAX_TIME])
    for (const p of STAFF) {
      const plan = shiftFor(p, day)
      assert.equal(new Set(plan.map((row) => row[0])).size, plan.length, 'ambiguous shift for ' + p.name)
      assert.equal(scheduled(plan, START_TIME).action, 'keluar')
      assert.equal(scheduled(plan, 525).action, 'kerja')
      assert.equal(scheduled(plan, 570).action, 'mesyuarat')
      assert.equal(scheduled(plan, MAX_TIME).action, 'keluar')
      for (const [t, action] of plan) {
        assert.ok(activities[action], action)
        times.add(t)
      }
    }
    for (const at of [...times].sort((a, b) => a - b)) {
      w.skip(at, day)
      const taken = new Set()
      for (const a of w.actors.slice(1)) {
        observed.add(a.action)
        if (!a.floor) continue
        const key = [a.floor, a.x, a.y].join(',')
        assert.ok(!taken.has(key), [day, at, a.action, key].join(' '))
        taken.add(key)
        if (a.floor === 6) assert.ok(![MATS[0], WUDU[0]].includes(a.goal.point))
        if (a.floor === 5) assert.ok(!CAFE.slice(0, 4).includes(a.goal.point))
      }
    }
  }
  for (const a of [
    'kerja',
    'taip',
    'fokus',
    'baca',
    'wuduk',
    'solat',
    'makan',
    'kudap',
    'minum',
    'angkat',
    'renung',
    'cetak',
    'rehat',
    'senam',
    'keluar',
  ])
    assert.ok(observed.has(a))
})

test('a meeting seats all 21 from work or off-shift, freezes its clock and releases everyone', () => {
  for (const minute of [525, 570, 773, 1150]) {
    const w = new World(undefined, { minute })
    w.beginMeeting()
    advance(w, 16)
    assert.equal(w.occupied, 21)
    assert.equal(w.minute, minute)
    assert.equal(w.floor, 7)
    assert.deepEqual(
      w.actors.map((a) => [a.x, a.y]),
      MEETING
    )
    assert.equal(new Set(MEETING.map(String)).size, 21)
    w.skip(900)
    assert.equal(w.minute, minute)
    w.endMeeting()
    advance(w, 19)
    assert.ok(!w.meeting)
    assert.ok(w.minute > minute)
    assert.equal(w.occupied, 0)
  }
})

test('scheduled meeting chime occurs once, evening stops, and the next day starts at reception', () => {
  const events = []
  const w = new World((e) => events.push(e), { minute: 567 })
  advance(w, 6)
  assert.equal(events.filter((x) => x === 'gathering').length, 1)
  w.skip(1199)
  advance(w, 10)
  assert.equal(w.minute, 1200)
  assert.equal(w.speed, 0)
  w.visit(8)
  w.nextDay()
  assert.equal(w.day, 2)
  assert.equal(w.floor, 1)
  assert.equal(w.speed, 1)
})

test('lunch guests sit together, one meal posts on arrival, and interrupted actions give no credit', () => {
  const meals = []
  const w = new World(
    (event, payload) => {
      if (event === 'arrived') meals.push(payload)
    },
    { minute: 768 }
  )
  w.meal(FOOD.salai, 3, CAFE[2])
  advance(w, 12)
  assert.equal(w.actors[3].meal, 'salai')
  assert.equal(w.owner.action, 'makan')
  assert.equal(w.owner.seat, true)
  assert.deepEqual(w.owner.goal.point, CAFE[2])
  assert.deepEqual(w.actors[3].goal.point, CAFE[3])
  assert.equal(meals.length, 1)
  advance(w, 20)
  assert.equal(w.owner.action, 'berdiri')
  w.visit(1)
  w.meal(FOOD.tehTarik, 0, CAFE[2])
  w.visit(9)
  advance(w, 12)
  assert.equal(meals.length, 1)
})

test('every menu item has its own illustrated tile, and all music and effects are packaged', () => {
  assert.equal(MENU.length, 62)
  assert.equal(Object.keys(FOOD).length, MENU.length)
  assert.equal(new Set(MENU.map((m) => JSON.stringify(spriteStyle(m.id, 'food')))).size, MENU.length)
  for (const [i, m] of MENU.entries()) {
    assert.ok(m.name && m.desc)
    asset(spriteUrl('food', i))
  }
  for (let face = 0; face < 24; face++) for (const g of ['cast', 'back']) asset(spriteUrl(g, face))
  assert.notDeepEqual(specials(1, 777), specials(2, 777))
  assert.deepEqual(
    specials(1, 777).map((m) => m.group),
    [1, 3, 4]
  )
  assert.equal(TRACKS.length, 5)
  for (const track of TRACKS) asset('/office/' + track.id + '.mp3')
  for (const effect of 'kekunci kaki kerusi cawan kopibancuh minum kudapan halaman loceng hujanbunyi suasana kucing air pintu cetak ting klik'.split(
    ' '
  ))
    asset('/office/' + effect + '.mp3')
})
test('device levels are bounded and music stays paused until requested on a new visit', () => {
  assert.deepEqual(deviceMix(null), defaults)
  assert.deepEqual(deviceMix({ track: 5, music: '4', effects: null }), defaults)
  assert.deepEqual(
    deviceMix({
      playing: true,
      ambient: true,
      repeat: true,
      track: 4,
      sfx: -1,
      room: 3,
      music: 0.7,
      effects: false,
    }),
    {
      ...defaults,
      repeat: true,
      track: 4,
      sfx: 0,
      room: 1,
      music: 0.7,
      effects: false,
    }
  )
})
