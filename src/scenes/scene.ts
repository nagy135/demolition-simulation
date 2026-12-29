import type { Built } from '../build/builder'
import type { Blast, Camera, DustDomain, Look } from '../contracts'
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
  /** what the orbiting camera turns about at first, and how far it may go out */
  dust: DustDomain
  place: { kind: 'city' | 'industry' | 'suburb'; clear: { x: number; z: number } }
  /** runs in a worker: cuts the building into pieces */
  build(quality: number): Model
  /** runs on the page: everything the solver needs beyond the pieces */
  solver(model: Model): SolverOptions
}
