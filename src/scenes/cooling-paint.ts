import type { Built } from '../build/builder'
import { FLAG, MAT, VERTEX_STRIDE, type Vec3 } from '../contracts'
import { clamp, mix3, smooth } from '../math'
import { MeshWriter } from '../mesh'

const TAU = Math.PI * 2
const LIFT = 1.45 // the formwork climbed by this much a day
const hash = (x: number, y: number) => {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
/** Smooth noise 0..1 around the tower: n lattice cells per turn. */
function around(a: number, y: number, n: number, seed: number) {
  const x = ((a + TAU) / TAU) * n
  y += seed * 173
  const i = Math.floor(x), j = Math.floor(y)
  const f = x - i, g = y - j
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g)
  const w = (k: number) => ((k % n) + n) % n
  const p = hash(w(i), j), q = hash(w(i + 1), j), r = hash(w(i), j + 1), s = hash(w(i + 1), j + 1)
  return p + (q - p) * u + (r - p + (p - q - r + s) * u) * v
}

export interface Band { from: number; to: number; tint: Vec3 }

/** Outside after forty years in its own drizzle, sRGB. */
function outside(a: number, y: number, top: number, bands: Band[]): Vec3 {
  const lift = Math.floor((y - top) / LIFT + 1e-4)
  let k = 0.93 + 0.07 * (hash(lift, 7) - 0.5) + 0.1 * (around(a, y / 9, 9, 2) - 0.5) + 0.05 * (hash(lift, Math.floor((a / TAU + 1) * 24 + hash(lift, 3))) - 0.5)
  const d = top - y
  // black growth creeps down from the rim, and rain draws it out into long streaks
  const run = smooth(0.45, 0.85, around(a, d / 34, 110, 3)) * 0.75 + smooth(0.5, 0.9, around(a, d / 17, 260, 4)) * 0.5
  const wet = clamp(run * (0.18 + 0.95 * Math.exp(-d / (9 + 30 * around(a, 0.5, 50, 5)))) + 0.5 * smooth(5, 0, d + 3 * around(a, 0, 90, 6)), 0, 1)
  k *= 1 - 0.5 * wet
  let c: Vec3 = [0.84 * k, 0.83 * k, 0.8 * k]
  for (const b of bands) {
    if (y < b.from || y > b.to) continue
    const flake = smooth(0.52, 0.78, 0.55 * around(a, y / 1.1, 100, 11) + 0.35 * around(a, y / 0.45, 260, 12) + 0.22 * around(a, y / 9, 40, 13))
    c = mix3(c, [b.tint[0] * k * 1.05, b.tint[1] * k * 1.05, b.tint[2] * k * 1.05], 0.86 * (1 - 0.8 * flake))
  }
  // splashes and moss at the foot
  return mix3(c, [0.42 * k, 0.44 * k, 0.36 * k], 0.5 * smooth(19, 7, y + 7 * around(a, y / 6, 70, 6)))
}
/** Inside it was always wet: dark, limy and green below. */
function inside(a: number, y: number): Vec3 {
  const g = 0.5 + 0.14 * around(a, y / 6, 11, 8) - 0.16 * smooth(0.4, 0.9, around(a, y / 40, 130, 9))
  const lime = smooth(0.62, 0.9, around(a, y / 22, 90, 10))
  return mix3([g, g * 0.99, g * 0.93], [0.78, 0.77, 0.73], lime * 0.55)
}

/**
 * The shell drawn as one whole: round instead of facetted, weathered, painted. Works on the finished pieces, so that
 * nothing gives away where they will part. Cuts the outside along the joints of the formwork and the edges of the paint.
 */
export function dress(built: Built, shell: Set<number>, slope: (y: number) => number, top: number, bands: Band[]): Built {
  const { mesh, com } = built
  const f = new Float32Array(mesh.vertices)
  const u = new Uint32Array(mesh.vertices)
  const n8 = new Int8Array(mesh.vertices)
  const c8 = new Uint8Array(mesh.vertices)
  const N = f.length / 8
  const side = new Int8Array(N) // 1 outside, -1 inside
  const byte = (x: number) => Math.round(clamp(x, 0, 1) * 255)
  for (let v = 0; v < N; v++) {
    const o = v * 8
    const b = u[o + 3]
    if (!shell.has(b) || (u[o + 5] >>> 8) & FLAG.BROKEN || (u[o + 5] & 255) !== MAT.CONCRETE) continue
    const x = f[o] + com[b * 4], y = f[o + 1] + com[b * 4 + 1], z = f[o + 2] + com[b * 4 + 2]
    const r = Math.hypot(x, z)
    const k = (n8[o * 4 + 16] * x + n8[o * 4 + 18] * z) / r / 127
    if (Math.abs(k) < 0.8) continue
    const s = (side[v] = k > 0 ? 1 : -1)
    const m = slope(y)
    const q = (s * 127) / Math.hypot(1, m)
    n8[o * 4 + 16] = Math.round((q * x) / r)
    n8[o * 4 + 17] = Math.round(-q * m)
    n8[o * 4 + 18] = Math.round((q * z) / r)
    if (s > 0) continue
    const t = inside(Math.atan2(z, x), y)
    for (let e = 0; e < 3; e++) c8[o * 4 + 24 + e] = byte(t[e])
  }

  const w = new MeshWriter()
  // heights at which the look changes: a groove at every lift, and the edges of the paint
  const lines: { y: number; groove: boolean }[] = []
  for (let y = top; y > 7; y -= LIFT) lines.push({ y: y - 0.035, groove: true }, { y: y + 0.035, groove: false })
  for (const b of bands) for (const y of [b.from, b.to]) lines.push({ y, groove: false })
  const cuts = lines.map(l => l.y).sort((p, q) => p - q)
  const groove = (y: number) => { const d = (top - y) / LIFT; return Math.abs(d - Math.round(d)) * LIFT < 0.035 }

  const keep = new Uint32Array(mesh.indices.length)
  let kept = 0
  let next = 0
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const t = mesh.indices.subarray(i, i + 3)
    if (side[t[0]] !== 1 || side[t[1]] !== 1 || side[t[2]] !== 1) {
      keep.set(t, kept)
      kept += 3
      continue
    }
    const body = u[t[0] * 8 + 3]
    const o: Vec3 = [com[body * 4], com[body * 4 + 1], com[body * 4 + 2]]
    let rest: Vec3[] = [0, 1, 2].map(k => [f[t[k] * 8], f[t[k] * 8 + 1], f[t[k] * 8 + 2]] as Vec3)
    const lo = Math.min(...rest.map(p => p[1])) + o[1], hi = Math.max(...rest.map(p => p[1])) + o[1]
    const put = (ps: Vec3[]) => {
      if (ps.length < 3) return
      const mid = ps.reduce((s, p) => s + p[1], 0) / ps.length + o[1]
      const dark = groove(mid) ? 0.74 : 1
      const ids = ps.map(p => {
        const x = p[0] + o[0], y = p[1] + o[1], z = p[2] + o[2]
        const r = Math.hypot(x, z)
        // colours are taken a hair towards the middle of the strip, so that they don't mix across its edge
        const c = outside(Math.atan2(z, x), y + clamp(mid - y, -0.004, 0.004), top, bands)
        const m = slope(y)
        const l = 1 / Math.hypot(1, m)
        return w.vertex(p, [(x / r) * l, -m * l, (z / r) * l], { mat: MAT.CONCRETE, tint: [c[0] * dark, c[1] * dark, c[2] * dark], rand: 0.5 }, body)
      })
      for (let k = 1; k + 1 < ids.length; k++) w.triangle(ids[0], ids[k], ids[k + 1])
    }
    while (next > 0 && cuts[next - 1] > lo) next--
    while (next < cuts.length && cuts[next] <= lo) next++
    for (let j = next; j < cuts.length && cuts[j] < hi; j++) {
      const c = cuts[j]
      const h = c - o[1]
      const below: Vec3[] = [], above: Vec3[] = []
      for (let k = 0; k < rest.length; k++) {
        const p = rest[k], q = rest[(k + 1) % rest.length]
        if (p[1] <= h) below.push(p)
        if (p[1] >= h) above.push(p)
        if (p[1] < h !== q[1] < h && p[1] !== h && q[1] !== h) {
          const e = (h - p[1]) / (q[1] - p[1])
          const m: Vec3 = [p[0] + (q[0] - p[0]) * e, h, p[2] + (q[2] - p[2]) * e]
          below.push(m)
          above.push(m)
        }
      }
      put(below)
      rest = above
    }
    put(rest)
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
