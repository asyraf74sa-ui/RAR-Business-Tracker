import { useMemo, useState, useEffect } from 'react'
import {
  ArrowUpRight,
  ArrowRight,
  Boxes,
  Wallet,
  ChartNoAxesCombined,
  ChevronDown,
  ChevronRight,
  CircleDollarSign,
  Plus,
  RefreshCw,
  Eye,
  EyeOff,
  PackageOpen,
  Gem,
  ReceiptText,
  Landmark,
  CreditCard,
  Layers,
  TicketCheck,
  CalendarDays,
} from 'lucide-react'
import { Button, Dialog, EmptyState, IconButton } from '../components/ui.jsx'
import ActivityPlot, { Trend } from '../components/ActivityPlot.jsx'
import { CURRENCIES } from '../lib/constants.js'
import {
  malaysiaMonthPeriod,
  walletFinancialOverview,
  compareUsdTotals,
  BUSINESS_TIME_ZONE,
} from '../lib/dashboard-finance.js'
import {
  buildUnifiedFinancialOverview,
  expensesForWorkspace,
  platformPerformance,
  salesForWorkspace,
} from '../lib/business-workspaces.js'
import {
  asMoney,
  chartSeries,
  originals,
  reportCurrencies,
  soldItems,
  summarizePeriod,
  valueFor,
} from '../lib/insights.js'
import { formatMoney, formatQuantity, toNumber, formatDateTime } from '../lib/format.js'
import { isMrVirtualCurrencyItem } from '../lib/mr-inventory.js'
import { fxClient } from '../lib/fx-client.js'
import './overview.css'

const titles = { all: 'Overview', mr: 'My Restaurant', rar: 'Run a Restaurant' }
const periods = { current: 'This month', previous: 'Last month', lifetime: 'All time' }
const metricTiles = [
  ['profit', 'Net profit', 'profitTotals', ChartNoAxesCombined, 'green'],
  ['sales', 'Sales', null, TicketCheck, 'blue'],
  ['costs', 'Stock costs', 'acquisitionTotals', PackageOpen, 'amber'],
  ['expenses', 'Expenses', 'expenseTotals', CircleDollarSign, 'violet'],
]
const dateStamp = new Intl.DateTimeFormat('en-GB', {
  timeZone: BUSINESS_TIME_ZONE,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})
const activityTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: BUSINESS_TIME_ZONE,
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})
const originalLabel = (c) => (c === 'combined' ? 'All · USD' : c)

function Link({ children, onClick }) {
  return (
    <button className="quiet-link" onClick={onClick}>
      {children} <ChevronRight size={15} />
    </button>
  )
}

function PlatformIcon({ name = '' }) {
  const hues = {
    gameflip: 159,
    zeusx: 259,
    eldorado: 35,
    paypal: 210,
    itemku: 15,
    tng: 194,
    g2g: 8,
    playerauctions: 232,
  }
  return (
    <span className="platform-icon" style={{ '--hue': hues[name.toLowerCase()] ?? 210 }}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  )
}

function ScopeMark({ game }) {
  return (
    <span className={`scope-mark mark-${game}`}>
      {game === 'RAR' ? <Gem size={19} /> : game === 'MR' ? <Layers size={18} /> : <Landmark size={18} />}
    </span>
  )
}

function CurrencyTabs({ currency, setCurrency }) {
  return (
    <div className="currency-choices" role="group" aria-label="Reporting currency">
      {reportCurrencies.map((c) => (
        <button key={c} onClick={() => setCurrency(c)} aria-pressed={currency === c}>
          {originalLabel(c)}
        </button>
      ))}
    </div>
  )
}

function TrendCompare({ amount, previous }) {
  const comparison = compareUsdTotals(amount, previous)
  if (comparison.status !== 'comparable') return null
  const positive = comparison.percent >= 0
  return (
    <span className={`comparison ${positive ? 'plus' : 'minus'}`}>
      <ArrowUpRight size={14} />
      {formatQuantity(Math.abs(comparison.percent), 1)}% <span>vs last month</span>
    </span>
  )
}

function ReportLines({ row, cash, notes = false }) {
  const rows = [
    ['Gross sales', Object.fromEntries(CURRENCIES.map((c) => [c, row.netTotals[c] + row.feeTotals[c]]))],
    ['Platform fees', row.feeTotals],
    ['Net wallet credit', row.netTotals],
    ['Stock costs', row.acquisitionTotals],
    ['Operating expenses', row.expenseTotals],
    ['Net profit', row.profitTotals],
  ]
  return (
    <div className="report-lines">
      {rows.map(([name, totals]) => (
        <div key={name}>
          <span>
            {name}
            {notes && <small>{originals(totals, '—')}</small>}
          </span>
          <b>{cash(totals)}</b>
        </div>
      ))}
    </div>
  )
}

function Contributions({ overview, periodId, val, cash, onNavigate }) {
  const group = ['RAR', 'MR'].map((game) => ({ game, row: overview.games[game][periodId] }))
  const total = val(overview[periodId].netTotals).total
  return (
    <section className="surface breakdown">
      <header>
        <h2>By business</h2>
        <span>Wallet credit</span>
      </header>
      {group.map(({ game, row }) => {
        const net = val(row.netTotals).total
        const pct = total > 0 && net != null ? (net / total) * 100 : null
        return (
          <div key={game}>
            <button className="split-head" onClick={() => onNavigate('dashboard', game.toLowerCase())}>
              <ScopeMark game={game} />
              <span>
                <strong>{titles[game.toLowerCase()]}</strong>
                <small>{game}</small>
              </span>
              <b>{cash(row.netTotals)}</b>
              <ChevronRight size={16} />
            </button>
            <div className={`mini-bar mark-${game}`}>
              <span style={{ width: `${Math.max(0, Math.min(pct ?? 0, 100))}%` }} />
            </div>
            <span className="split-caption">
              <span>
                Profit <b>{cash(row.profitTotals)}</b>
              </span>
              <span>{pct != null ? `${formatQuantity(pct, 1)}%` : '—'}</span>
            </span>
          </div>
        )
      })}
      <footer>
        <span>Shared expenses</span>
        <b>{cash(overview.games.SHARED[periodId].expenseTotals)}</b>
      </footer>
    </section>
  )
}

function Operations({ data, scope, onNavigate, sales }) {
  const mr = scope === 'mr'
  const items = mr ? data.mr.items : data.items
  const physical = items.filter((item) =>
    mr ? !item.is_archived && !isMrVirtualCurrencyItem(item) : item.kind === 'item' && item.active
  )
  const units = physical.reduce((sum, i) => sum + toNumber(i.stock ?? i.current_quantity), 0)
  const top = soldItems(items, mr ? data.mr.saleItems : data.saleItems, sales).slice(0, 5)
  return (
    <section className="surface leaders">
      <header>
        <h2>Top items</h2>
        <Link onClick={() => onNavigate('inventory')}>Inventory</Link>
      </header>
      <div className="leader-total">
        <Boxes size={18} /> {formatQuantity(units)} units · {physical.length} active items
      </div>
      {top.length ? (
        top.map((i, k) => (
          <div className="leader" key={i.id}>
            <span>{k + 1}</span>
            <strong>{i.name}</strong>
            <small>{formatQuantity(i.quantity)} sold</small>
          </div>
        ))
      ) : (
        <EmptyState title="No items sold in this period" icon={Boxes} />
      )}
    </section>
  )
}

function Farm({ data, onNavigate }) {
  const accounts = toNumber(data.farmConfig?.farming_accounts, 3)
  const days = toNumber(data.farmConfig?.cycle_days, 2.5)
  const per = accounts * toNumber(data.farmConfig?.units_per_item_per_account, 1)
  const units =
    per * data.items.filter((item) => item.kind === 'item' && item.active && item.is_farm_item).length
  const actual = data.inventoryEvents
    .filter((e) => e.event_type === 'farm' && Date.parse(e.event_at) > Date.now() - 30 * 86400000)
    .reduce((sum, e) => sum + toNumber(e.quantity_delta), 0)
  const last = data.farmConfig?.last_claim_at
  const gems = data.items.find((i) => i.kind === 'currency' && i.name.toLowerCase() === 'gems')
  return (
    <section className="surface">
      <header>
        <h2>Farm & gems</h2>
        <Link onClick={() => onNavigate('farming')}>Open farm</Link>
      </header>
      <div className="dashboard-facts">
        {[
          ['Gems', formatQuantity(gems?.stock)],
          ['Accounts', accounts],
          ['Cycle', `${days} days`],
          ['Per item', formatQuantity(per)],
          ['Per cycle', formatQuantity(units)],
          ['30-day forecast', `≈ ${formatQuantity(days > 0 ? (units * 30) / days : 0)}`],
          ['Claimed in 30 days', formatQuantity(actual)],
          ['Last claim', formatDateTime(last)],
          ['Next estimate', last && days > 0 ? formatDateTime(Date.parse(last) + days * 86400000) : '—'],
        ].map(([key, value]) => (
          <div key={key}>
            <small>{key}</small>
            <b>{value}</b>
          </div>
        ))}
      </div>
    </section>
  )
}

function Monthly({ overview, cash, val, scope }) {
  return (
    <section className="surface statement">
      <header>
        <h2>Monthly statements</h2>
        <span>Malaysia time</span>
      </header>
      <div className="statement-line column-names">
        <span>Month</span>
        <span>Sales</span>
        <span>Wallet credit</span>
        <span>Stock costs</span>
        <span>Expenses</span>
        <span>Net profit</span>
        <i />
      </div>
      {overview.months.map((row) => (
        <details key={row.period.key}>
          <summary className="statement-line">
            <strong>{row.period.label}</strong>
            <span>{row.sales.length}</span>
            <span>{cash(row.netTotals)}</span>
            <span>{cash(row.acquisitionTotals)}</span>
            <span>{cash(row.expenseTotals)}</span>
            <b className={val(row.profitTotals).total < 0 ? 'text-negative' : 'text-positive'}>
              {cash(row.profitTotals)}
            </b>
            <ChevronDown size={15} />
          </summary>
          <section>
            <p>
              {row.sales.length} sales · {row.purchaseEvents.length} purchases · {row.expenses.length} expenses
              · All currencies
            </p>
            <ReportLines row={row} cash={cash} notes />
            {scope === 'all' && (
              <div className="report-lines">
                {Object.keys(row.contributions).map((game) => {
                  const gameRow = overview.games[game].months.find((m) => m.period.key === row.period.key)
                  return (
                    <div key={game}>
                      <span>{game === 'SHARED' ? 'Shared cost' : `${game} profit`}</span>
                      <b>{cash((game === 'SHARED' ? gameRow?.expenseTotals : gameRow?.profitTotals) || {})}</b>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </details>
      ))}
    </section>
  )
}

export default function UnifiedDashboard({ data, scope, onNavigate, onRefresh, refreshing }) {
  const [now, setNow] = useState(() => new Date())
  const [fx, setFx] = useState({ status: 'loading', data: null })
  const [periodId, setPeriod] = useState('current')
  const [currency, setCurrency] = useState('combined')
  const [platformCode, setPlatformCode] = useState('USD')
  const [modal, setModal] = useState(null)
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    let active = true
    const update = () => {
      if (document.hidden) return
      setNow(new Date())
      fxClient
        .getRates()
        .then((data) => active && setFx({ status: 'ready', data }))
        .catch(() => active && setFx({ status: 'unavailable', data: null }))
    }
    update()
    const interval = setInterval(update, 15 * 60000)
    const boundary = setTimeout(
      update,
      Math.min(malaysiaMonthPeriod().endExclusive.getTime() - Date.now() + 100, 2147000000)
    )
    document.addEventListener('visibilitychange', update)
    return () => {
      active = false
      clearInterval(interval)
      clearTimeout(boundary)
      document.removeEventListener('visibilitychange', update)
    }
  }, [data])

  const rates = fx.data?.rates
  const all = scope === 'all'
  const records = scope === 'mr' ? data.mr : data
  const overview = useMemo(() => {
    const expenses = expensesForWorkspace(data, scope)
    return all
      ? buildUnifiedFinancialOverview(
          data.sales,
          data.mr.sales,
          data.inventoryEvents,
          data.mr.inventoryEvents,
          rates,
          now,
          expenses
        )
      : walletFinancialOverview(salesForWorkspace(data, scope), records.inventoryEvents, rates, now, expenses)
  }, [data, scope, records, all, rates, now])
  const period = useMemo(() => summarizePeriod(overview, periodId), [overview, periodId])
  const series = useMemo(
    () => chartSeries(overview, periodId, currency, rates, now),
    [overview, periodId, currency, rates, now]
  )
  const val = (totals) => valueFor(totals, currency, rates)
  const cash = (totals) => asMoney(val(totals), currency)
  const periodSales = useMemo(
    () =>
      period.sales
        .filter((s) => currency === 'combined' || s.currency === currency)
        .sort((a, b) => Date.parse(b.sold_at) - Date.parse(a.sold_at)),
    [period, currency]
  )
  const credit = val(period.netTotals)
  const primaryCode = currency === 'combined' ? platformCode : currency
  const platforms = platformPerformance(period.sales, primaryCode)
  const setCode = (code) => {
    setCurrency(code)
    if (code !== 'combined') setPlatformCode(code)
  }
  const fxInfo =
    fx.status === 'loading'
      ? 'Updating rates'
      : fx.status === 'unavailable'
        ? 'Rates unavailable'
        : `${fx.data.fallback ? 'Saved rates' : 'FX'} · ${fx.data.rateDate || dateStamp.format(new Date(fx.data.updatedAt))}`
  const current = periodId === 'current'
  const label = periodId === 'lifetime' ? 'All time' : period.period.label
  const close = () => setModal(null)
  const totalSales = overview.months.reduce((sum, r) => sum + r.sales.length, 0)
  const detailRow = modal && typeof modal === 'object' ? modal : null
  const singleSale = () => (all ? setModal('choose') : onNavigate('sale'))
  return (
    <div className="overview-page">
      <header className="overview-head">
        <div>
          <p>
            {dateStamp.format(now)} <span>·</span> MYT
          </p>
          <h1>{titles[scope]}</h1>
        </div>
        <div>
          <IconButton
            className="desk-refresh"
            disabled={refreshing}
            label="Refresh balances"
            onClick={onRefresh}
          >
            <RefreshCw size={17} className={refreshing ? 'spin' : ''} />
          </IconButton>
          <label className="choice period-choice">
            <CalendarDays size={16} />
            {periods[periodId]}
            <ChevronDown size={15} />
            <select
              aria-label="Reporting period"
              value={periodId}
              onChange={(event) => setPeriod(event.target.value)}
            >
              {Object.entries(periods).map(([key, value]) => (
                <option key={key} value={key}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <Button onClick={singleSale}>
            <Plus size={18} />
            Record sale
          </Button>
        </div>
      </header>
      <div className="overview-main">
        <div className="pass-stack">
          <section className="prism-pass">
            <header>
              <span>
                <Wallet size={21} /> {all ? 'Business' : scope.toUpperCase()} Wallet
              </span>
              <button
                onClick={() => setHidden(!hidden)}
                aria-label={hidden ? 'Show wallet balance' : 'Hide wallet balance'}
              >
                {hidden ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </header>
            <div className="pass-body">
              <span>Net wallet credit · {label}</span>
              <strong>
                {hidden ? '••••••' : credit.total == null ? 'FX unavailable' : cash(period.netTotals)}
              </strong>
              <div>
                {!hidden && current && (
                  <TrendCompare amount={credit.total} previous={val(overview.previous.netTotals).total} />
                )}
                {!hidden &&
                  (!current ||
                    !compareUsdTotals(credit.total, val(overview.previous.netTotals).total).percent) && (
                    <small>
                      {credit.total == null
                        ? 'Choose a currency below'
                        : `${periodSales.length} sales · ${currency === 'combined' ? 'USD equivalent' : currency}`}
                    </small>
                  )}
              </div>
            </div>
            <CurrencyTabs currency={currency} setCurrency={setCode} />
          </section>
        </div>
        <ActivityPlot
          rows={series}
          currency={currency}
          isLifetime={periodId === 'lifetime'}
          approximate={
            currency === 'combined' &&
            [period.usd, period.acquisitionUsd, period.expenseUsd].some((c) => c.approximate)
          }
        />
      </div>
      <div className="overview-metrics">
        {metricTiles.map(([key, name, totals, Icon, color]) => (
          <button
            className={`metric-tile tint-${color}`}
            key={key}
            onClick={() => setModal(key === 'sales' ? 'sales' : 'totals')}
          >
            <span>
              <i>
                <Icon size={18} />
              </i>
              {name}
              <ChevronRight size={14} />
            </span>
            <div>
              <b>{totals ? cash(period[totals]) : formatQuantity(periodSales.length)}</b>
              <Trend values={series.map((r) => r[key])} />
            </div>
            {totals && val(period[totals]).total == null && <small>{originals(period[totals])}</small>}
          </button>
        ))}
      </div>
      <div className="overview-columns">
        <section className="surface latest">
          <header>
            <h2>Recent sales</h2>
            <Link onClick={() => onNavigate('history')}>History</Link>
          </header>
          {periodSales.slice(0, 5).map((s) => (
            <button key={s.game + s.id} onClick={() => setModal(s)}>
              <PlatformIcon name={s.platform} />
              <span>
                <strong>{s.platform}</strong>
                <small>{activityTime.format(new Date(s.sold_at))}</small>
              </span>
              <i className={`game-flag mark-${s.game}`}>{s.game}</i>
              <b>{formatMoney(s.net_credit, s.currency)}</b>
              <ChevronRight size={15} />
            </button>
          ))}
          {!periodSales.length && <EmptyState title="No sales in this period" icon={ReceiptText} />}
        </section>
        {all ? (
          <Contributions {...{ overview, periodId, cash, val, onNavigate }} />
        ) : (
          <Operations {...{ data, scope, onNavigate, sales: periodSales }} />
        )}
      </div>
      <section className="surface balance-strip">
        <header>
          <h2>Original currencies</h2>
          <Link onClick={() => setModal('fx')}>{fxInfo}</Link>
        </header>
        <div>
          {CURRENCIES.map((c) => (
            <button
              key={c}
              onClick={() => setCode(currency === c ? 'combined' : c)}
              aria-pressed={currency === c}
            >
              <span>
                {c} <small>· {period.sales.filter((s) => s.currency === c).length} sales</small>
              </span>
              <b>{formatMoney(period.netTotals[c], c)}</b>
            </button>
          ))}
        </div>
      </section>
      <div className="overview-columns">
        <section className="surface">
          <header>
            <h2>Cash flow</h2>
            <Link onClick={() => setModal('totals')}>Details</Link>
          </header>
          <ReportLines row={period} cash={cash} />
          <p className="fine-print">
            Wallet credit already accounts for platform fees. Profit deducts recorded stock costs and operating
            expenses.
          </p>
        </section>
        <section className="surface">
          <header>
            <h2>Platforms</h2>
            <label className="choice">
              {primaryCode}
              <ChevronDown size={14} />
              <select
                aria-label="Platform currency"
                value={primaryCode}
                onChange={(e) =>
                  currency === 'combined' ? setPlatformCode(e.target.value) : setCode(e.target.value)
                }
              >
                {CURRENCIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          </header>
          {platforms.map((p) => (
            <div className="platform-line" key={p.platform}>
              <PlatformIcon name={p.platform} />
              <span>
                <strong>{p.platform}</strong>
                <small>
                  {p.orders} sales · {p.games.join(' + ')}
                </small>
              </span>
              <span>
                <b>{formatMoney(p.net, primaryCode)}</b>
                <small>Fees {formatMoney(p.fees, primaryCode)}</small>
              </span>
              <small>
                {period.netTotals[primaryCode] > 0
                  ? `${formatQuantity((p.net / period.netTotals[primaryCode]) * 100, 1)}%`
                  : '—'}
              </small>
            </div>
          ))}
          {!platforms.length && <EmptyState title={`No ${primaryCode} activity`} icon={CreditCard} />}
        </section>
      </div>
      {scope === 'rar' && <Farm data={data} onNavigate={onNavigate} />}
      {scope === 'mr' && (
        <section className="surface">
          <header>
            <h2>Furniture sets</h2>
            <Link onClick={() => onNavigate('inventory')}>Inventory</Link>
          </header>
          <div className="dashboard-facts">
            {data.mr.setStock.map((s) => (
              <div key={s.family_id}>
                <b>{s.name}</b>
                <strong>{s.completed_sets} sets</strong>
                <small>
                  {s.tables} tables · {s.chairs} chairs
                </small>
                <small>
                  Extra {s.excess_tables} tables · {s.excess_chairs} chairs
                </small>
              </div>
            ))}
          </div>
        </section>
      )}
      {all && (
        <section className="surface quick-stock">
          <header>
            <h2>Inventory</h2>
            <span>Live stock</span>
          </header>
          <div>
            {['rar', 'mr'].map((ws) => {
              const items =
                ws === 'rar'
                  ? data.items.filter((i) => i.active && i.kind === 'item')
                  : data.mr.items.filter((i) => !i.is_archived && !isMrVirtualCurrencyItem(i))
              return (
                <button key={ws} onClick={() => onNavigate('inventory', ws)}>
                  <ScopeMark game={ws.toUpperCase()} />
                  <span>
                    <strong>{titles[ws]}</strong>
                    <small>
                      {items.length} active items ·{' '}
                      {formatQuantity(items.reduce((n, i) => n + toNumber(i.stock ?? i.current_quantity), 0))}{' '}
                      units
                    </small>
                  </span>
                  <ArrowRight size={17} />
                </button>
              )
            })}
          </div>
        </section>
      )}
      <Monthly {...{ overview, scope, cash, val }} />
      <div className="surface comparisons">
        {['current', 'previous', 'lifetime'].map((id) => (
          <button
            key={id}
            onClick={() => {
              setPeriod(id)
              window.scrollTo({ top: 0 })
            }}
          >
            <small>{periods[id]} · Wallet</small>
            <b>{cash(overview[id].netTotals)}</b>
            <span>{originals(overview[id].netTotals)}</span>
          </button>
        ))}
      </div>
      <footer className="overview-note">
        <span>{formatQuantity(totalSales)} sales on record · Malaysia time</span>
        <span>≈ Estimated at current rates. Original amounts are preserved.</span>
      </footer>

      <Dialog
        open={modal === 'choose'}
        title="Record a sale"
        description="Which inventory should this sale use?"
        onClose={close}
      >
        <div className="more-links">
          {['rar', 'mr'].map((ws) => (
            <button className="rail-link" key={ws} onClick={() => onNavigate('sale', ws)}>
              <ScopeMark game={ws.toUpperCase()} />
              {titles[ws]}
              <ChevronRight size={16} />
            </button>
          ))}
        </div>
      </Dialog>
      <Dialog
        open={modal === 'totals'}
        title="Net profit"
        description={`${label} · ${originalLabel(currency)}`}
        onClose={close}
      >
        <ReportLines row={period} cash={cash} notes />
        {all && (
          <details className="cash-details">
            <summary>Cost by business</summary>
            {['RAR', 'MR', 'SHARED'].map((game) => (
              <div key={game}>
                <h3>{game === 'SHARED' ? 'Shared' : game}</h3>
                <ReportLines row={overview.games[game][periodId]} cash={cash} />
              </div>
            ))}
          </details>
        )}
        <p className="fine-print">
          Cash basis. Platform fees are counted once. Details show original currencies.
        </p>
      </Dialog>
      <Dialog
        open={modal === 'fx'}
        title="Exchange rates"
        description={
          fx.data ? `${fx.data.provider} · ${fxInfo}` : 'Original currency amounts are still available.'
        }
        onClose={close}
      >
        <div className="report-lines">
          {CURRENCIES.filter((c) => c !== 'USD').map((c) => (
            <div key={c}>
              <span>1 USD</span>
              <b>{rates ? `${formatQuantity(rates[c], 6)} ${c}` : 'Unavailable'}</b>
            </div>
          ))}
        </div>
        <p className="fine-print">
          The same rate applies to all reporting periods. Historical amounts stay in their original currencies.
        </p>
      </Dialog>
      <Dialog open={modal === 'sales'} title="Recorded sales" description={label} onClose={close}>
        <div className="report-lines">
          {['RAR', 'MR']
            .filter((game) => all || scope === game.toLowerCase())
            .map((game) => (
              <div key={game}>
                <span>{game}</span>
                <b>{periodSales.filter((s) => s.game === game).length}</b>
              </div>
            ))}
        </div>
        <div className="dialog__actions">
          <Button onClick={() => onNavigate('history')}>
            Open history <ArrowRight size={16} />
          </Button>
        </div>
      </Dialog>
      <Dialog
        open={!!detailRow}
        title={detailRow?.platform}
        description={
          detailRow ? `${detailRow.game} · ${activityTime.format(new Date(detailRow.sold_at))} MYT` : ''
        }
        onClose={close}
      >
        {detailRow && <SaleReceipt data={data} row={detailRow} />}
      </Dialog>
    </div>
  )
}

function SaleReceipt({ data, row }) {
  const source = row.game === 'MR' ? data.mr : data
  return (
    <>
      <div className="report-lines">
        {source.saleItems
          .filter((line) => line.sale_id === row.id)
          .map((line, i) => (
            <div key={line.id || i}>
              <span>{source.items.find((item) => item.id === line.item_id)?.name || 'Item'}</span>
              <b>× {formatQuantity(line.quantity)}</b>
            </div>
          ))}
        <div>
          <span>Platform fee</span>
          <b>{formatMoney(row.platform_fee, row.currency)}</b>
        </div>
        <div>
          <span>Net credit</span>
          <b>{formatMoney(row.net_credit, row.currency)}</b>
        </div>
      </div>
      {row.notes && <p className="fine-print">{row.notes}</p>}
    </>
  )
}
