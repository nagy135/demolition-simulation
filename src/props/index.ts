import type { MeshData, Vec3 } from '../contracts'
import { city as makeCity } from './city'
import { hillside as makeHillside } from './hillside'
import { industry as makeIndustry } from './industry'
import { suburb as makeSuburb } from './suburb'

/** Solid box, half sizes, turned about y (positive yaw turns +x towards -z): debris bounces off these. */
export interface Collider { c: Vec3; h: Vec3; yaw: number }
export interface Place {
  mesh: MeshData
  colliders: Collider[]
  doors?: { offset: number; closed: ArrayBuffer; open: ArrayBuffer; /** where the door of the garage lies, unless it is blown up with the rest */ garage?: number }
}
export interface PlaceOptions { /** without what the demolition takes along */ razed?: boolean; /** with a free run-up across the street */ lane?: boolean; clear: { x: number; z: number }; seed?: number }

/** Town centre for the hotel. The open square lies at +z. */
export const city = (opts: PlaceOptions): Place => makeCity(opts)
/** Works yard for the silo tower, which falls towards +x: nothing tall in x = 0..95, |z| < 16. */
export const industry = (opts: PlaceOptions): Place => makeIndustry(opts)
/** Residential streets for the brick house. The street passes at +z, the crane stands at about x = -16. */
export const suburb = (opts: PlaceOptions): Place => makeSuburb(opts)
/** A street at the foot of a wooded slope for the orange house, which stands at z = -9..0 above its terrace. */
export const hillside = (opts: PlaceOptions): Place => makeHillside(opts)

export { CRANE, craneBase, craneUpper, wreckingBall } from './machines'
