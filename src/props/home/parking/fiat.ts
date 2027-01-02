import type { Vec3 } from '../../../contracts'
import { F, Geo, MAT, paint, type Paint } from '../../geo'
import { mix, type Plot } from '../kit'
import { write } from './letters'
import { cut, curve, ease, hoop, lay, near, outline, over, plate, push, shape, slope, surface, sweep, table, turned, under, wall, type Field, type P2, type Point, type Tri } from './skin'

// The small red car in the garage, its body shaped after photographs of the real one. Nose towards +x, on y = 0, the
// middle at x = 0. The shape itself is worked out with x counted from the nose backwards and for one side only.

export const SIZE = { L: 3.571, W: 1.627, H: 1.488 }
const { L } = SIZE, half = SIZE.W / 2, R = 0.292, CLEAR = 0.2, AXLES = [0.7, 3.0], ARCH = 0.328

// ---------------------------------------------------------------------------------------------------------------
// The shape: a lower body and a cabin, each drawn from the side and bent round the corners seen from above

const LOW: P2[] = [[0.16, 0.19], [0.05, 0.235], [0.018, 0.34], [0, 0.47], [0.01, 0.58], [0.04, 0.675], [0.1, 0.755], [0.2, 0.818], [0.38, 0.876], [0.62, 0.928], [0.88, 0.972], [1.15, 1.005], [1.6, 1.025], [2.2, 1.03], [2.8, 1.035], [3.14, 1.035], [3.32, 1.005], [3.42, 0.93], [3.475, 0.83], [3.515, 0.72], [3.555, 0.6], [3.571, 0.47], [3.56, 0.35], [3.515, 0.25], [3.4, 0.2], [2.5, 0.185], [1.2, 0.185]]
const CAB: P2[] = [[0.9, 0.92], [0.97, 0.985], [1.1, 1.075], [1.28, 1.195], [1.46, 1.305], [1.62, 1.392], [1.79, 1.45], [1.99, 1.48], [2.2, 1.488], [2.5, 1.478], [2.8, 1.448], [3.0, 1.41], [3.1, 1.37], [3.17, 1.3], [3.25, 1.19], [3.33, 1.07], [3.4, 0.96], [3.4, 0.84], [3.2, 0.78], [2.5, 0.75], [1.2, 0.75], [0.95, 0.82]]
const LOWER: P2[] = [[0.1, 0.68], [0.16, 0.715], [0.22, 0.752], [0.29, 0.777], [0.38, 0.793], [0.48, 0.804], [0.6, 0.8115], [0.7, 0.811], [0.79, 0.803], [0.86, 0.787], [0.93, 0.766], [1.0, 0.736], [1.1, 0.68], [1.3, 0.56]]
const UPPER: P2[] = [[0.7, 0.775], [0.85, 0.757], [0.95, 0.739], [1.05, 0.716], [1.2, 0.674], [1.32, 0.631], [1.42, 0.584], [1.5, 0.535], [1.7, 0.4]]
const width = (ps: P2[]) => { const c = curve(ps, false, 12); return (y: number) => { let i = 0; while (i + 2 < c.length && c[i + 1][0] <= y) i++; const a = c[i], b = c[i + 1], t = (y - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, t)) } }

function body() {
  const side = (ps: P2[]) => table(shape(ps), -0.5, 0, 4.1, 1.8, 0.02), low = side(LOW), cab = side(CAB), w1 = width(LOWER), w2 = width(UPPER), N = 200, W1 = Array.from({ length: N + 1 }, (_, i) => w1(i / 100)), W2 = Array.from({ length: N + 1 }, (_, i) => w2(i / 100))
  const read = (T: number[], y: number) => { const a = Math.min(N - 0.001, Math.max(0, y * 100)), i = Math.floor(a); return T[i] + (T[i + 1] - T[i]) * (a - i) }, bow = (z: number, r: number) => 1 - Math.sqrt(Math.max(0.004, 1 - (z / r) ** 2)), steep = (z: number, r: number, a: number) => (a * z) / (r * r * Math.sqrt(Math.max(0.03, 1 - (z / r) ** 2)))
  return (x: number, y: number, z: number) => {
    z = Math.abs(z)
    const f = 1 - ease(0.9, 1.9, x), b = ease(2.1, 3.0, x), m = Math.sin(Math.min(1, Math.max(0, x / L)) * Math.PI)
    const p = low(x - 0.47 * f * bow(z, 0.84) + 0.37 * b * bow(z, 0.84), y + 0.075 * z * z), k1 = Math.hypot(1, f * steep(z, 0.84, 0.47) * 0.8, b * steep(z, 0.84, 0.37) * 0.8)
    const arch = Math.min(...AXLES.map(a => Math.hypot(x - a, y - R))), flare = 0.016 * (1 - ease(0.345, 0.45, arch))
    const a = over(p / k1, z - read(W1, y) + 0.018 * (1 - m) - flare + 0.011 * ease(0.8, 0.85, y) + 0.006 * ease(0.52, 0.4, y) * ease(0.3, 0.4, y), 0.1)
    const q = cab(x - 0.42 * f * bow(z, 0.86) + 0.3 * b * bow(z, 0.86), y + 0.09 * z * z), c = over(q / Math.hypot(1, f * steep(z, 0.86, 0.42) * 0.5, b * steep(z, 0.86, 0.3) * 0.6), z - read(W2, y) + 0.05 * b, 0.085)
    return under(a, c, 0.045)
  }
}

// ---------------------------------------------------------------------------------------------------------------
// What is cut into it. From the side as (x, y), in front and behind as (z, y).

const WINDOW: P2[] = [[1.25, 0.968], [1.33, 1.035], [1.47, 1.135], [1.63, 1.228], [1.82, 1.312], [2.02, 1.358], [2.3, 1.374], [2.55, 1.357], [2.74, 1.31], [2.87, 1.225], [2.94, 1.115], [2.955, 1.02], [2.915, 0.982], [2.6, 0.974], [2.0, 0.966], [1.5, 0.962]]
const FRONT: P2[] = [[-0.6, 1.02], [-0.3, 1.004], [0, 1.0], [0.3, 1.004], [0.6, 1.02], [0.648, 1.05], [0.642, 1.1], [0.605, 1.205], [0.56, 1.31], [0.53, 1.365], [0.46, 1.39], [0.25, 1.402], [0, 1.405], [-0.25, 1.402], [-0.46, 1.39], [-0.53, 1.365], [-0.56, 1.31], [-0.605, 1.205], [-0.642, 1.1], [-0.648, 1.05]]
const BACK: P2[] = [[0, 1.03], [0.38, 1.036], [0.5, 1.052], [0.548, 1.095], [0.535, 1.19], [0.5, 1.275], [0.44, 1.31], [0.25, 1.322], [0, 1.325], [-0.25, 1.322], [-0.44, 1.31], [-0.5, 1.275], [-0.535, 1.19], [-0.548, 1.095], [-0.5, 1.052], [-0.38, 1.036]]
const TAIL: P2[] = [[0.505, 0.69], [0.53, 0.775], [0.555, 0.87], [0.578, 0.918], [0.62, 0.93], [0.668, 0.918], [0.697, 0.86], [0.707, 0.775], [0.7, 0.705], [0.66, 0.678], [0.56, 0.672], [0.52, 0.675]]
const DOOR: P2[] = [[1.3, 0.96], [1.272, 0.86], [1.265, 0.66], [1.272, 0.46], [1.3, 0.35], [1.36, 0.298], [1.46, 0.282], [2.1, 0.276], [2.25, 0.284], [2.335, 0.325], [2.37, 0.42], [2.378, 0.6], [2.378, 0.965]]
const BONNET: P2[] = [[0.2, 0.772], [0.36, 0.812], [0.6, 0.862], [0.9, 0.915], [1.14, 0.95], [1.26, 0.964]]
const HATCH: P2[] = [[0.575, 1.06], [0.548, 0.94], [0.505, 0.79], [0.485, 0.69], [0.46, 0.645], [0.4, 0.626], [0.2, 0.618], [0, 0.616], [-0.1, 0.616]]
const GRILLE: P2[] = [[-0.5, 0.405], [-0.3, 0.418], [0, 0.42], [0.3, 0.418], [0.5, 0.405], [0.535, 0.37], [0.51, 0.32], [0.43, 0.29], [0.2, 0.277], [0, 0.274], [-0.2, 0.277], [-0.43, 0.29], [-0.51, 0.32], [-0.535, 0.37]]

const C = { red: paint(MAT.GLAZE, 0x8a0a16), black: paint(MAT.RUBBER, 0x28282a), gloss: paint(MAT.GLAZE, 0x0c0c0e), gap: paint(MAT.RUBBER, 0x121213), glass: paint(MAT.GLASS, 0x59646a), chrome: paint(MAT.CHROME, 0xe8eaec), satin: paint(MAT.CHROME, 0xa8acb0), dark: paint(MAT.METAL, 0x1c1d20), trim: paint(MAT.RUBBER, 0x50505a), lamp: paint(MAT.GLAZE, 0x640105), deep: paint(MAT.GLAZE, 0x5c0408), clear: paint(MAT.CHROME, 0xf6f8fa), bowl: paint(MAT.METAL, 0xdfe2e4), glow: paint(MAT.GLAZE, 0xf6f4ee), amber: paint(MAT.GLAZE, 0xe88c20), ivory: paint(MAT.FABRIC, 0xc4baa6), seat: paint(MAT.FABRIC, 0x3a3436), white: paint(MAT.METAL, 0xf2f2ee) }

interface Parts { name: string; p: Paint; tris: Tri[]; ao?: (p: Point) => number; back?: boolean }
interface Shell { parts: Parts[]; rims: Record<string, [Point, Point][]>; f: Field }
const made = new Map<boolean, Shell>()

function shell(fine: boolean): Shell {
  const have = made.get(fine)
  if (have) return have
  const grain = fine ? 1 : 1.7, f = body(), parts: Parts[] = [], rims: Record<string, [Point, Point][]> = {}, put = (name: string, p: Paint, tris: Tri[], ao?: (p: Point) => number, back = false) => { parts.push({ name, p, tris, ao, back }) }
  let skin = cut(surface(f, [-0.06, 0.12, -0.056], [3.65, 1.56, 0.9], fine ? 0.037 : 0.055), q => q[2], 1).out
  /** Takes what lies inside out of the body. */
  const take = (name: string, of: (p: Point) => number, step = 0.018) => { const r = cut(skin, of, step * grain); skin = r.out; rims[name] = r.rim; return r.in }
  const flank = (d: (x: number, y: number) => number) => (q: Point) => (q[2] > 0.36 ? d(q[0], q[1]) : 1), ahead = (d: (z: number, y: number) => number, x = 1.9) => (q: Point) => (q[0] < x ? d(q[2], q[1]) : 1), behind = (d: (z: number, y: number) => number) => (q: Point) => (q[0] > 2.9 ? d(q[2], q[1]) : 1)
  AXLES.forEach((a, i) => take('arch' + i, flank((x, y) => Math.hypot(x - a, y - R) - ARCH)))
  take('floor', q => q[1] - 0.222, 0.05)
  /** floor and lining, rough but with the same windows in it */
  const rough = surface(f, [-0.1, 0.1, -0.14], [3.7, 1.56, 0.9], 0.07)
  put('floor', C.gap, cut(cut(rough, q => q[2], 1).out, q => q[1] - 0.225, 0.1).in)
  let inner = rough.filter(t => t.every(q => q[0] > 0.98 && q[0] < 3.42 && q[1] > 0.24) && t.some(q => q[2] > 0))
  for (const d of [flank(shape(WINDOW)), ahead(outline(curve(FRONT, true, 4))), behind(outline(curve(BACK, true, 4)))]) inner = cut(inner, q => d(q) + 0.008, 0.05).out
  inner = cut(inner, flank((x, y) => Math.min(...AXLES.map(a => Math.hypot(x - a, y - R))) - ARCH - 0.02), 0.05).out
  inner = push(cut(inner, q => q[2], 1).out, -0.018)
  put('lining', paint(MAT.FABRIC, 0x38343a), inner.filter(t => t[0][1] < 1.0), () => 0.6, true); put('ceiling', paint(MAT.FABRIC, 0xa8a49c), inner.filter(t => t[0][1] >= 1.0), () => 0.8, true)

  // windows: a black edge, the pane in it a little deeper
  const win = shape(WINDOW)
  let side = push(take('window', flank(win), 0.022), -0.004)
  for (const [a, b] of [[1.455, 2.325], [2.405, 4]]) { const r = cut(side, q => over(over(win(q[0], q[1]) + 0.018, a + (q[1] - 1) * (a < 2 ? 0.1 : 0) - q[0], 0.035), q[0] - b, 0.035), 0.024 * grain); side = r.out; put('pane', C.glass, push(r.in, -0.003)) }
  put('frames', C.gloss, side)
  for (const [name, d, band] of [['front', outline(curve(FRONT, true, 6)), 0.024], ['back', outline(curve(BACK, true, 6)), 0.026]] as const) {
    const all = push(take(name, name === 'front' ? ahead(d) : behind(d), 0.03), -0.003), r = cut(all, q => d(q[2], q[1]) + band, 0.03 * grain); put('frames', C.gloss, r.out); put('pane', C.glass, r.in)
  }
  // lamps behind
  const tail = shape(TAIL), T = take('tail', behind(tail), 0.01), heart = cut(T, q => over(tail(q[2], q[1]) + 0.032, 0.738 - q[1], 0.02), 0.01 * grain), foot = cut(heart.out, q => over(tail(q[2], q[1]) + 0.01, q[1] - 0.703, 0.01), 0.01 * grain)
  rims.heart = heart.rim; put('heart', C.red, push(heart.in, -0.001)); put('lamps', C.lamp, push(foot.out, q => 0.006 * ease(0, 0.014, Math.min(-tail(q[2], q[1]), Math.abs(over(tail(q[2], q[1]) + 0.032, 0.738 - q[1], 0.02)))))); put('clear', C.glow, push(foot.in, 0.002))
  // round lamps in front, looking ahead
  for (const e of EYES) { const d = eye(f, e); put('lens', C.glass, push(take(e.name, q => (q[0] < 1 ? d.off(q) : 1), 0.011), q => 0.01 * (1 - Math.min(1, (1 + d.off(q) / e.r) ** 2)))) }
  // the mouth, the slot above it with its chrome, blades beside it
  const mouth = outline(curve(GRILLE, true, 6)), smile = near(curve([[-0.1, 0.5745], [0, 0.574], [0.2, 0.578], [0.34, 0.588], [0.425, 0.602]] as P2[]))
  put('mouth', C.gap, push(take('mouth', ahead(mouth, 0.8)), -0.03), () => 0.5); put('slot', C.gap, push(take('slot', ahead((z, y) => smile(z, y) - 0.009, 0.8), 0.008), -0.012), () => 0.5)
  put('blade', C.chrome, push(take('blade', q => (q[0] < 0.6 ? plate(0.655, 0.372, 0.225, 0.036, 0.016)(q[2], q[1] + (q[2] - 0.64) * 0.06) : 1), 0.01), 0.009))
  // strip of chrome on the bumper behind, reflectors at its ends
  const strip = take('strip', behind((z, y) => plate(0, 0.408, 1.02, 0.056, 0.008)(z, y)), 0.01); put('strip', C.dark, push(strip, -0.003))
  put('lamps', C.lamp, push(take('reflex', behind(plate(0.572, 0.408, 0.1, 0.05, 0.01)), 0.008), 0.003)); put('clear', C.clear, push(take('reverse', behind(plate(0.668, 0.41, 0.08, 0.044, 0.012)), 0.008), 0.003))
  // badge at the end of the moulding
  put('tag', C.chrome, push(take('tag', flank(plate(2.475, 0.5, 0.14, 0.046, 0.01)), 0.01), 0.005))
  // hollow behind the handle
  const cup = (q: Point) => Math.hypot((q[0] - 2.235) / 1.7, q[1] - 0.836) - 0.03; put('cup', C.red, push(take('cup', flank((x, y) => cup([x, y, 0, 0, 0, 0])), 0.008), q => -0.014 * ease(0, 0.02, -cup(q))), q => 1 - 0.35 * ease(0, 0.02, -cup(q)))
  put('skin', C.red, skin, q => 0.55 + 0.45 * ease(0.2, 0.42, q[1]))
  const all = { parts, rims, f }
  made.set(fine, all)
  return all
}

interface Eye { name: string; z: number; y: number; r: number }
const EYES: Eye[] = [{ name: 'eye', z: 0.578, y: 0.69, r: 0.098 }, { name: 'day', z: 0.628, y: 0.528, r: 0.052 }]
/** where a line along x, y or z from outside meets the body */
const meet = (f: Field, at: (t: number) => Vec3, from: number, to: number) => { const n = 90; let a = from; for (let i = 1; i <= n; i++) { const t = from + ((to - from) * i) / n; if (f(...at(t)) < 0) { let b = t; for (let k = 0; k < 24; k++) { const c = (a + b) / 2; if (f(...at(c)) < 0) b = c; else a = c } return b } a = t } return to }
const fore = (f: Field, y: number, z: number): Vec3 => [meet(f, t => [t, y, z], -0.1, 2), y, z], aft = (f: Field, y: number, z: number): Vec3 => [meet(f, t => [t, y, z], 3.7, 2), y, z], beside = (f: Field, x: number, y: number): Vec3 => [x, y, meet(f, t => [x, y, t], 1, 0)], atop = (f: Field, x: number, z: number): Vec3 => [x, meet(f, t => [x, t, z], 1.6, 0.5), z]
function eye(f: Field, e: Eye) {
  const c = fore(f, e.y, e.z), n = slope(f, ...c, 0.03), a: Vec3 = [n[0] - 0.55, n[1] * 0.9, n[2] * 0.9], l = Math.hypot(...a), d = a.map(v => v / l) as Vec3
  return { c, d, off: (q: Point) => { const x = q[0] - c[0], y = q[1] - c[1], z = q[2] - c[2], t = x * d[0] + y * d[1] + z * d[2]; return Math.hypot(x - t * d[0], y - t * d[1], z - t * d[2]) - e.r } }
}

// ---------------------------------------------------------------------------------------------------------------
// Wheels, lamps, seats and all that is fixed to the body

/** Outside towards +z. */
function wheel(g: Geo) {
  const tyre = paint(MAT.RUBBER, 0x5c5c5e), bright = paint(MAT.METAL, 0xf4f5f6), deep = paint(MAT.METAL, 0x1e1f22), w = 0.095
  const tread: P2[] = [[0.27, -w + 0.008], [0.285, -w + 0.016], [R, -w + 0.032]]
  for (const z of [-0.036, 0, 0.036]) tread.push([R, z - 0.0055], [R - 0.007, z - 0.0045], [R - 0.007, z + 0.0045], [R, z + 0.0055])
  turned(g, tyre, 0, 0, [[0.208, -w + 0.02], [0.225, -w + 0.002], [0.25, -w - 0.002], ...tread, [R, w - 0.032], [0.285, w - 0.016], [0.272, w - 0.006], [0.252, w + 0.001], [0.236, w - 0.0005], [0.233, w + 0.0015], [0.224, w], [0.212, w - 0.008]], 48)
  for (let i = 0; i < 64; i++) for (const s of [-1, 1]) { const a = (i / 64) * 6.2832 + (s > 0 ? 0.05 : 0); g.at(Math.cos(a) * (R - 0.003), Math.sin(a) * (R - 0.003), s * 0.0525, 0, () => g.box(C.gap, -0.004, -0.0018, -0.0108, 0.0035, 0.0018, 0.0108, F.PX), 1, a) }
  turned(g, bright, 0, 0, [[0.198, w - 0.03], [0.206, w - 0.012], [0.2125, w - 0.004], [0.214, w - 0.01]], 48); turned(g, deep, 0, 0, [[0.19, -w + 0.02], [0.186, 0], [0.198, w - 0.03]], 40)
  // disc brake behind the spokes
  turned(g, paint(MAT.METAL, 0x8c8c8c), 0, 0, [[0.06, -0.012], [0.06, -0.002], [0.128, -0.002], [0.128, -0.012]], 36); turned(g, deep, 0, 0, [[0, -0.03], [0.07, -0.03], [0.07, 0.01], [0, 0.012]], 24); g.at(0, 0, 0, 0, () => g.soft(deep, 0.075, -0.05, -0.05, 0.142, 0.05, 0.02, 0.012), 1, 2.4); turned(g, C.gap, 0, 0, [[0.187, -0.05], [0, -0.05]], 30)
  // many thin spokes: their faces turned bright, the flanks dark
  const N = 26, z0 = 0.066, z1 = w - 0.014
  for (let i = 0; i < N; i++) { const a = (i / N) * 6.28318531, c = Math.cos(a), s = Math.sin(a), q = (r: number, u: number, z: number): Vec3 => [c * r - s * u, s * r + c * u, z]
    const rows: [number, number, number][] = [[0.05, 0.0035, z0 - 0.004], [0.085, 0.0042, z0 + 0.004], [0.13, 0.0052, z0 + 0.008], [0.17, 0.0062, z1 - 0.003], [0.2, 0.0085, z1]]
    for (let k = 0; k + 1 < rows.length; k++) { const [r, u, z] = rows[k], [R2, v, y] = rows[k + 1]; g.poly(bright, [q(r, -u, z), q(R2, -v, y), q(R2, v, y), q(r, u, z)]); for (const e of [-1, 1]) { const m: Vec3[] = [q(r, e * u, z), q(r, e * (u + 0.002), z - 0.026), q(R2, e * (v + 0.002), y - 0.026), q(R2, e * v, y)]; g.poly(deep, e > 0 ? m : m.reverse(), 0.8) } } }
  turned(g, deep, 0, 0, [[0.072, 0.03], [0.07, z0 + 0.002], [0.05, z0 + 0.006]], 36); for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.4; g.tube(C.satin, [Math.cos(a) * 0.059, Math.sin(a) * 0.059, z0 - 0.004], [Math.cos(a) * 0.059, Math.sin(a) * 0.059, z0 + 0.009], 0.007, 0.006, 6) }
  turned(g, bright, 0, 0, [[0.05, z0], [0.0495, z0 + 0.012], [0.044, z0 + 0.0155]], 36); turned(g, C.dark, 0, 0, [[0.044, z0 + 0.0152], [0.03, z0 + 0.018], [0, z0 + 0.019]], 30); write(g, bright, '500', 0, -0.0095, z0 + 0.0196, 0.019, 0.0034)
}

/** Round and a little squared: a cap, a headrest. Half of it, if `from` is 0. */
function egg(g: Geo, p: Paint, at: Vec3, r: Vec3, n = 2.4, from = -1) {
  const U = 24, V = 14, base = g.nv, e = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / n)
  for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) { const a = mix(from * 1.5708, 1.5708, j / V), b = (i / U) * 6.28318531, d: Vec3 = [e(Math.sin(a)), e(Math.cos(a)) * e(Math.cos(b)), e(Math.cos(a)) * e(Math.sin(b))], m = d.map((v, k) => (Math.sign(v) * Math.abs(v) ** (n - 1)) / r[k]), l = Math.hypot(...m) || 1; g.v(p, at[0] + d[0] * r[0], at[1] + d[1] * r[1], at[2] + d[2] * r[2], m[0] / l, m[1] / l, m[2] / l) }
  for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const a = base + j * (U + 1) + i; g.tri(a, a + 1, a + U + 2); g.tri(a, a + U + 2, a + U + 1) }
}

/** Drawn as it stands; `g.fine` decides how round small things get. */
function draw(g: Geo) {
  const { parts, rims, f } = shell(g.fine), X = (x: number) => L / 2 - x, sides = [1, -1] as const, fl = g.fine
  const to = (s: number, d = 0) => (q: Point): Vec3 => [X(q[0] + q[3] * d), q[1] + q[4] * d, s * (q[2] + q[5] * d)], flip = (s: number) => (q: Point): Point => [X(q[0]), q[1], s * q[2], -q[3], q[4], s * q[5]]
  g.rnd = 30
  for (const s of sides) for (const part of parts) {
    lay(g, part.p, part.tris, flip(s), part.ao, part.back)
  }
  /** Runs `make` at a place on the surface, x pointing away from it. */
  const on = (p: Vec3, s: number, make: () => void, lift = 0, d: Vec3 = slope(f, ...p, 0.02)) => { const n: Vec3 = [-d[0], d[1], s * d[2]]; g.at(X(p[0]) + n[0] * lift, p[1] + n[1] * lift, s * p[2] + n[2] * lift, Math.atan2(-n[2], n[0]), make, 1, Math.asin(Math.max(-1, Math.min(1, n[1])))) }
  const facing = (make: () => void) => g.at(0, 0, 0, Math.PI / 2, make)
  /** a bar that lies on the surface */
  const lie = (p: Paint, ps: Vec3[], s: number, r: number | ((t: number) => number), lift = 0, flat = 1, n = 6) => sweep(g, p, ps.map((q): Vec3 => { const d = slope(f, ...q); return [X(q[0] + d[0] * lift), q[1] + d[1] * lift, s * (q[2] + d[2] * lift)] }), r, { sides: n, flat })
  const around = (p: Paint, name: string, s: number, r: number, lift = 0, only: (q: Point) => boolean = () => true) => { for (const [a, b] of rims[name]) if (only(a) && only(b) && Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 1.5e-3) g.tube(p, to(s, lift)(a), to(s, lift)(b), r, r, 6, false) }

  for (const s of sides) {
    // arches: the sheet turned in, then the dark house of the wheel
    for (const k of [0, 1]) { const r = rims['arch' + k].filter(([q]) => q[1] > 0.226 && q[2] > 0.4), deep = (d: number) => (q: Point): Vec3 => [X(q[0]), q[1], s * (q[2] - d)]; wall(g, C.red, r, to(s), deep(0.016), 0.7); wall(g, C.gap, r, deep(0.016), q => [X(q[0]), q[1], s * Math.min(q[2], 0.4)], 0.4)
      const a = AXLES[k]; const w = ARCH + 0.02, low = Math.asin((0.21 - R) / w); g.poly(C.gap, Array.from({ length: 25 }, (_, i): Vec3 => { const u = mix(low, Math.PI - low, i / 24); return [X(a) + Math.cos(u) * w, R + Math.sin(u) * w, s * 0.4] }), 0.5) }
    for (const name of ['window', 'front', 'back']) wall(g, C.gloss, rims[name], to(s), to(s, -0.006))
    wall(g, C.gap, rims.mouth, to(s), to(s, -0.032)); wall(g, C.gap, rims.slot, to(s), to(s, -0.013)); wall(g, C.chrome, rims.blade, to(s), to(s, 0.007), 1); wall(g, C.chrome, rims.tag, to(s), to(s, 0.005), 1); wall(g, C.gap, rims.strip, to(s), to(s, -0.004))
    around(C.chrome, 'mouth', s, 0.005, 0.001, q => q[1] < 0.385); around(C.gloss, 'tail', s, 0.0036); around(C.gloss, 'heart', s, 0.0022, 0.001);
    lie(C.chrome, curve([[0, 0.565], [0.2, 0.569], [0.34, 0.579], [0.43, 0.594]] as P2[]).map(([z, y]) => fore(f, y, z)), s, t => 0.0072 * (1 - 0.6 * t), 0.002)
    lie(C.chrome, curve([[1.24, 0.966], [1.5, 0.958], [2, 0.961], [2.6, 0.969], [2.93, 0.979]] as P2[]).map(([x, y]) => beside(f, x, y)), s, 0.0042, 0.001)
    lie(C.gloss, Array.from({ length: 40 }, (_, i) => atop(f, mix(1.79, 3.05, i / 39), mix(0.515, 0.49, i / 39))), s, 0.0045, 0) // seam of the roof
    // joints of door, bonnet, hatch and bumpers; the cap of the tank on the right
    const joint = (ps: P2[], on: (a: number, b: number) => Vec3, closed = false) => { const c = curve(ps, closed, closed ? 4 : 14); lie(C.gap, (closed ? [...c, c[0]] : c).map(([a, b]) => on(a, b)), s, 0.0036, -0.0008, 1, 6) }, flank = (x: number, y: number) => beside(f, x, y)
    joint(DOOR, flank); joint(BONNET, flank); joint([[3.43, 0.665], [3.38, 0.663], [3.31, 0.645], [3.245, 0.6], [3.235, 0.575]], flank); joint([[0.245, 0.632], [0.33, 0.6], [0.4, 0.562], [0.418, 0.548]], flank); joint([[0, 0.776], [0.2, 0.772], [0.36, 0.759], [0.487, 0.742]], (z, y) => fore(f, y, z)); joint(HATCH.slice(0, -1), (z, y) => aft(f, y, z))
    if (s > 0) joint(Array.from({ length: 12 }, (_, i): P2 => [2.82 + Math.cos(i * 0.5236) * 0.072, 0.835 + Math.sin(i * 0.5236) * 0.072]), flank, true)
    for (const y of [0.44, 0.376]) lie(C.chrome, Array.from({ length: 16 }, (_, i) => aft(f, y, (i / 15) * (y > 0.4 ? 0.512 : 0.7))), s, 0.0062, 0.001, 0.9, 8)
    // moulding on the door
    { const ps = Array.from({ length: 22 }, (_, i): Vec3 => { const q = beside(f, mix(1.36, 2.3, i / 21), 0.5); return [X(q[0]), q[1], s * (q[2] - 0.001)] }); sweep(g, C.red, ps, t => 0.0185 * Math.min(1, 0.45 + 14 * Math.min(t, 1 - t)), { sides: 14, flat: 0.75, up: [0, 0, s] }); lie(C.deep, Array.from({ length: 22 }, (_, i) => beside(f, mix(1.37, 2.29, i / 21), 0.4805)), s, 0.0026, 0.0004) }
    // whiskers at the badge
    lie(C.chrome, curve([[0.05, 0.659], [0.16, 0.657], [0.28, 0.65], [0.345, 0.643]] as P2[]).map(([z, y]) => fore(f, y, z)), s, t => 0.0125 * (1 - 0.68 * t * t), 0.003, 0.8, 8)
    // lamps: ring, mirror, lens
    for (const e of EYES) {
      const d = eye(f, e), big = e.r > 0.07
      around(C.chrome, e.name, s, big ? 0.0055 : 0.0065, 0.0015)
      on(d.c, s, () => g.at(0, 0, 0, Math.PI / 2, () => {
        const back = big ? -0.085 : -0.045, r = e.r
        turned(g, C.bowl, 0, 0, [[0.02, back], [r * 0.5, back + 0.006], [r * 0.8, back + 0.03], [r * 1.02, 0.012]], 40)
        if (big) { turned(g, C.dark, 0, 0, [[0.05, back + 0.006], [0.05, -0.026], [0.043, -0.02], [0.037, -0.026]], 32); turned(g, paint(MAT.GLAZE, 0xa8a292), 0, 0, [[0.038, -0.028], [0.03, -0.014], [0.017, -0.006], [0, -0.003]], 28); for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.2832; g.tube(C.satin, [Math.cos(a) * 0.056, Math.sin(a) * 0.056, back + 0.014], [Math.cos(a) * 0.088, Math.sin(a) * 0.088, -0.012], 0.0011, 0.0013, 4, false) } }
        else { turned(g, C.glow, 0, 0, [[r * 0.72, -0.016], [r * 0.95, -0.002], [r * 0.72, -0.012]], 32); turned(g, C.clear, 0, 0, [[r * 0.42, back + 0.008], [r * 0.3, -0.018], [0, -0.012]], 20) }
      }), 0, d.d)
    }
    // fog lamp in the end of the mouth, row upon row of small chrome dashes between them
    { const p = fore(f, 0.35, 0.445); on(p, s, () => facing(() => { turned(g, C.chrome, 0, 0, [[0.027, -0.02], [0.038, 0.004], [0.034, 0.01], [0.027, 0.003]], 26); turned(g, C.clear, 0, 0, [[0.028, -0.004], [0.014, -0.012], [0, -0.008]], 22) }), 0) }
    const mouth = outline(curve(GRILLE, true, 6)); for (let j = 0; j < 6; j++) for (let i = 0; i < 13; i++) { const z = (i + (j % 2) * 0.5) * 0.036, y = 0.293 + j * 0.0225; if ((s < 0 && z < 0.001) || mouth(z, y) > -0.012 || Math.hypot(z - 0.445, y - 0.35) < 0.046) continue; on(fore(f, y, z), s, () => g.box(C.satin, 0, -0.0022, -0.0075, 0.004, 0.0022, 0.0075, F.ALL & ~F.NX), -0.027) }
    for (let j = 0; j < 7; j++) lie(C.dark, Array.from({ length: 12 }, (_, i) => fore(f, 0.282 + j * 0.0225, (i / 11) * (j === 0 ? 0.3 : j === 6 ? 0.42 : 0.47))), s, 0.0016, -0.026, 1, 4)
    // indicator at the wing, handle, name on the badge of the door
    on(beside(f, 1.09, 0.79), s, () => { egg(g, C.chrome, [0, 0, 0], [0.003, 0.013, 0.015], 2); egg(g, C.amber, [0, 0, 0], [0.006, 0.009, 0.011], 2) })
    lie(C.chrome, curve([[2.15, 0.834], [2.17, 0.837], [2.235, 0.838], [2.3, 0.837], [2.32, 0.834]] as P2[], false, 5).map(([x, y]) => beside(f, x, y)), s, t => 0.0135 * Math.min(1, 0.55 + 4 * Math.min(t, 1 - t)), 0.0125, 0.8, 10)
    on(beside(f, 2.475, 0.5), s, () => facing(() => write(g, C.dark, '500', 0, -0.0125, 0.0006, 0.025, 0.0042, 1.5)), 0.005)
    // mirror on its foot
    { const q = beside(f, 1.385, 1.0), z = q[2] + 0.108, x = 1.375, y = 1.045; sweep(g, C.black, curve([[X(1.39), 0.985, s * (q[2] - 0.01)], [X(1.385), 0.992, s * (q[2] + 0.035)], [X(1.37), 1.015, s * (q[2] + 0.07)]] as Vec3[]), t => 0.026 - 0.006 * t, { sides: 12, flat: 0.62 })
      g.at(X(x), y, s * z, s * 0.14, () => { egg(g, C.red, [0, 0, 0], [0.098, 0.068, 0.098], 2.35, 0); egg(g, C.black, [0, 0, 0], [0.016, 0.0685, 0.0985], 2.35); g.at(-0.0165, 0, 0, 0, () => { const n = 26, e = (v: number) => Math.sign(v) * Math.abs(v) ** 0.85; g.poly(C.clear, Array.from({ length: n }, (_, i): Vec3 => { const a = (-i / n) * 6.28318531; return [0, e(Math.sin(a)) * 0.058, -e(Math.cos(a)) * 0.088] })) }) }) }
    // wheels
    for (const a of AXLES) g.at(X(a), R, s * (half - 0.112), 0, () => { const t = rim(fl); g.stamp(t, 0, 0, 0, s > 0 ? 0 : Math.PI) })
    // foil along the sill
    lie(C.red, Array.from({ length: 24 }, (_, i) => beside(f, mix(1.06, 2.64, i / 23), 0.244)), s, 0.011, -0.003, 0.7, 8)
  }

  // number plates, left blank, with the blue field at one end
  const board = (p: Vec3, d: Vec3, lift: number) => on(p, 1, () => { g.soft(C.black, -0.012, -0.062, -0.268, 0.004, 0.062, 0.268, 0.004); g.box(C.white, 0.004, -0.055, -0.26, 0.0065, 0.055, 0.26, F.ALL & ~F.NX); g.box(paint(MAT.METAL, 0x2450a8), 0.0064, -0.053, 0.222, 0.007, 0.053, 0.258, F.PX); for (const [a, b, c, e] of [[-0.258, -0.053, 0.258, -0.0505], [-0.258, 0.0505, 0.258, 0.053]]) g.box(C.dark, 0.0064, b, a, 0.007, e, c, F.PX) }, lift, d)
  board(fore(f, 0.492, 0), [-1, 0.03, 0], 0.016); board(aft(f, 0.72, 0), [0.97, 0.2, 0], 0.008)
  /** round badge with the name on it */
  const badge = (p: Vec3, r: number) => on(p, 1, () => facing(() => { turned(g, C.chrome, 0, 0, [[r, -0.01], [r, 0.004], [r * 0.95, 0.0085], [r * 0.84, 0.007], [r * 0.82, 0.004]], 36); turned(g, paint(MAT.GLAZE, 0x74101c), 0, 0, [[r * 0.84, 0.0045], [r * 0.4, 0.006], [0, 0.0065]], 32); write(g, C.chrome, 'FIAT', 0, -r * 0.33, 0.0076, r * 0.66, r * 0.105, 0.62) }))
  badge(fore(f, 0.66, 0), 0.05); badge(aft(f, 0.915, 0), 0.041)
  // bar of chrome over the plate behind
  sweep(g, C.chrome, curve([-0.27, -0.25, -0.13, 0, 0.13, 0.25, 0.27].map((z): Vec3 => { const q = aft(f, 0.805, Math.abs(z)); return [X(q[0] + (Math.abs(z) > 0.26 ? 0.002 : 0.016)), 0.805, z] })), t => 0.0155 * Math.min(1, 0.5 + 7 * Math.min(t, 1 - t)), { sides: 12, flat: 0.95 }); on(aft(f, 0.805, 0), 1, () => facing(() => write(g, C.dark, '500', 0, -0.008, 0.0325, 0.016, 0.0028, 1.5)), 0, [1, 0, 0])
  // tail of the roof over the rear window, a strip of light in its edge
  { const n = 25, P: Vec3[] = [], rows = 9; for (let i = 0; i < n; i++) { const z = mix(-0.5, 0.5, i / (n - 1)), e = Math.abs(z) / 0.5, k = 1 - 0.35 * e ** 6, x0 = 2.9, x1 = 3.2 - 0.075 * e * e - 0.05 * e ** 8, top = (x: number) => atop(f, Math.min(x, 3.02), Math.abs(z) * 0.985)[1] - Math.max(0, x - 3.02) * 0.2
      const line: [number, number][] = [[x0, top(x0) - 0.002], [mix(x0, x1, 0.4), top(mix(x0, x1, 0.4)) + 0.008 * k], [mix(x0, x1, 0.8), top(mix(x0, x1, 0.8)) + 0.012 * k], [x1 - 0.008, top(x1) + 0.011 * k], [x1, top(x1) + 0.004], [x1 - 0.002, top(x1) - 0.016], [x1 - 0.012, top(x1) - 0.021], [mix(x0, x1, 0.75), top(x1) - 0.022], [3.07, top(3.07) - 0.04]]
      for (const [x, y] of line) P.push([X(x), y, z]) }
    const grid: Vec3[] = []; for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) grid.push(P[i * rows + j]); g.sheet(rows, n, grid, () => C.red); for (const i of [0, n - 1]) { const q = P.slice(i * rows, i * rows + rows); g.poly(C.red, i ? q : q.reverse()) }
    const q = X(3.2) - 0.0004; g.box(C.lamp, q - 0.003, P[12 * rows + 5][1] + 0.003, -0.13, q, P[12 * rows + 4][1] - 0.003, 0.13) }
  // wipers in front, one behind, the black tray they stand in
  const blade = (ps: Vec3[], arm: Vec3[]) => { lie(C.black, ps, 1, 0.0045, 0.008, 1.6, 6); lie(C.dark, ps, 1, 0.0028, 0.014, 1, 6); sweep(g, C.black, arm.map((q): Vec3 => { const d = slope(f, ...q); return [X(q[0] + d[0] * 0.02), q[1] + d[1] * 0.02, q[2] + d[2] * 0.02] }), t => 0.0075 - 0.003 * t, { sides: 8, flat: 0.7 }) }
  const glide = (y: number, z: number): Vec3 => fore(f, y, z); for (const [a, b] of [[-0.57, -0.02], [-0.03, 0.47]]) { blade(Array.from({ length: 14 }, (_, i) => glide(1.03 + 0.012 * Math.sin((i / 13) * 3.14), mix(a, b, i / 13))), Array.from({ length: 8 }, (_, i) => glide(mix(1.0, 1.036, i / 7), mix(b + 0.12, (a + b) / 2, i / 7)))); const o = glide(1.004, b + 0.12); g.tube(C.black, [X(o[0]), o[1] - 0.01, o[2]], [X(o[0] - 0.012), o[1] + 0.024, o[2]], 0.014, 0.011, 12) }
  for (const s of sides) lie(C.black, Array.from({ length: 16 }, (_, i) => glide(1.0 + 0.016 * (i / 15) ** 2, (i / 15) * 0.6)), s, 0.011, 0.001, 0.6, 8)
  sweep(g, C.black, Array.from({ length: 8 }, (_, i): Vec3 => { const q = aft(f, 1.052 + 0.01 * (i / 7), mix(0, 0.33, i / 7)); return [X(q[0] + 0.014), q[1], q[2]] }), t => 0.008 - 0.004 * t, { sides: 8 }); g.tube(C.black, [X(aft(f, 1.045, 0)[0] - 0.01), 1.045, 0], [X(aft(f, 1.045, 0)[0] + 0.02), 1.05, 0], 0.018, 0.015, 14)
  // aerial, exhaust on the left, tow eye covers
  { const q = atop(f, 2.86, 0); g.at(X(2.86), q[1], 0, 0, () => egg(g, C.black, [0, 0, 0], [0.032, 0.02, 0.018], 2)); sweep(g, C.black, [[X(2.87), q[1] + 0.012, 0], [X(3.0), q[1] + 0.13, 0], [X(3.14), q[1] + 0.262, 0]], t => 0.0042 - 0.0018 * t, { sides: 7 }); egg(g, C.black, [X(3.14), q[1] + 0.262, 0], [0.005, 0.005, 0.005], 2) }
  { const z = -0.46, y = 0.235; for (const d of [-0.017, 0.017]) { turnedX(g, C.chrome, X(3.3), y, z + d, [[0.0265, 0], [0.0265, -0.235], [0.029, -0.24], [0.026, -0.243], [0.024, -0.235], [0.023, -0.13]]); g.tube(C.gap, [X(3.4), y, z + d], [X(3.41), y, z + d], 0.024, 0.024, 16) } sweep(g, C.satin, [[X(3.05), 0.24, z], [X(3.3), 0.24, z]], 0.06, { sides: 16, flat: 0.7 }) }

  // inside: two seats with round headrests, a bench, the board in the colour of the car, a wheel on the left
  const x = (q: number) => X(q)
  g.box(C.black, x(3.05), 0.24, -half + 0.16, x(1.05), 0.33, half - 0.16, F.ALL, 0.5)
  for (const z of [-0.35, 0.35]) {
    g.soft(C.black, x(2.3), 0.33, z - 0.17, x(1.86), 0.42, z + 0.17, 0.02); g.soft(C.seat, x(2.32), 0.4, z - 0.24, x(1.8), 0.57, z + 0.24, 0.06); for (const s of sides) g.soft(C.ivory, x(2.3), 0.46, z + s * 0.2 - 0.05, x(1.83), 0.6, z + s * 0.2 + 0.05, 0.03)
    g.at(x(2.27), 0.52, z, 0, () => { g.soft(C.seat, -0.09, 0, -0.22, 0.05, 0.54, 0.22, 0.05); for (const s of sides) g.soft(C.ivory, -0.06, 0.06, s * 0.19 - 0.05, 0.085, 0.46, s * 0.19 + 0.05, 0.035); for (const s of [-0.045, 0.045]) g.tube(C.chrome, [-0.02, 0.52, s], [-0.02, 0.62, s], 0.0055, 0.0055, 8); egg(g, C.ivory, [-0.02, 0.675, 0], [0.05, 0.088, 0.115], 2.3); egg(g, C.seat, [-0.046, 0.675, 0], [0.034, 0.072, 0.096], 2.3) }, 1, 0.2)
  }
  g.soft(C.seat, x(3.0), 0.42, -0.53, x(2.58), 0.58, 0.53, 0.05); g.at(x(2.98), 0.56, 0, 0, () => { g.soft(C.seat, -0.07, 0, -0.55, 0.05, 0.46, 0.55, 0.045); for (const z of [-0.27, 0.27]) { egg(g, C.ivory, [-0.01, 0.53, z], [0.045, 0.072, 0.105], 2.3); for (const s of [-0.04, 0.04]) g.tube(C.chrome, [-0.01, 0.44, z + s], [-0.01, 0.5, z + s], 0.005, 0.005, 6) } }, 1, 0.22)
  g.soft(C.black, x(1.5), 0.76, -0.64, x(1.16), 0.95, 0.64, 0.05); g.soft(C.red, x(1.518), 0.77, -0.6, x(1.46), 0.9, 0.6, 0.02); g.soft(C.black, x(1.52), 0.4, -0.12, x(1.2), 0.78, 0.12, 0.03); g.at(x(1.5), 0.94, -0.35, 0, () => { egg(g, C.black, [0, 0, 0], [0.09, 0.06, 0.14], 2.4) })
  g.soft(C.dark, x(1.525), 0.79, -0.09, x(1.5), 0.89, 0.09, 0.006); for (const z of [-0.06, 0, 0.06]) turnedX(g, C.chrome, x(1.54), 0.68, z, [[0.018, -0.014], [0.018, 0.02]])
  g.tube(C.chrome, [x(1.62), 0.6, 0.03], [x(1.58), 0.74, 0.03], 0.006, 0.006, 8); egg(g, C.black, [x(1.58), 0.75, 0.03], [0.025, 0.025, 0.025], 2)
  g.at(x(1.66), 0.9, -0.35, Math.PI / 2, () => { sweep(g, C.ivory, hoop(0, 0, 0, 0.18, 36), 0.0145, { sides: 10, closed: true }); for (const a of [0, 3.14159, -1.5708]) sweep(g, C.satin, [[Math.cos(a) * 0.04, Math.sin(a) * 0.04 - 0.005, -0.03], [Math.cos(a) * 0.175, Math.sin(a) * 0.175, 0]], 0.014, { sides: 8, flat: 0.4, up: [0, 0, 1] }); turned(g, C.ivory, 0, 0, [[0.062, -0.045], [0.06, -0.018], [0.045, -0.008], [0, -0.006]], 24); g.tube(C.black, [0, 0, -0.18], [0, 0, -0.04], 0.03, 0.03, 12) }, 1, 0, 0.42)
  { const q = atop(f, 1.66, 0)[1] - 0.085; g.soft(C.black, x(1.685), q - 0.03, -0.115, x(1.665), q + 0.03, 0.115, 0.01); g.tube(C.black, [x(1.67), q, 0], [x(1.62), q + 0.06, 0], 0.008, 0.008, 8) }
}
const turnedX = (g: Geo, p: Paint, x: number, y: number, z: number, prof: P2[]) => g.at(x, y, z, Math.PI / 2, () => turned(g, p, 0, 0, prof, 20))

const rims = new Map<boolean, Geo>(), cars = new Map<boolean, Geo>()
const once = (m: Map<boolean, Geo>, fine: boolean, make: (g: Geo) => void) => { let t = m.get(fine); if (!t) { t = new Geo(8192); t.fine = fine; t.rnd = 0; make(t); m.set(fine, t) } return t }
const rim = (fine: boolean) => once(rims, fine, wheel)
export const fiat = (fine: boolean) => once(cars, fine, draw)

/** The car standing with its middle at (x, z), its nose away from the street. */
export function parked(p: Plot, x: number, y: number, z: number) {
  const g = p.g
  g.rnd = 30; g.stamp(fiat(g.fine), x, y, z, Math.PI / 2)
  const hull = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, nx: number, nz: number, fill: number) => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) p.body(x + mix(x0, x1, i / nx), x + mix(x0, x1, (i + 1) / nx), y + y0, y + y1, z + mix(z0, z1, j / nz), z + mix(z0, z1, (j + 1) / nz), 'bodywork', fill) }
  hull(-half + 0.04, half - 0.04, CLEAR, 0.9, -L / 2 + 0.08, L / 2 - 0.06, 2, 5, 0.9); hull(-0.6, 0.6, 0.9, 1.46, -0.6, 1.36, 2, 2, 0.35)
  for (const a of AXLES) for (const s of [-1, 1]) p.body(x + s * 0.68 - 0.09, x + s * 0.68 + 0.09, y, y + CLEAR, z - L / 2 + a - 0.16, z - L / 2 + a + 0.16, 'bodywork', 1)
}
