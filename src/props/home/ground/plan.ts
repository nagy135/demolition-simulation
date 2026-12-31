import type { Rect } from '../../../build/mason'
import { ENTRY } from '../plan'

// The ground floor in metres, as filmed: from the door under the canopy through the vestibule into the room with the
// television, on into the kitchen and the bathroom behind it, and back through the two rooms on the street.

export const GROUND = ENTRY
/** From the boards to the ceiling. */
export const HEIGHT = 2.766
/** Inner faces of the outer walls. */
export const SIDE = 4.95,
  FRONT = -0.35,
  REAR = -8.65

/** The concrete walls: between the rooms on the street, and between kitchen and television. Their doorways are z from, z to, height. */
export const PIER = { x0: -0.96, x1: -0.72, z0: -4.76, door: [-2.9, -2.0, 2.06] as const }
export const SPINE = { x0: -0.17, x1: 0.03, z1: -4.76, door: [-6.4, -5.5, 2.06] as const }
/** Middle of the light walls. */
export const CROSS = -4.7,
  THICK = { z: -4.61, t: 0.3 },
  TELLY = 3.49,
  CLOSET = -7.76,
  BATH = -3.26,
  SHOWER = -7.4
/** The entrance in the east wall, z from, z to, height; the chimney beside the kitchen door. */
export const ENTRANCE = [-6.15, -5.15, 2.1] as const
export const FLUE: Rect = [SPINE.x1, -5.4, 0.6, -4.76]

/** Windows: from, sill, to, head; along x in the front and rear walls, along z in the others. */
export const windows = {
  study: [-3.52, 1.2, -1.32, 2.4] as Rect,
  plants: [1.32, 1.2, 3.52, 2.4] as Rect,
  kitchen: [-2.1, 0.9, -0.85, 2.25] as Rect,
  bed: [0.25, 0.9, 1.05, 2.25] as Rect,
  bath: [-6.9, 1.35, -6.0, 1.95] as Rect,
  coats: [-6.9, 1.2, -6.62, 1.95] as Rect,
  bricks: [-4.12, 1.2, -3.9, 2.1] as Rect,
}
