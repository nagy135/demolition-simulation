import type { Vec3 } from '../../../contracts'
import { F, MAT, paint, shade, type Geo, type Paint } from '../../geo'
import { PARKING, garageRoof } from '../plan'

// The door of the garage: five panels that run up on rails, round a bend and on under the ceiling.

const { door: { x0: X0, x1: X1, h: H }, z1: BACK } = PARKING
const a = X0 - 0.05, b = X1 + 0.05, PANELS = 5, TALL = 2.2, T = 0.042
/** the rail: straight up behind the wall, round a bend, and almost level towards the wall of the pottery: y and z at every length of it */
const Z = BACK - 0.045, BEND = 3.06, R = 0.29, TURN = 1.5, ROUND = BEND + R * TURN, RAISED = H + 0.05
const rail = (s: number): [number, number] => {
  const a = Math.min(TURN, Math.max(0, s - BEND) / R), on = Math.max(0, s - ROUND)
  return [Math.min(s, BEND) + R * Math.sin(a) + on * Math.cos(TURN), Z - R * (1 - Math.cos(a)) - on * Math.sin(TURN)]
}

const brown = paint(MAT.PLASTER, 0x7c6452), white = paint(MAT.METAL, 0xf0f0ec), zinc = paint(MAT.METAL, 0xa4a8a8), dark = paint(MAT.RUBBER, 0x303032)

/** `up`: 0 shut, 1 open. It has the same vertices in the same order anywhere on its way, so that one can take the place of the other. */
export function sectional(g: Geo, up: number) {
  const from = PARKING.y + 0.005 + (RAISED - PARKING.y - 0.005) * up
  for (let i = 0; i < PANELS; i++) {
    const [y0, z0] = rail(from + (i * TALL) / PANELS), [y1, z1] = rail(from + ((i + 1) * TALL) / PANELS), l = Math.hypot(y1 - y0, z1 - z0), v: [number, number] = [(y1 - y0) / l, (z1 - z0) / l]
    // u across the door, s up the panel, d through it, 0 on its inner side
    const at = (u: number, s: number, d: number): Vec3 => [u, y0 + v[0] * s - v[1] * d, z0 + v[1] * s + v[0] * d]
    const block = (p: Paint, u0: number, u1: number, s0: number, s1: number, d0: number, d1: number, outer = p) => {
      const q = (c: Paint, ...ps: [number, number, number][]) => g.poly(c, ps.map(k => at(...k)))
      q(outer, [u0, s0, d1], [u1, s0, d1], [u1, s1, d1], [u0, s1, d1]); q(p, [u1, s0, d0], [u0, s0, d0], [u0, s1, d0], [u1, s1, d0])
      q(p, [u1, s0, d1], [u1, s0, d0], [u1, s1, d0], [u1, s1, d1]); q(p, [u0, s0, d0], [u0, s0, d1], [u0, s1, d1], [u0, s1, d0])
      q(p, [u0, s1, d1], [u1, s1, d1], [u1, s1, d0], [u0, s1, d0]); q(p, [u0, s0, d0], [u1, s0, d0], [u1, s0, d1], [u0, s0, d1])
    }
    g.rnd = 40 + i * 31
    block(white, a, b, 0, l, 0, T, shade(brown, 0.97 + 0.012 * i))
    block(shade(brown, 0.35), a, b, 0, 0.014, T, T + 0.005); block(shade(white, 0.6), a, b, 0, 0.005, -0.003, 0) // the joint
    for (const s of [0.1, 0.17, 0.24, 0.31, 0.38]) block(shade(white, 0.93), a + 0.01, b - 0.01, s - 0.003, s + 0.003, -0.003, 0)
    block(shade(brown, 0.9), a, b, l / 2 - 0.006, l / 2 + 0.006, T, T + 0.004)
    for (const u of [a + 0.04, (a + b) / 2, b - 0.04]) { block(zinc, u - 0.03, u + 0.03, i ? 0 : 0.02, 0.05, -0.014, 0); block(zinc, u - 0.03, u + 0.03, l - 0.05, l, -0.014, 0) }
    if (!i) { block(dark, a, b, -0.014, 0.003, 0.004, T - 0.004); block(dark, (a + b) / 2 - 0.05, (a + b) / 2 + 0.05, 0.16, 0.19, T, T + 0.03) }
  }
}

/** What stays where it is: the rails at both sides with their brackets, the spring shaft above the opening. */
export function rails(g: Geo) {
  for (const x of [a - 0.055, b + 0.055]) {
    const way = Array.from({ length: 9 }, (_, i) => rail(i < 8 ? BEND + ((ROUND - BEND) * i) / 7 : RAISED + TALL + 0.03)), side = x < a ? -1 : 1
    g.box(zinc, x - 0.03, PARKING.y, Z - 0.035, x + 0.03, BEND, Z - 0.03); g.box(zinc, x + side * 0.026 - 0.003, PARKING.y, Z - 0.03, x + side * 0.026 + 0.003, BEND, Z + 0.027)
    for (const d of [-0.03, 0.03]) g.pipe(zinc, way.map(([y, z], i): Vec3 => { const t = (TURN * Math.min(i, 7)) / 7; return [x, y + Math.sin(t) * d, z + Math.cos(t) * d] }), 0.013, 6)
    const [y, z] = rail(RAISED + TALL - 0.1), [u, w] = rail(ROUND + 0.1); for (const [q, r] of [[y, z], [u, w]]) g.box(zinc, x - 0.012, q, r - 0.02, x + 0.012, garageRoof(x) - 0.012, r + 0.02, F.SIDES) // hung from the ceiling
    for (const y of [0.3, 1.2, 2.1]) g.box(zinc, x - 0.05, y, Z + 0.027, x + 0.05, y + 0.05, BACK, F.ALL & ~F.PZ)
  }
}
/** Boxes around the open door, for what falls with it: y from, to, z from, to. */
export const leaves = (): [number, number, number, number][] => { const at = [BEND, ROUND, (ROUND + RAISED + TALL) / 2, RAISED + TALL].map(rail); return [[RAISED, BEND, Z, BACK - 0.001], ...[0, 1, 2].map((i): [number, number, number, number] => [at[i][0], at[i + 1][0] + 0.03, at[i + 1][1], at[i][1]])] }
export const LEAF = { x0: a, x1: b }
