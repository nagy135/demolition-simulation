import { X, Y, Z, type Mason, type Rect } from '../../../build/mason'
import { type Vec3 } from '../../../contracts'
import { F, MAT, paint } from '../../geo'
import { ATTIC, Flat, HEIGHT, flooring, LEVEL, stair, chalk, glow, half, ivory, oak, plain, steel, stoneware, walnut, wenge, wood } from './kit'
import { ANNEX, CORE, SHAFT } from '../plan'
import { BAY, DECK } from '../upstairs/plan'
import { entrance } from './entrance'
import { kitchen, bathroom } from './kitchen'
import { bedroom, lounge } from './living'

const white: Vec3 = [0.99, 0.975, 0.945],
  mint: Vec3 = [0.76, 0.88, 0.84],
  sage: Vec3 = [0.72, 0.82, 0.54],
  sand: Vec3 = [0.98, 0.9, 0.79],
  grey: Vec3 = [0.9, 0.895, 0.885]
// x or z along the length of the wall, then the limits of each opening in the same coordinates, and how far up it reaches.
type Wall = [axis: 'x' | 'z', at: number, start: number, end: number, holes: Rect[], front?: Vec3, back?: Vec3, low?: number, high?: number]
/** Front of the chimney behind the fireplace. It stands nearer to the kitchen than the wall of the bedroom, where the washing machine needs its place. */
export const HEARTH = SHAFT[3]
/** The beam over the opening between dining room and lounge carries what the wall below it carries on the ground floor: x of its
 *  end at the chimney, z of its back and front, height of its underside. */
export const BEAM = { x: SHAFT[2], z0: HEARTH - 0.5, z1: HEARTH + 0.06, low: 2.54 }
/** The wall below its other end, between lounge and utility room. */
export const CROSS = CORE.z1 - 0.065
const EDGE = -4.308 // where the boards of the lounge meet the tiles
/** Under the upper end of the stairs the kitchen reaches this far, below a ceiling of its own. */
export const niche = { x: -0.95, high: 2.44 }
/** Across x: the wall with the door between kitchen and bath. */
export const PASS = -2.63
const door = (a: number, b: number): Rect => [a, 0, b, 2.14]
const walls: Wall[] = [
  ['x', -4, -4.95, -0.96, [door(-3.92, -3)], mint, sand],
  ['z', -0.78, -3.94, -0.35, [door(-1.91, -0.96)], mint, sand],
  ['x', CROSS, 2.34, 4.95, [[2.34, BEAM.low, 4.95, 9]]],
  ['z', -0.78, HEARTH - 0.06, -4, []],
  // between kitchen and bath the wall steps back around the door. What juts out beside it holds the washing machine in a recess
  ['z', -3.1, -8.65, -6.21, [], sand, white],
  ['x', -6.27, -3.04, PASS - 0.06, [], sand, white],
  ['z', PASS, -6.33, -5.1, [door(-6.13, -5.31)], sand, white],
  ['x', -5.16, -3.16, PASS - 0.06, [], white, grey],
  ['z', -3.1, -5.1, -4.06, [[-4.69, 0, -4.09, 2.5]], grey, white],
  ['x', -7.55, niche.x - 0.06, 1.96, [], sage],
  ['x', -7.55, -1.62, niche.x - 0.06, [], sage, white, niche.high],
  ['z', -1.56, -8.65, -7.61, [], white, white, niche.high],
  ['z', niche.x, -8.65, -7.61, [], white, white, 0, niche.high - 0.02],
  ['z', 2.99, -8.65, CROSS - 0.06, [door(-6.3, -5.39), [-7.04, 0.06, -6.47, 2.62], [BEAM.z0, BEAM.low, BEAM.z1, 9]]],
  ['x', -7.46, 3.05, 4.95, []],
]
function partitions(f: Flat) {
  for (const [axis, at, a, b, holes, front = white, back = white, low = 0, high = HEIGHT] of walls) {
    const across = axis === 'x'
    const lo = across ? a : at,
      z = across ? at : a
    const skin = (tint: Vec3) => ({ mat: MAT.WALL, tint })
    const startId = f.b?.pieces.length ?? 0
    f.b?.cast({
      at: [lo, LEVEL + low, z],
      u: across ? X : Z,
      v: Y,
      size: [b - a, high - low, 0.12],
      stuff: 'partition',
      grain: () => 0.47,
      detail: 0.2,
      front: skin(front),
      back: skin(back),
      edge: skin(white),
      holes: holes.map(([x, y, r, t]) => [x - a, y, r - a, t]),
    })
    f.rememberWalls(startId)
    if (low) continue
    let start = a
    const segment = (end: number) => {
      if (end <= start) return
      if (across) f.block(start, at - 0.06, end, at + 0.06)
      else f.block(at - 0.06, start, at + 0.06, end)
      const mid = (start + end) / 2
      f.trim(across ? mid : at, 0.05, across ? at : mid, g => {
        if (across) g.box(wenge, start - 0.001, 0, at - 0.074, end + 0.001, 0.07, at + 0.074)
        else g.box(wenge, at - 0.074, 0, start - 0.001, at + 0.074, 0.07, end + 0.001)
      })
    }
    for (const [l, y, r] of holes) {
      if (y > 0) continue
      segment(l)
      start = r
    }
    segment(b)
  }
  // Switch plates at hand height, inside the door casings.
  for (const [x, z, yaw, y = 1.036] of [
    [-2.835, -3.93, 0],
    [-0.5, SHAFT[1] - 0.27, half, 1.24],
    [-3.035, -6.461, half],
    [2.922, -6.384, -half],
  ]) {
    f.trim(x, y, z, g =>
      g.at(x, y, z, yaw, () => {
        g.box(chalk, -0.047, -0.047, 0, 0.047, 0.047, 0.014)
        g.box(ivory, -0.033, -0.032, 0.014, 0.033, 0.031, 0.023)
      })
    )
  }
  for (const [x, z, yaw, w] of [
    [-3.46, -4, 0, 0.92],
    [PASS, -5.72, half, 0.82],
    [-0.78, -1.435, half, 0.95],
    [2.99, -5.845, half, 0.91],
    [2.43, -8.95, 0, 0.94],
  ]) {
    f.trim(x, 1, z, g =>
      g.at(x, 0, z, yaw, () => {
        const d = z < -8 ? 0.06 : 0.08
        for (const u of [-w / 2, w / 2]) g.box(wenge, u - 0.036, 0, -d, u + 0.036, 2.16, d)
        g.box(wenge, -w / 2 - 0.037, 2.065, -d - 0.001, w / 2 + 0.037, 2.162, d + 0.001)
        if (z > -8) g.box(steel, -w / 2, 0, -0.02, w / 2, 0.004, 0.02)
      })
    )
  }
}

function finishes(f: Flat) {
  if (!f.b) return
  // Pale ash in the bedroom, smoked oak in the lounge, tiles elsewhere.
  const area = (x0: number, x1: number, z0: number, z1: number, h: number, w: number, d: number, board: boolean, color: number) => ({
    ...{ x0, x1, z0, z1, h, w, d, board },
    color: board ? paint(MAT.GRAIN_X, color) : stoneware(color),
  })
  flooring(
    f,
    [
      area(-4.95, -0.84, -4, -0.35, -0.005, 1.24, 0.154, true, 0xd8cdbd),
      area(-0.84, 4.95, -4, -0.35, -0.005, 1.24, 0.154, true, 0x996c50),
      area(-0.84, 2.48, EDGE, -4, -0.005, 1.24, 0.154, true, 0x996c50),
      area(2.48, 4.95, CROSS, -4, -0.005, 1.24, 0.154, true, 0x996c50),
      area(-4.95, -3.1, -8.65, -4, -0.005, 0.33, 0.33, false, 0xf3ddbd),
      area(-3.1, PASS, -6.27, -5.16, -0.005, 0.33, 0.33, false, 0xf3ddbd),
      area(-3.1, 4.95, -8.65, -6.27, -0.005, 0.62, 0.62, false, 0xf0f0eb),
      area(PASS, 4.95, -6.27, -5.16, -0.005, 0.62, 0.62, false, 0xf0f0eb),
      area(-3.1, 2.48, -5.16, EDGE, -0.005, 0.62, 0.62, false, 0xf0f0eb),
      area(2.48, 4.95, -5.16, CROSS, -0.005, 0.62, 0.62, false, 0xf0f0eb),
      area(ANNEX + 0.25, 5.05, -11.05, -8.65, -0.005, 0.62, 0.62, false, 0xf0f0eb),
    ],
    (x, z) => Math.min(4.95 - Math.abs(x), -0.35 - z, z + 11.05)
  )
  for (const [x, z] of [
    [2.34, -8.14],
    [2.38, -5.58],
    [-1.42, -6.35],
    [-4.02, -5.06],
    [-4.02, -7.3],
    [4, -6],
    [2.55, -10.03],
    [-2.63, -2.28],
  ]) {
    f.trim(x, 2.8, z, g => {
      const y = HEIGHT - 0.015
      g.tube(steel, [x, y - 0.024, z], [x, y, z], 0.085, 0.087, 16)
      g.tube(glow, [x, y - 0.027, z], [x, y - 0.023, z], 0.064, 0.066, 16)
    })
  }
}

// The flight leads through an opening in the attic slab to the landing upstairs.
function steps(f: Flat) {
  const { foot, top, back, front, n } = stair,
    rise = (ATTIC - LEVEL) / n,
    run = (foot - top) / n
  for (let i = 0; i < n; i++) {
    const x = foot - i * run,
      y = (i + 1) * rise
    f.trim(x, y / 2, -8.13, g => {
      g.box(walnut, x - run, y - rise - 0.045, back, x, y - 0.038, front, F.ALL, 0.62)
      g.box(wood(0xa8724e), x - run, y - 0.038, back, x + 0.021, y, front)
      g.box(oak, x + 0.012, y - 0.02, back, x + 0.024, y + 0.0012, front)
    })
  }
  f.trim(0.4, 2, -8.6, g => {
    // A lining continues the face of the attic wall, which stands further in, down to the hall.
    g.box(chalk, niche.x + 0.06, 0, back + 0.29, foot - 0.001, ATTIC - LEVEL - 0.002, back + 0.302)
    g.box(chalk, top + 0.001, niche.high, back + 0.29, niche.x + 0.06, ATTIC - LEVEL - 0.002, back + 0.302)
    // The lower half of the flight has the box in the craft room above it.
    g.box(chalk, 0.86, 2.9, back + 0.3, foot, 2.93, front)
    g.box(chalk, 0.86, 2.93, back + 0.3, 0.88, ATTIC - LEVEL + DECK, front)
    g.box(chalk, BAY - 0.06, ATTIC - LEVEL + DECK, back + 0.3, 0.88, ATTIC - LEVEL + DECK + 0.03, front)
    for (const z of [back + 0.328, front - 0.024]) g.tube(wenge, [foot, 0.14, z], [top, 3.19, z], 0.065, 0.065, 6)
    g.tube(walnut, [foot, 0.95, back + 0.383], [top, 4, back + 0.383], 0.037)
    for (let i = 0; i < n; i += 4) g.tube(steel, [foot - i * run, 0.94 + rise * i, back], [foot - i * run, 0.94 + rise * i, back + 0.383], 0.013)
    g.box(chalk, foot - 0.14, 0, back, foot + 0.001, 2.8, back + 0.28)
  })
}

export function firstFloor(b?: Mason) {
  const f = new Flat(b)
  partitions(f)
  steps(f)
  entrance(f)
  kitchen(f)
  bathroom(f)
  bedroom(f)
  lounge(f)
  finishes(f)
  f.settle()
  return f.obstacles
}
