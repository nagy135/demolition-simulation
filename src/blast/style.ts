import type { Blast, Flash, Vec3 } from '../contracts'
import { add, clamp, len, mad, mul, rng, sub } from '../math'

/** What a charge looks and sounds like when it goes off. Lengths in metres, times in seconds, for a charge of 0.55 kg as
 *  the walls of the Orange House have. */
export interface Style {
  id: string
  name: string
  /** one short line for the menu */
  blurb: string
  /** jets of gas and dust, the push on the air, and dust behind what is thrown. They belong to the simulated air, so
   *  that switching this means computing the scene anew; everything else follows from the moment alone. */
  gas: boolean
  /** how brightly a charge lights what is around it, and how fast that is over */
  light: number
  dark: number
  /** metres after which little of that light is left */
  reach: number
  /** fire that comes out of the hole: how wide it gets, and how long it is seen */
  burst: { size: number; lasts: number }
  /** burning gas that rolls on and turns into smoke, one ball for all charges close to each other */
  balls?: { size: number; lasts: number; apart: number }
  /** glowing splinters per charge */
  sparks: number
  /** how much the ground and the air shake the camera */
  shake: number
  /** the low end of the bang */
  bass: number
}

export const STYLES: Style[] = [
  { id: 'demolition', name: 'Demolition', blurb: 'Short flashes, dust shot out of the holes and windows, trails behind the rubble', gas: true, light: 0.2, dark: 0.024, reach: 22, burst: { size: 0.52, lasts: 0.15 }, sparks: 6, shake: 1, bass: 1 },
  { id: 'film', name: 'Action film', blurb: 'The same with fireballs, black smoke and sparks', gas: true, light: 0.26, dark: 0.035, reach: 30, burst: { size: 0.75, lasts: 0.2 }, balls: { size: 1.35, lasts: 1.7, apart: 1.5 }, sparks: 46, shake: 1.8, bass: 1.7 },
  { id: 'before', name: 'As before', blurb: 'Puffs of dust without fire, for comparison', gas: false, light: 0, dark: 0, reach: 0, burst: { size: 0, lasts: 0 }, sparks: 0, shake: 0, bass: 0 },
]

/** Not every hole is stemmed alike: many only crack the wall, a few blow out far. The same for each charge every time. */
export const vigour = (b: Blast, i: number) => { const r = rng(i * 7919 + 5); r(); return 0.4 + 1.5 * r() ** 2.5 }

/** Fires that the painter of the dust takes at once. */
export const FIRES = 96
/** numbers per fire: middle, radius; axis, age 0 .. 1; heat, how thick, seed, how much longer than wide */
export const FIRE_SIZE = 12

interface Ball { time: number; pos: Vec3; out?: Vec3; power: number; seed: number; rolls: boolean; open: boolean }

/** Everything about the charges of a recording that follows from the moment alone: running backwards and slow motion come free. */
export class Fires {
  private balls: Ball[] = []
  private first: number

  constructor(readonly blasts: Blast[], readonly style: Style) {
    const r = rng(41)
    this.first = Math.min(...blasts.map(b => b.time))
    if (!style.burst.size) return
    const power = (b: Blast) => Math.cbrt(clamp(b.charge, 0.1, 2) / 0.55)
    for (const [i, b] of blasts.entries()) this.balls.push({ time: b.time, pos: b.pos, out: b.out, power: power(b) * (0.5 + 0.6 * vigour(b, i)), seed: r() * 97, rolls: false, open: !!b.open })
    if (!style.balls) return
    const { apart } = style.balls, big: Ball[] = []
    for (const b of blasts) {
      const p = power(b)
      if (big.some(q => len(sub(q.pos, b.pos)) < apart * p)) continue
      // a hole bursts to both sides: some of the fire is in the rooms
      const inwards = b.out && r() < 0.28
      big.push({ time: b.time, pos: b.pos, out: inwards ? mul(b.out!, -1) : b.out, power: p * (inwards ? 0.75 : 0.65 + 0.7 * r()), seed: r() * 97, rolls: true, open: !!b.open })
    }
    this.balls.push(...big)
  }

  /** The fires of a moment, packed for the shader; those that say most first. */
  at(time: number): Float32Array<ArrayBuffer> {
    const { burst, balls } = this.style, out: { w: number; d: number[] }[] = []
    for (const b of this.balls) {
      const age = time - b.time, { size, lasts } = b.rolls ? balls! : burst, life = lasts * (b.rolls ? 0.8 + 0.4 * ((b.seed * 7.7) % 1) : 1)
      if (age < 0 || age >= life) continue
      const k = age / life, dir = b.out ?? [0, 1, 0]
      let radius: number, middle: Vec3, heat: number, long = 1
      if (b.rolls) {
        // it shoots out, slows down within a tenth of a second, then its heat lifts it
        const grown = 1 - Math.exp(-age / 0.075)
        radius = size * b.power * (0.22 + 0.78 * grown) * (1 + 0.3 * k)
        // in a room there is a wall all around
        if (b.open) radius = Math.min(radius, 1.1)
        middle = add(mad(b.pos, dir, b.out ? radius * 0.5 + 1.5 * b.power * grown : 0), [0, 1.5 * age ** 1.35, 0])
        heat = Math.exp(-age / 0.3)
      } else {
        const grown = 1 - Math.exp(-age / 0.02)
        radius = size * b.power * (0.3 + 0.7 * grown)
        long = b.out ? 1 + 0.9 * grown : 1
        middle = mad(b.pos, dir, b.out ? radius * long * 0.7 * grown : 0)
        heat = 1.25 * Math.exp(-age / 0.042)
      }
      out.push({ w: heat * radius, d: [...middle, radius, ...dir, k, heat, b.rolls ? 9 : 7 * (1 - k), b.seed, long] })
    }
    return new Float32Array(out.sort((a, b) => b.w - a.w).slice(0, FIRES).flatMap(x => x.d))
  }

  flashes(time: number, eye: Vec3): Flash[] {
    const { light, reach, dark, balls } = this.style, out: Flash[] = []
    for (const b of this.balls) {
      const age = time - b.time
      if (age < 0) continue
      const at = b.out ? mad(b.pos, b.out, 0.25) : b.pos
      if (!b.rolls) { if (age < dark * 6) out.push({ pos: at, strength: light * b.power ** 2 * Math.exp(-age / dark) * (b.open ? 1.6 : 1) }) }
      else if (age < balls!.lasts) out.push({ pos: add(at, [0, 1.5 * age ** 1.35, 0]), strength: 0.1 * b.power ** 2 * Math.exp(-age / 0.22) })
    }
    // close to them a camera would see nothing but white: it closes its shutter a little
    const glare = out.reduce((sum, f) => { const d = len(sub(f.pos, eye)) ** 2; return sum + (f.strength * Math.exp(-d / reach ** 2)) / (d + 1) }, 0), dim = 1 / (1 + glare / 0.03)
    return out.filter(f => f.strength > 1e-3).map(f => ({ pos: f.pos, strength: f.strength * dim }))
  }

  /** How far the bangs move the camera: each reaches it with its sound. */
  shake(time: number, eye: Vec3): Vec3 {
    const { shake } = this.style
    if (!shake || time < this.first) return [0, 0, 0]
    let sum = 0
    for (const b of this.blasts) {
      const far = len(sub(b.pos, eye)), age = time - b.time - far / 343
      if (age > 0 && age < 0.7) sum += (b.charge * Math.exp(-age / 0.11) * Math.min(1, age / 0.008)) / Math.max(far, 5) ** 1.6
    }
    const a = shake * 0.02 * Math.sqrt(sum) * Math.min(1, Math.sqrt(sum) * 3)
    const wave = (p: number) => Math.sin(time * 83 + p) * 0.5 + Math.sin(time * 131 + p * 2.3) * 0.35 + Math.sin(time * 41 + p * 1.7) * 0.4
    return mul([wave(0.7), wave(3.1) * 1.2, wave(5.2) * 0.6], a)
  }
}

/** Density and heat of the fire around a point, for shaders that have `u.fire` and the noise `N`, `wrap`. */
export const flame = /* wgsl */ `
fn puffs(q: vec3f) -> f32 { // cauliflower: round bulges between sharp creases, 0 .. 1
  let a = abs(textureSampleLevel(N, wrap, q / 32., 0.).x);
  let b = abs(textureSampleLevel(N, wrap, q.zxy / 14.7 + .37, 0.).y);
  let c = abs(textureSampleLevel(N, wrap, q.yzx / 6.9 + .71, 0.).z);
  let d = abs(textureSampleLevel(N, wrap, q / 3.3 + .13, 0.).x);
  return .95 * a + .6 * b + .38 * c + .22 * d;
}
fn flame(p: vec3f, i: u32) -> vec2f { // extinction per metre, heat
  let a = u.fire[3u * i]; let b = u.fire[3u * i + 1u]; let c = u.fire[3u * i + 2u];
  var q = (p - a.xyz) / a.w;
  q -= b.xyz * dot(q, b.xyz) * (1. - 1. / c.w);
  let d = length(q);
  if (d > 1.5) { return vec2f(0); }
  // the bulges grow with the ball and roll outwards and up
  let n = puffs(q * (2.6 - .5 * b.w) - q / max(d, .2) * 1.1 * b.w + vec3f(0, -1.6 * b.w, 0) + c.z);
  let s = .78 - d + 1.05 * (n - .42) - 1.15 * b.w * b.w * b.w;
  if (s <= 0.) { return vec2f(0); }
  return vec2f(c.y * smoothstep(0., .22, s) * (1. - b.w * b.w), c.x * saturate(.3 + 1.1 * s + .9 * (.45 - n)));
}
/// what glows gives off, from dull red to nearly white
fn glow(t: f32) -> vec3f { return vec3f(1., .1 + .5 * t, .008 + .24 * t * t) * t * t * t * 46.; }
`
