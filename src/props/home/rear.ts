import type { Vec3 } from '../../contracts'
import { F, MAT, noise, paint, shade } from '../geo'
import { leaf } from '../nature'
import { C, across, leafy, mix, smooth, type P2, type Plot } from './kit'
import { handrail } from './front'
import { BED, ANNEX, COURT, DAISY, GARAGE, GARAGE_STEPS, HALL, HOUSE, LANDING, LAWN, LEFT, NICHE, OLD, PATIO, PLANTER, PLOT, TERRACE as T, WORKSHOP, old, slope, veg } from './plan'

// Left of the house and behind it: old steps along the boundary, the vegetable bed below the lawn, the court with its
// planter, rock gardens on both sides of it.

const PLUM = paint(MAT.RENDER, 0x8a6660)
/** Back wall of the house and left wall of its rear wing. */
const WING = ANNEX - 0.005, REAR = HOUSE.rear - 0.005
/** The low wall between lawn and vegetable bed. */
const LOW = -11.68, CAP = LAWN + 0.36

/** Flower of broken tiles: bands of colour sweep up from a red blossom and bend to the right, agates beside them. */
function whirl(p: Plot, w: number, h: number) {
  const cx = w * 0.47, cy = h * 0.32, sage = 0x84a078, blue = 0x8494a0, sand = 0xe0b888, white = 0xf0ece4, gold = 0xd8ac50, amber = 0xe08c40, olive = 0x747c50, rust = 0xa05c3c, tan = 0xd4a080, cream = 0xf0e0a8
  // from the outside in: where each band ends, and its colours from the blossom outwards
  const bands: [number, [number, number][]][] = [
    [113, [[0.86, sage], [1.03, white], [1.22, blue], [1.46, white], [9, sage]]],
    [87, [[0.74, tan], [0.9, 0xe8d090], [0.98, tan], [1.2, gold], [9, tan]]],
    [71, [[0.6, olive], [0.74, blue], [0.92, olive], [9, blue]]],
    [38, [[0.98, amber], [9, tan]]],
    [18, [[9, sand]]],
  ]
  const agates = [[0.27, 0.925, 0.05], [0.19, 0.845, 0.055], [0.145, 0.75, 0.05], [0.13, 0.65, 0.05]]
  p.mosaic(0, 0, w, h, 0.043, (u, v) => {
    const x = u - cx, y = v - cy, d = Math.hypot(x, y), a = Math.atan2(y, x) * 57.3
    if (d < 0.055) return 0xe0c468
    if (d < 0.13 + 0.18 * ((1 + Math.cos(((a - 90) * 6) / 57.3)) / 2) ** 0.7) return 0xb02838
    { const q = Math.hypot(x - 0.16, y - 0.3); if (q < 0.05) return 0x6c6460; if (q < 0.13 || (d < 0.3 && a > 45 && a < 78)) return cream }
    // a white ribbon to the right, crossed by black lozenges
    const top = -0.25 + 0.44 * x, low = -0.36 + 0.27 * x
    if (x > 0.08 && y < top && y > low) return white
    if (x > 0.02 && y <= low) return y > low - 0.13 - 0.05 * x ? (x > 0.55 ? olive : sage) : rust
    if (y > top && a > -20 && a < 160) { const e = a + 21.6 * d * d; if (e < 138.5) for (const [end, parts] of bands) if (e > end) return parts.find(q => d < q[0])![1] }
    // below the blossom: a stalk, pale tiles with one white lozenge, orange in the corner
    const stalk = -0.17 + 0.32 * Math.min(0, y + 0.12) - 0.1 * Math.min(0, y + 0.12) ** 2
    if (y < 0 && x > stalk) return x < stalk + 0.12 ? sage : Math.abs(x + 0.16) + Math.abs(y + 0.36) < 0.085 ? white : p.r() < 0.5 ? tan : 0xb88868
    if (y < 0.02 - 0.25 * (x + 0.5) ** 2) return p.r() < 0.6 ? amber : 0xd07c38
    return p.r() < 0.5 ? 0xe4c090 : 0xdcb480
  }, paint(MAT.CONCRETE, 0xf0dcb8))
  // polished slices of agate, and lozenges in two staggered rows across the ribbon
  const g = p.g, oval = (x: number, y: number, r: number, z: number, hex: number) => { p.rnd(); g.poly(paint(MAT.METAL, hex), Array.from({ length: 18 }, (_, i): Vec3 => { const a = (i / 18) * 6.2832; return [x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * (1 + 0.07 * Math.sin(a * 3 + x * 40)), z] })) }
  for (const [i, [q, t, r]] of [...agates, [(cx + 0.16) / w, (cy + 0.31) / h, 0.05]].entries()) { const x = w * q, y = h * t; oval(x, y, r, 0.011, i === 4 ? 0x5c5450 : 0x1c1a1c); oval(x, y, r * 0.66, 0.0125, [0x34302c, 0x4c4844, 0x9c6848, 0x54585c, 0x9c948c][i]); oval(x + 0.004, y - 0.004, r * 0.34, 0.014, [0x5c5850, 0x807870, 0xd8c8a8, 0xb8c0c4, 0xc8c0b4][i]) }
  for (let i = 0; i < 7; i++) { const x = cx + 0.4 + i * 0.03 + (i % 2) * 0.075, y = cy - 0.02 - i * 0.078, a = 0.044, b = 0.058; p.rnd(); g.poly(paint(MAT.METAL, 0x18181a), [[x, y - b, 0.0105], [x + a, y - 0.012, 0.0105], [x, y + b, 0.0105], [x - a, y + 0.012, 0.0105]]) }
}

/** Daisy of white ceramic on a green stem, in the plane z = 0. */
function daisy(p: Plot, x: number, y0: number, y1: number, s: number, lean = 0, turn = 0) {
  const g = p.g, green = paint(MAT.PLASTER, 0x3c7434), pale = paint(MAT.PLASTER, 0xf4f0ea)
  p.beam(green, [x + lean, y0, 0.012], [x, y1, 0.012], 0.02, 0.022)
  if (s) for (let i = 0; i < 13; i++) { if (turn && i > 8) continue; const a = (i / 13) * 6.2832 + turn, c = Math.cos(a), n = Math.sin(a), q = (l: number, t: number, d: number): Vec3 => [x + c * l * s - n * t * s, y1 + n * l * s + c * t * s, d]; g.poly(p.vary(pale, 0.92, 1.05), [q(0.12, -0.05, 0.03), q(0.7, -0.16, 0.042), q(0.98, 0, 0.034), q(0.7, 0.16, 0.042), q(0.12, 0.05, 0.03)]) }
  if (s) g.tube(paint(MAT.PLASTER, 0xe0b050), [x, y1, 0.02], [x, y1, 0.052], s * 0.24, s * 0.16, 10)
}

/** Passage between garage and house: roofed, three tiled steps down to a hall, the mosaic at its end. */
export function passage(p: Plot) {
  const g = p.g, x0 = GARAGE.x1, x1 = -HOUSE.side - 0.005, F0 = HOUSE.front + 0.005, S = -1.45, E = GARAGE.z0, cotto = paint(MAT.PAVING, 0x94705c), umber = paint(MAT.PLASTER, 0x5c3a30)
  p.slabs(x0, S, x1, F0, T, 0.44, 0.48); g.solid(-7.1, 0, S, x1, T, F0)
  const h = (T - NICHE) / 3
  for (let i = 0; i < 3; i++) { const y = T - (i + 1) * h, z = S - i * 0.3
    for (let k = 0; k < 6; k++) { const a = x0 + ((x1 - x0) * k) / 6, b = x0 + ((x1 - x0) * (k + 1)) / 6; if (i < 2) g.box(p.vary(cotto, 0.75, 1), a + 0.003, y - 0.05, z - 0.3, b - 0.003, y, z, F.PY); g.quad(p.vary(umber, 0.8, 1.1), b - 0.003, y, z - 0.002, a + 0.003, y, z - 0.002, a + 0.003, y + h - 0.002, z - 0.002, b - 0.003, y + h - 0.002, z - 0.002, 0.6) }
    g.solid(x0, 0, z - 0.3, x1, y, z); g.box(umber, x1 - 0.012, y, z - 0.32, x1, y + 0.1, z - 0.02)
    g.quad(C.oldConcrete, x0, NICHE, z - 0.3, x0, NICHE, z, x0, y, z, x0, y, z - 0.3) } // seen once the wall beside it is gone
  g.quad(C.oldConcrete, x0, NICHE, S, x0, NICHE, S + 0.06, x0, T, S + 0.06, x0, T, S)
  p.slabs(HALL.left, E, x1, S - 0.6, NICHE, 0.32, 0.32, cotto, { vary: 0.2, joint: paint(MAT.CONCRETE, 0xb09c88) }); g.solid(HALL.left, 0, E, x1, NICHE, S - 0.6)
  g.box(cotto, HALL.left, NICHE - 0.06, E - 0.06, GARAGE_STEPS.x1, NICHE, E, F.PY)
  for (const [a, b, c, d] of [[HALL.left, E, HALL.left + 0.012, S - 0.6], [HALL.left, S - 0.612, WORKSHOP.door.x0, S - 0.6], [x1 - 0.012, -2.16, x1, S - 0.6]]) g.box(umber, a, NICHE, b, c, NICHE + 0.09, d)
  g.box(C.dark, -6.75, NICHE, -2.62, -6.1, NICHE + 0.004, -2.5, F.PY); for (let i = 0; i < 20; i++) g.box(C.steel, -6.74 + i * 0.032, NICHE + 0.004, -2.615, -6.725 + i * 0.032, NICHE + 0.008, -2.505, F.PY)
  // wall at the end: tiles, a wooden ledge, frosted glass up to the roof
  const roof = (x: number) => 3.66 + ((x + 10.32) * 0.84) / 3.27, top = NICHE + 2.18
  g.box(C.clay, x0, 1.4, E - 0.18, x1, top, E - 0.007, F.PZ | F.NZ | F.PY, 0.8); g.solid(x0, 0, E - 0.18, x1, top, E)
  g.at(x0, NICHE, E - 0.007, 0, () => whirl(p, x1 - x0, 2.16)); g.box(C.darkWood, x0, top, E - 0.2, x1, top + 0.035, E + 0.05)
  { const bright = paint(MAT.PLASTER, 0xc4ccd0), dim = paint(MAT.PLASTER, 0x4c4a4c), g = p.of('loose'), a = x0 + 0.12, b = x1 - 0.06, y0 = top + 0.06, ya = y0 + 0.12, yb = y0 + 0.5
    for (const [z, s] of [[E - 0.07, 1], [E - 0.08, -1]]) { const q = (c: typeof bright, u: Vec3[]) => g.poly(c, s > 0 ? u : [...u].reverse()); q(dim, [[a, y0, z], [b, y0, z], [b, yb, z], [a, ya, z]]); q(bright, [[a, ya, z], [b, yb, z], [b, roof(b) - 0.05, z], [a, roof(a) - 0.05, z]]) } }
  p.of('loose').box(C.clay, x0, top, E - 0.16, x0 + 0.1, roof(x0) , E - 0.02, F.SIDES); p.body(x0 + 0.01, x0 + 0.11, top, roof(x0) - 0.02, E - 0.16, E - 0.02, 'wood'); p.body(x0 + 0.13, x1 - 0.05, top, roof(x0) - 0.05, E - 0.09, E - 0.06, 'glass')
  // door in the wall of the house, handrail
  { const door = paint(MAT.PLASTER, 0xf0ede4), fr = paint(MAT.METAL, 0x3c2e2a), z0 = -3.1, z1 = -2.22, y = NICHE; g.box(door, x1 - 0.012, y + 0.05, z0, x1, y + 2, z1, F.NX); for (const [a, b, c, d] of [[z0 - 0.06, z0, y, y + 2.06], [z1, z1 + 0.06, y, y + 2.06], [z0, z1, y + 2, y + 2.06], [z0, z1, y, y + 0.05]]) g.box(fr, x1 - 0.03, c, a, x1, d, b); g.box(fr, x1 - 0.03, y + 0.92, z1 - 0.12, x1 - 0.012, y + 1.14, z1 - 0.07) }
  handrail(p, [[x1 - 0.085, NICHE + 0.92, -1.95], [x1 - 0.085, T + 0.95, -1.12]])
}

export function left(p: Plot) {
  const g = p.g, r = p.r, y = PATIO, E = GARAGE.z0, X = -HOUSE.side - 0.005
  const cotto = paint(MAT.PAVING, 0x9c7460), umber = paint(MAT.PLASTER, 0x5c3a30), grey = paint(MAT.RENDER, 0xe6e4e0)
  // ---- tiled patio, steps from it down to the hall
  const { x0: s0, x1: s1, top: zt, foot: zb, low, n } = GARAGE_STEPS, h = (y - low) / n, run = (zb - zt) / (n - 1)
  p.slabs(-8.5, DAISY, -6.4, zt, y, 0.42, 0.42, cotto, { vary: 0.14, joint: paint(MAT.CONCRETE, 0xd8d0c4) }); g.solid(-8.55, 0, DAISY, X, y, zt)
  for (let i = 0; i < n; i++) {
    const Y = y - i * h, z = zt + i * run
    if (i) {
      for (let k = 0; k < 3; k++) { const a = s0 + ((s1 - s0) * k) / 3, b = s0 + ((s1 - s0) * (k + 1)) / 3; g.box(p.vary(cotto, 0.78, 1.02), a + 0.002, Y - 0.05, z - run, b - 0.002, Y, z + 0.012, F.PY | F.PZ | F.NY) }
      g.solid(s0, 0, z - run, s1, Y, z)
    }
    g.quad(p.vary(umber, 0.85, 1.1), s0, Y - h, z, s1, Y - h, z, s1, Y, z, s0, Y, z, 0.6)
    for (const [a, b] of [[s0, s0 + 0.014], [s1 - 0.014, s1]]) g.box(umber, a, Y - h, z, b, Y - h + 0.1, z + run)
  }
  g.box(C.clay, s0 - 0.2, low - 0.1, zt, s0, y, -4.6, F.PX | F.PY)
  // parapet between the steps and the wood store
  p.wall([s1 + 0.11, E], [s1 + 0.11, -5.95], 1.5, y + 0.22, y + 0.22, 0.22, C.clay); p.cope([[s1 + 0.11, y + 0.22, E - 0.03], [s1 + 0.11, y + 0.22, -6.05]], 0.34, 0.08, C.oldConcrete, 0.4)
  p.wall([s0 - 0.1, E], [s0 - 0.1, -4.6], 1.5, y + 0.35, y + 0.35, 0.2, C.clay); p.cope([[s0 - 0.1, y + 0.35, E], [s0 - 0.1, y + 0.35, -4.64]], 0.32, 0.07, C.oldConcrete, 0.5)
  // ---- wood store: a lean-to with shingles against the wall of the house
  const a0 = -7.06, z0 = -5.95, z1 = E - 0.2, hi = 4.46, lo = 4.0, up = (x: number) => lo + ((hi - lo) * (x - a0)) / (X - a0)
  g.box(C.oldConcrete, s1 + 0.2, 2, z0, X, y - 0.02, z1, F.PY | F.NZ); g.solid(s1, 0, z0, X, y, E)
  p.deck(C.dark, C.bronze, [[a0, lo, z1], [X - 0.02, hi, z1], [X - 0.02, hi, z0], [a0, lo, z0]], 0.07)
  shingles(p, [a0 - 0.02, lo + 0.004, z0 - 0.01], [a0 - 0.02, lo + 0.004, z1], [X - 0.02, hi + 0.004, z0 - 0.01], 0x7a5c58); g.solid(a0, lo - 0.1, z0, X, lo + 0.15, z1)
  g.box(C.bronze, a0 - 0.05, lo - 0.1, z0 - 0.04, a0, lo + 0.02, z1); g.tube(C.bronze, [a0 - 0.05, lo - 0.02, z0 - 0.06], [a0 - 0.05, lo - 0.02, z1], 0.05, 0.05, 8)
  g.pipe(C.steel, [[a0 - 0.05, lo - 0.04, z0 - 0.02], [a0 + 0.02, lo - 0.16, z0 - 0.08], [a0 + 0.06, y, z0 - 0.1]], 0.036, 8)
  for (const z of [-5.75, -4.6, -3.6]) { p.beam(C.darkWood, [a0 + 0.08, y + 0.32, z], [a0 + 0.08, lo - 0.06, z], 0.12, 0.12); g.box(C.steel, a0 + 0.015, y + 0.3, z - 0.065, a0 + 0.145, y + 0.42, z + 0.065) }
  const bark = paint(MAT.BARK, 0xb09880), cut = paint(MAT.WOOD, 0xd8b080)
  for (let j = 0; j < 7; j++) for (let i = 0; i < 13; i++) { const q = p.span(0.055, 0.085), z = -5.5 + i * 0.165 + (j % 2) * 0.08, Y = y + 0.08 + j * 0.135; if (Y + q > up(-6.2) - 0.1) continue; g.tube(p.vary(bark, 0.7, 1), [-6.35 + p.span(-0.05, 0.05), Y, z], [-5.4, Y, z], q, q, 7, false); g.tube(p.vary(cut, 0.8, 1.05), [-6.38 + p.span(-0.03, 0.03), Y, z], [-6.3, Y, z], q * 0.97, q * 0.97, 7) }
  g.solid(-6.4, y, -5.6, X, y + 0.95, -3.4); for (let i = 0; i < 5; i++) p.beam(C.pale, [-6.85 + i * 0.05, y + 0.03 + i * 0.012, -5.9], [-6.8 + i * 0.05, y + 0.04 + i * 0.01, -3.6], 0.05, 0.03)
  // ---- wall of dark bricks with daisies, plants in front of it and above it
  const D = DAISY, wall = y + 1.36, dark = paint(MAT.PLASTER, 0x7c5038)
  g.box(paint(MAT.CONCRETE, 0x6c5c50), -8.42, y - 0.4, D - 0.22, X, wall, D - 0.004, F.ALL, 0.8); g.solid(-8.5, 0, D - 0.22, X, wall + 0.05, D)
  for (let j = 0; j < 15; j++) for (let k = 0; k < 14; k++) { const w = 0.245, a = Math.max(-8.42, -8.6 + k * w + (j % 2 ? w / 2 : 0)), b = Math.min(X, -8.6 + (k + 1) * w + (j % 2 ? w / 2 : 0)); if (b - a > 0.04) g.box(p.vary(shade(dark, 1, 0.8 + 0.25 * r(), 0.75 + 0.2 * r()), 0.6, 1.25), a + 0.004, y + j * 0.0905 + 0.003, D - 0.004, b - 0.004, y + (j + 1) * 0.0905 - 0.003, D + 0.006 + 0.006 * r(), F.ALL & ~F.NZ, 0.9) }
  p.cope([[-8.46, wall, D - 0.1], [X, wall, D - 0.1]], 0.34, 0.06, C.coping, 0.78)
  g.at(0, 0, D + 0.01, 0, () => { for (const [x, a, b, s, l, t] of [[-7.5, 0.42, 0.98, 0.11, 0.1, 0], [-7.33, 0.3, 0.82, 0.085, 0, 0.5], [-6.9, 0.32, 0.8, 0.12, 0, 0], [-6.72, 0.2, 1.0, 0, 0, 0], [-6.5, 0.22, 0.66, 0.1, 0, 0], [-6.4, 0.2, 1.08, 0.11, 0, 0], [-6.24, 0.24, 0.66, 0.085, 0, 0.6], [-6.14, 0.22, 0.98, 0.1, 0, 0], [-6.02, 0.4, 0.75, 0, 0, 0], [-5.9, 0.4, 0.9, 0, 0, 0]] as number[][]) daisy(p, x, y + a, y + b, s, l, t) })
  p.field(-6.4, D, X, zt - 0.18, () => y + 0.02, C.bed, 0.4); p.rock(-6.3, y, -6.72, 0.12, C.whiteRock); p.grass(-5.6, y, -6.35, 0.6, 0.35, 140, [0xb8b898, 0xd0c8a8, 0x9ca488])
  for (let i = 0; i < 9; i++) { const a = i * 0.7, c = Math.cos(a), s = Math.sin(a); for (let k = 1; k < 9; k++) for (const e of [-1, 1]) { p.rnd(); leaf(g, r, paint(MAT.FOLIAGE, 0xb0b858, 2), -6.0 + c * k * 0.035 - s * e * 0.03, y + 0.05 + 0.2 * Math.sin(k * 0.28), -6.6 + s * k * 0.035 + c * e * 0.03, -s * e, 0.8, c * e, 0.06, 0.9) } }
  // terrace of plants above it, walls of pale render beside the old steps
  p.field(-8.4, -9.95, X, D - 0.2, slope, C.bed, 0.35); g.solid(-8.45, 0, -9.95, X, 4.8, D)
  p.wall([-8.5, D], [-8.5, -8.75], y - 0.6, wall, wall, 0.18, grey); p.cope([[-8.5, wall + 0.003, D - 0.28], [-8.5, wall + 0.003, -8.62]], 0.36, 0.06, C.oldConcrete, 0.8)
  const pier = veg(-8.4, -9.95) + 0.3; p.block(grey, -8.64, 4, -9.02, -8.3, pier, -8.68); g.box(C.oldConcrete, -8.7, pier, -9.08, -8.24, pier + 0.07, -8.62); p.wall([-8.5, -9.02], [-8.5, -9.95], 4, pier - 0.1, pier - 0.1, 0.2, grey)
  p.column(-6.35, slope(-6.3, -7.9), -7.9, 2.5, 0.85, t => Math.sin(Math.min(1, t * 0.95 + 0.14) * 3.1) ** 0.6 + 0.04, { n: 6200, size: 0.1, colours: [0x54744c, 0x486840, 0x6c8858, 0x5c7c50], core: 0x34462c })
  p.hydrangea(-7.4, slope(-7.4, -7.5), -7.5, 1.35, 0.95, 34, [0xb8784c, 0xa8683f, 0xc88c5c]); p.hydrangea(-6.7, slope(-6.7, -7.3), -7.3, 0.7, 0.6, 18, [0xb8784c, 0xa8683f, 0xc88c5c]); juniperAt(p, -7.95, slope(-7.9, -7.4) + 0.1, -7.5)
  p.tree({}, 'sapling', 12, -7.9, slope(-7.9, -8.4), -8.4, 1.05); p.grass(-7.2, slope(-7.2, -9.2), -9.2, 0.9, 0.4, 90, [0xe4d4a8, 0xd0bc90]); for (const [x, z] of [[-6.2, -9.2], [-7.7, -9.4], [-6.2, -8.8]]) p.stems(x, slope(x, z), z, 0.85, 0.38, 26, 0xa07060)
  p.rocks(p.many(20), () => { const x = p.span(-8.2, -5.5), z = p.span(-9.7, -7.2); return [x, slope(x, z), z] }, 0.05, 0.14)
  // two slender thujas between the steps and the boundary
  p.field(-10.3, D + 0.3, s0 - 0.2, E, (x, z) => y - 0.02 + 0.04 * noise(x * 2, z * 2, 4), C.bed, 0.4); g.solid(PLOT.x0, 0, OLD.z0, s0 - 0.2, y, E)
  for (const [x, z, k] of [[-8.75, -4.0, 5.3], [-9.2, -3.75, 5.6]]) p.column(x, y - 0.05, z, k, 0.46, t => (t < 0.12 ? 0.6 + 3 * t : 1 - 0.72 * ((t - 0.12) / 0.88) ** 2), { n: 5600, size: 0.08, colours: [0x48603c, 0x3c5432, 0x587048], core: 0x28341f })
  p.slabs(-10.2, -6.7, -8.5, -5.4, y + 0.004, 0.42, 0.42, cotto, { vary: 0.14, joint: paint(MAT.CONCRETE, 0xd8d0c4) }); p.litter(240, () => [p.span(-10.1, -8.3), y + 0.01, p.span(-6.7, -3.5)], 0.05)

  // ---- old steps, their concrete worn and mossy, between kerbs
  const x0 = OLD.x0, x1 = OLD.x1, worn = paint(MAT.CONCRETE, 0xa89e90), moss = paint(MAT.CONCRETE, 0x90907a), N = 23
  p.flight({ x0, x1, z0: OLD.z0, z1: OLD.z1, y0: OLD.low, y1: LAWN, n: N, riser: worn, tread: worn, tile: 1.2, skirt: 0, nose: 0.01, foot: 2 })
  g.box(worn, x0, LAWN - 0.6, -13.36, x1, LAWN, OLD.z1 - 0.004, F.PZ | F.PY); g.solid(PLOT.x0, 0, -13.36, x1, LAWN, OLD.z1); p.beam(paint(MAT.WOOD, 0x8c6c58), [x0, LAWN - 0.03, -13.4], [x1 - 0.02, LAWN - 0.03, -13.4], 0.12, 0.13) // a sleeper where the lawn begins
  p.wall([x0 - 0.08, OLD.z0], [x0 - 0.08, OLD.z1], 2, OLD.low + 0.2, LAWN + 0.22, 0.16, worn, moss); p.wall([x1 + 0.09, -9.95], [x1 + 0.09, OLD.z1], 4, old(-9.95) + 0.36, LAWN + 0.3, 0.18, worn, moss)
  for (const [a, e, h] of [[x1 + 0.09, -13.5, 0.3], [x0 - 0.08, -13.36, 0.22]]) p.wall([a, OLD.z1], [a, e], LAWN - 1, LAWN + h, LAWN + h, 0.16, worn, moss)
  const step = (z: number) => OLD.low + Math.ceil((old(z) - OLD.low) / ((LAWN - OLD.low) / N) - 0.02) * ((LAWN - OLD.low) / N)
  p.cover(1100, () => { const z = p.span(-12.9, -6.6), s = r() < 0.4 ? x0 + 0.02 : r() < 0.6 ? x1 - 0.02 : p.span(x0, x1); return [[s + p.span(-0.05, 0.05), step(z) + 0.004, z], [0, 1, 0]] }, 0.026, [0x7c8c44, 0x8c9c50, 0x6c7c3c])
  p.litter(260, () => { const z = p.span(-12.9, -6.5), x = r() < 0.6 ? x1 - 0.4 * r() ** 2 : p.span(x0, x1); return [x, step(z), z] }, 0.05)
  // handrail: an aluminium section on rusty posts
  const rail = (z: number) => old(z) + 0.92; p.beam(C.steel, [x1 - 0.06, rail(-6.7), -6.7], [x1 - 0.06, rail(-11.2), -11.2], 0.05, 0.1); for (const z of [-6.95, -9, -11]) p.beam(paint(MAT.METAL, 0x5c3428), [x1 - 0.06, old(z) - 0.1, z + 0.14], [x1 - 0.06, rail(z) - 0.04, z], 0.035, 0.035); p.beam(paint(MAT.METAL, 0x5c3428), [x1 - 0.06, old(-7) + 0.45, -7], [x1 - 0.06, old(-11) + 0.45, -11], 0.03, 0.03)
  // ---- boundary on the left: strip of moss, fence with ceramic finials, wall with a pale coping
  const strip = (x: number, z: number) => old(z) + 0.12 + 0.04 * noise(x * 3, z * 2, 5)
  p.field(PLOT.x0, -12.94, x0 - 0.15, OLD.z0, strip, C.lawn, 0.3)
  p.cover(900, () => { const x = p.span(-10.3, -9.9), z = p.span(-12.5, -6.7); return [[x, strip(x, z), z], [0, 1, 0]] }, 0.035, [0x7ca04c, 0x8cb058, 0x6c9044])
  p.fence([-10.3, old(-11.6) + 0.15, -11.6], [-10.3, OLD.low + 0.1, -5.2], 1.2, C.green, { step: 1.9, caps: [paint(MAT.PLASTER, 0xe0c8a4), paint(MAT.PLASTER, 0xc89068), paint(MAT.PLASTER, 0xb8c0b0)] }); p.fence([-10.3, y, -5.2], [-10.3, y, E], 1.2, C.green, { step: 1.9, first: 1 })
  const high = LAWN + 0.95; p.wall([LEFT, -11.6], [LEFT, -15.4], 4, high, high, 0.2, PLUM); p.cope([[LEFT, high, -11.56], [LEFT, high, -15.44]], 0.32, 0.06)
  { const x = LEFT, z = -12.4, b = high + 0.055, c = paint(MAT.PLASTER, 0xa8b0c0); g.lathe(c, x, z, [[0.07, b], [0.09, b + 0.06], [0.06, b + 0.16], [0.075, b + 0.24], [0.05, b + 0.31], [0, b + 0.33]], 12); p.ball(c, x, b + 0.36, z, 0.05, 10) }
}

/** Low evergreen spilling over the coping beside the old steps. */
const juniperAt = (p: Plot, x: number, y: number, z: number) => juniper(p, x, y, z, 0.75, 0.6, [0x486c4c, 0x547c54, 0x3c5c40])

/** Roofing shingles on a plane given like that of `tiles`. */
export function shingles(p: Plot, A: Vec3, B: Vec3, E: Vec3, hex = 0x7a5a50, w = 0.33, gauge = 0.143) {
  const g = p.g, sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], U = sub(B, A), V = sub(E, A), L = Math.hypot(...U), H = Math.hypot(...V), n = Math.max(1, Math.round(L / w)), m = Math.max(1, Math.round(H / gauge))
  let N: Vec3 = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]]; const l = Math.hypot(...N); N = [N[0] / l, N[1] / l, N[2] / l]
  const at = (u: number, v: number, h: number): Vec3 => [A[0] + U[0] * u + V[0] * v + N[0] * h, A[1] + U[1] * u + V[1] * v + N[1] * h, A[2] + U[2] * u + V[2] * v + N[2] * h], c = paint(MAT.ASPHALT, hex)
  g.quad(shade(c, 0.35), ...at(0, 0, 0), ...at(1, 0, 0), ...at(1, 1, 0), ...at(0, 1, 0))
  for (let j = 0; j < m; j++) for (let i = 0; i <= n; i++) { const o = j % 2 ? 0.5 : 0, a = Math.max(0, (i - o) / n), b = Math.min(1, (i + 1 - o) / n); if (b - a < 0.004) continue; const q = p.vary(c, 0.82, 1.15), e = 0.0035 / L; g.quad(q, ...at(a + e, j / m, 0.012), ...at(b - e, j / m, 0.012), ...at(b - e, (j + 1) / m, 0.004), ...at(a + e, (j + 1) / m, 0.004)); g.quad(q, ...at(a + e, j / m, 0), ...at(b - e, j / m, 0), ...at(b - e, j / m, 0.012), ...at(a + e, j / m, 0.012), 0.5) }
}

export function back(p: Plot) {
  const g = p.g, r = p.r, wall = paint(MAT.CONCRETE, 0xe8e4da), y0 = BED.path
  // ---- path along the back wall, held by a parapet that follows the slope
  g.box(C.oldConcrete, -5.3, 0, BED.z1, WING, y0 - 0.02, REAR, F.PY); g.solid(-5.3, 0, BED.z1, WING, y0, REAR)
  p.slabs(-5.3, -9.62, WING, REAR, y0, 0.5, 0.6, C.oldConcrete)
  const top = (x: number) => veg(x, BED.z1) + 0.14
  for (let i = 0, w = (WING + 5.42) / 6; i < 6; i++) { const a = -5.42 + i * w, b = a + w; p.wall([a, -9.73], [b, -9.73], y0 - 0.2, top(a), top(b), 0.2, wall); p.cope([[a, top(a), -9.73], [b, top(b), -9.73]], 0.3, 0.05, C.oldConcrete, 0.53) }
  p.wall([-5.42, REAR - 0.015], [-5.42, -9.72], y0 - 0.3, slope(-5.5, -9.1) + 0.12, top(-5.42), 0.16, wall)
  p.wall([-8.4, -9.95], [-5.42, -9.95], 4, veg(-8.4, -9.95) + 0.06, top(-5.42), 0.18, paint(MAT.RENDER, 0xe6e4e0)); p.cope([[-8.4, veg(-8.4, -9.95) + 0.06, -9.95], [-5.42, top(-5.42), -9.95]], 0.28, 0.05, C.oldConcrete, 0.6)
  // ---- the bed: dark soil, low green, a row of granite blocks, thin concrete kerbs
  p.field(BED.x0, LOW, WING, BED.z1, (x, z) => veg(x, Math.max(z, BED.z0)), (x, z) => (z < -11.1 || noise(x * 1.1, z * 1.6, 8) > 0.12 ? C.lawn : C.soil), 0.3)
  for (let i = 0, w = (BED.x1 - BED.x0) / 6; i < 6; i++) { const a = BED.x0 + i * w; g.solid(a, 0, -11.8, a + w, veg(a + 0.8, -10.4), BED.z1) }
  for (let x = BED.x0 + 0.1; x < WING - 0.5; ) { const w = p.span(0.26, 0.46), z = -11.12 + p.span(-0.02, 0.02), y = veg(x + w / 2, z); g.at(x + w / 2, y, z, p.span(-0.06, 0.06), () => g.soft(p.vary(paint(MAT.CONCRETE, 0xe4d8c0), 0.78, 1.05), -w / 2 + 0.01, -0.12, -0.13, w / 2 - 0.01, 0.11 + 0.04 * r(), 0.13, 0.022, 0.8)); x += w + 0.01 }
  const kerb = (a: P2, b: P2) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.9)); for (let i = 0; i < n; i++) { const x = mix(a[0], b[0], i / n), z = mix(a[1], b[1], i / n), u = mix(a[0], b[0], (i + 1) / n), v = mix(a[1], b[1], (i + 1) / n); p.beam(C.oldConcrete, [x, veg(x, z) + 0.03, z], [u, veg(u, v) + 0.03, v], 0.05, 0.14) } }
  kerb([-7.6, -10.18], [WING - 1.15, -10.18]); kerb([-7.6, -10.7], [-4.2, -10.62]); kerb([-7.65, -10.15], [-7.65, -10.72]); kerb([-8.1, -10.9], [-7.3, -11.0])
  p.cover(4200, () => { const x = p.span(BED.x0 + 0.1, WING - 0.2), z = p.span(LOW + 0.14, BED.z1 - 0.1); if (Math.abs(z + 11.12) < 0.13) return null; const n = noise(x * 1.1, z * 1.6, 8); return z < -11.1 || n > 0.05 || r() < 0.12 ? [[x, veg(x, z) + 0.01 + 0.03 * r(), z], [p.span(-0.5, 0.5), 1, p.span(-0.5, 0.5)]] : null }, 0.045, [0x7ca84c, 0x8cb858, 0x6c9844, 0x9cbc68])
  p.rocks(p.many(90), () => { const x = p.span(-8.2, WING - 0.35), z = p.span(-11, -9.95); return [x, veg(x, z), z] }, 0.015, 0.05, [C.rock, C.whiteRock])
  for (const [x, z] of [[-6.9, -10.45], [-5.2, -10.5], [-3.1, -10.6], [-2.2, -10.35], [-4.3, -10.35]]) { p.stems(x, veg(x, z), z, 0.35, 0.22, 12, 0x8c7060); p.grass(x + 0.3, veg(x + 0.3, z), z + 0.05, 0.28, 0.2, 24, [0x7ca05c, 0x94b070], MAT.GRASS) }
  // box with a cap of slabs in the corner by the house
  const box = WING - 0.925
  g.box(C.white, box, y0, -10.42, WING - 0.065, 7.08, -9.6, F.NX | F.PZ | F.PY | F.NZ, 0.8); g.solid(box, y0, -10.42, WING - 0.065, 7.1, -9.6)
  for (const [a, b, c, d] of [[box - 0.07, -9.76, WING - 0.005, -9.53], [box - 0.07, -10.48, WING - 0.005, -10.26], [box - 0.07, -10.26, box + 0.14, -9.76]]) g.box(p.vary(C.oldConcrete, 0.95, 1.1), a, 7.08, b, c, 7.14, d); p.bush(box + 0.53, 7.16, -10.0, 0.34, 0.12, 0.22, { n: 180, size: 0.05, colours: [0x8c7058, 0xa0886c, 0x7c8c54] })
  p.rocks(12, () => [p.span(box - 0.62, box - 0.12), veg(box - 0.32, -10.6) + 0.05, p.span(-11, -10.3)], 0.07, 0.15)

  // ---- wall between bed and lawn: clinker towards the garden, varnished boards towards the house
  const foot = (x: number) => veg(x, BED.z0) - 0.1, step = -4.9
  g.box(C.brick, -8.62, 5.6, LOW - 0.1, step, CAP, LOW + 0.04, F.NZ | F.PY | F.NX, 0.8); g.box(C.brick, step, 5.9, LOW - 0.1, WING, CAP - 0.2, LOW + 0.04, F.NZ | F.PY, 0.8)
  g.solid(-8.62, 0, LOW - 0.1, step, CAP, LOW + 0.08); g.solid(step, 0, LOW - 0.1, WING, CAP - 0.2, LOW + 0.08)
  g.at(0, 0, LOW + 0.04, 0, () => { p.boards(C.varnish, -8.2, step, foot, CAP - 0.03, 0, 0.098, 0.024, 0.004, 0.84, 1.1); p.boards(C.varnish, step, WING, foot, CAP - 0.23, 0, 0.098, 0.024, 0.004, 0.84, 1.1) })
  g.box(C.brick, WING - 0.13, 5.9, LOW - 0.1, WING, CAP - 0.2, -11.3, F.PX | F.NX | F.PY, 0.8); g.solid(WING - 0.13, 0, LOW - 0.1, WING, CAP - 0.2, -11.3) // turns to the corner of the house
  p.cope([[-8.2, CAP, LOW - 0.02], [step + 0.03, CAP, LOW - 0.02]], 0.3, 0.07, C.coping, 0.95); p.cope([[step + 0.03, CAP - 0.2, LOW - 0.02], [WING - 0.09, CAP - 0.2, LOW - 0.02], [WING - 0.09, CAP - 0.2, -11.32]], 0.3, 0.07, C.coping, 0.95)
  // pier at the corner, wall running back from it, screen of slats on both
  p.block(C.brick, -8.72, 5, LOW - 0.26, -8.2, CAP + 0.12, LOW + 0.2, F.ALL, 0.7); g.box(C.coping, -8.78, CAP + 0.12, LOW - 0.32, -8.14, CAP + 0.2, LOW + 0.26)
  g.box(C.brick, -8.66, LAWN - 1, -13.62, -8.42, CAP - 0.02, LOW - 0.26, F.ALL, 0.8); g.solid(-8.66, 0, -13.62, -8.42, CAP, LOW); p.cope([[-8.54, CAP - 0.02, LOW - 0.3], [-8.54, CAP - 0.02, -13.68]], 0.34, 0.07, C.coping, 0.7)
  const s = CAP + 0.2, h = 1.75, wd = C.cladding
  for (const [x, z] of [[-8.46, LOW], [-7.12, LOW - 0.02], [-8.54, -12.5], [-8.54, -13.5]]) { const b = z < -12 ? CAP + 0.05 : x < -8 ? s : CAP + 0.07; p.beam(wd, [x, b + 0.03, z], [x, s + h, z], 0.1, 0.1); g.box(C.steel, x - 0.056, b, z - 0.056, x + 0.056, b + 0.14, z + 0.056) }
  for (const y of [s + 0.1, s + h - 0.07]) p.beam(wd, [-8.46, y, LOW], [-7.12, y, LOW - 0.02], 0.045, 0.09)
  for (let i = 0; i < 9; i++) { const x = -8.33 + i * 0.137; p.beam(wd, [x, s + 0.12, LOW], [x, s + h - 0.1, LOW], 0.06, 0.03) }
  for (let i = 0; i < 9; i++) p.beam(wd, [-8.62, s + 0.02 + i * 0.205, LOW + 0.04], [-8.62, s + 0.02 + i * 0.205, -13.6], 0.028, 0.09)
  g.solid(-8.66, s, -13.6, -8.44, s + h, LOW); g.solid(-8.46, s, LOW - 0.05, -7.1, s + h, LOW + 0.03)
  // a bear of terracotta on the coping
  { const c = paint(MAT.PLASTER, 0xd09070), x = -5.25, z = LOW - 0.02, y = CAP + 0.07; g.lathe(c, x, z, [[0.09, y], [0.12, y + 0.08], [0.1, y + 0.2], [0.065, y + 0.27]], 14); p.ball(c, x, y + 0.34, z, 0.085, 14); for (const e of [-1, 1]) { p.ball(c, x + e * 0.065, y + 0.42, z, 0.028, 8); g.tube(c, [x + e * 0.08, y + 0.2, z - 0.04], [x + e * 0.1, y + 0.1, z - 0.11], 0.035, 0.03, 8); g.tube(c, [x + e * 0.06, y + 0.04, z - 0.05], [x + e * 0.09, y + 0.03, z - 0.17], 0.042, 0.035, 8) } p.ball(c, x, y + 0.32, z - 0.08, 0.035, 8) }
}

/** Ceramic pieces threaded on a pole. */
function totem(p: Plot, x: number, z: number, y: number) {
  const g = p.g, cream = paint(MAT.PLASTER, 0xe4d2ac), pale = paint(MAT.PLASTER, 0xf0ead8), tan = paint(MAT.PLASTER, 0xc89c6c), dark = paint(MAT.PLASTER, 0x6c5c58)
  g.tube(cream, [x, y - 0.1, z], [x, y + 0.2, z], 0.035, 0.035, 10)
  /** a thick plate with a hole, n-sided outline, facing the court */
  const plate = (cy: number, w: number, h: number, hole: number, n: number, c = cream) => g.at(x, cy, z, 0.5, () => {
    p.rnd(); const m = 24, d = 0.06, out = (i: number): P2 => { const a = ((i + 0.5) / m) * 6.2832 + (n === 3 ? Math.PI / 6 : 0), k = n > 8 ? 1 : n === 3 ? Math.cos(Math.PI / 3) / Math.cos(((a + Math.PI / 6) % (2.0944)) - 1.0472) * 1.35 : 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.75; return [Math.cos(a) * w * k * (n === 3 ? 0.9 : 1), Math.sin(a) * h * k] }, inn = (i: number): P2 => { const a = ((i + 0.5) / m) * 6.2832; return [Math.cos(a) * hole, Math.sin(a) * hole] }
    for (let i = 0; i < m; i++) { const A = out(i), B = out(i + 1), D = inn(i), E = inn(i + 1)
      g.quad(c, D[0], D[1], d, A[0], A[1], d, B[0], B[1], d, E[0], E[1], d); g.quad(c, A[0], A[1], -d, D[0], D[1], -d, E[0], E[1], -d, B[0], B[1], -d)
      g.quad(c, A[0], A[1], d, A[0], A[1], -d, B[0], B[1], -d, B[0], B[1], d); g.quad(shade(c, 0.6), D[0], D[1], -d, D[0], D[1], d, E[0], E[1], d, E[0], E[1], -d) }
  })
  let q = y + 0.2
  const up = (h: number) => { const m = q + h / 2; q += h - 0.004; return m }
  plate(up(0.25), 0.125, 0.125, 0.05, 20, pale); p.ball(tan, x, up(0.1), z, 0.055, 12); plate(up(0.2), 0.13, 0.09, 0.03, 3, cream); { const m = up(0.07); g.lathe(dark, x, z, [[0.1, m - 0.035], [0.125, m - 0.01], [0.125, m + 0.02], [0.08, m + 0.035]], 16) } p.ball(dark, x, up(0.12), z, 0.065, 14)
  plate(up(0.26), 0.125, 0.105, 0.045, 4, cream); plate(up(0.24), 0.095, 0.1, 0.034, 4, cream); p.ball(tan, x, up(0.09), z, 0.05, 12); { const m = up(0.15); g.lathe(tan, x, z, [[0.07, m - 0.075], [0.13, m - 0.02], [0.14, m + 0.05], [0.09, m + 0.075]], 16) } p.ball(pale, x, up(0.24), z, 0.125, 18)
  g.solid(x - 0.13, y, z - 0.13, x + 0.13, q, z + 0.13)
}

/** Big-bellied jar beside the back door: red shards round the foot and the neck, a white belly, yellow shoulders with flowers. */
function amphora(p: Plot, x: number, y: number, z: number) {
  const g = p.g, r = p.r, clay = (c: number) => paint(MAT.PLASTER, c), form: P2[] = [[0, 0.118], [0.03, 0.134], [0.14, 0.184], [0.28, 0.232], [0.4, 0.248], [0.5, 0.224], [0.57, 0.165], [0.61, 0.124], [0.69, 0.116], [0.722, 0.142], [0.745, 0.172], [0.762, 0.174]]
  const R = (h: number) => { let i = 0; while (i + 2 < form.length && form[i + 1][0] < h) i++; const [a, b, c, d] = [form[Math.max(0, i - 1)], form[i], form[i + 1], form[Math.min(form.length - 1, i + 2)]], w = c[0] - b[0], t = Math.max(0, Math.min(1, (h - b[0]) / w)), m = ((c[1] - a[1]) / (c[0] - a[0])) * w, n = ((d[1] - b[1]) / (d[0] - b[0] || 1)) * w; return (2 * t ** 3 - 3 * t * t + 1) * b[1] + (t ** 3 - 2 * t * t + t) * m + (3 * t * t - 2 * t ** 3) * c[1] + (t ** 3 - t * t) * n }
  const shell = (c: number, a: number, b: number) => { const n = Math.max(2, Math.ceil((b - a) / 0.018)); g.lathe(clay(c), x, z, Array.from({ length: n + 1 }, (_, i): [number, number] => { const h = mix(a, b, i / n); return [R(h), y + h] }), 40) }
  shell(0xf0d8a4, 0, 0.2); shell(0xf4f1e8, 0.2, 0.375); shell(0xecc04c, 0.375, 0.6); shell(0xf0d8b0, 0.6, 0.7); shell(0xf2ebdc, 0.7, 0.762)
  g.lathe(clay(0xd8d2c0), x, z, [[0.174, y + 0.762], [0.166, y + 0.768], [0.15, y + 0.75], [0.105, y + 0.7], [0.1, y + 0.6], [0, y + 0.6]], 40)
  /** a flat piece lying on the jar; outline in metres along and up */
  const piece = (c: number, a: number, h: number, ps: P2[], lift = 0.0025) => g.poly(p.vary(clay(c), 0.86, 1.1), ps.map(([u, v]): Vec3 => { const t = a - u / R(h), q = R(h + v) + lift; return [x + Math.cos(t) * q, y + h + v, z + Math.sin(t) * q] }))
  const shards = (from: number, to: number, size: number, cs: number[], share: (h: number) => number) => {
    for (let h = from, row = 0; h < to; h += size * 0.92, row++) { const n = Math.round((6.2832 * R(h)) / size); for (let i = 0; i < n; i++) { if (r() > share(h)) continue; const turn = r() * 6.28, m = 4 + Math.floor(r() * 2); piece(p.pick(cs), ((i + (row % 2) / 2 + p.span(-0.12, 0.12)) / n) * 6.2832, h, Array.from({ length: m }, (_, k): P2 => { const e = turn + (k / m) * 6.2832, l = size * p.span(0.47, 0.6); return [Math.cos(e) * l, Math.sin(e) * l * 0.9] })) } }
  }
  shards(0.014, 0.215, 0.026, [0xc4522c, 0xb84428, 0xd0683c, 0xa84c34], h => 1.12 - 3.4 * h); shards(0.618, 0.7, 0.021, [0xb83c24, 0xc44c2c, 0xa83820], () => 1)
  shards(0.372, 0.4, 0.024, [0xf4f1e8, 0xecc04c], () => 0.75)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.2832 + 0.2, h = i % 2 ? 0.445 : 0.5, red = i % 3 !== 1, c = red ? 0xc8502c : 0xf6efcf
    for (let k = 0; k < 6; k++) { const e = (k / 6) * 6.2832 + i, q = (d: number, w: number): P2 => [Math.cos(e) * d - Math.sin(e) * w, Math.sin(e) * d + Math.cos(e) * w], b = red ? 0.0065 : 0.011; piece(c, a, h, [q(0.008, 0), q(0.022, -b), q(0.036, 0), q(0.022, b)], 0.003) }
    piece(red ? 0xf0d060 : 0xe8a038, a, h, Array.from({ length: 6 }, (_, k): P2 => [Math.cos(k * 1.0472) * 0.007, Math.sin(k * 1.0472) * 0.007]), 0.0038)
  }
}

export function court(p: Plot) {
  const g = p.g, r = p.r, agg = paint(MAT.PEBBLE, 0xc4bca8), x0 = WING - 0.945, x1 = 6.25, S0 = -12.36, S1 = -13.36
  g.solid(x0 - 0.1, 0, -13.4, 6.45, COURT, -11.31)
  p.slabs(x0, S0, x1, -11.31, COURT, 0.42, 0.42, C.redPaver, { shift: 0 })
  // drain along the house
  g.box(paint(MAT.METAL, 0x3c4044), x0, COURT + 0.001, -12.02, x1, COURT + 0.003, -11.9, F.PY); for (let i = 0; i < p.many(240); i++) { const x = x0 + 0.02 + (i * (x1 - x0 - 0.03)) / p.many(240); g.box(C.steel, x, COURT + 0.003, -12.018, x + 0.014, COURT + 0.008, -11.902, F.PY | F.PX | F.NX) } for (const z of [-12.024, -11.904]) g.box(C.steel, x0, COURT, z, x1, COURT + 0.009, z + 0.008, F.PY | F.PZ | F.NZ)
  // steps up to the lawn on both sides of a planter with cut corners
  const { x0: P0, x1: P1 } = PLANTER, in_ = (x: number) => mix(P0, P1, (x - 2.6) / 2.3) // where what grows in the planter stood before it moved aside
  for (const [a, b] of [[x0, P0], [P1, x1]]) p.flight({ x0: a, x1: b, z0: S0, z1: S1 - 0.06, y0: COURT, y1: LAWN, n: 4, riser: C.pinkRiser, tile: 1.4, skirt: 0, landing: true, foot: COURT - 0.3 })
  g.box(C.pebble, x0, LAWN - 0.05, -13.76, P0, LAWN + 0.004, -13.42, F.PY | F.PZ); g.box(C.pebble, P1, LAWN - 0.05, -13.76, x1, LAWN + 0.004, -13.42, F.PY | F.PZ)
  const ring: P2[] = [[P0, -14.0], [P0, -12.62], [P0 + 0.4, -12.2], [P1 - 0.4, -12.2], [P1, -12.62], [P1, -14.0]], y = LAWN + 0.05
  p.mass(ring, COURT - 0.1, y - 0.14, agg, C.bed); p.run(ring, COURT - 0.1, y - 0.01, 0.2, agg); g.solid(P0, 0, -13.9, P1, y, -12.2)
  p.cope(ring.map((q): Vec3 => [q[0], y - 0.01, q[1]]), 0.28, 0.07, C.copingDark, 1.2)
  p.field(across(ring, -1), -14.0, across(ring, 1), -12.2, (x, z) => y - 0.08 + 0.1 * smooth(-12.4, -13.4, z) + 0.03 * noise(x * 3, z * 3, 2), C.bed, 0.25)
  totem(p, in_(3.55), -12.72, y - 0.05)
  p.rocks(17, () => { const a = r() * 6.28, q = p.span(0.25, 0.6); return [in_(3.6) + Math.cos(a) * q * 0.9, y - 0.07, -12.8 + Math.sin(a) * q * 0.7] }, 0.07, 0.16, [C.whiteRock, C.whiteRock, C.rock]); p.rocks(5, () => [p.span(in_(3.3), in_(4.6)), y - 0.03, p.span(-13.8, -13.3)], 0.14, 0.22, [paint(MAT.CONCRETE, 0x8c949c)])
  p.bush(in_(3.05), y + 0.06, -12.95, 0.32, 0.13, 0.3, { n: 700, size: 0.055, colours: [0x8ca8b0, 0x7c98a4, 0xa0b8bc], core: 0x4c5c5c }); p.bush(in_(4.35), y + 0.03, -12.7, 0.25, 0.08, 0.2, { n: 300, size: 0.04, colours: [0x7c9c54, 0x8cac60] }); p.bush(in_(3.15), y + 0.06, -12.5, 0.18, 0.12, 0.12, { n: 200, size: 0.05, colours: [0xb89c70, 0xa08c60] })
  juniper(p, in_(4.35), y + 0.02, -13.95, 0.95, 0.9); p.hydrangea(in_(3.0), y, -13.85, 0.62, 0.5, 26); p.hydrangea(in_(2.75), y, -13.55, 0.5, 0.4, 14)
  // walls of washed gravel at both sides, dark copings
  p.wall([x0 - 0.1, -11.79], [x0 - 0.1, -13.78], COURT - 0.2, LAWN + 0.2, LAWN + 0.2, 0.2, agg); p.cope([[x0 - 0.12, LAWN + 0.2, -11.79], [x0 - 0.12, LAWN + 0.2, -13.86]], 0.32, 0.07, C.copingDark, 0.98)
  p.wall([6.36, -11.86], [6.36, -13.78], LANDING, LAWN + 0.2, LAWN + 0.2, 0.2, agg); p.cope([[6.38, LAWN + 0.2, -11.84], [6.38, LAWN + 0.2, -13.86]], 0.34, 0.07, C.copingDark, 0.98)
  amphora(p, 1.53, COURT, -11.62); g.solid(1.28, COURT, -11.87, 1.78, COURT + 0.76, -11.4)
  { // lamp above the back door: half a drum of upright ribs, open below
    const x = 2.55, y = COURT + 2.86, z = -11.3, brown = paint(MAT.METAL, 0x5c3a2c); g.box(paint(MAT.METAL, 0x3c2820), x - 0.1, y + 0.02, z - 0.03, x + 0.1, y + 0.5, z)
    for (let i = 0; i < 13; i++) { const a = (i / 12) * Math.PI, c = Math.cos(a) * 0.17, s = Math.sin(a) * 0.15; g.tube(brown, [x + c, y, z - 0.02 - s], [x + c, y + 0.52, z - 0.02 - s], 0.024, 0.024, 10) }
    g.tube(paint(MAT.GLOW, 0xffd9a0), [x, y + 0.12, z - 0.08], [x, y + 0.2, z - 0.08], 0.035, 0.035, 12)
  }
  p.litter(70, () => [p.span(x0, x1), COURT, r() < 0.6 ? p.span(-12.3, -12.05) : p.span(-12.3, -11.4)], 0.05)
}

/** Creeping juniper: plumes lying over each other. */
export function juniper(p: Plot, x: number, y: number, z: number, rx: number, rz: number, colours = [0x7c9450, 0x8ca45c, 0x6c8448, 0xa4a868]) {
  const g = p.g, r = p.r
  for (let i = 0; i < p.many(120); i++) {
    const a = r() * 6.2832, L = p.span(0.5, 1), up = p.span(0.1, 0.42) * (1.2 - L), c = Math.cos(a), s = Math.sin(a), n = p.many(26) + 6
    for (let k = 0; k < n; k++) { const t = (k + r()) / n; p.rnd(); leaf(g, r, leafy(p.pick(colours), 2), x + c * rx * L * t + p.span(-0.05, 0.05), y + 0.05 + up * Math.sin(t * 2.7) * 1.6 + 0.02 * r(), z + s * rz * L * t + p.span(-0.05, 0.05), c * 0.6, 0.9, s * 0.6, 0.075, 0.5 + 0.5 * t) }
  }
}

/** Rock gardens left and right of the court. */
export function rockery(p: Plot) {
  const g = p.g, r = p.r
  // left: along the low wall, its edge wavy towards the lawn
  const edge = (x: number) => -13.45 - 0.28 * Math.sin(x * 1.3 + 0.6) + 0.55 * smooth(-5.5, -8, x), high = (x: number, z: number) => LAWN + 0.02 + 0.26 * smooth(edge(x), edge(x) + 0.7, z) + 0.05 * noise(x * 2, z * 2, 6)
  const end = WING - 1.145 // at the wall of the court
  p.field(-8.4, -14, end, -11.76, (x, z) => (z < edge(x) ? LAWN - 0.06 : high(x, z)), C.bed, 0.22)
  p.rocks(p.many(76), () => { const x = p.span(-6.9, end - 0.2), z = Math.min(-11.95, edge(x) + (r() < 0.55 ? p.span(0, 0.25) : p.span(0.2, 1.5))); return [x, high(x, z), z] }, 0.07, 0.24, [C.rock, C.whiteRock, C.rockDark, paint(MAT.CONCRETE, 0x9ca0a0)])
  p.rocks(p.many(150), () => { const x = p.span(-6.5, -5.1), z = p.span(edge(x), -12.4); return [x, high(x, z), z] }, 0.03, 0.075, [C.whiteRock, C.whiteRock, paint(MAT.CONCRETE, 0xf0dcd0)])
  { // thuja grown as a ball on several stems
    const x = end - 0.75, z = -12.75, y = high(x, z); for (let i = 0; i < 6; i++) { const a = i * 1.05; g.tube(C.bark, [x + Math.cos(a) * 0.05, y - 0.05, z + Math.sin(a) * 0.05], [x + Math.cos(a) * 0.3, y + 0.75, z + Math.sin(a) * 0.3], 0.028, 0.018, 6, false) }
    p.bush(x, y + 1.12, z, 0.78, 0.68, 0.74, { n: 4600, size: 0.085, colours: [0x7c8c50, 0x8c9858, 0x6c7c48, 0xa49c60], core: 0x4c5430, up: 0.7 }) }
  { // weeping maple, bare: an umbrella of twigs
    const x = -4.5, z = -12.55, y = high(x, z), wood = paint(MAT.BARK, 0x7c6458); g.pipe(wood, [[x, y - 0.1, z], [x + 0.04, y + 0.35, z], [x - 0.02, y + 0.72, z + 0.02], [x + 0.03, y + 0.98, z]], 0.045, 8)
    for (let i = 0; i < p.many(46); i++) { const a = r() * 6.2832, L = p.span(0.45, 1.15), c = Math.cos(a), s = Math.sin(a); let q: Vec3 = [x + 0.02, y + 0.9, z]; for (let k = 1; k <= 6; k++) { const t = k / 6, n: Vec3 = [x + c * L * t + p.span(-0.05, 0.05), y + 0.9 + 0.42 * Math.sin(t * 2.6) - 0.5 * L * t * t + p.span(-0.03, 0.03), z + s * L * t + p.span(-0.05, 0.05)]; g.tube(wood, q, n, 0.017 * (1.15 - t), 0.014 * (1.05 - t), 4, false); if (k > 2) for (let j = 0; j < 2; j++) { const e = a + p.span(-1.2, 1.2); g.tube(wood, n, [n[0] + Math.cos(e) * 0.17, n[1] - 0.09 * r(), n[2] + Math.sin(e) * 0.17], 0.0035, 0.002, 3, false) } q = n } } }
  p.hydrangea(end - 0.55, LAWN + 0.05, -13.45, 0.62, 0.55, 34); p.hydrangea(end - 1.2, LAWN + 0.05, -13.5, 0.55, 0.45, 22)
  p.bush(-3.0, LAWN + 0.3, -13.2, 0.32, 0.18, 0.28, { n: 420, size: 0.05, colours: [0xd0c898, 0xb8b480, 0xe0dcb8] }); p.grass(-3.7, high(-3.7, -13.1), -13.1, 0.4, 0.42, 150, [0xc8c480, 0xb0b468, 0xd8d098]); p.bush(-5.5, LAWN + 0.35, -13.0, 0.35, 0.2, 0.3, { n: 700, size: 0.05, colours: [0x9cac4c, 0x8c9c48, 0xb0b858], core: 0x545c30 }); p.bush(-5.9, LAWN + 0.24, -13.4, 0.3, 0.16, 0.28, { n: 400, size: 0.055, colours: [0x6c8c4c, 0x7c9c54] }); p.bush(-2.9, LAWN + 0.4, -12.2, 0.3, 0.2, 0.24, { n: 240, size: 0.06, colours: [0x8c9c6c, 0xa08c68] })
  for (const [x, z] of [[-3.3, -12.3], [-5.8, -12.3], [-3.9, -13.4]]) p.stems(x, high(x, z), z, 0.6, 0.45, 18, 0x94684c)
  { // plant wrapped for the winter in a teal sack
    const x = -5.85, z = -12.95, y = high(x, z) - 0.03, c = paint(MAT.FABRIC, 0x1c9c98); g.lathe(c, x, z, [[0.22, y], [0.27, y + 0.12], [0.24, y + 0.35], [0.26, y + 0.5], [0.2, y + 0.68], [0.12, y + 0.76], [0.15, y + 0.84], [0.06, y + 0.88]], 13) }
  p.stump(-2.6, high(-2.6, -13) - 0.05, -13.05, 0.3, 0.4, 0x8c8478)

  // right: below the lattice mast, up to the summer house
  const hr = (x: number, z: number) => LAWN + 0.12 + 0.12 * Math.sin(x * 2 + z) + 0.04 * noise(x * 3, z * 3, 8)
  p.field(6.5, -13.9, 8.9, -11.86, hr, C.litter, 0.25); g.solid(6.3, 0, -18.4, 14.3, LAWN, -11.86)
  p.rocks(p.many(46), () => { const x = p.span(6.6, 8.6), z = p.span(-13.8, -12.0); return [x, hr(x, z), z] }, 0.06, 0.2, [C.rock, C.whiteRock, C.rockDark]); p.rocks(p.many(130), () => { const a = r() * 6.28, q = Math.sqrt(r()) * 0.4, x = 7.75 + Math.cos(a) * q, z = -13.2 + Math.sin(a) * q; return [x, hr(x, z), z] }, 0.025, 0.06, [C.whiteRock])
  { const x = 7.75, z = -13.1, y = LAWN, c = paint(MAT.WOOD, 0x8c8078); for (let i = 0; i < 4; i++) { const a = i * 1.5 + 0.3, s = i ? 0.5 + 0.4 * r() : 1; g.pipe(p.vary(c, 0.7, 1), [[x + Math.cos(a) * 0.12, y, z + Math.sin(a) * 0.12], [x + Math.cos(a) * 0.07, y + 0.5 * s, z + Math.sin(a) * 0.07], [x + Math.cos(a + 0.5) * 0.12, y + 0.95 * s, z + Math.sin(a + 0.5) * 0.12], [x + Math.cos(a + 0.9) * 0.2, y + 1.35 * s, z + Math.sin(a + 0.9) * 0.2]], 0.055 - i * 0.008, 7) } }
  p.hydrangea(8.1, LAWN + 0.1, -12.5, 0.85, 0.6, 38, [0xb87c4c, 0xa86c44, 0xc88c5c, 0x8c5c40]); p.hydrangea(7.3, LAWN + 0.1, -13.6, 0.6, 0.45, 20)
  p.bush(6.95, LAWN + 0.52, -12.25, 0.62, 0.46, 0.45, { n: 2600, size: 0.13, colours: [0x4c6c44, 0x5c7c4c, 0x3c5c3c], core: 0x34462c, up: 0.9 }) // mountain pine
  p.bush(8.35, LAWN + 0.4, -12.05, 0.35, 0.3, 0.28, { n: 260, size: 0.13, colours: [0x4c6c44, 0x44643c, 0x5c7c4c] }); p.bush(7.55, LAWN + 0.36, -12.5, 0.36, 0.26, 0.3, { n: 700, size: 0.06, colours: [0x94a45c, 0xa8b468, 0x7c8c4c] }) 
}
