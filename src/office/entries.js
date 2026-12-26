import { CATALOG, pageCount } from './library.js'
import { FOOD } from './menu.js'
import { SUBJECTS } from './briefing.js'
import { TEAM } from './team.js'
import { validPlan } from './packs.js'

// Data from a second device or a previous edition can predate the current UI.
// Ignore a single invalid slot without dropping the rest of the person's file.
const int = (v, max = 10_000_000, min = 0) => Number.isInteger(v) && v >= min && v <= max
const time = (x) => Number.isFinite(x) && x > 0 && x < 8.64e15
const str = (v, n = 2048) => typeof v === 'string' && v.length <= n
const bag = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
const unique = (arr, n) =>
  Array.isArray(arr) && arr.length <= n && new Set(arr).size === arr.length && arr.every((i) => int(i, n - 1))
const slug = (id) => CATALOG.some((b) => b.slug === id)
const slugPart = (id, n) => {
  const [s, p, ...rest] = id.split('_')
  return !rest.length && slug(s) && /^\d+$/.test(p) && int(+p, n - 1)
}
const textFields = (value, keys) => keys.every((k) => str(value[k]))
const topics = SUBJECTS.map((s) => s[0])
const metrics = [
  'channel',
  'stock',
  'units',
  'average',
  'fee',
  'available',
  'orders',
  'lines',
  'audit',
  'expenses',
  'packs',
]
const request = (v) =>
  int(v.assigned, TEAM.length - 1, 1) &&
  [7, 28].includes(v.days) &&
  ['all', 'MR', 'RAR'].includes(v.filter) &&
  time(v.at) &&
  time(v.due) &&
  topics.includes(v.topic) &&
  str(v.title)
function mission(v) {
  const target = v.destination
  if (v.key === 'packs' ? !validPlan(v.plan) || v.topic !== 'stok' || v.plan.game !== v.filter : v.plan != null)
    return false
  return (
    request(v) &&
    int(v.lead, TEAM.length - 1, 1) &&
    time(v.start) &&
    v.due > v.start &&
    metrics.includes(v.key) &&
    Number.isFinite(v.baseline) &&
    textFields(v, ['action', 'evidence', 'method', 'check', 'caveat', 'unit', 'span', 'oldSpan']) &&
    ['note', 'review', 'scenario', 'assigneeName', 'channel', 'lane'].every((k) => v[k] == null || str(v[k])) &&
    Array.isArray(v.tasks) &&
    v.tasks.length > 0 &&
    v.tasks.length <= 12 &&
    v.tasks.every((x) => str(x)) &&
    unique(v.checked, v.tasks.length) &&
    (!v.outcome ||
      (bag(v.outcome) &&
        time(v.outcome.at) &&
        textFields(v.outcome, ['baseline', 'actual', 'change', 'span']))) &&
    bag(target) &&
    ['history', 'dashboard', 'inventory', 'expenses'].includes(target.page) &&
    ['mr', 'rar', 'all'].includes(target.workspace) &&
    str(target.query)
  )
}
export function validEntry(slot, v) {
  if (!bag(v) || !/^[a-z][a-z0-9_-]{0,20}:[a-zA-Z0-9_-]{1,64}$/.test(slot)) return false
  const [type, id] = slot.split(':')
  const staff = /^\d+$/.test(id) && int(+id, TEAM.length - 1)
  switch (type) {
    case 'reading':
      return slug(id) && int(v.page, pageCount - 1) && unique(v.marks, pageCount) && time(v.at)
    case 'exercise':
      return (
        slugPart(id, 6) &&
        (!v.checked || unique(v.checked, 3)) &&
        (v.text == null || str(v.text, 1500)) &&
        time(v.at)
      )
    case 'margin':
      return slugPart(id, pageCount) && str(v.text, 1500) && time(v.at)
    case 'note':
      return v.deleted === true || (str(v.text, 1200) && time(v.at))
    case 'avatar':
      return staff && str(v.name, 16) && int(v.face, 23) && /^#[a-f0-9]{6}$/i.test(v.color)
    case 'friend':
      return staff && +id > 0 && int(v.n, 999)
    case 'stamp':
      return int(v.n)
    case 'best':
      return /^memory(4|6|10)$/.test(id) && int(v.n)
    case 'meal':
      return Object.hasOwn(FOOD, id) && int(v.n)
    case 'favourite':
      return Object.hasOwn(FOOD, id) && time(v.at)
    case 'request':
      return request(v) && Number(id) === v.assigned
    case 'mission':
      return mission(v)
    case 'garden':
      return (
        id === 'pot' &&
        (v.deleted === true ||
          (['pandan', 'limau', 'cili'].includes(v.herb) &&
            int(v.day, 9999, 1) &&
            int(v.stage, 3, 1) &&
            time(v.wait)))
      )
    case 'day':
      return id === 'shift' && int(v.minute, 1200, 455) && int(v.floor, 10, 1) && int(v.day, 9999, 1)
    default:
      return false
  }
}
export function validEntries(entries) {
  return !bag(entries) ? {} : Object.fromEntries(Object.entries(entries).filter(([k, v]) => validEntry(k, v)))
}
export const validBrief = (b) =>
  bag(b) &&
  bag(b.entries) &&
  Array.isArray(b.businessExpenses) &&
  [b, b.mr].every(
    (s) =>
      bag(s) &&
      ['items', 'sales', 'saleItems'].every((k) => Array.isArray(s[k]) && s[k].every(bag)) &&
      s.items.every((i) => typeof i.name === 'string')
  )
