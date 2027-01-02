import type { Camera } from '../contracts'
import { clamp } from '../math'

/** Where the camera is at a second of the film. With a `time` it also holds that moment of the simulation there;
 *  without one the moment follows from the speeds before it. */
export interface Point {
  at: number
  camera: Camera
  time?: number
}
/** How fast the simulation runs at a second of the film: 1 is real time, 0 stands still, below that it runs backwards. */
export interface Anchor {
  at: number
  speed: number
}
/** From a second of the film on something is to be seen, or no longer. */
export interface Switch {
  at: number
  on: boolean
}
/** How far the cross section has come at a second of the film: 0 takes nothing away, 1 everything. */
export interface Cut {
  at: number
  share: number
}
/** A film has its own seconds, which are not those of the simulation. */
export interface Film {
  length: number
  /** sorted; the first one there is holds its moment */
  points: Point[]
  /** the camera flies through its points in one sweep: nowhere does it brake or speed up suddenly, but between two points
   *  it may swing out a little. Without it every point is met exactly and never overshot, as it has to be in rooms. */
  fluid?: boolean
  /** sorted, the first at 0 and the last at the end */
  line: Anchor[]
  /** sorted, the first at 0, every one different from the one before */
  smoke: Switch[]
  charges: Switch[]
  /** sorted; before the first and after the last it stays where that one has it. None: nothing is cut open */
  cut: Cut[]
}
export type Shown = 'smoke' | 'charges'
export const SPEEDS = [-2, 4] as const
export const blank = (length = 10): Film => ({ length, points: [], line: [{ at: 0, speed: 1 }, { at: length, speed: 1 }], smoke: [{ at: 0, on: true }], charges: [{ at: 0, on: false }], cut: [] })

export const isOn = (list: Switch[], at: number) => list.findLast(s => s.at <= at + 1e-6)?.on ?? list[0].on

/** seconds the smoke takes to clear, and to billow back */
export const CLEARS = 1.2
export const BILLOWS = 0.8
/** How much of the smoke there is, 0 .. 1, after so many more seconds of being switched on or off. */
export const drift = (share: number, on: boolean, seconds: number) => clamp(share + (on ? seconds / BILLOWS : -seconds / CLEARS), 0, 1)
/** The same at a second of the film. A switch is where it begins to change. */
export const shareAt = (list: Switch[], at: number) =>
  list.reduce((x, s, i) => (s.at > at ? x : drift(x, s.on, Math.min(at, list[i + 1]?.at ?? at) - s.at)), +list[0].on)
/** Every second at which the smoke begins or ends to change, and how much of it there is. */
export const shares = (list: Switch[], length: number): [at: number, share: number][] =>
  [0, length, ...list.slice(1).flatMap(s => [s.at, s.at + (s.on ? BILLOWS * (1 - shareAt(list, s.at)) : CLEARS * shareAt(list, s.at))])]
    .filter(at => at <= length).sort((a, b) => a - b).map(at => [at, shareAt(list, at)])
/** The same switches with one more: it holds until the next one that changes something. Those less than `gap` away give way to it. */
export const turned = (list: Switch[], at: number, on: boolean, gap: number): Switch[] =>
  [...(at < gap ? [{ at: 0, on }] : [list[0], { at, on }]), ...list.slice(1).filter(s => Math.abs(s.at - at) >= gap)]
    .sort((a, b) => a.at - b.at).filter((s, i, all) => !i || s.on !== all[i - 1].on)

/** Where the cross section is at a second of the film. It starts and ends gently and doesn't stop on the way, but never goes too far. */
export function cutAt(list: Cut[], at: number) {
  const n = list.length, k = list.findIndex(c => c.at > at)
  if (!n || k < 0) return n ? list[n - 1].share : 0
  if (!k) return list[0].share
  const rise = (i: number) => (list[i + 1].share - list[i].share) / Math.max(1e-6, list[i + 1].at - list[i].at)
  const pace = (i: number) => { const a = i ? rise(i - 1) : 0, b = i < n - 1 ? rise(i) : 0; return a * b > 0 ? (2 * a * b) / (a + b) : 0 }
  const a = list[k - 1], b = list[k], long = b.at - a.at, t = (at - a.at) / long, u = 1 - t
  return clamp(a.share * (1 + 2 * t) * u * u + pace(k - 1) * long * t * u * u + b.share * (3 - 2 * t) * t * t - pace(k) * long * t * t * u, 0, 1)
}

const FINE = 120 // steps per second
const MOST = 2400 // but no more than this
const SOFT = 0.35 // seconds in which one speed goes over into another at a point
const SLOWEST = 0.01
const ease = (t: number) => t * t * (3 - 2 * t)

/** One stretch of the film between two held moments, or before the first or after the last. */
interface Stretch {
  from: number
  to: number
  /** seconds of the simulation it has to cover; undefined: as many as it happens to */
  due?: number
  step: number
  base: Float64Array
  factor: number
  /** changes of the speed at its two ends, to go over smoothly into the neighbours */
  ends: [number, number]
  speed: Float64Array
  time: Float64Array
}

/** The simulation's time in the course of a film. Where nothing is held it runs exactly as fast as the line says.
 *  Between two held moments it has to arrive in time: there the line gives the shape, and all of it is sped up or slowed down. */
export class Flow {
  private parts: Stretch[] = []

  constructor(film: Film, duration: number) {
    const { length, line } = film, held = film.points.filter(p => p.time !== undefined)
    const raw = (at: number) => {
      let k = 0
      while (k < line.length - 2 && line[k + 1].at <= at) k++
      const a = line[k], b = line[k + 1]
      return a.speed + (b.speed - a.speed) * ease(clamp((at - a.at) / Math.max(1e-6, b.at - a.at), 0, 1))
    }
    const rate = Math.min(FINE, MOST / length)
    const stretch = (from: number, to: number, due?: number) => {
      if (to - from < 1e-6) return
      const n = Math.max(8, Math.ceil((to - from) * rate)), step = (to - from) / n
      const base = Float64Array.from({ length: n + 1 }, (_, i) => {
        const v = raw(from + i * step)
        return due === undefined ? v : Math.sign(due) * Math.max(SLOWEST, Math.abs(v))
      })
      this.parts.push({ from, to, due, step, base, factor: 1, ends: [1, 1], speed: base, time: base })
    }
    stretch(0, held[0]?.at ?? 0)
    for (let i = 1; i < held.length; i++) stretch(held[i - 1].at, held[i].at, held[i].time! - held[i - 1].time!)
    stretch(held.at(-1)?.at ?? 0, length)

    const { parts } = this
    for (const p of parts) shape(p)
    const meet = parts.slice(1).map((b, i) => {
      const a = parts[i], u = a.speed[a.speed.length - 1], v = b.speed[0]
      // it turns round, or comes to rest, without a jolt
      return u * v <= 0 ? 0 : a.due === undefined ? u : b.due === undefined ? v : (2 * u * v) / (u + v)
    })
    for (let k = 0; k < 6; k++) parts.forEach((p, i) => {
      const end = (want: number | undefined, base: number) => (want === undefined ? 1 : base ? clamp(want / (base * p.factor), 0, 8) : 1)
      p.ends = [end(meet[i - 1], p.base[0]), end(meet[i], p.base[p.base.length - 1])]
      shape(p)
    })

    let from = held[0]?.time ?? 0
    parts.forEach((p, i) => {
      const n = p.speed.length, t = (p.time = new Float64Array(n))
      const by = (k: number) => ((p.speed[k] + p.speed[k + 1]) / 2) * p.step
      const back = i === 0 && held.length > 0 && held[0].at > 1e-6 // the way there is known from its end
      if (back) for (t[n - 1] = from, i = n - 2; i >= 0; i--) t[i] = clamp(t[i + 1] - by(i), 0, duration)
      else {
        t[0] = clamp(from, 0, duration)
        for (let k = 1; k < n; k++) t[k] = clamp(t[k - 1] + by(k - 1), 0, duration)
        from = t[n - 1]
      }
    })
  }

  private find(at: number) {
    const p = this.parts.find(q => at <= q.to) ?? this.parts[this.parts.length - 1]
    const x = clamp((at - p.from) / p.step, 0, p.base.length - 1), i = Math.min(Math.floor(x), p.base.length - 2)
    return { p, i, x: x - i }
  }
  /** the moment of the simulation */
  time(at: number) {
    const { p, i, x } = this.find(at), a = p.speed[i], b = p.speed[i + 1], whole = ((a + b) / 2) * p.step
    const share = Math.abs(whole) > 1e-9 ? ((a * x + ((b - a) * x * x) / 2) * p.step) / whole : x
    return p.time[i] + (p.time[i + 1] - p.time[i]) * share
  }
  speed(at: number) {
    const { p, i, x } = this.find(at)
    return p.speed[i] + (p.speed[i + 1] - p.speed[i]) * x
  }
  /** the simulation has nothing before its start and after its end: the picture stands still although time should go on */
  stuck(at: number) {
    const { p, i } = this.find(at)
    return p.time[i] === p.time[i + 1] && Math.abs(p.speed[i] + p.speed[i + 1]) > 1e-6
  }
  /** seconds to be covered between the held moments around, or undefined where time is free */
  due(at: number) { return this.find(at).p.due }
}

function shape(p: Stretch) {
  const n = p.base.length, soft = Math.min(SOFT, (p.to - p.from) * 0.35)
  const near = (k: number, end: number) => end + (1 - end) * ease(Math.min(1, (k * p.step) / soft))
  p.speed = p.base.map((v, k) => v * near(k, p.ends[0]) * near(n - 1 - k, p.ends[1]))
  if (p.due === undefined) return
  let sum = 0
  for (let k = 1; k < n; k++) sum += ((p.speed[k - 1] + p.speed[k]) / 2) * p.step
  p.factor = sum ? p.due / sum : 0
  p.speed = p.speed.map(v => v * p.factor)
}

/** The setting that makes the simulation run at the wanted speed at this anchor. */
export function setSpeed(film: Film, anchor: Anchor, wanted: number, duration: number) {
  const due = new Flow(film, duration).due(anchor.at)
  if (due === undefined) { anchor.speed = clamp(wanted, ...SPEEDS); return }
  // the rest of the stretch makes up for it, so that it has to be found by trying
  const want = Math.max(0, wanted * Math.sign(due))
  let low = Math.log(SLOWEST), high = Math.log(16)
  for (let k = 0; k < 14; k++) {
    anchor.speed = Math.exp((low + high) / 2)
    if (Math.abs(new Flow(film, duration).speed(anchor.at)) < want) low = (low + high) / 2
    else high = (low + high) / 2
  }
}
