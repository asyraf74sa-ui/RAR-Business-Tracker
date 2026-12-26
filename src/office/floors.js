// Coordinates are authored in the perspective of each high-resolution background.
// The selectable area and approach point are independent from walkable ground.
// This lets someone seated behind a counter remain accessible.
export const WIDTH = 1672,
  HEIGHT = 941,
  STEP = 10
export const NIGHT_AT = 1120
export const nightScene = (minute, mode = 'auto') => mode === 'night' || (mode !== 'day' && minute >= NIGHT_AT)
export const roomArt = (floor, minute, mode) =>
  `/rooms/${String(floor).padStart(2, '0')}${nightScene(minute, mode) ? '-malam' : ''}.webp`
export const ENTRY = [837, 844]
export const PLACES = {},
  BLOCKS = {},
  MASKS = {},
  WINDOWS = {},
  LIFTS = {},
  BOUNDS = {}
export const CAFE = [],
  MATS = []
export const MEETING = [
  [190, 618],
  [1484, 382],
  [373, 534],
  [203, 394],
  [497, 534],
  [635, 534],
  [768, 534],
  [891, 534],
  [1007, 534],
  [1120, 534],
  [1232, 534],
  [1349, 534],
  [321, 704],
  [472, 704],
  [625, 704],
  [771, 704],
  [906, 704],
  [1038, 704],
  [1168, 704],
  [1302, 704],
  [1435, 704],
]
// Two facilitators stand at the whiteboard and the presentation screen.
export const backRow = [373, 497, 635, 768, 891, 1007, 1120, 1232, 1349]
export const frontRow = [321, 472, 625, 771, 906, 1038, 1168, 1302, 1435]
export const hosts = [1, 3]
export const WUDU = [
  [292, 479],
  [351, 453],
  [399, 430],
  [412, 393],
]
export const cafeDirection = (point) =>
  CAFE.some(([x, y], i) => i % 4 >= 2 && x === point[0] && y === point[1]) ? 'up' : 'front'
function room(n, top, lift, door, windows = []) {
  const list = (PLACES[n] = [])
  const obstacles = (BLOCKS[n] = [])
  const masks = (MASKS[n] = [])
  WINDOWS[n] = windows
  BOUNDS[n] = [55, top, WIDTH - 55, 907]
  LIFTS[n] = lift
  function obj(kind, action, label, rect, point, props = {}) {
    const [x1, y1, x2, y2] = rect
    const o = {
      id: `${n}-${kind}-${list.length}`,
      floor: n,
      kind,
      label,
      action,
      x: (x1 + x2) / 2,
      y: y2,
      width: x2 - x1,
      height: y2 - y1,
      rect,
      point: point || [(x1 + x2) / 2, Math.min(900, y2 + 38)],
      ...props,
    }
    list.push(o)
    return o
  }
  function stop(...r) {
    obstacles.push(r)
  }
  function mask(depth, ...shape) {
    masks.push({ depth, shape })
  }
  function pot(x, y, point, r = 47, h = 145) {
    obj('plant', 'water', 'Pokok hiasan', [x - r, y - h, x + r, y], point)
  }
  function cup(rect, p) {
    obj('coffee', 'drink', 'Sudut minuman', rect, p)
  }
  function light(rect, p) {
    obj('lamp', 'lamp', 'Lampu', rect, p)
  }
  function clock(x, y, r, p, action = 'clock') {
    obj('clock', action, 'Jam Malaysia', [x - r - 10, y - r - 10, x + r + 10, y + r + 10], p, {
      clock: [x, y, r],
    })
  }
  function sofa(rect, point, dir = 'front', name = 'Sofa empuk', seat = point) {
    return obj('sofa', 'sofa', name, rect, point, { seat, dir })
  }
  function tv(rect, point, action = 'stats', name = 'Papan prestasi') {
    obj('screen', action, name, rect, point, { display: rect })
  }
  function printer(rect, p) {
    obj('printer', 'print', 'Mesin cetak', rect, p)
  }
  obj('lift', 'lift', 'Lif utama', door, lift)
  return { obj, stop, mask, pot, cup, light, clock, sofa, tv, printer }
}
{
  const { obj, stop, mask, pot, sofa, light, clock } = room(
    1,
    428,
    [130, 479],
    [39, 203, 173, 461],
    [
      [350, 0, 659, 397],
      [1047, 0, 1390, 396],
    ]
  )
  obj('crest', 'vision', 'Impian MR / RAR', [699, 34, 1014, 306], [840, 540])
  obj('desk', 'agent', 'Kaunter depan', [567, 316, 830, 482], [692, 530], {
    person: 1,
    seat: [779, 468],
    display: [705, 335, 766, 370],
  })
  obj('desk', 'agent', 'Kaunter pesanan', [889, 312, 1125, 482], [981, 526], {
    person: 2,
    seat: [932, 468],
    display: [947, 335, 1006, 370],
  })
  obj('bell', 'reception', 'Loceng kaunter', [830, 335, 889, 391], [855, 527])
  obj('tank', 'fish', 'Akuarium tropika', [194, 229, 337, 415], [285, 460])
  obj('award', 'award', 'Galeri pencapaian', [1402, 169, 1515, 456], [1334, 500])
  obj('post', 'mail', 'Peti surat', [1518, 321, 1670, 461], [1477, 506])
  obj('pond', 'pond', 'Kolam koi', [1193, 557, 1598, 895], [1155, 640])
  sofa([0, 468, 328, 653], [331, 554], 'right', 'Sofa baldu', [151, 672])
  sofa([371, 473, 531, 623], [547, 616], 'left', 'Kerusi santai', [434, 638])
  sofa([277, 641, 518, 835], [565, 795], 'up', 'Kerusi santai', [395, 816])
  sofa([1522, 699, 1670, 929], [1152, 792], 'left', 'Bangku tepi kolam', [1574, 901])
  obj('lowTable', 'books', 'Majalah niaga', [198, 581, 411, 714], [525, 657])
  light([50, 604, 199, 852], [251, 849])
  clock(1365, 261, 26, [1349, 469])
  pot(571, 380, [526, 478], 77, 171)
  pot(1162, 398, [1218, 487], 71, 166)
  pot(1599, 565, [1437, 514], 69, 92)
  obj('entry', 'entrance', 'Pintu utama', [601, 894, 1131, 940], ENTRY)
  stop(570, 344, 1124, 487)
  stop(0, 582, 503, 807)
  stop(0, 486, 295, 608)
  stop(1185, 573, 1672, 936)
  stop(1397, 350, 1672, 454)
  mask(
    490,
    574,
    369,
    702,
    369,
    702,
    332,
    767,
    332,
    771,
    367,
    847,
    369,
    856,
    348,
    866,
    367,
    942,
    369,
    945,
    333,
    1009,
    333,
    1009,
    367,
    1130,
    368,
    1124,
    481,
    854,
    493,
    576,
    478
  )
  mask(719, 202, 642, 236, 608, 393, 584, 419, 598, 416, 698, 252, 726, 202, 704)
  mask(817, 283, 695, 462, 669, 509, 645, 505, 725, 487, 817, 334, 837, 285, 784)
  mask(
    850,
    53,
    672,
    67,
    630,
    105,
    607,
    147,
    609,
    166,
    662,
    128,
    662,
    127,
    713,
    183,
    723,
    184,
    827,
    129,
    854,
    47,
    822,
    50,
    722,
    94,
    714,
    92,
    671
  )
}
export const screenRects = [
  [263, 351, 341, 393],
  [698, 351, 775, 393],
  [1158, 351, 1234, 393],
  [168, 564, 261, 614],
  [683, 564, 774, 614],
  [1208, 564, 1300, 614],
]
for (const n of [2, 3, 4]) {
  const { obj, stop, mask, pot, tv, cup, printer, light } = room(
    n,
    334,
    [128, 447],
    [31, 120, 170, 441],
    n === 4
      ? [
          [315, 40, 580, 291],
          [1089, 29, 1382, 297],
        ]
      : [
          [305, 0, 620, 275],
          [1071, 0, 1398, 275],
        ]
  )
  tv(n === 4 ? [704, 99, 966, 216] : [711, 75, 964, 200], [834, 355])
  pot(562, 300, [567, 350], 62, 151)
  pot(1096, 300, [1097, 350], 62, 155)
  const tech = n === 4,
    stock = n === 3
  const seats = tech
    ? [
        [407, 525],
        [844, 525],
        [1320, 525],
        [350, 788],
        [872, 788],
        [1411, 788],
      ]
    : [
        [397, 513],
        [846, 513],
        [1314, 513],
        [334, 767],
        [856, 767],
        [1390, 767],
      ]
  const centers = [375, 821, 1287, 309, 827, 1359]
  const lampXs = [491, 942, 1385, 452, 943, 1495]
  for (let j = 0; j < 6; j++) {
    const front = j >= 3,
      x = centers[j],
      w = front ? 184 : 150
    const y = front ? 741 : 494
    const rect = screenRects[j].slice()
    if (tech) {
      rect[0] -= 2
      rect[3] += 4
    }
    const seat = seats[j]
    obj('desk', 'agent', 'Meja kerja', [x - w, front ? 547 : 324, x + w, y + 19], [x, y + 44], {
      person: 3 + (n - 2) * 6 + j,
      seat,
      dir: 'left',
      display: rect,
    })
    if (!tech) light([lampXs[j] - 22, front ? 522 : 317, lampXs[j] + 22, front ? 611 : 392], [x, y + 40])
    stop(x - w + 3, y - (front ? 96 : 65), x + w - 3, y + 5)
    mask(
      y + 6,
      x - w,
      front ? 644 : 419,
      rect[0] - 3,
      front ? 614 : 394,
      rect[0] - 3,
      rect[1] - 2,
      rect[2] + 2,
      rect[1] - 2,
      rect[2] + 2,
      front ? 610 : 394,
      x + w,
      front ? 623 : 401,
      x + w,
      y,
      x - w,
      y
    )
    // The chair at the right edge of the workstation sits in front of its occupant.
    const [sx, sy] = seat
    mask(
      sy + 4,
      sx + 24,
      sy - 77,
      sx + 41,
      sy - 82,
      sx + 43,
      sy - 64,
      sx + 38,
      sy - 39,
      sx + 14,
      sy - 32,
      sx + 17,
      sy - 52
    )
  }
  if (stock) {
    obj('boxes', 'packages', 'Kotak stok', [1597, 331, 1672, 501], [1552, 543])
    obj('files', 'mail', 'Rekod bekalan', [174, 81, 288, 341], [282, 360])
    obj('scales', 'stats', 'Penimbang', [748, 185, 909, 292], [802, 358])
  } else if (tech) {
    obj('server', 'tasks', 'Pelayan', [177, 0, 318, 321], [340, 357])
    obj('camera', 'vision', 'Studio reka bentuk', [1400, 47, 1535, 270], [1310, 349])
    obj('audio', 'music', 'Fon kepala', [805, 346, 930, 410], [821, 546])
  } else {
    obj('files', 'books', 'Rak rujukan', [179, 69, 319, 243], [335, 356])
    cup([1390, 171, 1548, 333], [1392, 361])
  }
  obj('board', 'tasks', 'Papan tugasan', [n === 4 ? 420 : 12, 70, n === 4 ? 491 : 60, 261], [188, 443])
  printer([1541, 219, 1658, 373], [1490, 425])
  stop(0, 30, 247, 360)
  stop(1446, 140, 1672, 393)
}
{
  const { obj, stop, mask, cup, pot } = room(
    5,
    427,
    [128, 474],
    [43, 162, 149, 423],
    [
      [376, 0, 643, 123],
      [978, 0, 1306, 120],
    ]
  )
  cup([243, 183, 381, 350], [342, 445])
  obj('bar', 'menu', 'Menu kafe', [447, 268, 1267, 405], [855, 452])
  obj('kitchen', 'daily', 'Istimewa hari ini', [507, 121, 1022, 269], [740, 453])
  obj('cakes', 'snack', 'Kuih dan manisan', [1029, 209, 1323, 331], [1173, 450])
  obj('fridge', 'drink', 'Peti sejuk', [1407, 148, 1555, 410], [1463, 455])
  obj('vend', 'snack', 'Mesin snek', [1552, 184, 1671, 454], [1563, 506])
  pot(1363, 356, [1338, 433], 53, 164)
  const tables = [
    [
      [374, 465, 677, 596],
      [469, 541],
      [605, 541],
      [441, 635],
      [586, 635],
    ],
    [
      [999, 461, 1304, 596],
      [1076, 537],
      [1199, 537],
      [1090, 635],
      [1224, 635],
    ],
    [
      [222, 689, 608, 866],
      [355, 775],
      [513, 775],
      [319, 912],
      [487, 912],
    ],
    [
      [1063, 687, 1446, 865],
      [1162, 775],
      [1318, 775],
      [1187, 912],
      [1347, 912],
    ],
  ]
  tables.forEach(([rect, a, b, d, e], j) => {
    const [x1, y1, x2, y2] = rect
    const near = j > 1
    const seats = [a, b, d, e]
    const point = [j % 2 ? x1 - 44 : x2 + 44, y2 - 6]
    CAFE.push(...seats)
    obj('dining', 'eat', 'Meja makan ' + (j + 1), [x1, y1 - 43, x2, e[1]], point, { seats })
    stop(x1 + 8, y2 - (near ? 142 : 92), x2 - 8, e[1] - 9)
    mask(y2 + 8, x1 + 21, y1, x2 - 25, y1, x2, y1 + 54, x2 - 23, y2, x1 + 34, y2, x1, y1 + 55)
    for (const [xx, yy] of [d, e]) {
      const w = near ? 60 : 49,
        h = near ? 126 : 106
      mask(yy + 6, xx - w, yy - h, xx + w, yy - h, xx + w - 5, yy - 50, xx - w + 6, yy - 50)
    }
  })
  stop(0, 651, 70, 828)
  stop(1600, 650, 1672, 828)
}
{
  const { obj, stop, mask, clock, pot, sofa } = room(
    6,
    368,
    [145, 555],
    [57, 187, 197, 503],
    [
      [505, 59, 752, 321],
      [1362, 45, 1621, 331],
    ]
  )
  obj('arch', 'prayer', 'Ruang solat', [905, 13, 1158, 339], [1001, 387])
  obj('wudu', 'wudu', 'Tempat wuduk', [223, 223, 427, 468], WUDU[0])
  obj('shoes', 'shoes', 'Rak kasut', [0, 447, 111, 674], [192, 625])
  obj('shelf', 'books', 'Rak bacaan', [776, 138, 902, 343], [791, 402])
  obj('shelf', 'books', 'Rak bacaan', [1170, 182, 1293, 345], [1241, 398])
  clock(1251, 74, 34, [1255, 385], 'quiet')
  pot(1591, 374, [1488, 398], 62, 160)
  sofa([0, 610, 150, 838], [213, 797], 'right', 'Bangku rehat', [82, 800])
  for (const [x, y] of [
    [743, 486],
    [945, 486],
    [1153, 486],
    [1353, 486],
    [682, 691],
    [946, 691],
    [1180, 691],
    [1445, 691],
  ]) {
    const p = [x, y]
    MATS.push(p)
    obj('mat', 'prayer', 'Sejadah', [x - 70, y - 117, x + 64, y + 39], p, { seat: p, dir: 'up' })
  }
  stop(435, 313, 502, 560)
  stop(0, 0, 207, 510)
  stop(0, 478, 122, 834)
  stop(212, 132, 402, 363)
  mask(564, 431, 0, 510, 0, 510, 450, 445, 563, 430, 565)
}
{
  const { obj, stop, mask, tv, pot, cup } = room(
    7,
    343,
    [116, 441],
    [34, 152, 169, 438],
    [
      [291, 0, 556, 301],
      [1138, 0, 1400, 304],
    ]
  )
  tv([629, 38, 1060, 261], [805, 375], 'meeting', 'Skrin pembentangan')
  obj('board', 'agenda', 'Papan agenda', [187, 155, 364, 380], [271, 400])
  obj('boardroom', 'meeting', 'Meja mesyuarat', [207, 432, 1528, 627], [833, 790])
  cup([1416, 164, 1578, 344], [1366, 367])
  obj('printer', 'minutes', 'Minit mesyuarat', [1581, 226, 1672, 400], [1515, 419])
  pot(379, 321, [414, 371], 65, 191)
  pot(1354, 321, [1350, 370], 67, 180)
  stop(237, 495, 1519, 666)
  mask(607, 211, 562, 271, 447, 306, 441, 1437, 441, 1463, 452, 1518, 591, 1500, 638, 235, 639)
  for (const x of frontRow) mask(718, x - 46, 589, x + 44, 589, x + 43, 660, x + 35, 674, x - 39, 674)
}
{
  const { obj, stop, mask, clock, pot, sofa, cup, printer, light } = room(
    8,
    340,
    [133, 485],
    [20, 156, 155, 461],
    [[476, 0, 1233, 277]]
  )
  obj('volume', 'library', 'Buku istimewa', [760, 299, 911, 415], [834, 524])
  obj('shelf', 'library', 'Rak buku peribadi', [1281, 19, 1466, 134], [1286, 436])
  obj('desk', 'desk', 'Meja pengarah', [567, 212, 1114, 463], [837, 514], {
    person: 0,
    seat: [834, 426],
    display: [659, 287, 734, 332],
    second: [953, 288, 1025, 331],
  })
  obj('screen', 'stats', 'Laporan pengarah', [171, 76, 332, 257], [360, 442], {
    display: [184, 126, 324, 214],
    slant: -0.23,
  })
  cup([208, 246, 314, 343], [262, 480])
  printer([314, 242, 407, 324], [402, 420])
  obj('award', 'award', 'Koleksi pencapaian', [348, 0, 478, 248], [471, 415])
  obj('tank', 'fish', 'Akuarium pengarah', [1260, 122, 1461, 348], [1280, 429])
  clock(1566, 120, 47, [1345, 455], 'focus')
  obj('vinyl', 'music', 'Pemain piring hitam', [1463, 215, 1669, 406], [1300, 456])
  obj('board', 'vision', 'Papan impian', [1303, 400, 1496, 804], [1184, 738])
  obj('pond', 'pond', 'Balkoni', [1521, 443, 1672, 750], [1523, 821])
  pot(527, 279, [499, 358], 61, 150)
  pot(1174, 290, [1172, 363], 61, 154)
  pot(1264, 726, [1161, 713], 67, 203)
  light([585, 252, 668, 354], [589, 527])
  light([2, 706, 114, 903], [620, 814])
  sofa([16, 472, 313, 708], [363, 528], 'right', 'Sofa tetamu', [179, 736])
  sofa([383, 727, 579, 902], [624, 806], 'up', 'Kerusi rehat', [475, 868])
  sofa([414, 511, 571, 641], [604, 595], 'left', 'Kerusi rehat', [495, 666])
  obj('lowTable', 'journal', 'Buku catatan', [256, 638, 489, 813], [619, 704])
  stop(603, 397, 1070, 463)
  stop(0, 574, 556, 941)
  stop(1220, 527, 1473, 792)
  stop(1529, 370, 1672, 782)
  stop(0, 0, 342, 425)
  stop(1322, 0, 1672, 387)
  mask(
    470,
    567,
    365,
    600,
    324,
    655,
    324,
    656,
    276,
    739,
    290,
    739,
    319,
    949,
    319,
    953,
    289,
    1031,
    278,
    1028,
    319,
    1085,
    320,
    1113,
    368,
    1073,
    407,
    1070,
    463,
    612,
    463,
    601,
    401
  )
  mask(834, 286, 753, 337, 650, 432, 631, 483, 667, 428, 801, 270, 809)
  mask(907, 380, 823, 519, 789, 560, 758, 565, 850, 530, 903, 438, 907, 384, 880)
}
{
  const { obj, stop, mask, tv, sofa, cup, light, pot } = room(
    9,
    376,
    [124, 451],
    [29, 155, 149, 429],
    [
      [415, 0, 664, 309],
      [1119, 0, 1519, 308],
    ]
  )
  obj('shelf', 'books', 'Perpustakaan', [136, 0, 370, 210], [345, 428])
  obj('tank', 'fish', 'Akuarium kelab', [163, 215, 299, 359], [292, 428])
  cup([299, 183, 508, 327], [445, 424])
  tv([744, 82, 1035, 232], [879, 406], 'cinema', 'Pawagam kecil')
  obj('vinyl', 'music', 'Pemain piring hitam', [1200, 194, 1486, 363], [1339, 394])
  obj('arcade', 'arcade', 'Mesin arked', [1502, 182, 1655, 403], [1562, 450])
  obj('ping', 'ping', 'Meja pingpong', [1151, 431, 1618, 771], [1102, 657])
  light([297, 368, 408, 459], [421, 419])
  pot(609, 327, [626, 395], 60, 169)
  pot(1141, 324, [1144, 407], 63, 169)
  sofa([32, 455, 377, 665], [305, 439], 'right', 'Sofa hijau', [229, 664])
  sofa([447, 426, 787, 580], [774, 408], 'front', 'Sofa perang', [599, 639])
  sofa([479, 661, 836, 858], [867, 776], 'up', 'Sofa krim', [664, 836])
  const a = sofa([117, 684, 279, 830], [442, 906], 'right', 'Kusyen jingga', [196, 828])
  const b = sofa([253, 751, 434, 870], [452, 906], 'right', 'Kusyen hijau', [332, 850])
  a.kind = 'bean'
  b.kind = 'bean'
  obj('table', 'snack', 'Snek', [284, 554, 621, 694], [859, 650])
  obj('files', 'books', 'Koleksi buku', [317, 610, 431, 668], [855, 674])
  stop(58, 484, 801, 860)
  stop(1184, 493, 1576, 740)
  stop(0, 701, 145, 941)
  mask(700, 276, 631, 376, 562, 508, 551, 601, 588, 608, 622, 392, 702, 283, 670)
  mask(863, 495, 762, 670, 704, 718, 653, 805, 629, 824, 661, 786, 761, 646, 840, 533, 861, 498, 831)
  mask(778, 1150, 437, 1410, 437, 1620, 655, 1611, 677, 1560, 773, 1290, 775, 1272, 658)
}
{
  const { obj, stop, mask, pot, sofa } = room(10, 346, [205, 458], [107, 195, 235, 426], [[536, 0, 1372, 323]])
  obj('pond', 'pond', 'Kolam koi', [555, 305, 1202, 564], [923, 625])
  sofa([636, 464, 929, 573], [781, 626], 'front', 'Bangku di kolam', [761, 612])
  sofa([304, 248, 576, 355], [409, 393], 'front', 'Anjung teduh', [402, 399])
  obj('telescope', 'view', 'Teleskop', [1109, 196, 1274, 359], [1247, 408])
  obj('bike', 'exercise', 'Basikal senaman', [1361, 261, 1544, 409], [1350, 445], { seat: [1436, 385] })
  obj('arcade', 'arcade', 'Permainan arked', [1549, 289, 1672, 526], [1509, 436])
  obj('garden', 'garden', 'Kebun herba', [5, 501, 393, 892], [493, 653])
  obj('tea', 'drink', 'Jus buah segar', [1353, 436, 1562, 685], [1309, 686])
  pot(757, 294, [563, 355], 93, 185)
  pot(106, 431, [192, 489], 74, 161)
  pot(1602, 687, [1583, 775], 57, 165)
  stop(577, 362, 1169, 566)
  stop(0, 555, 401, 941)
  stop(1357, 471, 1672, 695)
  stop(1342, 180, 1672, 393)
  stop(0, 36, 271, 400)
  mask(574, 617, 307, 844, 295, 1096, 350, 1176, 422, 1198, 510, 1117, 573, 637, 530)
  mask(710, 1365, 518, 1412, 452, 1520, 449, 1575, 529, 1564, 690, 1522, 703, 1376, 666)
}
export const ALL = Object.values(PLACES).flat()
export const DESKS = Array.from({ length: 21 }, (_, id) => ALL.find((o) => o.person === id))
export const stations = (floor, action) => PLACES[floor].filter((o) => o.action === action)
export function placeAt(floor, x, y) {
  return PLACES[floor]
    .filter((o) => {
      const [left, top, right, bottom] = o.rect
      return x >= left && x <= right && y >= top && y <= bottom
    })
    .sort((a, b) => a.width * a.height - b.width * b.height)[0]
}
export const roomScale = (floor, y) => {
  const max = [0, 355, 247, 247, 247, 287, 293, 255, 350, 333, 285][floor]
  return max * (0.63 + 0.37 * Math.min(1, y / 940))
}
