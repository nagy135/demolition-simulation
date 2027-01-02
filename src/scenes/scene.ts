import type { Built } from '../build/builder'
import type { Blast, Camera, DustDomain, Engine, Fallout, Look, Section } from '../contracts'
import type { SolverOptions } from '../physics/solver'

export interface Model {
  built: Built
  blasts: Blast[]
  /** bodies that need to be found again, such as the ball of the crane */
  marks?: Record<string, number>
  /** the pieces from this one on stand further off and don't count for the size of the building */
  aside?: number
  /** it isn't brought down but puts itself up, see growth.ts: nothing is simulated then */
  growth?: Float32Array<ArrayBuffer>
}

/** One of several ways to bring the building down. */
export interface Pattern {
  id: string
  name: string
  /** one short line for the menu */
  blurb: string
  /** its own shots of the led camera */
  film?: [number, string][]
  /** views of the building that are somewhere else with this pattern */
  views?: Record<string, Camera>
  /** it takes down more than the building: what else belongs to it is missing in the surroundings */
  razes?: boolean
  /** something comes from across the street: nothing stands in its way there */
  lane?: boolean
  /** what is heard before it hits */
  engine?(): Engine
}

/** One building and how it comes down. */
export interface Demolition {
  id: string
  name: string
  /** one short sentence for the menu */
  blurb: string
  /** length of the recording */
  seconds: number
  look: Look
  /** the first one is what a visitor sees unless asked otherwise */
  patterns?: Pattern[]
  /** the first one is where the film starts */
  views: Record<string, Camera>
  /** shots of the led camera: from which second on it stands where; otherwise every view gets its turn */
  film?: [number, string][]
  /** the air that carries the dust */
  dust: DustDomain
  fallout: Fallout
  place: { kind: 'city' | 'industry' | 'suburb' | 'hillside'; clear: { x: number; z: number } }
  /** what a cross section goes through; otherwise all of the building, down to the ground */
  section?: Section
  /** height of the ground where it isn't level: a camera doesn't fly into it */
  earth?: (x: number, z: number) => number
  /** runs in a worker: cuts the building into pieces */
  build(quality: number, pattern?: string): Model
  /** runs on the page: everything the solver needs beyond the pieces */
  solver(model: Model): SolverOptions
}

/** How the surroundings differ for this pattern. */
export const site = (scene: Demolition, pattern?: string) => { const p = scene.patterns?.find(p => p.id === pattern); return { razed: !!p?.razes, lane: !!p?.lane } }
