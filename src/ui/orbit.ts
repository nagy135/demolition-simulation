import type { Camera, Vec3 } from '../contracts'
import { add, clamp, cross, dot, len, mad, mix3, mul, norm, sub } from '../math'

/** A camera as the hand moves it: a point looked at, and the eye on a sphere around it. */
export interface Pose {
  target: Vec3
  yaw: number
  pitch: number // up is positive: the eye above the target
  dist: number
  fov: number
}

const UPRIGHT = 1.535 // radians; straight down has no up
const COAST = 0.11 // seconds until inertia has lost 63 %
const ZOOM = 0.07
/** Metres. Zooming slows down on the way to what is looked at, but from this close on it goes ahead at a steady pace:
 *  through the wall and on through the rooms behind it. */
const STRIDE = 3
/** But not longer than this, in the logarithm of the zoom: two or three rooms. */
const DEEP = 3
const smoothstep = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }

export const toPose = (c: Camera, maxPitch = UPRIGHT): Pose => {
  const d = sub(c.eye, c.target)
  const dist = Math.max(len(d), 1e-3)
  return { target: [...c.target], yaw: Math.atan2(d[0], d[2]), pitch: clamp(Math.asin(d[1] / dist), -UPRIGHT, maxPitch), dist, fov: c.fov }
}
export const eyeOf = (p: Pose): Vec3 => {
  const h = Math.cos(p.pitch) * p.dist
  return [p.target[0] + Math.sin(p.yaw) * h, p.target[1] + Math.sin(p.pitch) * p.dist, p.target[2] + Math.cos(p.yaw) * h]
}

export class Orbit {
  limits = { minDistance: 0.4, maxDistance: 900, ground: 0, maxPitch: UPRIGHT }
  /** Vertical crop of the view in CSS pixels, for an off-centre projection. */
  viewOffsetY = 0
  /** Lets renderers that sleep between gestures wake up for every camera change. */
  onChange?: (camera: Camera) => void
  /** Optional: what is under a point of the picture (0..1 from the top left), for zooming exactly towards it. */
  pick?: (x: number, y: number) => Vec3 | null
  /** Optional: the height of solid ground. Zooming in ends there, for behind it is nothing to see. */
  earth?: (x: number, z: number) => number
  private p: Pose = { target: [0, 10, 0], yaw: 0.6, pitch: 0.2, dist: 100, fov: 0.7 }
  private cam: Camera = { eye: eyeOf(this.p), target: [...this.p.target], fov: this.p.fov }
  private last = 0
  private glide: { from: Pose; to: Pose; t: number; seconds: number } | null = null

  private pointers = new Map<number, { x: number; y: number }>()
  private panning = false
  /** Pixels not yet applied, and pixels per second for the coasting afterwards. */
  private turn = [0, 0]
  private shift = [0, 0]
  private turnV = [0, 0]
  private shiftV = [0, 0]
  private zoom = 0 // natural log of the distance still to go
  private zoomAt: Vec3 | null = null
  /** What was zoomed in beyond the least distance, so that the way out is as long as the way in. */
  private deep = 0

  constructor(private el: HTMLElement) {
    el.style.touchAction = 'none'
    el.style.cursor = 'grab'
    el.addEventListener('contextmenu', e => e.preventDefault())
    el.addEventListener('pointerdown', e => this.down(e))
    el.addEventListener('pointermove', e => this.move(e))
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(n, e => this.up(e))
    el.addEventListener('wheel', e => {
      e.preventDefault()
      // Pinching a trackpad arrives as a wheel with ctrl held, in much smaller steps.
      const lines = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1
      this.zoomBy(clamp(e.deltaY * lines, -240, 240) * (e.ctrlKey ? 0.01 : 0.0016), e.clientX, e.clientY)
    }, { passive: false })
    // Safari's trackpad pinch
    let scale = 1
    el.addEventListener('gesturestart', e => {
      e.preventDefault()
      scale = 1
    })
    el.addEventListener('gesturechange', e => {
      e.preventDefault()
      const g = e as unknown as { scale: number; clientX: number; clientY: number }
      if (!this.pointers.size) this.zoomBy(-Math.log(g.scale / scale), g.clientX, g.clientY)
      scale = g.scale
    })
  }

  get camera(): Camera {
    return this.cam
  }

  get touched(): number {
    return this.last
  }

  /** On its way to a place it was sent to. */
  get gliding(): boolean {
    return !!this.glide
  }

  /** `seen`: the camera is one this orbit had before, whose angle has been widened already if it is in a room. */
  set(camera: Camera, seconds = 0, seen = false) {
    this.stop()
    this.deep = 0
    const to = toPose(camera, this.limits.maxPitch)
    if (seen) {
      const { wide, near } = this.widening(to.dist)
      if (to.fov < wide + 1e-6) to.fov = near > 0.99 ? this.p.fov : (to.fov - wide * near) / (1 - near)
    }
    if (!(seconds > 0) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.glide = null
      this.p = to
      this.settle()
      return
    }
    const from = { ...this.p }
    to.yaw = from.yaw + Math.atan2(Math.sin(to.yaw - from.yaw), Math.cos(to.yaw - from.yaw))
    this.glide = { from, to, t: 0, seconds }
  }

  /** A camera led by somebody else: `turn` radians around its target from the given place, `near` times as far away. */
  lead(camera: Camera, turn: number, near: number) {
    this.stop()
    this.deep = 0
    this.glide = null
    this.p = toPose(camera, this.limits.maxPitch)
    this.p.yaw += turn
    this.p.dist *= near
    this.settle()
  }

  update(dt: number) {
    dt = Math.min(dt, 0.1)
    if (!(dt > 0)) return
    if (this.glide) return this.advance(this.glide, dt)

    const held = this.pointers.size > 0
    this.coast(this.turn, this.turnV, held, dt)
    this.coast(this.shift, this.shiftV, held, dt)
    const { p } = this
    let moved = false
    const h = this.el.clientHeight || 1
    if (this.turn[0] || this.turn[1]) {
      // close up this is looking around rather than walking around, and that needs a calmer hand
      const calm = clamp(p.dist / STRIDE, 0.5, 1)
      p.yaw -= (this.turn[0] / h) * 3.2 * calm
      p.pitch += (this.turn[1] / h) * 2.4 * calm
      moved = true
    }
    if (this.shift[0] || this.shift[1]) {
      // The point looked at stays under the pointer.
      const { right, up } = this.axes()
      const s = (2 * Math.max(p.dist, STRIDE) * Math.tan(this.cam.fov / 2)) / h
      p.target = mad(mad(p.target, right, -this.shift[0] * s), up, this.shift[1] * s)
      moved = true
    }
    if (this.zoom) {
      const step = Math.abs(this.zoom) < 1e-3 ? this.zoom : this.zoom * (1 - Math.exp(-dt / ZOOM))
      this.zoom -= step
      this.scale(Math.exp(step))
      moved = true
    }
    this.turn[0] = this.turn[1] = this.shift[0] = this.shift[1] = 0
    if (moved) this.settle()
  }

  // -------------------------------------------------------------------------------------------------------------

  private advance(g: NonNullable<Orbit['glide']>, dt: number) {
    g.t = Math.min(1, g.t + dt / g.seconds)
    const s = g.t * g.t * g.t * (g.t * (g.t * 6 - 15) + 10)
    const mix = (a: number, b: number) => a + (b - a) * s
    this.p = {
      target: mix3(g.from.target, g.to.target, s),
      yaw: mix(g.from.yaw, g.to.yaw),
      pitch: mix(g.from.pitch, g.to.pitch),
      dist: Math.exp(mix(Math.log(g.from.dist), Math.log(g.to.dist))),
      fov: mix(g.from.fov, g.to.fov),
    }
    if (g.t === 1) this.glide = null
    this.settle()
  }

  /** While held, follow the hand exactly and note its speed; after that, let the motion die out. */
  private coast(by: number[], v: number[], held: boolean, dt: number) {
    for (let i = 0; i < 2; i++) {
      if (held) v[i] += (by[i] / dt - v[i]) * (1 - Math.exp(-dt / 0.04))
      else if (v[i]) {
        const k = Math.exp(-dt / COAST)
        by[i] += v[i] * COAST * (1 - k)
        v[i] *= k
        if (Math.abs(v[i]) < 4) v[i] = 0
      }
    }
  }

  /** Brings the pose within the limits and derives the camera from it. */
  private settle() {
    const { p, limits } = this
    const floor = limits.ground + 0.5
    p.dist = clamp(p.dist, limits.minDistance, limits.maxDistance)
    p.target[1] = Math.max(p.target[1], limits.ground)
    p.pitch = clamp(p.pitch, -UPRIGHT, limits.maxPitch)
    const low = (floor - p.target[1]) / p.dist
    if (p.dist < 2) p.target[1] += Math.max(0, floor - eyeOf(p)[1]) // so close the camera slides along the ground
    else if (low >= 1) {
      p.target[1] = floor - p.dist * Math.sin(UPRIGHT)
      p.pitch = UPRIGHT
    } else if (low > -1) p.pitch = Math.max(p.pitch, Math.asin(low))
    this.cam.eye = eyeOf(p)
    this.cam.eye[1] = Math.max(this.cam.eye[1], floor)
    this.cam.target = [...p.target]
    this.cam.fov = this.field()
    this.onChange?.(this.cam)
  }

  /** A room is seen from inside, and for that the angle of a view from afar is too narrow, above all on an upright phone. */
  private field(): number {
    const { fov, dist } = this.p, { wide, near } = this.widening(dist)
    return fov + Math.max(0, wide - fov) * near
  }
  private widening(dist: number) {
    const { el } = this
    return {
      wide: Math.min(1.4, 2 * Math.atan(0.61 * Math.max(1, (0.75 * el.clientHeight) / (el.clientWidth || 1)))),
      near: 1 - smoothstep(this.limits.minDistance, STRIDE, dist),
    }
  }

  private axes() {
    const f = norm(sub(this.p.target, eyeOf(this.p)))
    const right = norm(cross(f, [0, 1, 0]))
    return { f, right, up: cross(right, f) }
  }

  /** The point under the pointer: on the ground, or level with the target where there is none. */
  private under(x: number, y: number): Vec3 {
    const r = this.el.getBoundingClientRect()
    const u = (x - r.left) / r.width
    const v = (y - r.top) / r.height
    const hit = this.pick?.(u, v)
    if (hit) return [...hit]
    const { p } = this
    const { f, right, up } = this.axes()
    const eye = eyeOf(p)
    const t = Math.tan(this.cam.fov / 2)
    const screenY = v + this.viewOffsetY / r.height
    const ray = add(f, add(mul(right, (u * 2 - 1) * t * (r.width / r.height)), mul(up, (1 - screenY * 2) * t)))
    let s = p.dist / dot(ray, f)
    if (ray[1] < 0) s = Math.min(s, (this.limits.ground - eye[1]) / ray[1])
    return mad(eye, ray, s)
  }

  private zoomBy(log: number, x: number, y: number) {
    this.touch()
    this.zoomAt = this.under(x, y)
    this.zoom = clamp(this.zoom + log, -2, 2)
  }

  /** Scales eye and target about the point zoomed at, which therefore stays where it is in the picture. Where that
   *  would hardly move the eye any more, everything moves on in the direction of that point. */
  private scale(by: number) {
    const { p, limits } = this
    const at = this.zoomAt ?? p.target
    const log = Math.log(by), back = clamp(log, 0, this.deep)
    const k = clamp(Math.exp(log - back), limits.minDistance / p.dist, limits.maxDistance / p.dist)
    if (k === 1 && by > 1 && !back) { this.zoom = 0; return }
    const eye = eyeOf(p), way = sub(at, eye), far = Math.max(len(way), 1e-3)
    const more = Math.max(0, STRIDE * Math.abs(log) - far * Math.abs(1 - k)) * (by < 1 ? 1 : -1)
    if (by < 1 && this.buried(mad(eye, way, 1 - k + more / far)) && !this.buried(eye)) { this.zoom = 0; return }
    this.deep = Math.min(DEEP, this.deep - back + Math.max(0, Math.log(k) - log))
    p.dist *= k
    p.target = mad(mad(at, sub(p.target, at), k), way, more / far)
    this.zoomAt = mad(at, way, more / far)
  }

  private buried(eye: Vec3): boolean {
    return !!this.earth && eye[1] < this.earth(eye[0], eye[2]) + 0.3
  }

  private touch() {
    this.last = performance.now()
    this.glide = null
  }

  private stop() {
    for (const v of [this.turn, this.shift, this.turnV, this.shiftV]) v[0] = v[1] = 0
    this.zoom = 0
  }

  private down(e: PointerEvent) {
    if (this.pointers.size === 2) return
    this.touch()
    this.stop()
    this.el.setPointerCapture(e.pointerId)
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    this.panning = e.button === 1 || e.button === 2 || e.shiftKey
    this.el.style.cursor = this.panning ? 'move' : 'grabbing'
    if (e.button === 1) e.preventDefault()
  }

  private move(e: PointerEvent) {
    const q = this.pointers.get(e.pointerId)
    if (!q) return
    this.touch()
    const dx = e.clientX - q.x
    const dy = e.clientY - q.y
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()]
      const other = q === a ? b : a
      const before = Math.hypot(q.x - other.x, q.y - other.y)
      q.x = e.clientX
      q.y = e.clientY
      const after = Math.hypot(q.x - other.x, q.y - other.y)
      this.shift[0] += dx / 2
      this.shift[1] += dy / 2
      if (before > 10 && after > 10) {
        // Fingers want to stay on what they touch, so without the smoothing of the wheel.
        this.zoomAt = this.under((q.x + other.x) / 2, (q.y + other.y) / 2)
        this.scale(before / after)
        this.settle()
      }
      return
    }
    q.x = e.clientX
    q.y = e.clientY
    const by = this.panning ? this.shift : this.turn
    by[0] += dx
    by[1] += dy
  }

  private up(e: PointerEvent) {
    if (!this.pointers.delete(e.pointerId)) return
    this.touch()
    // One finger left after a pinch: it must not start turning at speed.
    if (this.pointers.size) this.stop()
    else this.el.style.cursor = 'grab'
    this.panning = false
  }
}
