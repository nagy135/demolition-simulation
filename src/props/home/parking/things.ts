import type { Vec3 } from '../../../contracts'
import { F, MAT, noise, paint, shade, type Paint } from '../../geo'
import { mix, smooth, type P2, type Plot } from '../kit'
import { PARKING, WORKSHOP } from '../plan'
import { bicycle, type Make } from './bicycle'
import { write } from './letters'
import { curve, sweep } from './skin'

// What has gathered in the garage: a ladder and boards at the door, tables with child seats and bicycles along the left
// wall, racks at the back, and behind the car whatever still found room.

const { x0: W, x1: E, z1: N } = WORKSHOP, { y: Y, z0: B } = PARKING
/** What one walks around: x0, z0, x1, z1. */
export const STANDING: [number, number, number, number][] = [
  [-9.19, 3.25, -7.56, 6.74], // the car
  [W, 6.28, -10.04, 6.44], [-10.02, 6.47, -9.7, 6.78], [W, 6.84, -9.74, 7.3], [-10.14, 7.4, -9.86, 7.7], // post, parcel, ladder, tall box
  [W, 4.95, -9.79, 6.1], [W, 3.9, -9.68, 4.72], [W, 2.1, -9.63, 3.9], // table, child seats, bicycles
  [-9.5, B, E, 2.36], [-9.35, 2.36, -8.85, 2.62], [-8.35, 2.36, -7.72, 2.72], [-7.72, 2.3, E, 3.3], // racks, box, compressor, tyre and bags
  [-7.66, 6.44, E, 7.68], // boards
]

const metal = (hex: number) => paint(MAT.METAL, hex), dull = (hex: number) => paint(MAT.PLASTER, hex), cloth = (hex: number) => paint(MAT.FABRIC, hex), wood = (hex: number) => paint(MAT.WOOD, hex), rubber = (hex: number) => paint(MAT.RUBBER, hex)
const black = metal(0x1e1e20), iron = metal(0xb0b4b4), zinc = metal(0xa8acac), white = metal(0xf2f2ee), carton = dull(0xc09a6c), pale = wood(0xe8c898), film = paint(MAT.GLAZE, 0xc8d0d4)

export function things(p: Plot) {
  p.g.rnd = 70
  bay(p); left(p); racks(p); right(p); above(p)
}

/** Closed box of cardboard with tape over it. */
function packed(p: Plot, x0: number, x1: number, y: number, h: number, z0: number, z1: number, c = carton, tape: Paint | null = shade(carton, 1.14)) {
  const g = p.g; p.body(x0, x1, y, y + h, z0, z1, 'cloth', 1)
  g.box(p.vary(c, 0.88, 1.04), x0, y, z0, x1, y + h, z1, F.ALL, 0.85)
  if (tape) { const m = (z0 + z1) / 2; g.box(tape, x0 - 0.001, y + h * 0.72, m - 0.03, x1 + 0.001, y + h + 0.0012, m + 0.03) }
}
/** Something that leans on a wall, seen from the room: drawn from (0, 0) upwards and along z, its back at x = 0. `s` is 1 on the right wall. */
function leaning(p: Plot, s: 1 | -1, foot: number, z: number, tilt: number, make: () => void, y = Y) { p.g.at(s > 0 ? E - foot : W + foot, y, z, 0, make, 1, -s * tilt) }
/** A heap of cloth or a full bag: a ball with dents and folds. */
function lump(p: Plot, c: Paint | ((i: number, j: number) => Paint), x: number, y: number, z: number, rx: number, h: number, rz: number, seed: number, rough = 0.16, neck = 0) {
  const n = 26, m = 15, P: Vec3[] = []
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const t = j / m, a = -((i % n) / n) * 6.2832, e = Math.sin(Math.PI * Math.min(1, t * 0.96 + 0.04)) ** 0.55, r = (neck && t > 0.8 ? mix(e, neck, smooth(0.8, 0.97, t)) : e) * (1 + rough * noise(Math.cos(a) * 2.4 + t * 2, Math.sin(a) * 2.4 + t * 3, seed) + rough * 0.5 * noise(Math.cos(a) * 7, Math.sin(a) * 7 + t * 9, seed + 1))
    P.push([x + Math.cos(a) * rx * (j === m ? 0.02 : r), y + h * t, z + Math.sin(a) * rz * (j === m ? 0.02 : r)])
  }
  p.rnd(); p.g.sheet(n + 1, m + 1, P, typeof c === 'function' ? c : () => c, (_, j) => 0.6 + 0.4 * Math.min(1, j / 4)); p.body(x - rx * 0.7, x + rx * 0.7, y, y + h * 0.9, z - rz * 0.7, z + rz * 0.7, 'cloth', 0.5)
}
function bottle(p: Plot, c: Paint, x: number, y: number, z: number, r: number, h: number, cap = white) { p.rnd(); p.g.lathe(c, x, z, [[r * 0.9, y], [r, y + h * 0.1], [r, y + h * 0.62], [r * 0.4, y + h * 0.84], [r * 0.4, y + h * 0.92]], 12); p.g.tube(cap, [x, y + h * 0.9, z], [x, y + h, z], r * 0.46, r * 0.44, 10) }
/** Hose or cable wound around a middle, each turn a little different; `flat` lies on its side. */
function coil(p: Plot, c: Paint, x: number, y: number, z: number, r: number, h: number, thick: number, turns: number, flat: boolean) {
  const g = p.g, n = 18; p.rnd()
  for (let k = 0; k < turns; k++) { const a = r * p.span(0.84, 1), b = h * p.span(0.86, 1), o = p.span(-thick, thick) * 1.4, at = (i: number): Vec3 => { const t = (i / n) * 6.2832; return flat ? [x + Math.cos(t) * a, y + thick + k * thick * 0.9, z + Math.sin(t) * b] : [x + thick + k * thick * 0.8, y + Math.sin(t) * b, z + Math.cos(t) * a + o] }; for (let i = 0; i < n; i++) g.tube(c, at(i), at(i + 1), thick, thick, 7, false) }
}

// ---------------------------------------------------------------------------------------------------------------
// Behind the door

function bay(p: Plot) {
  const g = p.g
  { // double ladder of aluminium
    const H = 3.35, rail = metal(0xc4c8c8)
    leaning(p, -1, 0.42, 7.06, 0.105, () => {
      for (const [o, w] of [[0, 0.2], [0.075, 0.17]]) { for (const s of [-1, 1]) g.box(rail, o - 0.03, o ? 0.1 : 0, s * w - 0.0125, o + 0.03, H - (o ? 0 : 0.12), s * w + 0.0125); for (let y = 0.27; y < H - 0.15; y += 0.28) { g.box(shade(rail, 1.08), o - 0.014, y - 0.014, -w, o + 0.014, y + 0.014, w, F.ALL & ~(F.PZ | F.NZ)); for (const s of [-1, 1]) g.box(black, o + 0.0295, y - 0.016, s * w - 0.008, o + 0.0315, y + 0.016, s * w + 0.008, F.PX) } }
      for (const s of [-1, 1]) g.box(rubber(0x404042), -0.04, -0.012, s * 0.2 - 0.02, 0.05, 0.05, s * 0.2 + 0.02)
    })
    for (let i = 0; i < 3; i++) p.body(W + 0.4 - i * 0.12 - 0.05, W + 0.4 - i * 0.12 + 0.09, Y + (i * H) / 3, Y + ((i + 1) * H) / 3, 6.86, 7.26, 'sheet', 0.25)
  }
  // tall box and a rail in the corner, two parcels on the floor
  packed(p, W + 0.06, W + 0.3, Y, 1.9, 7.42, 7.66); g.box(pale, W + 0.1, Y, 7.34, W + 0.14, Y + 2.5, 7.4)
  for (const k of [0, 1]) { const y = Y + k * 0.17, o = k * 0.008; packed(p, -10.01 + o, -9.71 + o, y, 0.168, 6.48, 6.77, carton, null); for (const q of [0.05, 0.15, 0.25]) g.box(dull(0xf0ece4), -10.013 + o + q - 0.016, y + 0.001, 6.478, -10.013 + o + q + 0.02, y + 0.17, 6.772); g.box(dull(0x3878c0), -9.71 + o, y + 0.05, 6.57, -9.7085 + o, y + 0.12, 6.66, F.PX) }
  // motor of the door, its red cord, switch and plate on the left wall
  g.box(black, W, 2.72, 7.34, W + 0.14, 3.02, 7.6); g.tube(zinc, [W + 0.07, 2.9, 7.6], [W + 0.07, 2.9, 7.68], 0.016, 0.016, 8); g.tube(dull(0xb83038), [W + 0.07, 1.84, 7.44], [W + 0.07, 2.72, 7.44], 0.003, 0.003, 5); g.tube(dull(0xb83038), [W + 0.07, 1.74, 7.44], [W + 0.07, 1.86, 7.44], 0.011, 0.005, 7)
  g.box(black, W, 1.42, 7.28, W + 0.02, 1.55, 7.35); g.box(white, W + 0.02, 1.49, 7.295, W + 0.022, 1.53, 7.335, F.PX); g.box(black, W, 1.2, 7.44, W + 0.012, 1.28, 7.6)
  // floodlight on the right wall, its cable, a socket, the tap
  g.box(black, E - 0.1, 3.36, 6.84, E - 0.05, 3.52, 7.06); g.box(paint(MAT.GLOW, 0xffdca0), E - 0.104, 3.375, 6.855, E - 0.1, 3.505, 7.045, F.NX); g.box(black, E - 0.05, 3.42, 6.93, E, 3.46, 6.97); g.pipe(black, [[E - 0.01, 3.42, 6.95], [E - 0.01, 3.1, 7.3], [E - 0.01, 1.4, 7.34]], 0.005, 5); g.box(white, E - 0.014, 1.32, 7.3, E, 1.4, 7.38)
  g.tube(zinc, [E, 0.72, 7.62], [E - 0.09, 0.72, 7.62], 0.011, 0.011, 8); g.tube(zinc, [E - 0.08, 0.73, 7.62], [E - 0.1, 0.66, 7.62], 0.012, 0.01, 8); g.box(metal(0xb02c24), E - 0.08, 0.75, 7.59, E - 0.065, 0.765, 7.65)
  { // signs on the wall above the beam
    const z = N + 0.122, red = dull(0xc42830)
    g.at(-9.86, 2.66, z, 0.0, () => { g.box(dull(0xf4f2ee), -0.19, -0.13, 0, 0.19, 0.13, 0.004, F.ALL & ~F.NZ); write(g, red, 'ZÁKAZ', 0, 0.015, 0.006, 0.066, 0.012); write(g, red, 'PARKOVANIA', 0, -0.085, 0.006, 0.055, 0.01, 0.78) }, 1, 0.03)
    g.at(-8.16, 2.63, z, 0, () => {
      for (const [i, c] of [0x2c7048, 0xe4dccc, 0xb43430].entries()) g.box(metal(c), -0.13 + i * 0.0867, -0.19, 0, -0.0433 + i * 0.0867, 0.19, 0.005, F.PZ | F.PY | F.NY | (i ? 0 : F.NX) | (i > 1 ? F.PX : 0))
      const ink = metal(0x241f1e); write(g, ink, 'FIAT', 0, 0.095, 0.007, 0.07, 0.016); write(g, ink, '500', 0, 0.005, 0.007, 0.07, 0.016); write(g, ink, 'PARKING', 0, -0.055, 0.007, 0.036, 0.008, 0.8); write(g, ink, 'ONLY', 0, -0.105, 0.007, 0.036, 0.008, 0.9); g.box(ink, -0.07, -0.154, 0.005, 0.07, -0.142, 0.007, F.PZ); for (const s of [-1, 1]) g.poly(ink, s > 0 ? [[0.06, -0.168, 0.007], [0.1, -0.148, 0.007], [0.06, -0.128, 0.007]] : [[-0.06, -0.128, 0.007], [-0.1, -0.148, 0.007], [-0.06, -0.168, 0.007]])
    }, 1, -0.02)
  }
  // boards, panels and frames that lean on the right wall
  const plank = (c: Paint, foot: number, z0: number, w: number, h: number, t: number) => { const tilt = (foot - t) / h * 0.96; leaning(p, 1, foot, z0, tilt, () => { p.rnd(); g.box(c, 0, 0, 0, t, h, w) }); for (let i = 0; i < 2; i++) { const a = foot * (1 - 0.48 * i) ; p.body(E - a, E - a + Math.max(0.03, t), Y + (i * h) / 2, Y + ((i + 1) * h) / 2, z0, z0 + w, 'wood', 0.6) } }
  plank(pale, 0.36, 6.5, 0.14, 2.75, 0.028); plank(wood(0x5c4438), 0.33, 6.55, 0.2, 2.62, 0.022); plank(wood(0xb87850), 0.3, 6.6, 0.16, 2.5, 0.02); plank(wood(0xa88c74), 0.27, 6.58, 0.24, 2.58, 0.02); plank(wood(0xc89060), 0.24, 6.66, 0.15, 2.4, 0.018)
  { const h = 1.55; leaning(p, 1, 0.26, 6.84, 0.1, () => { g.box(dull(0x3c3c40), 0, 0, 0, 0.035, h, 0.42); g.box(film, -0.002, 0.03, 0.02, 0, h - 0.03, 0.4, F.NX); for (const y of [0, h - 0.12]) for (const z of [-0.008, 0.33]) g.box(dull(0xf4f4f0), -0.012, y, z, 0.045, y + 0.12, z + 0.1) }); p.body(E - 0.24, E - 0.19, Y, Y + 0.75, 6.84, 7.26, 'sheet', 0.8); p.body(E - 0.17, E - 0.12, Y + 0.75, Y + h, 6.84, 7.26, 'sheet', 0.8) }
  { const h = 1.9; leaning(p, 1, 0.2, 7.16, 0.085, () => { for (const [a, b, c, d] of [[0, 0, 0.06, h], [0.28, 0, 0.34, h], [0.06, 0, 0.28, 0.06], [0.06, h - 0.06, 0.28, h], [0.06, 0.9, 0.28, 0.95]]) g.box(white, 0, b, a, 0.045, d, c) }); p.body(E - 0.16, E - 0.1, Y, Y + h, 7.16, 7.5, 'wood', 0.25) }
  { const h = 0.9; leaning(p, 1, 0.28, 7.2, 0.14, () => g.box(metal(0x8c9498), 0, 0, 0, 0.018, h, 0.26)) }
  { // watering can and bin
    const x = E - 0.34, z = 7.4, c = dull(0xf0f0ec); p.crock(x, Y, z, 0.1, 0.24, 'sheet'); g.lathe(c, x, z, [[0.085, Y], [0.095, Y + 0.02], [0.095, Y + 0.2], [0.06, Y + 0.25], [0.05, Y + 0.25]], 18); g.tube(c, [x - 0.07, Y + 0.06, z], [x - 0.22, Y + 0.3, z], 0.018, 0.012, 9); g.tube(c, [x - 0.215, Y + 0.29, z], [x - 0.245, Y + 0.315, z], 0.014, 0.036, 12); p.ring(c, [x + 0.05, Y + 0.24, z], 0.07, 0.01, 0, 14)
    const a = E - 0.16, b = 7.58, q = dull(0x6c7074); p.crock(a, Y, b, 0.12, 0.34, 'sheet'); g.lathe(q, a, b, [[0.09, Y], [0.12, Y + 0.33], [0.13, Y + 0.34], [0.115, Y + 0.34], [0.086, Y + 0.02], [0, Y + 0.02]], 20)
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Along the left wall

function trestle(p: Plot, x0: number, x1: number, z0: number, z1: number, h: number, board: Paint) {
  const g = p.g, leg = metal(0x94989c); p.body(x0, x1, Y + h - 0.03, Y + h, z0, z1, 'wood', 1)
  p.rnd(); g.box(board, x0, Y + h - 0.025, z0, x1, Y + h, z1)
  for (const s of [0, 1]) { const z = s ? z1 - 0.16 : z0 + 0.16, d = s ? 0.11 : -0.11, x = [x0 + 0.05, x1 - 0.05]; for (const q of x) { g.tube(leg, [q, Y, z + d], [q, Y + h - 0.025, z], 0.014, 0.014, 8); g.tube(leg, [q, Y, z - d], [q, Y + h - 0.025, z], 0.014, 0.014, 8) } g.tube(leg, [x[0], Y + 0.2, z + d * 0.72], [x[1], Y + 0.2, z + d * 0.72], 0.01, 0.01, 7); p.body(x0 + 0.03, x1 - 0.03, Y, Y + h - 0.03, z - 0.03, z + 0.03, 'sheet', 0.3) }
}
/** Shell with a cushion, headrest and ears, looking to +x. */
function childSeat(p: Plot, x: number, y: number, z: number, yaw: number, a: Paint, b: Paint, accent: Paint | null, back = true) {
  const g = p.g, hull = dull(0x242428)
  p.body(x - 0.17, x + 0.19, y, y + 0.2, z - 0.2, z + 0.2, 'cloth', 1); if (back) p.body(x - 0.2, x - 0.06, y + 0.2, y + 0.66, z - 0.19, z + 0.19, 'cloth', 1)
  g.at(x, y, z, yaw, () => {
    p.rnd(); g.soft(hull, -0.19, 0, -0.21, 0.2, 0.1, 0.21, 0.03); g.soft(a, -0.14, 0.08, -0.15, 0.22, 0.16, 0.15, 0.035); for (const s of [-1, 1]) g.soft(b, -0.14, 0.06, s > 0 ? 0.14 : -0.22, 0.16, 0.25, s > 0 ? 0.22 : -0.14, 0.035); if (accent) g.box(accent, 0.02, 0.1615, -0.12, 0.045, 0.1635, 0.12)
    if (!back) return
    g.at(-0.13, 0.12, 0, 0, () => { g.soft(hull, -0.08, 0, -0.2, -0.02, 0.56, 0.2, 0.025); g.soft(a, -0.035, 0.03, -0.15, 0.03, 0.38, 0.15, 0.028); for (const s of [-1, 1]) { g.soft(b, -0.03, 0.06, s > 0 ? 0.13 : -0.21, 0.1, 0.36, s > 0 ? 0.21 : -0.13, 0.035); g.soft(b, -0.03, 0.39, s > 0 ? 0.1 : -0.2, 0.15, 0.6, s > 0 ? 0.2 : -0.1, 0.045) } g.soft(a, -0.04, 0.39, -0.13, 0.04, 0.63, 0.13, 0.035); if (accent) { g.box(accent, 0.041, 0.55, -0.1, 0.044, 0.575, 0.1); for (const s of [-1, 1]) g.box(rubber(0x58585c), 0.03, 0.05, s * 0.06 - 0.015, 0.036, 0.37, s * 0.06 + 0.015) } }, 1, 0.22)
  })
}
function left(p: Plot) {
  const g = p.g
  { // brown hose on a wire hook at the first post, a tape measure, a tool on the brace
    const x = W + 0.165, z = 6.36; 
    { // one long line that goes round seven times and hangs down at the end
      const n = g.fine ? 30 : 18, line: Vec3[] = []
      for (let i = 0; i <= n * 7; i++) { const a = (i / n) * 6.28318531, k = Math.floor(i / n), t = i / n - k, e = smooth(0, 1, t), of = (j: number) => [noise(j, 3, 11) - 0.5, noise(j, 7, 12) - 0.5, noise(j, 9, 13)], u = of(k), v = of(k + 1), q = [0, 1, 2].map(o => mix(u[o], v[o], e)), w = 0.1 + q[0] * 0.03, h = 0.3 + q[2] * 0.035; line.push([x + 0.012 + q[1] * 0.05, 1.8 - h * (1 - Math.cos(a)), z + Math.sin(a) * w * (1 - 0.25 * Math.cos(a))]) }
      const end = line[line.length - 1]; sweep(g, dull(0x6e4a42), [...line, ...curve([end, [x + 0.05, 1.7, z - 0.085], [x + 0.055, 1.4, z - 0.11], [x + 0.045, 1.22, z - 0.07], [x + 0.03, 1.08, z - 0.05]] as Vec3[], false, 6).slice(1)], 0.0105, { sides: g.fine ? 9 : 6 })
    }
    g.tube(black, [x - 0.01, 1.8, z], [x + 0.1, 1.83, z], 0.005, 0.005, 6); g.tube(black, [x + 0.1, 1.83, z], [x + 0.1, 1.88, z], 0.005, 0.005, 6)
    g.tube(metal(0xc89c50), [x + 0.03, 1.08, z - 0.05], [x + 0.03, 1.04, z - 0.05], 0.015, 0.013, 9)
    g.tube(black, [W + 0.17, 1.52, 6.12], [W + 0.17, 1.36, 6.12], 0.003, 0.003, 5); g.soft(dull(0xe8c820), W + 0.15, 1.28, 6.085, W + 0.185, 1.355, 6.155, 0.012); g.tube(black, [W + 0.185, 1.317, 6.12], [W + 0.188, 1.317, 6.12], 0.022, 0.022, 14)
  }
  // table: a box full of tubes and leads, a black pipe, a teal seat behind it
  trestle(p, W + 0.02, -9.8, 4.96, 6.08, 0.72, wood(0xe8b070))
  { const y = Y + 0.72, x0 = W + 0.06, x1 = x0 + 0.27, z0 = 5.5, z1 = 5.84; p.body(x0, x1, y, y + 0.27, z0, z1, 'cloth', 1)
    for (const [a, b, c, d] of [[x0, z0, x1, z0 + 0.006], [x0, z1 - 0.006, x1, z1], [x0, z0, x0 + 0.006, z1], [x1 - 0.006, z0, x1, z1]]) g.box(carton, a, y, b, c, y + 0.27, d); g.at(x1, y + 0.27, 0, 0, () => g.box(shade(carton, 1.08), 0, -0.005, z0, 0.13, 0, z1), 1, -0.7)
    for (let i = 0; i < 4; i++) { const c = [0xc8ccd0, 0x2c2c30, 0xb0b4b8, 0x383840][i], a = p.span(-0.5, 0.5); g.at(x0 + 0.13, y + 0.27 + (i % 2) * 0.05, z0 + 0.07 + i * 0.065, a, () => g.tube(metal(c), [-0.15, 0, 0], [0.15, 0.03, 0], 0.032, 0.032, 16), 1, p.span(-0.1, 0.3)) }
    for (let i = 0; i < 5; i++) coil(p, rubber(0x2c2c30), x0 + p.span(0.1, 0.18), y + 0.25 + i * 0.012, (z0 + z1) / 2 + p.span(-0.05, 0.05), p.span(0.1, 0.17), p.span(0.12, 0.18), 0.006, 1, true)
    g.at(-9.87, y + 0.06, 5.98, Math.PI / 2 - 0.12, () => { g.tube(rubber(0x303034), [0, 0, 0], [0.8, 0, 0], 0.058, 0.058, 22, false); g.tube(rubber(0x141416), [0.8, 0, 0], [0, 0, 0], 0.053, 0.053, 22, false) }); p.body(-9.92, -9.82, y, y + 0.11, 5.18, 5.98, 'sheet', 0.3)
    childSeat(p, W + 0.24, y, 5.22, 0.3, cloth(0x1c6c7c), cloth(0x185868), null) }
  { // second post: dustpan and brush, dark green jacket
    const x = W + 0.165, z = 4.8, lime = dull(0x90dc28); g.at(x + 0.008, 1.5, z + 0.12, Math.PI / 2, () => { g.box(lime, -0.05, -0.15, 0, 0.05, 0.0, 0.012); g.box(lime, -0.012, 0, 0, 0.012, 0.16, 0.014); g.box(lime, -0.05, -0.15, 0.012, 0.05, -0.14, 0.05); g.box(black, -0.04, -0.11, 0.016, 0.0, 0.02, 0.05) })
    const n = 13, m = 12, P: Vec3[] = [], c = cloth(0x24443c); for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const t = j / m, u = i / n, a = Math.PI * (u - 0.5), w = mix(0.07, 0.17, smooth(0, 0.35, t)) * (1 + 0.1 * Math.sin(i * 2.3 + t * 4)), d = mix(0.05, 0.11, smooth(0, 0.4, t)); P.push([x - 0.005 + Math.cos(a) * d + 0.012 * Math.sin(i * 1.9 + j * 0.4), 1.84 - t * 0.98 - 0.03 * Math.cos(a * 2), z + 0.03 - Math.sin(a) * w]) }
    p.rnd(); g.sheet(n + 1, m + 1, P, () => c, (i) => 0.75 + 0.25 * Math.sin((i / n) * 3.14)); g.tube(c, [x + 0.06, 1.68, z - 0.13], [x + 0.08, 1.06, z - 0.18], 0.05, 0.04, 12); p.body(x, x + 0.1, 0.95, 1.84, z - 0.08, z + 0.14, 'cloth', 0.6)
  }
  // grey seats on a second trestle
  trestle(p, W + 0.03, -9.76, 3.92, 4.66, 0.56, white)
  { const grey = cloth(0x6c6c74), ink = cloth(0x28282c), pink = dull(0xe8a098); childSeat(p, W + 0.23, Y + 0.56, 4.4, -0.35, grey, ink, pink); childSeat(p, W + 0.24, Y + 0.56, 4.08, 0.25, ink, ink, null, false); childSeat(p, W + 0.27, Y, 4.28, 0.15, grey, ink, pink, false) }
  // bicycles one beside the other: one faces the street, the one in front of it the back
  for (const [x, z, yaw, lean, make] of [[W + 0.36, 2.9, -Math.PI / 2, 0.085, { frame: 0x50101c, low: true, steer: 0.3, front: true }], [W + 0.56, 3.08, Math.PI / 2, -0.1, { frame: 0x141418, sprung: true, steer: -0.32, front: true }]] as [number, number, number, number, Make][]) {
    p.rnd(); g.at(x, Y, z, yaw, () => bicycle(g, make), 0.96, 0, lean)
    const to = yaw > 0 ? -1 : 1; for (const q of [-0.43, 0.6]) p.body(x - 0.04, x + 0.01, Y, Y + 0.66, z + to * q - 0.25, z + to * q + 0.25, 'sheet', 0.5); p.body(x - 0.08, x - 0.02, Y + 0.3, Y + 0.98, z - 0.22, z + 0.24, 'sheet', 0.4); p.body(x - 0.28, x + 0.12, Y + 0.84, Y + 1.06, z + to * 0.62 - 0.14, z + to * 0.62 + 0.14, 'sheet', 0.1)
  }
  // poles at the last post, the dark shutter in the corner
  for (const [o, c, h] of [[0, 0xc0c4c4, 1.86], [0.05, 0xb0b4b4, 1.8], [0.1, 0xa8d830, 1.7]]) g.tube(metal(c), [W + 0.13 + o * 0.5, Y, 2.5 + o], [W + 0.04 + o * 0.3, Y + h, 2.49 + o * 0.6], 0.013, 0.013, 9)
  { const c = wood(0x4c3a30), x0 = W + 0.04, x1 = x0 + 0.64, z = B + 0.03; for (const [a, b] of [[x0, x0 + 0.06], [x1 - 0.06, x1]]) g.box(c, a, Y, z, b, Y + 1.84, z + 0.035); for (const [a, b] of [[0, 0.1], [0.9, 0.97], [1.76, 1.84]]) g.box(c, x0 + 0.06, Y + a, z, x1 - 0.06, Y + b, z + 0.035); for (let i = 0; i < 36; i++) { const y = Y + 0.12 + i * 0.0475; if (y > Y + 0.85 && y < Y + 0.97) continue; g.at(0, y, z + 0.016, 0, () => g.box(p.vary(c, 0.8, 1.05), x0 + 0.06, -0.022, -0.004, x1 - 0.06, 0.022, 0.004), 1, 0, -0.6) } p.body(x0, x1, Y, Y + 1.84, B + 0.02, z + 0.035, 'wood', 0.7) }
}

// ---------------------------------------------------------------------------------------------------------------
// At the back

function racks(p: Plot) {
  const g = p.g, h = 1.62, z0 = B + 0.03, z1 = z0 + 0.32, at = [0.14, 0.5, 0.86, 1.24, 1.59].map(y => Y + y), t = 0.032
  const X: P2[] = [[-9.34, -8.55], [-8.52, -7.73]]
  for (const [x0, x1] of X) {
    for (const x of [x0, x1 - t]) for (const z of [z0, z1 - t]) { g.box(white, x, Y, z, x + t, Y + h, z + t); for (let y = Y + 0.08; y < Y + h; y += 0.09) g.box(black, x + 0.012, y, z1 - 0.0005, x + 0.02, y + 0.03, z1 + 0.0005, z === z0 ? 0 : F.PZ) }
    for (const y of at) { p.rnd(); g.box(white, x0, y - 0.03, z0, x1, y, z1); p.body(x0 + 0.03, x1 - 0.03, y - 0.02, y, z0 + 0.03, z1 - 0.03, 'sheet', 1) }
    for (const x of [x0, x1 - 0.03]) p.body(x, x + 0.03, Y, Y + h, z0, z1, 'sheet', 0.4)
  }
  const [a, b] = [X[0][0] + 0.05, X[1][0] + 0.05], zm = (z0 + z1) / 2, box = (x: number, w: number, y: number, hh: number, c: Paint, d = 0.22) => { p.body(x, x + w, y, y + hh, zm - d / 2, zm + d / 2, 'cloth', 0.8); g.box(p.vary(c, 0.85, 1.05), x, y, zm - d / 2, x + w, y + hh, zm + d / 2) }
  // left: tools on top, pots, orange cable, skates, buckets
  box(a, 0.3, at[4], 0.05, dull(0xa82428)); g.box(black, a + 0.02, at[4] + 0.05, zm - 0.08, a + 0.36, at[4] + 0.085, zm + 0.06); g.tube(iron, [a + 0.5, at[4] + 0.04, zm], [a + 0.66, at[4] + 0.04, zm + 0.04], 0.035, 0.035, 14); g.tube(iron, [a + 0.56, at[4] + 0.1, zm - 0.05], [a + 0.69, at[4] + 0.1, zm - 0.03], 0.03, 0.03, 14)
  for (let i = 0; i < 9; i++) { const x = a + 0.06 + i * 0.075, c = [0xd0a040, 0x2c2c30, 0xa8acb0, 0xc43828, 0x303238][i % 5]; g.at(x, at[3] + 0.025, zm + p.span(-0.06, 0.06), p.span(-1.2, 1.2), () => { g.tube(metal(c), [-0.07, 0, 0], [0.02, 0, 0], 0.018, 0.014, 9); g.tube(iron, [0.02, 0, 0], [0.11, 0.01, 0], 0.006, 0.006, 6) }) } box(a + 0.4, 0.28, at[3], 0.09, dull(0x34343a), 0.18)
  coil(p, dull(0xf07020), a + 0.3, at[2], zm + 0.02, 0.16, 0.12, 0.008, 9, true); coil(p, dull(0xf07020), a + 0.35, at[2] + 0.03, zm, 0.13, 0.1, 0.008, 5, true); coil(p, rubber(0x28282a), a + 0.58, at[2], zm, 0.09, 0.11, 0.009, 6, true); g.soft(cloth(0x2858a8), a + 0.18, at[2] + 0.002, zm - 0.07, a + 0.36, at[2] + 0.05, zm + 0.06, 0.02); for (const o of [0, 0.09]) g.soft(rubber(0x38383a), a + 0.01 + o, at[2], zm - 0.12, a + 0.085 + o, at[2] + 0.07, zm + 0.13, 0.025)
  g.box(dull(0xb07c64), a, at[2] + 0.1, z0 + 0.005, X[0][1] - 0.05, at[3] - 0.05, z0 + 0.03)
  for (let i = 0; i < 3; i++) { const x = a + 0.1 + i * 0.2; p.body(x - 0.05, x + 0.05, at[1], at[1] + 0.2, zm - 0.1, zm + 0.12, 'cloth', 0.8); g.soft(dull(0x2c2e34), x - 0.045, at[1] + 0.07, zm - 0.12, x + 0.045, at[1] + 0.13, zm + 0.12, 0.022); g.soft(cloth(0x44464e), x - 0.042, at[1] + 0.11, zm - 0.12, x + 0.042, at[1] + 0.26, zm + 0.0, 0.026); for (let k = 0; k < 4; k++) g.tube(rubber(0xb8b8b4), [x - 0.011, at[1] + 0.035, zm - 0.1 + k * 0.066], [x + 0.011, at[1] + 0.035, zm - 0.1 + k * 0.066], 0.034, 0.034, 14) }
  const bucket = (x: number, y: number, z: number, c: Paint, r = 0.11, hh = 0.22) => { p.crock(x, y, z, r, hh, 'sheet'); p.rnd(); g.lathe(c, x, z, [[r * 0.82, y], [r, y + hh - 0.02], [r * 1.05, y + hh - 0.02], [r * 1.05, y + hh], [r * 0.95, y + hh], [r * 0.78, y + 0.01], [0, y + 0.01]], 20) }
  bucket(a + 0.12, at[0], zm, dull(0xf0f0ec)); bucket(a + 0.38, at[0], zm, dull(0xe8e8e4), 0.12); bucket(a + 0.62, at[0], zm, dull(0x38383c), 0.1)
  // right: boxes and boards on top, bottles, a towel, rolls and blankets, books
  box(b, 0.24, at[4], 0.035, dull(0xa03048), 0.16); box(b + 0.26, 0.36, at[4], 0.045, dull(0x78b838), 0.18); g.box(dull(0xe8e8f0), b + 0.27, at[4] + 0.045, zm - 0.05, b + 0.56, at[4] + 0.06, zm + 0.05)
  g.lathe(dull(0xf0f0ec), b + 0.14, zm, [[0.06, at[3]], [0.11, at[3] + 0.035], [0.11, at[3] + 0.045], [0, at[3] + 0.03]], 20); g.tube(iron, [b + 0.3, at[3], zm - 0.04], [b + 0.3, at[3] + 0.14, zm - 0.04], 0.06, 0.06, 18); for (const [o, c, hh] of [[0.42, 0xc82830, 0.27], [0.5, 0x38383c, 0.22], [0.58, 0x9ca0a4, 0.28], [0.66, 0x686c72, 0.26]]) { bottle(p, dull(c), b + o, at[3], zm + 0.03, 0.036, hh); p.crock(b + o, at[3], zm + 0.03, 0.036, hh, 'sheet') }
  { const P: Vec3[] = [], c = cloth(0x84c8bc), n = 8, m = 9; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const s = j / m; P.push([b + 0.12 + (i / n) * 0.19 + 0.012 * Math.sin(j), at[2] + 0.31 - Math.max(0, s - 0.15) * 0.52, z1 + 0.006 + 0.014 * Math.sin(i * 1.7 + j * 0.3) - 0.1 * (1 - smooth(0, 0.18, s))]) } p.rnd(); g.sheet(n + 1, m + 1, P.slice().reverse(), () => c); p.body(b + 0.12, b + 0.31, at[2], at[2] + 0.28, z1 - 0.03, z1 + 0.02, 'cloth', 0.8) }
  for (const [y, z, r] of [[0.075, 0.05, 0.075], [0.07, -0.08, 0.07], [0.19, -0.01, 0.07]]) g.tube(cloth(0xf0ece4), [b + 0.36, at[2] + y, zm + z], [b + 0.7, at[2] + y, zm + z], r, r, 20); p.body(b + 0.36, b + 0.7, at[2], at[2] + 0.25, zm - 0.13, zm + 0.1, 'cloth', 0.8); g.soft(cloth(0xa88c5c), b, at[2], zm - 0.1, b + 0.1, at[2] + 0.24, zm + 0.1, 0.03)
  for (let i = 0; i < 9; i++) g.box(p.vary(i % 3 ? pale : dull(0xe0d0b0), 0.75, 1.05), b + 0.26 + p.span(0, 0.03), at[1] + i * 0.026, zm - 0.13, b + 0.66 + p.span(-0.02, 0.03), at[1] + i * 0.026 + 0.022, zm + 0.13); p.body(b + 0.27, b + 0.68, at[1], at[1] + 0.23, zm - 0.13, zm + 0.13, 'wood', 0.7); box(b, 0.2, at[1], 0.16, carton)
  box(b + 0.02, 0.3, at[0], 0.13, wood(0xb07c50)); g.soft(black, b + 0.38, at[0], zm - 0.12, b + 0.68, at[0] + 0.17, zm + 0.12, 0.05)
  { // compressor in front of them
    const x = -8.05, z = 2.55, y = Y + 0.17, hull = metal(0x1a1a1c), L = 0.24; p.body(x - L, x + L, Y + 0.05, y + 0.14, z - 0.11, z + 0.11, 'steel', 0.2); p.body(x - 0.18, x + 0.1, y + 0.14, y + 0.38, z - 0.09, z + 0.09, 'steel', 0.25)
    g.tube(hull, [x - L, y, z], [x + L, y, z], 0.125, 0.125, 28, false); for (const s of [-1, 1]) g.tube(hull, [x + s * L, y, z], [x + s * (L + 0.05), y, z], 0.125, 0.07, 28)
    for (const s of [-1, 1]) { g.tube(rubber(0x38383a), [x - L + 0.02, Y + 0.07, z + s * 0.13], [x - L + 0.02, Y + 0.07, z + s * 0.165], 0.07, 0.07, 20); g.box(black, x + L - 0.05, Y, z + s * 0.08 - 0.015, x + L - 0.02, y - 0.08, z + s * 0.08 + 0.015) }
    g.soft(hull, x - 0.2, y + 0.13, z - 0.085, x + 0.02, y + 0.3, z + 0.085, 0.04); for (let i = 0; i < 6; i++) g.box(iron, x + 0.03, y + 0.15 + i * 0.03, z - 0.06, x + 0.13, y + 0.162 + i * 0.03, z + 0.06); g.box(iron, x + 0.05, y + 0.13, z - 0.04, x + 0.11, y + 0.36, z + 0.04); g.tube(metal(0xc89c50), [x + 0.1, y + 0.28, z + 0.05], [x + 0.17, y + 0.12, z + 0.05], 0.007, 0.007, 7); for (const o of [0, 0.06]) g.tube(iron, [x + 0.16 + o, y + 0.19, z + 0.03], [x + 0.16 + o, y + 0.19, z + 0.05], 0.024, 0.024, 16); g.pipe(hull, [[x - L - 0.02, y + 0.08, z], [x - L - 0.03, y + 0.42, z], [x + 0.06, y + 0.44, z]], 0.012, 8); g.tube(metal(0xc42020), [x + 0.19, y + 0.13, z], [x + 0.19, y + 0.17, z], 0.02, 0.018, 12)
    g.at(x, y, z + 0.1265, 0, () => { write(g, dull(0xf0f0ec), 'PRO TOOL', 0.0, 0.0, 0, 0.045, 0.009, 0.8) })
  }
  { // open box, clear bins, the lamp behind them
    const x0 = -9.3, x1 = -8.92, z2 = 2.38, z3 = 2.6, hh = 0.24; for (const [u, c, v, d] of [[x0, z2, x1, z2 + 0.006], [x0, z3 - 0.006, x1, z3], [x0, z2, x0 + 0.006, z3], [x1 - 0.006, z2, x1, z3]]) g.box(carton, u, Y, c, v, Y + hh, d); g.at(0, Y + hh, z3, 0, () => g.box(shade(carton, 1.06), x0, -0.006, 0, x1, 0, 0.14), 1, 0, 0.5); g.soft(black, x0 + 0.05, Y + 0.01, z2 + 0.03, x1 - 0.05, Y + 0.17, z3 - 0.03, 0.04); p.body(x0, x1, Y, Y + hh, z2, z3, 'cloth', 1)
  }
  g.box(rubber(0x2c2c2e), -8.72, Y + 0.001, 2.78, -8.16, Y + 0.014, 3.12); for (let i = 0; i < 14; i++) g.box(rubber(0x48484a), -8.7, Y + 0.014, 2.795 + i * 0.023, -8.18, Y + 0.019, 2.803 + i * 0.023, F.PY | F.PZ | F.NZ)
}

// ---------------------------------------------------------------------------------------------------------------
// Between the car and the right wall

function right(p: Plot) {
  const g = p.g
  { // low shelf with two grey cases
    const x0 = -7.68, x1 = E - 0.02, z0 = B + 0.03, z1 = 2.36; for (const y of [0.12, 0.62]) { g.box(iron, x0, Y + y - 0.02, z0, x1, Y + y, z1); p.body(x0 + 0.02, x1 - 0.02, Y + y - 0.02, Y + y, z0, z1, 'sheet', 1) } for (const x of [x0, x1 - 0.02]) { for (const z of [z0, z1 - 0.02]) g.box(iron, x, Y, z, x + 0.02, Y + 0.64, z + 0.02, F.SIDES); p.body(x, x + 0.02, Y, Y + 0.62, z0, z1, 'sheet', 0.3) }
    for (const [y, c] of [[0.12, 0x24282e], [0.62, 0x4c5254]]) { p.body(x0 + 0.03, x1 - 0.03, Y + y, Y + y + 0.32, z0 + 0.03, z1 - 0.02, 'cloth', 1); g.soft(dull(c), x0 + 0.03, Y + y, z0 + 0.03, x1 - 0.03, Y + y + 0.32, z1 - 0.02, 0.04); g.box(black, x0 + 0.13, Y + y + 0.15, z1 - 0.02, x1 - 0.13, Y + y + 0.17, z1) }
  }
  { // folded mower on the wall
    const c = dull(0x2c2e30), z = 2.74; p.body(E - 0.22, E - 0.01, 1.1, 1.78, z - 0.26, z + 0.26, 'sheet', 0.8); g.soft(c, E - 0.2, 1.08, z - 0.27, E - 0.01, 1.42, z + 0.27, 0.06); g.soft(shade(c, 1.3), E - 0.23, 1.4, z - 0.2, E - 0.03, 1.8, z + 0.2, 0.05); g.box(dull(0xd0c020), E - 0.206, 1.36, z - 0.12, E - 0.2, 1.4, z + 0.02, F.NX); for (const s of [-1, 1]) { g.tube(rubber(0x404044), [E - 0.16, 1.14, z + s * 0.27], [E - 0.16, 1.14, z + s * 0.32], 0.09, 0.09, 20); g.pipe(iron, [[E - 0.05, 1.3, z + s * 0.24], [E - 0.14, 1.66, z + s * 0.25], [E - 0.05, 1.84, z + s * 0.2]], 0.011, 8) }
  }
  { // tyre that leans on the wall, a clear bag over it, the yellow sack
    const R = 0.31, z = 2.7, n = 40; p.body(E - 0.3, E - 0.1, Y, Y + 0.6, z - 0.28, z + 0.28, 'cloth', 1)
    g.at(E - 0.24, Y + R * 0.985, z, 0, () => { const prof: P2[] = [[-0.09, 0.185], [-0.1, 0.25], [-0.085, 0.295], [-0.05, 0.31], [0.05, 0.31], [0.085, 0.295], [0.1, 0.25], [0.09, 0.185], [-0.09, 0.185]], P: Vec3[] = []; for (const [x, r] of prof) for (let i = 0; i <= n; i++) { const a = (i / n) * 6.2832; P.push([x, Math.sin(a) * r, Math.cos(a) * r]) } p.rnd(); g.sheet(n + 1, prof.length, P, () => rubber(0x58585a)); for (let i = 0; i < 44; i++) { const a = (i / 44) * 6.2832; g.at(0, Math.sin(a) * 0.3095, Math.cos(a) * 0.3095, 0, () => g.box(rubber(0x48484a), -0.06, -0.004, -0.004, 0.06, 0.004, 0.004), 1, 0, -a) } }, 1, -0.16)
    const blue = (i: number, j: number) => (i * 5 + j * 3) % 7 < 2 ? dull(0xe8ecf0) : (i + j * 2) % 5 === 0 ? dull(0xb04858) : dull(0x8cb0cc); lump(p, blue, E - 0.24, Y + 0.6, 3.0, 0.2, 0.44, 0.24, 31, 0.2)
    const yellow = (i: number, j: number) => j < 11 && (i * 3 + j * 5) % 11 === 0 ? dull(0xf4f0d8) : dull(0xe8d018); lump(p, yellow, -7.72, Y, 2.97, 0.2, 0.66, 0.2, 47, 0.14, 0.14); for (const q of [-1, 1]) g.tube(dull(0xe8d018), [-7.72, Y + 0.64, 2.97], [-7.72 + q * 0.05, Y + 0.74, 2.97 + q * 0.02], 0.014, 0.02, 7)
  }
  { // roll of wire mesh with plastic on top
    const x = E - 0.15, z = 3.4, r = 0.132, h = 0.98, w = metal(0x9ca0a0); p.crock(x, Y, z, r, h, 'sheet'); for (const q of [r, r * 0.8]) for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.2832; g.tube(w, [x + Math.cos(a) * q, Y, z + Math.sin(a) * q], [x + Math.cos(a) * q, Y + h, z + Math.sin(a) * q], 0.0016, 0.0016, 4, false) } for (let k = 0; k <= 32; k++) { const y = Y + (k * h) / 32; for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.2832, b = ((i + 1) / 18) * 6.2832; g.tube(w, [x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(b) * r, y, z + Math.sin(b) * r], 0.0019, 0.0019, 4, false) } }
    lump(p, film, x, Y + h, z, 0.13, 0.16, 0.16, 53, 0.3)
  }
  { // white frame of tubes, a folding bed with its wooden panel, window frames
    const tube = (foot: number, z0: number, z1: number, h: number) => leaning(p, 1, foot, z0, foot / h * 0.85, () => { const w = z1 - z0, q = 0.05; g.pipe(white, [[0, 0.02, 0], [0, h - q, 0], [0, h, q], [0, h, w - q], [0, h - q, w], [0, 0.02, w]], 0.013, 9); g.tube(white, [0, h * 0.3, 0], [0, h * 0.3, w], 0.01, 0.01, 8) }); tube(0.16, 3.72, 4.2, 1.02); p.body(E - 0.12, E - 0.08, Y, Y + 1, 3.72, 4.2, 'sheet', 0.15)
    for (const [o, c] of [[0, 0x28282a], [0.05, 0x404044]]) g.box(dull(c), E - 0.05 - o * 0.4, Y, 4.3 + o, E - 0.03 - o * 0.4, Y + 1.3 - o, 4.36 + o); g.box(wood(0xb88858), E - 0.06, Y, 4.5, E - 0.035, Y + 1.25, 4.64)
    leaning(p, 1, 0.19, 5.02, 0.13, () => { g.box(wood(0xe0a868), 0.03, 0.55, 0.06, 0.05, 1.12, 0.92); g.pipe(iron, [[0, 0, 0], [0, 1.0, 0], [0, 1.0, 0.98], [0, 0, 0.98]], 0.014, 9); g.tube(iron, [0, 0.5, 0], [0, 0.5, 0.98], 0.014, 0.014, 9); for (const z of [0.18, 0.8]) g.tube(iron, [0, 0.5, z], [-0.02, 0.05, z + 0.1], 0.011, 0.011, 8); for (let i = 0; i < 9; i++) g.tube(iron, [0.0, 0.05, 0.1 + i * 0.1], [0, 0.48, 0.1 + i * 0.1], 0.003, 0.003, 5) }); p.body(E - 0.15, E - 0.09, Y, Y + 1.1, 5.02, 6, 'sheet', 0.4)
    g.box(white, E - 0.06, Y, 5.3, E - 0.02, Y + 1.35, 5.36); g.box(white, E - 0.06, Y, 6.14, E - 0.02, Y + 1.35, 6.2); g.box(white, E - 0.06, Y + 1.29, 5.36, E - 0.02, Y + 1.35, 6.14); g.quad(paint(MAT.METAL, 0xc4d0d4), E - 0.04, Y, 5.36, E - 0.04, Y, 6.14, E - 0.04, Y + 1.29, 6.14, E - 0.04, Y + 1.29, 5.36); p.body(E - 0.06, E - 0.02, Y, Y + 1.35, 5.3, 6.2, 'sheet', 0.5)
  }
  // sockets and the cables that run along the post
  for (const z of [3.95, 5.1]) g.box(white, E - 0.012, 1.3, z, E, 1.38, z + 0.08); g.pipe(black, [[E - 0.17, 1.86, 4.84], [E - 0.18, 1.5, 4.88], [E - 0.17, 1.28, 4.82], [E - 0.17, 0.6, 4.8]], 0.006, 6)
}

/** The shelf on brackets under the beams, as deep as the front of the car. */
function above(p: Plot) {
  const g = p.g, x0 = -7.86, x1 = E - 0.01, z0 = 3.14, z1 = 5.1, y = 1.72, m = (x0 + x1) / 2
  p.rnd(); g.box(metal(0xa0a098), x0, y - 0.025, z0, x1, y, z1); for (let i = 0; i < 2; i++) p.body(x0, x1, y - 0.025, y, mix(z0, z1, i / 2), mix(z0, z1, (i + 1) / 2), 'wood', 1)
  for (const z of [3.3, 4.66]) { g.box(white, x0 + 0.02, y - 0.05, z, x1, y - 0.025, z + 0.03); p.beam(white, [x0 + 0.1, y - 0.05, z + 0.015], [x1, y - 0.42, z + 0.015], 0.02, 0.02) }
  // below it, along the wall: rods, green and silver
  for (const [i, c] of [0xc0c4c4, 0x88d020, 0xd8dcdc, 0xb4b8b8].entries()) g.tube(metal(c), [E - 0.2 - i * 0.03, 1.5 + (i % 2) * 0.03, 3.5], [E - 0.2 - i * 0.03, 1.5 + (i % 2) * 0.03, 5.0], 0.013, 0.013, 8); p.body(E - 0.3, E - 0.18, 1.49, 1.54, 3.5, 5, 'sheet', 0.3)
  // black case with a blanket, a crate of bottles, blue boxes, a grey tray
  { const a = 4.14, b = 4.64; p.body(x0 + 0.03, x0 + 0.4, y, y + 0.19, a, b, 'cloth', 1); g.soft(dull(0x202024), x0 + 0.03, y, a, x0 + 0.42, y + 0.19, b, 0.03); g.box(iron, x0 + 0.026, y + 0.09, a + 0.1, x0 + 0.031, y + 0.12, a + 0.14, F.NX); lump(p, cloth(0xe0d4c0), x0 + 0.22, y + 0.18, (a + b) / 2, 0.2, 0.15, 0.24, 61, 0.26) }
  { const a = 3.24, b = 3.72, c = dull(0xd4d4cc); for (const [u, v, w, q] of [[x0 + 0.04, a, x0 + 0.05, b], [x0 + 0.42, a, x0 + 0.43, b], [x0 + 0.05, a, x0 + 0.42, a + 0.01], [x0 + 0.05, b - 0.01, x0 + 0.42, b]]) g.box(c, u, y, v, w, y + 0.11, q); p.body(x0 + 0.04, x0 + 0.43, y, y + 0.11, a, b, 'sheet', 1); const green = paint(MAT.GLAZE, 0x1c9058); for (let i = 0; i < 6; i++) { const z = a + 0.07 + i * 0.066; g.tube(green, [x0 + 0.07, y + 0.13 + (i % 2) * 0.05, z], [x0 + 0.27, y + 0.14 + (i % 2) * 0.05, z + 0.02], 0.034, 0.034, 14); g.tube(green, [x0 + 0.27, y + 0.14 + (i % 2) * 0.05, z + 0.02], [x0 + 0.36, y + 0.145 + (i % 2) * 0.05, z + 0.028], 0.03, 0.012, 12) } lump(p, film, x0 + 0.24, y + 0.16, 3.6, 0.13, 0.14, 0.12, 67, 0.3) }
  for (const [i, c] of [0x1c1c20, 0x28a0a8, 0x5878c8].entries()) g.box(dull(c), x0 + 0.04, y + i * 0.045, 4.72 + i * 0.01, x0 + 0.4, y + 0.043 + i * 0.045, 5.04 - i * 0.01); p.body(x0 + 0.04, x0 + 0.4, y, y + 0.13, 4.72, 5.04, 'cloth', 1)
  for (const [i, z] of [3.86, 3.94, 4.02].entries()) { bottle(p, paint(MAT.GLAZE, i === 1 ? 0xe8e8e0 : 0x1c9058), m - 0.1, y, z, 0.033, 0.2, dull(0x208050)); p.crock(m - 0.1, y, z, 0.033, 0.2) }
  // on the beam of the left wall: a blue sheet and a yellow pipe
  lump(p, cloth(0x2878b8), W + 0.24, 2.07, 5.3, 0.1, 0.13, 0.34, 71, 0.28); g.tube(dull(0xe0c820), [W + 0.2, 2.1, 5.72], [W + 0.19, 2.1, 6.24], 0.026, 0.026, 12)
}
