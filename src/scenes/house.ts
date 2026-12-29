import { Builder } from '../build/builder'
import { stuffId, type StuffName } from '../build/stuff'
import { FLAG, MAT, type Vec3 } from '../contracts'
import { add, clamp, cross, dot, len, mad, mul, norm, rng, sub } from '../math'
import { MeshWriter, type Surface } from '../mesh'
import { CRANE, craneBase, craneUpper, wreckingBall } from '../props/machines'
import type { Demolition, Model } from './scene'

type P2 = [number, number]
type Rect = [number, number, number, number]

const X: Vec3 = [1, 0, 0]
const Y: Vec3 = [0, 1, 0]
const Z: Vec3 = [0, 0, 1]

// ---------------------------------------------------------------------------------------------------------------
// The crane: the boom slews, the ball hangs from its head on a rope of fixed length and does the rest by itself

const SITE: Vec3 = [-16.5, 0, -12]
const REACH = CRANE.boomTip[0]
const HEAD = CRANE.slewHeight + CRANE.boomTip[1]
/** from the head of the boom to the middle of the ball; the lowest part of the rope moves with the ball as a stiff bar
 *  that tears through tiles and rafters */
const DROP = 21.3
const BAR = 7
/** just above the ball the rope still gives way, or timber would lean on it and ride along on the ball */
const GIVE = 3.2, SOFT = 2
const ROPE = DROP - BAR
/** rope let out before the last blow, which goes for what is left of the ground floor */
const LOWER = 1.2
const lower = (t: number) => { const s = clamp((t - 18.6) / 2.4, 0, 1); return LOWER * s * s * (3 - 2 * s) }
/** slewing angle of the boom from +x towards +z at certain moments, degrees; it eases from one to the next */
const SLEW: P2[] = [[0, 60], [2.6, 52], [3.3, 52], [6.8, 77], [7, 77], [11.7, 40.8], [12.6, 40.8], [16.4, 63], [17.2, 63], [22.4, 29], [26, 31]]

function slew(t: number) {
  let k = 0
  while (k + 2 < SLEW.length && t > SLEW[k + 1][0]) k++
  const [t0, a] = SLEW[k]
  const [t1, b] = SLEW[k + 1]
  const s = clamp((t - t0) / (t1 - t0), 0, 1)
  return ((a + (b - a) * s * s * s * (s * (6 * s - 15) + 10)) * Math.PI) / 180
}
const tip = (t: number): Vec3 => [SITE[0] + REACH * Math.cos(slew(t)), HEAD, SITE[2] + REACH * Math.sin(slew(t))]

/** where the ball is let go: drawn back along the circle of the boom's head */
const BACK = 13
const ropeDir = (() => {
  const a = slew(0)
  return norm([-Math.sin(a) * BACK, -Math.sqrt(DROP * DROP - BACK * BACK), Math.cos(a) * BACK])
})()

// ---------------------------------------------------------------------------------------------------------------
// The house

/** half length and depth, floor of the ground storey, one course of bricks, number of courses up to the eaves */
const HX = 5.5, HZ = 4.5, Y0 = 0.3, COURSE = 1 / 12, ROWS = 68
const TOP = Y0 + ROWS * COURSE
const JOIST = 2.9, FLOOR = 3.125
/** the roof falls 3 in 4; RIDGE is where the upper sides of the rafters would meet */
const COS = 0.8, SIN = 0.6
const RIDGE = TOP + 0.2 + 4.35 * 0.75
const WEST = -0.95, EAST = 1.3 // cross walls

function keep(poly: P2[], x: number, y: number, nx: number, ny: number): P2[] {
  const out: P2[] = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length]
    const da = (a[0] - x) * nx + (a[1] - y) * ny, db = (b[0] - x) * nx + (b[1] - y) * ny
    if (da <= 0) out.push(a)
    if (da < 0 !== db < 0 && Math.abs(da - db) > 1e-9) out.push([a[0] + ((b[0] - a[0]) * da) / (da - db), a[1] + ((b[1] - a[1]) * da) / (da - db)])
  }
  return out.filter((p, i) => { const q = out[(i + 1) % out.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4 })
}
const area = (p: P2[]) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - a[1] * b[0] }, 0) / 2

class House extends Builder {
  r = rng(5)
  private g = 1e6
  next() { return this.g++ }
  span(a: number, b: number) { return a + (b - a) * this.r() }
  pick<T>(a: T[]) { return a[Math.floor(this.r() * a.length)] }

  /** A convex outline given a thickness. `look` draws the faces: 0 at w0, 1 at w1, then one per edge. */
  prism(poly: P2[], O: Vec3, A: Vec3, B: Vec3, W: Vec3, w0: number, w1: number, stuff: StuffName, group: number, look?: (face: number) => Surface | null, fixed = false): number {
    if (area(poly) * dot(cross(A, B), W) < 0) poly = [...poly].reverse()
    const k = poly.length
    const at = (p: P2, w: number) => mad(mad(mad(O, A, p[0]), B, p[1]), W, w)
    const verts = [...poly.map(p => at(p, w0)), ...poly.map(p => at(p, w1))]
    const faces: number[][] = [poly.map((_, i) => k - 1 - i), poly.map((_, i) => k + i)]
    for (let i = 0; i < k; i++) faces.push([i, (i + 1) % k, k + ((i + 1) % k), k + i])
    const id = this.convex(verts, faces, stuffId(stuff), group, fixed)
    const com = this.pieces[id].com
    if (look) faces.forEach((f, i) => { const s = look(i); if (s) this.mesh.polygon(f.map(v => sub(verts[v], com)), s, id) })
    return id
  }

  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, stuff: StuffName, s: Partial<Surface> = {}, group = this.next()): number {
    const v: Vec3[] = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]
    const id = this.convex(v, [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]], stuffId(stuff), group)
    this.mesh.box([0, 0, 0], [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], { mat: MAT.WOOD, rand: this.r(), ...s }, id)
    return id
  }
  /** the same in several pieces no longer than `max` that belong together */
  long(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, stuff: StuffName, s: Partial<Surface> = {}, max = 1.25): number[] {
    const n = [x1 - x0, y1 - y0, z1 - z0].map(d => Math.max(1, Math.ceil(d / max - 0.01)))
    const g = this.next(), ids: number[] = [], rand = this.r()
    const cut = (a: number, b: number, k: number, i: number) => a + ((b - a) * i) / k
    for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) for (let k = 0; k < n[2]; k++)
      ids.push(this.box(cut(x0, x1, n[0], i), cut(x0, x1, n[0], i + 1), cut(y0, y1, n[1], j), cut(y0, y1, n[1], j + 1), cut(z0, z1, n[2], k), cut(z0, z1, n[2], k + 1), stuff, { rand, ...s }, g))
    return ids
  }
  /** draws a box given in world coordinates on a piece */
  deco(id: number, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, s: Partial<Surface>) {
    const c = this.pieces[id].com
    this.mesh.box([(x0 + x1) / 2 - c[0], (y0 + y1) / 2 - c[1], (z0 + z1) / 2 - c[2]], [Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, Math.abs(z1 - z0) / 2], { mat: MAT.WOOD, rand: 0.5, ...s }, id)
  }
  bar(id: number, a: Vec3, b: Vec3, r: number, s: Surface, sides = 8, caps = true) {
    const c = this.pieces[id].com
    this.mesh.tube(sub(a, c), sub(b, c), r, r, s, sides, id, caps)
  }
}

interface Wall {
  O: Vec3 // lower corner on the outer face
  A: Vec3 // along the wall
  W: Vec3 // outwards
}
const WALLS: Record<'front' | 'back' | 'west' | 'east', Wall> = {
  front: { O: [-HX, Y0, HZ], A: X, W: Z },
  back: { O: [HX, Y0, -HZ], A: [-1, 0, 0], W: [0, 0, -1] },
  west: { O: [-HX, Y0, -HZ], A: Z, W: [-1, 0, 0] },
  east: { O: [HX, Y0, HZ], A: [0, 0, -1], W: X },
}

interface Masonry extends Wall {
  w: P2 // from, to, along W
  size: P2 // of one brick with its joints
  rows: number
  reach: (row: number) => P2
  shift: (row: number) => number
  holes: Rect[]
  gable?: boolean
  draw: (id: number, poly: P2[], open: boolean[], m: Masonry) => void
}

/** Whole bricks in courses, cut where the wall ends. */
function lay(b: House, m: Masonry) {
  const g = b.next()
  const [L, H] = m.size
  for (let r = 0; r < m.rows; r++) {
    const v0 = r * H, v1 = v0 + H, mid = v0 + H / 2
    let runs: P2[] = [m.reach(r)]
    for (const h of m.holes) {
      if (mid < h[1] || mid > h[3]) continue
      runs = runs.flatMap(([a, e]): P2[] => (h[0] >= e || h[2] <= a ? [[a, e]] : [[a, h[0]], [h[2], e]].filter(q => q[1] - q[0] > 0.02) as P2[]))
    }
    for (const [a, e] of runs) {
      const cuts = [a]
      for (let k = Math.ceil((a - m.shift(r)) / L); k * L + m.shift(r) < e; k++) {
        const u = k * L + m.shift(r)
        if (u - cuts[cuts.length - 1] > L * 0.3 && e - u > L * 0.3) cuts.push(u)
      }
      cuts.push(e)
      for (let k = 0; k + 1 < cuts.length; k++) {
        let poly: P2[] = [[cuts[k], v0], [cuts[k + 1], v0], [cuts[k + 1], v1], [cuts[k], v1]]
        const full = area(poly)
        if (m.gable) {
          // both walls run along z, one the other way round
          const y = RIDGE - m.O[1], u = HZ
          poly = keep(keep(poly, u, y, 0.6, 0.8), u, y, -0.6, 0.8)
          if (poly.length < 3 || area(poly) < full * 0.25) continue
        }
        const id = b.prism(poly, m.O, m.A, Y, m.W, m.w[0], m.w[1], 'masonry', g)
        const n = poly.length
        m.draw(id, poly, poly.map((p, i) => Math.abs(p[0] - poly[(i + 1) % n][0]) < 1e-6 && (Math.abs(p[0] - a) < 1e-6 || Math.abs(p[0] - e) < 1e-6)), m)
      }
    }
  }
}

const BRICKS: Vec3[] = [[1, 0.95, 0.9], [0.95, 0.86, 0.82], [1, 0.9, 0.78], [0.86, 0.74, 0.7], [1, 0.98, 0.95], [0.74, 0.64, 0.62]]
const MORTAR: Vec3 = [0.93, 0.9, 0.84]
const WHITE: Vec3 = [0.97, 0.96, 0.93]

/** A facing brick: fired body, mortar a little behind its face, and mortar left on some of its sides. */
function facing(b: House) {
  return (id: number, poly: P2[], open: boolean[], m: Masonry) => {
    const com = b.pieces[id].com
    const at = (p: P2, w: number) => sub(mad(mad(mad(m.O, m.A, p[0]), Y, p[1]), m.W, w), com)
    const rand = b.r()
    const t = mul(b.pick(BRICKS), b.span(0.84, 1.04))
    const brick: Surface = { mat: MAT.BRICK, tint: t, rand }
    const mortar: Surface = { mat: MAT.MORTAR, tint: mul(MORTAR, b.span(0.92, 1.04)), rand }
    const n = poly.length
    let inner = poly
    poly.forEach((p, i) => {
      if (open[i]) return
      const q = poly[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1])
      const nx = (q[1] - p[1]) / l, ny = (p[0] - q[0]) / l
      inner = keep(inner, p[0] - nx * 0.005, p[1] - ny * 0.005, nx, ny)
    })
    const [w0, w1] = m.w
    const out = w1 + (b.r() - 0.5) * 0.004
    b.mesh.polygon(inner.map(p => at(p, out)), brick, id)
    b.mesh.polygon(poly.map(p => at(p, w1 - 0.006)), mortar, id)
    b.mesh.polygon([...poly].reverse().map(p => at(p, w0)), mortar, id)
    inner.forEach((p, i) => { const q = inner[(i + 1) % inner.length]; b.mesh.polygon([at(p, w0), at(q, w0), at(q, out), at(p, out)], brick, id) })
    poly.forEach((p, i) => { const q = poly[(i + 1) % n]; if (!open[i] && b.r() < 0.55) b.mesh.polygon([at(p, w0), at(q, w0), at(q, w1 - 0.006), at(p, w1 - 0.006)], mortar, id) })
  }
}
/** A larger block with plaster on one or both sides. */
function block(b: House, inside: (c: Vec3) => Surface, outside?: (c: Vec3) => Surface) {
  return (id: number, poly: P2[], _: boolean[], m: Masonry) => {
    const com = b.pieces[id].com
    const at = (p: P2, w: number) => sub(mad(mad(mad(m.O, m.A, p[0]), Y, p[1]), m.W, w), com)
    const rand = b.r()
    const body: Surface = { mat: MAT.BRICK, tint: mul([1, 0.98, 0.92], b.span(0.85, 1.05)), rand }
    const mortar: Surface = { mat: MAT.MORTAR, tint: MORTAR, rand }
    const [w0, w1] = m.w
    b.mesh.polygon(poly.map(p => at(p, w1)), outside?.(com) ?? mortar, id)
    b.mesh.polygon([...poly].reverse().map(p => at(p, w0)), inside(com), id)
    poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; b.mesh.polygon([at(p, w0), at(q, w0), at(q, w1), at(p, w1)], b.r() < 0.5 ? body : mortar, id) })
  }
}

/** Colours of the rooms: storey, front or back, west to east. */
const PAPER: Vec3[][][] = [
  [[[0.93, 0.86, 0.66], [0.93, 0.92, 0.88], [0.8, 0.88, 0.84]], [[0.78, 0.6, 0.5], [0.86, 0.93, 0.95], [0.9, 0.88, 0.8]]],
  [[[1, 0.97, 0.86], [0.78, 0.87, 0.93], [0.95, 0.78, 0.76]], [[0.72, 0.86, 0.82], [0.9, 0.88, 0.8], [0.84, 0.8, 0.6]]],
]
function paper(c: Vec3): Surface {
  const s = c[1] > JOIST + 0.1 ? 1 : 0
  if (c[1] > TOP) return { mat: MAT.BRICK, tint: [1, 0.96, 0.9], rand: 0.4 }
  return { mat: MAT.PLASTER, tint: PAPER[s][c[2] > 0 ? 0 : 1][c[0] < WEST ? 0 : c[0] < EAST ? 1 : 2], rand: 0.5 }
}

/** Openings of the outer walls: along the wall in metres, courses from .. to, kind. */
type Opening = [number, number, number, number, 'window' | 'door' | 'terrace']
const OPEN: Record<keyof typeof WALLS, Opening[]> = {
  front: [[1.25, 3.5, 10, 26, 'window'], [4.75, 5.75, 0, 26, 'door'], [8, 9.75, 10, 26, 'window'], [1.5, 3.25, 44, 60, 'window'], [5, 5.75, 46, 60, 'window'], [8, 9.75, 44, 60, 'window']],
  back: [[1.5, 3, 10, 26, 'window'], [4.875, 5.5, 16, 26, 'window'], [7.5, 9.5, 0, 26, 'terrace'], [1.5, 3, 44, 60, 'window'], [4.875, 5.5, 50, 60, 'window'], [8, 9.25, 44, 60, 'window']],
  west: [[1.75, 3, 10, 26, 'window'], [6, 7.25, 10, 26, 'window'], [2, 3, 44, 60, 'window'], [5.5, 6.75, 44, 60, 'window'], [4, 5, 78, 90, 'window']],
  east: [[2, 3.25, 10, 26, 'window'], [5.75, 7, 44, 60, 'window'], [4, 5, 78, 90, 'window']],
}

function shell(b: House) {
  const rnd = (r: number) => r % 2
  for (const name of ['front', 'back', 'west', 'east'] as const) {
    const wall = WALLS[name]
    const side = name === 'west' || name === 'east'
    const len_ = side ? HZ * 2 : HX * 2
    const holes = OPEN[name].flatMap(([a, e, r0, r1]): Rect[] => [[a, r0 * COURSE, e, r1 * COURSE], [a - 0.125, r1 * COURSE, e + 0.125, (r1 + 2) * COURSE]])
    // facing bricks, toothed at the corners
    lay(b, {
      ...wall, w: [-0.115, 0], size: [0.25, COURSE], rows: side ? 112 : ROWS, gable: side, holes, draw: facing(b),
      reach: r => (side && r >= ROWS) || rnd(r) === (side ? 1 : 0) ? [0, len_] : [0.115, len_ - 0.115],
      shift: r => (rnd(r) === (side ? 1 : 0) ? 0 : 0.125),
    })
    lay(b, {
      ...wall, w: [-0.24, -0.115], size: [0.375, COURSE * 2], rows: side ? 56 : ROWS / 2, gable: side, holes, draw: block(b, paper),
      reach: r => (side ? (r >= ROWS / 2 ? [0, len_] : [0.24, len_ - 0.24]) : [0.115, len_ - 0.115]),
      shift: r => rnd(r) * 0.1875,
    })
    const at = (u: number, v: number, w: number) => mad(mad(mad(wall.O, wall.A, u), Y, v), wall.W, w)
    for (const [a, e, r0, r1, kind] of OPEN[name]) {
      const v0 = r0 * COURSE, v1 = r1 * COURSE
      b.panel({ at: at(a - 0.125, v1, -0.12), u: wall.A, v: Y, size: [e - a + 0.25, 2 * COURSE, 0.24], stuff: 'concrete', grain: 0.7, rebar: true, detail: 0.2, front: { tint: [1, 0.98, 0.94] }, back: { mat: MAT.PLASTER, tint: paper(at(a, v1, -0.3)).tint } })
      opening(b, wall, a, v0, e, v1, kind)
    }
  }
}

/** Frame, glass, sills; doors as three boards. */
function opening(b: House, wall: Wall, u0: number, v0: number, u1: number, v1: number, kind: Opening[4]) {
  const g = b.next()
  const f = 0.065
  const out = -0.09, back = -0.155
  const white: Surface = { mat: MAT.METAL, tint: WHITE, rand: 0.5 }
  const part = (a: number, c: number, e: number, d: number, stuff: StuffName = 'wood', s = white, w0 = back, w1 = out) =>
    b.prism([[a, c], [e, c], [e, d], [a, d]], wall.O, wall.A, Y, wall.W, w0, w1, stuff, g, () => s)
  const trim = (id: number, a: number, c: number, w0: number, e: number, d: number, w1: number, s: Surface) => {
    const m = mad(mad(mad(wall.O, wall.A, (a + e) / 2), Y, (c + d) / 2), wall.W, (w0 + w1) / 2)
    b.mesh.box(sub(m, b.pieces[id].com), [(e - a) / 2, (d - c) / 2, Math.abs(w1 - w0) / 2], s, id, [wall.A, Y, wall.W])
  }
  const split = (a: number, e: number, max: number) => { const n = Math.ceil((e - a) / max); return Array.from({ length: n }, (_, i): P2 => [a + ((e - a) * i) / n, a + ((e - a) * (i + 1)) / n]) }
  const jamb = (u: number, left: boolean, w: number, lo: number) => {
    for (const [c, d] of split(lo, v1 - f, 1.25)) {
      const id = part(u, c, u + w, d)
      if (left) trim(id, u, c, -0.238, u + 0.012, d, back, white)
      else trim(id, u + w - 0.012, c, -0.238, u + w, d, back, white)
    }
  }
  for (const [a, e] of split(u0, u1, 1.25)) {
    const id = part(a, v1 - f, e, v1)
    trim(id, a, v1 - 0.012, -0.238, e, v1, back, white)
    if (kind !== 'window') continue
    const low = part(a, v0, e, v0 + f)
    trim(low, a, v0 + 0.002, out, e, v0 + 0.045, 0.045, { mat: MAT.CONCRETE, tint: [1, 0.98, 0.95], rand: 0.5 })
    trim(low, a, v0 + 0.004, -0.33, e, v0 + 0.034, back, white)
  }
  const base = kind === 'window' ? v0 + f : v0
  jamb(u0, true, f, base)
  jamb(u1 - f, false, f, base)
  if (kind === 'door') {
    const col: Surface = { mat: MAT.WOOD, tint: [0.35, 0.5, 0.42], rand: 0.6 }
    const h = v1 - f - base
    for (let i = 0; i < 3; i++) {
      const id = part(u0 + f, base + (h * i) / 3, u1 - f, base + (h * (i + 1)) / 3, 'wood', col, -0.145, -0.1)
      for (const s of [-0.1, -0.145]) trim(id, u0 + f + 0.12, base + (h * i) / 3 + 0.09, s - 0.008, u1 - f - 0.12, base + (h * (i + 1)) / 3 - 0.07, s + 0.008, { ...col, tint: [0.4, 0.56, 0.47] })
      if (i === 1) trim(id, u1 - f - 0.09, base + h * 0.47, -0.1, u1 - f - 0.06, base + h * 0.47 + 0.14, -0.05, { mat: MAT.METAL, tint: [0.8, 0.72, 0.5], rand: 0.5 })
    }
    return
  }
  const n = u1 - u0 > 1.9 ? 3 : u1 - u0 > 0.9 ? 2 : 1
  const w = (u1 - u0 - f) / n
  for (let i = 0; i < n; i++) {
    const a = u0 + i * w + f, e = u0 + (i + 1) * w
    if (i) jamb(a - f, true, f, base)
    const h = v1 - f - base, rows = h > 1.5 ? 2 : 1
    for (let j = 0; j < rows; j++) b.window(mad(mad(mad(wall.O, wall.A, (a + e) / 2), Y, base + (h * (j + 0.5)) / rows), wall.W, -0.1225), [(e - a) / 2, h / rows / 2, 0.024], WHITE, [wall.A, Y, wall.W])
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Timber, plaster, stairs

const RAFTER = Array.from({ length: 17 }, (_, i) => -5.16 + i * 0.645)
/** the stack stands behind the middle wall between two rafters */
const STACK: Rect = [1.3975, -0.62, 1.8875, -0.13]
const STAIR: Rect = [0.3, 0.5, 1.25, 4]
const TIMBER: Vec3 = [0.92, 0.84, 0.74]

function boards(b: House, x0: number, x1: number, z0: number, z1: number, y: number, holes: Rect[], tint: Vec3) {
  const n = Math.round((z1 - z0) / 0.2), w = (z1 - z0) / n
  for (let j = 0; j < n; j++) {
    const a = z0 + j * w, e = a + w
    let runs: P2[] = [[x0, x1]]
    for (const h of holes) if (a + 0.01 < h[3] && e - 0.01 > h[1]) runs = runs.flatMap(([p, q]): P2[] => (h[0] >= q || h[2] <= p ? [[p, q]] : [[p, h[0]], [h[2], q]].filter(k => k[1] - k[0] > 0.05) as P2[]))
    for (const [p, q] of runs) {
      let u = p, first = true
      while (u < q - 0.01) {
        let v = first && q - p > 2 ? u + b.span(0.45, 1.3) : u + b.span(1.05, 1.3)
        if (q - v < 0.4) v = q - u > 1.36 ? u + (q - u) / 2 : q
        first = false
        const s = { tint: mul(tint, b.span(0.84, 1.06)), rand: b.r() }
        const id = b.convex([[u, y, a], [v, y, a], [v, y + 0.025, a], [u, y + 0.025, a], [u, y, e], [v, y, e], [v, y + 0.025, e], [u, y + 0.025, e]], [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]], stuffId('wood'), b.next())
        b.mesh.box([0, 0, 0], [(v - u) / 2 - 0.0015, 0.0125, w / 2 - 0.002], { mat: MAT.WOOD, ...s }, id)
        u = v
      }
    }
  }
}

function timber(b: House) {
  const wood = { tint: TIMBER }
  for (const x of RAFTER)
    for (const s of [1, -1]) {
      if (s > 0 && x > STAIR[0] && x < STAIR[2]) continue
      const g = b.next(), tint = mul(TIMBER, b.span(0.85, 1.05)), rand = b.r()
      for (let i = 0; i < 3; i++) {
        const a = s * 1.42 * i, e = s * 1.42 * (i + 1)
        b.box(x - 0.04, x + 0.04, JOIST, FLOOR - 0.025, Math.min(a, e), Math.max(a, e), 'wood', { tint, rand }, g)
      }
    }
  boards(b, -5.26, 5.26, -4.26, 4.26, FLOOR - 0.025, [STAIR, STACK], [0.9, 0.78, 0.6])
  boards(b, -5.26, 5.26, -2.2, 2.2, TOP + 0.16, [STACK], [0.8, 0.74, 0.66])

  // ceilings, one per room
  const xs: P2[] = [[-5.26, WEST - 0.05], [WEST + 0.05, EAST - 0.05], [EAST + 0.05, 5.26]]
  const zs: P2[] = [[0.06, 4.26], [-4.26, -0.06]]
  for (const y of [JOIST, TOP])
    for (const [x0, x1] of xs)
      for (const [z0, z1] of zs) {
        const holes: Rect[] = []
        if (y === JOIST && x0 > WEST && x0 < EAST && z0 > 0) holes.push([STAIR[0] - x0, z1 - STAIR[3], x1 - x0, z1 - STAIR[1]])
        if (x0 > EAST && z0 < 0) holes.push([STACK[0] - x0, 0, STACK[2] - x0, z1 - STACK[1]])
        b.panel({ at: [x0, y - 0.015, z1], u: X, v: [0, 0, -1], size: [x1 - x0, z1 - z0, 0.03], stuff: 'partition', grain: 0.42, detail: 0.2, holes, back: { tint: [1, 0.99, 0.96] } })
      }

  // the wall in the middle carries the floor; upstairs it is a light one
  const door = (x: number, w = 0.9): Rect => [x - w / 2 + 5.26, 0, x + w / 2 + 5.26, 2.1125]
  const middle = [door(-3.4, 1.75), door(-0.3)]
  lay(b, {
    O: [-5.26, Y0, 0.06], A: X, W: Z, w: [-0.12, 0], size: [0.375, 0.1625], rows: 16,
    reach: () => [0, 10.52], shift: r => (r % 2) * 0.1875,
    holes: [...middle, ...middle.map((d): Rect => [d[0] - 0.15, d[3], d[2] + 0.15, d[3] + 0.1625])],
    draw: block(b, c => paper([c[0], c[1], -1]), c => paper([c[0], c[1], 1])),
  })
  for (const d of middle) b.long(d[0] - 0.15 - 5.26, d[2] + 0.15 - 5.26, Y0 + d[3], Y0 + d[3] + 0.1625, -0.06, 0.06, 'concrete', { mat: MAT.PLASTER, tint: WHITE }, 0.8)

  const wall = (at: Vec3, u: Vec3, L: number, y0: number, y1: number, doors: P2[], T = 0.1) => {
    const n = cross(u, Y)
    const look = (s: number) => ({ tint: paper(add([at[0], y0 + 0.5, at[2]], add(mul(u, L / 2), mul(n, s * 0.3)))).tint })
    b.panel({ at: [at[0], y0, at[2]], u, v: Y, size: [L, y1 - y0, T], stuff: 'partition', grain: 0.36, detail: 0.2, holes: doors.map(([a, w]): Rect => [a, 0, a + w, 2.08]), front: look(1), back: look(-1) })
    for (const [a, w] of doors) {
      const c = mad([at[0], y0, at[2]], u, a + w / 2)
      const g = b.next()
      for (let i = 0; i < 3; i++) {
        const v0 = 0.005 + i * 0.69, v1 = v0 + 0.69
        const id = b.prism([[-w / 2 + 0.03, v0], [w / 2 - 0.03, v0], [w / 2 - 0.03, v1], [0.03 - w / 2, v1]], c, u, Y, n, -0.02, 0.02, 'wood', g, () => ({ mat: MAT.METAL, tint: WHITE, rand: 0.4 }))
        if (i === 1) for (const s of [-1, 1]) b.bar(id, add(c, add(mul(u, w / 2 - 0.1), add(mul(n, s * 0.05), [0, 1.02, 0]))), add(c, add(mul(u, w / 2 - 0.22), add(mul(n, s * 0.05), [0, 1.02, 0]))), 0.011, { mat: MAT.METAL, tint: [0.75, 0.75, 0.72] })
      }
    }
  }
  for (const [y0, y1] of [[Y0, JOIST], [FLOOR, TOP]]) {
    const up = y0 > 1
    for (const x of [WEST, EAST]) {
      wall([x, 0, 0.06], Z, 4.2, y0, y1, up || x === WEST ? [[0.3, 0.86]] : [])
      wall([x, 0, -4.26], Z, 4.2, y0, y1, [[x === EAST && !up ? 1 : 2.6, 0.86]])
    }
  }
  wall([-5.26, 0, 0], X, 10.52, FLOOR, TOP, [[4.6, 0.86]], 0.12)

  // stairs
  const rise = (FLOOR - Y0) / 15
  for (let i = 1; i <= 14; i++) {
    const y1 = Y0 + i * rise, y0 = Math.max(Y0, y1 - 2 * rise), z1 = 4 - (i - 1) * 0.25
    const id = b.box(0.34, 1.25, y0, y1, z1 - 0.25, z1, 'wood', { tint: [0.96, 0.95, 0.92], mat: MAT.METAL }, 5e5)
    b.deco(id, 0.32, 1.25, y1, y1 + 0.028, z1 - 0.25, z1 + 0.025, { tint: [0.82, 0.62, 0.44] })
    b.bar(id, [0.36, y1, z1 - 0.125], [0.36, y1 + 0.88, z1 - 0.125], 0.016, { mat: MAT.METAL, tint: WHITE }, 6, false)
    b.bar(id, [0.36, y1 + 0.88 - rise / 2, z1], [0.36, y1 + 0.88 + rise / 2, z1 - 0.25], 0.026, { mat: MAT.WOOD, tint: [0.7, 0.5, 0.34] }, 8, false)
  }

  // ties at the foot of the roof, then the rafters beside them
  const slope = (q: number, p: number, s: number): P2 => [s * (q * COS + p * SIN), RIDGE - q * SIN + p * COS]
  RAFTER.forEach((x, i) => {
    const x0 = i === 16 ? x - 0.1 : x + 0.04
    const g = b.next(), tint = mul(TIMBER, b.span(0.82, 1.02)), rand = b.r()
    const N = 8
    for (let k = 0; k < N; k++) {
      const z0 = -4.5 + (9 * k) / N, z1 = z0 + 9 / N
      let poly: P2[] = [[z0, TOP], [z1, TOP], [z1, TOP + 0.16], [z0, TOP + 0.16]]
      poly = keep(keep(poly, 0, RIDGE, 0.6, 0.8), 0, RIDGE, -0.6, 0.8)
      if (poly.length > 2) b.prism(poly, [x0, 0, 0], Z, Y, X, 0, 0.06, 'wood', g, () => ({ mat: MAT.WOOD, tint, rand }))
    }
    for (const s of [1, -1]) {
      const h = b.next(), t2 = mul(TIMBER, b.span(0.82, 1.05)), r2 = b.r()
      const strip: P2[] = [slope(-1, -0.16, s), slope(-1, 0, s), slope(8, 0, s), slope(8, -0.16, s)]
      const cuts = [0.04, 1.1, 2.2, 3.3, 4.5, 4.95]
      for (let k = 0; k + 1 < cuts.length; k++) {
        let poly = keep(keep(strip, s * cuts[k], 0, -s, 0), s * cuts[k + 1], 0, s, 0)
        if (cuts[k] < 4.5) poly = keep(poly, 0, TOP, 0, -1)
        b.prism(poly, [x - 0.04, 0, 0], Z, Y, X, 0, 0.08, 'wood', h, () => ({ mat: MAT.WOOD, tint: t2, rand: r2 }))
      }
    }
  })
  b.long(-5.26, 5.26, RIDGE - 0.27, RIDGE + 0.05, -0.04, 0.04, 'wood', wood)
}

// ---------------------------------------------------------------------------------------------------------------
// Roof covering, gutters, chimney

const EAVES = 6.22, FIRST = 0.075, COURSES = 18, GAUGE = (EAVES - FIRST) / COURSES
const VERGE = 5.68, COLS = 38, COVER = (VERGE * 2) / COLS

function roof(b: House) {
  for (const s of [1, -1]) {
    const Q: Vec3 = [0, -SIN, s * COS], P: Vec3 = [0, COS, s * SIN], O: Vec3 = [0, RIDGE, 0]
    const hits = (q0: number, q1: number) => s < 0 && q0 * COS < -STACK[1] + 0.02 && q1 * COS > -STACK[3] - 0.05
    for (let j = 0; j < COURSES; j++) {
      const q = FIRST + j * GAUGE
      // batten under the head of every tile
      const g = b.next(), tint = mul([0.95, 0.88, 0.78], b.span(0.85, 1.05))
      const runs: P2[] = hits(q, q + 0.07) ? [[-VERGE + 0.02, STACK[0] - 0.02], [STACK[2] + 0.02, VERGE - 0.02]] : [[-VERGE + 0.02, VERGE - 0.02]]
      for (const [a, e] of runs) {
        const n = Math.ceil((e - a) / 1.27)
        for (let k = 0; k < n; k++)
          b.prism([[a + ((e - a) * k) / n, q + 0.015], [a + ((e - a) * (k + 1)) / n, q + 0.015], [a + ((e - a) * (k + 1)) / n, q + 0.065], [a + ((e - a) * k) / n, q + 0.065]], O, X, Q, P, 0, 0.03, 'wood', g, () => ({ mat: MAT.WOOD, tint, rand: 0.5 }))
      }
      for (let k = 0; k < COLS; k++) {
        const x = -VERGE + k * COVER
        if (hits(q, q + GAUGE) && x + COVER > STACK[0] - 0.01 && x < STACK[2] + 0.01) continue
        const id = b.prism([[x + 0.0066, q + 0.0066], [x + COVER - 0.0066, q + 0.0066], [x + COVER - 0.0066, q + GAUGE - 0.0066], [x + 0.0066, q + GAUGE - 0.0066]], O, X, Q, P, 0.03, 0.052, 'tile', b.next())
        tile(b, id, x, q, O, Q, P, s)
      }
    }
    // fascia, half-round gutter, downpipes
    const z = 4.95, yb = RIDGE - 0.75 * z - 0.2 + 0.0
    const fasc = b.next(), gut = b.next()
    for (let k = 0; k < 9; k++) {
      const a = -VERGE + 0.05 + ((2 * VERGE - 0.1) * k) / 9, e = -VERGE + 0.05 + ((2 * VERGE - 0.1) * (k + 1)) / 9
      const zz = (p: number, q: number): P2 => (s > 0 ? [p, q] : [-q, -p])
      const [f0, f1] = zz(z, z + 0.022)
      b.box(a, e, yb - 0.02, yb + 0.175, f0, f1, 'wood', { mat: MAT.METAL, tint: WHITE }, fasc)
      const [g0, g1] = zz(z + 0.022, z + 0.14)
      const v: Vec3[] = [[a, yb + 0.03, g0], [e, yb + 0.03, g0], [e, yb + 0.12, g0], [a, yb + 0.12, g0], [a, yb + 0.03, g1], [e, yb + 0.03, g1], [e, yb + 0.12, g1], [a, yb + 0.12, g1]]
      const id = b.convex(v, [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]], stuffId('sheet'), gut)
      const c = b.pieces[id].com
      const zinc: Surface = { mat: MAT.METAL, tint: [0.72, 0.74, 0.75], rand: 0.4 }
      const R = 0.062, m = 8
      for (const [r, flip] of [[R, false], [R - 0.004, true]] as [number, boolean][])
        for (let i = 0; i < m; i++) {
          const p = (t: number): P2 => [s * (z + 0.022 + R) - c[2] - Math.cos(t) * r * s, yb + 0.105 - c[1] - Math.sin(t) * r]
          const [za, ya] = p((Math.PI * i) / m), [zb, y2] = p((Math.PI * (i + 1)) / m)
          const quad: Vec3[] = [[a - c[0], ya, za], [a - c[0], y2, zb], [e - c[0], y2, zb], [e - c[0], ya, za]]
          b.mesh.polygon(flip !== s < 0 ? quad.reverse() : quad, zinc, id)
        }
      b.mesh.tube([a - c[0], yb + 0.107 - c[1], s * (z + 0.022 + 2 * R) - c[2]], [e - c[0], yb + 0.107 - c[1], s * (z + 0.022 + 2 * R) - c[2]], 0.008, 0.008, zinc, 6, id, false)
    }
    for (const x of [-5.3, 5.3]) {
      const g = b.next()
      const zinc: Surface = { mat: MAT.METAL, tint: [0.7, 0.72, 0.73], rand: 0.4 }
      const [z0, z1] = s > 0 ? [HZ, HZ + 0.09] : [-HZ - 0.09, -HZ]
      for (let i = 0; i < 5; i++) {
        const y0 = 0.32 + i * 1.02, y1 = y0 + 1.02
        const id = b.convex([[x - 0.045, y0, z0], [x + 0.045, y0, z0], [x + 0.045, y1, z0], [x - 0.045, y1, z0], [x - 0.045, y0, z1], [x + 0.045, y0, z1], [x + 0.045, y1, z1], [x - 0.045, y1, z1]], [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]], stuffId('sheet'), g)
        const zc = s * (HZ + 0.05)
        b.bar(id, [x, y0, zc], [x, y1, zc], 0.04, zinc, 12, i === 0 || i === 4)
        b.bar(id, [x, y1 - 0.06, zc], [x, y1, zc], 0.046, zinc, 12)
        if (i === 4) b.bar(id, [x, y1 - 0.02, zc], [x, yb + 0.05, s * (z + 0.08)], 0.038, zinc, 12)
        if (i === 0) b.bar(id, [x, y0 + 0.05, zc], [x, y0 - 0.18, zc + s * 0.12], 0.04, zinc, 12)
      }
    }
    // boards along the gables
    for (const x of [-1, 1]) {
      const g = b.next()
      for (let k = 0; k < 5; k++) {
        const a = 0.16 + (5.84 * k) / 5, e = 0.16 + (5.84 * (k + 1)) / 5
        b.prism([[a, -0.2], [e, -0.2], [e, -0.004], [a, -0.004]], [x * HX, RIDGE, 0], Q, P, [x, 0, 0], 0, 0.022, 'wood', g, () => ({ mat: MAT.METAL, tint: WHITE, rand: 0.5 }))
      }
    }
  }
  // ridge tiles
  const n = 29
  for (let k = 0; k < n; k++) {
    const a = -VERGE + (2 * VERGE * k) / n, e = -VERGE + (2 * VERGE * (k + 1)) / n
    const y = RIDGE + 0.05
    const id = b.prism([[-0.04, y], [0.04, y], [0.11, y + 0.03], [0.07, y + 0.1], [-0.07, y + 0.1], [-0.11, y + 0.03]], [a + 0.0066, 0, 0], Z, Y, X, 0, e - a - 0.0132, 'tile', b.next())
    const c = b.pieces[id].com
    const s: Surface = { mat: MAT.ROOF_TILE, tint: mul([1, 0.95, 0.9], b.span(0.75, 1.02)), rand: b.r() }
    const at = (t: number, r: number, x: number): Vec3 => [x - c[0], y - 0.03 + Math.sin(t) * r - c[1], Math.cos(t) * r - c[2]]
    const m = 10
    for (const [x0, x1, r] of [[a, e, 0.13], [e - 0.06, e + 0.012, 0.142]])
      for (let i = 0; i < m; i++) {
        const t0 = -0.35 + ((Math.PI + 0.7) * i) / m, t1 = -0.35 + ((Math.PI + 0.7) * (i + 1)) / m
        b.mesh.polygon([at(t0, r, x0), at(t1, r, x0), at(t1, r, x1), at(t0, r, x1)].reverse(), s, id)
        b.mesh.polygon([at(t0, r - 0.014, x0), at(t1, r - 0.014, x0), at(t1, r - 0.014, x1), at(t0, r - 0.014, x1)], s, id)
        for (const [xx, f] of [[x0, 1], [x1, 0]]) { const q = [at(t0, r, xx), at(t0, r - 0.014, xx), at(t1, r - 0.014, xx), at(t1, r, xx)]; b.mesh.polygon(f ? q.reverse() : q, s, id) }
      }
  }
}

/** Pantile with two rolls; its lower end lies on the next one. */
function tile(b: House, id: number, x: number, q: number, O: Vec3, Q: Vec3, P: Vec3, side: number) {
  const n = 14
  const w = b.mesh, com = b.pieces[id].com
  const old = b.r()
  const s: Surface = { mat: MAT.ROOF_TILE, tint: old < 0.08 ? [0.62, 0.6, 0.55] : mul([1, 0.94, 0.9], 0.76 + 0.3 * old), rand: b.r() }
  const h = (t: number) => 0.024 * (0.5 - 0.5 * Math.cos(t * 4 * Math.PI)) ** 1.3
  const at = (t: number, end: number, p: number): Vec3 => sub(mad(mad(mad(O, X, x + t * (COVER + 0.012)), Q, q + end * (GAUGE + 0.045)), P, 0.034 + end * 0.02 + h(t) + p), com)
  const slope = (t: number) => (h(t + 0.01) - h(t - 0.01)) / (0.02 * COVER)
  const flip = side > 0
  for (const p of [0, -0.014]) {
    const first = w.vertexCount
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const nn = norm(mad(P, X, -slope(t)))
      for (const e of [0, 1]) w.vertex(at(t, e, p), p ? mul(nn, -1) : nn, s, id, [t * COVER, e * GAUGE])
    }
    for (let i = 0; i < n; i++) {
      const a = first + i * 2
      if (flip === !p) { w.triangle(a, a + 1, a + 3); w.triangle(a, a + 3, a + 2) } else { w.triangle(a, a + 3, a + 1); w.triangle(a, a + 2, a + 3) }
    }
  }
  for (let i = 0; i < n; i++) {
    const a = i / n, e = (i + 1) / n
    const lip = [at(a, 1, 0), at(a, 1, -0.014), at(e, 1, -0.014), at(e, 1, 0)]
    w.polygon(flip ? lip : lip.reverse(), s, id)
  }
}

function chimney(b: House) {
  const [x0, z0, x1, z1] = STACK
  const H = COURSE, top = RIDGE + 0.95
  const n = Math.round((top - Y0) / H), t = 0.125
  const g = b.next()
  for (let r = 0; r < n; r++) {
    const y = Y0 + r * H
    const rects: Rect[] = r % 2
      ? [[x0, z0, x1 - t, z0 + t], [x1 - t, z0, x1, z1 - t], [x0 + t, z1 - t, x1, z1], [x0, z0 + t, x0 + t, z1]]
      : [[x0 + t, z0, x1, z0 + t], [x1 - t, z0 + t, x1, z1], [x0, z1 - t, x1 - t, z1], [x0, z0, x0 + t, z1 - t]]
    for (const [a, c, e, d] of rects) {
      const indoors = y < TOP - 0.05
      const rand = b.r()
      const id = b.box(a, e, y, y + H, c, d, 'masonry', { mat: MAT.MORTAR, tint: MORTAR, rand }, g)
      const s = { mat: indoors ? MAT.PLASTER : MAT.BRICK, tint: indoors ? paper([3, y, -2]).tint : mul(b.pick(BRICKS), b.span(0.8, 1)), rand }
      const j = indoors ? 0 : 0.005, o = 0.004
      b.deco(id, a + (a === x0 ? -o : j), e - (e === x1 ? -o : j), y + j, y + H - j, c + (c === z0 ? -o : j), d - (d === z1 ? -o : j), s)
    }
  }
  const y = Y0 + n * H
  const cap = b.next()
  for (const [a, e] of [[x0 - 0.06, (x0 + x1) / 2], [(x0 + x1) / 2, x1 + 0.06]]) {
    const id = b.box(a, e, y, y + 0.08, z0 - 0.06, z1 + 0.06, 'concrete', { mat: MAT.CONCRETE, tint: [0.95, 0.93, 0.9] }, cap)
    const c: Vec3 = [(Math.max(a, x0) + Math.min(e, x1)) / 2, y + 0.08, (z0 + z1) / 2]
    b.bar(id, c, add(c, [0, 0.32, 0]), 0.085, { mat: MAT.ROOF_TILE, tint: [0.95, 0.8, 0.7] }, 16)
    b.bar(id, add(c, [0, 0.27, 0]), add(c, [0, 0.33, 0]), 0.1, { mat: MAT.ROOF_TILE, tint: [0.95, 0.8, 0.7] }, 16)
  }
}

// ---------------------------------------------------------------------------------------------------------------
// What people leave behind

function furniture(b: House) {
  const oak: Vec3 = [0.85, 0.66, 0.46], dark: Vec3 = [0.5, 0.36, 0.27], pine: Vec3 = [1, 0.88, 0.7]
  const GAP = 0.014
  /** hollow cupboard; front: which side its doors are on */
  const cupboard = (x0: number, x1: number, y: number, h: number, z0: number, z1: number, front: 'x' | '-x' | 'z' | '-z', t: Vec3, doors: number, mat: number = MAT.WOOD, shelves = 0) => {
    const T = 0.025, s = { mat, tint: t }
    const y0 = y + GAP, y1 = y0 + h
    const along = front === 'z' || front === '-z'
    b.long(x0, x1, y0, y0 + T, z0, z1, 'wood', s)
    b.long(x0, x1, y1 - T, y1, z0, z1, 'wood', s)
    for (let i = 1; i <= shelves; i++) b.long(x0 + T, x1 - T, y0 + (h * i) / (shelves + 1), y0 + (h * i) / (shelves + 1) + 0.02, z0 + T, z1 - T, 'wood', s)
    const faces: [string, number, number, number, number][] = [['-x', x0, x0 + T, z0, z1], ['x', x1 - T, x1, z0, z1], ['-z', x0 + T, x1 - T, z0, z0 + T], ['z', x0 + T, x1 - T, z1 - T, z1]]
    for (const [k, a, e, c, d] of faces) {
      const ids = k === front && doors
        ? Array.from({ length: doors }, (_, i) => (along ? b.long(a + ((e - a) * i) / doors, a + ((e - a) * (i + 1)) / doors, y0 + T, y1 - T, c, d, 'wood', s) : b.long(a, e, y0 + T, y1 - T, c + ((d - c) * i) / doors, c + ((d - c) * (i + 1)) / doors, 'wood', s))).flat()
        : k === front ? [] : b.long(a, e, y0 + T, y1 - T, c, d, 'wood', s)
      if (k !== front) continue
      for (const id of ids) {
        const c = b.pieces[id].com, r = 0.45
        const [hx, hz] = along ? [(e - a) / doors / 2 - 0.035, 0] : [0, (d - z0 - T) / doors / 2 - 0.035]
        const o = front.length > 1 ? -1 : 1
        const p: Vec3 = along ? [c[0], c[1], c[2] + o * 0.018] : [c[0] + o * 0.018, c[1], c[2]]
        b.deco(id, p[0] - (hx || 0.006), p[0] + (hx || 0.006), p[1] - Math.min(r, h * 0.22), p[1] + Math.min(r, h * 0.22), p[2] - (hz || 0.006), p[2] + (hz || 0.006), { mat, tint: mul(t, 0.93) })
      }
    }
  }
  const table = (x0: number, x1: number, y: number, h: number, z0: number, z1: number, t: Vec3) => {
    b.long(x0, x1, y + h - 0.035, y + h, z0, z1, 'wood', { tint: t })
    for (const [x, z] of [[x0 + 0.03, z0 + 0.03], [x1 - 0.09, z0 + 0.03], [x0 + 0.03, z1 - 0.09], [x1 - 0.09, z1 - 0.09]]) b.box(x, x + 0.06, y, y + h - 0.035, z, z + 0.06, 'wood', { tint: t })
  }
  const chair = (x: number, z: number, y: number, dx: number, dz: number, t: Vec3) => {
    const g = b.next()
    b.box(x - 0.21, x + 0.21, y + 0.42, y + 0.46, z - 0.21, z + 0.21, 'wood', { tint: t }, g)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(x + sx * 0.19 - 0.02, x + sx * 0.19 + 0.02, y, y + 0.42, z + sz * 0.19 - 0.02, z + sz * 0.19 + 0.02, 'wood', { tint: t }, g)
    if (dx) b.box(x + dx * 0.19 - 0.02, x + dx * 0.19 + 0.02, y + 0.46, y + 0.95, z - 0.21, z + 0.21, 'wood', { tint: t }, g)
    else b.box(x - 0.21, x + 0.21, y + 0.46, y + 0.95, z + dz * 0.19 - 0.02, z + dz * 0.19 + 0.02, 'wood', { tint: t }, g)
  }
  const cloth = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, t: Vec3) => b.long(x0, x1, y0, y1, z0, z1, 'cloth', { mat: MAT.FABRIC, tint: t }, 0.85)
  const bed = (x0: number, x1: number, z0: number, z1: number, y: number, t: Vec3, sheet: Vec3) => {
    // head at z0
    b.long(x0, x1, y + GAP, y + 0.24, z0, z1, 'cloth', { mat: MAT.WOOD, tint: t }, 0.9)
    cloth(x0 + 0.04, x1 - 0.04, y + 0.24, y + 0.46, z0 + 0.04, z1 - 0.04, [0.95, 0.94, 0.9])
    cloth(x0 + 0.02, x1 - 0.02, y + 0.46, y + 0.53, z0 + 0.6, z1 - 0.04, sheet)
    const n = x1 - x0 > 1.3 ? 2 : 1
    for (let i = 0; i < n; i++) { const a = x0 + 0.1 + ((x1 - x0 - 0.2) * i) / n; b.box(a, a + (x1 - x0 - 0.3) / n, y + 0.46, y + 0.57, z0 + 0.1, z0 + 0.5, 'cloth', { mat: MAT.FABRIC, tint: WHITE }) }
    b.long(x0, x1, y + GAP, y + 0.95, z0 - 0.045, z0 - 0.0, 'wood', { tint: t }, 1.1)
  }
  const sofa = (x0: number, x1: number, y: number, z0: number, z1: number, t: Vec3) => {
    cloth(x0 + 0.2, x1 - 0.2, y + GAP, y + 0.42, z0 + 0.24, z1, t)
    cloth(x0, x1, y + GAP, y + 0.82, z0, z0 + 0.24, mul(t, 0.95))
    for (const [a, e] of [[x0, x0 + 0.2], [x1 - 0.2, x1]]) cloth(a, e, y + GAP, y + 0.6, z0 + 0.24, z1, mul(t, 0.9))
  }
  const up = FLOOR
  // living room
  sofa(-4.6, -2.5, Y0, 0.3, 1.2, [0.55, 0.62, 0.5])
  table(-4.1, -3, Y0, 0.45, 1.7, 2.3, oak)
  cupboard(-5.22, -4.8, Y0, 0.55, 2.5, 4, 'x', dark, 2)
  cupboard(-2.4, -1.1, Y0, 2.0, 3.86, 4.22, '-z', dark, 0, MAT.WOOD, 4)
  // dining room
  table(-4.2, -2.4, Y0, 0.75, -2.9, -2, oak)
  for (const x of [-3.8, -2.9]) { chair(x, -1.72, Y0, 0, 1, oak); chair(x, -3.2, Y0, 0, -1, oak) }
  cupboard(-5.22, -4.8, Y0, 0.9, -1.4, -0.2, 'x', oak, 2)
  // kitchen
  cupboard(1.4, 4.4, Y0, 0.86, 3.64, 4.24, '-z', [0.93, 0.9, 0.8], 5, MAT.METAL)
  b.long(1.4, 4.4, Y0 + GAP + 0.86, Y0 + GAP + 0.9, 3.6, 4.24, 'wood', { tint: dark })
  cupboard(4.62, 5.24, Y0, 1.75, 3.62, 4.24, '-z', WHITE, 1, MAT.METAL)
  table(2.8, 3.9, Y0, 0.75, 1.2, 2, pine)
  chair(3.35, 0.95, Y0, 0, -1, pine); chair(3.35, 2.3, Y0, 0, 1, pine)
  // study
  table(2.6, 4.2, Y0, 0.75, -4.1, -3.4, dark)
  chair(3.4, -3.1, Y0, 0, 1, dark)
  cupboard(4.88, 5.22, Y0, 2.1, -3, -1, '-x', oak, 0, MAT.WOOD, 5)
  // bedroom behind the corner that is hit first
  bed(-3.6, -1.9, 0.35, 2.4, up, oak, [0.9, 0.8, 0.74])
  cupboard(-5.22, -4.62, up, 2.05, 0.2, 1.8 - 0.15, 'x', pine, 3)
  cupboard(-1.75, -1.3, up, 0.5, 0.2, 0.62, 'z', oak, 1)
  cupboard(-2.1, -1.04, up, 0.8, 3.75, 4.22, '-z', pine, 3)
  // child's room
  bed(4.1, 5.05, 0.35, 2.35, up, WHITE, [0.95, 0.8, 0.35])
  cupboard(1.4, 1.85, up, 1.8, 2.6, 4.1, 'x', WHITE, 3)
  table(2.4, 3.6, up, 0.72, 3.6, 4.2, pine)
  // back bedroom
  bed(2.9, 4.5, -3.8, -1.8, up, dark, [0.4, 0.5, 0.62])
  // bathroom: tub of enamelled sheet, basin, toilet
  const enamel = { mat: MAT.METAL, tint: [0.98, 0.98, 0.97] as Vec3 }
  const tub: Rect = [-5.2, -4.2, -4.45, -2.5]
  b.long(tub[0], tub[2], up + GAP, up + GAP + 0.06, tub[1], tub[3], 'sheet', enamel, 0.9)
  b.long(tub[0], tub[0] + 0.05, up + GAP + 0.06, up + 0.56, tub[1], tub[3], 'sheet', enamel, 0.9)
  b.long(tub[2] - 0.05, tub[2], up + GAP + 0.06, up + 0.56, tub[1], tub[3], 'sheet', enamel, 0.9)
  b.long(tub[0] + 0.05, tub[2] - 0.05, up + GAP + 0.06, up + 0.56, tub[1], tub[1] + 0.05, 'sheet', enamel)
  b.long(tub[0] + 0.05, tub[2] - 0.05, up + GAP + 0.06, up + 0.56, tub[3] - 0.05, tub[3], 'sheet', enamel)
  b.box(-3.9, -3.35, up + 0.72, up + 0.88, -4.26, -3.84, 'sheet', enamel)
  b.box(-3.68, -3.57, up + GAP, up + 0.72, -4.2, -4.09, 'sheet', enamel)
  b.box(-1.85, -1.5, up + GAP, up + 0.4, -4.05, -3.55, 'sheet', enamel)
  b.box(-1.9, -1.45, up + 0.4, up + 0.8, -4.22, -4.05, 'sheet', enamel)
  cupboard(-5.22, -4.8, up, 1.7, -1.4, -0.3, 'x', WHITE, 2, MAT.METAL)
}

// ---------------------------------------------------------------------------------------------------------------

/** A body that is only seen. */
function ghost(b: Builder, com: Vec3): number {
  b.pieces.push({ verts: [], faces: [], stuff: stuffId('steel'), group: -2, com, radius: 0.01, mass: 0, volume: 0, inertia: [0, 0, 0, 0, 0, 0], fixed: true })
  return b.pieces.length - 1
}

/** Draws something made upright with its y axis along `up`. */
function tilted(b: Builder, id: number, up: Vec3, draw: (w: MeshWriter, body: number) => void) {
  const t = new MeshWriter()
  draw(t, id)
  const m = t.finish()
  const f = new Float32Array(m.vertices), u = new Uint32Array(m.vertices), i8 = new Int8Array(m.vertices)
  const x = norm(cross(up, Math.abs(up[2]) < 0.9 ? Z : X)), z = cross(x, up)
  const turn = (p: Vec3): Vec3 => add(add(mul(x, p[0]), mul(up, p[1])), mul(z, p[2]))
  const first = b.mesh.vertexCount
  for (let k = 0; k < t.vertexCount; k++) {
    const o = k * 8, s = u[o + 5], c = u[o + 6]
    b.mesh.vertex(turn([f[o], f[o + 1], f[o + 2]]), norm(turn([i8[o * 4 + 16], i8[o * 4 + 17], i8[o * 4 + 18]])), { mat: s & 255, flags: (s >> 8) & 255, rand: (s >>> 24) / 255, tint: [(c & 255) / 255, ((c >> 8) & 255) / 255, ((c >> 16) & 255) / 255] }, id, [0, 0], ((s >> 16) & 255) / 255)
  }
  for (let k = 0; k < t.indexCount; k += 3) b.mesh.triangle(first + m.indices[k], first + m.indices[k + 1], first + m.indices[k + 2])
}

/** The drawn ball weighs six tonnes. The solver lets a wall of light bricks take far too much of its momentum, so it is
 *  given what it needs to go through one the way the real thing does. */
const BALL = 16000

function crane(b: House) {
  const base = ghost(b, [SITE[0], 0, SITE[2]])
  craneBase(b.mesh, base)
  // rubble comes to rest against the tracks
  for (const z of [-1.7, 0, 1.7])
    for (let k = 0; k < 5; k++) {
      const x = SITE[0] - 2.7 + k * 1.08, h = z ? 1.12 : 1.3, w = z ? 0.38 : 0.95
      if (z || (k > 0 && k < 4)) b.prism([[x, 0], [x + 1.08, 0], [x + 1.08, h], [x, h]], [0, 0, SITE[2] + z], X, Y, Z, -w, w, 'steel', -4, undefined, true)
    }
  const upper = ghost(b, [SITE[0], CRANE.slewHeight, SITE[2]])
  craneUpper(b.mesh, upper)

  // 32 corners: those of an icosahedron and the middles of its faces
  const g = (1 + Math.sqrt(5)) / 2
  const ico: Vec3[] = [-1, 1].flatMap(p => [-g, g].flatMap((q): Vec3[] => [[0, p, q], [p, q, 0], [q, 0, p]])).map(norm)
  const near = (i: number, j: number) => len(sub(ico[i], ico[j])) < 1.1
  const mids: { c: Vec3; of: number[] }[] = []
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) if (near(i, j) && near(j, k) && near(i, k)) mids.push({ c: norm(add(add(ico[i], ico[j]), ico[k])), of: [i, j, k] })
  const faces: number[][] = []
  const all = [...ico, ...mids.map(m => m.c)]
  for (let p = 0; p < 20; p++) for (let q = p + 1; q < 20; q++) {
    const both = mids[p].of.filter(k => mids[q].of.includes(k))
    if (both.length === 2) for (const k of both) {
      const f = [k, 12 + p, 12 + q]
      faces.push(dot(cross(sub(all[f[1]], all[f[0]]), sub(all[f[2]], all[f[0]])), all[k]) > 0 ? f : [f[0], f[2], f[1]])
    }
  }
  // one face looks up along the rope, the bar stands on it
  const up = mul(ropeDir, -1)
  const n0 = norm(cross(sub(all[faces[0][1]], all[faces[0][0]]), sub(all[faces[0][2]], all[faces[0][0]])))
  const frame = (n: Vec3): Vec3[] => { const t = norm(cross(n, Math.abs(n[0]) < 0.9 ? X : Z)); return [t, n, cross(t, n)] }
  const from = frame(n0), to = frame(up)
  const turn = (p: Vec3) => add(add(mul(to[0], dot(p, from[0])), mul(to[1], dot(p, from[1]))), mul(to[2], dot(p, from[2])))
  const at = mad(tip(0), ropeDir, DROP), R = 0.61
  const weigh = (id: number, kg: number) => { const p = b.pieces[id], k = kg / p.mass; p.mass = kg; p.inertia = p.inertia.map(x => x * k) }
  const ball = b.convex(all.map(p => mad(at, turn(p), R)), faces, stuffId('steel'), -3)
  weigh(ball, BALL)
  tilted(b, ball, up, wreckingBall)
  const wire: Surface = { mat: MAT.STEEL, tint: [0.6, 0.58, 0.55], rand: 0.5 }
  b.mesh.tube(mul(up, 1), mul(up, BAR), 0.017, 0.017, wire, 10, ball, false)
  const foot = R * dot(all[faces[0][0]], n0), parts = SOFT + 5
  const level = (k: number) => (k < SOFT ? foot + ((GIVE - foot) * k) / SOFT : GIVE + ((BAR - GIVE) * (k - SOFT)) / (parts - SOFT))
  for (let k = 0; k < parts; k++) {
    // it ends in a point, or things would lie down on it
    const half = (l: number) => (l < parts ? 0.07 : 0.004)
    const corner = (i: number, j: number, l: number) => mad(mad(mad(at, up, level(l)), to[0], i * half(l)), to[2], j * half(l))
    const v = [corner(-1, -1, k), corner(1, -1, k), corner(1, -1, k + 1), corner(-1, -1, k + 1), corner(-1, 1, k), corner(1, 1, k), corner(1, 1, k + 1), corner(-1, 1, k + 1)]
    weigh(b.convex(v, [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]], stuffId('steel'), -3), 50)
  }

  const cable = ghost(b, mad(tip(0), ropeDir, ROPE / 2))
  // drawn around the middle of the free rope: longer than that, so that it still reaches both ends when some is let out
  b.mesh.tube([0, -(ROPE + LOWER) / 2, 0], [0, ROPE / 2 + LOWER / 4, 0], 0.017, 0.017, wire, 10, cable, false)
  return { base, upper, ball, cable }
}

function build(): Model {
  const b = new House(11)
  // the slab the house stands on stays
  b.panel({ at: [-HX, Y0 / 2, HZ], u: X, v: [0, 0, -1], size: [HX * 2, HZ * 2, Y0], stuff: 'concrete', grain: 0.95, detail: 0.3, fixed: () => true, front: { mat: MAT.WOOD, tint: [0.8, 0.68, 0.52] }, back: {}, edge: { mat: MAT.CONCRETE, tint: [0.85, 0.83, 0.8] } })
  shell(b)
  timber(b)
  roof(b)
  chimney(b)
  furniture(b)
  const marks = crane(b)
  const built = b.finish()
  // nothing touches the lowest parts of the bar
  for (let soft = marks.ball + 1; soft <= marks.ball + SOFT; soft++) {
    for (let i = built.planeStart[soft]; i < built.planeStart[soft + 1]; i++) built.planes[i * 4 + 3] = -10
    built.points.fill(0, built.pointStart[soft] * 4, built.pointStart[soft + 1] * 4)
  }
  return { built, blasts: [], marks }
}

export const houseScene: Demolition = {
  id: 'house',
  name: 'Wrecking Ball',
  blurb: 'A brick house, a crane and a giant steel ball on a rope',
  seconds: 26,
  look: { sky: 'partly cloudy', skyTurn: 3.6 },
  views: {
    Street: { eye: [-15.8, 1.7, 15.2], target: [-6.6, 6.6, 0], fov: 1.0 },
    'The hit': { eye: [-13.5, 5.2, 13], target: [-5, 4.6, 2.2], fov: 0.62 },
    'Crane cab': { eye: [-13.5, 3, -9.9], target: [-3.5, 5.6, 0.4], fov: 0.95 },
    Above: { eye: [17, 19, 21], target: [-2.5, 3, 0], fov: 0.72 },
    Garden: { eye: [10, 1.7, -15], target: [-2.5, 5, 0], fov: 0.95 },
    Bedroom: { eye: [-1.25, 4.75, 0.6], target: [-5.2, 4.3, 3.4], fov: 1.15 },
  },
  film: [[0, 'Crane cab'], [1.5, 'Bedroom'], [3.1, 'The hit'], [6.5, 'Street'], [10, 'Garden'], [12, 'The hit'], [15, 'Above'], [19, 'Crane cab'], [21.6, 'Street'], [24, 'Above']],
  dust: { min: [-30, -0.3, -25], cells: [224, 88, 184], cell: 0.27, albedo: [0.72, 0.6, 0.5] },
  fallout: { from: [-6, 0], to: [3, 0], start: 3, lasts: 16, reach: 12, strength: 0.6 },
  place: { kind: 'suburb', clear: { x: 30, z: 17 } },
  build: () => build(),
  solver: ({ marks }) => {
    let now = 0
    return {
      quiet: 1.6,
      calm: 1.2,
      movers: [{ body: marks!.upper, at: t => ({ p: [SITE[0], CRANE.slewHeight, SITE[2]], q: [0, -Math.sin(slew(t) / 2), 0, Math.cos(slew(t) / 2)] }) }],
      rope: { body: marks!.ball, top: mul(ropeDir, -BAR), tip: t => tip(now = t), get length() { return ROPE + lower(now) }, cable: marks!.cable },
    }
  },
}
