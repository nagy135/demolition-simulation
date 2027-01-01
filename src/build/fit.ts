import type { Vec3 } from '../contracts'

/** Triangles in the shared vertex layout: 8 words per vertex, the first three its place. */
export interface Mesh { u: Uint32Array; idx: Uint32Array; nv: number; ni: number }
/** What goes along with one piece, and its middle. */
export interface Share { id: number; at: Vec3; mesh: Mesh }
export type Box = [lo: Vec3, hi: Vec3]
/** Places along each axis where something is cut. */
export type Cuts = [number[], number[], number[]]

const WORDS = 8
/** longer than this, and it doesn't stay in one piece when what it is fixed to falls apart */
const LONG = 0.5
/** ... unless it is a solid thing like a basin */
const SOLID = 0.2, THING = 1
/** side of the patches that sheets are cut into */
const PATCH = 0.27

export const floats = (m: Mesh) => new Float32Array(m.u.buffer, m.u.byteOffset, m.nv * WORDS)

export function bounds(m: Mesh, ids?: ArrayLike<number>): Box {
  const f = floats(m), lo: Vec3 = [Infinity, Infinity, Infinity], hi: Vec3 = [-Infinity, -Infinity, -Infinity]
  for (let i = 0, n = ids?.length ?? m.nv; i < n; i++) {
    const o = (ids ? ids[i] : i) * WORDS
    for (let k = 0; k < 3; k++) { const v = f[o + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v }
  }
  return [lo, hi]
}
const middle = ([lo, hi]: Box): Vec3 => [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2]

/** Triangles that hang together, by their corners' places: the faces of a box share no vertices. */
function parts(m: Mesh, [lo]: Box): number[][] {
  const f = floats(m), up = new Int32Array(m.nv).map((_, i) => i), at = new Map<number, number>()
  const top = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }
  for (let i = 0; i < m.nv; i++) {
    const o = i * WORDS, q = (k: number) => Math.round((f[o + k] - lo[k]) * 2000), key = (q(0) * 131072 + q(1)) * 131072 + q(2), j = at.get(key)
    if (j === undefined) at.set(key, i); else up[top(i)] = top(j)
  }
  for (let t = 0; t < m.ni; t += 3) { const a = top(m.idx[t]); up[top(m.idx[t + 1])] = a; up[top(m.idx[t + 2])] = a }
  const out = new Map<number, number[]>()
  for (let t = 0; t < m.ni; t += 3) { const k = top(m.idx[t]), l = out.get(k); if (l) l.push(m.idx[t], m.idx[t + 1], m.idx[t + 2]); else out.set(k, [m.idx[t], m.idx[t + 1], m.idx[t + 2]]) }
  return [...out.values()]
}

/** Collects vertices, each but once. */
class Bag {
  private u: number[] = []
  private idx: number[] = []
  private known = new Map<number, number>()
  constructor(private from: Uint32Array) {}
  add(i: number) {
    let n = this.known.get(i)
    if (n === undefined) { n = this.u.length / WORDS; this.known.set(i, n); for (let k = 0; k < WORDS; k++) this.u.push(this.from[i * WORDS + k]) }
    this.idx.push(n)
  }
  mesh(): Mesh { return { u: new Uint32Array(this.u), idx: new Uint32Array(this.idx), nv: this.u.length / WORDS, ni: this.idx.length } }
}

/** Takes runs of vertices and indices out of a mesh: what is left, and each of them. */
export function extract(m: Mesh, runs: [number, number, number, number][]): { rest: Mesh; taken: Mesh[] } {
  const join = (of: [number, number, number, number][]): Mesh => {
    const nv = of.reduce((n, [a, b]) => n + b - a, 0), ni = of.reduce((n, [, , a, b]) => n + b - a, 0), u = new Uint32Array(nv * WORDS), idx = new Uint32Array(ni)
    let v = 0, k = 0
    for (const [a, b, c, d] of of) { u.set(m.u.subarray(a * WORDS, b * WORDS), v * WORDS); for (let i = c; i < d; i++) idx[k++] = m.idx[i] - a + v; v += b - a }
    return { u, idx, nv, ni }
  }
  const left: [number, number, number, number][] = []
  let v = 0, i = 0
  for (const [a, b, c, d] of runs) { if (c > i) left.push([v, a, i, c]); v = b; i = d }
  if (m.ni > i) left.push([v, m.nv, i, m.ni])
  return { rest: join(left), taken: runs.map(r => join([r])) }
}

const half = (h: number) => { const e = (h >> 10) & 31, m = h & 1023; return (h & 0x8000 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : 0) }

/** Divides what has been drawn among the pieces it is fixed to: `pick` names the one for a place. Small things and solid
 *  ones stay whole. Sheets and long boards are cut into patches, or along `cuts` if given; both sides of a cut agree on it,
 *  so nothing shows until they part. */
export function divide(m: Mesh, pick: (p: Vec3) => number, toHalf: (x: number) => number, cuts?: Cuts): Share[] {
  if (!m.ni) return []
  const all = bounds(m), size = (b: Box) => b[1].map((h, k) => h - b[0][k]).sort((a, b) => a - b)
  if (!cuts && size(all)[2] <= LONG) { const at = middle(all); return [{ id: pick(at), at, mesh: { u: m.u.slice(0, m.nv * WORDS), idx: m.idx.slice(0, m.ni), nv: m.nv, ni: m.ni } }] }
  // room for the corners that cuts add
  let u = m.u.slice(0, m.nv * WORDS * 2), f = new Float32Array(u.buffer), n = m.nv
  const bags = new Map<string, { id: number; ids: number[] }>()
  const put = (tri: number[]) => {
    const at = middle(bounds({ u, idx: m.idx, nv: n, ni: 0 }, tri)), id = pick(at), key = id + ':' + at.map(v => Math.floor(v / PATCH)).join()
    let b = bags.get(key)
    if (!b) bags.set(key, (b = { id, ids: [] }))
    for (const i of tri) b.ids.push(i)
  }
  const whole: number[][] = [], patches = new Map<string, number[]>()
  for (const part of parts(m, all)) {
    const box = bounds(m, part), s = size(box)
    if (!cuts && (s[2] <= LONG || (s[0] > SOLID && s[2] <= THING))) { whole.push(part); continue }
    const lines = [0, 1, 2].map(k => {
      if (cuts) return cuts[k].filter(c => c > box[0][k] + 1e-4 && c < box[1][k] - 1e-4)
      const l: number[] = []
      for (let c = Math.ceil(box[0][k] / PATCH + 0.1); c * PATCH < box[1][k] - 0.1 * PATCH; c++) l.push(c * PATCH)
      return l
    })
    const made = new Map<number, number>()
    /** the vertex between two others where they cross a plane, the same from either side */
    const between = (a: number, b: number, k: number, c: number): number => {
      if (a > b) [a, b] = [b, a]
      const key = (a * 4194304 + b) * 4 + k, had = made.get(key)
      if (had !== undefined) return had
      if ((n + 1) * WORDS > u.length) { const g = new Uint32Array(u.length * 2); g.set(u); u = g; f = new Float32Array(u.buffer) }
      const A = a * WORDS, B = b * WORDS, O = n * WORDS, t = (c - f[A + k]) / (f[B + k] - f[A + k]), mix = (x: number, y: number) => x + (y - x) * t
      for (let q = 0; q < 3; q++) f[O + q] = q === k ? c : mix(f[A + q], f[B + q])
      u[O + 3] = 0
      const sn = (v: number, s: number) => ((v >> s) << 24) >> 24
      u[O + 4] = [0, 8, 16].reduce((v, s) => v | ((Math.round(mix(sn(u[A + 4], s), sn(u[B + 4], s))) & 255) << s), 0) >>> 0
      u[O + 5] = ((u[A + 5] & 0xff00ffff) | (Math.round(mix((u[A + 5] >>> 16) & 255, (u[B + 5] >>> 16) & 255)) << 16)) >>> 0
      u[O + 6] = [0, 8, 16, 24].reduce((v, s) => v | (Math.round(mix((u[A + 6] >>> s) & 255, (u[B + 6] >>> s) & 255)) << s), 0) >>> 0
      u[O + 7] = (toHalf(mix(half(u[A + 7] & 65535), half(u[B + 7] & 65535))) | (toHalf(mix(half(u[A + 7] >>> 16), half(u[B + 7] >>> 16))) << 16)) >>> 0
      made.set(key, n)
      return n++
    }
    for (let t = 0; t < part.length; t += 3) {
      let polys = [[part[t], part[t + 1], part[t + 2]]]
      for (let k = 0; k < 3; k++) for (const c of lines[k]) polys = polys.flatMap(p => {
        const d = p.map(i => f[i * WORDS + k] - c)
        if (d.every(x => x <= 1e-5) || d.every(x => x >= -1e-5)) return [p]
        const low: number[] = [], high: number[] = []
        p.forEach((a, i) => {
          const j = (i + 1) % p.length
          if (d[i] <= 0) low.push(a)
          if (d[i] >= 0) high.push(a)
          if (d[i] * d[j] < 0) { const q = between(a, p[j], k, c); low.push(q); high.push(q) }
        })
        return [low, high].filter(q => q.length > 2)
      })
      for (const p of polys) {
        const q = middle(bounds({ u, idx: m.idx, nv: n, ni: 0 }, p)), key = q.map((v, k) => (cuts ? lines[k].filter(c => c < v).length : Math.floor(v / PATCH))).join()
        let l = patches.get(key)
        if (!l) patches.set(key, (l = []))
        for (let i = 1; i + 1 < p.length; i++) l.push(p[0], p[i], p[i + 1])
      }
    }
    // what shares a patch goes with the same piece: a board keeps its upper and lower side
    for (const l of patches.values()) put(l)
    patches.clear()
  }
  for (const w of whole) put(w)
  return [...bags.values()].map(({ id, ids }) => {
    const bag = new Bag(u)
    for (const i of ids) bag.add(i)
    const mesh = bag.mesh()
    return { id, at: middle(bounds(mesh)), mesh }
  })
}

/** Finds the piece whose body a place is nearest to. */
export class Nearest {
  private grid = new Map<number, number[]>()
  private planes = new Map<number, Float64Array>()
  private static REACH = 0.9
  constructor(private bodies: (id: number) => { verts: Vec3[]; faces: number[][] }) {}
  private cell(x: number, y: number, z: number) { return ((x + 512) * 1024 + y + 512) * 1024 + z + 512 }
  add(id: number) {
    const { verts, faces } = this.bodies(id), R = Nearest.REACH
    if (!faces.length) return
    const planes: number[] = []
    for (const q of faces) {
      const [a, b, c] = q.map(i => verts[i]), e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], g = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
      const x = e[1] * g[2] - e[2] * g[1], y = e[2] * g[0] - e[0] * g[2], z = e[0] * g[1] - e[1] * g[0], l = Math.hypot(x, y, z)
      if (l > 1e-9) planes.push(x / l, y / l, z / l, (x * a[0] + y * a[1] + z * a[2]) / l)
    }
    this.planes.set(id, new Float64Array(planes))
    const range = [0, 1, 2].map(k => [Math.floor(Math.min(...verts.map(v => v[k])) - R), Math.floor(Math.max(...verts.map(v => v[k])) + R)])
    for (let x = range[0][0]; x <= range[0][1]; x++) for (let y = range[1][0]; y <= range[1][1]; y++) for (let z = range[2][0]; z <= range[2][1]; z++) {
      const k = this.cell(x, y, z), l = this.grid.get(k)
      if (l) l.push(id); else this.grid.set(k, [id])
    }
  }
  at(p: Vec3): number | undefined {
    let best: number | undefined, least = Infinity
    for (const id of this.grid.get(this.cell(Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2]))) ?? []) {
      const q = this.planes.get(id)!
      let d = -Infinity
      for (let i = 0; i < q.length && d < least; i += 4) d = Math.max(d, q[i] * p[0] + q[i + 1] * p[1] + q[i + 2] * p[2] - q[i + 3])
      if (d < least) { least = d; best = id }
    }
    return best
  }
}
