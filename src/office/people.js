// The rig uses joint coordinates in a 280-unit standing pose. Heads have separate
// front and rear drawings. Hands, feet, articulated clothing and props are rendered
// at scene resolution, independently of the wall and furniture artwork.
import { sprite } from './atlas.js'
import { roomScale } from './floors.js'
import { FOOD } from './menu.js'

const skinColors = [
  '#e5a171',
  '#c9e9ff',
  '#cc835f',
  '#d7996d',
  '#cd8863',
  '#efb797',
  '#a65b38',
  '#ecac79',
  '#e3a072',
  '#e29e73',
  '#c57e4c',
  '#a86442',
  '#cd7e4c',
  '#d58857',
  '#e4a375',
  '#ad6a43',
  '#cc8253',
  '#eab187',
  '#e4aa81',
  '#c78158',
  '#e5a47a',
  '#bc764a',
  '#d8996e',
  '#ce8556',
]
const feminine = new Set([2, 3, 5, 7, 9, 11, 13, 16, 18, 20, 22])
const scarves = new Set([2, 3, 9, 13, 16, 22])
// Left and right eye centres in each 512 px tile. The character editor can
// swap faces independently of hair, outfit, office role and animation.
const eyes = [
  [173, 255, 288, 249],
  [137, 302, 262, 311],
  [105, 244, 227, 252],
  [145, 216, 269, 224],
  [119, 236, 242, 231],
  [114, 248, 235, 231],
  [165, 252, 276, 237],
  [109, 252, 225, 253],
  [136, 251, 247, 239],
  [141, 236, 261, 235],
  [129, 238, 240, 219],
  [118, 259, 234, 243],
  [166, 233, 274, 227],
  [131, 235, 245, 239],
  [142, 244, 253, 244],
  [151, 227, 265, 219],
  [117, 217, 234, 218],
  [137, 219, 248, 210],
  [179, 262, 292, 246],
  [134, 236, 252, 226],
  [124, 250, 241, 241],
  [164, 233, 278, 223],
  [112, 236, 228, 225],
  [125, 237, 240, 226],
]
const palettes = new Map()
function color(hex, k) {
  const key = hex + k
  if (!palettes.has(key)) {
    const n = parseInt(hex.slice(1), 16)
    palettes.set(
      key,
      'rgb(' + [n >> 16, (n >> 8) & 255, n & 255].map((x) => Math.min(255, Math.max(0, x + k))).join(',') + ')'
    )
  }
  return palettes.get(key)
}
export function grad(c, x, y, u, v, ...colors) {
  const g = c.createLinearGradient(x, y, u, v)
  colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col))
  return g
}
export function ellipse(c, x, y, w, h, fill, rot = 0) {
  c.beginPath()
  c.ellipse(x, y, w, h, rot, 0, 2 * Math.PI)
  c.fillStyle = fill
  c.fill()
}
export function round(c, x, y, w, h, r, fill) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fillStyle = fill
  c.fill()
}
const shapes = new Map()
function shape(c, d, fill, stroke = null, width = 1) {
  if (!shapes.has(d)) shapes.set(d, new Path2D(d))
  const path = shapes.get(d)
  if (fill) {
    c.fillStyle = fill
    c.fill(path)
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = width
    c.stroke(path)
  }
}
function line(c, x, y, u, v, width, fill) {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(u, v)
  c.strokeStyle = fill
  c.lineWidth = width
  c.lineCap = 'round'
  c.stroke()
}
function expression(c, a, size, t, sleeping) {
  const [x1, y1, x2, y2] = eyes[a.face]
  const period = 3.05 + ((a.id * 17) % 19) / 10
  const blink = (t + a.face * 1.37) % period
  if (!sleeping && (blink > 0.145 || a.robot)) return
  c.save()
  c.translate(0, a.face === 7 ? 5 : 0)
  c.scale(size / 510, size / 510)
  c.translate((x1 + x2) / 2 - 256, (y1 + y2) / 2 - 256)
  c.rotate(Math.atan2(y2 - y1, x2 - x1))
  if (sleeping) {
    // Silk eye shade with a stitched piping and a brass moon.
    line(c, 100, -2, 184, -24, 18, '#28233e')
    line(c, 104, -1, 182, -23, 3, '#b19872')
    const d =
      'M-118 -31 Q-109 -62 -46 -57 Q8 -48 69 -60 Q144 -69 143 0 Q143 58 79 58 Q39 60 13 27 Q-2 10 -21 28 Q-45 59 -78 57 Q-142 54 -118 -31Z'
    shape(c, d, grad(c, -91, -42, 122, 39, '#222344', '#525784', '#24223f', '#12182d'), '#eac484', 6)
    c.save()
    c.scale(0.91, 0.85)
    c.setLineDash([6, 6])
    shape(c, d, null, '#debc8b93', 2)
    c.restore()
    shape(c, 'M83 -29 A28 28 0 1 0 104 9 Q66 13 83 -29Z', '#ffdb93')
    for (const [u, v, r] of [
      [-86, -14, 5],
      [-68, 9, 8],
      [-39, -16, 4],
      [28, -19, 5],
      [102, -15, 4],
    ]) {
      line(c, u - r, v, u + r, v, 3, '#ffecb9')
      line(c, u, v - r * 1.45, u, v + r * 1.45, 3, '#ffe5b7')
    }
  } else {
    const closure = Math.min(1, blink / 0.047, (0.145 - blink) / 0.062)
    const shade = a.skinColor
    for (const s of [-1, 1]) {
      c.save()
      c.translate((s * (x2 - x1)) / 2, 0)
      c.rotate(s === 1 ? -0.11 : 0.18)
      c.scale(s === 1 ? 1 : 0.78, a.fem ? 1.22 : 1)
      c.beginPath()
      c.ellipse(0, -1, 39, 19, 0, 0, Math.PI * 2)
      c.clip()
      const y = -22 + 39 * closure
      c.fillStyle = grad(
        c,
        0,
        -21,
        0,
        20,
        color(shade, -30),
        color(shade, 20),
        color(shade, 37),
        color(shade, -7)
      )
      c.beginPath()
      c.moveTo(-41, -23)
      c.lineTo(41, -23)
      c.lineTo(40, y - 13)
      c.quadraticCurveTo(0, y + 7, -40, y - 8)
      c.closePath()
      c.fill()
      c.beginPath()
      c.moveTo(-39, y - 8)
      c.quadraticCurveTo(0, y + 7, 39, y - 13)
      c.strokeStyle = '#381d1c'
      c.lineWidth = a.fem ? 6 : 4
      c.stroke()
      c.restore()
    }
  }
  c.restore()
}
function tube(c, x, y, x2, y2, w, w2, col) {
  const dx = x2 - x,
    dy = y2 - y,
    len = Math.hypot(dx, dy)
  c.save()
  c.translate(x, y)
  c.rotate(Math.atan2(-dx, dy))
  const sh = grad(c, -w, 0, w, 0, color(col, -45), color(col, 6), color(col, 20), col, color(col, -30))
  c.beginPath()
  c.moveTo(-w, 0)
  c.bezierCurveTo(-w, -1.27 * w, w, -1.27 * w, w, 0)
  c.lineTo(w2, len)
  c.bezierCurveTo(w2, len + 1.23 * w2, -w2, len + 1.23 * w2, -w2, len)
  c.closePath()
  c.fillStyle = sh
  c.fill()
  c.strokeStyle = '#130e242e'
  c.lineWidth = 1.2
  c.stroke()
  line(c, -w * 0.53, 2, -w2 * 0.54, len - 3, 1.1, '#ffeacc2b')
  c.restore()
}
function shoe(c, x, y, left, colorway, back, prayer) {
  c.save()
  c.translate(x, y)
  if (back || prayer) {
    ellipse(c, 0, -3, 10, 5, prayer ? '#ece6d7' : '#252332')
    ellipse(c, 0, -6, 10, 7, prayer ? '#f5f3e5' : '#473e3e')
    line(c, -6, -6, 5, -6, 1.4, prayer ? '#d2cabb' : '#917973')
  } else {
    if (!left) c.scale(-1, 1)
    shape(c, 'M-22 -2 Q-23 -10 -13 -11 L-5 -16 L8 -14 Q12 -8 9 0 Q-6 3 -22 -2Z', '#191724')
    shape(
      c,
      'M-22 -5 Q-22 -11 -12 -12 L-5 -18 L7 -16 L8 -6 Q-8 -1 -22 -5Z',
      grad(c, -15, -16, 0, -2, colorway, '#50444b', '#272337')
    )
    line(c, -15, -10, -10, -11, 1.5, '#d2b9a58c')
    line(c, -6, -12, 2, -14, 2, '#211e24')
    line(c, -7, -9, 2, -11, 1, '#251b25')
    line(c, -19, -3, 5, -3, 1, '#c49e738a')
  }
  c.restore()
}
function leg(c, side, a, hip, step, profile, back, seat, prayer, exercise, time) {
  const swing = step * side
  const bob = Math.max(0, -swing) * 13
  const pants = a.robot ? '#a8c2cd' : a.id === 0 ? '#263646' : a.fem ? '#33354a' : '#293045'
  const knee = seat
    ? profile
      ? -35 + side * 7
      : side * 17
    : side * (profile ? 8 : 14) + swing * (profile ? 19 : 6)
  const bend = seat ? -69 : -56 - bob * 0.7 + Math.abs(step) * 3
  let footX = seat
    ? profile
      ? -28 + side * 10
      : side * 19
    : side * (profile ? 5 : 17) + swing * (profile ? 35 : 9)
  let footY = seat ? -10 : -9 - bob
  if (exercise) {
    footX = side * 12 + 23 * Math.sin(time * 6) * side
    footY = -18 + 14 * Math.cos(time * 6) * side
  }
  tube(c, side * 13, hip + 3, knee, bend, 17, 12, pants)
  tube(c, knee, bend, footX, footY - 5, 12, 9, pants)
  line(c, knee - 4, bend - 3, knee + 4, bend - 4, 1.5, '#fff2cb26')
  shoe(c, footX, footY + 8, profile || side < 0, a.id === 0 ? '#754229' : '#403544', back, prayer)
}
function jacket(c, a, back, profile) {
  c.save()
  if (profile) c.scale(0.85, 1)
  const cl = a.robot ? '#ebedf9' : a.color
  const seam = color(cl, -39)
  const shirt = grad(
    c,
    -33,
    -78,
    36,
    -4,
    color(cl, -12),
    color(cl, 18),
    color(cl, 8),
    color(cl, -20),
    color(cl, -42)
  )
  if (a.fem) {
    shape(c, 'M-23 -38 Q-24 -5 -35 17 Q-11 24 29 19 Q36 16 29 4 L22 -47Z', shirt, seam)
  }
  shape(
    c,
    'M-17 -82 Q-39 -78 -35 -56 L-31 -24 L-33 7 Q-14 17 0 5 Q14 16 32 8 L30 -34 L36 -63 Q34 -80 14 -82 L4 -88Z',
    shirt,
    seam,
    1.2
  )
  if (back) {
    shape(c, 'M-26 -69 Q0 -62 27 -69 M0 -65 L0 0', null, '#11293945', 1.4)
    shape(c, 'M-20 -78 Q0 -73 20 -79 L11 -87 L-12 -87Z', color(cl, -14))
    line(c, -23, -7, 22, -7, 1.4, '#eee4d237')
    c.restore()
    return
  }
  if (a.robot) {
    round(c, -24, -68, 48, 41, 15, '#22314b')
    ellipse(c, 0, -49, 10, 10, '#72fbee')
    ellipse(c, 0, -49, 6, 6, '#247783')
    round(c, -20, -18, 40, 6, 4, '#91aaba')
    c.restore()
    return
  }
  c.translate(profile ? -9 : -2, 0)
  shape(c, 'M-19 -83 L-1 -26 L18 -81 L2 -92Z', grad(c, -14, -75, 19, -65, '#e6d8c9', '#fffdf6', '#e6e6f4'))
  if (!a.fem) {
    const tie = a.id === 0 ? '#ca8633' : a.id % 3 === 0 ? '#8e393e' : '#25436a'
    shape(
      c,
      'M-7 -73 L5 -73 L1 -65 L5 -34 L-1 -25 L-7 -36 L-3 -65Z',
      grad(c, -6, -64, 4, -56, color(tie, -42), color(tie, 21), tie)
    )
    for (let y = -61; y < -38; y += 6) line(c, -4, y, 2, y - 3, 1.2, '#ffe4b77a')
  } else ellipse(c, 0, -56, 3.8, 4, '#d6ad66')
  shape(c, 'M-18 -88 L-1 -75 L-9 -64 L-19 -79 Z M15 -87 L-1 -75 L7 -63 L17 -77Z', '#fffff7', '#e1d9cd')
  shape(
    c,
    'M-14 -85 L-1 -26 L-28 -58 L-20 -63 L-28 -67 L-24 -79Z',
    grad(c, -24, -74, -9, -40, color(cl, 24), color(cl, -24)),
    seam
  )
  shape(
    c,
    'M14 -85 L-1 -26 L25 -59 L19 -64 L24 -69 L23 -78Z',
    grad(c, 9, -68, 21, -35, color(cl, 26), color(cl, -18)),
    seam
  )
  line(c, -1, -26, -1, 5, 1.7, seam)
  for (const y of [-22, -9]) {
    ellipse(c, -3, y, 2.4, 2.6, '#322530')
    ellipse(c, -3.2, y - 0.5, 1.9, 1.6, '#edc979')
  }
  line(c, 12, -42, 27, -43, 2.5, seam)
  shape(c, 'M15 -43 L19 -49 L21 -45 L24 -50 L27 -44Z', '#f0e6d5')
  if (a.id) {
    line(c, 13, -70, 19, -35, 1.9, '#1c3046')
    round(c, 10, -35, 19, 13, 1, '#223d55')
    round(c, 11, -34, 17, 10, 1, '#fff4e0')
    round(c, 12, -33, 5, 7, 1, cl)
    line(c, 19, -31, 26, -31, 1.2, '#724831')
    line(c, 19, -28, 24, -28, 1.2, '#b08655')
  } else {
    ellipse(c, 17, -61, 4.5, 4.5, '#84511f')
    ellipse(c, 16.4, -61.5, 3.1, 3.1, '#fbd47e')
  }
  c.restore()
}
function hand(c, x, y, angle, a, open) {
  const skin = a.skinColor
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  round(c, -9, -9, 18, 10, 3, '#fff9e6')
  if (!a.id) round(c, -10, -6, 20, 6, 2, '#d39e5a')
  ellipse(c, 0, 5, 7.8, 10, grad(c, -8, 0, 7, 0, color(skin, -35), color(skin, 23), skin, color(skin, -14)))
  for (let j = 0; j < 4; j++) {
    const x0 = -5.5 + j * 3.5
    line(
      c,
      x0,
      8,
      x0 * (open ? 1.35 : 1),
      open ? 19 - Math.abs(j - 1) * 1.7 : 11,
      3.4,
      color(skin, j % 2 ? -5 : 2)
    )
  }
  ellipse(c, 7, 5, 3, 6, color(skin, 7), -0.27)
  c.restore()
}
// Points on the illustrated keyboard or mouse. The studio desks are deeper
// than the timber ones, so a fixed screen-space offset misses the keys.
const deskTargets = [
  [317, 412, 364],
  [749, 412, 795],
  [1216, 412, 1263],
  [232, 638, 289],
  [750, 638, 804],
  [1278, 638, 1335],
]
const studioTargets = [
  [299, 415, 346],
  [740, 415, 783],
  [1190, 415, 1250],
  [221, 646, 270],
  [738, 646, 792],
  [1264, 646, 1326],
]
function reachKeys(side, phase, desk) {
  const [keyboard, y, mouse] = desk.target
  const usingMouse = side > 0 && Math.sin(0.66 * phase) > 0.25
  const glide = side > 0 ? Math.max(0, Math.min(1, (Math.sin(0.66 * phase) + 0.01) * 3.8)) : 0
  const shift = keyboard + (side < 0 ? 7 : 32)
  const x = shift + (mouse - shift) * glide + 4 * Math.sin(phase * 2.7)
  const lift = usingMouse ? 0 : 2.7 * Math.abs(Math.sin(phase * 9 + Math.sin(phase * 2)))
  // Transform the contact point back into the leaning torso's coordinates.
  const dx = (x - desk.x) / desk.scale + desk.forward + 12
  const dy = (y - desk.y - lift) / desk.scale - desk.hip - 1
  const wrist = [
    dx * Math.cos(desk.angle) + dy * Math.sin(desk.angle),
    dy * Math.cos(desk.angle) - dx * Math.sin(desk.angle),
  ]
  const sx = side * 19,
    sy = -67
  const u = wrist[0] - sx,
    v = wrist[1] - sy
  const d = Math.max(0.01, Math.hypot(u, v))
  const length = side < 0 ? 82 : 87
  const fraction = Math.min(1, length / d)
  wrist[0] = sx + u * fraction
  wrist[1] = sy + v * fraction
  const bend = 0.68 * Math.sqrt(Math.max(0, (length * 0.5) ** 2 - (d * fraction * 0.5) ** 2))
  // Mirror the bend when the mouse moves back underneath the wrist.
  const elbow = [(sx + wrist[0]) / 2 + (v / d) * bend, (sy + wrist[1]) / 2 + Math.abs(u / d) * bend]
  return { elbow, wrist }
}
function penTip(time) {
  return [
    -18 + ((time * 19) % 31) + 1.9 * Math.sin(time * 17),
    -48 + (Math.floor((time * 19) / 31) % 4) * 4 + Math.sin(time * 16),
  ]
}
function arm(c, s, a, clock, action, opts) {
  const { step, profile, back, talking, seat } = opts
  const phase = clock + (s === 1 ? 0.18 : 0) + a.id * 0.344
  const typing = ['kerja', 'taip', 'fokus'].includes(action)
  const eat = ['makan', 'minum', 'kudap'].includes(action)
  const wave = action === 'lambai' && s === 1
  const speech = (talking || action === 'bincang') && s === 1
  const cl = a.robot ? '#cbdbe5' : a.color
  let elbow = [s * (profile ? 26 : 39), -33]
  let wrist = [s * 38 - step * s * 25, 1 - Math.abs(step) * 3]
  if (seat) wrist = [s * 18, -11]
  if (typing && opts.desk) {
    const pose = reachKeys(s, phase, opts.desk)
    elbow = pose.elbow
    wrist = pose.wrist
  } else if (typing) {
    const key = Math.sin(phase * 9 + Math.sin(clock * 0.7)) * 2.8
    wrist = [s * 14 - 8, -37 + key]
    elbow = [s * 32 - 8, -28]
  } else if (wave) {
    elbow = [60, -71]
    wrist = [67 + Math.sin(clock * 9) * 9, -110]
  } else if (action === 'angkat' && s === 1) {
    elbow = [53, -45]
    wrist = [41, -94]
  } else if (action === 'senam') {
    elbow = [s * 41, -46]
    wrist = [s * 21, -65]
  } else if (action === 'siram' && s === 1) {
    elbow = [45, -40]
    wrist = [66, -37]
  } else if (action === 'kucing') {
    wrist = [s * 12, 7 + Math.cos(phase * 4) * 6]
  } else if (action === 'baca') {
    elbow = [s * 36, -31]
    wrist = [s * 24, -42]
  } else if (action === 'catat') {
    const [x, y] = penTip(clock)
    elbow = [s * 36, -28]
    wrist = s < 0 ? [-26, -33] : [x + 13, y - 8]
  } else if (eat) {
    const lift = (Math.cos(clock * 3) + 1) * 0.5
    if (s === 1) {
      elbow = [38, -45]
      wrist = [-5, -62 - 41 * lift]
    } else {
      elbow = [-35, -30]
      wrist = [-24, -36]
    }
  } else if (action === 'tidur') {
    elbow = [s * 32, -29]
    wrist = [s * 7, -18 + Math.sin(clock * 1.7)]
  } else if (action === 'wuduk' || action === 'solat') {
    wrist = [s * 11, -42 - 15 * Math.sin(clock * 2)]
  } else if (speech) {
    elbow = [42, -32]
    wrist = [60, -54 + Math.sin(clock * 6) * 8]
  }
  if (back && !wave && seat) {
    wrist = [s * 26, -37]
    elbow = [s * 38, -39]
  }
  const shoulder = s * (profile ? 19 : 29)
  tube(c, shoulder, -67, ...elbow, 12, 10, cl)
  tube(c, ...elbow, ...wrist, 10.5, 9, cl)
  const angle = typing && profile ? 1.53 : Math.atan2(elbow[0] - wrist[0], wrist[1] - elbow[1])
  hand(c, ...wrist, angle, a, wave || speech || !!opts.desk)
}
function things(c, a, time, action, meal, cache) {
  if (action === 'baca') {
    shape(c, 'M-30 -55 L-3 -51 L25 -57 L21 -25 L0 -21 L-26 -26 Z', '#7a4131', '#d59c6a', 2)
    line(c, -3, -50, 0, -23, 3, '#e8b76b')
    line(c, 2, -45, 20, -48, 1, '#e9c27e')
    line(c, 6, -41, 16, -43, 1, '#e9c27e')
  } else if (action === 'catat') {
    round(c, -29, -58, 51, 37, 4, '#835238')
    round(c, -27, -56, 47, 33, 2, '#fff0c9')
    for (let i = 0; i < 4; i++) {
      line(c, -24, -56 + i * 9, -24, -53 + i * 9, 2.5, '#936534')
      line(c, -18, -47 + i * 4, 15, -47 + i * 4, 0.9, '#cbb799')
    }
    const [x, y] = penTip(time)
    const row = Math.floor((time * 19) / 31) % 4
    for (let i = 0; i <= row; i++) line(c, -18, -48 + i * 4, i === row ? x : 13, -48 + i * 4, 1.3, '#283c63')
    line(c, x, y, x + 18, y - 22, 3.4, '#223040')
    line(c, x, y, x + 3, y - 4, 2, '#efb751')
    line(c, x + 16, y - 20, x + 19, y - 23, 3, '#ffcd82')
    ellipse(c, x + 9, y - 10, 7, 6, a.skinColor)
  } else if (action === 'angkat') {
    round(c, 35, -116, 14, 36, 4, '#141925')
    round(c, 37, -113, 10, 25, 3, '#39435a')
  } else if (action === 'minum' || action === 'makan' || action === 'kudap') {
    const up = (Math.cos(time * 3) + 1) * 0.5
    if (action === 'minum') {
      sprite(c, cache, 'food', meal || a.drink, -14, -72 - 37 * up, 44)
    } else {
      if (!a.dining) sprite(c, cache, 'food', meal || a.food, -8, -45, 59)
      line(c, 9, -54 - 45 * up, -10, -64 - 44 * up, 3, '#d7c2c4')
      ellipse(c, -12, -64 - 44 * up, 6, 3, '#e8e4ca')
      ellipse(c, -13, -67 - 44 * up, 5, 3, FOOD[meal || a.food]?.tint || '#d98440')
    }
  } else if (action === 'siram') {
    c.save()
    c.translate(66, -30)
    c.rotate(0.36)
    round(c, -12, -4, 28, 25, 5, '#bb692d')
    round(c, -10, -2, 23, 21, 3, grad(c, -10, 0, 13, 0, '#84472c', '#e8b166', '#bc7037'))
    line(c, 12, 13, 32, -2, 6, '#b3733e')
    for (let j = 0; j < 7; j++) ellipse(c, 37 + j, ((time * 65 + j * 11) % 58) - 3, 1.5, 2.6, '#a5e9fe')
    c.restore()
  }
}
function prostrate(c, a, cache, low) {
  ellipse(c, 0, -9, 46, 15, '#24162536')
  for (const s of [-1, 1]) {
    tube(c, s * 16, -52, s * 16, -11, 17, 14, '#363448')
    ellipse(c, s * 17, -8, 12, 7, '#f1e3cc')
  }
  if (low) {
    for (const s of [-1, 1]) {
      tube(c, s * 27, -65, s * 42, -76, 13, 9, a.color)
      hand(c, s * 41, -78, Math.PI, a, false)
    }
    sprite(c, cache, 'back', a.face, 0, -80, 83)
    ellipse(
      c,
      0,
      -49,
      35,
      34,
      grad(c, -35, -46, 34, -46, color(a.color, -14), color(a.color, 35), color(a.color, -38))
    )
    ellipse(c, 0, -27, 34, 13, '#15162655')
  } else {
    c.save()
    c.translate(0, -34)
    jacket(c, a, true, false)
    for (const s of [-1, 1]) tube(c, s * 30, -67, s * 30, -10, 12, 10, a.color)
    sprite(c, cache, 'back', a.face, 0, -119, 102)
    c.restore()
  }
}
export function heightOf(v) {
  const size = roomScale(v.floor, v.y)
  return size * (v.seat ? 0.81 : v.action === 'kucing' ? 0.7 : 1)
}
export function drawActor(c, cache, p, v, t, talking = false) {
  const { x, y, dir, meal, seat } = v
  // A desk shift mixes small tasks. Use different offsets so a whole row
  // never stops typing for a phone call at once.
  const task = Math.floor((t + v.id * 13) / 9) % 10
  const action = v.action === 'kerja' && seat && v.id ? ['baca', 'angkat', 'catat'][task] || v.action : v.action
  const time = t + v.id * 0.315
  const a = {
    ...p,
    skinColor: skinColors[p.face],
    robot: p.face === 1,
    fem: feminine.has(p.face),
    dining: v.floor === 5 && seat,
  }
  const profile = dir === 'left' || dir === 'right'
  const walk = action === 'jalan',
    step = walk ? Math.sin(time * 11) : 0
  const prayer = action === 'solat',
    back = dir === 'up' || prayer
  const phase = (t - v.start) % 20
  const bow = prayer && phase >= 3.5 && phase < 6
  const low = prayer && ((phase >= 8 && phase < 12) || (phase >= 14 && phase < 18))
  const kneel = (prayer && phase >= 7.8) || action === 'kucing'
  const exercise = action === 'senam'
  const scale = roomScale(v.floor, y) / 280
  c.save()
  c.translate(x, y)
  c.scale(dir === 'right' ? -scale : scale, scale)
  if (!seat) {
    const g = c.createRadialGradient(0, 0, 2, 0, 0, 84)
    g.addColorStop(0, '#28192766')
    g.addColorStop(1, '#25121b00')
    c.save()
    c.scale(1, 0.32)
    ellipse(c, 0, 0, 84, 84, g)
    c.restore()
    ellipse(c, 0, -3, 36, 7, '#311b2c26')
  }
  if (prayer && kneel) {
    prostrate(c, a, cache, low)
    c.restore()
    return
  }
  const bob = walk ? 5 * Math.abs(step) : Math.sin(time * 2.1) * 1.2
  const hip = (seat ? -69 : kneel ? -46 : -108) - bob
  const opts = { step, profile, back, talking, seat }
  for (const i of [-1, 1]) leg(c, i, a, hip, step, profile, back, seat, prayer, exercise, time)
  c.translate(walk ? step * 1.7 : 0, hip)
  if (
    profile &&
    seat &&
    v.floor >= 2 &&
    v.floor <= 4 &&
    a.id >= 3 &&
    ['kerja', 'taip', 'fokus'].includes(action)
  ) {
    const target = (v.floor === 4 ? studioTargets : deskTargets)[a.seat]
    const angle = -0.14 + 0.013 * Math.cos(time * 1.42)
    const forward = Math.max(9, Math.min(22, (x - target[0]) / scale - 103))
    opts.desk = { x, y, target, hip, scale, angle, forward }
    c.translate(-forward, 0)
    c.rotate(angle)
  }
  if (action === 'tidur') c.rotate(0.12 + Math.cos(time * 1.5) * 0.015)
  if (action === 'senam') c.rotate(-0.18 + 0.08 * Math.sin(time * 6))
  if (bow) c.scale(1, 0.65)
  arm(c, -1, a, time, action, opts)
  if (back) arm(c, 1, a, time, action, opts)
  jacket(c, a, back, profile)
  if (!a.robot) tube(c, 0, -78, 0, -93, 10, 13, a.skinColor)
  if (scarves.has(p.face)) {
    const trim = [
      '',
      '',
      '#b65f5f',
      '#215756',
      '',
      '',
      '',
      '',
      '',
      '#3e528e',
      '',
      '',
      '',
      '#cf7c18',
      '',
      '',
      '#69246f',
      '',
      '',
      '',
      '',
      '',
      '#f3ddba',
    ][p.face]
    shape(
      c,
      'M-29 -78 Q-21 -94 -15 -98 L22 -92 Q28 -75 34 -67 Q25 -55 4 -52 Q-10 -55 -29 -78',
      grad(c, -25, -85, 25, -60, color(trim, -44), color(trim, 10), color(trim, -20))
    )
  }
  if (!back) arm(c, 1, a, time, action, opts)
  c.save()
  c.translate(
    profile ? -5 : 0,
    -122 + (talking ? Math.sin(time * 9) * 2.1 : Math.cos(time * 2.15) * 1.3) + (action === 'tidur' ? 9 : 0)
  )
  c.rotate(
    (walk ? step * 0.042 : 0) +
      (action === 'tidur' ? 0.23 : action === 'baca' ? -0.12 : Math.sin(time * 1.52) * 0.021)
  )
  const size = a.robot ? 103 : scarves.has(p.face) ? 106 : 105
  if (!sprite(c, cache, back ? 'back' : 'cast', a.face, 0, a.face === 7 ? 5 : 0, size)) {
    ellipse(c, 0, 0, 36, 43, '#524052')
    ellipse(c, 0, 2, 34, 39, a.color)
    c.fillStyle = '#fff'
    c.font = 'bold 38px system-ui'
    c.textAlign = 'center'
    c.fillText(a.name[0], 0, 12)
  } else if (!back) expression(c, a, size, time, action === 'tidur')
  c.restore()
  if (!back) things(c, a, time, action, meal, cache)
  if (action === 'tidur') {
    c.save()
    if (dir === 'right') c.scale(-1, 1)
    c.textAlign = 'center'
    for (let i = 0; i < 3; i++) {
      const h = (time * 0.43 + i / 3) % 1
      c.globalAlpha = Math.sin(Math.PI * h)
      c.fillStyle = '#fffbe0'
      c.strokeStyle = '#151930bd'
      c.lineWidth = 3
      c.font = 'bold ' + (15 + 15 * h) + 'px system-ui'
      const zx = 61 + 23 * h + Math.sin(h * 10) * 5,
        zy = -122 - h * 70
      c.strokeText('z', zx, zy)
      c.fillText('z', zx, zy)
    }
    c.restore()
  }
  c.restore()
}
export function drawCat(c, cache, cat, t) {
  const img = cache.get('/cast/oyen.webp')
  if (!img) return
  const age = t - cat.petted,
    phase = Math.cos(t * 0.38)
  const dir = phase > 0 ? -1 : 1
  const motion =
    age < 12
      ? [5, 4, 8, 8, 8, 4, 3, 6, 6, 6, 6, 7][Math.max(0, Math.floor(age))]
      : Math.abs(phase) < 0.45
        ? Math.abs(phase) < 0.08
          ? 4
          : 3
        : [0, 1, 2, 1][Math.floor(t * 6) % 4]
  c.save()
  c.translate(cat.x, cat.y)
  c.scale(dir, 1)
  ellipse(c, 0, -3, 52, 11, '#32192540')
  const w = img.naturalWidth / 3,
    h = img.naturalHeight / 3
  c.drawImage(
    img,
    (motion % 3) * w + 1,
    Math.floor(motion / 3) * h + 1,
    w - 2,
    h - 2,
    -67,
    motion < 3 ? -118 : -125,
    134,
    134
  )
  if (age < 5) {
    c.translate(-9, -133 - Math.sin(2.6 * t) * 6)
    shape(c, 'M0 11 C-32 -9 -8 -20 0 -8 C10 -21 32 -6 0 11Z', '#ff656f', '#fff1cf', 1.8)
  }
  c.restore()
}
