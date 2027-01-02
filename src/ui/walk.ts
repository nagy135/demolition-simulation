import type { Camera } from '../contracts'
import { clamp } from '../math'
import { firstFloor } from '../props/home/flat'
import { ATTIC, LEVEL, stair } from '../props/home/flat/kit'
import { groundFloor } from '../props/home/ground'
import { ENTRANCE, FRONT, REAR, SIDE } from '../props/home/ground/plan'
import { secondFloor } from '../props/home/upstairs'
import { STORE, headroom, storeDoor } from '../props/home/upstairs/plan'
import { GATE } from '../props/home/front'
import { STANDING } from '../props/home/parking'
import { ANNEX, CAGE, COURT, ENTRY, FAN, FIRST, GARAGE, GARAGE_STEPS, HALL, HOUSE, LANDING, LAWN, NICHE, OLD, PAD, PARKING, PATIO, PLANTER, SKEW, STEPS, TERRACE, TOP, WORKSHOP, fan, garageSteps, old, right, stairs } from '../props/home/plan'

const ramp = (z: number, from: number, to: number, low: number, high: number) => low + (high - low) * clamp((z - from) / (to - from), 0, 1)

/** Between the furniture of the workshop: from the door down into the kitchen, and up to the studio. */
function pottery(x: number, z: number) {
  const { x0, door, landing, down, pit, up, rail, climb, z0, z1 } = WORKSHOP
  if (z < z0 + 0.2) return x > door.x0 + 0.2 && x < door.x1 - 0.24 ? NICHE : null
  if (z < landing.z1 - 0.2) {
    if (x > door.x1 - 0.24 || x < x0 + 0.5) return null
    return ramp(x, landing.x0, landing.x0 - down.n * down.run + 0.1, NICHE, pit)
  }
  // past the kiln, then between the counter and the table
  if (z < 0.25) return x > x0 + 0.24 && x < -9.24 ? pit : null
  if (z < climb.z0 - 0.02 && x > x0 + 0.24 && x < -8.08) return pit
  if (z < rail + 0.1) return x > x0 + 0.2 && x < climb.x1 - 0.16 ? ramp(z, climb.z0 - 0.12, rail, pit, up) : null
  // the shelves and the aprons on one side, the tables on the other
  if (z < 2.85) return x > x0 + 0.24 && x < -9.32 ? up : null
  return z < z1 - 0.6 && x > x0 + 0.58 && x < -9.18 ? up : null
}

const below = groundFloor(), furniture = firstFloor(), above = secondFloor()
const clear = (blocks: readonly (readonly number[])[], x: number, z: number, clearance: number) => blocks.every(([a, b, c, d]) => {
  const dx = Math.max(a - x, 0, x - c), dz = Math.max(b - z, 0, z - d)
  return dx * dx + dz * dz >= clearance * clearance
})
/** From the drive through the open door, and past the car to the racks at the back. */
function parking(x: number, z: number) {
  const { door, y, z0, z1 } = PARKING
  if (z > z1 - 0.18) return x > door.x0 + 0.2 && x < door.x1 - 0.2 ? y : null
  return x > WORKSHOP.x0 + 0.18 && x < WORKSHOP.x1 - 0.18 && z > z0 + 0.2 && clear(STANDING, x, z, 0.14) ? y : null
}
/** Halfway up the stairs the plan of the first floor gives way to the one under the roof. */
const HALFWAY = (LEVEL + ATTIC) / 2
const steps = (x: number, z: number) => z < stair.back + 0.49 ? null : ramp(x, stair.foot + 0.1, stair.top, LEVEL, ATTIC)

/** In at the side entrance, past its open leaf, and through the rooms of the ground floor. */
const doorstep = (z: number) => z > ENTRANCE[0] + 0.24 && z < ENTRANCE[1] - 0.2
function groundRooms(x: number, z: number) {
  if (x > SIDE - 0.23) return doorstep(z) ? ENTRY : null
  return x > 0.23 - SIDE && z > REAR + 0.23 && z < FRONT - 0.23 && clear(below, x, z, 0.175) ? ENTRY : null
}

/** From the top of the stairs through the rooms under the roof, as far as the slopes leave room for a head. */
function attic(x: number, z: number) {
  if (z < stair.front && x < stair.foot && x > stair.top) return steps(x, z)
  if (z < STORE.z1 + 0.15) {
    if (z < STORE.z1 - 0.1 ? x < STORE.x0 + 0.18 || x > 4.47 : x < storeDoor[0] + 0.2 || x > storeDoor[2] - 0.2) return null
  } else if (Math.abs(x) > 4.47) return null
  return headroom(z) > 1.72 && clear(above, x, z, 0.175) ? ATTIC : null
}

/** From the courtyard, past the open leaf and into the hall. */
function apartment(x: number, z: number) {
  if (z < -10.87) return x > 2.18 && x < 2.62 ? ramp(z, -11.3, -11.1, COURT, LEVEL) : null
  if (z < -9.18) {
    if (x < ANNEX + 0.76 || x > 3.78) return null
  } else if (z < -8.47) {
    if (x < 2.035 || x > 2.68) return null
  } else if (Math.abs(x) > 4.7 || z > -0.72 || (x > 3 && z < -7.46)) return null
  if (!clear(furniture, x, z, 0.175)) return null
  if (z < -8.47) return LEVEL
  if (z < stair.front && x < stair.foot && x > stair.top) return steps(x, z)
  return LEVEL
}

/** The buildings of the garden. Their doors stay shut: only who starts inside walks there. Floor, room, what stands in it. */
const SHEDS: { y: number; room: number[]; blocks: number[][] }[] = [
  // shop: bench at the back, rakes and spades on the left
  { y: PAD + 0.02, room: [-9.1, -18.15, -6.75, -16.05], blocks: [[-9.1, -18.15, -7.5, -17.6], [-9.1, -17.6, -8.85, -16.3]] },
  // the large aviary: trunk, two birds at eye level and where a third one flies
  { y: CAGE + 0.04, room: [1.85, -24.9, 4.4, -22.65], blocks: [[2.7, -23.4, 2.9, -23.25], [3.1, -23.45, 3.3, -23.25], [3.8, -23.95, 4, -23.75], [1.85, -24, 2.7, -22.65]] },
  // birdhouse: wall across, nest boxes, counter
  { y: 11.5, room: [-4.56, -30.06, 4.22, -25.04], blocks: [[-1.15, -30.06, -1.03, -26.6], [-0.85, -30.06, 4.11, -29.55], [-0.9, -25.7, 1.5, -25.04]] },
  // garden house: bench and stool
  { y: 16.54, room: [0.42, -39.28, 4.98, -36.62], blocks: [[0.42, -39.28, 3.2, -38.66], [1.58, -38.22, 1.82, -37.98]] },
]
function shed(x: number, z: number) {
  for (const { y, room: [a, b, c, d], blocks } of SHEDS) if (x > a && x < c && z > b && z < d) return x > a + 0.22 && x < c - 0.22 && z > b + 0.22 && z < d - 0.22 && clear(blocks, x, z, 0.2) ? y : null
}

// Walkable strips in the house plan, inset for shoulders. Unlike the orbit camera's
// ground clearance these follow the paving, including the stairs under the gate roof.
// `from` is the height of whoever asks: it tells the storeys apart.
export function floor(x: number, z: number, from = 0) {
  const inside = shed(x, z)
  if (inside !== undefined) return inside
  if (Math.abs(x) < HOUSE.side && z >= -11.61 && z < HOUSE.front) return from > HALFWAY ? attic(x, z) : from > ENTRY - 0.5 && from < (ENTRY + LEVEL) / 2 ? groundRooms(x, z) : apartment(x, z)
  if (z >= 9.7 && z <= 16.3 && Math.abs(x) < 15) return 0
  if (z >= 8.95 && z < 9.7 && x > -10 && x < 8.1) return 0
  if (z >= 3 && z < 8.95) {
    if (z > GARAGE.z1 && x > -10.05 && x < -7.1) return 0
    if (x > -6.75 && x < 5.3 && Math.hypot(x + 1.64, z - 7.6) > 0.6) return x < -5.35 && z > 5.1 && z < 7.95 && (z > 7.1 || x < -5.75) ? null : 0 // the wall with the meters, and the bins behind it
    if (z > 7.98 && x >= 5.3 && x < 7.35) return 0
    if (x > GATE.in0 + 0.27 && x < GATE.in1 - 0.27) return ramp(z, 6, 3, 0.06, TERRACE)
  }
  // Front path, passage beside the garage, and the two flights on the right.
  if (z >= HOUSE.front + 0.25 && z <= 1.23 && x > -6.2 && x < 6.1) return TERRACE
  if (z < HOUSE.front + 0.25 && z > HALL.front - 0.2 && x > -6.47 && x < -HOUSE.side - 0.28) return ramp(z, -1.3, -2.2, TERRACE, NICHE)
  // The hall: the mosaic ahead, open steps to the patio on its left, the workshop behind the door on the other side.
  if (z <= HALL.front - 0.2 && z > HALL.back + 0.25 && x > HALL.left + 0.22 && x < -HOUSE.side - 0.28) return NICHE
  if (x > GARAGE.x0 && x < GARAGE.x1 && z > HALL.front - 0.2 && z <= GARAGE.z1) return z > WORKSHOP.rail && from < 0.9 ? parking(x, z) : pottery(x, z)
  if (z >= -0.2 && z < 3 && x > 5.98 && x < 7.38) return TERRACE
  if (z < -0.2 && z > -10.6 && x < right(z) - 0.23) {
    if (z > -3.72 && x > right(z) - 1.03) return ramp(z, -0.2, -3.5, TERRACE, ENTRY)
    if (z <= -3.72 && z > -6.8 && (x > 6.85 || (x > 6.1 && z < -4.4 && z > -6.2) || doorstep(z))) return ENTRY
    if (z <= -6.8 && x > right(z) - 0.92) return ramp(z, -7, -10.4, ENTRY, LANDING)
  }
  // Turn left on the landing, then up either side of the court planter.
  if (z <= -10.6 && z > -11.42 && x > 5.77 && x < right(z) - 0.23) return ramp(x, 7.46, 6.2, LANDING, COURT)
  if (z <= -11.38 && z > -13.42 && x > ANNEX - 0.65 && x < 6.08) {
    if (z > -11.61 && x < HOUSE.side + 0.27) return null
    if (z < -12.02 && x > PLANTER.x0 - 0.23 && x < PLANTER.x1 + 0.23) return null
    return ramp(z, -12.36, -13.42, COURT, LAWN)
  }
  // Lawn and old steps descending to the patio behind the garage.
  if (x > OLD.x0 + 0.2 && x < OLD.x1 - 0.2 && z < OLD.z0 && z > -14.3) return old(z)
  if (x > -9.5 && x < -6.65 && z >= OLD.z0 && z < -6) return PATIO
  if (x > GARAGE_STEPS.x0 + 0.22 && x < GARAGE_STEPS.x1 - 0.22 && z >= -6 && z <= HALL.back + 0.25) return garageSteps(z, true)
  if (z <= -13.42 && z > STEPS.f[0][0] && x > -9.5 && x < 8.4) {
    // the planter of the fig, the fan of steps to the shop, the rockery
    if (x < -6 && z < (x < -7 ? -14.3 : -14.6)) return null
    if (x < FAN.x1 && z < fan(x) + 0.2) return null
    if (x < -4.5 && z > -13.87) return null
    if (x > 6.08 && z > -14.25) return null
    if (x > PLANTER.x0 - 0.23 && x < PLANTER.x1 + 0.23 && z > -14.21) return null
    if (Math.hypot(x + 1.85, z + 15.6) < 0.5) return null
    return LAWN
  }
  // Garden steps, the level path past the aviaries and the top of the hill.
  if (z <= STEPS.f[0][0] && z > -35.6 && x > STEPS.x0 + 0.22 && x < STEPS.x1 - 0.22) return stairs(z)
  if (z < -20.22 && z > -20.95 && x > -5.2 && x < 11.9) return FIRST
  if (z <= -35.6 && z > -41 && x > -3 && x < 7.45 && (x < 0 || x > 5.5 || z > -36.1)) return TOP
  return null
}

const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']

export type Start = [x: number, z: number, yaw: number, pitch: number, height?: number]
export const street: Start = [6.16, 15.9, -0.065, 0.2]
export const garden: Start = [5.65, -16.3, 2.43, 0.15]
export const rear: Start = [1.98, -12.29, Math.PI + 0.47, -0.07]
export const apartmentStart: Start = [1.68, -3.72, Math.PI + 0.28, -0.18]
export const groundFloorStart: Start = [4.66, -5.64, Math.PI / 2 + 0.03, -0.1, ENTRY]
export const secondFloorStart: Start = [-1.72, -6.95, Math.PI + 0.75, -0.14, ATTIC]
export const workshop: Start = [-7.76, -1.6, 3.4, -0.12]
export const garage: Start = [-9.3, 9.35, -0.1, -0.06]
export const shop: Start = [-7.05, -16.4, 0.8, -0.14]
export const terrace: Start = [1.5, -20.6, Math.PI, -0.12]
export const aviary: Start = [3.1, -24.6, Math.PI, -0.05]
export const birdhouse: Start = [3.7, -25.6, 1.12, -0.06]
export const gardenHouse: Start = [4.5, -37.05, 1.05, -0.12]

/** What somebody standing there sees. */
const sight = (x: number, z: number, ground: number, yaw: number, pitch: number): Camera => {
  const y = ground + 1.64, h = Math.cos(pitch)
  return {
    eye: [x, y, z],
    target: [x - h * Math.sin(yaw), y + Math.sin(pitch), z - h * Math.cos(yaw)],
    fov: clamp(70 * innerHeight / innerWidth, 70, 88) * Math.PI / 180,
  }
}
export const standing = ([x, z, yaw, pitch, height]: Start) => sight(x, z, floor(x, z, height)!, yaw, pitch)

/** The house page and the demolition player use the same eye-level camera and inputs. */
export function walker(canvas: HTMLCanvasElement, start: () => Start, onToggle: (on: boolean) => void, onCamera?: (view: Camera) => void, door?: { /** a click or a tap on the picture */ tap: (x: number, y: number) => void; /** a step that runs into it */ bars: (x: number, z: number, to: number) => boolean }) {
  const button = document.createElement('button')
  button.type = 'button'
  button.id = 'walk'
  button.setAttribute('aria-pressed', 'false')
  button.innerHTML = `<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="14" cy="4" r="2"/><path d="m6 12 1-3 5-2 3 4 4 1m-7-5-2 7 5 3 1 5m-6-8-2 5-4 2"/></svg><span>Walk</span>`
  const surface = document.createElement('div')
  surface.id = 'foot'
  surface.innerHTML = `
  <div id="stick" aria-hidden="true"><i></i></div>
  <div id="guide"><span>WASD to walk · Shift to sprint · Drag to look · Esc to exit</span><span class="touch">Move with the stick · Drag to look</span></div>`
  canvas.after(surface)
  const stick = surface.querySelector<HTMLElement>('#stick')!
  const knob = stick.querySelector('i')!
  const held = new Set<string>()
  const pressed = (code: string) => held.has(code) ? 1 : 0
  let active = false, x: number, z: number, ground: number, yaw: number, pitch: number, across = 0, forward = 0
  let drag: { id: number; x: number; y: number; /** pressed here, unless it has moved since */ at: [number, number] | null } | null = null, thumb: number | null = null
  let camera: Camera
  const place = () => {
    camera = sight(x, z, ground, yaw, pitch)
    onCamera?.(camera)
  }
  const reset = () => {
    held.clear()
    drag = thumb = null
    across = forward = 0
    knob.style.transform = ''
  }
  const toggle = (on: boolean, at?: Start) => {
    if (on === active) return
    active = on
    canvas.inert = on
    document.body.classList.toggle('walking', on)
    button.querySelector('span')!.textContent = on ? 'Exit walk' : 'Walk'
    button.setAttribute('aria-pressed', String(on))
    reset()
    onToggle(on)
    if (on) {
      let height: number | undefined
      ;[x, z, yaw, pitch, height] = at ?? start()
      ground = floor(x, z, height)!
      place()
    }
  }
  button.onclick = e => {
    if (e.detail) button.blur()
    toggle(!active)
  }
  window.addEventListener('blur', reset)
  window.addEventListener('keydown', e => {
    if (!active || e.altKey || e.ctrlKey || e.metaKey) return
    if ((e.target as Element).closest?.('[role=menu]')) return // an open menu has its own use for the arrows and Esc
    if (e.code !== 'Escape' && !keys.includes(e.code)) return
    // Walking owns D and the arrows while the player is still available.
    e.preventDefault()
    e.stopImmediatePropagation()
    if (e.code === 'Escape') toggle(false)
    else held.add(e.code)
  }, true)
  window.addEventListener('keyup', e => held.delete(e.code))

  surface.onpointerdown = e => {
    if (e.button !== 0) return
    if (stick.contains(e.target as Node)) {
      if (thumb != null) return
      thumb = e.pointerId
    } else {
      if (drag) return
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, at: [e.clientX, e.clientY] }
    }
    surface.setPointerCapture(e.pointerId)
    move(e)
  }
  const move = (e: PointerEvent) => {
    if (e.pointerId === thumb) {
      const r = stick.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2
      const scale = Math.max(34, Math.hypot(dx, dy))
      across = dx / scale
      forward = -dy / scale
      knob.style.transform = `translate(${across * 34}px,${-forward * 34}px)`
    } else if (e.pointerId === drag?.id) {
      if (drag.at && Math.hypot(e.clientX - drag.at[0], e.clientY - drag.at[1]) > 5) drag.at = null
      const speed = 3.2 / Math.min(innerWidth, innerHeight)
      yaw -= (e.clientX - drag.x) * speed
      pitch = clamp(pitch - (e.clientY - drag.y) * speed, -1.48, 1.48)
      drag.x = e.clientX
      drag.y = e.clientY
      place()
    }
  }
  surface.onpointermove = move
  surface.onlostpointercapture = surface.onpointercancel = surface.onpointerup = e => {
    if (e.pointerId === drag?.id) {
      const tapped = e.type === 'pointerup' && drag.at
      drag = null
      if (tapped) door?.tap(e.clientX, e.clientY)
    }
    if (e.pointerId === thumb) {
      thumb = null
      across = forward = 0
      knob.style.transform = ''
    }
  }

  return {
    button,
    get active() { return active },
    get camera() { return camera },
    leave() { toggle(false) },
    /** Starts there instead of at the place for the current view. */
    enter(at: Start) { toggle(true, at) },
    resize() { if (active) place() },
    update(dt: number) {
      const turn = pressed('ArrowLeft') - pressed('ArrowRight')
      const f = forward + (pressed('KeyW') || pressed('ArrowUp')) - (pressed('KeyS') || pressed('ArrowDown'))
      const r = across + pressed('KeyD') - pressed('KeyA')
      if (!turn && !f && !r) return
      yaw += turn * dt * 1.8
      const sprint = pressed('ShiftLeft') || pressed('ShiftRight') ? 2.3 : 1
      const distance = 1.85 * sprint * dt / Math.max(1, Math.hypot(f, r))
      // At a run a slow frame covers more than one stair: go there in short strides.
      const strides = Math.max(1, Math.ceil(distance / 0.07))
      const dx = (r * Math.cos(yaw) - f * Math.sin(yaw)) * distance / strides
      const dz = (-r * Math.sin(yaw) - f * Math.cos(yaw)) * distance / strides
      // Slide along walls, without stepping across a drop between adjacent paths.
      const step = (a: number, b: number) => {
        const y = floor(a, b, ground)
        if (y === null || Math.abs(y - ground) >= 0.22 || (y < 0.5 && door?.bars(a, z, b))) return false
        x = a
        z = b
        ground = y
        return true
      }
      for (let i = 0; i < strides; i++) {
        step(x + dx, z)
        if (!step(x, z + dz) && x > 6.8 && z < -0.2 && z > -10.6) {
          // The side stair walls run askew. Slide along them even with only W or S held.
          step(x - SKEW * dz, z + dz)
        }
      }
      place()
    },
  }
}
