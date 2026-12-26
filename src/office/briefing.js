import { malaysiaMonthPeriod, BUSINESS_TIME_ZONE } from '../lib/dashboard-finance.js'
import { isMrVirtualCurrencyItem } from '../lib/mr-inventory.js'
import { calculatePacks, setPlans } from './packs.js'

// Use complete, matched Malaysia calendar days. Never attribute bundle revenue to
// an individual item, count a virtual currency as physical stock, or add unlike money.
const DAY = 86_400_000
const dmy = new Intl.DateTimeFormat('ms-MY', { timeZone: BUSINESS_TIME_ZONE, day: 'numeric', month: 'short' })
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: BUSINESS_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})
export const actualTime = (now) => clock.format(now)
export const num = (x, digits = 1) => Number(x || 0).toLocaleString('en-US', { maximumFractionDigits: digits })
export const money = (v, c) =>
  `${c} ${Number(v).toLocaleString('en-US', { minimumFractionDigits: c === 'IDR' ? 0 : 2, maximumFractionDigits: c === 'IDR' ? 0 : 2 })}`
const sum = (rows, k) => rows.reduce((total, r) => total + Number(r[k] || 0), 0)
const range = (first, last) => `${dmy.format(first)} – ${dmy.format(last - 1)}`
export function malaysiaMidnight(now) {
  const start = malaysiaMonthPeriod(new Date(now)).startInclusive.getTime()
  return start + Math.floor((+now - start) / DAY) * DAY
}
function group(rows, key) {
  const groups = new Map()
  for (const row of rows) {
    const k = key(row)
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k).push(row)
  }
  return groups
}
function aggregate(rows) {
  const net = sum(rows, 'net_credit'),
    fee = sum(rows, 'platform_fee')
  return {
    orders: rows.length,
    net,
    fee,
    gross: net + fee,
    feePct: net + fee > 0 ? (100 * fee) / (net + fee) : null,
    avg: rows.length ? net / rows.length : 0,
  }
}
const interval = (rows, start, end) => rows.filter((r) => r.ts >= start && r.ts < end)
function paired(rows, key, start, stop, prior) {
  return Array.from(group(rows, key), ([id, records]) => ({
    id,
    game: records[0].game,
    currency: records[0].currency,
    platform: records[0].platform,
    a: aggregate(interval(records, start, stop)),
    b: aggregate(interval(records, prior, start)),
  })).sort((x, y) => y.a.orders - x.a.orders || y.b.orders - x.b.orders)
}
const channelId = (s) => s.game + '-' + s.currency + '-' + s.platform
function itemsFor(source, game, start, stop, prior, days) {
  const byItem = new Map()
  const sales = new Map(
    source.sales.map((s) => [s.id, { ts: Date.parse(s.sold_at), channel: channelId({ ...s, game }) }])
  )
  for (const line of source.saleItems) {
    const { ts, channel } = sales.get(line.sale_id) || {}
    if (!Number.isFinite(ts) || ts < prior || ts >= stop || !(line.quantity > 0)) continue
    if (!byItem.has(line.item_id))
      byItem.set(line.item_id, { qty: 0, before: 0, orders: new Set(), channels: new Map() })
    const row = byItem.get(line.item_id)
    if (!row.channels.has(channel)) row.channels.set(channel, { now: 0, prior: 0 })
    row.channels.get(channel)[ts >= start ? 'now' : 'prior'] += Number(line.quantity)
    if (ts >= start) {
      row.qty += Number(line.quantity)
      row.orders.add(line.sale_id)
    } else row.before += Number(line.quantity)
  }
  return source.items
    .filter((i) =>
      game === 'MR' ? !i.is_archived && !isMrVirtualCurrencyItem(i) : i.kind === 'item' && i.active
    )
    .map((i) => {
      const sold = byItem.get(i.id)
      const qty = sold?.qty || 0,
        stock = Number(game === 'MR' ? i.current_quantity : i.stock)
      const cover = qty > 0 ? (stock * days) / qty : null
      return {
        game,
        id: i.id,
        name: i.name,
        stock,
        qty,
        channels: sold?.channels || new Map(),
        before: sold?.before || 0,
        orders: sold?.orders.size || 0,
        cover,
        deficit: Math.max(0, Math.ceil((qty * 7) / days - stock)),
        low: stock <= Number(i.low_stock_threshold || 0),
      }
    })
}
function rollup(sales) {
  return Array.from(
    group(sales, (s) => s.currency),
    ([code, entries]) => ({ code, ...aggregate(entries) })
  ).sort((a, b) => b.orders - a.orders)
}
function totals(rows, field = 'net') {
  return rows.length ? rows.map((r) => money(r[field], r.code)).join(' · ') : 'Belum ada rekod'
}
export function analyse(data, now = Date.now(), days = 7, filter = 'all') {
  const stop = malaysiaMidnight(now),
    start = stop - days * DAY,
    prior = start - days * DAY
  const monthStart = malaysiaMonthPeriod(new Date(now)).startInclusive.getTime()
  const tag = (source, game) =>
    source.sales.map((s) => ({ ...s, game, ts: Date.parse(s.sold_at) })).filter((s) => s.ts <= now)
  const sales = [...tag(data, 'RAR'), ...tag(data.mr, 'MR')]
    .filter((s) => filter === 'all' || s.game === filter)
    .sort((a, b) => b.ts - a.ts)
  const today = interval(sales, stop, now + 1)
  // Compare exactly the same elapsed time on the last four matching weekdays.
  const sameTime = Array.from({ length: 4 }, (_, i) => {
    const offset = 7 * (i + 1) * DAY
    return { day: stop - offset, orders: interval(sales, stop - offset, now - offset + 1).length }
  })
  const history = interval(sales, prior, stop)
  const current = interval(sales, start, stop)
  const before = interval(sales, prior, start)
  const month = interval(sales, monthStart, now + 1)
  const lanes = paired(history, (s) => s.game + s.currency, start, stop, prior)
  const channels = paired(history, channelId, start, stop, prior)
  const items = [
    ...itemsFor(data, 'RAR', start, stop, prior, days),
    ...itemsFor(data.mr, 'MR', start, stop, prior, days),
  ].filter((i) => filter === 'all' || i.game === filter)
  const ordered = items.filter((i) => i.qty > 0).sort((a, b) => b.orders - a.orders || b.qty - a.qty)
  const short = ordered.filter((i) => i.cover < 7).sort((a, b) => a.cover - b.cover || b.orders - a.orders)
  const available = ordered.filter((i) => i.stock > 0 && i.cover >= 7)
  const inactive = items
    .filter((i) => i.stock > 0 && !i.qty)
    .sort((a, b) => b.before - a.before || b.stock - a.stock)
  const expenses = data.businessExpenses.filter(
    (e) =>
      !e.voided_at &&
      Date.parse(e.incurred_at) >= start &&
      Date.parse(e.incurred_at) < stop &&
      (filter === 'all' || e.workspace === filter)
  )
  const spend = Array.from(
    group(expenses, (e) => e.currency),
    ([code, rows]) => ({ code, net: sum(rows, 'amount'), orders: rows.length })
  )
  const daily = Array.from(
    { length: days },
    (_, i) => interval(current, start + i * DAY, start + (i + 1) * DAY).length
  )
  const recent = rollup(current),
    thisMonth = rollup(month),
    nowTotals = rollup(today)
  const split = (game) => current.filter((s) => s.game === game)
  const levels = (game) => items.filter((i) => i.game === game)
  const signals = channels
    .map((c) => {
      // Compare quantities on the actual channel. An order may contain multiple
      // lines, so never infer item revenue by looking at an order's net credit.
      const sold = items.filter((i) => i.channels.has(c.id)).map((i) => ({ ...i, ...i.channels.get(c.id) }))
      const loss = c.b.orders - c.a.orders
      const candidate = sold.sort((a, b) =>
        loss > 0 ? b.prior - b.now - (a.prior - a.now) || b.prior - a.prior : b.now - a.now || b.prior - a.prior
      )[0]
      return { c, candidate, loss, net: c.a.net - c.b.net }
    })
    .sort((a, b) => Math.abs(b.loss) - Math.abs(a.loss) || b.c.a.orders - a.c.a.orders)
  const highlights = buildProposals({
    lanes,
    channels,
    available,
    inactive,
    short,
    ordered,
    items,
    current,
    days,
    spend,
    signals,
  })
  const span = range(start, stop),
    oldSpan = range(prior, start)
  const barsFor = (game) =>
    Array.from({ length: days }, (_, i) => interval(split(game), start + i * DAY, start + (i + 1) * DAY).length)
  const snapshots = {
    title: `${current.length} jualan dalam ${days} hari lepas`,
    stats: [
      ['Hari ini', `${today.length} jualan`],
      ['Selepas caj hari ini', totals(nowTotals)],
      ['Selepas caj bulan ini', totals(thisMonth)],
      [span, `${current.length} jualan`],
      [oldSpan, `${before.length} jualan`],
      ['Hasil selepas caj', totals(recent)],
      ['Caj platform', totals(recent, 'fee')],
      ['Belanja operasi', totals(spend)],
    ],
    games: ['RAR', 'MR']
      .filter((g) => filter === 'all' || filter === g)
      .map((game) => ({
        game,
        count: split(game).length,
        summary: totals(rollup(split(game))),
        units: sum(levels(game), 'stock'),
        active: levels(game).length,
        soldOut: levels(game).filter((i) => i.stock === 0).length,
        daily: barsFor(game),
      })),
  }
  const sets = setPlans(data.mr.setFamilies, items)
  return {
    now,
    days,
    start,
    stop,
    span,
    oldSpan,
    filter,
    current,
    before,
    today,
    sameTime,
    month,
    signals,
    items,
    sets,
    ordered,
    short,
    available,
    inactive,
    daily,
    recent,
    spend,
    channels,
    lanes,
    highlights,
    ...snapshots,
  }
}
export const SUBJECTS = [
  ['jualan', 'Naikkan jualan', 3],
  ['stok', 'Stok & bekalan', 9],
  ['yuran', 'Caj platform', 5],
  ['promosi', 'Iklan kedai', 12],
  ['tunai', 'Nilai pesanan', 14],
  ['audit', 'Semak rekod', 19],
]
function buildProposals({
  lanes,
  channels,
  available,
  inactive,
  short,
  ordered,
  items,
  current,
  days,
  spend,
  signals,
}) {
  const findings = {}
  const add = (topic, lead, title, evidence, action, check, key, baseline, unit = 'jualan', detail = {}) => {
    findings[topic] = { topic, lead, title, evidence, action, check, key, baseline, unit, ...detail }
  }
  const relevant = channels.filter((c) => c.a.orders + c.b.orders >= 3)
  const slide = relevant
    .filter((c) => c.b.orders > c.a.orders)
    .sort((a, b) => b.b.orders - b.a.orders - (a.b.orders - a.a.orders))[0]
  const target = slide || channels.find((c) => c.a.orders) || channels[0]
  if (target) {
    const { game, platform, currency, a, b } = target
    const label = `${game} · ${platform} · ${currency}`
    const candidate = signals.find((s) => s.c.id === target.id)?.candidate
    const unavailable = candidate && candidate.stock <= 0
    const tight = candidate && candidate.cover !== null && candidate.cover < 7
    const direction = slide
      ? `Pesanan di ${platform} turun ${slide.b.orders - slide.a.orders}`
      : `Peluang jualan di ${platform}`
    const info = candidate
      ? ` Untuk ${candidate.name}, ${num(candidate.now, 3)} unit terjual di sini berbanding ${num(candidate.prior, 3)} sebelum ni. Baki keseluruhan sekarang ${num(candidate.stock, 3)} unit.`
      : ''
    const step = unavailable
      ? `Semak stok ${candidate.name} dulu. Rekod sekarang kosong. Semak iklan di ${platform} dan pastikan jumlah yang ditawarkan sepadan dengan stok sebenar sebelum promosi.`
      : tight
        ? `Stok ${candidate.name} di semua platform dianggarkan cukup untuk ${num(candidate.cover)} hari saja. Semak baki dan tarikh bekalan seterusnya sebelum tambah promosi di ${platform}.`
        : `Semak iklan ${candidate?.name || game} di ${platform}. Kalau stok dan kuantiti dah betul, cuba letak bilangan unit di awal tajuk selama ${days} hari. Kekalkan gambar dan harga.`
    add(
      'jualan',
      3,
      `${direction} (${game})`,
      `${label} ada ${a.orders} jualan berbanding ${b.orders} sebelum ni. Lepas tolak caj, kita dapat ${money(a.net, currency)} berbanding ${money(b.net, currency)}.${info}`,
      step,
      `Bandingkan jumlah pesanan dan hasil selepas caj dalam ${currency} di ${platform}. Kita belum ada data lawatan, jadi belum boleh pastikan puncanya.`,
      'channel',
      a.orders,
      'jualan',
      {
        channel: target.id,
        game,
        ...(candidate ? { item: candidate.id } : {}),
        tight: !!(unavailable || tight),
      }
    )
  } else
    add(
      'jualan',
      3,
      'Semak pesanan di kedai',
      'Kedua-dua tempoh ni tak ada rekod jualan.',
      'Bandingkan pesanan di kedai dengan rekod MR/RAR. Kalau memang tak ada jualan, semak satu iklan yang masih aktif dan pastikan stok betul dulu.',
      'Kita tengok semula selepas satu tempoh penuh. Belum cukup maklumat nak ubah harga.',
      'orders',
      0
    )
  const risk = short[0] || ordered[0]
  if (risk) {
    const { game, name, stock, qty, orders, cover, deficit, id } = risk
    add(
      'stok',
      game === 'MR' ? 9 : 10,
      `${game} · ${name}`,
      `${num(qty, 3)} unit terjual dalam ${orders} pesanan. ${stock > 0 ? `Tinggal ${num(stock, 3)} unit. Kalau jualan kekal macam ni, stok boleh tahan lebih kurang ${num(cover)} hari.` : 'Stok dah habis.'}`,
      deficit
        ? `Semak baki sebenar dulu. Kalau jualan kekal macam ni, kita perlukan lebih kurang ${num(deficit)} unit lagi untuk cukup seminggu. Minta harga dan tarikh sampai daripada dua pembekal.`
        : 'Setakat ni stok nampak cukup untuk seminggu. Kira sekali lagi dan semak berapa lama bekalan baru nak sampai sebelum pesan lagi.',
      `Semak baki dan jualan ${name} setiap hari. ${orders < 3 ? 'Pesanan masih sikit. Satu pesanan besar pun boleh ubah anggaran ni.' : 'Permintaan boleh berubah.'}`,
      'stock',
      stock,
      'unit lagi',
      { item: id, game }
    )
  } else
    add(
      'stok',
      9,
      'Semak baki stok',
      `Ada ${items.length} jenis barang aktif. Belum jumpa jualan yang sepadan dengan barang ni.`,
      'Pilih satu barang bagi setiap kategori. Kira baki dan bandingkan dengan rekod. Asingkan mata wang permainan.',
      'Pastikan barang dalam pesanan sama dengan barang dalam rekod stok dulu.',
      'lines',
      0,
      'jenis barang terjual'
    )
  const fees = channels
    .filter((c) => c.a.feePct != null && c.a.orders >= 3)
    .sort((a, b) => b.a.feePct - a.a.feePct)
  const fee = fees[0] || channels.find((c) => c.a.feePct != null)
  if (fee) {
    const { game, currency, platform, a } = fee
    const peer = fees.find((c) => c.game === game && c.currency === currency && c.id !== fee.id)
    add(
      'yuran',
      5,
      `Semak caj ${platform} · ${game}`,
      `Daripada jualan kasar ${money(a.gross, currency)}, cajnya ${money(a.fee, currency)}. Itu ${num(a.feePct, 2)}% untuk ${a.orders} jualan. ${peer ? `Di ${peer.platform} pula, cajnya ${num(peer.a.feePct, 2)}% untuk ${game} dalam mata wang yang sama.` : 'Belum cukup data nak bandingkan dengan platform lain.'}`,
      'Tengok tiga resit terbaru, atau semua kalau tak sampai tiga. Semak berapa yang platform potong dan berapa yang kita dapat untuk setiap pesanan.',
      'Bandingkan caj dan hasil untuk pakej yang sama. Pastikan caj tu tak ditolak dua kali.',
      'fee',
      a.feePct,
      '%',
      { channel: fee.id }
    )
  } else
    add(
      'yuran',
      5,
      'Semak caj pada resit',
      'Belum ada jualan kasar melebihi sifar untuk kira kadar caj.',
      'Buka resit terbaru. Semak mata wang, caj dan baki selepas caj. Asingkan resit yang belum disahkan.',
      'Kita boleh bandingkan kadar bila dah ada jualan kasar melebihi sifar.',
      'orders',
      current.length
    )
  const promo = inactive.find((i) => i.before > 0) || available[0] || inactive[0]
  if (promo) {
    const { id, game, name, stock, qty, before: previous, orders } = promo
    add(
      'promosi',
      12,
      `${qty ? 'Cuba iklan baru untuk' : 'Semak semula'} ${name}`,
      `Stok ${game} tinggal ${num(stock, 3)} unit. ${qty ? `Kita jual ${num(qty, 3)} unit dalam ${orders} pesanan.` : 'Belum ada yang terjual.'} Tempoh sebelum ni, kita jual ${num(previous, 3)} unit.`,
      `Untuk iklan ${name}, pastikan kuantiti pada gambar sama dengan tajuk. Cuba satu gambar baru di satu platform saja. Kekalkan kuantiti dan harga.`,
      `Tengok berapa unit terjual selepas ${days} hari. Kiraan ni campur semua platform. Kalau barang dijual dalam pakej, kita tak boleh tentukan hasil setiap barang.`,
      'units',
      qty,
      'unit terjual',
      { item: id, game }
    )
  } else
    add(
      'promosi',
      12,
      'Semak stok dulu',
      'Buat masa ni, belum ada barang yang sesuai untuk promosi.',
      'Ketepikan barang yang dah habis. Pastikan stok betul-betul ada sebelum cuba gambar baru.',
      'Cari barang yang stoknya cukup untuk sekurang-kurangnya seminggu.',
      'available',
      available.length,
      'jenis barang'
    )
  const lane = lanes.find((l) => l.a.orders >= 2 && l.b.orders >= 2) || lanes.find((l) => l.a.orders)
  if (lane) {
    const { game, currency, a, b } = lane
    add(
      'tunai',
      14,
      `Nilai pesanan ${game} · ${currency}`,
      `Untuk ${a.orders} jualan, purata yang kita dapat selepas caj ialah ${money(a.avg, currency)} setiap pesanan. ${b.orders ? `Sebelum ni, puratanya ${money(b.avg, currency)} untuk ${b.orders} jualan.` : 'Tempoh sebelum ni tak ada jualan yang boleh dibandingkan.'}`,
      'Semak tiga pakej terakhir. Guna kos sebenar untuk bandingkan jual satu-satu dengan jual dalam pakej. Lepas tu baru pilih satu pakej untuk dicuba.',
      'Tengok purata selepas caj, bilangan pesanan dan baki stok sekali. Kos lain belum ditolak.',
      'average',
      a.avg,
      currency,
      { lane: lane.id }
    )
  } else
    add(
      'tunai',
      14,
      'Semak bayaran',
      'Belum ada jualan dalam tempoh ni.',
      'Bandingkan duit yang masuk dengan penyata platform.',
      'Semak kalau ada pesanan yang belum dibayar.',
      'orders',
      current.length
    )
  const unverified = current.filter((s) => s.inventory_applied === false).length
  add(
    'audit',
    19,
    'Semak jualan dan belanja',
    `Daripada ${current.length} jualan, ${unverified} direkodkan tanpa tolak stok. ${spend.length ? `Belanja operasi dalam tempoh ni ialah ${totals(spend)}.` : 'Belum ada rekod belanja operasi.'}`,
    unverified
      ? 'Tengok dulu kenapa stok tak ditolak. Mungkin memang sengaja direkodkan macam tu. Jangan tolak lagi selagi belum pasti.'
      : 'Pilih beberapa pesanan terbaru. Semak barang, caj dan waktu pada resit. Asingkan belanja operasi daripada kos barang.',
    'Tandakan selesai bila dah semak bukti. Angka ni saja tak cukup untuk tentukan ada kesilapan.',
    'audit',
    unverified,
    'jualan tanpa tolak stok'
  )
  return findings
}
export function valueNow(b, r) {
  if (!b || r.days !== b.days || r.filter !== b.filter) return null
  const item = b.items.find((x) => x.game === r.game && x.id === r.item)
  const channel = b.channels.find((x) => x.id === r.channel)
  const lane = b.lanes.find((x) => x.id === r.lane)
  switch (r.key) {
    case 'packs':
      return calculatePacks(r.plan, b.items)?.capacity ?? null
    case 'channel':
      return channel?.a.orders ?? 0
    case 'stock':
      return item?.stock ?? null
    case 'units':
      return item?.qty ?? null
    case 'average':
      return lane?.a.orders ? lane.a.avg : null
    case 'fee':
      return channel?.a.feePct ?? null
    case 'available':
      return b.available.length
    case 'orders':
      return b.current.length
    case 'lines':
      return b.ordered.length
    case 'expenses':
      return b.spend.reduce((n, row) => n + row.orders, 0)
    case 'audit':
      return b.current.filter((s) => s.inventory_applied === false).length
    default:
      return null
  }
}
export const formatMeasure = (v, unit) =>
  v == null
    ? 'Belum ada data'
    : /^[A-Z]{3}$/.test(unit)
      ? money(v, unit)
      : `${num(v, 2)}${unit === '%' ? '' : ' '}${unit}`
export function measure(b, r) {
  const actual = valueNow(b, r)
  const ready = Number.isFinite(actual) && Number.isFinite(r.baseline)
  const diff = ready ? Math.round((actual - r.baseline) * 1e8) / 1e8 : null
  return {
    actual: formatMeasure(actual, r.unit),
    baseline: formatMeasure(r.baseline, r.unit),
    change: ready
      ? (diff > 0 ? '+' : '') + formatMeasure(diff, r.unit === '%' ? 'mata peratusan' : r.unit)
      : 'Belum boleh dibandingkan',
    ready,
    full: b.stop >= r.due,
  }
}
export function formatDay(at) {
  return dmy.format(at)
}
export function salesByHour(b) {
  const shifts = [0, 6, 12, 18].map((h) => ({
    label: `${String(h).padStart(2, '0')}:00 – ${String(h + 5).padStart(2, '0')}:59`,
    count: 0,
  }))
  for (const sale of b.current) {
    const hour = Number(actualTime(sale.ts).slice(0, 2))
    shifts[Math.floor(hour / 6)].count++
  }
  return shifts
}
export function displayUnits(v) {
  return v >= 1000000 ? num(v / 1000000) + 'j' : v > 9999 ? num(v / 1000) + 'k' : num(v, 0)
}
export function deskReport(id, b) {
  const now = b.today.length,
    orders = b.current.length
  const stock = b.items,
    slow = b.inactive.length
  const mr = stock.filter((i) => i.game === 'MR'),
    rar = stock.filter((i) => i.game === 'RAR')
  const salesOf = (game) => b.current.filter((s) => s.game === game)
  const alarms = (items) => items.filter((i) => !i.stock).length
  const fees = b.channels.filter((c) => c.a.orders && c.a.feePct != null)
  const receipts = b.current.filter((c) => c.inventory_applied === false).length
  const billed = b.spend.reduce((acc, v) => acc + v.orders, 0)
  const game = (name) => b.games.find((g) => g.game === name)
  const one = game('MR'),
    two = game('RAR')
  const windows = salesByHour(b).sort((a, b) => b.count - a.count)
  const prior = b.before.length
  const totals = [
    ['Jualan hari ini', now],
    ['Jualan bulan ini', b.month.length],
    ['Jenis barang', stock.length],
  ]
  const rows = [
    ['Jualan hari ini', now, 'jualan', totals],
    [
      'Pesanan hari ini',
      now,
      'jualan',
      [
        ['Pesanan MR', salesOf('MR').length],
        ['Pesanan RAR', salesOf('RAR').length],
        ['Platform aktif', new Set(b.current.map((s) => s.platform)).size],
      ],
    ],
    ['Waktu paling sibuk', windows[0].count, 'jualan', windows.map((s) => [s.label, s.count + ' jualan'])],
    [
      'Jualan',
      orders,
      'jualan',
      [
        ['Tempoh lepas', prior],
        ['Perubahan', (orders > prior ? '+' : '') + String(orders - prior)],
        ['Hari tanpa jualan', b.daily.filter((v) => v === 0).length],
      ],
    ],
    [
      'Jualan tanpa tolak stok',
      receipts,
      'audit',
      [
        ['Jualan yang ditolak stok', b.current.filter((c) => c.inventory_applied === true).length],
        ['Jualan hari ini', now],
        ['Semua jualan', orders],
      ],
    ],
    [
      'Kadar caj yang boleh disemak',
      fees.length,
      'yuran',
      fees.slice(0, 5).map((c) => [`${c.game} · ${c.platform} · ${c.currency}`, `${num(c.a.feePct, 2)}%`]),
    ],
    [
      'Mata wang aktif',
      b.recent.length,
      'tunai',
      b.recent.map((r) => [r.code + ' · selepas caj', money(r.net, r.code)]),
    ],
    ['Rekod belanja', billed, 'audit', b.spend.map((r) => [`${r.orders} catatan`, money(r.net, r.code)])],
    [
      'Jualan tempoh lepas',
      prior,
      'jualan',
      [
        ['Jualan tempoh ini', orders],
        ['Perubahan', orders - prior],
        ['Jualan bulan ini', b.month.length],
      ],
    ],
    [
      'Unit stok MR',
      one?.units || 0,
      'stok',
      [
        ['Jenis barang MR', mr.length],
        ['Stok habis', alarms(mr)],
        ['Dah sampai had stok rendah', mr.filter((x) => x.low).length],
        ['Jualan MR', one?.count || 0],
      ],
      one?.daily,
    ],
    [
      'Stok tak cukup seminggu',
      b.short.length,
      'stok',
      b.short.slice(0, 5).map((i) => [i.game + ' · ' + i.name, num(i.cover) + ' hari']),
    ],
    [
      'Jenis barang aktif',
      stock.length,
      'promosi',
      [
        ['Jenis di MR', mr.length],
        ['Jenis di RAR', rar.length],
        ['Stok habis', alarms(stock)],
      ],
    ],
    [
      'Ada stok, belum terjual',
      slow,
      'promosi',
      b.inactive.slice(0, 5).map((i) => [i.game + ' · ' + i.name, num(i.stock, 3) + ' unit']),
    ],
    [
      'Jualan RAR',
      two?.count || 0,
      'jualan',
      [
        ['Baki unit RAR', two?.units || 0],
        ['Stok habis', alarms(rar)],
        ['RAR selepas caj', two?.summary || 'Belum ada rekod'],
      ],
      two?.daily,
    ],
    [
      'Saluran dengan hasil selepas caj',
      b.channels.filter((c) => c.a.net > 0).length,
      'tunai',
      b.lanes
        .filter((c) => c.a.orders)
        .map((c) => [c.game + ' · purata selepas caj', money(c.a.avg, c.currency)]),
    ],
    [
      'Jualan untuk dua tempoh',
      orders + prior,
      'audit',
      [
        ['Tempoh semasa', orders],
        ['Tempoh lepas', prior],
        ['Jenis barang aktif', stock.length],
      ],
    ],
    [
      'Hari dengan jualan',
      b.daily.filter((v) => v > 0).length,
      'jualan',
      [
        ['Hari paling sibuk', Math.max(...b.daily) + ' jualan'],
        ['Hari tanpa jualan', b.daily.filter((v) => v === 0).length],
        ['Jualan hari ini', now],
      ],
    ],
    [
      'Stok habis',
      alarms(stock),
      'stok',
      [
        ['Belum terjual', slow],
        ['Barang terjual', b.ordered.length],
        ['Stok cukup seminggu', b.available.length],
      ],
    ],
    [
      'Saluran jualan',
      b.channels.filter((c) => c.a.orders).length,
      'jualan',
      b.channels
        .filter((c) => c.a.orders)
        .slice(0, 5)
        .map((c) => [c.game + ' · ' + c.platform + ' · ' + c.currency, c.a.orders + ' jualan']),
    ],
    [
      'Rekod untuk semakan',
      receipts,
      'audit',
      [
        ['Stok tak ditolak', receipts],
        ['Rekod belanja', billed],
        ['Barang habis', alarms(stock)],
      ],
    ],
    [
      'Jenis barang terjual',
      b.ordered.length,
      'promosi',
      b.ordered.slice(0, 5).map((i) => [i.game + ' · ' + i.name, `${num(i.qty)} unit`]),
    ],
  ]
  const [title, count, topic, detail, daily] = rows[id] || rows[0]
  return { title, count, topic, detail, trend: daily || b.daily, proposal: b.highlights[topic] }
}
