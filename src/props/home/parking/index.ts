import type { Vec3 } from '../../../contracts'
import { F, MAT, paint, shade } from '../../geo'
import { mix, type Plot } from '../kit'
import { GARAGE, PARKING, WORKSHOP, garageRoof } from '../plan'
import { LEAF, leaves, rails, sectional } from './door'
import { parked } from './fiat'
import { things } from './things'

export { sectional } from './door'
export { STANDING } from './things'

// The garage at the bottom of the long building, after a walk through it on film: a bay as high as the roof behind the
// door, and under the studio of the pottery a low room between posts and beams, with the car and all that has gathered around it.

const { x0: W, x1: E, z1: N, pit, up: UP, rail: RAIL } = WORKSHOP, { y: Y, z0: B, z1: FRONT, beam: BEAM, door } = PARKING
const top = (x: number) => garageRoof(x) - 0.012
const plain = paint(MAT.RENDER, 0xfaf8f4)
/** The frame: thickness of the posts, where they begin along z, top of the posts and of the beams on them, the beams across */
export const POST = { t: 0.16, z: [2.3, 4.72, 6.28], y: 1.9 }, ACROSS = [2.1, 3, 3.9, 4.8, 5.7], DECK = UP - 0.05
/** the wall of the studio towards the bay, on a beam of white steel */
export const END = { z: N + 0.12, y: 2.42 }

export function parking(p: Plot) {
  room(p)
  const g = p.of('loose'), was = g.fine
  g.fine = p.fine === 1
  p.into(g, () => { frame(p); things(p); parked(p, -8.375, Y, 3.2 + 3.57 / 2) })
  rails(g)
  g.fine = was
  // what is to be blown up stands open already
  if (p.apart) { sectional(g, 1); for (const [y0, y1, z0, z1] of leaves()) p.body(LEAF.x0, LEAF.x1, y0, y1, z0, z1, 'sheet', 0.25) }
}

function room(p: Plot) {
  const g = p.g, shell = p.of('shell'), loose = p.of('loose'), vinyl = paint(MAT.PEBBLE, 0xb89c84), high = (x: number) => top(x) + 0.004
  g.rnd = 60
  // washed gravel in resin, out to the drive
  const cover = (x0: number, x1: number, z0: number, z1: number) => g.quad(vinyl, x0, Y, z1, x1, Y, z1, x1, Y, z0, x0, Y, z0)
  if (p.apart) cover(GARAGE.x0, GARAGE.x1, B, GARAGE.z1 + 0.01); else { cover(W, E, B, FRONT); cover(door.x0, door.x1, FRONT, GARAGE.z1 + 0.01) }
  shell.quad(plain, W, Y, N, W, Y, B, W, UP, B, W, UP, N, 0.75); shell.quad(plain, W, Y, FRONT, W, Y, N, W, high(W), N, W, high(W), FRONT, 0.8)
  shell.quad(plain, E, Y, B, E, Y, N, E, UP, N, E, UP, B, 0.75); shell.quad(plain, E, Y, N, E, Y, FRONT, E, high(E), FRONT, E, high(E), N, 0.8)
  const wall = (x0: number, x1: number, z: number, y0: number, y1: (x: number) => number, to: number) => { const q: Vec3[] = [[x0, y0, z], [x1, y0, z], [x1, y1(x1), z], [x0, y1(x0), z]]; shell.poly(plain, to > 0 ? q : q.reverse()) }
  wall(W, door.x0, FRONT, Y, () => door.h, -1); wall(door.x1, E, FRONT, Y, () => door.h, -1); wall(W, E, FRONT, door.h, high, -1)
  wall(W, E, END.z, END.y, high, 1)
  { const lid = plain, n = 3; for (let i = 0; i < n; i++) { const a = mix(W, E, i / n), b = mix(W, E, (i + 1) / n); shell.quad(lid, a, top(a), END.z, b, top(b), END.z, b, top(b), FRONT, a, top(a), FRONT) } }
  // the back: bare below, where the kitchen of the pottery lies behind it, white boards above
  const bare = paint(MAT.CONCRETE, 0x8a6e5c), slat = paint(MAT.WALL, 0xf2f4f4), low = 1.16
  g.quad(bare, W, Y, B, E, Y, B, E, pit, B, W, pit, B, 0.5); loose.quad(bare, W, pit, B, E, pit, B, E, low, B, W, low, B)
  for (let y = low, i = 0; y < DECK - 0.01; y += 0.135, i++) { const e = Math.min(DECK, y + 0.135); loose.rnd = 40 + i * 9; loose.quad(slat, W, y, B + 0.014, E, y, B + 0.014, E, e - 0.008, B + 0.012, W, e - 0.008, B + 0.012, 0.95); loose.quad(shade(slat, 0.6), W, e - 0.008, B + 0.012, E, e - 0.008, B + 0.012, E, e, B + 0.006, W, e, B + 0.006) }
  p.body(W, E, pit, DECK, RAIL, B, 'timber', 0.5)
}

/** Posts along both walls, beams on them, beams across, and the boards that carry the floor of the studio. */
function frame(p: Plot) {
  const g = p.g, honey = paint(MAT.WOOD, 0xd4ae82), brown = paint(MAT.WOOD, 0x7c6858), { t, z: Z, y } = POST
  for (const s of [0, 1]) {
    const a = s ? E - t : W, b = a + t, m = (a + b) / 2
    for (const [i, z] of Z.entries()) {
      g.box(p.vary(i === 1 || (!s && i === 2) || s ? honey : brown, 0.88, 1), a, Y, z, b, y, z + t, F.SIDES, 0.7); p.body(a, b, Y, y, z, z + t, 'timber', 1)
      for (const d of [-1, 1]) { // braces
        const e = (d > 0 ? z + t : z) + d * 0.01, c = e + d * 0.5; if (c < B || c > N + 0.1) continue
        p.beam(i === 1 && s ? honey : brown, [m, y - 0.56, e], [m, y - 0.02, c], 0.09, 0.13)
      }
    }
    g.box(p.vary(honey, 0.8, 0.9), a, y, B, b, BEAM, N + 0.3); p.body(a, b, y, BEAM, B, N + 0.3, 'timber', 1)
  }
  for (const z of ACROSS) { g.box(p.vary(brown, 0.85, 1.1), W, BEAM, z - 0.06, E, DECK, z + 0.06, F.PZ | F.NZ | F.NY, 0.9); p.body(W, E, BEAM, DECK, z - 0.06, z + 0.06, 'timber', 1) }
  // boards, some of them painted green once
  const n = 21, w = (E - W) / n, board = paint(MAT.WOOD, 0xd4a47c), green = paint(MAT.WOOD, 0x6c9870)
  for (let i = 0; i < n; i++) for (let z = B - ((i * 0.83) % 2.1); z < N; z += 2.1) { const a = Math.max(B, z), b = Math.min(N, z + 2.1); if (b - a < 0.02) continue; const c = p.vary((i * 7 + Math.round(z * 3)) % 9 === 0 ? green : board, 0.72, 1.08); g.quad(c, W + i * w + 0.002, DECK, a + 0.002, W + (i + 1) * w - 0.002, DECK, a + 0.002, W + (i + 1) * w - 0.002, DECK, b - 0.002, W + i * w + 0.002, DECK, b - 0.002, 0.9); g.quad(shade(c, 0.3), W + i * w, DECK + 0.003, a, W + (i + 1) * w, DECK + 0.003, a, W + (i + 1) * w, DECK + 0.003, b, W + i * w, DECK + 0.003, b, 0.5) }
  // the white beam in front of them, in two steps
  const steel = paint(MAT.METAL, 0xf0f0ec)
  p.rnd(); g.box(steel, W, BEAM, N + 0.002, E, END.y, END.z + 0.03, F.PZ | F.NY | F.PY); g.box(steel, W, BEAM, END.z + 0.03, E, BEAM + 0.17, END.z + 0.062, F.PZ | F.NY | F.PY); g.box(steel, W, END.y - 0.03, END.z + 0.03, E, END.y, END.z + 0.045, F.PZ | F.NY | F.PY)
  p.body(W, E, BEAM, END.y, N, END.z + 0.03, 'metal', 0.4)
  // strip lights across
  const tub = paint(MAT.METAL, 0xf0f0ec), tube = paint(MAT.GLOW, 0xfff0cc)
  for (const z of LIGHTS) { g.box(tub, -9.35, BEAM - 0.045, z - 0.055, -8.1, BEAM, z + 0.055); for (const d of [-0.025, 0.025]) g.tube(tube, [-9.32, BEAM - 0.056, z + d], [-8.13, BEAM - 0.056, z + d], 0.013, 0.013, 8) }
}
/** the beams they hang from */
export const LIGHTS = [3, 4.8]
