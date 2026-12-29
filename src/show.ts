import type { Order } from './build.worker'
import { FPS, type DustView, type Flash, type SoundTrack, type Vec3 } from './contracts'
import { DustVolumePainter } from './dust/painter'
import { DustRecorder } from './dust/recorder'
import { DustSim } from './dust/sim'
import { buffer } from './gpu'
import { Splinters } from './physics/chips'
import { Ears, Solver, Tape } from './physics/solver'
import type { Place } from './props'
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
  private sim: DustSim
  private recorder: DustRecorder
  private painter: DustVolumePainter
  private raw: { peak: number }
  private gone = false

  static async load(device: GPUDevice, renderer: Renderer, scene: Demolition, stop: AbortSignal, say: (s: string) => void): Promise<Show | null> {
    say('Putting up the building')
    const [model, place] = await Promise.all([
      work<Model>({ id: scene.id, part: 'model', quality: 1 }, stop),
      work<Place>({ id: scene.id, part: 'place', quality: 1 }, stop),
      renderer.setLook(scene.look),
    ])
    if (stop.aborted) return null
    const { built } = model
    let top = 0, side = 0
    for (let i = 1; i < built.count; i++) {
      top = Math.max(top, built.com[i * 4 + 1])
      side = Math.max(side, Math.abs(built.com[i * 4]), Math.abs(built.com[i * 4 + 2]))
    }
    renderer.setBounds([0, top / 2, 0], Math.hypot(side, top / 2) * 1.15)
    renderer.setMeshes([place.mesh, built.mesh])
    const show = new Show(device, scene, model, place)
    say(`Weighing ${built.bondCount.toLocaleString('en')} joints`)
    await show.solver.settle()
    if (stop.aborted) { show.destroy(); return null }
    return show
  }

  private constructor(private device: GPUDevice, readonly scene: Demolition, model: Model, place: Place) {
    this.frames = Math.round(scene.seconds * FPS)
    const { built } = model
    this.rest = buffer(device, 'rest', built.com)
    this.solver = new Solver(device, built, { ...scene.solver(model), colliders: place.colliders })
    this.tape = new Tape(device, built.count, this.frames)
    this.chips = new Splinters(device, this.solver, this.tape.poses, 170000)
    this.ears = new Ears(device, this.frames, model.blasts)
    this.sim = new DustSim(device, scene.dust, this.solver)
    this.recorder = new DustRecorder(device, this.sim, this.frames)
    this.painter = new DustVolumePainter(device, this.recorder.view, scene.dust)
    const n = this.frames
    this.track = { blasts: model.blasts, rumble: new Float32Array(n), crack: new Float32Array(n), glass: new Float32Array(n), center: this.ears.track.center }
    this.raw = { peak: 1 }
  }

  /** Simulates and records one more frame. Resolves when it is done. */
  async advance(): Promise<void> {
    const { device, done } = this
    const enc = device.createCommandEncoder()
    if (done) {
      this.solver.frame(enc)
      this.chips.step(enc)
    }
    else this.solver.pack(enc)
    this.tape.record(enc, this.solver.tape, done)
    const heard = this.ears.listen(enc, this.solver.stats, done)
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
    this.track.rumble[frame] = curve(t.rumble[frame], 60000)
    this.track.crack[frame] = curve(t.crack[frame], 150)
    this.track.glass[frame] = curve(t.glass[frame], 40)
    this.raw.peak = Math.max(this.raw.peak, t.rumble[frame])
  }
  get loudest() { return { ...this.raw, crack: Math.max(...this.ears.track.crack), glass: Math.max(...this.ears.track.glass), broken: this.ears.broken } }

  /** Brings back a moment. */
  seek(enc: GPUCommandEncoder, time: number, sunDir: Vec3) {
    const frame = Math.min(time * FPS, this.done - 1)
    this.tape.seek(enc, frame)
    this.chips.seek(enc, Math.min(time, (this.done - 1) / FPS))
    this.recorder.seek(enc, frame, sunDir)
  }
  get poses() { return this.tape.poses }
  get dust(): { view: DustView; painter: DustVolumePainter } { return { view: this.recorder.view, painter: this.painter } }

  flashes(time: number): Flash[] {
    const out: Flash[] = []
    for (const b of this.track.blasts) {
      const t = time - b.time
      if (t >= 0 && t < 0.09) out.push({ pos: b.pos, strength: Math.exp(-t / 0.018) * Math.min(1.5, b.charge) })
    }
    return out.sort((a, b) => b.strength - a.strength).slice(0, 16)
  }

  /** for tests */
  get parts() { return { solver: this.solver, tape: this.tape, ears: this.ears, sim: this.sim, recorder: this.recorder, painter: this.painter } }

  destroy() {
    this.gone = true
    for (const x of [this.solver, this.tape, this.chips, this.sim, this.recorder, this.painter, this.rest]) x.destroy()
  }
}
