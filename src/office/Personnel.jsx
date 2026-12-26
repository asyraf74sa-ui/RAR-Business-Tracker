import { useState } from 'react'
import {
  CalendarDays,
  Check,
  Clock3,
  Coffee,
  LocateFixed,
  MessagesSquare,
  Monitor,
  Presentation,
  RotateCcw,
  Users,
} from 'lucide-react'
import { TEAM, FLOORS, activities, cleanName, colors, scheduled, timeText } from './team.js'
import { START_TIME, MAX_TIME } from './world.js'
import { actualTime } from './briefing.js'
import { DESKS } from './floors.js'
import { FOOD } from './menu.js'
import { Face, Dish, Press, Segments, Rows, ProfileRow, where } from './ui.jsx'

export function Team({ g }) {
  const [q, query] = useState('')
  const [filter, set] = useState('all')
  const { w, team } = g
  const matching = team.filter((p) => {
    if (filter === 'here' && w.actors[p.id].floor !== w.floor) return false
    if (filter === 'on' && !w.actors[p.id].floor) return false
    return [p.name, p.role, p.source, FLOORS[p.floor][0]]
      .join(' ')
      .toLowerCase()
      .includes(q.trim().toLowerCase())
  })
  return (
    <div className="hq-stack">
      <input
        type="search"
        aria-label="Cari ahli pasukan"
        value={q}
        onChange={(e) => query(e.target.value)}
        placeholder="Cari ikut nama, tugas atau bahagian"
      />
      <Segments
        label="Kehadiran"
        options={[
          ['all', 'Semua'],
          ['on', 'Bertugas'],
          ['here', 'Di sini'],
        ]}
        value={filter}
        set={set}
      />
      <small>{matching.length} orang · Watak dalam pejabat ni diilhamkan daripada tugas ejen MR dan RAR</small>
      <div className="hq-roster">
        {matching.map((p) => (
          <ProfileRow
            key={p.id}
            p={p}
            w={w}
            desc={p.role + ' · ' + where(w, p)}
            onClick={() => g.open('profile', { id: p.id })}
          />
        ))}
      </div>
      {!matching.length && <p>Tak jumpa sesiapa. Cuba nama atau bahagian lain.</p>}
    </div>
  )
}
function Schedule({ g, id }) {
  const shift = g.w.shifts[id]
  const { index } = scheduled(shift, g.w.minute)
  return (
    <ol className="hq-schedule">
      {shift.map(([min, action], i) => (
        <li key={i} className={index === i ? 'now' : ''}>
          <time>{timeText(min)}</time>
          <span>{activities[action] || action}</span>
          {index === i && <em>Sekarang</em>}
        </li>
      ))}
    </ol>
  )
}
export function Profile({ g }) {
  const { id } = g.panel
  const { w, team } = g,
    p = team[id]
  const [tab, set] = useState(g.panel.edit ? 'edit' : 'intro')
  const [name, rename] = useState(p.name),
    [face, choose] = useState(p.face),
    [color, tint] = useState(p.color)
  const copy = { ...p, name: cleanName(name) || p.name, face, color }
  const friend = g.live.entries['friend:' + id]?.n || 0
  const co = [...new Set([TEAM[id].color, ...colors])]
  const working = w.actors[id].action !== 'solat'
  const save = () => {
    g.live.save('avatar:' + id, { name: cleanName(name), face, color })
    set('intro')
  }
  return (
    <div className="hq-stack">
      <div className="hq-profile">
        <Face p={tab === 'edit' ? copy : p} size={98} />
        <div>
          <small>{where(w, p)}</small>
          <h3>{tab === 'edit' ? copy.name : p.name}</h3>
          <p>{p.role}</p>
        </div>
      </div>
      <Segments
        options={[
          ['intro', 'Profil'],
          ['shift', 'Jadual'],
          ['edit', 'Ubah watak'],
        ]}
        label="Profil"
        set={set}
        value={tab}
      />
      {tab === 'intro' ? (
        <>
          <p>{p.bio}</p>
          <div className="hq-inline">
            {id > 0 && (
              <Press primary onClick={() => g.open('chat', { id })} disabled={!working}>
                <MessagesSquare /> Sembang
              </Press>
            )}
            <Press primary={!id} onClick={() => g.locate(id)}>
              <LocateFixed /> {id ? 'Cari rakan' : 'Cari saya'}
            </Press>
            <Press onClick={() => g.open('monitor', { id })}>
              <Monitor /> Skrin kerja
            </Press>
            {id > 0 ? (
              <Press onClick={() => g.open('cafe', { companion: id })} disabled={!working}>
                <Coffee /> Ajak makan
              </Press>
            ) : (
              <Press onClick={() => g.perform(DESKS[0], 'taip', { seat: true, chime: 'kerusi' })}>
                Ke meja saya
              </Press>
            )}
          </div>
          {!working && <p>{p.name} tengah solat. Kita sambung sembang lepas tu, ya.</p>}
          <Rows
            list={[
              ['Meja tetap', `${p.floor} · ${FLOORS[p.floor][0]}`],
              ['Peranan asal', p.source],
              ...(id
                ? [
                    [
                      'Hubungan',
                      friend >= 15
                        ? 'Kawan rapat'
                        : friend >= 7
                          ? 'Kawan baik'
                          : friend > 0
                            ? 'Rakan sekerja'
                            : 'Baru kenal',
                    ],
                  ]
                : []),
            ]}
          />
          <div className="hq-pair">
            {[p.food, p.drink].map((k) => (
              <button
                key={k}
                className="hq-mini-food"
                disabled={!working}
                onClick={() => g.open('cafe', { companion: id, dish: k })}
              >
                <Dish item={FOOD[k]} />
                <span>
                  <small>Kegemaran</small>
                  <b>{FOOD[k].name}</b>
                </span>
              </button>
            ))}
          </div>
          <Press onClick={() => g.open('team')}>
            <Users /> Lihat semua
          </Press>
        </>
      ) : tab === 'shift' ? (
        <>
          <small>
            Hari {w.day} · Jadual ni ikut jam dalam permainan. Untuk waktu solat sebenar, rujuk takwim kawasan
            masing-masing.
          </small>
          <Schedule g={g} id={id} />
          <Press onClick={() => g.open('clock')}>
            <CalendarDays /> Ubah waktu pejabat
          </Press>
        </>
      ) : (
        <>
          <label className="hq-field">
            Nama panggilan
            <input value={name} autoComplete="off" maxLength={16} onChange={(e) => rename(e.target.value)} />
          </label>
          <div className="hq-palette" role="group" aria-label="Warna pakaian">
            {co.map((c, i) => (
              <button
                key={c}
                style={{ backgroundColor: c }}
                aria-pressed={c === color}
                aria-label={'Warna ' + (i + 1)}
                onClick={() => tint(c)}
              >
                {c === color && <Check />}
              </button>
            ))}
          </div>
          <div className="hq-looks" role="group" aria-label="Pilihan rupa">
            {Array.from({ length: 24 }, (_, i) => (
              <button
                key={i}
                aria-pressed={i === face}
                aria-label={'Rupa ' + (i + 1)}
                onClick={() => choose(i)}
              >
                <Face p={{ ...copy, face: i }} size={52} plain />
              </button>
            ))}
          </div>
          <div className="hq-inline">
            <Press primary disabled={!cleanName(name)} onClick={save}>
              <Check /> Simpan watak
            </Press>
            <Press
              onClick={() => {
                choose(id)
                tint(TEAM[id].color)
                rename(id ? TEAM[id].name : g.defaultName)
              }}
            >
              <RotateCcw /> Rupa asal
            </Press>
          </div>
          <small>Nama dan rupa ni untuk pejabat saja. Nama akaun MR/RAR kekal seperti biasa.</small>
        </>
      )}
    </div>
  )
}
const dayEvents = [
  [485, 'Masuk kerja', 1],
  [530, 'Singgah di meja', 8],
  [568, 'Mesyuarat', 7],
  [638, 'Minum pagi', 5],
  [749, 'Makan tengah hari', 5],
  [812, 'Rehat tengah hari', 6],
  [900, 'Rehat kejap', 9],
  [951, 'Petang di taman', 10],
  [1050, 'Balik kerja', 1],
  [1130, 'Senja', 10],
]
export function Clock({ g }) {
  const w = g.w
  const [target, set] = useState(Math.floor(w.minute))
  const jump = (value, floor) => {
    if (g.session) return
    g.move()
    if (floor) w.visit(floor)
    w.skip(value)
    if (w.minute < MAX_TIME && !w.speed) w.speed = 1
    g.close()
    if (w.gathering) g.notice('Semua dah berkumpul, bos. Tekan sini untuk mula.', 'agenda', 16000)
  }
  return (
    <div className="hq-stack">
      <div className="hq-pair">
        <div className="hq-stat">
          <small>Waktu Malaysia</small>
          <strong>{actualTime(g.live.now)}</strong>
          <small>Seremban</small>
        </div>
        <div className="hq-stat">
          <small>Jam pejabat</small>
          <strong>{timeText(w.minute)}</strong>
          <small>Hari {w.day}</small>
        </div>
      </div>
      <p>
        Jam pejabat ni untuk jadual harian pasukan saja. Jualan, jam di dinding dan tarikh susulan tetap ikut
        waktu sebenar di Malaysia.
      </p>
      {g.session ? (
        <p>Jam pejabat berhenti sekejap sepanjang mesyuarat.</p>
      ) : (
        <>
          <Segments
            label="Kelajuan jam"
            options={[
              [0, 'Jeda'],
              [1, '1×'],
              [3, '3×'],
              [8, '8×'],
            ]}
            value={w.speed}
            set={(n) => {
              w.speed = n
              g.update()
            }}
          />
          <small>
            Pada kelajuan biasa, 4 saat di sini bersamaan seminit di pejabat. Waktu rehat di surau cuma
            sebahagian daripada jadual permainan.
          </small>
          <div className="hq-note">
            <label className="hq-field">
              Pilih masa · {timeText(target)}
              <input
                type="range"
                min={START_TIME}
                max={MAX_TIME}
                value={target}
                onChange={(e) => set(Number(e.target.value))}
              />
            </label>
            <div className="hq-inline">
              <Press primary onClick={() => jump(target)}>
                <Clock3 /> Pergi ke {timeText(target)}
              </Press>
              <Press
                onClick={() => {
                  g.move()
                  w.nextDay()
                  g.close()
                }}
              >
                Esok
              </Press>
            </div>
          </div>
          <h3>Nak terus ke mana?</h3>
          <div className="hq-day">
            {dayEvents.map(([min, label, f]) => (
              <button key={min} onClick={() => jump(min, f)}>
                <time>{timeText(min)}</time> {label}
              </button>
            ))}
          </div>
          <Press onClick={() => g.open('agenda')}>
            <Presentation /> Panggil mesyuarat
          </Press>
        </>
      )}
    </div>
  )
}
