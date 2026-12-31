import type { Vec3 } from '../../contracts'
import { F, MAT, noise, paint, shade } from '../geo'
import { C, mix, smooth, type Plot } from './kit'
import { BEDS, CAGE, DAISY, FIRST, GARAGE_STEPS, LAWN, PAD, PATIO, TOP, hill, land, right } from './plan'

/** Left of the boundary: the neighbours' pavilion with curtains above a wall of logs, their red-roofed house, vines. */
export function west(p: Plot) {
  const g = p.g, r = p.r, white = paint(MAT.FABRIC, 0xf0eeea), post = paint(MAT.WOOD, 0xb87a48)
  { // wall of upright logs, the pavilion on the terrace behind it
    const x0 = -14.6, x1 = -10.9, z = -13.4, y = 9.5, b = 6.6
    for (let x = x0; x < x1; x += 0.17) { p.rnd(); g.tube(p.vary(paint(MAT.WOOD, 0xc87c48), 0.8, 1.08), [x, b, z], [x, y - 0.1, z], 0.085, 0.085, 9, true, 0.6) } g.solid(x0, 0, -17.6, x1, y, z)
    for (let q = z; q > -17.6; q -= 0.17) { p.rnd(); g.tube(p.vary(paint(MAT.WOOD, 0xc87c48), 0.8, 1.08), [x1, b, q], [x1, y - 0.1, q], 0.085, 0.085, 9, true, 0.6) }
    p.slabs(x0, -17.6, x1, z, y, 0.5, 0.5)
    const h = 2.35, X = [x0 + 0.25, x1 - 0.2], Z = [-17.3, z - 0.2]
    for (const x of X) for (const q of Z) { p.beam(post, [x, y, q], [x, y + h, q], 0.13, 0.13); g.solid(x - 0.07, y, q - 0.07, x + 0.07, y + h, q + 0.07) }
    for (const q of Z) p.beam(post, [X[0] - 0.2, y + h, q], [X[1] + 0.2, y + h, q], 0.1, 0.16); for (const x of X) p.beam(post, [x, y + h - 0.004, Z[0] - 0.2], [x, y + h - 0.004, Z[1] + 0.2], 0.1, 0.16)
    // drawn curtains, gathered at the posts
    const drape = (a: Vec3, u: Vec3, w: number) => { const n = Math.round(w / 0.035), m = 5, P: Vec3[] = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const s = (i / n) * w * (1 - 0.35 * Math.sin((j / m) * 3.14) ** 2), f = 0.035 * Math.sin(i * 1.9) * (0.5 + 0.5 * (1 - j / m)); P.push([a[0] + u[0] * s - u[2] * f, a[1] + 0.05 + (j / m) * (h - 0.12), a[2] + u[2] * s + u[0] * f]) } p.rnd(); g.sheet(n + 1, m + 1, P, () => white); const Q: Vec3[] = []; for (let j = 0; j <= m; j++) for (let i = n; i >= 0; i--) Q.push(P[j * (n + 1) + i]); g.sheet(n + 1, m + 1, Q, () => white) }
    for (const x of X) { drape([x, y, Z[1]], [0, 0, -1], 0.7); drape([x, y, Z[0]], [0, 0, 1], 0.7) } drape([X[0], y, Z[1]], [1, 0, 0], 0.75); drape([X[1], y, Z[1]], [-1, 0, 0], 0.75)
    const t = paint(MAT.ASPHALT, 0x8c4438), cx = (X[0] + X[1]) / 2, cz = (Z[0] + Z[1]) / 2, e = y + h + 0.05, c: Vec3[] = [[X[0] - 0.45, e, Z[1] + 0.45], [X[1] + 0.45, e, Z[1] + 0.45], [X[1] + 0.45, e, Z[0] - 0.45], [X[0] - 0.45, e, Z[0] - 0.45]], top: Vec3 = [cx, e + 1.15, cz]
    for (let i = 0; i < 4; i++) { g.poly(shade(t, 0.92 + 0.06 * i), [c[i], c[(i + 1) % 4], top]); g.poly(C.darkWood, [c[(i + 1) % 4], c[i], top], 0.4) } g.solid(X[0], e, Z[0], X[1], e + 0.8, Z[1])
  }
  { // house with a red roof behind the shop
    const x0 = -17.6, x1 = -11.0, z0 = -24.4, z1 = -19.4, b = 8, e = 13.1, t = 15.3, zr = (z0 + z1) / 2, wall = paint(MAT.RENDER, 0xd89a88)
    g.box(wall, x0, b, z0, x1, e, z1, F.SIDES, 0.7); g.solid(x0, 0, z0, x1, e, z1); g.poly(wall, [[x1, e, z1], [x1, e, z0], [x1, t, zr]]); g.poly(wall, [[x0, e, z0], [x0, e, z1], [x0, t, zr]])
    g.at(x1, 0, zr, Math.PI / 2, () => p.window(-0.6, 0.6, 11.2, 12.4, { sashes: 2, bars: 1, band: 0.1, dark: true })); g.at(0, 0, z1, 0, () => { for (const x of [-16.2, -13.4]) p.window(x, x + 1.2, 11, 12.3, { sashes: 2, bars: 1, band: 0.1, dark: true }) })
    const red = paint(MAT.ROOF_TILE, 0xb8685a), o = 0.45, k = (t - e) / (z1 - zr)
    for (const d of [1, -1]) { const E = zr + d * (z1 - zr + o), q: Vec3[] = [[x0 - 0.3, e - o * k + 0.1, E], [x1 + 0.3, e - o * k + 0.1, E], [x1 + 0.3, t + 0.1, zr], [x0 - 0.3, t + 0.1, zr]]; p.deck(red, C.brown, d > 0 ? q : [q[1], q[0], q[3], q[2]], 0.14) }
    g.box(paint(MAT.RENDER, 0xc87868), -14.8, 9, -29.6, -10.75, 13.4, -29.3, F.ALL, 0.7); g.box(paint(MAT.BRICKWORK, 0xe8a890), -13, 9, -33.6, -10.8, 15.4, -31.6, F.SIDES | F.PY, 0.7)
  }
  for (let i = 0; i < p.many(120); i++) { const x = p.span(-20, -10.6), z = p.span(-19, -9.5); if (x > -15 && z < -13 && z > -18) continue; p.grass(x, land(x, z), z, p.span(0.1, 0.35), 0.25, 8, [0xb8c088, 0xc8b888]) } void r
}

/** Old vineyards on both sides: narrow beds held by low walls of stone, paths leading up between them. */
export function vineyards(p: Plot) {
  const g = p.g, r = p.r, stone = [0xc8bca4, 0xb4a890, 0xd8ccb4, 0xa49a88], ground = [C.bed, C.bed, C.litter, C.meadow, paint(MAT.DIRT, 0xa89478)]
  for (const [x0, x1, z0, z1] of [[-46, -31.5, -14, -52], [-30.4, -19.6, -26, -52], [-18.6, -10.9, -35.5, -52], [15.2, 26.4, -26, -52], [27.6, 40, -14, -52]]) for (let z = z0; z > z1; z -= p.span(2.9, 3.4)) {
    const n = Math.round((x1 - x0) / 3.7)
    for (let i = 0; i < n; i++) {
      if (r() < 0.12) continue
      const a = mix(x0, x1, i / n), b = mix(x0, x1, (i + 1) / n), up = p.span(0.45, 0.7), d = 2.35, zi = z + p.span(-0.12, 0.12), low = (x: number) => land(x, zi), hi = (x: number) => land(x, zi - d) + 0.05, c = paint(MAT.CONCRETE, p.pick(stone)), t = 0.3
      p.rnd(); g.quad(p.vary(p.pick(ground)), a, low(a) + up - 0.05, zi - t, b, low(b) + up - 0.05, zi - t, b, hi(b), zi - d, a, hi(a), zi - d)
      for (let x = a; x < b - 0.05; ) { const w = Math.min(b - x, p.span(0.3, 0.7)), e = x + w, h = up + p.span(-0.05, 0.06), q = p.vary(c, 0.75, 1.1), f = zi + p.span(-0.03, 0.03); g.quad(q, x, low(x) - 0.3, f + 0.05, e, low(e) - 0.3, f + 0.05, e, low(e) + h, f, x, low(x) + h, f, 0.6); g.quad(q, x, low(x) + h, f, e, low(e) + h, f, e, low(e) + h - 0.02, f - t, x, low(x) + h - 0.02, f - t); x = e }
      for (const [x, s] of [[a, -1], [b, 1]]) { const q: Vec3[] = [[x, low(x) - 0.3, zi], [x, hi(x) - 0.3, zi - d], [x, hi(x), zi - d], [x, low(x) + up - 0.04, zi]]; g.poly(c, s > 0 ? q : [...q].reverse(), 0.7) }
      if (r() < 0.4) for (let x = a + 0.5; x < b - 0.3; x += 0.95) { const y = mix(low(x) + up, hi(x), 0.45); p.rnd(); g.tube(C.oldWood, [x, y - 0.1, zi - 1.1], [x + p.span(-0.04, 0.04), y + 1.15, zi - 1.1], 0.022, 0.018, 4); if (p.fine === 1) p.stems(x + 0.12, y, zi - 1.1, 0.7, 0.3, 5, 0x6c5848) }
      for (let k = p.many(5); k > 0; k--) { const x = p.span(a, b), v = r(); p.grass(x, mix(low(x) + up, hi(x), v), zi - t - v * (d - t), p.span(0.15, 0.4), 0.25, 8, [0xb8a878, 0xa8a068, 0xc8b888]) }
    }
  }
}

/** Ground between the walls and the neighbours, and what would show in the joints. */
export function fill(p: Plot) {
  const g = p.g, green = (x: number, z: number) => (noise(x * 0.6, z * 0.6, 31) > -0.1 ? C.meadow : C.litter)
  const strip = (z0: number, z1: number, a: (z: number) => number, b: number, h: (x: number, z: number) => number, cell = 0.5) => {
    const m = Math.ceil((z1 - z0) / cell), n = Math.ceil((b - a((z0 + z1) / 2)) / cell), P: Vec3[] = []
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const z = z1 - ((z1 - z0) * j) / m, x = mix(a(z), b, i / n); P.push([x, h(x, z), z]) }
    g.rnd = 90; g.sheet(n + 1, m + 1, P, (i, j) => { const q = P[j * (n + 1) + i]; return green(q[0], q[2]) }, undefined, (i, j) => { const q = P[j * (n + 1) + i]; return 1 + 0.13 * noise(q[0] / 1.7, q[2] / 1.7, 5) })
  }
  const right0 = (z: number) => right(z) + 0.2
  strip(-14.2, 2.5, right0, 14.42, (x, z) => mix(1.86, land(x, z), smooth(2.3, 0.4, z)) + 0.04 * noise(x, z, 3))
  strip(-18.5, -14.2, () => 8.6, 14.42, (x, z) => mix(LAWN - 0.04, land(x, z), smooth(12.4, 14.4, x)))
  strip(-25.4, -18.5, () => 12.5, 14.42, (x, z) => mix(z > -21.5 ? FIRST - 0.04 : 10.83, land(x, z), smooth(12.9, 14.4, x)))
  strip(-30.9, -14.5, () => -10.42, -8.35, (x, z) => mix(land(x, z), z > -18.4 ? PAD - 0.05 : z > -21.4 ? FIRST - 0.05 : CAGE - 0.1, smooth(-10.3, -9.2, x)))
  strip(-30.6, -25.35, () => 13.5, 14.42, (x, z) => mix(hill(x, z), land(x, z), smooth(13.4, 14.4, x)) - 0.02)
  const flat = (x0: number, z0: number, x1: number, z1: number, y0: number, y1 = y0, c = C.litter) => g.quad(c, x0, y0, z1, x1, y0, z1, x1, y1, z0, x0, y1, z0, 0.6)
  // Leave the descent to the garage open all the way to the door.
  const { x0, x1, top } = GARAGE_STEPS
  flat(-10.42, DAISY, -5.31, top, PATIO - 0.06)
  flat(-10.42, top, x0, -3.62, PATIO - 0.06)
  flat(x1, top, -5.31, -3.62, PATIO - 0.06)
  flat(5.2, -35.7, 7.95, -31.4, BEDS - 0.12, TOP - 0.2); flat(5.2, -31.5, 7.95, -30.3, BEDS - 0.12); flat(4.4, -30.4, 5.45, -28, CAGE - 0.05); flat(4.4, -21.8, 5.45, -20.4, FIRST - 0.06); flat(7.3, -21.8, 7.7, -20.4, FIRST - 0.06); flat(4.9, -17.6, 5.5, -16.7, LAWN - 0.05)
  // rendered wall along the neighbours' drive
  g.box(C.clay, 7.88, 0, 2.42, 15.0, 2.04, 2.66, F.SIDES, 0.55); p.cope([[7.88, 2.04, 2.54], [15.0, 2.04, 2.54]], 0.36, 0.06, C.coping, 0.9); g.solid(8.6, 0, 2.42, 14.4, 2.1, 2.66); g.box(C.clay, 14.2, 1, -4, 14.42, 2.5, 2.5, F.ALL, 0.6)
  g.solid(8.8, 0, -4, 14.4, 1.9, 2.4); g.solid(8.8, 0, -8, 14.4, 2.4, -4); g.solid(8.9, 0, -14, 14.4, 4, -8)
}
