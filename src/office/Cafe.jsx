import { useState } from 'react'
import { ArrowLeft, Coffee, Heart, Shuffle, Utensils } from 'lucide-react'
import { MENU, GROUPS, FOOD, specials } from './menu.js'
import { CAFE, DESKS, PLACES } from './floors.js'
import { Dish, Face, Press, Segments, where, slots } from './ui.jsx'

const casual = (stations) => stations.filter((o) => o.action === 'sofa' && o.seat)
export function Cafe({ g }) {
  const { w, team, panel } = g
  const [query, search] = useState('')
  const [group, set] = useState(panel.section ?? -1)
  const [companion, invite] = useState(panel.companion || 0)
  const [chosen, choose] = useState(panel.dish)
  const [place, seat] = useState(panel.sofa || panel.item?.floor === 9 ? 'sofa' : 'cafe')
  const meals = slots(g, 'meal')
  const special = specials(w.day, w.minute)
  const partner = team[companion]
  const dish = FOOD[chosen]
  const favourites = slots(g, 'favourite').map((m) => m.slot.split(':')[1])
  const matches = MENU.filter(
    (d) =>
      (group === -1 || d.group === group || (group === 5 && favourites.includes(d.id))) &&
      (d.name + ' ' + d.desc).toLowerCase().includes(query.trim().toLowerCase())
  )
  const avoid = new Set(
    w.actors
      .slice(1)
      .filter((a) => a.id !== companion && a.goal?.floor === 5)
      .map((a) => a.goal.point.join(','))
  )
  const tables = panel.item?.seats || [CAFE[0]]
  const position = tables.find((t) => !avoid.has(t.join(','))) || CAFE[0]
  const waiting = companion > 0 && ['wuduk', 'solat'].includes(w.actors[companion].action)
  const order = () => {
    if (!dish || waiting) return
    g.audio.sound(dish.art === 'cawan' ? 'kopibancuh' : dish.drink ? 'cawan' : 'halaman', 0.6)
    if (companion || place === 'cafe') {
      g.move()
      w.meal(dish, companion, position)
      g.close()
    } else {
      const obj = place === 'desk' ? DESKS[0] : panel.sofa || casual(PLACES[9])[0]
      g.perform(obj, dish.drink ? 'minum' : dish.group >= 2 ? 'kudap' : 'makan', {
        seat: true,
        seconds: 22,
        chime: dish.drink ? 'minum' : 'kudapan',
        meal: dish.id,
        after: { meal: dish.id },
      })
    }
  }
  const card = (m, hint) => (
    <button key={m.id} type="button" className="hq-delicacy" aria-label={m.name} onClick={() => choose(m.id)}>
      <Dish item={m} size={108} />
      <b>{m.name}</b>
      {hint ? <small>{hint}</small> : <small>{GROUPS[m.group]}</small>}
      {favourites.includes(m.id) && <Heart />}
    </button>
  )
  if (dish) {
    const likes = team.slice(1).filter((p) => [p.food, p.drink].includes(dish.id))
    const favorite = favourites.includes(dish.id)
    return (
      <div className="hq-stack">
        <div className="hq-inline spread">
          <Press onClick={() => choose(null)}>
            <ArrowLeft /> Menu
          </Press>
          <Press
            active={favorite}
            aria-pressed={favorite}
            onClick={() => g.live.save('favourite:' + dish.id, { at: g.live.now, deleted: favorite })}
          >
            <Heart /> {favorite ? 'Kegemaran' : 'Suka'}
          </Press>
        </div>
        <div className="hq-special">
          <Dish item={dish} size={182} />
          <div>
            <small>{GROUPS[dish.group]}</small>
            <h3>{dish.name}</h3>
            <p>{dish.desc}</p>
          </div>
        </div>
        <label className="hq-field">
          Nak makan dengan siapa?
          <select value={companion} onChange={(e) => invite(Number(e.target.value))}>
            <option value={0}>Seorang je</option>
            {team.slice(1).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {p.role}
              </option>
            ))}
          </select>
        </label>
        {companion > 0 ? (
          <div className="hq-inline">
            <Face p={partner} size={46} />
            <span>
              {partner.name} · {where(w, partner)}
              <small>
                {waiting
                  ? 'Tunggu kejap, dia masih di surau.'
                  : likes.some((i) => i.id === companion)
                    ? 'Yang ni memang saya suka, bos!'
                    : 'Jumpa kat kafe, tingkat 5.'}
              </small>
            </span>
          </div>
        ) : (
          <Segments
            options={[
              ['cafe', 'Di kafe'],
              ['sofa', panel.sofa ? 'Di sini' : 'Di sofa'],
              ['desk', 'Di meja saya'],
            ]}
            label="Tempat makan"
            value={place}
            set={seat}
          />
        )}
        <Press primary onClick={order} disabled={waiting}>
          {dish.drink ? <Coffee /> : <Utensils />}
          {companion ? `Ajak ${partner.name} makan` : dish.drink ? 'Ambil minuman' : 'Jom makan'}
        </Press>
        {likes.length > 0 && (
          <>
            <small>Yang ni kegemaran mereka juga</small>
            <div className="hq-inline">
              {likes.map((p) => (
                <Press key={p.id} active={companion === p.id} onClick={() => invite(p.id)}>
                  <Face p={p} size={29} />
                  {p.name}
                </Press>
              ))}
            </div>
          </>
        )}
        <small>Makan kat sini percuma. Stok sebenar tak terusik.</small>
      </div>
    )
  }
  return (
    <div className="hq-stack">
      <div className="hq-inline spread">
        <span className="hq-kicker">
          {meals.length} / {MENU.length} dah cuba
        </span>
        <Press
          disabled={!matches.length}
          onClick={() => choose(matches[Math.floor(Math.random() * matches.length)]?.id)}
        >
          <Shuffle /> Pilihkan untuk saya
        </Press>
      </div>
      {companion > 0 && (
        <div className="hq-note accent">
          <div className="hq-inline">
            <Face p={partner} size={42} /> <b>Makan dengan {partner.name}</b>
          </div>
          <div className="hq-inline">
            {[partner.food, partner.drink].map((k) => (
              <Press key={k} onClick={() => choose(k)}>
                <Heart />
                {FOOD[k].name}
              </Press>
            ))}
          </div>
        </div>
      )}
      <input
        type="search"
        value={query}
        onChange={(e) => search(e.target.value)}
        aria-label="Cari hidangan"
        placeholder="Cari makanan atau minuman"
      />
      <Segments
        options={[[-1, 'Semua'], ...GROUPS.map((t, i) => [i, t]), [5, 'Kegemaran']]}
        label="Jenis hidangan"
        set={set}
        value={group}
      />
      {group === -1 && !query && (
        <>
          <h3>Istimewa hari ini</h3>
          <div className="hq-menu special">{special.map((d) => card(d, GROUPS[d.group]))}</div>
          <h3>Semua hidangan</h3>
        </>
      )}
      <div className="hq-menu">
        {matches.map((d) => card(d, meals.some((m) => m.slot === 'meal:' + d.id) ? 'Dah cuba' : null))}
      </div>
      {!matches.length && (
        <p>
          {group === 5
            ? 'Tekan ikon hati pada makanan yang bos suka. Nanti semuanya ada kat sini.'
            : 'Tak jumpa. Cuba cari nama lain.'}
        </p>
      )}
    </div>
  )
}
