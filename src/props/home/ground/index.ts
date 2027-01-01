import { X, Y, Z, type Mason, type Rect } from '../../../build/mason'
import { norm } from '../../../math'
import { MAT } from '../../../contracts'
import { bathroom } from './bath'
import { JOINT, TIMBER, lavatory, vestibule } from './entry'
import { kitchen } from './kitchen'
import { Flat, boards, casing, leaf, plain, planks, skirting, wash, white, type Vec3 } from './parts'
import { BATH, CLOSET, CROSS, ENTRANCE, FLUE, FRONT, GROUND, HEIGHT, PIER, REAR, SHOWER, SIDE, SPINE, TELLY, THICK } from './plan'
import { plants } from './plants'
import { study } from './study'
import { telly } from './telly'

// The ground floor, as filmed: in through the side entrance, past the coats into the room with the television, on into
// kitchen and bathroom, and round through the two blue rooms on the street.

const half = Math.PI / 2
const WHITE: Vec3 = [0.97, 0.955, 0.925]
type Wall = { axis: 'x' | 'z'; at: number; from: number; to: number; holes?: Rect[]; t?: number; tint?: Vec3 }

const light = 0.12
/** The doorways in the light walls: from, to, height. */
const doors = {
  hall: [ENTRANCE[0], ENTRANCE[1], 2.06],
  closet: [-8.54, -7.88, 2.0],
  plants: [1.72, 2.52, 2.02],
  study: [-2.55, -1.77, 2.05],
  bath: [-8.2, -7.5, 2.0],
} as const
const hole = ([a, b, h]: readonly [number, number, number]): Rect => [a, 0, b, h]

const walls: Wall[] = [
  { axis: 'x', at: CROSS, from: PIER.x1, to: SIDE, holes: [hole(doors.plants)] },
  { axis: 'x', at: THICK.z, from: -SIDE, to: PIER.x0, holes: [hole(doors.study)], t: THICK.t },
  { axis: 'z', at: TELLY, from: REAR, to: CROSS - light / 2, holes: [hole(doors.closet), hole(doors.hall)] },
  { axis: 'x', at: CLOSET, from: TELLY + light / 2, to: SIDE, t: 0.1 },
  { axis: 'z', at: BATH, from: REAR, to: THICK.z - THICK.t / 2, holes: [hole(doors.bath)] },
  { axis: 'x', at: SHOWER, from: -SIDE, to: -4.15, t: 0.1 },
  // the chimney in the corner of the room with the television
  { axis: 'x', at: FLUE[1] + 0.05, from: FLUE[0], to: FLUE[2], t: 0.1 },
  { axis: 'z', at: FLUE[2] - 0.05, from: FLUE[1] + 0.1, to: FLUE[3], t: 0.1 },
]

/** Under the stairs of the garden the ceiling of the vestibule comes down: from z, height, to z, height. */
const SLOPE = [-6.7, HEIGHT + 0.012, CLOSET + 0.05, 2.36]

function shell(f: Flat) {
  const b = f.b
  const skin = (tint: Vec3) => ({ mat: MAT.WALL, tint })
  for (const { axis, at, from, to, holes = [], t = light, tint = WHITE } of walls) {
    const across = axis === 'x',
      first = b?.pieces.length ?? 0
    b?.cast({
      at: across ? [from, GROUND, at] : [at, GROUND, from],
      u: across ? X : Z,
      v: Y,
      size: [to - from, HEIGHT + 0.014, t],
      stuff: 'partition',
      grain: () => 0.5,
      detail: 0.2,
      front: skin(tint),
      back: skin(tint),
      edge: skin(tint),
      holes: holes.map(([a, y, e, h]) => [a - from, y, e - from, h]),
    })
    f.rememberWalls(first)
    let start = from
    const run = (end: number) => {
      if (end - start < 0.005) return
      if (across) f.block(start, at - t / 2, end, at + t / 2)
      else f.block(at - t / 2, start, at + t / 2, end)
    }
    for (const [a, , e] of holes) {
      run(a)
      start = e
    }
    run(to)
  }
  // the walls of concrete belong to the house
  f.block(PIER.x0, PIER.z0, PIER.x1, PIER.door[0])
  f.block(PIER.x0, PIER.door[1], PIER.x1, FRONT)
  f.block(SPINE.x0, REAR, SPINE.x1, SPINE.door[0])
  f.block(SPINE.x0, SPINE.door[1], SPINE.x1, SPINE.z1)
  if (!b) return
  const first = b.pieces.length,
    [z1, y1, z0, y0] = SLOPE,
    v = norm([0, y0 - y1, z0 - z1]),
    n: Vec3 = [0, -v[2], v[1]],
    t = 0.03
  b.cast({
    at: [TELLY + light / 2, GROUND + y1 + (n[1] * t) / 2, z1 + (n[2] * t) / 2],
    u: X,
    v,
    size: [SIDE - TELLY - light / 2, Math.hypot(y0 - y1, z0 - z1), t],
    stuff: 'partition',
    grain: () => 0.6,
    detail: 0.2,
    front: skin(WHITE),
    back: skin(WHITE),
    edge: skin(WHITE),
  })
  f.rememberWalls(first)
}

function doorways(f: Flat) {
  const [closet, right, back, bath] = [doors.closet, doors.plants, doors.study, doors.bath]
  casing(f, 'z', TELLY, doors.hall[0], doors.hall[1], doors.hall[2], light, 0.1, white, false)
  casing(f, 'z', TELLY, closet[0], closet[1], closet[2], light)
  casing(f, 'x', CROSS, right[0], right[1], right[2], light)
  casing(f, 'z', (SPINE.x0 + SPINE.x1) / 2, SPINE.door[0], SPINE.door[1], SPINE.door[2], SPINE.x1 - SPINE.x0, 0.1, white, false)
  casing(f, 'z', (PIER.x0 + PIER.x1) / 2, PIER.door[0], PIER.door[1], PIER.door[2], PIER.x1 - PIER.x0)
  casing(f, 'z', BATH, bath[0], bath[1], bath[2], light, 0.09)
  // towards the kitchen this doorway is a bare reveal as deep as the wall
  casing(f, 'x', THICK.z + THICK.t / 2 - 0.05, back[0], back[1], back[2], 0.1, 0.1, white, false)

  // All leaves stand open: along the rear wall, into the room with the plants, flat against the wall, into the kitchen.
  const x = TELLY - light / 2
  f.item(x - 0.66, closet[0] - 0.045, x - 0.004, closet[0] + 0.03, 1.98, g => g.at(x - 0.02, 0, closet[0] - 0.012, Math.PI, () => leaf(g, 0.63, 1.97)))
  const z = CROSS + light / 2
  f.item(right[0] - 0.04, z + 0.004, right[0] + 0.04, z + 0.79, 1.99, g => g.at(right[0] - 0.006, 0, z + 0.022, -half, () => leaf(g, 0.765, 1.99)))
  const w = THICK.z + THICK.t / 2
  f.item(back[1] + 0.004, w + 0.004, back[1] + 0.79, w + 0.075, 2.02, g => g.at(back[1] + 0.02, 0, w + 0.042, -0.012, () => leaf(g, 0.765, 2.02)))
  const e = BATH + light / 2
  f.item(e + 0.004, bath[0] - 0.045, e + 0.69, bath[0] + 0.03, 1.98, g => g.at(e + 0.02, 0, bath[0] - 0.008, 0.02, () => leaf(g, 0.665, 1.97)))
}

/** Oak vinyl in the two rooms on the street, turned up a hand's breadth along the walls; a pale strip above the blue. */
function front(f: Flat) {
  const oak = boards(0xaa906c),
    joint = plain(0x75624a),
    back = THICK.z + THICK.t / 2,
    z = CROSS + light / 2
  planks(f, [-SIDE, back - 0.05, PIER.x0, FRONT], 0.2, 0.92, oak, 0.0006, joint, 71, 0.2)
  planks(f, [PIER.x1, z - light, SIDE, FRONT], 0.2, 0.92, oak, 0.0006, joint, 83, 0.2)
  // the doorways: from the kitchen its tiles run on as far as the frame
  planks(f, [doors.study[0], back - THICK.t, doors.study[1], back - 0.05], 0.155, 0.62, TIMBER, 0.0024, JOINT, 97, 0.17, -0.005, 0.3)
  planks(f, [PIER.x0, PIER.door[0], PIER.x1, PIER.door[1]], 0.12, 0.92, oak, 0.0006, joint, 89, 0.2)
  const strip = (axis: 'x' | 'z', at: number, side: 1 | -1, from: number, to: number) => {
    const n = Math.max(1, Math.round((to - from) / 1.2))
    for (let i = 0; i < n; i++) {
      const a = from + ((to - from) * i) / n,
        e = from + ((to - from) * (i + 1)) / n,
        [p, q] = side > 0 ? [at - 0.002, at + 0.008] : [at - 0.008, at + 0.002]
      f.trim(axis === 'x' ? (a + e) / 2 : at, 0.04, axis === 'x' ? at : (a + e) / 2, g => {
        g.fine = false
        if (axis === 'x') g.box(skirting, a, -0.004, p, e, 0.075, q)
        else g.box(skirting, p, -0.004, a, q, 0.075, e)
      })
    }
  }
  const [a, e] = [doors.study[0] - 0.1, doors.study[1] + 0.1]
  strip('z', -SIDE, 1, back, FRONT)
  strip('x', FRONT, -1, -SIDE, PIER.x0)
  strip('x', back, 1, -SIDE, a)
  strip('x', back, 1, e, PIER.x0)
  strip('z', PIER.x0, -1, back, PIER.door[0] - 0.1)
  strip('z', PIER.x0, -1, PIER.door[1] + 0.1, FRONT)
  strip('z', PIER.x1, 1, z, PIER.door[0] - 0.1)
  strip('z', PIER.x1, 1, PIER.door[1] + 0.1, FRONT)
  strip('x', z, 1, PIER.x1, doors.plants[0] - 0.1)
  strip('x', z, 1, doors.plants[1] + 0.1, SIDE)
  strip('z', SIDE, -1, z, FRONT)
  strip('x', FRONT, -1, PIER.x1, SIDE)
  for (const [from, to] of [
    [-SIDE, PIER.x0],
    [PIER.x1, SIDE],
  ])
    for (let i = 0; i < 4; i++) {
      const p = from + ((to - from) * i) / 4,
        q = from + ((to - from) * (i + 1)) / 4
      f.trim((p + q) / 2, HEIGHT - 0.05, FRONT, g => {
        g.fine = false
        g.box(wash(0xf4efe2), p, HEIGHT - 0.085, FRONT - 0.003, q, HEIGHT, FRONT + 0.001)
      })
    }
}

/** Without a builder it only says where things stand. */
export function groundFloor(b?: Mason) {
  const f = new Flat(b, GROUND)
  shell(f)
  doorways(f)
  vestibule(f)
  lavatory(f)
  telly(f)
  kitchen(f)
  bathroom(f)
  study(f)
  plants(f)
  front(f)
  f.settle()
  return f.obstacles
}
