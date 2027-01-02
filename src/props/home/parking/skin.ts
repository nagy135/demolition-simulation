import type { Vec3 } from '../../../contracts'
import type { Geo, Paint } from '../../geo'

// Smooth bodies for things one stands right in front of: a surface given by a field is turned into triangles, and lamps,
// panes and joints are cut out of it along their true outlines, however the triangles happen to lie.

export type P2 = [number, number]
/** place and direction of the surface */
export type Point = [number, number, number, number, number, number]
export type Tri = [Point, Point, Point]
export type Field = (x: number, y: number, z: number) => number

/** 0 before a, 1 after b; the other way round if b is the smaller */
export const ease = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** The larger or the smaller of two, without an edge where they meet: k says how wide the rounding is. */
export const over = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25 }
export const under = (a: number, b: number, k: number) => -over(-a, -b, k)

/** Curve through points, as a line of short pieces. */
export function curve<T extends number[]>(ps: T[], closed = false, steps = 10): T[] {
  const n = ps.length, at = (i: number) => (closed ? ps[(i + n) % n] : ps[Math.min(n - 1, Math.max(0, i))]), out: T[] = []
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], gap = (p: T, q: T) => Math.max(1e-6, Math.hypot(...p.map((v, k) => v - q[k])) ** 0.5), t1 = gap(a, b), t2 = gap(b, c), t3 = gap(c, d)
    for (let s = 0; s < steps; s++) {
      // centripetal, so that it neither loops nor overshoots where points lie close together
      const t = s / steps
      out.push(b.map((_, k) => {
        const m1 = !closed && i === 0 ? c[k] - b[k] : ((b[k] - a[k]) / t1 - (c[k] - a[k]) / (t1 + t2) + (c[k] - b[k]) / t2) * t2, m2 = !closed && i === n - 2 ? c[k] - b[k] : ((c[k] - b[k]) / t2 - (d[k] - b[k]) / (t2 + t3) + (d[k] - c[k]) / t3) * t2
        const u = t * t, w = u * t
        return (2 * w - 3 * u + 1) * b[k] + (w - 2 * u + t) * m1 + (3 * u - 2 * w) * c[k] + (w - u) * m2
      }) as T)
    }
  }
  if (!closed) out.push([...ps[n - 1]] as T)
  return out
}
/** Distance to a line of points. */
export function near(ps: P2[], closed = false) {
  const n = ps.length, m = closed ? n : n - 1
  return (x: number, y: number) => {
    let d = 1e9
    for (let i = 0; i < m; i++) {
      const a = ps[i], b = ps[(i + 1) % n], ux = b[0] - a[0], uy = b[1] - a[1], vx = x - a[0], vy = y - a[1], t = Math.min(1, Math.max(0, (vx * ux + vy * uy) / (ux * ux + uy * uy || 1))), dx = vx - ux * t, dy = vy - uy * t, q = dx * dx + dy * dy
      if (q < d) d = q
    }
    return Math.sqrt(d)
  }
}
/** The same for a closed outline, negative inside. */
export function outline(ps: P2[]) {
  const d = near(ps, true), n = ps.length
  return (x: number, y: number) => { let odd = false; for (let i = 0, j = n - 1; i < n; j = i++) { const a = ps[i], b = ps[j]; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd } return odd ? -d(x, y) : d(x, y) }
}
export const shape = (ps: P2[]) => outline(curve(ps, true, 8))
/** Rectangle with round corners about a middle. */
export const plate = (cx: number, cy: number, w: number, h: number, r: number) => (x: number, y: number) => { const a = Math.abs(x - cx) - w / 2 + r, b = Math.abs(y - cy) - h / 2 + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r }

/** A plane field worked out once on a grid and read smoothly from there. */
export function table(f: (x: number, y: number) => number, x0: number, y0: number, x1: number, y1: number, h: number) {
  const n = Math.ceil((x1 - x0) / h) + 4, m = Math.ceil((y1 - y0) / h) + 4, T = new Float64Array(n * m)
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) T[j * n + i] = f(x0 + (i - 1) * h, y0 + (j - 1) * h)
  const w = (t: number): [number, number, number, number] => { const u = 1 - t; return [(u * u * u) / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (3 * u * u * u - 6 * u * u + 4) / 6, (t * t * t) / 6] }
  return (x: number, y: number) => {
    const a = Math.min(n - 3.001, Math.max(1, (x - x0) / h + 1)), b = Math.min(m - 3.001, Math.max(1, (y - y0) / h + 1)), i = Math.floor(a), j = Math.floor(b), p = w(a - i), q = w(b - j)
    let s = 0
    for (let l = 0; l < 4; l++) { const o = (j + l - 1) * n + i - 1; s += q[l] * (p[0] * T[o] + p[1] * T[o + 1] + p[2] * T[o + 2] + p[3] * T[o + 3]) }
    return s
  }
}

export function slope(f: Field, x: number, y: number, z: number, h = 0.008): Vec3 {
  const a = f(x + h, y, z) - f(x - h, y, z), b = f(x, y + h, z) - f(x, y - h, z), c = f(x, y, z + h) - f(x, y, z - h), l = Math.hypot(a, b, c) || 1
  return [a / l, b / l, c / l]
}
/** Triangles on the surface where the field is zero: one corner in every cell that it passes through, pulled onto it. */
export function surface(f: Field, [x0, y0, z0]: Vec3, [x1, y1, z1]: Vec3, h: number): Tri[] {
  const n = Math.ceil((x1 - x0) / h) + 1, m = Math.ceil((y1 - y0) / h) + 1, l = Math.ceil((z1 - z0) / h) + 1, F = new Float32Array(n * m * l), id = (i: number, j: number, k: number) => (k * m + j) * n + i
  for (let k = 0; k < l; k++) for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) F[id(i, j, k)] = f(x0 + i * h, y0 + j * h, z0 + k * h)
  const cells = new Map<number, Point>(), cell = (i: number, j: number, k: number): Point => {
    const key = id(i, j, k), have = cells.get(key)
    if (have) return have
    let s = 0, x = 0, y = 0, z = 0
    const edge = (a: number, b: number, c: number, d: number, e: number, g: number) => { const u = F[id(i + a, j + b, k + c)], v = F[id(i + d, j + e, k + g)]; if (u < 0 === v < 0) return; const t = u / (u - v); s++; x += a + (d - a) * t; y += b + (e - b) * t; z += c + (g - c) * t }
    for (const a of [0, 1]) for (const b of [0, 1]) { edge(0, a, b, 1, a, b); edge(a, 0, b, a, 1, b); edge(a, b, 0, a, b, 1) }
    x = x0 + (i + x / s) * h; y = y0 + (j + y / s) * h; z = z0 + (k + z / s) * h
    for (let r = 0; r < 4; r++) { const e = 0.002, v = f(x, y, z), a = (f(x + e, y, z) - v) / e, b = (f(x, y + e, z) - v) / e, c = (f(x, y, z + e) - v) / e, t = Math.max(-0.4 * h, Math.min(0.4 * h, v)) / Math.max(0.3, a * a + b * b + c * c); x -= a * t; y -= b * t; z -= c * t }
    const q: Point = [x, y, z, ...slope(f, x, y, z)]
    cells.set(key, q)
    return q
  }
  const out: Tri[] = [], quad = (a: Point, b: Point, c: Point, d: Point) => { const s = (p: Point, q: Point) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (s(a, c) < s(b, d)) out.push([a, b, c], [a, c, d]); else out.push([a, b, d], [b, c, d]) }
  for (let k = 1; k + 1 < l; k++) for (let j = 1; j + 1 < m; j++) for (let i = 1; i + 1 < n; i++) {
    const v = F[id(i, j, k)] < 0
    if (v !== F[id(i + 1, j, k)] < 0) quad(cell(i, j - 1, k - 1), cell(i, j, k - 1), cell(i, j, k), cell(i, j - 1, k))
    if (v !== F[id(i, j + 1, k)] < 0) quad(cell(i - 1, j, k - 1), cell(i, j, k - 1), cell(i, j, k), cell(i - 1, j, k))
    if (v !== F[id(i, j, k + 1)] < 0) quad(cell(i - 1, j - 1, k), cell(i, j - 1, k), cell(i, j, k), cell(i - 1, j, k))
  }
  return out
}

const between = (a: Point, b: Point, t: number): Point => { const q = a.map((v, i) => v + (b[i] - v) * t) as Point, l = Math.hypot(q[3], q[4], q[5]) || 1; q[3] /= l; q[4] /= l; q[5] /= l; return q }
export interface Cut { in: Tri[]; out: Tri[]; /** where they part */ rim: [Point, Point][] }
/** Parts triangles where `f` is zero, along pieces no longer than `step`. */
export function cut(tris: Tri[], f: (p: Point) => number, step = 0.012): Cut {
  const r: Cut = { in: [], out: [], rim: [] }
  const go = (t: Tri, a: number, b: number, c: number, depth: number) => {
    const e = (p: Point, q: Point) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), [A, B, C] = t, ab = e(A, B), bc = e(B, C), ca = e(C, A), long = Math.max(ab, bc, ca), least = Math.min(Math.abs(a), Math.abs(b), Math.abs(c)), same = a < 0 === b < 0 && b < 0 === c < 0
    if (same && (least >= long * 0.6 || long <= step || depth > 12)) { (a < 0 ? r.in : r.out).push(t); return }
    if (long > step && depth <= 12) {
      const half = (p: Point, q: Point, o: Point, u: number, v: number, w: number) => { const m = between(p, q, 0.5), g = f(m); go([p, m, o], u, g, w, depth + 1); go([m, q, o], g, v, w, depth + 1) }
      if (long === ab) half(A, B, C, a, b, c); else if (long === bc) half(B, C, A, b, c, a); else half(C, A, B, c, a, b)
      return
    }
    // the corner that lies alone on its side first
    const [P, Q, R, p, q, s] = a < 0 === b < 0 ? [C, A, B, c, a, b] : a < 0 === c < 0 ? [B, C, A, b, c, a] : [A, B, C, a, b, c], U = between(P, Q, p / (p - q)), V = between(P, R, p / (p - s));
    (p < 0 ? r.in : r.out).push([P, U, V]); (p < 0 ? r.out : r.in).push([U, Q, R], [U, R, V]); r.rim.push([U, V])
  }
  for (const t of tris) go(t, f(t[0]), f(t[1]), f(t[2]), 0)
  return r
}
/** Moves a surface along its direction. */
export const push = (tris: Tri[], d: number | ((p: Point) => number)): Tri[] => { const seen = new Map<Point, Point>(), m = (p: Point) => { let q = seen.get(p); if (!q) { const e = typeof d === 'number' ? d : d(p); seen.set(p, (q = [p[0] + p[3] * e, p[1] + p[4] * e, p[2] + p[5] * e, p[3], p[4], p[5]])) } return q }; return tris.map(t => t.map(m) as Tri) }

/** Draws triangles; `to` says where a point ends up and may mirror them. Corners in the same place are shared. */
export function lay(g: Geo, p: Paint, tris: Tri[], to: (p: Point) => Point = q => q, ao: (p: Point) => number = () => 1, back = false) {
  const ids = new Map<string, number>(), at = new Map<Point, [number, Point]>(), s = back ? -1 : 1
  const id = (q: Point) => {
    let have = at.get(q)
    if (have) return have
    const o = to(q), k = `${Math.round(o[0] * 5e4)},${Math.round(o[1] * 5e4)},${Math.round(o[2] * 5e4)},${Math.round(o[3] * 30)},${Math.round(o[4] * 30)},${Math.round(o[5] * 30)}`
    let v = ids.get(k)
    if (v === undefined) ids.set(k, (v = g.v(p, o[0], o[1], o[2], o[3] * s, o[4] * s, o[5] * s, ao(q))))
    at.set(q, (have = [v, o]))
    return have
  }
  for (const t of tris) {
    const [[a, A], [b, B], [c, C]] = t.map(id)
    if (a === b || b === c || c === a) continue
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2], n = (uy * vz - uz * vy) * (A[3] + B[3] + C[3]) + (uz * vx - ux * vz) * (A[4] + B[4] + C[4]) + (ux * vy - uy * vx) * (A[5] + B[5] + C[5])
    if (n * s >= 0) g.tri(a, b, c); else g.tri(a, c, b)
  }
}
/** The wall of a recess: from a rim to where `to` moves it. */
export const wall = (g: Geo, p: Paint, rim: [Point, Point][], from: (p: Point) => Vec3, to: (p: Point) => Vec3, ao = 0.6) => { for (const [a, b] of rim) if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 2e-4) g.poly(p, [from(a), from(b), to(b), to(a)], ao) }

/** Bar along a line of points, round or flattened, smooth in both directions. `r` may change along it (0..1). */
export function sweep(g: Geo, p: Paint, line: Vec3[], r: number | ((t: number) => number), o: { sides?: number; closed?: boolean; /** thickness across against `up` */ flat?: number; up?: Vec3; caps?: boolean; ao?: number } = {}) {
  const ps = line.filter((q, i) => !i || Math.hypot(q[0] - line[i - 1][0], q[1] - line[i - 1][1], q[2] - line[i - 1][2]) > 1e-5), n = ps.length, sides = o.sides ?? 10, rad = (i: number) => (typeof r === 'number' ? r : r(i / (n - 1))), flat = o.flat ?? 1, rows = o.closed ? n + 1 : n
  if (n < 2) return
  const unit = (v: Vec3): Vec3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }, cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const along = (i: number) => { const a = o.closed ? ps[(i - 1 + n) % n] : ps[Math.max(0, i - 1)], b = o.closed ? ps[(i + 1) % n] : ps[Math.min(n - 1, i + 1)]; return unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]) }
  let T = along(0), U = o.up ?? (Math.abs(T[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]) as Vec3
  const base = g.nv
  let ends: [Vec3, Vec3, Vec3, Vec3, number][] = []
  for (let i = 0; i < rows; i++) {
    const k = i % n; T = along(k); const d = U[0] * T[0] + U[1] * T[1] + U[2] * T[2]; U = unit([U[0] - T[0] * d, U[1] - T[1] * d, U[2] - T[2] * d]); if (o.up) { const e = o.up[0] * T[0] + o.up[1] * T[1] + o.up[2] * T[2]; U = unit([o.up[0] - T[0] * e, o.up[1] - T[1] * e, o.up[2] - T[2] * e]) }
    const V = cross(T, U), c = ps[k], R = rad(k)
    if (!i || i === rows - 1) ends.push([c, T, U, V, R])
    for (let j = 0; j <= sides; j++) { const a = (j / sides) * 6.28318531, C = Math.cos(a), S = Math.sin(a), m = Math.hypot(C * flat, S) || 1, nu = (C * flat) / m, nv = S / m; g.v(p, c[0] + (U[0] * S * flat + V[0] * C) * R, c[1] + (U[1] * S * flat + V[1] * C) * R, c[2] + (U[2] * S * flat + V[2] * C) * R, U[0] * nv + V[0] * nu, U[1] * nv + V[1] * nu, U[2] * nv + V[2] * nu, o.ao ?? 1) }
  }
  const w = sides + 1
  for (let i = 0; i + 1 < rows; i++) for (let j = 0; j < sides; j++) { const a = base + i * w + j; g.tri(a, a + w, a + w + 1); g.tri(a, a + w + 1, a + 1) }
  if (o.closed || o.caps === false) return
  for (const [s, [c, t, u, v, R]] of ends.entries()) { if (R < 0.0008) continue; const e = s ? 1 : -1, k = g.nv; for (let j = 0; j < sides; j++) { const a = (e * j * 6.28318531) / sides, C = Math.cos(a) * R, S = Math.sin(a) * R * flat; g.v(p, c[0] + u[0] * S + v[0] * C, c[1] + u[1] * S + v[1] * C, c[2] + u[2] * S + v[2] * C, t[0] * e, t[1] * e, t[2] * e, o.ao ?? 1) } for (let j = 1; j + 1 < sides; j++) g.tri(k, k + j + 1, k + j) }
}
/** Circle about the z axis through (x, y, z). */
export const hoop = (x: number, y: number, z: number, r: number, n: number, from = 0, to = 6.28318531): Vec3[] => Array.from({ length: to - from > 6.28 ? n : n + 1 }, (_, i): Vec3 => { const a = from + ((to - from) * i) / n; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z] })
/** Turned about the z axis instead of y: [radius, z]. */
export const turned = (g: Geo, p: Paint, x: number, y: number, prof: P2[], sides = 32, low = 1) => g.at(x, y, 0, 0, () => g.lathe(p, 0, 0, prof, sides, low), 1, 0, Math.PI / 2)
