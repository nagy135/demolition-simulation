import type { Camera, Vec3 } from '../contracts'
import { mad, norm, sub } from '../math'
import { blank, type Film, type Point, type Switch } from './flow'

/** A film that is ready to be recorded, or to be changed first. */
export interface Template {
  id: string
  name: string
  /** one short line for the menu */
  blurb: string
  /** the pattern its moments are made for: it is chosen along with the film; without one any will do */
  pattern?: string
  film: Film
}

/** Where the camera is at a second of the film: its eye, what it looks at and the angle of view. With a `time` the film
 *  shows that moment of the simulation there; without one the moment follows from those before and after. */
const shot = (at: number, eye: Vec3, target: Vec3, fov: number, time?: number): Point => ({ at, camera: { eye, target, fov }, ...(time === undefined ? {} : { time }) })
/** The camera stays where it is while time goes on, or back: from which second of the film to which moment. */
const still = ({ eye, target, fov }: Camera, ...times: [at: number, time: number][]) => times.map(([at, time]) => shot(at, [...eye], [...target], fov, time))
/** At eye level, as on foot: where one stands, which way one looks (0 is towards the house, a quarter turn to the left is
 *  a half π) and how far up or down. */
const step = (at: number, x: number, y: number, z: number, yaw: number, pitch: number, time?: number, fov = 1.2): Point =>
  // what it turns about is close to the eye, so that a turn doesn't swing it into a wall
  shot(at, [x, y, z], [x - 0.2 * Math.cos(pitch) * Math.sin(yaw), y + 0.2 * Math.sin(pitch), z - 0.2 * Math.cos(pitch) * Math.cos(yaw)], fov, time)
/** From one place towards another, also turning about the eye: for films that go in and out of the rooms. */
const gaze = (at: number, eye: Vec3, target: Vec3, fov: number, time?: number): Point =>
  shot(at, eye, mad(eye, norm(sub(target, eye)), 0.2), fov, time)
/** On or off at first, then the other way round at each of these seconds. */
const switches = (on: boolean, ...at: number[]): Switch[] => [0, ...at].map((s, i) => ({ at: s, on: i % 2 ? !on : on }))
/** The points give the speed, so that the line has nothing to add. */
const film = (length: number, points: Point[], shown: Partial<Pick<Film, 'smoke' | 'charges'>> = {}): Film => ({ ...blank(length), points, ...shown })

/** By scene. The first charges of the house go off at 1.7 s, and at 9 s it lies there. In between every pattern has moments of
 *  its own. Straight down: the upper floor goes from 2.8 s on. Split in half: the cut runs from the ridge to the cellar until
 *  1.95 s, the outer sides go from 2.2 to 2.8 s, then the rooms tear apart until 4.2 s while the halves lean outwards.
 *  Tip forward: the upper front bursts from 2.3 s on, and from 3 to 3.5 s the rooms behind it lie open. */
export const TEMPLATES: Record<string, Template[]> = {
  hillside: [
    {
      id: 'through',
      pattern: 'drop',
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
        smoke: switches(true, 27.8),
      }),
    },
    {
      id: 'tour',
      pattern: 'rooms',
      name: 'Round and through the house',
      blurb: 'Up the steps, over the garden and through the rooms before it goes off, then in once more while room after room blows up',
      film: film(95, [
        // time all but stands still: from the street through the gate and up the steps
        gaze(0, [10.5, 3.2, 23.5], [1.4, 5.1, 2.2], 0.9, 0.1),
        gaze(3.4, [7.1, 1.9, 13], [4.6, 5, 0], 1.05),
        step(5.4, 6.75, 1.72, 7.6, 0.05, 0.1),
        step(6.2, 6.75, 1.8, 5.9, 0, 0.12),
        step(7.6, 6.75, 3.82, 2.8, 0, 0.06),
        step(8.8, 7, 3.86, -0.2, 0.05, 0.06),
        // along the side of the house to the entrance door
        step(10.4, 7.25, 5.42, -3.6, 0.65, -0.06),
        step(12.4, 7.2, 5.42, -5.2, 1.15, -0.08),
        // up the second flight, over the planter and out onto the lawn
        step(14.2, 7.7, 5.5, -7, 0.15, 0.06),
        step(16, 7.95, 7.6, -10, 0.25, 0),
        step(17.4, 7, 8.7, -11.4, 0.5, -0.04),
        step(19, 5.9, 9, -13, 0.4, -0.02),
        // up over the garden and once round: the steps, the aviary, the cedar, and then the house
        step(21.4, 5.2, 10.6, -16.2, 0.15, 0),
        step(24.4, 4.8, 12.8, -19, 0.75, -0.12),
        step(27.2, 4.2, 13.7, -20.3, 1.75, -0.16),
        gaze(29.8, [3.8, 13.8, -20.6], [0.8, 8, -8], 1),
        gaze(31.4, [3.4, 13.2, -20], [1.3, 7.9, -8], 0.98),
        // in at the back door, through the hall and the living room, and straight out of its window
        gaze(34.2, [2.45, 9.2, -15], [2.4, 8.3, -9], 1.1),
        step(35.8, 2.4, 8.45, -11.4, Math.PI, -0.05),
        step(37.6, 2.3, 8.42, -8.2, Math.PI, -0.06),
        step(39.4, 1.8, 8.42, -4.4, Math.PI, -0.06),
        step(41.2, 2.05, 8.42, -1.9, Math.PI, -0.05),
        step(42.2, 2.16, 8.42, 0, Math.PI, -0.04, 1),
        // outside it turns round to the house, where the charges show
        step(43.4, 2, 8.8, 4.4, 3.75, -0.04),
        step(44.9, 1, 9.8, 11, 5, -0.1, undefined, 1.05),
        gaze(46.8, [-0.4, 11, 17.8], [0, 6.2, -2], 0.86, 1.25),
        // now it goes off, in real time and in its smoke
        gaze(48.6, [-0.4, 11.1, 19], [0, 6.2, -2], 0.82, 1.6),
        gaze(56, [-0.8, 12, 21.5], [0, 5.4, -3], 0.8, 8.6),
        // the smoke goes, time runs back and the house gets up again
        gaze(57.4, [-0.9, 12, 21.5], [-0.2, 5.6, -3], 0.8, 9),
        gaze(61.6, [-2, 9, 10], [-2.4, 7.6, -3], 0.95, 1.62),
        // in at the other window while it goes off below: bedroom and bathroom
        step(63.4, -2.16, 8.44, 1.4, 0, -0.04, 1.68, 1.1),
        step(64.4, -2.16, 8.43, -0.2, 0.05, -0.05, 1.71),
        step(66.2, -2.35, 8.42, -2.4, 0.5, -0.08, 1.8),
        step(67.7, -3.45, 8.42, -3.8, 0.2, -0.1, 1.88),
        step(69.6, -3.72, 8.4, -5.3, 0.05, -0.16, 1.98),
        step(71.4, -3.72, 8.38, -5.75, -0.35, -0.14, 2.08),
        // through the other door into the kitchen, where the cupboards come off the wall
        step(72.8, -2.9, 8.35, -5.76, -0.75, -0.12, 2.2),
        step(74.8, -2, 8.27, -5.7, -0.6, -0.14, 2.36),
        step(76.6, -0.9, 8.12, -5.6, -1.3, -0.1, 2.5),
        // past the dining table into the living room, and out as its front goes
        step(78.2, 1.05, 7.95, -5.6, -1.95, -0.08, 2.63),
        step(79.8, 1.72, 7.8, -4.3, -2.8, -0.06, 2.76),
        step(81.4, 2, 7.75, -2.4, -3.12, 0, 2.87),
        step(82.7, 2.16, 7.85, -0.2, -3.14, 0, 2.96),
        step(83.9, 1.9, 8.4, 4.4, -3.75, -0.04, 3.02),
        // round once more: the rest comes down in clear air
        step(85.4, 1, 9.6, 10.6, -5, -0.12, 3.1, 1.05),
        gaze(87.2, [0, 10.6, 16.5], [0, 6.2, -2], 0.9, 3.3),
        gaze(89.4, [-0.3, 11.1, 18], [0, 5.8, -2], 0.86, 4.4),
        gaze(95, [-0.8, 11.8, 20], [0, 5, -3], 0.84, 9.8),
      ], {
        charges: switches(false, 45, 51.4), // until the first ones go off
        smoke: switches(true, 56.2), // gone before time turns round
      }),
    },
    {
      id: 'split',
      pattern: 'split',
      name: 'Through the split',
      blurb: 'The cut and the fall from outside, then back in time and into a bedroom while it tears apart',
      film: film(54, [
        // from the street to the middle of the front, where the charges show from the ridge to the cellar
        shot(0, [12, 3, 24.6], [1.4, 5.1, 2.2], 0.86, 0.2),
        shot(3.4, [-0.4, 9, 15.5], [-0.4, 7.6, -2], 0.86, 1.3),
        shot(4.6, [-0.4, 9.2, 14.6], [-0.4, 7.7, -2], 0.86, 1.69),
        // the cut runs down, in slow motion, then the outer sides go
        shot(8, [-0.4, 9.6, 13.4], [-0.4, 7.7, -2], 0.86, 2),
        shot(11, [-0.4, 10.2, 13.2], [-0.4, 7.7, -2.4], 0.88, 2.9),
        // up over the gap while the halves lean apart, the chimney alone between them
        shot(14.5, [-0.4, 15, 11.5], [-0.4, 7.4, -3], 0.9, 4.2),
        shot(18.5, [-0.4, 19, 8.5], [-0.4, 6, -4], 0.9, 6),
        // back to the front, where the smoke goes, and with it the time that has passed
        shot(22, [-0.2, 13, 16], [-0.2, 6.4, -4], 0.92, 9),
        shot(23.4, [-0.2, 12.8, 16], [-0.2, 6.4, -4], 0.92, 9.3),
        shot(27.4, [-0.4, 10.4, 14.6], [-0.4, 7.4, -3], 0.9, 1.3),
        shot(28.2, [-0.4, 10.3, 14.4], [-0.4, 7.4, -3], 0.9, 1.6),
        // it falls once more in clear air. Not before all charges are through does the camera go in at the upper window
        shot(31.6, [-0.9, 9.6, 11.5], [-0.9, 7.8, -3], 0.92, 2.35),
        shot(33.8, [-1.95, 8.7, 4.6], [-2.4, 8, -3.4], 1, 2.85),
        // through the middle of a pane, here and on the way out
        shot(35.2, [-2.2, 8.5, 0.4], [-2.75, 7.95, -4.6], 1.15, 3),
        shot(35.6, [-2.22, 8.5, -0.2], [-2.8, 7.95, -5], 1.2, 3.03),
        shot(36.2, [-2.75, 8.5, -0.6], [-2.85, 7.9, -5], 1.25, 3.08),
        // the wall behind the bed cracks, the door leaves its frame, the floor tilts
        shot(42.2, [-2.9, 8.45, -0.8], [-2.7, 7.75, -5], 1.25, 3.95),
        // out again before the ceiling comes down, and the rest from outside
        shot(43, [-2.76, 8.2, 0], [-2.65, 7.6, -4.6], 1.2, 4.03),
        shot(43.8, [-2.5, 8.4, 2.8], [-2.5, 7.7, -3], 1.05, 4.12),
        shot(46, [-0.8, 11, 12.5], [-0.6, 7, -3.5], 0.92, 4.9),
        shot(49, [-0.2, 12.8, 16], [-0.2, 6, -4], 0.92, 6.8),
        shot(54, [-0.2, 12.8, 16], [-0.2, 5.8, -4], 0.92, 10.4),
      ], {
        charges: switches(false, 2.4, 4.7), // until the first ones go off
        smoke: switches(true, 22), // gone before time turns round
      }),
    },
    {
      id: 'rooms',
      pattern: 'tip',
      name: 'Rooms laid open',
      blurb: 'The fall in its smoke from afar, then back in time into the rooms while they break, and out to see them from the front',
      film: film(66, [
        // far off in front, above the street: the charges show, then all of it in real time and in its smoke
        gaze(0, [6, 13.5, 27], [0.4, 6.2, -2], 0.72, 0.2),
        gaze(3.4, [3.4, 12.4, 23.5], [0, 6.2, -2], 0.72, 1.6),
        gaze(10, [-1.6, 12, 21.5], [-0.2, 5.8, -3], 0.74, 8.2),
        // the smoke goes and time runs back: the house gets up again while the camera comes closer
        gaze(11.6, [-2.4, 11.6, 20], [-0.4, 6, -3], 0.76, 8.7),
        gaze(15.4, [-2.5, 7.9, 9], [-2.3, 6.8, -3], 0.92, 3.4),
        // in where the bedroom has no wall yet: it closes behind, and the wardrobe stands up
        gaze(17.2, [-2.6, 7.6, 2.4], [-2.6, 7.1, -3.4], 1.1, 3.05),
        gaze(18.6, [-2.8, 7.85, -0.7], [-2.6, 7.45, -4.4], 1.25, 2.92),
        gaze(22, [-2.9, 8.5, -0.95], [-2, 7.9, -4.4], 1.25, 1.75),
        // through the door and past the tree into the living room
        step(23.8, -2.4, 8.46, -1.3, -1.45, -0.08, 1.45),
        step(25.2, -0.84, 8.42, -1.45, -1.55, -0.08),
        step(26.6, 0.7, 8.42, -2.2, -1.75, -0.08),
        step(28.2, 1.7, 8.42, -3.4, -2.6, -0.12),
        step(29.6, 1.9, 8.42, -3.75, -3.35, -0.12, 1.69, 1.25),
        // there it breaks all around, in slow motion: first the wall to the bedroom, then the front
        step(32.6, 1.9, 8.42, -3.75, -3.5, -0.12, 2.22, 1.25),
        step(36.6, 1.95, 8.42, -3.65, -3.2, -0.12, 2.65, 1.25),
        step(39.4, 2.1, 8.1, -3.2, -3.15, -0.12, 2.95, 1.25),
        // out where the window was, and round
        step(41.4, 2.4, 7.3, -0.6, -3.2, -0.1, 3.03),
        step(42.6, 2.7, 7.35, 2.2, -3.7, -0.12, 3.08, 1.15),
        step(44, 3.6, 7.5, 5.4, -4.9, -0.14, 3.14, 1.05),
        // time all but stands still: the rooms side by side, like a doll's house
        gaze(45.6, [4, 7.1, 6.4], [0.9, 6, -3], 1, 3.2),
        gaze(48, [2.6, 6.9, 4.2], [1.5, 5.9, -3], 1, 3.26),
        gaze(52, [-1.8, 6.9, 4.4], [-2, 5.9, -3], 1, 3.34),
        gaze(55, [0.6, 7.8, 9], [-0.2, 6, -3], 0.92, 3.45),
        // far off once more, and the rest comes down in clear air
        gaze(58.6, [2.6, 11.4, 21.5], [0, 6, -3], 0.74, 4.3),
        gaze(66, [-1.5, 12, 23], [-0.2, 5.6, -3], 0.74, 11.5),
      ], {
        charges: switches(false, 1.4, 4), // until the first ones go off
        smoke: switches(true, 10.2), // gone before time turns round
      }),
    },
    {
      id: 'workshop',
      name: 'Into the workshop',
      blurb: 'On foot through the gate, past the mosaic into the pottery, and the house falls outside its window',
      film: film(56, [
        // from the street through the gate, up the steps and along the front of the house
        step(0, 6.2, 1.64, 16, -0.05, 0.12, 0.1),
        step(4, 6.7, 1.7, 9, 0, 0.12),
        step(6.2, 6.7, 1.7, 6, 0, 0.12),
        step(8.6, 6.7, 3.82, 2.9, 0.05, 0.05),
        step(9.8, 6.55, 3.82, 1.5, 0.6, -0.04),
        step(11.5, 5.2, 3.82, 0.85, 1.4, -0.08),
        step(16.5, -4.6, 3.82, 0.78, 1.5, -0.1),
        // down the passage to the mosaic, a look up the steps to the patio, then round to the white door
        step(18.7, -6.0, 3.82, -0.3, 0.1, -0.12),
        step(21, -6.15, 3.34, -2.25, 0.05, -0.1),
        step(23.3, -6.5, 3.34, -2.6, 1.05, 0.02),
        step(25.8, -7.5, 3.34, -2.68, 2.85, -0.1),
        // over the threshold, down into the kitchen: sink, kiln, sea
        step(28, -7.72, 3.34, -1.7, 3.35, -0.25),
        step(30.2, -8.35, 3.2, -1.38, 3.5, -0.3),
        step(32, -9.35, 2.62, -1.1, 3.85, -0.2),
        step(34.2, -9.35, 2.62, 0.7, 4.7, -0.12),
        step(36.6, -9.3, 2.62, 1.2, 5.9, -0.12),
        step(38.4, -9.4, 2.62, 1.15, 7.1, -0.05),
        step(40.4, -9.6, 2.75, 1.6, 8.9, 0),
        // up to the studio, and to the window
        step(42.4, -9.6, 3.5, 2.9, 9.55, -0.1),
        step(44.6, -9.35, 3.5, 4.1, 10.1, -0.08, 1.2),
        step(46.4, -8.6, 3.5, 4.1, 11.15, 0.02, 1.7),
        // in slow motion until the cloud is at the panes
        step(48, -7.85, 3.42, 4.05, 11.3, 0.1, 2.2, 1.3),
        step(53, -7.8, 3.42, 4.05, 11.27, 0.07, 3.25, 1.3),
        step(56, -7.8, 3.42, 4.05, 11.25, 0.06, 6, 1.3),
      ], { charges: switches(false) }),
    },
  ],
}
