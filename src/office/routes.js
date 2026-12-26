// Navigation runs in logical pixels. Inflate furniture footprints by the actor's feet,
// then cache reachability per floor so a 21-person meeting never blocks the render loop.
import { BLOCKS, STEP, WIDTH, HEIGHT, BOUNDS } from './floors.js'

const cols = Math.ceil(WIDTH / STEP),
  rows = Math.ceil(HEIGHT / STEP)
const cache = new Map()
const point = (i) => [(i % cols) * STEP, Math.floor(i / cols) * STEP]
const cell = (x, y) => Math.round(y / STEP) * cols + Math.round(x / STEP)
export function clear(floor, x, y) {
  const [l, t, r, b] = BOUNDS[floor]
  if (x < l || y < t || x > r || y > b) return false
  return !BLOCKS[floor].some(([x1, y1, x2, y2]) => x >= x1 - 18 && x <= x2 + 18 && y >= y1 - 4 && y <= y2 + 5)
}

function mapFor(floor) {
  if (cache.has(floor)) return cache.get(floor)
  const free = new Uint8Array(rows * cols)
  for (let i = 0; i < free.length; i++) free[i] = Number(clear(floor, ...point(i)))
  const links = Array.from(free, (valid, i) => {
    if (!valid) return []
    const edges = []
    for (const d of [-1, 1, cols, -cols]) if (free[i + d]) edges.push(i + d)
    for (const dx of [-1, 1])
      for (const dy of [-cols, cols]) {
        if (free[i + dx] && free[i + dy] && free[i + dx + dy]) edges.push(i + dx + dy)
      }
    return edges
  })
  const grid = { free, links }
  cache.set(floor, grid)
  return grid
}
function nearest(free, x, y) {
  const i = cell(x, y)
  if (x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT && free[i]) return i
  let best = 0,
    dist = Infinity
  for (let j = 0; j < free.length; j++) {
    if (!free[j]) continue
    const dx = (j % cols) * STEP - x,
      dy = Math.floor(j / cols) * STEP - y
    const d = dx * dx + dy * dy
    if (d < dist) {
      best = j
      dist = d
    }
  }
  return best
}
export function safeFooting(floor, x, y) {
  if (clear(floor, x, y)) return [x, y]
  return point(nearest(mapFor(floor).free, x, y))
}
function ray(floor, a, b) {
  const [x, y] = a,
    dx = b[0] - x,
    dy = b[1] - y,
    steps = Math.ceil(Math.hypot(dx, dy) / 2)
  for (let i = 1; i <= steps; i++) if (!clear(floor, x + (dx * i) / steps, y + (dy * i) / steps)) return false
  return true
}
export function route(floor, from, target) {
  const { free, links } = mapFor(floor)
  const start = nearest(free, ...from),
    end = nearest(free, ...target)
  const goal = clear(floor, ...target) ? target : point(end)
  if (ray(floor, from, goal)) return [goal]
  const prev = new Int32Array(free.length).fill(-1)
  const queue = new Int32Array(free.length)
  queue[0] = start
  prev[start] = start
  let head = 0,
    tail = 1
  while (head < tail && prev[end] === -1) {
    const at = queue[head++]
    for (const next of links[at]) {
      if (prev[next] !== -1) continue
      prev[next] = at
      queue[tail++] = next
    }
  }
  if (prev[end] === -1) return []
  const path = [goal]
  for (let i = end; i !== start; i = prev[i]) path.unshift(point(i))
  const smooth = []
  let origin = from
  for (let i = 0; i < path.length; i++) {
    if (i === path.length - 1 || !ray(floor, origin, path[i + 1])) {
      smooth.push(path[i])
      origin = path[i]
    }
  }
  return smooth
}
