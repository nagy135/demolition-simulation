import type { Built } from '../build/builder'
import { FLAG, MAT, VERTEX_STRIDE, type Vec3 } from '../contracts'
import { clamp, mix3, smooth } from '../math'
import { MeshWriter, type Surface } from '../mesh'

const TAU = Math.PI * 2
const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}
/** Smooth noise 0..1; x repeats after `period`. */
function noise(x: number, y: number, period: number) {
  const i = Math.floor(x), j = Math.floor(y)
  const f = x - i, g = y - j
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g)
  const w = (k: number) => ((k % period) + period) % period
  const a = hash(w(i), j), b = hash(w(i + 1), j), c = hash(w(i), j + 1), d = hash(w(i + 1), j + 1)
  return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v
}
/** The same around the tower: n lattice cells per turn. */
const around = (a: number, y: number, n: number, seed: number) => noise(((a + TAU) / TAU) * n, y + seed * 17.3, n)

/** Bare wall after fifty years of rain, sRGB. */
function wall(a: number, y: number, top: number): Vec3 {
  // slip-formed in one go: faint level bands from day to day
  let k = 0.95 + 0.07 * (around(a, y / 1.9, 3, 1) - 0.5) + 0.12 * (around(a, y / 7, 7, 2) - 0.5)
  // water runs down from the roof edge in streaks that fade out
  const d = top - y
  const run = smooth(0.42, 0.85, around(a, d / 26, 84, 3)) * 0.7 + smooth(0.5, 0.9, around(a, d / 14, 170, 4)) * 0.45
  const wet = run * (0.3 + 0.7 * Math.exp(-d / (7 + 22 * around(a, 0.5, 40, 5))))
  k *= 1 - 0.38 * clamp(wet, 0, 1)
  // splashes and moss near the ground
  const low = smooth(3.4, 0, y + 1.6 * around(a, 0, 60, 6))
  const c: Vec3 = [0.87 * k, 0.86 * k, 0.83 * k]
  return mix3(mix3(c, [c[0] * 0.86, c[1] * 0.9, c[2] * 0.82], clamp(wet, 0, 1)), [0.5, 0.5, 0.43], low * 0.55)
}

type Quad = [number, number][] // counter-clockwise: metres to the right, metres up
interface Paint { at: number; quads: Quad[]; box: [number, number, number, number]; tint: Vec3; hold: number; lift: number }

const [X0, X1, Y0, Y1, C, W] = [0.085, 0.565, 0.085, 0.915, 0.15, 0.17]
const GLYPHS: Record<string, [number, number][][]> = {
  S: [[[X1, 0.7], [X1, Y1 - C], [X1 - C, Y1], [X0 + C, Y1], [X0, Y1 - C], [X0, 0.5 + C], [X0 + C, 0.5], [X1 - C, 0.5], [X1, 0.5 - C], [X1, Y0 + C], [X1 - C, Y0], [X0 + C, Y0], [X0, Y0 + C], [X0, 0.3]]],
  I: [[[0.325, 0], [0.325, 1]]],
  L: [[[X0, 1], [X0, 0]], [[X0, Y0], [0.62, Y0]]],
  O: [[[X0, 0.5], [X0, Y1 - C], [X0 + C, Y1], [X1 - C, Y1], [X1, Y1 - C], [X1, Y0 + C], [X1 - C, Y0], [X0 + C, Y0], [X0, Y0 + C], [X0, 0.5]]],
  '7': [[[0, Y1], [0.65, Y1]], [[X1 - 0.005, Y1], [0.24, 0]]],
}
/** Strokes of a letter `size` high whose lower left corner is at x, y. */
function glyph(ch: string, x: number, y: number, size: number): Quad[] {
  const out: Quad[] = []
  for (const line of GLYPHS[ch])
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i], line[i + 1]]
      const L = Math.hypot(b[0] - a[0], b[1] - a[1])
      const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]
      const e0 = i ? W * 0.207 : 0
      const e1 = i + 2 < line.length ? W * 0.207 : 0
      const p = (t: number, s: number): [number, number] => [x + (a[0] + d[0] * t - d[1] * s) * size, y + (a[1] + d[1] * t + d[0] * s) * size]
      out.push([p(-e0, -W / 2), p(L + e1, -W / 2), p(L + e1, W / 2), p(-e0, W / 2)])
    }
  return out
}
const rect = (x0: number, y0: number, x1: number, y1: number): Quad => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]

function paint(at: number, quads: Quad[], tint: Vec3, hold: number, lift: number): Paint {
  const xs = quads.flatMap(q => q.map(p => p[0]))
  const ys = quads.flatMap(q => q.map(p => p[1]))
  return { at, quads, tint, hold, lift, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }
}

const BLUE: Vec3 = [0.27, 0.4, 0.55]
const CREAM: Vec3 = [0.95, 0.93, 0.87]

/** A band under the roof, letters down two sides, and patches where the concrete has been repaired. */
function signs(R: number): Paint[] {
  const out: Paint[] = []
  for (let i = 0; i < 12; i++) out.push(paint(((i + 0.5) / 12) * TAU, [rect((-Math.PI * R) / 12, 47.6, (Math.PI * R) / 12, 53.4)], BLUE, 0.85, 0.003))
  const h = 5
  for (const at of [1.2, -1.2]) {
    out.push(paint(at, glyph('7', -0.32 * 4.2, 48.4, 4.2), CREAM, 0.92, 0.006))
    'SILO'.split('').forEach((c, i) => out.push(paint(at, glyph(c, -0.325 * h, 41 - i * (h + 1), h), BLUE, 0.8, 0.003)))
  }
  for (let i = 0; i < 46; i++) {
    const w = 0.25 + hash(i, 3) ** 2 * 1.3
    const t = hash(i, 4) ** 2 * 1.6 + 0.2
    const y = 3 + hash(i, 1) * 43
    const g = 0.72 + 0.26 * hash(i, 5)
    const a = hash(i, 2) * TAU
    out.push(paint(a, [rect(-w, y, w, y + t)], [g, g * 0.985, g * 0.95], 0.7, 0.002))
  }
  return out
}

/**
 * The surface of the shell as one drawn whole: round instead of facetted, stained by the weather, painted. Works on the
 * finished pieces, so that nothing gives away where they will part and every piece takes its share of the paint along.
 */
export function dress(built: Built, shell: Set<number>, R: number, top: number): Built {
  const { mesh, com } = built
  const f = new Float32Array(mesh.vertices)
  const u = new Uint32Array(mesh.vertices)
  const n8 = new Int8Array(mesh.vertices)
  const c8 = new Uint8Array(mesh.vertices)
  const N = f.length / 8
  const side = new Int8Array(N) // 1 outside, -1 inside of the shell
  const byte = (x: number) => Math.round(clamp(x, 0, 1) * 255)
  for (let v = 0; v < N; v++) {
    const o = v * 8
    const b = u[o + 3]
    if (!shell.has(b) || (u[o + 5] >>> 8) & FLAG.BROKEN || (u[o + 5] & 255) !== MAT.CONCRETE) continue
    const x = f[o] + com[b * 4], y = f[o + 1] + com[b * 4 + 1], z = f[o + 2] + com[b * 4 + 2]
    const r = Math.hypot(x, z)
    const k = (n8[o * 4 + 16] * x + n8[o * 4 + 18] * z) / r / 127
    if (Math.abs(k) < 0.9) continue
    const s = (side[v] = k > 0 ? 1 : -1)
    n8[o * 4 + 16] = Math.round((s * 127 * x) / r)
    n8[o * 4 + 17] = 0
    n8[o * 4 + 18] = Math.round((s * 127 * z) / r)
    const a = Math.atan2(z, x)
    // inside, decades of grain have polished the wall and left their dust
    const g = 0.7 + 0.12 * around(a, y / 5, 9, 8) + 0.1 * around(a, y / 30, 60, 9)
    const t = s > 0 ? wall(a, y, top) : ([g, g * 0.97, g * 0.89] as Vec3)
    for (let q = 0; q < 3; q++) c8[o * 4 + 24 + q] = byte(t[q])
  }

  const w = new MeshWriter()
  const list = signs(R)
  const keep = new Uint32Array(mesh.indices.length)
  let kept = 0
  const at = (v: number): Vec3 => [f[v * 8], f[v * 8 + 1], f[v * 8 + 2]]
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const [a, b, c] = [mesh.indices[i], mesh.indices[i + 1], mesh.indices[i + 2]]
    if (side[a] !== 1 || side[b] !== 1 || side[c] !== 1) {
      keep[kept++] = a
      keep[kept++] = b
      keep[kept++] = c
      continue
    }
    const body = u[a * 8 + 3]
    const o: Vec3 = [com[body * 4], com[body * 4 + 1], com[body * 4 + 2]]
    const P = [at(a), at(b), at(c)]
    const put = (p: Vec3, lift: number, tint: (a: number, y: number) => Vec3, rand: number) => {
      const x = p[0] + o[0], z = p[2] + o[2]
      const r = Math.hypot(x, z)
      const s: Surface = { mat: MAT.CONCRETE, tint: tint(Math.atan2(z, x), p[1] + o[1]), rand }
      return w.vertex([p[0] + (x / r) * lift, p[1], p[2] + (z / r) * lift], [x / r, 0, z / r], s, body)
    }
    const mid = (p: Vec3, q: Vec3): Vec3 => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2]
    const bare = (a: number, y: number) => wall(a, y, top)
    const v = [...P, mid(P[0], P[1]), mid(P[1], P[2]), mid(P[2], P[0])].map(p => put(p, 0, bare, 0.5))
    w.triangle(v[0], v[3], v[5])
    w.triangle(v[3], v[1], v[4])
    w.triangle(v[5], v[4], v[2])
    w.triangle(v[3], v[4], v[5])

    for (const s of list) {
      const lo = Math.min(P[0][1], P[1][1], P[2][1]) + o[1]
      const hi = Math.max(P[0][1], P[1][1], P[2][1]) + o[1]
      if (hi < s.box[1] || lo > s.box[3]) continue
      const flat = P.map(p => {
        let d = s.at - Math.atan2(p[2] + o[2], p[0] + o[0])
        d -= Math.round(d / TAU) * TAU
        return [d * R, p[1] + o[1]]
      })
      if (Math.max(flat[0][0], flat[1][0], flat[2][0]) < s.box[0] || Math.min(flat[0][0], flat[1][0], flat[2][0]) > s.box[2]) continue
      const worn = (a: number, y: number): Vec3 => {
        const c = wall(a, y, top)
        const flake = smooth(0.62, 0.8, 0.6 * around(a, y / 0.9, 46, 11) + 0.4 * around(a, y / 0.35, 120, 12) + 0.12 * around(a, y / 9, 30, 13))
        const shade = (c[0] + c[1] + c[2]) / 2.56
        return mix3(c, [s.tint[0] * shade, s.tint[1] * shade, s.tint[2] * shade], s.hold * (1 - 0.75 * flake))
      }
      for (const quad of s.quads) {
        // cut the triangle to the stroke, carrying barycentric places along
        let poly = flat.map((p, k) => ({ x: p[0], y: p[1], w: [+(k === 0), +(k === 1), +(k === 2)] }))
        for (let e = 0; e < quad.length && poly.length; e++) {
          const [ax, ay] = quad[e]
          const [bx, by] = quad[(e + 1) % quad.length]
          const d = (p: { x: number; y: number }) => (bx - ax) * (p.y - ay) - (by - ay) * (p.x - ax)
          const next: typeof poly = []
          for (let k = 0; k < poly.length; k++) {
            const p = poly[k], q = poly[(k + 1) % poly.length]
            const dp = d(p), dq = d(q)
            if (dp >= 0) next.push(p)
            if (dp >= 0 !== dq >= 0) {
              const t = dp / (dp - dq)
              next.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, w: p.w.map((m, j) => m + (q.w[j] - m) * t) })
            }
          }
          poly = next
        }
        if (poly.length < 3) continue
        const ids = poly.map(p => put([0, 1, 2].map(k => P[0][k] * p.w[0] + P[1][k] * p.w[1] + P[2][k] * p.w[2]) as Vec3, s.lift, worn, 0.5))
        for (let k = 1; k + 1 < ids.length; k++) w.triangle(ids[0], ids[k], ids[k + 1])
      }
    }
  }

  const more = w.finish()
  const vertices = new Uint8Array(N * VERTEX_STRIDE + more.vertices.byteLength)
  vertices.set(new Uint8Array(mesh.vertices))
  vertices.set(new Uint8Array(more.vertices), N * VERTEX_STRIDE)
  const indices = new Uint32Array(kept + more.indices.length)
  indices.set(keep.subarray(0, kept))
  for (let i = 0; i < more.indices.length; i++) indices[kept + i] = more.indices[i] + N
  return { ...built, mesh: { vertices: vertices.buffer, indices } }
}
