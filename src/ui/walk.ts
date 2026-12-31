import type { Camera } from '../contracts'
import { clamp } from '../math'
import { GATE } from '../props/home/front'
import { COURT, ENTRY, FIRST, GARAGE, GARAGE_STEPS, LANDING, LAWN, NICHE, OLD, PATIO, SKEW, STEPS, TERRACE, TOP, TUNNEL, garageSteps, old, right, stairs, tunnelFloor } from '../props/home/plan'

const ramp = (z: number, from: number, to: number, low: number, high: number) => low + (high - low) * clamp((z - from) / (to - from), 0, 1)

// Walkable strips in the house plan, inset for shoulders. Unlike the orbit camera's
// ground clearance these follow the paving, including the stairs under the gate roof.
export function floor(x: number, z: number) {
  if (z >= 9.7 && z <= 16.3 && Math.abs(x) < 15) return 0
  if (z >= 8.95 && z < 9.7 && x > -10 && x < 8.1) return 0
  if (z >= 3 && z < 8.95) {
    if (x > -6.75 && x < 5.3 && Math.hypot(x + 1.64, z - 7.6) > 0.6) return 0
    if (z > 7.98 && x >= 5.3 && x < 7.35) return 0
    if (x > GATE.in0 + 0.27 && x < GATE.in1 - 0.27) return ramp(z, 6, 3, 0.06, TERRACE)
  }
  // Front path, passage beside the garage, and the two flights on the right.
  if (z >= 0.25 && z <= 1.23 && x > -6.2 && x < 6.1) return TERRACE
  if (z < 0.25 && z > TUNNEL.back + 0.16 && x > -6.47 && x < -5.58) return ramp(z, -1.3, -2.2, TERRACE, NICHE)
  // Turn left at the mosaic and climb into the tunnel, then turn right through the rear door.
  if (z > TUNNEL.back + 0.16 && z < TUNNEL.front - 0.2 && x > TUNNEL.jamb + 0.18 && x <= -6.47) return tunnelFloor(x, true)
  if (z > GARAGE.z0 - 0.3 && z <= TUNNEL.back + 0.16 && x > TUNNEL.jamb + 0.18 && x < TUNNEL.hinge - 0.25) return GARAGE_STEPS.low
  if (z >= -0.2 && z < 3 && x > 5.98 && x < 7.38) return TERRACE
  if (z < -0.2 && z > -10.6 && x < right(z) - 0.23) {
    if (z > -3.72 && x > right(z) - 1.03) return ramp(z, -0.2, -3.5, TERRACE, ENTRY)
    if (z <= -3.72 && z > -6.8 && (x > 6.85 || (x > 5.62 && z < -4.4 && z > -5.2))) return ENTRY
    if (z <= -6.8 && x > right(z) - 0.92) return ramp(z, -7, -10.4, ENTRY, LANDING)
  }
  // Turn left on the landing, then up either side of the court planter.
  if (z <= -10.6 && z > -11.42 && x > 5.77 && x < right(z) - 0.23) return ramp(x, 7.46, 6.2, LANDING, COURT)
  if (z <= -11.38 && z > -13.42 && x > -0.7 && x < 6.08) {
    if (z > -11.61 && x < 5.57) return null
    if (z < -12.02 && x > 2.37 && x < 5.13) return null
    return ramp(z, -12.36, -13.42, COURT, LAWN)
  }
  // Lawn and old steps descending to the patio behind the garage.
  if (x > OLD.x0 + 0.2 && x < OLD.x1 - 0.2 && z < OLD.z0 && z > -14.45) return old(z)
  if (x > -9.5 && x < -6.65 && z >= OLD.z0 && z < -6) return PATIO
  if (x > GARAGE_STEPS.x0 + 0.22 && x < GARAGE_STEPS.x1 - 0.22 && z >= -6 && z <= GARAGE.z0 - 0.3) return garageSteps(z, true)
  if (z <= -13.42 && z > STEPS.f[0][0] && x > -9.5 && x < 8.4) {
    if (x < -4.5 && (z < -14.9 || z > -13.87)) return null
    if (x > 6.08 && z > -14.25) return null
    if (x > 2.37 && x < 5.13 && z > -14.21) return null
    if (Math.hypot(x + 1.85, z + 15.6) < 0.5) return null
    return LAWN
  }
  // Garden steps, the level path past the aviaries and the top of the hill.
  if (z <= STEPS.f[0][0] && z > -35.6 && x > STEPS.x0 + 0.22 && x < STEPS.x1 - 0.22) return stairs(z)
  if (z < -20.22 && z > -20.95 && x > -5.2 && x < 11.9) return FIRST
  if (z <= -35.6 && z > -41 && x > -3 && x < 7.45 && (x < 0 || x > 5.5 || z > -36.1)) return TOP
  return null
}

const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']

type Start = [x: number, z: number, yaw: number, pitch: number]
export const street: Start = [6.16, 15.9, -0.065, 0.2]
export const garden: Start = [5.65, -16.3, 2.43, 0.15]

/** The house page and the demolition player use the same eye-level camera and inputs. */
export function walker(canvas: HTMLCanvasElement, start: () => Start, onToggle: (on: boolean) => void, onCamera?: (view: Camera) => void) {
  const button = document.createElement('button')
  button.type = 'button'
  button.id = 'walk'
  button.setAttribute('aria-pressed', 'false')
  button.innerHTML = `<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="14" cy="4" r="2"/><path d="m6 12 1-3 5-2 3 4 4 1m-7-5-2 7 5 3 1 5m-6-8-2 5-4 2"/></svg><span>Walk</span>`
  const surface = document.createElement('div')
  surface.id = 'foot'
  surface.innerHTML = `
  <div id="stick" aria-hidden="true"><i></i></div>
  <div id="guide"><span>WASD to walk · Drag to look · Esc to exit</span><span class="touch">Move with the stick · Drag to look</span></div>`
  canvas.after(surface)
  const stick = surface.querySelector<HTMLElement>('#stick')!
  const knob = stick.querySelector('i')!
  const held = new Set<string>()
  const pressed = (code: string) => held.has(code) ? 1 : 0
  let active = false, x: number, z: number, yaw: number, pitch: number, across = 0, forward = 0
  let drag: { id: number; x: number; y: number } | null = null, thumb: number | null = null
  let camera: Camera
  const place = () => {
    const y = floor(x, z)! + 1.64
    const h = Math.cos(pitch)
    camera = {
      eye: [x, y, z],
      target: [x - h * Math.sin(yaw), y + Math.sin(pitch), z - h * Math.cos(yaw)],
      fov: clamp(70 * innerHeight / innerWidth, 70, 88) * Math.PI / 180,
    }
    onCamera?.(camera)
  }
  const reset = () => {
    held.clear()
    drag = thumb = null
    across = forward = 0
    knob.style.transform = ''
  }
  const toggle = (on: boolean) => {
    if (on === active) return
    active = on
    canvas.inert = on
    document.body.classList.toggle('walking', on)
    button.querySelector('span')!.textContent = on ? 'Exit walk' : 'Walk'
    button.setAttribute('aria-pressed', String(on))
    reset()
    onToggle(on)
    if (on) {
      [x, z, yaw, pitch] = start()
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
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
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
    if (e.pointerId === drag?.id) drag = null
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
    resize() { if (active) place() },
    update(dt: number) {
      const turn = pressed('ArrowLeft') - pressed('ArrowRight')
      const f = forward + (pressed('KeyW') || pressed('ArrowUp')) - (pressed('KeyS') || pressed('ArrowDown'))
      const r = across + pressed('KeyD') - pressed('KeyA')
      if (!turn && !f && !r) return
      yaw += turn * dt * 1.8
      const distance = 1.85 * dt / Math.max(1, Math.hypot(f, r))
      const dx = (r * Math.cos(yaw) - f * Math.sin(yaw)) * distance
      const dz = (-r * Math.sin(yaw) - f * Math.cos(yaw)) * distance
      // Slide along walls, without stepping across a drop between adjacent paths.
      const canStep = (a: number, b: number) => {
        const y = floor(a, b)
        return y !== null && Math.abs(y - floor(x, z)!) < 0.22
      }
      if (canStep(x + dx, z)) x += dx
      if (canStep(x, z + dz)) z += dz
      else if (x > 6.8 && z < -0.2 && z > -10.6) {
        // The side stair walls run askew. Slide along them even with only W or S held.
        const along = x - SKEW * dz
        if (canStep(along, z + dz)) { x = along; z += dz; }
      }
      place()
    },
  }
}
