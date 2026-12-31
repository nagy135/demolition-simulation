import type { Vec3 } from '../contracts'
import { rng } from '../math'
import { F, FLAG, Geo, MAT, noise, paint, pick, shade, span, type Collider, type Paint, type Rand } from './geo'
import { building, hall, style } from './buildings'
import { container, truck, DARK, PANE } from './cars'
import { parkedCar } from './city'
import { ASPHALT, LAWN, SOIL, countryside, patch, relief, road, scatterTrees, siteGround, streetDetail, underlay } from './ground'
import { excavator } from './machines'
import { Forest, tuft } from './nature'
import { CONC, GALV, TIMBER, cone, hose, jersey, lampPost, pallet, rubbleHeap, sign, siteCabin, siteFence, skip, toilet } from './street'
import { wire } from './suburb'

const GRAVEL = paint(MAT.CONCRETE, 0xcdc5b6, FLAG.BROKEN)
const YARD = paint(MAT.CONCRETE, 0xd2ccc0)

/** Upright steel tank or silo with hoops, ladder and rail. */
export function tank(g: Geo, r: Rand, x: number, z: number, R: number, h: number, o: { roof?: 'dome' | 'cone' | 'flat'; legs?: number; colour?: number; fine?: boolean; mat?: number } = {}) {
  const p = paint(o.mat ?? MAT.METAL, o.colour ?? pick(r, [0xd9d9d3, 0xc6c9c9, 0xe4e2d8, 0xb9beb9])), fine = o.fine !== false, n = fine ? 36 : 18, y0 = o.legs ?? 0
  g.rnd = Math.floor(r() * 256)
  g.at(x, 0, z, r() * 6.28, () => {
    const rings = Math.max(2, Math.round(h / 2.4)), seed = Math.floor(r() * 1e4)
    // shell in courses, each with its own shade and streaks
    const P: Vec3[] = []
    for (let j = 0; j <= rings; j++) for (let i = 0; i <= n; i++) { const a = ((i % n) / n) * 6.28319; P.push([Math.cos(a) * R, y0 + (h * j) / rings, -Math.sin(a) * R]) }
    g.sheet(n + 1, rings + 1, P, () => p, (_, j) => (j === 0 && !y0 ? 0.55 : 1), (i, j) => 0.9 + 0.1 * noise((i % n) * 1.3, 2, seed) + 0.06 * noise((i % n) * 0.5, j * 0.7, seed + 1))
    if (fine) for (let j = 1; j < rings; j++) g.lathe(shade(p, 0.86), 0, 0, [[R, y0 + (h * j) / rings - 0.03], [R + 0.025, y0 + (h * j) / rings - 0.03], [R + 0.025, y0 + (h * j) / rings + 0.03], [R, y0 + (h * j) / rings + 0.03]], n)
    const t = y0 + h
    if (o.roof === 'dome') g.lathe(p, 0, 0, [[R, t], [R * 0.92, t + R * 0.12], [R * 0.7, t + R * 0.24], [R * 0.4, t + R * 0.32], [0, t + R * 0.35]], n)
    else if (o.roof === 'cone') g.lathe(p, 0, 0, [[R + 0.08, t], [R * 0.12, t + R * 0.42], [R * 0.12, t + R * 0.5], [0, t + R * 0.5]], n)
    else g.lathe(shade(p, 0.9), 0, 0, [[R + 0.05, t], [R + 0.05, t + 0.12], [0, t + 0.2]], n)
    if (y0) { // hopper and legs
      g.lathe(p, 0, 0, [[0.25, y0 - R * 1.05], [R, y0]], n, 0.8); g.tube(DARK, [0, y0 - R * 1.05 - 0.5, 0], [0, y0 - R * 1.05, 0], 0.22, 0.25, 12)
      const m = 6
      for (let i = 0; i < m; i++) { const a = (i / m) * 6.283, b = ((i + 1) / m) * 6.283, A: Vec3 = [Math.cos(a) * R * 0.98, 0, Math.sin(a) * R * 0.98], B: Vec3 = [Math.cos(b) * R * 0.98, y0, Math.sin(b) * R * 0.98]; g.tube(shade(p, 0.75), A, [A[0], y0 + 0.4, A[2]], 0.12, 0.12, 8, false, 0.6); if (fine) g.tube(shade(p, 0.75), A, B, 0.04, 0.04, 5, false) }
    } else g.lathe(CONC, 0, 0, [[R + 0.35, 0], [R + 0.35, 0.22], [R - 0.02, 0.24]], n, 0.5)
    if (!fine) return
    // ladder with cage, rail on top
    const X = R + 0.16
    for (const s of [-0.22, 0.22]) g.tube(GALV, [X, 0.3, s], [X, t + 1, s], 0.022, 0.022, 5, false)
    for (let y = 0.5; y < t; y += 0.32) g.tube(GALV, [X, y, -0.22], [X, y, 0.22], 0.012, 0.012, 4, false)
    for (let y = 2.6; y < t + 0.9; y += 1.2) g.pipe(GALV, [[X, y, -0.24], [X + 0.45, y, -0.3], [X + 0.68, y, 0], [X + 0.45, y, 0.3], [X, y, 0.24]], 0.014, 4)
    for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283, b = ((i + 1) / 24) * 6.283, q = R - 0.1; g.tube(GALV, [Math.cos(a) * q, t, Math.sin(a) * q], [Math.cos(a) * q, t + 1.05, Math.sin(a) * q], 0.018, 0.018, 4, false); for (const y of [0.55, 1.05]) g.tube(GALV, [Math.cos(a) * q, t + y, Math.sin(a) * q], [Math.cos(b) * q, t + y, Math.sin(b) * q], 0.018, 0.018, 4, false) }
  })
  if (Math.hypot(x, z) < 160) { const k = R * 0.886; g.colliders.push({ c: g.world(x, (y0 + h) / 2, z), h: [k, (y0 + h) / 2, k], yaw: g.yaw }) }
}

/** Trussed steel bridge from a to b: conveyor gallery or pipe bridge. */
export function gallery(g: Geo, r: Rand, a: Vec3, b: Vec3, o: { w?: number; h?: number; clad?: number | null; legs?: number[]; fine?: boolean } = {}) {
  const w = o.w ?? 2.2, h = o.h ?? 2.3, L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), yaw = Math.atan2(-(b[2] - a[2]), b[0] - a[0]), pitch = Math.asin((b[1] - a[1]) / L)
  const st = paint(MAT.METAL, 0x8b8f8c), n = Math.max(2, Math.round(L / 2.4)), u = L / n
  g.rnd = Math.floor(r() * 256)
  g.at(a[0], a[1], a[2], yaw, () => {
    for (const z of [-w / 2, w / 2]) {
      for (const y of [0, h]) g.box(st, 0, y - 0.08, z - 0.07, L, y + 0.08, z + 0.07)
      for (let i = 0; i <= n; i++) { g.box(st, i * u - 0.05, 0.08, z - 0.05, i * u + 0.05, h - 0.08, z + 0.05, F.SIDES); if (i < n && o.fine !== false) g.tube(st, [i * u, i % 2 ? h : 0, z], [(i + 1) * u, i % 2 ? 0 : h, z], 0.045, 0.045, 5, false) }
    }
    for (let i = 0; i <= n; i++) for (const y of [0, h]) g.box(st, i * u - 0.05, y - 0.05, -w / 2 + 0.07, i * u + 0.05, y + 0.05, w / 2 - 0.07)
    g.box(shade(GALV, 0.8), 0, 0.08, -w / 2 + 0.1, L, 0.12, w / 2 - 0.1)
    if (o.clad != null) {
      const c = paint(MAT.METAL, o.clad)
      g.box(c, 0, 0.35, -w / 2 - 0.1, L, h + 0.12, w / 2 + 0.1, F.PZ | F.NZ | F.PX | F.NX)
      for (const s of [1, -1]) g.quad(shade(c, 0.9), s > 0 ? 0 : L, h + 0.12, s * (w / 2 + 0.2), s > 0 ? L : 0, h + 0.12, s * (w / 2 + 0.2), s > 0 ? L : 0, h + 0.6, 0, s > 0 ? 0 : L, h + 0.6, 0)
      if (o.fine !== false) for (let i = 0; i < n; i += 2) for (const s of [1, -1]) g.box(PANE, i * u + 0.5, 1.2, s > 0 ? w / 2 + 0.1 : -w / 2 - 0.13, i * u + 1.6, 1.8, s > 0 ? w / 2 + 0.13 : -w / 2 - 0.1)
    } else {
      const m = 3
      for (let i = 0; i < m; i++) g.tube(paint(MAT.METAL, pick(r, [0xc3c6c4, 0x9aa09c, 0xb7a878, 0x7f98a0])), [0, 0.35 + (i % 2) * 0.1, -w / 2 + 0.5 + i * (w - 1) / 2], [L, 0.35 + (i % 2) * 0.1, -w / 2 + 0.5 + i * (w - 1) / 2], 0.13 + 0.06 * i, 0.13 + 0.06 * i, 10)
    }
  }, 1, pitch)
  for (const t of o.legs ?? []) {
    const X = a[0] + (b[0] - a[0]) * t, Y = a[1] + (b[1] - a[1]) * t, Z = a[2] + (b[2] - a[2]) * t
    g.at(X, 0, Z, yaw, () => {
      for (const s of [-1, 1]) g.tube(st, [0, 0, s * (w / 2 + Y * 0.06)], [0, Y - 0.05, s * w / 2], 0.13, 0.11, 8, false, 0.6)
      for (let y = 2.5; y < Y - 1; y += 3) g.tube(st, [0, y, -(w / 2 + (Y - y) * 0.06)], [0, y, w / 2 + (Y - y) * 0.06], 0.05, 0.05, 6, false)
      for (const s of [-1, 1]) g.box(CONC, -0.5, 0, s * (w / 2 + Y * 0.06) - 0.5, 0.5, 0.3, s * (w / 2 + Y * 0.06) + 0.5, F.NOBOTTOM, 0.6)
    })
  }
}

export function stockpile(g: Geo, r: Rand, x: number, z: number, rx: number, rz: number, h: number, p: Paint, fine = true) {
  const n = fine ? 41 : 17, m = fine ? 15 : 6, seed = Math.floor(r() * 1e4), P: Vec3[] = []
  g.rnd = Math.floor(r() * 256)
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const a = ((i % (n - 1)) / (n - 1)) * 6.28319, f = 1 - j / (m - 1), q = f * (1 + 0.12 * noise(Math.cos(a) * 1.6, Math.sin(a) * 1.6, seed))
    const X = x + Math.cos(a) * rx * q, Z = z - Math.sin(a) * rz * q
    P.push([X, j ? h * Math.min(1, (1 - f) * 1.08) * (1 + 0.1 * noise(X / 3, Z / 3, seed)) - 0.02 : -0.02, Z])
  }
  g.sheet(n, m, P, () => p, (_, j) => (j ? 1 : 0.6), (i, j) => 0.92 + 0.12 * noise((i % (n - 1)) * 0.7, j * 0.8, seed + 3))
}

function rails(g: Geo, r: Rand, x0: number, x1: number, z: number, fine: (x: number) => boolean) {
  const steel = paint(MAT.STEEL, 0xa89a8c), ballast = paint(MAT.CONCRETE, 0xa49a8e, FLAG.BROKEN), sl = paint(MAT.CONCRETE, 0xcac4b8)
  const L = x1 - x0, m = Math.round(L / 6)
  for (let i = 0; i < m; i++) { // ballast bed with sloping shoulders
    const a = x0 + (L * i) / m, b = x0 + (L * (i + 1)) / m, t = shade(ballast, span(r, 0.88, 1.02))
    g.quad(t, a, 0.13, z + 1.5, b, 0.13, z + 1.5, b, 0.13, z - 1.5, a, 0.13, z - 1.5)
    g.quad(t, a, -0.02, z + 2.05, b, -0.02, z + 2.05, b, 0.13, z + 1.5, a, 0.13, z + 1.5, 0.7); g.quad(t, b, -0.02, z - 2.05, a, -0.02, z - 2.05, a, 0.13, z - 1.5, b, 0.13, z - 1.5, 0.7)
  }
  for (let x = x0; x < x1; x += 0.62) if (fine(x)) { g.rnd = Math.floor(r() * 256); g.box(shade(sl, span(r, 0.8, 1)), x, 0.12, z - 1.25, x + 0.25, 0.165, z + 1.25, F.NOBOTTOM, 0.7) }
  for (const s of [-0.75, 0.75]) { g.box(steel, x0, 0.165, z + s - 0.07, x1, 0.18, z + s + 0.07, F.NOBOTTOM); g.box(steel, x0, 0.18, z + s - 0.012, x1, 0.29, z + s + 0.012, F.PZ | F.NZ, 0.6); g.box(steel, x0, 0.29, z + s - 0.036, x1, 0.325, z + s + 0.036, F.ALL, 1, paint(MAT.STEEL, 0xe6e2dc)) }
}

function wagon(g: Geo, r: Rand, x: number, z: number) {
  const p = paint(MAT.METAL, pick(r, [0x6d4a3c, 0x7a5546, 0x55605f, 0x8a6a52])), W = 1.4, L = 6
  g.rnd = Math.floor(r() * 256)
  g.at(x, 0.325, z, 0, () => {
    g.box(DARK, -L, 0.85, -0.6, L, 1.1, 0.6, F.ALL, 0.5)
    for (const s of [1, -1]) {
      const o: Vec3[] = [[-L + 1.4, 1.1, s * W], [L - 1.4, 1.1, s * W], [L - 0.2, 2.1, s * W], [L - 0.2, 3.3, s * W], [-L + 0.2, 3.3, s * W], [-L + 0.2, 2.1, s * W]]
      g.poly(p, s > 0 ? o : o.reverse())
      for (let i = -4; i <= 4; i++) g.box(shade(p, 0.85), i * 1.15 - 0.05, 1.15, s > 0 ? W : -W - 0.09, i * 1.15 + 0.05, 3.3, s > 0 ? W + 0.09 : -W, F.SIDES)
      g.quad(p, s * (L - 1.4), 1.1, s * W, s * (L - 1.4), 1.1, -s * W, s * (L - 0.2), 2.1, -s * W, s * (L - 0.2), 2.1, s * W); g.quad(p, s * (L - 0.2), 2.1, s * W, s * (L - 0.2), 2.1, -s * W, s * (L - 0.2), 3.3, -s * W, s * (L - 0.2), 3.3, s * W)
      for (const a of [-4.4, -2.7, 2.7, 4.4]) g.tube(paint(MAT.STEEL, 0x7d756c), [a, 0.46, s * 0.68], [a, 0.46, s * 0.82], 0.46, 0.46, 16)
      for (const a of [-3.55, 3.55]) g.box(DARK, a - 1.3, 0.4, s * 0.95 - 0.06, a + 1.3, 0.7, s * 0.95 + 0.06)
      for (const q of [-0.85, 0.85]) g.tube(DARK, [s * L, 0.98, q], [s * (L + 0.55), 0.98, q], 0.12, 0.2, 10)
    }
    stockpile(g, r, 0, 0, L - 0.4, W - 0.1, 0.5, paint(MAT.CONCRETE, 0x9a948c, FLAG.BROKEN), false)
    g.box(paint(MAT.CONCRETE, 0x9a948c, FLAG.BROKEN), -L + 0.25, 2.9, -W + 0.02, L - 0.25, 3.05, W - 0.02, F.PY)
  })
}

/** Slotted tower with stairs and pipes: process plant seen from the yard. */
function plant(g: Geo, r: Rand, x: number, z: number, w: number, d: number, floors: number, fine: boolean) {
  const st = paint(MAT.METAL, 0x9aa09d), fl = shade(GALV, 0.75), H = 4
  g.at(x, 0, z, 0, () => {
    for (let k = 0; k <= floors; k++) {
      const y = k * H
      if (k) { g.box(fl, -w / 2, y - 0.06, -d / 2, w / 2, y, d / 2); for (const s of [-1, 1]) { g.box(st, -w / 2, y - 0.36, s * d / 2 - 0.08, w / 2, y - 0.06, s * d / 2 + 0.08); g.box(st, s * w / 2 - 0.08, y - 0.36, -d / 2, s * w / 2 + 0.08, y - 0.06, d / 2) } }
      if (k && fine) for (const [a, b] of [[[-w / 2, d / 2], [w / 2, d / 2]], [[w / 2, d / 2], [w / 2, -d / 2]], [[w / 2, -d / 2], [-w / 2, -d / 2]], [[-w / 2, -d / 2], [-w / 2, d / 2]]]) for (const h of [0.55, 1.1]) g.tube(paint(MAT.METAL, 0xd7b52e), [a[0], y + h, a[1]], [b[0], y + h, b[1]], 0.025, 0.025, 5, false)
      if (k === floors) break
      for (const X of [-w / 2, 0, w / 2]) for (const Z of [-d / 2, d / 2]) g.box(st, X - 0.13, y, Z - 0.13, X + 0.13, y + H - 0.06, Z + 0.13, F.SIDES, k ? 1 : 0.6)
      g.tube(st, [-w / 2, y, d / 2], [0, y + H, d / 2], 0.06, 0.06, 6, false); g.tube(st, [w / 2, y, -d / 2], [w / 2, y + H, d / 2], 0.06, 0.06, 6, false)
      const n = 2 + Math.floor(r() * 2)
      for (let i = 0; i < n; i++) { const R = span(r, 0.5, 1.1), a = -w / 2 + 1.4 + ((w - 2.8) * i) / Math.max(1, n - 1), c = paint(MAT.METAL, pick(r, [0xd3d5d2, 0xb6bcb8, 0xc9b98a, 0x86a0a8])); if (r() < 0.6) g.lathe(c, a, span(r, -d / 4, d / 4), [[0.2, y + 0.3], [R, y + 0.8], [R, y + 2.7], [0.3, y + 3.1], [0, y + 3.1]], fine ? 18 : 10); else g.tube(c, [a - 1, y + 1.1, 0], [a + 1, y + 1.1, 0], R * 0.8, R * 0.8, fine ? 18 : 10) }
      if (fine) for (let i = 0; i < 4; i++) { const X = span(r, -w / 2, w / 2), Z = pick(r, [-1, 1]) * (d / 2 - 0.4); g.pipe(paint(MAT.METAL, pick(r, [0xc3c6c4, 0xa4aaa6, 0xb99a50])), [[X, y + 0.4, Z], [X, y + 3.2, Z], [span(r, -w / 2, w / 2), y + 3.2, Z]], span(r, 0.05, 0.13), 7) }
    }
    if (Math.hypot(x, z) < 160) g.solid(-w / 2, 0, -d / 2, w / 2, floors * H, d / 2)
  })
}

function stack(g: Geo, x: number, z: number, h: number, R: number) {
  const red = paint(MAT.PLASTER, 0xb0402f), white = paint(MAT.PLASTER, 0xe4e0d6), c = paint(MAT.CONCRETE, 0xd9d3c7), at = (y: number) => R * (1 - 0.42 * (y / h))
  g.tube(c, [x, 0, z], [x, h * 0.62, z], at(0), at(h * 0.62), 24, false, 0.6)
  for (let i = 0; i < 6; i++) { const a = h * (0.62 + (0.38 * i) / 6), b = h * (0.62 + (0.38 * (i + 1)) / 6); g.tube(i % 2 ? white : red, [x, a, z], [x, b, z], at(a), at(b), 24, i === 5) }
  for (const f of [0.6, 0.97]) g.lathe(GALV, x, z, [[at(h * f), h * f - 0.1], [at(h * f) + 0.9, h * f], [at(h * f) + 0.9, h * f + 1], [at(h * f) + 0.86, h * f + 1]], 20)
}

export function industry(opts: { clear: { x: number; z: number }; seed?: number }): { mesh: ReturnType<Geo['finish']>; colliders: Collider[] } {
  const seed = opts.seed ?? 23, r = rng(seed), g = new Geo(1 << 21), forest = new Forest(rng(seed + 1))
  const cx = opts.clear.x, cz = opts.clear.z, E = 340, H = relief(E, 110, seed)
  // the tower falls to +x: this box stays empty or low
  const lane = { x0: -cx, x1: Math.max(cx, 108), z: Math.max(cz, 20) }
  const inLane = (x: number, z: number, m = 0) => x > lane.x0 - m && x < lane.x1 + m && Math.abs(z) < lane.z + m

  // ---- ground: yard slabs around the site, gravel further out, an access road in front (+z), a railway behind (-z)
  const zr = lane.z + 44, RW = 8, zt = -(lane.z + 52)
  siteGround(g, r, cx, cz)
  const yard = (x0: number, z0: number, x1: number, z1: number) => {
    // concrete bays with open joints
    const n = Math.max(1, Math.round((x1 - x0) / 6)), m = Math.max(1, Math.round((z1 - z0) / 6)), u = (x1 - x0) / n, v = (z1 - z0) / m
    patch(g, SOIL, x0, z0, x1, z1, -0.03, 60, 3, 0.05)
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      g.rnd = Math.floor(r() * 256)
      if (r() < 0.035) { patch(g, GRAVEL, x0 + i * u, z0 + j * v, x0 + (i + 1) * u, z0 + (j + 1) * v, 0, 2, 4, 0.2); continue }
      patch(g, shade(YARD, span(r, 0.86, 1.03)), x0 + i * u + 0.012, z0 + j * v + 0.012, x0 + (i + 1) * u - 0.012, z0 + (j + 1) * v - 0.012, 0, 3, 4, 0.17)
    }
  }
  yard(cx, -lane.z, lane.x1 + 14, lane.z); yard(-cx - 32, -lane.z, -cx, lane.z)
  if (lane.z > cz) { yard(-cx, cz, cx, lane.z); yard(-cx, -lane.z, cx, -cz) }
  const X0 = -cx - 32, X1 = lane.x1 + 14
  patch(g, GRAVEL, X0, lane.z, X1, zr - RW / 2 - 9, 0, 2.6, 6, 0.24); patch(g, GRAVEL, X0, zt + 4, X1, -lane.z, 0, 3.4, 6, 0.24)
  patch(g, GRAVEL, -E, zt + 4, X0, zr - RW / 2 - 9, 0, 9, 6, 0.24); patch(g, GRAVEL, X1, zt + 4, E, zr - RW / 2 - 9, 0, 9, 6, 0.24)
  patch(g, LAWN, -E, zr - RW / 2 - 9, E, zr - RW / 2, 0, 3, 7, 0.25); patch(g, ASPHALT, -E, zr - RW / 2, E, zr + RW / 2, 0.004, 3, 2, 0.17); patch(g, LAWN, -E, zr + RW / 2, E, E, 0, 11, 7, 0.24)
  underlay(g, GRAVEL, E, cx, cz)
  patch(g, ASPHALT, -E, zt - 52, E, zt - 45, 0.024, 8, 5, 0.18)
  patch(g, GRAVEL, -E, zt - 16, E, zt + 4, 0, 9, 8, 0.2); patch(g, LAWN, -E, -E, E, zt - 16, 0, 14, 7, 0.24)
  g.at(-E, 0.004, zr, 0, () => streetDetail(g, r, 2 * E, RW, 1)); g.at(-60, 0.004, zr, 0, () => streetDetail(g, r, 170, RW, 0, { centre: false }))
  for (let x = -200; x <= 220; x += 38) { lampPost(g, x, zr + RW / 2 + 0.7, Math.PI / 2, 8.5, 0); }
  // wheel tracks, wet patches and spills on the gravel
  let height = 0.007
  const mark = (pts: [number, number][], w: number, tone: number) => {
    const y = height += 0.0003 // where two cross, the later one is on top
    for (const s of [-0.95, 0.95]) for (let i = 0; i + 1 < pts.length; i++) {
      const p = shade(GRAVEL, 1 + (tone - 1) * Math.min(1, (i + 0.6) / 4, (pts.length - 1.4 - i) / 4)) // fades at both ends
      const [a, b] = [pts[i], pts[i + 1]], c = pts[Math.min(pts.length - 1, i + 2)], o = pts[Math.max(0, i - 1)]
      const n1 = Math.hypot(b[0] - o[0], b[1] - o[1]) || 1, n2 = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, u: [number, number] = [-(b[1] - o[1]) / n1, (b[0] - o[0]) / n1], v: [number, number] = [-(c[1] - a[1]) / n2, (c[0] - a[0]) / n2]
      const q = (P: [number, number], n: [number, number], e: number): Vec3 => [P[0] + n[0] * (s + e), y, P[1] + n[1] * (s + e)]
      g.poly(p, [q(a, u, w), q(b, v, w), q(b, v, -w), q(a, u, -w)])
    }
  }
  const curve = (a: [number, number], b: [number, number], bow: number, n = 26) => Array.from({ length: n + 1 }, (_, i): [number, number] => { const t = i / n, k = Math.sin(t * Math.PI) * bow + 0.25 * Math.sin(t * 9 + a[0]); return [a[0] + (b[0] - a[0]) * t + k * 0.3, a[1] + (b[1] - a[1]) * t + k] })
  for (let i = 0; i < 9; i++) mark(curve([span(r, 18, 30), lane.z + 6 + r() * 6], [pick(r, [X0 + 6, X1 - 8]) + span(r, -4, 4), lane.z + span(r, 5, 25)], span(r, -7, 7)), span(r, 0.16, 0.24), span(r, 0.76, 0.9))
  for (let i = 0; i < 6; i++) mark(curve([X0 - 60, span(r, -12, 12)], [X0 - 4, span(r, -14, 14)], span(r, -6, 6)), 0.2, 0.84)
  for (let i = 0; i < 5; i++) mark(curve([X0 - 30, zt + span(r, 7, 14)], [X1, zt + span(r, 7, 14)], span(r, -2, 2), 40), 0.2, 0.84)
  for (let i = 0; i < 26; i++) {
    const x = span(r, X0 - 60, X1), z = r() < 0.7 ? span(r, lane.z + 5, zr - RW / 2 - 12) : span(r, zt + 7, -lane.z - 6), R = span(r, 0.3, 1.5), sd = i * 7
    if (x > 17 && x < 31 && z > 0) continue
    g.poly(shade(paint(MAT.ASPHALT, 0xffffff), span(r, 0.75, 1)), Array.from({ length: 24 }, (_, k): Vec3 => { const a = (-k / 24) * 6.2832, q = R * (1 + 0.45 * noise(Math.cos(a) * 1.5, Math.sin(a) * 1.5, sd)); return [x + Math.cos(a) * q * 1.4, 0.014 + i * 0.0003, z + Math.sin(a) * q] }))
  }
  // drive from the road to the yard
  patch(g, ASPHALT, 20, lane.z - 0, 28, zr - RW / 2, 0.012, 2.5, 3, 0.16)

  // ---- railway
  for (const z of [zt, zt - 5]) rails(g, r, -E, E, z, x => Math.abs(x) < 170)
  for (let i = 0; i < 9; i++) wagon(g, r, -70 + i * 13.3, zt)
  for (let i = 0; i < 4; i++) wagon(g, r, 85 + i * 13.3, zt - 5)

  // ---- plant behind the lane and left of it
  const zb = -lane.z - 14
  g.at(-cx - 26 - 22, 0, zb + 0, 0, () => hall(g, r, 40, 24, 9, 0x9fb0ae, 0, { doors: 3 }))
  const silos = -lane.z - 13
  for (let i = 0; i < 5; i++) tank(g, r, -4 + i * 8.4, silos - 5, 3.7, 22, { roof: 'flat', colour: 0xe2dccf, mat: MAT.CONCRETE })
  g.box(paint(MAT.CONCRETE, 0xd6d0c4), -8, 22.2, silos - 8.6, 34, 26.5, silos - 1.4, F.ALL); for (let i = 0; i < 9; i++) for (const s of [1, 0]) g.box(PANE, -6.4 + i * 4.5, 23.6, s ? silos - 1.4 : silos - 8.63, -4 + i * 4.5, 25, s ? silos - 1.37 : silos - 8.6)
  gallery(g, r, [38, 23.4, silos - 5], [84, 8, silos - 9], { clad: 0xb7bdb6, legs: [0.3, 0.62] })
  plant(g, r, 92, silos - 9, 14, 9, 4, true)
  for (const [x, R, h] of [[110, 5, 11], [122.5, 5, 11], [134, 3.6, 14]]) tank(g, r, x, silos - 8, R, h, { roof: 'dome' })
  g.at(60, 0, zt - 34, 0, () => hall(g, r, 70, 26, 11, 0xb8b2a2, 1, { doors: 4 })); g.at(-48, 0, zt - 32, 0, () => hall(g, r, 56, 24, 9, 0x8c9aa0, 1, { doors: 3 }))
  stack(g, 30, zt - 40, 72, 3.2)
  for (let i = 0; i < 4; i++) tank(g, r, -cx - 60 - i * 9.5, -8, 3.4, 12, { roof: 'cone', legs: 5, fine: i < 3 })
  gallery(g, r, [-cx - 58, 6.2, 6], [-cx - 58, 6.2, zb + 14], { w: 1.8, h: 1.4, clad: null, legs: [0.05, 0.5, 0.95] })
  gallery(g, r, [-cx - 90, 6.17, 6], [-cx - 34, 6.17, 6], { w: 1.8, h: 1.4, clad: null, legs: [0.1, 0.42, 0.74] })
  // stockpiles right of the lane's end and in front
  stockpile(g, r, 148, -18, 17, 14, 9, paint(MAT.PLASTER, 0xb5a888)); stockpile(g, r, 152, 16, 14, 13, 7.5, paint(MAT.DIRT, 0xb8c8e0)); stockpile(g, r, 186, -2, 18, 15, 10, paint(MAT.DIRT, 0xb8a58c), false)
  gallery(g, r, [120, 1.2, 34], [150, 11, 17], { w: 1.2, h: 0.9, clad: null, legs: [0.55, 0.9] })
  // containers in crooked stacks
  for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) for (let y = 0; y < 3; y++) if (y === 0 || r() < 0.72 - y * 0.18) { const x = X0 - 14 - k * 12.9, z = lane.z + 4 + i * 2.75; container(g, r, x + span(r, -0.08, 0.08), y * 2.6, z + span(r, -0.06, 0.06), span(r, -0.008, 0.008), k === 1 && i % 2 ? 6.06 : 12.19, undefined, k === 0 || i === 3 || y === 2); if (y === 0) g.solid(x - 6, 0, z - 1.2, x + 6, 5, z + 1.2) }
  // offices and gate house by the road, low halls across it
  const st = style(r, { kind: 'ribbon', wall: paint(MAT.BRICKWORK, 0xf0dccb), ground: 'flat', groundH: 3.3, storey: 3.2, bands: false })
  g.at(X0 - 30, 0, zr - 23.2, 0, () => building(g, r, { w: 34, d: 12, storeys: 3, st, lod: 1 }))
  g.at(33, 0, zr - 9.5, 0, () => { g.box(paint(MAT.PLASTER, 0xe0dbcf), -2.2, 0, -1.6, 2.2, 2.9, 1.6, F.SIDES, 0.6); g.box(GALV, -2.6, 2.9, -2, 2.6, 3.05, 2); g.box(PANE, -1.8, 1, 1.6, 1.8, 2.3, 1.62); g.box(PANE, -2.22, 1, -1.2, -2.2, 2.3, 1.2); g.solid(-2.2, 0, -1.6, 2.2, 3, 1.6) })
  for (const [x, w, d, h, c, l] of [[-120, 60, 30, 8, 0xc9c4b4, 1], [-40, 48, 28, 7, 0xa7b3b6, 1], [140, 64, 32, 9, 0xb9ada0, 1], [230, 60, 34, 10, 0x8fa0a6, 2], [-215, 62, 30, 8, 0xb4b8b0, 2]] as number[][]) {
    g.at(x, 0, zr + 48 + d / 2, Math.PI, () => hall(g, r, w, d, h, c, l, { doors: 3 }))
    patch(g, ASPHALT, x - w / 2 - 6, zr + 24, x + w / 2 + 14, zr + 50 + d, 0.018, 7, 5, 0.18); patch(g, ASPHALT, x + w / 2 - 4, zr + RW / 2, x + w / 2 + 4, zr + 24, 0.02, 4, 6, 0.18)
    for (let i = 0; i < 4; i++) if (r() < 0.7) g.at(x - w / 3 + i * 9, 0.02, zr + 36 + span(r, -3, 3), Math.PI / 2 + span(r, -0.1, 0.1), () => (r() < 0.5 ? truck(g, r, pick(r, ['box', 'container', 'tank'] as const)) : container(g, r, 0, 0, 0)))
    for (let i = 0; i < 7; i++) parkedCar(g, r, x + w / 2 + 10.5, zr + 30 + i * 2.7, r() < 0.5 ? 0 : Math.PI, 0.02)
  }
  for (let i = 0; i < 9; i++) { const a = -260 + i * 66 + span(r, -8, 8); const z = zt - 78 - span(r, 0, 40); patch(g, ASPHALT, a - 31, z - 22, a + 31, z + 24, 0.018, 9, 5, 0.18); g.at(a, 0, z, span(r, -0.1, 0.1), () => hall(g, r, span(r, 30, 56), span(r, 18, 30), span(r, 7, 13), pick(r, [0xaab4b2, 0xbcb5a6, 0x93a2a8, 0xc6c2b6]), 2, { doors: 2 })) }
  for (const [x, z] of [[-190, -70], [-230, 20], [230, -60], [260, 40], [-280, -20], [285, -20]]) g.at(x, 0, z, span(r, -0.1, 0.1), () => hall(g, r, span(r, 34, 50), span(r, 22, 34), span(r, 8, 14), pick(r, [0xb2b8b4, 0xc2bba8, 0x9aa6a8]), 2, { doors: 2 }))
  for (let i = 0; i < 6; i++) tank(g, r, -160 - (i % 3) * 15, -20 + (i > 2 ? 16 : 0), 6.4, 9, { roof: 'cone', fine: false })
  stack(g, -240, -95, 48, 1.8)

  // stores in the open: pipes, coils, drums, sleepers, pallets
  for (let k = 0; k < 3; k++) for (let y = 0; y < 3; y++) for (let i = 0; i < 6 - y; i++) { const R = 0.32, z = lane.z + 9 + k * 5 + (i + y * 0.5) * R * 2.02, x = 82 + k * 1.5, Y = R + y * R * 1.75; g.rnd = Math.floor(r() * 256); g.tube(k === 1 ? paint(MAT.STEEL, 0xffffff) : paint(MAT.CONCRETE, 0xd9d3c8), [x - 3, Y, z], [x + 3, Y, z], R, R, 14, false); g.tube(DARK, [x - 2.98, Y, z], [x + 2.98, Y, z], R * 0.86, R * 0.86, 14); }
  for (let i = 0; i < 22; i++) { const x = X0 + 12 + (i % 6) * 0.68 + span(r, -0.05, 0.05), z = lane.z + 6 + Math.floor(i / 6) * 0.68; g.rnd = Math.floor(r() * 256); g.lathe(paint(MAT.METAL, pick(r, [0x2f4f74, 0x2f4f74, 0x8b3a28, 0x3c4a44])), x, z, [[0.29, 0], [0.29, 0.29], [0.305, 0.3], [0.29, 0.31], [0.29, 0.58], [0.305, 0.59], [0.29, 0.6], [0.29, 0.88], [0.27, 0.88], [0.27, 0.86], [0, 0.86]], 14, 0.6) }
  for (let i = 0; i < 14; i++) pallet(g, r, -10 + (i % 7) * 1.55, zt + 8.5 + Math.floor(i / 7) * 1.4, span(r, -0.1, 0.1), 0, 2 + Math.floor(r() * 9))
  for (let i = 0; i < 5; i++) { const x = 58 + i * 2.3 + span(r, -0.2, 0.2), z = zt + 9.5 + span(r, -0.6, 0.6); for (const s of [-0.6, 0.6]) g.tube(TIMBER, [x, 0.95, z + s], [x, 0.95, z + s * 1.12], 0.95, 0.95, 22); g.tube(paint(MAT.RUBBER, 0xffffff), [x, 0.95, z - 0.6], [x, 0.95, z + 0.6], 0.72, 0.72, 18, false) }
  rubbleHeap(g, r, 100, lane.z + 13, 4.5, 2, paint(MAT.STEEL, 0xffffff), 0)
  for (let i = 0; i < 90; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * 4.2, y = 2 * (1 - q / 4.6), x = 100 + Math.cos(a) * q, z = lane.z + 13 + Math.sin(a) * q, L = span(r, 0.5, 2.2), t = r() * 6.28, u = span(r, -0.4, 0.4); g.rnd = Math.floor(r() * 256); g.at(x, y, z, t, () => (r() < 0.5 ? g.tube(paint(MAT.STEEL, 0xffffff), [-L / 2, 0, 0], [L / 2, 0, 0], 0.05, 0.05, 6) : g.box(paint(r() < 0.7 ? MAT.STEEL : MAT.METAL, pick(r, [0xffffff, 0xb8c0c4])), -L / 2, -0.02, -0.25, L / 2, 0.02, 0.25)), 1, u, span(r, -0.6, 0.6)) }
  // floodlight masts
  for (const [x, z] of [[X0 + 3, lane.z + 5], [X1 + 6, lane.z + 5], [X0 - 20, -lane.z - 4], [70, zt + 6]]) { g.tube(GALV, [x, 0, z], [x, 18, z], 0.2, 0.1, 10, true, 0.6); g.box(GALV, x - 1.2, 17.8, z - 0.08, x + 1.2, 17.95, z + 0.08); for (let i = 0; i < 4; i++) g.at(x - 0.95 + i * 0.63, 18.2, z, 0, () => { g.box(DARK, -0.25, -0.2, -0.12, 0.25, 0.25, 0.12); g.box(paint(MAT.METAL, 0xeceeec), -0.22, -0.17, 0.12, 0.22, 0.22, 0.128, F.PZ) }, 1, 0, 0.7 * (z > 0 ? -1 : 1)) }

  // ---- vehicles, kerb-side clutter, power line
  g.at(48, 0, lane.z + 9, 0.12, () => { truck(g, r, 'tank'); g.solid(-4.1, 0, -1.25, 4.1, 3.2, 1.25) })
  g.at(-cx - 16, 0, lane.z + 13, -0.4, () => { truck(g, r, 'container', 0x2a4c7c); g.solid(-6.7, 0, -1.25, 6.7, 3.6, 1.25) })
  g.at(66, 0, lane.z + 14, 3.0, () => { truck(g, r, 'tipper', 0xd9a520); g.solid(-4.1, 0, -1.25, 4.1, 2.9, 1.25) })
  for (let i = 0; i < 11; i++) if (r() < 0.75) parkedCar(g, r, X0 - 46 + i * 2.7, zr - 14.5, Math.PI / 2, 0)
  const zl = zr + RW / 2 + 5; let last: Vec3[] | null = null
  for (let x = -E + 10; x < E; x += 48) {
    const p = paint(MAT.CONCRETE, 0xcfc9bd); g.tube(p, [x, 0, zl], [x, 13, zl], 0.24, 0.14, 10, true, 0.6)
    const arms: Vec3[] = []
    for (const [y, a] of [[12.6, 0.2], [11.4, 1.6], [11.4, -1.6]]) { if (a !== 0.2) g.tube(GALV, [x, y, zl], [x, y + 0.15, zl + a], 0.05, 0.04, 6); arms.push([x, y - 0.3, zl + a]); g.tube(paint(MAT.PLASTER, 0x7a4a34), [x, y + 0.1, zl + a], [x, y - 0.3, zl + a], 0.05, 0.05, 7) }
    if (last) arms.forEach((q, i) => wire(g, last![i], q, 1.3, 0.014, 9))
    last = arms
  }

  // ---- the site
  const fz = lane.z + 1.5
  g.at(X0 + 1, 0, fz, 0, () => siteFence(g, r, 20 - X0 - 1, () => (r() < 0.78 ? 0x3f6f5a : null), true)); g.at(28, 0, fz, 0, () => siteFence(g, r, X1 - 34, () => (r() < 0.8 ? 0xd6d5cf : null), true))
  g.at(X0 + 1, 0, -fz, 0, () => siteFence(g, r, X1 - X0 - 7, () => (r() < 0.8 ? 0x3f6f5a : null), false))
  g.at(-cx - 9, 0, 6, 2.7, () => { excavator(g, 0xdc9f1e, 0.4, 'raised'); g.solid(-2.4, 0, -1.6, 2.4, 3.2, 1.6) })
  g.at(-cx - 13, 0, -8, 0.5, () => { excavator(g, 0xd4b13a, -0.5); g.solid(-2.4, 0, -1.6, 2.4, 3.2, 1.6) })
  skip(g, r, -cx - 7, 15, 0.15); skip(g, r, -cx - 14.5, 15.6, 0.1, 0x8d3a26)
  siteCabin(g, r, -cx - 24, 14, Math.PI / 2); siteCabin(g, r, -cx - 26.9, 13.8, Math.PI / 2, 0, 0xc9cfd0); toilet(g, r, -cx - 24, 9, Math.PI / 2)
  for (let i = 0; i < 8; i++) pallet(g, r, -cx - 20 + (i % 4) * 1.7, -14.5 - (i >> 2) * 1.4, span(r, -0.2, 0.2), 0, 1 + Math.floor(r() * 8))
  rubbleHeap(g, r, -cx - 6, -16, 4.6, 1.9, paint(MAT.DIRT, 0xc0b5a4), 130)
  // a low bank of earth across the end of the lane, to stop what rolls
  for (let i = 0; i < 5; i++) rubbleHeap(g, r, lane.x1 + 5 + span(r, -0.6, 0.6), -13.5 + i * 6.6, 4.4, 1.15, paint(MAT.DIRT, 0xb39f86), 24)
  hose(g, r, [[23, lane.z + 6], [19, lane.z - 1], [12, lane.z - 4], [2, lane.z - 6], [-8, lane.z - 5], [-15, lane.z - 9], [-20, 6]]); hose(g, r, [[24, lane.z + 6], [27, lane.z - 2], [33, lane.z - 4], [45, lane.z - 3], [52, lane.z - 6]], 0xd9c9a0)
  for (let i = 0; i < 12; i++) cone(g, r, 17 + (i % 2) * 14, lane.z + 3 + i * 1.6)
  for (let i = 0; i < 7; i++) jersey(g, r, 19.2 + i * 2.05 - (i > 3 ? -2.2 : 2.2), zr - RW / 2 - 1.2, span(r, -0.05, 0.05), i % 2 === 0)
  sign(g, r, 17, zr - RW / 2 - 1.4, 0, 3, 0)

  // weeds along fences, walls and joints
  for (let i = 0; i < 5200; i++) {
    const k = r(), x = span(r, X0 - 10, X1 + 10), z = k < 0.4 ? fz + span(r, -0.35, 0.35) : k < 0.7 ? -fz + span(r, -0.35, 0.35) : zr - RW / 2 - r() * 9
    if (x > 19.5 && x < 28.5 && z > 0) continue
    tuft(g, r, x, z, span(r, 0.1, 0.4) * (k < 0.7 ? 1 : 0.7), 0, pick(r, [0xf0f2d0, 0xfff0c0, 0xd4dfb8, 0xffe8b0]), 5)
  }
  const spots = (n: number, x0: number, x1: number, z0: number, z1: number, kinds: string[], s: number) => { for (let i = 0; i < n; i++) { const x = span(r, x0, x1), z = span(r, z0, z1); if (!inLane(x, z, 12)) forest.put(g, pick(r, kinds), x, z, 0, s * span(r, 0.8, 1.2), 100) } }
  spots(17, -200, 220, zr + 9, zr + 20, ['linden', 'maple', 'birch', 'poplar'], 0.9); spots(26, -E, E, zt - 24, zt - 18, ['birch', 'maple', 'linden'], 0.7); spots(14, X0 - 60, X1 + 60, zt + 6, zt + 9, ['shrub', 'birch'], 0.55)
  spots(150, -E, E, -E, zt - 130, ['oak', 'linden', 'birch', 'maple'], 1); spots(170, -E, E, zr + 110, E, ['oak', 'linden', 'birch', 'poplar'], 1)

  countryside(g, E, H, seed)
  for (const s of [1, -1]) road(g, H, s * E, zr, s, 0, RW, seed + s)
  scatterTrees(g, r, forest, 110, E * 1.0, E * 2.5, H, (x, z) => Math.max(Math.abs(x), Math.abs(z)) > E + 6 && Math.abs(z - zr) > 14)
  return { mesh: g.finish(), colliders: g.colliders }
}
