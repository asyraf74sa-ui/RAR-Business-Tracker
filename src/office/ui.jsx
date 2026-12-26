import {
  Check,
  ChevronRight,
  Cloud,
  CloudOff,
  RefreshCw,
  HardDrive,
  LoaderCircle,
  CircleAlert,
} from 'lucide-react'
import { spriteStyle } from './atlas.js'
import { actualTime, num } from './briefing.js'
import { FLOORS, activities } from './team.js'

export function Face({ p, size = 50, plain = false }) {
  return (
    <span
      aria-hidden="true"
      className={`hq-face${plain ? ' is-plain' : ''}`}
      style={{ '--mug': size + 'px', '--jacket': p.color }}
    >
      <i style={spriteStyle(p.face)} />
    </span>
  )
}
export function Dish({ item, size = 62 }) {
  return (
    <span
      className="hq-dish"
      aria-hidden="true"
      style={{ width: size, height: size, ...spriteStyle(item.id, 'food') }}
    />
  )
}
export function Press({ children, primary = false, active = false, className = '', ...props }) {
  return (
    <button
      type="button"
      className={`hq-press ${primary ? ' is-primary' : ''} ${active ? ' is-chosen' : ''} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
export function Icon({ label, children, className = '', ...props }) {
  return (
    <button type="button" className={'hq-icon ' + className} title={label} aria-label={label} {...props}>
      {children}
    </button>
  )
}
export function Segments({ options, value, set, label }) {
  return (
    <div className="hq-segments" role="group" aria-label={label}>
      {options.map(([key, name]) => (
        <button type="button" key={key} aria-pressed={value === key} onClick={() => set(key)}>
          {name}
        </button>
      ))}
    </div>
  )
}
export function Rows({ list }) {
  return (
    <dl className="hq-rows">
      {list.length ? (
        list.map(([title, value], i) => (
          <div key={i}>
            <dt>{title}</dt>
            <dd>{typeof value === 'number' ? num(value, 3) : value}</dd>
          </div>
        ))
      ) : (
        <div>
          <dt>Belum ada rekod untuk tempoh ni.</dt>
        </div>
      )}
    </dl>
  )
}
export function Bars({ values }) {
  const m = Math.max(1, ...values)
  return (
    <div
      className="hq-bars"
      role="img"
      aria-label={`Jualan harian, dari hari pertama hingga hari terakhir. ${values.join(', ')}`}
    >
      {values.map((v, i) => (
        <div title={`Hari ${i + 1} · ${v} jualan`} key={i} style={{ height: 4 + (v / m) * 96 + '%' }}>
          <span>{v}</span>
        </div>
      ))}
    </div>
  )
}
export function ProfileRow({ p, w, onClick, desc, selected = false }) {
  const v = w.actors[p.id]
  const details =
    desc || (p.id === 0 ? 'Pengarah' : p.role) + ' · ' + (v.floor ? FLOORS[v.floor][0] : 'Dah balik')
  return (
    <button type="button" className={`hq-line ${selected ? 'chosen' : ''}`} onClick={onClick}>
      <Face p={p} />
      <span>
        <b>{p.name}</b>
        <small>{details}</small>
      </span>
      {selected ? <Check /> : <ChevronRight />}
    </button>
  )
}
export function CloudState({ g, compact = false }) {
  const { live: s } = g
  const Indicator = s.disconnected
    ? CloudOff
    : s.reading || s.saving
      ? LoaderCircle
      : s.pending
        ? HardDrive
        : s.fresh
          ? Cloud
          : CircleAlert
  const description = s.volatile
    ? 'Belum dapat simpan'
    : s.pending
      ? s.saving
        ? 'Tengah simpan…'
        : 'Belum selesai simpan'
      : s.disconnected
        ? 'Luar talian'
        : !s.at
          ? 'Tengah sambung…'
          : !s.fresh
            ? 'Data belum dikemas kini'
            : 'Data terkini'
  const detail = s.at ? 'Kali terakhir disemak ' + actualTime(s.at) : 'Tunggu data MR/RAR'
  return (
    <div className={'hq-cloud' + (compact ? ' compact' : '') + (!s.fresh || s.pending ? ' waiting' : '')}>
      <Indicator className={Indicator === LoaderCircle ? 'spin' : ''} />
      <span>
        <b>{description}</b>
        {!compact && <small>{detail} · Waktu Malaysia</small>}
      </span>
      {!compact && (
        <Icon
          label="Semak semula"
          disabled={s.reading}
          onClick={() => {
            s.refresh()
            s.flush()
          }}
        >
          <RefreshCw />
        </Icon>
      )}
    </div>
  )
}
export function SafeData({ g, children, liveOnly = false }) {
  if (!g.live.at)
    return (
      <div className="hq-note">
        <b>{g.live.disconnected ? 'Tak dapat sambung ke MR/RAR' : 'Tengah ambil data terbaru…'}</b>
        <p>Tunggu sekejap sampai data masuk, ya.</p>
        <CloudState g={g} />
      </div>
    )
  return (
    <>
      {!g.live.fresh && (
        <div className="hq-note warning">
          <b>Data ni mungkin dah berubah</b>
          <p>
            Kali terakhir disemak pukul {actualTime(g.live.at)}. Sambung semula dulu sebelum buat keputusan.
          </p>
          <CloudState g={g} />
        </div>
      )}
      {(!liveOnly || g.live.fresh) && children}
    </>
  )
}
export function Filters({ days, setDays, filter, setFilter }) {
  return (
    <div className="hq-inline spread">
      <Segments
        label="Bahagian"
        options={[
          ['all', 'Semua'],
          ['MR', 'MR'],
          ['RAR', 'RAR'],
        ]}
        value={filter}
        set={setFilter}
      />
      <Segments
        label="Tempoh"
        options={[
          [7, '7 hari'],
          [28, '28 hari'],
        ]}
        value={days}
        set={setDays}
      />
    </div>
  )
}
export const where = (w, p) => {
  const a = w.actors[p.id]
  return a.floor ? `${activities[a.action] || ''} · ${FLOORS[a.floor][0]}` : 'Dah balik'
}
export const slots = (g, scope) =>
  Object.entries(g.live.entries)
    .filter(([key, value]) => key.startsWith(scope + ':') && value && !value.deleted)
    .map(([slot, obj]) => ({ ...obj, slot }))
    .sort((a, b) => b.at - a.at)
export function LinkRow({ title, desc, icon: Glyph, onClick, tip, disabled }) {
  return (
    <button type="button" className="hq-line" onClick={onClick} disabled={disabled}>
      {Glyph && (
        <i className="hq-glyph">
          <Glyph />
        </i>
      )}
      <span>
        <b>{title}</b>
        <small>{desc}</small>
      </span>
      {tip && <em>{tip}</em>}
      <ChevronRight />
    </button>
  )
}
