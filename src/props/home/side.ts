import type { Vec3 } from '../../contracts'
import { F, FLAG, MAT, paint, shade } from '../geo'
import { C, mix, type P2, type Plot } from './kit'
import { handrail, planter } from './front'
import { COURT, ENTRY, HOUSE, LANDING, LAWN, RIGHT, SKEW, TERRACE as T, land, right } from './plan'

// The way up along the right side of the house: steps to the entrance, steps to the landing above it, and a flight
// that turns round the corner of the house into the court.

const GLASS = [0xd83a24, 0xf0a020, 0xf4d23c, 0x2c9c94, 0x2464a8, 0x3c8c3c, 0x1c4878, 0xf2ecd8, 0xe07020]

/** Disc of coloured glass in the plane z = 0, seen from both sides. */
export function glassDisc(p: Plot, x: number, y: number, r: number, z = 0) {
  const g = p.g, n = 15
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832, b = ((i + 0.93) / n) * 6.2832, k = p.span(0.35, 0.75), q = (t: number, s: number, d: number): Vec3 => [x + Math.cos(t) * r * s, y + Math.sin(t) * r * s, z + d]
    for (const [s0, s1] of [[0.16, k], [k + 0.03, 1]]) { const c = p.vary(paint(MAT.PLASTER, p.pick(GLASS)), 0.85, 1.1); g.poly(c, [q(a, s0, 0.008), q(a, s1, 0.008), q((a + b) / 2, s1, 0.008), q(b, s1, 0.008), q(b, s0, 0.008)]); g.poly(c, [q(b, s0, -0.008), q(b, s1, -0.008), q((a + b) / 2, s1, -0.008), q(a, s1, -0.008), q(a, s0, -0.008)]) }
  }
  g.tube(C.white, [x, y, z - 0.012], [x, y, z + 0.012], r * 0.17, r * 0.17, 10); g.tube(shade(C.bronze, 0.8), [x, y, z - 0.004], [x, y, z + 0.004], r * 1.03, r * 1.03, 24)
}

/** Railing in the plane z = 0: a frame of round tube, thin bars crossing in it, a glass disc. Corners counter-clockwise from the lower left. */
export function railing(p: Plot, c: P2[], bars: number, disc?: [number, number, number]) {
  const g = p.g, v = (q: P2, z = 0): Vec3 => [q[0], q[1], z], at = (a: P2, b: P2, t: number): P2 => [mix(a[0], b[0], t), mix(a[1], b[1], t)]
  p.rnd()
  g.pipe(C.bronze, [v(c[0]), v(c[1]), v(c[2]), v(c[3]), v(c[0])], 0.021, 9)
  for (let i = 0; i < bars; i++) { const t = (i + 0.5) / bars, s = (i % 2 ? 1 : -1) * p.span(0.05, 0.16), a = at(c[0], c[1], Math.min(0.98, Math.max(0.02, t + s))), b = at(c[3], c[2], Math.min(0.98, Math.max(0.02, t - s))); g.tube(C.bronze, v(a, i % 2 ? 0.006 : -0.006), v(b, i % 2 ? 0.006 : -0.006), 0.0065, 0.0065, 5, false) }
  for (const [s, e] of [[0.3, 0.62], [0.72, 0.38]]) g.tube(C.bronze, v(at(c[0], c[3], s), 0.012), v(at(c[1], c[2], e), 0.012), 0.0065, 0.0065, 5, false)
  if (disc) glassDisc(p, disc[0], disc[1], disc[2])
}

/** Chair of dark woven plastic; its back towards -z. */
function chair(p: Plot, x: number, y: number, z: number, yaw: number) {
  const c = paint(MAT.PLASTER, 0x4c4a48)
  p.g.at(x, y, z, yaw, () => { const g = p.g; p.rnd()
    for (const a of [-0.24, 0.24]) { g.tube(c, [a, 0, 0.24], [a, 0.64, 0.2], 0.014, 0.014, 6); g.tube(c, [a, 0, -0.26], [a, 0.86, -0.3], 0.014, 0.014, 6); g.pipe(c, [[a, 0.64, 0.2], [a, 0.66, -0.05], [a, 0.62, -0.29]], 0.018, 6) }
    g.box(shade(c, 1.3), -0.24, 0.41, -0.24, 0.24, 0.44, 0.23); for (let i = 0; i < 7; i++) g.box(shade(c, i % 2 ? 1.1 : 1.35), -0.23, 0.47 + i * 0.058, -0.3 - i * 0.002, 0.23, 0.523 + i * 0.058, -0.285 - i * 0.002)
    g.solid(-0.26, 0, -0.32, 0.26, 0.5, 0.26) })
}

/** Green wall of broken tiles: a disc with ginkgo leaves, strings of beads. */
function greenWall(p: Plot, w: number, h: number) {
  const r = p.r, leafs = Array.from({ length: 9 }, (): [number, number, number] => { const a = r() * 6.28, q = Math.sqrt(r()) * 0.11; return [0.3 + Math.cos(a) * q, h * 0.62 + Math.sin(a) * q, r()] })
  const line = (u: number, x: number, t = 0.017) => Math.abs(u - x) < t
  p.mosaic(0, 0, w, h, 0.032, (u, v) => {
    const d = Math.hypot(u - 0.3, v - h * 0.62), X = [0.58, 0.74, 0.86].map(k => k * w)
    if (d < 0.175) { const n = leafs.find(q => Math.hypot(u - q[0], v - q[1]) < 0.034); return n ? (n[2] < 0.5 ? 0xa86c48 : 0xa8c8cc) : 0xf0dcc0 }
    if (Math.hypot(u - X[1], v - h * 0.42) < 0.075) return Math.hypot(u - X[1], v - h * 0.42) < 0.035 ? 0xe06828 : 0x5c7c2c
    if (Math.hypot(u - X[0], v - h * 0.6) < 0.05) return Math.hypot(u - X[0], v - h * 0.6) < 0.024 ? 0xe0683c : 0x4c3428
    if (Math.hypot(u - X[1], v - h * 0.82) < 0.05) return 0xf4dcc8
    if (line(u, X[0])) return 0x2c3030
    if (line(u, X[1])) return 0xc07058
    if (line(u, X[2])) return v < h * 0.6 ? 0xf08838 : 0xd89070
    if (u > w - 0.09 && v < h * 0.5 && Math.sin(u * 60 + v * 45) > 0.1) return 0x2c5838
    return r() < 0.12 ? 0xb8dca4 : 0xa4cc92
  }, paint(MAT.CONCRETE, 0xf4f4e8))
}
/** A smiling sun. */
function sunFace(p: Plot, w: number, h: number) {
  const red = 0xb8482c, gold = 0xe4b068, R = Math.min(w, h) * 0.235
  p.mosaic(0, 0, w, h, 0.034, (u, v) => {
    const x = u - w / 2, y = v - h * 0.5, d = Math.hypot(x, y) / R, a = Math.atan2(y, x), k = Math.abs(((a / (Math.PI / 6)) % 2 + 2) % 2 - 1), ray = Math.floor(((a + Math.PI / 6 + 6.2832) / (Math.PI / 6)) % 12 / 2)
    if (d > 1) return d < 1 + 0.72 * k ? (ray % 2 ? red : gold) : 0xf2e2bc
    const X = Math.abs(x) / R, Y = y / R
    if (Math.hypot(X - 0.42, (Y - 0.22) * 1.6) < 0.2) return Math.abs(Y - 0.2) < 0.06 ? red : 0xf2ecd4
    if (Y > 0.35 && X < 0.55) return red
    if (X < 0.14 && Y > -0.2) return red
    if (Y < -0.3 && Y > -0.62 && X < 0.62 - 0.4 * (Y + 0.62)) return Y < -0.42 && Y > -0.52 ? 0xf4ecdc : red
    return gold
  }, paint(MAT.RENDER, 0xf0e2c4))
}

/** Slabs from x0 to the inner face of the wall on the right, which runs askew. */
function askew(p: Plot, x0: number, z0: number, x1: number, z1: number, y: number) {
  const g = p.g, m = Math.max(1, Math.round((z1 - z0) / 0.44))
  p.slabs(x0, z0, x1, z1, y, 0.44, 0.44)
  g.quad(C.joint, x1, y - 0.007, z1, right(z1), y - 0.007, z1, right(z0), y - 0.007, z0, x1, y - 0.007, z0)
  for (let j = 0; j < m; j++) { const a = z0 + ((z1 - z0) * j) / m + 0.006, b = z0 + ((z1 - z0) * (j + 1)) / m - 0.006; g.quad(p.vary(C.slab, 0.91, 1.05), x1 + 0.006, y, b, right(b), y, b, right(a), y, a, x1 + 0.006, y, a) }
}

export function side(p: Plot) {
  const g = p.g, r = p.r, X = HOUSE.side + 0.005
  const inFrame = (f: () => void) => g.at(RIGHT, 0, 0, -SKEW, f)
  const W2 = 1.24, W3 = 1.12

  // ---- first flight along the house, its walls
  inFrame(() => {
    g.quad(C.oldConcrete, -W2, T - 0.012, -0.1, 0.1, T - 0.012, -0.1, 0.1, T - 0.012, -0.5, -W2, T - 0.012, -0.5); p.flight({ x0: -W2, x1: 0, z0: -0.2, z1: -3.5, y0: T, y1: ENTRY, n: 12, tile: 0.31, foot: T - 0.4 })
    const q = -W2 - 0.11, a = T + 0.9, b = ENTRY + 0.14
    p.wall([q, -0.21], [q, -0.62], T - 0.2, a, a, 0.22, C.clay); p.wall([q, -0.62], [q, -2.75], T - 0.2, a, b, 0.22, C.clay); p.wall([q, -2.75], [q, -3.52], T - 0.2, b, b, 0.22, C.clay)
    p.cope([[q, a, -0.16], [q, a, -0.62], [q, b, -2.75], [q, b, -3.5]], 0.34, 0.07)
    // the wall on the right follows the steps and stays level along the landings
    const w = 0.12, e = 0.98, pts: Vec3[] = [[w, T + e, -0.22], [w, ENTRY + e, -3.5], [w, ENTRY + e, -7], [w, LANDING + e, -10.4], [w, LANDING + e, -11.86]]
    for (let i = 0; i + 1 < pts.length; i++) { const [A, B] = [pts[i], pts[i + 1]]; p.wall([w, A[2]], [w, B[2]], 0, A[1], B[1], 0.24, C.clay); p.cope([A, [B[0], B[1], B[2] + 0.02]], 0.36, 0.07) }
    for (const z of [-3.62, -4.6, -5.58]) planter(p, w, ENTRY + e + 0.07, z, 0.95)
    planter(p, w, LANDING + e + 0.07, -10.8, 0.98)
    handrail(p, [[-0.075, T + 0.92, -0.1], [-0.075, ENTRY + 0.92, -3.5], [-0.075, ENTRY + 0.92, -3.8]])
    handrail(p, [[-0.075, ENTRY + 0.92, -6.75], [-0.075, LANDING + 0.92, -10.4], [-0.075, LANDING + 0.92, -10.75]])
    for (const [z, y] of [[-1.2, T + 0.75], [-2.9, ENTRY], [-5.2, ENTRY + 0.42], [-8.2, ENTRY + 0.95], [-9.8, LANDING - 0.05], [-11.2, LANDING + 0.4]]) g.box(C.white, -0.02, y, z - 0.055, 0, y + 0.13, z + 0.055, F.ALL & ~F.PX)
    // skirting along the landings
    for (let i = 0; i < 8; i++) g.box(p.vary(C.pebble, 0.9, 1.02), -0.016, ENTRY, -3.55 - (i + 1) * 0.43, 0, ENTRY + 0.1, -3.55 - i * 0.43 - 0.005, F.NX | F.PY)
    for (let i = 0; i < 3; i++) g.box(p.vary(C.pebble, 0.9, 1.02), -0.016, LANDING, -10.45 - (i + 1) * 0.42, 0, LANDING + 0.1, -10.45 - i * 0.42 - 0.005, F.NX | F.PY)

    // ---- second flight, between the landings
    p.flight({ x0: -W3, x1: 0, z0: -7, z1: -10.4, y0: ENTRY, y1: LANDING, n: 14, tile: 0.29, foot: ENTRY - 0.3 })
    const s = -W3 - 0.1, h = LANDING - 0.4, k = LANDING + 0.3
    p.wall([s, -7.02], [s, -9.1], ENTRY - 0.2, h, h, 0.2, C.clay); p.wall([s, -9.1], [s, -10.3], ENTRY - 0.2, h, k, 0.2, C.clay)
    p.cope([[s, h, -7.0], [s, h, -9.1], [s, k, -10.3]], 0.32, 0.07)
  })
  g.solid(X, 0, -3.5, 6.46, T + 0.8, -0.22)

  // ---- green wall, the bed behind it
  g.box(C.oldConcrete, X, T - 0.1, -0.42, 6.44, T + 0.83, -0.212, F.ALL, 0.7)
  g.at(X, T, -0.212, 0, () => greenWall(p, 6.44 - X, 0.83)); p.cope([[X, T + 0.83, -0.3], [6.35, T + 0.83, -0.3]], 0.28, 0.07, C.coping, 0.56)
  p.field(X, -3.5, z => right(z) - W2 - 0.11, -0.4, (x, z) => T + 0.76 + 0.03 * Math.sin(x * 7 + z * 5), C.bed, 0.3); p.litter(170, () => [p.span(5.5, 6.4), T + 0.79, p.span(-3.4, -0.5)], 0.05)
  for (const [x, z, h] of [[5.75, -0.95, 0.75], [6.05, -1.5, 0.8], [5.65, -1.9, 0.7]]) { p.stems(x, T + 0.76, z, h, 0.4, 34, 0x9a5c4c); p.bush(x, T + 0.76 + h * 0.55, z, 0.38, h * 0.42, 0.36, { n: 420, size: 0.045, colours: [0xa8604c, 0x8c4c40, 0xb47860] }) }
  hazel(p, 6.0, T + 0.76, -2.3)
  // front edge of the landing with its railing
  g.box(C.brick, X, T + 0.6, -3.6, 6.72, ENTRY - 0.05, -3.5, F.PZ, 0.8); for (let i = 0; i < 3; i++) g.box(p.vary(C.pebble, 0.92, 1.02), mix(X, 6.715, i / 3), ENTRY - 0.05, -3.62, mix(X, 6.715, (i + 1) / 3) - 0.006, ENTRY + 0.002, -3.47, F.PZ | F.PY | F.NY)
  g.at(0, 0, -3.49, 0, () => { railing(p, [[5.57, ENTRY + 0.06], [6.62, ENTRY + 0.06], [6.62, ENTRY + 1.08], [5.57, ENTRY + 1.08]], 11, [6.3, ENTRY + 0.66, 0.15]); for (const x of [5.75, 6.62]) g.tube(C.bronze, [x, ENTRY - 0.25, 0.01], [x, ENTRY + 0.08, 0], 0.018, 0.018, 7) })
  g.solid(5.55, ENTRY, -3.52, 6.64, ENTRY + 1.08, -3.46)

  // ---- landing at the entrance
  g.box(C.oldConcrete, X + 0.015, ENTRY - 0.2, -3.75, 7.95, ENTRY - 0.012, -3.42, F.PY | F.PZ, 0.7)
  askew(p, X, -7.05, 7.94, -3.5, ENTRY); g.solid(X, 0, -11.3, 8.4, ENTRY, -3.5)
  { // trough of terracotta, a tall brown pot, chairs
    const y = ENTRY, c = paint(MAT.PLASTER, 0xb8603c); p.rnd()
    g.at(0.1, 0, 0, 0, () => {
    const low: P2[] = [[5.5, -4.04], [6.42, -4.04], [6.42, -3.76], [5.5, -3.76]], up: P2[] = [[5.42, -4.12], [6.5, -4.12], [6.5, -3.68], [5.42, -3.68]]
    for (let i = 0; i < 4; i++) { const j = (i + 3) % 4, a = low[i], b = low[j]; g.quad(c, a[0], y, a[1], b[0], y, b[1], up[j][0], y + 0.3, up[j][1], up[i][0], y + 0.3, up[i][1], 0.7) }
    for (const [a, b, d, e] of [[5.4, -4.14, 6.52, -4.08], [5.4, -3.72, 6.52, -3.66], [5.4, -4.08, 5.46, -3.72], [6.46, -4.08, 6.52, -3.72]]) g.box(c, a, y + 0.27, b, d, y + 0.33, e)
    g.box(C.bed, 5.46, y, -4.08, 6.46, y + 0.27, -3.72, F.PY); g.solid(5.4, y, -4.14, 6.52, y + 0.33, -3.66)
    p.stems(5.95, y + 0.25, -3.9, 0.6, 0.4, 12, 0x7c5c48); p.bush(5.85, y + 0.5, -3.9, 0.36, 0.2, 0.18, { n: 90, size: 0.12, colours: [0x4c7048, 0x5c7c50, 0x3c5c3c] }); p.rocks(5, () => [p.span(5.55, 6.3), y + 0.28, p.span(-4, -3.8)], 0.05, 0.08, [C.whiteRock])
    const pot = paint(MAT.METAL, 0x5c4034); g.lathe(pot, 5.62, -4.86, [[0.15, y], [0.21, y + 0.78], [0.225, y + 0.8], [0.225, y + 0.84], [0.195, y + 0.84], [0.19, y + 0.7]], 20, 0.7); g.solid(5.4, y, -5.08, 5.84, y + 0.84, -4.64)
    })
    chair(p, 5.86, y, -6.7, 0.35); chair(p, 6.55, y, -6.72, -0.15)
  }
  // ---- wall at its end: steel door, varnished boards, a cap of pale stone; a store behind it
  const z = -7.05, xb = 7.13, top = ENTRY + 2.36
  g.box(shade(C.clay, 0.95), X, ENTRY - 0.2, -10.2, 6.38, ENTRY + 2.3, z - 0.1, F.PX | F.NZ | F.PY, 0.6); g.solid(X, 0, -10.2, 6.38, ENTRY + 2.3, z)
  g.box(shade(C.oldConcrete, 0.8), 6.38, ENTRY - 0.2, z - 0.16, xb + 0.01, top - 0.02, z - 0.02, F.NZ | F.PX | F.PY, 0.7); g.solid(6.3, 0, z - 0.16, xb, top, z)
  g.box(paint(MAT.METAL, 0x4c4744), 5.52, ENTRY + 0.02, z - 0.08, 6.16, ENTRY + 2.02, z - 0.035, F.PZ, 0.85); g.box(paint(MAT.METAL, 0x3c3836), 5.48, ENTRY, z - 0.09, 5.53, ENTRY + 2.08, z - 0.005); g.box(paint(MAT.METAL, 0x3c3836), 6.15, ENTRY, z - 0.09, 6.2, ENTRY + 2.08, z - 0.005); g.box(paint(MAT.METAL, 0x3c3836), 5.48, ENTRY + 2.02, z - 0.09, 6.2, ENTRY + 2.08, z - 0.005)
  g.box(C.steel, 6.05, ENTRY + 0.95, z - 0.035, 6.085, ENTRY + 1.18, z - 0.022); g.tube(C.steel, [6.068, ENTRY + 1.1, z - 0.02], [5.95, ENTRY + 1.1, z - 0.01], 0.008, 0.008, 6)
  g.box(C.brick, X, ENTRY + 2.08, z - 0.09, 6.2, ENTRY + 2.4, z - 0.03, F.PZ)
  g.box(shade(C.varnish, 0.3), 6.2, ENTRY + 0.01, z - 0.08, xb, top - 0.02, z - 0.028, F.PZ); g.at(0, 0, z - 0.03, 0, () => { p.boards(C.varnish, 6.2, xb, ENTRY + 0.02, top - 0.02, 0, 0.1, 0.024, 0.004, 0.86, 1.08) })
  g.box(shade(C.coping, 0.98), 6.16, top - 0.02, z - 0.2, xb + 0.05, top + 0.03, z + 0.03)
  g.tube(C.dark, [6.86, top - 0.16, z], [6.86, top - 0.13, z + 0.05], 0.045, 0.045, 12); g.tube(C.white, [6.86, top - 0.13, z + 0.05], [6.86, top - 0.128, z + 0.054], 0.03, 0.03, 12)
  { const x = 6.42, y = ENTRY + 1.78; p.ring(paint(MAT.PLASTER, 0x9c5c34), [x, y, z + 0.02], 0.1, 0.03, 0, 16); g.tube(paint(MAT.PLASTER, 0xc88848), [x, y, z], [x, y, z + 0.03], 0.09, 0.08, 14); for (let i = 0; i < 9; i++) p.ball(paint(MAT.PLASTER, p.pick([0xd8a048, 0x7c8c48, 0xb85c34, 0xe8c070])), x + p.span(-0.07, 0.07), y + p.span(-0.02, 0.1), z + 0.035, 0.022, 7) }

  // ---- bed beside the upper flight: a tall thuja, a stake
  p.field(6.38, -10.3, q => right(q) - W3 - 0.1, z - 0.16, (x, q) => LANDING - 0.52 + 0.04 * Math.sin(x * 9 + q * 4), C.bed, 0.3); g.solid(6.38, 0, -10.3, 7.1, LANDING - 0.5, z - 0.16)
  p.column(6.74, LANDING - 0.5, -8.95, 4.7, 0.66, t => (t < 0.22 ? 0.7 + 1.3 * t : 1 - 0.55 * ((t - 0.22) / 0.78) ** 2.2), { n: 7600, size: 0.085, colours: [0x6c8450, 0x5c7446, 0x849458, 0x50683e, 0x94985c], core: 0x3c4a2c })
  p.column(6.86, LANDING - 0.45, -8.05, 2.25, 0.56, t => Math.sin(Math.min(1, t * 1.02 + 0.12) * 3.1) ** 0.6 + 0.05, { n: 3000, size: 0.085, colours: [0x74904c, 0x688444, 0x8ca058], core: 0x44542e })
  g.solid(6.5, LANDING - 0.5, -9.2, 7, LANDING + 3.6, -8.7)
  g.tube(paint(MAT.PLASTER, 0xc85030), [6.95, LANDING - 0.6, -7.5], [6.98, LANDING + 0.65, -7.52], 0.014, 0.012, 6); p.bush(6.8, LANDING - 0.3, -7.6, 0.32, 0.2, 0.28, { n: 260, size: 0.07, colours: [0x5c7c54, 0x4c6c48] })

  // ---- landing at the top, the flight that turns towards the house
  { const x0 = 7.46, y = LANDING, a = -10.42, b = -11.62
    const poly: Vec3[] = [[x0, y, a], [right(a), y, a], [right(b), y, b], [x0, y, b]]; g.box(C.oldConcrete, x0, y - 0.3, b, right(b), y - 0.008, a, F.PZ | F.PY); g.solid(x0, 0, -11.8, 8.8, y, a)
    for (let i = 0; i < 2; i++) { const s = mix(a, b, i / 2) - 0.004, e = mix(a, b, (i + 1) / 2) + 0.004; for (let j = 0; j < 2; j++) g.quad(p.vary(C.slab, 0.92, 1.04), mix(x0, right(e), j / 2) + 0.004, y, e, mix(x0, right(e), (j + 1) / 2) - 0.004, y, e, mix(x0, right(s), (j + 1) / 2) - 0.004, y, s, mix(x0, right(s), j / 2) + 0.004, y, s) } void poly
    g.at(x0, 0, (a + b) / 2, Math.PI / 2, () => p.flight({ x0: -0.6, x1: 0.6, z0: 0, z1: -1.26, y0: LANDING, y1: COURT, n: 6, tile: 0.3, skirt: 1, foot: LANDING - 0.3 }))
    // brick below these steps, seen from the flight
    for (let i = 0; i < 6; i++) { const u = x0 - i * 0.252; g.box(C.brick, i < 5 ? u - 0.252 : 6.15, LANDING - 0.7, a - 0.02, u, LANDING + (i + 1) * 0.15 - 0.045, a + 0.012, F.PZ | F.PX, 0.8) }
  }
  // wall behind the landing, dark coping, plants hanging over it from the garden
  p.wall([6.3, -11.74], [8.86, -11.74], LANDING - 0.4, LAWN + 0.25, LAWN + 0.25, 0.22, paint(MAT.RENDER, 0xf0cfa4)); p.cope([[6.22, LAWN + 0.25, -11.74], [8.9, LAWN + 0.25, -11.74]], 0.36, 0.06, C.copingDark, 0.62)
  for (let i = 0; i < 3; i++) g.box(p.vary(C.pebble, 0.9, 1.02), 7.46 + i * 0.4, LANDING, -11.63, 7.46 + (i + 1) * 0.4 - 0.005, LANDING + 0.1, -11.612, F.PZ | F.PY)
  p.berries(8.3, LAWN + 0.3, -11.8, 0.75, 8, -0.2, 1, 0.45)
  g.at(0, 0, -10.36, 0, () => { railing(p, [[6.14, COURT + 0.12], [7.5, LANDING + 0.14], [7.5, LANDING + 0.9], [6.14, COURT + 0.88]], 12, [7.18, LANDING + 0.72, 0.13]); g.box(C.bronze, 7.12, LANDING - 0.14, -0.012, 7.18, LANDING + 0.34, 0.012) })
  g.solid(6.15, LANDING, -10.4, 7.5, LANDING + 1.2, -10.33)

  // ---- pier with the sun, ball and pot on it, red slabs behind
  g.box(C.oldConcrete, X, LANDING - 0.5, -13.3, 6.19, COURT - 0.02, -10.212, F.PZ | F.PX, 0.8); g.solid(X, 0, -13.3, 6.25, COURT, -10.2)
  p.slabs(X, -11.31, 6.2, -10.42, COURT, 0.45, 0.47, C.redPaver)
  const orange = paint(MAT.RENDER, 0xe69350)
  g.box(orange, X, ENTRY + 2, -10.42, 6.15, COURT + 0.98, -10.2, F.ALL, 0.9); g.solid(X, 0, -10.42, 6.15, COURT + 1.05, -10.2)
  g.at(6.15, COURT, -10.42, Math.PI, () => sunFace(p, 6.15 - X, 0.97))
  p.cope([[X, COURT + 0.98, -10.31], [6.19, COURT + 0.98, -10.31]], 0.32, 0.06, paint(MAT.CONCRETE, 0xe0c8b0), 0.45)
  p.ball(paint(MAT.PLASTER, 0xd8a078), 5.97, COURT + 1.17, -10.31, 0.15, 20); for (let i = 0; i < 26; i++) { const a = i * 2.4, s = 1 - (2 * (i + 0.5)) / 26, c = Math.sqrt(1 - s * s), d: Vec3 = [Math.cos(a) * c, s, Math.sin(a) * c], q = (k: number): Vec3 => [5.97 + d[0] * k, COURT + 1.17 + d[1] * k, -10.31 + d[2] * k]; g.tube(paint(MAT.RUBBER, 0xffffff), q(0.147), q(0.1512), 0.013, 0.013, 7) }
  { const x = 5.63, y = COURT + 1.04, zz = -10.31; g.lathe(paint(MAT.PLASTER, 0x3c2c24), x, zz, [[0.12, y], [0.13, y + 0.02], [0.08, y + 0.03], [0.14, y + 0.13], [0.165, y + 0.2], [0.17, y + 0.24], [0.15, y + 0.24], [0.14, y + 0.18]], 18); for (let i = 0; i < 16; i++) { const a = i * 0.7854 + (i > 7 ? 0.39 : 0), h = y + (i > 7 ? 0.17 : 0.1), q = i > 7 ? 0.157 : 0.128; g.tube(p.vary(paint(MAT.PLASTER, 0xd8a870), 0.85, 1.1), [x + Math.cos(a) * q * 0.96, h, zz + Math.sin(a) * q * 0.96], [x + Math.cos(a) * (q + 0.008), h, zz + Math.sin(a) * (q + 0.008)], 0.03, 0.028, 8) } p.stems(x, y + 0.2, zz, 0.24, 0.16, 30, 0xa85c4c); p.bush(x, y + 0.32, zz, 0.15, 0.12, 0.14, { n: 260, size: 0.028, colours: [0xa8604c, 0xb87858, 0x8c5048] }) }
  // pots with heather at the foot of the pier
  for (const [x, zz, s, col] of [[5.64, -10.62, 0.15, [0xd8b8dc, 0xc4a0cc, 0xe8d4e4]], [5.63, -10.98, 0.13, [0xe8c8b0, 0xd0a890, 0x8c9c6c]]] as [number, number, number, number[]][]) { p.pot(paint(MAT.PLASTER, 0x7c6c60), x, COURT, zz, s, s * 1.1, 1); p.bush(x, COURT + s * 1.6, zz, s * 1.05, s * 0.85, s * 1.05, { n: 420, size: 0.03, colours: col, core: 0x5c6048 }) }
}

/** Young hazel, many-stemmed, its catkins out in December. */
function hazel(p: Plot, x: number, y: number, z: number) {
  const g = p.g, bark = paint(MAT.RENDER, 0x9c8c7c)
  const arm = (a: Vec3, dir: Vec3, L: number, r: number, depth: number) => {
    let q = a
    if (a[0] < 5.9) dir = [Math.abs(dir[0]) * 0.4, dir[1], dir[2]]
    for (let i = 0; i < 6; i++) { const n: Vec3 = [q[0] + (dir[0] + p.span(-0.2, 0.2)) * L / 6, q[1] + (dir[1] + p.span(-0.05, 0.14)) * L / 6, q[2] + (dir[2] + p.span(-0.2, 0.2)) * L / 6]; n[0] = Math.max(5.57, n[0]); g.tube(bark, q, n, r * (1 - i * 0.1), r * (0.9 - i * 0.1), depth ? 4 : 8, false); q = n
      if (depth < 3 && i % 2 && (i > 1 || depth)) { const s = p.span(0.35, 0.8) * (p.r() < 0.5 ? -1 : 1), e = p.span(-0.7, 0.7); arm(q, [dir[0] * 0.6 + s * 0.7, dir[1] * 0.75, dir[2] * 0.6 + e * 0.7], L * 0.6, r * 0.55, depth + 1) } }
    if (depth > 1 && p.r() < 0.4) for (let k = 0; k < 2; k++) g.tube(paint(MAT.FABRIC, 0x94845c), [q[0], q[1], q[2]], [q[0] + 0.01 * k, q[1] - 0.03 - 0.012 * k, q[2] + 0.004], 0.0028, 0.002, 4)
  }
  p.rnd(); arm([x, y, z], [0.1, 1, 0.05], 1.9, 0.045, 0); arm([x + 0.05, y, z], [0.35, 0.95, 0.1], 1.6, 0.03, 0); arm([x - 0.03, y, z + 0.03], [-0.3, 0.95, 0.15], 1.5, 0.028, 0)
}

/** Beyond the wall on the right: green fence, conifers, the neighbours' white house. */
export function beyond(p: Plot) {
  const g = p.g, r = p.r, at = (z: number) => right(z) + 0.42
  for (const [a, b] of [[2.6, -3.4], [-3.4, -10.4], [-10.4, -14.6]]) p.fence([at(a), Math.max(T + 0.2, land(at(a), a)) + 0.2, a], [at(b), land(at(b), b) + 0.2 + (b < -10 ? 1.4 : 0.6), b], 1.75, C.green, { step: 2.3 })
  p.forest.put(g, 'pine', 9.8, 1.5, land(9.8, 1.5) - 0.1, 0.95, 90); g.solid(9.65, 1.6, 1.35, 9.95, 5, 1.65)
  p.column(9.35, 2.2, -1.4, 4.4, 0.75, t => 1 - 0.75 * t ** 1.5, { n: 4200, size: 0.1, colours: [0x4c6444, 0x5c7450, 0x3e5438], core: 0x2c3826 })
  p.column(9.6, 2.2, -3.2, 5.2, 0.8, t => 1 - 0.7 * t ** 1.6, { n: 4200, size: 0.1, colours: [0x54704c, 0x486040, 0x6c8058], core: 0x2c3826 })
  p.tree({}, 'winter', 71, 9.7, 3.6, -8.6, 0.3)
  // flat-roofed annexe beside the steps
  const w = paint(MAT.RENDER, 0xf2f1f0), x0 = 10.4, x1 = 15.2, z0 = -13.6, z1 = -4.4, y = 8.9
  g.box(w, x0, 1.8, z0, x1, y, z1, F.SIDES, 0.7); g.box(paint(MAT.CONCRETE, 0xa8a8aa), x0 - 0.35, y, z0 - 0.3, x1 + 0.3, y + 0.34, z1 + 0.4); g.box(shade(w, 0.96), x0 - 0.02, y - 1.6, z0, x0, y - 0.02, z1, F.NX)
  g.solid(x0, 0, z0, x1, y + 0.3, z1)
  g.at(x0, 0, -7.4, -Math.PI / 2, () => p.window(-0.7, 0.7, 5.4, 6.7, { band: 0.0, frame: paint(MAT.PLASTER, 0xe8e8e4), trim: w }))
  // trellis of light wood against it
  for (let i = 0; i < 9; i++) g.box(p.vary(C.pale, 0.9, 1.05), 9.5 + i * 0.11, 4.8, -10.9, 9.57 + i * 0.11, 6.1, -10.87); for (const h of [5.0, 5.9]) g.box(C.pale, 9.45, h, -10.87, 10.55, h + 0.06, -10.85)
  for (let i = 0; i < p.many(130); i++) { const z = p.span(-11, 2), x = p.span(at(z) + 0.1, 10.2); p.grass(x, land(x, z), z, p.span(0.2, 0.6), 0.25, 8, [0xd8c8a0, 0xb8a080, 0xc8a070]) } void r; void FLAG
}
