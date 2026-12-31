import type { Vec3 } from '../../contracts'
import { F, MAT, noise, paint, shade, type Geo, type Paint } from '../geo'
import { C, leafy, woody, mix, smooth, type P2, type Plot } from './kit'
import { bare } from './garden'
import { BEDS, CAGE, FIRST, LAWN, PLOT, STEPS, TOP, land, mound, hill } from './plan'

// The upper half of the slope: aviaries on their black wall, the birdhouse behind them, raised beds, bees, the red hut
// at the top.

const AGG = paint(MAT.PEBBLE, 0xc4bca8), WHITE = paint(MAT.RENDER, 0xe8e4da), RIB = paint(MAT.METAL, 0x2a2826)
const X0 = -4.7, X1 = 4.4, ZF = -21.45, ZK = -24.9, ZR = -30.2
const BIG = 2.55, GAP = 0.4, SMALL = (X1 - X0 - BIG) / 5 - GAP
/** from left to right: x of the first and last post */
export const CAGES: P2[] = [[X1 - BIG, X1], ...Array.from({ length: 5 }, (_, i): P2 => { const b = X1 - BIG - GAP - i * (SMALL + GAP); return [b - SMALL, b] })]

/** Birds: place, turn, colours of body and wings, whether they fly about. */
export interface Bird { at: Vec3; yaw: number; body: number; wing: number; fly: boolean }
const HUES: P2[] = [[0x2f9e44, 0xf2c230], [0xd8352a, 0x2a62b8], [0x2673c9, 0xf4b92a], [0xf3d13a, 0x4aa84e], [0x8f979c, 0xc6372e], [0x46b05a, 0xe2572e], [0xeef0ea, 0xf2cf3a]]
export const BIRDS: Bird[] = (() => {
  const out: Bird[] = [], u = 2.86, add = (x: number, y: number, z: number, fly: boolean) => { const [body, wing] = HUES[out.length % 7]; out.push({ at: [x, y + u, z], yaw: Math.sin(out.length * 2.7) * 0.9, body, wing, fly }) }
  CAGES.slice(1).forEach(([a, c], i) => { const m = (a + c) / 2; add(m + 0.15 * Math.sin(i * 5), 9.98, -22.3, false); if (i % 2 === 0) add(m, 10.52, -23.7, i === 2) })
  add(2.4, 10.25, -22.25, false); add(3.7, 10.4, -22.35, false); add(3.2, 9.78, -23.35, false); add(2.3, 10.7, -23.4, true); add(3.9, 10.65, -23.85, false)
  return out
})()
/** A parrot sitting at the origin, looking towards +z. `only`: 0 without its wings, -1 and 1 one of them. */
export function parrot(g: Geo, body: number, wing: number, only?: number) {
  const a = paint(MAT.PLASTER, body), b = paint(MAT.PLASTER, wing), k = paint(MAT.PLASTER, 0x2a2624), egg = (p: Paint, c: Vec3, r: Vec3, pitch: number) => g.at(c[0], c[1], c[2], -Math.PI / 2, () => { const n = 9, m = 7, P: Vec3[] = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const s = -(i / n) * 6.2832, t = -1.5708 + (j / m) * 3.1416; P.push([Math.sin(s) * Math.cos(t) * r[2], Math.sin(t) * r[1], Math.cos(s) * Math.cos(t) * r[0]]) } g.sheet(n + 1, m + 1, P, () => p) }, 1, pitch)
  for (const s of [-1, 1]) if (only === undefined || only === s) egg(b, [s * 0.09, 0.2, -0.02], [0.035, 0.15, 0.08], -0.25)
  if (only) return
  egg(a, [0, 0.2, 0], [0.1, 0.17, 0.105], -0.25); egg(a, [0, 0.41, 0.05], [0.09, 0.09, 0.09], 0); egg(k, [0, 0.39, 0.135], [0.03, 0.05, 0.05], 0); egg(b, [0, -0.04, -0.11], [0.032, 0.19, 0.022], 0.35)
  for (const s of [-1, 1]) { egg(k, [s * 0.075, 0.43, 0.09], [0.015, 0.016, 0.016], 0) }
}

/** Fine wire mesh in a rectangle given by a corner and two edges, seen from both sides. */
function net(p: Plot, A: Vec3, U: Vec3, V: Vec3, cell = 0.06, c = paint(MAT.METAL, 0x9aa2a2, 2)) {
  const L = Math.hypot(...U), H = Math.hypot(...V), k = p.fine < 1 ? 2 : 1, n = Math.round(L / cell / k), m = Math.round(H / cell / k), w = 0.0022 * k, at = (s: number, t: number): Vec3 => [A[0] + U[0] * s + V[0] * t, A[1] + U[1] * s + V[1] * t, A[2] + U[2] * s + V[2] * t]
  p.rnd(); for (let i = 1; i < n; i++) p.g.quad(c, ...at(i / n - w / L, 0), ...at(i / n + w / L, 0), ...at(i / n + w / L, 1), ...at(i / n - w / L, 1)); for (let j = 1; j < m; j++) p.g.quad(c, ...at(0, j / m - w / H), ...at(1, j / m - w / H), ...at(1, j / m + w / H), ...at(0, j / m + w / H))
}
/** Clump of bamboo: canes with tufts of narrow leaves. */
function bamboo(p: Plot, x: number, y: number, z: number, h: number, canes: number[], from = 0.25) {
  const g = p.g, r = p.r; for (let i = 0; i < Math.max(4, p.many(11)); i++) { const a = r() * 6.28, s = 0.16 * Math.sqrt(r()), l = h * p.span(0.75, 1.05), dx = p.span(-0.18, 0.18), dz = p.span(-0.05, 0.22), at = (t: number): Vec3 => [x + Math.cos(a) * s + dx * t * t, y + l * t, z + Math.sin(a) * s + dz * t * t]
    for (let k = 0; k < 6; k++) g.tube(paint(MAT.PLASTER, p.pick([0xd0b048, 0xb8a848, 0xc8b858])), at(k / 6), at((k + 0.97) / 6), 0.009, 0.008, 5, false)
    for (let k = 0; k < p.many(64); k++) { const t = mix(from, 1.02, Math.sqrt(r())), q = at(t), b = r() * 6.28, L = p.span(0.09, 0.17), w = 0.012, c = Math.cos(b), n = Math.sin(b), o = p.span(0.02, 0.18), m: Vec3 = [q[0] + c * o, q[1] + 0.02, q[2] + n * o]; p.rnd(); g.quad(leafy(p.pick(canes), 2), m[0] - n * w, m[1], m[2] + c * w, m[0] + n * w, m[1], m[2] - c * w, m[0] + c * L + n * 0.003, m[1] - L * p.span(0.3, 0.9), m[2] + n * L - c * 0.003, m[0] + c * L - n * 0.003, m[1] - L * 0.6, m[2] + n * L + c * 0.003, 0.6 + 0.4 * t) } }
}

export function cages(p: Plot) {
  const g = p.g, y0 = CAGE + 0.1, ym = y0 + 1.15, hF = 13.86, hB = 14.3, xs = X1 - BIG - 0.1, white = paint(MAT.METAL, 0xe4e6e4), up = (z: number) => hB + (hF - hB) * ((z - ZK) / (ZF - ZK))
  // wall below: black ribbed sheet, rendered under the large cage
  p.ribs(RIB, [X0, FIRST - 0.1, ZF + 0.06], [xs, FIRST - 0.1, ZF + 0.06], [xs, CAGE + 0.02, ZF + 0.06], [X0, CAGE + 0.02, ZF + 0.06], 0.16, 0.035); g.box(shade(WHITE, 0.97), xs, FIRST - 0.2, ZF - 0.15, X1 + 0.1, CAGE + 0.02, ZF + 0.12, F.PZ | F.PX | F.NX, 0.7)
  g.solid(-8.4, 0, ZK, X1 + 0.1, CAGE, ZF + 0.06); g.box(C.oldConcrete, X0 - 0.02, CAGE - 0.03, ZK, X1 + 0.1, CAGE + 0.02, ZF + 0.02, F.PY | F.NX); g.box(C.coping, X0 - 0.06, CAGE + 0.02, ZF - 0.16, X1 + 0.14, CAGE + 0.09, ZF + 0.18)
  g.tube(paint(MAT.PLASTER, 0xe0a030), [0.2, CAGE - 0.5, ZF + 0.09], [0.2, CAGE - 0.5, ZF + 0.12], 0.13, 0.13, 16)
  p.field(X0, ZK, X1, ZF - 0.16, () => CAGE + 0.035, C.litter, 0.6)
  CAGES.forEach(([a, c], i) => {
    const cols = i ? [a, c] : [a, (a + c) / 2 + 0.25, c]
    for (const x of cols) { p.beam(white, [x, y0, ZF], [x, hF, ZF], 0.055, 0.055); p.beam(white, [x, hF, ZF], [x, hB, ZK], 0.05, 0.05) }
    for (const y of [y0 + 0.03, ym, hF]) p.beam(white, [a, y, ZF], [c, y, ZF], 0.05, y === hF ? 0.07 : 0.05); p.beam(white, [a, up(-23.2), -23.2], [c, up(-23.2), -23.2], 0.04, 0.04); p.beam(white, [a, hB, ZK], [c, hB, ZK], 0.05, 0.05)
    for (const x of [a, c]) { p.beam(white, [x, y0, -23.2], [x, up(-23.2), -23.2], 0.045, 0.045); for (const y of [ym, y0 + 0.02]) p.beam(white, [x, y, ZF], [x, y, ZK], 0.04, 0.04); net(p, [x, y0, ZK], [0, 0, ZF - ZK], [0, hF - y0 + 0.2, 0], 0.075) }
    net(p, [a, y0, ZF], [c - a, 0, 0], [0, ym - y0, 0], 0.05); net(p, [a, ym, ZF], [c - a, 0, 0], [0, hF - ym, 0], 0.07)
    // roof of milky ribbed sheets
    const s = paint(MAT.METAL, 0xb8c0c2); p.ribs(s, [a - 0.03, hF + 0.03, ZF + 0.12], [c + 0.03, hF + 0.03, ZF + 0.12], [c + 0.03, hB + 0.03, ZK], [a - 0.03, hB + 0.03, ZK], 0.09, 0.016, true); g.solid(a, hF - 0.05, ZK, c, hB, ZF)
    const m = paint(MAT.BARK, 0xc0a890); if (i) { g.tube(m, [a + 0.05, 12.76, -22.3], [c - 0.05, 12.88, -22.3], 0.025, 0.02, 6); g.tube(m, [a + 0.05, 13.41, -23.7], [c - 0.05, 13.31, -23.7], 0.025, 0.02, 6) }
    else for (const [A, B] of [[[1.95, 10.3, -22], [3, 10.15, -22.5]], [[3, 10.15, -22.5], [4.3, 10.5, -22.2]], [[2.1, 9.6, -23.6], [4.2, 9.85, -23.1]], [[2.6, 8.7, -23.2], [2.9, 10.9, -23.4]], [[2, 10.75, -24], [4.2, 10.6, -23.8]]]) g.tube(m, [A[0], A[1] + 2.86, A[2]], [B[0], B[1] + 2.86, B[2]], 0.045, 0.03, 7)
    g.pipe(paint(MAT.PLASTER, 0xd06040), [[(a + c) / 2, 13.7, -22.8], [(a + c) / 2 + 0.02, 13.1, -22.8]], 0.006, 4); g.tube(paint(MAT.WOOD, 0xd0a068), [(a + c) / 2 - 0.12, 13.1, -22.8], [(a + c) / 2 + 0.14, 13.1, -22.8], 0.012, 0.012, 6)
  })
  const gold = [0xd9b52f, 0xc9a62c, 0xe3c750, 0xa9a83c], green = [0x7f9a3a, 0x93a845, 0x6b8a34, 0xb2b04a]
  CAGES.slice(0, 5).forEach(([a], i) => bamboo(p, a - GAP / 2, CAGE + 0.05, ZF - 0.02, i ? 2.55 : 2.9, i % 2 ? gold : i ? [...gold, ...green] : green)); bamboo(p, X1 + 0.35, CAGE, ZF - 0.5, 1.5, green, 0.1)
  if (p.birds) for (const b of BIRDS) g.at(...b.at, b.yaw, () => parrot(g, b.body, b.wing), 0.88)
}

export function birdhouse(p: Plot) {
  const g = p.g, r = p.r, fy = CAGE, zr = -28.3, Y = 15.87, front = 14.62, y = (z: number) => (z > zr ? front + (Y - front) * ((ZK - z) / (ZK - zr)) : Y - (zr - z) * 0.42)
  const side = (x: number, w: Paint, s: number) => { const c: Vec3[] = [[x, fy - 1, ZK], [x, fy - 1, ZR], [x, y(ZR), ZR], [x, Y, zr], [x, y(ZK), ZK]]; g.poly(w, s > 0 ? c : c.reverse(), 0.95) }
  // front wall above the cages with little hatches, white back and left side
  g.quad(WHITE, X0, fy - 0.1, ZK, X1, fy - 0.1, ZK, X1, y(ZK), ZK, X0, y(ZK), ZK, 0.75); for (const [a, c] of CAGES) { const x = (a + c) / 2; g.box(C.darkWood, x - 0.34, 12.4, ZK, x + 0.34, 12.46, ZK + 0.3); g.box(paint(MAT.METAL, 0x2c3034), x - 0.3, 12.46, ZK, x + 0.3, 13.0, ZK + 0.012, F.PZ); for (const s of [-0.32, 0.3]) g.box(C.pale, x + s, 12.44, ZK, x + s + 0.03, 13.03, ZK + 0.03) }
  g.quad(WHITE, X1, fy - 1, ZR, X0, fy - 1, ZR, X0, y(ZR), ZR, X1, y(ZR), ZR, 0.75); side(X0, WHITE, -1); side(X1, C.dark, 1); g.solid(X0, 0, ZR, X1, y(ZK) - 0.1, ZK)
  // right side: half logs stained black, steel door, porch
  const log = paint(MAT.WOOD, 0x34302e), D0 = -27.72, D1 = -26.8
  for (let z = ZK - 0.08; z > ZR; z -= 0.142) { if (z < D1 + 0.09 && z > D0 - 0.09) continue; p.rnd(); g.tube(p.vary(log, 0.8, 1.3), [X1 - 0.02, fy - 0.05, z], [X1 - 0.02, y(z) - 0.02, z], 0.074, 0.074, 9, false, 0.6) }
  g.box(paint(MAT.METAL, 0x5c4a42), X1, fy, D0, X1 + 0.04, fy + 2.02, D1, F.PX | F.PZ | F.NZ); g.box(C.steel, X1 + 0.04, fy + 0.95, D1 - 0.14, X1 + 0.06, fy + 1.15, D1 - 0.1); g.box(log, X1 - 0.03, fy + 2.04, D0 - 0.06, X1 + 0.03, y(D0) - 0.05, D1 + 0.06, F.PX)
  const stone = (x0: number, x1: number, z: number) => { for (let j = 0; j < 34; j++) for (let x = x0; x < x1 - 0.02; ) { const w = Math.min(x1 - x, p.span(0.12, 0.34)); g.box(p.vary(paint(MAT.CONCRETE, p.pick([0xb89878, 0xa87858, 0x908c84, 0xc8a884, 0x8c7060])), 0.75, 1.05), x + 0.002, fy + j * 0.066 + 0.002, z, x + w - 0.002, fy + (j + 1) * 0.066 - 0.002, z + 0.03 + 0.03 * r(), F.PZ | F.PY | F.PX | F.NX, 0.85); x += w } }
  g.box(WHITE, X1, fy - 0.4, -28.2, 5.36, fy + 2.3, -28.0, F.ALL, 0.8); stone(X1 + 0.02, 5.3, -28.0); g.box(C.pale, 4.95, fy + 1.62, -27.95, 5.2, fy + 1.86, -27.92); g.solid(X1, 0, -28.2, 5.36, fy + 2.3, -28)
  const red = paint(MAT.WOOD, 0x7a2c24); p.beam(red, [5.28, fy, -26.55], [5.28, fy + 2.28, -26.55], 0.12, 0.12); g.box(red, X1, fy + 2.26, -28.1, 5.42, fy + 2.36, -26.4); g.box(C.brown, X1 - 0.02, fy + 2.36, -28.3, 5.56, fy + 2.48, -26.25); g.solid(X1, fy + 2.26, -28.3, 5.56, fy + 2.48, -26.25)
  for (const [x, c] of [[4.75, 0xc88848], [5.05, 0xd8b068]]) { g.tube(C.dark, [x, fy + 1.95, -26.5], [x, fy + 2.26, -26.5], 0.003, 0.003, 3); g.lathe(paint(MAT.PLASTER, c), x, -26.5, [[0, fy + 1.66], [0.04, fy + 1.76], [0.085, fy + 1.93], [0.07, fy + 1.95]], 10) }
  p.slabs(X1 + 0.05, -28.0, 5.4, -26.6, fy + 0.01, 0.45, 0.45)
  // roof of brown trapezoid sheet, a row of light panels, reddish edges
  const a = -24.32, b = -30.75, xa = X0 - 0.35, xb = X1 + 0.5, sheet = paint(MAT.METAL, 0x5a463e), edge = paint(MAT.METAL, 0x6c3c30), t = 0.17
  g.quad(edge, xa, y(a) - 0.02, a, xb, y(a) - 0.02, a, xb, y(a) + t, a, xa, y(a) + t, a); for (const [x, s] of [[xb, 1], [xa, -1]]) for (const [u, v] of [[a, zr], [zr, b]]) { const q: Vec3[] = [[x, y(u) - 0.02, u], [x, y(v) - 0.02, v], [x, y(v) + t, v], [x, y(u) + t, u]]; if (s < 0) q.reverse(); g.quad(edge, ...q[0], ...q[1], ...q[2], ...q[3]) }
  for (const [u, v] of [[a, zr], [zr, b]]) g.quad(C.darkWood, xa, y(u) - 0.02, u, xa, y(v) - 0.02, v, xb, y(v) - 0.02, v, xb, y(u) - 0.02, u, 0.5, 0.5, 0.5); g.quad(edge, xb, y(b) - 0.02, b, xa, y(b) - 0.02, b, xa, y(b) + t, b, xb, y(b) + t, b)
  p.ribs(sheet, [xa, y(a) + t, a], [xb, y(a) + t, a], [xb, Y + t, zr], [xa, Y + t, zr], 0.2, 0.035); p.ribs(sheet, [xb, y(b) + t, b], [xa, y(b) + t, b], [xa, Y + t, zr], [xb, Y + t, zr], 0.2, 0.035); g.box(sheet, xa, Y + t + 0.01, zr - 0.14, xb, Y + t + 0.06, zr + 0.14)
  for (let i = 0; i < 7; i++) { const x = -3.6 + i * 1.02; p.deck(paint(MAT.METAL, 0xd0d8da), C.steel, [[x, y(-26.9) + t + 0.06, -26.9], [x + 0.96, y(-26.9) + t + 0.06, -26.9], [x + 0.96, y(-27.95) + t + 0.06, -27.95], [x, y(-27.95) + t + 0.06, -27.95]], 0.03) }
  g.tube(C.brown, [xa, y(a) + 0.02, a + 0.07], [xb, y(a) + 0.02, a + 0.07], 0.06, 0.06, 9); g.pipe(C.brown, [[xb - 0.1, y(a), a + 0.06], [xb - 0.3, y(a) - 0.3, a - 0.3], [X1 + 0.1, y(a) - 0.5, ZK + 0.02], [X1 + 0.1, fy, ZK + 0.02]], 0.045, 8)
  // bed before the logs: boulders, a maple, a weeping birch
  p.field(X1 + 0.02, -26.55, 5.3, ZF - 0.2, (x, z) => fy + 0.02 + 0.03 * noise(x * 3, z * 3, 2), C.litter, 0.3); g.solid(X1, 0, -28, 5.4, fy, ZF); p.rocks(12, () => [p.span(4.55, 4.85), fy + 0.03, p.span(-26.4, -24.8)], 0.08, 0.16, [C.whiteRock, paint(MAT.CONCRETE, 0x9cacb0)])
  bare(p, 4.95, fy, -24.95, 2.2, { wood: 0x8c7c70, trunk: 0.022, limbs: 4, depth: 2, spread: 0.6 }); weeping(p, 4.95, fy, -25.95, 1.95); p.bush(5.05, fy + 0.2, -25.5, 0.3, 0.2, 0.3, { n: 420, size: 0.05, colours: [0x9cac54, 0xb0bc64, 0x7c9048], core: 0x485028 }); p.bush(4.8, fy + 0.35, -22.4, 0.36, 0.42, 0.7, { n: 700, size: 0.1, colours: [0xd8dc9c, 0x74945c, 0xb8c47c], core: 0x44552c })
}
/** Small tree grafted on a stem, its twigs hanging to the ground. */
function weeping(p: Plot, x: number, y: number, z: number, h: number) {
  const g = p.g, w = woody(0x8c6c62); g.pipe(w, [[x, y - 0.05, z], [x + 0.03, y + h * 0.5, z], [x, y + h, z]], 0.028, 7)
  for (let i = 0; i < p.many(110); i++) { const a = p.r() * 6.28, L = p.span(0.2, 0.5), D = p.span(0.6, h * 0.95), c = Math.cos(a), s = Math.sin(a); let q: Vec3 = [x, y + h - 0.04, z]; for (let k = 1; k <= 6; k++) { const t = k / 6, n: Vec3 = [x + c * L * Math.sin(Math.min(1, t * 1.6) * 1.57), y + h + 0.16 * Math.sin(Math.min(1, t * 2) * 3.14) - D * Math.max(0, t - 0.2) ** 1.2 * 1.2, z + s * L * Math.sin(Math.min(1, t * 1.6) * 1.57)]; g.tube(w, q, n, 0.006 * (1.2 - t), 0.006 * (1.05 - t) + 0.001, 3, false); q = n } }
}

/** Red shed with a pale blue gable and a roof of grey corrugated sheet, left of the birdhouse. */
export function shed(p: Plot) {
  const g = p.g, x0 = -9.3, x1 = -5.15, z0 = -29.6, z1 = -25.3, zr = (z0 + z1) / 2, y = CAGE - 0.4, e = 14.7, t = 16.5, red = paint(MAT.PLASTER, 0xb03838), blue = paint(MAT.WOOD, 0xa8c4d4)
  g.box(shade(WHITE, 0.9), -10.3, 7, ZK, X0 - 0.02, FIRST + 1.2, -21.45, F.SIDES | F.PY, 0.7); g.solid(-10.3, 0, z0, X0, y, -21.45); p.field(-10.3, z0 - 1.2, X0 - 0.02, z1 + 0.5, (x, z) => y - 0.02 + 0.03 * noise(x, z, 3), C.meadow, 0.5); g.quad(WHITE, -10.3, 9, z1 + 0.5, X0, 9, z1 + 0.5, X0, y, z1 + 0.5, -10.3, y, z1 + 0.5)
  g.box(red, x0, y - 0.3, z0, x1, e, z1, F.SIDES, 0.7); for (let i = 1; i < 5; i++) g.box(shade(red, 0.75), x0 + i * 0.83, y, z1, x0 + i * 0.83 + 0.02, e, z1 + 0.012, F.PZ | F.PX | F.NX); g.solid(x0, 0, z0, x1, e, z1)
  g.at(x1, 0, z1, Math.PI / 2, () => p.boards(blue, 0, z1 - z0, y + 0.8, u => e + (t - e) * (1 - Math.abs(u - (z1 - z0) / 2) / ((z1 - z0) / 2)), 0.004, 0.16, 0.02, 0.004, 0.85, 1.05)); g.poly(red, [[x0, e, z0], [x0, e, z1], [x0, t, zr]])
  g.at(0, 0, z1, 0, () => { p.window(-8.5, -7.6, y + 1.5, y + 2.3, { band: 0.05, sashes: 2, bars: 0, deep: 0.05, dark: true, trim: paint(MAT.WOOD, 0xc0b4a8), frame: paint(MAT.WOOD, 0xc0b4a8) }) })
  const k = (t - e) / (z1 - zr), o = 0.35, s = paint(MAT.CONCRETE, 0x9c9c9a); for (const d of [1, -1]) { const E = zr + d * (z1 - zr + o), c: Vec3[] = [[x0 - 0.2, e - o * k, E], [x1 + 0.35, e - o * k, E], [x1 + 0.35, t, zr], [x0 - 0.2, t, zr]], q = d > 0 ? c : [c[1], c[0], c[3], c[2]]; p.deck(s, C.oldWood, q, 0.07); p.ribs(s, [q[0][0], q[0][1] + 0.005, q[0][2]], [q[1][0], q[1][1] + 0.005, q[1][2]], [q[2][0], q[2][1] + 0.005, q[2][2]], [q[3][0], q[3][1] + 0.005, q[3][2]], 0.17, 0.045) }
  g.box(C.dark, X0 - 0.9, CAGE + 2.7, ZK - 1.2, X0, CAGE + 2.8, ZK + 0.3)
}

/** The steps above the first terrace and the walls beside them. */
export function climb(p: Plot) {
  const g = p.g, { x0, x1, f } = STEPS, L = x0 - 0.12, R = x1 + 0.12, cap = (q: Vec3[]) => p.cope(q, 0.32, 0.07, C.coping, 0.8)
  p.flight({ x0, x1, z0: f[1][0], z1: f[1][1], y0: FIRST, y1: CAGE, n: 12, riser: C.pinkRiser, tile: 2.1, skirt: 0, foot: FIRST - 0.3 }); p.flight({ x0, x1, z0: f[2][0], z1: f[2][1], y0: CAGE, y1: BEDS, n: 15, riser: C.pinkRiser, tile: 2.1, skirt: 0, foot: CAGE - 0.3 })
  p.slabs(x0, f[2][0], x1, f[1][1], CAGE, 0.5, 0.52); g.solid(x0, 0, f[2][0], x1, CAGE, f[1][1]); p.slabs(x0, f[3][0], x1, f[2][1], BEDS, 0.5, 0.52); g.solid(x0, 0, f[3][0], x1, BEDS, f[2][1])
  // white walls stepping up on both sides
  const run = (x: number, pts: P2[], foot: number) => { for (let i = 0; i + 1 < pts.length; i++) p.wall([x, pts[i][0]], [x, pts[i + 1][0]], foot, pts[i][1], pts[i + 1][1], 0.22, WHITE); cap(pts.map((q): Vec3 => [x, q[1], q[0]])) }
  run(L, [[-21.6, CAGE + 0.05], [-24.3, CAGE + 0.05]], FIRST - 0.2); run(L, [[-24.3, CAGE + 0.42], [-25.6, CAGE + 0.42]], CAGE - 0.3); run(L, [[-28.05, 13.75], [-30.6, 14.75]], CAGE)
  run(R, [[-21.45, FIRST + 1.0], [-22.6, FIRST + 1.0]], FIRST - 0.2); run(R, [[-22.6, 11.35], [-23.6, 11.35]], FIRST); run(R, [[-23.6, 12.05], [-25.1, 12.05]], FIRST); run(R, [[-25.1, 13.55], [-29.4, 13.55]], CAGE); run(R, [[-29.4, 14.4], [-30.9, 14.4]], CAGE)
  // the last flight: narrow, of old stones and lumps of concrete, no two alike
  const [a, b] = f[3], n = 13
  for (let i = 0; i < n; i++) { const y = BEDS + ((i + 1) * (TOP - BEDS)) / n, z = mix(a, b, i / n), w = p.span(0.5, 0.66), c = 6.3 + p.span(-0.1, 0.1), q = p.vary(p.pick([C.oldConcrete, C.rock, C.concrete]), 0.75, 1); g.at(c, 0, z, p.span(-0.07, 0.07), () => g.soft(q, -w, y - 0.32, -0.36, w, y - 0.01 * p.r(), 0.02, 0.025, 0.7)); g.solid(c - w, 0, z - 0.3, c + w, y, z) }
  p.field(x0 - 0.1, b - 0.4, 5.75, a + 0.05, (x, z) => mix(BEDS, TOP, smooth(a, b, z)) + 0.05 + 0.05 * noise(x * 4, z * 3, 5), C.litter, 0.3); p.field(6.85, b - 0.4, 7.9, a + 0.05, (x, z) => mix(mix(BEDS, TOP, smooth(a, b, z)), hill(x, z), smooth(7.2, 7.9, x)) + 0.03, C.litter, 0.3); g.quad(C.litter, 5.7, BEDS - 0.2, a, 6.9, BEDS - 0.2, a, 6.9, TOP - 0.25, b - 0.35, 5.7, TOP - 0.25, b - 0.35)
  p.rocks(34, () => { const z = p.span(b, a), l = p.r() < 0.5; return [l ? p.span(5.45, 5.75) : p.span(6.9, 7.2), mix(BEDS, TOP, smooth(a, b, z)), z] }, 0.08, 0.2)
}

/** Right of the steps: cream wall, white wall, brown wall, and the raised beds above them. */
export function beds(p: Plot) {
  const g = p.g, r = p.r, x0 = 7.64, a = -21.5, y1 = 10.95, y2 = 11.45, Y = 13.35, xe = 13.6
  g.box(C.cream, x0, FIRST - 0.3, a - 0.24, 12.55, y1, a, F.ALL, 0.75); g.solid(x0, 0, -25, xe, y1, a); p.cope([[x0, y1, a - 0.12], [12.6, y1, a - 0.12]], 0.36, 0.07, C.coping, 0.85); for (const [x, y] of [[8.4, 9.95], [10.1, 9.75], [11.5, 10.3]]) g.tube(C.dark, [x, y, a], [x, y, a + 0.006], 0.03, 0.03, 10)
  const wire = paint(MAT.METAL, 0x4c7058); for (let i = 0; i < 12; i++) g.tube(wire, [8.0 + i * 0.13, 9.95, a + 0.05], [8.0 + i * 0.13, 10.8, a + 0.05], 0.0025, 0.0025, 3, false); for (let i = 0; i < 7; i++) g.tube(wire, [7.95, 9.97 + i * 0.135, a + 0.05], [9.5, 9.97 + i * 0.135, a + 0.05], 0.0025, 0.0025, 3, false)
  p.field(x0, -23.4, xe, a - 0.24, (x, z) => y1 - 0.06 + 0.03 * noise(x * 2, z * 2, 3), C.litter, 0.4); g.box(WHITE, x0, y1 - 0.2, -23.6, 13.4, y2 + 0.12, -23.42, F.ALL, 0.75); p.cope([[x0, y2 + 0.12, -23.51], [13.4, y2 + 0.12, -23.51]], 0.28, 0.06, C.coping, 0.8); p.field(x0, -25, xe, -23.6, (x, z) => y2 + 0.03 * noise(x * 2, z * 2, 3), C.litter, 0.4); g.solid(x0, 0, -25, xe, y2, -23.6)
  // brown wall of wide panels, pale coping
  const br = paint(MAT.RENDER, 0x6c4a44); for (let i = 0; i < 4; i++) g.box(shade(br, 0.97 + 0.04 * (i % 2)), 7.86, y2 - 0.15 + i * 0.54, -25.3, 13.3, y2 - 0.15 + (i + 1) * 0.54 - 0.014, -25, F.ALL, 0.92); g.box(shade(br, 0.55), 7.86, y2 - 0.15, -25.28, 13.288, Y + 0.02, -25.012, F.PZ | F.PX); g.solid(x0, 0, -30.4, xe, Y, -25); p.cope([[7.64, Y + 0.03, -25.14], [13.36, Y + 0.03, -25.14]], 0.42, 0.07, C.coping, 0.9); g.box(WHITE, 7.52, y2 - 0.2, -25.32, 7.88, Y + 0.03, -24.99, F.ALL, 0.8)
  pagoda(p, 12.1, y1 + 0.07, a - 0.12); p.bush(8.7, y2 + 0.3, -24.3, 0.5, 0.32, 0.4, { n: 1900, size: 0.06, colours: [0x54683c, 0x647848, 0x485c34], core: 0x303c22 }); p.bush(10.4, y1 + 0.42, -22.5, 0.55, 0.42, 0.45, { n: 900, size: 0.08, colours: [0xd8dcb0, 0x7c9468, 0xb8c490], core: 0x44543a }); p.bush(11.2, y1 + 0.28, -22.7, 0.36, 0.3, 0.32, { n: 420, size: 0.09, colours: [0x84a058, 0x74904c], core: 0x3c4c2a })
  { const x = 9.15, z = -24.2; bare(p, x, y2, z, 1.9, { wood: 0x94806f, trunk: 0.02, limbs: 4, depth: 3, spread: 0.5 }); for (let i = 0; i < 3; i++) { const b = i * 2.094; g.tube(C.pale, [x + Math.cos(b) * 0.24, y2, z + Math.sin(b) * 0.24], [x + Math.cos(b) * 0.24, y2 + 1.15, z + Math.sin(b) * 0.24], 0.022, 0.022, 6); const c = b + 2.094; g.tube(C.pale, [x + Math.cos(b) * 0.24, y2 + 1.05, z + Math.sin(b) * 0.24], [x + Math.cos(c) * 0.24, y2 + 1.05, z + Math.sin(c) * 0.24], 0.014, 0.014, 5) } }
  p.block(C.darkWood, 11.9, y2 - 0.02, -24.8, 13.0, y2 + 0.42, -24.2, F.ALL, 0.7, C.bed); p.stems(12.4, y2 + 0.4, -24.5, 0.5, 0.35, 20, 0xb07458); bare(p, 12.7, y1, -22.7, 2.5, { wood: 0x8c8278, trunk: 0.03, limbs: 4, depth: 3 }); { const t = paint(MAT.METAL, 0x2c8c84); for (const x of [11.3, 12.5, 13.6]) g.pipe(t, [[x, Y, -26.1], [x, Y + 1.2, -26.1], [x, Y + 1.6, -26.6], [x, Y + 1.2, -27.1], [x, Y, -27.1]], 0.012, 5); for (const [h, z] of [[1.2, -26.1], [1.6, -26.6], [1.2, -27.1]]) g.tube(t, [11.3, Y + h, z], [13.6, Y + h, z], 0.012, 0.012, 5) }
  // ---- raised beds
  p.field(x0, -30.45, 14.4, -25.3, (x, z) => mix(Y + 0.02 * noise(x * 2, z * 2, 5), land(x, z), smooth(13.3, 14.4, x)), (x, z) => (noise(x, z, 21) > 0.2 ? C.lawn : C.litter), 0.4); p.litter(520, () => { const x = p.span(7.8, 13.2), z = p.span(-30.3, -25.5); return [x, Y + 0.02, z] }, 0.05)
  for (let i = 0; i < 9; i++) { const x = 8.2 + i * 0.58, z = -25.75; p.bush(x, Y + 0.2, z, 0.29, 0.18, 0.2, { n: 420, size: 0.05, colours: [0x9ca494, 0x8c9484, 0xacb09c, 0xb4a488], core: 0x5c6450, up: 1 }) }
  { // frame of hollow blocks round dark soil
    const q = paint(MAT.CONCRETE, 0xc8cacc), b = [8.05, -28.55, 12.7, -26.75], block = (x: number, z: number, along: boolean) => { const c = p.vary(q, 0.82, 1), L = 0.245, W = 0.1; const s = (u0: number, v0: number, u1: number, v1: number) => (along ? g.box(c, x + u0, Y - 0.05, z + v0, x + u1, Y + 0.2, z + v1, F.ALL, 0.75) : g.box(c, x + v0, Y - 0.05, z + u0, x + v1, Y + 0.2, z + u1, F.ALL, 0.75)); s(-L, -W, L, -W + 0.035); s(-L, W - 0.035, L, W); for (const u of [-L, -0.018, L - 0.035]) s(u, -W + 0.035, u + 0.036, W - 0.035) }
    for (let x = b[0] + 0.25; x < b[2]; x += 0.5) for (const z of [b[1], b[3]]) block(x, z, true); for (let z = b[1] + 0.35; z < b[3] - 0.1; z += 0.5) for (const x of [b[0], b[2]]) block(x, z, false)
    p.field(b[0] + 0.1, b[1] + 0.1, b[2] - 0.1, b[3] - 0.1, (x, z) => Y + 0.09 + 0.02 * noise(x * 4, z * 4, 2), shade(C.soil, 0.6), 0.3); g.solid(b[0], Y, b[1], b[2], Y + 0.18, b[3]); for (let i = 0; i < 26; i++) p.bush(p.span(8.4, 12.4), Y + 0.13, p.span(-28.3, -27), 0.1, 0.06, 0.1, { n: 26, size: 0.07, colours: [0x8cb058, 0x9cc068, 0x7ca04c] })
  }
  g.at(10.4, Y, -29.55, 0, () => { const w = paint(MAT.WOOD, 0x7c5c48); for (let i = 0; i < 3; i++) g.box(p.vary(w, 0.8, 1.1), -0.85, 0.42, -0.2 + i * 0.13, 0.85, 0.46, -0.09 + i * 0.13); for (let i = 0; i < 2; i++) p.beam(p.vary(w), [-0.85, 0.62 + i * 0.17, -0.27 - i * 0.05], [0.85, 0.62 + i * 0.17, -0.27 - i * 0.05], 0.03, 0.12); for (const s of [-0.65, 0.65]) { p.beam(C.dark, [s, 0, 0.18], [s, 0.42, -0.2], 0.05, 0.05); p.beam(C.dark, [s, 0, -0.25], [s, 0.9, -0.33], 0.05, 0.05); p.beam(C.dark, [s, 0.41, -0.25], [s, 0.41, 0.2], 0.04, 0.04) } g.solid(-0.85, 0, -0.35, 0.85, 0.46, 0.2) })
  // dry stone wall with ivy, the cherry above it
  { // lumps of pale limestone, piled as they came
    const pale = [C.whiteRock, C.whiteRock, C.rock, paint(MAT.CONCRETE, 0xe4d4b4), paint(MAT.CONCRETE, 0xd8ccbc)]
    p.block(C.bed, 7.8, Y - 0.1, -30.75, 13.15, Y + 0.78, -30.52, F.SIDES | F.PY, 0.5, C.bed); g.solid(7.7, 0, -30.8, 13.2, Y + 0.9, -30.3)
    for (let j = 0; j < 5; j++) for (let x = 7.75 + 0.1 * (j % 2); x < 13.15; ) { const s = p.span(0.11, 0.2) * (j ? 1 : 1.15); p.rock(x + s * 0.8, Y - 0.06 + j * 0.185 + p.span(-0.03, 0.03), -30.5 + 0.05 * (4 - j) * 0.6 + p.span(-0.04, 0.04), s, p.vary(p.pick(pale), 0.8, 1.05), 0.8, r() < 0.5 ? 5 : 6, true); x += s * 1.35 }
  } ivy(p, 1500, () => { const x = 7.7 + 5.4 * r() ** 1.6, y = Y + p.span(0, 0.95); return noise(x * 1.3, y * 2, 8) > -0.05 ? [[x, y, -30.33], [0, 0.35, 1]] : null }); p.rocks(8, () => [p.span(7.7, 8.6), Y, p.span(-30.2, -29.8)], 0.16, 0.3, [C.rock, C.whiteRock])
}

/** Little temple of clay. */
function pagoda(p: Plot, x: number, y: number, z: number) {
  const c = paint(MAT.PLASTER, 0xc87848), roof = (h: number, r: number) => p.g.lathe(c, x, z, [[r, h], [r * 1.02, h + 0.015], [r * 0.55, h + 0.07], [r * 0.3, h + 0.1]], 6)
  p.rnd(); p.g.lathe(c, x, z, [[0.17, y], [0.17, y + 0.04], [0.12, y + 0.06]], 6); for (let i = 0; i < 6; i++) { const a = i * 1.047; p.g.tube(c, [x + Math.cos(a) * 0.1, y + 0.05, z + Math.sin(a) * 0.1], [x + Math.cos(a) * 0.1, y + 0.2, z + Math.sin(a) * 0.1], 0.02, 0.02, 6) } roof(y + 0.2, 0.21); p.g.lathe(c, x, z, [[0.07, y + 0.28], [0.07, y + 0.36]], 6); roof(y + 0.35, 0.14); p.ball(c, x, y + 0.47, z, 0.03, 8)
}

const IVY = [0x4c6838, 0x5c7844, 0x3c5830, 0x6c8850, 0x54703c]
const ivy = (p: Plot, n: number, at: () => [Vec3, Vec3] | null) => p.cover(n, at, 0.085, IVY)

/** The mound of ivy above the birdhouse, barrel and wall beside the steps, slope above the beds, bees. */
export function slopes(p: Plot) {
  const g = p.g, r = p.r, Y = 13.35
  p.field(-5.2, -35.6, 5.35, ZR, (x, z) => (z > -30.75 ? CAGE + 0.02 : mound(x, z)), C.litter, 0.35); p.field(-10.4, -35.6, -5.2, -30.8, (x, z) => mix(mound(x, z), land(x, z), smooth(-9.4, -10.4, x)), C.meadow, 0.45); for (let i = 0; i < 6; i++) g.solid(-5, 0, -31.5 - i * 0.7, 5.3, mound(0, -31.8 - i * 0.7), -30.8 - i * 0.7)
  const up = (x: number, z: number): Vec3 => [-(mound(x + 0.1, z) - mound(x - 0.1, z)) / 0.2, 1, -(mound(x, z + 0.1) - mound(x, z - 0.1)) / 0.2]
  ivy(p, 13000, () => { const x = p.span(-4.6, 5.3), z = p.span(-35.5, -30.8); return noise(x * 0.7, z * 0.7, 15) < -0.32 ? null : [[x, mound(x, z) + 0.05 + 0.06 * r(), z], up(x, z)] }); p.litter(900, () => { const x = p.span(-4.8, 5.3), z = p.span(-35.5, -30.8); return [x, mound(x, z) + 0.12, z] }, 0.07)
  for (let i = 0; i < p.many(70); i++) { const x = p.span(-4.6, 5), z = p.span(-35, -31); p.grass(x, mound(x, z), z, p.span(0.15, 0.3), 0.18, 8, [0xb8b870, 0x9cac5c], MAT.GRASS) }
  barrel(p, 4.75, 14.05, -30.95, 0.62); g.box(C.oldConcrete, 4.35, 13.2, -31.3, 5.2, 14.05, -30.5, F.NOBOTTOM, 0.7); g.solid(4.35, 0, -31.3, 5.2, 15, -30.5); g.lathe(paint(MAT.PLASTER, 0x2c2e30), 5.05, -30.55, [[0.1, 14.05], [0.11, 14.25], [0.1, 14.28]], 10)
  g.pipe(C.bronze, [[5.3, TOP + 2.3, -36.3], [5.3, TOP + 1.0, -36.25], [5.2, TOP + 0.55, -35.7], [4.95, 15.05, -31.35], [4.85, 14.98, -31.0]], 0.04, 8)
  bare(p, 2.1, mound(2.1, -32.2), -32.2, 5.2, { wood: 0x9c948c, trunk: 0.075, limbs: 5, depth: 4, spread: 0.6, up: 0.35 }); bare(p, -1.6, mound(-1.6, -33), -33, 4.6, { wood: 0x948a80, trunk: 0.07, limbs: 5, depth: 4, spread: 0.7 }); g.tube(C.bark, [3.4, mound(3.4, -31.4) - 0.1, -31.4], [3.42, mound(3.4, -31.4) + 1.1, -31.42], 0.1, 0.08, 9, true, 0.7)
  // ---- slope above the beds
  const h = (x: number, z: number) => mix(hill(x, z), land(x, z), Math.max(smooth(13, 14.4, x), smooth(-42, -45, z)))
  p.field(7.85, -45, 14.4, -30.55, (x, z) => (z > -30.8 ? Y + 0.3 : h(x, z)), (x, z) => (noise(x * 0.8, z * 0.8, 22) > 0.1 ? C.meadow : C.litter), 0.4); for (let i = 0; i < 8; i++) g.solid(7.8, 0, -31.4 - i, 14.4, h(10, -31.4 - i), -30.4 - i)
  for (let i = 0; i < p.many(420); i++) { const x = p.span(7.9, 14.2), z = p.span(-44, -31); p.grass(x, h(x, z), z, p.span(0.12, 0.4), 0.22, 9, [0xd0c090, 0xb8a878, 0xa8b068, 0xc4b080]) } p.rocks(p.many(120), () => { const x = p.span(7.9, 13.5), z = r() < 0.5 ? p.span(-33, -31) : p.span(-40, -31); return [x, h(x, z), z] }, 0.07, 0.24, [C.rock, C.whiteRock]); p.litter(500, () => { const x = p.span(8, 14), z = p.span(-43, -31); return [x, h(x, z) + 0.02, z] }, 0.06)
  bare(p, 9.0, h(9, -31.5), -31.5, 4.3, { wood: 0x5c4a40, trunk: 0.12, limbs: 6, depth: 4, spread: 0.95, up: 0.22 }); g.solid(8.85, Y, -31.65, 9.15, Y + 2, -31.35)
  for (const [x, z] of [[8.4, -31.2], [10.2, -31.3], [11.7, -31.4]]) p.stems(x, h(x, z), z, 0.8, 0.7, 26, 0xb0503c); p.stump(12.2, h(12.2, -34), -34, 0.7, 0.24, 0x8c7c70); g.tube(C.bark, [11.2, h(11.2, -33.6) - 0.1, -33.6], [11.24, h(11.2, -33.6) + 1.5, -33.6], 0.04, 0.04, 7); p.ball(paint(MAT.PLASTER, 0x9cb0bc), 11.24, h(11.2, -33.6) + 1.58, -33.6, 0.09, 12)
  for (const [x, z, s] of [[12.4, -36.5, 1.0], [9.9, -42.5, 1.3], [13.2, -33.2, 0.8]]) p.bush(x, h(x, z) + 0.55 * s, z, 0.7 * s, 0.62 * s, 0.65 * s, { n: 1500, size: 0.11, colours: [0x4c6844, 0x5c7850, 0x3c583a], core: 0x2c3a26 })
  // second flight: kerbs and blocks of concrete leading on into the wood
  for (let i = 0; i < 11; i++) { const z = -36.4 - i * 0.55, x = 7.6 + i * 0.16 + p.span(-0.08, 0.08), y = mix(TOP, h(9.2, -42.2), i / 11) + 0.12; g.at(x, y, z, -0.12 + p.span(-0.1, 0.1), () => g.soft(p.vary(C.oldConcrete, 0.8, 1.05), -0.55, -0.4, -0.3, 0.55, 0, 0.05, 0.03, 0.7)) } for (const [x, z, a] of [[8.5, -37.1, 0.3], [6.9, -38, -0.2], [8.8, -39.3, 0.15]]) g.at(x, h(Math.max(8, x), z), z, a, () => g.soft(p.vary(C.oldConcrete), -0.5, -0.3, -0.07, 0.5, 0.35, 0.07, 0.02, 0.7)); g.tube(C.white, [8.0, h(8, -36.6), -36.6], [8.05, h(8, -36.6) + 1.2, -36.65], 0.035, 0.03, 8)
  bees(p, 13.3, h(13.3, -38.9), -38.9)
}

/** Green water barrel tapering downwards. */
export function barrel(p: Plot, x: number, y: number, z: number, h: number) {
  const g = p.g, c = paint(MAT.PLASTER, 0x6c9080), s = h * 0.36, ring = (k: number, Y: number, i: number): Vec3 => { const q = [[1, 1], [1, -1], [-1, -1], [-1, 1]][i % 4]; return [x + q[0] * s * k, Y, z + q[1] * s * k] }
  p.rnd(); const lv = [[0.78, 0], [0.86, h * 0.35], [0.9, h * 0.37], [0.98, h * 0.88], [1.06, h * 0.9], [1.06, h * 0.96], [1.12, h * 0.97], [1.12, h * 1.02], [0.7, h * 1.08]]; for (let j = 0; j + 1 < lv.length; j++) for (let i = 0; i < 4; i++) g.quad(c, ...ring(lv[j][0], y + lv[j][1], i), ...ring(lv[j][0], y + lv[j][1], i + 1), ...ring(lv[j + 1][0], y + lv[j + 1][1], i + 1), ...ring(lv[j + 1][0], y + lv[j + 1][1], i), 0.85); g.poly(c, [0, 1, 2, 3].map(i => ring(0.7, y + h * 1.08, i))); g.solid(x - s, y, z - s, x + s, y + h, z + s)
}

/** House of the bees: coloured boxes in two rows on red legs. */
function bees(p: Plot, x: number, y: number, z: number) {
  p.g.at(x, y, z, 0.12, () => { const g = p.g, L = 3.2, red = paint(MAT.METAL, 0x7c2c28), col = [0xe8b820, 0xe87c28, 0x3c8c44, 0xd02c50, 0x2468c0, 0xb0c040]; for (const a of [-1.2, 1.2]) for (const b of [-0.35, 0.35]) g.tube(red, [a, -0.3, b], [a, 0.75, b], 0.04, 0.04, 6); g.box(red, -L / 2, 0.68, -0.45, L / 2, 0.76, 0.5)
    g.box(paint(MAT.PLASTER, 0x3c3430), -L / 2, 0.76, -0.45, L / 2, 1.95, 0.3, F.ALL, 0.9); for (let i = 0; i < 6; i++) { const a = -L / 2 + (i * L) / 6; g.box(p.vary(paint(MAT.PLASTER, col[i]), 0.95, 1.05), a + 0.01, 1.32, 0.3, a + L / 6 - 0.01, 1.93, 0.34, F.ALL & ~F.NZ); if (i > 3) g.box(paint(MAT.PLASTER, [0x2468c0, 0xb0c040][i - 4]), a + 0.01, 0.95, 0.3, a + L / 6 - 0.01, 1.28, 0.33, F.ALL & ~F.NZ); else g.box(paint(MAT.PLASTER, 0x1c1a1a), a + 0.03, 0.9, 0.3, a + L / 6 - 0.03, 1.28, 0.303, F.PZ); g.box(paint(MAT.PLASTER, 0xf0ece4), a + 0.02, 0.8, 0.3, a + L / 6 - 0.02, 0.9, 0.42, F.ALL & ~F.NZ) }
    g.box(paint(MAT.PLASTER, 0xe8b820), -L / 2 - 0.02, 0.76, -0.45, -L / 2, 1.95, 0.32, F.NX | F.PZ); p.deck(C.dark, red, [[-L / 2 - 0.15, 2.0, 0.55], [L / 2 + 0.15, 2.0, 0.55], [L / 2 + 0.15, 2.12, -0.6], [-L / 2 - 0.15, 2.12, -0.6]], 0.05); g.solid(-L / 2, 0, -0.45, L / 2, 2, 0.4) })
}

/** The red hut at the top. */
export function hut(p: Plot) {
  const g = p.g, r = p.r, x0 = 0.3, x1 = 5.1, z0 = -39.4, z1 = -36.5, zr = -37.95, y = TOP, e = 18.86, t = 19.96, red = paint(MAT.WOOD, 0xbc6f70), W = x1 - x0, D = z1 - z0
  // ground around it, running into the hill
  const h = (x: number, z: number) => mix(y + 1.2 * smooth(-39.6, -44, z) + 0.03 * noise(x, z, 6), land(x, z), Math.max(smooth(-43, -45, z), smooth(-8.5, -10.4, x)))
  p.field(-10.4, -45, 7.9, -35.6, h, (x, z) => (noise(x * 0.7, z * 0.7, 23) > 0.22 ? C.meadow : noise(x * 0.9, z * 0.9, 29) > 0.1 ? C.bed : C.litter), 0.45); g.solid(-10.4, 0, -45, 7.9, y, -35.6); p.litter(500, () => { const x = p.span(-9, 7.8), z = p.span(-44, -35.7); return [x, h(x, z) + 0.01, z] }, 0.06); for (let i = 0; i < p.many(260); i++) { const x = p.span(-9.5, 7.6), z = p.span(-44, -35.8); if (x > -0.2 && x < 6.4 && z < -36 && z > -41.8) continue; p.grass(x, h(x, z), z, p.span(0.1, 0.32), 0.2, 9, [0xc8b888, 0xa8b068, 0xb8a878]) }
  g.box(C.oldConcrete, x0 - 0.06, y - 0.3, z0 - 0.06, x1 + 0.06, y + 0.12, z1 + 0.06, F.NOBOTTOM, 0.7); g.solid(x0, 0, z0, x1, e, z1); g.box(shade(red, 0.4), x0, y, z0, x1, e, z1, F.SIDES)
  const gable = (u: number) => e + (t - e) * (1 - Math.abs(u - D / 2) / (D / 2)), peel = (a: number, b: number, lo: number | ((u: number) => number), hi: number | ((u: number) => number), q = red) => p.boards(q, a, b, lo, hi, 0.004, 0.15, 0.024, 0.005, 0.62, 1.12)
  g.at(x0, 0, z1, 0, () => { peel(0, 0.62, y + 0.1, e); peel(0.62, 2.5, y + 0.1, y + 1.1); peel(0.62, 2.5, y + 2.08, e); peel(2.5, 3.0, y + 0.1, e); peel(3.0, 3.6, y + 0.1, y + 1.25); peel(3.0, 3.6, y + 1.95, e); peel(3.6, W, y + 0.1, e); const f = paint(MAT.WOOD, 0xd8d0c0); p.window(0.62, 2.5, y + 1.1, y + 2.08, { sashes: 3, bars: 1, band: 0.05, deep: 0.08, dark: true, frame: f, trim: f }); p.window(3.0, 3.6, y + 1.25, y + 1.95, { sashes: 1, bars: 0, band: 0.05, deep: 0.08, dark: true, frame: f, trim: f }) }); g.at(x1, 0, z0, Math.PI, () => peel(0, W, y + 0.1, e)); g.at(x0, 0, z0, -Math.PI / 2, () => { peel(0, D, y + 0.1, e); peel(0, D, e, gable, C.greyWood) })
  // gable towards the steps: door of dark planks, above it pale boards with a scalloped edge
  g.at(x1, 0, z1, Math.PI / 2, () => { const d0 = 0.95, d1 = 1.85, brown = paint(MAT.WOOD, 0x6c4438); peel(0, d0 - 0.06, y + 0.1, e); peel(d1 + 0.06, D, y + 0.1, e); peel(d0, d1, y + 2.06, e); p.boards(brown, d0, d1, y + 0.12, y + 2.02, 0.004, 0.15, 0.03, 0.006, 0.75, 1.1); for (const [a, b] of [[d0 - 0.06, d0], [d1, d1 + 0.06]]) g.box(p.vary(red, 0.7, 0.9), a, y + 0.1, 0, b, y + 2.08, 0.05, F.ALL & ~F.NZ); for (const q of [0.35, 1.7]) g.box(C.steel, d1 - 0.55, y + q, 0.034, d1 + 0.02, y + q + 0.045, 0.044); g.box(C.dark, d0 + 0.06, y + 1.0, 0.034, d0 + 0.1, y + 1.12, 0.06)
    p.boards(paint(MAT.CONCRETE, 0xe8dfd6), -0.04, D + 0.04, u => e - 0.09 + 0.03 * Math.cos(u * 42), u => gable(Math.min(D, Math.max(0, u))), 0.01, 0.15, 0.024, 0.005, 0.62, 1.12) })
  // roof of old grey shingles
  const o = 0.4, k = (t - e) / (z1 - zr), xa = x0 - 0.3, xb = x1 + 0.4; for (const d of [1, -1]) { const E = zr + d * (z1 - zr + o), Q = e - o * k + 0.08, c: Vec3[] = [[xa, Q, E], [xb, Q, E], [xb, t + 0.1, zr], [xa, t + 0.1, zr]], q = d > 0 ? c : [c[1], c[0], c[3], c[2]]; p.deck(C.oldWood, C.oldWood, q, 0.08); for (let j = 0; j < 9; j++) for (let i = 0; i < 24; i++) { const a = i / 24, b = (i + 1) / 24, lo = j / 9, hi = Math.min(1, (j + 1.05) / 9), at = (u: number, v: number, l: number): Vec3 => [mix(q[0][0], q[1][0], u), mix(q[0][1], q[3][1], v) + l, mix(q[0][2], q[3][2], v)]; const s = p.vary(paint(MAT.ASPHALT, 0xb4b0a4), 0.75, 1.12); g.quad(s, ...at(a, lo, 0.02), ...at(b - 0.002, lo, 0.02), ...at(b - 0.002, hi, 0.006), ...at(a, hi, 0.006)); g.quad(s, ...at(a, lo, 0), ...at(b - 0.002, lo, 0), ...at(b - 0.002, lo, 0.02), ...at(a, lo, 0.02), 0.6) } }
  g.box(paint(MAT.ASPHALT, 0xa09c90), xa, t + 0.09, zr - 0.1, xb, t + 0.14, zr + 0.1); g.tube(C.bronze, [xa, e - 0.05, z1 + o + 0.05], [xb, e - 0.05, z1 + o + 0.05], 0.055, 0.055, 9); g.pipe(C.bronze, [[xb - 0.12, e - 0.08, z1 + o + 0.04], [xb - 0.14, e - 0.35, z1 + 0.18], [x1 + 0.1, e - 0.6, z1 + 0.1], [x1 + 0.12, TOP + 1.2, z1 + 0.12]], 0.04, 8)
  // barrel on blocks, cans, the lean-to behind
  for (const s of [-0.22, 0.22]) g.box(p.vary(C.oldConcrete), 5.45, y, -38.95 + s - 0.1, 5.95, y + 0.42, -38.95 + s + 0.1, F.NOBOTTOM, 0.7); barrel(p, 5.7, y + 0.42, -38.95, 1.0); g.lathe(paint(MAT.PLASTER, 0x34444c), 6.15, -38.45, [[0.13, y], [0.14, y + 0.24], [0.07, y + 0.3], [0.06, y + 0.35]], 12); g.lathe(paint(MAT.PLASTER, 0x34363a), 6.2, -39.35, [[0.14, y], [0.19, y + 0.3], [0.175, y + 0.3], [0.13, y + 0.04]], 14)
  { const a = -39.45, b = -41.6, sheet = paint(MAT.METAL, 0xb07848); p.ribs(sheet, [x1 - 0.6, y + 0.1, b], [1.8, y + 0.1, b], [1.8, y + 1.7, b], [x1 - 0.6, y + 1.7, b], 0.1, 0.02, true); p.ribs(sheet, [x1 - 0.6, y + 0.1, a - 0.9], [x1 - 0.6, y + 0.1, b], [x1 - 0.6, y + 1.7, b], [x1 - 0.6, y + 1.95, a - 0.9], 0.1, 0.02, true); for (let i = 0; i < 6; i++) p.deck(p.vary(paint(MAT.METAL, p.pick([0x5c6c68, 0x6c4c40, 0x4c5458]))), C.oldWood, [[1.6 + i * 0.52, y + 1.72 + 0.02 * r(), b - 0.2], [2.1 + i * 0.52, y + 1.72 + 0.02 * r(), b - 0.2], [2.1 + i * 0.52, y + 2.25, a], [1.6 + i * 0.52, y + 2.25, a]], 0.03); g.solid(1.8, y, b, x1 - 0.6, y + 2, a) }
  for (const [x, z] of [[5.5, -35.9], [4.9, -36.05], [4.2, -35.9], [6.1, -36.6], [6.2, -37.4]]) p.rock(x, y - 0.04, z, 0.3, C.oldConcrete, 0.2, 8)
  // concrete walls and evergreens above
  p.wall([-3.5, -42.9], [4.5, -43.4], y, y + 2.6, y + 2.4, 0.2, C.oldConcrete); p.forest.put(g, 'fir', -1.9, -41.6, h(-1.9, -41.6) - 0.1, 0.66, 70); p.forest.put(g, 'fir', 6.6, -43.2, h(6.6, -43.2) - 0.1, 0.42, 70); p.bush(6.4, h(6.4, -41) + 0.6, -41, 0.85, 0.8, 0.75, { n: 1500, size: 0.12, colours: [0x54704c, 0x647f54, 0x44603c], core: 0x2c3a26 })
  bare(p, -3.8, h(-3.8, -37.4), -37.4, 5.6, { wood: 0x8c8078, trunk: 0.08, limbs: 5, depth: 4 }); bare(p, -6.8, h(-6.8, -39), -39, 6.2, { wood: 0x887c74, trunk: 0.09, limbs: 5, depth: 4 })
  void PLOT; void LAWN; void AGG
}
