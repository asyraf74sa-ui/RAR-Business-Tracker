import { useId, useState } from 'react'
import { ChevronDown, BarChart3, ChartSpline } from 'lucide-react'
import { formatMoney, formatQuantity } from '../lib/format.js'
import { plot } from '../lib/insights.js'

const metrics = {
  credit: 'Wallet credit',
  profit: 'Net profit',
  sales: 'Sales',
  costs: 'Stock costs',
  expenses: 'Expenses',
}
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

export function Trend({ values }) {
  if (values.length < 2 || values.some((v) => v == null) || values.every((v) => v === 0)) return null
  const { path } = plot(values, 96, 32, 3)
  return (
    <svg className="mini-trend" viewBox="0 0 96 32" aria-hidden="true">
      <path d={path} stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
    </svg>
  )
}

export default function ActivityPlot({ rows, currency, isLifetime, approximate }) {
  const [metric, setMetric] = useState('credit')
  const [bar, setBar] = useState(false)
  const [hover, setHover] = useState(null)
  const gradient = useId()
  const values = rows.map((r) => r[metric])
  const { pts, path, area, base, min, max } = plot(values, 540, 152, 6)
  const index = Math.min(hover ?? rows.length - 1, rows.length - 1)
  const [x] = pts[index]
  const label = isLifetime ? 'Monthly' : 'Daily'
  const money = (v) =>
    metric === 'sales'
      ? formatQuantity(v)
      : `${approximate ? '≈ ' : ''}${formatMoney(v, currency === 'combined' ? 'USD' : currency)}`
  const empty = values.every((v) => !v)
  const bars = bar || rows.length < 3
  const lineX = (i) => (bars ? ((i + 0.5) / values.length) * 540 : pts[i][0])
  const ticks = Array.from(
    new Set(
      Array.from({ length: Math.min(6, rows.length) }, (_, i) =>
        Math.round((i * (rows.length - 1)) / Math.max(1, Math.min(rows.length, 6) - 1))
      )
    )
  )
  const select = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const offset = (e.clientX - rect.left) / rect.width
    setHover(
      Math.min(
        rows.length - 1,
        Math.max(0, bars ? Math.floor(offset * rows.length) : Math.round(offset * (rows.length - 1)))
      )
    )
  }
  return (
    <section className="surface plot">
      <header>
        <h2>{label} activity</h2>
        <div className="plot-controls">
          <label className="choice">
            <span>{metrics[metric]}</span>
            <ChevronDown size={14} />
            <select aria-label="Chart metric" value={metric} onChange={(e) => setMetric(e.target.value)}>
              {Object.entries(metrics).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          {rows.length >= 3 && (
            <button
              aria-label={bar ? 'Line chart' : 'Bar chart'}
              title={bar ? 'Line chart' : 'Bar chart'}
              onClick={() => setBar(!bar)}
            >
              {bar ? <ChartSpline size={16} /> : <BarChart3 size={16} />}
            </button>
          )}
        </div>
      </header>
      {values.some((v) => v == null) ? (
        <div className="plot-empty">
          Select a single currency to chart while exchange rates are unavailable.
        </div>
      ) : empty ? (
        <div className="plot-empty">No {metrics[metric].toLowerCase()} in this period.</div>
      ) : (
        <>
          <div className="plot-readout">
            <b>{money(values[index])}</b>
            <span>{rows[index].label}</span>
          </div>
          <div className="plot-graph">
            <div className="plot-y" aria-hidden="true">
              {[max, (max + min) / 2, min].map((v, i) => (
                <span key={i}>{metric === 'sales' && !Number.isInteger(v) ? '' : compact.format(v)}</span>
              ))}
            </div>
            <div
              className="plot-track"
              onPointerMove={select}
              onPointerDown={select}
              onPointerLeave={() => setHover(null)}
              role="slider"
              aria-label={`${label} ${metrics[metric]} in ${currency === 'combined' ? 'USD equivalent' : currency}`}
              aria-valuemin={1}
              aria-valuemax={rows.length}
              aria-valuenow={index + 1}
              aria-valuetext={`${rows[index].label} ${money(values[index])}`}
              tabIndex={0}
              onBlur={() => setHover(null)}
              onKeyDown={(event) => {
                const next = {
                  ArrowLeft: index - 1,
                  ArrowRight: index + 1,
                  ArrowUp: index + 1,
                  ArrowDown: index - 1,
                  Home: 0,
                  End: rows.length - 1,
                }[event.key]
                if (next != null) {
                  event.preventDefault()
                  setHover(Math.min(rows.length - 1, Math.max(0, next)))
                }
              }}
            >
              <svg
                width="100%"
                height="100%"
                viewBox="0 0 540 152"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="currentColor" stopOpacity=".34" />
                    <stop offset="100%" stopColor="currentColor" stopOpacity=".01" />
                  </linearGradient>
                </defs>
                {[6, 76, 146].map((y) => (
                  <path key={y} d={`M0 ${y}H540`} stroke="var(--line-strong)" strokeDasharray="3 5" />
                ))}
                {min < 0 && <path d={`M0 ${base}H540`} stroke="var(--muted-2)" />}
                {bars ? (
                  pts.map(([, y], i) => {
                    const w = Math.min(32, 345 / values.length)
                    return (
                      <rect
                        key={i}
                        x={lineX(i) - w / 2}
                        y={Math.min(y, base)}
                        width={w}
                        height={Math.abs(y - base)}
                        fill={values[i] < 0 ? 'var(--red)' : 'currentColor'}
                        opacity={index === i ? 1 : 0.55}
                        rx={Math.min(5, w / 2)}
                      />
                    )
                  })
                ) : (
                  <>
                    <path d={area} fill={`url(#${gradient})`} />
                    <path
                      d={path}
                      stroke="currentColor"
                      fill="none"
                      strokeWidth="2.6"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                    <path d={`M${x} 6V146`} stroke="currentColor" strokeDasharray="3 3" opacity=".48" />
                  </>
                )}
              </svg>
              {!bars && (
                <i className="plot-dot" style={{ left: `${x / 5.4}%`, top: `${pts[index][1] / 1.52}%` }} />
              )}
              <div className="plot-x" aria-hidden="true">
                {ticks.map((i) => (
                  <span style={{ left: `${lineX(i) / 5.4}%` }} key={i}>
                    {rows[i].tick}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  )
}
