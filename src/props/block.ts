import type { Vec3 } from '../contracts'
import { rng } from '../math'
import { flatRoof, house, letters, pitched, row, style, type Style } from './buildings'
import { CAR_BOX, car, someCar } from './cars'
import { F, Geo, MAT, fbm, noise, paint, pick, shade, span, type Paint, type Rand } from './geo'
import { ASPHALT, KERB, LINE, patch } from './ground'
import { land } from './home'
import { Forest, hedge, tuft } from './nature'
import { GALV, lampPost, wheelie } from './street'
import { boards } from './suburb'

// What lies across the street from the orange house, from the parking bays up to the long row of flats 158 m away. Places and
// sizes are estimated. x runs along the street, z away from the house, which looks at all of this.

type P2 = [number, number]

// tiles are red by themselves: what is grey or brown has to take that away
const GREY = 0x86b4e0, SLATE = 0x74b0ee, BROWN = 0x98a8b8, ORANGE = 0xffe0c0, RED = 0xe8a8a0
const WHITE = 0xf0eeea, BEIGE = 0xe6d8bc, CREAM = 0xf0e4b8, PALE = 0xdcd8d0
const RAW = paint(MAT.CONCRETE, 0xbab6a2), TAR = paint(MAT.ASPHALT, 0xa8a49e), GRASS = paint(MAT.GRASS, 0xdcccb0), DUST = paint(MAT.DIRT, 0x80807c)

/** The run-up of the car that jumps into the house: nothing may stand here then, and the ground is heaped up to the height
 *  the ramp begins at. */
const LANE = { x: 2.3, wide: 2.9, x0: -1.4, x1: 8.8, z: 47, high: 1.3 }
const heap = (x: number, z: number) => {
  const side = Math.min(1, Math.max(0, (LANE.wide + 2.2 - Math.abs(x - LANE.x)) / 2.2)), u = Math.min(1, Math.max(0, (z - 18.2) / 6.3)), v = Math.min(1, Math.max(0, (LANE.z - z) / 5))
  return (LANE.high - land(x, z)) * side * side * (3 - 2 * side) * u * u * (3 - 2 * u) * v * v * (3 - 2 * v)
}

/** A band along a line on the land: roads, pavements. `off` moves it sideways, to +z for a line towards +x. */
function band(g: Geo, p: Paint, line: P2[], w: number, lift: number, off = 0, step = 5) {
  const at: [number, number, number, number][] = [] // place and direction
  for (let k = 0; k + 1 < line.length; k++) {
    const [a, b] = [line[k], line[k + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / step))
    for (let i = k ? 1 : 0; i <= n; i++) { const t = i / n; at.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0, 0]) }
  }
  at.forEach((q, i) => { const a = at[Math.max(0, i - 1)], b = at[Math.min(at.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); q[2] = (b[0] - a[0]) / l; q[3] = (b[1] - a[1]) / l })
  const P: Vec3[] = [], rows = w > 3 ? 3 : 2
  for (let j = 0; j < rows; j++) for (const [x, z, dx, dz] of at) { const s = off + w * (0.5 - j / (rows - 1)), X = x - dz * s, Z = z + dx * s; P.push([X, land(X, Z) + lift, Z]) }
  g.rnd = 60
  g.sheet(at.length, rows, P, () => p, undefined, (i, j) => 0.95 + 0.14 * noise(i * 0.7, j * 1.3 + w, 7))
}
/** Ground laid on the land, `rag`: with a broken edge. */
function yard(g: Geo, p: Paint, x0: number, z0: number, x1: number, z1: number, lift: number, cell = 4, slant = 0, rag = 0) {
  const n = Math.max(1, Math.round((x1 - x0) / cell)), m = Math.max(1, Math.round((z1 - z0) / cell)), P: Vec3[] = []
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, z = z1 - ((z1 - z0) * j) / m + slant * (x - x0), ex = i === 0 || i === n ? rag : 0, ez = j === 0 || j === m ? rag : 0, X = x + ex * (noise(x * 0.7, z * 1.9, 31) * 2 - 1), Z = z + ez * (noise(x * 1.9, z * 0.7, 32) * 2 - 1); P.push([X, land(X, Z) + lift, Z]) }
  g.rnd = 70
  g.sheet(n + 1, m + 1, P, () => p, undefined, (i, j) => 1 + 0.2 * fbm(i * cell / 7, j * cell / 7, 5))
}

const plaster = (c: number) => paint(MAT.PLASTER, c)
const dress = (wall: number, frame = 0xf4f4f0, seed = 0): Style => style(rng(7), { wall: plaster(wall), trim: plaster(0xe8e4dc), frame: plaster(frame), kind: 'punched', storey: 2.75, groundH: 2.85, ground: 'flat', bands: false, shutters: 0.1, seed: 2048 * seed })

// ---- flats

interface Row { /** both ends of the front, that with the larger x first */ from: P2; to: P2; deep: number; storeys: number; wall: (section: number, storey: number) => number; stair: (section: number) => number; base?: number; loggias?: boolean }
const STOREY = 2.8, BASE = 2.7

/** A long house of concrete panels, whose sections all have a staircase in the middle. It faces the orange house. */
function flats(g: Geo, r: Rand, o: Row) {
  const dx = o.to[0] - o.from[0], dz = o.to[1] - o.from[1], L = Math.hypot(dx, dz), n = Math.round(L / 13.4), W = L / n, s = 1.9, half = (W - s) / 2, H = BASE + o.storeys * STOREY + 0.45
  const y = Math.min(land(...o.from), land(...o.to)), looks = new Map<number, Style>(), look = (c: number) => looks.get(c) ?? (looks.set(c, dress(c)), looks.get(c)!)
  const far = Math.hypot((o.from[0] + o.to[0]) / 2, (o.from[1] + o.to[1]) / 2) > 185 ? 3 : 2
  const win = (x: number, w: number, a = 0.85, b = 2.25, t: 'win' | 'door' | 'garage' | 'french' = 'win') => ({ x0: x, x1: x + w, a, b, t })
  const base = o.base ?? 0xb8b4ac, slab = plaster(0xd8d6ce), frame = plaster(0xf0f0ec)
  g.at(o.from[0], y, o.from[1], Math.atan2(-dz, dx), () => {
    for (const back of [false, true]) g.at(back ? L : 0, 0, back ? -o.deep : 0, back ? Math.PI : 0, () => {
      for (let k = 0; k < n; k++) for (const [x, w, stairs] of [[0, half, 0], [half, s, 1], [half + s, half, 0]] as const) g.at(k * W + x, 0, 0, 0, () => {
        const q = back ? n - 1 - k : k, body = (q * 37 + 11) & 255, loggia = o.loggias && !back && !stairs
        row(g, r, w, { y0: -1.2, y1: BASE, open: stairs ? [win(0.35, 1.2, 1.22, 3.4, 'door')] : [win(w * 0.1, w * 0.3, 2.3, 3.3), win(w * 0.6, w * 0.3, 2.3, 3.3)] }, look(stairs ? o.stair(q) : base), far, body)
        for (let i = 0; i < o.storeys; i++) {
          const y0 = BASE + i * STOREY, y1 = i === o.storeys - 1 ? H : y0 + STOREY, st = look(stairs ? o.stair(q) : o.wall(q, i))
          if (loggia) g.at(0, 0, -1.3, 0, () => row(g, r, w, { y0, y1, open: [win(w * 0.08, w * 0.34, 0.1, 2.3, 'french'), win(w * 0.56, w * 0.34, 0.8, 2.3)] }, st, far, body))
          else {
            const open = stairs ? [win(0.4, 1.1, 1, 2)] : [win(w * 0.07, w * 0.37), win(w * 0.56, w * 0.37)]
            row(g, r, w, { y0, y1, open }, st, far, body)
            // white frames, which the windows of distant walls lack
            if (!back) for (const h of open) for (const [a, b, c, d] of [[h.x0, h.x1, h.a, h.a + 0.09], [h.x0, h.x1, h.b - 0.07, h.b], ...[0, 1, 2, 3].map(j => { const x = h.x0 + ((h.x1 - h.x0 - 0.08) * j) / 3; return [x, x + 0.08, h.a + 0.09, h.b - 0.07] })]) g.quad(frame, a, y0 + c, -0.04, b, y0 + c, -0.04, b, y0 + d, -0.04, a, y0 + d, -0.04, 0.85)
          }
          if (loggia) { // floor, and a parapet in front of it
            g.rnd = body
            g.box(slab, 0, y0 - 0.12, -1.3, w, y0 + 0.08, 0.02, F.PZ | F.PY | F.NY, 0.7)
            g.box(plaster(i % 2 ? 0x94a49a : 0xa4b0a6), 0.1, y0 + 0.08, -0.08, w - 0.1, y0 + 1.05, 0.05, F.PZ | F.PY | F.NZ, 0.85)
          }
        }
        if (loggia) for (const e of [0, w - 0.16]) g.box(slab, e, BASE, -1.3, e + 0.16, H, 0.04, F.PX | F.NX | F.PZ, 0.85)
        if (loggia) g.box(slab, 0, H - 0.35, -1.3, w, H, 0.04, F.PZ | F.NY, 0.7)
        if (stairs && !back) g.box(slab, -0.5, 2.75, 0, w + 0.5, 2.9, 1.5, F.ALL & ~F.NZ)
      })
    })
    // blank ends, roof with its parapet and the heads of the lifts
    for (const e of [0, 1]) { const c = look(o.stair(e ? n - 1 : 0)).wall; g.at(e ? L : 0, 0, e ? 0 : -o.deep, e ? Math.PI / 2 : -Math.PI / 2, () => { g.rnd = 80; g.quad(c, 0, -1.2, 0, o.deep, -1.2, 0, o.deep, H, 0, 0, H, 0, 0.8) }) }
    g.at(L / 2, 0, -o.deep / 2, 0, () => flatRoof(g, r, L, o.deep, H, look(o.wall(0, o.storeys - 1)), 2))
    for (let k = 0; k < n; k++) { const x = (k + 0.5) * W; g.box(look(PALE).wall, x - 1.8, H - 0.5, -o.deep * 0.62, x + 1.8, H + 1.7, -o.deep * 0.32, F.SIDES | F.PY, 0.7, TAR); for (const a of [-4.4, 3.6]) g.box(GALV, x + a, H - 0.5, -o.deep * 0.5, x + a + 0.7, H + 0.35, -o.deep * 0.5 + 0.7, F.SIDES | F.PY) }
  })
}

// ---- houses

/** x, z of the middle; length along the ridge, width across; ridge along z; storeys, roof, wall */
type Home = [number, number, number, number, 0 | 1, number, number, number]
const HOMES: Home[] = [
  // along the own street
  [-51, 28, 13.5, 11.5, 0, 1, SLATE, BEIGE], [-36, 26, 9, 9.5, 0, 1, ORANGE, WHITE], [-71, 23, 8, 6.5, 0, 1, GREY, PALE], [-104, 21, 11, 7, 0, 1, GREY, CREAM],
  [51, 21.5, 12, 7.5, 0, 1, ORANGE, BEIGE], [71, 35, 10, 9.5, 0, 2, RED, WHITE], [79, 46, 7, 6, 1, 1, ORANGE, BEIGE], [95, 34, 8, 6.5, 0, 1, GREY, WHITE], [107, 26, 11, 7, 1, 2, BROWN, PALE], [115, 23, 13, 6, 1, 1, ORANGE, BEIGE], [127, 24, 10, 8, 0, 2, GREY, WHITE],
  // in the gardens between the two streets
  [41, 32, 10.5, 8, 0, 1, ORANGE, WHITE], [57.5, 35, 9.5, 8, 1, 2, GREY, BEIGE], [43.5, 43.4, 8.6, 7, 1, 1, BROWN, CREAM], [59.5, 49.5, 10.5, 8, 0, 2, RED, WHITE], [22.5, 47.2, 9, 7.4, 1, 1, ORANGE, PALE], [66, 23, 9, 7.5, 0, 1, BROWN, CREAM], [84, 22.5, 9.5, 7.5, 0, 1, SLATE, WHITE],
  // on the near side of the street behind
  [-126, 53, 11, 9, 1, 2, RED, WHITE], [-86, 52, 11, 11, 1, 2, BROWN, CREAM], [-64, 55, 11, 7.5, 1, 1, BROWN, BEIGE], [-55.5, 56, 13.5, 8.5, 1, 2, BROWN, CREAM], [-44, 60, 12, 9.5, 1, 2, GREY, WHITE], [-30.5, 57, 13, 9.5, 1, 2, GREY, 0xf6f6f6], [-18, 59, 13, 9, 1, 2, ORANGE, BEIGE],
  [-3, 62, 11.5, 8.5, 0, 1, ORANGE, WHITE], [11.5, 64.5, 10.5, 8.5, 0, 1, ORANGE, PALE], [33.5, 63.5, 10.5, 9.5, 1, 2, GREY, 0xe6e4e4], [43, 63, 11, 5, 1, 1, BROWN, BEIGE], [52, 63.5, 11, 8.5, 1, 2, ORANGE, PALE], [75.5, 64.5, 9.5, 8, 1, 2, ORANGE, WHITE], [88.5, 62, 11.5, 10.5, 1, 2, RED, BEIGE], [103.5, 60.5, 15, 8, 1, 2, GREY, WHITE], [125, 57, 12, 10, 1, 2, SLATE, PALE],
  // on its far side
  [-121.5, 86, 11, 8.5, 1, 2, BROWN, WHITE], [-130, 101, 12, 10, 0, 2, 0xc8c8c8, PALE], [-62, 86.5, 11.5, 9.5, 0, 2, ORANGE, 0xc8d09c], [-45, 80, 9, 8, 0, 1, SLATE, BEIGE], [-46, 90.5, 10, 9, 0, 2, SLATE, CREAM], [-29.5, 91, 9.5, 7, 1, 1, ORANGE, WHITE], [-12, 95, 8, 6.5, 0, 1, GREY, WHITE], [102, 88, 10, 8, 0, 2, ORANGE, BEIGE], [114.5, 86, 9, 8.5, 0, 2, BROWN, WHITE],
]
/** Flat or low: sheds, garages, annexes. x, z, width, depth, height, turn, wall, roof. */
const SHEDS: [number, number, number, number, number, number, number, number][] = [
  [13.2, 35.5, 7.5, 5.2, 2.5, 0.16, 0xc8b49c, 0x8f8c8a], [9.9, 30.6, 5.6, 3.8, 2.1, 0.16, 0x8a6650, 0x7c7674], [16.2, 31.8, 3.6, 2.6, 1.9, 0.16, 0xb4aca0, 0xa4a8ac], [11.3, 47.5, 7, 6, 2.6, 0, PALE, 0x9a9c9e], [10.2, 55, 5, 6.5, 2.5, 0, BEIGE, 0x8c8a88],
  [31.5, 47.5, 6.4, 8, 2.7, 0, PALE, 0x9c9a98], [37.5, 23.5, 3.4, 6, 2.4, 0, BEIGE, 0x8a8886], [44.5, 51.5, 4.6, 5, 2.4, 0, CREAM, 0xb0a890], [23.5, 55.5, 4, 4.6, 2.2, 0, 0xa88870, 0x80a090], [86, 48, 5, 4.5, 2.4, 0, PALE, 0xa8a49c], [113, 60, 5, 6, 2.5, 0, BEIGE, 0x8c8884],
  [-97, 30.5, 5.4, 3.4, 2.2, 0, 0xb0a898, 0xa0a0a0], [-75, 30, 4, 2.4, 2.1, 0, 0xa88870, 0x8c6c64], [-103.5, 44, 3.4, 5, 2.2, 0, WHITE, 0xc0c4c8], [-118.5, 52, 6, 5.5, 2.5, 0, BEIGE, 0xa47868], [-56.5, 46.5, 6.5, 4, 2.4, 0, PALE, 0x9cb4c4], [-76.5, 46, 4, 5.5, 2.3, 0, 0xb8a898, 0xb0b4b8],
  [-29.5, 99, 6.5, 4.5, 2.5, 0, WHITE, 0xb4c8d4], [-12.5, 85, 6, 5, 2.4, 0, 0xb8b0a4, 0x908c8c], [4, 89, 7.4, 7, 3, 0.05, WHITE, 0xa4a4a8], [58, 95.5, 12.5, 9, 3.2, 0.08, 0xa8a49c, 0x6c7078], [82, 88, 9, 6, 2.8, 0, PALE, 0xa8b4bc], [-61, 77.5, 9, 4, 2.7, 0, BEIGE, 0xa08478],
]
/** Yards along x whose houses come down to the street behind in steps of terraces. */
const TERRACES = [-104.5, -86.5]

const lod = (x: number, z: number) => { const d = Math.hypot(x, z); return d < 45 ? 0 : d < 85 ? 1 : d < 130 ? 2 : 3 }

function homes(g: Geo, r: Rand) {
  for (const [i, [x, z, w, d, turned, storeys, roof, wall]] of HOMES.entries()) {
    const y = Math.min(...[-1, 1].flatMap(a => [-1, 1].map(b => land(x + (a * (turned ? d : w)) / 2, z + (b * (turned ? w : d)) / 2))))
    g.at(x, y, z, turned ? (i % 2 ? Math.PI / 2 : -Math.PI / 2) : z < 45 ? Math.PI : 0, () => house(g, r, { w, d, storeys, lod: lod(x, z), st: dress(wall, i % 3 ? 0xf2f2ee : 0x6a4a38, i), tile: roof, porch: i % 4 === 1 }))
  }
  for (const [x, z, w, d, h, turn, wall, roof] of SHEDS) g.at(x, land(x, z - d / 2) - 0.02, z, turn, () => {
    const W = plaster(wall), dark = paint(MAT.WOOD, 0x8c6a50), near = Math.hypot(x, z) < 45
    g.rnd = Math.floor(r() * 256)
    g.box(W, -w / 2, -0.3, -d / 2, w / 2, h, d / 2, F.SIDES, 0.65)
    g.box(dark, -w * 0.3, 0, -d / 2 - 0.02, -w * 0.3 + 0.95, 1.95, -d / 2, F.NZ | F.PX | F.NX | F.PY, 0.7); g.box(paint(MAT.METAL, 0x30363a), w * 0.1, 0.95, -d / 2 - 0.02, w * 0.1 + 0.9, 1.7, -d / 2, F.NZ | F.PX | F.NX | F.PY)
    // sheets laid to fall towards the street
    const R = plaster(near ? 0x7c7570 : roof), n = near ? Math.round(w / 0.9) : 1, a = -w / 2 - 0.25, u = (w + 0.5) / n
    for (let i = 0; i < n; i++) { const c = shade(R, near ? span(r, 0.86, 1.04) : 1), x0 = a + i * u, x1 = x0 + u - (near ? 0.015 : 0), zf = -d / 2 - 0.3, zb = d / 2 + 0.2, lo = h + 0.02, hi = h + 0.35
      g.quad(c, x0, hi, zb, x1, hi, zb, x1, lo, zf, x0, lo, zf); g.quad(shade(c, 0.7), x1, lo - 0.07, zf, x0, lo - 0.07, zf, x0, lo, zf, x1, lo, zf); g.quad(shade(c, 0.5), x1, hi - 0.07, zb, x0, hi - 0.07, zb, x0, lo - 0.07, zf, x1, lo - 0.07, zf) }
    for (const s of [-1, 1]) { const X = (s * w) / 2, t: Vec3[] = [[X, h - 0.05, -d / 2], [X, h - 0.05, d / 2], [X, h + 0.33, d / 2], [X, h + 0.03, -d / 2]]; g.poly(W, s < 0 ? t : t.reverse()) }
    g.quad(W, w / 2, h - 0.05, d / 2, -w / 2, h - 0.05, d / 2, -w / 2, h + 0.33, d / 2, w / 2, h + 0.33, d / 2); g.quad(W, -w / 2, h - 0.05, d / 2, w / 2, h - 0.05, d / 2, w / 2, h + 0.33, d / 2, -w / 2, h + 0.33, d / 2)
  })
  // five houses in a row, each a storey above the terrace of the one before, the last under a roof
  for (const x of TERRACES) {
    const w = 11.5, d = 7.6, st = dress(CREAM, 0x5c4032), rail = paint(MAT.WOOD, 0x6e4a38), win = (a: number, b: number, t: 'win' | 'french' = 'win') => ({ x0: a, x1: b, a: t === 'win' ? 0.9 : 0.08, b: 2.3, t })
    for (let k = 0; k < 4; k++) {
      const z = 76 + k * d, y = land(x, z), h = 3 + Math.min(k, 2) * 2.7, prior = k ? 3 + Math.min(k - 1, 2) * 2.7 - 1 : 0
      g.at(x, y, z, 0, () => {
        g.at(w / 2, 0, 0, Math.PI, () => { for (let s = 0, q = Math.max(0, h - 2.7 - 0.3); s < 1; s++) { if (q > 0.5) row(g, r, w, { y0: Math.min(prior, q) - 0.3, y1: q, open: [] }, st, 2, 90); row(g, r, w, { y0: q > 0.5 ? q : 0, y1: h, open: [win(1, 4.6, 'french'), win(6.4, 8), win(8.8, 10.4)] }, st, 2, 90) } })
        for (const s of [0, 1]) g.at(s ? w / 2 : -w / 2, 0, s ? d : 0, s ? Math.PI / 2 : -Math.PI / 2, () => { for (let q = 0; q < h - 1; q += 2.7) row(g, r, d, { y0: q, y1: q + 2.7 > h - 1 ? h : q + 2.7, open: [win(2.8, 4.4)] }, st, 2, 90) })
        g.at(-w / 2, 0, d, 0, () => g.quad(st.wall, 0, 0, 0, w, 0, 0, w, h, 0, 0, h, 0))
        g.quad(paint(MAT.PAVING, 0xc8b8a4), -w / 2, h, d, w / 2, h, d, w / 2, h, 0, -w / 2, h, 0)
        // a parapet of brown boards round the terrace
        g.box(rail, -w / 2 - 0.05, h - 0.15, -0.05, w / 2 + 0.05, h + 0.95, 0.06, F.ALL, 0.9); for (const s of [-1, 1]) g.box(rail, s * (w / 2) - 0.05, h - 0.15, 0.06, s * (w / 2) + 0.05, h + 0.95, d, F.ALL, 0.9)
      })
    }
    g.at(x - 1, land(x, 106), 106.6, 0, () => house(g, r, { w: 13.5, d: 11, storeys: 3, lod: 2, st: dress(CREAM, 0x5c4032, 3), tile: BROWN }))
  }
}

// ---- just across the street

/** Lines painted flat on the ground, through these points. */
function mark(g: Geo, ps: P2[], w: number, y: number, c = shade(LINE, 0.9)) {
  for (let i = 0; i + 1 < ps.length; i++) {
    const [a, b] = [ps[i], ps[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (-(b[1] - a[1]) / l) * (w / 2), nz = ((b[0] - a[0]) / l) * (w / 2)
    g.quad(c, a[0] + nx, y, a[1] + nz, b[0] + nx, y, b[1] + nz, b[0] - nx, y, b[1] - nz, a[0] - nx, y, a[1] - nz)
  }
}
const arc = (x: number, z: number, r: number, a: number, b: number, n = 14): P2[] => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [x + Math.cos(t) * r, z + Math.sin(t) * r] })

/** Somebody in a wheelchair, upright for those who stand at -y; laid down by `put`. */
const WHEELCHAIR: [P2[], number][] = [[arc(0, -0.17, 0.27, 2.5, 6.1), 0.065], [[[-0.06, 0.34], [-0.04, 0.02], [0.2, 0.02], [0.3, -0.3], [0.4, -0.27]], 0.085], [[[-0.05, 0.2], [0.17, 0.2]], 0.06], [arc(-0.07, 0.47, 0.035, 0, 6.28, 8), 0.075]]

function parkingSign(g: Geo, x: number, z: number, yaw: number, chair: boolean) {
  const blue = paint(MAT.METAL, 0x1f55b0), white = paint(MAT.PLASTER, 0xf6f6f4)
  g.at(x, 0, z, yaw, () => {
    g.tube(GALV, [0, 0, 0], [0, 3.1, 0], 0.03, 0.03, 10, true, 0.6)
    g.box(white, -0.3, 2.45, 0.03, 0.3, 3.05, 0.045); g.box(blue, -0.28, 2.47, 0.045, 0.28, 3.03, 0.048, F.PZ); letters(g, 'P', 0, 2.75, 0.048, 0.4, white, 0.004)
    if (!chair) { g.box(paint(MAT.METAL, 0xb4b8bc), -0.27, 3.12, -0.045, 0.27, 3.66, -0.03); g.tube(GALV, [0, 3.1, 0], [0, 3.7, 0], 0.03, 0.03, 10, true, 0.6); return }
    g.box(white, -0.3, 2.14, 0.03, 0.3, 2.42, 0.045)
    g.at(0, 2.27, 0.046, 0, () => { for (const [ps, w] of WHEELCHAIR) mark(g, ps.map(([a, b]): P2 => [a, -b]), w, 0.001, paint(MAT.PLASTER, 0x202224)) }, 0.22, 0, Math.PI / 2)
  })
}

function bays(g: Geo, r: Rand, forest: Forest, lane: boolean) {
  const z0 = 18.22, z1 = 25.3, y = 0.028
  // pale slabs, mossy towards the back, whose edge to the pavement is broken away
  for (const [a, b] of [[-16.6, -7.05], [-6.55, -0.4], [2.2, 7.1]]) {
    g.rnd = Math.floor(r() * 256)
    patch(g, RAW, a, z0, b, z1 - (a > 0 ? 1 : 0), y, 0.5, 3, 0.16, (x, z) => 1 - 0.3 * Math.max(0, (z - 22.5) / 3) * (0.6 + 0.6 * noise(x / 1.2, z / 1.2, 6)))
    for (let x = a; x < b - 0.2; x += 0.6) g.box(shade(RAW, span(r, 0.75, 0.95)), x, -0.02, z0 - 0.12 * r() - 0.02, Math.min(b, x + 0.58), y - 0.004, z0 + 0.02, F.NZ | F.PY | F.PX | F.NX, 0.7)
  }
  patch(g, DUST, -7.05, z0, -6.55, z1, 0.016, 0.5, 4); patch(g, DUST, -0.4, z0, 2.2, z1, 0.012, 0.6, 4, 0.2); patch(g, DUST, -18.5, z1, 8, 27.6, 0.01, 0.9, 5, 0.25)
  for (const [x, z, X, Z] of [[-10, z0, -10, z1], [-13.2, z0, -13.2, z1], [-3.1, z0, -3.1, z1], [-16.6, 21.8, -0.4, 21.8]]) mark(g, [[x, z], [X, Z]], 0.03, y + 0.001, paint(MAT.DIRT, 0x6c6458))
  const worn = () => shade(LINE, span(r, 0.82, 0.98)), Y = y + 0.003
  for (const x of [-0.52, -3.05, -6.48, -7.18, -9.78, -12.4]) for (let z = 19.35; z < 24.5; z += 0.74) if (r() < 0.93) mark(g, [[x, z], [x, z + span(r, 0.66, 0.74)]], 0.12, Y, worn())
  mark(g, [[-6.42, 19.4], [-3.11, 19.4]], 0.12, Y, worn())
  g.at(-4.75, Y, 21.7, Math.PI, () => { for (const [ps, w] of WHEELCHAIR) mark(g, ps.map(([a, b]): P2 => [a, -b]), w, 0, shade(LINE, 0.95)) }, 1.35)
  // three cars, none in the run-up of the one that is going to fly
  const park = (kind: string, c: number, x: number, z: number, yaw: number) => g.at(x, y, z, yaw, () => { car(g, r, kind, c, 0); g.solid(-CAR_BOX[0], 0, -CAR_BOX[2], CAR_BOX[0], 1.5, CAR_BOX[2]) })
  if (!lane) park('suv', 0xeceeee, -1.72, 22.1, Math.PI / 2 - 0.03)
  park('estate', 0x6e6c68, -8.42, 22.25, -Math.PI / 2 + 0.02); park('suv', 0xf0f2f2, -13.9, 22.7, -Math.PI / 2 + 0.42)
  parkingSign(g, -5.85, 25.45, Math.PI, true); parkingSign(g, -18.1, 20.4, Math.PI - 0.5, false)
  for (const x of [8.3, 9.1]) if (!lane) wheelie(g, r, x, 20.3 + 0.1 * r(), Math.PI + 0.2, land(x, 20.3))
  // a flat shelter of concrete, half sunk, streaked black under its tarred roof; an older one behind it under moss
  g.at(-14.3, 0, 28.1, 0.3, () => {
    const streaked = paint(MAT.CONCRETE, 0xffffff), w = 2.9, d = 2.3
    const runs = (x: number, v: number) => (1 - 0.6 * Math.max(0, noise(x * 3.1, 5, 21) * 2.2 - 1.15) * Math.min(1, 0.35 + v * 1.1)) * (1 - 0.3 * Math.max(0, 1 - v * 3.5)) * (0.94 + 0.1 * noise(x * 0.9, 2, 22))
    for (const [x0, z0, x1, z1, h, roof] of [[-w, -d, w, d, 1.32, paint(MAT.ASPHALT, 0x7c7a76)], [-w + 1.2, d, w - 0.5, d + 5.2, 1.62, paint(MAT.ASPHALT, 0x8c9070)]] as [number, number, number, number, number, Paint][]) {
      g.at(x0, 0, z0, 0, () => weathered(g, streaked, x1 - x0, -0.1, h, 0.09, runs)); g.at(x1, 0, z0, -Math.PI / 2, () => weathered(g, streaked, z1 - z0, -0.1, h, 0.09, runs)); g.at(x0, 0, z1, Math.PI / 2, () => weathered(g, streaked, z1 - z0, -0.1, h, 0.12, runs))
      g.box(streaked, x0, -0.1, z1 - 0.1, x1, h, z1, F.PZ, 0.7); g.box(shade(streaked, 0.62), x0 - 0.16, h, z0 - 0.18, x1 + 0.16, h + 0.13, z1 + 0.16, F.ALL, 1, roof); g.solid(x0, 0, z0, x1, h, z1)
    }
    for (let i = 0; i < 70; i++) tuft(g, r, span(r, -w + 1.2, w - 0.5), d + 0.3 + 4.6 * r(), span(r, 0.03, 0.09), 1.74, pick(r, [0xa8b068, 0xb8b478]), 5)
  })
  for (let i = 0; i < 260; i++) { const x = span(r, -18, 7), z = pick(r, [z0 + 0.03, z1, z1 + 0.5, 21.8]) + span(r, -0.08, 0.3); if (!lane || x < LANE.x0) tuft(g, r, x, z, span(r, 0.04, 0.16), 0.02, pick(r, [0xd8d0a0, 0xb8c080, 0xe0c898]), 5) }
  for (let i = 0; i < 90; i++) tuft(g, r, -6.8 + span(r, -0.2, 0.2), span(r, z0, z1), span(r, 0.05, 0.2), 0.016, pick(r, [0xd8b890, 0xc8a47c]), 6, MAT.WOOD)

  // dark spruces with bare feet, and brush grown up between them
  const free = (x: number, z: number, d = 1.5) => !lane || x < LANE.x0 - d || x > LANE.x1 + d || z > LANE.z
  for (const [x, z, s] of [[-1.6, 29.4, 1.02], [-5.6, 29.8, 1.14], [-9.2, 30.4, 0.95], [2, 30.8, 1.05], [5.8, 31.4, 1.14], [-3.2, 35, 1.16], [0.8, 36.5, 0.95], [-7.8, 36, 1.05], [-11.8, 34.6, 0.85], [-16.4, 36, 0.62], [24, 35.5, 1], [28.5, 37.5, 1.04], [21.5, 39.5, 0.95], [33, 35, 0.8]] as [number, number, number][]) if (free(x, z)) forest.put(g, 'gaunt', x, z, land(x, z) - 0.1, s, 30)
  forest.put(g, 'lichen', -12.75, 25.45, 0, 1, 45)
  g.at(-20.7, land(-19, 37) - 0.05, 37.2, 0, () => hedge(g, r, 2.6, 1.75, 1.1, true, 0x707c68))
  for (const [x, z, s] of [[-22.6, 46.5, 0.58], [-17.2, 42, 0.5], [-20, 48.6, 0.42]]) forest.put(g, 'gaunt', x, z, land(x, z) - 0.1, s, 40)
  g.tube(shade(RAW, 1.05), [-19.1, 0, 29.6], [-19.1, land(-19.1, 29.6) + 0.06, 29.6], 0.34, 0.34, 18, true, 0.8)
  for (let i = 0; i < 46; i++) { const x = i < 26 ? span(r, -11.5, 8) : span(r, 8, 31), z = i < 26 ? span(r, 26, 28.6) : span(r, 24.6, 27.5); if (free(x, z, 0.4) && Math.hypot(x - 12, z - 24.6) > 2.4) forest.put(g, r() < 0.7 ? 'bramble' : 'shrub', x, z, land(x, z) - 0.05, span(r, 0.55, 1.15), 24) }
  // the verge: a low wall of old slabs, boards, a green fence
  for (let i = 0; i < 13; i++) { const x = 9.6 + i * 1.05, z = 23.5 - i * 0.05; if (Math.abs(x - 12) < 1.2 && lane) continue; g.at(x, land(x, z), z, 0.05 + span(r, -0.02, 0.02), () => { g.rnd = Math.floor(r() * 256); g.box(shade(RAW, span(r, 0.8, 1)), 0, -0.1, -0.1, 1.02, 0.28, 0.1, F.NOBOTTOM, 0.7) }) }
  if (!lane) g.at(3, land(3, 27.9), 28, 0.1, () => boards(g, r, 5, 1.5, true, 0xa8a49c))
  g.at(31, land(31, 19.4), 19.6, 0, () => { const c = paint(MAT.METAL, 0x2f6a4c); for (let x = 0; x < 7; x += 1.4) g.box(c, x, 0, -0.03, x + 0.06, 1.7, 0.03, F.SIDES); for (let y = 0.1; y < 1.7; y += 0.12) g.box(c, 0, y, -0.012, 7, y + 0.07, 0.012, F.PZ | F.NZ | F.PY) })
  const lawn = (x: number, z: number) => (x > 7.3 && z < 23.3) || (x < -16.8 && x > -19.3)
  for (let i = 0; i < 16000; i++) { const t = i % 8 === 0, x = t ? span(r, -19.2, -16.8) : 7.4 + 24 * r() ** 1.3, z = 18.28 + (t ? 7 : 5) * r() ** 1.1; if (lawn(x, z) && !(lane && x < LANE.x1)) tuft(g, r, x, z, span(r, 0.04, 0.1), land(x, z), pick(r, [0xc4d08c, 0xb4c880, 0xd4d898, 0xd8cc98]), 5) }
}

/** An upright face of old plaster or concrete, from x = 0 to L, that looks to -z. `tone` darkens it, v from 0 at the foot. */
function weathered(g: Geo, p: Paint, L: number, y0: number, y1: number, cell: number, tone: (x: number, v: number) => number) {
  const n = Math.max(1, Math.round(L / cell)), m = 7, P: Vec3[] = []
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) P.push([(L * i) / n, y1 - ((y1 - y0) * j) / m, 0])
  g.sheet(n + 1, m + 1, P, () => p, undefined, (i, j) => tone((L * i) / n, 1 - j / m))
}
/** Damp that climbs from the ground. */
const damp = (x: number, v: number) => 1 - 0.5 * Math.max(0, 1 - v / (0.16 + 0.16 * noise(x * 1.1, 3, 11))) * (0.6 + 0.5 * noise(x * 2.3, 1, 12))

/** The lane beside the bays: a long white garage under an orange roof, a wall across its end, and bays along the garage. */
function garages(g: Geo, r: Rand) {
  const white = dress(0xf2f0ec, 0x5c3a2c), L = 21, d = 4.6, X = -24.6, back = 46.5, y0 = land(-25, 30), cross = 38, e = land(-22, cross)
  const brown = plaster(0x7c5648), coping = paint(MAT.CONCRETE, 0x8c8a86), dark = paint(MAT.METAL, 0x4a3c36)
  // old asphalt, mended many times: a pale middle, a dark edge, concrete before the garage door
  const edge = (z: number) => -18.9 - 2.15 * Math.min(1, Math.max(0, (z - 18.2) / (cross - 18.2))) // where the lane meets the grass
  const zs = Array.from({ length: 24 }, (_, j) => cross - ((cross - 16.48) * j) / 23), P: Vec3[] = []
  for (const z of zs) for (let i = 0; i <= 4; i++) { const x = X + ((edge(z) + 0.14 * noise(z * 1.3, 1, 33) - X) * i) / 4; P.push([x, land(x, z) + 0.03, z]) }
  const old = shade(TAR, 1.22, 1.16, 1.2)
  g.rnd = 71; g.sheet(5, 24, P, () => old, undefined, (i, j) => 1 + 0.16 * fbm(i * 0.5, j * 0.35, 5)); yard(g, old, -32, 16.48, X, 19.5, 0.028, 2.5)
  for (const [x0, z0, x1, z1, p, k] of [[-24.1, 26.2, -21.6, 32.9, TAR, 1.45], [-23.2, 18.4, -20.2, 25.4, TAR, 1.36], [-21.35, 26.6, -20.5, 31.4, TAR, 0.95], [-24.55, 33.7, -22.1, 37.95, RAW, 0.74], [-20.1, 18.6, -19.5, 24, TAR, 0.98]] as const) yard(g, shade(p, k), x0, z0, x1, z1, 0.042, 0.45, 0, 0.07)
  yard(g, shade(RAW, 0.95), -31, 16.5, -19, 17.05, 0.05, 0.5, 0, 0.04)
  band(g, DUST, [[edge(18.3), 18.3], [edge(cross), cross - 0.1]], 0.34, 0.046, 0, 0.5); yard(g, DUST, X, 19.6, X + 0.2, 33.5, 0.05, 0.4, 0, 0.07)
  for (let i = 0; i < 2600; i++) { const z = 24.5 + 13 * r() ** 1.3, x = span(r, edge(z) + 0.25, edge(z) + 3); if (x < -16.9 || z > 34) tuft(g, r, x, z, span(r, 0.04, 0.11), land(x, z), pick(r, [0xc4d08c, 0xb4c880, 0xd4d898, 0xd8cc98]), 5) }
  const crack = (x: number, z: number, n: number, dx: number, dz: number) => { for (let i = 0; i < n; i++) { const a = x + dx * (0.4 + 0.5 * r()) + span(r, -0.16, 0.16), b = z + dz * (0.4 + 0.5 * r()) + span(r, -0.16, 0.16); mark(g, [[x, z], [a, b]], 0.013, land(x, z) + 0.052, shade(TAR, 0.45)); x = a; z = b } }
  crack(-20.9, 19, 5, -0.2, 1); crack(-24, 27.5, 6, 1, 0.15); crack(-21.1, 27, 9, -0.05, 1); crack(-24.2, 33.2, 5, 1, -0.05)
  // bays lengthwise before the wall: a broken line, and a short one between two cars
  const line = () => shade(LINE, span(r, 0.84, 0.97))
  for (let z = 20; z < 31.4; z += 1.62) mark(g, [[-22.35, z], [-22.35, z + 0.95]], 0.11, land(-22, z) + 0.056, line())
  for (const z of [20, 25.8, 31.6]) mark(g, [[-24.2, z], [-22.3, z]], 0.11, land(-23, z) + 0.056, line())
  // the garage reaches on behind the wall
  g.at(X, y0, back, Math.PI / 2, () => {
    row(g, r, L, { y0: -0.2, y1: 2.25, open: [{ x0: 8.75, x1: 11.5, a: 0.22, b: 2.08, t: 'garage' }] }, white, 0, 60)
    for (let i = 0; i < 15; i++) { g.rnd = Math.floor(r() * 256); const a = 8.78 + i * 0.18; g.box(shade(paint(MAT.WOOD, 0x7a4c3c), span(r, 0.85, 1.08)), a, 0.25, -0.2, a + 0.172, 2.06, -0.16, F.ALL & ~F.NZ, 0.8) }
    g.box(shade(RAW, 1.1), 8.7, 0.08, -0.2, 11.55, 0.25, 0.06, F.ALL & ~F.NZ)
    g.at(L, 0, 0, Math.PI / 2, () => row(g, r, d, { y0: -0.2, y1: 2.35, open: [] }, white, 1, 60)); g.at(0, 0, -d, -Math.PI / 2, () => row(g, r, d, { y0: -0.2, y1: 2.35, open: [] }, white, 1, 60))
    g.at(L / 2, 0, -d / 2, 0, () => pitched(g, r, L, d, 2.25, 0.42, white, 0, paint(MAT.ROOF_TILE, ORANGE), 0, false))
    // the brown foot goes down in steps with the ground
    for (let i = 0; i < 4; i++) { const a = 11.55 + (i * (L - 11.55)) / 4, b = a + (L - 11.55) / 4; g.box(brown, a, -0.2, 0.002, b, land(-24, back - a) - y0 + 0.36, 0.035, F.ALL & ~F.NZ, 0.8) }
    g.tube(dark, [0.2, 2.1, 0.42], [L - 0.1, 2.06, 0.42], 0.065, 0.065, 8, true, 0.7)
    g.tube(dark, [8.6, 2.08, 0.42], [8.6, 1.9, 0.07], 0.04, 0.04, 8, false, 0.7); g.tube(dark, [8.6, 1.9, 0.07], [8.6, 0.2, 0.07], 0.04, 0.04, 8, true, 0.7)
  })
  // the wall across the end, damp at its foot, with a door at the left; beyond it goes on lower
  const top = e + 1.84, low = e + 1.5, D = -20.95
  g.at(X, 0, cross, 0, () => weathered(g, white.wall, D - 1 - X, e - 0.15, top, 0.16, damp))
  g.at(D, 0, cross, 0, () => weathered(g, shade(white.wall, 0.94), 6.5, e - 0.15, low, 0.2, damp))
  g.box(shade(white.wall, 0.9), X, e - 0.2, cross + 0.01, D, top, cross + 0.2, F.PZ | F.PX | F.NX); g.box(shade(white.wall, 0.9), D, e - 0.2, cross + 0.01, D + 6.5, low, cross + 0.2, F.PZ | F.PX)
  g.box(coping, X, top, cross - 0.07, D + 0.08, top + 0.07, cross + 0.27); g.box(coping, D + 0.08, low, cross - 0.07, D + 6.6, low + 0.07, cross + 0.27)
  for (let i = 0; i < 7; i++) { g.rnd = Math.floor(r() * 256); const a = D - 1 + i * 0.14; g.box(paint(MAT.WOOD, 0x7c3830), a, e + 0.04, cross - 0.05, a + 0.134, e + 1.8, cross + 0.02, F.ALL & ~F.PZ, 0.75) }
  g.box(dark, D - 0.92, e + 0.95, cross - 0.1, D - 0.8, e + 1, cross - 0.05); g.box(shade(RAW, 0.9), D - 1.1, e - 0.1, cross - 0.3, D + 0.05, e + 0.05, cross)
  // towards the street a higher part with a terrace on top, behind a parapet
  const a = -29.4, z0 = 20.6, z1 = back - L, h = 3.05
  g.box(white.wall, a, -0.1, z0, X, h, z1, F.SIDES, 0.7); g.box(paint(MAT.PAVING, 0xc0b8ac), a + 0.2, h - 0.6, z0 + 0.2, X - 0.2, h - 0.5, z1 - 0.2, F.PY)
  for (const [x0, q0, x1, q1] of [[a, z0, a + 0.2, z1], [X - 0.2, z0, X, z1], [a, z0, X, z0 + 0.2], [a, z1 - 0.2, X, z1]]) { g.box(shade(white.wall, 0.95), x0, h - 0.6, q0, x1, h, q1, F.SIDES); g.box(coping, x0 - 0.05, h, q0 - 0.05, x1 + 0.05, h + 0.06, q1 + 0.05) }
  g.box(brown, X, -0.1, z0, X + 0.035, 0.5, z1, F.ALL & ~F.NX, 0.8); g.box(brown, a, -0.1, z0 - 0.035, X + 0.035, 0.5, z0, F.ALL & ~F.PZ, 0.8)
  g.solid(a, 0, z0, X, h, z1); g.solid(X - d, 0, z1, X, 2.4, back)
  // a glass door from the gable of the house onto that terrace
  const pane = paint(MAT.METAL, 0x2c3438)
  for (const q of [25.1, 26.05]) { g.box(plaster(0xf4f4f2), -31.5, 2.6, q - 0.06, -31.42, 4.75, q + 0.9, F.ALL & ~F.NX); g.box(pane, -31.42, 2.72, q + 0.02, -31.405, 4.66, q + 0.82, F.PX) }
  // the white house behind shows its gable, with a tall window and a small balcony in it
  g.at(-30.5, land(-30.5, 50.5), 50.5, Math.PI, () => {
    g.box(plaster(0xffffff), -0.95, 5.35, 0, 0.95, 7.5, 0.06, F.ALL & ~F.NZ); for (const s of [-0.86, 0.04]) g.box(pane, s, 5.45, 0.06, s + 0.82, 7.4, 0.07, F.PZ)
    g.box(plaster(0xe8e6e2), -1.25, 5.2, 0, 1.25, 5.34, 0.8); for (let x = -1.2; x <= 1.21; x += 0.16) g.box(dark, x - 0.01, 5.34, 0.74, x + 0.01, 6.2, 0.76, F.SIDES); g.box(dark, -1.25, 6.2, 0.72, 1.25, 6.25, 0.78)
  })
}

// ---- streets, lawns and trees further on

const BEHIND: P2[] = [[-230, 60], [-150, 63], [-100, 67.5], [-60, 71], [0, 73.5], [45, 74.5], [75, 77.5], [130, 79], [230, 84]]
const FORK: P2[] = [[72, 78.5], [45, 90], [18, 101.5], [-4, 110], [-25, 117], [-44, 124], [-64, 130.5], [-110, 128], [-230, 116]]
const FRONT: P2[] = [[-38, 128], [-34, 139], [-31, 149.5], [0, 154.5], [60, 162.5], [130, 171], [230, 184]]
const beside = (line: P2[], x: number) => { for (let i = 0; i + 1 < line.length; i++) { const [a, b] = line[i][0] < line[i + 1][0] ? [line[i], line[i + 1]] : [line[i + 1], line[i]]; if (x >= a[0] && x <= b[0]) return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]) } return NaN }

function streets(g: Geo, r: Rand) {
  const edge = shade(KERB, 0.9), lift = 0.14
  for (const [line, w] of [[BEHIND, 6], [FORK, 6.5], [FRONT, 7]] as const) { band(g, edge, line, 1.6, lift - 0.02, w / 2 + 0.8); band(g, edge, line, 1.6, lift - 0.02, -w / 2 - 0.8); band(g, ASPHALT, line, w, lift) }
  // in front of the flats one parks on both sides
  band(g, TAR, [[16, 105], [60, 110.5], [108, 117]], 13, lift - 0.03); band(g, TAR, [[-98, 140], [-44, 146]], 13, lift - 0.03); band(g, TAR, [[-96, 131], [-42, 133]], 9, lift - 0.035)
  band(g, paint(MAT.PAVING, 0xd0ccc4), [[-180, 143.5], [-101, 152], [-38, 156.3]].map(([x, z]): P2 => [x, z - 3]), 2.2, lift); band(g, paint(MAT.PAVING, 0xd0ccc4), [[-36, 155], [70, 169], [190, 184.5]], 2, lift - 0.01)
  band(g, paint(MAT.PAVING, 0xc8c4ba), [[-2, 113], [10, 121], [24, 131]], 2, lift - 0.03)
  const cars = (from: P2, to: P2, every: number, full: number, yaw: number) => {
    const L = Math.hypot(to[0] - from[0], to[1] - from[1]), n = Math.floor(L / every)
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = from[0] + (to[0] - from[0]) * t, z = from[1] + (to[1] - from[1]) * t; if (r() < full) g.at(x, land(x, z) + lift, z, yaw + span(r, -0.04, 0.04) + (r() < 0.5 ? Math.PI : 0), () => someCar(g, r, Math.hypot(x, z) < 130 ? 2 : 3)) }
  }
  const across = Math.PI / 2 - 0.13
  cars([24, 110.5], [104, 121], 2.6, 0.75, across); cars([30, 102], [70, 107], 2.7, 0.5, across); cars([-95, 142.5], [-44, 148.5], 2.6, 0.8, across); cars([-95, 129.5], [-46, 131.5], 2.7, 0.6, across); cars([-52, 140], [-41, 141.5], 2.7, 0.9, across)
  cars([-28, 153], [62, 165.5], 5.6, 0.7, -0.13); cars([-160, 120.5], [-110, 125.5], 5.6, 0.7, -0.08); cars([-95, 65.5], [60, 72.5], 9, 0.45, -0.03); cars([-18, 111.5], [10, 101.5], 6, 0.35, 0.35)
  for (const [x, z] of [[-90, 64.5], [-50, 68], [-10, 70], [30, 71], [70, 73.5], [-60, 126], [-20, 120.5], [20, 105.5], [-20, 147], [30, 154.5], [80, 161]]) lampPost(g, x, z, -Math.PI / 2, 7, land(x, z) + 0.1, false)
}

/** Ways to the houses in the gardens. */
const PATHS: P2[][] = [[[42.6, 18.2], [42.6, 27.8]], [[59.3, 18.2], [59.3, 28.5], [63.6, 32.5], [63.6, 45.2]], [[27.3, 70], [27.3, 47]], [[49.6, 70], [47.9, 56], [47.9, 44]]]

/** Everything a tree must not grow through. */
const taken = (x: number, z: number, d: number) =>
  HOMES.some(([a, b, w, e, t]) => Math.abs(x - a) < (t ? e : w) / 2 + d && Math.abs(z - b) < (t ? w : e) / 2 + d) || SHEDS.some(([a, b, w, e]) => Math.abs(x - a) < w / 2 + d && Math.abs(z - b) < e / 2 + d) ||
  TERRACES.some(a => Math.abs(x - a) < 7 + d && z > 75 - d && z < 113 + d) || [BEHIND, FORK, FRONT].some(l => Math.abs(z - beside(l, x)) < 4 + d) || (x > -33 && x < -19 && z < 50) || PATHS.some(l => l.some(([a, b], i) => i > 0 && x > Math.min(a, l[i - 1][0]) - 1 - d / 2 && x < Math.max(a, l[i - 1][0]) + 1 + d / 2 && z > Math.min(b, l[i - 1][1]) - d / 2 && z < Math.max(b, l[i - 1][1]) + d / 2))

function green(g: Geo, r: Rand, forest: Forest, lane: boolean) {
  const put = (kind: string, x: number, z: number, s: number) => forest.put(g, kind, x, z, land(x, z) - 0.1, s, 28)
  // gardens: bare fruit trees, a few that stay green, hedges and fences between neighbours
  for (let i = 0, n = 0; i < 600 && n < 120; i++) { const x = span(r, -138, 138), z = span(r, 27, 68); if (taken(x, z, 1.6) || (x > -20 && x < 36 && z < 42) || (lane && x > LANE.x0 - 3 && x < LANE.x1 + 3 && z < 50)) continue; n++; const k = r(); put(k < 0.66 ? 'winter' : k < 0.76 ? 'fir' : k < 0.82 ? 'pine' : 'bramble', x, z, k < 0.82 ? span(r, 0.34, 0.72) : span(r, 0.8, 1.3)) }
  for (let i = 0, n = 0; i < 400 && n < 46; i++) { const x = span(r, 17, 92), z = span(r, 25, 56); if (taken(x, z, 1.5)) continue; n++; const k = r(); put(k < 0.5 ? 'winter' : k < 0.62 ? 'gaunt' : k < 0.72 ? 'pine' : 'bramble', x, z, k < 0.5 ? span(r, 0.36, 0.66) : k < 0.72 ? span(r, 0.35, 0.62) : span(r, 0.8, 1.3)) }
  for (const line of PATHS) band(g, paint(MAT.PAVING, 0xb8b4a8), line, 1.9, 0.07, 0, 2)
  const fence = (x: number, z: number, L: number, along: boolean, kind: number) => g.at(x, land(along ? x + L / 2 : x, along ? z : z - L / 2) - 0.1, z, along ? 0 : Math.PI / 2, () => (kind ? boards(g, r, L, 1.3, false, pick(r, [0xa08468, 0x8c8c88, 0xb0aca4])) : hedge(g, r, L, 1.3, 0.8, false, pick(r, [0xa8b090, 0x98a888]))))
  fence(34.6, 43, 15, false, 1); fence(50.2, 41, 13, false, 0); fence(50.2, 54, 11, false, 1); fence(35, 38, 13, true, 0); fence(51, 42.4, 11, true, 1); fence(66, 44, 14, false, 1); fence(17.6, 52, 9, false, 0); fence(61.5, 18.7, 9.5, true, 0); fence(44.2, 18.6, 14, true, 1); fence(79, 18.5, 11, true, 1)
  for (const x of [-112, -97, -78, -70, -50, -37.5, -24, -11.5, 5.2, 20, 27, 39.5, 58, 69, 82, 96, 110]) {
    const z = 45 + 8 * r(), L = beside(BEHIND, x) - 4.8 - z, kind = r()
    if (L > 3) g.at(x, land(x, z + L / 2) - 0.12, z + L, Math.PI / 2, () => (kind < 0.5 ? hedge(g, r, L, 1.2, 0.7, false, pick(r, [0xa8b090, 0x98a888, 0xb0a890])) : boards(g, r, L, 1.3, false, pick(r, [0xa08468, 0x8c8c88, 0xb0aca4]))))
  }
  for (const [a, b] of [[-138, -96], [-79, -60], [-54, -38], [14, 28], [57, 70]]) { const z = (beside(BEHIND, a) + beside(BEHIND, b)) / 2 - 5.2; g.at(a, land(a, z), z, 0, () => boards(g, r, b - a, 1.2, false, pick(r, [0xa89880, 0x9c9c98]))) }
  // the dark clump in front of the flats, then the big trees on the lawns
  for (let i = 0; i < 16; i++) put(r() < 0.7 ? 'gaunt' : 'pine', -74 + i * 2 + span(r, -1, 1), 119.5 + span(r, -2.5, 2.5), span(r, 0.75, 1.05))
  for (const [x, z, s] of [[-32, 134, 1.15], [-14, 133, 1.1], [-19, 141, 0.9], [9, 131, 1.1], [13, 141, 1.25], [20, 136, 1], [-3, 146, 0.8], [43, 143, 1.15], [50, 151, 1], [62, 146, 1.1], [74, 149, 1.15], [88, 154, 1], [104, 156, 1.1], [42, 97, 1.1], [82, 101, 1.3], [88, 96, 0.9], [-36, 105, 0.9], [-52, 109, 1], [-58, 104, 0.8], [-118, 114, 1.15], [-122, 120, 1], [-85, 119.5, 0.9], [-97, 119, 0.8], [-28, 82, 0.75], [-72, 79, 0.8], [25, 86, 0.8], [14, 84, 0.5], [-20, 96, 0.5], [34, 84, 0.7], [100, 106, 1], [112, 104, 0.9], [-145, 130, 1.1], [-165, 127, 1]]) put('winter', x, z, s)
  for (const [x, z, s] of [[2, 127, 0.9], [-46, 104, 0.8], [30, 139, 1], [70, 97, 0.8], [-8, 88, 0.45]]) put('gaunt', x, z, s * 0.9)
  for (let i = 0; i < 26; i++) { const x = span(r, -200, 120), z = span(r, 176, 222) + 0.12 * x; if (z < 226) put('winter', x, z, span(r, 0.8, 1.15)) }
}

/** `lane`: with a free run-up for a car. */
export function block(g: Geo, seed: number, forest: Forest, lane = false) {
  const r = rng(seed + 400), xs = Array.from({ length: 93 }, (_, i) => -46 + i), zs = Array.from({ length: 25 }, (_, j) => 48 - ((48 - 18.2) * j) / 24), paved = (x: number, z: number) => (z < 28 && x > -19.5 && x < 7.6) || (x < -19 && x > -32.5 && z < 46)
  g.rnd = 90
  g.sheet(xs.length, zs.length, zs.flatMap(z => xs.map((x): Vec3 => [x, land(x, z) + (lane ? heap(x, z) : 0) + (z < 18.3 ? 0.015 : z > 47.9 ? 0 : paved(x, z) ? (lane && heap(x, z) > 0.03 ? 0.03 : -0.03) : 0.05 * noise(x / 1.8, z / 1.8, 4)), z])), () => GRASS, undefined, (i, j) => 1 + 0.25 * fbm(xs[i] / 5, zs[j] / 5, 9))
  bays(g, r, forest, lane)
  garages(g, r)
  homes(g, r)
  streets(g, r)
  // the long row, then those that stand nearer and further off
  const YELLOW = 0xf6d67c
  flats(g, r, { from: [-38.2, 156.6], to: [-100, 149], deep: 13.5, storeys: 8, wall: k => [0xdcdcde, 0xf0dca8, 0xf2deb0, 0xccd8e8, 0xc4d2e6][Math.min(k, 4)], stair: k => [0xc8c8ca, 0xe4b884, 0xe8c088, 0xb8c8e0, 0xb0c4e0][Math.min(k, 4)] })
  flats(g, r, { from: [70, 171.6], to: [-38, 158], deep: 13.5, storeys: 8, wall: (k, i) => (i > 5 ? 0xd0d8dc : 0xe4e4e0), stair: () => 0xb4c0c8 })
  flats(g, r, { from: [195, 189], to: [70.3, 173], deep: 13.5, storeys: 8, wall: () => 0xe0dcd4, stair: k => (k % 2 ? 0xc8b4a0 : 0xd0c0a8) })
  flats(g, r, { from: [-101, 152.6], to: [-205, 140], deep: 15.5, storeys: 10, wall: () => 0xb4bab4, stair: () => 0xa4aca6, loggias: true })
  flats(g, r, { from: [103, 127.6], to: [25, 117.6], deep: 12.5, storeys: 7, wall: (_, i) => (i > 4 ? YELLOW : 0xf0ece0), stair: () => YELLOW, base: 0xecd080 })
  flats(g, r, { from: [216, 148.5], to: [118, 134.5], deep: 12.5, storeys: 8, wall: () => 0xe8ece4, stair: () => 0xa0b89c, base: 0x98a494 })
  for (const [x, z, w, d, h, c, top] of [[-143, 200, 74, 15, 17, 0xe4e0d4, 0x6c9c84], [-114, 214, 15, 26, 17, 0xe4e0d4, 0x6c9c84], [-62, 197, 32, 24, 7.5, 0xdcd8d0, 0xb8b4b0], [24, 210, 42, 15, 8, 0xd8d4cc, 0xa8a4a0], [104, 212, 60, 14, 17, 0xe8dcc4, 0xa8a8a8], [-8, 214, 14, 26, 15, 0xe0d8c8, 0xb0aca8]] as const) g.at(x, land(x, z), z, -0.12, () => { const st = dress(c); for (const s of [0, 1]) g.at(s ? w / 2 : -w / 2, 0, s ? -d / 2 : d / 2, s ? Math.PI : 0, () => { for (let y = 0; y < h - 2; y += 2.9) row(g, r, w, { y0: y, y1: y + 2.9 > h - 2 ? h : y + 2.9, open: Array.from({ length: Math.floor(w / 3.4) }, (_, i) => ({ x0: 0.8 + i * 3.4, x1: 2.8 + i * 3.4, a: 0.9, b: 2.3, t: 'win' as const })) }, st, 3, 90) }); g.box(st.wall, -w / 2, 0, -d / 2, w / 2, h, d / 2, F.PX | F.NX | F.PY, 0.8, paint(MAT.ASPHALT, top)) })
  green(g, r, forest, lane)
}
