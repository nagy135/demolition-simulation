import type { Blast, Flash, Vec3 } from '../contracts'
import { clamp, len, mad, mul, rng, sub } from '../math'

// Sizes are for a charge of 0.55 kg, as the walls of the Orange House have.
/** how brightly a charge lights what is around it, and in how many seconds that fades */
const LIGHT = 0.2, DARK = 0.024
/** metres after which little of that light is left */
export const REACH = 22
/** how wide the fire gets that comes out of a hole, and how many seconds it is seen */
const SIZE = 0.52, LASTS = 0.15

/** Not every hole is stemmed alike: many only crack the wall, a few blow out far. The same for each charge every time. */
export const vigour = (b: Blast, i: number) => { const r = rng(i * 7919 + 5); r(); return 0.4 + 1.5 * r() ** 2.5 }

/** Fires that the painter of the dust takes at once. */
export const FIRES = 96
/** numbers per fire: middle, radius; axis, age 0 .. 1; heat, how thick, seed, how much longer than wide */
export const FIRE_SIZE = 12

/** What is seen of the charges besides dust and rubble. All of it follows from the moment alone: running backwards and
 *  slow motion come free. */
export class Fires {
  private bursts: { time: number; pos: Vec3; out?: Vec3; power: number; seed: number; open: boolean }[]

  constructor(private blasts: Blast[]) {
    const r = rng(41)
    this.bursts = blasts.map((b, i) => ({ time: b.time, pos: b.pos, out: b.out, power: Math.cbrt(clamp(b.charge, 0.1, 2) / 0.55) * (0.5 + 0.6 * vigour(b, i)), seed: r() * 97, open: !!b.open }))
  }

  /** The fires of a moment, packed for the shader; those that say most first. */
  at(time: number): Float32Array<ArrayBuffer> {
    const out: { w: number; d: number[] }[] = []
    for (const b of this.bursts) {
      const age = time - b.time
      if (age < 0 || age >= LASTS) continue
      const k = age / LASTS, grown = 1 - Math.exp(-age / 0.02), heat = 1.25 * Math.exp(-age / 0.042)
      const radius = SIZE * b.power * (0.3 + 0.7 * grown), long = b.out ? 1 + 0.9 * grown : 1
      const middle = b.out ? mad(b.pos, b.out, radius * long * 0.7 * grown) : b.pos
      out.push({ w: heat * radius, d: [...middle, radius, ...(b.out ?? [0, 1, 0]), k, heat, 7 * (1 - k), b.seed, long] })
    }
    return new Float32Array(out.sort((a, b) => b.w - a.w).slice(0, FIRES).flatMap(x => x.d))
  }

  /** Their light, the brightest first. */
  flashes(time: number, eye: Vec3): Flash[] {
    const out: Flash[] = []
    for (const b of this.bursts) {
      const age = time - b.time
      if (age >= 0 && age < DARK * 6) out.push({ pos: b.out ? mad(b.pos, b.out, 0.25) : b.pos, strength: LIGHT * b.power ** 2 * Math.exp(-age / DARK) * (b.open ? 1.6 : 1) })
    }
    // close to them a camera would see nothing but white: it closes its shutter a little
    const glare = out.reduce((sum, f) => { const d = len(sub(f.pos, eye)) ** 2; return sum + (f.strength * Math.exp(-d / REACH ** 2)) / (d + 1) }, 0), dim = 1 / (1 + glare / 0.03)
    return out.filter(f => f.strength > 1e-3).map(f => ({ pos: f.pos, strength: f.strength * dim })).sort((a, b) => b.strength - a.strength)
  }

  /** How far the bangs move the camera: each reaches it with its sound. */
  shake(time: number, eye: Vec3): Vec3 {
    let sum = 0
    for (const b of this.blasts) {
      const far = len(sub(b.pos, eye)), age = time - b.time - far / 343
      if (age > 0 && age < 0.7) sum += (b.charge * Math.exp(-age / 0.11) * Math.min(1, age / 0.008)) / Math.max(far, 5) ** 1.6
    }
    const a = 0.02 * Math.sqrt(sum) * Math.min(1, Math.sqrt(sum) * 3)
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
