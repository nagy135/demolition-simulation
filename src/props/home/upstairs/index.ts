import { LIFTED, X, Y, Z, type Mason, type Rect } from '../../../build/mason'
import { norm } from '../../../math'
import { paint } from '../../geo'
import { ATTIC, flooring, stair, stoneware } from '../flat/kit'
import { SHAFT } from '../plan'
import { craft } from './craft'
import { bedroom, guest, hall } from './rooms'
import { store } from './store'
import { kitchen, study } from './studio'
import { BACK, BAY, BEND, CEILING, DECK, DOOR, FRONT, KNEE, LOW, NOOK, POSTS, REAR, SIDE, STORE, THICK, WING, headroom, slopes, storeDoor } from './plan'
import { CREAM, Flat, MAT, WHITE, doorway, glow, plain, spot, steel, wash, wood, type Vec3 } from './parts'

// The floor under the roof, as filmed: stairs along the rear wall up to a hall, a guest room behind it, a bedroom and a
// kitchen with a desk under the front slope, the craft room above the rear garden and a store in the wing.

const RED: Vec3 = [0.76, 0.13, 0.2]
const door = (a: number, b: number): Rect => [a, 0, b, 2.03]
type Wall = { axis: 'x' | 'z'; at: number; from: number; to: number; holes?: Rect[]; front?: Vec3; back?: Vec3; high?: number; low?: number; t?: number }

/** Where the partitions stand: x, or z, of their middle. */
const WEST = -2.2,
  EAST = -1.2,
  ROOM = 0.92,
  MIDDLE = -3.83
const walls: Wall[] = [
  // Hall and corridor. The posts of the roof stand between the sections of this wall.
  { axis: 'z', at: WEST, from: BACK, to: -7.01, front: WHITE, back: CREAM },
  { axis: 'z', at: WEST, from: -6.85, to: -2.21, holes: [door(-5.5, -4.7), door(-3.85, -3.05)], front: WHITE, back: CREAM },
  { axis: 'z', at: WEST, from: -2.05, to: KNEE + 0.1 },
  { axis: 'z', at: EAST, from: SHAFT[1] - 0.12, to: -2.74, holes: [door(-3.72, -2.92)] },
  { axis: 'x', at: SHAFT[1] - 0.06, from: EAST + 0.06, to: ROOM - 0.06 },
  { axis: 'x', at: -2.8, from: WEST + 0.06, to: EAST - 0.06 },
  // the craft room reaches over the lower half of the stairs as far as its window
  { axis: 'z', at: BAY, from: BACK, to: -7.61, front: CREAM, low: DECK },
  { axis: 'x', at: -7.55, from: BAY - 0.06, to: ROOM + 0.06, front: CREAM },
  { axis: 'z', at: ROOM, from: -7.49, to: -7.01, front: CREAM },
  { axis: 'z', at: ROOM, from: -6.85, to: THICK.z0, holes: [door(...DOOR)], front: CREAM },
  // the kitchen's rear wall around the chimney; right of it stands the thick wall, which belongs to the house itself
  { axis: 'x', at: MIDDLE, from: EAST + 0.06, to: ROOM - 0.06, back: WHITE },
  { axis: 'z', at: ROOM, from: THICK.z1, to: MIDDLE + 0.06 },
  // side of the recess with the desk
  { axis: 'z', at: NOOK, from: LOW, to: KNEE },
  // guest room and bedroom with its red wall
  { axis: 'x', at: -4.16, from: -SIDE, to: WEST - 0.06, front: RED },
  // parapet along the stairs, and the box above their lower half
  { axis: 'x', at: -7.55, from: stair.top, to: BAY - 0.06, high: 0.93 },
  { axis: 'x', at: -7.55, from: ROOM + 0.06, to: 2.08, high: 0.76 },
  { axis: 'z', at: 2.03, from: BACK, to: -7.61, high: 0.76, t: 0.1 },
]

function shell(f: Flat) {
  const b = f.b
  const skin = (tint: Vec3) => ({ mat: MAT.WALL, tint })
  for (const { axis, at, from, to, holes = [], front = WHITE, back = WHITE, high, low = 0, t = 0.12 } of walls) {
    const across = axis === 'x',
      top = high ?? (across ? Math.min(headroom(at - t / 2), headroom(at + t / 2)) : CEILING)
    const first = b?.pieces.length ?? 0
    // Across the house u runs along x and the front faces the street; along it u runs along z and the front faces left.
    b?.cast({
      at: across ? [from, ATTIC + low, at] : [at, ATTIC + low, from],
      u: across ? X : Z,
      v: Y,
      size: [to - from, top - low, t],
      stuff: 'partition',
      grain: () => 0.5,
      detail: 0.2,
      front: skin(front),
      back: skin(back),
      edge: skin(WHITE),
      holes: holes.map(([a, y, e, h]) => [a - from, y, e - from, h]),
      trim: across
        ? []
        : [
            [0, slopes.front(from) - low, FRONT, 1],
            [0, slopes.rear(from) - low, -REAR, 1],
          ],
    })
    f.rememberWalls(first)
    if (low) continue
    let start = from
    const run = (end: number) => {
      if (end - start < 0.005) return
      const a = start,
        mid = (a + end) / 2,
        d = t / 2 + 0.012
      if (across) f.block(a, at - t / 2, end, at + t / 2)
      else f.block(at - t / 2, a, at + t / 2, end)
      f.trim(across ? mid : at, 0.03, across ? at : mid, g => {
        if (across) g.box(wood(0xb48c62), a - 0.001, 0, at - d, end + 0.001, 0.055, at + d)
        else g.box(wood(0xb48c62), at - d, 0, a - 0.001, at + d, 0.055, end + 0.001)
      })
    }
    for (const [a, , e] of holes) {
      run(a)
      start = e
    }
    run(to)
  }
  for (const [x, purlin] of POSTS) {
    const z = purlin === 'front' ? -2.13 : -6.93
    f.block(x - 0.06, z - 0.08, x + 0.06, z + 0.08)
    // painted like the wall it interrupts: cream towards the hall
    const [left, right] = x < 0 ? [0xfaf7f1, 0xf7edd4] : [0xf7edd4, 0xfaf7f1],
      top = headroom(z) - 0.004
    f.trim(x, 1, z, g => {
      g.box(wash(left), x - 0.0604, 0, z - 0.09, x, top, z + 0.09)
      g.box(wash(right), x, 0, z - 0.09, x + 0.0604, top, z + 0.09)
    })
  }
  if (!b) return

  // Ceilings: flat in the middle, along the rafters at the front and the back, and the low wall below the front slope.
  const first = b.pieces.length,
    t = 0.035,
    pale = skin([0.985, 0.98, 0.965])
  const lid = (x0: number, x1: number, z0: number, z1: number, height: (z: number) => number, holes: Rect[] = []) => {
    // u runs left, v uphill or to the back, so that the visible underside is the back of the panel
    const y0 = height(z1),
      y1 = height(z0),
      v = norm([0, y1 - y0, z0 - z1]),
      n: Vec3 = [0, -v[2], v[1]]
    b.cast({
      at: [x0, ATTIC + y0 + (n[1] * t) / 2, z1 + (n[2] * t) / 2],
      u: X,
      v,
      size: [x1 - x0, Math.hypot(y1 - y0, z1 - z0), t],
      stuff: 'partition',
      grain: () => 0.85,
      detail: 0.3,
      front: pale,
      back: pale,
      edge: pale,
      holes: holes.map(([a, c, e, d]) => [a - x0, z1 - d, e - x0, z1 - c]),
    })
  }
  const slot = (x: number, z: number): Rect => [x - 0.065, z - 0.075, x + 0.065, z + 0.075]
  lid(-SIDE, SIDE, BEND.rear, BEND.front, () => CEILING, [[SHAFT[0] - 0.02, SHAFT[1] - 0.02, SHAFT[2] + 0.02, SHAFT[3] + 0.02], ...POSTS.filter(p => p[1] === 'rear').map(p => slot(p[0], -6.93))])
  if (BEND.rear > BACK) lid(-SIDE, SIDE, BACK, BEND.rear, slopes.rear)
  const eaves = KNEE + 0.08
  lid(-SIDE, SIDE, BEND.front, eaves, slopes.front, [
    [WEST - 0.065, -2.21, WEST + 0.065, -2.05].map((v, i) => (i % 2 ? eaves - (eaves - v) * Math.hypot(1, FRONT) : v)) as Rect,
  ])
  lid(STORE.x0, SIDE, STORE.z0, STORE.z1, slopes.rear)
  for (const [a, e, z] of [
    [-SIDE, WEST - 0.06, KNEE],
    [WEST + 0.06, NOOK + 0.06, KNEE],
    [NOOK + 0.06, SIDE, LOW],
  ])
    b.cast({
      at: [a, ATTIC, z + 0.04],
      u: X,
      v: Y,
      size: [e - a, slopes.front(z + 0.08) - 0.002, 0.08],
      stuff: 'partition',
      grain: () => 0.6,
      detail: 0.2,
      front: pale,
      back: pale,
      edge: pale,
    })
  f.rememberWalls(first)
  f.trim(0, 2.2, BACK, g => {
    // what shows of the plates between the rear walls and the slope
    g.box(wash(0xfaf7f1), -SIDE, 2.06, BACK, WING, slopes.rear(BACK) + 0.01, BACK + 0.026)
    g.box(wash(0xfaf7f1), WING, 2.095, BACK, SIDE, slopes.rear(BACK) + 0.01, BACK + 0.026)
    g.box(wash(0xf0eee6), STORE.x0, 1.29, STORE.z0 - 0.018, SIDE, slopes.rear(STORE.z0) + 0.01, STORE.z0 + 0.004)
    g.box(plain(0xf0eee6), STORE.x0, 2.095, STORE.z1 - 0.012, SIDE, slopes.rear(STORE.z1) + 0.005, STORE.z1)
  })
}

export function secondFloor(b?: Mason) {
  const f = new Flat(b, ATTIC)
  shell(f)
  for (const [a, e] of [[ROOM, THICK.door[0]], [THICK.door[1], SIDE]]) f.block(a, THICK.z0, e, THICK.z1)
  f.block(-SIDE, KNEE, SIDE, 0)
  f.block(NOOK, LOW, SIDE, KNEE)
  f.trim(2, 0.03, LOW, g => {
    g.box(wood(0xb48c62), NOOK - 0.072, 0, LOW - 0.012, SIDE, 0.055, LOW)
    // plaster up to the slope, as the wall itself ends where its back meets it
    g.box(wash(0xfbfaf6), NOOK + 0.06, slopes.front(LOW + 0.08) - 0.002 - LIFTED, LOW, SIDE, slopes.front(LOW) - LIFTED, LOW + 0.004)
  })
  doorway(f, 'z', WEST, -5.5, -4.7, -4.7, -1, true)
  doorway(f, 'z', WEST, -3.85, -3.05, -3.85, -1, true)
  doorway(f, 'z', EAST, -3.72, -2.92, -3.72, 1, true)
  doorway(f, 'z', ROOM, DOOR[0], DOOR[1], DOOR[1], 1, true)
  doorway(f, 'x', -8.5, storeDoor[0], storeDoor[2], storeDoor[2], 1, true, 0.15)
  // The rear wall belongs to the house; it only needs to stop whoever walks here.
  f.block(-SIDE, STORE.z1, stair.top, BACK)
  f.block(2.0, STORE.z1, storeDoor[0], BACK)
  f.block(storeDoor[2], STORE.z1, SIDE, BACK)
  hall(f)
  guest(f)
  bedroom(f)
  study(f)
  kitchen(f)
  craft(f)
  store(f)
  if (!b) return f.obstacles
  for (const [x, z] of [
    [-1.82, -7.0],
    [-0.4, -7.0],
    [-0.4, -5.5],
    [-1.67, -5.2],
    [-3.9, -7.2],
    [-2.9, -7.2],
    [-3.9, -5.3],
    [-2.9, -5.3],
    [-4.1, -3.6],
    [-2.9, -3.6],
    [3.6, -3.45],
    [1.7, -5.2],
    [3.4, -5.2],
    [2.6, -7.1],
  ])
    spot(f, x, headroom(z) - 0.002, z)
  f.trim(2.9, 1.9, -9.4, g => {
    const y = slopes.rear(-9.4)
    g.tube(steel, [2.9, y - 0.03, -9.4], [2.9, y, -9.4], 0.05)
    g.tube(glow, [2.9, y - 0.09, -9.4], [2.9, y - 0.03, -9.4], 0.034, 0.03, 12)
  })
  const oak = paint(MAT.GRAIN_X, 0xb3967a),
    boards = { h: -0.005, w: 1.24, d: 0.19, board: true, color: oak }
  flooring(
    f,
    [
      { x0: -SIDE, x1: stair.top - 0.01, z0: BACK, z1: stair.front, ...boards },
      { x0: stair.foot + 0.02, x1: SIDE, z0: BACK, z1: stair.front, ...boards },
      { x0: -SIDE, x1: SIDE, z0: stair.front, z1: KNEE, ...boards },
      { x0: STORE.x0, x1: SIDE, z0: STORE.z0, z1: BACK, h: -0.004, w: 0.5, d: 0.5, board: false, color: stoneware(0x343134) },
    ],
    (x, z) => Math.min(SIDE - Math.abs(x), z > STORE.z1 ? (x > stair.foot && x < SIDE ? 9 : z - BACK) : Math.min(x - STORE.x0, z - STORE.z0)),
    389
  )
  f.settle()
  return f.obstacles
}
