import type { Camera, Vec3 } from '../contracts'
import { clamp, len, sub } from '../math'
import { eyeOf, toPose, type Pose } from '../ui/orbit'
import type { Film, Point } from './flow'

const numbers = (p: Pose) => [...p.target, p.yaw, p.pitch, Math.log(p.dist), p.fov]
const YAW = 3

/** The speeds at the points that make one curve out of all stretches, on which the acceleration never jumps either. It is
 *  already under way at the first point and comes to rest at the last. */
function sweep(at: number[], v: number[]): number[] {
  const n = at.length, h = at.slice(1).map((t, i) => t - at[i]), rise = h.map((d, i) => (v[i + 1] - v[i]) / d)
  // three diagonals, solved from the front and back again
  const over = [0.5], right = [1.5 * rise[0]]
  for (let i = 1; i < n - 1; i++) {
    const a = h[i], b = 2 * (h[i - 1] + h[i]), c = h[i - 1], by = b - a * over[i - 1]
    over.push(c / by)
    right.push((3 * (h[i] * rise[i - 1] + h[i - 1] * rise[i]) - a * right[i - 1]) / by)
  }
  const m = new Array<number>(n).fill(0)
  for (let i = n - 2; i >= 0; i--) m[i] = right[i] - over[i] * m[i + 1]
  return m
}

/** The camera of a film at one of its seconds. */
export function led({ points, fluid }: Film, at: number, earth?: (x: number, z: number) => number): Camera {
  const n = points.length
  if (!fluid || n < 3 || at <= points[0].at || at >= points[n - 1].at) return along(points, at, earth)
  // where the eye is and which way it looks, not the circle it is on: that is what flies
  const P = points.map(({ camera }) => { const p = toPose(camera); return [...camera.eye, p.yaw, p.pitch, Math.log(p.dist), p.fov] })
  for (let i = 1; i < n; i++) { const by = P[i][YAW] - P[i - 1][YAW]; P[i][YAW] = P[i - 1][YAW] + Math.atan2(Math.sin(by), Math.cos(by)) }
  const times = points.map(p => p.at)
  let k = 0
  while (times[k + 1] <= at) k++
  const h = times[k + 1] - times[k], t = (at - times[k]) / h, u = 1 - t
  const [x, y, z, yaw, pitch, dist, fov] = P[k].map((a, c) => {
    const m = sweep(times, P.map(p => p[c]))
    return a * (1 + 2 * t) * u * u + P[k + 1][c] * t * t * (3 - 2 * t) + h * (m[k] * t * u * u - m[k + 1] * t * t * u)
  })
  const eye: Vec3 = [x, earth ? Math.max(y, earth(x, z) + 0.5) : y, z]
  return { eye, target: sub(eye, eyeOf({ target: [0, 0, 0], yaw, pitch, dist: Math.exp(dist), fov })), fov }
}

/** The camera on its way through the points, which are in the order of the film. It sets off and arrives gently and passes the
 *  points in between without stopping; between two alike it stands still. */
export function along(points: Point[], at: number, earth?: (x: number, z: number) => number): Camera {
  const n = points.length
  if (n === 1 || at <= points[0].at) return points[0].camera
  if (at >= points[n - 1].at) return points[n - 1].camera
  const P = points.map(p => numbers(toPose(p.camera)))
  // the short way round
  for (let i = 1; i < n; i++) { const by = P[i][YAW] - P[i - 1][YAW]; P[i][YAW] = P[i - 1][YAW] + Math.atan2(Math.sin(by), Math.cos(by)) }
  let k = 0
  while (points[k + 1].at <= at) k++
  const long = (i: number) => points[i + 1].at - points[i].at
  /** Speed at a point: between the speeds before and after, and none where the way turns back, so that it never swings past. */
  const speed = (i: number, c: number) => {
    if (i === 0 || i === n - 1) return 0
    const h = long(i - 1), H = long(i), a = (P[i][c] - P[i - 1][c]) / h, b = (P[i + 1][c] - P[i][c]) / H
    return a * b <= 0 ? 0 : (3 * (h + H)) / ((2 * H + h) / a + (H + 2 * h) / b)
  }
  const h = long(k), t = (at - points[k].at) / h, u = 1 - t
  const [x, y, z, yaw, pitch, dist, fov] = P[k].map((a, c) => {
    const b = P[k + 1][c]
    return a * (1 + 2 * t) * u * u + b * t * t * (3 - 2 * t) + h * (speed(k, c) * t * u * u - speed(k + 1, c) * t * t * u)
  })
  const target: Vec3 = [x, y, z], eye = eyeOf({ target, yaw, pitch, dist: Math.exp(dist), fov })
  if (earth) {
    // over the hill rather than through it, unless one of the two points lies in there
    const over = (e: Vec3) => e[1] - earth(e[0], e[2]) - 0.5
    if (over(eye) < 0 && over(points[k].camera.eye) >= 0 && over(points[k + 1].camera.eye) >= 0) eye[1] -= over(eye)
  }
  return { eye, target, fov }
}

/** Seconds a calm flight from one view to another takes: by how much the picture changes, not by the metres. */
export function flight(a: Camera, b: Camera): number {
  const p = toPose(a), q = toPose(b), turn = q.yaw - p.yaw
  const change = Math.hypot(
    len(sub(p.target, q.target)) / Math.max(4, Math.sqrt(p.dist * q.dist)),
    Math.atan2(Math.sin(turn), Math.cos(turn)), q.pitch - p.pitch, Math.log(q.dist / p.dist),
  )
  return clamp(change / 0.45, 1, 6)
}
