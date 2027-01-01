import type { StuffName } from '../../build/stuff'
import type { Vec3 } from '../../contracts'
import { F, FLAG, Geo, MAT, noise, paint, pick, shade, span, type Paint, type Rand } from '../geo'
import { KINDS, leaf, tree, type Forest } from '../nature'

// Parts a garden is put together from: walls with copings, steps, slabs, fences, plants, pots.

export type P2 = [number, number]
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

export const C = {
  pebble: paint(MAT.PEBBLE, 0xdcd2c4), pebbleDark: paint(MAT.PEBBLE, 0xc8beb2), slab: paint(MAT.PEBBLE, 0xd8cfc6),
  tile: paint(MAT.PLASTER, 0xd47a54), pinkRiser: paint(MAT.PLASTER, 0xa48478), clay: paint(MAT.RENDER, 0xe6bd98), cream: paint(MAT.RENDER, 0xeedcae),
  white: paint(MAT.RENDER, 0xeeeae2), coping: paint(MAT.CONCRETE, 0xfbf7ee), copingDark: paint(MAT.CONCRETE, 0x9a9184), concrete: paint(MAT.CONCRETE, 0xefeae0), oldConcrete: paint(MAT.CONCRETE, 0xb6aa98),
  brick: paint(MAT.CLINKER, 0xffffff), brown: paint(MAT.METAL, 0x453a36), bronze: paint(MAT.METAL, 0x4c342c), dark: paint(MAT.METAL, 0x2c2b2d), steel: paint(MAT.METAL, 0xb4b8ba), green: paint(MAT.METAL, 0x1f4a38), anthracite: paint(MAT.METAL, 0x34383c),
  varnish: paint(MAT.WOOD, 0xe89468), cladding: paint(MAT.WOOD, 0xd88a62), darkWood: paint(MAT.WOOD, 0x6a4636), oldWood: paint(MAT.WOOD, 0xb49c84), greyWood: paint(MAT.WOOD, 0xa8a49c), pale: paint(MAT.WOOD, 0xe8c79a),
  soil: paint(MAT.DIRT, 0x8c7a68), bed: paint(MAT.DIRT, 0x7d6857), litter: paint(MAT.LITTER, 0xffffff), lawn: paint(MAT.GRASS, 0xdcd4b8), meadow: paint(MAT.GRASS, 0xe6ccac), gravel: paint(MAT.PEBBLE, 0x9c9a9a),
  redPaver: paint(MAT.PAVING, 0xe8a894), joint: paint(MAT.CONCRETE, 0x7a7268), glass: paint(MAT.GLASS), pane: paint(MAT.METAL, 0x2e363b), terracotta: paint(MAT.PLASTER, 0xb9643f), rock: paint(MAT.CONCRETE, 0xc6beb0), rockDark: paint(MAT.CONCRETE, 0x8d8a86), whiteRock: paint(MAT.CONCRETE, 0xfff8ea),
  /** brown pressed tiles */
  roof: paint(MAT.CONCRETE, 0x5a4a44),
  bark: paint(MAT.BARK, 0xb8a698), twig: paint(MAT.BARK, 0xa88c7c, FLAG.THIN),
}

/** needle: sprays of narrow leaves instead of broad ones */
export interface Leaves { n: number; size: number; colours: number[]; core?: number; up?: number; hang?: number; top?: number; needle?: boolean }

const lin = (v: number) => (v / 255) ** 2.2, srgb = (v: number) => Math.round(255 * Math.min(1, Math.max(0, v)) ** (1 / 2.2))
/** Twigs in the colour given: bark is brown by itself. */
export const woody = (hex: number, flags = 0) => paint(MAT.BARK, (srgb(lin(hex >> 16) / 0.25) << 16) | (srgb(lin((hex >> 8) & 255) / 0.19) << 8) | srgb(lin(hex & 255) / 0.13), flags)
/** Foliage that ends up in the colour given: the material is green by itself. */
export const leafy = (hex: number, flags = 0) => {
  // a winter garden: a little greyer and darker than the leaves look on their own
  const c = [lin(hex >> 16), lin((hex >> 8) & 255), lin(hex & 255)], l = 0.24 * c[0] + 0.7 * c[1] + 0.06 * c[2], [r, g, b] = c.map(v => 0.86 * (l + (v - l) * 0.74))
  return paint(MAT.FOLIAGE, (srgb(r / 0.2) << 16) | (srgb(g / 0.335) << 8) | srgb(b / 0.077), flags)
}

const along = (a: P2, b: P2): P2 => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }
/** How far the end of a strip running along d moves for each metre to its side so that it meets the strip along e. */
const mitre = (d: P2, e: P2) => Math.max(-2.5, Math.min(2.5, (d[1] * e[0] - d[0] * e[1]) / Math.max(0.1, 1 + d[0] * e[0] + d[1] * e[1])))
/** The span of an outline at each z, for a bed with cut corners. */
export const across = (ps: P2[], side: -1 | 1) => (z: number) => {
  let x = -side * Infinity
  ps.forEach((a, i) => { const b = ps[(i + 1) % ps.length], lo = Math.min(a[1], b[1]), hi = Math.max(a[1], b[1]), q = Math.max(lo, Math.min(hi, z)); if (Math.abs(q - z) > 1e-3) return; for (const v of hi - lo < 1e-6 ? [a[0], b[0]] : [mix(a[0], b[0], (q - a[1]) / (b[1] - a[1]))]) x = side < 0 ? Math.min(x, v) : Math.max(x, v) })
  return x
}

/** A solid thing among what can be blown up: x, y, z from .. to, what it is made of, and how much of it is filled. */
export interface Body { box: [number, number, number, number, number, number]; stuff: StuffName; fill: number }
/** Where the parts of a building go that comes down with the house: its walls and roof, which the demolition builds itself,
 *  what stands in it or is fixed to it, and what hangs from its roof. */
export interface Apart { shell: Geo; loose: Geo; above: Geo; bodies: Body[] }
export const apart = (): Apart => ({ shell: new Geo(4096), loose: new Geo(4096), above: new Geo(1024), bodies: [] })

export class Plot {
  /** set if the garage is to be blown up; otherwise all of it is drawn in place */
  apart?: Apart
  /** whether birds sit in the cages */
  birds = true
  /** Light the ceiling of the workshop gives back. The page of the house shows the same colour darker by day. */
  ceiling = 0x282726
  constructor(public g: Geo, public r: Rand, public forest: Forest, /** share of the leaves and blades that are drawn */ public fine = 1) {}

  /** another mesh for what follows */
  into<T>(g: Geo, f: () => T): T { const was = this.g; this.g = g; const v = f(); this.g = was; return v }
  /** the mesh for such a part */
  of(part: 'shell' | 'loose' | 'above') { return this.apart?.[part] ?? this.g }
  body(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, stuff: StuffName = 'wood', fill = 0.3) { this.apart?.bodies.push({ box: [x0, x1, y0, y1, z0, z1], stuff, fill }) }
  /** something round of this radius and height */
  crock(x: number, y: number, z: number, r: number, h: number, stuff: StuffName = 'tile') { this.body(x - r * 0.75, x + r * 0.75, y, y + h, z - r * 0.75, z + r * 0.75, stuff, 0.3) }
  rnd() { this.g.rnd = Math.floor(this.r() * 256) }
  span(a: number, b: number) { return span(this.r, a, b) }
  pick<T>(xs: readonly T[]) { return pick(this.r, xs) }
  /** the paint, a little lighter or darker, as a new piece */
  vary(p: Paint, a = 0.86, b = 1.06) { this.rnd(); return shade(p, span(this.r, a, b)) }
  many(n: number) { return Math.round(n * this.fine) }

  /** Box resting on the ground that also stops debris. */
  block(p: Paint, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, faces = F.ALL, low = 0.65, top = p) {
    this.g.box(p, x0, y0, z0, x1, y1, z1, faces, low, top)
    this.g.solid(x0, y0, z0, x1, y1, z1)
  }

  // ---- stone and concrete

  /** Slabs laid on a rectangle, their joints a little lower. */
  slabs(x0: number, z0: number, x1: number, z1: number, y: number, w: number, d: number, p = C.slab, o: { gap?: number; shift?: number; joint?: Paint; vary?: number; free?: (x: number, z: number) => boolean } = {}) {
    const { gap = 0.012, shift = 0, joint = C.joint, vary = 0.09, free } = o, g = this.g
    const n = Math.max(1, Math.round((x1 - x0) / w)), m = Math.max(1, Math.round((z1 - z0) / d)), W = (x1 - x0) / n, D = (z1 - z0) / m
    if (!free) g.quad(joint, x0, y - 0.007, z1, x1, y - 0.007, z1, x1, y - 0.007, z0, x0, y - 0.007, z0)
    for (let j = 0; j < m; j++) {
      const s = j % 2 ? shift * W : 0
      for (let i = s ? -1 : 0; i < n; i++) {
        const a = Math.max(x0, x0 + i * W + s) + gap / 2, b = Math.min(x1, x0 + (i + 1) * W + s) - gap / 2, c = z0 + j * D + gap / 2, e = z0 + (j + 1) * D - gap / 2
        if (b - a < 0.03 || (free && !free((a + b) / 2, (c + e) / 2))) continue
        const t = this.vary(p, 1 - vary, 1 + vary * 0.6)
        if (free) g.box(t, a, y - 0.05, c, b, y, e, F.NOBOTTOM, 0.7); else g.quad(t, a, y, e, b, y, e, b, y, c, a, y, c)
      }
    }
  }

  /** Steps climbing towards -z between x0 and x1: tiles in front, slabs of washed gravel on top, a stepped skirting along the walls. */
  flight(o: { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number; n: number; riser?: Paint; tread?: Paint; tile?: number; skirt?: number; foot?: number; nose?: number; landing?: boolean }) {
    const { x0, x1, z0, z1, y0, y1, n, riser = C.tile, tread = C.pebble, tile = 0.34, skirt = 3, nose = 0.025 } = o, g = this.g
    const m = o.landing === false ? n : n - 1 // the last riser leads onto the landing
    const h = (y1 - y0) / n, run = (z0 - z1) / Math.max(1, m), foot = o.foot ?? y0 - 0.3
    const k = Math.max(1, Math.round((x1 - x0) / tile)), t = 0.042
    for (let i = 0; i < n; i++) {
      const z = z0 - i * run, y = y0 + (i + 1) * h, back = i < m ? z - run : z - 0.3
      for (let j = 0; j < k; j++) {
        const a = x0 + ((x1 - x0) * j) / k, b = x0 + ((x1 - x0) * (j + 1)) / k, p = this.vary(riser, 0.86, 1.1)
        g.quad(p, a + 0.002, y - h - 0.01, z, b - 0.002, y - h - 0.01, z, b - 0.002, y - t, z, a + 0.002, y - t, z, 0.7, 0.7, 0.55)
      }
      if (i < m) {
        const p = this.vary(tread, 0.9, 1.05)
        g.box(p, x0, y - t, back - 0.01, x1, y, z + nose, F.PZ | F.PY | F.NY, 0.8)
        g.box(C.oldConcrete, x0, foot, back, x1, y - t, z - 0.004, F.PX | F.NX, 0.6)
        g.solid(x0, Math.min(foot, y - 0.4), back, x1, y, z)
      }
      for (const s of [1, 2]) if (skirt & s) { // skirting
        const x = s === 1 ? x0 : x1, e = s === 1 ? 0.016 : -0.016
        g.box(this.vary(tread, 0.88, 1), Math.min(x, x + e), y - h - 0.02, z - 0.03, Math.max(x, x + e), y + 0.1, z + 0.09, F.ALL & ~(s === 1 ? F.NX : F.PX), 0.8)
        if (i < m) g.box(this.vary(tread, 0.88, 1), Math.min(x, x + e), y - 0.02, back + 0.09, Math.max(x, x + e), y + 0.1, z - 0.03, F.ALL & ~(s === 1 ? F.NX : F.PX), 0.8)
      }
    }
  }

  /** Wall along a line; the top may slope. Closed on all sides. */
  wall(a: P2, b: P2, foot: number, ya: number, yb: number, t: number, p: Paint, top = p) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz)
    this.g.at(a[0], 0, a[1], Math.atan2(-dz, dx), () => {
      const h = t / 2, g = this.g
      g.quad(p, 0, foot, h, L, foot, h, L, yb, h, 0, ya, h, 0.6); g.quad(p, L, foot, -h, 0, foot, -h, 0, ya, -h, L, yb, -h, 0.6)
      g.quad(p, L, foot, h, L, foot, -h, L, yb, -h, L, yb, h, 0.6); g.quad(p, 0, foot, -h, 0, foot, h, 0, ya, h, 0, ya, -h, 0.6)
      g.quad(top, 0, ya, h, L, yb, h, L, yb, -h, 0, ya, -h); g.quad(p, 0, foot, -h, L, foot, -h, L, foot, h, 0, foot, h, 0.5)
      const n = Math.ceil(L * Math.abs(ya - yb) / 1.2) || 1
      for (let i = 0; i < n; i++) g.solid((L * i) / n, foot, -h, (L * (i + 1)) / n, mix(ya, yb, (i + 0.5) / n), h)
    })
  }

  /** Wall of one height along a line with corners, mitred so that no wedge stays open where two parts meet. */
  run(ps: P2[], foot: number, y: number, t: number, p: Paint) {
    const g = this.g, h = t / 2, n = ps.length - 1
    const line = (s: number): P2[] => ps.map((q, i) => { const [x, z] = i ? along(ps[i - 1], q) : along(q, ps[1]), k = i && i < n ? mitre([x, z], along(q, ps[i + 1])) : 0; return [q[0] + s * (-z + x * k), q[1] + s * (x + z * k)] })
    const near = line(h), far = line(-h)
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [near[i], near[i + 1], far[i + 1], far[i]]
      g.quad(p, a[0], foot, a[1], b[0], foot, b[1], b[0], y, b[1], a[0], y, a[1], 0.6); g.quad(p, c[0], foot, c[1], d[0], foot, d[1], d[0], y, d[1], c[0], y, c[1], 0.6)
      g.quad(p, a[0], y, a[1], b[0], y, b[1], c[0], y, c[1], d[0], y, d[1])
      if (!i) g.quad(p, d[0], foot, d[1], a[0], foot, a[1], a[0], y, a[1], d[0], y, d[1], 0.6)
      if (i + 1 === n) g.quad(p, b[0], foot, b[1], c[0], foot, c[1], c[0], y, c[1], b[0], y, b[1], 0.6)
      const [q, e] = [ps[i], ps[i + 1]], L = Math.hypot(e[0] - q[0], e[1] - q[1]); g.at(q[0], 0, q[1], Math.atan2(q[1] - e[1], e[0] - q[0]), () => g.solid(0, foot, -h, L, y, h))
    }
  }

  /** Coping stones along a line given at the top of the wall. Where it turns or changes its slope the stones are cut to a mitre. */
  cope(pts: Vec3[], w: number, t: number, p = C.coping, len = 0.9) {
    const g = this.g, m = pts.length - 1, flat = (i: number): P2 => along([pts[i][0], pts[i][2]], [pts[i + 1][0], pts[i + 1][2]]), rise = (i: number) => Math.atan2(pts[i + 1][1] - pts[i][1], Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][2] - pts[i][2]))
    for (let i = 0; i < m; i++) {
      const [ax, ay, az] = pts[i], [bx, by, bz] = pts[i + 1], L = Math.hypot(bx - ax, by - ay, bz - az), n = Math.max(1, Math.round(L / len)), d = flat(i), s = rise(i)
      const from = i ? [mitre(d, flat(i - 1)), Math.tan((s - rise(i - 1)) / 2)] : [0, 0], to = i + 1 < m ? [mitre(d, flat(i + 1)), -Math.tan((rise(i + 1) - s) / 2)] : [0, 0]
      g.at(ax, ay, az, Math.atan2(-(bz - az), bx - ax), () => {
        for (let k = 0; k < n; k++) {
          const first = !k, last = k + 1 === n, x0 = (L * k) / n + (k ? 0.004 : i ? 0.001 : -0.02), x1 = (L * (k + 1)) / n - (last ? (i + 1 < m ? 0.001 : -0.02) : 0.004), q = this.vary(p, 0.9, 1.03), c = 0.012, h = w / 2
          const A = (y: number, z: number): Vec3 => [first ? x0 + z * from[0] + y * from[1] : x0, y, z], B = (y: number, z: number): Vec3 => [last ? x1 + z * to[0] + y * to[1] : x1, y, z]
          const side = (y: number, z: number, Y: number, Z: number, u = 1, v = 1) => { const [e, f, k, l] = [A(y, z), B(y, z), B(Y, Z), A(Y, Z)]; g.quad(q, ...e, ...f, ...k, ...l, u, u, v, v) }
          side(0, h, t - c, h, 0.8); side(t - c, h, t, h - c); side(t, h - c, t, c - h); side(t, c - h, t - c, -h); side(t - c, -h, 0, -h, 1, 0.8); side(0, -h, 0, h, 0.6, 0.6)
          const end = (x: (y: number, z: number) => Vec3): Vec3[] => [x(0, h), x(0, -h), x(t - c, -h), x(t, c - h), x(t, h - c), x(t - c, h)]
          g.poly(q, end(B)); g.poly(q, end(A).reverse())
        }
      }, 1, Math.asin((by - ay) / (L || 1)))
    }
  }

  /** Prism over a polygon given counter-clockwise from above. */
  mass(ps: P2[], y0: number, y1: number, side: Paint, top = side) {
    const g = this.g, area = ps.reduce((s, p, i) => { const q = ps[(i + 1) % ps.length]; return s + p[0] * q[1] - q[0] * p[1] }, 0)
    const c = area > 0 ? [...ps].reverse() : ps
    g.poly(top, c.map((p): Vec3 => [p[0], y1, p[1]]))
    c.forEach((p, i) => { const q = c[(i + 1) % c.length]; g.quad(side, p[0], y0, p[1], q[0], y0, q[1], q[0], y1, q[1], p[0], y1, p[1], 0.65) })
  }

  /** A stone: lumpy, flat-sided, sunk a little. */
  rock(x: number, y: number, z: number, s: number, p = C.rock, flat = 0.7, sides = 7, broken = false) {
    const g = this.g, r = this.r, q = this.vary(p, 0.78, 1.08), a0 = r() * 6.28, rings: Vec3[][] = []
    if (s > 0.075 && this.fine === 1 && !broken) { this.boulder(q, x, y, z, s, flat); return }
    const sx = s * span(r, 0.8, 1.2), sz = s * span(r, 0.7, 1.1), h = s * flat
    for (const [k, y1] of [[0.92, -0.25], [1, 0.3], [0.62, 0.86]]) rings.push(Array.from({ length: sides }, (_, i): Vec3 => { const a = a0 - (i / sides) * 6.2832, e = k * span(r, 0.8, 1.1); return [x + Math.cos(a) * sx * e, y + h * (y1 + span(r, -0.07, 0.07)), z + Math.sin(a) * sz * e] }))
    for (let j = 0; j < 2; j++) for (let i = 0; i < sides; i++) { const k = (i + 1) % sides; g.quad(q, ...rings[j][i], ...rings[j][k], ...rings[j + 1][k], ...rings[j + 1][i], j ? 0.95 : 0.55, j ? 0.95 : 0.55, 1) }
    g.poly(q, rings[2])
  }
  /** Broken from the bedrock: flat faces that meet in worn edges. */
  private boulder(q: Paint, x: number, y: number, z: number, s: number, flat: number) {
    const r = this.r, n = s > 0.2 ? 16 : 12, m = s > 0.2 ? 9 : 7, k = Array.from({ length: 11 }, () => { const a = r() * 6.2832, e = span(r, -0.4, 1.4), c = Math.cos(e), d = span(r, 0.62, 1); return [Math.cos(a) * c / d, Math.sin(e) / d, Math.sin(a) * c / d] }), P: Vec3[] = [], seed = Math.floor(r() * 1e4), w = span(r, 0.75, 1.15), yaw = r() * 6.28
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
      const a = -((i % n) / n) * 6.2832, e = -0.55 + (2.1 * j) / m, c = Math.cos(e), d = [Math.cos(a) * c, Math.sin(e), Math.sin(a) * c]
      const t = k.reduce((sum, v) => sum + Math.max(0, v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) ** 16, 0.35), R = s * t ** (-1 / 16) * (1 + 0.045 * noise(d[0] * 3 + 9, d[1] * 3 + d[2] * 3, seed)), u = d[0] * R, v = d[2] * R * w
      P.push([x + u * Math.cos(yaw) - v * Math.sin(yaw), y + d[1] * R * flat * 1.25, z + u * Math.sin(yaw) + v * Math.cos(yaw)])
    }
    this.g.sheet(n + 1, m + 1, P, () => q, (_, j) => (j < 2 ? 0.5 : j < 3 ? 0.8 : 1))
  }
  rocks(n: number, at: () => Vec3, a: number, b: number, ps: Paint[] = [C.rock, C.rockDark], flat = 0.7) { for (let i = 0; i < n; i++) { const [x, y, z] = at(); this.rock(x, y, z, span(this.r, a, b), pick(this.r, ps), flat, b < 0.09 ? 5 : 7) } }

  /** Dry wall of real stones between two points, along x or z. */
  stones(a: P2, b: P2, y: number, h: number, t: number, s = 0.17, p = C.rock) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), g = this.g
    g.at(a[0], y, a[1], Math.atan2(a[1] - b[1], b[0] - a[0]), () => {
      g.box(shade(C.rockDark, 0.35), 0.03, 0, -t / 2 + 0.05, L - 0.03, h - 0.08, t / 2 - 0.05, F.NOBOTTOM, 0.5)
      for (let v = 0; v < h; ) {
        const q = s * span(this.r, 0.75, 1.25), c = Math.min(q, h + 0.05 - v)
        for (let u = 0; u < L; ) {
          const w = s * span(this.r, 0.9, 2.4), e = Math.min(L, u + w), o = span(this.r, -0.03, 0.03), m = this.vary(p, 0.7, 1.12), k = 0.018
          if (e - u > 0.05) for (const f of [1, -1]) {
            const z = f * (t / 2 + o * 0.5), i = f * (t / 2 - 0.045), A: Vec3 = [u + k + 0.008, v + k, z], B: Vec3 = [e - k - 0.008, v + k, z], D: Vec3 = [e - k - 0.008 - 0.02 * this.r(), v + c - k, z], E: Vec3 = [u + k + 0.008 + 0.02 * this.r(), v + c - k, z]
            const A1: Vec3 = [u + 0.004, v + 0.004, i], B1: Vec3 = [e - 0.004, v + 0.004, i], D1: Vec3 = [e - 0.004, v + c - 0.004, i], E1: Vec3 = [u + 0.004, v + c - 0.004, i]
            const face = (...q4: Vec3[]) => { if (f < 0) q4.reverse(); g.quad(m, ...q4[0], ...q4[1], ...q4[2], ...q4[3]) }
            face(A, B, D, E); face(A1, B1, B, A); face(B1, D1, D, B); face(D1, E1, E, D); face(E1, A1, A, E)
          }
          if (v + c >= h - 0.03) g.box(m, u + 0.006, v + c - 0.06, -t / 2 + 0.02, e - 0.006, v + c + span(this.r, -0.02, 0.03), t / 2 - 0.02, F.PY | F.SIDES)
          u = e
        }
        v += c
      }
      g.solid(0, 0, -t / 2, L, h, t / 2)
    })
  }

  // ---- wood, metal, glass

  bar(p: Paint, a: Vec3, b: Vec3, r: number, sides = 6) { this.g.tube(p, a, b, r, r, sides) }
  /** Beam with a rectangular section between two points. */
  beam(p: Paint, a: Vec3, b: Vec3, w: number, h: number) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz), l = Math.hypot(dx, dz), q = this.vary(p, 0.88, 1.05)
    if (l < 1e-3) { this.g.box(q, a[0] - w / 2, Math.min(a[1], b[1]), a[2] - h / 2, a[0] + w / 2, Math.max(a[1], b[1]), a[2] + h / 2, F.ALL, 0.8); return }
    this.g.at(a[0], a[1], a[2], Math.atan2(-dz, dx), () => this.g.box(q, 0, -h / 2, -w / 2, L, h / 2, w / 2), 1, Math.asin(dy / L))
  }
  /** Boards side by side along +x in the plane z = 0, seen from +z. */
  boards(p: Paint, x0: number, x1: number, y0: number | ((x: number) => number), y1: number | ((x: number) => number), z: number, w = 0.12, t = 0.022, gap = 0.006, a = 0.82, b = 1.08) {
    const n = Math.max(1, Math.round((x1 - x0) / w)), W = (x1 - x0) / n, lo = typeof y0 === 'number' ? () => y0 : y0, hi = typeof y1 === 'number' ? () => y1 : y1
    for (let i = 0; i < n; i++) {
      const u = x0 + i * W + gap / 2, v = u + W - gap, q = this.vary(p, a, b), g = this.g
      g.quad(q, u, lo(u), z + t, v, lo(v), z + t, v, hi(v), z + t, u, hi(u), z + t, 0.8); g.quad(q, v, lo(v), z, u, lo(u), z, u, hi(u), z, v, hi(v), z, 0.8)
      g.quad(q, v, lo(v), z + t, v, lo(v), z, v, hi(v), z, v, hi(v), z + t, 0.7); g.quad(q, u, lo(u), z, u, lo(u), z + t, u, hi(u), z + t, u, hi(u), z, 0.7); g.quad(q, u, hi(u), z + t, v, hi(v), z + t, v, hi(v), z, u, hi(u), z)
    }
  }
  /** Trapezoid sheet: four corners counter-clockwise, ribs running from the first edge to the last one. */
  ribs(p: Paint, A: Vec3, B: Vec3, D: Vec3, E: Vec3, pitch = 0.2, depth = 0.03, both = false) {
    const L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), n = Math.max(1, Math.round(L / pitch)), g = this.g
    const u: Vec3 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v: Vec3 = [E[0] - A[0], E[1] - A[1], E[2] - A[2]]
    let N: Vec3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const l = Math.hypot(...N); N = [N[0] / l, N[1] / l, N[2] / l]
    const at = (s: number, h: number): [Vec3, Vec3] => [[mix(A[0], B[0], s) + N[0] * h, mix(A[1], B[1], s) + N[1] * h, mix(A[2], B[2], s) + N[2] * h], [mix(E[0], D[0], s) + N[0] * h, mix(E[1], D[1], s) + N[1] * h, mix(E[2], D[2], s) + N[2] * h]]
    this.rnd()
    let last = at(0, 0)
    for (let i = 0; i < n; i++) for (const [s, h] of [[0.34, 0], [0.46, depth], [0.88, depth], [1, 0]]) {
      const q = at((i + s) / n, h)
      g.quad(p, ...last[0], ...q[0], ...q[1], ...last[1], h ? 1 : 0.86); if (both) g.quad(p, ...q[0], ...last[0], ...last[1], ...q[1], 0.6)
      last = q
    }
  }
  /** Roof of pressed tiles on a rectangle given by its lower edge A-B and the upper corner E above A, seen from above. */
  tiles(p: Paint, A: Vec3, B: Vec3, E: Vec3, o: { cover?: number; gauge?: number; wave?: number; skip?: (u: number, v: number) => boolean } = {}) {
    const { cover = 0.3, gauge = 0.345, wave = 0.022, skip } = o, g = this.g, sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
    const U = sub(B, A), V = sub(E, A), L = Math.hypot(...U), H = Math.hypot(...V), n = Math.max(1, Math.round(L / cover)), m = Math.max(1, Math.round(H / gauge))
    let N: Vec3 = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]]
    const l = Math.hypot(...N); N = [N[0] / l, N[1] / l, N[2] / l]
    const at = (u: number, v: number, h: number): Vec3 => [A[0] + U[0] * u + V[0] * v + N[0] * h, A[1] + U[1] * u + V[1] * v + N[1] * h, A[2] + U[2] * u + V[2] * v + N[2] * h]
    // one tile: two waves, a step at its left edge
    const prof: P2[] = [[0, 0.75], [0.12, 1], [0.24, 0.6], [0.36, 0], [0.5, 0.05], [0.62, 1], [0.74, 0.6], [0.86, 0], [1, 0.1]]
    for (let j = 0; j < m; j++) {
      const v0 = j / m, v1 = Math.min(1, (j + 1.12) / m)
      for (let i = 0; i < n; i++) {
        if (skip?.((i + 0.5) / n, (j + 0.5) / m)) continue
        const q = this.vary(p, 0.8, 1.08)
        for (let k = 0; k + 1 < prof.length; k++) {
          const [a, ha] = prof[k], [b, hb] = prof[k + 1], ua = (i + a) / n, ub = (i + b) / n, y = 0.024
          g.quad(q, ...at(ua, v0, y + ha * wave), ...at(ub, v0, y + hb * wave), ...at(ub, v1, 0.002 + hb * wave), ...at(ua, v1, 0.002 + ha * wave), 1, 1, 0.75)
          if (k % 2 === 0 || this.fine === 1) g.quad(q, ...at(ua, v0, -0.004), ...at(ub, v0, -0.004), ...at(ub, v0, y + hb * wave), ...at(ua, v0, y + ha * wave), 0.5, 0.5, 0.8)
        }
      }
    }
  }
  /** Slab along an inclined plane: four upper corners counter-clockwise seen from above. */
  deck(top: Paint, edge: Paint, c: Vec3[], t: number) {
    const low = c.map((p): Vec3 => [p[0], p[1] - t, p[2]]), g = this.g
    g.quad(top, ...c[0], ...c[1], ...c[2], ...c[3]); g.quad(edge, ...low[3], ...low[2], ...low[1], ...low[0], 0.6, 0.6, 0.6)
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(edge, ...low[i], ...low[j], ...c[j], ...c[i]) }
  }
  /** Ground over a rectangle, its height and look given by functions. */
  field(x0: number | ((z: number) => number), z0: number, x1: number | ((z: number) => number), z1: number, h: (x: number, z: number) => number, p: Paint | ((x: number, z: number) => Paint), cell = 0.4, tone?: (x: number, z: number) => number) {
    const m = Math.max(1, Math.ceil((z1 - z0) / cell - 0.01)), P: Vec3[] = [], Z = (j: number) => z1 - ((z1 - z0) * j) / m, at = (x: number | ((z: number) => number), j: number) => (typeof x === 'number' ? x : x(Z(j)))
    let wide = 0; for (let j = 0; j <= m; j++) wide = Math.max(wide, at(x1, j) - at(x0, j))
    const n = Math.max(1, Math.ceil(wide / cell - 0.01)), X = (i: number, j: number) => mix(at(x0, j), at(x1, j), i / n)
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) P.push([X(i, j), h(X(i, j), Z(j)), Z(j)])
    this.g.rnd = 90
    this.g.sheet(n + 1, m + 1, P, typeof p === 'function' ? (i, j) => p(X(i + 0.5, j + 0.5), Z(j + 0.5)) : () => p, undefined, (i, j) => { const x = X(i, j); return (tone ? tone(x, Z(j)) : 1) * (1 + 0.13 * noise(x / 1.7, Z(j) / 1.7, 5) + 0.08 * noise(x * 1.6, Z(j) * 1.6, 6)) })
  }
  /** Welded mesh fence with posts from a to b. */
  fence(a: Vec3, b: Vec3, h: number, p = C.green, o: { step?: number; cell?: number; caps?: Paint[]; posts?: number; /** 1 where another fence ends with a post */ first?: number } = {}) {
    const { step = 2.4, cell = 0.055 } = o, dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), g = this.g, n = Math.max(1, Math.round(L / step)), thin = { ...p, m: p.m | (FLAG.THIN << 8) }
    this.rnd()
    g.at(a[0], a[1], a[2], Math.atan2(-dz, dx), () => {
      const y = (x: number) => ((b[1] - a[1]) * x) / L, w = 0.0032, k = Math.round(L / (this.fine < 1 ? cell * 1.8 : cell))
      for (let i = o.first ?? 0; i <= n; i++) { const x = (L * i) / n; g.tube(p, [x, y(x) - 0.3, 0], [x, y(x) + h + 0.06, 0], 0.024, 0.024, 6); if (o.caps) g.lathe(pick(this.r, o.caps), x, 0, [[0.03, y(x) + h + 0.05], [0.075, y(x) + h + 0.1], [0.08, y(x) + h + 0.16], [0.03, y(x) + h + 0.24], [0, y(x) + h + 0.27]], 9) }
      for (let i = 1; i < k; i++) { const x = (L * i) / k; g.quad(thin, x - w, y(x) + 0.05, 0.012, x + w, y(x) + 0.05, 0.012, x + w, y(x) + h, 0.012, x - w, y(x) + h, 0.012) }
      const m = Math.round(h / 0.2)
      for (let j = 0; j <= m; j++) { const v = 0.05 + ((h - 0.05) * j) / m; g.quad(thin, 0, v - w, 0.01, L, y(L) + v - w, 0.01, L, y(L) + v + w, 0.01, 0, v + w, 0.01) }
    })
  }
  /** Window in a wall whose outer face is z = 0, seen from +z: reveal, frame, sashes with bars; behind it a dark room with curtains. */
  window(x0: number, x1: number, y0: number, y1: number, o: { sashes?: number; bars?: number; band?: number; frame?: Paint; trim?: Paint; deep?: number; dark?: boolean; sill?: Paint; curtain?: boolean } = {}) {
    const g = this.g, { sashes = 2, bars = 1, band = 0.18, frame = paint(MAT.PLASTER, 0x7a3f28), trim = paint(MAT.RENDER, 0x5e4a40), deep = 0.24 } = o, f = 0.06
    if (band) {
      g.box(trim, x0 - band, y1, 0, x1 + band, y1 + band, 0.03, F.ALL & ~F.NZ); g.box(trim, x0 - band, y0 - band, 0, x1 + band, y0, 0.03, F.ALL & ~F.NZ)
      g.box(trim, x0 - band, y0, 0, x0, y1, 0.03, F.PZ | F.PX | F.NX); g.box(trim, x1, y0, 0, x1 + band, y1, 0.03, F.PZ | F.PX | F.NX)
    }
    g.quad(trim, x0, y0, 0.03, x0, y0, -deep, x0, y1, -deep, x0, y1, 0.03, 0.95, 0.6, 0.55, 0.9); g.quad(trim, x1, y0, -deep, x1, y0, 0.03, x1, y1, 0.03, x1, y1, -deep, 0.6, 0.95, 0.9, 0.55)
    g.quad(trim, x0, y1, -deep, x1, y1, -deep, x1, y1, 0.03, x0, y1, 0.03, 0.45, 0.45, 0.8); g.quad(o.sill ?? trim, x0, y0, 0.03, x1, y0, 0.03, x1, y0, -deep, x0, y0, -deep, 1, 1, 0.7)
    g.box(o.sill ?? C.dark, x0 - 0.02, y0, -0.05, x1 + 0.02, y0 + 0.022, 0.07, F.ALL & ~F.NZ)
    const z = -deep + 0.045, w = (x1 - x0) / sashes, faces = F.PZ | F.PX | F.NX | F.PY | F.NY | (o.dark ? F.NZ : 0) // seen from inside as well
    for (const [a, b, c, d] of [[x0, y0, x0 + f, y1], [x1 - f, y0, x1, y1], [x0 + f, y0, x1 - f, y0 + f], [x0 + f, y1 - f, x1 - f, y1]]) g.box(frame, a, b, z - 0.05, c, d, z, faces, 0.85)
    for (let i = 0; i < sashes; i++) {
      const a = x0 + i * w + (i ? 0.012 : f), b = x0 + (i + 1) * w - (i + 1 < sashes ? 0.012 : f), s = 0.05
      for (const [p, q, u, v] of [[a, y0 + f, a + s, y1 - f], [b - s, y0 + f, b, y1 - f], [a + s, y0 + f, b - s, y0 + f + s], [a + s, y1 - f - s, b - s, y1 - f]]) g.box(frame, p, q, z - 0.04, u, v, z + 0.014, faces, 0.85)
      for (let k = 1; k <= bars; k++) { const y = mix(y0 + f, y1 - f, k / (bars + 1)); g.box(frame, a + s, y - 0.011, z - 0.03, b - s, y + 0.011, z + 0.006, F.PZ | F.PY | F.NY, 0.85) }
      this.rnd(); g.quad(C.glass, a + s, y0 + f + s, z - 0.018, b - s, y0 + f + s, z - 0.018, b - s, y1 - f - s, z - 0.018, a + s, y1 - f - s, z - 0.018)
      if (o.curtain !== false && !o.dark) { const cw = (b - a) * span(this.r, 0.18, 0.5), left = i % 2 ? b - s - cw : a + s, lace = shade(paint(MAT.FABRIC, 0xf4efe6), span(this.r, 0.8, 1)); if (this.r() < 0.75) g.quad(lace, left, y0 + f + s, z - 0.09, left + cw, y0 + f + s, z - 0.09, left + cw, y1 - f - s, z - 0.09, left, y1 - f - s, z - 0.09, 0.7) }
    }
  }
  /** Pot turned on a wheel, given as radius and height. */
  pot(p: Paint, x: number, y: number, z: number, r: number, h: number, neck = 0.8, soil = true) {
    this.rnd()
    this.g.lathe(p, x, z, [[r * 0.6, y], [r * 0.92, y + h * 0.45], [r, y + h * 0.62], [r * neck, y + h * 0.92], [r * neck * 1.08, y + h], [r * neck * 0.94, y + h], [r * neck * 0.9, y + h * 0.88]], 16, 0.6)
    if (soil) this.g.tube(C.bed, [x, y + h * 0.8, z], [x, y + h * 0.88, z], r * neck * 0.92, r * neck * 0.92, 14)
  }
  ball(p: Paint, x: number, y: number, z: number, r: number, sides = 14) {
    const m = Math.max(5, sides >> 1)
    this.g.lathe(p, x, z, Array.from({ length: m + 1 }, (_, i): P2 => { const a = -Math.PI / 2 + (Math.PI * i) / m; return [Math.max(0, Math.cos(a) * r), y + Math.sin(a) * r] }), sides, 0.85)
  }
  ring(p: Paint, c: Vec3, r: number, t: number, yaw = 0, n = 18) { this.g.at(c[0], c[1], c[2], yaw, () => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832; this.g.tube(p, [Math.cos(a) * r, Math.sin(a) * r, 0], [Math.cos(b) * r, Math.sin(b) * r, 0], t, t, 7, false) } }) }

  /** Broken tiles in grout on the plane z = 0, seen from +z: colour(u, v) picks the tile, null leaves it out. */
  mosaic(x0: number, y0: number, x1: number, y1: number, size: number, colour: (u: number, v: number) => number | null, grout = paint(MAT.CONCRETE, 0xf2ece0)) {
    const g = this.g, n = Math.round((x1 - x0) / size), m = Math.round((y1 - y0) / size), P: P2[] = []
    g.box(grout, x0, y0, 0, x1, y1, 0.006, F.ALL & ~F.NZ)
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) P.push([x0 + ((x1 - x0) * i) / n + (i && i < n ? size * span(this.r, -0.34, 0.34) : 0), y0 + ((y1 - y0) * j) / m + (j && j < m ? size * span(this.r, -0.34, 0.34) : 0)])
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const q = [P[j * (n + 1) + i], P[j * (n + 1) + i + 1], P[(j + 1) * (n + 1) + i + 1], P[(j + 1) * (n + 1) + i]], split = this.r()
      for (const s of split < 0.35 ? [[0, 1, 2], [0, 2, 3]] : split < 0.7 ? [[0, 1, 3], [1, 2, 3]] : [[0, 1, 2, 3]]) {
        const c: P2 = [0, 0]; for (const k of s) { c[0] += q[k][0] / s.length; c[1] += q[k][1] / s.length }
        const h = colour(c[0], c[1]); if (h === null) continue
        this.rnd(); g.poly(shade(paint(MAT.METAL, h), span(this.r, 0.85, 1.12)), s.map((k): Vec3 => [mix(q[k][0], c[0], 0.09), mix(q[k][1], c[1], 0.09), 0.0085]))
      }
    }
  }

  // ---- plants

  /** Rounded mass of leaves around a dark core. */
  private spray(o: Leaves, x: number, y: number, z: number, ox: number, oy: number, oz: number, size: number, ao: number) {
    const c = leafy(pick(this.r, o.colours), FLAG.THIN), k = o.needle ? (this.fine < 1 ? 2 : 4) : 1
    this.rnd()
    const f = o.needle ? 2.1 : 1
    for (let i = 0; i < k; i++) leaf(this.g, this.r, c, x, y, z, ox * f, oy * f, oz * f, size * (o.needle ? 0.8 : 1), ao, o.needle ? 0.3 : 1)
  }
  bush(x: number, y: number, z: number, rx: number, ry: number, rz: number, o: Leaves) {
    const g = this.g, r = this.r, n = this.many(o.n * 1.75), size = o.size * 0.77 * (this.fine < 1 ? Math.min(1.7, 1 / Math.sqrt(this.fine)) : 1), seed = Math.floor(r() * 1e4), top = o.top ?? 1
    const lump = (a: number, e: number) => 1 + 0.16 * noise(Math.cos(a) * 1.7 + e, Math.sin(a) * 1.7, seed)
    if (o.core !== undefined) {
      const m = 15, rows = 9, P: Vec3[] = [], c = shade(leafy(o.core), 1.2)
      for (let j = 0; j <= rows; j++) for (let i = 0; i <= m; i++) { const a = -((i % m) / m) * 6.2832, e = -1.45 + (3 * j) / rows, q = 0.87 * lump(a, e); P.push([x + Math.cos(a) * Math.cos(e) * rx * q, y + Math.sin(e) * ry * q, z + Math.sin(a) * Math.cos(e) * rz * q]) }
      this.rnd(); g.sheet(m + 1, rows + 1, P, () => c, (_, j) => 0.3 + 0.4 * (j / rows))
    }
    for (let i = 0; i < n; i++) {
      const a = r() * 6.2832, s = 1 - 2 * r() ** top, c = Math.sqrt(1 - s * s), e = Math.asin(s), q = lump(a, e) * (0.8 + 0.26 * r()), X = Math.cos(a) * c, Z = Math.sin(a) * c
      this.spray(o, x + X * rx * q, y + s * ry * q, z + Z * rz * q, X, s * 0.8 + (o.up ?? 0.4) - (o.hang ?? 0), Z, size, 0.4 + 0.6 * smooth(-0.9, 0.6, s) * Math.min(1, 0.4 + q * 0.6))
    }
  }
  /** Clipped or grown column: radius at a share of the height. */
  column(x: number, y: number, z: number, h: number, w: number, prof: (t: number) => number, leaves: Leaves) {
    const o = { needle: true, ...leaves }, g = this.g, r = this.r, n = this.many(o.n * 1.8), size = o.size * 0.8 * (this.fine < 1 ? Math.min(1.7, 1 / Math.sqrt(this.fine)) : 1), seed = Math.floor(r() * 1e4), lump = (a: number, t: number) => 1 + 0.2 * noise(Math.cos(a) * 1.6 + t * 5, Math.sin(a) * 1.6 + t * 3, seed)
    const m = 17, rows = 14, P: Vec3[] = [], c = shade(leafy(o.core ?? 0x4a5236), 1.35)
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= m; i++) { const a = -((i % m) / m) * 6.2832, t = j / rows, q = Math.max(0.01, prof(t) * w * ((o.needle ? 0.83 : 0.86) - 0.5 * t ** 5) * lump(a, t)); P.push([x + Math.cos(a) * q, y + t * h * 0.95, z + Math.sin(a) * q]) }
    this.rnd(); g.sheet(m + 1, rows + 1, P, () => c, () => 0.5)
    for (let i = 0; i < n; i++) {
      const t = r() < 0.12 ? 1 - 0.14 * r() : 1 - Math.sqrt(1 - r() * 0.985), a = r() * 6.2832, q = prof(t) * w * lump(a, t) * (0.78 + 0.26 * r()), X = Math.cos(a), Z = Math.sin(a)
      this.spray(o, x + X * q, y + t * h, z + Z * q, X, (o.up ?? 0.9) - (o.hang ?? 0), Z, size, 0.45 + 0.55 * Math.min(1, t * 3))
    }
  }
  /** Bare twigs from one foot, branching once; `tip` may hang something on their ends. */
  stems(x: number, y: number, z: number, h: number, spread: number, n: number, colour: number, tip?: (p: Vec3, dir: Vec3) => void, thick = 0.005) {
    const g = this.g, r = this.r, p = woody(colour), k = Math.max(3, this.many(n))
    for (let i = 0; i < k; i++) {
      const a = r() * 6.2832, l = h * span(r, 0.6, 1.08), s = spread * span(r, 0.25, 1), q = this.vary(p, 0.7, 1.15), x0 = x + Math.cos(a) * 0.06, z0 = z + Math.sin(a) * 0.06
      const M: Vec3 = [x0 + Math.cos(a) * s * 0.42, y + l * 0.58, z0 + Math.sin(a) * s * 0.42], T: Vec3 = [x0 + Math.cos(a) * s, y + l, z0 + Math.sin(a) * s]
      g.tube(q, [x0, y - 0.02, z0], M, thick * 1.5, thick, 3, false, 0.6); g.tube(q, M, T, thick, thick * 0.5, 3, false)
      const b = a + span(r, -1.3, 1.3), U: Vec3 = [M[0] + Math.cos(b) * s * 0.5, M[1] + l * 0.32, M[2] + Math.sin(b) * s * 0.5]
      g.tube(q, M, U, thick * 0.8, thick * 0.4, 3, false)
      if (tip) { tip(T, [Math.cos(a), 0.6, Math.sin(a)]); tip(U, [Math.cos(b), 0.6, Math.sin(b)]) }
    }
  }
  /** Hydrangea in December: brown balls of dry flowers on bare stems. */
  hydrangea(x: number, y: number, z: number, h = 0.75, w = 0.5, n = 16, colours = [0x9a6a4c, 0x8a5c44, 0xa87c58, 0x7c5644]) {
    this.stems(x, y, z, h, w, n, 0x9a7c68, (p, d) => { if (this.r() < 0.55) return; const c = pick(this.r, colours), s = span(this.r, 0.05, 0.085); for (let i = 0; i < Math.max(8, this.many(26)); i++) { const a = this.r() * 6.28, e = this.r() * 2 - 0.7, q = Math.sqrt(Math.max(0, 1 - e * e)); this.rnd(); leaf(this.g, this.r, paint(MAT.FABRIC, c, FLAG.THIN), p[0] + Math.cos(a) * q * s, p[1] + e * s * 0.8, p[2] + Math.sin(a) * q * s, Math.cos(a) * q, e + 0.2, Math.sin(a) * q, 0.026, 0.8) } void d })
  }
  /** Arching twigs set with red berries, hanging over a wall towards (dx, dz). */
  berries(x: number, y: number, z: number, L: number, n: number, dx: number, dz: number, spread = 1) {
    const g = this.g, r = this.r, red = paint(MAT.PLASTER, 0xc4202c), wood = woody(0x9c6a5c)
    for (let i = 0; i < Math.max(4, this.many(n)); i++) {
      const u = span(r, -1, 1) * spread, a = span(r, -0.7, 0.7), l = L * span(r, 0.5, 1.1), X = dx * Math.cos(a) - dz * Math.sin(a), Z = dz * Math.cos(a) + dx * Math.sin(a), ox = x - dz * u, oz = z + dx * u, up = span(r, 0.15, 0.5) * L
      let last: Vec3 = [ox, y, oz]
      for (let k = 1; k <= 6; k++) {
        const t = k / 6, p: Vec3 = [ox + X * l * t, y + up * Math.sin(t * 2.6) - l * 0.55 * t * t, oz + Z * l * t]
        g.tube(wood, last, p, 0.0045, 0.003, 3, false)
        for (let b = 0; b < Math.max(2, this.many(5)); b++) { const s = this.r(), q: Vec3 = [mix(last[0], p[0], s) + span(r, -0.02, 0.02), mix(last[1], p[1], s) + span(r, -0.02, 0.02), mix(last[2], p[2], s) + span(r, -0.02, 0.02)], e = span(r, 0.009, 0.014); g.lathe(red, q[0], q[2], [[0, q[1] - e], [e, q[1]], [0, q[1] + e]], 4) }
        last = p
      }
    }
  }
  /** Long arching blades: grasses, straw. */
  grass(x: number, y: number, z: number, h: number, w: number, n: number, colours: number[], mat: number = MAT.WOOD) {
    const g = this.g, r = this.r
    for (let i = 0; i < Math.max(5, this.many(n)); i++) {
      const a = r() * 6.2832, c = Math.cos(a), s = Math.sin(a), l = h * span(r, 0.6, 1.1), k = w * span(r, 0.3, 1), t = (0.004 + h * 0.006) * (this.fine < 1 ? 1.5 : 1), p = paint(mat, pick(r, colours), FLAG.THIN), tone = span(r, 0.75, 1.15)
      this.rnd()
      let L0 = -1, R0 = -1
      for (const [f, e, q] of [[0.04, 0, 1], [0.35, 0.62, 0.9], [0.75, 0.98, 0.6], [1, 0.86, 0.08]]) {
        const X = x + c * k * f, Z = z + s * k * f, Y = y + l * e, A = g.v(p, X - s * t * q, Y, Z + c * t * q, c * 0.4, 0.8, s * 0.4, 0.45 + 0.55 * e, 0, 0, tone), B = g.v(p, X + s * t * q, Y, Z - c * t * q, c * 0.4, 0.8, s * 0.4, 0.45 + 0.55 * e, 0, 0, tone)
        if (L0 >= 0) { g.tri(L0, R0, B); g.tri(L0, B, A) }
        L0 = A; R0 = B
      }
    }
  }
  /** Low leaves over an area: ground cover, ivy. `at` returns a place and the direction the surface faces. */
  cover(n: number, at: () => [Vec3, Vec3] | null, size: number, colours: number[], mat: number = MAT.FOLIAGE) {
    const k = this.many(n), s = size * (this.fine < 1 ? Math.min(1.6, 1 / Math.sqrt(this.fine)) : 1)
    for (let i = 0; i < k; i++) { const q = at(); if (!q) continue; const [p, d] = q; this.rnd(); leaf(this.g, this.r, mat === MAT.FOLIAGE ? leafy(pick(this.r, colours), FLAG.THIN) : paint(mat, pick(this.r, colours), FLAG.THIN), p[0] + d[0] * 0.02, p[1] + d[1] * 0.02, p[2] + d[2] * 0.02, d[0], d[1], d[2], s * span(this.r, 0.7, 1.3), 0.75 + 0.25 * this.r()) }
  }
  /** Leaves that fell. */
  litter(n: number, at: () => Vec3, size = 0.06, colours = [0xa87850, 0x8c5c3c, 0xb08c5c, 0x74503a, 0xc09c6c]) {
    const g = this.g, r = this.r
    for (let i = 0; i < this.many(n); i++) {
      const [x, y, z] = at(), a = r() * 6.28, s = size * span(r, 0.6, 1.3) * (this.fine < 1 ? 1.3 : 1), c = Math.cos(a) * s, q = Math.sin(a) * s, p = paint(MAT.FABRIC, pick(r, colours), FLAG.THIN), h = () => y + 0.004 + s * 0.4 * r()
      this.rnd(); g.quad(p, x - c, h(), z - q, x + q * 0.5, h(), z - c * 0.5, x + c, h(), z + q, x - q * 0.5, h(), z + c * 0.5)
    }
  }
  /** Driftwood stump: roots, a twisted trunk and splinters. */
  stump(x: number, y: number, z: number, h: number, w = 0.3, colour = 0xb4a898) {
    const g = this.g, r = this.r, p = paint(MAT.WOOD, colour)
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + r(), c = Math.cos(a), s = Math.sin(a), q = this.vary(p, 0.6, 1); g.tube(q, [x + c * w, y - 0.03, z + s * w], [x + c * w * 0.35, y + h * 0.3, z + s * w * 0.35], w * 0.22, w * 0.34, 6, false, 0.6); g.tube(q, [x + c * w * 0.35, y + h * 0.28, z + s * w * 0.35], [x + c * w * span(r, 0.1, 0.9), y + h * span(r, 0.6, 1), z + s * w * span(r, 0.1, 0.9)], w * 0.3, w * 0.05, 5, false) }
  }
  /** Tree of a kind the woods are made of, but with its own shape. */
  tree(kind: Partial<(typeof KINDS)[string]>, base: string, seed: number, x: number, y: number, z: number, scale = 1, detail = 0) {
    const k = { ...KINDS[base], ...kind }
    if (this.fine < 1) { k.leaves = Math.round(k.leaves * this.fine); k.leaf *= Math.min(1.5, 1 / Math.sqrt(this.fine)) }
    this.rnd(); this.g.stamp(tree(k, seed, detail), x, y, z, this.r() * 6.28, scale)
  }
}
