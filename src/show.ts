import type { Order } from './build.worker'
import { FPS, type Charges, type DrawFrame, type DustView, type Section, type SoundTrack, type Vec3 } from './contracts'
import { Fires } from './blast/fire'
import { Gas } from './blast/gas'
import { Sparks } from './blast/sparks'
import { DustVolumePainter } from './dust/painter'
import { DustRecorder } from './dust/recorder'
import { DustSim } from './dust/sim'
import { buffer } from './gpu'
import { add } from './math'
import { Splinters } from './physics/chips'
import { silence } from './track'
import { Growth } from './physics/growth'
import { Ears, Solver, Tape } from './physics/solver'
import type { Place } from './props'
import { Geo } from './props/geo'
import { sectional } from './props/home/parking/door'
import { loaded } from './render/charges'
import type { Renderer } from './render/renderer'
import { site, type Demolition, type Model } from './scenes/scene'

function work<T>(order: Order, stop: AbortSignal): Promise<T> {
  return new Promise((done, fail) => {
    const w = new Worker(new URL('./build.worker.ts', import.meta.url), { type: 'module' })
    const end = () => { w.terminate(); stop.removeEventListener('abort', end) }
    stop.addEventListener('abort', end)
    w.onmessage = e => { end(); 'error' in e.data ? fail(new Error(e.data.error)) : done(e.data.result) }
    w.onerror = e => { end(); fail(new Error(e.message || 'The worker stopped')) }
    w.postMessage(order)
  })
}

/** One building from the first cut to the last grain of dust: simulated once, kept, and shown for any moment. */
export class Show {
  readonly frames: number
  readonly rest: GPUBuffer
  readonly track: SoundTrack
  done = 0
  private solver: Solver
  private tape: Tape
  private ears: Ears
  readonly chips: Splinters
  readonly charges?: Charges
  private sim: DustSim
  private recorder: DustRecorder
  private painter: DustVolumePainter
  private gas?: Gas
  private growth?: Growth
  private fires: Fires
  private sparks?: Sparks
  private raw: { peak: number }
  private tonnes: number
  /** kilojoules lost in a frame at the height of the fall, going by weight and height */
  private full: number
  private gone = false
  private doors?: Place['doors']

  private box!: Section
  /** The cross section when this share of its way is done. */
  section(share: number): DrawFrame['section'] {
    const { box } = this
    return share > 0 ? { box, at: box.hi[0] + (box.lo[0] - box.hi[0]) * share } : undefined
  }

  private open = false
  private lifted = 0
  /** The door of the garage, 0 shut to 1 open. */
  lift(renderer: Renderer, up: number) {
    if (this.doors?.garage === undefined || up === this.lifted) return
    this.lifted = up
    const g = new Geo(2048)
    sectional(g, up)
    renderer.updateVertices(this.doors.garage, g.finish().vertices)
  }
  /** whether there is a door to lift */
  get garage() { return this.doors?.garage !== undefined }
  openDoors(renderer: Renderer, on: boolean) {
    if (!this.doors || on === this.open) return
    this.open = on
    renderer.updateVertices(this.doors.offset, on ? this.doors.open : this.doors.closed)
  }

  /** the last surroundings: they stay the same whatever happens to the building, unless it takes some of them along */
  private static around?: { id: string; razed: boolean; lane: boolean; place: Place }

  static async load(device: GPUDevice, renderer: Renderer, scene: Demolition, pattern: string | undefined, stop: AbortSignal, say: (s: string) => void): Promise<Show | null> {
    say('Putting up the building')
    const { razed, lane } = site(scene, pattern), known = Show.around?.id === scene.id && Show.around.razed === razed && Show.around.lane === lane ? Show.around.place : undefined
    const [model, place] = await Promise.all([
      work<Model>({ id: scene.id, part: 'model', quality: 1, pattern }, stop),
      known ?? work<Place>({ id: scene.id, part: 'place', quality: 1, pattern }, stop),
      renderer.setLook(scene.look),
    ])
    if (stop.aborted) return null
    Show.around = { id: scene.id, razed, lane, place }
    const { built } = model
    let top = 0, side = 0
    const wide = [0, 0], deep = [0, 0]
    for (let i = 1; i < (model.aside ?? built.count); i++) {
      top = Math.max(top, built.com[i * 4 + 1])
      side = Math.max(side, Math.abs(built.com[i * 4]), Math.abs(built.com[i * 4 + 2]))
      for (const [span, k] of [[wide, 0], [deep, 2]] as const) { span[0] = Math.min(span[0], built.com[i * 4 + k]); span[1] = Math.max(span[1], built.com[i * 4 + k]) }
    }
    renderer.setBounds([0, top / 2, 0], Math.hypot(side, top / 2) * 1.15)
    renderer.setMeshes([place.mesh, built.mesh])
    const show = new Show(device, scene, model, place, razed ? { ...scene.dust, rooms: undefined } : scene.dust)
    show.box = scene.section ?? { lo: [wide[0] - 2, 0.02, deep[0] - 4], hi: [wide[1] + 2, top + 30, deep[1] + 4] }
    say(`Weighing ${built.bondCount.toLocaleString('en')} joints`)
    if (!model.growth) await show.solver.settle()
    if (stop.aborted) { show.destroy(); return null }
    return show
  }

  private constructor(private device: GPUDevice, readonly scene: Demolition, model: Model, place: Place, dust = scene.dust) {
    model.blasts.sort((a, b) => a.time - b.time)
    this.doors = place.doors
    this.frames = Math.round(scene.seconds * FPS)
    const { built } = model
    this.rest = buffer(device, 'rest', built.com)
    this.solver = new Solver(device, built, { ...scene.solver(model), colliders: place.colliders })
    this.tape = new Tape(device, built.count, this.frames)
    this.growth = model.growth && new Growth(device, built, model.growth, this.tape.poses)
    this.chips = new Splinters(device, this.solver, this.tape.poses, 170000)
    this.ears = new Ears(device, built, this.frames, model.blasts)
    this.sim = new DustSim(device, dust, this.solver, {}, place.colliders)
    if (model.blasts.length) {
      this.gas = new Gas(device, built, model.blasts, dust, this.solver, this.sim.divergence)
      this.sim.push = this.gas.push
      this.sparks = new Sparks(device, model.blasts)
    }
    this.recorder = new DustRecorder(device, this.sim, this.frames)
    this.painter = new DustVolumePainter(device, this.recorder.view, dust)
    this.track = { ...silence(this.frames, model.blasts), center: this.ears.track.center, hits: this.ears.track.hits, heavy: 32 }
    this.charges = loaded(device, built, model.blasts)
    this.fires = new Fires(model.blasts)
    this.growth?.knocks(this.track)
    this.raw = { peak: 1 }
    const mass = built.mass.map((m, i) => (built.from[i] ? 0 : m))
    this.tonnes = mass.reduce((a, b) => a + b, 0) / 1000
    this.full = 0.004 * mass.reduce((a, m, i) => a + m * Math.max(0, built.com[i * 4 + 1]), 0) * 9.81e-3
    this.track.heavy = 32 * Math.max(1, Math.sqrt(this.full / 90))
  }

  /** Simulates and records one more frame. Resolves when it is done. The work comes in portions, so that the picture
   *  can still follow the hand in between. */
  async advance(): Promise<void> {
    if (this.growth) { this.done = this.frames; return }
    const { device, done, solver } = this
    const PART = 2
    let enc = device.createCommandEncoder()
    if (done)
      for (let k = 0; k < solver.substeps; k += PART) {
        solver.frame(enc, k, k + PART)
        if (k + PART >= solver.substeps) break
        device.queue.submit([enc.finish()])
        await device.queue.onSubmittedWorkDone()
        if (this.gone) return
        enc = device.createCommandEncoder()
      }
    else solver.pack(enc)
    if (done) this.chips.step(enc)
    this.tape.record(enc, solver.tape, done)
    const heard = this.ears.listen(enc, solver.stats, done)
    this.gas?.before(enc, done / FPS)
    this.sim.step(enc, 1 / FPS)
    this.recorder.record(enc, done)
    device.queue.submit([enc.finish()])
    const all = [heard(), this.recorder.afterSubmit(), device.queue.onSubmittedWorkDone()]
    this.done++
    await Promise.all(all)
    if (!this.gone) this.level(done)
  }

  /** The ear judges by orders of magnitude, so the measured energies are brought to 0..1 on a curve. */
  private level(frame: number) {
    const t = this.ears.track
    const curve = (x: number, full: number) => Math.min(1.2, (x / full) ** 0.45)
    this.track.rumble[frame] = curve(t.rumble[frame], this.full)
    this.track.crack[frame] = curve(t.crack[frame], 0.38 * this.tonnes ** 0.667)
    this.track.glass[frame] = curve(t.glass[frame], 2 + 0.02 * this.tonnes ** 0.667)
    this.track.wood[frame] = curve(t.wood[frame], 1.2)
    this.track.metal[frame] = curve(t.metal[frame], 1.2)
    this.raw.peak = Math.max(this.raw.peak, t.rumble[frame])
  }
  get loudest() { return { ...this.raw, crack: Math.max(...this.ears.track.crack), glass: Math.max(...this.ears.track.glass), broken: this.ears.broken } }

  /** Brings back a moment, with this share of its smoke. */
  seek(enc: GPUCommandEncoder, time: number, sunDir: Vec3, smoke = 1) {
    if (this.growth) return this.growth.seek(enc, time)
    const frame = Math.min(time * FPS, this.done - 1)
    this.tape.seek(enc, frame)
    this.chips.seek(enc, Math.min(time, (this.done - 1) / FPS))
    if (smoke > 0) this.recorder.seek(enc, frame, sunDir, smoke)
  }
  get poses() { return this.tape.poses }
  /** nothing breaks and nothing raises dust */
  get calm() { return !!this.growth }
  get dust(): { view: DustView; painter: DustVolumePainter } { return { view: this.recorder.view, painter: this.painter } }

  /** what the renderer draws of the charges at a moment */
  bangs(time: number, eye: Vec3, smoke: boolean): Pick<DrawFrame, 'flashes' | 'fires' | 'sparks'> {
    const { fires, sparks } = this
    return { flashes: fires.flashes(time, eye), fires: fires.at(time), sparks: sparks && { draw: (enc, t) => sparks.draw(enc, t, time, this.recorder.view, smoke) } }
  }

  /** How far the ground moves the camera at a moment: the shaking of the heap, a little later further away. */
  shake(time: number, eye: Vec3): Vec3 {
    const r = this.track.rumble
    const c = this.track.center
    const at = (time - Math.hypot(...eye) / 900) * FPS
    let sum = 0
    for (let k = -3; k <= 3; k++) sum += r[Math.min(Math.max(Math.round(at) + k, 0), Math.max(0, this.done - 1))] / 7
    const f = Math.max(0, Math.min(Math.round(at), this.done - 1)) * 3
    const far = Math.hypot(eye[0] - c[f], eye[1] - c[f + 1], eye[2] - c[f + 2])
    const a = 0.004 * Math.max(0, sum - 0.25) * Math.min(1.5, 70 / Math.max(20, far))
    const wave = (p: number) => Math.sin(time * 47 + p) * 0.5 + Math.sin(time * 71 + p * 2.3) * 0.32 + Math.sin(time * 29 + p * 1.7) * 0.4
    return add([a * wave(0), a * wave(2.1), a * 0.6 * wave(4.4)], this.fires.shake(time, eye))
  }

  /** for tests */
  get parts() { return { solver: this.solver, tape: this.tape, ears: this.ears, sim: this.sim, recorder: this.recorder, painter: this.painter } }

  destroy() {
    this.gone = true
    this.charges?.buffer.destroy()
    this.gas?.destroy()
    this.growth?.destroy()
    this.sparks?.destroy()
    for (const x of [this.solver, this.tape, this.chips, this.sim, this.recorder, this.painter, this.rest]) x.destroy()
  }
}
