import type { Vec3 } from '../../contracts'
import { F, Geo, MAT, noise, paint, shade, type Paint } from '../geo'
import { patch } from '../ground'
import { tuft } from '../nature'
import { manhole } from '../street'
import { C, mix, smooth, type P2, type Plot } from './kit'
import { parking } from './parking'
import { BAND, CORNER, GARAGE, HALL, HOUSE, NICHE, PARKING, PATIO, RIGHT, TERRACE as T, WINDOWS, WORKSHOP, garageRoof } from './plan'
import { workshop } from './workshop'

// Between the street and the house: gravel, the gate and its steps, the garage, the terrace with its path and bed.

/** The gate stands between these walls; outer edges, back and front. Its roof ends above the third step: further up
 *  there would be no room to stand. */
export const GATE = { door: 6.95, x0: 5.6, x1: 7.89, z0: 5.2, z1: 7.7, in0: 5.87, in1: 7.64 }

export const DOORS = [
  { name: 'gateLeft', x: 5.9, z: GATE.door, yaw: Math.PI / 2 },
  { name: 'gateRight', x: 7.62, z: GATE.door, yaw: -Math.PI / 2 },
  { name: 'workshopDoor', x: WORKSHOP.door.x1, z: HALL.front + 0.1, yaw: 1.5 },
] as const

/** Grey interlocking blocks: their outline zigzags, so every joint does. */
export function behaton(p: Plot, x0: number, z0: number, x1: number, z1: number, y: number, tone = paint(MAT.PAVING, 0xc9c8c4), red: P2[] = []) {
  const w = 0.2, d = 0.165, g = p.g, n = Math.round((x1 - x0) / w), m = Math.round((z1 - z0) / d), e = 0.022
  g.quad(shade(C.joint, 0.7), x0, y - 0.008, z1, x1, y - 0.008, z1, x1, y - 0.008, z0, x0, y - 0.008, z0)
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const a = x0 + (i * (x1 - x0)) / n + 0.004, b = x0 + ((i + 1) * (x1 - x0)) / n - 0.004, c = z0 + (j * (z1 - z0)) / m + 0.004, f = z0 + ((j + 1) * (z1 - z0)) / m - 0.004, q = p.vary(red.some(r => (a + b) / 2 > r[0] && (a + b) / 2 < r[1]) ? paint(MAT.PAVING, 0xd88470) : tone, 0.82, 1.05), s = (i + j) % 2 ? e : -e
    // waist or belly, alternately
    const k = (v: number) => c + (f - c) * v
    g.quad(q, a - s, y, k(0.34), b + s, y, k(0.34), b, y, c, a, y, c); g.quad(q, a - s, y, k(0.66), b + s, y, k(0.66), b + s, y, k(0.34), a - s, y, k(0.34)); g.quad(q, a, y, f, b, y, f, b + s, y, k(0.66), a - s, y, k(0.66))
  }
}

export function yard(p: Plot) {
  const g = p.g, r = p.r
  // dark gravel, worn pale where it is driven on
  g.rnd = 60
  // the pale stones of the kerb side run into the dark ones where the wheels leave them
  const pale = (x: number, z: number) => 0.62 * smooth(7.6, 9.5, z) + 0.34 * noise(x * 0.5, z * 0.7, 41) + 0.16 * noise(x * 2.1, z * 2.4, 42)
  p.field(-7, 2.65, 5.6, 9.74, (x, z) => 0.012 * noise(x * 1.1, z * 1.1, 43), (x, z) => (pale(x, z) > 0.42 ? shade(C.pebble, 0.9) : pale(x, z) > 0.3 ? shade(C.gravel, 1.25) : C.gravel), 0.12)
  for (let i = 0; i < p.many(2600); i++) {
    const e = r() < 0.6, x = p.span(-6.9, 5), z = e ? p.span(8.2, 9.7) : p.span(2.75, 9.6), s = 0.008 + 0.02 * r() ** 2, a = r() * 6.28, c = Math.cos(a) * s, q = Math.sin(a) * s, t = p.vary(pale(x, z) > 0.3 ? C.pebble : C.gravel, 0.75, 1.1)
    const top: Vec3 = [x, s * 0.55, z], A: Vec3 = [x + c, 0, z + q], B: Vec3 = [x - q, 0, z + c], D: Vec3 = [x - c, 0, z - q], E: Vec3 = [x + q, 0, z - c]
    g.poly(t, [B, A, top], 0.85); g.poly(t, [D, B, top], 0.85); g.poly(t, [E, D, top], 0.85); g.poly(t, [A, E, top], 0.85)
  }
  // black foil sticking out below the wall
  for (let i = 0; i < 26; i++) { const x = -6.9 + i * 0.48; g.quad(paint(MAT.RUBBER, 0xffffff), x, 0.004, 2.7 + 0.05 * r(), x + 0.48, 0.004, 2.7 + 0.05 * r(), x + 0.48, 0.05 + 0.05 * r(), 2.655, x, 0.05 + 0.05 * r(), 2.655) }
  manhole(g, 0.9, 7.4, 0.004)
  p.litter(260, () => [p.span(-6.9, 5.2), 0, r() < 0.5 ? p.span(2.7, 3.2) : p.span(2.7, 9.4)])
  for (let i = 0; i < p.many(130); i++) tuft(g, r, p.span(-6.9, 5), r() < 0.6 ? p.span(9.3, 9.72) : p.span(2.8, 9.2), p.span(0.03, 0.1), 0, p.pick([0xe8e0b0, 0xc8d898]), 5)
  // bed along the wall of the gate
  g.box(C.bed, 5.02, 0, 4.6, 5.58, 0.06, 7.7, F.NOBOTTOM, 0.6); g.box(paint(MAT.RUBBER, 0xffffff), 4.98, 0, 4.6, 5.02, 0.09, 7.74, F.NOBOTTOM); g.box(paint(MAT.RUBBER, 0xffffff), 5.02, 0, 7.7, 5.58, 0.09, 7.74, F.NOBOTTOM)
  p.litter(160, () => [p.span(5.04, 5.56), 0.06, p.span(4.7, 7.6)], 0.05, [0x8a4c34, 0x9c5a3c, 0x74402e])
  for (const [z, h] of [[7.3, 0.95], [6.7, 0.7], [6.0, 0.85], [5.3, 0.6]]) { p.stems(5.3, 0.06, z, h, 0.24, 12, 0x8a6a58); p.bush(5.3, h * 0.55, z, 0.23, h * 0.45, 0.25, { n: 260, size: 0.05, colours: [0xa8b48c, 0x8c9c78, 0xb09c7c] }) }
  // paved drive, planter with an evergreen, wall of split blocks
  behaton(p, 5.0, 7.72, 8.2, 9.74, 0.012)
  g.box(shade(C.concrete, 0.86), 4.92, -0.05, 7.72, 5.0, 0.02, 9.74, F.NOBOTTOM); g.box(C.steel, 5.12, 0.013, 9.42, 5.3, 0.018, 9.54, F.PY)
  p.block(C.brick, 7.66, 0, 7.76, 8.3, 0.52, 8.62, F.ALL, 0.6, C.bed); for (const [a, b, c, d] of [[7.62, 7.72, 8.34, 7.84], [7.62, 8.54, 8.34, 8.66], [7.62, 7.84, 7.74, 8.54], [8.22, 7.84, 8.34, 8.54]]) g.box(p.vary(C.oldConcrete, 1.05, 1.15), a, 0.52, b, c, 0.57, d)
  p.stems(7.98, 0.5, 8.2, 0.9, 0.35, 9, 0x8a705c); p.bush(7.98, 0.95, 8.2, 0.42, 0.42, 0.4, { n: 620, size: 0.12, colours: [0x9cb87c, 0x86a468, 0xc8c86c, 0xb8bc60], core: 0x5a6a44 }); p.bush(8.0, 1.45, 8.15, 0.2, 0.28, 0.2, { n: 160, size: 0.1, colours: [0xb8c870, 0xa0b468, 0xc4a868] })
  const grey = paint(MAT.PAVING, 0xb4b8bc)
  g.box(shade(grey, 0.7), 8.42, 0, 4.4, 8.6, 1.96, 9.3, F.ALL, 0.6); g.solid(8.4, 0, 4.4, 8.62, 2, 9.3)
  for (let j = 0; j < 10; j++) for (let k = 0; k < 13; k++) { const a = 4.4 + k * 0.385 + (j % 2 ? -0.19 : 0), c = Math.max(4.4, a), e = Math.min(9.3, a + 0.385); if (e - c > 0.05) { const o = 0.012 * r(); g.box(p.vary(grey, 0.72, 1.02), 8.4 - o, j * 0.197 + 0.004, c + 0.004, 8.62 + o, (j + 1) * 0.197 - 0.004, e - 0.004, F.PX | F.NX | F.PZ | F.NZ, 0.9) } }
  p.cope([[8.51, 1.97, 9.32], [8.51, 1.97, 4.38]], 0.3, 0.05, C.copingDark, 0.6)
  // young tree tied to three stakes
  p.forest.put(g, 'sapling', -1.64, 7.6, 0, 1, 60)
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5, x = -1.64 + Math.cos(a) * 0.34, z = 7.6 + Math.sin(a) * 0.34, b = a + 2.094; g.tube(C.pale, [x, 0, z], [x, 1.55, z], 0.033, 0.03, 7, true, 0.6); for (const y of [0.55, 1.42]) g.tube(C.pale, [x, y, z], [-1.64 + Math.cos(b) * 0.34, y, 7.6 + Math.sin(b) * 0.34], 0.018, 0.018, 5) }
  g.solid(-2.05, 0, 7.2, -1.2, 1.5, 8)
}

/** The house viewer can draw each leaf separately to open the gate. */
export function gateway(p: Plot, left = p.g, right = p.g) {
  const g = p.g, z = GATE.door, planks = paint(MAT.METAL, 0x6d4a38)
  for (const [a, b, g] of [[DOORS[0].x, 6.92, left], [6.94, DOORS[1].x, right]] as const) {
    for (let i = 0; i < 9; i++) g.box(p.vary(planks, 0.92, 1.05), a, 0.12 + i * 0.217, z - 0.02, b, 0.12 + (i + 1) * 0.217 - 0.006, z + 0.02, F.ALL, 0.9)
    const c = a - 0.002, d = b + 0.002; g.box(shade(planks, 0.8), c, 0.1, z - 0.025, a + 0.04, 2.08, z + 0.026); g.box(shade(planks, 0.8), b - 0.04, 0.1, z - 0.025, d, 2.08, z + 0.026); g.box(shade(planks, 0.8), c, 2.06, z - 0.026, d, 2.1, z + 0.027)
  }
  left.box(C.brown, 6.78, 0.75, z + 0.05, 6.82, 1.45, z + 0.08); for (const y of [0.85, 1.35]) left.box(C.brown, 6.79, y, z + 0.02, 6.81, y + 0.02, z + 0.06)
  const brass = paint(MAT.METAL, 0xd8b060); for (const x of [7.12, 7.34]) right.box(brass, x, 1.68, z + 0.02, x + 0.16, 1.72, z + 0.03)
  g.solid(5.88, 0.06, z - 0.03, 7.63, 2.1, z + 0.03)
  p.slabs(GATE.in0, 6.0, GATE.in1, GATE.z1 + 0.02, 0.06, 0.44, 0.43)
  g.box(C.pebble, GATE.in0, 0, 7.7, GATE.in1, 0.055, 7.73, F.PZ)
  g.solid(GATE.in0, -0.2, 6.0, GATE.in1, 0.06, 7.72)
  // thirteen steps up to the terrace, the walls beside them where the gate house ends
  p.flight({ x0: GATE.in0, x1: GATE.in1, z0: 6.0, z1: 3.0, y0: 0.06, y1: T, n: 13, foot: 0, tile: 0.355 })
  g.box(C.pebble, GATE.in0, T - 0.05, 2.96, GATE.in1, T + 0.004, 3.025, F.NOBOTTOM, 0.8) // edge of the terrace above the last riser
  p.wall([5.735, GATE.z0 - 0.01], [5.735, 2.66], 0, T + 0.16, T + 0.16, 0.25, C.clay); g.solid(5.61, 0, 2.66, 5.86, T + 0.2, GATE.z0 - 0.01)
  p.cope([[5.735, T + 0.16, GATE.z0 - 0.02], [5.735, T + 0.16, 2.72]], 0.36, 0.07)
  const line = (q: number) => 1.36 + ((6.0 - q) * T) / 3.0
  p.wall([RIGHT + 0.12, GATE.z0 - 0.01], [RIGHT + 0.12, 3.0], 0, line(GATE.z0 - 0.01), line(3.0), 0.24, C.clay); p.wall([RIGHT + 0.12, 3.0], [RIGHT + 0.12, -0.2], 0, T + 0.98, T + 0.98, 0.24, C.clay)
  p.cope([[RIGHT + 0.12, line(GATE.z0 - 0.01), GATE.z0 - 0.01], [RIGHT + 0.12, line(3.0), 3.0]], 0.36, 0.07)
  p.cope([[RIGHT + 0.12, T + 0.98, 2.98], [RIGHT + 0.12, T + 0.98, -0.25]], 0.36, 0.07)
  for (const z0 of [2.9, 1.9, 0.9]) planter(p, RIGHT + 0.12, T + 1.05, z0, 0.96)
  handrail(p, [[RIGHT - 0.075, 0.96, 6.1], [RIGHT - 0.075, T + 0.92, 2.95], [RIGHT - 0.075, T + 0.92, 2.55]])
  for (const [y, q] of [[0.75, 5.0], [1.55, 3.9], [T + 0.3, 2.0]]) g.box(C.white, RIGHT - 0.02, y, q - 0.06, RIGHT, y + 0.14, q + 0.06, F.ALL & ~F.PX)
}

/** Planter of brown composite planks standing on a coping, along z. */
export function planter(p: Plot, x: number, y: number, z: number, L: number) {
  const g = p.g, w = 0.17, h = 0.36, plank = paint(MAT.WOOD, 0xa38a80)
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) g.box(p.vary(plank, 0.9, 1.02), x + s * w - (s > 0 ? 0.02 : 0), y + i * 0.175, z - L, x + s * w + (s > 0 ? 0 : 0.02), y + (i + 1) * 0.175 - 0.004, z, F.ALL, 0.9)
  for (const q of [z - L, z - 0.02]) { g.box(p.vary(plank, 0.9, 1.02), x - w, y, q, x + w, y + 0.35, q + 0.02); }
  for (const s of [-1, 1]) for (const q of [z - L - 0.012, z - 0.022]) g.box(C.brown, x + s * w - 0.022, y, q, x + s * w + 0.022, y + h, q + 0.034)
  for (const s of [-1, 1]) g.box(C.brown, x + s * w - 0.024, y + h - 0.03, z - L, x + s * w + 0.024, y + h, z)
  g.box(C.brown, x - w, y + h - 0.03, z - L - 0.012, x + w, y + h, z - L + 0.022); g.box(C.brown, x - w, y + h - 0.03, z - 0.022, x + w, y + h, z + 0.012)
  g.box(C.bed, x - w + 0.02, y, z - L + 0.02, x + w - 0.02, y + 0.27, z - 0.02, F.PY)
  g.solid(x - w, y, z - L, x + w, y + h, z)
}

/** Round brown handrail along points, with its brackets on the side of the wall. */
export function handrail(p: Plot, pts: Vec3[], side = 1) {
  const g = p.g
  p.g.rnd = 40
  g.pipe(C.bronze, pts, 0.024, 9)
  for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(L / 1.1)); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, q: Vec3 = [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; g.pipe(C.bronze, [[q[0], q[1] - 0.02, q[2]], [q[0], q[1] - 0.07, q[2]], [q[0] + side * 0.07, q[1] - 0.075, q[2]]], 0.007, 5) } }
}

/** Path of slabs along the plinth, a strip of pebbles, the bed behind the parapet. */
export function terrace(p: Plot) {
  const g = p.g, r = p.r, F0 = HOUSE.front + 0.005, X = HOUSE.side + 0.005
  g.box(C.oldConcrete, -7, 0, F0, 5.6, T - 0.02, 2.405, F.PZ | F.NX, 0.5); g.solid(-7, 0, F0, 5.62, T, 2.405)
  g.box(C.oldConcrete, 5.6, 0, -0.2, RIGHT, T - 0.02, 2.99, F.PZ | F.PX, 0.5); g.solid(X, 0, -0.2, RIGHT, T, 2.99)
  p.slabs(-7, F0, X, 1.05, T, 0.44, 0.35); p.slabs(X, -0.2, RIGHT, 3.0, T, 0.44, 0.44); p.slabs(-7, 1.05, -4.36, 1.75, T, 0.44, 0.35)
  // the bed: narrow along the parapet near the garage, wider in front of the house; pebbles between it and the path
  const edge = (x: number) => 1.2 + 0.72 * smooth(-3.5, -4.3, x), path = (x: number) => (x < -4.36 ? 1.75 : 1.05)
  const cut = [-7, -6, -5, -4.36, -4.36, -4.2, -4.05, -3.9, -3.75, -3.6, -3.4, -2, 0, 2, 4, X]
  for (let i = 0; i + 1 < cut.length; i++) { const a = cut[i], b = cut[i + 1]; if (a === b) continue; g.quad(shade(C.pebble, 0.8), a, T - 0.012, edge(a), b, T - 0.012, edge(b), b, T - 0.012, path((a + b) / 2), a, T - 0.012, path((a + b) / 2)); p.beam(C.dark, [a, T, edge(a)], [b, T, edge(b)], 0.008, 0.07) }
  p.rocks(p.many(1500), () => { const x = r() < 0.4 ? p.span(-4.6, -3.4) : p.span(-6.95, 5.25); return [x, T - 0.012, p.span(path(x) + 0.01, edge(x) - 0.01)] }, 0.014, 0.036, [C.whiteRock, C.pebble, C.rock, paint(MAT.CONCRETE, 0xe8c8b0)])
  p.field(-7, 1.2, 5.6, 2.4, (x, z) => (z < edge(x) ? T - 0.05 : T + 0.02 + 0.03 * Math.sin(x * 3) * Math.sin(z * 5)), (x) => (x < -3.8 ? C.litter : C.bed), 0.15)
  p.litter(500, () => { const x = p.span(-6.9, 5.5); return [x, T + 0.05, p.span(edge(x) + 0.03, 2.35)] }, 0.05)
  manhole(g, 6.7, 1.1, T)
  // what grows and stands in the bed, from the steps to the garage
  const straw = [0xe8d4a4, 0xd8c08c, 0xc8a878]
  p.grass(2.9, T + 0.03, 1.75, 0.75, 0.3, 90, straw); p.grass(1.0, T + 0.03, 1.55, 1.15, 0.22, 150, straw); p.grass(1.0, T + 0.95, 1.55, 0.35, 0.16, 70, [0xf4e4c0, 0xe8d8b4]) // tied sheaf
  g.lathe(paint(MAT.FABRIC, 0xd0b080), 1.0, 1.55, [[0.09, T + 0.62], [0.1, T + 0.68], [0.09, T + 0.74]], 8)
  p.bush(0.2, T + 0.2, 1.75, 0.42, 0.22, 0.3, { n: 700, size: 0.055, colours: [0xf0f0ec, 0xdde0dc, 0xc8d0cc] })
  p.stump(1.75, T, 1.5, 0.95, 0.16, 0x9a8c7c)
  { const x = 2.25, z = 1.9, w = paint(MAT.WOOD, 0xe8b478); g.box(p.vary(w), x - 0.13, T, z - 0.13, x + 0.13, T + 0.3, z + 0.13, F.NOBOTTOM, 0.6); p.ring(paint(MAT.WOOD, 0xf0c48c), [x, T + 0.52, z], 0.15, 0.06, 0.5, 20); p.ball(paint(MAT.METAL, 0xc89058), x, T + 0.52, z, 0.05, 10) }
  p.cover(900, () => { const x = 3.6 + p.span(-0.75, 0.75), z = 2.0 + p.span(-0.35, 0.35); return [[x, T + 0.05 + 0.22 * r() * (1 - Math.abs(x - 3.6) / 0.8), z], [r() - 0.5, 0.8, r() - 0.5]] }, 0.06, [0x8c9464, 0x747c54, 0xa8a478])
  // stones around a driftwood stump, a yew, thin shrubs along the parapet
  p.rocks(13, () => { const a = r() * 3.6 + 2.6, q = p.span(0.5, 0.75); return [-3.0 + Math.cos(a) * q * 1.25, T + 0.02, 1.95 + Math.sin(a) * q * 0.75] }, 0.1, 0.19, [C.rock, C.whiteRock, paint(MAT.CONCRETE, 0x8c969c)]); p.rock(-3.1, T + 0.04, 1.75, 0.2, C.rock, 1.3); p.stump(-2.7, T, 2.0, 0.45, 0.34, 0xa09488)
  p.bush(-4.0, T + 0.36, 2.02, 0.42, 0.36, 0.34, { n: 1500, size: 0.07, colours: [0x94884c, 0xa8984c, 0x7c8044, 0xb8a458], core: 0x4c4c2c })
  p.cover(1300, () => { const x = p.span(-3.9, -2.6), z = p.span(1.25, 1.7); return z < edge(x) + 0.04 ? null : [[x, T + 0.05, z], [0, 1, 0]] }, 0.045, [0x748c4c, 0x849c58, 0x64803f])
  for (const [x, h] of [[-4.9, 0.95], [-5.9, 1.1], [-6.7, 0.9]]) p.stems(x, T, 2.16, h, 0.34, 15, 0x9c8068)
  for (const [x, h] of [[-0.9, 0.5], [-1.7, 0.7]]) { p.stems(x, T, 1.85, h, 0.35, 30, 0xa05c48); p.bush(x, T + h * 0.5, 1.85, 0.3, h * 0.35, 0.28, { n: 260, size: 0.045, colours: [0xc08850, 0xb06840, 0xa89050] }) } p.grass(-2.2, T + 0.02, 1.45, 0.3, 0.26, 70, straw)
  // bench with a back of cast iron, a table with a ceramic flower, chimes under the eave
  g.at(-6.74, T, 0.86, Math.PI / 2, () => { const w = paint(MAT.WOOD, 0xd89a54), iron = paint(MAT.METAL, 0x24443c), W = 0.62
    for (const s of [-1, 1]) { g.pipe(iron, [[s * W, 0, 0.24], [s * W, 0.24, 0.17], [s * W, 0.41, 0.2]], 0.014, 6); g.pipe(iron, [[s * W, 0, -0.24], [s * W, 0.3, -0.16], [s * W, 0.42, -0.17], [s * W, 0.84, -0.27]], 0.015, 6); g.pipe(iron, [[s * W, 0.62, -0.22], [s * W, 0.66, 0.02], [s * W, 0.6, 0.16], [s * W, 0.53, 0.12], [s * W, 0.41, 0.2]], 0.012, 6) }
    for (let i = 0; i < 5; i++) g.box(p.vary(w, 0.9, 1.05), -W, 0.41, -0.17 + i * 0.076, W, 0.43, -0.105 + i * 0.076); const lean = (y: number) => -0.17 - (y - 0.42) * 0.24
    for (const y of [0.5, 0.78]) g.box(p.vary(w, 0.9, 1.05), -W, y, lean(y) - 0.012, W, y + 0.05, lean(y) + 0.012); g.box(iron, -W, 0.55, lean(0.6) - 0.006, W, 0.565, lean(0.6) + 0.006); g.box(iron, -W, 0.76, lean(0.76) - 0.006, W, 0.775, lean(0.76) + 0.006)
    const vine = paint(MAT.METAL, 0x2c7460); for (let i = 0; i < 9; i++) { const x = -0.52 + i * 0.13, y = 0.66 + (i % 2 ? 0.035 : -0.035); g.tube(vine, [x, y, lean(y) - 0.012], [x, y, lean(y) + 0.014], 0.034, 0.024, 8); g.tube(vine, [x, y, lean(y)], [Math.min(0.6, x + 0.13), 1.32 - y, lean(1.32 - y)], 0.007, 0.007, 5, false); g.tube(vine, [x + 0.04, 0.565, lean(0.56)], [x + 0.09, 0.76, lean(0.76)], 0.006, 0.006, 4, false) }
    g.solid(-W, 0, -0.25, W, 0.45, 0.24); g.solid(-W, 0.45, -0.28, W, 0.84, -0.16) })
  { const x = -6.72, z = -0.12, y = T + 0.68; g.tube(C.dark, [x, T + 0.05, z], [x, y, z], 0.03, 0.03, 10); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4; g.tube(C.dark, [x, T + 0.07, z], [x + Math.cos(a) * 0.25, T + 0.02, z + Math.sin(a) * 0.25], 0.024, 0.016, 6) } for (let i = 0; i < 4; i++) for (const s of [0, 1]) { const a = i * 1.571 + s * 0.785, b = a + 0.785, q = (t: number, k: number): Vec3 => [x + Math.cos(t) * k, y + 0.03, z + Math.sin(t) * k], c = paint(MAT.PLASTER, i % 2 ? 0xa42c40 : 0xf0e4bc); g.poly(p.vary(c, 0.94, 1.04), [q(b, 0.02), q(b, s ? 0.27 : 0.33), q((a + b) / 2, 0.32), q(a, s ? 0.33 : 0.27), q(a, 0.02)]) } g.tube(C.dark, [x, y, z], [x, y + 0.025, z], 0.27, 0.29, 16); g.solid(x - 0.25, T, z - 0.25, x + 0.25, y, z + 0.25) }
  for (const [z, c] of [[1.95, [0x7ca060, 0xb03c3c, 0xd8d0a0]], [2.03, [0xd8a830, 0xe0c050]]] as [number, number[]][]) for (let i = 0; i < 13; i++) { const y = T + 2.1 - i * 0.045, a = r() * 6.28; g.tube(p.vary(paint(MAT.PLASTER, p.pick(c)), 0.85, 1.1), [-6.72, y, z], [-6.72 + Math.cos(a) * 0.006, y + 0.007, z + Math.sin(a) * 0.006], 0.038, 0.034, 7) } g.tube(C.dark, [-6.72, T + 1.5, 1.95], [-6.72, T + 2.25, 1.95], 0.002, 0.002, 3)
  p.pot(C.terracotta, -6.86, T + 0.52, 2.52, 0.15, 0.24); p.bush(-6.86, T + 0.83, 2.52, 0.12, 0.09, 0.12, { n: 200, size: 0.05, colours: [0x74944c, 0x86a05c] })
  // three square pots of washed gravel on the coping beside the steps
  for (const [i, z] of [3.05, 3.42, 3.8].entries()) { const x = 5.735, y = T + 0.23, a = 0.12, b = 0.155, h = 0.28, c = p.vary(C.pebbleDark, 0.95, 1.05); for (const [ax, az, bx, bz] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) g.quad(c, x + ax * a, y, z + az * a, x + bx * a, y, z + bz * a, x + bx * b, y + h, z + bz * b, x + ax * b, y + h, z + az * b, 0.7); g.box(shade(C.bed, 0.8), x - 0.12, y, z - 0.12, x + 0.12, y + h - 0.06, z + 0.12, F.PY); for (const [m, n, u, v] of [[-b, -b, b, -0.12], [-b, 0.12, b, b], [-b, -0.12, -0.12, 0.12], [0.12, -0.12, b, 0.12]]) g.box(c, x + m, y + h - 0.02, z + n, x + u, y + h, z + v); g.solid(x - 0.15, y, z - 0.15, x + 0.15, y + h, z + 0.15); void i }
  // a string of lights along the parapet
  const L: Vec3[] = Array.from({ length: 60 }, (_, i) => [-6.6 + i * 0.2, T + 0.53 + 0.012 * Math.sin(i * 1.7), 2.48 + 0.07 * Math.sin(i * 0.9)]); for (let i = 0; i + 1 < L.length; i++) g.tube(C.dark, L[i], L[i + 1], 0.004, 0.004, 3, false); for (const q of L) g.box(paint(MAT.PLASTER, 0xf4ecd4), q[0] - 0.006, q[1], q[2] - 0.006, q[0] + 0.006, q[1] + 0.02, q[2] + 0.006)
}

/** The long garage on the left: a band of bricks below a roof that rises towards the house. */
export function garage(p: Plot, leaf = p.g) {
  const g = p.g, door = p.apart ? new Geo(512) : leaf, shell = p.of('shell'), loose = p.of('loose'), { x0, x1, z0, z1 } = GARAGE, [a, e] = BAND, low = garageRoof(x0) + 0.045, high = garageRoof(x1) + 0.045, cream = paint(MAT.RENDER, 0xf0dcbc), W = x1 - x0, L = z1 - z0
  const frame = paint(MAT.PLASTER, 0x7a3f28), side = (z: number, y0: number, y1: number, w: typeof cream, zb: number) => shell.quad(w, x1, y0, z, x1, y0, zb, x1, y1, zb, x1, y1, z, y0 < 0.1 ? 0.6 : 1)
  g.rnd = 60
  side(z1, 0, a, cream, CORNER.z1); side(CORNER.z1, CORNER.y1, a, cream, HALL.front); side(z1, e, garageRoof(x1), cream, HALL.front)
  const { z: wins, half: pane } = WINDOWS
  { let z = z1; for (const w of wins) { side(z, a, e, C.brick, w + pane); side(w + pane, a, a + 0.06, C.brick, w - pane); z = w - pane } side(z, a, e, C.brick, HALL.front) }
  p.into(shell, () => { for (const w of wins) shell.at(x1, 0, w, Math.PI / 2, () => p.window(-pane, pane, a + 0.06, e, { sashes: 3, bars: 0, band: 0, dark: true, frame, trim: frame, deep: 0.2 })) })
  p.into(loose, () => p.pot(C.terracotta, x1 + 0.2, a - 0.18, wins[2], 0.1, 0.16))
  // street front with the opening for the door
  const g0 = PARKING.door.x0 - x0, g1 = PARKING.door.x1 - x0
  shell.at(x0, 0, z1, 0, () => {
    const g = shell, h = PARKING.door.h
    g.box(cream, 0, 0, -0.3, g0, a, 0, F.PZ | F.PX, 0.6); g.box(cream, g1, 0, -0.3, W, a, 0, F.PZ | F.NX, 0.6); g.box(cream, g0, h, -0.3, g1, a, 0, F.PZ | F.NY)
    g.quad(C.brick, 0, a, 0, W, a, 0, W, e, 0, 0, e, 0); g.poly(cream, [[0, e, 0], [W, e, 0], [W, high - 0.1, 0], [0, low - 0.05, 0]])
  })
  p.into(loose, () => loose.at(x0, 0, z1, 0, () => {
    const g = loose
    for (const [u, v] of [[0, g0], [g1, W]]) g.box(C.brick, u, 0, 0.002, v, 0.7, 0.03, F.ALL & ~F.NZ, 0.6)
    const blue = paint(MAT.METAL, 0x2458a8), white = paint(MAT.METAL, 0xf4f4f0)
    g.box(blue, 0.08, 2.85, 0.002, 0.36, 3.05, 0.014, F.ALL & ~F.NZ); for (let i = 0; i < 4; i++) g.box(white, 0.115 + i * 0.055, 2.9, 0.014, 0.15 + i * 0.055, 3.0, 0.017, F.PZ)
  }))
  shell.quad(cream, x0, 0, z0, x0, 0, z1, x0, low, z1, x0, low, z0, 0.6)
  // roof: boarded underneath, brown fascia, tiles
  const h = (x: number) => low + 0.2 + ((x - x0) * (high - low)) / W, X0 = x0 - 0.55, X1 = x1 + 0.45, Z0 = z0 - 0.4, Z1 = z1 + 0.6
  p.into(shell, () => {
    const g = shell
  p.deck(C.dark, C.dark, [[X0, h(X0), Z1], [X1, h(X1), Z1], [X1, h(X1), Z0], [X0, h(X0), Z0]], 0.24)
  for (let i = 0; i < 9; i++) { const u = X0 + (i * (X1 - X0)) / 9, v = u + (X1 - X0) / 9 - 0.006; g.quad(p.vary(C.varnish, 0.6, 0.72), u, h(u) - 0.243, Z0 + 0.03, v, h(v) - 0.243, Z0 + 0.03, v, h(v) - 0.243, Z1 - 0.03, u, h(u) - 0.243, Z1 - 0.03, 0.8, 0.8, 0.8) }
  p.tiles(C.roof, [X0 - 0.04, h(X0) + 0.005, Z0 - 0.02], [X0 - 0.04, h(X0) + 0.005, Z1 + 0.02], [X1 + 0.03, h(X1) + 0.02, Z0 - 0.02], { gauge: 0.36 })
  // the roof runs on over the passage beside the house
  { const a = X1, b = -HOUSE.side - 0.03, za = -0.02; p.deck(C.dark, C.dark, [[a - 0.02, h(a - 0.02), za], [b, h(b), za], [b, h(b), Z0], [a - 0.02, h(a - 0.02), Z0]], 0.24); for (let i = 0; i < 10; i++) { const u = a + (i * (b - a)) / 10, v = u + (b - a) / 10 - 0.006; g.quad(p.vary(C.varnish, 0.6, 0.72), u, h(u) - 0.243, Z0 + 0.03, v, h(v) - 0.243, Z0 + 0.03, v, h(v) - 0.243, za - 0.03, u, h(u) - 0.243, za - 0.03, 0.8, 0.8, 0.8) }
    p.tiles(C.roof, [a + 0.03, h(a) + 0.02, Z0 - 0.02], [a + 0.03, h(a) + 0.02, za], [b, h(b) + 0.03, Z0 - 0.02], { gauge: 0.36 }); g.solid(a, h(a) - 0.24, Z0, b, h((a + b) / 2), za) }
  })
  loose.box(C.brick, x1, T, -1.4, x1 + 0.016, T + 0.23, 2.4, F.ALL & ~F.NX)
  // The rear corner is a hall, open towards the mosaic and to the steps up to the patio. A white door leads into the workshop.
  const { left, front, back } = HALL, { x0: d0, x1: d1, h: dh } = WORKSHOP.door, y = NICHE, clay = C.clay
  shell.quad(cream, left, 0, back, x0, 0, back, x0, garageRoof(x0), back, left, garageRoof(left), back, 0.7)
  shell.box(clay, left - 0.12, y, back, left, garageRoof(left), front, F.PX, 0.75)
  { const wall = (u: number, v: number, y0: number, y1: (x: number) => number, w = clay, zz = front) => shell.quad(w, v, y0, zz, u, y0, zz, u, y1(u), zz, v, y1(v), zz, y0 < y + 0.1 ? 0.7 : 1), at = (q: number) => () => q
    wall(left, d0, y, garageRoof); wall(d0, d1, y + dh, garageRoof); wall(d1, x1, CORNER.y1, at(a), cream); wall(d1, x1, a, at(e), C.brick); wall(d1, x1, e, garageRoof, cream)
    // what is left beside the door frame when the corner is gone, and what it stood on
    loose.box(cream, d1, y, front, CORNER.x0, CORNER.y1, front + 0.07, F.NZ | F.PX)
    g.quad(C.oldConcrete, CORNER.x0, y + 0.002, CORNER.z1, x1, y + 0.002, CORNER.z1, x1, y + 0.002, front, CORNER.x0, y + 0.002, front)
    // reveal, frame and threshold
    const r = front + 0.07, fr = C.bronze
    shell.quad(clay, d0, y, r, d0, y, front, d0, y + dh, front, d0, y + dh, r, 0.8); shell.quad(clay, d1, y, front, d1, y, r, d1, y + dh, r, d1, y + dh, front, 0.8); shell.quad(clay, d0, y + dh, front, d1, y + dh, front, d1, y + dh, r, d0, y + dh, r, 0.7)
    for (const [u, v] of [[d0, d0 + 0.05], [d1 - 0.05, d1]]) loose.box(fr, u, y, r, v, y + dh, WORKSHOP.z0 + 0.004)
    loose.box(fr, d0, y + dh - 0.05, r, d1, y + dh, WORKSHOP.z0 + 0.004); g.box(paint(MAT.PAVING, 0x94705c), d0, y - 0.06, front - 0.01, d1, y + 0.003, WORKSHOP.z0 + 0.01, F.PY); g.box(fr, d0, y - 0.02, r, d1, y + 0.012, r + 0.05)
    const m = front + 0.1; door.box(paint(MAT.METAL, 0xf4f0ec), d0 + 0.05, y + 0.02, m - 0.02, d1 - 0.05, y + dh - 0.05, m + 0.02)
    for (const s of [-1, 1]) { const u = d0 + 0.1, q = m + s * 0.028; door.box(C.steel, u - 0.02, y + 0.94, q - 0.008, u + 0.02, y + 1.18, q + 0.008); door.pipe(C.steel, [[u, y + 1.1, q], [u, y + 1.1, q + s * 0.05], [u + 0.12, y + 1.1, q + s * 0.05]], 0.009, 8) }
    door.solid(d0, y, front + 0.05, d1, y + dh, front + 0.12)
    // what is to be blown up stands open already: nothing that moves belongs to it
    if (p.apart) { const { x, z, yaw } = DOORS[2]; loose.at(x, 0, z, yaw, () => loose.stamp(door, -x, 0, -z)); p.body(WORKSHOP.x1 - 0.06, WORKSHOP.x1 - 0.01, y + 0.02, y + dh - 0.05, z + 0.05, z + d1 - d0 - 0.05, 'wood', 0.6) } }
  workshop(p, wins.map(w => [w - pane, w + pane]), a + 0.06, e)
  parking(p)
  if (p.apart) remains(p)
  // All one with the roof on top, and each step reaches on below the higher ones: rubble would work its way in where two
  // solids meet. Beyond the walls there is only the roof.
  const slope = (from: number, to: number, n: number, za: number, zb: number, foot?: number) => { for (let i = 0; i < n; i++) { const u = mix(from, to, i / n), v = mix(from, to, (i + 1) / n); shell.solid(u, foot ?? h(u) - 0.24, za, foot === undefined ? v : to, h((u + v) / 2), zb) } }
  // Its foot is open where the corner can be blown out.
  slope(x0, x1, 5, front, z1, CORNER.y1); slope(x0, left, 2, z0, z1, 0)
  shell.solid(x0, 0, front, CORNER.x0, CORNER.y1 + 0.3, z1); shell.solid(x0, 0, front, x1, y, z1); shell.solid(x0, 0, CORNER.z1, x1, CORNER.y1 + 0.3, z1)
  slope(X0, x0, 1, Z0, Z1); slope(x1, X1, 1, Z0, Z1); slope(x0, x1, 3, z1, Z1); slope(x0, left, 2, Z0, z0); slope(left, x1, 2, Z0, front)
  // drive with two red stripes, the wall with the meters, planter and post on the other side
  behaton(p, -10.3, 8.02, -6.95, 9.74, 0.012, undefined, [[-10.02, -9.8], [-7.72, -7.45]])
  meters(p)
  p.block(C.brick, -11.3, 0, 7.9, -10.36, 0.62, 8.7, F.SIDES | F.PY, 0.6, C.bed); p.cope([[-11.32, 0.62, 8.66], [-10.34, 0.62, 8.66]], 0.2, 0.05, C.copingDark, 1); p.stems(-10.85, 0.6, 8.25, 1.15, 0.4, 14, 0x9a4a3c); p.berries(-10.8, 1.2, 8.3, 0.7, 6, 0.5, 0.5, 0.2)
  g.tube(C.white, [-11.45, 0, 9.1], [-11.45, 1.35, 9.1], 0.1, 0.1, 14, true, 0.6)
}

/** A low wall of bricks that runs out from the corner of the garage, rendered brown at the back. In front it holds the
 *  electricity: a tall white cabinet that stands on the ground, and beside it a box behind a steel door. At the back the bins
 *  stand on gravel within a kerb. */
function meters(p: Plot) {
  const g = p.g, x0 = GARAGE.x1, x1 = x0 + 1.46, z1 = GARAGE.z1 - 0.27, z0 = z1 - 0.4, H = 1.42
  const brick = paint(MAT.CLINKER, 0xffe2d0), render = paint(MAT.RENDER, 0xa88474), front = F.ALL & ~F.NZ
  p.block(brick, x0, 0, z0 + 0.014, x1, H, z1, F.PZ | F.PX, 0.6)
  g.box(render, x0, 0, z0, x1 - 0.004, H, z0 + 0.014, F.NZ | F.PX, 0.6)
  g.box(C.brick, x0, 0, z1, x0 + 0.03, 0.7, GARAGE.z1 + 0.03, F.PX | F.PY | F.PZ, 0.6) // the plinth of the garage comes round the corner
  for (let i = 0; i < 3; i++) { const a = x0 + (i * 1.5) / 3, t = p.vary(C.coping, 0.94, 1.02); g.box(t, a + 0.003, H, z0 - 0.04, a + 0.497, H + 0.055, z1 + 0.04) }
  g.at(x0, 0, z1, 0, () => {
    const white = paint(MAT.PLASTER, 0xe9eae8), seam = paint(MAT.METAL, 0x8d9294), steel = paint(MAT.METAL, 0xd3dadd), dark = paint(MAT.METAL, 0x35383a), lock = paint(MAT.METAL, 0x54585a)
    const label = (c: number, a: number, b: number, c0: number, d: number, z: number) => g.box(paint(MAT.PLASTER, c), a, c0, z, b, d, z + 0.002, F.PZ)
    // the tall one: a door with a round window on top, two covers with a grip each, and the foot in the ground
    const a = 0.19, b = 0.5, f = 0.035
    g.rnd = 40
    g.box(white, a, 0, 0, b, 1.315, f, front, 0.7); g.box(shade(white, 0.92), a - 0.008, 1.315, 0, b + 0.008, 1.33, f + 0.012, F.ALL & ~F.NZ)
    for (const y of [0.06, 0.4, 0.69]) g.box(seam, a + 0.004, y, f, b - 0.004, y + 0.005, f + 0.001, F.PZ)
    for (const s of [a + 0.008, b - 0.012]) g.box(seam, s, 0.7, f, s + 0.004, 1.3, f + 0.001, F.PZ)
    for (const y of [0.2, 0.5]) { g.box(shade(white, 0.8), a + 0.045, y, f, b - 0.045, y + 0.09, f + 0.002, F.PZ); g.box(white, a + 0.055, y + 0.008, f + 0.002, b - 0.055, y + 0.07, f + 0.006, front) }
    const m = a + 0.155, ring = (c: Paint, r: number, z: number) => g.tube(c, [m, 1.165, f], [m, 1.165, f + z], r, r, 24)
    ring(seam, 0.07, 0.008); ring(dark, 0.06, 0.012); ring(paint(MAT.METAL, 0x6f7a74), 0.046, 0.014); ring(paint(MAT.METAL, 0x23282a), 0.03, 0.0155)
    g.tube(dark, [a + 0.07, 1.0, f], [a + 0.07, 1.0, f + 0.006], 0.012, 0.012, 12)
    label(0x2f8f6c, a + 0.125, a + 0.195, 1.025, 1.045, f); label(0xe8c83a, a + 0.125, a + 0.195, 0.985, 1.02, f); label(0xf2f2ee, a + 0.125, a + 0.195, 0.95, 0.98, f)
    label(0x9aa0a2, a + 0.255, a + 0.28, 1.2, 1.26, f); label(0xa4aaac, a + 0.02, a + 0.06, 1.262, 1.275, f)
    for (const [u0, u1, v0, v1] of [[0.115, 0.205, 0.84, 0.935], [0.115, 0.205, 0.735, 0.832]]) { g.box(shade(white, 0.86), a + u0, v0, f, a + u1, v1, f + 0.001, F.PZ); g.box(white, a + u0 + 0.004, v0 + 0.004, f + 0.001, a + u1 - 0.004, v1 - 0.004, f + 0.002, F.PZ) }
    // the other one: a frame let into the bricks, its door pressed in three fields
    const c = 0.515, d = 1.085, y0 = 0.765, y1 = 1.325
    for (const q of [[c, y0, d, y0 + 0.016], [c, y1 - 0.016, d, y1], [c, y0 + 0.016, c + 0.016, y1 - 0.016], [d - 0.016, y0 + 0.016, d, y1 - 0.016]]) g.box(steel, q[0], q[1], 0, q[2], q[3], 0.03, front)
    g.box(dark, c + 0.016, y0 + 0.016, 0, d - 0.016, y1 - 0.016, 0.012, F.PZ)
    const e = [c + 0.02, c + 0.095, d - 0.1, d - 0.02]
    g.box(steel, e[0], y0 + 0.02, 0.012, e[3], y1 - 0.02, 0.024, front)
    for (const [i, t, h] of [[0, 0.95, 0.027], [1, 1.02, 0.032], [2, 0.93, 0.027]]) g.box(shade(steel, t), e[i], y0 + 0.02, 0.024, e[i + 1], y1 - 0.02, h, front)
    g.tube(lock, [e[0] + 0.035, 1.05, 0.027], [e[0] + 0.035, 1.05, 0.034], 0.011, 0.011, 12)
    label(0x58a8dc, e[1] + 0.01, e[1] + 0.12, 1.255, 1.285, 0.032)
  })
  // gravel bed within a kerb
  const bx = x0 + 1.02, bz = z0 - 1.98, top = 0.05
  g.quad(shade(C.pebble, 0.82), x0, top, z0, bx, top, z0, bx, top, bz, x0, top, bz)
  for (const [a, b, c, d] of [[bx, bz, bx + 0.05, bz + 0.98], [bx, bz + 0.984, bx + 0.05, z0], [x0, bz - 0.05, x0 + 0.5, bz], [x0 + 0.504, bz - 0.05, bx + 0.05, bz]]) g.box(p.vary(C.oldConcrete, 1, 1.15), a, 0, b, c, 0.1, d, F.NOBOTTOM, 0.7)
  for (let i = 0; i < p.many(700); i++) { const s = p.span(0.01, 0.026), x = p.span(x0 + 0.03, bx - 0.03), z = p.span(bz + 0.03, z0 - 0.03), a = p.span(0, 6.28), c = Math.cos(a) * s, q = Math.sin(a) * s, t = p.vary(p.pick([C.pebble, C.pebble, C.pebbleDark, C.gravel]), 0.75, 1.1), y = top - 0.002, k: Vec3 = [x, y + s * 0.8, z], A: Vec3 = [x + c, y, z + q], B: Vec3 = [x - q, y, z + c], D: Vec3 = [x - c, y, z - q], E: Vec3 = [x + q, y, z - c]; g.poly(t, [B, A, k], 0.85); g.poly(t, [D, B, k], 0.85); g.poly(t, [E, D, k], 0.85); g.poly(t, [A, E, k], 0.85) }
  p.litter(60, () => [p.span(x0 + 0.05, bx), top, p.span(bz + 0.05, z0 - 0.1)], 0.05, [0x8a4c34, 0x9c5a3c, 0x74402e])
  rubbish(p, x0 + 0.42, z0 - 0.36, top, 0x33363a); rubbish(p, x0 + 0.47, z0 - 1.02, top, 0x7e584c)
}

/** A bin on two wheels with its handle towards the garage, lid to the yard. */
function rubbish(p: Plot, x: number, z: number, y: number, colour: number) {
  const g = p.g, c = paint(MAT.PLASTER, colour), w = 0.235, H = 0.94
  g.at(x, y, z, Math.PI / 2 + p.span(-0.06, 0.06), () => { // its front, +z here, looks to the yard
    g.rnd = 90
    const at = (t: number): [number, number, number] => [w * (0.8 + 0.2 * t), 0.24 + 0.05 * t, -0.2 - 0.07 * t] // half width, front, back
    const ring = (t: number, grow = 0): Vec3[] => { const [a, f, b] = at(t), h = 0.05 + t * (H - 0.05), k = 0.05, W = a + grow, fz = f + grow, bz = b - grow; return [[-W + k, h, fz], [W - k, h, fz], [W, h, fz - k], [W, h, bz + k], [W - k, h, bz], [-W + k, h, bz], [-W, h, bz + k], [-W, h, fz - k]] }
    const hull = (a: Vec3[], b: Vec3[], q: Paint, lo = 1) => a.forEach((_, i) => { const j = (i + 1) % a.length; g.quad(q, ...a[i], ...a[j], ...b[j], ...b[i], lo) })
    hull(ring(0), ring(0.93), c, 0.6); hull(ring(0.93, 0.022), ring(1, 0.022), c); g.poly(c, ring(0.93, 0.022).reverse(), 0.5)
    // the lid: curved, higher at the back, with a lip over the rim
    const lid = shade(c, 1.1), n = 6, E = w + 0.035, zf = 0.335, zb = -0.27, up = (t: number) => H + 0.02 + 0.08 * Math.sin(Math.min(1, t * 1.3) * 1.57), P: Vec3[] = []
    for (let j = 0; j <= n; j++) for (const [u, d] of [[-1, 0.025], [-0.86, 0], [0.86, 0], [1, 0.025]]) P.push([u * E, up(j / n) - d, zf + ((zb - zf) * j) / n])
    g.sheet(4, n + 1, P, () => lid)
    const foot = ([x, , z]: Vec3): Vec3 => [x, H - 0.012, z]
    for (let j = 0; j < n; j++) { const a = P[j * 4], b = P[j * 4 + 4], c = P[j * 4 + 3], d = P[j * 4 + 7]; g.quad(lid, ...foot(b), ...foot(a), ...a, ...b); g.quad(lid, ...foot(c), ...foot(d), ...d, ...c) }
    for (const [o, turn] of [[0, 1], [n * 4, -1]]) for (let i = 0; i < 3; i++) { const a = P[o + i], b = P[o + i + 1]; if (turn > 0) g.quad(lid, ...foot(a), ...foot(b), ...b, ...a); else g.quad(lid, ...foot(b), ...foot(a), ...a, ...b) }
    for (const s of [-1, 1]) g.box(shade(c, 0.85), s * 0.17 - 0.02, H - 0.02, -0.33, s * 0.17 + 0.02, H + 0.02, -0.25)
    g.tube(shade(c, 0.85), [-0.19, H, -0.325], [0.19, H, -0.325], 0.014, 0.014, 8)
    for (const s of [-1, 1]) { g.tube(C.dark, [s * 0.175, 0.1, -0.21], [s * 0.235, 0.1, -0.21], 0.1, 0.1, 18); g.tube(C.steel, [s * 0.235, 0.1, -0.21], [s * 0.238, 0.1, -0.21], 0.04, 0.04, 12) }
    g.tube(C.dark, [-0.18, 0.1, -0.21], [0.18, 0.1, -0.21], 0.01, 0.01, 6)
    if (colour === 0x7e584c) { g.box(paint(MAT.PLASTER, 0xeef0f0), -w * 0.97 - 0.004, 0.62, -0.02, -w * 0.9, 0.8, 0.08, F.NX); g.box(paint(MAT.PLASTER, 0xe0b23a), -w * 0.97 - 0.006, 0.5, 0, -w * 0.88, 0.58, 0.07, F.NX) }
  })
  g.solid(x - 0.3, y, z - 0.26, x + 0.3, y + 1, z + 0.26)
}

/** What is left of the garage when it has been blown up: its floors on their foundations, and the walls that hold back the terrace
 *  and the patio. Seen only then. */
function remains(p: Plot) {
  const g = p.g, { x0, x1, z0, z1 } = GARAGE, { x0: W, x1: E, z0: S, pit, up, rail, landing, down, climb, store } = WORKSHOP, back = PARKING.z0
  const cream = paint(MAT.RENDER, 0xf0dcbc), white = paint(MAT.RENDER, 0xfaf8f4), raw = C.oldConcrete, e = 0.003, edge = 2.41 // where the terrace ends
  g.rnd = 90
  const box = (c: typeof raw, a: number, b: number, y0: number, y1: number, c0: number, c1: number, faces: number, top = raw) => { g.box(c, a, y0, c0, b, y1, c1, faces, 0.7, top); g.solid(a, y0, c0, b, y1, c1) }
  box(cream, x0, W, 0, pit - e, z0, back, F.NX | F.PY | F.PZ) // foot of the wall on the left
  box(raw, W + e, E - e, 0, pit - 0.01, S, back - e, F.PX | F.NX | F.PY)
  box(raw, W + e, store.x1, 0, NICHE - 0.01, store.z0, S, F.NX); box(raw, store.x1, HALL.left, 0, NICHE - e, z0, S, F.PY)
  box(raw, landing.x0, E, 0, NICHE - 0.01, HALL.front, landing.z1, 0)
  box(white, E, x1 + 0.05, pit - 0.1, T - e, CORNER.z1, back, F.NX | F.NZ | F.PY); box(white, E, x1 + 0.05, 0, T - e, back, edge - e, F.NX | F.PZ | F.PY)
  box(cream, x0, store.x1, 0, PATIO - e, z0, store.z0, F.ALL)
  g.solid(x0, -0.3, back, x1, PARKING.y, z1) // the floor of the garage
  for (let i = 1; i < down.n; i++) g.solid(landing.x0 - i * down.run, 0, S, landing.x0, NICHE - ((NICHE - pit) * i) / down.n, landing.z1)
  for (let i = 0; i + 1 < climb.n; i++) g.solid(W, 0, climb.z0 + ((rail - climb.z0) * i) / (climb.n - 1), climb.x1, pit + ((up - pit) * (i + 1)) / climb.n, rail)
}
