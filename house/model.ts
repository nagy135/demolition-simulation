// Everything the page shows, built from the same parts as the "Orange House" scene of the demolition project.
import { F, MAT, paint } from '../src/props/geo'
import { cross, rng } from '../src/math'
import { Geo } from '../src/props/geo'
import { Forest } from '../src/props/nature'
import { BIRDS, PARTS, PLOT, bed, buildPart, parrot } from '../src/props/home'
import { DOORS } from '../src/props/home/front'
import { sectional } from '../src/props/home/parking'
import { CELLAR, COURT, HOUSE } from '../src/props/home/plan'
import { Plot, type P2 } from '../src/props/home/kit'
import { ABOVE } from './cuts'
import { around } from '../src/props/hillside'
import { keep } from '../src/build/mason'
import { untouched, type Solid } from '../src/scenes/hillside'

type Vec3 = [number, number, number]
export interface Mesh { f: Float32Array; u: Uint32Array; idx: Uint32Array; nv: number; ni: number }
/** `far`: simpler trees, seen in place of the ones of the same name where these are far away. */
export interface Part { name: string; around: boolean; mesh: Mesh & { spots?: number[] }; far?: boolean }
export interface Box { lo: Vec3; hi: Vec3; place: number }

/** Trees in world coordinates; `spots` has for each one where its triangles end, and its x and z. */
class Wood extends Geo {
  spots: number[] = []
  stand(t: Geo, rnd: number, ...rest: number[]) { const [x, y, z, yaw, s, r, g, b, sy] = rest; this.rnd = rnd; this.stamp(t, x, y, z, yaw, s, r, g, b, sy); this.spots.push(this.ni, x, z) }
}
/** Trees near the house in detail, the others ever simpler. Bare ones with many twigs stand in two woods: `near` is for when they
 *  are close to the eye, `far` has the same trees with fewer twigs. */
class Trees extends Forest {
  rest = new Wood(1 << 16)
  near = new Wood(1 << 16)
  far = new Wood(1 << 16)
  constructor(private random: () => number, private level: number) { super(random) }
  override put(g: Geo, kind: string, x: number, z: number, y = 0, scale = 1) {
    const w = g.world(x, y, z), d = Math.hypot(w[0], w[2] + 12) * this.level, detail = d < 45 ? 1 : d < 66 ? 2 : d < 105 ? 3 : 4, r = this.random, span = (a: number, b: number) => a + (b - a) * r()
    const s = scale * span(0.82, 1.18), tone = span(0.86, 1.12), warm = span(0.94, 1.1)
    g.rnd = Math.floor(r() * 256)
    const q = g.world(x + 1, y, z), size = Math.hypot(q[0] - w[0], q[2] - w[2]), which = Math.floor(r() * (detail < 2 ? 3 : 2))
    const at = [...w, r() * 6.283 + Math.atan2(w[2] - q[2], q[0] - w[0]), s * size, tone * warm, tone, tone * 0.98, s * size * span(0.92, 1.12)]
    const bare = kind === 'winter' && detail < 3
    ;(bare ? this.near : this.rest).stand(this.get(kind, which, detail), g.rnd, ...at)
    if (bare) this.far.stand(this.get(kind, which % 2, detail + 1), g.rnd, ...at)
  }
}

/** What the three garden buildings hide until they are entered or cut open: walls of some thickness, a floor and a few things. */
function interiors(g: Geo) {
  const wood = paint(MAT.WOOD, 0xd8c0a0), dark = paint(MAT.WOOD, 0x9c7c5c), white = paint(MAT.RENDER, 0xd8d2c4), floor = paint(MAT.CONCRETE, 0xe0d8c8), room = (x0: number, x1: number, z0: number, z1: number, y0: number, ridge: number, top: (z: number) => number, wall: typeof wood) => {
    g.box(floor, x0 - 0.1, y0 - 0.14, z0 - 0.1, x1 + 0.1, y0, z1 + 0.1)
    g.quad(wall, x1, y0, z1, x0, y0, z1, x0, top(z1), z1, x1, top(z1), z1, 0.5, 0.8, 0.8); g.quad(wall, x0, y0, z0, x1, y0, z0, x1, top(z0), z0, x0, top(z0), z0, 0.5, 0.8, 0.8)
    const c: Vec3[] = [[x0, y0, z1], [x0, y0, z0], [x0, top(z0), z0], [x0, top(ridge), ridge], [x0, top(z1), z1]]; g.poly(wall, c, 0.7); g.poly(wall, c.map((p): Vec3 => [x1, p[1], p[2]]).reverse(), 0.7)
  }
  // birdhouse: nest boxes in rows, a counter for the seed, perches
  room(-4.56, 4.22, -30.06, -25.04, 11.5, -28.3, z => (z > -28.3 ? 14.62 + (1.25 * (-24.9 - z)) / 3.4 : 15.87 - (-28.3 - z) * 0.42) - 0.08, white)
  g.box(white, -1.15, 11.5, -30.06, -1.03, 14.4, -26.6)
  for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) { const x = -0.85 + i * 0.56, y = 12.25 + j * 0.55; if (x > 3.8) continue; g.rnd = (i * 71 + j * 37) & 255; g.box(j % 2 ? wood : dark, x, y, -30.05, x + 0.48, y + 0.42, -29.66); g.tube(paint(MAT.PLASTER, 0x2c2622), [x + 0.24, y + 0.24, -29.665], [x + 0.24, y + 0.24, -29.65], 0.07, 0.07, 10); g.box(dark, x + 0.18, y + 0.1, -29.66, x + 0.3, y + 0.12, -29.55) }
  g.box(dark, -0.9, 12.28, -25.7, 1.5, 12.34, -25.06); for (const x of [-0.8, 1.4]) g.box(dark, x - 0.04, 11.5, -25.68, x + 0.04, 12.28, -25.6); for (let i = 0; i < 4; i++) g.lathe(paint(MAT.PLASTER, [0xd8a848, 0x5c8c6c, 0xd8d0c0, 0xb85c40][i]), -0.55 + i * 0.52, -25.35, [[0.13, 12.34], [0.15, 12.6], [0.14, 12.62], [0.12, 12.62], [0, 12.56]], 12)
  for (const [y, z] of [[13.8, -28.2], [13.45, -27.4]]) // above the heads of visitors
    g.tube(wood, [-1.0, y, z], [4.2, y, z], 0.022, 0.022, 7)
  // hut: work bench, stool, shelf
  room(0.42, 4.98, -39.28, -36.62, 16.54, -37.95, z => 18.86 + 1.1 * (1 - Math.abs(z + 37.95) / 1.45) - 0.12, wood)
  g.box(dark, 0.5, 17.35, -39.26, 3.2, 17.42, -38.66); for (const x of [0.6, 3.1]) g.box(dark, x - 0.04, 16.54, -38.76, x + 0.04, 17.35, -38.68); g.box(dark, 0.5, 18.05, -39.27, 3.2, 18.09, -39.03)
  for (let i = 0; i < 7; i++) g.lathe(paint(MAT.PLASTER, [0xb04838, 0xd8b060, 0x5c7c8c, 0xd8d0c0, 0x6c8c58][i % 5]), 0.7 + i * 0.36, -39.15, [[0.06, 18.09], [0.07, 18.25], [0.05, 18.27], [0, 18.27]], 9)
  g.lathe(dark, 1.7, -38.1, [[0.02, 16.54], [0.03, 16.95], [0.17, 16.97], [0.17, 17.01], [0, 17.01]], 12)
  // shop: bench with a vice, tools on the wall above it, a shelf of tins, rakes and spades on the left
  room(-9.14, -6.71, -18.19, -16.01, 8.02, -17.1, z => 10.84 - 0.304 * (z + 18.25), paint(MAT.WOOD, 0xc8b496))
  const iron = paint(MAT.METAL, 0x4a4e52), red = paint(MAT.PLASTER, 0xb03a2c), W = -18.18
  g.box(wood, -9.1, 8.84, W, -7.5, 8.91, -17.6); for (const x of [-9.02, -7.6]) for (const z of [-18.1, -17.68]) g.box(dark, x - 0.04, 8.02, z - 0.04, x + 0.04, 8.84, z + 0.04); g.box(dark, -9.06, 8.3, W, -7.56, 8.34, -17.66)
  g.box(iron, -7.86, 8.91, -17.8, -7.7, 9.03, -17.66); g.box(iron, -7.86, 8.95, -17.62, -7.7, 9.05, -17.57); g.tube(iron, [-7.78, 8.98, -17.66], [-7.78, 8.98, -17.44], 0.014, 0.014, 8); g.tube(iron, [-7.88, 8.98, -17.45], [-7.68, 8.98, -17.45], 0.008, 0.008, 6)
  g.box(dark, -9.05, 9.15, W, -7.45, 9.85, W + 0.025); g.box(wood, -9.1, 10.06, W, -7.3, 10.1, W + 0.24)
  for (let i = 0; i < 8; i++) { const x = -8.96 + i * 0.21, r = 0.055 + 0.012 * (i % 3), y = 10.1, c = paint(MAT.PLASTER, [0x3f6f8c, 0xd8a83c, 0xd8d0c0, 0xa83c2c, 0x50784c][i % 5]); g.lathe(c, x, W + 0.12, [[r, y], [r, y + 0.13 + 0.03 * (i % 2)], [r * 0.9, y + 0.15 + 0.03 * (i % 2)], [0, y + 0.15 + 0.03 * (i % 2)]], 12) }
  for (let i = 0; i < 3; i++) { const x = -8.9 + i * 0.17; g.box(wood, x - 0.014, 9.25, W + 0.03, x + 0.014, 9.58, W + 0.055); g.box(iron, x - 0.065, 9.55, W + 0.028, x + 0.05 + 0.02 * i, 9.6 + 0.01 * i, W + 0.065) } // hammers
  for (let i = 0; i < 5; i++) { const x = -8.36 + i * 0.07, l = 0.16 + 0.035 * i; g.box(iron, x - 0.009, 9.72 - l, W + 0.028, x + 0.009, 9.72, W + 0.036); g.box(iron, x - 0.02, 9.7, W + 0.028, x + 0.02, 9.735, W + 0.038) } // spanners
  g.poly(iron, [[-7.92, 9.34, W + 0.035], [-7.52, 9.5, W + 0.035], [-7.52, 9.53, W + 0.035], [-7.92, 9.5, W + 0.035]], 0.9); g.box(red, -8, 9.35, W + 0.028, -7.9, 9.5, W + 0.05) // saw
  g.box(red, -8.86, 8.91, -17.98, -8.46, 9.07, -17.78); g.box(iron, -8.76, 9.07, -17.89, -8.56, 9.1, -17.87) // tool box
  for (const [i, z] of [-17.35, -17.05, -16.75, -16.45].entries()) {
    const a: Vec3 = [-8.98, 8.3, z], b: Vec3 = [-9.1, 9.55, z + 0.03]; g.tube(wood, a, b, 0.015, 0.015, 7)
    if (i % 2) { g.box(iron, -9, 8.06, z - 0.19, -8.96, 8.09, z + 0.19); g.tube(iron, [-8.98, 8.08, z], a, 0.01, 0.012, 6); for (let k = 0; k < 9; k++) g.box(iron, -8.96, 8.06, z - 0.185 + k * 0.045, -8.89, 8.07, z - 0.175 + k * 0.045) } else g.box(iron, -8.995, 8.03, z - 0.1, -8.97, 8.32, z + 0.1)
  }
  g.lathe(iron, -8.6, -17.9, [[0.11, 8.34], [0.15, 8.6], [0.14, 8.6], [0.1, 8.36], [0, 8.36]], 14); g.box(paint(MAT.PLASTER, 0x3c6c48), -8.2, 8.34, -18.05, -7.85, 8.7, -17.85) // bucket, canister
}

const seed = 29
let plates: Solid[] = []
/** Builds one part per step, so that the page can draw in between. */
/** The door of the garage, 0 shut to 1 open. */
export function garageDoor(up: number) { const g = new Geo(2048); sectional(g, up); return g }

export function* build(fine: number): Generator<Part> {
  const trees = new Trees(rng(seed + 1), fine < 0.5 ? 2 : fine < 1 ? 1.4 : 1)
  const h = untouched(fine < 0.5 ? 5 : fine < 1 ? 8 : 14)
  plates = h.plates
  yield { name: 'house', around: false, mesh: { f: new Float32Array(h.vertices), u: new Uint32Array(h.vertices), idx: h.indices, nv: h.vertices.byteLength / 32, ni: h.indices.length } }
  const groups = new Map<string, Geo>()
  function* wood(name: string, around: boolean): Generator<Part> {
    yield { name, around, mesh: trees.rest }
    for (const far of [false, true]) yield { name: 'bare ' + name, around, far, mesh: far ? trees.far : trees.near }
    for (const k of ['rest', 'near', 'far'] as const) trees[k] = new Wood(1 << 16)
  }
  const doors = DOORS.map(() => new Geo(512))
  for (const [i, part] of PARTS.entries()) {
    let g = groups.get(part.place)
    if (!g) groups.set(part.place, (g = new Geo(1 << 16)))
    const p = new Plot(g, rng(seed + 2 + i * 17), trees, fine)
    p.birds = false // they are drawn one by one: they move
    p.ceiling = 0x5c5a58
    if (part.place === 'around' && PARTS[i - 1].place !== 'around') yield* wood('trees', false)
    buildPart(p, part.build, doors)
    if (PARTS[i + 1]?.place !== part.place) yield { name: part.place, around: part.place === 'around', mesh: g }
  }
  for (const [i, door] of DOORS.entries()) yield { name: door.name, around: false, mesh: doors[i] }
  yield { name: 'garageDoor', around: false, mesh: garageDoor(0) }
  const rooms = new Geo(1 << 14); interiors(rooms)
  yield { name: 'rooms', around: false, mesh: rooms }
  const g = new Geo(1 << 20)
  around(g, trees, seed, 230)
  yield { name: 'land', around: true, mesh: g }
  yield* wood('woods', true)
}
const SHOULDER = 0.3
export const birds = () => BIRDS.map(b => {
  const g = new Geo(2048), wings = [-1, 1].map(s => { const w = new Geo(512), at: Vec3 = [s * 0.09, SHOULDER, -0.02]; w.at(-at[0], -at[1], -at[2], 0, () => parrot(w, b.body, b.wing, s)); return { at, mesh: w as Mesh } })
  parrot(g, b.body, b.wing, 0)
  return { ...b, mesh: g as Mesh, wings }
})
/** The hill as a block, sawn off at x: corners, what the side faces, how deep below the surface (1 = at it). */
export function block(X: number) {
  const x1 = Math.min(X, PLOT.x1 - 0.05), x0 = PLOT.x0 - 0.31, z0 = PLOT.z1 + 0.31, z1 = PLOT.z0 - 0.31, base = -1.7, pos: number[] = [], nor: number[] = [], top: number[] = [], idx: number[] = []
  // only what lies below the cellar where the house stands
  const height = (x: number, z: number) => (Math.abs(x) < HOUSE.side + 0.02 && z < HOUSE.front && z > HOUSE.rear - 0.02 ? CELLAR - 0.19 : bed(x, z) - 0.03)
  const face = (n: number, at: (t: number) => [number, number], normal: Vec3) => {
    const from = pos.length / 3
    for (let i = 0; i <= n; i++) { const [x, z] = at(i / n), y = height(x, z); for (const [v, t] of [[y, 1], [Math.max(base, y - 0.6), 0], [base, 0]]) { pos.push(x, v, z); nor.push(...normal); top.push(t) } }
    for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const a = from + i * 3 + k; idx.push(a, a + 1, a + 3, a + 3, a + 1, a + 4) }
  }
  face(520, t => [x1, z0 + (z1 - z0) * t], [1, 0, 0]); face(60, t => [x0 + (x1 - x0) * t, z0], [0, 0, 1]); face(60, t => [x1 + (x0 - x1) * t, z1], [0, 0, -1]); face(160, t => [x0, z1 + (z0 - z1) * t], [-1, 0, 0])
  return { pos, nor, top, idx }
}

/** The faces a cut from above leaves of the walls and floors of the house at height y. */
export function section(y: number) {
  const pos: number[] = [], nor: number[] = [], surface: number[] = [], idx: number[] = []
  const lay = (mat: number, p: Vec3[]) => {
    const o = pos.length / 3, mid = [0, 2].map(k => p.reduce((s, q) => s + q[k], 0) / p.length), up = p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q[2] * r[0] - r[2] * q[0] }, 0) > 0
    if (!ABOVE.some(([v, x0, z0, x1, z1]) => y > v && mid[0] > x0 && mid[1] > z0 && mid[0] < x1 && mid[1] < z1)) return
    for (const q of p) { pos.push(q[0], y - 0.002, q[2]); nor.push(0, 1, 0); surface.push(mat / 255, 0, 1, 0.5) }
    for (let i = 2; i < p.length; i++) idx.push(o, ...(up ? [o + i - 1, o + i] : [o + i, o + i - 1]))
  }
  for (const { at, u, v, size: [U, V, H], holes = [], trim = [] } of plates) {
    const n = cross(u, v), lines = (L: number, l: number[]) => [0, ...l.filter(x => x > 1e-3 && x < L - 1e-3), L].sort((a, b) => a - b), put = (a: number, b: number, w: number): Vec3 => [0, 1, 2].map(k => at[k] + u[k] * a + v[k] * b + n[k] * w) as Vec3
    const open = (a: number, b: number) => holes.some(h => a > h[0] && a < h[2] && b > h[1] && b < h[3]), us = lines(U, holes.flatMap(h => [h[0], h[2]]))
    if (Math.abs(v[1]) > 0.999) { // a wall: what stands between its openings at this height
      const b = (y - at[1]) / v[1]; if (b <= 0 || b >= V) continue
      for (let i = 0; i + 1 < us.length; i++) {
        if (us[i + 1] - us[i] < 1e-3 || open((us[i] + us[i + 1]) / 2, b)) continue
        let q: P2[] = [[us[i], b], [us[i + 1], b], [us[i + 1], b + 1e-4], [us[i], b + 1e-4]]
        for (const t of trim) q = keep(q, t[0], t[1], t[2], t[3])
        if (q.length > 2) { const a = q.map(p => p[0]), lo = Math.min(...a) - 0.004, hi = Math.max(...a) + 0.004; /* so that no seam is left between two walls */ lay(MAT.BRICKWORK, [put(lo, b, -H / 2), put(hi, b, -H / 2), put(hi, b, H / 2), put(lo, b, H / 2)]) }
      }
    } else if (Math.abs(n[1]) > 0.999 && Math.abs(y - at[1]) < H / 2) { // a floor
      const vs = lines(V, holes.flatMap(h => [h[1], h[3]]))
      for (let j = 0; j + 1 < vs.length; j++) for (let i = 0; i + 1 < us.length; i++) if (!open((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2)) lay(MAT.CONCRETE, [put(us[i], vs[j], 0), put(us[i + 1], vs[j], 0), put(us[i + 1], vs[j + 1], 0), put(us[i], vs[j + 1], 0)])
    }
  }
  return { pos, nor, surface, idx }
}

/** The soil around the house where the cut from above goes below the ground: the sides of the pit the house stands in, a strip
 *  at the height of the cut up to its walls, and the ground below the wing, which has no cellar. */
export function pit(y: number) {
  const pos: number[] = [], nor: number[] = [], top: number[] = [], idx: number[] = [], [, x0, z0, x1, z1] = ABOVE[0], [, a, b] = ABOVE[1], low = Math.min(y, COURT - 0.2) - 0.004
  const corners: P2[] = [[x0, z1], [x0, z0], [a, z0], [a, b], [x1, b], [x1, z1]], base = CELLAR - 0.3
  const put = (x: number, v: number, z: number, n: number[], t: number) => { pos.push(x, v, z); nor.push(...n); top.push(t) }
  corners.forEach((p, k) => {
    const q = corners[(k + 1) % corners.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], n = Math.ceil(l / 0.1), from = pos.length / 3, side = [-u[1], 0, u[0]]
    for (let i = 0; i <= n; i++) {
      const x = p[0] + (u[0] * l * i) / n, z = p[1] + (u[1] * l * i) / n, h = Math.max(base, bed(x + u[1] * 0.1, z - u[0] * 0.1) - 0.03), s = Math.min(h, y - 0.004)
      put(x, h, z, side, 1); put(x, Math.max(base, h - 0.6), z, side, 0); put(x, base, z, side, 0)
      put(x, s, z, [0, 1, 0], 0); put(x + side[0] * 0.18, s, z + side[2] * 0.18, [0, 1, 0], 0)
    }
    for (let i = 0; i < n; i++) for (const k of [0, 1, 3]) { const o = from + i * 5 + k; idx.push(o, o + 1, o + 5, o + 5, o + 1, o + 6) }
  })
  const o = pos.length / 3
  for (const [x, z] of [[a, b], [a, HOUSE.rear], [x1, HOUSE.rear], [x1, b]]) put(x, low, z, [0, 1, 0], 0)
  idx.push(o, o + 1, o + 2, o, o + 2, o + 3)
  return { pos, nor, top, idx }
}

/** What a click hits, and what stands in front of a pin: simple boxes. 0 = nothing with a number. */
export const BOXES: Box[] = ([
  [1, -10.5, 0, -3.3, -7.0, 4.5, 8.4], [2, -5.6, 2, -9.3, 5.6, 10, 0.3], [2, -6.1, 10, -9.8, 6.1, 13.5, 0.7], [2, -0.2, 6.5, -12, 5.5, 11.2, -9], [2, -1, 12, -5, 1, 14.8, -3.8],
  [3, -8.6, 8, -18.3, -4.4, 10.9, -15.3], [4, -4.8, 7.4, -21.5, 5.2, 9.45, -18.2], [4, 7.6, 7.4, -21.5, 13, 9.45, -18.2],
  [5, -4.8, 9.4, -25, 4.5, 13.9, -21.4], [6, -4.9, 11.4, -30.4, 4.7, 15.4, -24.9], [7, 0.2, 16.4, -39.5, 5.4, 20, -36.4],
  [0, 5.5, 0, 5.1, 8, 3.3, 7.8], [0, 7.9, 7, -17.8, 13, 10.8, -12.6], [0, 9.5, 0, -14, 26, 8.5, 2.4], [0, -23.4, 2, -9, -11, 7.6, -1], [0, 7.6, 11, -30.4, 14.4, 14, -22],
] as [number, ...number[]][]).map(([place, a, b, c, d, e, f]) => ({ place, lo: [a, b, c], hi: [d, e, f] }))

// ---------------------------------------------------------------------------------------------------------------
// How much of the sky each place sees: points spread over all surfaces are counted into a coarse grid, then the light
// of a few directions is passed down through it layer by layer.

const DIRECTIONS: Vec3[] = [[0, 1, 0]]
for (let i = 0; i < 6; i++) DIRECTIONS.push([Math.cos((i * Math.PI) / 3) * 0.64, 0.77, Math.sin((i * Math.PI) / 3) * 0.64])
for (let i = 0; i < 8; i++) DIRECTIONS.push([Math.cos(((i + 0.5) * Math.PI) / 4) * 0.93, 0.37, Math.sin(((i + 0.5) * Math.PI) / 4) * 0.93])
const AREA = 0.2
export class Openness {
  readonly cell = 0.68
  readonly n = [56, 34, 92]
  readonly lo: Vec3 = [-18, -0.4, -48.5]
  private whole = new Float32Array(56 * 34 * 92)
  private carry = 0
  private random = rng(11)
  add(m: Mesh) {
    const { f, u, idx } = m, [nx, ny, nz] = this.n, { lo, cell, random } = this
    for (let i = 0; i < m.ni; i += 3) {
      const a = idx[i] * 8
      if ((u[a + 5] & 255) === MAT.GLASS) continue
      if (f[a] < lo[0] - 3 || f[a] > lo[0] + nx * cell + 3 || f[a + 2] < lo[2] - 3 || f[a + 2] > lo[2] + nz * cell + 3) continue
      const b = idx[i + 1] * 8, c = idx[i + 2] * 8
      const ux = f[b] - f[a], uy = f[b + 1] - f[a + 1], uz = f[b + 2] - f[a + 2], vx = f[c] - f[a], vy = f[c + 1] - f[a + 1], vz = f[c + 2] - f[a + 2]
      this.carry += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2 / AREA
      while (this.carry >= 1) {
        this.carry--
        let r = random(), t = random()
        if (r + t > 1) { r = 1 - r; t = 1 - t }
        const X = f[a] + ux * r + vx * t, x = Math.floor((X - lo[0]) / cell), y = Math.floor((f[a + 1] + uy * r + vy * t - lo[1]) / cell), z = Math.floor((f[a + 2] + uz * r + vz * t - lo[2]) / cell)
        if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) continue
        const o = (y * nz + z) * nx + x
        this.whole[o]++
      }
    }
  }
  /** rgba8: where the light comes from, and how much of it there is, when everything right of x = `cut` is taken away, and of the house what
   *  lies above `top` */
  sweep(cut = Infinity, top = Infinity): Uint8Array { const steps = this.steps(cut, top); for (;;) { const s = steps.next(); if (s.done) return s.value } }
  /** The same a layer at a time, for while something moves. */
  *steps(cut = Infinity, top = Infinity): Generator<void, Uint8Array> {
    const [nx, ny, nz] = this.n, { cell, lo, whole: count } = this, D = DIRECTIONS.length, out = new Uint8Array(nx * ny * nz * 4)
    const left = Array.from({ length: nx }, (_, x) => Math.min(1, Math.max(0, (cut - lo[0]) / cell - x))), middle = (v: number, k: number) => lo[k] + (v + 0.5) * cell
    // a frame of open air around every layer, so that nothing has to be asked at the edges
    const W = nx + 6, at = (x: number, z: number) => (z + 3) * W + x + 3, pass = new Float32Array(W * (nz + 6))
    const wide = DIRECTIONS.reduce((s, d) => s + d[1] + 0.15, 0), ways = DIRECTIONS.map(([dx, dy, dz], d) => {
      const sx = dx / dy, sz = dz / dy, ix = Math.floor(sx), iz = Math.floor(sz), tx = sx - ix, tz = sz - iz, step = (k: number) => Math.floor(0.5 + sz * k) * W + Math.floor(0.5 + sx * k)
      return { from: iz * W + ix, a: (1 - tx) * (1 - tz), b: tx * (1 - tz), c: (1 - tx) * tz, d: tx * tz, slant: d > 6, one: step(0.33), two: step(0.67), w: (dy + 0.15) / wide, dx, dy, dz }
    })
    let up = ways.map(() => new Float32Array(pass.length).fill(1)), now = ways.map(() => new Float32Array(pass.length).fill(1))
    for (let y = ny - 1; y >= 0; y--) {
      const Y = middle(y, 1), high = Y + cell / 2 > top, low = Math.max(0, (top - Y) / cell + 0.5)
      pass.fill(1)
      for (let z = 0; z < nz; z++) for (let x = 0, i = (y * nz + z) * nx; x < nx; x++, i++) {
        if (!count[i]) continue
        const X = middle(x, 0), Z = middle(z, 2), share = high && ABOVE.some(([v, x0, z0, x1, z1]) => Y > v && X > x0 && Z > z0 && X < x1 && Z < z1) ? low : 1
        pass[at(x, z)] = Math.exp((-1.7 * count[i] * left[x] * share * AREA) / (cell * cell))
      }
      const mean = new Float32Array(nx * nz), lx = new Float32Array(nx * nz), ly = new Float32Array(nx * nz), lz = new Float32Array(nx * nz)
      for (let d = 0; d < D; d++) {
        const { from, a, b, c, d: e, slant, one, two, w, dx, dy, dz } = ways[d], U = up[d], N = now[d]
        for (let z = 0, k = 0; z < nz; z++) for (let x = 0, o = at(0, z); x < nx; x++, o++, k++) {
          const q = o + from, l = U[q] * a + U[q + 1] * b + U[q + W] * c + U[q + W + 1] * e, m = l * w
          mean[k] += m; lx[k] += m * dx; ly[k] += m * dy; lz[k] += m * dz
          N[o] = slant ? l * pass[o + one] * pass[o + two] * pass[o] : l * pass[o]
        }
      }
      for (let z = 0, k = 0; z < nz; z++) for (let x = 0, o = (z * ny + y) * nx * 4; x < nx; x++, k++, o += 4) { out[o] = (lx[k] * 0.5 + 0.5) * 255; out[o + 1] = (ly[k] * 0.5 + 0.5) * 255; out[o + 2] = (lz[k] * 0.5 + 0.5) * 255; out[o + 3] = mean[k] * 255 }
      const t = up; up = now; now = t
      yield
    }
    return out
  }
}
