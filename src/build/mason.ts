import { MAT, type Vec3 } from '../contracts'
import { add, cross, dot, mad, mul, norm, rng, sub } from '../math'
import type { Surface } from '../mesh'
import { Builder } from './builder'
import { stuffId, type StuffName } from './stuff'

export type P2 = [number, number]
export type Rect = [number, number, number, number]

export const X: Vec3 = [1, 0, 0]
export const Y: Vec3 = [0, 1, 0]
export const Z: Vec3 = [0, 0, 1]

/** The part of a convex outline on the inner side of a line through (x, y) with normal (nx, ny). */
export function keep(poly: P2[], x: number, y: number, nx: number, ny: number): P2[] {
  const out: P2[] = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length]
    const da = (a[0] - x) * nx + (a[1] - y) * ny, db = (b[0] - x) * nx + (b[1] - y) * ny
    if (da <= 0) out.push(a)
    if (da < 0 !== db < 0 && Math.abs(da - db) > 1e-9) out.push([a[0] + ((b[0] - a[0]) * da) / (da - db), a[1] + ((b[1] - a[1]) * da) / (da - db)])
  }
  return out.filter((p, i) => { const q = out[(i + 1) % out.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4 })
}
export const area = (p: P2[]) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - a[1] * b[0] }, 0) / 2

/** Builds with whole bricks, boards and tiles rather than with cracked slabs. */
export class Mason extends Builder {
  r = rng(5)
  /** how finely tiles are curved */
  rolls = 14
  /** whether it can fall apart; if not, what is fixed to it need not be divided */
  breaks = true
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

export interface Wall {
  O: Vec3 // lower corner on the outer face
  A: Vec3 // along the wall
  W: Vec3 // outwards
}
export interface Masonry extends Wall {
  w: P2 // from, to, along W
  size: P2 // of one brick with its joints
  rows: number
  reach: (row: number) => P2
  shift: (row: number) => number
  holes: Rect[]
  /** cuts a brick to the slope of the roof; small remains are left out */
  trim?: (poly: P2[]) => P2[]
  draw: (id: number, poly: P2[], open: boolean[], m: Masonry) => void
}

/** Whole bricks in courses, cut where the wall ends. */
export function lay(b: Mason, m: Masonry) {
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
        if (m.trim) {
          poly = m.trim(poly)
          if (poly.length < 3 || area(poly) < full * 0.25) continue
        }
        const id = b.prism(poly, m.O, m.A, Y, m.W, m.w[0], m.w[1], 'masonry', g)
        const n = poly.length
        m.draw(id, poly, poly.map((p, i) => Math.abs(p[0] - poly[(i + 1) % n][0]) < 1e-6 && (Math.abs(p[0] - a) < 1e-6 || Math.abs(p[0] - e) < 1e-6)), m)
      }
    }
  }
}

export const BRICKS: Vec3[] = [[1, 0.95, 0.9], [0.95, 0.86, 0.82], [1, 0.9, 0.78], [0.86, 0.74, 0.7], [1, 0.98, 0.95], [0.74, 0.64, 0.62]]
export const MORTAR: Vec3 = [0.93, 0.9, 0.84]
export const WHITE: Vec3 = [0.97, 0.96, 0.93]

/** A facing brick: fired body, mortar a little behind its face, and mortar left on some of its sides. */
export function facing(b: Mason, bricks = BRICKS, mat: number = MAT.BRICK) {
  return (id: number, poly: P2[], open: boolean[], m: Masonry) => {
    const com = b.pieces[id].com
    const at = (p: P2, w: number) => sub(mad(mad(mad(m.O, m.A, p[0]), Y, p[1]), m.W, w), com)
    const rand = b.r()
    const t = mul(b.pick(bricks), b.span(0.84, 1.04))
    const brick: Surface = { mat, tint: t, rand }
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
export function block(b: Mason, inside: (c: Vec3) => Surface, outside?: (c: Vec3) => Surface) {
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

/** Pantile with two rolls; its lower end lies on the next one. Q leads down the roof, P out of it; tiles lie side by side along `along`. */
export function tile(b: Mason, id: number, x: number, q: number, O: Vec3, Q: Vec3, P: Vec3, COVER: number, GAUGE: number, tint: Vec3 = [1, 0.94, 0.9], mossy: Vec3 = [0.62, 0.6, 0.55], along = X, mat: number = MAT.ROOF_TILE, vary = 0.3) {
  const n = b.rolls
  const w = b.mesh, com = b.pieces[id].com
  const old = b.r()
  const s: Surface = { mat, tint: old < 0.08 ? mossy : mul(tint, 1.06 - vary + vary * old), rand: b.r() }
  const h = (t: number) => 0.024 * (0.5 - 0.5 * Math.cos(t * 4 * Math.PI)) ** 1.3
  const at = (t: number, end: number, p: number): Vec3 => sub(mad(mad(mad(O, along, x + t * (COVER + 0.012)), Q, q + end * (GAUGE + 0.045)), P, 0.034 + end * 0.02 + h(t) + p), com)
  const slope = (t: number) => (h(t + 0.01) - h(t - 0.01)) / (0.02 * COVER)
  const flip = dot(cross(along, Q), P) < 0
  for (const p of [0, -0.014]) {
    const first = w.vertexCount
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const nn = norm(mad(P, along, -slope(t)))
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

/** Furniture stands this far above the floor, or it would be glued to it. */
export const LIFTED = 0.014

/** What rooms are filled with. */
export function joinery(b: Mason) {
  const GAP = LIFTED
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
  return { cupboard, table, chair, cloth, bed, sofa }
}
