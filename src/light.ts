import { HOUSE } from './props/home/plan'

// Daylight inside the house, worked out once by house/light.mjs and kept in public/light: in every room a grid of points
// knows how much light arrives there and from where, with everything that walls, floor and furniture pass on. Both viewers
// read it. Here is where the grids lie, and which windows a polished floor can mirror.

/** Metres between the points. */
export const CELL = 0.2
export interface Room { lo: [number, number, number]; n: [number, number, number]; /** first layer in the picture */ from: number }
const grid = (lo: [number, number, number], hi: [number, number, number]) => ({ lo, n: hi.map((v, i) => Math.round((v - lo[i]) / CELL) + 1) as [number, number, number] })
const boxes = [
  // the three floors with the wing behind the upper two; the long building beside the parking, from the floor of the garage
  grid([-5.1, 3.65, -11.3], [5.3, 12.85, 0.1]),
  grid([-10.35, 0.12, -3.3], [-7.15, 4.92, 7.9]),
]
/** Their grids lie one behind the other in one picture. */
export const ROOMS: Room[] = boxes.map((b, i) => ({ ...b, from: boxes.slice(0, i).reduce((s, q) => s + q.n[2], 0) }))
export const SIZE: [number, number, number] = [Math.max(...ROOMS.map(r => r.n[0])), Math.max(...ROOMS.map(r => r.n[1])), ROOMS.reduce((s, r) => s + r.n[2], 0)]

/** Panes: across which axis, where, from and to along the other horizontal axis and upwards, and the room they light: x0, z0, x1, z1. */
export interface Pane { axis: 0 | 2; at: number; a: number; e: number; y0: number; y1: number; room: [number, number, number, number]; floor: number }
const G = 3.78, F1 = 6.78, F2 = 9.83
export const PANES: Pane[] = [
  // ground floor: the two rooms on the street, kitchen, television, bath, vestibule and its open door
  { axis: 2, at: HOUSE.front - 0.11, a: -3.42, e: -1.42, y0: 5.04, y1: 6.12, room: [-4.95, -4.6, 0.05, 0], floor: G },
  { axis: 2, at: HOUSE.front - 0.11, a: 1.42, e: 3.42, y0: 5.04, y1: 6.12, room: [0.2, -4.68, 4.95, 0], floor: G },
  { axis: 2, at: HOUSE.rear + 0.11, a: -2.04, e: -0.91, y0: 4.74, y1: 5.97, room: [-3.2, -8.65, -0.17, -4.85], floor: G },
  { axis: 2, at: HOUSE.rear + 0.11, a: 0.31, e: 0.99, y0: 4.74, y1: 5.97, room: [0.13, -8.65, 3.43, -4.68], floor: G },
  { axis: 0, at: 0.11 - HOUSE.side, a: -6.84, e: -6.06, y0: 5.19, y1: 5.67, room: [-4.95, -8.65, -3.32, -5.1], floor: G },
  { axis: 0, at: HOUSE.side - 0.11, a: -6.84, e: -6.68, y0: 5.04, y1: 5.67, room: [3.55, -7.71, 4.95, -4.68], floor: G },
  { axis: 0, at: HOUSE.side - 0.11, a: -6.09, e: -5.21, y0: 3.8, y1: 5.82, room: [3.55, -7.71, 4.95, -4.68], floor: G },
  // first floor: bedroom, lounge, utility, kitchen, bath, back door
  { axis: 2, at: HOUSE.front - 0.11, a: -3.42, e: -1.42, y0: 7.9, y1: 8.98, room: [-4.95, -4, -0.8, 0], floor: F1 },
  { axis: 0, at: 0.11 - HOUSE.side, a: -2.6, e: -1.8, y0: 8.2, y1: 8.98, room: [-4.95, -4, -0.8, 0], floor: F1 },
  { axis: 2, at: HOUSE.front - 0.11, a: 1.42, e: 3.42, y0: 7.9, y1: 8.98, room: [-0.78, -7.5, 4.95, 0], floor: F1 },
  { axis: 0, at: HOUSE.side - 0.11, a: -2.38, e: -1.02, y0: 7.9, y1: 9.1, room: [-0.78, -4.6, 4.95, 0], floor: F1 },
  { axis: 0, at: HOUSE.side - 0.11, a: -6.66, e: -5.22, y0: 7.76, y1: 8.98, room: [3, -7.45, 4.95, -4.73], floor: F1 },
  { axis: 2, at: HOUSE.rear + 0.11, a: -2.92, e: -1.27, y0: 7.9, y1: 8.96, room: [-3.1, -8.65, 1.96, -4], floor: F1 },
  { axis: 2, at: HOUSE.rear + 0.11, a: -4.2, e: -3.8, y0: 7.76, y1: 9.1, room: [-4.95, -8.65, -3.1, -4], floor: F1 },
  { axis: 2, at: -11.09, a: 2.0, e: 3.1, y0: 6.8, y1: 8.9, room: [1.35, -11.05, 5.05, -4], floor: F1 },
  // under the roof
  { axis: 2, at: -8.6, a: -4.0, e: -2.8, y0: F2 + 1, y1: F2 + 1.9, room: [-4.65, -8.35, -2.26, -4.2], floor: F2 },
  { axis: 2, at: -8.6, a: -2.04, e: -1.54, y0: F2 + 1, y1: F2 + 1.9, room: [-2.14, -8.35, 0.86, -5.12], floor: F2 },
  { axis: 2, at: -8.6, a: 0.25, e: 0.99, y0: F2 + 1.02, y1: F2 + 1.92, room: [0.14, -8.35, 4.65, -4.93], floor: F2 },
  { axis: 0, at: -4.85, a: -3.55, e: -2.81, y0: F2 + 1, y1: F2 + 1.86, room: [-4.65, -4.1, -2.26, -0.95], floor: F2 },
  { axis: 0, at: 4.85, a: -3.45, e: -2.77, y0: F2 + 1.04, y1: F2 + 1.86, room: [-1.14, -4.6, 4.65, -0.95], floor: F2 },
  { axis: 0, at: 4.85, a: -7.1, e: -6.0, y0: F2 + 1, y1: F2 + 1.9, room: [0.98, -8.35, 4.65, -4.93], floor: F2 },
  { axis: 0, at: 4.85, a: -10.25, e: -9.15, y0: F2 + 0.8, y1: F2 + 1.55, room: [1.35, -11.05, 4.65, -8.6], floor: F2 },
]

/** Looking glasses, all of them on walls across x: where, which way they face, from and to along z and upwards, and from where
 *  they can be seen: x0, z0, x1, z1. */
export interface Mirror { at: number; side: 1 | -1; a: number; e: number; y0: number; y1: number; from: [number, number, number, number] }
export const MIRRORS: Mirror[] = [
  { at: 3.562, side: 1, a: -7.005, e: -6.675, y0: G + 0.804, y1: G + 1.964, from: [3.55, -7.71, 4.95, -4.68] }, // vestibule
  { at: -4.895, side: 1, a: -7.473, e: -6.649, y0: F1 + 1.187, y1: F1 + 2.092, from: [-4.95, -8.65, -0.9, -3.4] }, // bathroom
  { at: -3.1746, side: -1, a: -5.217, e: -4.723, y0: F1 + 0.068, y1: F1 + 1.86, from: [-4.95, -8.65, -3.17, -0.3] }, // beside the washing machine
  { at: 3.752, side: -1, a: -11.02, e: -9.04, y0: F1 + 0.52, y1: F1 + 1.88, from: [1.35, -12.5, 3.75, -6] }, // wardrobe
]

/** Sorts a file of public/light into the picture that holds both grids: colours first, then the ways, four bytes a point. */
export function spread(data: Uint8Array, color: Uint8Array, way: Uint8Array, offset = 0) {
  const total = ROOMS.reduce((s, r) => s + r.n[0] * r.n[1] * r.n[2], 0) * 4
  let at = 0
  for (const { n, from } of ROOMS) for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) {
    const to = offset + (((from + z) * SIZE[1] + y) * SIZE[0]) * 4, end = at + n[0] * 4
    color.set(data.subarray(at, end), to)
    way.set(data.subarray(total + at, total + end), to)
    at = end
  }
}
