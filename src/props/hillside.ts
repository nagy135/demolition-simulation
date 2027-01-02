import type { Vec3 } from '../contracts'
import { rng } from '../math'
import { balcony, house, row, style, type Style } from './buildings'
import { car } from './cars'
import { parkedCar } from './city'
import { F, FLAG, Geo, MAT, fbm, noise, paint, pick, shade, span, type Collider, type Paint, type Rand } from './geo'
import { ASPHALT, KERB, SOIL, countryside, patch, relief, streetDetail } from './ground'
import { PLOT, SEED, ground, land, plot } from './home'
import { HOUSE } from './home/plan'
import { smooth } from './home/kit'
import { Forest, hedge, leaf, tuft } from './nature'
import { drain, manhole } from './street'
import { boards, wire } from './suburb'

// A street at the foot of a wooded slope in December. The free plot is that of the orange house: its front stands at
// z = 0 on a terrace, the yard and the street lie at y = 0, the garden behind it 6.7 m higher.

const CLAY = paint(MAT.RENDER, 0xe3c6a4), COPING = paint(MAT.CONCRETE, 0xe8dcc8)
const BRICK = paint(MAT.BRICKWORK, 0xffffff), WALL = paint(MAT.CONCRETE, 0xf2ede2)
const BROWN = paint(MAT.METAL, 0x453a36), ANTHRACITE = paint(MAT.METAL, 0x34383c)
const GRAVEL = paint(MAT.CONCRETE, 0x9c9a9a, FLAG.BROKEN), STONES = paint(MAT.CONCRETE, 0xd8ccba, FLAG.BROKEN)
const BLOCKS = paint(MAT.PAVING, 0xd6d0c6), GRASS = paint(MAT.GRASS, 0xdcccb0)
const DEAD = paint(MAT.WOOD, 0xb07448, FLAG.THIN)

/** Sloping slab: four upper corners counter-clockwise from above, and a thickness. */
function slab(g: Geo, top: Paint, edge: Paint, c: Vec3[], t: number) {
  const low = c.map((p): Vec3 => [p[0], p[1] - t, p[2]])
  g.quad(top, ...c[0], ...c[1], ...c[2], ...c[3])
  g.quad(edge, ...low[3], ...low[2], ...low[1], ...low[0], 0.6, 0.6, 0.6)
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(edge, ...low[i], ...low[j], ...c[j], ...c[i]) }
}

/** Fallen leaves on flat ground. */
function litter(g: Geo, r: Rand, n: number, at: () => Vec3, size = 0.07) {
  for (let i = 0; i < n; i++) { const [x, y, z] = at(); g.rnd = Math.floor(r() * 256); leaf(g, r, shade(DEAD, span(r, 0.5, 1.15)), x, y + 0.006 + 0.012 * r(), z, 0, 1, 0, size * span(r, 0.6, 1.3), 0.9) }
}

/** Sliding gate of expanded metal along +x from 0 to L. */
function meshGate(g: Geo, L: number, h: number, panels: number) {
  const p = ANTHRACITE, w = L / panels
  g.box(p, 0, 0.1, -0.03, L, 0.2, 0.03); g.box(p, 0, h - 0.06, -0.03, L, h, 0.03)
  for (let i = 0; i <= panels; i++) { const x = Math.min(L - 0.06, i * w); g.box(p, x, 0.2, -0.03, x + 0.06, h - 0.06, 0.03, F.SIDES) }
  // rhombs as wide as a hand: strands zigzag from bottom to top
  const cw = 0.075, ch = 0.034, n = Math.round(L / cw), m = Math.round((h - 0.28) / ch), t = 0.0095
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const x = (i + 0.5) * cw, y = 0.21 + j * ch, s = (i + j) % 2 ? 1 : -1, a = x - (s * cw) / 2, b = x + (s * cw) / 2
    const [xa, ya, xb, yb] = a < b ? [a, y, b, y + ch] : [b, y + ch, a, y]
    g.quad(p, xa, ya - t, 0.004, xb, yb - t, -0.004, xb, yb + t, -0.004, xa, ya + t, 0.004, 0.9)
    g.quad(p, xb, yb - t, -0.004, xa, ya - t, 0.004, xa, ya + t, 0.004, xb, yb + t, -0.004, 0.9)
  }
  g.solid(0, 0, -0.04, L, h, 0.04)
}

/** The ground around the cellar, which shows as soon as the walls in front of it are gone. */
function pit(g: Geo) {
  const e = 0.004, X = HOUSE.side + e, B = HOUSE.rear - e, A = HOUSE.front + e, step = 0.1
  const earth = paint(MAT.DIRT, 0xb09c84)
  g.rnd = 90
  /** along a side with the pit on the left: from, to, and the way out */
  const side = (x0: number, z0: number, x1: number, z1: number, ox: number, oz: number) => {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / step), at = (i: number): [number, number] => [x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n]
    const high = (i: number) => { const [x, z] = at(i + 0.5); return Math.min(...[0.03, 0.15, 0.3].map(d => ground(x + ox * d, z + oz * d))) - 0.03 }
    for (let i = 0; i < n; ) {
      const h = high(i), a = at(i)
      let k = i + 1
      while (k < n && Math.abs(high(k) - h) < 0.01) k++
      const b = at(k)
      g.quad(earth, a[0], 0, a[1], b[0], 0, b[1], b[0], h, b[1], a[0], h, a[1], 0.5, 0.5, 0.9, 0.9)
      i = k
    }
  }
  side(-X, B, X, B, 0, -1); side(X, B, X, A, 1, 0); side(X, A, -X, A, 0, 1); side(-X, A, -X, B, -1, 0)
}

/** The neighbours' share of the yard, behind its own gate. */
function drive(g: Geo, r: Rand) {
  patch(g, shade(SOIL, 0.6), -24.6, 2, 26.2, 18.3, -0.03, 4) // shows in the seams
  patch(g, BLOCKS, 8.6, 2.6, 14.6, 9.4, 0, 1, 5, 0.12)
  g.box(COPING, 8.62, 0, 9.3, 8.7, 1.9, 9.42, F.NOBOTTOM)
  g.at(8.7, 0, 9.42, 0, () => meshGate(g, 5.85, 1.95, 5))
  g.box(ANTHRACITE, 14.55, 0, 9.34, 14.67, 2.05, 9.5, F.NOBOTTOM)
  const park = (kind: string, c: number, x: number, z: number, yaw: number) => g.at(x, 0, z, yaw, () => { car(g, r, kind, c, 0); g.solid(-2.25, 0, -0.9, 2.25, 1.5, 0.9) })
  park('suv', 0x23262b, 10.2, 6.1, Math.PI / 2 + 0.05); park('hatch', 0xe4e6e6, 12.7, 6, -Math.PI / 2 - 0.04)
}

function street(g: Geo, r: Rand, E: number) {
  for (const s of [-1, 1]) patch(g, shade(SOIL, 0.6), s < 0 ? -E : 26.2, 9.2, s < 0 ? -24.6 : E, 18.4, -0.03, 6)
  const z0 = 9.9, z1 = 16.3, W = z1 - z0, m = (z0 + z1) / 2, near = 46
  g.rnd = 50
  patch(g, shade(ASPHALT, 0.8), -near, z0, near, z1, 0, 0.9, 2, 0.24)
  for (const s of [-1, 1]) patch(g, shade(ASPHALT, 0.86), s < 0 ? -E : near, z0, s < 0 ? -near : E, z1, 0, 4, 2, 0.2)
  // old surface left between the repairs: paler, coarse, its edges sealed with tar
  const old = paint(MAT.ASPHALT, 0xf6e6da), tar = paint(MAT.RUBBER, 0xd8d6d4)
  for (const [x, z, l, w] of [[-21, 0.5, 9, 2.6], [-10.5, 0.6, 7.2, 2.3], [-3.4, 3.2, 6.3, 2.5], [4.6, 0.7, 6.4, 2.6], [5.4, 3.7, 8.2, 2.3], [15.5, 0.9, 7, 2.4], [16.4, 3.8, 8, 2.2], [-14, 3.6, 8.8, 2.2], [26, 1, 9, 4.5], [-34, 1, 11, 4.6]]) {
    g.rnd = Math.floor(r() * 256)
    patch(g, shade(old, span(r, 0.92, 1.04)), x, z0 + z, x + l, z0 + z + w, 0.004, 0.7, 4, 0.12)
    const T = (a: number, b: number, c: number, d: number) => g.quad(tar, a, 0.0055, d, c, 0.0055, d, c, 0.0055, b, a, 0.0055, b)
    T(x - 0.05, z0 + z - 0.05, x + l + 0.05, z0 + z); T(x - 0.05, z0 + z + w, x + l + 0.05, z0 + z + w + 0.05); T(x - 0.05, z0 + z, x, z0 + z + w); T(x + l, z0 + z, x + l + 0.05, z0 + z + w)
  }
  g.at(-near, 0.004, m, 0, () => streetDetail(g, r, 2 * near, W, 0, { centre: false }))
  manhole(g, 2.2, 14.6, 0.012); drain(g, -6.5, z0 + 0.25)
  // kerbs: a low one at the plots, broken stones along the old pavement on the other side
  for (const s of [-1, 1]) for (let x = -E; x < E; x += Math.abs(x) < near ? 1 : 12) {
    const L = Math.abs(x) < near ? 1 : 12, gap = Math.abs(x) < near && s > 0 && r() < 0.12
    if (gap || (s < 0 && x > 4 && x < 15)) continue
    g.rnd = Math.floor(r() * 256)
    const c = shade(KERB, span(r, 0.72, 1)), z = s < 0 ? z0 - 0.16 : z1 + 0.02, y = span(r, 0.035, 0.075), j = L < 2 ? span(r, -0.02, 0.02) : 0
    g.box(c, x + 0.012, -0.02, z + j, x + L - (r() < 0.2 && L < 2 ? 0.12 : 0.012), y, z + 0.14 + j, F.NOBOTTOM, 0.7)
  }
  for (const s of [-1, 1]) patch(g, shade(BLOCKS, 0.9), s < 0 ? -E : 14.7, 9.38, s < 0 ? -10.4 : E, z0 - 0.14, 0.01, 4, 5, 0.12)
  patch(g, shade(BLOCKS, 0.86), -10.4, 8.0, -7, z0 - 0.14, 0.001, 0.8, 5, 0.12)
  patch(g, STONES, 7.4, 9.4, 14.7, z0 - 0.05, 0, 0.8, 5, 0.2)
  patch(g, shade(old, 0.96, 0.95, 0.96), -near, z1 + 0.16, near, 18.25, 0.02, 0.8, 8, 0.12)
  for (const s of [-1, 1]) patch(g, old, s < 0 ? -E : near, z1 + 0.16, s < 0 ? -near : E, 18.25, 0.02, 5, 8, 0.12)
  for (let i = 0; i < 420; i++) tuft(g, r, span(r, -30, 30), pick(r, [z1 + 0.05, z1 + 0.17, 18.2, z0 - 0.17]) + span(r, -0.03, 0.03), span(r, 0.03, 0.12), 0, pick(r, [0xe8e8b0, 0xd0d8a0, 0xf0d8a8]), 5)
  litter(g, r, 900, () => { const k = r(); return [span(r, -28, 28), k < 0.6 ? 0.01 : 0.02, k < 0.6 ? z1 - 0.35 * r() ** 2 : k < 0.7 ? span(r, z0, z1) : 18.2 - 1.7 * r() ** 2] }, 0.06)
  // the bank on the other side, where people watch from
  const xs = Array.from({ length: 65 }, (_, i) => -near + (2 * near * i) / 64), P: Vec3[] = [], n = xs.length, k = 26
  for (let j = 0; j < k; j++) for (const x of xs) { const z = 34 - ((34 - 18.2) * j) / (k - 1); P.push([x, land(x, z) + (j === k - 1 ? 0.015 : 0.06 * noise(x / 1.8, z / 1.8, 4)), z]) }
  g.rnd = 90
  g.sheet(n, k, P, () => GRASS, undefined, (i, j) => 1 + 0.22 * fbm(xs[i] / 5, j / 3, 9))
  const lawn = (): Vec3 => { const x = 9 + span(r, -13, 13) * Math.sqrt(r()), z = 18.25 + 8 * r() ** 1.2; return [x, land(x, z), z] }
  for (let i = 0; i < 15000; i++) { const [x, y, z] = lawn(); tuft(g, r, x, z, span(r, 0.05, 0.13), y, pick(r, [0xd4d8a4, 0xc4c894, 0xe0dcb0, 0xe8d0a4, 0xd8c498]), 5) }
  litter(g, r, 420, lawn, 0.11)
  // wires above it
  const c = paint(MAT.CONCRETE, 0xd8d4cc)
  let last: Vec3[] | null = null
  for (const x of [-182, -146, -110, -74, -38, -2, 34, 70, 106, 142, 178]) {
    const z = 18.9, H = 9.2, arms: Vec3[] = []
    g.tube(c, [x, 0, z], [x, H, z], 0.17, 0.1, 10, true, 0.6)
    for (const [y, a] of [[H - 0.2, 0.75], [H - 1, 0.55]]) { g.box(shade(BROWN, 1.5), x - 0.04, y - 0.04, z - a, x + 0.04, y + 0.04, z + a); for (const s of [-1, 1]) { g.lathe(paint(MAT.PLASTER, 0xd8d2c4), x, z + s * a * 0.95, [[0.03, y + 0.04], [0.05, y + 0.1], [0.03, y + 0.15], [0, y + 0.18]], 7); arms.push([x, y + 0.17, z + s * a * 0.95]) } }
    if (last) arms.forEach((p, i) => wire(g, last![i], p, 0.7, 0.012, Math.abs(x) < 80 ? 14 : 5))
    last = arms
  }
}

/** Houses on both sides of the plot. */
function neighbours(g: Geo, r: Rand, forest: Forest) {
  // yellow, flat roofed, with a loggia
  const yellow = style(rng(8), { wall: paint(MAT.PLASTER, 0xe2cd92), trim: paint(MAT.PLASTER, 0xd8c890), frame: paint(MAT.PLASTER, 0x54443a), shutters: 0, seed: 0 })
  g.at(-23.4, 2.35, -4, 0, () => {
    const W = 10.8, D = 9, H = 5.45
    g.box(paint(MAT.PLASTER, 0x7a7468), 0.4, 0, -2.2, W - 0.4, H - 0.3, -2.15, F.PZ, 0.35)
    row(g, r, W, { y0: 0, y1: 4.8, open: [{ x0: 1.3, x1: 2.5, a: 2.9, b: 4.1, t: 'win' }, { x0: 3.8, x1: 7.6, a: 2.1, b: 4.6, t: 'blind' }] }, yellow, 0, 70)
    g.box(shade(BROWN, 1.3), 3.8, 2.95, -0.03, 7.6, 3, 0.02); for (let x = 3.9; x < 7.6; x += 0.14) g.tube(shade(BROWN, 1.3), [x, 2.1, 0], [x, 2.96, 0], 0.009, 0.009, 3, false)
    row(g, r, W, { y0: 4.8, y1: H, open: [] }, yellow, 0, 70)
    g.at(W, 0, 0, Math.PI / 2, () => row(g, r, D, { y0: 0, y1: H, open: [{ x0: 4.6, x1: 5.3, a: 3.7, b: 4.35, t: 'win' }, { x0: 6, x1: 6.7, a: 3.7, b: 4.35, t: 'win' }] }, yellow, 0, 70))
    g.quad(yellow.wall, W, 0, -D, 0, 0, -D, 0, H, -D, W, H, -D, 0.7); g.quad(yellow.wall, 0, 0, -D, 0, 0, 0, 0, H, 0, 0, H, -D, 0.7)
    g.box(shade(BROWN, 1.6), -0.05, H, -D - 0.05, W + 0.05, H + 0.07, 0.05, F.ALL, 1, paint(MAT.CONCRETE, 0xa0b4bc))
    g.solid(0, 0, -D, W, H, 0)
  })
  // left of the garage: a low front with doors, a fence on top of it
  g.at(-24.5, 0, 7, 0, () => {
    const st = { ...yellow, wall: CLAY, frame: paint(MAT.PLASTER, 0x6a4a3a) }
    row(g, r, 14.18, { y0: 0, y1: 2.55, open: [{ x0: 2, x1: 4.4, a: 0.02, b: 2.1, t: 'garage' }, { x0: 7.2, x1: 8.2, a: 0.02, b: 2.1, t: 'door' }, { x0: 9.4, x1: 11.6, a: 0.02, b: 2.1, t: 'garage' }] }, st, 0, 50)
    g.box(COPING, 0, 2.55, -0.3, 14.18, 2.62, 0.08); g.at(0, 2.62, -0.12, 0, () => boards(g, r, 14.1, 0.95, true, 0x9a7a64)); g.solid(0, 0, -5, 14.18, 2.6, 0)
    patch(g, shade(STONES, 0.8), 0, -9.05, 14.18, -0.3, 2.52, 1.5, 4)
  })
  // grey-white, modern, on the right
  const pale = style(rng(9), { wall: paint(MAT.PLASTER, 0xe4e2e2), trim: paint(MAT.CONCRETE, 0xc8c4c0), frame: paint(MAT.PLASTER, 0x484c50), shutters: 0, seed: 16 })
  g.at(14.9, 0, 3.4, 0, () => {
    const W = 11, D = 11, H = 9.5
    g.box(paint(MAT.PLASTER, 0x7a7672), 0.4, 0, -2.4, W - 0.4, H - 0.6, -2.35, F.PZ, 0.35)
    const win = (x: number, w: number, a = 0.9, b = 2.3, t: 'win' | 'french' = 'win') => ({ x0: x, x1: x + w, a, b, t })
    row(g, r, W, { y0: 0, y1: 3.3, open: [{ x0: 5.6, x1: 9.6, a: 0.02, b: 2.4, t: 'garage' }] }, pale, 0, 80)
    row(g, r, W, { y0: 3.3, y1: 6.3, open: [win(1.2, 2.2), win(6, 2.8, 0.1, 2.4, 'french')] }, pale, 0, 80)
    row(g, r, W, { y0: 6.3, y1: H, open: [win(0.8, 2.6, 0.1, 2.4, 'french'), win(6, 2.8, 0.1, 2.4, 'french')] }, pale, 0, 80)
    balcony(g, r, 0.05, 4.4, 6.3, 1.3, 0, pale); balcony(g, r, 5.4, 10.8, 6.3, 1.3, 0, pale)
    for (const s of [0, 1]) g.at(s ? W : 0, 0, s ? 0 : -D, s ? Math.PI / 2 : -Math.PI / 2, () => { row(g, r, D, { y0: 0, y1: 6.3, open: [win(6, 1, 4, 5.4)] }, pale, 0, 80); row(g, r, D, { y0: 6.3, y1: H, open: [win(3, 1.2), win(7, 1.2)] }, pale, 0, 80) })
    g.quad(pale.wall, W, 0, -D, 0, 0, -D, 0, H, -D, W, H, -D, 0.7)
    g.box(ANTHRACITE, -0.12, H, -D - 0.12, W + 0.12, H + 0.22, 1.35, F.ALL, 1, paint(MAT.ASPHALT, 0xb8b4ae))
    const steel = paint(MAT.METAL, 0xcfd2d2)
    g.tube(steel, [0.55, 6.6, 0.16], [0.55, 11.6, 0.16], 0.09, 0.09, 12); g.tube(steel, [0.55, 11.65, 0.16], [0.55, 11.72, 0.16], 0.17, 0.05, 12)
    g.solid(0, 0, -D, W, H, 0)
  })
  // entrance beside it, reached by steps
  g.at(14.45, 1.7, 1, 0, () => { for (let i = 0; i < 9; i++) g.box(shade(BLOCKS, 0.8), -1.55, 0, -i * 0.28 - 0.28, -0.05, (i + 1) * 0.17, -i * 0.28, F.PZ | F.PY | F.NX, 0.7); g.box(pale.wall, -1.7, 0, -5.4, 0.45, 4.2, -2.55, F.ALL, 0.7); g.box(paint(MAT.METAL, 0x8c8884), -1.35, 1.55, -2.55, -0.45, 3.6, -2.53, F.PZ); g.tube(ANTHRACITE, [-1.6, 0.9, 0], [-1.6, 2.45, -2.5], 0.02, 0.02, 6); for (const t of [0, 0.5, 1]) g.tube(ANTHRACITE, [-1.6, t * 1.55, -2.5 * t], [-1.6, 0.9 + t * 1.55, -2.5 * t], 0.015, 0.015, 5) })

  // spruces far on the left
  for (const [x, z, s] of [[-23.4, 1.2, 0.78], [-26.4, -0.6, 0.7], [-21.8, -2.6, 0.62], [-37, 3, 0.8], [33, -4, 0.7]]) forest.put(g, 'fir', x, z, land(x, z) - 0.1, s, 70)
  const plastered = () => style(r, { wall: paint(MAT.PLASTER, pick(r, [0xefeade, 0xe8d8b0, 0xe4c8a0, 0xd9d8d2, 0xe9dcc6, 0xd8b898, 0xc8d0b8, 0xf0ece4, 0xe0c090])), trim: paint(MAT.PLASTER, 0xf0ede4), frame: paint(MAT.PLASTER, pick(r, [0xf2f2ee, 0x5b4636, 0x6a4430])), storey: 2.75, groundH: 2.85, ground: 'flat', bands: false, shutters: 0.12 })
  // the rest of the street: uphill on terraces, downhill behind the bank
  const lod = (d: number) => (d < 48 ? 0 : d < 85 ? 1 : d < 170 ? 2 : 3)
  for (const s of [-1, 1]) for (let x = s < 0 ? -36 : 37; Math.abs(x) < 215; x += s * span(r, 17, 23)) {
    const z = span(r, -5, -2), w = span(r, 8.5, 11), d = span(r, 8, 10), L = lod(Math.abs(x)), y = land(x, z + d / 2) - 0.05
    const st = x === -36 ? style(rng(4), { wall: paint(MAT.PLASTER, 0xe8e6e2), kind: 'punched', shutters: 0.1 }) : plastered()
    g.at(x, y, z, span(r, -0.04, 0.04), () => house(g, r, { w, d, storeys: 2, lod: L, st, hip: r() < 0.3 && x !== -36 ? 0.8 : 0, porch: r() < 0.4 }))
    if (L < 3) { const wall = pick(r, [CLAY, WALL, BRICK, paint(MAT.PLASTER, 0xe0dcd0)]), h = span(r, 0.8, 1.3); g.box(wall, x - 8, 0, 8.9, x + 5.4, h, 9.1, F.SIDES | F.PY, 0.6); if (r() < 0.5) g.at(x - 8, h, 9, 0, () => hedge(g, r, 13.4, 0.8, 0.6, L < 1, 0xa8b090)) }
    if (L < 3 && r() < 0.7) parkedCar(g, r, x + 3, r() < 0.5 ? 10.95 : 15.2, 0, 0, false)
    for (let i = 0; i < 2; i++) { const a = x + span(r, -9, 9), b = pick(r, [6, -12, -15]) + span(r, -1, 1); forest.put(g, pick(r, ['winter', 'winter', 'fir', 'pine']), a, b, land(a, b) - 0.05, span(r, 0.45, 0.8), 28) }
  }
  const rows = [46, 82, 126, 170]
  for (const [i, z0] of rows.entries()) for (let x = -200 + i * 7; x < 200; x += span(r, 18, 25)) {
    if (i === 0 && x > -14 && x < 24) continue // the meadow
    const z = z0 + span(r, -2, 3), L = lod(Math.hypot(x, z)), y = land(x, z) - 0.05
    g.at(x, y, z, (i % 2 ? 0 : Math.PI) + span(r, -0.06, 0.06), () => house(g, r, { w: span(r, 9, 12), d: span(r, 8, 10), storeys: r() < 0.7 ? 2 : 1, lod: L, st: plastered(), hip: r() < 0.3 ? 0.8 : 0 }))
    for (let k = 0; k < 2; k++) { const a = x + span(r, 6, 12), b = z + span(r, -12, 10); if (b > 27) forest.put(g, pick(r, ['winter', 'winter', 'winter', 'fir']), a, b, land(a, b) - 0.05, span(r, 0.5, 0.95), 28) }
  }
  for (const z of [64, 148]) { patch(g, ASPHALT, -230, z - 3, 230, z + 3, land(0, z) + 0.12, 12, 2, 0.15); g.at(-230, land(0, z) + 0.12, z, 0, () => streetDetail(g, r, 460, 6, 2, { centre: false })) }
  for (const [x, z, s] of [[-8, 32, 0.8], [23, 34, 0.9], [2, 41, 0.75], [15, 45, 0.9], [-20, 30, 0.7]]) forest.put(g, 'winter', x, z, land(x, z) - 0.05, s, 30)
}

/** The slope behind: gardens with sheds first, then bare woods. */
function hill(g: Geo, r: Rand, E: number, forest: Forest) {
  const axis = (from: number, to: number, fine: (v: number) => number) => { const v = [from]; while (v.at(-1)! < to - 1e-6) v.push(Math.min(to, v.at(-1)! + fine(v.at(-1)!))); return v }
  const step = (v: number) => (Math.abs(v) < 45 ? 1.6 : Math.abs(v) < 110 ? 4 : 9)
  // grid lines pass along the edges of the plot, whose cells are left out
  const xs = [...axis(-E, -24.5, step), ...axis(-24.5, PLOT.x0, step).slice(1), ...axis(PLOT.x0, PLOT.x1, step).slice(1), ...axis(PLOT.x1, 26, step).slice(1), ...axis(26, E, step).slice(1)]
  const zs = [...axis(-E, PLOT.z0, step), ...axis(PLOT.z0, -2, step).slice(1), ...axis(-2, 9.4, step).slice(1)].reverse()
  const n = xs.length, P: Vec3[] = []
  for (const z of zs) for (const x of xs) P.push([x, land(x, z) - (z > 9.3 ? 0.03 : 0), z])
  const floor = paint(MAT.DIRT, 0xb09078), wild = paint(MAT.GRASS, 0xc8b094), far = paint(MAT.GRASS, 0xbcaa94)
  const wood = (x: number, z: number) => -z + 9 * noise(x / 14, 2, 8) > 45 - 9 * smooth(-10, -40, x) - 10 * smooth(20, 60, x)
  g.rnd = 70
  g.sheet(n, zs.length, P, (i, j) => {
    const x = (xs[i] + xs[i + 1]) / 2, z = (zs[j] + zs[j + 1]) / 2
    if (z > PLOT.z0 && x > PLOT.x0 && x < PLOT.x1) return null
    if (z > -2 && x > -24.5 && x < 26) return x > 14.4 && z < 2.4 ? GRASS : null
    return wood(x, z) ? floor : z < -24 ? (Math.abs(x) > 60 ? far : wild) : GRASS
  }, undefined, (i, j) => 1 + 0.25 * fbm(xs[i] / 7, zs[j] / 7, 12))
  // where the sheet is cut the ground shows its side: a low wall
  const edge = (ax: number, az: number, bx: number, bz: number, from: (x: number, z: number) => number) => {
    const m = Math.ceil(Math.hypot(bx - ax, bz - az)), c = paint(MAT.CONCRETE, 0xc4b8a4)
    for (let i = 0; i < m; i++) { const x = ax + ((bx - ax) * i) / m, z = az + ((bz - az) * i) / m, X = ax + ((bx - ax) * (i + 1)) / m, Z = az + ((bz - az) * (i + 1)) / m, a = from(x, z), b = from(X, Z), A = land(x, z), B = land(X, Z), lo = Math.min(a, b, A, B) - 0.5, y = Math.max(a, A) + 0.005, Y = Math.max(b, B) + 0.005; g.quad(c, x, lo, z, X, lo, Z, X, Y, Z, x, y, z, 0.7); g.quad(c, X, lo, Z, x, lo, z, x, y, z, X, Y, Z, 0.7) }
  }
  const zero = () => 0; edge(-24.5, 9.4, -24.5, -2, zero); edge(-24.5, -2, PLOT.x0, -2, zero); edge(26, 2.4, 26, 9.4, zero); edge(PLOT.x1, 2.4, 26, 2.4, zero)
  edge(PLOT.x0, 9.3, PLOT.x0, PLOT.z0, (_, z) => ground(PLOT.x0 + 0.3, z)); edge(PLOT.x1, 2.4, PLOT.x1, PLOT.z0, (_, z) => ground(PLOT.x1 - 0.3, z)); edge(PLOT.x0, PLOT.z0, PLOT.x1, PLOT.z0, (x) => ground(x, PLOT.z0 + 0.3))
  patch(g, BLOCKS, 14.4, 2.4, 26, 9.4, 0.004, 1.4, 5, 0.1); patch(g, shade(BLOCKS, 0.9), -24.5, 7, -10.32, 9.5, 0.008, 1.4, 5, 0.1)
  // the neighbours' huts
  const hut = (x: number, z: number, w: number, d: number, h: number, wall: Paint, roof: Paint) => {
    const y = land(x, z + d / 2) - 0.1
    g.at(x, y, z, 0, () => { g.box(wall, -w / 2, -1.5, -d / 2, w / 2, h, d / 2, F.SIDES, 0.7); for (const s of [1, -1]) g.poly(wall, s > 0 ? [[w / 2, h, d / 2], [w / 2, h, -d / 2], [w / 2, h + d * 0.3, 0]] : [[-w / 2, h, -d / 2], [-w / 2, h, d / 2], [-w / 2, h + d * 0.3, 0]])
      for (const s of [1, -1]) { const e = d / 2 + 0.3, a: Vec3[] = [[-w / 2 - 0.25, h - 0.18, s * e], [w / 2 + 0.25, h - 0.18, s * e], [w / 2 + 0.25, h + d * 0.3 + 0.05, 0], [-w / 2 - 0.25, h + d * 0.3 + 0.05, 0]]; slab(g, roof, BROWN, s > 0 ? a : [a[1], a[0], a[3], a[2]], 0.08) }
      g.box(paint(MAT.METAL, 0x343a3e), -w * 0.3, 0.9, d / 2, -w * 0.05, 1.8, d / 2 + 0.02, F.PZ); g.box(shade(BROWN, 1.4), w * 0.12, 0, d / 2, w * 0.12 + 0.85, 2, d / 2 + 0.03, F.ALL & ~F.NZ) })
  }
  const tile = paint(MAT.ROOF_TILE, 0xc8a090)
  hut(18, -25, 5, 4, 2.4, paint(MAT.WOOD, 0xc8a888), tile); hut(-20, -31, 5.4, 4.2, 2.5, paint(MAT.PLASTER, 0xe0d4b8), tile); hut(27, -30, 6, 5, 2.6, paint(MAT.PLASTER, 0xd8d0c4), tile)
  const inside = (x: number, z: number, d = 0) => x > PLOT.x0 - d && x < PLOT.x1 + d && z > PLOT.z0 - d
  for (let i = 0; i < 700; i++) { const x = span(r, -24, 28), z = span(r, -50, -12); if (!inside(x, z, 0.3)) tuft(g, r, x, z, span(r, 0.2, 0.6), land(x, z), pick(r, [0xd8c8a0, 0xc0ac88, 0xa89070]), 7, MAT.WOOD) }
  for (let i = 0; i < 26; i++) { const x = span(r, -34, 38), z = span(r, -42, -20.5); if (inside(x, z, 1.2) || (x > -19 && x < -9 && z > -35)) continue; const k = r(); forest.put(g, k < 0.6 ? 'winter' : k < 0.75 ? 'fir' : 'bramble', x, z, land(x, z) - 0.1, k < 0.6 ? span(r, 0.35, 0.65) : k < 0.75 ? 0.45 : span(r, 0.6, 1.1), 26) }
  // the woods
  for (let z = -34; z > -E + 6; z -= -z < 80 ? 4.6 : 8.5) for (let x = -E + 6; x < E; x += -z < 80 ? 5.6 : 9.5) {
    const a = x + span(r, -2.6, 2.6), b = z + span(r, -2.2, 2.2)
    if (!wood(a, b) || inside(a, b, 0.6) || (Math.abs(x) > 130 && r() < 0.4)) continue
    forest.put(g, r() < 0.93 ? 'winter' : 'fir', a, b, land(a, b) - 0.15, span(r, 0.72, 1.08), 25)
  }
}

export function hillside(opts: { clear: { x: number; z: number }; seed?: number; razed?: boolean }) {
  const seed = opts.seed ?? SEED, g = new Geo(1 << 21), forest = new Forest(rng(seed + 1))
  const doors = plot(g, forest, seed + 2, opts.razed)
  pit(g)
  around(g, forest, seed)
  // Only what the rubble can reach has to be solid. The solver takes the first 256, so those nearest to the house come first.
  const far = ({ c, h }: Collider) => Math.hypot(Math.max(0, Math.abs(c[0]) - h[0] - HOUSE.side), Math.max(0, c[2] - h[2], -10 - c[2] - h[2]))
  return { mesh: g.finish(), doors, colliders: g.colliders.filter(c => Math.abs(c.c[0]) - c.h[0] < 34 && Math.abs(c.c[2]) - c.h[2] < 30).sort((a, b) => far(a) - far(b)) }
}

/** Street, neighbours, hill and meadows around the plot. */
export function around(g: Geo, forest: Forest, seed: number, E = 230) {
  const r = rng(seed)
  drive(g, r)
  street(g, r, E)
  neighbours(g, r, forest)
  hill(g, r, E, forest)
  // meadows behind the bank
  for (const [x0, x1] of [[-E, -46], [-46, 46], [46, E]]) {
    const near = x0 === -46, z0 = near ? 34 : 18.2, n = Math.round((x1 - x0) / (near ? 4 : 9)), m = Math.round((E - z0) / 8), P: Vec3[] = []
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, z = E - ((E - z0) * j) / m; P.push([x, land(x, z) - (j === m ? 0.02 : 0), z]) }
    g.sheet(n + 1, m + 1, P, () => GRASS, undefined, (i, j) => 1 + 0.3 * fbm(P[j * (n + 1) + i][0] / 16, P[j * (n + 1) + i][2] / 16, 14))
  }
  const far = relief(E, 130, seed)
  countryside(g, E, (x, z) => land(x, z) + far(x, z), seed, 90, paint(MAT.DIRT, 0x8c7a70))
}
