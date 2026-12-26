// A plan is a frozen recipe, never a stock adjustment. Follow-ups always
// measure the original combination, even after the owner edits the catalogue.
const bounded = (x, min = 1) => Number.isSafeInteger(x) && x >= min && x <= 1_000_000
const idOk = (x) => typeof x === 'string' && x.length > 0 && x.length <= 80
export function validPlan(plan) {
  return (
    !!plan &&
    ['MR', 'RAR'].includes(plan.game) &&
    typeof plan.name === 'string' &&
    !!plan.name.trim() &&
    plan.name.length <= 120 &&
    bounded(plan.held, 0) &&
    bounded(plan.target) &&
    Array.isArray(plan.parts) &&
    plan.parts.length >= 1 &&
    plan.parts.length <= 4 &&
    plan.parts.every((line) => line && idOk(line.id) && bounded(line.per)) &&
    new Set(plan.parts.map((p) => p.id)).size === plan.parts.length
  )
}

export function setPlans(families = [], items = []) {
  const mr = new Set(items.filter((i) => i.game === 'MR').map((i) => i.id))
  if (!Array.isArray(families)) return []
  return families
    .flatMap((f) => {
      if (!f?.active || !mr.has(f.table_item_id) || !mr.has(f.chair_item_id) || typeof f.name !== 'string')
        return []
      const plan = {
        game: 'MR',
        name: f.name.slice(0, 120),
        held: 0,
        target: 1,
        parts: [
          { id: f.table_item_id, per: 1 },
          { id: f.chair_item_id, per: Number(f.chairs_per_set) },
        ],
      }
      return validPlan(plan) ? [plan] : []
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}

export function calculatePacks(plan, items) {
  if (!validPlan(plan)) return null
  const inventory = new Map(items.filter((i) => i.game === plan.game).map((i) => [i.id, i]))
  const parts = []
  for (const { id, per } of plan.parts) {
    const item = inventory.get(id)
    if (!item || !Number.isFinite(item.stock) || item.stock < 0) return null
    const need = (plan.target + plan.held) * per
    parts.push({
      id,
      per,
      stock: item.stock,
      name: item.name,
      capacity: Math.floor(item.stock / per),
      need,
      missing: Math.ceil(Math.max(0, need - item.stock)),
    })
  }
  const limit = parts.reduce((a, b) => (a.capacity <= b.capacity ? a : b))
  const capacity = limit.capacity
  for (const line of parts) line.left = line.stock - capacity * line.per
  return {
    capacity,
    parts,
    limit,
    free: Math.max(0, capacity - plan.held),
    over: Math.max(0, plan.held - capacity),
    ready: capacity >= plan.target + plan.held,
  }
}

const fmt = (x) => x.toLocaleString('en-US', { maximumFractionDigits: 3 })
const list = (parts) => parts.map((p) => fmt(p.missing) + ' × ' + p.name.slice(0, 90)).join(', ')
export function packBrief(brief, plan) {
  if (!plan) return brief
  const result = calculatePacks(plan, brief.items)
  if (!result || brief.filter !== plan.game) return null
  const { capacity, parts, limit, free, ready } = result
  const missing = parts.filter((p) => p.missing)
  const recipe = parts.map((p) => fmt(p.per) + ' × ' + p.name.slice(0, 90)).join(', ')
  const proposal = {
    key: 'packs',
    topic: 'stok',
    game: plan.game,
    lead: plan.game === 'MR' ? 9 : 10,
    item: limit.id,
    plan,
    title: plan.game + ' · ' + plan.name,
    baseline: capacity,
    unit: 'pakej',
    evidence: `Satu pakej perlukan ${recipe}. Stok sekarang cukup untuk ${fmt(capacity)} pakej. Lepas asingkan ${fmt(plan.held)} yang dah ditempah, ada ${fmt(free)} lagi untuk dijual.`,
    action: ready
      ? `Stok cukup untuk ${fmt(plan.target)} pakej baru. Semak dulu kalau ada iklan lain guna stok yang sama. Pastikan kuantiti di semua kedai tak melebihi baki.`
      : `Untuk tunaikan tempahan dan sediakan ${fmt(plan.target)} pakej baru, kita masih perlukan ${list(missing)}. Semak baki sebenar dan tanya bila stok boleh sampai sebelum tambah iklan.`,
    check:
      'Bila kita semak nanti, kita kira semula semua pakej yang boleh dibuat dengan stok masa tu. Tempahan lama tak ditolak secara automatik.',
  }
  return { ...brief, highlights: { ...brief.highlights, stok: proposal } }
}

export function packDiscussion(f) {
  return {
    f,
    partner: 12,
    metric: 'pakej lengkap',
    empty: false,
    ask: 'Kalau semua kedai dapat pesanan serentak, cukup tak stok kita?',
    check: 'Pastikan semua barang cukup',
    tasks: [
      'Semak bilangan setiap barang dalam satu pakej.',
      'Asingkan tempahan yang masih termasuk dalam baki stok.',
      'Semak barang yang kurang. Catat bila stok baru dijangka sampai.',
    ],
    option: 'Semak semua iklan sekali',
    alternative:
      'Senaraikan iklan yang guna stok sama. Kira berapa unit diperlukan kalau semua iklan terjual hari ni. Bandingkan dengan baki selepas asingkan tempahan.',
    other: [
      'Catat jumlah yang ditawarkan di setiap kedai.',
      'Campurkan kuantiti barang yang sama, termasuk jualan satu-satu.',
      'Bandingkan dengan baki stok. Catat iklan mana yang perlu disemak.',
    ],
    caveat:
      'Kita guna kandungan pakej yang dipilih hari ni. Bilangan pakej yang boleh dibuat ikut stok, jadi angka ni tak semestinya sama dengan jumlah pakej terjual.',
  }
}

export function packExample(plan, items, n) {
  const current = calculatePacks(plan, items)
  if (!current || !bounded(n) || current.capacity + n > 1_000_000) return null
  const next = calculatePacks({ ...plan, held: 0, target: current.capacity + n }, items)
  return {
    label: 'Kalau nak tambah lagi',
    unit: 'pakej',
    options: [1, 2, 5, 10],
    value: list(next.parts.filter((p) => p.missing)),
    caption: `Ini barang tambahan untuk naik daripada ${fmt(current.capacity)} kepada ${fmt(current.capacity + n)} pakej lengkap. Baki lepas buat pakej dah diambil kira.`,
  }
}
