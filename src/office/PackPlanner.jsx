import { useState } from 'react'
import { Boxes, ChevronRight, Plus, Presentation, X } from 'lucide-react'
import { calculatePacks } from './packs.js'
import { num } from './briefing.js'
import { CloudState, Icon, Press, Rows, SafeData, Segments } from './ui.jsx'

const amount = (v) => (v === '' ? NaN : Number(v))
const byName = (a, b) => a.name.localeCompare(b.name, 'ms-MY', { numeric: true })
const initialLine = (item) => ({ id: item?.id || '', per: 1 })

function Quantity({ label, value, set, allowZero = false }) {
  return (
    <label className="hq-field">
      {label}
      <input
        type="number"
        min={allowZero ? 0 : 1}
        max="1000000"
        step="1"
        inputMode="numeric"
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  )
}

function Planner({ g }) {
  const b = g.live.brief,
    initial = g.panel.plan
  const family =
    initial &&
    b.sets.find(
      (f) =>
        f.game === initial.game &&
        f.name === initial.name &&
        JSON.stringify(f.parts) === JSON.stringify(initial.parts)
    )
  const [mode, select] = useState(
    family ? 'set' : initial?.game || g.panel.game || (b.sets.length ? 'set' : 'MR')
  )
  const [picked, pick] = useState(family?.parts[0].id || b.sets[0]?.parts[0].id)
  const [parts, edit] = useState(initial?.parts || [])
  const [held, reserve] = useState(initial?.held ?? 0)
  const [target, aim] = useState(initial?.target ?? 1)
  const builtIn = mode === 'set'
  const game = builtIn ? 'MR' : mode
  const items = b.items.filter((i) => i.game === game).sort(byName)
  const member = (id) => items.find((i) => i.id === id)
  const lines = parts.length ? parts : [initialLine(items[0])]
  const set = b.sets.find((p) => p.parts[0].id === picked)
  const change = (i, patch) => edit(lines.map((v, j) => (i === j ? { ...v, ...patch } : v)))
  function switchGame(value) {
    const first = b.items.filter((i) => i.game === value).sort(byName)[0]
    select(value)
    if (value === 'set') pick(b.sets[0]?.parts[0].id)
    edit([initialLine(first)])
    reserve(0)
    aim(1)
  }
  const name = builtIn
    ? set?.name
    : lines
        .map((p) => member(p.id)?.name || '')
        .join(' + ')
        .slice(0, 120)
  const plan = {
    name,
    game,
    target: amount(target),
    held: amount(held),
    parts: builtIn ? set?.parts : lines.map((p) => ({ id: p.id, per: amount(p.per) })),
  }
  const result = calculatePacks(plan, b.items)
  const missing = lines.some((p) => !member(p.id))
  const next = items.find((i) => !lines.some((p) => p.id === i.id))
  return (
    <>
      <Segments
        label="Jenis pakej"
        options={[
          ['set', 'Set meja MR'],
          ['MR', 'Pakej MR'],
          ['RAR', 'Pakej RAR'],
        ]}
        value={mode}
        set={(v) => {
          if (v !== mode) switchGame(v)
        }}
      />
      {builtIn ? (
        <>
          {b.sets.length ? (
            <label className="hq-field">
              Pilih set meja dan kerusi
              <select
                value={picked || ''}
                onChange={(e) => {
                  pick(e.target.value)
                  reserve(0)
                  aim(1)
                }}
              >
                {!set && (
                  <option value={picked || ''} disabled>
                    Pilih set lain
                  </option>
                )}
                {b.sets.map((p) => (
                  <option key={p.parts[0].id} value={p.parts[0].id}>
                    {p.name} · 1 meja + {p.parts[1].per} kerusi
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p>Belum ada set meja dan kerusi yang aktif. Bos boleh buat kiraan sendiri di bahagian Pakej MR.</p>
          )}
        </>
      ) : items.length ? (
        <div className="hq-stack">
          <small>Pilih barang dan isi bilangan unit dalam satu pakej.</small>
          {lines.map((part, i) => (
            <div className="hq-part" key={i}>
              <label className="hq-field">
                Barang {i + 1}
                <select value={part.id} onChange={(e) => change(i, { id: e.target.value })}>
                  {!member(part.id) && (
                    <option value={part.id} disabled>
                      Pilih barang lain
                    </option>
                  )}
                  {items.map((x) => (
                    <option
                      key={x.id}
                      value={x.id}
                      disabled={lines.some((line, j) => j !== i && line.id === x.id)}
                    >
                      {x.name} · {num(x.stock, 3)}
                    </option>
                  ))}
                </select>
              </label>
              <Quantity label={'Unit ' + (i + 1)} value={part.per} set={(per) => change(i, { per })} />
              {lines.length > 1 && (
                <Icon label={'Buang barang ' + (i + 1)} onClick={() => edit(lines.filter((_, j) => j !== i))}>
                  <X />
                </Icon>
              )}
            </div>
          ))}
          {next && lines.length < 4 && (
            <Press onClick={() => edit([...lines, initialLine(next)])}>
              <Plus /> Tambah barang
            </Press>
          )}
        </div>
      ) : (
        <p>Belum ada barang aktif dalam stok {game}.</p>
      )}
      {(builtIn ? !!set : items.length > 0) && (
        <>
          <div className="hq-pair hq-pack-choices">
            <Quantity label="Dah ditempah" value={held} set={reserve} allowZero />
            <Quantity label="Pakej baru" value={target} set={aim} />
          </div>
          <p className="hq-fine">
            Masukkan tempahan yang masih termasuk dalam baki stok saja. Kalau stok dah ditolak, biarkan sifar.
          </p>
          {result ? (
            <div className="hq-pack-result hq-note accent" aria-live="polite">
              <small>
                {game} · {name}
              </small>
              <h3>{num(result.free)} pakej lagi boleh dijual</h3>
              <p>{num(result.capacity)} pakej lengkap sebelum asingkan tempahan.</p>
              <Rows
                list={result.parts.map((x) => [x.name, `${num(x.stock, 3)} unit · perlu ${num(x.need)}`])}
              />
              {result.over > 0 && <p>Stok belum cukup untuk {num(result.over)} tempahan lama.</p>}
              <b>
                {result.ready
                  ? 'Stok cukup untuk ' + num(plan.target) + ' pakej baru.'
                  : 'Untuk sediakan ' +
                    num(plan.target) +
                    ' pakej baru, kita masih perlukan ' +
                    result.parts
                      .filter((part) => part.missing)
                      .map((x) => num(x.missing) + ' × ' + x.name)
                      .join(', ') +
                    '.'}
              </b>
              <p>
                Kalau buat semua {num(result.capacity)} pakej, bakinya{' '}
                {result.parts.map((x) => num(x.left, 3) + ' × ' + x.name).join(', ')}.
              </p>
            </div>
          ) : (
            <p role="alert">
              {!builtIn && missing
                ? 'Ada barang yang dah tak aktif. Pilih barang lain dulu.'
                : 'Masukkan nombor bulat antara 1 dengan 1,000,000. Tempahan boleh mula dari sifar.'}
            </p>
          )}
          <div className="hq-inline">
            <Press
              primary
              disabled={!result || !g.live.fresh}
              onClick={() => g.open('agenda', { plan, filter: game, topic: 'stok' })}
            >
              <Presentation /> Bincang pakej ni
            </Press>
            <Press onClick={() => g.open('stats', { filter: game, tab: 'stok' })}>
              <Boxes /> Semak stok <ChevronRight />
            </Press>
          </div>
          <small>Kiraan ni untuk perancangan saja. Stok dan iklan kedai tak berubah.</small>
        </>
      )}
    </>
  )
}

export function PackPlanner({ g }) {
  return (
    <div className="hq-stack">
      <CloudState g={g} />
      <SafeData g={g}>
        <Planner g={g} />
      </SafeData>
    </div>
  )
}
