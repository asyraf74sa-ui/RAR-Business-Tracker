import test from 'node:test'
import assert from 'node:assert/strict'
import { chartSeries, plot, soldItems, summarizePeriod, valueFor, asMoney } from '../src/lib/insights.js'
import { walletFinancialOverview } from '../src/lib/dashboard-finance.js'

const now = new Date('2026-03-03T02:31:00Z')
const rates = { MYR: 4, USD: 1, PHP: 50, IDR: 15000 }
const wallet = () =>
  walletFinancialOverview(
    [
      { currency: 'USD', sold_at: '2026-02-28T15:59:59Z', net_credit: 14, platform_fee: 1 },
      { currency: 'USD', sold_at: '2026-02-28T16:00:00Z', net_credit: 12, platform_fee: 1 },
      { currency: 'MYR', sold_at: '2026-03-01T16:00:00Z', net_credit: 120, platform_fee: 4 },
    ],
    [
      {
        event_type: 'supplier_purchase',
        event_at: '2026-03-01T18:00:00Z',
        cash_amount: 44,
        cash_currency: 'MYR',
      },
    ],
    rates,
    now,
    [
      { currency: 'MYR', amount: 120, incurred_at: '2026-03-01T06:00:00Z' },
      { currency: 'USD', amount: 500, incurred_at: '2026-03-01T06:00:00Z', voided_at: '2026-03-02T06:00:00Z' },
      { currency: 'USD', amount: 2, incurred_at: '2026-03-05T06:00:00Z' },
    ]
  )

test('daily chart matches wallet data in Malaysia time, including a later dated expense', () => {
  const overview = wallet()
  const rows = chartSeries(overview, 'current', 'combined', rates, now)
  assert.deepEqual(
    rows.map((r) => r.profit),
    [-18, 19, 0, 0, -2]
  )
  assert.deepEqual(
    rows.map((r) => r.credit),
    [12, 30, 0, 0, 0]
  )
  assert.deepEqual(
    rows.map((r) => r.sales),
    [1, 1, 0, 0, 0]
  )
  assert.equal(
    rows.reduce((n, r) => n + r.profit, 0),
    overview.current.profitUsd.total
  )
  assert.equal(chartSeries(overview, 'previous', 'USD', rates, now).length, 28)
  assert.equal(chartSeries(overview, 'previous', 'USD', rates, now).at(-1).credit, 14)
  assert.deepEqual(
    chartSeries(overview, 'current', 'MYR', rates, now).map((r) => r.sales),
    [0, 1, 0, 0, 0]
  )
})

test('combined charts keep unknown conversions unavailable while original currencies remain usable', () => {
  const overview = wallet()
  assert.equal(valueFor(overview.current.netTotals, 'combined', null).total, null)
  assert.equal(asMoney({ total: null }), '—')
  assert.equal(valueFor(overview.current.netTotals, 'MYR', null).total, 120)
  assert.equal(chartSeries(overview, 'current', 'combined', null, now)[1].credit, null)
  assert.equal(chartSeries(overview, 'current', 'combined', null, now)[1].sales, 1)
})

test('all-time series runs oldest to newest, and lifetime activity omits voided expenses', () => {
  const overview = wallet()
  const lifetime = summarizePeriod(overview, 'lifetime')
  assert.equal(lifetime.sales.length, 3)
  assert.equal(lifetime.expenses.length, 2)
  assert.equal(lifetime.purchaseEvents.length, 1)
  assert.deepEqual(
    chartSeries(overview, 'lifetime', 'combined', rates, now).map((r) => r.credit),
    [14, 42]
  )
  assert.equal(summarizePeriod(overview, 'current'), overview.current)
})

test('a loss sits below zero and a profit above it, even when there is only one data point', () => {
  const { pts, base } = plot([-10, 0, 10], 200, 100, 5)
  assert.deepEqual(pts, [
    [0, 95],
    [100, 50],
    [200, 5],
  ])
  assert.equal(base, 50)
  assert.deepEqual(plot([0], 200, 100, 5).pts, [[100, 95]])
  assert.doesNotMatch(plot([-2, -1], 100, 50, 2).path, /NaN|Infinity/)
})

test('sold items count only relevant orders and exclude virtual currency', () => {
  const items = [
    { id: 'a', name: 'Royal Chair' },
    { id: 'b', name: 'Gems (MR)' },
    { id: 'c', kind: 'currency', name: 'Currency' },
  ]
  const lines = [
    { item_id: 'a', quantity: 9, sale_id: 1 },
    { item_id: 'a', quantity: 3, sale_id: 2 },
    { item_id: 'a', quantity: 1, sale_id: 1 },
    { item_id: 'b', quantity: 1000, sale_id: 1 },
    { item_id: 'c', quantity: 500, sale_id: 1 },
  ]
  assert.deepEqual(soldItems(items, lines, [{ id: 1 }]), [{ ...items[0], quantity: 10 }])
})
