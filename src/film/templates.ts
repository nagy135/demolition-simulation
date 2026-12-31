import type { Camera, Vec3 } from '../contracts'
import { blank, type Film, type Point, type Switch } from './flow'

/** A film that is ready to be recorded, or to be changed first. */
export interface Template {
  id: string
  name: string
  /** one short line for the menu */
  blurb: string
  film: Film
}

/** Where the camera is at a second of the film: its eye, what it looks at and the angle of view. With a `time` the film
 *  shows that moment of the simulation there; without one the moment follows from those before and after. */
const shot = (at: number, eye: Vec3, target: Vec3, fov: number, time?: number): Point => ({ at, camera: { eye, target, fov }, ...(time === undefined ? {} : { time }) })
/** The camera stays where it is while time goes on, or back: from which second of the film to which moment. */
const still = ({ eye, target, fov }: Camera, ...times: [at: number, time: number][]) => times.map(([at, time]) => shot(at, [...eye], [...target], fov, time))
/** On or off at first, then the other way round at each of these seconds. */
const switches = (on: boolean, ...at: number[]): Switch[] => [0, ...at].map((s, i) => ({ at: s, on: i % 2 ? !on : on }))
/** The points give the speed, so that the line has nothing to add. */
const film = (length: number, points: Point[], shown: Partial<Pick<Film, 'smoke' | 'charges'>> = {}): Film => ({ ...blank(length), points, ...shown })

/** By scene. The charges of the house go off from 1.7 s on, those of its upper floor from 2.8 s on; at 9 s it lies there. */
export const TEMPLATES: Record<string, Template[]> = {
  hillside: [
    {
      id: 'through',
      name: 'Through the explosion',
      blurb: 'In through the window, round to the garden, then back in time and once more without the smoke',
      film: film(42, [
        // from the street up to the house, where the charges show and then go off
        shot(0, [12, 3, 24.6], [1.4, 5.1, 2.2], 0.86, 0.2),
        shot(2.6, [-1.4, 7.8, 13.6], [-1.6, 5.8, -1], 0.8),
        shot(3.9, [-1.7, 7.5, 11.8], [-1.7, 5.7, -1], 0.8, 1.74),
        shot(6.3, [-2.2, 6.9, 8], [-2, 5.4, -1], 0.85, 1.95),
        // through the window into the living room, in slow motion
        shot(7.5, [-2.6, 5.6, 0], [-1.4, 5.1, -4], 1.05, 2),
        shot(8.5, [-4.2, 5.4, -0.9], [-1, 4.9, -3.5], 1.1, 2.06),
        shot(11.9, [-4.1, 5.3, -1.3], [-1, 4.8, -3.4], 1.1, 2.36),
        // out at the corner and round the house, which hangs in the air
        shot(13.5, [-12, 10, 8], [-0.5, 6, -4], 0.95, 2.5),
        shot(15.1, [-18.5, 15, -6], [0, 6, -4.5], 0.9),
        shot(16.7, [-9, 15.5, -18.5], [0.5, 7, -6], 0.92),
        // from the garden: the upper floor goes, and the house comes down
        shot(18.3, [1.5, 13.4, -20], [0.8, 7, -6], 0.95, 3.05),
        shot(22.3, [6.9, 13.3, -20.6], [1.4, 6.6, -7], 0.92, 5.6),
        // over the neighbour's roof to the front, where the rubble lies
        shot(24.3, [22, 18, -10], [0, 5, -4], 0.85),
        // there it all runs backwards, and then falls once more
        ...still({ eye: [1, 11, 16.5], target: [0, 5, -4], fov: 0.92 }, [26.8, 9], [29.2, 9.3], [33.6, 1.2], [42, 9.6]),
      ], {
        charges: switches(false, 2.4, 4.3), // until the first ones go off
        // gone before time turns round: the house rises and falls again in clear air
        smoke: switches(true, 28.2),
      }),
    },
  ],
}
