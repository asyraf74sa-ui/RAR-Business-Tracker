import { useEffect, useRef, useState } from 'react'
import { ChartColumn, Coffee, Mail, MessageCircle, Presentation, SendHorizontal, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase.js'
import { deskReport } from './briefing.js'
import { countsFor, greeting, replyTo } from './replies.js'
import { Face, Icon, Press, ProfileRow, Segments, where } from './ui.jsx'

export async function askOffice(body, signal) {
  const session = await supabase.auth.getSession()
  const token = session.data.session?.access_token
  if (!token) throw new Error('Cuba masuk semula ke akaun bos.')
  const r = await fetch('/api/office-chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify(body),
    signal,
    cache: 'no-store',
  })
  if (!r.ok)
    throw new Error(
      r.status === 429
        ? 'Dah banyak mesej masuk. Tunggu seminit, lepas tu cuba lagi.'
        : r.status === 403
          ? 'Akaun ni belum boleh guna AI.'
          : 'Sambungan terputus. Cuba lagi kejap nanti.'
    )
  return r.json()
}
export function useConnection() {
  const [status, set] = useState('checking')
  const [attempt, refresh] = useState(0)
  useEffect(() => {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 11000)
    set('checking')
    let live = true
    askOffice({ check: true }, ctrl.signal)
      .then((r) => {
        if (live) set(r.ready ? 'ready' : 'off')
      })
      .catch(() => {
        if (live) set('error')
      })
      .finally(() => clearTimeout(timer))
    return () => {
      live = false
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [attempt])
  return [status, () => refresh((n) => n + 1)]
}
export function Connection({ g }) {
  const [status, again] = useConnection()
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(g.userId)
      setCopied(true)
    } catch {
      setCopied('manual')
    }
  }
  return (
    <div className="hq-stack">
      <div className="hq-note">
        <h3>
          {status === 'checking'
            ? 'Tengah semak…'
            : status === 'ready'
              ? 'Akaun ni dah boleh guna AI'
              : status === 'off'
                ? 'Boleh sembang tanpa AI'
                : 'Belum dapat sambung'}
        </h3>
        <p>
          Bos boleh terus sembang dengan pasukan, minta laporan dan panggil mesyuarat. Jawapan biasa ikut skrip
          watak dan rekod MR/RAR.
        </p>
        <p>
          Kalau bos pilih mod AI, kami hantar sehingga lapan mesej terakhir dalam mod tu ke OpenAI. Bos boleh
          pilih sama ada nak kongsi jumlah jualan dan kiraan stok. Penggunaan API mungkin ada caj. Jangan kongsi
          maklumat sulit.
        </p>
        <Press onClick={again} disabled={status === 'checking'}>
          Semak sambungan
        </Press>
      </div>
      <h3>Nak guna AI?</h3>
      <p>
        Buka tetapan projek di Vercel. Masukkan dua tetapan ni untuk laman sebenar, simpan dan terbitkan semula
        laman.
      </p>
      <div className="hq-stat">
        <b>OPENAI_API_KEY</b>
        <p>Simpan kunci API sebagai rahsia di Vercel. Jangan tampal kunci dalam sembang.</p>
      </div>
      <div className="hq-stat">
        <b>OFFICE_CHAT_USER_ID</b>
        <p>Guna ID akaun bos supaya hanya bos yang boleh guna AI berbayar.</p>
        {copied === 'manual' ? (
          <input aria-label="ID akaun" readOnly value={g.userId} onFocus={(e) => e.target.select()} />
        ) : (
          <Press onClick={copy}>{copied ? 'ID disalin' : 'Salin ID akaun'}</Press>
        )}
      </div>
      {!g.session && <Press onClick={() => g.open('team')}>Pilih rakan</Press>}
    </div>
  )
}
const suggestions = [
  ['chat', 'Apa khabar?'],
  ['today', 'Jualan hari ini'],
  ['idea', 'Ada cadangan?'],
  ['question', 'Tanya saya'],
  ['story', 'Ceritalah sikit'],
  ['role', 'Awak buat kerja apa?'],
  ['schedule', 'Lepas ni buat apa?'],
  ['break', 'Suka makan apa?'],
  ['report', 'Apa perkembangan?'],
]
export function Chat({ g }) {
  const id = g.panel.id,
    p = g.team[id],
    v = g.w.actors[id]
  const relation = g.live.entries['friend:' + id]?.n || 0
  const context = {
    p,
    v,
    b: g.live.brief,
    data: g.live.data,
    fresh: g.live.fresh,
    turn: 0,
    relation,
    catFloor: g.w.cat.floor,
    day: g.w.day,
    minute: g.w.minute,
  }
  const filter = id === 9 ? 'MR' : id === 13 ? 'RAR' : 'all'
  const [status] = useConnection()
  const [mode, setMode] = useState('office')
  const [share, setShare] = useState(false)
  const [entry, setEntry] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [threads, setThreads] = useState(
    () => g.conversations.current[id] || { office: [{ role: 'assistant', text: greeting(context) }], ai: [] }
  )
  const list = threads[mode],
    end = useRef(null),
    active = useRef(null)
  const last = list.at(-1)
  const ai = mode === 'ai'
  const typing = useRef(null)
  const report = deskReport(id, context.b)
  const setList = (next) => {
    const updated = { ...threads, [mode]: next.slice(-62) }
    setThreads(updated)
    g.conversations.current[id] = updated
  }
  useEffect(
    () => () => {
      clearTimeout(typing.current)
      active.current?.abort()
    },
    []
  )
  useEffect(() => {
    const node = end.current
    if (node) node.scrollTop = node.scrollHeight
  }, [list, pending])
  async function send(value, intent) {
    const text = value.trim()
    if (!text || pending || v.action === 'solat') return
    if (ai && (status !== 'ready' || (share && !g.live.fresh))) return
    setError('')
    setEntry('')
    const next = [...list, { role: 'user', text }]
    setList(next)
    setPending(true)
    const receive = (message) => {
      setList([...next, { role: 'assistant', ...message }])
      setPending(false)
      g.bond(id)
      g.audio.sound('ting', 0.36)
    }
    if (!ai) {
      const message = replyTo({ ...context, turn: Math.floor(list.length / 2) }, text, intent)
      typing.current = setTimeout(
        () => receive(message),
        g.gentle ? 90 : Math.min(1070, 260 + message.text.length * 3)
      )
      return
    }
    const ctrl = new AbortController()
    active.current = ctrl
    try {
      const r = await askOffice(
        {
          id,
          messages: next.slice(-8).map((m) => ({ role: m.role, content: m.text.slice(0, 800) })),
          ...(share ? { stats: countsFor(context.b) } : {}),
        },
        AbortSignal.any([ctrl.signal, AbortSignal.timeout(33000)])
      )
      if (!r.text) throw new Error('Tak dapat jawapan. Cuba lagi kejap nanti.')
      if (!ctrl.signal.aborted) receive({ text: r.text })
    } catch (err) {
      if (ctrl.signal.aborted) return
      setError(err.name === 'Error' ? err.message : 'Tak dapat sambung. Cuba lagi.')
      setEntry(text)
      setList(list)
      setPending(false)
    }
  }
  function requestReport() {
    const at = g.live.now
    const slot = 'request:' + id
    g.live.save(slot, {
      assigned: id,
      title: report.title,
      at,
      due: at + 5500,
      topic: report.topic,
      days: 7,
      filter,
      seen: false,
    })
    g.audio.sound('halaman')
    g.open('report', { slot })
  }
  const busy = v.action === 'solat'
  return (
    <div className="hq-stack hq-chat">
      <ProfileRow
        p={p}
        w={g.w}
        desc={p.role + ' · ' + where(g.w, p)}
        onClick={() => g.open('profile', { id })}
      />
      <div className="hq-inline spread">
        {status === 'ready' ? (
          <Segments
            options={[
              ['office', 'Pejabat'],
              ['ai', 'AI'],
            ]}
            label="Mod sembang"
            value={mode}
            set={(m) => {
              if (!pending) {
                setMode(m)
                setEntry('')
                setError('')
              }
            }}
          />
        ) : (
          <button type="button" className="hq-link" onClick={() => g.open('connection')}>
            <MessageCircle /> Sembang biasa · Tetapan AI
          </button>
        )}
        <Icon
          label="Padam sembang"
          disabled={pending}
          onClick={() => {
            setList(ai ? [] : [{ role: 'assistant', text: greeting(context) }])
            setError('')
          }}
        >
          <Trash2 />
        </Icon>
      </div>
      {ai && (
        <div className="hq-note">
          <small>
            Mesej ni akan dihantar ke OpenAI dan mungkin ada caj API. Semak dulu jawapan yang diberi.
          </small>
          <label className="hq-check">
            <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} /> Kongsi
            bilangan jualan dan jenis barang yang hampir habis
          </label>
          {share && !g.live.fresh && <p>Tunggu sekejap, data belum masuk lagi.</p>}
        </div>
      )}
      <div className="hq-chatlog" ref={end} role="log" aria-label="Perbualan">
        {list.length === 0 && <p>Mula sembang dengan {p.name}.</p>}
        {list.map((m, i) => (
          <div className={m.role === 'user' ? 'mine' : 'theirs'} key={i}>
            {m.role === 'assistant' && <Face p={p} size={31} />}
            <p>{m.text}</p>
          </div>
        ))}
        {pending && <small>{p.name} tengah menaip…</small>}
      </div>
      {busy ? (
        <small>{p.name} tengah solat. Nanti kita sambung, ya.</small>
      ) : (
        <>
          {!ai && !pending && (
            <div className="hq-chips">
              {last?.options?.map((t, i) => (
                <Press primary key={i} onClick={() => send(t, 'choice' + i)}>
                  {t}
                </Press>
              ))}
              {suggestions.map(([key, t]) => (
                <Press key={key} onClick={() => send(t, key)}>
                  {t}
                </Press>
              ))}
            </div>
          )}
          <form
            className="hq-send"
            onSubmit={(e) => {
              e.preventDefault()
              send(entry)
            }}
          >
            <input
              value={entry}
              onChange={(e) => setEntry(e.target.value)}
              maxLength={500}
              aria-label="Mesej"
              autoComplete="off"
              placeholder={ai ? 'Tulis kepada ' + p.name + '…' : 'Tanya pasal jualan, stok atau jadual…'}
            />
            <button
              className="hq-icon"
              type="submit"
              disabled={!entry.trim() || pending || (ai && share && !g.live.fresh)}
              aria-label="Hantar mesej"
            >
              <SendHorizontal />
            </button>
          </form>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <small>
        Bila bos keluar dari pejabat, sembang ni akan hilang.{' '}
        {ai ? 'Hanya lapan mesej terakhir dihantar.' : 'Jawapan ikut skrip dan rekod MR/RAR.'}
      </small>
      <div className="hq-inline">
        <Press primary onClick={requestReport} disabled={!g.live.fresh || busy || pending}>
          <Mail /> Minta laporan
        </Press>
        <Press onClick={() => g.open('monitor', { id })}>
          <ChartColumn /> Skrin
        </Press>
        <Press onClick={() => g.open('cafe', { companion: id })} disabled={busy}>
          <Coffee /> Ajak makan
        </Press>
        <Press onClick={() => g.open('agenda', { topic: report.topic, filter })}>
          <Presentation /> Bincang
        </Press>
      </div>
    </div>
  )
}
