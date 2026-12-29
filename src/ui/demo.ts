import { FPS, type Camera, type PlayerState, type SceneCard, type SoundTrack, type Vec3 } from '../contracts'
import { add, cross, dot, norm, rng, smooth, sub } from '../math'
import { Orbit } from './orbit'
import { Sound } from './sound'
import { UI } from './ui'

/** Stand-in for the program: a clock, a bar that fills, made-up shaking and a few boxes for a picture. */

const DURATION = 20

export function hotelTrack(): SoundTrack {
  const n = DURATION * FPS
  const t: SoundTrack = { blasts: [], rumble: new Float32Array(n), crack: new Float32Array(n), glass: new Float32Array(n), center: new Float32Array(n * 3) }
  const r = rng(3)
  // Seven delay numbers, half a second apart, each a volley over the width of the building.
  for (let k = 0; k < 7; k++)
    for (let i = 0; i < 9; i++) t.blasts.push({ time: 1 + k * 0.5 + i * 0.017 + r() * 0.004, pos: [-24 + i * 6, 2 + (k % 3) * 9, (r() - 0.5) * 12], charge: 1 + r() * 2 })
  for (let f = 0; f < n; f++) {
    const s = f / FPS
    const fall = smooth(3.2, 6.5, s) * (1 - smooth(8.5, 13, s))
    const jag = 0.35 + 0.9 * r() ** 2
    t.rumble[f] = fall * jag + 0.012 * smooth(8, 9, s) * Math.exp(-(s - 9) / 3)
    t.crack[f] = smooth(1, 4, s) * (1 - smooth(6.5, 10, s)) * r() * 0.9
    t.glass[f] = smooth(1.2, 3, s) * (1 - smooth(5, 8, s)) * r() ** 3
    t.center.set([0, 25 * (1 - smooth(3, 8, s)) + 3, 0], f * 3)
  }
  return t
}

export function houseTrack(): SoundTrack {
  const n = DURATION * FPS
  const t: SoundTrack = { blasts: [], rumble: new Float32Array(n), crack: new Float32Array(n), glass: new Float32Array(n), center: new Float32Array(n * 3) }
  const r = rng(5)
  for (const [at, hard] of [[2, 0.5], [6.5, 0.8], [11, 0.65], [15.5, 1]])
    for (let f = Math.round(at * FPS), k = 0; f < n && k < 100; f++, k++) {
      const s = k / FPS
      t.rumble[f] += hard * (0.7 * Math.exp(-s / 0.04) + 0.16 * Math.exp(-s / 0.7) * r() + 0.2 * smooth(0.4, 0.8, s) * Math.exp(-s / 0.8) * r() ** 2)
      t.crack[f] += hard * 0.6 * Math.exp(-s / 0.3) * r()
      t.glass[f] += at > 6 && at < 7 ? 0.5 * Math.exp(-s / 0.25) * r() : 0
    }
  for (let f = 0; f < n; f++) t.center.set([-4, 4, 0], f * 3)
  return t
}

const swatch = (sky: string, wall: string, h: number) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 40"><path fill="${sky}" d="M0 0h64v40H0z"/><path fill="#6d6a62" d="M0 32h64v8H0z"/><path fill="${wall}" d="M20 ${34 - h}h24v${h}H20z"/></svg>`)}`
const scenes: SceneCard[] = [
  { id: 'hotel', name: 'Hotel', blurb: 'Eighteen storeys brought down by 63 charges in seven delays', preview: swatch('#9dc3e6', '#d9d2c2', 28) },
  { id: 'silo', name: 'Silo tower', blurb: 'A 65 m concrete tower felled like a tree', preview: swatch('#e8d9bf', '#a7a49c', 32) },
  { id: 'house', name: 'Brick house', blurb: 'Four swings of a five-tonne steel ball', preview: swatch('#c4ccd2', '#9a4f38', 16) },
  { id: 'chimney', name: 'Chimney', blurb: 'Folded in two on the way down' },
]
const views: Record<string, Camera> = {
  Street: { eye: [62, 1.7, 84], target: [0, 22, 0], fov: 0.75 },
  Drone: { eye: [-95, 48, 120], target: [0, 26, 0], fov: 0.65 },
  Close: { eye: [18, 3, 34], target: [0, 9, 0], fov: 0.9 },
}

const canvas = document.querySelector<HTMLCanvasElement>('#view')!
const orbit = new Orbit(canvas)
const sound = new Sound()
sound.enabled = false
const state: PlayerState = { duration: DURATION, ready: 0, time: 0, playing: true, speed: 1, sound: false, dust: true }
let prepare = 1.5
let track: SoundTrack
const log: string[] = []

const actions = {
  scene(id: string) {
    log.push(`scene ${id}`)
    ui.setScene(id)
    track = id === 'house' ? houseTrack() : hotelTrack()
    ui.setTrack(track)
    sound.setTrack(track)
    Object.assign(state, { ready: 0, time: 0, playing: true })
    prepare = 1.5
  },
  seek(t: number) {
    log.push(`seek ${t.toFixed(3)}`)
    state.time = t
  },
  play(on: boolean) {
    log.push(`play ${on}`)
    state.playing = on
  },
  speed(x: number) {
    log.push(`speed ${x}`)
    state.speed = x
  },
  view(name: string) {
    log.push(`view ${name}`)
    orbit.set(views[name], 1.4)
  },
  dust(on: boolean) {
    log.push(`dust ${on}`)
    state.dust = on
  },
  sound(on: boolean) {
    log.push(`sound ${on}`)
    state.sound = sound.enabled = on
  },
}
const ui = new UI(document.body, scenes, Object.keys(views), actions)
actions.scene('hotel')
orbit.set(views.Drone)

type Box = { at: Vec3; size: Vec3; color: Vec3 }
const boxes: Box[] = [{ at: [0, 27, 0], size: [56, 54, 16], color: [214, 205, 188] }]
const r = rng(11)
for (let i = 0; i < 46; i++) {
  const a = r() * 6.283
  const d = 75 + r() * 160
  const h = 6 + r() * 16
  boxes.push({ at: [Math.sin(a) * d, h / 2, Math.cos(a) * d], size: [10 + r() * 14, h, 10 + r() * 14], color: [150 + r() * 60, 120 + r() * 50, 100 + r() * 50] })
}

function draw() {
  const dpr = Math.min(devicePixelRatio, 2)
  const w = (canvas.width = Math.round(innerWidth * dpr))
  const h = (canvas.height = Math.round(innerHeight * dpr))
  const g = canvas.getContext('2d')!
  const { eye, target, fov } = orbit.camera
  const f = norm(sub(target, eye))
  const right = norm(cross(f, [0, 1, 0]))
  const up = cross(right, f)
  const k = h / 2 / Math.tan(fov / 2)
  const flat = norm([f[0], 0, f[2]])
  const horizon = h / 2 + (k * dot(up, flat) * -1) / Math.max(1e-3, dot(f, flat))
  const sky = g.createLinearGradient(0, horizon - h, 0, horizon)
  sky.addColorStop(0, '#6fa5d8')
  sky.addColorStop(1, '#eef4f8')
  g.fillStyle = sky
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#6b6f5c'
  g.fillRect(0, horizon, w, h)
  const height = 1 - smooth(3, 8, state.time) * 0.86
  const sun = norm([0.5, 0.8, 0.35])
  const faces: { depth: number; pts: [number, number][]; color: string }[] = []
  for (const [n, b] of boxes.entries()) {
    const size: Vec3 = n ? b.size : [b.size[0], b.size[1] * height, b.size[2]]
    const at: Vec3 = n ? b.at : [0, size[1] / 2, 0]
    for (let axis = 0; axis < 3; axis++)
      for (const s of [-1, 1]) {
        const nrm: Vec3 = [0, 0, 0]
        nrm[axis] = s
        const c = add(at, [nrm[0] * size[0] / 2, nrm[1] * size[1] / 2, nrm[2] * size[2] / 2])
        if (dot(sub(eye, c), nrm) <= 0) continue
        const [u, v] = [(axis + 1) % 3, (axis + 2) % 3]
        const pts: [number, number][] = []
        for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const p: Vec3 = [...c]
          p[u] += (i * size[u]) / 2
          p[v] += (j * size[v]) / 2
          const d = sub(p, eye)
          const z = dot(d, f)
          if (z < 0.5) break
          pts.push([w / 2 + (dot(d, right) / z) * k, h / 2 - (dot(d, up) / z) * k])
        }
        const light = 0.55 + 0.5 * Math.max(0, dot(nrm, sun))
        if (pts.length === 4) faces.push({ depth: Math.hypot(...sub(c, eye)), pts, color: `rgb(${b.color.map(x => x * light).join()})` })
      }
  }
  for (const q of faces.sort((a, b) => b.depth - a.depth)) {
    g.fillStyle = q.color
    g.beginPath()
    q.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    g.fill()
  }
  const dust = smooth(4, 9, state.time)
  if (dust) {
    const d = sub([0, 6, 0], eye)
    const z = dot(d, f)
    if (z > 1) {
      const x = w / 2 + (dot(d, right) / z) * k
      const y = h / 2 - (dot(d, up) / z) * k
      const rad = (dust * 70 * k) / z
      const c = g.createRadialGradient(x, y, 0, x, y, rad)
      c.addColorStop(0, 'rgba(214,208,196,.97)')
      c.addColorStop(0.7, 'rgba(206,200,190,.8)')
      c.addColorStop(1, 'rgba(206,200,190,0)')
      g.fillStyle = c
      g.fillRect(0, 0, w, h)
    }
  }
}

let last = performance.now()
const hold = { ready: NaN }
function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  if ((prepare -= dt) > 0) state.busy = 'Cutting 41,000 pieces'
  else {
    state.busy = undefined
    state.ready = Math.min(DURATION, state.ready + dt * 2.2)
  }
  if (!Number.isNaN(hold.ready)) state.ready = hold.ready
  if (state.playing) {
    state.time += dt * state.speed
    if (state.time > state.ready) state.time = state.ready < DURATION ? state.ready : 0
  }
  orbit.update(dt)
  draw()
  ui.update(state)
  const c = orbit.camera
  sound.update(state.time, state.playing, state.speed, c.eye, sub(c.target, c.eye))
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
Object.assign(window, { demo: { ui, orbit, sound, state, log, hold, hotelTrack, houseTrack, Sound } })
