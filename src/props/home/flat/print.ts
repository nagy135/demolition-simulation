import type { Vec3 } from '../../../contracts'
import { rng } from '../../../math'
import { MAT, fbm, type Geo, type Paint } from '../../geo'
import { image, leaf, plain, wenge } from './kit'

// The film on the door between kitchen and bathroom, drawn on a sheet of this size from its upper left corner.
const W = 558,
  H = 1290
type Stroke = [x: number, y: number, width: number][]

const taupe = plain(0xa08467),
  dusk = plain(0x78614c),
  cream = plain(0xddd0b8),
  sand = plain(0xc4b196),
  pale = plain(0xeae5da),
  petal = plain(0xefe7d2),
  ink = plain(0x38292a),
  bark = plain(0x49322d),
  deep = plain(0x3b2625)

/** A door with its print on the face towards +z, hinged at the origin. */
export function printed(g: Geo, w: number, h: number) {
  leaf(g, wenge, w, h, wenge, [-1])
  const foot = 0.012,
    at = (x: number, y: number, layer: number): Vec3 => [
      (Math.min(W - 3, Math.max(3, x)) / W) * w,
      foot + (1 - Math.min(H - 3, Math.max(3, y)) / H) * (h - foot),
      0.0202 + layer * 0.0004,
    ]
  const area = (p: Paint, layer: number, points: [number, number][]) => {
    let turn = 0
    points.forEach(([x, y], i) => {
      const [X, Y] = points[(i + 1) % points.length]
      turn += x * Y - X * y
    })
    const ps = points.map(([x, y]) => at(x, y, layer))
    g.poly(p, turn > 0 ? ps.reverse() : ps)
  }
  /** A line through the given points whose width swells and tapers. */
  const brush = (p: Paint, layer: number, s: Stroke, n = 7) => {
    const line: Stroke = []
    for (let i = 0; i + 1 < s.length; i++) {
      const [a, b, c, d] = [s[Math.max(0, i - 1)], s[i], s[i + 1], s[Math.min(s.length - 1, i + 2)]]
      for (let k = i ? 1 : 0; k <= n; k++) {
        const t = k / n
        line.push(
          [0, 1, 2].map(
            m => 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t ** 3),
          ) as [number, number, number],
        )
      }
    }
    const rim = line.map(([x, y, width], i) => {
      const [X, Y] = line[Math.min(i + 1, line.length - 1)],
        [u, v] = line[Math.max(0, i - 1)],
        l = Math.hypot(X - u, Y - v) || 1,
        e = Math.max(0.6, width / 2)
      return [
        [x - ((Y - v) / l) * e, y + ((X - u) / l) * e],
        [x + ((Y - v) / l) * e, y - ((X - u) / l) * e],
      ] as [number, number][]
    })
    for (let i = 0; i + 1 < rim.length; i++) area(p, layer, [rim[i][0], rim[i + 1][0], rim[i + 1][1], rim[i][1]])
  }
  const disc = (p: Paint, layer: number, x: number, y: number, r: number) =>
    area(p, layer, Array.from({ length: 12 }, (_, i): [number, number] => [x + r * Math.cos(i * 0.5236), y + r * Math.sin(i * 0.5236)]))
  const r = rng(173)
  const blot = (p: Paint, layer: number, x: number, y: number, a: number, b: number) =>
    area(
      p,
      layer,
      Array.from({ length: 11 }, (_, i): [number, number] => {
        const k = 0.6 + 0.5 * r()
        return [x + a * k * Math.cos(i * 0.5712), y + b * k * Math.sin(i * 0.5712)]
      }),
    )

  // old plaster: brown above, flaking away to cream
  const mix = (a: Paint, b: Paint, t: number): [number, number, number] => [a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t]
  image(g, MAT.WALL, 56, 132, (u, v) => at(u * W, (1 - v) * H, 0), (u, v) => {
    const y = (1 - v) * H,
      flaw = fbm(u * 9, v * 20, 31),
      edge = 350 - 46 * u + 210 * (fbm(u * 5, v * 11, 41) - 0.5),
      old = Math.max(0, Math.min(1, (edge - y) / 16 + 0.5)),
      low = mix(plain(0xd6c4a6), plain(0xf7f1e4), Math.max(0, Math.min(1, (flaw - 0.42) * 7))),
      high = mix(taupe, dusk, Math.max(0, Math.min(1, u * 1.1 - y / 420 + flaw - 0.3)))
    return low.map((w, i) => ((w + (high[i] - w) * old) * (0.93 + 0.14 * fbm(u * 40, v * 90, 51))) / 255) as Vec3
  })
  for (let i = 0; i < 120; i++) {
    const x = r() * W,
      y = 40 + r() * 290
    blot(pale, 1.8, x, y, 1.5 + r() * 5, 1.5 + r() * (i % 3 ? 4 : 12))
  }
  // scratches and a crossing of two strips
  brush(pale, 2, [[6, 105, 3], [60, 92, 6], [110, 72, 4], [150, 52, 2]], 4)
  brush(pale, 2, [[200, 112, 5], [250, 124, 12], [330, 116, 10], [420, 118, 9], [478, 126, 5]], 4)
  brush(pale, 2, [[488, 128, 8], [520, 142, 18], [552, 150, 12]], 4)
  brush(pale, 2.2, [[361, 66, 9], [360, 180, 7], [362, 320, 8]], 3)
  brush(pale, 2.2, [[497, 56, 4], [502, 100, 9], [499, 138, 5]], 3)
  brush(pale, 2, [[300, 255, 3], [335, 290, 12], [362, 318, 16]], 4)
  // two thin curls
  const ring: Stroke = [[345, 335, 5], [366, 347, 5], [368, 376, 6], [347, 400, 7], [318, 405, 6], [284, 380, 7], [264, 330, 8], [274, 275, 7], [310, 237, 6], [365, 223, 6], [430, 236, 6], [486, 285, 7], [516, 345, 7], [518, 410, 6], [500, 462, 6], [476, 502, 5], [448, 545, 4]]
  brush(ink, 3, ring)
  disc(ink, 3.4, 345, 336, 10)
  brush(ink, 3, [[0, 584, 4], [42, 577, 6], [92, 591, 6], [136, 626, 5], [160, 672, 4], [166, 712, 2]])
  brush(ink, 3, [[9, 694, 4], [24, 680, 5], [42, 692, 6], [42, 720, 6], [22, 738, 5], [3, 738, 4]])

  // dark ground from which the pale leaves are cut
  area(bark, 3, [[196, 742], [250, 690], [330, 640], [430, 600], [W, 600], [W, H], [0, H], [0, 1010], [60, 985], [120, 900], [186, 850]])
  for (let i = 0; i < 16; i++) blot(deep, 3.4, 150 + r() * 400, 800 + r() * 460, 14 + r() * 46, 10 + r() * 34)
  // small flowers in its shade on the left
  for (let i = 0; i < 13; i++) {
    const x = 24 + ((i * 97) % 250),
      y = 752 + ((i * 61) % 125),
      s = 13 + r() * 13
    for (let k = 0; k < 9; k++) {
      const a = k * 0.698 + i
      brush(i % 3 ? pale : plain(0x6e625c), 4 + (i % 2) * 0.4, [[x, y, 2], [x + s * 0.6 * Math.cos(a), y + s * 0.6 * Math.sin(a), 8], [x + s * Math.cos(a), y + s * Math.sin(a), 2]], 2)
    }
    disc(ink, 4.8, x, y, 3)
  }
  for (let i = 0; i < 70; i++) blot(i % 2 ? pale : deep, 4.6, 4 + r() * 300, 740 + r() * 190, 2 + r() * 4, 2 + r() * 6)
  for (const x of [20, 46, 75, 108, 150]) brush(pale, 4, [[x, 900 + (x % 30), 3], [x + 8, 960, 9], [x - 4, 1010, 3]], 3)

  // plume: curled leaves that grow out of one another
  const plume: Stroke[] = [
    [[362, 447, 4], [408, 462, 26], [434, 500, 46], [424, 552, 46], [384, 588, 30], [330, 606, 8]],
    [[304, 545, 8], [287, 528, 14], [294, 499, 16], [322, 487, 24], [352, 502, 42], [366, 545, 52], [334, 592, 42], [282, 636, 38], [230, 690, 34], [196, 745, 26], [184, 800, 12]],
    [[440, 578, 8], [480, 556, 38], [526, 552, 36], [556, 560, 16]],
    [[432, 590, 8], [484, 602, 42], [530, 618, 34], [556, 640, 12]],
    [[424, 592, 8], [462, 636, 40], [496, 690, 26], [514, 728, 4]],
  ]
  for (const s of plume) brush(bark, 4, s)
  brush(cream, 5, [[178, 742, 5], [236, 664, 8], [326, 608, 8], [440, 582, 5], [520, 590, 2]])
  brush(cream, 5, [[432, 585, 3], [480, 575, 5], [545, 582, 2]])
  brush(cream, 5, [[420, 592, 3], [470, 628, 5], [505, 690, 2]])
  brush(cream, 5, [[405, 470, 2], [425, 520, 4], [405, 585, 3]])
  brush(cream, 5, [[330, 505, 2], [352, 540, 5], [330, 596, 3]])
  // curls in the cream showing between them
  brush(cream, 5, [[296, 690, 6], [330, 656, 20], [366, 676, 26], [360, 728, 30], [312, 762, 24], [250, 778, 8]])
  brush(bark, 5.4, [[330, 700, 8], [322, 680, 9], [302, 680, 10], [296, 704, 12], [314, 728, 13], [350, 722, 14], [372, 690, 10], [366, 650, 4]])
  brush(cream, 5, [[558, 850, 5], [530, 764, 16], [482, 712, 28], [430, 716, 36], [386, 758, 28], [342, 800, 18], [296, 820, 5]])
  brush(cream, 5, [[478, 846, 6], [480, 800, 16], [450, 773, 20], [414, 790, 16], [402, 836, 5]])
  brush(cream, 5, [[250, 790, 4], [226, 750, 16], [262, 700, 20], [300, 660, 6]])
  brush(cream, 5, [[190, 880, 4], [226, 838, 14], [290, 842, 16], [330, 880, 4]])
  for (const [x, y, Y] of [[330, 490, 850], [412, 590, 900], [196, 740, 930]]) brush(pale, 5.8, [[x, y, 3], [x + 3, (y + Y) / 2, 5], [x - 2, Y, 2]], 3)

  // the big blossom
  const heart: [number, number] = [344, 972]
  for (const [x, y, fat, bend] of [
    [220, 902, 54, -34],
    [418, 812, 60, -20],
    [532, 866, 58, -30],
    [236, 962, 44, 22],
    [300, 868, 44, 14],
    [452, 1040, 62, 36],
  ]) {
    const [X, Y] = heart,
      l = Math.hypot(x - X, y - Y),
      mid = (t: number, width: number): [number, number, number] => [X + (x - X) * t - ((y - Y) / l) * bend * Math.sin(t * 3.14), Y + (y - Y) * t + ((x - X) / l) * bend * Math.sin(t * 3.14), width]
    brush(deep, 6, [mid(0, 8), mid(0.3, fat * 0.72 + 8), mid(0.62, fat + 9), mid(0.88, fat * 0.5 + 8), mid(1.03, 4)])
    brush(petal, 6.4, [mid(0.02, 4), mid(0.3, fat * 0.72), mid(0.62, fat), mid(0.88, fat * 0.5), mid(1, 1)])
    brush(sand, 6.8, [mid(0.05, 5), mid(0.4, 5), mid(0.78, 1)], 4)
  }
  disc(deep, 7.2, heart[0], heart[1], 9)

  // white swirls at the foot
  const swirl: Stroke = Array.from({ length: 19 }, (_, i) => {
    const a = 2.2 - i * 0.6,
      d = 12 + i * 7.2
    return [452 + d * Math.cos(a), 1112 + d * 0.86 * Math.sin(a), 9 + 19 * Math.sin((i / 18) * 3.14)]
  })
  brush(pale, 6, swirl, 5)
  for (const s of [
    [[28, 950, 6], [44, 1010, 46], [64, 1090, 64], [92, 1160, 58], [150, 1214, 44], [250, 1244, 36], [380, 1250, 28], [500, 1228, 16], [556, 1200, 5]],
    [[92, 1012, 6], [142, 988, 26], [212, 1002, 36], [266, 1046, 34], [290, 1100, 8]],
    [[126, 1066, 5], [182, 1046, 20], [236, 1076, 26], [262, 1130, 7]],
    [[146, 1118, 5], [196, 1108, 18], [246, 1146, 26], [316, 1188, 22], [392, 1206, 6]],
    [[70, 1272, 6], [180, 1272, 16], [330, 1284, 12], [460, 1276, 4]],
    [[300, 1010, 5], [330, 1050, 18], [326, 1110, 22], [290, 1150, 6]],
  ] as Stroke[])
    brush(pale, 6, s)
  for (const s of [
    [[60, 1000, 3], [92, 1100, 9], [150, 1180, 10], [250, 1222, 8], [380, 1234, 3]],
    [[130, 996, 2], [200, 1014, 7], [256, 1062, 3]],
    [[40, 1180, 4], [70, 1212, 14], [110, 1244, 4]],
  ] as Stroke[])
    brush(deep, 6.4, s)
}
