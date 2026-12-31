import type { Order } from './build.worker'
import { FPS, type Charges, type DrawFrame, type DustView, type Flash, type SoundTrack, type Vec3 } from './contracts'
import { Gas } from './blast/gas'
import { Sparks } from './blast/sparks'
import { Fires, STYLES, type Style } from './blast/style'
import { DustVolumePainter } from './dust/painter'
import { DustRecorder } from './dust/recorder'
import { DustSim } from './dust/sim'
import { buffer } from './gpu'
import { add } from './math'
import { Splinters } from './physics/chips'
import { silence } from './track'
import { Ears, Solver, Tape } from './physics/solver'
import type { Place } from './props'
import { loaded } from './render/charges'
import type { Renderer } from './render/renderer'
import type { Demolition, Model } from './scenes/scene'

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
  private fires!: Fires
  private streaks?: Sparks
  private raw: { peak: number }
  private tonnes: number
  /** kilojoules lost in a frame at the height of the fall, going by weight and height */
  private full: number
  private gone = false
  private doors?: Place['doors']

  private open = false
  openDoors(renderer: Renderer, on: boolean) {
    if (!this.doors || on === this.open) return
    this.open = on
    renderer.updateVertices(this.doors.offset, on ? this.doors.open : this.doors.closed)
  }

  /** the last surroundings: they stay the same whatever happens to the building */
  private static around?: { id: string; place: Place }

  static async load(device: GPUDevice, renderer: Renderer, scene: Demolition, pattern: string | undefined, style: Style, stop: AbortSignal, say: (s: string) => void): Promise<Show | null> {
    say('Putting up the building')
    const known = Show.around?.id === scene.id ? Show.around.place : undefined
    const [model, place] = await Promise.all([
      work<Model>({ id: scene.id, part: 'model', quality: 1, pattern }, stop),
      known ?? work<Place>({ id: scene.id, part: 'place', quality: 1 }, stop),
      renderer.setLook(scene.look),
    ])
    if (stop.aborted) return null
    Show.around = { id: scene.id, place }
    const { built } = model
    let top = 0, side = 0
    for (let i = 1; i < (model.aside ?? built.count); i++) {
      top = Math.max(top, built.com[i * 4 + 1])
      side = Math.max(side, Math.abs(built.com[i * 4]), Math.abs(built.com[i * 4 + 2]))
    }
    renderer.setBounds([0, top / 2, 0], Math.hypot(side, top / 2) * 1.15)
    renderer.setMeshes([place.mesh, built.mesh])
    const show = new Show(device, scene, model, place, style)
    say(`Weighing ${built.bondCount.toLocaleString('en')} joints`)
    await show.solver.settle()
    if (stop.aborted) { show.destroy(); return null }
    return show
  }

  private constructor(private device: GPUDevice, readonly scene: Demolition, model: Model, place: Place, style: Style) {
    model.blasts.sort((a, b) => a.time - b.time)
    this.doors = place.doors
    this.frames = Math.round(scene.seconds * FPS)
    const { built } = model
    this.rest = buffer(device, 'rest', built.com)
    this.solver = new Solver(device, built, { ...scene.solver(model), colliders: place.colliders })
    this.tape = new Tape(device, built.count, this.frames)
    this.chips = new Splinters(device, this.solver, this.tape.poses, 170000)
    this.ears = new Ears(device, built, this.frames, model.blasts)
    this.sim = new DustSim(device, scene.dust, this.solver, {}, place.colliders)
    if (style.gas && model.blasts.length) {
      this.gas = new Gas(device, built, model.blasts, scene.dust, this.solver, this.sim.divergence)
      this.sim.push = this.gas.push
    }
    this.recorder = new DustRecorder(device, this.sim, this.frames)
    this.painter = new DustVolumePainter(device, this.recorder.view, scene.dust)
    this.track = { ...silence(this.frames, model.blasts), center: this.ears.track.center, hits: this.ears.track.hits, heavy: 32 }
    this.charges = loaded(device, built, model.blasts)
    this.style = style
    this.raw = { peak: 1 }
    const mass = built.mass.map((m, i) => (built.from[i] ? 0 : m))
    this.tonnes = mass.reduce((a, b) => a + b, 0) / 1000
    this.full = 0.004 * mass.reduce((a, m, i) => a + m * Math.max(0, built.com[i * 4 + 1]), 0) * 9.81e-3
    this.track.heavy = 32 * Math.max(1, Math.sqrt(this.full / 90))
  }

  /** Simulates and records one more frame. Resolves when it is done. The work comes in portions, so that the picture
   *  can still follow the hand in between. */
  async advance(): Promise<void> {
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
    const frame = Math.min(time * FPS, this.done - 1)
    this.tape.seek(enc, frame)
    this.chips.seek(enc, Math.min(time, (this.done - 1) / FPS))
    if (smoke > 0) this.recorder.seek(enc, frame, sunDir, smoke)
  }
  get poses() { return this.tape.poses }
  get dust(): { view: DustView; painter: DustVolumePainter } { return { view: this.recorder.view, painter: this.painter } }

  /** Another look for the charges. One that treats the air differently needs a new recording instead. */
  set style(style: Style) {
    this.fires = new Fires(this.track.blasts, style)
    this.streaks?.destroy()
    this.streaks = style.sparks && this.track.blasts.length ? new Sparks(this.device, this.track.blasts, style.sparks) : undefined
  }
  get style() { return this.fires.style }
  /** what the renderer draws of the charges at a moment */
  bangs(time: number, eye: Vec3, smoke: boolean): Pick<DrawFrame, 'flashes' | 'flashReach' | 'fires' | 'sparks'> {
    const { fires, streaks } = this, { reach, light } = fires.style
    if (!light) return { flashes: this.flashes(time) }
    return {
      flashes: fires.flashes(time, eye).sort((a, b) => b.strength - a.strength).slice(0, 24), flashReach: reach, fires: fires.at(time),
      sparks: streaks && { draw: (enc, t) => streaks.draw(enc, t, time, this.recorder.view, smoke) },
    }
  }

  private flashes(time: number): Flash[] {
    const out: Flash[] = []
    for (const b of this.track.blasts) {
      const t = time - b.time
      if (b.open) { if (t >= 0 && t < 0.14) out.push({ pos: b.pos, strength: 0.3 * (this.scene.dust.flash ?? 1) * Math.exp(-t / 0.028) * b.charge }) }
      else if (t >= 0 && t < 0.09) out.push({ pos: b.pos, strength: 0.14 * (this.scene.dust.flash ?? 1) * Math.exp(-t / 0.018) * Math.min(1.5, b.charge) }) // drilled into the concrete, little of it gets out
    }
    return out.sort((a, b) => b.strength - a.strength).slice(0, 16)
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
    this.streaks?.destroy()
    for (const x of [this.solver, this.tape, this.chips, this.sim, this.recorder, this.painter, this.rest]) x.destroy()
  }
}
