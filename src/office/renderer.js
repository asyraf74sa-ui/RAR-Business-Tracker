import { textureCache, sprite } from './atlas.js'
import { PLACES, WIDTH as W, HEIGHT as H, MASKS, WINDOWS, NIGHT_AT, nightScene, roomArt } from './floors.js'
import { actualTime, deskReport, displayUnits } from './briefing.js'
import { drawActor, drawCat, heightOf, grad, ellipse, round } from './people.js'
const byDepth = (a, b) => a.z - b.z
const mint = '#79f4d1',
  gold = '#ffdca3',
  white = '#fff9ee'
const tau = Math.PI * 2
function text(c, label, x, y, size, col = white, align = 'center', max = 450, weight = 650) {
  c.font = `${weight} ${size}px "Inter Variable",system-ui,sans-serif`
  c.fillStyle = col
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillText(label, x, y, max)
}
function line(c, x, y, x2, y2, col, w = 2) {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x2, y2)
  c.strokeStyle = col
  c.lineWidth = w
  c.lineCap = 'round'
  c.stroke()
}
function ring(c, x, y, rx, ry, color, w = 1) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, tau)
  c.strokeStyle = color
  c.lineWidth = w
  c.stroke()
}
function glow(c, x, y, r, col) {
  const g = c.createRadialGradient(x, y, 1, x, y, r)
  g.addColorStop(0, col)
  g.addColorStop(1, 'rgba(255,188,98,0)')
  ellipse(c, x, y, r, r, g)
}
function bars(c, x, y, w, h, data, color) {
  const max = Math.max(1, ...data),
    k = w / data.length
  data.forEach((v, i) => {
    const height = Math.max(2, (v * h) / max)
    round(
      c,
      x + k * i,
      y - height,
      k * 0.73,
      height,
      k * 0.22,
      height > 2 ? (i === data.length - 1 ? gold : color) : '#63849777'
    )
  })
}
function display(c, o, v, world) {
  const [x, y, u, b] = o.display
  const w = u - x,
    h = b - y,
    desk = o.kind === 'desk'
  const { clock, brief, hide, fresh } = v
  const color = !fresh ? '#fbc16a' : o.floor === 4 ? '#c8a2ff' : mint
  c.save()
  c.translate(x, y)
  if (o.slant) c.transform(1, o.slant, 0, 1, 0, 0)
  c.scale(w / 256, h / 138)
  round(c, 0, 0, 256, 138, 4, grad(c, 0, 0, 256, 138, '#111c33', '#132e43', '#0c1322'))
  const front = o.person != null ? v.reports[o.person] : null
  if (desk) {
    text(c, clock, 128, 28, 33, gold, 'center', 217)
    if (!hide) {
      text(c, displayUnits(front.count), 60, 81, 46, white, 'center', 89)
      bars(c, 123, 97, 121, 47, front.trend, color)
      text(c, front.title, 128, 119, 17, color, 'center', 234)
    } else text(c, 'Sulit', 128, 89, 32)
  } else {
    const floor = o.floor,
      meet = floor === 7
    const filtered = [2, 3].includes(floor) ? brief.games[floor - 2] : null
    const title = meet
      ? v.topic
        ? 'Sesi · ' + (brief.filter === 'all' ? 'MR/RAR' : brief.filter)
        : 'Mesyuarat'
      : floor === 9
        ? 'Kelab Santai'
        : filtered?.game || 'MR / RAR'
    text(c, title, 15, 19, 16, white, 'left', 122)
    text(c, clock, 242, 19, 17, color, 'right')
    line(c, 15, 36, 240, 36, '#a7e1fa38', 1)
    if (floor === 9) {
      for (let j = 0; j < 29; j++) {
        const band = Math.floor(Math.pow(155, j / 28)) - 1
        const height = 4 + (v.bands ? (v.gentle ? 12 : ((v.bands[band] || 0) / 255) * 47) : 0)
        round(c, 14 + j * 8, 100 - height, 4, height, 2, [mint, gold, '#80aeff', '#ed91ad'][Math.floor(j / 8)])
      }
      text(c, v.bands ? v.trackName : 'Masa rehat', 128, 119, 14, gold, 'center', 235)
    } else if (hide) text(c, 'Angka disembunyikan', 128, 86, 16)
    else {
      text(c, displayUnits(filtered?.count ?? brief.current.length), 55, 72, 36, white, 'center', 83)
      bars(c, 106, 91, 135, 40, filtered?.daily || brief.daily, color)
      text(
        c,
        meet
          ? `${v.occupied} / 21 hadir    ·    Jualan ${brief.days} hari`
          : `Jualan  ·  ${brief.days} hari penuh`,
        128,
        116,
        14,
        gold,
        'center',
        236
      )
    }
  }
  c.restore()
  if (o.second)
    display(c, { ...o, display: o.second, second: null }, { ...v, reports: { 0: v.reports[11] } }, world)
}
function hands(c, o, v) {
  const [x, y, r] = o.clock
  const [h, m, s] = v.clock.split(':').map(Number)
  const dark = o.floor === 8
  const ink = dark ? gold : '#542a13'
  c.save()
  c.translate(x, y)
  if (dark) c.scale(0.91, 1.34)
  ellipse(c, 0, 0, r, r, grad(c, 0, -r, 0, r, ...(dark ? ['#48271f', '#2c2322'] : ['#fff4de', '#e5b983'])))
  for (let j = 0; j < 12; j++) {
    const p = (j * tau) / 12
    line(
      c,
      Math.cos(p) * r * 0.77,
      Math.sin(p) * r * 0.77,
      Math.cos(p) * r * 0.9,
      Math.sin(p) * r * 0.9,
      ink,
      2
    )
  }
  for (const [value, len, col, width] of [
    [(h + m / 60) / 12, 0.55, ink, 3],
    [m / 60, 0.72, ink, 2],
    [s / 60, 0.79, '#d86c3e', 1.2],
  ]) {
    const a = value * tau
    line(c, 0, 0, Math.sin(a) * r * len, -Math.cos(a) * r * len, col, width)
  }
  ellipse(c, 0, 0, 2.5, 2.5, ink)
  c.restore()
}
function water(c, o, t) {
  if (o.kind === 'tank') {
    const [x, y, u, v] = o.rect
    const w = u - x,
      h = v - y
    for (let j = 0; j < 13; j++) {
      const s = (t * 0.21 + j * 0.7) % 1
      ring(
        c,
        x + 20 + ((j * 39) % (w - 48)) + Math.sin(t * 3 + j) * 5,
        v - 30 - s * (h - 68),
        2 + (j % 3),
        2 + (j % 3),
        '#deffff94'
      )
    }
    for (let j = 0; j < 3; j++) {
      const a = t * (0.6 + j * 0.11) + j
      c.save()
      c.translate(x + w * 0.5 + Math.sin(a) * w * 0.31, y + h * (0.27 + j * 0.18) + Math.cos(a * 2 + j) * 6)
      if (Math.cos(a) < 0) c.scale(-1, 1)
      const shade = [gold, '#ff9070', '#63cffb'][j]
      ellipse(c, 0, 0, 8, 3.2, shade)
      ellipse(c, -8, 0, 2.3, 4, shade, Math.sin(t * 9) * 0.36)
      ellipse(c, 4, -1, 1, 1, '#252332')
      c.restore()
    }
  } else {
    const [x, y, w, h] =
      o.floor === 1 ? [1423, 633, 183, 67] : o.floor === 10 ? [903, 437, 190, 43] : [1614, 650, 31, 24]
    for (let j = 0; j < 10; j++) {
      const u = (j * 0.8 + t * 0.59) % 1
      const xx = x + Math.sin(j * 16) * w * 0.8,
        yy = y + Math.cos(j * 14) * h * 0.76
      ring(c, xx, yy, 3 + u * 22, 1 + u * 6, `rgba(255,246,205,${(1 - u) * 0.55})`, 1.7)
    }
    if (o.floor !== 8) {
      const xx = o.floor === 1 ? 1510 : 918,
        yy = o.floor === 1 ? 631 : 393
      for (let j = 0; j < 27; j++) {
        const k = (t * 1.85 + j * 0.077) % 1
        const px = xx + Math.sin(j * 111) * 24,
          py = yy - 35 + k * k * 39
        line(c, px, py, px - 2, py + 6, '#e1faff83', 1.3)
      }
    }
  }
}
function ambience(c, world, v) {
  const f = world.floor,
    t = world.time
  const rainy = world.sky === 'hujan'
  const evening =
    (!v.lighting || v.lighting === 'auto') && !v.dark ? Math.max(0, 1 - Math.abs(world.minute - 1095) / 68) : 0
  // No rectangular tint over the glass. The entire night illustration changes,
  // including the reflections and objects in front of the windows.
  c.save()
  if (evening) {
    c.fillStyle = grad(c, 0, 0, 0, H, `rgba(236,118,45,${evening * 0.17})`, `rgba(104,40,69,${evening * 0.12})`)
    c.fillRect(0, 0, W, H)
  }
  if (rainy) {
    c.fillStyle = v.dark ? '#0e20451a' : '#1734601b'
    c.fillRect(0, 0, W, H)
    if (!v.gentle) {
      c.save()
      c.beginPath()
      if (f === 10) c.rect(0, 0, W, H)
      else for (const [x, y, u, z] of WINDOWS[f]) c.rect(x, y, u - x, z - y)
      c.clip()
      for (let j = 0; j < 270; j++) {
        const x = (j * 329 + t * 148) % W,
          y = (j * 471 + t * (430 + (j % 3) * 69)) % (f === 10 ? H : 410)
        line(c, x, y, x - 4, y + 15, '#d2ecff6c', 1.4)
      }
      c.restore()
    }
  }
  if (!world.lights) {
    c.fillStyle = v.dark ? '#080e2f73' : '#1b26465c'
    c.fillRect(0, 0, W, H)
  }
  c.restore()
  if (v.gentle || rainy) return
  const fireflies = v.dark && f === 10
  for (let i = 0; i < (fireflies ? 32 : 43); i++) {
    const x = (i * 183 + t * (4 + (i % 5))) % W,
      y = 83 + ((i * 119) % 636) + Math.sin(i + t) * 24
    const light = 0.52 + 0.47 * Math.cos(t * 1.5 + i)
    if (fireflies) glow(c, x, y, 12, `rgba(247,230,75,${light * 0.49})`)
    ellipse(c, x, y, 1 + (i % 2), 1 + (i % 2), `rgba(255,237,188,${light * (fireflies ? 0.93 : 0.32)})`)
  }
}
function motion(c, world, v, object) {
  const { kind: o, x, y } = object
  const t = world.time
  if (object.display) display(c, object, v, world)
  if (object.clock) hands(c, object, v)
  if (o === 'tank' || o === 'pond') water(c, object, t)
  if (o === 'lamp' && world.lights) glow(c, x, y - object.height * 0.8, 48, '#ffdc7568')
  if (o === 'lift' && t - world.liftAt < 1.55) glow(c, x, y - 100, 111, '#ffea8479')
  if (o === 'vinyl') {
    const px = world.floor === 9 ? 1305 : 1535,
      py = world.floor === 9 ? 268 : 308
    if (v.music) ellipse(c, px + Math.sin(t * 3) * 17, py + Math.cos(t * 3) * 3, 4, 2, gold)
    if (v.music)
      for (let j = 0; j < 3; j++) {
        const k = (t * 0.4 + 0.3 * j) % 1
        c.globalAlpha = 1 - k
        text(c, '♪', px + Math.sin(t * 2 + j) * 17, py - 30 - k * 85, 23, gold)
        c.globalAlpha = 1
      }
  }
  if ((o === 'coffee' || o === 'bar') && !v.gentle) {
    for (let j = 0; j < 10; j++) {
      const u = (t * 0.52 + j * 0.37) % 1
      c.beginPath()
      c.moveTo(x + Math.cos(j) * object.width * 0.2, y - 47 - u * 54)
      c.bezierCurveTo(
        x + Math.cos(j) * object.width * 0.2 + 6,
        y - 66 - u * 54,
        x + Math.cos(j) * object.width * 0.2 - 4,
        y - 73 - u * 54,
        x + Math.cos(j) * object.width * 0.2 + 3,
        y - 85 - u * 54
      )
      c.strokeStyle = `rgba(255,250,234,${(1 - u) * 0.23})`
      c.lineWidth = 2.8
      c.stroke()
    }
  }
}
function marker(c, x, y, col = gold) {
  ring(c, x, y, 15, 15, '#1a242d99', 4)
  ellipse(c, x, y, 14, 14, '#26323ec9')
  line(c, x - 6, y, x + 6, y, col, 2)
  line(c, x, y - 6, x, y + 6, col, 2)
}
function pill(c, txt, x, y, fg, bg, size = 21, maxWidth = 250) {
  c.font = `660 ${size}px "Inter Variable",system-ui,sans-serif`
  const w = Math.min(maxWidth, c.measureText(txt).width + 27)
  const mid = Math.min(W - w / 2 - 9, Math.max(x, w / 2 + 9))
  const h = size + 17
  round(c, mid - w / 2, y + 1 - h / 2, w, h, h / 2, '#0c172b40')
  round(c, mid - w / 2, y - h / 2, w, h, h / 2, bg)
  text(c, txt, mid, y + 1, size, fg, 'center', w - 21)
  return { x: mid, y, w, h }
}
function badge(c, world, v, a) {
  const f = world.floor
  const talk = world.speaking === a.id,
    me = !a.id
  const tag = a.seat && f === 7
  const y = Math.max(22, a.y - heightOf(a) - 14)
  const color = me ? '#ffd78b' : talk ? '#74ebc6' : '#102031e6'
  if (f !== 6 && (talk || me || v.labels || a.bubble)) {
    const max = tag ? 106 : 184
    const xx = tag ? a.x : a.x + (a.dir === 'left' ? -8 : 0)
    const bounds = pill(c, v.team[a.id].name, xx, y, me || talk ? '#132433' : white, color, tag ? 17 : 20, max)
    if (a.bubble && !world.meeting)
      pill(c, a.bubble.text, a.x, Math.max(23, y - 44), '#182333', '#fffaf2', 19, 300)
    if (talk || me) {
      c.beginPath()
      c.moveTo(xx - 7, y + 15)
      c.lineTo(xx, y + 25)
      c.lineTo(xx + 7, y + 15)
      c.fillStyle = color
      c.fill()
    }
    return bounds
  }
}
function movieFrame(f, cache, src) {
  const image = cache.get(src)
  if (!image) return null
  const masks = MASKS[f].map(({ depth, shape }) => {
    const path = new Path2D()
    path.moveTo(shape[0], shape[1])
    for (let i = 2; i < shape.length; i += 2) path.lineTo(shape[i], shape[i + 1])
    path.closePath()
    return { z: depth, path }
  })
  return { masks, src, image }
}
export function renderer(canvas) {
  const c = canvas.getContext('2d', { alpha: false })
  const cache = textureCache(),
    rooms = new Map()
  const tags = []
  let reportSource,
    reports,
    previous,
    transitionAt = -1,
    cover
  function frame(world, source, camera) {
    tags.length = 0
    if (camera) c.setTransform(...camera.transform)
    const { floor: f, time: t } = world
    const src = roomArt(f, world.minute, source.lighting)
    const isNight = nightScene(world.minute, source.lighting)
    let room = rooms.get(src)
    if (!room) {
      room = movieFrame(f, cache, src)
      if (!room) {
        if (previous?.floor === f) room = previous
        else {
          c.fillStyle = '#111b27'
          c.fillRect(0, 0, W, H)
          c.save()
          c.resetTransform()
          const x = canvas.width / 2,
            y = canvas.height / 2
          const size = Math.min(36, Math.max(16, canvas.width / 20))
          if (cache.failed(src)) {
            text(c, 'Gambar belum sampai.', x, y - size * 0.7, size, gold, 'center', x * 1.85)
            text(c, 'Kami tengah cuba lagi…', x, y + size * 0.7, size * 0.8, white, 'center', x * 1.85)
          } else text(c, 'Sekejap ya…', x, y, size, gold, 'center', x * 1.85)
          c.restore()
          return
        }
      } else {
        room.floor = f
        room.dark = isNight
        if (rooms.size >= 3) {
          const [key, old] = rooms.entries().next().value
          cache.release(old.src)
          rooms.delete(key)
        }
        rooms.set(src, room)
      }
    }
    if (previous !== room) {
      transitionAt = previous?.floor === f && !source.gentle ? t : -1
      previous = room
    }
    if (!isNight && world.minute >= NIGHT_AT - 7 && world.minute < NIGHT_AT && source.lighting !== 'day')
      cache.get(roomArt(f, NIGHT_AT))
    if (reportSource !== source.brief) {
      reports = source.team.map((p) => deskReport(p.id, source.brief))
      reportSource = source.brief
    }
    const v = { ...source, dark: room.dark, clock: actualTime(source.now), reports, occupied: world.occupied }
    c.drawImage(room.image, 0, 0, W, H)
    for (const o of PLACES[f]) motion(c, world, v, o)
    if (world.owner.action === 'jalan' && world.owner.path.length) {
      const [x, y] = world.owner.path.at(-1)
      ring(c, x, y, 25, 11, white, 3)
      ellipse(c, x, y, 17, 7, '#ffe09d8a')
    }
    const people = world.actors.filter((a) => a.floor === f)
    const rows = people.map((a) => ({ a, z: a.y }))
    if (f === 5)
      for (const person of people) {
        if (!person.seat || !['makan', 'kudap'].includes(person.action)) continue
        const near = person.y > 700
        const front = person.dir === 'up'
        rows.push({
          dish: person.meal || v.team[person.id].food,
          x: person.x,
          y: front ? (near ? 790 : 511) : near ? 710 : 476,
          size: near ? 69 : 56,
          z: near ? 875 : 606,
        })
      }
    if (world.cat.floor === f) rows.push({ cat: true, z: world.cat.y })
    rows.push(...room.masks)
    for (const item of rows.sort(byDepth)) {
      if (item.a) {
        const a = item.a
        drawActor(c, cache, v.team[a.id], a, t, !!a.bubble || world.speaking === a.id)
      } else if (item.dish) {
        ellipse(c, item.x, item.y + 9, item.size * 0.46, item.size * 0.14, '#2b160e64')
        c.save()
        c.translate(item.x, item.y - 3)
        c.scale(1, 0.66)
        sprite(c, cache, 'food', item.dish, 0, 0, item.size)
        c.restore()
      } else if (item.cat) drawCat(c, cache, world.cat, t)
      else {
        c.save()
        c.clip(item.path)
        c.drawImage(room.image, 0, 0, W, H)
        c.restore()
      }
    }
    // Composite the light once over scenery, furniture cutouts and people.
    // Otherwise foreground masks reveal a bright copy of the daytime room.
    ambience(c, world, v)
    for (const o of PLACES[f]) {
      if (o.display && o.person != null) display(c, o, v, world)
      if (v.hints && o.kind !== 'mat' && o.person == null) marker(c, o.x, o.y - o.height * 0.5)
    }
    if (f === 8) {
      // The same clothbound volume sits in front of the director's chair.
      const next = '/books/' + (v.volume || 'niaga') + '.webp'
      if (cover && cover !== next) cache.release(cover)
      cover = next
      const art = cache.get(cover)
      c.save()
      c.translate(836, 341)
      c.transform(1, 0.03, -0.05, 0.46, 0, 0)
      round(c, -34, -36, 68, 86, 4, '#462710')
      round(c, -32, -34, 64, 80, 4, '#f6d899')
      if (art) c.drawImage(art, -34, -47, 68, 87)
      c.restore()
      if (v.labels && !v.hideLibrary && world.owner.action !== 'baca') {
        const rise = v.gentle ? 0 : Math.sin(t * 2) * 3
        glow(c, 837, 341, 64, '#ffe69936')
        pill(c, 'Buka buku', 836, 389 + rise, '#372913', '#ffe5aa', 19, 150)
      }
    }
    if (transitionAt >= 0 && t - transitionAt < 0.7) {
      c.fillStyle = `rgba(21,24,39,${0.45 * (1 - (t - transitionAt) / 0.7)})`
      c.fillRect(0, 0, W, H)
    }
    for (const a of people) {
      const bounds = badge(c, world, v, a)
      if (bounds) tags.push({ ...bounds, a })
    }
    if (v.hover) {
      const o = v.hover
      const label =
        o.kind === 'person'
          ? v.team[o.person].name
          : o.person != null
            ? `Paparan ${v.team[o.person].name}`
            : o.label
      if (label) pill(c, label, o.x, Math.max(26, o.y - (o.height || 250) - 20), white, '#173947', 23, 314)
    }
  }
  frame.pick = (world, x, y) => {
    // Use the actual typeset badge width, including user-edited names.
    const tag = tags.findLast(
      (b) => b.a.floor === world.floor && Math.abs(x - b.x) <= b.w / 2 + 3 && Math.abs(y - b.y) <= b.h / 2 + 3
    )
    if (!tag) return world.pick(x, y)
    const { a } = tag
    return { kind: 'person', person: a.id, action: 'talk', floor: a.floor, x: a.x, y: a.y }
  }
  return frame
}
