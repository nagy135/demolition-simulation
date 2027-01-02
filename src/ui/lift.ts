import type { Vec3 } from '../contracts'
import { clamp } from '../math'
import { PARKING, inGarage } from '../props/home/plan'

const { door, z1 } = PARKING, SECONDS = 2.6
/** Somebody on foot can't pass it while it hangs lower than this. */
const CLEAR = 0.85

/** The door of the garage: a click sends it up or down and may turn it round on its way. Both pages share it. */
export class Lift {
  private to = 0
  private t = 0
  /** 0 shut, 1 open */
  get up() { return this.t * this.t * (3 - 2 * this.t) }
  get open() { return this.to === 1 }
  get moving() { return this.t !== this.to }
  get passable() { return this.up > CLEAR }
  get title() { return this.open ? 'Close the garage' : 'Open the garage' }
  set(open: boolean) { this.to = open ? 1 : 0; if (matchMedia('(prefers-reduced-motion: reduce)').matches) this.t = this.to }
  toggle() { this.set(!this.open) }
  /** `dt` in seconds; says whether it has moved. */
  step(dt: number) { if (!this.moving) return false; this.t = clamp(this.t + Math.sign(this.to - this.t) * dt / SECONDS, 0, 1); return true }

  private was = false
  /** Opens it for whoever has just been taken into the garage. After that it is up to the visitor. */
  visit(here: boolean) { if (here && !this.was) this.set(true); this.was = here }
}

/** How far along a ray the door or its opening is met, or Infinity: from the street, or from within, where it also hangs under the roof. */
export function aimed(eye: Vec3, dir: Vec3, up: number) {
  const within = inGarage(...eye)
  if (!within && !(eye[2] > z1 && dir[2] < 0)) return Infinity
  const meets = (k: 1 | 2, at: number, a: number, b: number) => {
    const t = (at - eye[k]) / dir[k], x = eye[0] + dir[0] * t, o = eye[3 - k] + dir[3 - k] * t
    return t > 0 && x > door.x0 && x < door.x1 && o > a && o < b ? t : Infinity
  }
  const t = meets(2, z1, PARKING.y, within ? door.h + 0.9 * up : door.h)
  return within && up > 0.5 ? Math.min(t, meets(1, 3.36, 6.45, z1)) : t
}
/** Whether a step on foot runs into the shut door. */
export const barred = (x: number, z: number, to: number) => x < door.x1 + 0.3 && x > door.x0 - 0.3 && Math.abs(to - z1) < 0.26 && Math.abs(to - z1) < Math.abs(z - z1)
