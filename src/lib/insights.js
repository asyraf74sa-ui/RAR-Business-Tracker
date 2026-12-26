import { CURRENCIES } from './constants.js'
import { isMrVirtualCurrencyItem } from './mr-inventory.js'
import { convertCurrencyTotalsToUsd, BUSINESS_TIME_ZONE } from './dashboard-finance.js'
import { formatMoney, toNumber } from './format.js'

const day = new Intl.DateTimeFormat('en-US', { timeZone: BUSINESS_TIME_ZONE, day: 'numeric' })
const date = new Intl.DateTimeFormat('en-US', { timeZone: BUSINESS_TIME_ZONE, day: 'numeric', month: 'short' })
const DAY_MS = 86400000
export function summarizePeriod(overview, periodId) {
  const period = overview[periodId]
  if (periodId !== 'lifetime') return period
  const sales = overview.months.flatMap((month) => month.sales)
  const purchaseEvents = overview.months.flatMap((month) => month.purchaseEvents)
  const expenses = overview.months.flatMap((month) => month.expenses)
  return { ...period, sales, purchaseEvents, expenses }
}

export const reportCurrencies = ['combined', ...CURRENCIES]
export function valueFor(totals, code, rates) {
  if (code === 'combined') return convertCurrencyTotalsToUsd(totals, rates)
  return { total: toNumber(totals[code]), approximate: false }
}

export function asMoney({ total, approximate }, code = 'combined') {
  if (total == null) return '—'
  return (approximate ? '≈ ' : '') + formatMoney(total, code === 'combined' ? 'USD' : code)
}

export function originals(totals, empty = 'No activity') {
  return (
    CURRENCIES.filter((c) => toNumber(totals[c]))
      .map((c) => formatMoney(totals[c], c))
      .join(' · ') || empty
  )
}

function dailyRows(period, now) {
  const start = period.period.startInclusive.getTime()
  // Keep the date from the ledger if this month already contains a dated
  // purchase or expense later than today. Never move it onto today's bar.
  const latest = (rows, key) => rows.reduce((end, row) => Math.max(end, Date.parse(row[key])), now.getTime())
  const last = Math.max(
    latest(period.sales, 'sold_at'),
    latest(period.expenses, 'incurred_at'),
    latest(period.purchaseEvents, 'event_at')
  )
  const end = Math.min(period.period.endExclusive.getTime() - 1, last)
  const length = Math.max(1, Math.floor((end - start) / DAY_MS) + 1)
  const totals = () => Object.fromEntries(CURRENCIES.map((c) => [c, 0]))
  const rows = Array.from({ length }, (_, i) => {
    const when = new Date(start + i * DAY_MS)
    return {
      label: date.format(when),
      tick: day.format(when),
      netTotals: totals(),
      expenseTotals: totals(),
      acquisitionTotals: totals(),
      sales: [],
    }
  })
  const rowAt = (time) =>
    rows[Math.max(0, Math.min(rows.length - 1, Math.floor((new Date(time).getTime() - start) / DAY_MS)))]
  for (const sale of period.sales) {
    const row = rowAt(sale.sold_at)
    row.netTotals[sale.currency.toUpperCase()] += toNumber(sale.net_credit)
    row.sales.push(sale)
  }
  for (const expense of period.expenses)
    rowAt(expense.incurred_at).expenseTotals[expense.currency.toUpperCase()] += toNumber(expense.amount)
  for (const purchase of period.purchaseEvents)
    rowAt(purchase.event_at).acquisitionTotals[purchase.cash_currency.toUpperCase()] += toNumber(
      purchase.cash_amount
    )
  for (const row of rows) {
    row.profitTotals = Object.fromEntries(
      CURRENCIES.map((c) => [c, row.netTotals[c] - row.expenseTotals[c] - row.acquisitionTotals[c]])
    )
  }
  return rows
}

export function chartSeries(overview, periodId, code, rates, now = new Date()) {
  const rows =
    periodId === 'lifetime'
      ? overview.months
          .slice()
          .reverse()
          .map((x) => ({ ...x, label: x.period.label, tick: x.period.label.slice(0, 3) }))
      : dailyRows(overview[periodId], now)
  return rows.map((row) => {
    const value = (key) => valueFor(row[key], code, rates).total
    return {
      label: row.label,
      tick: row.tick,
      credit: value('netTotals'),
      costs: value('acquisitionTotals'),
      expenses: value('expenseTotals'),
      profit: value('profitTotals'),
      sales: row.sales.filter((sale) => code === 'combined' || sale.currency.toUpperCase() === code).length,
    }
  })
}

// Horizontal cubic tangents keep the curve within each pair of observed values.
export function plot(values, width, height, inset = 0) {
  const min = Math.min(0, ...values)
  const max = Math.max(0, ...values)
  const range = max - min || 1
  const y = (value) => height - inset - ((value - min) / range) * (height - inset * 2)
  const pts = values.map((value, i) => [
    values.length === 1 ? width / 2 : (i * width) / (values.length - 1),
    y(value),
  ])
  let path = ''
  pts.forEach(([x, py], i) => {
    if (!i) path = `M${x},${py}`
    else {
      const [a, b] = pts[i - 1]
      const dx = (x - a) * 0.38
      path += ` C${a + dx},${b} ${x - dx},${py} ${x},${py}`
    }
  })
  return { pts, path, area: `${path} L${width},${y(0)} L0,${y(0)} Z`, min, max, base: y(0) }
}

export function soldItems(items, lines, sales) {
  const ids = new Set(sales.map((s) => s.id))
  const quantities = new Map()
  for (const l of lines)
    if (ids.has(l.sale_id)) quantities.set(l.item_id, (quantities.get(l.item_id) || 0) + toNumber(l.quantity))
  return items
    .filter(
      (i) => i.kind !== 'currency' && (i.kind === 'item' || !isMrVirtualCurrencyItem(i)) && quantities.has(i.id)
    )
    .map((i) => ({ ...i, quantity: quantities.get(i.id) }))
    .sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name))
}
