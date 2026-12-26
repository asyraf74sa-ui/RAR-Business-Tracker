import { MENU } from './menu.js'

const positions = new Map(MENU.map((m, i) => [m.id, i]))
export function spriteUrl(group, index) {
  const file = group === 'food' ? 1 + Math.floor(index / 16) : 1 + Math.floor(index / 6)
  return `/cast/${group}${file}.webp`
}
export function spriteStyle(index, group = 'cast') {
  if (group === 'food') index = positions.get(index) ?? 0
  const cols = group === 'food' ? 4 : 3,
    rows = group === 'food' ? 4 : 2
  const n = index % (cols * rows)
  return {
    backgroundImage: `url("${spriteUrl(group, index)}")`,
    backgroundSize: `${cols * 100}% ${rows * 100}%`,
    backgroundPosition: `${((n % cols) * 100) / (cols - 1)}% ${(Math.floor(n / cols) * 100) / (rows - 1)}%`,
  }
}
export function textureCache() {
  const refs = new Map()
  // Retrying from get() keeps timers and network traffic out of hidden rooms.
  const failed = new Map()
  return {
    refs,
    failed: (src) => failed.has(src),
    get(src) {
      let img = refs.get(src)
      if (!img) {
        const failure = failed.get(src)
        if (failure && performance.now() < failure.next) return null
        img = new Image()
        img.decoding = 'async'
        refs.set(src, img)
        img.onerror = () => {
          if (refs.get(src) !== img) return
          refs.delete(src)
          const delay = Math.min(16000, (failure?.delay || 500) * 2)
          failed.set(src, { next: performance.now() + delay, delay })
        }
        img.onload = () => {
          if (refs.get(src) === img) failed.delete(src)
        }
        img.src = src
      }
      return img.naturalWidth > 0 ? img : null
    },
    release(src) {
      refs.delete(src)
      failed.delete(src)
    },
  }
}
export function sprite(c, cache, group, index, x, y, size) {
  if (group === 'food') index = positions.get(index) ?? 0
  const image = cache.get(spriteUrl(group, index))
  if (!image) return false
  const cols = group === 'food' ? 4 : 3,
    rows = group === 'food' ? 4 : 2
  const n = index % (cols * rows)
  const w = image.naturalWidth / cols,
    h = image.naturalHeight / rows
  const x0 = (n % cols) * w,
    y0 = Math.floor(n / cols) * h
  c.drawImage(image, x0 + 1, y0 + 1, w - 2, h - 2, x - size / 2, y - size / 2, size, size)
  return true
}
