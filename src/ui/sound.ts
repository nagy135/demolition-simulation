import { FPS, type SoundTrack, type Vec3 } from '../contracts'
import { clamp, cross, dot, len, norm, rng, sub } from '../math'
import { makeGrains, type Grains } from './grains'

const AIR = 343 // m/s
const AHEAD = 0.15 // seconds of sound handed over in advance, to outlast a slow picture
const REACH = 2.6 // seconds of the longest grain
const VOICES = 170

/** One uninterrupted stretch of playing. Anything else (a seek, a pause, another speed) ends it and starts a new one. */
interface Take {
  out: GainNode
  air: BiquadFilterNode
  dull: BiquadFilterNode
  level: GainNode
  voices: Set<AudioBufferSourceNode>
  speed: number
  /** simulated time at context time 0, for this speed */
  origin: number
  frame: number
  fired: Set<number>
  /** metres the sound travels; follows the camera no faster than the ear forgives */
  distance: number
  clock: number
}

export class Sound {
  private on = true
  private ctx: BaseAudioContext | null = null
  private live: AudioContext | null = null
  private master: AudioNode | null = null
  private grains: Grains | null = null
  private track: SoundTrack | null = null
  private take: Take | null = null
  private seen = { time: -1, clock: 0 }

  /** Give a context to render into it (offline); otherwise one is opened with the first gesture. */
  constructor(ctx?: BaseAudioContext) {
    if (ctx) this.open(ctx)
    else if (navigator.userActivation?.hasBeenActive) this.wake()
    else for (const n of ['pointerup', 'keydown', 'touchend']) addEventListener(n, this.wake, { capture: true })
  }

  get enabled() {
    return this.on
  }
  set enabled(on: boolean) {
    if (on === this.on) return
    this.on = on
    if (!on) this.cut()
    else if (this.ctx || navigator.userActivation?.hasBeenActive) this.wake()
  }

  setTrack(track: SoundTrack | null) {
    if (track === this.track) return
    this.cut()
    this.track = track
  }

  /** `time`: the moment shown. `ear`: where the camera is, `facing`: where it looks. */
  update(time: number, playing: boolean, speed: number, ear: Vec3, facing?: Vec3) {
    const { ctx, track, grains, seen } = this
    if (!ctx || !grains || !track) return
    const clock = ctx.currentTime
    if (time !== seen.time) {
      seen.time = time
      seen.clock = clock
    }
    if (!this.on || !playing || !(speed > 0) || (this.live && this.live.state !== 'running')) return this.cut()
    // The picture stands still although it is meant to play: the simulation has been caught up with, or it ended.
    if (clock - seen.clock > 0.2) return this.cut(0.25)

    let take = this.take
    if (take) {
      const off = (time - (take.origin + clock * speed)) / speed
      if (take.speed !== speed || Math.abs(off) > 0.3) {
        this.cut()
        take = null
      } else take.origin += off * speed * 0.06 // the two clocks drift apart slowly
    }
    const f = clamp(Math.floor(time * FPS), 0, track.rumble.length - 1)
    const at: Vec3 = [track.center[f * 3] || 0, track.center[f * 3 + 1] || 0, track.center[f * 3 + 2] || 0]
    const distance = len(sub(at, ear))
    take ??= this.start(ctx, time, clock, speed, distance)
    const slew = 0.35 * AIR * speed * (clock - take.clock)
    take.clock = clock
    take.distance += clamp(distance - take.distance, -slew, slew)

    // Air swallows the treble first, spreading weakens everything. Both slow down with the picture.
    const treble = clamp(14000 / (1 + distance / 60), 900, 14000) * speed
    take.air.frequency.setTargetAtTime(treble, clock, 0.05)
    take.dull.frequency.setTargetAtTime(Math.min(treble * 1.8, 16000), clock, 0.05)
    take.level.gain.setTargetAtTime(Math.min(1.7, (95 / (distance + 28)) ** 0.85), clock, 0.05)

    const right = facing ? norm(cross(facing, [0, 1, 0])) : null
    const now = take.origin + clock * speed
    const horizon = now + AHEAD * speed
    const delay = take.distance / AIR
    const play = (list: AudioBuffer[], arrives: number, gain: number, rnd: () => number, from: Vec3, spread = 0, detune = 0.25) => {
      const buffer = list[Math.floor(rnd() * list.length)]
      const rate = Math.pow(2, (rnd() * 2 - 1) * detune)
      const side = rnd() * 2 - 1
      if (gain < 0.0015) return
      let when = clock + (arrives - now) / speed
      let offset = 0
      if (when < clock) {
        offset = (clock - when) * speed * rate
        when = clock
        if (offset > buffer.duration - 0.02) return
      }
      if (take.voices.size > VOICES && gain < 0.25) return
      const s = new AudioBufferSourceNode(ctx, { buffer, playbackRate: speed * rate })
      const g = new GainNode(ctx, { gain: offset ? 0 : gain })
      if (offset) g.gain.setTargetAtTime(gain, when, 0.008)
      s.connect(g)
      if (buffer.numberOfChannels === 1 && right) {
        const d = sub(from, ear)
        const l = len(d) || 1
        const pan = new StereoPannerNode(ctx, { pan: clamp((dot(d, right) / l) * 0.8 + (side * spread) / Math.max(l, 12), -0.95, 0.95) })
        g.connect(pan).connect(take.air)
      } else g.connect(take.air)
      const { voices } = take
      voices.add(s)
      s.onended = () => {
        voices.delete(s)
        g.disconnect()
      }
      s.start(when, offset)
    }

    track.blasts.forEach((b, i) => {
      if (take.fired.has(i)) return
      const d = len(sub(b.pos, ear))
      const arrives = b.time + (d - distance) / AIR + delay
      if (arrives > horizon) return
      take.fired.add(i)
      if (arrives < now - REACH) return
      const rnd = rng(i * 104729 + 17)
      const strength = clamp(Math.cbrt((b.charge || 1) / 2), 0.45, 1.5) * (0.8 + 0.4 * rnd())
      play(grains.crack, arrives, 1.15 * strength, rnd, b.pos, 0, 0.3)
      // Farther away the houses around are as near as the charge.
      play(grains.echo, arrives, strength * 0.42 * Math.sqrt((d + 40) / 140), rnd, b.pos, 0, 0.12)
    })

    for (; take.frame < track.rumble.length && take.frame / FPS + delay < horizon; take.frame++)
      this.frame(track, grains, take.frame, take.frame / FPS + delay, play)
  }

  // -------------------------------------------------------------------------------------------------------------

  /** Turns one recorded frame into grains: the same ones each time the frame is played. */
  private frame(
    { rumble, crack, glass, center, blasts }: SoundTrack,
    grains: Grains,
    f: number,
    at: number,
    play: (list: AudioBuffer[], at: number, gain: number, rnd: () => number, from: Vec3, spread?: number, detune?: number) => void,
  ) {
    // What has been set moving goes on for a while: the ground for a second, loose debris for several.
    let shaking = 0
    let loose = 0
    for (let k = 0; k < 170 && k <= f; k++) {
      const r = rumble[f - k]
      shaking = Math.max(shaking, r * Math.exp(-k / 20))
      loose = Math.max(loose, (r + crack[f - k] * 0.3) * Math.exp(-k / 52))
    }
    const r = Math.min(rumble[f], 2)
    const c = Math.min(crack[f], 2)
    const g = Math.min(glass[f], 2)
    if (loose < 1e-5 && c + g < 1e-5) return
    const rnd = rng(f * 7919 + 13)
    const from: Vec3 = [center[f * 3] || 0, center[f * 3 + 1] || 0, center[f * 3 + 2] || 0]
    const some = (rate: number, make: () => void) => {
      for (let n = Math.floor(rate + rnd()); n > 0; n--) make()
    }
    const when = () => at + rnd() / FPS
    /** Few loud ones among many quiet ones. */
    const size = () => Math.min(3, rnd() ** -0.5) * 0.5
    const R = 0.78 * Math.sqrt(r)
    const C = 0.6 * Math.sqrt(c)
    const G = 0.75 * Math.sqrt(g)
    const S = 0.85 * Math.sqrt(Math.min(shaking, 2))

    some(shaking > 1e-4 ? 0.45 : 0, () => play(grains.rumble, when(), S * (0.08 + 0.08 * rnd()), rnd, from, 10, 0.3))
    some(0.75 * Math.min(1, 2.5 * R), () => play(grains.grind, when(), R * 0.13 * size(), rnd, from, 22, 0.5))
    some(0.24 * r, () => play(grains.slab, when(), R * 0.34 * size(), rnd, from, 22, 0.4))
    some(0.4 * R, () => play(grains.large, when(), R * 0.2 * size(), rnd, from, 25, 0.3))
    some(1.1 * R, () => play(grains.mid, when(), R * 0.24 * size(), rnd, from, 28, 0.3))
    some(1.5 * R, () => play(grains.small, when(), R * 0.2 * size(), rnd, from, 32, 0.3))
    some(2.1 * C, () => play(grains.snap, when(), C * 0.26 * size(), rnd, from, 25, 0.35))
    some(1.1 * G, () => play(grains.glass, when(), G * 0.24 * size(), rnd, from, 30, 0.3))
    some(0.75 * Math.min(1, loose * 12) ** 0.5, () => play(grains.trickle, when(), 0.08 * Math.min(1, loose * 3) ** 0.4 * size(), rnd, from, 30, 0.4))

    // A sudden jump is one heavy blow, heard on time.
    let before = 0
    for (let k = 1; k <= 12 && k <= f; k++) before = Math.max(before, rumble[f - k])
    const jump = r - before * 1.3
    if (jump > 0.03) play(blasts.length ? grains.slab : grains.thud, at, Math.min(1.2, 1.25 * Math.sqrt(jump)), rnd, from, 4, 0.12)
  }

  private start(ctx: BaseAudioContext, time: number, clock: number, speed: number, distance: number): Take {
    const out = new GainNode(ctx, { gain: 0 })
    out.gain.setTargetAtTime(1, clock, 0.004)
    const level = new GainNode(ctx, { gain: 1 })
    const air = new BiquadFilterNode(ctx, { type: 'lowpass', Q: -3 })
    const dull = new BiquadFilterNode(ctx, { type: 'lowpass', Q: -3 })
    air.connect(dull).connect(level).connect(out).connect(this.master!)
    const frame = Math.max(0, Math.floor((time - distance / AIR - REACH) * FPS))
    return (this.take = { out, air, dull, level, voices: new Set(), speed, origin: time - clock * speed, frame, fired: new Set(), distance, clock })
  }

  /** Down to silence within hundredths of a second: fast enough to be a cut, slow enough not to click. */
  private cut(seconds = 0.012) {
    const { take, ctx } = this
    if (!take || !ctx) return
    this.take = null
    const t = ctx.currentTime
    take.out.gain.cancelScheduledValues(t)
    take.out.gain.setTargetAtTime(0, t, seconds / 3)
    const end = t + seconds * 3
    for (const v of take.voices) v.stop(end)
    const last = new ConstantSourceNode(ctx, { offset: 0 })
    last.onended = () => take.out.disconnect()
    last.connect(take.out)
    last.start(t)
    last.stop(end)
  }

  private wake = () => {
    if (!this.on) return
    if (!this.ctx) this.open((this.live = new AudioContext({ latencyHint: 'interactive' })))
    if (this.live && this.live.state !== 'running') this.live.resume()
  }

  private open(ctx: BaseAudioContext) {
    this.ctx = ctx
    // A recorder's limiter: the first crack pushes everything down, the rumble comes up behind it.
    const limit = new DynamicsCompressorNode(ctx, { threshold: -9, knee: 8, ratio: 4, attack: 0.003, release: 0.25 })
    const curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.5) / Math.tanh(1.5))
    const clip = new WaveShaperNode(ctx, { curve })
    const trim = new GainNode(ctx, { gain: 0.62 })
    limit.connect(trim).connect(clip).connect(ctx.destination)
    this.master = limit
    this.loaded = makeGrains(ctx.sampleRate).then(g => void (this.grains = g))
  }
  /** Resolves when the sounds have been computed. */
  loaded: Promise<void> = Promise.resolve()
}
