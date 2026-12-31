import { FPS, type Hit, type SoundTrack, type Vec3 } from '../contracts'
import { clamp, cross, dot, len, norm, rng, sub } from '../math'
import { loadBank, outdoors, type Bank, type Loop } from './bank'

const AIR = 343 // m/s
const AHEAD = 0.15 // seconds of sound handed over in advance, to outlast a slow picture
const REACH = 2.2 // seconds of the longest single blow
const VOICES = 150
const BEDS = ['roar', 'rubble', 'trickle', 'ground'] as const
type Bed = (typeof BEDS)[number]

/** One uninterrupted stretch of playing. Anything else (a seek, a pause, a jump to another speed, turning round) ends it
 *  and starts a new one; speed that changes little by little takes everything along. */
interface Take {
  out: GainNode
  air: BiquadFilterNode
  dull: BiquadFilterNode
  level: GainNode
  /** what is playing, and at which rate it would in real time; 0: it doesn't mind */
  voices: Map<AudioBufferSourceNode, number>
  /** backwards a sound begins with its end: those whose turn has not come yet, by the moment they start at */
  waiting: { at: number; start(): void }[]
  beds: Record<Bed, AudioParam>
  birds: AudioParam
  /** context time up to which the beds have been told how loud to be */
  told: number
  speed: number
  /** simulated time at context time 0, for this speed */
  origin: number
  frame: number
  volleys: number
  /** whether the engine has been started */
  running: boolean
  /** metres the sound travels; follows the camera no faster than the ear forgives */
  distance: number
  clock: number
}
type Blow = { pos: Vec3; time: number; n: number; charge: number }
type Play = (list: AudioBuffer[], arrives: number, gain: number, rnd: () => number, from: Vec3, o?: { spread?: number; detune?: number; rate?: number }) => void

/** Loudness of a blow by its energy; 1 is a heavy one. */
const force = (share: number) => Math.min(1.5, share ** 0.45)

export class Sound {
  private on = true
  /** how much of a low thump goes with every bang, 0: only the crack */
  bass = 0
  private ctx: BaseAudioContext | null = null
  private live: AudioContext | null = null
  private master: AudioNode | null = null
  private space: AudioNode | null = null
  private bank: Bank | null = null
  private track: SoundTrack | null = null
  private volleys: Blow[] = []
  private engine: AudioBuffer | null = null
  private turned = new WeakMap<AudioBuffer, AudioBuffer>()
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
    this.engine = null
    // Charges a few hundredths of a second apart are one bang to the ear, only a fatter one.
    this.volleys = []
    for (const b of [...(track?.blasts ?? [])].sort((a, b) => a.time - b.time)) {
      const v = this.volleys.at(-1)
      if (!v || b.time - v.time > 0.028) this.volleys.push({ pos: [...b.pos], time: b.time, n: 1, charge: b.charge || 1 })
      else {
        v.n++
        v.charge += b.charge || 1
        for (let i = 0; i < 3; i++) v.pos[i] += (b.pos[i] - v.pos[i]) / v.n
      }
    }
  }

  /** `time`: the moment shown. `speed`: below 0 it runs backwards. `ear`: where the camera is, `facing`: where it looks. */
  update(time: number, playing: boolean, speed: number, ear: Vec3, facing?: Vec3) {
    const { ctx, track, bank, seen } = this
    if (!ctx || !bank || !track) return
    const clock = ctx.currentTime
    if (time !== seen.time) {
      seen.time = time
      seen.clock = clock
    }
    if (!this.on || !playing || Math.abs(speed) < 0.005 || (this.live && this.live.state !== 'running')) return this.cut()
    // The picture stands still although it is meant to play: the simulation has been caught up with, or it ended.
    if (clock - seen.clock > 0.2) return this.cut(0.5)

    let take = this.take
    if (take) {
      const off = time - (take.origin + clock * take.speed), change = speed / take.speed
      if (!(change > 0.7 && change < 1.45) || Math.abs(off) > 0.3 * Math.max(0.1, Math.abs(speed))) {
        this.cut()
        take = null
      } else {
        take.origin += off * 0.06 // the two clocks drift apart slowly
        if (change !== 1) {
          take.origin += clock * (take.speed - speed)
          take.speed = speed
          for (const [v, rate] of take.voices) if (rate) v.playbackRate.setTargetAtTime(Math.abs(speed) * rate, clock, 0.01)
        }
      }
    }
    const f = clamp(Math.floor(time * FPS), 0, track.rumble.length - 1)
    const at: Vec3 = [track.center[f * 3] || 0, track.center[f * 3 + 1] || 0, track.center[f * 3 + 2] || 0]
    const distance = len(sub(at, ear))
    take ??= this.start(ctx, bank, time, clock, speed, distance)
    const back = speed < 0, pace = Math.abs(speed)
    const slew = 0.35 * AIR * pace * (clock - take.clock)
    take.clock = clock
    take.distance += clamp(distance - take.distance, -slew, slew)

    // Air swallows the treble first, spreading weakens everything. Both slow down with the picture.
    const treble = clamp(15000 / (1 + distance / 70), 900, 15000) * pace
    take.air.frequency.setTargetAtTime(treble, clock, 0.05)
    take.dull.frequency.setTargetAtTime(Math.min(treble * 1.8, 18000), clock, 0.05)
    take.level.gain.setTargetAtTime(Math.min(1.7, (95 / (distance + 28)) ** 0.85), clock, 0.05)

    const right = facing ? norm(cross(facing, [0, 1, 0])) : null
    const now = take.origin + clock * speed
    const horizon = now + AHEAD * speed // backwards it lies before now
    const delay = take.distance / AIR
    const play: Play = (list, arrives, gain, rnd, from, { spread = 0, detune = 0.2, rate: base = 1 } = {}) => {
      const buffer = list[Math.floor(rnd() * list.length)]
      const rate = base * Math.pow(2, (rnd() * 2 - 1) * detune)
      const side = rnd() * 2 - 1
      if (gain < 0.004) return
      if (back) {
        const at = arrives + buffer.duration / rate
        if (arrives < now) take.waiting.push({ at, start: () => sing(this.turn(buffer), at, gain, rate, side * spread, from) })
      } else sing(buffer, arrives, gain, rate, side * spread, from)
    }
    const sing = (buffer: AudioBuffer, begins: number, gain: number, rate: number, aside: number, from: Vec3) => {
      // read afresh: a sound that had to wait starts in a later picture
      const clock = ctx.currentTime, { speed } = take, now = take.origin + clock * speed
      let when = clock + (begins - now) / speed
      let offset = 0
      if (when < clock) {
        offset = (clock - when) * Math.abs(speed) * rate
        when = clock
        if (offset > buffer.duration - 0.02) return
      }
      if (take.voices.size > (gain < 0.45 ? VOICES : VOICES * 1.5)) return
      const s = new AudioBufferSourceNode(ctx, { buffer, playbackRate: Math.abs(speed) * rate })
      const g = new GainNode(ctx, { gain: offset ? 0 : gain })
      if (offset) g.gain.setTargetAtTime(gain, when, 0.008)
      s.connect(g)
      if (buffer.numberOfChannels === 1 && right) {
        const d = sub(from, ear)
        const l = len(d) || 1
        const pan = new StereoPannerNode(ctx, { pan: clamp((dot(d, right) / l) * 0.8 + aside / Math.max(l, 12), -0.95, 0.95) })
        g.connect(pan).connect(take.air)
      } else g.connect(take.air)
      const { voices } = take
      voices.set(s, rate)
      s.onended = () => {
        voices.delete(s)
        g.disconnect()
      }
      s.start(when, offset)
    }

    if (track.engine && !take.running) {
      take.running = true
      const { samples, rate, pos } = track.engine
      if (!this.engine) (this.engine = new AudioBuffer({ length: samples.length, sampleRate: rate })).copyToChannel(samples, 0)
      play([this.engine], delay, 1, () => 0.5, pos, { detune: 0 })
    }

    const all = this.volleys.length
    for (; take.volleys < all; take.volleys++) {
      const i = take.volleys, v = this.volleys[i]
      const d = len(sub(v.pos, ear))
      const arrives = v.time + (d - distance) / AIR + delay
      if (!back && arrives > horizon) break
      if (arrives < now - 7) continue
      const rnd = rng(i * 104729 + 17)
      const strength = clamp(Math.cbrt(v.charge / v.n / 2), 0.5, 1.4) * Math.min(1.7, v.n ** 0.3)
      play(bank.shot, arrives, strength * (i ? 0.55 + 0.9 * rnd() ** 2 : 1.6), rnd, v.pos, { detune: 0.22 })
      if (this.bass) {
        // The crack is over at once; what is felt in the chest is lower and lasts longer, more so for the first one.
        const deep = this.bass * strength * (i ? 0.35 + 0.5 * rnd() : 1.3)
        play(bank.slam, arrives + 0.004, deep * 0.9, rnd, v.pos, { rate: 0.5, detune: 0.12 })
        play(bank.soft, arrives, deep * 1.1, rnd, v.pos, { rate: 0.36, detune: 0.1 })
        // and what was wall patters down
        if (i % 3 === 0) play(bank.grit, arrives + 0.25 + 0.5 * rnd(), 0.35 * strength, rnd, v.pos)
      }
      // The hills and houses answer once to the lot of them, and again if it goes on.
      const last = this.volleys.findLastIndex((w, k) => k < i && w.n > 0 && v.time - w.time > 0.45)
      const first = i === 0 || v.time - this.volleys[i - 1].time > 0.3
      if (first || (last >= 0 && Math.floor(v.time / 0.6) !== Math.floor(this.volleys[i - 1].time / 0.6)))
        play(bank.echo, arrives + 0.05, 0.24 * strength * Math.sqrt((d + 60) / 110), rnd, v.pos, { detune: 0.1 })
    }

    const beds = (f: number, heard: number) => {
      const when = clock + (heard - now) / speed
      if (when <= take.told + 0.005) return
      const loud = this.beds(track, clamp(f, 0, track.rumble.length - 1))
      for (const b of BEDS) take.beds[b].linearRampToValueAtTime(loud[b], when)
      take.birds.linearRampToValueAtTime(loud.birds, when)
      take.told = when
    }
    if (back) {
      // everything that begins before now, as early as its end may be due
      for (; take.frame >= 0 && take.frame / FPS + delay + REACH > horizon; take.frame--) this.frame(track, bank, take.frame, take.frame / FPS + delay, play)
      const due = take.waiting.filter(w => w.at > horizon)
      if (due.length) take.waiting = take.waiting.filter(w => w.at <= horizon)
      for (const w of due) w.start()
      beds(Math.round((horizon - delay) * FPS), horizon)
      return
    }
    for (; take.frame < track.rumble.length && take.frame / FPS + delay < horizon; take.frame++) {
      const heard = take.frame / FPS + delay
      if (heard > now - REACH) this.frame(track, bank, take.frame, heard, play)
      beds(take.frame, heard)
    }
  }

  /** The same sound from its end to its beginning. */
  private turn(b: AudioBuffer) {
    let t = this.turned.get(b)
    if (!t) {
      t = new AudioBuffer({ length: b.length, sampleRate: b.sampleRate, numberOfChannels: b.numberOfChannels })
      for (let c = 0; c < b.numberOfChannels; c++) t.copyToChannel(b.getChannelData(c).slice().reverse(), c)
      this.turned.set(b, t)
    }
    return t
  }

  // -------------------------------------------------------------------------------------------------------------

  /** Single blows of one recorded frame: the same ones each time it is played. */
  private frame({ hits, heavy, rumble, crack, glass, wood, metal, center }: SoundTrack, bank: Bank, f: number, at: number, play: Play) {
    const rnd = rng(f * 7919 + 13)
    const middle: Vec3 = [center[f * 3] || 0, center[f * 3 + 1] || 0, center[f * 3 + 2] || 0]
    const when = () => at + rnd() / FPS
    const room = { great: 3, small: 3 } // more can't be told apart in one frame
    for (const h of hits[f] ?? []) {
      const share = h.energy / heavy
      if (room[share > 0.08 ? 'great' : 'small']-- > 0) this.land(bank, h, share, when, rnd, play)
    }
    // Many tonnes stopping at once: one great blow over all the single ones.
    let before = 0
    for (let k = 2; k <= 14 && k <= f; k++) before = Math.max(before, rumble[f - k])
    const jump = Math.min(rumble[f], 1.2) - before * 1.25
    if (jump > 0.12 && rumble[f] > 0.4 && !(rumble[f - 1] - before * 1.25 > 0.12 && rumble[f - 1] > 0.4)) {
      const g = Math.min(1.5, 1.9 * rumble[f])
      play(bank.slam, at, g, rnd, middle, { rate: 0.7, detune: 0.08 })
      play(bank.soft, at, g, rnd, middle, { rate: 0.55, detune: 0.08 })
    }
    const some = (rate: number, make: () => void) => {
      for (let n = Math.floor(rate + rnd()); n > 0; n--) make()
    }
    /** Few loud ones among many quiet ones. */
    const size = () => Math.min(3.4, rnd() ** -0.7) * 0.36
    const c = Math.min(crack[f], 1.2), w = Math.min(wood[f], 1.2), m = Math.min(metal[f], 1.2), g = Math.min(glass[f], 1.2)
    some(0.55 * c, () => play(bank.crunch, when(), 0.75 * Math.sqrt(c) * size(), rnd, middle, { spread: 10, detune: 0.35 }))
    some(0.6 * w, () => play(bank.snap, when(), 0.75 * Math.sqrt(w) * size(), rnd, middle, { spread: 10, detune: 0.3 }))
    some(0.35 * m, () => play(bank.metal, when(), 0.45 * Math.sqrt(m) * size(), rnd, middle, { spread: 10, detune: 0.3 }))
    some(0.6 * g, () => play(bank.glass, when(), 0.7 * Math.sqrt(g) * size(), rnd, middle, { spread: 10, detune: 0.2 }))
  }

  private land(bank: Bank, h: Hit, share: number, when: () => number, rnd: () => number, play: Play) {
    const t = when(), g = force(share)
    /** heavier things sound lower */
    const by = (kg: number) => clamp((h.mass / kg) ** -0.1, 0.72, 1.35)
    if (h.kind === 'wood') {
      play(bank.wood, t, g * 0.95, rnd, h.pos, { rate: by(60) })
      if (share > 0.06) play(bank.soft, t, g * 0.5, rnd, h.pos, { rate: by(200) })
    } else if (h.kind === 'tile') {
      play(bank.tile, t, g * 0.8, rnd, h.pos, { rate: by(12) })
      if (share > 0.025) play(bank.grit, t + 0.02, g * 0.6, rnd, h.pos)
    } else if (h.kind !== 'stone') play(bank[h.kind], t, g * 0.7, rnd, h.pos, { rate: by(40) })
    else if (share > 0.12) {
      play(bank.slam, t, g * 1.7, rnd, h.pos, { rate: by(1200), detune: 0.12 })
      if (share > 0.4) play(bank.crunch, t + 0.01, g * 0.5, rnd, h.pos, { rate: 0.85 })
    } else if (share > 0.022) {
      play(bank.stone, t, g * 0.65, rnd, h.pos, { rate: by(200) * 0.72 })
      play(bank.soft, t, g * 0.95, rnd, h.pos, { rate: by(300) * 0.9 })
      play(bank.crunch, t + 0.01, g * 0.4, rnd, h.pos, { rate: by(200) })
      play(bank.grit, t + 0.03, g * 0.4, rnd, h.pos)
    } else play(bank.stone, t, g * 0.85, rnd, h.pos, { rate: by(80) })
  }

  /** What goes on for longer than a blow. Things set moving keep on for a while: loose debris for several seconds. */
  private beds({ rumble, crack }: SoundTrack, f: number) {
    // One thing landing is heard by itself; it takes many, one after the other, to make a roar.
    let falling = 0, loose = 0, shaking = 0, all = 0
    for (let k = 0; k < 200 && k <= f; k++) {
      const c = Math.min(crack[f - k], 1.2)
      const e = Math.min(rumble[f - k], 1.2) ** 2.2 + 0.09 * c * c
      if (k < 9) falling += e / 9
      shaking += (e * Math.exp(-k / 18)) / 18
      loose += (e * Math.exp(-k / 14)) / 14
      all += (e * Math.exp(-k / 45)) / 45
    }
    const begun = this.volleys.length ? f / FPS >= this.volleys[0].time : all > 0.05
    return {
      roar: Math.min(0.62, 1.5 * falling ** 0.9),
      rubble: Math.min(0.42, 0.95 * loose ** 0.85),
      trickle: 0.4 * all ** 0.6,
      ground: Math.min(0.75, 1.7 * shaking ** 0.9),
      birds: begun ? 0.1 * Math.max(0, 1 - all * 50) : 0.5, // they fall silent for a good while
    }
  }

  private start(ctx: BaseAudioContext, bank: Bank, time: number, clock: number, speed: number, distance: number): Take {
    const out = new GainNode(ctx, { gain: 0 })
    out.gain.setTargetAtTime(1, clock, 0.004)
    const level = new GainNode(ctx, { gain: 1 })
    const air = new BiquadFilterNode(ctx, { type: 'lowpass', Q: -3 })
    const dull = new BiquadFilterNode(ctx, { type: 'lowpass', Q: -3 })
    air.connect(dull).connect(level).connect(out)
    out.connect(this.master!)
    level.connect(new GainNode(ctx, { gain: 1 })).connect(this.space!)
    const voices: Take['voices'] = new Map()
    const run = ({ buffer, from, to }: Loop, rate: number, into: AudioNode, follows = 1) => {
      const s = new AudioBufferSourceNode(ctx, { buffer, loop: true, loopStart: from, loopEnd: to, playbackRate: rate })
      const g = new GainNode(ctx, { gain: 0 })
      s.connect(g).connect(into)
      g.gain.setValueAtTime(0, clock)
      s.start(clock, from + (Math.max(0, time) % (to - from)))
      s.onended = () => g.disconnect()
      voices.set(s, follows)
      return g.gain
    }
    const beds = Object.fromEntries(BEDS.map(b => [b, run(bank[b], Math.abs(speed), air)])) as Take['beds']
    const birds = run(bank.air, 1, out, 0)
    const last = (this.track?.rumble.length ?? 1) - 1
    const frame = speed < 0 ? Math.min(last, Math.floor((time - distance / AIR) * FPS)) : Math.max(0, Math.floor((time - distance / AIR - REACH) * FPS))
    return (this.take = { out, air, dull, level, voices, waiting: [], beds, birds, told: clock, speed, origin: time - clock * speed, frame, volleys: 0, running: false, distance, clock })
  }

  /** Down to silence within hundredths of a second: fast enough to be a cut, slow enough not to click. */
  private cut(seconds = 0.012) {
    const { take, ctx } = this
    if (!take || !ctx) return
    this.take = null
    const t = ctx.currentTime
    take.out.gain.cancelScheduledValues(t)
    take.out.gain.setTargetAtTime(0, t, seconds / 3)
    take.level.gain.cancelScheduledValues(t)
    take.level.gain.setTargetAtTime(0, t, seconds / 3)
    const end = t + seconds * 3
    for (const v of take.voices.keys()) v.stop(end)
    const last = new ConstantSourceNode(ctx, { offset: 0 })
    last.onended = () => {
      take.out.disconnect()
      take.level.disconnect()
    }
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
    // A recorder on the street: the first bang drives it into its limits, then the roar comes up behind it.
    const floor = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 24, Q: -3 })
    const glue = new DynamicsCompressorNode(ctx, { threshold: -10, knee: 8, ratio: 2, attack: 0.015, release: 0.2 })
    const curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * 1.8) / Math.tanh(1.8))
    const drive = new GainNode(ctx, { gain: 0.52 })
    const clip = new WaveShaperNode(ctx, { curve, oversample: '2x' })
    const trim = new GainNode(ctx, { gain: 0.95 })
    floor.connect(glue).connect(drive).connect(clip).connect(trim).connect(ctx.destination)
    this.master = floor
    const space = new ConvolverNode(ctx, { buffer: outdoors(ctx, rng(5)), disableNormalization: true })
    space.connect(new GainNode(ctx, { gain: 0.26 })).connect(floor)
    this.space = space
    this.loaded = loadBank(ctx).then(b => void (this.bank = b), e => console.warn('No sound:', e))
  }
  /** Resolves when the sounds have been read. */
  loaded: Promise<void> = Promise.resolve()
}
