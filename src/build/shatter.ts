import type { Vec3 } from '../contracts'
import { add, cross, dot, len, mad, mul, norm, sub } from '../math'

/** A face of a convex solid, counter-clockwise seen from outside. src: the face of the uncut solid it lies on, or
 *  -1 - k for the crack towards the k-th middle. */
export interface Side { v: Vec3[]; src: number }

/** What of a convex solid lies on the inner side of a plane. */
function cut(hull: Side[], n: Vec3, d: number, src: number): Side[] {
  const out: Side[] = [], rim: Vec3[] = []
  for (const f of hull) {
    const h = f.v.map(p => dot(n, p) - d)
    if (h.every(x => x <= 1e-7)) { out.push(f); continue }
    const v: Vec3[] = []
    f.v.forEach((a, i) => {
      const j = (i + 1) % f.v.length
      if (h[i] <= 0) v.push(a)
      if (h[i] <= 0 !== h[j] <= 0) { const p = mad(a, sub(f.v[j], a), h[i] / (h[i] - h[j])); v.push(p); rim.push(p) }
    })
    if (v.length > 2) out.push({ v, src: f.src })
  }
  if (rim.length < 3) return out
  const c = mul(rim.reduce(add, [0, 0, 0] as Vec3), 1 / rim.length)
  const x = norm(sub(rim.reduce((a, b) => (len(sub(b, c)) > len(sub(a, c)) ? b : a)), c)), y = cross(n, x)
  const turn = (p: Vec3) => { const q = sub(p, c); return Math.atan2(dot(q, y), dot(q, x)) }
  const cap = rim.map(p => ({ p, a: turn(p) })).sort((a, b) => a.a - b.a).map(q => q.p)
  out.push({ v: cap.filter((p, i) => len(sub(p, cap[(i + 1) % cap.length])) > 1e-5), src })
  return out
}

/** Cuts a convex solid into the fragments a charge leaves of it: middles at random, but no closer to each other than
 *  their size, and to each the space around it, more to a large one. */
export function shatter(hull: Side[], size: (p: Vec3) => number, r: () => number, most = 24): { at: Vec3; sides: Side[] }[] {
  const all = hull.flatMap(f => f.v)
  const lo = [0, 1, 2].map(k => Math.min(...all.map(p => p[k]))), hi = [0, 1, 2].map(k => Math.max(...all.map(p => p[k])))
  const planes = hull.map(f => { const n = norm(cross(sub(f.v[1], f.v[0]), sub(f.v[2], f.v[0]))); return { n, d: dot(n, f.v[0]) } })
  const seeds: { p: Vec3; s: number }[] = []
  for (let k = 0; k < 500 && seeds.length < most; k++) {
    const p = [0, 1, 2].map(i => lo[i] + (hi[i] - lo[i]) * r()) as Vec3
    if (planes.some(f => dot(f.n, p) > f.d - 0.01)) continue
    const s = size(p) * (0.5 + 1.5 * r() ** 2.2)
    if (seeds.every(q => len(sub(q.p, p)) > (q.s + s) * 0.45)) seeds.push({ p, s })
  }
  return seeds.map(({ p, s }, i) => {
    let sides = hull
    const others = seeds.map((q, k) => ({ k, d: sub(q.p, p), s: q.s })).filter(q => q.k !== i).sort((a, b) => len(a.d) - len(b.d))
    for (const { k, d, s: other } of others) {
      const l = len(d), n = mul(d, 1 / l)
      sides = cut(sides, n, dot(n, p) + l / 2 + (s * s - other * other) / (10 * l), -1 - k)
    }
    return { at: p, sides }
  })
}

/** Corners shared between the faces, those that nearly coincide made one. */
export function corners(sides: Side[], near = 0.018): { verts: Vec3[]; faces: number[][]; src: number[] } {
  const verts: Vec3[] = [], faces: number[][] = [], src: number[] = []
  for (const s of sides) {
    const ids = s.v.map(p => { const k = verts.findIndex(q => len(sub(p, q)) < near); return k < 0 ? verts.push(p) - 1 : k })
    const f = ids.filter((v, i) => v !== ids[(i + 1) % ids.length])
    if (new Set(f).size === f.length && f.length > 2) { faces.push(f); src.push(s.src) }
  }
  return { verts, faces, src }
}
