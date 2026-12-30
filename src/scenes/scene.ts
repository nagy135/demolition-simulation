import type { Built } from '../build/builder'
import type { Blast, Camera, DustDomain, Fallout, Look } from '../contracts'
import type { SolverOptions } from '../physics/solver'

export interface Model {
  built: Built
  blasts: Blast[]
  /** bodies that need to be found again, such as the ball of the crane */
  marks?: Record<string, number>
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
  /** the first one is where the film starts */
  views: Record<string, Camera>
  /** shots of the led camera: from which second on it stands where; otherwise every view gets its turn */
  film?: [number, string][]
  /** the air that carries the dust */
  dust: DustDomain
  fallout: Fallout
  place: { kind: 'city' | 'industry' | 'suburb' | 'hillside'; clear: { x: number; z: number } }
  /** height of the ground where it isn't level: a camera doesn't fly into it */
  earth?: (x: number, z: number) => number
  /** runs in a worker: cuts the building into pieces */
  build(quality: number): Model
  /** runs on the page: everything the solver needs beyond the pieces */
  solver(model: Model): SolverOptions
}
