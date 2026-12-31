import { noise } from '../geo'
import { smooth, type P2 } from './kit'

// The plot of the orange house in metres. x to the right seen from the street, z towards it, the front of the house at
// z = 0 between x = -5.3 and 5.3, the street at y = 0. Heights follow from counting the steps in photographs.

/** terrace in front, side entrance (and ground floor), landing above it, court behind the house, lawn */
export const TERRACE = 2.18, ENTRY = 3.78, LANDING = 5.68, COURT = 6.58, LAWN = 7.34
/** first terrace, bird cages, raised beds, garden house */
export const FIRST = 9.4, CAGE = 11.46, BEDS = 14, TOP = 16.4
/** shop, and the low walls with beds in front of the first terrace */
export const PAD = 8.0, TIER = 8.2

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
/** Left of the house: a passage beside the garage leads down to a door, behind it a small patio at the foot of old steps. */
export const PATIO = 3.4, NICHE = 1.7, GARAGE = { x0: -10.32, x1: -7.05, z0: -3.2, z1: 8.01 }, DAISY = -6.9
/** Recess in the patio for the stairs down to the garage's rear door. */
export const GARAGE_STEPS = { x0: -8.2, x1: -7.12, top: -5.75, foot: -3.95, low: TERRACE + 0.02, n: 7 }
/** The tiled passage turns left at the mosaic, then out through the rear door. */
export const TUNNEL = { front: -2.05, back: GARAGE.z0 + 0.1, left: GARAGE_STEPS.x0, jamb: -8.1, hinge: -7.25, run: 0.22, n: 3 }
export function tunnelFloor(x: number, ramp = false) {
  const step = (GARAGE.x1 - x) / TUNNEL.run
  const up = ramp ? step + 0.5 : Math.floor(step) + 1
  return NICHE + (GARAGE_STEPS.low - NICHE) * Math.max(0, Math.min(1, up / TUNNEL.n))
}
/** Ground follows the treads. For walking, join their centres with a smooth ramp. */
export function garageSteps(z: number, ramp = false) {
  const { top, foot, low, n } = GARAGE_STEPS, run = (foot - top) / (n - 1)
  const step = (z - top) / run
  const down = ramp ? step + 0.5 : Math.floor(step) + 1
  return PATIO + (low - PATIO) * Math.max(0, Math.min(1, down / n))
}
/** The old steps from the lawn down along the left boundary. */
export const OLD = { x0: -9.7, x1: -8.55, z0: -6.6, z1: -12.9, low: PATIO }
export const old = (z: number) => (z > OLD.z0 ? OLD.low : z < OLD.z1 ? LAWN : OLD.low + ((LAWN - OLD.low) * (OLD.z0 - z)) / (OLD.z0 - OLD.z1))

/** Vegetable bed behind the house, held by a parapet along the path at the wall. */
export const BED = { x0: -8.4, x1: -0.06, z0: -11.56, z1: -9.85, path: 4.25 }
export const veg = (x: number, z: number) => {
  const t = (x - BED.x0) / (BED.x1 - BED.x0), k = Math.min(1, Math.max(0, (z - BED.z0) / (BED.z1 - BED.z0)))
  const top = 6.62 + 0.5 * t, foot = 5.72 + 0.75 * smooth(0, 1, t)
  return top + (foot - top) * k + 0.03 * noise(x * 1.7, z * 1.7, 4)
}
/** Planting left of the house, held above the patio by a wall. */
export const slope = (x: number, z: number) => 4.72 + 0.3 * smooth(DAISY, -9.8, z) + 0.05 * noise(x * 1.4, z * 1.4, 7)

/** Height of the land outside the plot. */
export function land(x: number, z: number): number {
  if (z > 18.2) return 1.3 * smooth(18.2, 24.5, z) - 5 * smooth(70, 320, z)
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
/** Height of the ground anywhere, 0 inside the cellar of the house. */
export function ground(x: number, z: number): number {
  if (x < PLOT.x0 || x > PLOT.x1 || z < PLOT.z0 || z > PLOT.z1) return land(x, z)
  if (z > 3.0 || (z > 2.4 && (x < 5.63 || x > RIGHT + 0.24))) return x > 8.2 && z < 2.6 ? 1.72 : 0
  if (Math.abs(x) < 5.3 && z < 0 && z > -9) return 0
  if (x > -0.06 && x < 5.3 && z <= -9 && z > -11.3) return COURT
  if (x >= GARAGE_STEPS.x0 && x <= GARAGE_STEPS.x1 && z >= GARAGE_STEPS.top && z <= GARAGE.z0) return garageSteps(z)
  if (x < -5.3 && z > DAISY && z < 0) {
    if (z <= GARAGE.z0) return PATIO
    if (x < GARAGE.x1) return x >= TUNNEL.left && z <= TUNNEL.front ? tunnelFloor(x) : 0
    // The three steps down to the mosaic.
    return TERRACE + (NICHE - TERRACE) * Math.max(0, Math.min(3, Math.floor((TUNNEL.front - z) / 0.3) + 3)) / 3
  }
  if (z > -3.5) return x > right(z) + 0.24 ? land(x, z) : z < -0.2 && x > 5.3 && x < 6.45 ? TERRACE + 0.8 : z < -0.2 && x > 5.3 ? TERRACE + ((ENTRY - TERRACE) * (-0.2 - z)) / 3.3 : TERRACE
  if (z > -11.7) {
    if (x > 5.3) {
      if (x > right(z) + 0.24) return z < -11.6 ? LAWN : land(x, z)
      if (z > -7) return ENTRY
      if (x < 6.2) return COURT
      const r = right(z)
      return x > r - 1.1 ? (z > -10.4 ? ENTRY + ((LANDING - ENTRY) * (-7 - z)) / 3.4 : LANDING) : z > -10.4 ? LANDING + 0.2 : LANDING + ((COURT - LANDING) * (r - 1.1 - x)) / Math.max(0.1, r - 7.3)
    }
    if (x < OLD.x1) return old(z)
    if (z > -9) return slope(x, z)
    if (z > BED.z1) return x < -5.3 ? slope(x, z) : BED.path
    return veg(x, z)
  }
  if (x < OLD.x1 && z > -14.6) return old(z)
  if (z > -13.3 && x > -1.05 && x < 6.3) return x > 2.6 && x < 4.9 && z < -12.35 ? COURT + 0.8 : z < -12.3 ? COURT + ((LAWN - COURT) * (-12.3 - z)) : COURT
  if (z > -18.4) return (x < -4.4 && z < -15.2) || (x < -2.9 && z < -16.6) ? PAD : z < -16.9 && x > -2.9 && (x < STEPS.x0 || x > STEPS.x1) ? TIER - 0.14 : z < -16.9 && x > STEPS.x0 && x < STEPS.x1 ? stairs(z) : LAWN
  if (z < -35.6 && x < 7.9) { const k = Math.max(smooth(-43, -45, z), smooth(-8.5, -10.4, x)); return (TOP + 1.2 * smooth(-39.6, -44, z)) * (1 - k) + land(x, z) * k }
  if (x > STEPS.x0 && x < STEPS.x1) return stairs(z)
  if (z > -21.5) return x > 13 ? land(x, z) : FIRST
  if (x < -4.72 && z > -30.4) return z > -24.85 ? FIRST + 1.2 : CAGE - 0.45
  if (x < STEPS.x0) return z > -30.4 ? CAGE : z < -35.6 ? TOP : mound(x, z)
  return z > -23.5 ? 10.86 : z > -25 ? 11.41 : hill(x, z)
}
