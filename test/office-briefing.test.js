import assert from 'node:assert/strict'
import test from 'node:test'
import {
  analyse,
  actualTime,
  deskReport,
  malaysiaMidnight,
  measure,
  salesByHour,
  SUBJECTS,
  valueNow,
} from '../src/office/briefing.js'
import {
  createMission,
  DAY,
  discussion,
  followUp,
  noteText,
  reviewedResult,
  sensitivity,
} from '../src/office/decisions.js'
import { validBrief, validEntry } from '../src/office/entries.js'
import { calculatePacks, packBrief, packExample, validPlan } from '../src/office/packs.js'
import { replyTo, countsFor } from '../src/office/replies.js'
import { TEAM } from '../src/office/team.js'

const midnight = Date.parse('2026-12-31T16:00:00Z') // Jan 1, 00:00 MYT
const at = midnight + 9 * 3600000
const iso = (t) => new Date(t).toISOString()
const sale = (id, ms, net = 90, fee = 10, currency = 'MYR', platform = 'Store') => ({
  id,
  sold_at: iso(ms),
  platform,
  currency,
  net_credit: net,
  platform_fee: fee,
  inventory_applied: true,
})
const line = (sale_id, item_id, quantity) => ({ sale_id, item_id, quantity })
const bare = () => ({
  items: [],
  sales: [],
  saleItems: [],
  businessExpenses: [],
  entries: {},
  mr: { items: [], sales: [], saleItems: [], setFamilies: [] },
})
const mission = (b, topic = 'jualan', variant = 0, n = 1) =>
  createMission({ b, topic, assignee: 12, assigneeName: 'Luqman', variant, n, at, note: 'Semak resit.' })
function fixture() {
  const data = bare()
  data.items = [
    { id: 'i', name: 'Blue Stove', kind: 'item', stock: 3, active: true },
    { id: 'g', name: 'Gems', kind: 'currency', stock: 234_000, active: true },
    { id: 'h', name: 'Hidden', kind: 'item', stock: 92, active: false },
  ]
  data.sales = [
    sale('s', midnight - DAY),
    sale('t', midnight - DAY, 120, 1, 'USD', 'Second'),
    sale('future', at + 1),
  ]
  data.saleItems = [line('s', 'i', 9), line('s', 'i', 1), line('s', 'g', 2000), line('future', 'i', 10)]
  data.mr.items = [
    { id: 'i', name: 'Royal Chair', current_quantity: 37, low_stock_threshold: 40 },
    { id: 't', name: 'Royal Table', current_quantity: 11, low_stock_threshold: 2 },
    { id: 'a', name: 'Past Table', current_quantity: 50, is_archived: true },
    { id: 'b', name: 'Cash (MR)', current_quantity: 1_000_000 },
    { id: 'c', name: 'Coins', category: 'Currency', current_quantity: 9_000 },
  ]
  data.mr.sales = [
    { ...sale('s', midnight - 7 * DAY, 45, 5), inventory_applied: false },
    sale('today', midnight),
    sale('now', at, 35, 5, 'USD'),
  ]
  data.mr.saleItems = [line('s', 'i', 4), line('s', 't', 1), line('s', 'b', 99999)]
  data.mr.setFamilies = [
    { id: 'r', name: 'Royal', active: true, table_item_id: 't', chair_item_id: 'i', chairs_per_set: 4 },
  ]
  data.businessExpenses = ['SHARED', 'MR', 'RAR', 'MR'].map((workspace, i) => ({
    incurred_at: iso(midnight - 10),
    amount: 10 * (1 + i),
    currency: 'USD',
    workspace,
    voided_at: i === 3 ? iso(at) : null,
  }))
  return data
}

test('Malaysia days are inclusive at the start, exclusive at the end, and cross month/year boundaries', () => {
  const data = bare()
  assert.equal(actualTime(midnight), '00:00:00')
  assert.equal(malaysiaMidnight(at), midnight)
  for (const days of [7, 28]) {
    data.sales = [
      -days * 2 * DAY - 1,
      -days * 2 * DAY,
      -days * DAY - 1,
      -days * DAY,
      -1,
      0,
      at - midnight,
      at - midnight + 1,
    ].map((offset, i) => sale(i, midnight + offset))
    const b = analyse(data, at, days)
    assert.deepEqual(
      b.before.map((s) => s.id),
      [2, 1]
    )
    assert.deepEqual(
      b.current.map((s) => s.id),
      [4, 3]
    )
    assert.deepEqual(
      b.today.map((s) => s.id),
      [6, 5]
    )
    assert.equal(b.month.length, 2)
    assert.equal(b.daily.length, days)
    assert.equal(
      b.daily.reduce((n, i) => n + i),
      2
    )
    assert.equal(b.daily[0], 1)
    assert.equal(b.daily.at(-1), 1)
    assert.deepEqual(
      salesByHour(b).map((s) => s.count),
      [1, 0, 0, 1]
    )
  }
})

test('same weekday comparisons stop at the same local second', () => {
  const data = bare()
  data.sales = [
    sale(1, at - 7 * DAY + 1),
    sale(2, at - 7 * DAY),
    sale(3, midnight - 7 * DAY),
    sale(4, at - 28 * DAY),
    sale(5, midnight - 28 * DAY - 1),
  ]
  assert.deepEqual(
    analyse(data, at).sameTime.map((x) => x.orders),
    [2, 0, 0, 1]
  )
})

test('roles, currencies, virtual stock, duplicate sale lines, voids and shared expenses stay distinct', () => {
  const data = fixture()
  assert.ok(validBrief(data))
  const b = analyse(data, at)
  assert.deepEqual(
    b.games.map((g) => [g.game, g.units, g.count]),
    [
      ['RAR', 3, 2],
      ['MR', 48, 1],
    ]
  )
  assert.equal(b.items.length, 3)
  assert.deepEqual(
    b.recent.map((r) => [r.code, r.net, r.fee]),
    [
      ['MYR', 135, 15],
      ['USD', 120, 1],
    ]
  )
  assert.deepEqual(b.spend, [{ code: 'USD', orders: 3, net: 60 }])
  assert.equal(b.short.length, 1)
  const risk = b.short[0]
  assert.deepEqual([risk.name, risk.qty, risk.orders, risk.deficit], ['Blue Stove', 10, 1, 7])
  assert.equal(b.highlights.audit.baseline, 1)
  assert.equal(deskReport(9, b).count, 48)
  assert.equal(deskReport(13, b).count, 2)
  assert.equal(
    deskReport(9, b).trend.reduce((n, i) => n + i),
    1
  )
  assert.deepEqual(countsFor(b), { today: 2, recent: 3, previous: 0, mr: 1, rar: 2, short: 1 })
  for (const [scope, amount] of [
    ['MR', 20],
    ['RAR', 30],
  ]) {
    const sub = analyse(data, at, 7, scope)
    assert.equal(sub.spend[0].net, amount)
    assert.ok(sub.channels.every((c) => c.game === scope))
    assert.ok(sub.items.every((i) => i.game === scope))
  }
  const receipt = mission(b, 'audit', 1)
  assert.equal(receipt.key, 'expenses')
  assert.equal(receipt.baseline, 3)
  assert.equal(receipt.destination.page, 'expenses')
})

test('sales guidance targets the declining platform and the affected product, without pushing depleted stock', () => {
  const data = fixture()
  data.items.push({ id: 'other', name: 'Oven', kind: 'item', stock: 12, active: true })
  for (let i = 0; i < 5; i++) {
    data.sales.push(sale('old' + i, midnight - 9 * DAY))
    data.saleItems.push(line('old' + i, 'other', 6))
  }
  const b = analyse(data, at)
  const action = b.highlights.jualan
  assert.equal(action.channel, 'RAR-MYR-Store')
  assert.equal(action.item, 'other')
  assert.match(action.evidence, /Oven/)
  assert.match(action.title, /turun 4/)
  assert.equal(mission(b).destination.workspace, 'rar')
  data.items[3].stock = 0
  const next = analyse(data, at)
  assert.equal(next.highlights.jualan.tight, true)
  assert.match(next.highlights.jualan.action, /kosong/)
  assert.notEqual(next.highlights.promosi.item, 'other')
})

test('six topics, two choices, two lengths and all scopes give valid saved decisions even with empty books', () => {
  assert.equal(SUBJECTS.length, 6)
  for (const data of [bare(), fixture()])
    for (const filter of ['all', 'MR', 'RAR'])
      for (const days of [7, 28]) {
        const b = analyse(data, at, days, filter)
        for (const [topic] of SUBJECTS)
          for (const variant of [0, 1]) {
            const r = mission(b, topic, variant)
            assert.ok(validEntry('mission:fixture', r), [topic, filter, days, variant].join(' '))
            assert.equal(r.tasks.length, 3)
            assert.equal(r.method, variant ? discussion(b, topic).option : discussion(b, topic).check)
            assert.equal(r.start, midnight + DAY)
            assert.equal(r.due, r.start + days * DAY)
            assert.doesNotMatch(JSON.stringify(r), /undefined|NaN|Infinity/)
            assert.equal(valueNow(b, r), r.baseline)
            if (!data.sales.length) {
              assert.equal(r.baseline, 0)
              assert.equal(r.scenario, '')
            }
          }
        for (const p of TEAM) {
          const d = deskReport(p.id, b)
          assert.equal(d.trend.length, days)
          assert.ok(d.proposal)
          assert.ok(Number.isFinite(d.count))
        }
      }
})

test('charge scenarios are capped, the change uses percentage points, and missing gross stays unknown', () => {
  const data = fixture()
  const b = analyse(data, at, 7, 'MR'),
    r = mission(b, 'yuran')
  assert.equal(r.baseline, 10)
  assert.equal(sensitivity(b, discussion(b, 'yuran'), 12).value, 'MYR 5.00')
  Object.assign(data.mr.sales[0], { platform_fee: 4, net_credit: 46 })
  assert.equal(measure(analyse(data, at, 7, 'MR'), r).change, '-2 mata peratusan')
  Object.assign(data.mr.sales[0], { platform_fee: 0, net_credit: 0 })
  assert.equal(valueNow(analyse(data, at, 7, 'MR'), r), null)
  assert.equal(valueNow(analyse(data, at, 7, 'RAR'), r), null)
})

test('reviews match the saved window, do not score partial or expired periods and keep the original assignee', () => {
  for (const days of [7, 28]) {
    const data = fixture()
    const r = mission(analyse(data, at, days, 'MR'))
    const partial = followUp(data, r.due - 1, r)
    assert.equal(partial.full, false)
    assert.equal(reviewedResult(partial, r.due - 1), null)
    data.mr.sales.push(
      sale('start', r.start),
      sale('last', r.due - 1),
      sale('after', r.due),
      sale('later', r.due + DAY)
    )
    const date = r.due + 2 * DAY
    const full = followUp(data, date, r)
    assert.equal(full.matched, true)
    assert.equal(full.actual, '2 jualan')
    assert.equal(full.change, '+1 jualan')
    const outcome = reviewedResult(full, date)
    const record = { ...r, checked: [0, 2], review: 'Selesai.', outcome }
    assert.ok(validEntry('mission:complete', record))
    const text = noteText(record, [...TEAM.slice(0, 12), { name: 'New name' }])
    assert.match(text, /Luqman/)
    assert.match(text, /2 jualan/)
    assert.match(text, /Selesai\./)
    const expired = followUp(data, r.start + 60 * DAY + 1, r)
    assert.ok(expired.expired)
    assert.equal(reviewedResult(expired, date), null)
  }
})

test('the book exercise and a live four-chair set give 9 complete, 7 free, 3 chairs short', () => {
  const data = fixture()
  const b = analyse(data, at, 7, 'MR')
  const plan = { ...b.sets[0], held: 2, target: 8 }
  const calc = calculatePacks(plan, b.items)
  assert.deepEqual([calc.capacity, calc.free, calc.ready, calc.over], [9, 7, false, 0])
  assert.deepEqual(
    calc.parts.map((x) => [x.left, x.missing]),
    [
      [2, 0],
      [1, 3],
    ]
  )
  assert.equal(packExample(plan, b.items, 1).value, '3 × Royal Chair')
  const r = mission(packBrief(b, plan), 'stok')
  assert.equal(r.item, 'i')
  assert.equal(r.key, 'packs')
  assert.equal(r.destination.query, 'Royal Chair')
  assert.ok(validEntry('mission:pack', r))
  data.mr.items[0].current_quantity = 41
  data.mr.setFamilies[0].chairs_per_set = 6
  assert.equal(followUp(data, r.due, r).change, '+1 pakej')
  data.mr.items[0].is_archived = true
  assert.equal(followUp(data, r.due, r).ready, false)
  assert.equal(packBrief(analyse(data, at, 7, 'MR'), plan), null)
  assert.equal(calculatePacks({ ...plan, game: 'RAR' }, b.items), null)
  assert.equal(validPlan({ ...plan, parts: [plan.parts[0], plan.parts[0]] }), false)
  for (const target of [0, -3, 3.6, Infinity, NaN, 1_000_001])
    assert.equal(validPlan({ ...plan, target }), false)
})

test('natural questions answer the right business and withhold figures when stale', () => {
  const data = fixture(),
    b = analyse(data, at)
  const context = { data, b, p: TEAM[3], v: {}, fresh: true, turn: 0 }
  const ask = (s, ctx) => replyTo({ ...context, ...ctx }, s).text
  assert.match(ask('jualan MR hari ni'), /2 jualan untuk MR,/)
  assert.match(ask('RAR harini'), /belum ada jualan untuk RAR/)
  assert.match(ask('MR dan RAR today'), /2 jualan untuk MR dan RAR/)
  assert.match(ask('berapa set Royal'), /9 set/)
  assert.match(ask('brp stok Royal Chair hari ni?'), /37 unit/)
  assert.match(ask('bila pesanan paling banyak'), /00:00/)
  assert.match(ask('jualan hari ni', { fresh: false }), /belum dapat/)
  assert.doesNotMatch(ask('berapa set Royal', { fresh: false }), /9 set/)
  assert.doesNotMatch(ask('jualan hari ni', { fresh: false }), /MYR|USD/)
})
