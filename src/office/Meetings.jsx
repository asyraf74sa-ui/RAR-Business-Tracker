import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowLeft,
  CheckCheck,
  ChevronRight,
  MessageCircle,
  X,
  ListChecks,
  Users,
  Download,
  Presentation,
  Check,
  ExternalLink,
  SquarePen,
} from 'lucide-react'
import { analyse, deskReport, SUBJECTS, actualTime, salesByHour, num, money, formatDay } from './briefing.js'
import { discussion, createMission, sensitivity, noteText, followUp, reviewedResult } from './decisions.js'
import {
  Face,
  Bars,
  CloudState,
  SafeData,
  Rows,
  Filters,
  Press,
  Icon,
  Segments,
  ProfileRow,
  LinkRow,
  slots,
  where,
} from './ui.jsx'
import { scriptFor } from './voices.js'
import { DESKS } from './floors.js'
import { packBrief } from './packs.js'

const scopeName = (filter) => (filter === 'all' ? 'MR dan RAR' : filter)
const subjectName = (t) => SUBJECTS.find((v) => v[0] === t)?.[1] || 'Operasi'
const stamp = (t) =>
  new Date(t).toLocaleDateString('ms-MY', {
    timeZone: 'Asia/Kuala_Lumpur',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
const safeId = () => crypto.randomUUID()
export function exportMinutes(record, team) {
  const blob = new Blob([noteText(record, team)], { type: 'text/plain;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `minit-${record.topic}-${new Date(record.at).toISOString().slice(0, 10)}.txt`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1200)
}
function useBrief(g, defaultFilter = 'all') {
  const [days, setDays] = useState(g.panel?.days || 7)
  const [filter, setFilter] = useState(g.panel?.filter || defaultFilter)
  const b = useMemo(
    () => analyse(g.live.data, g.live.at || Date.now(), days, filter),
    [g.live.data, g.live.at, days, filter]
  )
  return [b, <Filters key="filter" {...{ days, setDays, filter, setFilter }} />]
}
export function Stats({ g }) {
  const id = g.panel.id
  const p = g.team[id]
  const [b, filters] = useBrief(
    g,
    g.panel.item?.action === 'packages' ? 'MR' : id === 9 ? 'MR' : id === 13 ? 'RAR' : 'all'
  )
  const [tab, setTab] = useState(g.panel.tab || 'utama')
  const d = p ? deskReport(id, b) : null
  const outsideScope = (id === 9 && b.filter === 'RAR') || (id === 13 && b.filter === 'MR')
  const [filterText, search] = useState('')
  const show = b.items.filter((i) => i.name.toLowerCase().includes(filterText.toLowerCase()))
  const topic = d?.topic || (tab === 'utama' || tab === 'pasaran' ? 'jualan' : tab)
  const f = b.highlights[topic]
  const context = { topic, days: b.days, filter: b.filter }
  return (
    <div className="hq-stack">
      {p && (
        <ProfileRow
          p={p}
          w={g.w}
          desc={p.role + ' · ' + where(g.w, p)}
          onClick={() => g.open(p.id ? 'chat' : 'profile', { id })}
        />
      )}
      <CloudState g={g} />
      <SafeData g={g}>
        {filters}
        <small>
          {b.span} berbanding {b.oldSpan} · Hari penuh ikut waktu Malaysia
        </small>
        {!p && (
          <Segments
            value={tab}
            set={setTab}
            label="Laporan"
            options={[
              ['utama', 'Ringkasan'],
              ['pasaran', 'Platform'],
              ['stok', 'Stok'],
              ['audit', 'Semakan'],
            ]}
          />
        )}
        {outsideScope ? (
          <p>
            Meja {p.name} khusus untuk {id === 9 ? 'MR' : 'RAR'}. Tukar bahagian di atas untuk tengok laporan
            meja ni.
          </p>
        ) : p ? (
          <section className="hq-stat">
            <small>{d.title}</small>
            <strong>{num(d.count, 3)}</strong>
            <Bars values={d.trend} />
            <small>Jualan harian · {b.span}</small>
            <Rows list={d.detail} />
          </section>
        ) : tab === 'utama' ? (
          <>
            <div className="hq-stat">
              <h3>{b.title}</h3>
              <Bars values={b.daily} />
              <Rows list={b.stats} />
            </div>
            <details className="hq-note">
              <summary>
                Hari ni setakat {actualTime(b.now).slice(0, 5)} · {b.today.length} jualan
              </summary>
              <p>Kita bandingkan dengan hari dan waktu yang sama untuk empat minggu lepas.</p>
              <Rows list={b.sameTime.map((r) => [stamp(r.day), r.orders + ' jualan'])} />
              <small>
                Purata empat minggu · {num(b.sameTime.reduce((n, d) => n + d.orders, 0) / 4, 2)} jualan setakat
                waktu ni. Hari tanpa rekod dikira sifar.
              </small>
            </details>
            <div className="hq-pair">
              {b.games.map((item) => (
                <div className="hq-note" key={item.game}>
                  <b>
                    {item.game} · {item.count} jualan
                  </b>
                  <p>{item.summary}</p>
                  <small>
                    {num(item.units, 3)} unit dalam stok · {item.soldOut} jenis dah habis
                  </small>
                </div>
              ))}
            </div>
            <p className="hq-fine">
              Jumlah selepas caj belum tolak kos stok dan belanja operasi. Untuk semak untung, buka ringkasan
              MR/RAR.
            </p>
          </>
        ) : tab === 'pasaran' ? (
          <>
            <div className="hq-stat">
              <h3>Bila pesanan masuk</h3>
              <Rows list={salesByHour(b).map((s) => [s.label, s.count + ' jualan'])} />
            </div>
            <small>
              Semua waktu ikut jam Malaysia. Kita tahu berapa yang terjual, tapi tak tahu berapa orang singgah
              di kedai.
            </small>
            {b.channels.length === 0 && <p>Belum ada pesanan untuk pilihan ni.</p>}
            {b.signals.map(({ c, candidate, loss, net }) => (
              <div className="hq-note" key={c.id}>
                <b>
                  {c.game} · {c.platform} · {c.currency}
                </b>
                <Rows
                  list={[
                    [b.span, `${c.a.orders} jualan · ${money(c.a.net, c.currency)}`],
                    [b.oldSpan, `${c.b.orders} jualan · ${money(c.b.net, c.currency)}`],
                    ['Perubahan pesanan', (loss < 0 ? '+' : '') + -loss],
                    ['Beza selepas caj', (net > 0 ? '+' : '') + money(net, c.currency)],
                    ['Caj platform', c.a.feePct != null ? num(c.a.feePct, 2) + '%' : 'Belum boleh dikira'],
                  ]}
                />
                {candidate && (
                  <p>
                    {candidate.name} · {num(candidate.now, 3)} unit terjual di sini, berbanding{' '}
                    {num(candidate.prior, 3)} unit sebelum ni. Baki keseluruhan {num(candidate.stock, 3)} unit.
                  </p>
                )}
              </div>
            ))}
          </>
        ) : tab === 'stok' ? (
          <>
            <Press onClick={() => g.open('packs', b.filter === 'RAR' ? { game: 'RAR' } : {})}>
              Kira pakej <ChevronRight />
            </Press>
            <Rows
              list={[
                ['Stok tak cukup seminggu', b.short.length],
                ['Stok habis', b.items.filter((i) => !i.stock).length],
                ['Ada stok, belum terjual', b.inactive.length],
              ]}
            />
            <label className="hq-field">
              Cari antara {b.items.length} jenis barang
              <input
                type="search"
                placeholder="Nama barang"
                value={filterText}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <div className="hq-scroller">
              {show
                .sort((a, b) => (a.cover ?? Infinity) - (b.cover ?? Infinity) || b.orders - a.orders)
                .map((i) => (
                  <LinkRow
                    key={i.id + i.game}
                    title={i.name}
                    desc={`${i.game} · Baki ${num(i.stock, 3)} · Terjual ${num(i.qty)} unit`}
                    tip={i.cover === null ? '—' : num(i.cover) + ' hari'}
                    onClick={() =>
                      g.open('goTracker', { page: 'inventory', workspace: i.game.toLowerCase(), query: i.name })
                    }
                  />
                ))}
              {!show.length && <p>Tak jumpa barang tu.</p>}
            </div>
            <small>
              Anggaran ikut jualan lepas. Kita cuma kira barang aktif. Mata wang permainan diasingkan.
            </small>
          </>
        ) : (
          <>
            <Rows
              list={[
                ['Belanja operasi', b.stats.at(-1)[1]],
                ['Stok tak ditolak', b.current.filter((r) => r.inventory_applied === false).length],
                ['Rekod jualan', b.current.length],
              ]}
            />
            <p>Untuk tengok belanja bersama, pilih “Semua”.</p>
          </>
        )}
        <div className="hq-note accent">
          <small>Cadangan {g.team[f.lead].name}</small>
          <h3>{f.title}</h3>
          <p>{f.evidence}</p>
          <p>{f.action}</p>
        </div>
        <div className="hq-inline">
          <Press primary onClick={() => g.open('agenda', context)}>
            <Presentation /> Bincang cadangan
          </Press>
          {p?.id > 0 && (
            <Press onClick={() => g.open('chat', { id })}>
              <MessageCircle /> Tanya {p.name}
            </Press>
          )}
          {[9, 10, 12, 13].includes(id) && (
            <Press onClick={() => g.open('packs', b.filter === 'RAR' ? { game: 'RAR' } : {})}>
              Kira pakej <ChevronRight />
            </Press>
          )}
          {!p && (
            <Press
              onClick={() => g.open('goTracker', { page: 'dashboard', workspace: b.filter.toLowerCase() })}
            >
              Buka MR/RAR <ExternalLink />
            </Press>
          )}
          {id === 0 && (
            <Press onClick={() => g.perform(DESKS[0], 'taip', { seat: true, chime: 'kerusi' })}>
              Duduk di meja
            </Press>
          )}
        </div>
      </SafeData>
    </div>
  )
}
export function Agenda({ g }) {
  const [base, filters] = useBrief(g)
  const plan = g.panel.plan
  const prepared = packBrief(base, plan)
  const b = prepared || base
  const [topic, choose] = useState(g.panel.topic || 'jualan')
  const [loading, busy] = useState(false)
  const [failure, failed] = useState(false)
  const [pending, queue] = useState(false)
  const d = discussion(b, topic)
  const p = g.team[d.f.lead]
  const records = slots(g, 'mission')
  const revisit =
    records.find((r) => !r.done && r.due <= g.live.now) || records.find((r) => !r.done && r.topic === topic)
  async function start() {
    busy(true)
    failed(false)
    const ok = await g.live.refresh()
    if (!ok) {
      failed(true)
      busy(false)
      return
    }
    queue(true)
  }
  useEffect(() => {
    if (!pending || g.live.reading) return
    if (!g.live.fresh || !prepared) {
      failed(true)
      busy(false)
      queue(false)
      return
    }
    g.meeting({ b, topic, at: g.live.at, revisit })
  }, [pending, g, prepared, b, revisit, topic])
  if (plan && !prepared)
    return (
      <div className="hq-stack">
        <CloudState g={g} />
        <p>
          Ada barang dalam pakej ni yang tak dapat kami semak. Tengok semula senarai dan baki stok dulu, ya.
        </p>
        <Press onClick={() => g.open('packs', { plan })}>Semak pakej</Press>
      </div>
    )
  return (
    <div className="hq-stack">
      <CloudState g={g} />
      {revisit && (
        <LinkRow
          title={revisit.due <= g.live.now ? 'Dah sampai masa nak semak' : 'Tugasan sebelum ni'}
          desc={revisit.title}
          icon={ListChecks}
          onClick={() => g.open('task', { slot: revisit.slot })}
        />
      )}
      <SafeData g={g}>
        {plan ? (
          <div className="hq-inline spread">
            <h3>{d.f.title}</h3>
            <Press onClick={() => g.open('packs', { plan })}>Ubah pakej</Press>
          </div>
        ) : (
          <>
            {filters}
            <div className="hq-pair hq-themes">
              {SUBJECTS.map(([key, name]) => {
                const r = b.highlights[key]
                return (
                  <button type="button" key={key} aria-pressed={key === topic} onClick={() => choose(key)}>
                    <Face p={g.team[r.lead]} size={39} />
                    <span>
                      <b>{name}</b>
                      <small>{g.team[r.lead].name}</small>
                    </span>
                  </button>
                )
              })}
            </div>
          </>
        )}
        <div className="hq-note">
          <small>
            {p.name} · {b.span}
          </small>
          <h3>{d.ask}</h3>
          <p>{d.f.evidence}</p>
        </div>
        <p className="hq-fine">
          Kita bandingkan dua tempoh penuh ikut waktu Malaysia. Bos boleh simpan keputusan untuk semakan nanti.
          Stok dan rekod jualan kekal macam biasa.
        </p>
        {failure && <p role="alert">Tak dapat semak angka terbaru. Cuba sambung semula dulu.</p>}
        <div className="hq-inline">
          <Press primary disabled={!g.live.fresh || loading} onClick={start}>
            <Presentation />
            {loading ? 'Tengah semak angka…' : 'Panggil mesyuarat'}
          </Press>
          <Press onClick={() => g.open('tasks')}>Minit sebelum ni</Press>
        </div>
      </SafeData>
    </div>
  )
}
export function Session({ g }) {
  const { b, topic, at, revisit } = g.session,
    w = g.w
  const [step, setStep] = useState(0)
  const d = discussion(b, topic),
    f = d.f
  const [assigned, assign] = useState(f.lead)
  const [variant, decide] = useState(0)
  const [note, write] = useState('')
  const initial = sensitivity(b, d)
  const [n, simulate] = useState(initial?.options[f.key === 'stock' ? 1 : 0] || 1)
  const [aside, comment] = useState(0)
  const sim = sensitivity(b, d, n)
  const [slot] = useState('mission:' + safeId())
  const target = useRef(null)
  const memo = useMemo(
    () =>
      g.session.saved ||
      createMission({
        b,
        topic,
        assignee: assigned,
        assigneeName: g.team[assigned].name,
        variant,
        n,
        at,
        note,
      }),
    [b, topic, assigned, variant, n, at, note, g.team, g.session.saved]
  )
  const older = useMemo(
    () => (revisit ? followUp(g.live.data, g.live.at, revisit) : null),
    [revisit, g.live.at, g.live.data]
  )
  const speakers = [3, f.lead, d.partner, 19, assigned]
  const id = aside || speakers[step]
  const p = g.team[id]
  const all = w.occupied === 21
  const names = ['Pembukaan', 'Laporan', 'Pilihan', 'Keputusan', 'Minit']
  const other = () => comment(aside >= 20 ? 1 : aside + 1)
  useEffect(() => {
    w.speaking = id
    return () => {
      w.speaking = null
    }
  }, [w, id])
  useEffect(() => {
    if (target.current) target.current.scrollTop = 0
  }, [step])
  function advance() {
    g.audio.sound(step === 3 ? 'ting' : 'halaman')
    comment(0)
    if (step === 3) g.recordMeeting(slot, memo)
    if (step === 4) {
      g.finish()
      g.open('task', { slot })
      return
    }
    setStep((i) => i + 1)
  }
  return (
    <section className="hq-session" aria-label="Mesyuarat pasukan">
      <header>
        <span>
          <small>Mesyuarat · {scopeName(b.filter)}</small>
          <b>{subjectName(topic)}</b>
        </span>
        <Icon label="Tutup mesyuarat" onClick={g.leaveMeeting}>
          <X />
        </Icon>
      </header>
      <div className="hq-steps">
        {names.map((s, i) => (
          <i key={s} className={step >= i ? 'past' : ''} />
        ))}
      </div>
      <div className="hq-session-scroll hq-stack" ref={target}>
        <div className="hq-inline spread">
          <small>
            0{step + 1} / 05 · {names[step]}
          </small>
          <small>
            <Users size={15} /> {w.occupied}/21 hadir
          </small>
        </div>
        <div className="hq-speech">
          <Face p={p} size={56} />
          <div>
            <b>{p.name}</b>
            <small>{p.role}</small>
            <p>
              {aside
                ? scriptFor(id).meeting
                : [
                    `Assalamualaikum, bos. Dalam ${b.days} hari lepas kita ada ${b.current.length} jualan. Tempoh sebelum tu ada ${b.before.length}. ${d.ask}`,
                    f.evidence,
                    d.caveat,
                    'Sebelum kita habis, siapa nak uruskan dan apa yang bos nak kami catat?',
                    `Baik, bos. Saya catat dulu. Kita tengok hasilnya pada ${formatDay(memo.due)}. Kalau nak ubah iklan atau rekod sebenar, bos kena buat sendiri.`,
                  ][step]}
            </p>
          </div>
        </div>
        {step < 4 && (
          <div className="hq-inline">
            {aside > 0 && <Press onClick={() => comment(0)}>Kembali</Press>}
            <Press onClick={other}>
              <MessageCircle /> Dengar pendapat lain
            </Press>
          </div>
        )}
        {step === 0 && (
          <>
            <div className="hq-stat">
              <small>
                {b.span} berbanding {b.oldSpan}
              </small>
              <Bars values={b.daily} />
              <small>Jualan harian · Waktu Malaysia</small>
            </div>
            {older && (
              <div className="hq-note">
                <b>Susulan · {revisit.title}</b>
                <p>
                  {older.baseline} → {older.actual}
                </p>
                <small>
                  {older.expired ? 'Tempoh asal dah berlalu' : older.full ? 'Tempoh penuh' : 'Masih berjalan'} ·{' '}
                  {older.span}
                </small>
              </div>
            )}
            <p className="hq-fine">
              Kita guna angka yang disemak pukul {actualTime(at)} sampai habis mesyuarat ni.
            </p>
          </>
        )}
        {step === 1 && (
          <>
            <h3>{f.title}</h3>
            <p>{f.action}</p>
            {sim && (
              <div className="hq-note accent">
                <small>Contoh kiraan · {sim.label}</small>
                <Segments
                  label={sim.label}
                  value={n}
                  set={simulate}
                  options={sim.options.map((x) => [x, `${x} ${sim.unit}`])}
                />
                <h3>{sim.value}</h3>
                <p>{sim.caption}</p>
              </div>
            )}
            <p className="hq-fine">{f.check}</p>
          </>
        )}
        {step === 2 && (
          <>
            <h3>Kita nak buat yang mana?</h3>
            {[
              [d.check, f.action],
              [d.option, d.alternative],
            ].map(([name, desc], i) => (
              <button
                type="button"
                className="hq-decision"
                key={name}
                onClick={() => decide(i)}
                aria-pressed={variant === i}
              >
                <b>
                  {variant === i && <Check />} {name}
                </b>
                <p>{desc}</p>
              </button>
            ))}
          </>
        )}
        {step === 3 && (
          <>
            <label className="hq-field">
              Siapa yang uruskan?
              <select value={assigned} onChange={(e) => assign(+e.target.value)}>
                {g.team.slice(1).map((m) => (
                  <option value={m.id} key={m.id}>
                    {m.name} · {m.role}
                  </option>
                ))}
              </select>
            </label>
            <ol className="hq-list">
              {memo.tasks.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            <label className="hq-field">
              Pesanan pengarah
              <textarea
                value={note}
                onChange={(e) => write(e.target.value)}
                rows={3}
                maxLength={900}
                placeholder="Apa yang bos nak pasukan cuba?"
              />
            </label>
            <small>
              Mula {formatDay(memo.start)}. Semak semula pada {formatDay(memo.due)}. Tugasan ni untuk pasukan
              dalam permainan saja.
            </small>
            {!g.live.fresh && <CloudState g={g} />}
          </>
        )}
        {step === 4 && (
          <>
            <div className="hq-note accent">
              <b>
                {memo.method} · {p.name}
              </b>
              <p>{memo.action}</p>
              <p>{memo.check}</p>
            </div>
            <CloudState g={g} />
            <Press onClick={() => exportMinutes(memo, g.team)}>
              <Download /> Muat turun minit
            </Press>
          </>
        )}
      </div>
      <footer>
        {step > 0 && step < 4 && (
          <Icon
            label="Langkah sebelumnya"
            onClick={() => {
              comment(0)
              setStep((i) => i - 1)
            }}
          >
            <ArrowLeft />
          </Icon>
        )}
        <Press primary disabled={step === 3 && !g.live.fresh} onClick={advance}>
          {step === 0 && !all
            ? 'Mulakan pembentangan'
            : ['Lihat laporan', 'Bincang pilihan', 'Tetapkan tindakan', 'Sahkan dan simpan', 'Buka tugasan'][
                step
              ]}{' '}
          <ArrowRight />
        </Press>
      </footer>
    </section>
  )
}
export function Tasks({ g }) {
  const list = slots(g, 'mission')
  const inbox = slots(g, 'request')
  const [tab, set] = useState(
    g.panel.type === 'mail' ? 'laporan' : g.panel.type === 'minutes' ? 'semua' : 'aktif'
  )
  const items = tab === 'laporan' ? inbox : list.filter((r) => tab === 'semua' || !r.done)
  const meetings = tab !== 'laporan'
  return (
    <div className="hq-stack">
      <CloudState g={g} />
      <Segments
        label="Peti masuk"
        options={[
          ['aktif', 'Tugasan'],
          ['semua', 'Minit'],
          ['laporan', 'Laporan'],
        ]}
        value={tab}
        set={set}
      />
      {!items.length && (
        <div className="hq-note">
          <h3>
            {meetings
              ? tab === 'aktif'
                ? 'Tak ada tugasan tertunggak'
                : 'Belum ada minit mesyuarat'
              : 'Belum ada laporan'}
          </h3>
          <p>
            {meetings
              ? 'Panggil mesyuarat, pilih cadangan dan tentukan siapa yang uruskan. Nanti kita bandingkan hasilnya di sini.'
              : 'Minta laporan masa sembang dengan rakan sekerja. Bila dah siap nanti, laporan tu masuk sini.'}
          </p>
        </div>
      )}
      {items.map((r) => {
        const agent = g.team[r.assigned]
        if (!agent) return null
        const ready = g.live.now >= r.due
        return (
          <button
            key={r.slot}
            className="hq-line"
            onClick={() => g.open(meetings ? 'task' : 'report', { slot: r.slot })}
          >
            <Face p={agent} />
            <span>
              <b>{r.title}</b>
              <small>
                {agent.name} ·{' '}
                {meetings
                  ? r.done
                    ? 'Selesai'
                    : ready
                      ? 'Dah boleh semak'
                      : `Semak ${formatDay(r.due)}`
                  : ready
                    ? 'Laporan dah siap'
                    : 'Tengah siapkan'}
              </small>
            </span>
            {meetings ? (
              <em>
                {r.checked.length}/{r.tasks.length}
              </em>
            ) : (
              !r.seen && <em>Baru</em>
            )}
            <ChevronRight />
          </button>
        )
      })}
      <div className="hq-inline">
        <Press primary onClick={() => g.open(meetings ? 'agenda' : 'team')}>
          {meetings ? 'Panggil mesyuarat' : 'Minta laporan'} <ArrowRight />
        </Press>
        <Press onClick={() => g.open('journal')}>Buka catatan</Press>
      </div>
    </div>
  )
}
export function Task({ g }) {
  const slot = g.panel.slot
  const r = g.live.entries[slot]
  const [note, write] = useState(r?.review || '')
  const [editing, edit] = useState(false)
  const result = useMemo(
    () => (r && g.live.at ? followUp(g.live.data, g.live.at, r) : null),
    [r, g.live.data, g.live.at]
  )
  if (!r) return <p>Minit belum masuk lagi. Cuba buka semula senarai tugasan.</p>
  const p = g.team[r.assigned]
  const update = (patch) => g.live.save(slot, { ...r, ...patch })
  const mark = (i) => {
    const next = r.checked.includes(i) ? r.checked.filter((k) => k !== i) : [...r.checked, i]
    update({ checked: next, done: false })
    g.audio.sound('ting', 0.45)
  }
  const rerun = () => g.open('agenda', { topic: r.topic, days: r.days, filter: r.filter, plan: r.plan })
  return (
    <div className="hq-stack">
      <CloudState g={g} />
      <div className="hq-note">
        <small>
          {stamp(r.at)} · {scopeName(r.filter)}
        </small>
        <h3>{r.title}</h3>
        <p>{r.evidence}</p>
        <small>
          {r.span} berbanding {r.oldSpan}
        </small>
      </div>
      <ProfileRow
        w={g.w}
        p={p}
        desc={'Diuruskan oleh · ' + r.method}
        onClick={() => g.open('chat', { id: p.id })}
      />
      <p>{r.action}</p>
      {r.scenario && (
        <details>
          <summary>Contoh kiraan masa mesyuarat</summary>
          <p>{r.scenario}</p>
        </details>
      )}
      {r.note && (
        <div className="hq-note">
          <b>Pesanan pengarah</b>
          <p className="hq-pre">{r.note}</p>
        </div>
      )}
      <div className="hq-todo">
        {r.tasks.map((t, i) => (
          <label key={t}>
            <input type="checkbox" checked={r.checked.includes(i)} onChange={() => mark(i)} />
            <span>{t}</span>
          </label>
        ))}
      </div>
      <Press onClick={() => g.open('goTracker', r.destination)}>
        <ExternalLink /> Buka rekod berkaitan
      </Press>
      <div className="hq-note accent">
        <small>
          Mula {formatDay(r.start)} · Semak {formatDay(r.due)}
        </small>
        <h3>
          {r.done
            ? 'Tugasan selesai'
            : result?.expired
              ? 'Tempoh asal dah berlalu'
              : result?.full
                ? 'Semakan hasil'
                : 'Ujian masih berjalan'}
        </h3>
        <SafeData g={g} liveOnly>
          {result && (
            <>
              <Rows
                list={[
                  ['Sebelum ini', result.baseline],
                  [result.span, result.actual],
                  ['Perubahan', result.change],
                ]}
              />
              <small>{result.reason}</small>
            </>
          )}
        </SafeData>
        <p>{r.check}</p>
        <small>{r.caveat}</small>
      </div>
      {r.outcome && (
        <div className="hq-note">
          <small>Hasil yang disimpan pada {stamp(r.outcome.at)}</small>
          <Rows
            list={[
              ['Sebelum ini', r.outcome.baseline],
              [r.outcome.span, r.outcome.actual],
              ['Perubahan', r.outcome.change],
            ]}
          />
        </div>
      )}
      {!editing && g.live.fresh && reviewedResult(result, g.live.at) && !r.outcome && (
        <Press onClick={() => update({ outcome: reviewedResult(result, g.live.at) })}>
          <Check /> Simpan angka semakan
        </Press>
      )}
      {editing ? (
        <>
          <label className="hq-field">
            Hasil semakan
            <textarea maxLength={900} rows={4} value={note} onChange={(e) => write(e.target.value)} />
          </label>
          <Press
            onClick={() => {
              update({
                review: note.trim(),
                outcome: r.outcome || (g.live.fresh ? reviewedResult(result, g.live.at) : null),
              })
              edit(false)
            }}
          >
            Simpan hasil
          </Press>
          <Press onClick={() => edit(false)}>Batal</Press>
        </>
      ) : (
        <div className="hq-inline">
          {r.review && (
            <div className="hq-note">
              <b>Hasil semakan</b>
              <p className="hq-pre">{r.review}</p>
            </div>
          )}
          <Press
            onClick={() => {
              write(r.review || '')
              edit(true)
            }}
          >
            <SquarePen /> {r.review ? 'Ubah catatan susulan' : 'Catat hasil'}
          </Press>
        </div>
      )}
      <div className="hq-inline">
        <Press
          primary
          disabled={(!r.done && r.checked.length < r.tasks.length) || editing}
          onClick={() =>
            update({
              done: !r.done,
              doneAt: r.done ? null : g.live.now,
              outcome: r.outcome || (!r.done && g.live.fresh ? reviewedResult(result, g.live.at) : null),
            })
          }
        >
          <CheckCheck />
          {r.done ? 'Buka semula' : 'Tandakan selesai'}
        </Press>
        <Press onClick={rerun}>Bincang lagi</Press>
        <Press
          onClick={() => {
            g.audio.sound('cetak')
            exportMinutes(r, g.team)
          }}
        >
          <Download /> Muat turun minit
        </Press>
        <Press onClick={() => g.open('tasks')}>Semua tugasan</Press>
      </div>
    </div>
  )
}
export function Report({ g }) {
  const { slot } = g.panel
  const r = g.live.entries[slot]
  const ready = r && r.due <= g.live.now
  const clock = g.live.at || g.live.now
  const b = useMemo(() => (r ? analyse(g.live.data, clock, r.days, r.filter) : null), [r, g.live.data, clock])
  useEffect(() => {
    if (ready && !r.seen && g.live.fresh) g.live.save(slot, { ...r, seen: true })
  }, [ready, g.live, r, slot])
  if (!r) return <p>Tak jumpa laporan tu.</p>
  const p = g.team[r.assigned]
  const f = b.highlights[r.topic]
  const d = deskReport(p.id, b)
  return (
    <div className="hq-stack">
      <ProfileRow w={g.w} p={p} desc={r.title} onClick={() => g.open('chat', { id: p.id })} />
      {!ready ? (
        <div className="hq-note">
          <h3>Tengah siapkan laporan</h3>
          <p>{Math.ceil((r.due - g.live.now) / 1000)} saat lagi.</p>
        </div>
      ) : (
        <SafeData g={g}>
          <CloudState g={g} />
          <small>
            {b.span} · {scopeName(b.filter)} · Angka terkini bila laporan dibuka
          </small>
          <h3>{f.title}</h3>
          <p>{f.evidence}</p>
          <div className="hq-stat">
            <h3>{p.role}</h3>
            <Rows list={d.detail} />
          </div>
          <p>{f.action}</p>
          <p>{f.check}</p>
          <Press primary onClick={() => g.open('agenda', { topic: r.topic, filter: r.filter, days: r.days })}>
            Bawa ke mesyuarat <ArrowRight />
          </Press>
        </SafeData>
      )}
      <Press onClick={() => g.open('mail')}>Semua laporan</Press>
    </div>
  )
}
