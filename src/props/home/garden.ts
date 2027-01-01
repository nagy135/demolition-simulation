import type { Vec3 } from '../../contracts'
import { F, MAT, noise, paint, shade, type Paint } from '../geo'
import { leaf, tuft } from '../nature'
import { C, across, leafy, woody, mix, type P2, type Plot } from './kit'
import { shingles } from './rear'
import { FAN, FIRST, LAWN, LEFT, PAD, STEPS, TIER } from './plan'

// The garden behind the house: lawn with its cedar, shop, summer house, the steps in one straight line up the slope and
// the first terrace on both sides of them.

const AGG = paint(MAT.PEBBLE, 0xc4bca8)
const FRONT = -16.9, WALL = -18.4

/** Bare tree from forking limbs. */
export function bare(p: Plot, x: number, y: number, z: number, h: number, o: { wood?: number; trunk?: number; spread?: number; limbs?: number; depth?: number; tip?: (q: Vec3) => void; up?: number; off?: (q: Vec3) => boolean /* where no branch may grow */ } = {}) {
  const { wood = 0x9c9088, trunk = 0.05, spread = 0.75, limbs = 5, depth = 4, up = 0.25 } = o, g = p.g, c = woody(wood)
  const thin = woody(wood, 2)
  // the last shoots: too fine for tubes
  const shoot = (q: Vec3, d: Vec3, L: number, w: number, cut: boolean) => {
    const t = p.r() * 6.28, e = norm([d[0] + Math.cos(t) * 0.9, d[1] + 0.15 + p.span(-0.3, 0.5), d[2] + Math.sin(t) * 0.9]), s: Vec3 = [-e[2] * w, 0, e[0] * w], m: Vec3 = [q[0] + e[0] * L * 0.5, q[1] + e[1] * L * 0.5, q[2] + e[2] * L * 0.5], f: Vec3 = [q[0] + e[0] * L + p.span(-0.1, 0.1) * L, q[1] + e[1] * L + 0.12 * L, q[2] + e[2] * L + p.span(-0.1, 0.1) * L]
    p.rnd(); if (cut || o.off?.(f)) return
    g.quad(thin, q[0] - s[0], q[1], q[2] - s[2], q[0] + s[0], q[1], q[2] + s[2], m[0] + s[0] * 0.7, m[1], m[2] + s[2] * 0.7, m[0] - s[0] * 0.7, m[1], m[2] - s[2] * 0.7); g.quad(thin, m[0] - s[0] * 0.7, m[1], m[2] - s[2] * 0.7, m[0] + s[0] * 0.7, m[1], m[2] + s[2] * 0.7, f[0] + s[0] * 0.25, f[1], f[2] + s[2] * 0.25, f[0] - s[0] * 0.25, f[1], f[2] - s[2] * 0.25)
  }
  const arm = (a: Vec3, d: Vec3, L: number, r: number, k: number, cut = false): void => {
    let q = a; const n = k ? 3 : 2
    for (let i = 0; i < n; i++) {
      const e: Vec3 = [q[0] + (d[0] + p.span(-0.16, 0.16)) * L / n, q[1] + (d[1] + p.span(-0.04, 0.12)) * L / n, q[2] + (d[2] + p.span(-0.16, 0.16)) * L / n]
      cut ||= !!o.off?.(e)
      if (!cut) g.tube(c, q, e, r * (1 - (0.3 * i) / n), r * (1 - (0.3 * (i + 1)) / n), k > 2 ? 3 : k > 1 ? 4 : 7, false)
      q = e
      if (depth > 2 && k >= depth - 1) for (let j = p.many(k === depth ? 4 : 2); j > 0; j--) shoot(q, d, h * p.span(0.035, 0.11), Math.max(0.0016, r * 0.3), cut)
      if (k < depth && i) { const t = p.r() * 6.28, s = spread; arm(q, norm([d[0] * 0.7 + Math.cos(t) * s, d[1] * 0.7 + up, d[2] * 0.7 + Math.sin(t) * s]), L * p.span(0.5, 0.75), r * 0.58, k + 1, cut) }
    }
    if (k < depth) arm(q, norm([d[0] + p.span(-0.3, 0.3), d[1] + up * 0.6, d[2] + p.span(-0.3, 0.3)]), L * 0.62, r * 0.62, k + 1, cut); else o.tip?.(q)
  }
  p.rnd(); g.tube(c, [x, y - 0.1, z], [x, y + h * 0.16, z], trunk * 1.5, trunk * 1.15, 9, false, 0.6)
  for (let i = 0; i < limbs; i++) { const a = (i / limbs) * 6.2832 + p.r(); arm([x, y + h * (0.1 + 0.05 * i / limbs), z], norm([Math.cos(a) * spread, 1, Math.sin(a) * spread]), h * 0.42, trunk, 1) }
}
const norm = (v: Vec3): Vec3 => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l] }

/** Disc cast in the shape of a sawn trunk. */
function treeDisc(p: Plot, x: number, y: number, z: number, r: number, c = paint(MAT.CONCRETE, 0xf0d0b8)) {
  const g = p.g, n = 18, a0 = p.r() * 6, q = (i: number, k: number, h: number): Vec3 => { const a = a0 - (i / n) * 6.2832; const w = r * k * (1 + 0.07 * Math.sin(a * 3 + a0) + 0.04 * Math.sin(a * 7)); return [x + Math.cos(a) * w, y + h, z + Math.sin(a) * w] }
  p.rnd(); for (let i = 0; i < n; i++) { g.quad(shade(c, 0.75), ...q(i, 1, -0.03), ...q(i + 1, 1, -0.03), ...q(i + 1, 1, 0.022), ...q(i, 1, 0.022)); for (const [a, b, t] of [[1, 0.9, 0.82], [0.9, 0.62, 1], [0.62, 0.55, 0.88], [0.55, 0.28, 1.02], [0.28, 0.02, 0.92]]) g.quad(shade(c, t), ...q(i, a, 0.022), ...q(i + 1, a, 0.022), ...q(i + 1, b, 0.022), ...q(i, b, 0.022)) }
}
/** Paver with one round and one hollow side: rows of them form a wave. */
function crescent(p: Plot, x: number, y: number, z: number, yaw: number, s = 0.24) {
  const g = p.g, n = 9, c = p.vary(C.pebble, 0.9, 1.05)
  g.at(x, y, z, yaw, () => { const A: P2[] = [], B: P2[] = []; for (let i = 0; i <= n; i++) { const t = Math.PI * (i / n); A.push([Math.cos(t) * s, -Math.sin(t) * s]); B.push([Math.cos(t) * s, 0.42 * s - Math.sin(t) * s * 0.52]) }
    for (let i = 0; i < n; i++) { g.quad(c, A[i][0], 0.02, A[i][1], A[i + 1][0], 0.02, A[i + 1][1], B[i + 1][0], 0.02, B[i + 1][1], B[i][0], 0.02, B[i][1]); g.quad(shade(c, 0.7), A[i + 1][0], -0.04, A[i + 1][1], A[i][0], -0.04, A[i][1], A[i][0], 0.02, A[i][1], A[i + 1][0], 0.02, A[i + 1][1]); g.quad(shade(c, 0.7), B[i][0], -0.04, B[i][1], B[i + 1][0], -0.04, B[i + 1][1], B[i + 1][0], 0.02, B[i + 1][1], B[i][0], 0.02, B[i][1]) } })
}

export function lawn(p: Plot) {
  const g = p.g, r = p.r
  g.solid(-10.3, 0, -18.4, 6.4, LAWN, -13.3)
  // where the grass ends: beds, slabs, planters
  const bed = (x: number, z: number) => { const c = -15.55 - 0.18 * Math.sin(x * 0.9), w = 0.78 * Math.sqrt(Math.max(0, 1 - ((x + 0.3) / 3.1) ** 2)); return Math.abs(z - c) < w }
  const h = (x: number, z: number) => LAWN + 0.012 * Math.sin(x * 1.7) + 0.02 * noise(x, z, 4), worn = (x: number, z: number) => noise(x * 0.55, z * 0.55, 31) + 0.5 * noise(x * 1.5, z * 1.5, 32)
  p.field(LEFT + 0.08, -16.92, 9, -13.36, (x, z) => (bed(x, z) ? LAWN - 0.05 : h(x, z)), (x, z) => (x > -7 && worn(x, z) > 0.42 ? paint(MAT.DIRT, 0xa89878) : C.lawn), 0.3)
  const slab = (x: number, z: number) => (z < -16.38 && x > -2.6) || (x > 2.9 + 0.5 * Math.sin(z * 2.3) && z < -14.9 && x < 8.8)
  const free = (x: number, z: number) => !bed(x, z) && !slab(x, z) && !(x < -6.6 && z < -14.4) && !(x < -2.2 && z < -15.3) && !(x < -5 && x > -8.5 && z > -13.95) && !(x > 8.6)
  for (let i = 0; i < p.many(26000); i++) { const x = p.span(-9.7, 8.6), z = p.span(-16.8, -13.4); if (!free(x, z)) continue; const w = worn(x, z); if (w > 0.35 && r() < 0.8) continue; tuft(g, r, x, z, p.span(0.025, 0.075) * (w > 0 ? 0.8 : 1.15), h(x, z), p.pick(w > 0.1 ? [0xf4dcac, 0xe8d09c, 0xf0d8b4] : [0xdcd09c, 0xccc490, 0xecdcac, 0xc4c08c]), 5) }
  p.litter(130, () => [p.span(-8, 8), LAWN + 0.02, p.span(-16.3, -13.5)], 0.05)
  // slabs: a strip along the wall, a terrace at the foot of the steps
  p.slabs(-2.7, -16.9, 2.9, -16.4, LAWN + 0.014, 0.5, 0.5, C.slab); p.slabs(2.9, -16.9, 8.75, -14.9, LAWN + 0.014, 0.5, 0.5, C.slab); p.slabs(6.4, -14.9, 8.75, -14.4, LAWN + 0.014, 0.5, 0.5, C.slab, { free: x => x > 7.4 }); p.slabs(6.5, -14.35, 7.5, -13.85, LAWN + 0.014, 0.5, 0.5, C.slab, { free: () => true }); p.slabs(7.5, -13.95, 9.0, -13.45, LAWN + 0.02, 0.5, 0.5, C.slab, { free: () => true })
  for (const [x, z, a] of [[5.55, -14.05, 0.4], [5.1, -14.2, 2.2], [5.45, -14.5, 3.6], [4.75, -14.55, 1.0], [5.85, -14.6, 0.2], [5.25, -14.85, 2.6], [4.3, -14.3, 1.9]]) crescent(p, x, LAWN + 0.012, z, a)
  for (const [x, z, s] of [[-6.7, -13.85, 0.2], [-5.9, -14.2, 0.2], [-5.0, -14.45, 0.21], [1.95, -13.95, 0.21], [1.7, -14.5, 0.2], [1.95, -15.05, 0.19], [2.35, -15.5, 0.19], [2.75, -15.95, 0.2], [0.6, -13.95, 0.22], [-0.4, -14.3, 0.21]]) treeDisc(p, x, LAWN, z, s)
  p.slabs(-8.4, -13.95, -7.2, -13.35, LAWN + 0.02, 0.6, 0.6, C.slab, { free: () => true })

  // ---- bed of the cedar, a ring of pale stones
  p.field(-3.45, -16.4, 2.85, -14.65, (x, z) => (bed(x, z) ? LAWN + 0.05 + 0.03 * noise(x * 2, z * 2, 6) : LAWN - 0.08), C.litter, 0.16)
  for (let i = 0; i < 74; i++) { const t = (i / 74) * 6.2832, x = -0.3 + Math.cos(t) * 3.08, c = -15.55 - 0.18 * Math.sin(x * 0.9), z = c + Math.sin(t) * 0.8; p.rock(x, LAWN + 0.02, z, p.span(0.06, 0.14), p.pick([C.whiteRock, C.whiteRock, C.rock])) }
  p.litter(420, () => { const x = p.span(-3.2, 2.6), z = p.span(-16.3, -14.8); return [x, LAWN + (bed(x, z) ? 0.08 : -0.05), z] }, 0.05)
  cedar(p, -1.85, LAWN, -15.6, 5.6)
  for (const [x, z, s] of [[-2.75, -15.2, 0.13], [-2.45, -15.05, 0.12]]) { p.pot(paint(MAT.PLASTER, 0x8c5c40), x, LAWN + (s > 0.125 ? 0.06 : 0.2), z, s, 0.2, 1); if (s < 0.125) g.box(C.terracotta, x - 0.09, LAWN + 0.05, z - 0.09, x + 0.09, LAWN + 0.2, z + 0.09) }
  p.stump(-0.8, LAWN, -15.5, 0.85, 0.42, 0xa89c94); p.stump(-0.35, LAWN, -15.25, 0.35, 0.36, 0xb0a49c); p.bush(1.05, LAWN + 0.4, -15.55, 0.58, 0.4, 0.5, { n: 3600, size: 0.055, colours: [0x54683c, 0x647848, 0x748450], core: 0x343f24 })
  p.bush(-0.65, LAWN + 0.16, -14.95, 0.24, 0.16, 0.16, { n: 180, size: 0.08, colours: [0xc4c858, 0xb0bc50] }); p.rocks(5, () => [p.span(0.2, 0.6), LAWN + 0.05, p.span(-15.1, -14.9)], 0.1, 0.17, [C.whiteRock]); p.stems(1.95, LAWN, -15.5, 0.6, 0.12, 10, 0x6c8048); for (const [x, y, c] of [[1.9, 0.62, 0xe8c030], [2.02, 0.54, 0xd04030]]) p.ball(paint(MAT.PLASTER, c), x, LAWN + y, -15.45, 0.04, 8)

  // ---- left: planter of dark sleepers with a fig, against the wall of the neighbours
  const ring: P2[] = [[LEFT + 0.11, -14.5], [-8.6, -14.42], [-7.25, -14.55], [-6.75, -15.2], [LEFT + 0.11, -15.2]], dark = paint(MAT.WOOD, 0x5c4438)
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) p.beam(dark, [ring[i][0], LAWN + 0.08 + j * 0.155, ring[i][1]], [ring[i + 1][0], LAWN + 0.08 + j * 0.155, ring[i + 1][1]], j === 2 ? 0.13 : 0.08, 0.15)
  p.mass(ring.map((q): P2 => [q[0] * 0.995, q[1] * 1.002]), LAWN - 0.1, LAWN + 0.36, dark, C.litter); g.solid(LEFT, 0, -15.2, -7, LAWN + 0.45, -14.5)
  bare(p, -8.3, LAWN + 0.3, -14.85, 3.6, { wood: 0xe8e0d8, trunk: 0.05, limbs: 6, spread: 0.85, depth: 4, up: 0.3, off: ([x, y, z]) => x > -9.3 && x < -6.55 && z < -15.85 && y < PAD + 2.4 - 0.3 * (z + 15.95) }); p.rocks(6, () => [p.span(-9.7, -7.4), LAWN + 0.38, p.span(-15.05, -14.65)], 0.08, 0.15); p.stems(-9.6, LAWN + 0.35, -14.85, 0.7, 0.5, 20, 0x8c6858)
  for (const [x, y, z] of [[-7.7, 1.25, -14.4], [-7.63, 1.05, -14.35]]) p.g.lathe(paint(MAT.PLASTER, 0xd82c30), x, z, [[0.075, LAWN + y], [0.05, LAWN + y + 0.03], [0.02, LAWN + y + 0.17], [0, LAWN + y + 0.18]], 10)
  p.pot(C.terracotta, -6.3, LAWN, -14.95, 0.22, 0.38, 1); g.tube(C.terracotta, [-6.3, LAWN, -14.95], [-6.3, LAWN + 0.03, -14.95], 0.2, 0.22, 16)
  // beyond the wall a fence, a withered climber hanging over both
  for (const [a, b, h] of [[-18.4, -15.39, PAD], [-21.4, -18.4, FIRST]]) g.box(C.oldConcrete, LEFT - 0.1, LAWN - 1, a, LEFT + 0.1, h + 0.06, b, F.ALL, 0.7); p.fence([LEFT, PAD + 0.06, -15.5], [LEFT, PAD + 0.06, -18.4], 1.8, C.green, { step: 1.45 }); p.fence([LEFT, FIRST + 0.06, -18.45], [LEFT, FIRST + 0.06, -21.35], 1.2, C.green, { step: 1.5 })
  p.bush(LEFT + 0.22, LAWN + 1.05, -15.0, 0.2, 0.75, 0.5, { n: 420, size: 0.07, colours: [0x9a6248, 0x84503c, 0xb07c5c, 0x6c4434] }); for (let i = 0; i < p.many(26); i++) { const z = p.span(-15.4, -14.6), h = p.span(0.7, 1.7); g.tube(C.twig, [LEFT + 0.14, LAWN + 0.3, z], [LEFT + p.span(0.13, 0.3), LAWN + h, z + p.span(-0.25, 0.25)], 0.005, 0.003, 3, false) }
  { const x = LEFT + 0.42, z = -13.75; p.stems(x, LAWN, z, 1.3, 0.45, 12, 0x8c5c4c); p.bush(x, LAWN + 0.85, z, 0.3, 0.6, 0.4, { n: 900, size: 0.095, colours: [0x5c8048, 0x4c7040, 0x6c8c50, 0x84a058, 0xa05848], up: 0.8 }) }
  g.lathe(paint(MAT.PLASTER, 0x3c4444), -8.2, -13.2, [[0.1, LAWN + 0.35], [0.17, LAWN + 0.45], [0.18, LAWN + 0.5], [0.14, LAWN + 0.47], [0.02, LAWN + 0.4]], 14)

  // bed along the wall, from the old steps to the planter, edged with half-round palisades
  p.field(LEFT + 0.09, -14.44, -9.74, -12.92, (x, z) => LAWN + 0.05 + 0.02 * noise(x * 3, z * 3, 6), C.bed, 0.2); p.litter(70, () => [p.span(LEFT + 0.15, -9.8), LAWN + 0.08, p.span(-14.4, -13)], 0.05)
  for (let z = -13.42; z > -14.44; z -= 0.1) { p.rnd(); const h = LAWN + 0.13 + 0.015 * r(), c = p.vary(C.slab, 0.85, 1.05); g.tube(c, [-9.72, LAWN - 0.1, z], [-9.72, h, z], 0.052, 0.05, 10, true, 0.75) }
  // ---- pad of the shop with its fan of steps
  const { x0: fx } = FAN
  g.box(AGG, LEFT + 0.09, LAWN - 0.4, -18.4, fx, PAD - 0.012, -15.2, F.PZ | F.PX, 0.7); g.solid(LEFT, 0, -18.4, fx, PAD, -15.2); g.solid(fx, 0, -18.4, -2.9, PAD, -16.75); p.slabs(LEFT + 0.09, -18.4, fx, -15.3, PAD, 0.5, 0.5); p.cope([[LEFT + 0.12, PAD - 0.05, -15.28], [fx + 0.1, PAD - 0.05, -15.28]], 0.36, 0.08, C.copingDark, 1)
  for (let i = 0; i < 4; i++) { const y = LAWN + ((i + 1) * (PAD - LAWN)) / 4, e = 0.004 * i /* each stands inside the one below */, A: P2 = [fx + e, FAN.z0 - i * 0.36], B: P2 = [FAN.x1 - i * 0.38, FRONT + 0.012 - e], rest: P2[] = [[-2.9 - e, FRONT + 0.01 - e], [-2.9 - e, WALL + e], [fx + e, WALL + e]]; p.rnd(); p.mass([A, B, ...rest], LAWN - 0.1, y - 0.04, C.pinkRiser, C.pinkRiser); p.mass([[A[0], A[1] + 0.02], [B[0] + 0.05, B[1]], ...rest], y - 0.04, y, C.pebble, C.pebble) }
  shop(p, -9.2, -18.25, -6.65, -15.95, PAD); p.pot(C.white, -5.85, PAD, -17.9, 0.14, 0.26, 1, false); p.beam(C.varnish, [-6.25, PAD, -17.75], [-6.55, PAD + 1.3, -17.85], 0.14, 0.03)
}

/** Garden cedar: keep the lower trunk clear beneath the hanging tips. */
function cedar(p: Plot, x: number, y: number, z: number, H: number) {
  const g = p.g, r = p.r, bark = paint(MAT.BARK, 0xc8b8a8), green = [0x486858, 0x547464, 0x3c5a4c, 0x628272, 0x446450]
  const spine = (h: number): Vec3 => [x + 0.04 * Math.sin(2 * h), y + h, z + 0.04 * Math.sin(1.4 * h)]
  const radius = (i: number) => 0.15 * (1 - i / 8) + 0.005
  p.rnd()
  for (let i = 0; i < 8; i++) g.tube(bark, spine(i ? H * i / 8 : -0.1), spine(H * (i + 1) / 8), radius(i), radius(i + 1), 10, false, i ? 1 : 0.7)
  const levels = 13
  for (let l = 0; l < levels; l++) {
    const t = l / levels, h = 1.55 + (H - 1.7) * t ** 0.92, R = 1.95 * (1 - t) ** 0.8 * (t < 0.06 ? 0.86 : 1) + 0.12, n = Math.round(mix(8, 4, t))
    const [cx, cy, cz] = spine(h)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832 + l * 2.4 + p.span(-0.25, 0.25), L = R * p.span(0.72, 1.1), c = Math.cos(a), s = Math.sin(a), lift = p.span(0.02, 0.16) * (0.4 + t), sag = p.span(0.08, 0.14)
      const at = (k: number): Vec3 => [cx + c * L * k, cy + L * (lift * k * 1.6 - sag * k * k * 1.9), cz + s * L * k]
      for (let k = 0; k < 4; k++) g.tube(bark, at(k / 4), at((k + 1) / 4), 0.032 * (1.1 - k / 4) * (1.15 - t), 0.032 * (0.85 - k / 4) * (1.15 - t) + 0.002, 4, false)
      // sprays: flat fans to both sides of the bough, drooping
      const m = p.many(Math.round(L * 720))
      for (let k = 0; k < m; k++) {
        const f = 0.14 + 0.88 * Math.sqrt(r()), w = (0.4 * Math.sin(Math.min(1, f) * 2.6) + 0.1) * Math.min(1, L * 0.55), e = p.span(-1, 1), P = at(Math.min(1.02, f)), drop = e * e * 0.3 * w + 0.12 * r() * f
        p.rnd(); leaf(g, r, leafy(p.pick(green), 2), P[0] - s * e * w, P[1] - drop + 0.02, P[2] + c * e * w, c * 0.6 - s * e * 0.8, 0.2, s * 0.6 + c * e * 0.8, p.fine < 1 ? 0.2 : 0.12, 0.42 + 0.58 * f, 0.24)
      }
    }
  }
  g.solid(x - 0.15, y, z - 0.15, x + 0.15, y + H, z + 0.15)
}

/** Shop: walls of dark red ribbed sheet, a roof of brown tiles falling towards the lawn. */
function shop(p: Plot, x0: number, z0: number, x1: number, z1: number, y: number) {
  const g = p.g, red = paint(MAT.METAL, 0x6c2c26), h1 = 2.15, h0 = 2.85
  p.ribs(red, [x0, y, z1], [x1, y, z1], [x1, y + h1, z1], [x0, y + h1, z1], 0.11, 0.028); p.ribs(red, [x1, y, z1], [x1, y, z0], [x1, y + h0, z0], [x1, y + h1, z1], 0.11, 0.028)
  g.quad(red, x0, y, z0, x0, y, z1, x0, y + h1, z1, x0, y + h0, z0, 0.6); g.quad(red, x1, y, z0, x0, y, z0, x0, y + h0, z0, x1, y + h0, z0, 0.6)
  g.box(paint(MAT.METAL, 0x4c2420), x1 + 0.03, y, z0 + 0.7, x1 + 0.055, y + 2, z0 + 1.55, F.PX); g.box(C.steel, x1 + 0.055, y + 0.95, z0 + 0.78, x1 + 0.08, y + 1.1, z0 + 0.81)
  g.box(paint(MAT.METAL, 0x3c1c1a), x0 + 0.1, y, z1 + 0.028, x0 + 0.75, y + 2, z1 + 0.034, F.PZ)
  const fall = (h1 - h0) / (z1 - z0), Y = (z: number) => y + h0 + 0.08 + fall * (z - z0), a = z0 - 0.15, b = z1 + 0.42, X0 = x0 - 0.3, X1 = x1 + 0.35
  p.deck(C.dark, paint(MAT.METAL, 0x8c2c24), [[X0, Y(b), b], [X1, Y(b), b], [X1, Y(a), a], [X0, Y(a), a]], 0.13); p.tiles(paint(MAT.CONCRETE, 0x6a5048), [X0 - 0.02, Y(b) + 0.004, b + 0.03], [X1 + 0.02, Y(b) + 0.004, b + 0.03], [X0 - 0.02, Y(a) + 0.004, a], { gauge: 0.36 })
  g.solid(x0, y - 1, z0, x1, y + h1, z1)
}

/** Summer house: a timber frame below a shingled roof, a closed store at its far end, a pergola at the near one. */
export function gazebo(p: Plot) {
  const g = p.g, r = p.r, x0 = 8.75, x1 = 12.7, z0 = -16.9, z1 = -12.5, y = LAWN + 0.17, w = paint(MAT.WOOD, 0x5c3c2e), red = paint(MAT.METAL, 0x7a2e28), e = 2.18, top = 3.3, xm = 10.7, S = -15.15
  g.box(paint(MAT.RENDER, 0xb8a898), x0, LAWN - 0.4, z0, x1, y - 0.03, z1, F.PZ | F.NX, 0.7); g.solid(x0, 0, z0, x1, y, z1)
  for (let i = 0; i < 27; i++) { const a = z0 + (i * (z1 - z0)) / 27; g.box(p.vary(paint(MAT.WOOD, 0x8c4c38), 0.85, 1.05), x0 - 0.05, y - 0.03, a + 0.003, x1, y, a + (z1 - z0) / 27 - 0.003, F.PY | F.NX | F.PZ) }
  g.box(paint(MAT.WOOD, 0x6c3428), x0 - 0.05, y - 0.17, S, x0 - 0.02, y - 0.03, z1, F.NX | F.PZ | F.NZ); for (const z of [-14.6, -13.9, -13.1]) g.box(C.white, x0 - 0.055, y - 0.13, z, x0 - 0.05, y - 0.08, z + 0.07, F.NX)
  // store with its walls of horizontal boards, the name plate of bent wire
  for (let i = 0; i < 15; i++) { const a = y + i * 0.146; g.box(p.vary(w, 0.95, 1.4), x0 - 0.024, a + 0.004, z0, x0 + 0.02, a + 0.142, S, F.ALL & ~F.PX, 0.95); g.box(p.vary(w, 0.95, 1.4), x0, a + 0.004, S - 0.02, x0 + 1.7, a + 0.142, S + 0.015, F.PZ | F.PX) } g.solid(x0 - 0.02, LAWN, z0, x0 + 1.7, y + e, S)
  g.box(C.white, x0 - 0.045, y + 1.02, -16.05, x0 - 0.025, y + 1.24, -15.6, F.ALL & ~F.PX); for (let i = 0; i < 4; i++) g.tube(C.dark, [x0 - 0.052, y + 1.08, -15.97 + i * 0.1], [x0 - 0.052, y + 1.18, -15.94 + i * 0.1], 0.006, 0.006, 4)
  // posts, plates, braces
  const post = (x: number, z: number, h = e) => { p.beam(w, [x, y, z], [x, y + h, z], 0.14, 0.14); g.solid(x - 0.07, y, z - 0.07, x + 0.07, y + h, z + 0.07) }
  for (const z of [S, -13.75, z1 + 0.08]) { post(x0 + 0.05, z); post(x1 - 0.05, z) } post(xm, z1 + 0.08, 2.9)
  for (const x of [x0 + 0.05, x1 - 0.05]) p.beam(w, [x, y + e + 0.07, z0], [x, y + e + 0.07, z1 + 0.35], 0.14, 0.16); p.beam(w, [xm, y + top - 0.1, z0], [xm, y + top - 0.1, z1 + 0.35], 0.12, 0.18)
  for (const z of [z1 + 0.08, S]) { p.beam(w, [x0, y + e + 0.02, z], [x1, y + e + 0.02, z], 0.12, 0.16); for (const s of [-1, 1]) p.beam(w, [xm + s * 0.95, y + e + 0.06, z], [xm + s * 0.06, y + top - 0.35, z], 0.08, 0.1) } for (const s of [-1, 1]) p.beam(w, [xm + s * 0.08, y + 1.35, z1 + 0.08], [xm + s * 0.95, y + e, z1 + 0.08], 0.09, 0.11)
  // roof: rafters, boards underneath, shingles
  const k = (top - e) / (xm - x0), Y = (x: number) => y + top + 0.12 - k * Math.abs(x - xm), a = z0 - 0.12, b = z1 + 0.55, o = 0.55
  for (const s of [-1, 1]) { const X = s < 0 ? x0 - o : x1 + o; const c: Vec3[] = [[X, Y(X), b], [xm, Y(xm), b], [xm, Y(xm), a], [X, Y(X), a]]; p.deck(w, w, s < 0 ? c : [c[1], c[0], c[3], c[2]], 0.07); if (s < 0) shingles(p, [X - 0.02, Y(X) + 0.004, a - 0.01], [X - 0.02, Y(X) + 0.004, b + 0.01], [xm, Y(xm) + 0.004, a - 0.01], 0x7c5a50); else shingles(p, [X + 0.02, Y(X) + 0.004, b + 0.01], [X + 0.02, Y(X) + 0.004, a - 0.01], [xm, Y(xm) + 0.004, b + 0.01], 0x7c5a50)
    for (let i = 0; i < 6; i++) { const z = a + 0.2 + (i * (b - a - 0.4)) / 5; p.beam(w, [X + s * -0.05, Y(X) - 0.13, z], [xm, Y(xm) - 0.13, z], 0.07, 0.12) } g.solid(Math.min(X, xm), y + e, a, Math.max(X, xm), y + top - 0.4, b); g.box(C.bronze, X - 0.03, Y(X) - 0.08, a, X + 0.03, Y(X) + 0.01, b) }
  g.box(shade(C.roof, 1.1), xm - 0.1, Y(xm) - 0.02, a, xm + 0.1, Y(xm) + 0.03, b)
  // back wall of ribbed red sheet, bench, lounge chair, things standing about
  p.ribs(red, [x1 - 0.02, y, z1 + 0.4], [x1 - 0.02, y, S], [x1 - 0.02, y + 1.35, S], [x1 - 0.02, y + 1.35, z1 + 0.4], 0.14, 0.03, true); p.ribs(red, [x1, LAWN, -9.9], [x1, LAWN, z1 + 0.4], [x1, LAWN + 1.5, z1 + 0.4], [x1, LAWN + 1.5, -9.9], 0.14, 0.03, true)
  g.at(11.2, y, -14.5, -Math.PI / 2 + 0.1, () => { for (let i = 0; i < 4; i++) g.box(p.vary(w, 1.1, 1.5), -0.75, 0.4, -0.2 + i * 0.1, 0.75, 0.43, -0.115 + i * 0.1); for (let i = 0; i < 4; i++) g.box(p.vary(w, 1.1, 1.5), -0.75, 0.5 + i * 0.1, -0.27, 0.75, 0.585 + i * 0.1, -0.24); for (const s of [-0.7, 0.7]) { g.box(C.dark, s - 0.02, 0, -0.26, s + 0.02, 0.9, -0.22); g.box(C.dark, s - 0.02, 0, 0.14, s + 0.02, 0.42, 0.18); g.box(C.dark, s - 0.02, 0.62, -0.24, s + 0.02, 0.65, 0.16) } })
  g.at(9.75, y, -14.35, -0.7, () => { const c = paint(MAT.PLASTER, 0x7488a0); p.rnd(); for (const s of [-0.26, 0.26]) { p.beam(c, [s, 0, 0.35], [s, 0.95, -0.5], 0.035, 0.05); p.beam(c, [s, 0, -0.4], [s, 0.42, 0.45], 0.035, 0.05); p.beam(c, [s, 0.62, -0.3], [s, 0.6, 0.3], 0.045, 0.03) } for (let i = 0; i < 7; i++) g.box(c, -0.25, 0.4 + i * 0.09, -0.02 - i * 0.075, 0.25, 0.46 + i * 0.09, 0.005 - i * 0.075); for (let i = 0; i < 5; i++) g.box(c, -0.25, 0.4, 0.03 + i * 0.085, 0.25, 0.42, 0.095 + i * 0.085) })
  p.pot(paint(MAT.PLASTER, 0xd86830), 9.05, y, -14.95, 0.13, 0.24, 1); p.rocks(8, () => [p.span(9.3, 10), y + 0.08, p.span(-15, -14.75)], 0.12, 0.2, [C.whiteRock])
  p.block(paint(MAT.WOOD, 0x6c4a3a), 11.3, LAWN, -12.05, 12.6, LAWN + 1.05, -11.35, F.ALL, 0.7); g.box(paint(MAT.WOOD, 0xa89080), 11.22, LAWN + 1.05, -12.1, 12.65, LAWN + 1.11, -11.28); g.lathe(paint(MAT.PLASTER, 0x3c444c), 11.0, -11.6, [[0.12, LAWN + 0.02], [0.13, LAWN + 0.25], [0.08, LAWN + 0.3], [0.05, LAWN + 0.36]], 12)
  // pergola with a vine: beams running out of the roof, bars across
  for (const [x, h] of [[x0 + 0.5, 2.55], [xm, 3.2], [x1 - 0.4, 2.7]]) p.beam(w, [x, y + h, z1 + 0.2], [x, y + h + 0.15, z1 + 1.9], 0.11, 0.2); for (const [q, h] of [[0.8, 0.13], [1.3, 0.17], [1.8, 0.21]]) { p.beam(w, [x0 + 0.1, y + 2.5 + h, z1 + q], [xm, y + 3.25 + h, z1 + q], 0.09, 0.14); p.beam(w, [xm, y + 3.25 + h, z1 + q], [x1, y + 2.62 + h, z1 + q], 0.09, 0.14) }
  for (let i = 0; i < 9; i++) { const x = x0 + 0.2 + i * 0.46, h = 3.36 - 0.36 * Math.abs(x - xm); g.tube(C.dark, [x, y + h, z1 + 0.5], [x, y + h + 0.12, z1 + 2.3], 0.014, 0.014, 5) }
  for (let i = 0; i < p.many(26); i++) { let q: Vec3 = [p.span(x0 + 0.2, x1), y + 3.1, z1 + p.span(0.6, 1.6)]; for (let j = 0; j < 7; j++) { const n: Vec3 = [Math.min(x1, Math.max(x0, q[0] + p.span(-0.35, 0.35))), y + 3.42 - 0.34 * Math.abs(q[0] - xm) + p.span(-0.05, 0.22), z1 + Math.min(2.5, Math.max(0.5, q[2] - z1 + p.span(-0.35, 0.4)))]; g.tube(C.bark, q, n, 0.011, 0.008, 4, false); if (r() < 0.6) g.tube(C.twig, n, [n[0] + p.span(-0.2, 0.2), n[1] - p.span(-0.15, 0.5), n[2] + p.span(-0.2, 0.2)], 0.004, 0.002, 3, false); q = n } }
  g.pipe(C.bark, [[8.95, LAWN, -11.95], [8.98, LAWN + 1.4, -12.05], [9.05, y + 2.6, -12.0]], 0.035, 7)
  // trellis and wind chimes between the posts, holly with pale edges in front of the store
  for (let i = 0; i < 5; i++) { p.beam(w, [x0 + 0.03, y + 0.1, -13.6 + i * 0.25], [x0 + 0.03, y + 1.9, -13.6 + i * 0.25], 0.025, 0.02) } for (let j = 0; j < 6; j++) p.beam(w, [x0 + 0.05, y + 0.3 + j * 0.3, -13.7], [x0 + 0.05, y + 0.3 + j * 0.3, -12.5], 0.025, 0.02)
  p.stems(8.62, LAWN, -13.1, 1.5, 0.3, 24, 0x94705c); p.bush(8.55, LAWN + 0.22, -13.7, 0.28, 0.22, 0.25, { n: 220, size: 0.09, colours: [0x54744c, 0x64845a] })
  p.bush(8.3, LAWN + 0.42, -15.75, 0.5, 0.42, 0.55, { n: 900, size: 0.08, colours: [0xd8dcc0, 0x7c9474, 0xc4ccb0, 0x64805c], core: 0x44553c }); p.bush(8.35, LAWN + 1.1, -15.85, 0.24, 0.42, 0.24, { n: 260, size: 0.08, colours: [0xd8dcc0, 0x7c9474, 0xc4ccb0] })
}

/** Lattice mast, its arms hung with ceramic bells and balls, an old climber round its foot. */
export function mast(p: Plot) {
  const g = p.g, r = p.r, x = 7.0, z = -12.85, H = 5.4, s = 0.2, q = (i: number, y: number): Vec3 => { const k = s * (1 - 0.35 * y / H), a = i * 2.0944 + 0.4; return [x + Math.cos(a) * k, LAWN + y, z + Math.sin(a) * k] }
  p.rnd(); for (let i = 0; i < 3; i++) { p.beam(C.dark, q(i, 0), q(i, H), 0.035, 0.035); for (let j = 0; j < 15; j++) g.tube(C.dark, q(i, (j * H) / 15), q((i + (j % 2 ? 2 : 1)) % 3, ((j + 1) * H) / 15), 0.007, 0.007, 4, false) } g.solid(x - 0.15, LAWN, z - 0.15, x + 0.15, LAWN + H, z + 0.15)
  for (const [y, a, L] of [[3.7, 0.3, 0.95], [3.95, 2.1, 0.8], [3.5, 3.9, 0.9], [4.35, 5.2, 0.75], [4.2, 1.2, 0.7]]) {
    const e: Vec3 = [x + Math.cos(a) * L, LAWN + y + 0.06, z + Math.sin(a) * L]; g.tube(C.dark, [x, LAWN + y, z], e, 0.01, 0.008, 5)
    for (const t of [0.45, 0.72, 1]) { const X = mix(x, e[0], t), Z = mix(z, e[2], t), d = p.span(0.1, 0.35), Y = LAWN + y + 0.05 - d, c = p.vary(paint(MAT.PLASTER, p.pick([0xc89058, 0xe0c898, 0xa8b4a0, 0xd0a070, 0x8c6c54])), 0.85, 1.1); g.tube(C.dark, [X, Y, Z], [X, LAWN + y + 0.05, Z], 0.002, 0.002, 3, false); if (r() < 0.5) p.ball(c, X, Y, Z, p.span(0.05, 0.085), 11); else for (let k = 0; k < 3; k++) g.lathe(c, X, Z, [[0.07 - k * 0.012, Y - k * 0.09 - 0.06], [0.045, Y - k * 0.09 - 0.02], [0.012, Y - k * 0.09]], 10) }
  }
  for (let i = 0; i < p.many(30); i++) { let a = r() * 6.28, y = 0, l: Vec3 = [x + Math.cos(a) * 0.3, LAWN, z + Math.sin(a) * 0.3]; const h = p.span(1.4, 3.6); while (y < h) { y += 0.28; a += p.span(-0.6, 0.8); const k = 0.2 + 0.12 * r(), n: Vec3 = [x + Math.cos(a) * k, LAWN + y, z + Math.sin(a) * k]; g.tube(C.bark, l, n, 0.009, 0.007, 4, false); if (r() < 0.7) g.tube(C.twig, n, [n[0] + p.span(-0.22, 0.22), n[1] - p.span(0, 0.3), n[2] + p.span(-0.22, 0.22)], 0.0035, 0.002, 3, false); l = n } }
}

/** Two low walls with beds between them, one behind the other, cut at the steps. */
export function tiers(p: Plot) {
  const g = p.g, r = p.r, { x0, x1, f } = STEPS
  const low = (a: P2[], y: number, foot: number) => { p.run(a, foot, y, 0.2, AGG); p.cope(a.map((q): Vec3 => [q[0], y, q[1]]), 0.34, 0.07, C.copingDark, 1.1) }
  // left of the steps
  g.solid(-2.9, 0, WALL, x0, TIER, FRONT); g.solid(-10.3, 0, -21.5, x0, FIRST, WALL)
  const left: P2[] = [[-2.86, WALL + 0.06], [-2.86, -17.0], [4.75, -17.0], [5.12, -17.2], [5.3, -17.55], [5.3, WALL + 0.06]]
  low(left, TIER, LAWN - 0.3); p.field(across(left, -1), WALL + 0.06, across(left, 1), -17.0, (x, z) => TIER - 0.09 + 0.03 * noise(x * 2, z * 2, 7), C.bed, 0.3)
  low([[LEFT + 0.12, WALL - 0.1], [4.95, WALL - 0.1], [5.3, WALL - 0.4], [5.3, f[0][1] - 0.35]], FIRST + 0.05, LAWN)
  p.rocks(p.many(110), () => [p.span(-2.6, 5), TIER - 0.05, p.span(-17.35, -17.12)], 0.035, 0.085, [C.whiteRock, C.whiteRock, C.rock]); p.litter(280, () => [p.span(-2.6, 5.1), TIER - 0.05, p.span(-18.3, -17.1)], 0.05)
  for (const [x, h] of [[-2.1, 0.8], [-0.6, 0.7], [0.5, 0.75], [2.3, 0.55]]) p.stems(x, TIER - 0.1, -17.9, h, 0.45, 26, 0xa87c68); p.hydrangea(-1.3, TIER - 0.1, -17.8, 0.6, 0.4, 16); p.bush(3.3, TIER + 0.1, -17.7, 0.3, 0.16, 0.25, { n: 260, size: 0.05, colours: [0xa8583c, 0x8c6c4c] })
  // right of them, up to the summer house
  g.solid(x1, 0, WALL, 8.75, TIER, FRONT); g.solid(x1, 0, -21.5, 14.2, FIRST, WALL)
  const right: P2[] = [[7.5, WALL + 0.06], [7.5, -17.5], [7.68, -17.15], [8.0, -16.98], [8.72, -16.98]]
  low(right, TIER, LAWN - 0.3); p.field(across([...right, [8.75, WALL + 0.06]], -1), WALL + 0.06, 8.75, -16.98, (x, z) => TIER - 0.09 + 0.03 * noise(x * 2, z * 2, 7), C.bed, 0.3)
  low([[7.5, f[0][1] - 0.35], [7.5, WALL - 0.45], [7.85, WALL - 0.1], [13.7, WALL - 0.1]], FIRST + 0.05, LAWN)
  for (const [x, z, h] of [[7.95, -17.9, 0.85], [8.3, -17.6, 0.8], [8.05, -17.4, 0.6]]) p.stems(x, TIER - 0.1, z, h, 0.4, 40, 0xa07464)
  p.column(8.55, TIER - 0.1, -17.75, 2.0, 0.34, t => (t < 0.15 ? 0.7 + 2 * t : 1 - 0.85 * ((t - 0.15) / 0.85) ** 1.4), { n: 2400, size: 0.085, colours: [0xc8b850, 0xb0a844, 0xd8c85c, 0x98983c], core: 0x6c6828 })
  for (const [a, b] of [[4.7, x0], [x1, 8.05]]) g.box(C.pebbleDark, a, LAWN - 0.4, -17.6, b, LAWN - 0.006, f[0][0], F.PY | F.PZ); for (const [a, b] of [[5.05, x0], [x1, 7.8]]) g.box(C.pebbleDark, a, LAWN - 0.4, -17.6, b, LAWN + 0.3, f[0][0] - 0.26, F.PY | F.PZ | F.PX | F.NX) // fills the corners between the beds, the paving and the first step
  // the steps themselves; the lamp in the wall
  p.flight({ x0, x1, z0: f[0][0], z1: f[0][1], y0: LAWN, y1: FIRST, n: 13, riser: C.pinkRiser, tile: 2.1, skirt: 0, foot: LAWN - 0.2 }); g.box(C.steel, x1 - 0.004, FIRST - 0.35, -18.7, x1, FIRST - 0.23, -18.52, F.NX)
  g.solid(x0, 0, f[1][0], x1, FIRST, f[0][1]); p.slabs(x0, f[1][0], x1, f[0][1], FIRST, 0.5, 0.35); g.box(C.pinkRiser, x0, FIRST - 0.3, f[0][1] - 0.1, x1, FIRST - 0.02, f[0][1] - 0.01, F.PZ | F.PY)
  // firethorn with red berries hanging over both walls
  for (const [x, n, L] of [[4.0, 26, 1.25], [1.9, 9, 0.7], [8.7, 26, 1.25], [10.2, 8, 0.7]]) p.berries(x, FIRST + 0.05, WALL - 0.35, L, n, 0, 1, 0.65)
  void r
}

/** Terrace above the lawn; the path runs to the aviary on the left, to a paved place on the right. */
export function first(p: Plot) {
  const g = p.g, r = p.r, Y = FIRST, { x0, x1 } = STEPS, z1 = WALL - 0.2, z0 = -21.45
  const y = (x: number, z: number) => Y - 0.02 + 0.03 * noise(x * 1.3, z * 1.3, 11), soil = (x: number, z: number): Paint => (noise(x * 1.2, z * 1.2, 13) > 0.25 ? C.lawn : C.litter)
  p.field(LEFT + 0.09, z0, x0 - 0.1, z1, y, soil, 0.35); p.field(x1 + 0.1, z0, 14.2, z1, y, (x, z) => (noise(x, z, 14) > 0.4 ? C.bed : C.litter), 0.35)
  p.litter(900, () => { const l = r() < 0.55, x = l ? p.span(-10, 5.1) : p.span(7.7, 13.8), z = p.span(z0 + 0.1, z1 - 0.1); return [x, y(x, z), z] }, 0.05); p.rocks(p.many(90), () => { const l = r() < 0.5, x = l ? p.span(-8, 5) : p.span(7.8, 13.6), z = p.span(z0 + 0.2, z1 - 0.2); return [x, y(x, z), z] }, 0.02, 0.06, [C.rock, C.whiteRock])
  p.cover(1500, () => { const x = r() < 0.7 ? p.span(-8, 2.5) : p.span(7.8, 13), z = p.span(z0 + 0.1, z1 - 0.1); return noise(x * 1.2, z * 1.2, 13) > 0.15 ? [[x, y(x, z) + 0.01, z], [0, 1, 0]] : null }, 0.04, [0x7c9c50, 0x8cac5c, 0xa0a868])
  // ---- left: path of slabs, yews clipped to balls, cherry laurel along the cages
  for (let x = x0 - 0.45; x > -6.4; x -= 0.46) g.at(x, Y, -20.55 + 0.04 * Math.sin(x * 3), p.span(-0.06, 0.06), () => { const q = p.vary(C.slab, 0.88, 1.03), e = 0.012 * r(); g.box(q, -0.215, -0.03, -0.24, 0.215, 0.03 + e, 0.24, F.NOBOTTOM, 0.7) })
  const yew = (x: number, z: number, q: number[][]) => q.forEach(([dx, h, dz, s]) => { g.tube(C.bark, [x, Y - 0.05, z], [x + dx, Y + h, z + dz], 0.05, 0.03, 6, false); p.bush(x + dx, Y + h, z + dz, s, s * 0.82, s, { n: Math.round(6200 * s), size: 0.06, colours: [0x54603a, 0x646c40, 0x485434, 0x74784a], core: 0x30371f }) })
  yew(3.75, -19.35, [[-0.55, 1.2, 0.05, 0.5], [0.15, 1.5, -0.1, 0.52], [0.72, 1.12, 0.1, 0.46], [0.1, 0.72, 0.35, 0.42], [0.95, 0.62, -0.05, 0.36]]); yew(2.2, -19.0, [[0, 0.42, 0, 0.46]])
  p.bush(4.0, Y + 0.95, -21.0, 1.1, 0.95, 0.36, { n: 1900, size: 0.17, colours: [0x74984c, 0x84a854, 0x64883f, 0xa8b858, 0xc8c860], core: 0x3c5228, up: 0.8 }); p.bush(1.9, Y + 0.8, -21.05, 1.15, 0.8, 0.32, { n: 1600, size: 0.17, colours: [0x74984c, 0x84a854, 0x64883f, 0xa8b858], core: 0x3c5228, up: 0.8 })
  treeDisc(p, 1.2, Y + 0.03, -19.7, 0.27, paint(MAT.WOOD, 0x8c6c58)); for (let i = 0; i < 6; i++) { const a = i * 1.047; g.tube(paint(MAT.PLASTER, 0x5c98c0), [-1.9 + Math.cos(a) * 0.5, Y, -19.6 + Math.sin(a) * 0.5], [-1.9 - Math.cos(a) * 0.08, Y + 2.1, -19.6 - Math.sin(a) * 0.08], 0.011, 0.011, 5) }
  for (const [x, z] of [[-0.9, -19.3], [-1.1, -19.9], [-0.4, -19.8]]) p.pot(paint(MAT.PLASTER, 0x34363a), x, Y, z, 0.2, 0.2, 1); p.bush(-2.8, Y + 0.18, -19.4, 0.5, 0.22, 0.4, { n: 460, size: 0.06, colours: [0x84a058, 0x94ac64] })
  sheaf(p, -3.1, Y, -20.95, 1.5); for (const [x, z, h] of [[-0.1, -20, 0.8], [-3.9, -19.3, 0.9], [0.6, -18.95, 0.5]]) p.stems(x, Y, z, h, 0.4, 22, 0xa8806c)
  // aviary at the far end, in front of a wall of grey render
  { const X = -6.6, a = -21.3, b = -19.5; p.wall([X - 1.15, -21.45], [X - 1.15, -18.6], Y, Y + 3.1, Y + 3.1, 0.2, paint(MAT.RENDER, 0xb4aea2)); p.cope([[X - 1.15, Y + 3.1, -21.45], [X - 1.15, Y + 3.1, -18.6]], 0.3, 0.05, C.copingDark, 1)
    const white = paint(MAT.PLASTER, 0xf0f0ec), net = paint(MAT.METAL, 0x9ca4a4, 2); for (const z of [a, (a + b) / 2, b]) p.beam(white, [X, Y, z], [X, Y + 2, z], 0.05, 0.05); for (const h of [0.04, 1.6, 1.98]) p.beam(white, [X, Y + h, a], [X, Y + h, b], 0.05, 0.05); for (const z of [a, b]) for (const h of [0.04, 1.98]) p.beam(white, [X, Y + h, z], [X - 1.05, Y + h, z], 0.05, 0.05)
    for (let i = 0; i < 44; i++) { const z = mix(a, b, i / 44); g.quad(net, X, Y, z + 0.0025, X, Y, z - 0.0025, X, Y + 2, z - 0.0025, X, Y + 2, z + 0.0025) } for (let i = 0; i < 48; i++) { const h = (i / 48) * 2; g.quad(net, X, Y + h, b, X, Y + h, a, X, Y + h + 0.005, a, X, Y + h + 0.005, b) } g.box(paint(MAT.WOOD, 0xb08860), X - 1.05, Y + 1.3, -20.6, X - 0.75, Y + 1.65, -20.25); g.quad(paint(MAT.METAL, 0xa8b0b0), X + 0.05, Y + 2.02, b, X + 0.05, Y + 2.02, a, X - 1.05, Y + 2.1, a, X - 1.05, Y + 2.1, b) }
  // ---- right: wave of round pavers, place of slabs edged with stones
  for (let i = 0; i < 8; i++) crescent(p, 7.95 + 0.05 * i + 0.012 * i * i, Y + 0.012 + 0.002 * i, -19.1 - i * 0.24, Math.PI / 2 + 0.5 - i * 0.09, 0.27); for (let i = 0; i < 5; i++) crescent(p, 9.15 + 0.12 * Math.sin(i), Y + 0.012 + 0.002 * i, -20.6 + i * 0.4, 0.2, 0.27)
  p.slabs(9.7, -21.1, 12.2, -19.1, Y + 0.07, 0.5, 0.5, C.slab); g.box(C.slab, 9.7, Y - 0.05, -21.1, 12.2, Y + 0.06, -19.1, F.SIDES, 0.6); g.solid(9.7, Y, -21.1, 12.2, Y + 0.07, -19.1); p.slabs(8.75, -21.2, 9.65, -20.7, Y + 0.05, 0.45, 0.5, C.slab, { free: () => true })
  p.rocks(26, () => { const t = r(); return t < 0.5 ? [p.span(9.6, 12.6), Y, p.span(-19, -18.8)] : [p.span(12.3, 12.7), Y, p.span(-21, -19)] }, 0.08, 0.2, [C.whiteRock, C.rock]); g.box(C.white, 11.4, Y + 0.09, -20.95, 11.95, Y + 0.13, -20.6)
  p.bush(8.75, Y + 0.12, -18.95, 0.42, 0.14, 0.24, { n: 300, size: 0.09, colours: [0x8c9c90, 0x7c8c7c, 0xa88c84] }); p.grass(10.4, Y, -18.8, 0.35, 0.4, 90, [0x9cac5c, 0xb8b870], MAT.GRASS); p.bush(8.2, Y + 0.14, -21.05, 0.34, 0.16, 0.24, { n: 240, size: 0.07, colours: [0x7c9450, 0x8ca45c] })
  // young tree on a stake before the cream wall, straw, a wild tree that kept its red leaves
  g.tube(C.pale, [8.62, Y - 0.1, -20.75], [8.62, Y + 1.0, -20.75], 0.018, 0.018, 6); bare(p, 8.7, Y, -20.72, 1.75, { wood: 0xa88c7c, trunk: 0.017, limbs: 4, depth: 3, spread: 0.6 }); sheaf(p, 12.05, Y, -21.2, 1.4)
  bare(p, 12.85, Y, -20.7, 4.4, { wood: 0xa09088, trunk: 0.075, limbs: 5, depth: 4, spread: 0.55, up: 0.4, tip: q => { if (r() < 0.75) for (let i = 0; i < p.many(3); i++) { p.rnd(); leaf(g, r, paint(MAT.FOLIAGE, p.pick([0xa8482c, 0x94402c, 0xb8603c]), 2), q[0] + p.span(-0.12, 0.12), q[1] - 0.1 * r(), q[2] + p.span(-0.12, 0.12), 0.2, 0.3, 0.2, 0.09, 0.9) } } })
  for (const [x, h, z] of [[12.4, 1.9, -20.2], [12.95, 2.15, -20.0]]) { g.box(paint(MAT.WOOD, 0xc87848), x - 0.09, Y + h, z - 0.09, x + 0.09, Y + h + 0.15, z + 0.09); g.lathe(paint(MAT.PLASTER, 0xa85038), x, z, [[0.16, Y + h + 0.15], [0.02, Y + h + 0.27]], 4); g.tube(C.dark, [x, Y + h + 0.27, z], [x, Y + h + 0.6, z], 0.003, 0.003, 3) }
  p.column(13.45, Y, -20.0, 3.5, 0.62, t => (t < 0.1 ? 0.8 + 2 * t : 1 - 0.8 * ((t - 0.1) / 0.9) ** 1.5), { n: 5600, size: 0.09, colours: [0x3c5434, 0x4c6440, 0x344a2e], core: 0x222e1c }); p.stump(12.75, Y, -19.3, 0.85, 0.16, 0xc4bcb0); p.bush(13.0, Y + 0.4, -19.25, 0.45, 0.4, 0.3, { n: 360, size: 0.13, colours: [0x54704c, 0x486444] })
  { const x = 13.35, z = -18.75; g.pipe(C.bark, [[x, Y - 0.1, z], [x + 0.06, Y + 0.7, z], [x - 0.05, Y + 1.5, z]], 0.08, 8); p.bush(x, Y + 2.3, z, 1.25, 1.35, 1.0, { n: 3800, size: 0.17, colours: [0x54784c, 0x648858, 0x446840, 0x74946a], core: 0x2c4028, up: 0.7 }) }
  g.solid(13.9, 0, -21.5, 14.2, Y + 0.5, WALL); g.box(AGG, 13.95, LAWN, -21.5, 14.2, Y + 0.45, WALL, F.ALL, 0.7)
  p.fence([14.05, Y + 0.45, WALL], [14.05, Y + 0.45, -21.5], 1.1, C.green, { step: 1.8 })
}

/** Straw tied to a sheaf. */
export function sheaf(p: Plot, x: number, y: number, z: number, h: number) {
  const c = [0xd8c094, 0xc4a878, 0xe4d0a8, 0xb09468]; p.g.lathe(paint(MAT.FABRIC, 0xb89c70), x, z, [[h * 0.15, y], [h * 0.12, y + h * 0.45], [h * 0.07, y + h * 0.7], [h * 0.1, y + h * 0.9]], 9, 0.7); p.grass(x, y, z, h * 0.75, h * 0.24, 170, c); p.grass(x, y + h * 0.68, z, h * 0.35, h * 0.2, 130, c); p.g.lathe(paint(MAT.FABRIC, 0xc8a878), x, z, [[h * 0.08, y + h * 0.68], [h * 0.09, y + h * 0.71], [h * 0.08, y + h * 0.74]], 9)
}
