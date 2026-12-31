// Everything the page shows, built from the same parts as the "Orange House" scene of the demolition project.
import { F, MAT, paint } from '../src/props/geo'
import { rng } from '../src/math'
import { Geo } from '../src/props/geo'
import { Forest } from '../src/props/nature'
import { BIRDS, PARTS, PLOT, bed, buildPart, parrot } from '../src/props/home'
import { DOORS } from '../src/props/home/front'
import { Plot } from '../src/props/home/kit'
import { around } from '../src/props/hillside'
import { untouched } from '../src/scenes/hillside'

type Vec3 = [number, number, number]
export interface Mesh { f: Float32Array; u: Uint32Array; idx: Uint32Array; nv: number; ni: number }
export interface Part { name: string; around: boolean; mesh: Mesh }
export interface Box { lo: Vec3; hi: Vec3; place: number }

/** Trees near the house in detail, the others ever simpler. */
class Trees extends Forest {
  constructor(private random: () => number, private level: number) { super(random) }
  override put(g: Geo, kind: string, x: number, z: number, y = 0, scale = 1) {
    const w = g.world(x, y, z), d = Math.hypot(w[0], w[2] + 12) * this.level, detail = d < 45 ? 1 : d < 66 ? 2 : d < 105 ? 3 : 4, r = this.random, span = (a: number, b: number) => a + (b - a) * r()
    const s = scale * span(0.82, 1.18), tone = span(0.86, 1.12), warm = span(0.94, 1.1)
    g.rnd = Math.floor(r() * 256)
    g.stamp(this.get(kind, Math.floor(r() * (detail < 2 ? 3 : 2)), detail), x, y, z, r() * 6.283, s, tone * warm, tone, tone * 0.98, s * span(0.92, 1.12))
  }
}

/** What the two garden buildings hide until they are cut open: walls of some thickness, a floor and a few things. */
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
  for (const [y, z] of [[13.6, -28.2], [13.0, -27.4]]) g.tube(wood, [-1.0, y, z], [4.2, y, z], 0.022, 0.022, 7)
  // hut: work bench, stool, shelf
  room(0.42, 4.98, -39.28, -36.62, 16.54, -37.95, z => 18.86 + 1.1 * (1 - Math.abs(z + 37.95) / 1.45) - 0.12, wood)
  g.box(dark, 0.5, 17.35, -39.26, 3.2, 17.42, -38.66); for (const x of [0.6, 3.1]) g.box(dark, x - 0.04, 16.54, -38.76, x + 0.04, 17.35, -38.68); g.box(dark, 0.5, 18.05, -39.27, 3.2, 18.09, -39.03)
  for (let i = 0; i < 7; i++) g.lathe(paint(MAT.PLASTER, [0xb04838, 0xd8b060, 0x5c7c8c, 0xd8d0c0, 0x6c8c58][i % 5]), 0.7 + i * 0.36, -39.15, [[0.06, 18.09], [0.07, 18.25], [0.05, 18.27], [0, 18.27]], 9)
  g.lathe(dark, 1.7, -38.1, [[0.02, 16.54], [0.03, 16.95], [0.17, 16.97], [0.17, 17.01], [0, 17.01]], 12)
}

const seed = 29
/** Builds one part per step, so that the page can draw in between. */
export function* build(fine: number): Generator<Part> {
  const trees = new Trees(rng(seed + 1), fine < 0.5 ? 2 : fine < 1 ? 1.4 : 1)
  const h = untouched(fine < 0.5 ? 5 : fine < 1 ? 8 : 14)
  yield { name: 'house', around: false, mesh: { f: new Float32Array(h.vertices), u: new Uint32Array(h.vertices), idx: h.indices, nv: h.vertices.byteLength / 32, ni: h.indices.length } }
  const groups = new Map<string, Geo>()
  const doors = DOORS.map(() => new Geo(512))
  for (const [i, part] of PARTS.entries()) {
    let g = groups.get(part.place)
    if (!g) groups.set(part.place, (g = new Geo(1 << 16)))
    const p = new Plot(g, rng(seed + 2 + i * 17), trees, fine)
    p.birds = false // they are drawn one by one: they move
    p.ceiling = 0x5c5a58
    buildPart(p, part.build, doors)
    if (PARTS[i + 1]?.place !== part.place) yield { name: part.place, around: part.place === 'around', mesh: g }
  }
  for (const [i, door] of DOORS.entries()) yield { name: door.name, around: false, mesh: doors[i] }
  const rooms = new Geo(1 << 14); interiors(rooms)
  yield { name: 'rooms', around: false, mesh: rooms }
  const g = new Geo(1 << 20)
  around(g, trees, seed, 230)
  yield { name: 'land', around: true, mesh: g }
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
  // no earth where the house has its cellar
  const height = (x: number, z: number) => (Math.abs(x) < 5.32 && z < 0 && z > -9.02 ? -0.05 : bed(x, z) - 0.03)
  const face = (n: number, at: (t: number) => [number, number], normal: Vec3) => {
    const from = pos.length / 3
    for (let i = 0; i <= n; i++) { const [x, z] = at(i / n), y = height(x, z); for (const [v, t] of [[y, 1], [Math.max(base, y - 0.6), 0], [base, 0]]) { pos.push(x, v, z); nor.push(...normal); top.push(t) } }
    for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const a = from + i * 3 + k; idx.push(a, a + 1, a + 3, a + 3, a + 1, a + 4) }
  }
  face(520, t => [x1, z0 + (z1 - z0) * t], [1, 0, 0]); face(60, t => [x0 + (x1 - x0) * t, z0], [0, 0, 1]); face(60, t => [x1 + (x0 - x1) * t, z1], [0, 0, -1]); face(160, t => [x0, z1 + (z0 - z1) * t], [-1, 0, 0])
  return { pos, nor, top, idx }
}

/** What a click hits, and what stands in front of a pin: simple boxes. 0 = nothing with a number. */
export const BOXES: Box[] = ([
  [1, -10.5, 0, -3.3, -7.0, 3.6, 8.4], [2, -5.6, 2, -9.3, 5.6, 10, 0.3], [2, -6.1, 10, -9.8, 6.1, 13.5, 0.7], [2, -0.2, 6.5, -12, 5.5, 11.2, -9], [2, -1, 12, -5, 1, 14.8, -3.8],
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
  private left = new Float32Array(56 * 34 * 92)
  private carry = 0
  private random = rng(11)
  constructor(private cut: number) {}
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
        if (X < this.cut) this.left[o]++
      }
    }
  }
  /** rgba8: where the light comes from, and how much of it there is */
  sweep(cut: boolean): Uint8Array {
    const [nx, ny, nz] = this.n, count = cut ? this.left : this.whole, out = new Uint8Array(nx * ny * nz * 4), D = DIRECTIONS.length
    const pass = new Float32Array(nx * ny * nz); for (let i = 0; i < pass.length; i++) pass[i] = Math.exp((-1.7 * count[i] * AREA) / (this.cell * this.cell))
    const through = (x: number, y: number, z: number) => (x < 0 || z < 0 || x >= nx || z >= nz ? 1 : pass[(y * nz + z) * nx + x])
    let up = new Float32Array(nx * nz * D).fill(1), now = new Float32Array(nx * nz * D)
    for (let y = ny - 1; y >= 0; y--) {
      for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
        let mean = 0, lx = 0, ly = 0, lz = 0, sum = 0
        for (let d = 0; d < D; d++) {
          const [dx, dy, dz] = DIRECTIONS[d], sx = dx / dy, sz = dz / dy, qx = x + sx, qz = z + sz, ix = Math.floor(qx), iz = Math.floor(qz), tx = qx - ix, tz = qz - iz
          const at = (a: number, b: number) => (a < 0 || b < 0 || a >= nx || b >= nz ? 1 : up[(b * nx + a) * D + d])
          let l = (at(ix, iz) * (1 - tx) + at(ix + 1, iz) * tx) * (1 - tz) + (at(ix, iz + 1) * (1 - tx) + at(ix + 1, iz + 1) * tx) * tz
          const w = dy + 0.15
          mean += l * w; lx += l * w * dx; ly += l * w * dy; lz += l * w * dz; sum += w
          if (d > 6) { l *= through(Math.floor(x + 0.5 + sx * 0.33), y, Math.floor(z + 0.5 + sz * 0.33)); l *= through(Math.floor(x + 0.5 + sx * 0.67), y, Math.floor(z + 0.5 + sz * 0.67)) }
          now[(z * nx + x) * D + d] = l * through(x, y, z)
        }
        const o = ((z * ny + y) * nx + x) * 4
        out[o] = (lx / sum * 0.5 + 0.5) * 255; out[o + 1] = (ly / sum * 0.5 + 0.5) * 255; out[o + 2] = (lz / sum * 0.5 + 0.5) * 255; out[o + 3] = (mean / sum) * 255
      }
      const t = up; up = now; now = t
    }
    return out
  }
}
