import type { Camera, PlayerState, Vec3 } from './contracts'
import { blank, cutAt, drift, isOn, shareAt, type Film } from './film/flow'
import { flight, led as filmed } from './film/path'
import { frame, record } from './film/record'
import { TEMPLATES } from './film/templates'
import { openGPU } from './gpu'
import { Renderer } from './render/renderer'
import { SCENES } from './scenes'
import { LOOK } from './dust/painter'
import { GATE } from './props/home/front'
import { inGarage, indoors, onDrive } from './props/home/plan'
import { add as plus, cross, mul, norm, sub } from './math'
import type { Demolition } from './scenes/scene'
import { Show } from './show'
import { FilmBar, GAP } from './ui/film'
import { Lift, aimed, barred } from './ui/lift'
import { Orbit } from './ui/orbit'
import { Sound } from './ui/sound'
import { UI } from './ui/ui'
import { apartmentStart, garage, garden, groundFloorStart, rear, secondFloorStart, street, walker, workshop } from './ui/walk'
import './ui/walk.css'

const canvas = document.createElement('canvas')
canvas.id = 'view'
document.body.prepend(canvas)
const orbit = new Orbit(canvas)
const sound = new Sound()
const state: PlayerState = { duration: 1, ready: 0, time: 0, playing: true, speed: 1, sound: sound.enabled, dust: true, charges: false }

let device: GPUDevice
let renderer: Renderer
let scene: Demolition
let pattern: string | undefined
let show: Show | null = null
let stop = new AbortController()
let busy = false // a frame is being simulated
let live = true // following the simulation as it goes
const FILM = 'Film'
let film = 0 // since when the camera has been led from shot to shot, 0: by hand
/** What is shown is the recorder's film at its head: the moment, and the camera if there are points to lead it. */
let led: { since: number; camera?: Camera; playing: boolean } | null = null
/** Smoke and charges as they were before the recorder came: while it is open, its film says when they are seen. */
let own = { dust: true, charges: false }
function asFilmed(at = bar.at) {
  state.dust = isOn(bar.film.smoke, at)
  state.charges = isOn(bar.film.charges, at)
  cut = cutAt(bar.film.cut, at)
}
/** How far the cross section has come, 0 .. 1. Only a film has one. */
let cut = 0
/** How much of the smoke is there, 0 .. 1. It goes after `state.dust`, but takes its time. */
let smoke = 1
let filming: AbortController | null = null // a film is being written
let written: { name: string; file: Blob } | null = null
const bar = new FilmBar({
  open(on) {
    film = 0
    if (on) own = { dust: state.dust, charges: state.charges }
    else { land(); Object.assign(state, own); cut = 0 }
  },
  add,
  update(p) {
    p.camera = snapshot()
    if (moved()) bar.setMoment(p, state.time)
    bar.touch()
    look()
  },
  look,
  changed: keep,
  pattern(id) {
    const other = id !== pattern && scene.patterns?.find(p => p.id === id)
    if (!other) return
    void open(scene.id, id)
    return other.name
  },
  preview(on) {
    if (!on) { look(); return }
    if (bar.parked || bar.at >= bar.film.length - 0.01) { bar.at = 0; smoke = shareAt(bar.film.smoke, 0) }
    look()
    led!.playing = true
    bar.setFlying(true)
  },
  record: () => void shootFilm(),
  cancel: () => filming?.abort(),
  save,
})
const walk = walker(canvas, () => {
  switch (ui.currentView) {
    case 'Garden': return garden
    case 'Back door': return rear
    case 'Ground floor': return groundFloorStart
    case 'First floor': return apartmentStart
    case 'Second floor': return secondFloorStart
    case 'Workshop': return workshop
    case 'Garage': return garage
    default: return street
  }
}, on => ui.setWalking(on), undefined, { tap: (x, y) => { if (onDoor(x, y)) lift.toggle() }, bars: (x, z, to) => scene.id === 'hillside' && !!show?.garage && !lift.passable && barred(x, z, to) })
const currentCamera = () => led?.camera ?? (walk.active ? walk.camera : orbit.camera)
/** The doors stand open for a visitor on foot, for a film that leads inside or through the gate, and for whoever looks at the workshop
 *  from within or into the garage from its drive. */
const inside = ({ eye }: Camera) => scene.id === 'hillside' && (indoors(...eye) || onDrive(...eye))
const atGate = ({ eye: [x, y, z] }: Camera) => scene.id === 'hillside' && x > GATE.in0 && x < GATE.in1 && z > GATE.z0 && z < GATE.z1 && y < 2.4
const doors = () => walk.active || (filming || led?.camera ? bar.film.points.some(p => inside(p.camera) || atGate(p.camera)) : inside(currentCamera()))
/** The door of the garage goes up and down by a click on it or on the opening it has left. A film that leads there finds it open. */
const lift = new Lift()
const raised = () => ((filming || led?.camera) && bar.film.points.some(({ camera: { eye } }) => inGarage(...eye) || onDrive(...eye)) ? 1 : lift.up)
function onDoor(x: number, y: number) {
  if (!show?.garage || filming || document.body.classList.contains('zoomed')) return false
  const { eye, target, fov } = currentCamera(), r = canvas.getBoundingClientRect(), t = Math.tan(fov / 2), f = norm(sub(target, eye)), right = norm(cross(f, [0, 1, 0])), up = cross(right, f)
  const dir = plus(f, plus(mul(right, (((x - r.left) * 2) / r.width - 1) * t * (r.width / r.height)), mul(up, (1 - ((y - r.top) * 2) / r.height) * t)))
  return aimed(eye, dir, lift.up) < Infinity
}
{
  let from: [number, number] | null = null
  canvas.addEventListener('pointerdown', e => { from = e.isPrimary && e.button === 0 ? [e.clientX, e.clientY] : null })
  canvas.addEventListener('pointerup', e => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 5 && onDoor(e.clientX, e.clientY)) { lift.toggle(); canvas.title = lift.title } from = null })
  canvas.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') return; const on = onDoor(e.clientX, e.clientY); canvas.title = on ? lift.title : ''; canvas.style.cursor = on ? 'pointer' : 'grab' })
}
/** Ends the flight where it is; the hand goes on from there. */
function land() {
  if (!led) return
  if (led.camera && !walk.active && orbit.touched < led.since) orbit.set(led.camera, 0, true)
  led = null
  bar.setFlying(false)
}
/** Shows the film at its head. Any hand on the camera or on the simulation's own timeline leaves it again. */
function look() {
  film = 0
  live = false
  state.playing = false
  led = { since: performance.now(), playing: false }
  bar.setFlying(false)
  follow()
  if (led.camera) ui.markView(null)
}
function follow() {
  if (!led) return
  state.time = Math.min(bar.flow.time(bar.at), state.ready)
  if (!bar.film.points.length) return
  led.camera = filmed(bar.film, bar.at, scene.earth)
  if (!walk.active) orbit.set(led.camera, 0, true)
}
/** whether another moment of the simulation has been picked than the film has at its head */
const moved = () => Math.abs(state.time - Math.min(bar.flow.time(bar.at), state.ready)) > 0.02
window.addEventListener('resize', walk.resize)

/** for tests and films */
const debug = {
  hold: false, state, orbit, sound, scenes: SCENES,
  get camera() { return currentCamera() },
  get show() { return show },
  lift,
  get actions() { return actions },
  get device() { return device },
  get sharp() { return sharp },
  get renderer() { return renderer },
  draw(t: number, share = +state.dust, open = cut) { live = false; cut = open; state.playing = false; state.time = t; smoke = share; picture(); return device.queue.onSubmittedWorkDone() },
}

const actions = {
  scene(id: string) { if (id !== scene?.id) void open(id) },
  pattern(id: string) { if (id !== pattern) void open(scene.id, id) },
  seek(t: number) { land(); live = false; state.time = t },
  play(on: boolean) { land(); live = false; state.playing = on },
  speed(x: number) { state.speed = x },
  view(name: string) {
    land()
    walk.leave()
    film = name === FILM ? performance.now() : 0
    if (!film) orbit.set(view(name), 1.6)
    if (name === 'Garage') lift.set(true)
  },
  dust(on: boolean) { if (bar.on) bar.turn('smoke', on); else state.dust = on },
  charges(on: boolean) {
    if (bar.on) { bar.turn('charges', on); return }
    state.charges = on
    // once they have all gone off there is nothing left to show: back to the building as it stood
    if (on && show?.charges && show.track.blasts.every(b => b.time <= state.time)) { actions.play(false); actions.seek(0) }
  },
  sound(on: boolean) { state.sound = sound.enabled = on },
}
const ui = new UI(document.body, SCENES.map(({ id, name, blurb }) => ({ id, name, blurb, preview: `${import.meta.env.BASE_URL}previews/${id}.jpg` })), [], actions, walk.button, bar)

/** `#hillside/tip`: the scene, and which of its patterns unless it is the first. */
const address = () => location.hash.slice(1).split('/') as [string, string?]

async function open(id: string, how?: string) {
  const same = scene?.id === id // only the charges change: the visitor stays where they are
  land()
  filming?.abort()
  written = null
  bar.say('')
  if (!same) walk.leave()
  stop.abort()
  stop = new AbortController()
  const mine = stop
  scene = SCENES.find(s => s.id === id) ?? SCENES[0]
  pattern = (scene.patterns?.find(p => p.id === how) ?? scene.patterns?.[0])?.id
  history.replaceState(null, '', '#' + scene.id + (pattern && pattern !== scene.patterns![0].id ? '/' + pattern : ''))
  walk.button.hidden = scene.id !== 'hillside'
  ui.setScene(scene.id)
  ui.setPatterns(scene.patterns ?? [], pattern)
  // where there is something to see before the building comes down, that is where to begin
  const own = scene.patterns?.find(p => p.id === pattern)?.film
  const views = [...Object.keys(scene.views), FILM], first = own?.[0][1] ?? views[0]
  if (!same || (own && !film && !walk.active)) ui.setViews(views, first)
  if (!same) {
    film = 0
    bar.setTemplates(TEMPLATES[scene.id] ?? [])
    bar.setFilm(kept(scene.id))
  }
  ui.setTrack(null)
  sound.setTrack(null)
  while (busy || filming) await new Promise(r => setTimeout(r, 5))
  show?.destroy()
  show = null
  shown = ''
  await device.queue.onSubmittedWorkDone()
  orbit.earth = scene.earth
  if (!same || (own && !film && !walk.active)) orbit.set(view(first), same ? 1.6 : 0)
  live = true
  Object.assign(state, { duration: scene.seconds, ready: 0, time: 0, playing: true, busy: 'Putting up the building' })
  const next = await Show.load(device, renderer, scene, pattern, mine.signal, s => (state.busy = s))
  if (!next || mine.signal.aborted) return next?.destroy()
  show = next
  show.track.engine = scene.patterns?.find(p => p.id === pattern)?.engine?.()
  state.busy = undefined
  ui.setTrack(show.track, show.calm)
  sound.setTrack(show.track)
}

const snapshot = (): Camera => { const { eye, target, fov } = currentCamera(); return { eye: [...eye], target: [...target], fov } }

/** A new point at the head of the film, with the camera and the moment shown. If there is one already, the next point
 *  follows after the time the flight there takes, so that one place after the other can be stored in a row. */
function add() {
  const camera = snapshot(), { points, length } = bar.film, here = points.find(p => Math.abs(p.at - bar.at) < GAP)
  // a moment picked by hand is kept there; otherwise time just goes on as the speed line says
  const time = !points.length || moved() ? state.time : undefined
  let at = bar.at
  if (here) {
    const next = points[points.indexOf(here) + 1], room = next ? (next.at - here.at) / 2 : length - here.at
    if (room < GAP) return bar.say(next ? 'There is no room between these two points. Drag them apart first.' : 'The film ends here. Make it longer, or pick an earlier second for the next point.')
    at = here.at + Math.min(room, flight(here.camera, camera))
  }
  bar.addPoint({ at, camera, ...(time === undefined ? {} : { time }) })
  look()
}

/** The film of every scene is still there after the page has been reloaded. */
const shelf = (id: string) => 'demolition-film-' + id
function keep() { try { localStorage.setItem(shelf(scene.id), JSON.stringify(bar.film)) } catch { /* then only until then */ } }
function kept(id: string): Film {
  try {
    const film = JSON.parse(localStorage.getItem(shelf(id)) ?? 'null') as Film | { time: number; camera: Camera }[] | null
    if (!film) return blank()
    if (!Array.isArray(film)) {
      // from before smoke and charges had lines of their own
      const { smoke, charges } = blank()
      film.smoke ??= smoke
      film.charges ??= charges
      film.cut ??= []
      return film
    }
    // before films had seconds of their own, their points lay at those of the simulation
    if (!film.length) return blank()
    const start = film[0].time, length = Math.max(1, Math.ceil((film.length > 1 ? film[film.length - 1].time - start : 10) * 10) / 10)
    return { ...blank(length), points: film.map((p, i) => ({ at: p.time - start, camera: p.camera, ...(i ? {} : { time: start }) })) }
  } catch { return blank() }
}

async function shootFilm() {
  const s = show
  if (!s || filming || s.done < s.frames || !bar.film.points.length) return
  land()
  const { film } = bar, { length } = film, { flow } = bar, mine = (filming = new AbortController())
  const camera = (at: number) => filmed(film, at, scene.earth)
  live = false
  Object.assign(state, { playing: false, time: flow.time(0) })
  written = null
  bar.say('')
  bar.setRecording(0)
  ui.setRecording(true)
  canvas.inert = true
  try {
    const file = await record({
      canvas, ...frame(canvas.clientWidth, canvas.clientHeight), seconds: length, camera, time: at => flow.time(at), speed: at => (flow.stuck(at) ? 0 : flow.speed(at)), track: state.sound ? s.track : undefined, stop: mine.signal,
      draw(at) { bar.at = at; state.time = flow.time(at); asFilmed(at); smoke = shareAt(bar.film.smoke, at); picture(camera(at), 2); return device.queue.onSubmittedWorkDone() },
      progress: x => bar.setRecording(x),
    })
    const how = scene.patterns?.find(p => p.id === pattern)?.name
    written = { name: `${scene.name}${how ? ' - ' + how : ''}.mp4`, file }
    save()
    bar.say(`${written.name} is in your downloads, ${(file.size / 1e6).toFixed(0)} MB.`, true)
  } catch (e) {
    if (!mine.signal.aborted) { console.error(e); bar.say(`No film: ${e instanceof Error ? e.message : e}`) }
  } finally {
    filming = null
    bar.setRecording()
    ui.setRecording(false)
    canvas.inert = walk.active
    bar.at = 0
    if (s === show) look()
    shown = ''
  }
}
function save() {
  if (!written) return
  const a = document.createElement('a')
  a.href = URL.createObjectURL(written.file)
  a.download = written.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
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

/** Where the camera stands for a view, with the chosen pattern. */
function view(name: string) { return scene.patterns?.find(p => p.id === pattern)?.views?.[name] ?? scene.views[name] }

/** The shots of a scene follow from the time alone, so that they are the same when going back and in slow motion. */
function shoot(time: number) {
  if (orbit.touched > film) { film = 0; return } // a hand on the picture takes over from here
  const names = Object.keys(scene.views)
  const shots = scene.patterns?.find(p => p.id === pattern)?.film ?? scene.film ?? names.map((n, i): [number, string] => [(i * scene.seconds) / names.length, n])
  let k = 0
  while (k + 1 < shots.length && shots[k + 1][0] <= time) k++
  const t = time - shots[k][0]
  orbit.lead(view(shots[k][1]), (k % 2 ? -0.02 : 0.02) * t, 1 - 0.012 * t)
}

let last = 0
let underway = 0
function tick(now: number) {
  requestAnimationFrame(tick)
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  if (filming) return ui.update(state) // it draws its own pictures
  const stood = walk.active && walk.camera
  if (walk.active) walk.update(dt)
  else orbit.update(dt)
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
  if (s && film && !walk.active) shoot(state.time)
  if (led) {
    if (orbit.touched > led.since || (stood && stood !== walk.camera)) land() // a hand on the picture takes over
    else {
      if (led.playing) {
        bar.at = Math.min(bar.film.length, bar.at + dt)
        if (bar.at === bar.film.length) { led.playing = false; bar.setFlying(false) }
      }
      follow()
    }
  }
  if (bar.on) asFilmed()
  smoke = drift(smoke, state.dust, dt)
  const { eye, target, fov } = currentCamera()
  lift.visit(scene?.id === 'hillside' && !led && !film && inGarage(...eye))
  lift.step(dt)
  if (led) sound.update(state.time, led.playing && !!s, bar.flow.stuck(bar.at) ? 0 : bar.flow.speed(bar.at), eye, sub(target, eye))
  else sound.update(state.time, state.playing && !live && !!s, state.speed, eye, sub(target, eye))
  ui.update(state)
  if (!s || !s.done || underway > 1) return
  // while the rest is still being computed every second picture will do
  if (s.done < s.frames && !debug.hold && now - drawn < 30) return
  // the same picture twice would only cost power, but one that stands still gets all the pixels there are
  const sight = [state.time, smoke, state.charges, cut, doors(), raised(), s.done === 1, fov, ...eye, ...target].join()
  if (sight !== seen) { seen = sight; since = now }
  still = now - since > 250
  const ratio = Math.min(2, devicePixelRatio) * (still ? 1 : sharp)
  const w = Math.round(canvas.clientWidth * ratio)
  const h = Math.round(canvas.clientHeight * ratio)
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
  const key = [sight, still, w, h].join()
  if (key !== shown) {
    if ((state.playing || led?.playing) && s.done >= s.frames) keepPace(now - drawn)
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

function picture(camera = currentCamera(), rays = still ? 2 : sharp) {
  const s = show!
  const enc = device.createCommandEncoder()
  const { eye, target, fov } = camera
  const q = s.shake(state.time, eye)
  s.openDoors(renderer, doors())
  s.lift(renderer, raised())
  const far = Math.hypot(target[0] - eye[0], target[1] - eye[1], target[2] - eye[2])
  s.seek(enc, state.time, renderer.sunDir, smoke)
  s.dust.painter.look.rays = LOOK.rays * rays // a picture with fewer pixels needs fewer rays, too
  renderer.draw(enc, context.getCurrentTexture().createView(), canvas.width, canvas.height, {
    camera: { eye, target: target.map((x, i) => x + q[i] * far) as Vec3, fov }, poses: s.poses, rest: s.rest, time: state.time, dust: smoke > 0 && !s.calm ? s.dust : undefined, chips: s.calm ? undefined : s.chips, ...s.bangs(state.time, eye, smoke > 0), fallout: s.calm ? undefined : scene.fallout, section: s.section(cut), charges: state.charges ? s.charges : undefined,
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
  addEventListener('hashchange', () => { const [id, how] = address(); if (id !== scene.id) void open(id, how); else actions.pattern(how ?? scene.patterns?.[0].id ?? '') })
  requestAnimationFrame(tick)
  await open(...address())
} catch (e) {
  console.error(e)
  ui.fail(e instanceof Error ? e.message : String(e))
}
