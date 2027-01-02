import type { Camera, Vec3 } from '../contracts'
import { mad, norm, sub } from '../math'
import { blank, type Cut, type Film, type Point, type Switch } from './flow'

/** A film that is ready to be recorded, or to be changed first. */
export interface Template {
  id: string
  /** that of its pattern, if it is the one for it */
  name: string
  /** one short line for the menu */
  blurb: string
  /** the pattern its moments are made for: it is chosen along with the film */
  pattern: string
  film: Film
}

/** Where the camera is at a second of the film: its eye, what it looks at and the angle of view. With a `time` the film
 *  shows that moment of the simulation there; without one the moment follows from those before and after. */
const shot = (at: number, eye: Vec3, target: Vec3, fov: number, time?: number): Point => ({ at, camera: { eye, target, fov }, ...(time === undefined ? {} : { time }) })
/** At eye level, as on foot: where one stands, which way one looks (0 is towards the house, a quarter turn to the left is
 *  a half π) and how far up or down. */
const step = (at: number, x: number, y: number, z: number, yaw: number, pitch: number, time?: number, fov = 1.2): Point =>
  // what it turns about is close to the eye, so that a turn doesn't swing it into a wall
  shot(at, [x, y, z], [x - 0.2 * Math.cos(pitch) * Math.sin(yaw), y + 0.2 * Math.sin(pitch), z - 0.2 * Math.cos(pitch) * Math.cos(yaw)], fov, time)
/** From one place towards another, turning about the eye: for films that go in and out of the rooms. */
const gaze = (at: number, eye: Vec3, target: Vec3, fov: number, time?: number): Point =>
  shot(at, eye, mad(eye, norm(sub(target, eye)), 0.2), fov, time)
/** On a circle about a place: how far round (0 is in front of the house, 90 on its right), how high, both in degrees, and
 *  how far away. Two in a row less than half a turn apart. */
const round = (at: number, target: Vec3, turn: number, height: number, away: number, fov: number, time?: number): Point => {
  const a = (turn * Math.PI) / 180, h = (height * Math.PI) / 180
  return shot(at, mad(target, [Math.sin(a) * Math.cos(h), Math.sin(h), Math.cos(a) * Math.cos(h)], away), [...target], fov, time)
}
/** On or off at first, then the other way round at each of these seconds. */
const switches = (on: boolean, ...at: number[]): Switch[] => [0, ...at].map((s, i) => ({ at: s, on: i % 2 ? !on : on }))
/** Where the cross section is at these seconds: x in metres, as the box of the house has it. */
const open = (...to: [at: number, x: number][]): Cut[] => to.map(([at, x]) => ({ at, share: (27 - x) / 37.2 }))
/** The points give the speed, so that the line has nothing to add. */
const film = (length: number, points: Point[], shown: Partial<Pick<Film, 'smoke' | 'charges' | 'fluid' | 'cut'>> = {}): Film => ({ ...blank(length), points, ...shown })

/** By scene. The house has one for each pattern, with its name and in the same order, and then
 *  a flight over the neighbourhood and one in which the house is cut open. The first charges go off at 1.7 s, and at
 *  9 s it lies there; in between every pattern has moments of its own, which its film is built around. */
export const TEMPLATES: Record<string, Template[]> = {
  hillside: [
    {
      id: 'drop',
      pattern: 'drop',
      name: 'Straight down',
      blurb: 'In through the window as it goes off, then back in time and once more from the workshop',
      film: film(70, [
        // from the street up to the house, where the charges show and then go off
        gaze(0, [12, 3, 24.6], [1.4, 5.1, 2.2], 0.86, 0.2),
        gaze(2.6, [-1.4, 7.8, 13.6], [-1.6, 5.8, -1], 0.8),
        gaze(3.9, [-1.7, 7.5, 11.8], [-1.7, 5.7, -1], 0.8, 1.74),
        gaze(6.3, [-2.2, 6.9, 8], [-2, 5.4, -1], 0.85, 1.95),
        // through the window into the study, in slow motion
        gaze(7.5, [-2.6, 5.6, 0], [-1.4, 5.1, -4], 1.05, 2),
        gaze(8.5, [-4.2, 5.4, -0.9], [-1, 4.9, -3.5], 1.1, 2.06),
        gaze(11.9, [-4.1, 5.3, -1.3], [-1, 4.8, -3.4], 1.1, 2.36),
        // out at the corner and round the house, which hangs in the air
        gaze(13.5, [-12, 10, 8], [-0.5, 6, -4], 0.95, 2.5),
        gaze(15.1, [-18.5, 15, -6], [0, 6, -4.5], 0.9),
        gaze(16.7, [-9, 15.5, -18.5], [0.5, 7, -6], 0.92),
        // from the garden: the upper floor goes, and the house comes down
        gaze(18.3, [1.5, 13.4, -20], [0.8, 7, -6], 0.95, 3.05),
        gaze(22.3, [6.9, 13.3, -20.6], [1.4, 6.6, -7], 0.92, 5.6),
        // over the neighbour's roof to the front, where the rubble lies
        gaze(24.3, [22, 18, -10], [0, 5, -4], 0.85),
        gaze(26.8, [1, 11, 16.5], [0, 5, -4], 0.92, 9),
        gaze(28.4, [0.4, 10.8, 16.2], [0, 5, -4], 0.92, 9.2),
        // time runs back, and down to the terrace while the house gets up again
        gaze(31.4, [-2.6, 7.6, 10], [-1.6, 6, -2], 0.95, 3.4),
        gaze(33.6, [-4.7, 4.2, 2.2], [-5.6, 3.6, -3], 1.15, 1.2),
        // down the passage to the mosaic and through the white door into the pottery
        step(35.4, -6, 3.82, -0.3, 0.1, -0.12),
        step(37.2, -6.15, 3.34, -2.25, 0.3, -0.1),
        step(38.8, -6.6, 3.34, -2.62, 1.5, -0.02),
        step(40.4, -7.5, 3.34, -2.68, 2.85, -0.1),
        step(41.8, -7.72, 3.34, -1.7, 3.3, -0.25),
        step(43.3, -8.35, 3.2, -1.38, 3.4, -0.25),
        step(44.8, -9.35, 2.7, -1.1, 3.4, -0.12),
        step(46.6, -9.5, 2.7, 0.6, 3.25, 0.04),
        // up to the studio, and to the window
        step(47.9, -9.7, 3.4, 1.4, 3.3, 0.02),
        step(49.4, -9.6, 3.93, 2.5, 3.6, -0.1),
        step(50.8, -9.4, 3.93, 3.6, 4.3, -0.1, 1.2),
        step(52.2, -8.6, 3.84, 3.95, 4.87, 0, 1.7),
        // in slow motion until the cloud is at the panes
        step(53.6, -7.85, 3.7, 3.92, 5.02, 0.1, 2.1, 1.3),
        step(58.8, -7.8, 3.7, 3.92, 4.99, 0.07, 3.25, 1.3),
        step(61, -7.8, 3.7, 3.92, 4.97, 0.06, 5.2, 1.3),
        // out through it as the cloud clears, and up to see what is left
        step(62.8, -6, 4, 5, 5.05, 0.02, 6.6, 1.2),
        gaze(65.4, [-3.4, 7.6, 12], [-0.6, 4.6, -3], 0.98, 8.4),
        gaze(70, [0.6, 11.5, 17.5], [0, 4.6, -4], 0.9, 10.4),
      ], {
        charges: switches(false, 2.4, 4.3), // until the first ones go off
        // gone inside the study and before time turns round, back in time for the window
        smoke: switches(true, 6, 12.2, 27.1, 48, 60.6),
      }),
    },
    {
      id: 'rooms',
      pattern: 'rooms',
      name: 'Room by room',
      blurb: 'Backwards through rooms that put themselves together, then round the house with the blasts',
      film: film(60, [
        // the rubble, at once in reverse: the house gets up and lets the camera in at its last window
        gaze(0, [-0.6, 10.8, 19], [0, 4.6, -3], 0.86, 8.6),
        gaze(1.4, [-0.4, 10.7, 18.6], [0, 4.8, -3], 0.86, 8.2),
        gaze(5.4, [1.2, 9.6, 10.6], [1.6, 7.6, -2], 0.95, 3.2),
        step(7, 1.95, 8.4, 4.4, -0.02, -0.05, 3.02),
        // living room, dining table and kitchen, each just as its charges take themselves back
        step(8.6, 2.16, 7.88, -0.2, 0, -0.04, 2.95),
        step(10.2, 2, 7.8, -2.4, 0.1, -0.06, 2.85),
        step(11.8, 1.72, 7.85, -4.3, 0.55, -0.08, 2.72),
        step(13.4, 1.05, 7.98, -5.6, 1.4, -0.08, 2.58),
        step(15.2, -0.9, 8.14, -5.6, 1.5, -0.08, 2.42),
        step(17, -2, 8.28, -5.7, 1.05, -0.1, 2.26),
        step(18.6, -2.9, 8.36, -5.76, 1.5, -0.1, 2.14),
        // bathroom and bedroom, and out at the first window before anything has happened
        step(20.4, -3.72, 8.38, -5.75, 1.9, -0.14, 2.02),
        step(22, -3.72, 8.4, -5.3, 2.9, -0.12, 1.93),
        step(23.6, -3.45, 8.42, -3.8, 3.3, -0.08, 1.84),
        step(25.2, -2.35, 8.42, -2.4, 3.05, -0.06, 1.76),
        step(26.8, -2.16, 8.43, -0.2, 3.14, -0.04, 1.69),
        step(27.6, -2.16, 8.6, 1.8, 3.4, -0.04, 1.63),
        step(28.6, -2.6, 9.1, 5.6, 4.9, -0.08, 1.6),
        gaze(29.7, [-3.8, 9.6, 9.8], [-2.2, 7.8, -2], 0.95, 1.6),
        // forwards: round the house in step with the charges, bedroom, bathroom, kitchen, dining room, living room
        gaze(31, [-6, 9.8, 10.6], [-3, 7.8, -2], 0.95, 1.7),
        gaze(33.4, [-13.5, 10.6, 3], [-4, 8, -3.4], 0.92, 1.84),
        gaze(35.8, [-15, 12.4, -8], [-4.4, 8.2, -6.2], 0.9, 2),
        gaze(38.2, [-7, 14.4, -18.4], [-2, 8, -8], 0.92, 2.2),
        gaze(40.6, [4.5, 13.8, -20], [0.8, 8, -8], 0.92, 2.42),
        gaze(43, [15.6, 14.6, -11], [3, 8, -5], 0.9, 2.62),
        gaze(45.2, [16.4, 13, 2], [4, 8, -2.5], 0.88, 2.78),
        gaze(47.4, [8, 11, 14.6], [1.6, 7.6, -1], 0.88, 2.96),
        // and the rest at its own pace
        gaze(49.4, [0.6, 10.8, 18.6], [0, 6.4, -2], 0.86, 3.5),
        gaze(55, [-0.6, 11.4, 19.6], [0, 5.2, -3], 0.84, 8.4),
        gaze(60, [-0.8, 11.4, 18.4], [0, 4.8, -3], 0.86, 10.4),
      ], {
        charges: switches(false, 26, 31.6), // until the first ones go off
        smoke: switches(false, 48.6, 54.6),
      }),
    },
    {
      id: 'tip',
      pattern: 'tip',
      name: 'Tip forward',
      blurb: 'On the ridge as it bows to the street, below the front as it comes over, and from the side',
      film: film(53, [
        // from the lawn up behind the roof
        gaze(0, [2.4, 11.6, -20], [1.4, 9.4, -9], 0.95, 0.3),
        gaze(3, [1.6, 14, -16], [0.6, 11.6, -5], 0.95),
        // over the ridge, and down with it
        gaze(5.6, [0.4, 15.8, -10], [0.2, 11.4, 4], 1, 1.66),
        gaze(8.4, [0.2, 15.6, -8], [0.1, 9.6, 5], 1.05, 2.6),
        gaze(12.4, [0, 15, -6.4], [0, 7.4, 6], 1.08, 4.2),
        gaze(15.4, [0, 13.8, -5], [0, 4.6, 6], 1.08, 5.8),
        // on ahead and round, then time runs back while the camera sinks below the front
        gaze(18, [-6, 13.4, 10], [-0.6, 5, -1], 0.95, 7.2),
        gaze(20.4, [-4, 7.4, 13], [-0.4, 6.4, -1], 1, 3.6),
        gaze(22.6, [1.3, 3.6, 8.6], [-0.2, 7.6, 0], 1.18, 1.62),
        // it comes over: backing away as fast as the view narrows, so that the house stays as large
        gaze(25, [1.3, 3.5, 9.6], [-0.2, 7.6, 0], 1.08, 1.95),
        gaze(29, [1.3, 3.3, 13], [-0.2, 7.2, 0], 0.86, 2.7),
        gaze(33, [1.3, 3.2, 17.4], [-0.2, 6.6, 0], 0.68, 3.6),
        gaze(35.6, [1.3, 3.2, 18.4], [-0.2, 6, 0], 0.68, 6),
        // from the side, once more from the beginning and at its own pace
        gaze(39.4, [-15, 9.6, 6], [-0.4, 6.4, -2.4], 0.9, 1.5),
        gaze(41, [-16, 9.8, 3.4], [-0.4, 6.4, -2.4], 0.9, 1.75),
        gaze(49, [-17, 10.4, 0.6], [0, 5.8, -2.4], 0.88, 8.8),
        gaze(53, [-16.6, 10.6, 1.6], [0, 5.4, -2.4], 0.88, 10.6),
      ], {
        charges: switches(false, 21, 23.2, 38.4, 41.2),
        smoke: switches(false, 32.4, 35.4, 41.4, 48),
      }),
    },
    {
      id: 'split',
      pattern: 'split',
      name: 'Split in half',
      blurb: 'Down the front with the cut, then back in time and through the gap between the halves',
      film: film(46, [
        // straight down onto the ridge, where the row of charges shows
        gaze(0, [-0.42, 25, 2], [-0.42, 10, -4], 0.8, 0.3),
        gaze(3.6, [-0.42, 17.4, 4.6], [-0.42, 12, -3], 0.9, 1.69),
        // down the front with the cut, some fifty times slower than it is
        gaze(6, [-0.42, 13, 7], [-0.42, 10, 0], 0.95, 1.765),
        gaze(8.6, [0.2, 9, 7.6], [-0.42, 7.6, 0], 0.95, 1.84),
        gaze(11.2, [1, 5.4, 8], [-0.42, 4.8, 0], 0.95, 1.93),
        // back into the yard, and all of it in its smoke
        gaze(13.6, [0.9, 5.6, 13], [-0.4, 6.6, -1], 0.92, 2.3),
        gaze(16.4, [0.4, 8, 16.6], [-0.4, 6.8, -2], 0.9, 4.6),
        gaze(20.4, [-0.42, 10.6, 17.6], [-0.3, 6, -3], 0.9, 8.4),
        // time runs back until the halves only begin to part
        gaze(24.6, [-0.8, 13.4, 9], [-0.8, 9.6, -4], 0.95, 3.6),
        // between them, past the chimney, and out over the garden
        gaze(27.2, [-1.7, 12.8, 3], [-1.6, 10.4, -6], 1.1, 4.6),
        gaze(29.8, [-1.9, 12.4, -2.6], [-1.6, 9.6, -9], 1.15, 5),
        gaze(32.4, [-1.7, 13.4, -9.6], [-1.5, 10.6, -16], 1.1, 5.35),
        gaze(35.6, [-0.4, 15, -18], [0.4, 11, -8], 1, 5.7),
        gaze(38.4, [2.4, 15.4, -20.4], [0.2, 7, -6], 0.92, 6.4),
        gaze(46, [4.4, 15.8, -21], [0.2, 6.2, -6], 0.9, 10.8),
      ], {
        charges: switches(false, 0.8, 6),
        smoke: switches(false, 12.2, 20),
      }),
    },
    {
      id: 'fold',
      pattern: 'fold',
      name: 'Fold inwards',
      blurb: 'Down a spiral like water down a drain, up again as it unfolds, then from the street',
      film: film(48, [
        // round and round, ever steeper and closer: the middle goes and everything turns towards it
        round(0, [-0.8, 7, -4.5], 20, 20, 31, 0.8, 0.3),
        round(4, [-0.8, 7.4, -4.5], 100, 36, 27, 0.82, 1.66),
        round(8, [-0.8, 7.6, -4.5], 190, 54, 23, 0.86, 2.3),
        round(12, [-0.8, 7.2, -4.5], 280, 70, 19, 0.92, 3.2),
        round(16, [-0.8, 6.2, -4.5], 370, 80, 16, 1, 4.4),
        round(20, [-0.8, 5, -4.5], 440, 82, 14, 1.02, 6.4),
        // the other way round and up: it unfolds
        round(23.6, [-0.8, 6, -4.5], 350, 66, 20, 0.95, 3.6),
        round(27, [-0.6, 6.8, -4], 260, 40, 24, 0.88, 1.9),
        round(30.4, [0, 6.6, -3], 340, 16, 23, 0.86, 1.4),
        // and once more at its own pace and in its smoke
        round(32.6, [0, 6.4, -3], 352, 14, 23.5, 0.85, 1.7),
        round(42, [0, 5.6, -3], 372, 18, 24, 0.85, 9.6),
        round(48, [0, 5, -3], 384, 24, 24, 0.85, 10.8),
      ], {
        charges: switches(false, 1.6, 5, 28.6, 33),
        smoke: switches(false, 32, 42.4),
      }),
    },
    {
      id: 'wave',
      pattern: 'wave',
      name: 'Side to side wave',
      blurb: 'Along the front beside the wave, and back along the garden while it runs backwards',
      film: film(50.5, [
        gaze(0, [-10, 9, 14], [-4.6, 6, -1], 0.86, 0.4),
        // as fast as the charges: from the left corner to the right one
        gaze(3.4, [-7.6, 7.6, 9], [-4.8, 6.2, -0.5], 0.95, 1.7),
        gaze(6, [-4.6, 7.4, 8.4], [-2.4, 6.2, 0], 0.98, 2.2),
        gaze(8.6, [-2, 7.4, 8.4], [0.2, 6.2, 0], 0.98, 2.7),
        gaze(11.2, [0.6, 7.6, 8.6], [2.8, 6.2, 0], 0.98, 3.2),
        gaze(13.8, [3.4, 8.8, 9.4], [4.4, 6.4, -0.5], 0.96, 3.7),
        // over the trees and the neighbour's roof while time turns round
        gaze(16.4, [11, 14, 9], [2.4, 6.8, -3], 0.9, 4.05),
        gaze(19, [17, 16, -5], [2.4, 7, -5], 0.88, 4.2),
        gaze(21.6, [11, 15, -17], [3, 7.4, -7], 0.9, 4),
        // the wave runs home, and the house closes up behind it
        gaze(24.2, [5, 13.6, -19], [2.8, 7.4, -9], 0.92, 3.5),
        gaze(26.8, [0.4, 13.8, -19], [-0.4, 7.4, -9], 0.92, 2.8),
        gaze(29.4, [-6, 15.4, -17.6], [-3.6, 7.6, -8], 0.92, 2.1),
        gaze(32, [-15, 14, -8], [-4, 7.2, -4], 0.92, 1.66),
        gaze(34.4, [-13, 10.6, 7], [-3, 6.4, -1.4], 0.9, 1.5),
        // the same two seconds as they are
        gaze(37, [-4, 10.6, 18], [-0.4, 6.2, -2], 0.86, 1.6),
        gaze(45, [0.4, 11.3, 19.6], [0, 5.4, -3], 0.84, 8.6),
        gaze(50.5, [0.8, 11.5, 18], [0, 4.8, -3], 0.86, 10.8),
      ], {
        charges: switches(false, 1, 4.4, 33, 38),
        smoke: switches(false, 37, 45),
      }),
    },
    {
      id: 'top',
      pattern: 'top',
      name: 'From the top down',
      blurb: 'Down like a lift with the charges, up again, then in a room while it goes off overhead',
      film: film(54, [
        gaze(0, [0.6, 18, 15], [0.2, 11, -3], 0.86, 0.3),
        // the upper storey, the one below, the cellar
        gaze(3.4, [0.5, 10.4, 13], [0.2, 8.8, -1], 0.9, 1.69),
        gaze(7, [0.5, 8.4, 12.4], [0.2, 7.4, -1], 0.9, 2.2),
        gaze(10, [0.5, 6.4, 12], [0.2, 5.9, -1], 0.9, 2.83),
        gaze(13, [0.5, 4.8, 12.4], [0.2, 4.9, -1], 0.92, 3.3),
        gaze(15.6, [0.5, 3.4, 13], [0.2, 4.6, -1], 0.94, 4.4),
        gaze(17.4, [0.5, 3.4, 13.4], [0.2, 4.8, -1], 0.94, 5.6),
        // up again, and the storeys with it
        gaze(22.4, [0.8, 11, 14], [0.4, 8, -1], 0.9, 1.5),
        // down to the window and into the room behind it: above, it goes off
        gaze(25, [2.2, 6.6, 6], [2.4, 5.7, 0], 0.98, 1.5),
        step(26.6, 2.42, 5.6, 0.2, 0, -0.04, 1.6),
        step(28, 3, 5.35, -2, 0.7, 0.05, 1.66),
        step(29.8, 3.5, 5.35, -3.2, 1.9, 0.25, 1.7),
        step(35, 3.3, 5.4, -3.3, 2.5, 0.2, 2.5),
        // out before its own charges
        step(37, 2.5, 5.5, -1.4, 3.14, 0.02, 2.74),
        step(38, 2.42, 5.6, 0.2, 3.25, 0, 2.8),
        step(39.2, 2.1, 6.2, 4, 4.5, 0, 2.86),
        step(40.4, 1.4, 7.4, 8.6, 5.7, 0, 2.92),
        gaze(42, [0.4, 9.4, 14], [0, 6.6, -2], 0.95, 3),
        gaze(47.6, [-0.4, 11.4, 18.6], [0, 5.6, -3], 0.86, 7.4),
        gaze(54, [-0.8, 12, 19.6], [0, 4.8, -3], 0.86, 10.8),
      ], {
        charges: switches(false, 1.2, 4.6, 21.4, 24.4),
        smoke: switches(false, 41.6, 48.6),
      }),
    },
    {
      id: 'all',
      pattern: 'all',
      name: 'Everything explodes',
      blurb: 'Through the first floor and up the stairs as they blow up, out at the roof, and down to the garage',
      film: film(66, [
        gaze(0, [-9, 7, 22], [-2.6, 5.2, 0], 0.88, 0.3),
        gaze(3.4, [-1.6, 8.6, 12.6], [0.6, 7.4, -1], 0.9, 1.5),
        // in at the window of the living room, and each room goes off as the camera reaches it
        gaze(5.4, [1.95, 8.4, 4.4], [1.9, 8.2, -2], 1.12, 1.71),
        gaze(7, [2.16, 8.1, -0.2], [1.6, 7.7, -4], 1.2, 1.79),
        gaze(8.8, [2.1, 8.1, -1.7], [1.2, 7.8, -5.6], 1.2, 1.9),
        gaze(10.6, [1.9, 8.1, -3.3], [1.2, 7.9, -7], 1.2, 2.01),
        gaze(12.4, [1.6, 8.1, -4.6], [-0.6, 8, -7.4], 1.2, 2.14),
        gaze(14.2, [1.7, 8.2, -5.6], [-1.5, 8.1, -6.6], 1.2, 2.3),
        // the table with all that is on it, the lamp, the door and the pictures take off
        gaze(16.4, [1.8, 8.3, -5.3], [-0.9, 7.7, -7.1], 1.2, 2.5),
        // up the stairs
        gaze(17.8, [2.3, 8.4, -6.9], [1.2, 8.8, -8.4], 1.2, 2.54),
        gaze(19.2, [1.7, 9.1, -8.13], [-0.5, 10.4, -8.1], 1.2, 2.59),
        gaze(20.8, [0.2, 10.3, -8.13], [-1.6, 11, -7.9], 1.2, 2.65),
        // under the roof: the walls of the hall come in from both sides, the ceiling opens
        gaze(22.4, [-1.3, 11.35, -8.1], [-0.5, 11.1, -5.6], 1.25, 2.7),
        gaze(24.8, [-1.5, 11.45, -7.9], [-0.4, 11.1, -5.2], 1.25, 2.83),
        gaze(27.4, [-1.5, 11.6, -7.5], [-0.2, 11.3, -4.6], 1.25, 2.94),
        gaze(29.2, [-1.5, 11.9, -7.2], [-0.3, 12.3, -4.2], 1.25, 3.03),
        // out through the hole in it among the tiles
        gaze(30.4, [-1.5, 13, -6.8], [-1, 13.6, -3], 1.2, 3.16),
        gaze(32.2, [-1.8, 14.8, -6], [-5, 11, 1], 1.1, 3.25),
        // over the eaves to the garage, which goes off from the back to the street
        gaze(34.2, [-2, 15.4, 2], [-8, 3.4, 1], 0.98, 3.32),
        gaze(36.6, [-2.4, 10.6, 11.6], [-8.4, 3, 2.4], 0.92, 3.44),
        gaze(39.4, [-3.4, 7.2, 15.6], [-8.4, 3, 4], 0.9, 3.64),
        gaze(41.6, [-2.2, 9.2, 17.4], [-5, 4, 2], 0.92, 3.95),
        // and the house comes down
        gaze(44, [-0.9, 11, 18.8], [-1.6, 5.2, -1], 0.94, 4.7),
        gaze(48.4, [-0.6, 11.4, 19.6], [-1.8, 4.6, -2], 0.94, 8.8),
        // back in time, and once more from outside, as fast as it is
        gaze(51, [-9, 13.4, 20], [-2.4, 5.6, -1.6], 0.88, 4),
        gaze(53, [-14, 13.8, 15.6], [-2.6, 6, -1.8], 0.88, 1.6),
        gaze(61.2, [-12.6, 14.4, 17], [-2.4, 4.8, -1.6], 0.86, 9.8),
        gaze(66, [-10, 13.6, 18], [-2.6, 4, -1.4], 0.86, 11.4),
      ], {
        charges: switches(false, 1, 5.4, 52, 53.2),
        smoke: switches(false, 42, 48.8),
      }),
    },
    {
      id: 'car',
      pattern: 'car',
      name: 'Car',
      blurb: 'Behind the car up the ramp, then back in time and into the room to see it come in',
      film: film(56, [
        // it sets off across the meadow, past the camera, which falls in behind
        gaze(0, [6, 2.5, 31.4], [2.3, 2, 37], 0.9, 0.35),
        gaze(1.6, [5.8, 2.6, 32], [2.3, 2, 36.6], 0.92, 0.62),
        gaze(3.8, [5, 2.9, 33.4], [2.3, 2.1, 30.6], 0.98, 0.94),
        gaze(5.6, [3, 3.7, 32.4], [2.3, 2.4, 25], 1.02, 1.13),
        gaze(7.2, [2.4, 4, 28.4], [2.3, 2.8, 17], 1.05, 1.27),
        // up the ramp and through the air, ever slower
        gaze(8.8, [2.4, 4.5, 21.6], [2.3, 4, 8], 1.05, 1.4),
        gaze(10.6, [2.6, 5.4, 15.6], [2.3, 4.6, 2], 1, 1.52),
        gaze(12.6, [2.7, 5.9, 10.6], [2.3, 5, 0], 0.98, 1.62),
        gaze(14.6, [2.5, 5.9, 6.2], [2.3, 5.2, -1], 1.02, 1.7),
        // to the hole: the room behind it, then the floor above comes down with the sofa
        gaze(16.8, [2.4, 5.75, 2.4], [2.3, 5.1, -4], 1.1, 1.8),
        gaze(19.6, [2.4, 5.7, 1.4], [2.3, 5.1, -4], 1.1, 2.1),
        gaze(22.6, [2.4, 5.9, 1.9], [2.3, 5.4, -4], 1.08, 2.8),
        gaze(24.8, [2.4, 6.3, 3.4], [2.3, 5.6, -4], 1.05, 3.2),
        // back in time, in through the hole and round to the window, which the car leaves as it came
        gaze(27.4, [2, 5.65, 0.6], [1.6, 5.2, -5], 1.12, 2.2),
        gaze(28.8, [0.9, 5.6, -2], [-0.8, 5.3, -4.6], 1.15, 2.08),
        gaze(30.2, [-0.1, 5.65, -3], [1, 5.3, -0.4], 1.15, 1.98),
        gaze(33, [-0.3, 5.7, -3.3], [2.4, 5.2, 0], 1.15, 1.56),
        // here it comes
        gaze(39.6, [-0.35, 5.7, -3.35], [2.2, 5.2, -0.4], 1.15, 1.9),
        // out again, and the rest from the yard in its dust
        gaze(41.2, [0.8, 5.6, -1.8], [2.2, 5.5, 2], 1.15, 2.05),
        gaze(42.4, [2.2, 5.7, 1], [2.4, 5.9, 6], 1.1, 2.15),
        gaze(44, [1.4, 7.4, 8], [6, 6.6, 6], 1.05, 2.3),
        gaze(45.4, [0, 9.4, 14], [0.6, 6, -2], 0.95, 2.6),
        gaze(52.4, [-0.6, 10.8, 18.4], [0, 5.4, -3], 0.88, 8.8),
        gaze(56, [-0.6, 10.8, 17.6], [0, 5, -3], 0.88, 10.4),
      ], { smoke: switches(false, 44, 51) }),
    },
    {
      id: 'grow',
      pattern: 'grow',
      name: 'From the ground up',
      blurb: 'The house builds itself around the camera, which flies through the rooms of each storey and out between the rafters',
      film: film(64, [
        // from the street over the rising walls
        shot(0, [11, 9.5, 19], [0, 2.6, -4], 0.85, 0),
        shot(4, [5, 9.4, 11.5], [-0.6, 3.2, -4.4], 0.95, 1.7),
        shot(7.5, [-1.2, 8, 4], [-2.3, 4.4, -4.6], 1.1, 3.1),
        // through the ground floor while it is furnished
        gaze(11, [-2.3, 5.7, -1.4], [-2.3, 4.9, -6.5], 1.2, 4.4),
        gaze(14, [-2.2, 5.5, -4.6], [0.4, 4.9, -7.6], 1.2, 5.1),
        gaze(17, [-0.6, 5.5, -6.3], [3.4, 5, -7], 1.2, 5.7),
        // up before the next floor closes it
        gaze(20, [1.6, 7.9, -6.4], [3.6, 6.6, -2.6], 1.2, 6.45),
        // the first floor: living room, dining room, bath and bedroom
        gaze(23.5, [2.3, 8.4, -5.2], [2.6, 7.4, -1], 1.2, 7.7),
        gaze(27, [1.5, 8.2, -3.2], [4.4, 7.4, -2.2], 1.2, 8.5),
        gaze(30.5, [1.9, 8.2, -5.2], [0.4, 7.7, -7.6], 1.2, 9),
        gaze(34, [-0.9, 8.3, -5.7], [-4.4, 7.7, -6.4], 1.2, 9.5),
        // up the stairs
        gaze(37.5, [1.2, 8.4, -5.8], [2.6, 8.3, -9], 1.2, 10),
        gaze(40, [2.35, 8.6, -7.3], [0.6, 8.9, -8.6], 1.2, 10.6),
        gaze(41.8, [1.3, 8.85, -8.13], [-2, 10.4, -8.13], 1.2, 10.95),
        gaze(43.3, [0.1, 9.45, -8.13], [-2.8, 11, -7.9], 1.2, 11.2),
        gaze(45, [-1, 10.9, -8.1], [-2.4, 11.2, -5.4], 1.2, 11.5),
        // the second floor
        gaze(47, [-1.4, 11.45, -7.1], [0.4, 11.1, -5.5], 1.2, 11.85),
        gaze(49.2, [0.1, 11.4, -6.35], [4.5, 11, -6.2], 1.2, 12.15),
        // out between the rafters, and the tiles follow
        gaze(51.5, [2.1, 11.9, -6.5], [3.6, 11.4, -4.6], 1.2, 12.45),
        shot(54, [2.6, 15.6, -8], [0.6, 11.6, -3], 1.15, 13),
        shot(57, [-7.5, 18, -5], [-0.4, 10.6, -3.8], 1.05, 14),
        shot(60, [-11, 14.5, 9], [-0.4, 8.4, -3.8], 0.95, 15.3),
        // the house as it stands
        shot(64, [-4.2, 9.8, 17.4], [0, 7, -4], 0.85, 17),
      ], { fluid: true }),
    },
    {
      id: 'eagle',
      pattern: 'all',
      name: 'Eagle eye',
      blurb: 'Out to the long row of flats and back in ten seconds, past the house as it blows up, and into the garden',
      film: film(28, [
        // one long turn to the right: over the roof and the gardens to the row of flats
        shot(0, [6, 25, -24], [2, 14, 60], 0.98, 0),
        shot(2.5, [6, 28, 42], [-22, 17, 136], 0.98),
        shot(5, [-10, 30, 97], [-62, 19, 119], 1),
        shot(7.5, [-40, 25, 88], [-72, 8, 48], 1),
        // and back to the house
        shot(10, [-32, 17, 45], [-9, 5, 0], 0.98, 1.3),
        // past it on the side of the garage while it goes off
        shot(13, [-20, 13.5, 19], [-1, 6, -3], 1, 2.3),
        shot(16, [-17, 14, 3], [-1, 6, -4], 1, 3.9),
        shot(19, [-14, 16.5, -10], [0, 5, -4], 1, 5.6),
        // into the garden, where the air clears over the rubble and the street behind it
        shot(23, [-4, 16.3, -20.5], [0, 4.5, -2], 1, 9),
        shot(28, [5, 13, -18.6], [0.4, 5.4, 1], 1.02, 13),
      ], { charges: switches(false, 10, 11.2), smoke: switches(true, 22.5), fluid: true }),
    },
    {
      id: 'section',
      pattern: 'rooms',
      name: 'Cross section',
      blurb: 'The hill and the house are slowly cut open while the camera goes round, and the charges go off in the open rooms',
      film: film(32, [
        // from the front round to the side that opens, before anything happens
        round(0, [0, 6, -4], -28, 16, 31, 0.8, 0),
        round(5, [0, 6, -4], 14, 20, 29, 0.8),
        round(10, [0, 6.6, -5], 58, 15, 23, 0.8),
        round(15, [0, 7.3, -5.5], 92, 7, 19, 0.84, 0.9),
        // the smoke gives way, and it comes down as if behind glass
        round(21, [0, 6.6, -5], 84, 9, 19, 0.84, 4),
        round(26, [0, 5, -4], 56, 20, 23, 0.84, 9),
        // and is closed again over the rubble
        round(32, [0, 4, -4], 12, 24, 28, 0.8, 14),
      ], { cut: open([0.5, 27], [4.5, 8], [13, 2.2], [25, 2.2], [30.5, 27]), charges: switches(false, 12.5, 15.6), smoke: switches(true, 18), fluid: true }),
    },
  ],
}
