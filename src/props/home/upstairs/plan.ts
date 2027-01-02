import type { Rect } from '../../../build/mason'
import { ANNEX } from '../plan'

// The floor under the roof in metres: heights above its boards, x and z as in the plan of the house.

/** Outer face of the wing's left wall, which goes straight up from the ground to the tiles. The room behind the craft room lies
 *  in the wing; the window left of it looks into the garden. */
export const WING = ANNEX
export const CEILING = 2.42
/** Undersides of the sloping ceilings, just clear of rafters and purlins. */
export const FRONT = 0.7333,
  REAR = 0.32
export const slopes = { front: (z: number) => 3.38 - FRONT * (z + 4.5), rear: (z: number) => 3.505 + REAR * (z + 4.5) }
export const headroom = (z: number) => Math.min(CEILING, slopes.front(z), slopes.rear(z))

/** Inner faces of the outer walls, the low wall in front of the eaves, the far end of the store. */
export const SIDE = 4.65,
  BACK = -8.35,
  KNEE = -0.95,
  STORE = { x0: WING + 0.25, z0: -11.05, z1: -8.65 }

/** Thick wall between craft room and kitchen: z of its back and of its front, and its opening: x from, x to, height. */
export const THICK = { z0: -4.93, z1: -4.6, door: [2.26, 3.11, 2.12] }
/** Low wall of the kitchen. Left of NOOK the desk and the fridge stand in a recess as deep as the bedroom. */
export const LOW = -1.95,
  NOOK = -0.6
/** Door between hall and craft room: z from, to. */
export const DOOR = [-6.5, -5.7] as const

/** Where the flat ceiling meets the slopes; a low one reaches as far as the rear wall. */
export const BEND = { front: -4.5 + (3.38 - CEILING) / FRONT, rear: Math.max(BACK, -4.5 - (3.505 - CEILING) / REAR) }

/** Posts below the purlins. They stand inside the partitions. */
export const POSTS: [x: number, purlin: 'front' | 'rear'][] = [
  [-2.2, 'front'],
  [-2.2, 'rear'],
  [0.92, 'rear'],
]

/** Windows as [from, sill, to, head]: along x in the rear wall, along z in the gables. */
export const windows = {
  guest: [-4.05, 0.95, -2.75, 1.95] as Rect,
  landing: [-2.08, 0.95, -1.5, 1.95] as Rect,
  craft: [0.2, 0.97, 1.04, 1.97] as Rect,
  bedroom: [-3.6, 0.95, -2.76, 1.9] as Rect,
  kitchen: [-3.5, 1, -2.72, 1.9] as Rect,
  desk: [-7.15, 0.95, -5.95, 1.95] as Rect,
  store: [-10.3, 0.75, -9.1, 1.6] as Rect,
  /** seen from outside only: a panel closes it behind the shelf of the guest room */
  blind: [-6.45, 0.75, -5.55, 1.65] as Rect,
}
/** Middle of the strip of wall left of the craft room's window, and how high above the boards it begins: the stairs pass below. */
export const BAY = 0.08,
  DECK = 0.7
export const storeDoor: Rect = [2.75, 0, 3.55, 2.04]
