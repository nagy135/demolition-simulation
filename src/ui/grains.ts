import { rng } from '../math'

/** Every sound the program makes, computed once: short recordings that never were, in several versions each. */
export interface Grains {
  rumble: AudioBuffer[] // seconds of ground shaking
  grind: AudioBuffer[] // broken faces dragged over each other
  slab: AudioBuffer[] // something of many tonnes landing
  thud: AudioBuffer[] // steel ball into a brick wall
  large: AudioBuffer[] // single knocks by size
  mid: AudioBuffer[]
  small: AudioBuffer[]
  snap: AudioBuffer[] // concrete breaking
  glass: AudioBuffer[]
  trickle: AudioBuffer[]
  crack: AudioBuffer[] // a charge, heard directly
  echo: AudioBuffer[] // the same, off the houses around; stereo
}

type Rand = () => number
const between = (r: Rand, a: number, b: number) => a + (b - a) * r()
/** Even in octaves. */
const pitch = (r: Rand, a: number, b: number) => a * Math.pow(b / a, r())

class Tape {
  readonly d: Float32Array
  constructor(readonly sr: number, seconds: number, readonly r: Rand) {
    this.d = new Float32Array(Math.ceil(seconds * sr))
  }

  /** A struck body: one decaying sine. `drop` lets the pitch sag, as under a heavy blow. */
  ring(at: number, freq: number, tau: number, amp: number, drop = 0) {
    const { d, sr } = this
    const n0 = Math.floor(at * sr)
    const n = Math.min(d.length - n0, Math.ceil(tau * 7 * sr))
    const k = Math.exp(-1 / (tau * sr))
    let phase = 0
    let a = amp
    for (let i = 0; i < n; i++) {
      phase += (freq * (1 + drop * Math.exp(-i / (0.03 * sr)))) / sr
      if (n0 + i >= 0) d[n0 + i] += a * Math.sin(phase * 6.2831853)
      a *= k
    }
  }

  /** Noise between two frequencies that decays; the contact itself, or things grinding to dust. */
  burst(at: number, lo: number, hi: number, tau: number, amp: number, attack = 0) {
    const { d, sr, r } = this
    const n0 = Math.floor(at * sr)
    const n = Math.min(d.length - n0, Math.ceil((attack + tau * 7) * sr))
    const a = 1 - Math.exp((-6.2831853 * hi) / sr)
    const b = 1 - Math.exp((-6.2831853 * lo) / sr)
    const gain = amp * Math.sqrt(sr / 2 / Math.max(hi - lo, 50)) * 1.4
    let x1 = 0, x2 = 0, y = 0
    for (let i = 0; i < n; i++) {
      x1 += a * (r() * 2 - 1 - x1)
      x2 += a * (x1 - x2)
      y += b * (x2 - y)
      const t = i / sr
      const e = t < attack ? t / attack : Math.exp(-(t - attack) / tau)
      d[n0 + i] += (x2 - y) * e * gain
    }
  }

  /** Concrete or brick being hit: few dull modes, dead within a few hundredths of a second, and the scrape of contact. */
  knock(at: number, f: number, amp: number, hardness = 1) {
    const { r } = this
    const tau = 0.028 * Math.pow(200 / f, 0.55)
    let g = f
    for (let m = 0; m < 6; m++) {
      this.ring(at + r() * 0.0008, g, tau * between(r, 0.6, 1.3) * Math.pow(0.82, m), (amp * between(r, 0.4, 1)) / (1 + m * 0.45))
      g *= between(r, 1.28, 1.85)
    }
    this.burst(at, f * 1.5, Math.min(f * 14, 9000), Math.min(0.012, 0.9 / f + 0.0015), amp * 0.9 * hardness)
  }

  /** What comes loose after a blow: ever smaller knocks, ever further apart. */
  crumbs(at: number, seconds: number, count: number, lo: number, hi: number, amp: number) {
    for (let i = 0; i < count; i++) {
      const t = this.r() ** 1.8
      this.knock(at + t * seconds, pitch(this.r, lo, hi), amp * (1 - t * 0.8) * Math.min(2.5, this.r() ** -0.5) * 0.4)
    }
  }

  /** Overloads softly, as every microphone near a demolition does, takes out the offset and ends in silence. */
  done(drive = 1, level = 1): Float32Array {
    const { d, sr } = this
    let peak = 1e-6
    let dc = 0
    for (let i = 0; i < d.length; i++) {
      dc += (d[i] - dc) * 0.0016
      d[i] -= dc
      peak = Math.max(peak, Math.abs(d[i]))
    }
    const k = drive / peak
    const norm = level / Math.tanh(drive)
    const fade = Math.min(d.length, Math.floor(0.03 * sr))
    for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * k) * norm * Math.min(1, (d.length - 1 - i) / fade)
    return d
  }
}

const lowpass = (x: Float32Array, sr: number, f: number) => {
  const a = 1 - Math.exp((-6.2831853 * f) / sr)
  const o = new Float32Array(x.length)
  let y = 0, z = 0
  for (let i = 0; i < x.length; i++) {
    y += a * (x[i] - y)
    z += a * (y - z)
    o[i] = z
  }
  return o
}

const recipes: { [K in keyof Grains]: { count: number; make(sr: number, r: Rand): Float32Array[] } } = {
  crack: {
    count: 7,
    make(sr, r) {
      const t = new Tape(sr, 0.5, r)
      // The pressure wave: up at once, down through zero in milliseconds. Again off floor and ceiling next to it.
      const wave = (at: number, ms: number, amp: number) => {
        const n0 = Math.floor(at * sr)
        const n = (ms / 1000) * sr
        for (let i = 0; i < n * 6 && n0 + i < t.d.length; i++) t.d[n0 + i] += amp * (1 - i / n) * Math.exp((-1.1 * i) / n)
      }
      const ms = between(r, 1.1, 2.2)
      wave(0.0005, ms, 1)
      let at = 0.0005
      for (let i = 0; i < 5; i++) wave((at += between(r, 0.0012, 0.006)), ms * between(r, 0.5, 1.2), between(r, 0.15, 0.5) * 0.8 ** i * (r() < 0.3 ? -1 : 1))
      t.burst(0.0005, 1800, 13000, 0.0035, 0.75)
      t.burst(0.001, 500, 5000, 0.013, 0.32)
      t.burst(0.004, 120, 900, 0.045, 0.16)
      t.ring(0.0015, between(r, 62, 84), 0.05, 0.26, 0.9)
      return [t.done(1.7)]
    },
  },
  echo: {
    count: 3,
    make(sr, r) {
      const dry = recipes.crack.make(sr, r)[0].slice(0, Math.floor(0.12 * sr))
      const dull = [5200, 2600, 1300, 650].map(f => lowpass(dry, sr, f))
      // The same houses every time, so the pattern of the echoes is fixed; only the crack differs.
      const place = rng(4242)
      const walls = Array.from({ length: 9 }, (_, i) => ({ t: 0.07 + 0.075 * i * between(place, 0.75, 1.35), g: 0.55 * 0.76 ** i, pan: place() }))
      return [0, 1].map(side => {
        const o = new Float32Array(Math.ceil(2.6 * sr))
        const copy = (at: number, g: number, k: number) => {
          const n0 = Math.floor(at * sr)
          const s = dull[k]
          const n = Math.min(s.length, o.length - n0)
          for (let i = 0; i < n; i++) o[n0 + i] += s[i] * g
        }
        for (const w of walls) {
          const g = w.g * Math.sqrt(side ? w.pan : 1 - w.pan)
          copy(w.t, g, w.t < 0.25 ? 0 : 1)
          // Windows, balconies and ledges smear each of them.
          for (let i = 0; i < 9; i++) copy(w.t + place() ** 2 * 0.05, g * between(place, -0.4, 0.4), 1)
        }
        for (let i = 0; i < 420; i++) {
          const at = 0.05 + 2.3 * place() ** 1.4
          copy(at, between(place, -1, 1) * 0.16 * Math.exp(-at / 0.55), at < 0.4 ? 1 : at < 1 ? 2 : 3)
        }
        for (let i = 0, f = 0.05 * sr; i < f; i++) o[o.length - 1 - i] *= i / f
        return o
      })
    },
  },
  rumble: {
    count: 8,
    make(sr, r) {
      const s = between(r, 1.5, 2.3)
      const t = new Tape(sr, s, r)
      // Not a steady tone: a crowd of blows, each too low and too close to the next to be told apart.
      for (let i = 0; i < 26; i++) {
        const u = r()
        const e = Math.sin(Math.PI * u ** 0.7) ** 1.2
        const f = pitch(r, 34, 150)
        t.ring(u * (s - 0.3), f, between(r, 0.05, 0.16), e * between(r, 0.3, 1) * Math.sqrt(60 / f), 0.3)
        t.burst(u * (s - 0.3), 45, pitch(r, 160, 700), between(r, 0.04, 0.12), e * 0.7 * r(), 0.012)
      }
      return [t.done(1.2)]
    },
  },
  grind: {
    count: 10,
    make(sr, r) {
      const s = between(r, 0.5, 1.1)
      const t = new Tape(sr, s, r)
      const f = pitch(r, 150, 520)
      // Stick and slip: it catches, lets go, catches again.
      for (let at = 0.01; at < s - 0.12; at += between(r, 0.004, 0.034)) {
        const e = Math.sin((Math.PI * at) / s) ** 1.5 * r() ** 1.5
        t.ring(at, f * between(r, 0.8, 1.3), 0.012, e)
        t.ring(at, f * between(r, 2, 4.5), 0.005, e * 0.6)
        t.burst(at, f, f * 9, 0.007, e * 0.8, 0.001)
      }
      return [t.done(1.3)]
    },
  },
  slab: {
    count: 8,
    make(sr, r) {
      const t = new Tape(sr, 1.9, r)
      for (let i = 0; i < 3; i++) {
        const at = i * between(r, 0.02, 0.09)
        t.ring(at, between(r, 34, 58), between(r, 0.12, 0.22), 1 / (1 + i), 0.8)
        t.knock(at, pitch(r, 80, 190), 0.8 / (1 + i))
      }
      t.burst(0, 90, 2600, 0.11, 0.5, 0.002)
      t.burst(0.02, 60, 700, 0.3, 0.3, 0.03)
      t.crumbs(0.03, 1.2, 46, 220, 2600, 0.5)
      return [t.done(1.8)]
    },
  },
  thud: {
    count: 6,
    make(sr, r) {
      const t = new Tape(sr, 1.6, r)
      t.ring(0, between(r, 42, 54), 0.15, 1.1, 1.1)
      t.ring(0.002, between(r, 88, 120), 0.06, 0.6, 0.4)
      t.burst(0, 60, 520, 0.05, 0.7, 0.0015)
      t.burst(0, 700, 4200, 0.012, 0.35)
      // Bricks are fired clay and ring a little higher and longer than concrete.
      for (let i = 0; i < 34; i++) {
        const u = r() ** 2.2
        const f = pitch(r, 700, 2700)
        const a = 0.3 * (1 - 0.8 * u) * Math.min(2, r() ** -0.4)
        t.ring(0.006 + u * 1.1, f, 0.009, a)
        t.ring(0.006 + u * 1.1, f * between(r, 1.5, 2.3), 0.005, a * 0.6)
        t.burst(0.006 + u * 1.1, 500, 6000, 0.004, a)
      }
      return [t.done(1.7)]
    },
  },
  large: {
    count: 9,
    make(sr, r) {
      const t = new Tape(sr, 0.9, r)
      t.knock(0.001, pitch(r, 65, 150), 1)
      t.crumbs(0.02, 0.6, 12, 300, 2200, 0.35)
      return [t.done(1.5)]
    },
  },
  mid: {
    count: 14,
    make(sr, r) {
      const t = new Tape(sr, 0.5, r)
      t.knock(0.001, pitch(r, 150, 480), 1)
      if (r() < 0.6) t.knock(between(r, 0.03, 0.14), pitch(r, 180, 600), between(r, 0.2, 0.6))
      t.crumbs(0.01, 0.35, 6, 600, 3200, 0.25)
      return [t.done(1.3)]
    },
  },
  small: {
    count: 18,
    make(sr, r) {
      const t = new Tape(sr, 0.3, r)
      let gap = between(r, 0.03, 0.09)
      let a = 1
      for (let at = 0.001; at < 0.24 && a > 0.05; at += gap, gap *= between(r, 0.5, 0.9), a *= between(r, 0.3, 0.6)) t.knock(at, pitch(r, 480, 1900), a)
      return [t.done(1.2)]
    },
  },
  snap: {
    count: 12,
    make(sr, r) {
      const t = new Tape(sr, 0.35, r)
      const n = 1 + Math.floor(r() * 6)
      let at = 0.001
      for (let i = 0; i < n; i++) {
        const a = between(r, 0.3, 1)
        t.burst(at, 700, 9000, between(r, 0.0015, 0.004), a)
        t.ring(at, pitch(r, 700, 2400), 0.004, a * 0.7)
        t.ring(at, pitch(r, 180, 420), 0.012, a * 0.6)
        at += r() ** 2 * 0.09 + 0.004
      }
      return [t.done(1.4)]
    },
  },
  glass: {
    count: 12,
    make(sr, r) {
      const t = new Tape(sr, 1.1, r)
      t.burst(0.001, 2600, 14000, between(r, 0.006, 0.02), 1)
      for (let i = 0, n = between(r, 16, 48); i < n; i++) {
        const u = r() ** 1.7
        const at = 0.004 + u * between(r, 0.3, 0.8)
        const f = pitch(r, 2300, 9500)
        const a = 0.42 * (1 - 0.75 * u) * Math.min(2, r() ** -0.4)
        const tau = between(r, 0.006, 0.035)
        t.ring(at, f, tau, a)
        t.ring(at, f * between(r, 1.4, 1.9), tau * 0.6, a * 0.6)
        t.burst(at, 4000, 15000, 0.0015, a * 0.7)
      }
      return [t.done(1.1)]
    },
  },
  trickle: {
    count: 14,
    make(sr, r) {
      const t = new Tape(sr, 0.7, r)
      for (let i = 0, n = between(r, 3, 15); i < n; i++) {
        const at = 0.002 + r() * 0.6
        const f = pitch(r, 900, 4800)
        const a = r() ** 2 + 0.08
        t.ring(at, f, 0.0028, a)
        t.ring(at, f * between(r, 1.4, 2.2), 0.0018, a * 0.6)
        t.burst(at, 900, 9000, 0.0016, a)
      }
      return [t.done(1)]
    },
  },
}

const cache = new Map<number, Promise<Grains>>()

/** Half a second of arithmetic, done once in a worker (grains.worker.ts). */
export function makeGrains(sr: number): Promise<Grains> {
  let grains = cache.get(sr)
  if (!grains) {
    grains = new Promise<Grains>((done, fail) => {
      const worker = new Worker(new URL('./grains.worker.ts', import.meta.url), { type: 'module' })
      const out = Object.fromEntries(Object.keys(recipes).map(k => [k, []])) as unknown as Grains
      worker.onmessage = ({ data }: MessageEvent<Cooked | null>) => {
        if (!data) {
          worker.terminate()
          return done(out)
        }
        const { name, channels } = data
        const b = new AudioBuffer({ length: channels[0].length, numberOfChannels: channels.length, sampleRate: sr })
        channels.forEach((c, k) => b.copyToChannel(c, k))
        out[name].push(b)
      }
      worker.onerror = e => fail(new Error(e.message))
      worker.postMessage(sr)
    })
    cache.set(sr, grains)
  }
  return grains
}

export interface Cooked {
  name: keyof Grains
  channels: Float32Array<ArrayBuffer>[]
}
export function* cook(sr: number): Generator<Cooked> {
  let seed = 1
  for (const name of Object.keys(recipes) as (keyof Grains)[])
    for (let i = 0; i < recipes[name].count; i++) yield { name, channels: recipes[name].make(sr, rng(seed++ * 7919)) as Float32Array<ArrayBuffer>[] }
}
