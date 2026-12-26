import { useEffect, useRef, useState } from 'react'
import {
  Armchair,
  Award,
  BookOpen,
  Check,
  Coffee,
  Download,
  Droplets,
  Fish,
  Flower2,
  Heart,
  Leaf,
  Moon,
  NotebookPen,
  PencilLine,
  Presentation,
  Timer,
  Trash2,
} from 'lucide-react'
import { DESKS, MATS, WUDU, stations, roomArt } from './floors.js'
import { FLOORS } from './team.js'
import { FOOD, MENU } from './menu.js'
import { actualTime, num, money, formatDay } from './briefing.js'
import { exportMinutes } from './Meetings.jsx'
import { Dish, Press, Rows, LinkRow, Segments, slots } from './ui.jsx'

const takeSeat = (g, o, action = 'duduk', seconds = 0) =>
  g.perform(o, action, { seat: true, seconds, chime: 'kerusi' })
const restChairs = stations(9, 'sofa')
const act = (g, o, action, seconds, achievement, label, chime, extra = {}) =>
  g.perform(o, action, { seconds, chime, after: { achievement, label }, ...extra })
const motives = [
  'Jaga amanah. Kalau nak buat keputusan, dengar dulu apa kata orang yang buat kerja tu hari-hari.',
  'Tak apa kalau langkah hari ni kecil. Yang penting, kita tahu nak ke mana.',
  'Bayangkan satu hari nanti, dari sinilah ramai orang cari rezeki dan belajar benda baru.',
  'Semoga Allah permudahkan urusan kita dan berkati rezeki yang kita cari. Amin.',
]
export function Vision({ g }) {
  const [avg, change] = useState(250)
  const target = 10_000_000
  return (
    <div className="hq-stack">
      <div className="hq-vision">
        <small>Impian kita di Seremban</small>
        <strong>RM10,000,000</strong>
        <p>{motives[g.w.day % motives.length]}</p>
      </div>
      <p>
        Kalau nak capai jualan RM10 juta setahun, berapa pesanan kita perlukan sehari? Cuba ubah anggaran di
        bawah. Ini kiraan untuk merancang, bukan rekod jualan.
      </p>
      <label className="hq-field">
        Anggaran purata satu pesanan (RM)
        <input
          type="number"
          min="0.01"
          max="10000000"
          step=".01"
          inputMode="decimal"
          value={avg}
          onChange={(e) => change(e.target.value)}
        />
      </label>
      {avg >= 0.01 && avg <= target ? (
        <Rows
          list={[
            ['Sasaran bulanan', money(target / 12, 'MYR')],
            ['Sasaran harian', money(target / 365, 'MYR')],
            ['Pesanan setahun', Math.ceil(target / avg)],
            ['Purata pesanan sehari', num(target / (365 * avg), 2)],
          ]}
        />
      ) : (
        <small>Masukkan nilai antara RM0.01 dan RM10 juta.</small>
      )}
      <Press primary onClick={() => g.open('agenda', { topic: 'jualan' })}>
        <Presentation /> Rancang langkah pertama
      </Press>
      <Press onClick={() => g.open('journal', { draft: 'Untuk capai RM10 juta, mula-mula saya nak ' })}>
        <NotebookPen /> Catat rancangan
      </Press>
    </div>
  )
}
export function Journal({ g }) {
  const [draft, write] = useState(g.panel.draft || '')
  const [current, select] = useState(null)
  const [confirm, ask] = useState(null)
  const [q, query] = useState('')
  const editor = useRef(null)
  const original = useRef(g.panel.draft || '')
  const [discard, askDiscard] = useState(false)
  const dirty = draft !== original.current
  useEffect(() => {
    if (!dirty) return
    const guard = g.closeGuard
    guard.current = () => {
      askDiscard(true)
      editor.current?.scrollIntoView({ block: 'center' })
    }
    return () => {
      guard.current = null
    }
  }, [g.closeGuard, dirty])
  const list = slots(g, 'note').filter((r) => r.text.toLowerCase().includes(q.toLowerCase()))
  const clear = () => {
    original.current = ''
    select(null)
    write('')
    ask(null)
    askDiscard(false)
  }
  const save = () => {
    if (!draft.trim()) return
    g.live.save(current || 'note:' + crypto.randomUUID(), { text: draft.trim(), at: g.live.now })
    clear()
    g.audio.sound('halaman')
    query('')
  }
  return (
    <div className="hq-stack">
      <label className="hq-field">
        {current ? 'Ubah catatan' : 'Buku catatan saya'}
        <textarea
          rows={4}
          maxLength={1200}
          ref={editor}
          placeholder="Apa yang bos nak catat hari ni?"
          value={draft}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      {discard && dirty && (
        <div className="hq-note accent" role="alert">
          <h3>Catatan ni belum disimpan.</h3>
          <div className="hq-inline">
            <Press
              primary
              onClick={() => {
                save()
                g.close()
              }}
              disabled={!draft.trim()}
            >
              Simpan dan tutup
            </Press>
            <Press onClick={() => g.close()}>Buang perubahan</Press>
            <Press
              onClick={() => {
                askDiscard(false)
                editor.current?.focus()
              }}
            >
              Sambung tulis
            </Press>
          </div>
        </div>
      )}
      <div className="hq-inline">
        <Press primary disabled={!draft.trim()} onClick={save}>
          <Check /> Simpan catatan
        </Press>
        {(current || dirty) && <Press onClick={clear}>{dirty ? 'Buang draf' : 'Batal'}</Press>}
        <small>{draft.length} / 1200</small>
      </div>
      {list.length > 2 || q ? (
        <input
          type="search"
          aria-label="Cari catatan"
          value={q}
          onChange={(e) => query(e.target.value)}
          placeholder="Cari catatan"
        />
      ) : null}
      {!list.length && (
        <small>
          {q ? 'Tak jumpa catatan tu.' : 'Bila bos masuk dengan akaun yang sama, semua catatan ada di sini.'}
        </small>
      )}
      {list.map((r) => (
        <div className="hq-note" key={r.slot}>
          <small>
            {formatDay(r.at)} · {actualTime(r.at)}
          </small>
          <p className="hq-pre">{r.text}</p>
          {confirm === r.slot ? (
            <div className="hq-inline">
              <Press
                onClick={() => {
                  g.live.save(r.slot, { deleted: true, at: g.live.now })
                  if (r.slot === current) clear()
                  ask(null)
                }}
              >
                Ya, padam catatan ini
              </Press>
              <Press onClick={() => ask(null)}>Batal</Press>
            </div>
          ) : (
            <div className="hq-inline">
              <Press
                disabled={dirty}
                onClick={() => {
                  ask(null)
                  original.current = r.text
                  select(r.slot)
                  write(r.text)
                  editor.current.focus()
                }}
              >
                <PencilLine /> Ubah
              </Press>
              <Press disabled={dirty} onClick={() => ask(r.slot)}>
                <Trash2 /> Padam
              </Press>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
export function Print({ g }) {
  const list = slots(g, 'mission')
  return (
    <div className="hq-stack">
      <p>Pilih minit mesyuarat yang bos nak simpan sebagai fail teks.</p>
      {!list.length && (
        <Press primary onClick={() => g.open('agenda')}>
          Mulakan mesyuarat pertama
        </Press>
      )}
      {list.map((r) => (
        <LinkRow
          key={r.slot}
          icon={Download}
          title={r.title}
          desc={formatDay(r.at) + ' · ' + g.team[r.assigned].name}
          onClick={() => {
            exportMinutes(r, g.team)
            act(g, g.panel.item, 'cetak', 6, 'print', 'Fail minit mesyuarat dah siap.', 'cetak', { dir: 'up' })
          }}
        />
      ))}
      <Press onClick={() => g.open('minutes')}>Semua minit</Press>
    </div>
  )
}
export function Focus({ g }) {
  const [minutes, set] = useState(25)
  const sec = Math.max(0, Math.ceil((g.focusEnd - g.live.now) / 1000))
  const start = () => {
    g.setFocusEnd(g.live.now + minutes * 60000)
    g.perform(DESKS[0], 'fokus', { seat: true, chime: 'kerusi' })
  }
  return (
    <div className="hq-stack">
      <div className="hq-stat">
        <small>{g.focusEnd ? 'Baki masa' : 'Pemasa fokus'}</small>
        <strong>
          {g.focusEnd
            ? `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`
            : minutes + ' minit'}
        </strong>
      </div>
      <p>Pilih satu kerja dulu. Pemasa ni ikut waktu sebenar dan akan berhenti bila bos keluar dari pejabat.</p>
      {!g.focusEnd ? (
        <>
          <Segments
            value={minutes}
            set={set}
            label="Tempoh fokus"
            options={[5, 15, 25, 45].map((m) => [m, m + ' min'])}
          />
          <Press primary onClick={start}>
            <Timer /> Mula di meja saya
          </Press>
        </>
      ) : (
        <>
          <Press primary onClick={g.close}>
            Sambung kerja
          </Press>
          <Press
            onClick={() => {
              g.setFocusEnd(null)
              g.close()
            }}
          >
            Hentikan pemasa
          </Press>
        </>
      )}
    </div>
  )
}
export function Awards({ g }) {
  const meals = slots(g, 'meal'),
    notes = slots(g, 'note'),
    friends = slots(g, 'friend'),
    missions = slots(g, 'mission')
  const stamp = (k) => g.live.entries['stamp:' + k]?.n || 0
  const badges = [
    ['Kawan baru', friends.length, 1, 'Tegur seorang kawan', 'team'],
    ['Pengarah mesra', friends.length, 20, 'Sembang dengan semua orang', 'team'],
    ['Selera Nogori', meals.length, 12, 'Cuba 12 jenis hidangan', 'cafe'],
    ['Jelajah Selera', meals.length, MENU.length, 'Cuba semua yang ada dalam menu', 'cafe'],
    ['Buah fikiran', notes.length, 3, 'Simpan tiga catatan', 'journal'],
    ['Kata sepakat', missions.length, 1, 'Simpan keputusan mesyuarat', 'agenda'],
    ['Janji ditepati', missions.filter((r) => r.done).length, 5, 'Siapkan lima tugasan', 'tasks'],
    ['Pencinta hijau', stamp('water'), 5, 'Siram pokok hiasan', 'garden'],
    ['Teman Oyen', stamp('cat'), 3, 'Main dengan Oyen', 'nearby'],
    ['Jaguh pingpong', stamp('ping'), 1, 'Menang pingpong', 'ping'],
    ['Ingat semua', stamp('memory'), 1, 'Cari semua pasangan', 'memory'],
    ['Fokus sampai habis', stamp('focus'), 1, 'Habiskan satu sesi fokus', 'focus'],
  ]
  const total = badges.filter(([, n, t]) => n >= t).length
  return (
    <div className="hq-stack">
      <div className="hq-stat">
        <small>Koleksi saya</small>
        <strong>
          {total} / {badges.length}
        </strong>
        <progress value={total} max={badges.length} />
      </div>
      <div className="hq-badges">
        {badges.map(([title, n, max, desc, page]) => (
          <button
            type="button"
            className={n >= max ? 'won' : ''}
            key={title}
            onClick={() => {
              if (title === 'Teman Oyen') {
                g.visit(g.w.cat.floor)
                g.notice('Oyen ada di ' + FLOORS[g.w.cat.floor][0] + '.')
                return
              }
              g.open(page)
            }}
          >
            <Award />
            <b>{title}</b>
            <small>{desc}</small>
            <em>
              {Math.min(n, max)} / {max}
            </em>
          </button>
        ))}
      </div>
      {meals.length > 0 && (
        <>
          <h3>Hidangan yang dah dicuba</h3>
          <div className="hq-inline">
            {meals.map((m) => {
              const item = FOOD[m.slot.split(':')[1]]
              return item ? (
                <button
                  key={m.slot}
                  title={item.name}
                  aria-label={item.name}
                  onClick={() => g.open('cafe', { dish: item.id })}
                >
                  <Dish item={item} size={57} />
                </button>
              ) : null
            })}
          </div>
        </>
      )}
    </div>
  )
}
const readings = [
  [
    'One listing at a time',
    'jualan',
    'Start with a listing you can fulfil. Save the original title and clarify one phrase. Set a review date before you edit anything. When it comes, compare both order count and revenue after fees.',
  ],
  [
    'What does the buyer get?',
    'promosi',
    'Read the first image, then the title. If they promise different quantities, a buyer has to guess. Make the first image answer the most common question in your inbox.',
  ],
  [
    'Will the stock last?',
    'stok',
    'Divide the units on hand by the average number sold per day. If three days of stock remain and a supplier takes five days to deliver, check the gap today. Without sales, there is no rate to estimate from.',
  ],
  [
    'Where did the fees go?',
    'yuran',
    'For each currency and platform, divide the fees by gross sales, then multiply by 100. If that percentage rises, check whether smaller orders made up more of this week’s sales.',
  ],
  [
    'Before you leave',
    'audit',
    'Match the latest orders to delivery records. List anything still waiting for confirmation, who is checking it and where to look tomorrow morning.',
  ],
]
export function Books({ g }) {
  const [page, turn] = useState(g.w.day % readings.length)
  const quiet = g.panel.item?.floor === 6
  const [title, topic, paragraph] = readings[page]
  return (
    <div className="hq-stack">
      {quiet ? (
        <>
          <div className="hq-note">
            <h3>A quiet moment</h3>
            <p>
              {
                [
                  'What is one promise you want to keep today?',
                  'Who made your work a little easier this week?',
                  'What can wait until tomorrow?',
                  'May the work we do bring good to others.',
                ][g.w.day % 4]
              }
            </p>
          </div>
          <Press onClick={() => takeSeat(g, stations(6, 'sofa')[0], 'baca')}>Sit and read</Press>
        </>
      ) : (
        <>
          <div className="hq-stat">
            <small>
              Field notes · {page + 1} / {readings.length}
            </small>
            <h3>{title}</h3>
            <p>{paragraph}</p>
          </div>
          <div className="hq-inline">
            <Press
              onClick={() => {
                g.audio.sound('halaman')
                turn((page + 1) % readings.length)
              }}
            >
              <BookOpen /> Next page
            </Press>
            <Press primary onClick={() => g.open('agenda', { topic })}>
              Discuss with the team
            </Press>
          </div>
          <Press onClick={() => takeSeat(g, stations(g.w.floor, 'sofa')[0] || restChairs[0], 'baca')}>
            Read on the sofa
          </Press>
        </>
      )}
      {!quiet && (
        <Press primary onClick={() => g.open('library')}>
          <BookOpen /> Your library on Level 8
        </Press>
      )}
      <Press onClick={() => g.open('journal')}>
        <NotebookPen /> Open your journal
      </Press>
    </div>
  )
}
const herbTypes = [
  ['pandan', 'Pandan', 'pandan'],
  ['limau', 'Limau kasturi', 'limau'],
  ['cili', 'Cili api', 'salai'],
]
export function Garden({ g }) {
  const pot = g.live.entries['garden:pot']
  const herb = herbTypes.find((r) => r[0] === pot?.herb)
  const plant = stations(10, 'garden')[0]
  const stage = herb ? pot.stage : 0
  const ready = !herb || pot.day !== g.w.day || pot.wait <= g.live.now
  const grow = (key) => {
    const harvest = stage === 3
    g.live.save(
      'garden:pot',
      harvest ? { deleted: true } : { herb: key, stage: stage + 1, wait: g.live.now + 90000, day: g.w.day }
    )
    act(
      g,
      plant,
      'siram',
      9,
      harvest ? 'harvest' : 'garden',
      harvest ? 'Hasil kebun dah sampai di kafe.' : 'Dah siap siram.',
      'air'
    )
  }
  return (
    <div className="hq-stack">
      <div className="hq-stat">
        <small>Taman Bumbung · Kebun dapur</small>
        <h3>{herb ? herb[1] : 'Nak tanam apa?'}</h3>
        <p>
          {
            [
              'Pilih satu pokok dulu. Rajin-rajin singgah untuk siram, ya.',
              'Benih dah mula bercambah.',
              'Dah keluar daun baru.',
              'Dah boleh petik!',
            ][stage]
          }
        </p>
        <progress max="3" value={stage} />
      </div>
      {herb ? (
        <>
          <Press primary disabled={!ready} onClick={() => grow(herb[0])}>
            <Leaf />
            {ready
              ? stage === 3
                ? 'Petik sekarang'
                : 'Siram tanaman'
              : 'Tunggu ' + Math.ceil((pot.wait - g.live.now) / 1000) + ' saat'}
          </Press>
          <Press onClick={() => g.open('cafe', { dish: herb[2] })}>Tengok menu di kafe</Press>
        </>
      ) : (
        herbTypes.map(([key, name, food]) => (
          <LinkRow
            key={key}
            icon={Flower2}
            title={name}
            desc={'Sedap dibuat ' + FOOD[food].name.toLowerCase()}
            onClick={() => grow(key)}
          />
        ))
      )}
      <p>
        Singgah lagi dalam 90 saat atau esok ikut jam pejabat. Hasil kebun ni untuk kafe dalam permainan saja.
      </p>
      <Press
        onClick={() => act(g, stations(10, 'water')[0], 'siram', 9, 'water', 'Segar sikit pokok tu.', 'air')}
      >
        <Droplets /> Siram pokok hiasan
      </Press>
    </div>
  )
}
export function View({ g }) {
  const w = g.w
  const [selection, set] = useState(0)
  const views = [
    ['Pagi di Seremban', 1, 494, 'Baru masuk cahaya pagi di lobi, Oyen dah pilih tempat nak berjemur.'],
    [
      'Dari meja pengarah',
      8,
      661,
      'Dari meja ni nampak sampai ke kaki bukit. Dulu cuma bayangkan macam mana rasanya ada pejabat sendiri.',
    ],
    ['Rehat di taman', 10, 936, 'Kalau kepala dah serabut, duduk tepi kolam kejap. Dengar bunyi air pun lega.'],
    [
      'Lampu di kaki bukit',
      10,
      1147,
      'Lampu rumah di kaki bukit dah mula menyala. Sebelum balik, apa satu benda yang buat bos senyum hari ni?',
    ],
  ]
  const [title, f, at, narrative] = views[selection]
  return (
    <div className="hq-stack">
      <div className="hq-screen">
        <img alt={title} src={roomArt(f, at)} />
        <b>{title}</b>
      </div>
      <p>{narrative}</p>
      <Segments
        label="Pemandangan"
        options={views.map((v, i) => [i, ['Pagi', 'Siang', 'Petang', 'Malam'][i]])}
        value={selection}
        set={set}
      />
      <Press
        primary
        onClick={() => {
          g.visit(f)
          w.skip(at)
          g.adjust({ lighting: 'auto' })
        }}
      >
        Pergi ke sana
      </Press>
      {g.panel.item && (
        <Press onClick={() => g.perform(g.panel.item, 'renung', { dir: 'up' })}>Nikmati pemandangan</Press>
      )}
    </div>
  )
}
export function ObjectPanel({ g }) {
  const o = g.panel.item,
    w = g.w,
    type = o.action
  if (type === 'sofa')
    return (
      <div className="hq-stack">
        <div className="hq-note">
          <h3>{FLOORS[o.floor][0]}</h3>
          <p>Rehatlah kejap, bos. Bila nak bangun, tekan lantai.</p>
        </div>
        <div className="hq-inline">
          <Press primary onClick={() => takeSeat(g, o, 'rehat')}>
            <Armchair /> Duduk
          </Press>
          {o.floor !== 6 && (
            <Press onClick={() => g.open('library')}>
              <BookOpen /> Rak buku saya
            </Press>
          )}
          <Press onClick={() => takeSeat(g, o, 'baca')}>
            <BookOpen /> Duduk membaca
          </Press>
          {o.floor !== 6 && (
            <Press onClick={() => takeSeat(g, o, 'tidur', 24)}>
              <Moon /> Tidur kejap
            </Press>
          )}
          {o.floor !== 6 && (
            <Press onClick={() => g.open('cafe', { item: o, section: 2, sofa: o })}>
              <Coffee /> Cari snek
            </Press>
          )}
        </div>
        <Press onClick={() => g.open('journal')}>Buka buku catatan</Press>
      </div>
    )
  if (type === 'prayer' || type === 'wudu' || type === 'shoes') {
    const used = new Set(
      w.actors
        .slice(1)
        .filter((v) => v.goal?.floor === 6)
        .map((v) => v.goal.point.join(','))
    )
    const mat =
      o.kind === 'mat' && !used.has(o.seat.join(','))
        ? o.seat
        : MATS.find((m) => !used.has(m.join(','))) || MATS[0]
    const pray = (point, action, seconds) => {
      g.move()
      w.go(6, point, action, { dir: 'up', seconds })
      g.close()
    }
    return (
      <div className="hq-stack">
        <div className="hq-note">
          <h3>Ruang tenang</h3>
          <p>
            Jam di dinding ikut waktu Malaysia. Untuk waktu solat sebenar, rujuk takwim kawasan masing-masing.
          </p>
        </div>
        {type === 'shoes' && (
          <Press
            primary
            onClick={() =>
              g.perform(o, 'berdiri', {
                dir: 'up',
                seconds: 3,
                after: { message: 'Kasut dah tersusun di rak.' },
              })
            }
          >
            Letak kasut di rak
          </Press>
        )}
        <Press
          primary={type === 'wudu'}
          onClick={() => pray(WUDU.find((m) => !used.has(m.join(','))) || WUDU[0], 'wuduk', 12)}
        >
          Ambil wuduk
        </Press>
        <Press primary={type === 'prayer'} onClick={() => pray(mat, 'solat', 28)}>
          Solat di atas sejadah
        </Press>
        <Press onClick={() => takeSeat(g, stations(6, 'sofa')[0], 'rehat')}>Duduk sebentar</Press>
      </div>
    )
  }
  if (type === 'cat')
    return (
      <div className="hq-stack">
        <div className="hq-profile">
          <i className="hq-oyen" aria-hidden="true" />
          <div>
            <h3>Oyen</h3>
            <small>Kesayangan satu pejabat</small>
            <p>Kalau tak nampak dia berjemur, mesti tengah tidur dekat meja bos.</p>
          </div>
        </div>
        <Press
          primary
          onClick={() => {
            const cat = w.cat
            cat.petted = w.time
            act(
              g,
              { floor: cat.floor, point: [cat.x + 75, cat.y + 4] },
              'kucing',
              10,
              'cat',
              'Manja betul Oyen hari ni.',
              'kucing',
              { dir: 'left' }
            )
          }}
        >
          <Heart /> Belai Oyen
        </Press>
      </div>
    )
  if (type === 'water')
    return (
      <div className="hq-stack">
        <Press primary onClick={() => act(g, o, 'siram', 8, 'water', 'Dah siap siram pokok.', 'air')}>
          <Droplets /> Siram pokok
        </Press>
        <Press onClick={() => g.open('garden')}>Singgah di kebun atas bumbung</Press>
      </div>
    )
  if (type === 'exercise')
    return (
      <div className="hq-stack">
        <p>Dah lama duduk? Jom kayuh kejap. Nak kayuh berapa lama?</p>
        <div className="hq-inline">
          {[15, 30, 60].map((n) => (
            <Press
              key={n}
              onClick={() =>
                act(g, o, 'senam', n, 'exercise', 'Jom kayuh!', 'klik', { dir: 'right', seat: true })
              }
            >
              {n} saat
            </Press>
          ))}
        </div>
      </div>
    )
  if ((type === 'fish' || type === 'pond') && o.label !== 'Balkoni')
    return (
      <div className="hq-stack">
        <p>Tengok tu, ikan dah datang dekat. Nak bagi makan?</p>
        <Press
          primary
          onClick={() => act(g, o, 'lambai', 8, 'fish', 'Dah kenyang ikan ni.', 'air', { dir: 'up' })}
        >
          <Fish /> Beri ikan makan
        </Press>
        <Press onClick={() => g.perform(o, 'renung', { dir: 'up', chime: 'air' })}>Tengok ikan</Press>
      </div>
    )
  return (
    <div className="hq-stack">
      <Press primary onClick={() => g.perform(o, 'renung', { dir: 'up' })}>
        Singgah di sini
      </Press>
      <Press onClick={() => g.open('view', { item: o })}>Lihat pemandangan</Press>
    </div>
  )
}
