import { useState } from 'react'
import {
  ArrowUpDown,
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronRight,
  Cloud,
  Disc3,
  Headphones,
  MapPin,
  Maximize,
  MessagesSquare,
  Minimize,
  NotebookPen,
  Pause,
  Play,
  Repeat1,
  Settings2,
  SkipBack,
  SkipForward,
  Sparkles,
  Timer,
  Trophy,
  VolumeX,
} from 'lucide-react'
import { TRACKS } from './audio.js'
import { FLOORS } from './team.js'
import { PLACES } from './floors.js'
import { Press, Rows, Segments, CloudState, LinkRow, Icon, ProfileRow } from './ui.jsx'
import { actualTime } from './briefing.js'

export function Toggle({ label, value, set, desc }) {
  return (
    <button
      type="button"
      className="hq-toggle"
      role="switch"
      aria-checked={!!value}
      onClick={() => set(!value)}
    >
      <span>
        {label}
        {desc && <small>{desc}</small>}
      </span>
      <i />
    </button>
  )
}
function Level({ name, value, set }) {
  return (
    <label className="hq-volume">
      <span>{name}</span>
      <input
        type="range"
        min="0"
        max="100"
        step="1"
        value={Math.round(value * 100)}
        onChange={(e) => set(Number(e.target.value) * 0.01)}
      />
      <small>{Math.round(value * 100)}%</small>
    </label>
  )
}
const songTime = (value) => Math.floor(value / 60) + ':' + String(Math.floor(value) % 60).padStart(2, '0')
export function Player({ g }) {
  const { sound: s, configure } = g
  const playing = s.playing,
    track = TRACKS[s.track]
  const choose = (i) => configure({ track: (i + TRACKS.length) % TRACKS.length, playing: true })
  const play = () => configure({ playing: !playing })
  const active = playing && g.w.floor !== 6
  const { duration, elapsed } = g.audio.playback()
  const [cursor, setCursor] = useState(null)
  const time = cursor ?? elapsed
  const commit = (input) => {
    g.audio.seek(Number(input.value))
    setCursor(null)
    g.update()
  }
  return (
    <div className="hq-stack">
      <div className="hq-player" style={{ '--cover': track.color }}>
        <div className={'hq-vinyl ' + (active && !g.gentle ? 'active' : '')} aria-hidden="true">
          <i />
        </div>
        <div>
          <small>
            {g.w.floor === 6
              ? 'Senyap di surau'
              : playing
                ? duration
                  ? 'Sedang dimainkan'
                  : 'Sekejap, lagu tengah dimuatkan…'
                : 'Koleksi pejabat'}
          </small>
          <h3>{track.name}</h3>
          <p>{track.subtitle}</p>
          <div className="hq-inline">
            <Icon label="Lagu sebelumnya" onClick={() => choose(s.track - 1)}>
              <SkipBack />
            </Icon>
            <Icon label={playing ? 'Jeda lagu' : 'Mainkan lagu'} onClick={play}>
              {playing ? <Pause /> : <Play />}
            </Icon>
            <Icon label="Lagu seterusnya" onClick={() => choose(s.track + 1)}>
              <SkipForward />
            </Icon>
            <Icon
              className={s.repeat ? 'on' : ''}
              aria-pressed={s.repeat}
              label="Ulang lagu"
              onClick={() => configure({ repeat: !s.repeat })}
            >
              <Repeat1 />
            </Icon>
          </div>
        </div>
      </div>
      <div className="hq-seek" style={{ '--song': track.color }}>
        <small>{songTime(time)}</small>
        <input
          type="range"
          min="0"
          max={duration || 1}
          step=".1"
          value={duration ? Math.min(time, duration) : 0}
          disabled={!duration}
          aria-label="Kedudukan lagu"
          aria-valuetext={songTime(time) + ' daripada ' + songTime(duration)}
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerUp={(e) => commit(e.currentTarget)}
          onPointerCancel={() => setCursor(null)}
          onChange={(e) => {
            if (e.currentTarget.matches(':active')) setCursor(Number(e.target.value))
            else commit(e.target)
          }}
        />
        <small>{duration ? songTime(duration) : track.subtitle.split(' ')[0]}</small>
      </div>
      {g.audio.blocked && <p role="alert">Bunyi belum boleh dimainkan. Cuba tekan butang main sekali lagi.</p>}
      <Level name="Muzik" value={s.music} set={(music) => configure({ music })} />
      <div className="hq-tracklist">
        {TRACKS.map((t, i) => (
          <button
            type="button"
            key={t.id}
            className={'hq-line ' + (i === s.track ? 'chosen' : '')}
            onClick={() => (s.track === i ? play() : choose(i))}
          >
            <i className="hq-glyph" style={{ color: t.color }}>
              <Disc3 />
            </i>
            <span>
              <b>{t.name}</b>
              <small>{t.subtitle}</small>
            </span>
            {i === s.track && playing ? <Pause /> : <Play />}
          </button>
        ))}
      </div>
      <Toggle
        label="Kesan bunyi"
        desc="Bunyi tapak kaki, cawan, kertas dan macam-macam lagi"
        value={s.effects}
        set={(effects) => configure({ effects })}
      />
      {s.effects && <Level name="Kesan" value={s.sfx} set={(sfx) => configure({ sfx })} />}
      <Toggle
        label="Bunyi latar"
        desc="Suasana pejabat dan hujan"
        value={s.ambient}
        set={(ambient) => configure({ ambient })}
      />
      {s.ambient && <Level name="Suasana" value={s.room} set={(room) => configure({ room })} />}
      <Press onClick={() => configure({ playing: false, effects: false, ambient: false })}>
        <VolumeX /> Senyapkan semua
      </Press>
    </div>
  )
}
export function Settings({ g }) {
  const { prefs, adjust, w } = g
  return (
    <div className="hq-stack">
      <CloudState g={g} />
      <div className="hq-inline">
        <Press
          primary
          onClick={() => {
            g.toggleFull()
            g.close()
          }}
        >
          {g.immersive ? <Minimize /> : <Maximize />} {g.immersive ? 'Keluar skrin penuh' : 'Skrin penuh'}
        </Press>
        <Press onClick={() => g.open('audio')}>
          <Headphones /> Bunyi dan muzik
        </Press>
      </div>
      <Toggle label="Paparkan nama" value={prefs.labels} set={(labels) => adjust({ labels })} />
      <Toggle
        label="Tunjuk petunjuk"
        desc="Tanda pada benda yang boleh ditekan"
        value={prefs.hints}
        set={(hints) => adjust({ hints })}
      />
      <Toggle
        label="Sorok angka pada skrin kerja"
        desc="Sesuai kalau nak kongsi skrin"
        value={prefs.hide}
        set={(hide) => adjust({ hide })}
      />
      <Toggle label="Kurangkan gerakan" value={prefs.gentle} set={(gentle) => adjust({ gentle })} />
      <Toggle
        label="Lampu pejabat"
        value={w.lights}
        set={(on) => {
          w.lights = on
          g.update()
        }}
      />
      <small>Suasana</small>
      <Segments
        label="Suasana"
        options={[
          ['auto', 'Ikut jam pejabat'],
          ['day', 'Siang'],
          ['night', 'Malam'],
        ]}
        value={prefs.lighting || 'auto'}
        set={(lighting) => adjust({ lighting })}
      />
      <small>Cuaca dalam permainan</small>
      <Segments
        label="Cuaca"
        options={[
          ['auto', 'Automatik'],
          ['cerah', 'Cerah'],
          ['hujan', 'Hujan'],
        ]}
        value={w.weather}
        set={(s) => {
          w.weather = s
          g.update()
        }}
      />
      <div>
        <LinkRow
          icon={Cloud}
          title="Data dan simpanan"
          desc="Bila kali terakhir data dikemas kini?"
          onClick={() => g.open('sync')}
        />
        <LinkRow
          icon={MessagesSquare}
          title="Sambungan AI"
          desc="Semak akses dan cara sambungkan AI"
          onClick={() => g.open('connection')}
        />
        {!g.session && (
          <>
            <LinkRow
              icon={BookOpen}
              title="Panduan pejabat"
              desc="Cara berjalan, sembang dan guna lif"
              onClick={() => g.open('guide')}
            />
            <LinkRow
              icon={Trophy}
              title="Pencapaian"
              desc="Kenangan, pasukan dan cita-cita"
              onClick={() => g.open('awards')}
            />
          </>
        )}
      </div>
    </div>
  )
}
export function Sync({ g }) {
  return (
    <div className="hq-stack">
      <CloudState g={g} />
      <Rows
        list={[
          ['Waktu Malaysia', actualTime(g.live.now)],
          ['Semakan MR/RAR', 'Setiap 15 saat'],
          [
            'Simpanan',
            g.live.volatile
              ? 'Belum disimpan'
              : g.live.pending
                ? 'Menunggu'
                : g.live.at
                  ? 'Dah disimpan'
                  : 'Belum disahkan',
          ],
        ]}
      />
      <p>
        Angka kat sini datang terus daripada akaun MR/RAR. Kami semak setiap 15 saat selagi pejabat terbuka di
        skrin, setiap kali bos kembali dan bila bos buka laporan.
      </p>
      <p>
        Masuk dengan akaun yang sama di mana-mana peranti untuk sambung dari hari dan tingkat terakhir. Watak,
        catatan, pencapaian, minit mesyuarat dan susulan pun ikut sekali. Tetapan, sembang dan pemasa fokus cuma
        ada pada peranti ni.
      </p>
      {g.live.pending && (
        <div className="hq-note warning">
          <b>Ada perubahan yang belum disimpan</b>
          <p>
            {g.live.volatile
              ? 'Jangan tutup tab ni dulu. Kami masih cuba simpan perubahan.'
              : 'Bila dah ada internet, buka pejabat semula pada peranti ni. Kami akan cuba simpan lagi.'}
          </p>
        </div>
      )}
      <Press
        primary
        onClick={() => {
          g.live.refresh()
          g.live.flush()
        }}
        disabled={g.live.reading}
      >
        Semak sekarang
      </Press>
    </div>
  )
}
export function Nearby({ g }) {
  const { w } = g
  const [query, set] = useState('')
  const list = PLACES[w.floor].slice()
  if (w.cat.floor === w.floor)
    list.push({
      id: 'cat',
      label: 'Oyen',
      action: 'cat',
      kind: 'cat',
      floor: w.floor,
      point: [w.cat.x + 85, w.cat.y + 4],
    })
  const unique = new Set()
  const byDist = (o) => Math.hypot(o.point[0] - w.owner.x, o.point[1] - w.owner.y)
  const objects = list
    .sort((a, b) => byDist(a) - byDist(b))
    .filter((o) => {
      const label = o.person != null ? g.team[o.person].name + ' ' + o.label : o.label
      if (unique.has(label) || !label.toLowerCase().includes(query.trim().toLowerCase())) return false
      unique.add(label)
      return true
    })
  const friends = g.team.filter(
    (p) =>
      p.id &&
      w.actors[p.id].floor === w.floor &&
      (p.name + ' ' + p.role).toLowerCase().includes(query.trim().toLowerCase())
  )
  return (
    <div className="hq-stack">
      <input
        type="search"
        placeholder="Cari orang atau barang"
        value={query}
        aria-label="Cari di tingkat ini"
        onChange={(e) => set(e.target.value)}
      />
      {friends.length > 0 && (
        <div>
          {friends.map((p) => (
            <ProfileRow key={p.id} p={p} w={w} onClick={() => g.open('profile', { id: p.id })} />
          ))}
        </div>
      )}
      <small>{FLOORS[w.floor][0]} · Ikut jarak, yang dekat dulu</small>
      <div className="hq-objects">
        {objects.map((o) => (
          <Press key={o.id} onClick={() => g.interact(o)}>
            {o.person != null ? 'Skrin ' + g.team[o.person].name : o.label}
            <ChevronRight />
          </Press>
        ))}
      </div>
      {!objects.length && !friends.length && <p>Tak jumpa di tingkat ni. Cuba tingkat lain.</p>}
      <Press onClick={() => g.open('lift')}>
        <ArrowUpDown /> Lif utama
      </Press>
    </div>
  )
}
export function Guide({ g }) {
  const places = [
    ['nearby', 'Sekitar saya', 'Siapa dan apa yang ada di sini', MapPin],
    ['lift', 'Lif utama', 'Jelajah 10 tingkat pejabat', ArrowUpDown],
    ['profile', 'Watak saya', 'Nama, pakaian dan meja pengarah', Sparkles],
    ['clock', 'Jadual', 'Terus ke mesyuarat atau waktu rehat', CalendarDays],
    ['library', 'Rak buku saya', 'Lapan buku di bilik pengarah', BookOpen],
    ['packs', 'Kira pakej', 'Berapa set atau pakej yang boleh dijual?', ChartNoAxesCombined],
    ['journal', 'Catatan peribadi', 'Catat idea dan benda yang perlu disemak', NotebookPen],
    ['focus', 'Pemasa fokus', 'Fokus pada satu kerja dulu', Timer],
    ['awards', 'Koleksi saya', 'Pencapaian dan menu yang dah dicuba', Trophy],
    ['vision', 'Papan impian', 'Sasaran jualan tahunan MR dan RAR', ChartNoAxesCombined],
    ['settings', 'Tetapan pejabat', 'Paparan, bunyi dan sambungan', Settings2],
  ]
  return (
    <div className="hq-stack">
      <div className="hq-note accent">
        <h3>Selamat datang, {g.team[0].name}!</h3>
        <p>
          Tekan lantai untuk berjalan. Nak sembang? Tekan pada orangnya. Nak tengok angka terkini? Tekan skrin
          di meja mereka. Seret untuk tengok sekeliling, guna dua jari untuk zum dan tekan nama tingkat untuk
          naik lif.
        </p>
      </div>
      <Toggle
        label="Tunjuk apa yang boleh ditekan"
        value={g.prefs.hints}
        set={(hints) => g.adjust({ hints })}
      />
      <nav>
        {places.map(([key, title, desc, icon]) => (
          <LinkRow
            key={key}
            icon={icon}
            title={title}
            desc={desc}
            onClick={() => g.open(key, key === 'profile' ? { id: 0 } : {})}
          />
        ))}
      </nav>
      <h3>Pintasan papan kekunci</h3>
      <Rows
        list={[
          ['Berjalan', 'W A S D / ← ↑ ↓ →'],
          ['Guna benda terdekat', 'E'],
          ['Lif / Pasukan', 'L / T'],
          ['Mesyuarat / Muzik', 'J / M'],
          ['Zum / Lihat seluruh tingkat', '+ − / 0'],
          ['Skrin penuh / Panduan', 'F / ?'],
        ]}
      />
    </div>
  )
}
