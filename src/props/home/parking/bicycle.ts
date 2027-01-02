import type { Vec3 } from '../../../contracts'
import { F, Geo, MAT, paint, shade, type Paint } from '../../geo'
import { mix } from '../kit'
import { curve, hoop, sweep, turned, type P2 } from './skin'

// Bicycles, part by part. Along x with the front wheel towards +x, standing on y = 0; the chain is on the side of +z.

export interface Make {
  frame: number
  /** a low way through for the legs instead of the bar */
  low?: boolean
  /** how far the bars and the front wheel are turned, in radians to the left */
  steer?: number
  /** wire baskets, over the rear wheel or at the bars */
  rear?: boolean; front?: boolean
  /** sprung fork */
  sprung?: boolean
}
const R = 0.346, AXLE: Vec3 = [-0.445, R, 0], FRONT: Vec3 = [0.63, R, 0], CRANK: Vec3 = [0, 0.285, 0]
const M = { tyre: paint(MAT.RUBBER, 0x505052), black: paint(MAT.RUBBER, 0x2c2c2e), gloss: paint(MAT.GLAZE, 0x101012), alloy: paint(MAT.CHROME, 0xc4c8cc), steel: paint(MAT.CHROME, 0xe4e6e8), dull: paint(MAT.METAL, 0x8c9094), chain: paint(MAT.METAL, 0x6c6860), grey: paint(MAT.METAL, 0xb4b4ac), red: paint(MAT.GLAZE, 0xb01018), amber: paint(MAT.GLAZE, 0xe88c18), glass: paint(MAT.GLASS, 0x59646a), glow: paint(MAT.GLAZE, 0xf4f2ea), wire: paint(MAT.METAL, 0x1c1c1e) }
const S = 6.28318531

/** About the z axis: tyre with its tread, hollow rim, hub, 36 spokes that cross, valve, reflectors. */
function wheel(g: Geo, cogs: boolean) {
  const r = R - 0.019
  sweep(g, M.tyre, hoop(0, 0, 0, r, 72), 0.019, { sides: 14, closed: true, flat: 1.06 })
  for (let i = 0; i < 96; i++) { const a = (i / 96) * S, k = i % 2 ? 1 : -1; g.at(Math.cos(a) * (R + 0.0002), Math.sin(a) * (R + 0.0002), 0, 0, () => { g.box(M.black, -0.003, -0.0035, k * 0.006 - 0.005, 0.0016, 0.0035, k * 0.006 + 0.005, F.ALL & ~F.NX); g.box(M.black, -0.008, -0.003, k * 0.0135 - 0.003, -0.0025, 0.003, k * 0.0135 + 0.003, F.ALL & ~F.NX) }, 1, a) }
  for (const s of [-1, 1]) sweep(g, M.grey, hoop(0, 0, s * 0.0165, r - 0.007, 64), 0.0022, { sides: 5, closed: true })
  turned(g, M.alloy, 0, 0, [[0.3125, -0.012], [0.3155, -0.0125], [0.3155, -0.0108], [0.3, -0.0105], [0.291, -0.006], [0.289, 0], [0.291, 0.006], [0.3, 0.0105], [0.3155, 0.0108], [0.3155, 0.0125], [0.3125, 0.012]], 72)
  const w = cogs ? 0.026 : 0.031, hub: P2[] = [[0.006, -0.052], [0.009, -0.05], [0.011, -w - 0.006], [0.023, -w - 0.003], [0.023, -w + 0.001], [0.0125, -w + 0.006], [0.0115, 0], [0.0125, w - 0.006], [0.023, w - 0.001], [0.023, w + 0.003], [0.011, w + 0.006], [0.009, 0.05], [0.006, 0.052]]
  turned(g, M.alloy, 0, 0, hub, 24)
  for (let i = 0; i < 36; i++) { const s = i % 2 ? 1 : -1, k = (i >> 1) % 2 ? 1 : -1, a = (i / 36) * S, b = a + k * 1.08, p: Vec3 = [Math.cos(b) * 0.0205, Math.sin(b) * 0.0205, s * (w + k * 0.0015)], q: Vec3 = [Math.cos(a) * 0.2895, Math.sin(a) * 0.2895, s * 0.002], m = 0.955; g.tube(M.steel, p, q, 0.001, 0.001, 4, false); g.tube(M.steel, [mix(p[0], q[0], m), mix(p[1], q[1], m), mix(p[2], q[2], m)], q, 0.002, 0.002, 5, false) }
  g.tube(M.black, [Math.cos(0.087) * 0.29, Math.sin(0.087) * 0.29, 0], [Math.cos(0.087) * 0.258, Math.sin(0.087) * 0.258, 0], 0.0033, 0.0026, 7)
  for (const a of [0.9, 0.9 + S / 2]) g.at(Math.cos(a) * 0.215, Math.sin(a) * 0.215, 0, 0, () => g.soft(M.amber, -0.016, -0.036, -0.006, 0.016, 0.036, 0.006, 0.005), 1, a)
  if (cogs) for (let k = 0; k < 7; k++) { const z = 0.034 + k * 0.0032, n = 24 - k * 2, q = 0.052 - k * 0.0045; gear(g, M.dull, z, q, n, 0.0016) }
}
/** Toothed disc about the z axis. */
function gear(g: Geo, p: Paint, z: number, r: number, teeth: number, t: number, hole = r * 0.4) {
  turned(g, p, 0, 0, [[hole, z - t / 2], [r - 0.002, z - t / 2], [r - 0.002, z + t / 2], [hole, z + t / 2]], Math.max(20, teeth))
  for (let i = 0; i < teeth; i++) { const a = (i / teeth) * S, q = (d: number, e: number, h: number): Vec3 => [Math.cos(a + d) * e, Math.sin(a + d) * e, h], u = 1.9 / teeth; for (const s of [-1, 1]) { const h = z + (s * t) / 2, ps = [q(-u, r - 0.0025, h), q(-u * 0.35, r + 0.003, h), q(u * 0.35, r + 0.003, h), q(u, r - 0.0025, h)]; g.poly(p, s > 0 ? ps.reverse() : ps) } }
}
const along = (c: Vec3, r: number, a: number, b: number, n: number) => hoop(c[0], c[1], c[2], r, n, a, b)

/** Mudguard from angle a to b about a wheel at c, its stays down to the axle. */
function guard(g: Geo, p: Paint, c: Vec3, a: number, b: number, stays: number[]) {
  const n = 30, m = 9, P: Vec3[] = [], r = R + 0.016
  for (let j = 0; j < m; j++) for (let i = 0; i <= n; i++) { const t = (j / (m - 1)) * 2 - 1, u = mix(a, b, i / n), end = Math.min(i, n - i) ? 1 : 0.7, q = r + 0.013 * (1 - t * t); P.push([c[0] + Math.cos(u) * q, c[1] + Math.sin(u) * q, c[2] + t * 0.027 * end]) }
  g.sheet(n + 1, m, P, () => p); for (const s of [0, m - 1]) sweep(g, p, P.slice(s * (n + 1), (s + 1) * (n + 1)), 0.0016, { sides: 5 })
  for (const u of stays) for (const s of [-1, 1]) sweep(g, M.steel, curve([[c[0] + Math.cos(u) * (r + 0.004), c[1] + Math.sin(u) * (r + 0.004), s * 0.027], [c[0] + Math.cos(u) * r * 0.9, c[1] + Math.sin(u) * r * 0.9, s * 0.038], [c[0] + Math.cos(u) * 0.03, c[1] + Math.sin(u) * 0.03, s * 0.056]] as Vec3[], false, 4), 0.002, { sides: 5 })
}

/** Basket of wire, wider at the top, with round corners. */
function basket(g: Geo, x: number, y: number, z: number, l: number, w: number, h: number, flare = 0.035) {
  const ring = (t: number, n = 9): Vec3[] => { const a = l / 2 + flare * t, b = w / 2 + flare * t, r = 0.045, o: Vec3[] = []; for (const [sx, sz, k] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= 4; i++) { const e = ((k + i / 4) * Math.PI) / 2; o.push([x + sx * (a - r) + Math.cos(e) * r, y + h * t, z + sz * (b - r) + Math.sin(e) * r]) } void n; return o }
  sweep(g, M.wire, ring(1), 0.0046, { sides: 8, closed: true }); for (const t of [0, 0.22, 0.42, 0.6, 0.78, 0.9]) sweep(g, M.wire, ring(t), t ? 0.0015 : 0.0028, { sides: 5, closed: true })
  // wires up the sides, as many below as above, and a mesh as the bottom
  const walk = (ps: Vec3[], n: number) => { const q = [...ps, ps[0]], d = [0]; for (let i = 1; i < q.length; i++) d.push(d[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][2] - q[i - 1][2])); return Array.from({ length: n }, (_, k): Vec3 => { const s = (k / n) * d[d.length - 1]; let i = 1; while (d[i] < s) i++; const t = (s - d[i - 1]) / (d[i] - d[i - 1] || 1); return [0, 1, 2].map(e => mix(q[i - 1][e], q[i][e], t)) as Vec3 }) }
  const n = Math.round((2 * (l + w)) / 0.021), a = walk(ring(0), n), b = walk(ring(1), n); for (let i = 0; i < n; i++) g.tube(M.wire, a[i], b[i], 0.0012, 0.0012, 4, false)
  for (let u = -l / 2 + 0.02; u < l / 2 - 0.01; u += 0.022) g.tube(M.wire, [x + u, y, z - w / 2 + 0.003], [x + u, y, z + w / 2 - 0.003], 0.0013, 0.0013, 4, false); for (let v = -w / 2 + 0.02; v < w / 2 - 0.01; v += 0.022) g.tube(M.wire, [x - l / 2 + 0.003, y + 0.002, z + v], [x + l / 2 - 0.003, y + 0.002, z + v], 0.0013, 0.0013, 4, false)
  // handle, folded down over the rim
  for (const s of [-1, 1]) g.tube(M.wire, [x - 0.02, y + h, z + s * (w / 2 + flare)], [x + 0.02, y + h + 0.004, z + s * (w / 2 + flare)], 0.0062, 0.0062, 7)
  sweep(g, M.wire, curve([[x, y + h + 0.004, z - w / 2 - flare], [x + l * 0.3, y + h + 0.012, z - w / 2 - flare * 0.6], [x + l / 2 + flare + 0.012, y + h + 0.014, z - w * 0.3], [x + l / 2 + flare + 0.014, y + h + 0.014, z + w * 0.3], [x + l * 0.3, y + h + 0.012, z + w / 2 + flare * 0.6], [x, y + h + 0.004, z + w / 2 + flare]] as Vec3[], false, 6), 0.0036, { sides: 7 })
}

/** Saddle with its nose towards +x, the clamp at the origin. */
function saddle(g: Geo) {
  const n = 22, m = 15, P: Vec3[] = []
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const t = i / (n - 1), x = mix(-0.135, 0.145, t), e = Math.min(1, t * 9) ** 0.5 * Math.min(1, (1 - t) * 12) ** 0.5, w = (0.016 + 0.064 * (1 - t) ** 1.7 * (0.35 + 0.65 * Math.min(1, t * 5))) * (0.25 + 0.75 * e) + (t < 0.3 ? 0.012 * Math.sin((t / 0.3) * 3.14) : 0), a = ((j / (m - 1)) * 2 - 1) * 1.9, top = 0.062 + 0.016 * (1 - t) ** 2 + 0.005 * Math.sin(t * 3.14) - 0.007 * Math.exp(-((a / 0.3) ** 2)) * Math.sin(Math.min(1, t * 1.5) * 3.14); P.push([x, top - (1 - Math.cos(a)) * 0.026 * (0.3 + 0.7 * e), Math.sin(a) * w / Math.sin(1.5708)]) }
  g.sheet(n, m, P, () => M.black); const edge = (j: number) => P.slice(j * n, j * n + n); for (const j of [0, m - 1]) sweep(g, M.gloss, edge(j), 0.003, { sides: 6 }); g.poly(M.gloss, [...edge(0), ...edge(m - 1).reverse()], 0.5)
  for (const s of [-1, 1]) sweep(g, M.steel, curve([[-0.1, 0.045, s * 0.035], [-0.07, 0.012, s * 0.024], [0.045, 0.012, s * 0.022], [0.12, 0.05, s * 0.008]] as Vec3[], false, 5), 0.0035, { sides: 7 })
  for (const s of [-1, 1]) sweep(g, M.steel, Array.from({ length: 34 }, (_, i): Vec3 => [-0.09 + Math.cos(i * 1.15) * 0.0115, 0.006 + i * 0.00135, s * 0.045 + Math.sin(i * 1.15) * 0.0115]), 0.0021, { sides: 5 })
  g.soft(M.dull, -0.02, -0.006, -0.03, 0.02, 0.02, 0.03, 0.006); g.tube(M.steel, [0, 0.007, -0.036], [0, 0.007, 0.036], 0.004, 0.004, 6)
  g.soft(M.red, -0.152, 0.03, -0.022, -0.143, 0.05, 0.022, 0.003)
}

/** Lamp that looks to +x: housing, mirror, bulb, glass. */
function lamp(g: Geo, r: number, shell: Paint) {
  g.at(0, 0, 0, Math.PI / 2, () => {
    turned(g, shell, 0, 0, [[0, -r * 1.25], [r * 0.4, -r * 1.18], [r * 0.78, -r * 0.75], [r * 0.98, -r * 0.1], [r, 0.004], [r * 1.06, 0.007], [r * 1.06, 0.013], [r * 0.95, 0.014]], 32)
    turned(g, M.steel, 0, 0, [[r * 0.12, -r * 0.8], [r * 0.5, -r * 0.62], [r * 0.8, -r * 0.3], [r * 0.95, 0.01]], 32); turned(g, M.glow, 0, 0, [[r * 0.11, -r * 0.8], [r * 0.11, -r * 0.4], [0, -r * 0.32]], 12)
    turned(g, M.glass, 0, 0, [[r * 0.95, 0.012], [r * 0.6, 0.018], [0, 0.021]], 28)
  })
}

export function bicycle(g: Geo, o: Make) {
  const c = paint(MAT.GLAZE, o.frame), logo = shade(M.grey, 1.1), top: Vec3 = [-0.157, 0.768, 0], seat = (t: number): Vec3 => [mix(CRANK[0], top[0], t), mix(CRANK[1], top[1], t), 0]
  const up: Vec3 = [-0.33, 0.944, 0], out: Vec3 = [0.944, 0.33, 0], crown: Vec3 = [FRONT[0] - out[0] * 0.045 + up[0] * 0.45, FRONT[1] - out[1] * 0.045 + up[1] * 0.45, 0], head = (h: number): Vec3 => [crown[0] + up[0] * h, crown[1] + up[1] * h, 0]
  const bar = (ps: Vec3[], r: number | ((t: number) => number), p = c, sides = 14) => sweep(g, p, ps, r, { sides })
  // ---- frame, with beads of weld where the tubes meet
  bar([head(-0.002), head(0.15)], 0.0185); for (const h of [0, 0.148]) bar([head(h - 0.006), head(h + 0.006)], 0.0215, M.gloss)
  bar([seat(-0.02), seat(1.0)], 0.0155)
  if (o.low) { bar(curve([head(0.035), [0.3, 0.63, 0], [0.16, 0.38, 0], [0.01, 0.3, 0]] as Vec3[], false, 8), 0.0205); bar(curve([head(0.11), [0.27, 0.72, 0], [0.08, 0.53, 0], seat(0.42)] as Vec3[], false, 8), 0.0145) }
  else { bar([head(0.035), CRANK], t => 0.0195 + 0.002 * t); bar([head(0.118), seat(0.94)], 0.0155) }
  g.tube(c, [CRANK[0], CRANK[1], -0.036], [CRANK[0], CRANK[1], 0.036], 0.0215, 0.0215, 20)
  for (const s of [-1, 1]) {
    bar(curve([[0, CRANK[1], s * 0.022], [-0.1, 0.298, s * 0.036], [-0.3, 0.33, s * 0.056], [AXLE[0], R, s * 0.06]] as Vec3[], false, 5), t => 0.0105 - 0.003 * t, c, 10); bar(curve([[top[0] + 0.006, 0.742, s * 0.014], [-0.22, 0.66, s * 0.032], [-0.36, 0.46, s * 0.054], [AXLE[0], R, s * 0.06]] as Vec3[], false, 5), t => 0.008 - 0.0015 * t, c, 10)
    g.soft(c, AXLE[0] - 0.022, R - 0.02, s * 0.06 - 0.0025, AXLE[0] + 0.02, R + 0.022, s * 0.06 + 0.0025, 0.002); g.tube(M.steel, [AXLE[0], R, s * 0.062], [AXLE[0], R, s * 0.074], 0.0095, 0.008, 6)
    // stripe on the tube
    if (!o.low) { const a = head(0.06), q = (t: number, h: number): Vec3 => [mix(a[0], CRANK[0], t) + 0.55 * h, mix(a[1], CRANK[1], t) + 0.83 * h, s * 0.0207], r = [q(0.3, -0.008), q(0.62, -0.008), q(0.6, 0.008), q(0.28, 0.008)]; g.poly(logo, s > 0 ? r.reverse() : r) }
  }
  bar([seat(0.98), seat(1.04)], 0.018, M.dull); g.tube(M.steel, [top[0] - 0.02, top[1], -0.016], [top[0] - 0.02, top[1] + 0.002, 0.03], 0.004, 0.0035, 7)
  bar([seat(1.0), seat(1.27)], 0.0135, M.alloy); { const q = seat(1.28); g.at(q[0], q[1], 0, 0, () => saddle(g)) }
  // ---- rear wheel, guard, carrier
  g.at(...AXLE, 0, () => wheel(g, true)); guard(g, M.gloss, AXLE, 0.28, 3.5, [1.95, 2.85])
  { const y = 0.735, x0 = -0.74, x1 = -0.27; for (const s of [-1, 1]) { bar(curve([[x1 + 0.02, y, s * 0.02], [x1, y, s * 0.055], [-0.4, y, s * 0.062], [x0 + 0.03, y, s * 0.062], [x0, y, s * 0.035], [x0, y, 0]] as Vec3[], false, 5), 0.005, M.gloss, 8); for (const x of [-0.42, -0.6]) bar(curve([[x, y, s * 0.062], [mix(x, AXLE[0], 0.5), 0.55, s * 0.07], [AXLE[0], R + 0.018, s * 0.068]] as Vec3[], false, 4), 0.004, M.gloss, 7); bar([[x1 + 0.02, y, s * 0.02], [-0.185, 0.72, s * 0.014]], 0.0035, M.gloss, 6) }
    for (const x of [-0.36, -0.46, -0.56, -0.66]) g.tube(M.gloss, [x, y, -0.062], [x, y, 0.062], 0.0036, 0.0036, 7); g.tube(M.gloss, [-0.7, y, 0], [-0.3, y, 0], 0.0036, 0.0036, 7)
    g.soft(M.black, x0 - 0.03, y - 0.03, -0.045, x0 - 0.004, y + 0.012, 0.045, 0.006); g.soft(M.red, x0 - 0.036, y - 0.026, -0.04, x0 - 0.028, y + 0.008, 0.04, 0.003); if (o.rear) basket(g, -0.53, y + 0.008, 0, 0.36, 0.27, 0.215) }
  // ---- cranks, chain, gears
  const Z = 0.046; g.at(CRANK[0], CRANK[1], 0, 0, () => {
    gear(g, M.dull, Z, 0.085, 42, 0.0022, 0.066); gear(g, M.chain, Z - 0.007, 0.062, 32, 0.002, 0.048); for (let i = 0; i < 5; i++) { const a = (i / 5) * S + 0.3; g.at(0, 0, Z + 0.003, 0, () => g.soft(M.alloy, 0.008, -0.0065, -0.003, 0.072, 0.0065, 0.003, 0.002), 1, a); g.tube(M.steel, [Math.cos(a) * 0.068, Math.sin(a) * 0.068, Z], [Math.cos(a) * 0.068, Math.sin(a) * 0.068, Z + 0.009], 0.004, 0.004, 6) }
    // guard of the chain, a ring outside the teeth
    sweep(g, M.gloss, hoop(0, 0, Z + 0.009, 0.0935, 48), 0.0045, { sides: 7, closed: true, flat: 1.5, up: [0, 0, 1] })
    for (const s of [-1, 1]) { const a = s > 0 ? -0.55 : Math.PI - 0.55, q = 0.17, ex = Math.cos(a) * q, ey = Math.sin(a) * q, z0 = s * 0.058, z1 = s * 0.072
      sweep(g, M.alloy, [[0, 0, z0], [ex * 0.5, ey * 0.5, mix(z0, z1, 0.5)], [ex, ey, z1]], t => 0.0145 - 0.004 * t, { sides: 12, flat: 0.55, up: [0, 0, 1] }); g.tube(M.alloy, [0, 0, s * 0.036], [0, 0, s * 0.066], 0.0155, 0.0145, 18); g.tube(M.black, [0, 0, s * 0.066], [0, 0, s * 0.0675], 0.0095, 0.009, 12)
      g.at(ex, ey, z1 + s * 0.012, 0, () => { g.tube(M.steel, [0, 0, -s * 0.014], [0, 0, s * 0.1], 0.0055, 0.0045, 8); g.tube(M.black, [0, 0, s * 0.008], [0, 0, s * 0.096], 0.0125, 0.0115, 12); for (const d of [-1, 1]) { g.soft(M.black, d * 0.036 - 0.005, -0.0115, s > 0 ? 0.008 : -0.096, d * 0.036 + 0.005, 0.0115, s > 0 ? 0.096 : -0.008, 0.003); g.soft(M.amber, d * 0.0415 - 0.002, -0.007, s * 0.052 - 0.024, d * 0.0415 + 0.002, 0.007, s * 0.052 + 0.024, 0.0015); for (let k = 0; k < 5; k++) g.box(M.black, d * 0.036 - 0.004, 0.0115, s * (0.018 + k * 0.017) - 0.002, d * 0.036 + 0.004, 0.0145, s * (0.018 + k * 0.017) + 0.002) } for (const e of [0.011, 0.093]) g.soft(M.black, -0.036, -0.0095, s * e - 0.0035, 0.036, 0.0095, s * e + 0.0035, 0.003) }, 1, 0.12 * s) }
  })
  { const cog = 0.0385, zc = 0.0436, a: Vec3 = [AXLE[0] + 0.012, R - 0.078, 0.046], b: Vec3 = [AXLE[0] - 0.004 + 0.045, R - 0.145, 0.046], path: Vec3[] = [...along([0, CRANK[1], Z], 0.0865, 1.62, -1.5, 26).map((p): Vec3 => p), ...along([b[0], b[1], 0.046], 0.0165, -1.45, -4.1, 7), ...along([a[0], a[1], 0.046], 0.0165, -0.7, 1.9, 7), ...along([AXLE[0], R, zc], cog, 4.9, 1.66, 14)]
    const q = [...path, path[0]], d = [0]; for (let i = 1; i < q.length; i++) d.push(d[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1], q[i][2] - q[i - 1][2])); const n = Math.round(d[d.length - 1] / 0.0127 / 2) * 2, at = (k: number): Vec3 => { const s = ((k % n) / n) * d[d.length - 1]; let i = 1; while (d[i] < s) i++; const t = (s - d[i - 1]) / (d[i] - d[i - 1] || 1); return [0, 1, 2].map(e => mix(q[i - 1][e], q[i][e], t)) as Vec3 }
    for (let k = 0; k < n; k++) { const u = at(k), v = at(k + 1), w = k % 2 ? 0.0034 : 0.0022; g.at((u[0] + v[0]) / 2, (u[1] + v[1]) / 2, (u[2] + v[2]) / 2, 0, () => { for (const s of [-1, 1]) g.box(M.chain, -0.0085, -0.0036, s * w - 0.0006, 0.0085, 0.0036, s * w + 0.0006, F.PZ | F.NZ | F.PY | F.NY) }, 1, Math.atan2(v[1] - u[1], v[0] - u[0])); g.tube(M.chain, [u[0], u[1], u[2] - 0.0045], [u[0], u[1], u[2] + 0.0045], 0.0028, 0.0028, 6) }
    for (const w of [a, b]) { g.at(w[0], w[1], 0, 0, () => gear(g, M.black, 0.046, 0.0165, 11, 0.003, 0.003)) } for (const s of [-1, 1]) sweep(g, M.dull, [[a[0], a[1] + 0.008, 0.046 + s * 0.006], [b[0], b[1] - 0.008, 0.046 + s * 0.006]], 0.011, { sides: 8, flat: 0.16, up: [0, 0, 1] })
    sweep(g, M.dull, curve([[AXLE[0] - 0.004, R - 0.02, 0.066], [AXLE[0] - 0.016, R - 0.045, 0.072], [a[0] + 0.004, a[1] + 0.004, 0.062]] as Vec3[], false, 4), 0.0105, { sides: 10 }); sweep(g, M.black, curve([[AXLE[0] - 0.02, R - 0.05, 0.072], [AXLE[0] - 0.085, R - 0.03, 0.074], [AXLE[0] - 0.04, R + 0.05, 0.068], [-0.3, 0.345, 0.062]] as Vec3[], false, 6), 0.0024, { sides: 6 }) }
  // stand, folded up
  { const p: Vec3 = [-0.36, 0.3, -0.07]; g.soft(M.dull, p[0] - 0.02, p[1] - 0.015, -0.08, p[0] + 0.02, p[1] + 0.03, -0.052, 0.004); sweep(g, M.dull, [[p[0], p[1], -0.084], [-0.62, 0.26, -0.088]], t => 0.0085 - 0.002 * t, { sides: 9 }); g.soft(M.black, -0.65, 0.248, -0.098, -0.61, 0.272, -0.078, 0.004) }
  // brakes: two arms at the rim behind
  const arms = (x: number, y: number, dir: Vec3, w: number) => { for (const s of [-1, 1]) { const q = (t: number, z: number): Vec3 => [x + dir[0] * t, y + dir[1] * t, s * z]; sweep(g, M.dull, curve([q(-0.03, w), q(0.02, w + 0.004), q(0.075, w - 0.002)] as Vec3[], false, 4), 0.0055, { sides: 8 }); g.at(...q(0, 0.0205), 0, () => g.soft(M.black, -0.034, -0.005, -0.0065, 0.034, 0.005, 0.0065, 0.002), 1, Math.atan2(-dir[0], dir[1])) } sweep(g, M.steel, curve([[x + dir[0] * 0.074, y + dir[1] * 0.074, -w - 0.006], [x + dir[0] * 0.082, y + dir[1] * 0.082, 0], [x + dir[0] * 0.074, y + dir[1] * 0.074, w + 0.006]] as Vec3[], false, 4), 0.0012, { sides: 4 }) }
  { const t = Math.atan2(0.74 - R, top[0] - AXLE[0]); arms(AXLE[0] + Math.cos(t) * 0.305, R + Math.sin(t) * 0.305, [Math.cos(t), Math.sin(t), 0], 0.036) }

  // ---- what turns with the bars: y along the steering axis, the crown of the fork at the origin
  g.at(...crown, 0, () => g.at(0, 0, 0, o.steer ?? 0, () => {
    const ax: Vec3 = [0.045, -0.45, 0], tube = (ps: Vec3[], r: number | ((t: number) => number), p: Paint, sides = 12) => sweep(g, p, ps, r, { sides })
    for (const s of [-1, 1]) {
      if (o.sprung) { tube([[0.008, 0.01, s * 0.058], [0.02, -0.19, s * 0.058]], 0.0135, M.steel); tube([[0.018, -0.145, s * 0.058], [0.024, -0.2, s * 0.058], [0.036, -0.43, s * 0.058]], t => 0.0195 - 0.0035 * t, M.gloss, 14); tube([[0.018, -0.138, s * 0.058], [0.0185, -0.15, s * 0.058]], 0.0205, M.black); tube([[0.007, -0.02, s * 0.058], [0.007, 0.022, s * 0.058]], 0.0185, M.gloss); g.tube(s > 0 ? M.red : M.black, [0.007, 0.022, s * 0.058], [0.006, 0.034, s * 0.058], 0.0125, 0.011, 14) }
      else { tube(curve([[0, -0.004, s * 0.03], [0.001, -0.02, s * 0.05], [0.004, -0.2, s * 0.054], [0.014, -0.36, s * 0.056], [0.043, -0.445, s * 0.058]] as Vec3[], false, 7), t => 0.0135 - 0.0055 * t, c) }
      g.soft(o.sprung ? M.gloss : c, ax[0] - 0.014, ax[1] - 0.014, s * 0.058 - 0.003, ax[0] + 0.014, ax[1] + 0.02, s * 0.058 + 0.003, 0.002); g.tube(M.steel, [ax[0], ax[1], s * 0.06], [ax[0], ax[1], s * 0.071], 0.0095, 0.008, 6)
    }
    if (o.sprung) { tube(curve([[0.007, 0, -0.06], [0.004, 0.006, -0.03], [0, 0.008, 0], [0.004, 0.006, 0.03], [0.007, 0, 0.06]] as Vec3[], false, 4), 0.0185, M.gloss); tube(curve([[0.02, -0.15, -0.058], [0.012, -0.095, -0.04], [0.008, -0.08, 0], [0.012, -0.095, 0.04], [0.02, -0.15, 0.058]] as Vec3[], false, 5), 0.0095, M.gloss) } else g.soft(c, -0.018, -0.02, -0.036, 0.018, 0.004, 0.036, 0.007)
    // the wheel stands upright in it, the guard with it
    g.at(ax[0], ax[1], 0, 0, () => { wheel(g, false); guard(g, M.gloss, [0, 0, 0], 0.95, 3.35, [2.7]); const a = 1.72; arms(Math.cos(a) * 0.305, Math.sin(a) * 0.305, [Math.cos(a), Math.sin(a), 0], 0.04) }, 1, -0.336)
    // headset, stem, bars with a sweep back
    tube([[0, 0.15, 0], [0, 0.16, 0]], 0.02, M.black); tube([[0, 0.155, 0], [0, 0.235, 0]], 0.0145, M.gloss); tube(curve([[0, 0.222, 0], [0.03, 0.238, 0], [0.072, 0.262, 0]] as Vec3[], false, 4), 0.0165, M.gloss); g.tube(M.steel, [0, 0.235, 0], [0, 0.239, 0], 0.0145, 0.012, 14); g.soft(M.gloss, 0.054, 0.243, -0.024, 0.09, 0.281, 0.024, 0.006)
    const B: Vec3[] = [[0.072, 0.262, 0], [0.072, 0.263, 0.05], [0.068, 0.285, 0.1], [0.05, 0.297, 0.16], [-0.005, 0.292, 0.24], [-0.045, 0.285, 0.295]], grip = o.low ? paint(MAT.RUBBER, 0x6c4c34) : M.black
    for (const s of [-1, 1]) {
      const half = curve(B.map(([x, y, z]): Vec3 => [x, y, z * s]), false, 7), n = half.length, end = half[n - 1]
      tube(half, 0.0112, o.low ? M.alloy : M.gloss); const hold = half.slice(-11); tube(hold, t => 0.0162 + 0.0016 * Math.sin(t * 3.14) + (t < 0.08 || t > 0.95 ? 0.0032 : 0), grip, 16); for (let k = 1; k < hold.length - 1; k++) sweep(g, grip, [hold[k], hold[k].map((v, i) => mix(v, hold[k + 1][i], 0.35)) as Vec3], 0.0186, { sides: 14 }); void end
      // lever, clamp and gear shifter, cables in a bow down to the frame
      const q = half[n - 13], r = half[n - 2]; tube([q, half[n - 12]], 0.0172, M.black); tube(curve([[q[0] + 0.006, q[1] - 0.006, q[2]], [q[0] + 0.04, q[1] - 0.022, q[2] + s * 0.012], [mix(q[0], r[0], 0.55) + 0.05, mix(q[1], r[1], 0.55) - 0.028, mix(q[2], r[2], 0.55)], [r[0] + 0.05, r[1] - 0.03, r[2] - s * 0.01]] as Vec3[], false, 6), t => 0.0062 - 0.0012 * t, M.alloy, 8); g.at(q[0] + 0.012, q[1] - 0.014, q[2] - s * 0.016, 0, () => { g.soft(M.black, -0.016, -0.01, -0.02, 0.022, 0.014, 0.02, 0.006); g.tube(M.grey, [-0.004, 0.0142, 0], [-0.004, 0.0155, 0], 0.0105, 0.0105, 14) })
      tube(curve([[q[0] + 0.034, q[1] - 0.012, q[2] - s * 0.02], [0.13, 0.27, s * 0.1], [0.115, 0.19, s * 0.035], [0.04, 0.09, s * 0.026], [-0.01, 0.03, s * 0.03]] as Vec3[], false, 7), 0.0025, M.black, 6)
    }
    // bell
    g.at(0.064, 0.3, -0.13, 0, () => { g.lathe(M.steel, 0, 0, [[0.024, 0], [0.0255, 0.004], [0.022, 0.013], [0.012, 0.02], [0, 0.0215]], 24); g.tube(M.black, [0, -0.01, 0], [0, 0.002, 0], 0.016, 0.022, 14); sweep(g, M.black, [[0.01, -0.002, 0.018], [0.02, 0.002, 0.034]], 0.003, { sides: 6 }) })
    // lamp on a bracket; level, whatever the fork does
    const reach = o.front ? 0.34 : 0.115, h = o.front ? 0.045 : 0.15; tube(curve([[0.012, h - 0.05, 0], [reach * 0.5, h - 0.04, 0], [reach, h - 0.008, 0]] as Vec3[], false, 4), 0.0048, M.steel, 7); g.at(reach, h + 0.024, 0, 0, () => lamp(g, o.front ? 0.05 : 0.042, o.low ? M.steel : M.gloss), 1, -0.336)
    if (o.front) { g.at(0.2, 0.075, 0, 0, () => basket(g, 0, 0, 0, 0.25, 0.32, 0.22), 1, -0.336); for (const s of [-1, 1]) tube([[0.07, 0.235, s * 0.05], [0.115, 0.21, s * 0.05]], 0.0045, M.wire, 7) }
  }), 1, 0.336)
}
