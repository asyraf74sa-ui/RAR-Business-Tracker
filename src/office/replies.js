import { analyse, deskReport, num, salesByHour } from './briefing.js'
import { FLOORS, timeText } from './team.js'
import { FOOD } from './menu.js'
import { calculatePacks } from './packs.js'
import { scriptFor, chatLines } from './voices.js'

const normalize = (text) =>
  text
    .toLocaleLowerCase('ms-MY')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
export function greeting({ p, v, day, minute, relation }, turn = 0) {
  const lines = chatLines(p, v.action, day, relation, v.next, minute)
  return lines[turn % lines.length]
}
export function countsFor(b) {
  return {
    today: b.today.length,
    recent: b.current.length,
    previous: b.before.length,
    mr: b.games.find((x) => x.game === 'MR')?.count || 0,
    rar: b.games.find((x) => x.game === 'RAR')?.count || 0,
    short: b.short.length,
  }
}
const countText = (n) => (n === 0 ? 'belum ada jualan' : `ada ${n} jualan`)
export function replyTo(context, input, intent) {
  const { p, v, b: base, fresh, turn, relation, catFloor } = context,
    s = scriptFor(p.id)
  const raw = normalize(input)
  const msg = raw
    .replace(/\b(sales?|jualn)\b/g, 'jualan')
    .replace(/\b(stock|stokk)\b/g, 'stok')
    .replace(/\b(ape|ap|pe)\b/g, 'apa')
    .replace(/\b(camne|camana|mcmne|cmne|mcm mana|macamana|cemana|how)\b/g, 'macam mana')
    .replace(/\b(brp|bape|brapa|banyak mana)\b/g, 'berapa')
    .replace(/\b(harini|hr ni|hrni|today|ari ni)\b/g, 'hari ni')
  const games = ['MR', 'RAR'].filter((game) => msg.split(' ').includes(game.toLowerCase()))
  const ownDesk = intent === 'report' || intent === 'idea' || /laporan|ringkasan|report/.test(msg)
  const scope =
    games.length === 1
      ? games[0]
      : games.length === 2
        ? 'all'
        : ownDesk && p.id === 9
          ? 'MR'
          : ownDesk && p.id === 13
            ? 'RAR'
            : 'all'
  const days = /\b(28 hari|4 minggu|28 days)\b/.test(msg) ? 28 : base.days
  const b =
    context.data && (scope !== base.filter || days !== base.days)
      ? analyse(context.data, base.now, days, scope)
      : base
  const report = deskReport(p.id, b)
  const business = /jualan|pesanan|stok|untung|platform|hasil|order|caj/.test(msg)
  const wrap = (text, options = null) => ({ text, options })
  const offline =
    'Sekejap ya, bos. Saya belum dapat angka terbaru. Nanti bila dah bersambung, kita tengok sama-sama.'
  const data = (text) => wrap(fresh ? text : offline)
  if (intent === 'choice0' || intent === 'choice1') return wrap(s.answers[Number(intent.at(-1))])
  if (intent === 'question' || /tanya saya|soalan|tanya aku/.test(msg)) return wrap(s.question, s.options)
  if (!intent && scope !== 'RAR' && /\b(set|sets|pakej)\b/.test(msg) && b.sets?.length) {
    const matches = b.sets.filter((plan) => msg.includes(normalize(plan.name).replace(/ set$/, '')))
    const entries = (matches.length ? matches : b.sets).map((plan) => {
      const packs = calculatePacks(plan, b.items)
      return packs
        ? `${plan.name} boleh buat ${num(packs.capacity)} set.${matches.length === 1 ? ' Lepas tu tinggal ' + packs.parts.map((p) => num(p.left, 3) + ' × ' + p.name).join(' dan ') + '.' : ''}`
        : ''
    })
    return data(
      entries.slice(0, 6).join('\n') +
        '\nKiraan ni ikut baki dalam rekod, bos. Asingkan dulu tempahan yang belum ditolak dari stok.'
    )
  }
  if (business && /pukul|waktu|bila|jam|sibuk|time/.test(msg)) {
    const shifts = salesByHour(b).sort((a, b) => b.count - a.count)
    const best = shifts.filter((t) => t.count === shifts[0].count)
    return data(
      !b.current.length
        ? 'Belum ada jualan dalam tempoh tu, bos.'
        : `Dari ${b.span}, pesanan paling banyak masuk antara ${best.map((t) => t.label).join(' dan ')} waktu Malaysia. ${best.length > 1 ? 'Setiap tempoh tu ada' : 'Ada'} ${best[0].count} pesanan.${best.length === 1 ? ' Boleh cuba semak mesej sebelum waktu tu.' : ''}`
    )
  }
  if (intent === 'role' || /kerja apa|tugas|siapa|nama awak|siape/.test(msg)) return wrap(p.bio)
  if (intent === 'story' || /cerita|hobi|kenangan|impian/.test(msg))
    return wrap([s.story, s.extra, s.late][turn % 3])
  if (intent === 'break' || (!business && /makan|minum|kafe|lapar|kopi|minat|kegemaran|jom lepak/.test(msg)))
    return wrap(
      `Saya nak ${FOOD[p.food].name.toLowerCase()} dengan ${FOOD[p.drink].name.toLowerCase()}. ${relation >= 3 ? 'Dah boleh agak kan, bos?' : 'Bos nak ikut sekali tak?'}`
    )
  if (/oyen|kucing/.test(msg))
    return wrap(
      `Cuba tengok kat ${FLOORS[catFloor || 1][0]}, tingkat ${catFloor || 1}. Kalau nampak dia, usap sikit kepala dia. Suka betul dia.`
    )
  if (intent === 'schedule' || /jadual|pukul|syif|sibuk|bila|kat mana|di mana|katne/.test(msg)) {
    const detail = v.floor
      ? `Saya kat ${FLOORS[v.floor][0]}, tingkat ${v.floor}.`
      : 'Saya dah habis kerja, bos. Mesej kat sini pun boleh.'
    return wrap(
      detail +
        (v.next
          ? ` Kalau ikut jadual pejabat, ${timeText(v.next[0])} nanti saya ${nextPlans[v.next[1]] || 'ada urusan lain'}.`
          : '')
    )
  }
  if (/assalam|salam|^slm/.test(msg)) return wrap('Waalaikumussalam, bos! ' + s.hello)
  if (/terima kasih|tq|tima kasih|thanks|bagus|tahniah/.test(msg))
    return wrap(
      relation > 5 ? 'Sama-sama, bos. Seronok dapat kerja dengan bos.' : 'Sama-sama, bos. Apa-apa panggil je.'
    )
  if (/stress|stres|penat|letih|sedih|risau|takut|rehat/.test(msg))
    return wrap(
      'Bos, rehatlah kejap. Jom duduk kat taman atau lepak kat sofa tingkat sembilan. Nanti kita sambung satu-satu.'
    )
  if (/mesyuarat|bincang|meeting/.test(msg)) return wrap(s.meeting)
  if (intent === 'report' || /laporan|ringkasan|prestasi|angka terkini|report/.test(msg))
    return data(`${report.title} — ${num(report.count, 2)}. ${report.proposal.evidence}`)
  if (intent === 'today' || (!/stok/.test(msg) && /hari ini|hari ni/.test(msg))) {
    const totals = b.today.length ? ` Lepas tolak caj platform, jumlahnya ${b.stats[1][1]}.` : ''
    const label = scope !== 'all' ? ' untuk ' + scope : games.length ? ' untuk MR dan RAR' : ''
    const compare = /banding|purata|laju|trend/.test(msg)
      ? ` Kalau ikut empat minggu lepas, pada hari dan waktu yang sama puratanya ${num(b.sameTime.reduce((n, d) => n + d.orders, 0) / 4, 2)} jualan.`
      : ''
    const costs = /untung|profit/.test(msg) ? ' Kos barang dan belanja lain belum ditolak.' : ''
    return data(`Hari ni kita ${countText(b.today.length)}${label}, bos.${totals}${costs}${compare}`)
  }
  if (!/stok/.test(msg) && /minggu|banding|trend|28 hari|berapa (jualan|pesanan)/.test(msg))
    return data(
      `Dari ${b.span} kita ${countText(b.current.length)}. Dalam ${b.days} hari sebelum tu, ada ${b.before.length} jualan. Untuk tempoh terbaru ni, ${b.games.map((x) => x.game + ' ada ' + x.count + ' jualan').join(' dan ')}.`
    )
  const itemQuery = raw
    .replace(
      /\b(berapa|brp|brapa|bape|banyak|ada|lagi|tinggal|baki|jumlah|stok|stock|untuk|barang|apa|sekarang|skrg|unit|semak|tolong|saya|nak|tengok|mr|rar|tu|ni|hari|ini|harini|today|left|how|much|many|please|check)\b/g,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim()
  if (!intent && itemQuery.length >= 2) {
    const list = b.items
      .filter((i) => normalize(i.name).includes(itemQuery) && (scope === 'all' || i.game === scope))
      .sort((a, b) => a.name.length - b.name.length)
    if (list.length)
      return data(
        list
          .slice(0, 3)
          .map(
            (i) =>
              `${i.game} · ${i.name} tinggal ${num(i.stock, 3)} unit. ${i.qty ? num(i.qty, 3) + ' unit terjual' : 'Tak ada yang terjual'} dalam ${b.days} hari lepas.`
          )
          .join('\n') + (list.length > 3 ? '\nAda lagi nama yang hampir sama. Boleh bagi nama penuh?' : '')
      )
  }
  const topic = /stok|bekalan|habis/.test(msg)
    ? 'stok'
    : /yuran|caj|fi platform|fees?/.test(msg)
      ? 'yuran'
      : /kos|belanja|audit|ralat/.test(msg)
        ? 'audit'
        : /iklan|promosi|tajuk|pasaran|listing/.test(msg)
          ? 'promosi'
          : /nilai|kredit|pendapatan|wang|tunai|untung|profit/.test(msg)
            ? 'tunai'
            : /jual|pesanan|laris|hasil|tingkat|pelanggan/.test(msg)
              ? 'jualan'
              : report.topic
  const finding = b.highlights[topic]
  if (
    intent === 'idea' ||
    /idea|cadang|pendapat|tolong|apa patut|macam mana|naik|jual|yuran|stok|promosi|belanja|audit|kredit|untung|tunai|profit|fees?/.test(
      msg
    )
  ) {
    return data(
      (/untung|profit/.test(msg) ? 'Duit masuk tu belum tolak semua kos lagi, bos. ' : '') +
        finding.evidence +
        ' ' +
        finding.action
    )
  }
  if (intent === 'chat' || /apa khabar|^hai|^hi\b|^helo|^pagi|apa buat|bagaimana|^wei|^hello/.test(msg))
    return wrap(greeting(context, turn + 1))
  return wrap(
    'Yang tu saya tak berapa pasti, bos. Cuba tanya pasal jualan hari ni, stok barang atau jadual saya.'
  )
}
const nextPlans = {
  masuk: 'mula kerja',
  kerja: 'balik ke meja',
  baca: 'nak baca laporan',
  taip: 'sambung kerja',
  catat: 'nak kemas kini nota',
  angkat: 'ada panggilan',
  cetak: 'nak cetak laporan',
  makan: 'turun makan',
  minum: 'nak pergi minum',
  kudap: 'rehat kejap',
  bincang: 'ada perbincangan',
  mesyuarat: 'ada mesyuarat',
  wuduk: 'nak ambil wuduk',
  solat: 'ke surau',
  fokus: 'nak siapkan kerja',
  senam: 'nak bersenam',
  rehat: 'rehat kejap',
  renung: 'naik bumbung',
  keluar: 'habis kerja',
}
