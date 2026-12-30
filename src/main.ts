import type { PlayerState, Vec3 } from './contracts'
import { openGPU } from './gpu'
import { Renderer } from './render/renderer'
import { SCENES } from './scenes'
import { LOOK } from './dust/painter'
import type { Demolition } from './scenes/scene'
import { Show } from './show'
import { Orbit } from './ui/orbit'
import { Sound } from './ui/sound'
import { UI } from './ui/ui'

const canvas = document.createElement('canvas')
canvas.id = 'view'
document.body.prepend(canvas)
const orbit = new Orbit(canvas)
const sound = new Sound()
const state: PlayerState = { duration: 1, ready: 0, time: 0, playing: true, speed: 1, sound: sound.enabled, dust: true }

let device: GPUDevice
let renderer: Renderer
let scene: Demolition
let show: Show | null = null
let stop = new AbortController()
let busy = false // a frame is being simulated
let live = true // following the simulation as it goes
const FILM = 'Film'
let film = 0 // since when the camera has been led from shot to shot, 0: by hand
/** for tests and films */
const debug = {
  hold: false, state, orbit, sound, scenes: SCENES,
  get show() { return show },
  get actions() { return actions },
  get device() { return device },
  get sharp() { return sharp },
  get renderer() { return renderer },
  draw(t: number) { live = false; state.playing = false; state.time = t; picture(); return device.queue.onSubmittedWorkDone() },
}

const actions = {
  scene(id: string) { if (id !== scene?.id) void open(id) },
  seek(t: number) { live = false; state.time = t },
  play(on: boolean) { live = false; state.playing = on },
  speed(x: number) { state.speed = x },
  view(name: string) {
    film = name === FILM ? performance.now() : 0
    if (!film) orbit.set(scene.views[name], 1.6)
  },
  dust(on: boolean) { state.dust = on },
  sound(on: boolean) { state.sound = sound.enabled = on },
}
const ui = new UI(document.body, SCENES.map(({ id, name, blurb }) => ({ id, name, blurb, preview: `${import.meta.env.BASE_URL}previews/${id}.jpg` })), [], actions)

async function open(id: string) {
  stop.abort()
  stop = new AbortController()
  const mine = stop
  scene = SCENES.find(s => s.id === id) ?? SCENES[0]
  history.replaceState(null, '', '#' + scene.id)
  ui.setScene(scene.id)
  const views = [...Object.keys(scene.views), FILM]
  film = 0
  ui.setViews(views, views[0])
  ui.setTrack(null)
  sound.setTrack(null)
  while (busy) await new Promise(r => setTimeout(r, 5))
  show?.destroy()
  show = null
  shown = ''
  await device.queue.onSubmittedWorkDone()
  orbit.earth = scene.earth
  orbit.set(scene.views[views[0]])
  live = true
  Object.assign(state, { duration: scene.seconds, ready: 0, time: 0, playing: true, busy: 'Putting up the building' })
  const next = await Show.load(device, renderer, scene, mine.signal, s => (state.busy = s))
  if (!next || mine.signal.aborted) return next?.destroy()
  show = next
  state.busy = undefined
  ui.setTrack(show.track)
  sound.setTrack(show.track)
}

async function simulate() {
  const s = show
  if (!s || busy || s.done >= s.frames || debug.hold) return
  busy = true
  try {
    await s.advance()
    if (s === show) {
      state.ready = s.done >= s.frames ? scene.seconds : (s.done - 1) / 30
      // once everything is known the film starts over, at full speed
      if (s.done >= s.frames && live) { live = false; state.time = 0; state.playing = true }
    }
  } finally { busy = false }
}

/** The shots of a scene follow from the time alone, so that they are the same when going back and in slow motion. */
function shoot(time: number) {
  if (orbit.touched > film) { film = 0; return } // a hand on the picture takes over from here
  const names = Object.keys(scene.views)
  const shots = scene.film ?? names.map((n, i): [number, string] => [(i * scene.seconds) / names.length, n])
  let k = 0
  while (k + 1 < shots.length && shots[k + 1][0] <= time) k++
  const t = time - shots[k][0]
  orbit.lead(scene.views[shots[k][1]], (k % 2 ? -0.02 : 0.02) * t, 1 - 0.012 * t)
}

let last = 0
let underway = 0
function tick(now: number) {
  requestAnimationFrame(tick)
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  orbit.update(dt)
  void simulate()
  const s = show
  if (s) {
    if (live) state.time = state.ready
    else if (state.playing) {
      const end = state.ready
      state.time += dt * state.speed
      if (state.time >= end) state.time = end < scene.seconds ? end : 0
    }
  }
  if (s && film) shoot(state.time)
  sound.update(state.time, state.playing && !live && !!s, state.speed, orbit.camera.eye, orbit.camera.target)
  ui.update(state)
  if (!s || !s.done || underway > 1) return
  // while the rest is still being computed every second picture will do
  if (s.done < s.frames && !debug.hold && now - drawn < 30) return
  // the same picture twice would only cost power, but one that stands still gets all the pixels there are
  const { eye, target, fov } = orbit.camera
  const sight = [state.time, state.dust, s.done === 1, fov, ...eye, ...target].join()
  if (sight !== seen) { seen = sight; since = now }
  still = now - since > 250
  const ratio = Math.min(2, devicePixelRatio) * (still ? 1 : sharp)
  const w = Math.round(canvas.clientWidth * ratio)
  const h = Math.round(canvas.clientHeight * ratio)
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
  const key = [sight, still, w, h].join()
  if (key !== shown) {
    if (state.playing && s.done >= s.frames) keepPace(now - drawn)
    picture()
    drawn = now
  }
  shown = key
}
let shown = ''
let seen = ''
let since = 0
let still = false
let drawn = 0

/** A film must run smoothly: where the graphics card can't keep up, the pictures get a little coarser. If all is well
 *  for a while, for instance because another program is done, they get finer again, but not over and over. */
let sharp = 1
let pace = 16
let counted = 0
let tries = 3
function keepPace(gap: number) {
  if (gap > 250) return // the page was asleep
  pace += (gap - pace) * 0.06
  counted++
  if (counted > 50 && pace > 19 && sharp > 0.6) sharp *= 0.88
  else if (counted > 240 && pace < 17.3 && sharp < 1 && tries) { sharp = Math.min(1, sharp / 0.88); tries-- }
  else return
  pace = 16
  counted = 0
}

function picture() {
  const s = show!
  const enc = device.createCommandEncoder()
  const { eye, target, fov } = orbit.camera
  const q = s.shake(state.time, eye)
  const far = Math.hypot(target[0] - eye[0], target[1] - eye[1], target[2] - eye[2])
  const camera = { eye, target: target.map((x, i) => x + q[i] * far) as Vec3, fov }
  s.seek(enc, state.time, renderer.sunDir)
  s.dust.painter.look.rays = LOOK.rays * (still ? 2 : sharp) // a picture with fewer pixels needs fewer rays, too
  renderer.draw(enc, context.getCurrentTexture().createView(), canvas.width, canvas.height, {
    camera, poses: s.poses, rest: s.rest, time: state.time, dust: state.dust ? s.dust : undefined, chips: s.chips, flashes: s.flashes(state.time), fallout: scene.fallout,
  })
  device.queue.submit([enc.finish()])
  underway++
  void device.queue.onSubmittedWorkDone().then(() => underway--)
}

const context = canvas.getContext('webgpu')!
try {
  device = await openGPU()
  const format = navigator.gpu.getPreferredCanvasFormat()
  context.configure({ device, format, alphaMode: 'opaque' })
  void device.lost.then(i => { if (i.reason !== 'destroyed') ui.fail('The graphics card stopped answering. Reload the page to try again.') })
  state.busy = 'Loading textures and sky'
  ui.update(state)
  renderer = await Renderer.create(device, format)
  Object.assign(window, { demo: debug })
  addEventListener('hashchange', () => actions.scene(location.hash.slice(1)))
  requestAnimationFrame(tick)
  await open(location.hash.slice(1))
} catch (e) {
  console.error(e)
  ui.fail(e instanceof Error ? e.message : String(e))
}
