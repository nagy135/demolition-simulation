import type { Rect } from '../../../build/mason'
import { CORE, ENTRY, INNER, SHAFT } from '../plan'

// The ground floor in metres, as filmed: from the door under the canopy through the vestibule into the room with the
// television, on into the kitchen and the bathroom behind it, and back through the two rooms on the street.

export const GROUND = ENTRY
/** From the boards to the ceiling. */
export const HEIGHT = 2.766
/** Inner faces of the outer walls. */
export const SIDE = INNER.side,
  FRONT = INNER.front,
  REAR = INNER.rear

/** The walls across: a light one between the rooms on the street, and one between kitchen and television. Their doorways are z from, z to, height. */
export const PIER = { x0: 0.05, x1: 0.2, z0: CORE.z1, door: [-3.22, -1.97, 2.06] as const }
export const SPINE = { x0: -0.17, x1: 0.13, z1: CORE.z0, door: [-6.4, -5.5, 2.06] as const }
/** The wall that carries ends with the chimney. What goes on from there, flush with its face to the street, is light: its back. */
export const LIGHT = CORE.z1 - 0.15
/** Doorways in both: x from, x to, height. */
export const THROUGH = { study: [-2.55, -1.77, 2.05], plants: [1.82, 2.62, 2.02] } as const
/** Middle of the light walls. */
export const TELLY = 3.49,
  CLOSET = -7.76,
  BATH = -3.26,
  SHOWER = -7.6
/** The entrance in the east wall, z from, z to, height; the chimney beside the kitchen door. */
export const ENTRANCE = [-6.15, -5.15, 2.1] as const
export const FLUE: Rect = [SPINE.x1, CORE.z0, SHAFT[2], LIGHT]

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
