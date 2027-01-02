import type { Vec3 } from '../contracts'
import { FLAG, Geo, MAT, noise, paint, pick, shade, span, type Paint, type Rand } from './geo'
import { rng } from '../math'
import type { MeshWriter } from '../mesh'

export interface Kind {
  height: number
  trunk: number // radius at the foot
  bare: number // share of the height without branches
  wide: number // crown radius
  top: number // where the crown is widest, share of the crown height
  rise: number // how steeply limbs climb
  limbs: number
  leaf: number // leaf spray length
  leaves: number
  colour: number
  bark: number
  droop?: number
  conifer?: boolean
  /** ends in a thin tip */
  spire?: boolean
  /** needles in long tufts */
  needles?: boolean
  /** winter: twigs where the leaves would be */
  winter?: boolean
}

export const KINDS: Record<string, Kind> = {
  linden: { height: 11, trunk: 0.17, bare: 0.22, wide: 3.6, top: 0.4, rise: 0.75, limbs: 15, leaf: 0.21, leaves: 4400, colour: 0xc2cbac, bark: 0xe8dfd2 },
  maple: { height: 9, trunk: 0.15, bare: 0.24, wide: 3.7, top: 0.5, rise: 0.6, limbs: 13, leaf: 0.22, leaves: 4700, colour: 0xd4d2ac, bark: 0xf4eadc },
  oak: { height: 14, trunk: 0.34, bare: 0.17, wide: 5.8, top: 0.5, rise: 0.45, limbs: 17, leaf: 0.25, leaves: 6000, colour: 0xb4c0a0, bark: 0xd8cdbd },
  birch: { height: 12, trunk: 0.12, bare: 0.2, wide: 2.5, top: 0.35, rise: 0.8, limbs: 18, leaf: 0.2, leaves: 4600, colour: 0xdcdcb8, bark: 0xd6d2c6, droop: 0.7 },
  poplar: { height: 17, trunk: 0.22, bare: 0.1, wide: 1.9, top: 0.35, rise: 1.25, limbs: 24, leaf: 0.2, leaves: 4800, colour: 0xbccaa8, bark: 0xe4dccf },
  spruce: { height: 14, trunk: 0.17, bare: 0.07, wide: 2.7, top: 0, rise: -0.12, limbs: 60, leaf: 0.26, leaves: 4200, colour: 0x8a9c8c, bark: 0xcdb8a0, conifer: true },
  /** an old spruce among others: a bare foot, dull thin branches that hang */
  gaunt: { height: 15.5, trunk: 0.21, bare: 0.16, wide: 2.9, top: 0, rise: -0.3, limbs: 88, leaf: 0.23, leaves: 15000, colour: 0x727c7c, bark: 0xa89a8c, conifer: true, spire: true },
  /** bare in winter, open, with lichen on its limbs */
  lichen: { height: 7.6, trunk: 0.17, bare: 0.28, wide: 4.2, top: 0.5, rise: 0.62, limbs: 12, leaf: 0.44, leaves: 2600, colour: 0xa89c94, bark: 0xc8c090, winter: true },
  shrub: { height: 2.1, trunk: 0.035, bare: 0.02, wide: 1.25, top: 0.55, rise: 0.75, limbs: 12, leaf: 0.11, leaves: 1100, colour: 0xc8cfae, bark: 0xdcd0bf },
  pine: { height: 7.6, trunk: 0.14, bare: 0.1, wide: 2.5, top: 0.42, rise: 0.5, limbs: 26, leaf: 0.15, leaves: 22000, colour: 0x9698cc, bark: 0xe0b896, needles: true },
  winter: { height: 11, trunk: 0.16, bare: 0.2, wide: 3.5, top: 0.45, rise: 0.8, limbs: 17, leaf: 0.62, leaves: 5200, colour: 0xc8c0c2, bark: 0xc0b8b2, winter: true },
  bramble: { height: 1.9, trunk: 0.03, bare: 0.02, wide: 1.2, top: 0.55, rise: 0.8, limbs: 14, leaf: 0.34, leaves: 1500, colour: 0xd0b8a8, bark: 0xc0b0a4, winter: true },
  sapling: { height: 4.4, trunk: 0.032, bare: 0.36, wide: 0.75, top: 0.35, rise: 0.95, limbs: 11, leaf: 0.4, leaves: 110, colour: 0xc8b8a8, bark: 0xd0c0b0, winter: true },
  fir: { height: 12, trunk: 0.17, bare: 0.03, wide: 3.3, top: 0, rise: -0.1, limbs: 84, leaf: 0.27, leaves: 9500, colour: 0x9a9cd0, bark: 0xcdb8a0, conifer: true },
}

/** detail 0: seen from a few metres. Each step has far fewer but larger leaves, so the crown keeps its weight. */
export function tree(kind: Kind, seed: number, detail: number): Geo {
  const r = rng(seed * 7919 + 13)
  const g = new Geo(20000)
  const { height: H, wide } = kind
  const bark = paint(kind.droop ? MAT.PLASTER : MAT.BARK, kind.bark)
  const sides = [8, 6, 4, 3, 3][detail]
  const twigSides = detail === 0 ? 4 : 3
  const base = H * kind.bare
  const crown = H - base
  const prof = (t: number) => {
    if (kind.conifer) return Math.pow(1 - t, 0.85) * (0.9 + 0.1 * Math.sin(t * 40))
    return t < kind.top ? 0.55 + 0.45 * Math.sin((t / kind.top) * Math.PI / 2) : Math.sqrt(Math.max(0.02, 1 - ((t - kind.top) / (1 - kind.top)) ** 2))
  }
  // trunk
  const lean: Vec3 = [span(r, -0.03, 0.03) * H, 0, span(r, -0.03, 0.03) * H]
  const bend = span(r, 0, 6.28)
  const spine = (t: number): Vec3 => [
    lean[0] * t * t + Math.sin(t * 5 + bend) * 0.012 * H * t, t * H * 0.93,
    lean[2] * t * t + Math.cos(t * 4 + bend) * 0.012 * H * t,
  ]
  const segs = [7, 5, 3, 2, 1][detail]
  for (let i = 0; i < segs; i++) {
    const a = i / segs, b = (i + 1) / segs
    const rad = (t: number) => kind.trunk * (Math.pow(1 - t, 0.9) * 0.93 + 0.07) * (t === 0 ? 1.35 : 1)
    g.tube(bark, spine(a), spine(b), rad(a), rad(b), sides, false, i ? 0.8 : 0.55)
  }
  // limbs, twigs; leaves hang on the outer ends
  const spots: { p: Vec3; s: number }[] = []
  for (let i = 0; i < kind.limbs; i++) {
    const t = kind.conifer ? Math.pow((i + 0.5) / kind.limbs, 0.8) : (i + r() * 0.8) / kind.limbs
    const at = spine((base + crown * t * (kind.conifer ? 1 : 0.8)) / (H * 0.93) * 0.98)
    const az = i * 2.39996 + span(r, -0.4, 0.4)
    const rise = kind.rise * (0.7 + 0.6 * t) + span(r, -0.12, 0.12)
    const reach = wide * prof(Math.min(0.98, t * 0.92)) * span(r, 0.78, 1.08)
    const steps = [4, 3, 2, 2, 2][detail]
    let p = at, el = rise
    const thick = kind.trunk * (kind.conifer ? 0.12 : 0.42) * (1 - t * 0.55)
    let a = az
    const pts: Vec3[] = [p]
    for (let k = 0; k < steps; k++) {
      const L = reach / steps / Math.max(0.35, Math.cos(Math.min(1.2, Math.abs(rise))))
      a += span(r, -0.28, 0.28)
      const q: Vec3 = [p[0] + Math.cos(a) * Math.cos(el) * L, p[1] + Math.sin(el) * L, p[2] + Math.sin(a) * Math.cos(el) * L]
      if (detail < 2 || (detail === 2 && k === 0 && !kind.conifer)) g.tube(bark, p, q, thick * (1 - k / steps) + 0.008, thick * (1 - (k + 1) / steps) + 0.006, k === 0 && detail === 0 ? 5 : twigSides, false, 0.55)
      pts.push(q)
      p = q
      el += kind.droop ? -kind.droop * 0.45 : span(r, -0.05, 0.22)
      if (kind.conifer) {
        spots.push({ p: q, s: 0.32 + reach * 0.09 })
        if (k) spots.push({ p: [q[0] + Math.sin(a) * reach * 0.16, q[1] - 0.05, q[2] - Math.cos(a) * reach * 0.16], s: 0.3 }, { p: [q[0] - Math.sin(a) * reach * 0.16, q[1] - 0.05, q[2] + Math.cos(a) * reach * 0.16], s: 0.3 })
      }
    }
    if (kind.conifer) continue
    const twigs = detail < 2 ? 7 : 5
    for (let k = 0; k < twigs; k++) {
      const f = 0.35 + (0.65 * (k + r())) / twigs, j = Math.min(pts.length - 2, Math.floor(f * (pts.length - 1))), h = f * (pts.length - 1) - j
      const o: Vec3 = [pts[j][0] + (pts[j + 1][0] - pts[j][0]) * h, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * h, pts[j][2] + (pts[j + 1][2] - pts[j][2]) * h]
      const ta = az + (k & 1 ? 1 : -1) * span(r, 0.4, 1.4), te = span(r, -0.25, 0.95), L = reach * span(r, 0.24, 0.42)
      const e: Vec3 = [o[0] + Math.cos(ta) * Math.cos(te) * L, o[1] + Math.sin(te) * L * (kind.droop ? -0.6 : 1), o[2] + Math.sin(ta) * Math.cos(te) * L]
      if (detail === 0 && k % 2) g.tube(bark, o, e, thick * 0.3 + 0.004, 0.005, 3, false, 0.6)
      const s = (0.45 + wide * 0.1) * (kind.needles ? 0.5 : 1) // pines carry theirs in tufts
      spots.push({ p: e, s }, { p: [(o[0] + e[0]) / 2, (o[1] + e[1]) / 2, (o[2] + e[2]) / 2], s: s * 0.9 })
    }
  }
  const tip = spine(1)
  spots.push({ p: [tip[0], tip[1] + 0.1, tip[2]], s: 0.35 }, { p: tip, s: 0.4 })
  // from afar a dark core closes the crown, the leaves only roughen it
  if (detail > 1 && !kind.conifer && !kind.winter) {
    const m = detail === 2 ? 9 : 6, rows = detail === 2 ? 5 : 4, seed2 = Math.floor(r() * 1e4), P: Vec3[] = [], core = paint(MAT.FOLIAGE, kind.colour, FLAG.THIN)
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= m; i++) {
      const t = j / rows, a = -((i % m) / m) * 6.2832, y = base + crown * (0.06 + 0.86 * t), c = spine(Math.min(1, y / H)), q = j === 0 || j === rows ? 0.1 : 0.64 * prof(t) * (1 + 0.45 * noise((i % m) * 1.3, j * 1.9, seed2))
      P.push([c[0] + Math.cos(a) * wide * q, y + 0.05 * crown * noise((i % m) * 1.7, j, seed2 + 1), c[2] + Math.sin(a) * wide * q])
    }
    g.sheet(m + 1, rows + 1, P, () => core, (_, j) => 0.45 + 0.45 * (j / rows), (i, j) => 0.86 + 0.2 * noise(i, j, seed2))
  }
  // leaves
  const n = Math.round(kind.leaves / (kind.winter ? [0.7, 1.3, 2.6, 9, 34] : kind.conifer ? [0.45, 1.2, kind.spire ? 4 : 8, kind.spire ? 30 : 60, 100] : [0.45, 2.2, 13, 125, 180])[detail])
  const size = kind.leaf * (kind.winter ? [0.9, 1.3, 1.6, 2.4, 3] : kind.conifer ? [0.72, 1.15, kind.spire ? 1.9 : 2.6, kind.spire ? 4.4 : 6, 7.5] : [0.72, 1.4, 3, 7, 8.5])[detail]
  const green = paint(kind.winter ? MAT.BARK : MAT.FOLIAGE, kind.colour, FLAG.THIN)
  const mid = base + crown * 0.45
  const gauss = () => (r() + r() + r() - 1.5) * (detail < 2 ? 0.95 : 1.15)
  for (let i = 0; i < n; i++) {
    const c = spots[i % spots.length], thin = kind.spire ? Math.min(1, 0.22 + (1 - (c.p[1] - base) / crown) * 2.6) : 1
    const inner = i % 10 < 3, pull = inner && !kind.conifer ? span(r, 0.35, 0.85) : 1, my = base + crown * 0.42
    const x = c.p[0] * pull + gauss() * c.s * thin, y = my + (c.p[1] - my) * pull + gauss() * c.s * (kind.conifer ? 0.35 : 0.75), z = c.p[2] * pull + gauss() * c.s * thin
    // outward direction of the crown, for soft shading and for darkness inside
    let ox = x / wide, oy = (y - mid) / (crown * 0.55), oz = z / wide
    const depth = Math.min(1, Math.hypot(ox, oy, oz))
    const ol = Math.hypot(ox, oy, oz) || 1
    ox /= ol; oy /= ol; oz /= ol
    let ax = r() - 0.5, ay = (r() - 0.62) * 0.8, az = r() - 0.5
    if (kind.winter) { ax += ox * 0.45; ay += oy * 0.3 + 0.3; az += oz * 0.45 }
    const al = Math.hypot(ax, ay, az) || 1
    ax /= al; ay /= al; az /= al
    let bx = r() - 0.5, by = r() - 0.5, bz = r() - 0.5
    const d = ax * bx + ay * by + az * bz
    bx -= ax * d; by -= ay * d; bz -= az * d
    const bl = Math.hypot(bx, by, bz) || 1
    const s = size * thin * (0.7 + 0.6 * r()) * (inner ? 1.75 : 1), w = (s * (kind.winter ? [0.009, 0.014, 0.022, 0.05, 0.1][detail] : kind.needles ? 0.06 : kind.conifer ? [0.2, 0.13, 0.17, 0.2, 0.2][detail] : 0.36)) / bl
    bx *= w; by *= w; bz *= w
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx
    const nl = Math.hypot(nx, ny, nz) || 1, sg = nx * ox + ny * oy + nz * oz < 0 ? -1 : 1
    nx = (nx / nl) * sg * 0.6 + ox * 0.6; ny = (ny / nl) * sg * 0.6 + oy * 0.6 + 0.12; nz = (nz / nl) * sg * 0.6 + oz * 0.6
    const ml = Math.hypot(nx, ny, nz) || 1
    nx /= ml; ny /= ml; nz /= ml
    if (kind.spire) ny *= 0.3
    const ao = (0.3 + 0.7 * depth * depth) * (0.72 + 0.28 * Math.min(1, Math.max(0, (y - base) / crown + 0.35)))
    const tone = 0.78 + 0.4 * r()
    const o = g.v(green, x, y, z, nx, ny, nz, ao, 0, 0, tone)
    g.v(green, x + ax * s * 0.45 + bx, y + ay * s * 0.45 + by, z + az * s * 0.45 + bz, nx, ny, nz, ao, 0, 0, tone)
    g.v(green, x + ax * s, y + ay * s - s * 0.12, z + az * s, nx, ny, nz, ao, 0, 0, tone * 1.06)
    g.v(green, x + ax * s * 0.45 - bx, y + ay * s * 0.45 - by, z + az * s * 0.45 - bz, nx, ny, nz, ao, 0, 0, tone)
    g.tri(o, o + 1, o + 2)
    g.tri(o, o + 2, o + 3)
  }
  return g
}

/** A clipped evergreen, drawn on the parts it is made of. prof: radius at a share of the height. */
export function thuja(w: MeshWriter, parts: { body: number; com: Vec3; from: number; to: number }[], at: Vec3, H: number, prof: (t: number) => number) {
  const r = rng(41), green = paint(MAT.FOLIAGE, 0x9c9a88, FLAG.THIN), core = paint(MAT.FOLIAGE, 0x55564a)
  for (const p of parts) {
    const g = new Geo(20000), o: Vec3 = [at[0] - p.com[0], at[1] - p.com[1], at[2] - p.com[2]]
    g.rnd = 90
    const m = 14, rows = 4, P: Vec3[] = []
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= m; i++) {
      const t = p.from + ((p.to - p.from) * j) / rows, a = -((i % m) / m) * 6.2832, q = prof(t) * 0.86
      P.push([o[0] + Math.cos(a) * q, o[1] + t * H, o[2] + Math.sin(a) * q])
    }
    g.sheet(m + 1, rows + 1, P, () => core, () => 0.5)
    for (const j of [0, rows]) { const ring = P.slice(j * (m + 1), j * (m + 1) + m); g.poly(core, j ? ring : ring.reverse(), 0.4) }
    const n = Math.round((p.to - p.from) * 30000)
    for (let i = 0; i < n; i++) {
      const t = p.from + (p.to - p.from) * r(), a = r() * 6.2832, q = prof(t) * (0.84 + 0.2 * r()), c = Math.cos(a), s = Math.sin(a), up = t > 0.8 ? 1.2 : 0.5
      leaf(g, r, green, o[0] + c * q, o[1] + t * H, o[2] + s * q, c * 2, up * 2.4, s * 2, 0.062, 0.45 + 0.55 * Math.min(1, t * 2.5), 0.34)
    }
    g.pour(w, p.body)
  }
}

/** Trees of a few kinds and shapes in several levels of detail, made when first needed. */
export class Forest {
  private made = new Map<string, Geo>()
  constructor(private r: Rand, private scale = 1) {}
  get(kind: string, variant: number, detail: number) {
    const key = kind + variant + '/' + detail
    let t = this.made.get(key)
    if (!t) this.made.set(key, (t = tree(KINDS[kind], variant + kind.length * 31, detail)))
    return t
  }
  /** Detail follows the distance to the origin (where cameras look), less the size of the site. */
  put(g: Geo, kind: string, x: number, z: number, y = 0, scale = 1, near = 96) {
    const w = g.world(x, y, z), d = Math.hypot(w[0], w[2]) / this.scale
    const detail = d < near ? 0 : d < near * 2 ? 1 : d < near * 3.6 ? 2 : 3
    const s = scale * span(this.r, 0.82, 1.18), tone = span(this.r, 0.86, 1.12), warm = span(this.r, 0.94, 1.1)
    g.rnd = Math.floor(this.r() * 256)
    g.stamp(this.get(kind, Math.floor(this.r() * (detail < 2 ? 3 : 2)), detail), x, y, z, this.r() * 6.283, s, tone * warm, tone, tone * 0.98, s * span(this.r, 0.92, 1.12))
  }
}

/** Clipped hedge from (0,0) along +x. */
export function hedge(g: Geo, r: Rand, L: number, h: number, w: number, fine: boolean, colour = 0xb8c4a0) {
  const green = paint(MAT.FOLIAGE, colour, FLAG.THIN), core = paint(MAT.FOLIAGE, colour)
  const n = Math.max(2, Math.round(L / (fine ? 0.4 : 0.9)))
  const seed = Math.floor(r() * 1e4)
  const prof: [number, number][] = [[0.04, -0.42], [0.55, -0.5], [0.97, -0.44], [1, 0], [0.97, 0.44], [0.55, 0.5], [0.04, 0.42]]
  const P: Vec3[] = []
  for (let j = 0; j < prof.length; j++)
    for (let i = 0; i <= n; i++) {
      const e = i === 0 || i === n ? 0.82 : 1, q = noise(i * 0.9, j * 1.7, seed) * (fine ? 0.11 : 0.2)
      P.push([(i / n) * L, prof[j][0] * h * (1 + q * 0.6), -prof[j][1] * w * e * (0.94 + q)])
    }
  g.sheet(n + 1, prof.length, P, () => core, (_, j) => (j === 0 || j === prof.length - 1 ? 0.3 : 0.7), (i, j) => 0.72 + 0.24 * noise(i, j * 1.7, seed + 3))
  for (const [e, s] of [[0, -1], [n, 1]]) {
    const ring = prof.map((_, j) => P[j * (n + 1) + e])
    g.poly(shade(core, 0.75), s > 0 ? ring : ring.reverse(), 0.55)
  }
  if (!fine) return
  const count = Math.round(L * (h * 2 + w) * 88)
  for (let i = 0; i < count; i++) {
    const x = r() * L, t = r() * (2 * h + w)
    const side = t < h ? 1 : t < h * 2 ? -1 : 0
    const y = side ? (t % h) * 0.98 + 0.03 : h * (1 + noise((x / L) * n * 0.9, 5, seed) * 0.05)
    const z = side ? side * w * (0.47 + 0.07 * r()) : (r() - 0.5) * w
    leaf(g, r, green, x, y, z, 0, side ? 0.3 : 1, side * 1.2, 0.095, side ? 0.5 + 0.5 * (y / h) : 1)
  }
}

export function leaf(g: Geo, r: Rand, p: Paint, x: number, y: number, z: number, ox: number, oy: number, oz: number, size: number, ao: number, slim = 1) {
  const ax = r() - 0.5 + ox * 0.35, ay = r() - 0.5 + oy * 0.35, az = r() - 0.5 + oz * 0.35
  const bx = (r() - 0.5) * 0.6 * slim, by = (r() - 0.5) * 0.6 * slim, bz = (r() - 0.5) * 0.6 * slim, s = size * (0.8 + 0.8 * r()), tone = 0.8 + 0.4 * r()
  const nx = ox + (r() - 0.5) * 0.7, ny = oy + (r() - 0.5) * 0.7, nz = oz + (r() - 0.5) * 0.7, l = Math.hypot(nx, ny, nz) || 1
  const o = g.v(p, x, y, z, nx / l, ny / l, nz / l, ao, 0, 0, tone)
  g.v(p, x + (ax * 0.6 + bx) * s, y + (ay * 0.6 + by) * s, z + (az * 0.6 + bz) * s, nx / l, ny / l, nz / l, ao, 0, 0, tone)
  g.v(p, x + ax * 1.5 * s, y + ay * 1.5 * s, z + az * 1.5 * s, nx / l, ny / l, nz / l, ao, 0, 0, tone)
  g.v(p, x + (ax * 0.6 - bx) * s, y + (ay * 0.6 - by) * s, z + (az * 0.6 - bz) * s, nx / l, ny / l, nz / l, ao, 0, 0, tone)
  g.tri(o, o + 1, o + 2)
  g.tri(o, o + 2, o + 3)
}

/** A tuft of grass or weeds: single bent blades. */
export function tuft(g: Geo, r: Rand, x: number, z: number, h: number, y = 0, colour = 0xfff4cc, blades = 7, mat: number = MAT.FOLIAGE) {
  const p = paint(mat, colour, FLAG.THIN)
  const spread = h * 0.35
  for (let i = 0; i < blades; i++) {
    const a = r() * 6.283, c = Math.cos(a), s = Math.sin(a), L = h * (0.55 + 0.6 * r()), w = 0.006 + h * 0.018, k = L * (0.15 + 0.5 * r())
    const px = x + (r() - 0.5) * spread, pz = z + (r() - 0.5) * spread, tone = 0.75 + 0.5 * r()
    const o = g.v(p, px - s * w, y, pz + c * w, c * 0.5, 0.85, s * 0.5, 0.45, 0, 0, tone * 0.85)
    g.v(p, px + s * w, y, pz - c * w, c * 0.5, 0.85, s * 0.5, 0.45, 0, 0, tone * 0.85)
    g.v(p, px + c * k * 0.45 + s * w * 0.7, y + L * 0.62, pz + s * k * 0.45 - c * w * 0.7, c * 0.4, 0.9, s * 0.4, 0.85, 0, 0, tone)
    g.v(p, px + c * k, y + L, pz + s * k, c * 0.3, 0.95, s * 0.3, 1, 0, 0, tone * 1.1)
    g.tri(o, o + 1, o + 2)
    g.tri(o, o + 2, o + 3)
  }
}
