import type { DustDomain } from '../../contracts'
import { noise } from '../geo'
import { smooth, type P2 } from './kit'

// The plot of the orange house in metres. x to the right seen from the street, z towards it, the middle of the house at
// x = 0, the street at y = 0. Heights follow from counting the steps in photographs.

/** Inner faces of the outer walls: x on the right (and, negative, on the left), z in front and at the back; how thick they are. */
export const INNER = { side: 4.95, front: -0.35, rear: -8.65 }, WALL = 0.5
/** Outer faces of the house, likewise. */
export const HOUSE = { side: INNER.side + WALL, front: INNER.front + WALL, rear: INNER.rear - WALL }
/** terrace in front, side entrance (and ground floor), landing above it, court behind the house, lawn */
export const TERRACE = 2.18, ENTRY = 3.78, LANDING = 5.68, COURT = 6.73, LAWN = 7.34
/** first terrace, bird cages, raised beds, garden house */
export const FIRST = 9.4, CAGE = 11.46, BEDS = 14, TOP = 16.4
/** shop, and the low walls with beds in front of the first terrace */
export const PAD = 8.0, TIER = 8.2

/** The line that carries the floors runs through the whole house below the ridge, parallel to the street and in the same place
 *  on every floor: z of its back and of its front. */
export const CORE = { z0: -5.1, z1: -4.6 }
/** The chimney with two flues stands in this line from the cellar to above the ridge: x0, z0, x1, z1. On the lower floors, where
 *  the wall is as thick as the chimney, it lies flush in it. Its sides meet columns of tiles. */
export const SHAFT: [number, number, number, number] = [-0.595, -5, 0.86, -4.5]
/** Floor of the cellar: one cannot stand much higher in there than 2.2 m. */
export const CELLAR = 1.36

/** The steps beside the house run a little askew to it. */
export const SKEW = 0.09
export const RIGHT = 7.65
/** inner face of the wall on the right */
export const right = (z: number) => RIGHT - SKEW * Math.min(0, z)

/** steps to the garden house: x from, to; z at the foot and head of each flight */
export const STEPS = { x0: 5.4, x1: 7.4, f: [[-16.9, -20.2], [-20.9, -24.2], [-26.8, -30.4], [-31.5, -35]] as P2[] }
export const stairs = (z: number) => {
  const l = [LAWN, FIRST, CAGE, BEDS, TOP]
  for (let i = 0; i < 4; i++) { const [a, b] = STEPS.f[i]; if (z > a) return l[i]; if (z > b) return l[i] + ((l[i + 1] - l[i]) * (a - z)) / (a - b) }
  return TOP
}
/** Left of the house: a passage beside the garage leads down to a hall with a mosaic; from there open steps climb to a
 *  small patio at the foot of the old steps, and a door leads into the workshop in the garage. */
export const PATIO = 3.4, NICHE = 1.7, GARAGE = { x0: -10.32, x1: -7.05, z0: -3.2, z1: 8.01 }, DAISY = -6.9
/** Recess in the patio for the steps from the hall. */
export const GARAGE_STEPS = { x0: -8.2, x1: -7.12, top: -5.75, foot: -3.25, low: NICHE, n: 10 }
/** The hall in front of the mosaic, on its left the foot of those steps. */
export const HALL = { left: GARAGE_STEPS.x0, front: -2.05, back: GARAGE.z0 }
/** Lower edge of the garage roof above any x: it rises towards the house. */
export const garageRoof = (x: number) => 4.085 + ((x - GARAGE.x0) * 0.84) / (GARAGE.x1 - GARAGE.x0)
/** The band of bricks around it, from and to above the street, with the windows in it: the middle of each and half its width. */
export const BAND: P2 = [3.35, 4.0], WINDOWS = { z: [5.59, 3.91, 1.91], half: 0.62 }
/** The pottery behind the white door, on two levels: inner faces of its walls, the lower and the upper floor, where the
 *  upper one begins. A door from the hall opens onto a landing, tiled steps lead down from it, wooden ones up again. */
export const WORKSHOP = {
  x0: -10.2, x1: -7.27, z0: -1.9, z1: 6.28, pit: 1.06, up: 2.29, rail: 1.9,
  door: { x0: -8.12, x1: -7.3, h: 2.02 },
  landing: { x0: -8.2, z1: -0.92 }, down: { n: 4, run: 0.27 },
  climb: { x1: -9.36, z0: 0.82, n: 6 },
  /** the store beside the door, as high as the landing: back wall, wall towards the hall, edge of the panel in front of it */
  store: { z0: -3.05, x1: -8.4, panel: -9.2 },
}
/** The garage under the upper floor of the pottery, on the level of the street: floor, back wall, the underside of the white
 *  beam that carries the end wall of the pottery, the back of the front wall, and the door in it. In front of that beam it is
 *  open up to the roof, where the door runs when it is opened. */
export const PARKING = { y: 0.015, z0: 1.98, beam: 2.06, z1: 7.71, door: { x0: -9.9, x1: -7.58, h: 2.15 } }
/** Foot of the garage's corner between the passage and the white door. This bit of wall belongs to the demolition, as it can
 *  be blown out. */
export const CORNER = { x0: WORKSHOP.x1, x1: GARAGE.x1, z0: HALL.front, z1: -1.4, y0: NICHE, y1: 2.72 }
/** The same for the dust, which stays outside: the workshop and the store behind it, up to the outer faces of their walls. */
export const POTTERY: DustDomain['rooms'] = [[HALL.front, GARAGE.x1], [GARAGE.z0, HALL.left]].map(([z, x]) => ({ min: [GARAGE.x0, 0, z], max: [x, garageRoof(x), GARAGE.z1], rise: garageRoof(1) - garageRoof(0) }))
/** Under the roof of the hall, the workshop or the garage. */
export const indoors = (x: number, y: number, z: number) => x > GARAGE.x0 && x < -5.4 && y > PARKING.y && y < garageRoof(x) && z > HALL.back && z < (x < GARAGE.x1 ? GARAGE.z1 : HALL.front)
/** In the garage below the pottery, or in front of the beam that carries its end, up to the roof. */
export const inGarage = (x: number, y: number, z: number) => x > WORKSHOP.x0 && x < WORKSHOP.x1 && z > PARKING.z0 && z < PARKING.z1 && y > PARKING.y && y < (z < WORKSHOP.z1 + 0.12 ? WORKSHOP.up - 0.05 : garageRoof(x))
/** On the drive, from where one looks in through the door of the garage. */
export const onDrive = (x: number, y: number, z: number) => x > GARAGE.x0 && x < GARAGE.x1 && y < 2.6 && z >= GARAGE.z1 - 0.1 && z < 12.6
/** Ground follows the treads. For walking, join their centres with a smooth ramp. */
export function garageSteps(z: number, ramp = false) {
  const { top, foot, low, n } = GARAGE_STEPS, run = (foot - top) / (n - 1)
  const step = (z - top) / run
  const down = ramp ? step + 0.5 : Math.floor(step) + 1
  return PATIO + (low - PATIO) * Math.max(0, Math.min(1, down / n))
}
/** The boundary on the left: one straight wall from the old steps past the fig to the pad of the shop, a fence from there. */
export const LEFT = -10.32
/** Fan of steps up to the pad: x of its left and right end, z of its foot there. */
export const FAN = { x0: -6.1, z0: -15.42, x1: -1.75, z1: -16.9 }
export const fan = (x: number) => FAN.z0 + ((FAN.z1 - FAN.z0) * (x - FAN.x0)) / (FAN.x1 - FAN.x0)
/** The old steps from the lawn down along the left boundary. */
export const OLD = { x0: -9.7, x1: -8.55, z0: -6.6, z1: -12.9, low: PATIO }
export const old = (z: number) => (z > OLD.z0 ? OLD.low : z < OLD.z1 ? LAWN : OLD.low + ((LAWN - OLD.low) * (OLD.z0 - z)) / (OLD.z0 - OLD.z1))

/** Left corner of the rear wing. The back door stands half a metre beside it; bed, court and planter follow it. */
export const ANNEX = 1.1
/** The planter in the court, beside the way from the back door up to the lawn. */
export const PLANTER = { x0: 3.55, x1: 5.2 }
/** Vegetable bed behind the house, held by a parapet along the path at the wall. */
export const BED = { x0: -8.4, x1: ANNEX - 0.01, z0: -11.56, z1: -9.85, path: 4.25 }
export const veg = (x: number, z: number) => {
  const t = (x - BED.x0) / (BED.x1 - BED.x0), k = Math.min(1, Math.max(0, (z - BED.z0) / (BED.z1 - BED.z0)))
  const top = 6.62 + 0.5 * t, foot = 5.72 + 0.75 * smooth(0, 1, t)
  return top + (foot - top) * k + 0.03 * noise(x * 1.7, z * 1.7, 4)
}
/** Planting left of the house, held above the patio by a wall. */
export const slope = (x: number, z: number) => 4.72 + 0.3 * smooth(DAISY, -9.8, z) + 0.05 * noise(x * 1.4, z * 1.4, 7)

/** Height of the land outside the plot. */
export function land(x: number, z: number): number {
  if (z > 18.2) return 1.6 * smooth(26, 75, z) + 5.4 * smooth(70, 150, z) + 2 * smooth(150, 320, z) // across the street it rises to the flats
  if (z > 9.4) return 0
  const front = 2.3 * smooth(9.4, 3.2, z), t = -z
  if (t < 8) return front
  const up = t < 37 ? (t - 8) * 0.5 : t < 120 ? 14.5 + (t - 37) * 0.14 : 26.1 + (t - 120) * 0.11
  const k = 1 - 0.5 * smooth(-22, -120, x) - 0.25 * smooth(40, 200, x)
  return front + up * k + 1.4 * Math.sin(x / 37 + 0.6) * smooth(20, 60, t) + 0.45 * noise(x / 9, z / 9, 5) * smooth(10, 24, t)
}

/** Bounds of the plot: everything inside is built, everything outside is land. */
export const PLOT = { x0: -10.4, x1: 14.4, z0: -45, z1: 9.4 }
/** Slope beside and above the raised beds. */
export const hill = (x: number, z: number) => {
  if (z > -30.5) return 13.35
  const t = smooth(-30.5, -36.6, z)
  return 13.5 + (TOP - 13.5) * t + 0.6 * smooth(-37, -45, z) * smooth(6, 14, x) + 0.1 * noise(x * 0.8, z * 0.8, 9)
}
/** Ivy-covered mound between the birdhouse and the garden house. */
export const mound = (x: number, z: number) => 11.6 + (TOP - 11.6) * smooth(-30.9, -35.6, z) ** 0.8 + 0.12 * noise(x * 0.9, z * 0.9, 3) - 0.5 * smooth(-3, -9, x) * smooth(-31, -33, z)

/** The same, but level where the neighbours' yards beside the plot are. */
export const bed = (x: number, z: number) => ((x < PLOT.x0 && z > -2.05) || (x > PLOT.x1 && z > 2.35) ? 0 : ground(x, z))
/** Height of the ground anywhere, inside the house that below the floor of its cellar. */
export function ground(x: number, z: number): number {
  if (x < PLOT.x0 || x > PLOT.x1 || z < PLOT.z0 || z > PLOT.z1) return land(x, z)
  if (z > 3.0 || (z > 2.4 && (x < 5.63 || x > RIGHT + 0.24))) return x > 8.2 && z < 2.6 ? 1.72 : 0
  if (Math.abs(x) < HOUSE.side && z < HOUSE.front && z > HOUSE.rear) return CELLAR - 0.2
  if (x < GARAGE.x1 && z >= 0) return 0 // the lower floor of the workshop lies below the terrace
  if (x > BED.x1 && x < HOUSE.side && z <= HOUSE.rear && z > -11.3) return COURT
  if (x >= GARAGE_STEPS.x0 && x <= GARAGE_STEPS.x1 && z >= GARAGE_STEPS.top && z <= GARAGE.z0) return garageSteps(z)
  if (x < -HOUSE.side && z > DAISY && z < 0) {
    if (z <= GARAGE.z0) return PATIO
    if (x < GARAGE.x1) return x >= HALL.left && z <= HALL.front ? NICHE : 0
    // The three steps down to the mosaic.
    return TERRACE + (NICHE - TERRACE) * Math.max(0, Math.min(3, Math.floor((HALL.front - z) / 0.3) + 3)) / 3
  }
  if (z > -3.5) return x > right(z) + 0.24 ? land(x, z) : z < -0.2 && x > HOUSE.side && x < 6.45 ? TERRACE + 0.8 : z < -0.2 && x > HOUSE.side ? TERRACE + ((ENTRY - TERRACE) * (-0.2 - z)) / 3.3 : TERRACE
  if (z > -11.7) {
    if (x > HOUSE.side) {
      if (x > right(z) + 0.24) return z < -11.6 ? LAWN : land(x, z)
      if (z > -7) return ENTRY
      if (x < 6.2) return COURT
      const r = right(z)
      return x > r - 1.1 ? (z > -10.4 ? ENTRY + ((LANDING - ENTRY) * (-7 - z)) / 3.4 : LANDING) : z > -10.4 ? LANDING + 0.2 : LANDING + ((COURT - LANDING) * (r - 1.1 - x)) / Math.max(0.1, r - 7.3)
    }
    if (x < OLD.x1) return old(z)
    if (z > HOUSE.rear) return slope(x, z)
    if (z > BED.z1) return x < -5.3 ? slope(x, z) : BED.path
    return veg(x, z)
  }
  if (x < OLD.x1 && z > -13.36) return old(z)
  if (z > -13.3 && x > ANNEX - 1 && x < 6.3) return x > PLANTER.x0 && x < PLANTER.x1 && z < -12.35 ? COURT + 0.8 : z < -12.3 ? COURT + ((LAWN - COURT) * (-12.3 - z)) : COURT
  if (z > -18.4) return (x < FAN.x0 && z < -15.2) || (x < -2.9 && z < -16.6) ? PAD : z < -16.9 && x > -2.9 && (x < STEPS.x0 || x > STEPS.x1) ? TIER - 0.14 : z < -16.9 && x > STEPS.x0 && x < STEPS.x1 ? stairs(z) : LAWN
  if (z < -35.6 && x < 7.9) { const k = Math.max(smooth(-43, -45, z), smooth(-8.5, -10.4, x)); return (TOP + 1.2 * smooth(-39.6, -44, z)) * (1 - k) + land(x, z) * k }
  if (x > STEPS.x0 && x < STEPS.x1) return stairs(z)
  if (z > -21.5) return x > 13 ? land(x, z) : FIRST
  if (x < -4.72 && z > -30.4) return z > -24.85 ? FIRST + 1.2 : CAGE - 0.45
  if (x < STEPS.x0) return z > -30.4 ? CAGE : z < -35.6 ? TOP : mound(x, z)
  return z > -23.5 ? 10.86 : z > -25 ? 11.41 : hill(x, z)
}
