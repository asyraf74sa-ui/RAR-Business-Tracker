import { money, num, formatDay, measure, analyse } from './briefing.js'
import { packDiscussion, packExample } from './packs.js'

export const DAY = 86_400_000
export const landing = (topic, brief) => {
  const f = brief.highlights[topic]
  const channel = brief.channels.find((c) => c.id === f.channel)
  const lane = brief.lanes.find((l) => l.id === f.lane)
  const item = brief.items.find((i) => i.id === f.item && i.game === f.game)
  const workspace = (channel?.game || lane?.game || item?.game || brief.filter).toLowerCase()
  const page = topic === 'stok' || topic === 'promosi' ? 'inventory' : 'history'
  return {
    page: page === 'inventory' && workspace === 'all' ? 'dashboard' : page,
    workspace,
    query: item?.name || '',
  }
}

export function discussion(b, topic) {
  const f = b.highlights[topic]
  if (f.key === 'packs') return packDiscussion(f)
  const lane = b.lanes.find((l) => l.id === f.lane)
  const channel = b.channels.find((c) => c.id === f.channel)
  const focus = b.items.find((i) => i.game === f.game && i.id === f.item)
  const top = focus
  const days = b.days
  const examples = {
    jualan: {
      partner: 12,
      metric: 'bilangan pesanan',
      ask: f.tight
        ? 'Stok ni cukup lagi ke kalau kita teruskan promosi?'
        : 'Apa yang kita boleh cuba tanpa ubah harga?',
      check: f.tight ? 'Semak stok yang boleh dijual' : 'Cuba tajuk yang lebih jelas',
      tasks: [
        `Bandingkan pesanan di ${channel?.platform || 'kedai'} dengan rekod ${channel?.game || 'jualan'}.`,
        top
          ? `Semak baki stok, bilangan unit dan iklan ${top.name}.`
          : 'Pilih satu iklan. Semak stok dan pastikan iklan masih aktif.',
        f.tight
          ? 'Semak jumlah yang dah ditempah dan bila stok baru akan sampai.'
          : 'Simpan tajuk lama, ubah satu benda saja dan catat masa mula.',
      ],
      option: 'Cuba dua waktu tetap',
      alternative: `Selama ${days} hari, semak pesanan dan balas mesej pada dua waktu tetap. Kekalkan tajuk, gambar dan harga. Catat berapa lama pelanggan tunggu balasan.`,
      other: [
        'Pilih dua waktu yang sesuai setiap hari.',
        'Catat bila mesej masuk dan bila kita balas.',
        'Bandingkan bilangan pesanan, hasil selepas caj dan masa menunggu.',
      ],
      caveat:
        'Stok, musim dan saiz pakej pun boleh ubah jualan. Kita tak ada data berapa orang tengok atau tekan iklan.',
    },
    stok: {
      partner: 11,
      metric: 'baki unit',
      ask: 'Kalau bekalan lambat sampai, stok kita cukup tak?',
      check: 'Kira berapa hari stok boleh tahan',
      tasks: [
        'Kira stok dan bandingkan dengan baki dalam rekod.',
        'Semak jualan lepas dan berapa lama stok baru nak sampai.',
        'Minta harga daripada dua pembekal untuk kuantiti yang sama.',
      ],
      option: 'Semak stok di semua kedai',
      alternative: `Cari semua pakej yang ada ${focus?.name || 'barang ni'}. Bandingkan jumlah unit dalam semua iklan dengan baki sebenar. Kalau tak cukup, tangguh promosi dulu.`,
      other: [
        'Senaraikan pakej yang ada barang ni.',
        'Pastikan stok yang sama tak dikira dua kali di kedai berbeza.',
        'Catat jumlah yang betul-betul boleh dijual.',
      ],
      caveat:
        'Kiraan ni ikut jualan lepas. Kalau ada pesanan luar biasa besar atau stok pernah habis, anggarannya mungkin tersasar.',
    },
    yuran: {
      partner: 14,
      metric: 'kadar caj',
      ask: 'Caj yang kita rekod sama tak dengan resit?',
      check: 'Semak caj pada resit',
      tasks: [
        'Ambil tiga resit jualan terbaru, atau semua kalau kurang daripada tiga.',
        'Semak jualan kasar, mata wang dan caj satu per satu.',
        'Catat kalau ada beza. Pastikan caj tak ditolak dua kali.',
      ],
      option: 'Bandingkan dua platform',
      alternative: `Cari pakej ${channel?.game || ''} yang sama di dua platform. Guna kuantiti dan mata wang yang sama untuk bandingkan hasil selepas caj. Asingkan caj tetap daripada caj ikut peratus.`,
      other: [
        'Pilih satu pakej dan satu mata wang.',
        'Catat semua caj pada kedua-dua resit, termasuk caj tetap.',
        'Bandingkan hasil selepas caj untuk pakej tu saja.',
      ],
      caveat:
        'Jenis barang yang terjual pun boleh ubah purata. Kita kira kadar caj dengan membahagikan jumlah caj dengan jualan kasar, kemudian darab 100.',
    },
    promosi: {
      partner: 20,
      metric: 'unit terjual',
      ask: 'Sekali tengok iklan, pembeli faham tak apa yang dia dapat?',
      check: 'Cuba gambar utama baru',
      tasks: [
        'Semak nama barang dan bilangan unit dalam stok.',
        'Simpan gambar lama. Cuba satu gambar yang jelas tunjuk kuantiti.',
        'Catat platform dan tarikh mula. Kekalkan harga.',
      ],
      option: 'Cuba susunan tajuk baru',
      alternative: `Letak ${focus?.name || 'nama barang'} dan bilangan unit di awal tajuk. Simpan tajuk asal. Cuba selama ${days} hari di platform yang sama tanpa ubah gambar atau harga.`,
      other: [
        'Semak bilangan unit dalam iklan.',
        'Simpan tajuk lama dan versi baru.',
        'Catat tarikh mula. Bila cukup tempoh, bandingkan unit terjual.',
      ],
      caveat:
        'Jumlah unit ni campur semua platform. Kalau jual di beberapa tempat, tengok juga angka untuk platform yang kita ubah tu.',
    },
    tunai: {
      partner: 5,
      metric: 'purata selepas caj',
      ask: 'Mana lebih berbaloi, jual seunit atau jual dalam pakej?',
      check: 'Bandingkan saiz pakej',
      tasks: [
        'Semak berapa unit dalam tiga pakej terakhir.',
        'Kira kos beli dan caj untuk setiap saiz.',
        'Catat berapa yang tinggal bagi setiap unit. Pilih satu pakej untuk dicuba.',
      ],
      option: 'Semak pesanan kecil',
      alternative:
        'Tengok caj dan kos seunit untuk pesanan kecil. Lepas tolak caj tetap, berapa yang tinggal berbanding pesanan besar?',
      other: [
        'Pilih pesanan kecil dalam satu mata wang.',
        'Semak caj tetap dan kos asal.',
        'Bandingkan hasil seunit dengan pesanan lebih besar.',
      ],
      caveat:
        'Untuk tahu untung sebenar, kita kena ambil kira kos barang, operasi, pengeluaran duit dan tukaran mata wang juga.',
    },
    audit: {
      partner: 8,
      metric: 'rekod untuk disemak',
      ask: 'Rekod mana kita nak semak dulu?',
      check: 'Semak pesanan',
      tasks: [
        'Pilih beberapa pesanan untuk disemak.',
        'Semak barang pada resit dan perubahan pada stok.',
        'Catat apa yang kita jumpa dan kenapa ada beza.',
      ],
      option: 'Semak belanja',
      alternative:
        'Ambil tiga rekod belanja terbaru. Semak dengan bukti bayaran dan pastikan kos beli barang tak masuk sekali lagi dalam belanja operasi.',
      other: [
        'Semak tarikh, mata wang dan jenis belanja.',
        'Cari belian yang mungkin dikira dua kali.',
        'Catat kalau ada beza. Simpan rekod asal.',
      ],
      caveat: 'Kadang-kadang kita memang tak tolak stok bila masukkan rekod lama. Semak dulu sebabnya.',
    },
  }
  const d = examples[topic]
  const empty =
    (topic === 'jualan' && !channel) ||
    (topic === 'stok' && !focus) ||
    (topic === 'promosi' && !focus) ||
    (topic === 'tunai' && !lane) ||
    (topic === 'yuran' && !channel)
  if (empty) {
    Object.assign(d, {
      check: 'Semak rekod asal',
      tasks: [
        'Pastikan tarikh dan bahagian betul.',
        'Bandingkan rekod MR/RAR dengan resit asal.',
        'Catat apa yang kita jumpa untuk mesyuarat nanti.',
      ],
      alternative:
        'Cuba tukar tempoh atau tengok MR dan RAR satu per satu. Kalau masih kosong, semak tarikh dan bukti jualan di kedai dulu.',
      option: 'Semak tempoh lain',
      other: [
        'Pilih bahagian atau tempoh lain.',
        'Semak pesanan pertama dan terakhir kalau ada.',
        'Catat kalau ada beza.',
      ],
    })
  }
  return { ...d, f, focus, lane, channel, top, empty }
}

export function sensitivity(b, d, n = 1) {
  const { f, focus, lane, channel } = d
  if (f.key === 'packs') return packExample(f.plan, b.items, n)
  if (f.key === 'channel' && channel?.a.orders) {
    return {
      label: 'Pesanan tambahan',
      unit: 'pesanan',
      options: [1, 3, 5, 10],
      value: money(channel.a.avg * n, channel.currency),
      caption: `Anggaran hasil tambahan selepas caj kalau purata di ${channel.platform} kekal ${money(channel.a.avg, channel.currency)} setiap pesanan.`,
    }
  }
  if (f.key === 'stock' && focus) {
    const need = Math.ceil((n * focus.qty) / b.days)
    return {
      label: 'Stok tambahan yang diperlukan',
      unit: 'hari',
      options: [3, 7, 14, 21],
      value: num(Math.max(0, need - focus.stock)) + ' unit',
      caption: `Untuk ${n} hari, kita perlukan lebih kurang ${num(need)} unit. Sekarang ada ${num(focus.stock, 3)} unit. Kiraan ni ikut jualan ${num(focus.qty, 3)} unit dalam ${b.days} hari.`,
    }
  }
  if (f.key === 'fee' && channel) {
    const rate = Math.min(n, channel.a.feePct)
    return {
      label: 'Kalau kadar caj turun',
      unit: 'mata',
      options: [0.25, 0.5, 1, 2],
      value: money((channel.a.gross * rate) / 100, channel.currency),
      caption: `Ini yang kita jimat kalau caj turun daripada ${num(channel.a.feePct, 2)}% kepada ${num(channel.a.feePct - rate, 2)}% dan jualan kasar kekal sama. Kadar paling rendah 0%.`,
    }
  }
  if (f.key === 'average' && lane) {
    return {
      label: 'Kalau purata selepas caj naik',
      unit: '%',
      options: [3, 5, 10, 15],
      value: money(lane.a.avg * (1 + n / 100), lane.currency),
      caption: `Ini purata baru untuk satu pesanan. Kalau kekal ${lane.a.orders} jualan, kita dapat tambahan ${money((lane.a.net * n) / 100, lane.currency)} selepas caj.`,
    }
  }
  if (f.key === 'units' && focus) {
    return {
      label: 'Unit dalam satu pakej',
      unit: 'unit',
      options: [1, 2, 5, 10],
      value: num(Math.floor(focus.stock / n)) + ' pakej',
      caption: `Ini yang paling banyak kita boleh buat dengan baki ${num(focus.stock, 3)} unit. Asingkan dulu stok yang dah ditempah di platform lain.`,
    }
  }
  return null
}

export function createMission({ b, topic, assignee, assigneeName = '', variant, n, at, note = '' }) {
  const d = discussion(b, topic)
  const test = sensitivity(b, d, n)
  const alt = variant === 1
  const costs = topic === 'audit' && alt
  return {
    ...d.f,
    at,
    filter: b.filter,
    days: b.days,
    span: b.span,
    oldSpan: b.oldSpan,
    assigned: assignee,
    assigneeName,
    method: alt ? d.option : d.check,
    action: alt ? d.alternative : d.f.action,
    tasks: alt ? d.other : d.tasks,
    checked: [],
    done: false,
    note,
    caveat: d.caveat,
    scenario: test ? `${test.label} · ${n} ${test.unit} → ${test.value}. ${test.caption}` : '',
    start: b.stop + DAY,
    due: b.stop + (b.days + 1) * DAY,
    destination: landing(topic, b),
    ...(costs
      ? {
          title: 'Semak belanja operasi',
          key: 'expenses',
          baseline: b.spend.reduce((n, e) => n + e.orders, 0),
          unit: 'rekod belanja',
          caveat: 'Banyak atau sikit rekod tak semestinya ada masalah. Semak bukti bayaran satu per satu.',
          check: 'Bandingkan bilangan rekod belanja dan semak kalau ada belian yang dikira dua kali.',
          destination: { page: 'expenses', workspace: b.filter.toLowerCase(), query: '' },
        }
      : {}),
  }
}

// Sales history spans 60 days on the server. After that, we can show a saved
// review but cannot recover a missing day or a historical stock balance.
export function followUp(data, at, r) {
  const balance = r.key === 'stock' || r.key === 'packs' || r.key === 'available'
  const due = at >= r.due
  const expired = !balance && due && r.start < at - 60 * DAY
  const matched = !balance && due && !expired
  const read = analyse(data, matched ? r.due : at, r.days, r.filter)
  const result = measure(read, r)
  const reason = balance
    ? 'Baki stok ikut semakan terbaru. Kita tak ada baki lama untuk tarikh tertentu.'
    : matched
      ? 'Kiraan untuk tempoh penuh selepas mesyuarat. Hari mesyuarat tak dikira.'
      : expired
        ? 'Tempoh asal dah melebihi had 60 hari. Ini angka terbaru, jadi kita tak boleh gunakannya untuk menilai ujian asal.'
        : 'Belum cukup hari. Angka terbaru ni mungkin masih termasuk sebahagian daripada tempoh asal.'
  return {
    ...result,
    change: matched || balance ? result.change : 'Belum boleh dibandingkan',
    span: balance ? 'Stok sekarang' : read.span,
    matched,
    expired,
    balance,
    reason,
    full: due,
  }
}
export function reviewedResult(result, at) {
  if (!result?.ready || !result.full || result.expired) return null
  const { span, actual, change, baseline, matched, balance } = result
  return { span, actual, change, baseline, matched, balance, at }
}
export function noteText(r, team) {
  const who = team[r.assigned]
  const when = (t) => new Date(t).toLocaleString('ms-MY', { timeZone: 'Asia/Kuala_Lumpur' })
  const saved = r.outcome
  return [
    'MR / RAR · Minit mesyuarat',
    `Seremban, ${when(r.at)}`,
    r.title,
    'Bahagian · ' + (r.filter === 'all' ? 'MR dan RAR' : r.filter),
    'Tempoh · ' + r.span + ' dan ' + r.oldSpan,
    '',
    'Apa yang kita tahu',
    r.evidence,
    r.caveat,
    '',
    'Keputusan · ' + r.method,
    r.action,
    ...(r.scenario ? ['Contoh kiraan · ' + r.scenario] : []),
    '',
    `Diuruskan oleh ${r.assigneeName || who?.name || 'pengarah'}`,
    ...r.tasks.map((t, i) => `${r.checked.includes(i) ? '✓' : '□'} ${t}`),
    '',
    'Mula ' + formatDay(r.start) + ' · Semak ' + formatDay(r.due),
    r.check,
    ...(r.note ? ['', 'Pesanan pengarah', r.note] : []),
    ...(saved
      ? [
          '',
          'Semakan pada ' + when(saved.at),
          saved.span + ' · ' + saved.baseline + ' → ' + saved.actual + ' (' + saved.change + ')',
        ]
      : []),
    ...(r.review ? ['', 'Catatan susulan', r.review] : []),
    '',
    r.done ? 'Tugasan dah selesai.' : 'Tugasan masih terbuka.',
    'Keputusan dalam pejabat ni tak mengubah stok, jualan atau iklan secara automatik.',
  ].join('\n')
}
