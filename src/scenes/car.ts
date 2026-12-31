import type { Mason } from '../build/mason'
import { X, Y, Z } from '../build/mason'
import { stuffId } from '../build/stuff'
import { MAT, type Engine, type Vec3 } from '../contracts'
import { add, clamp, cross, mad, mul, norm, rng, sub } from '../math'
import type { Surface } from '../mesh'
import type { Mover } from '../physics/solver'
import { SHAPES, car, wheel } from '../props/cars'
import { Geo } from '../props/geo'
import type { Model } from './scene'

// A car without a driver. It starts on the meadow across the street, races over a deck of planks and off its end, flies
// over the yard and into the kitchen. Up to the jump it is led along its path as one piece with four wheels; in the air
// it is let go and becomes some fifty pieces of bodywork that bend and tear.

/** where it hits the house, m/s, seconds */
const LANE = 2.3, SPEED = 58, START = 0.55
const FROM = 37, DECK = 25, RISE = 18, LIP = 9.5, FREE = 7.4 // along z
const MEADOW = 1.3, TOP = 1.36, SLOPE = 0.17, BEND = 5
const STEP = 1 / 30
const G = 9.81

/** Height of what the wheels run on; beyond the end of the ramp as if it went on. */
function track(z: number) {
  const u = Math.max(0, RISE - z)
  return MEADOW + (TOP - MEADOW) * clamp((DECK + 0.6 - z) / 0.6, 0, 1) + (u < BEND ? (SLOPE * u * u) / (2 * BEND) : SLOPE * (u - BEND / 2))
}

const shape = SHAPES.hatch, HALF = shape.W / 2, NOSE = shape.L / 2, R = shape.r
/** from the middle of the car to its axles, forwards; the height of the point it is led by */
const AXLES = shape.wheels.map(w => NOSE - w), MIDDLE = 0.6
const SPEEDUP = SPEED ** 2 / (2 * (FROM - LIP)), LEAP = START + SPEED / SPEEDUP

/** The middle of the car at a moment, and how far its nose is raised. */
function way(t: number): { p: Vec3; pitch: number; z: number } {
  const z = t < START ? FROM : t < LEAP ? FROM - (SPEEDUP * (t - START) ** 2) / 2 : LIP - SPEED * (t - LEAP), on = Math.max(z, LIP)
  const [f, r] = AXLES.map(a => track(on - a)), pitch = Math.atan2(f - r, AXLES[0] - AXLES[1])
  const air = Math.max(0, t - LEAP), y = r + ((f - r) * -AXLES[1]) / (AXLES[0] - AXLES[1]) + SPEED * SLOPE * air - (G * air * air) / 2
  return { p: [LANE, y + Math.cos(pitch) * MIDDLE, z + Math.sin(pitch) * MIDDLE], pitch, z }
}
const turned = (pitch: number, v: Vec3): Vec3 => [v[0], v[1] * Math.cos(pitch) - v[2] * Math.sin(pitch), v[1] * Math.sin(pitch) + v[2] * Math.cos(pitch)]

// What is led shows where it was at the beginning of a frame. The pieces are let go in the middle of one, five of its
// eight steps before its end.
const LAST = Math.ceil((LEAP + (LIP - FREE) / SPEED) / STEP), LATE = (5 / 8) * STEP
const moment = (t: number) => (t > (LAST - 0.5) * STEP ? LAST * STEP - LATE : t)

/** The car comes last of all pieces: the body, its wheels, then their fragments. */
export function stunt(b: Mason): Pick<Model, 'marks' | 'aside'> {
  const aside = b.pieces.length
  ramp(b)
  const at = way(0).p, group = b.next()
  const led = (com: Vec3) => b.pieces.push({ verts: [], faces: [], stuff: stuffId('bodywork'), group: -2, com, radius: 0.01, mass: 0, volume: 0, inertia: [0, 0, 0, 0, 0, 0], fixed: true }) - 1
  const body = led(at)
  /** from the car's own frame, nose towards -z and standing on 0, to where it waits */
  const put = (p: Vec3): Vec3 => add(at, [p[0], p[1] - MIDDLE, p[2]])
  const end = way(LAST * STEP - LATE)
  const free = LAST * STEP + (2 / 8) * STEP
  // the frame of the car at that moment
  const fall = SPEED * SLOPE - G * (LAST * STEP - LATE - LEAP), speed = turned(-end.pitch, [0, fall, -SPEED])
  const loose = (id: number, whole: number, kg = 1) => {
    const p = b.pieces[id]
    Object.assign(p, { from: whole, held: true, blast: [...speed, free], mass: p.mass * kg, inertia: p.inertia.map(x => x * kg) })
    return id
  }

  // the body, cut along these planes; the wheels fit into the gaps between them
  const zs = [-NOSE, ...AXLES.flatMap(a => [-a - R, -a + R]), -0.5, 0.2, NOSE].sort((p, q) => p - q), xs = [-HALF, -0.65, 0, 0.65, HALF], ys = [shape.clear, 2 * R, 0.93, 1.6]
  const profile = (z: number) => {
    const s = shape.s, x = clamp(z + NOSE, 0, shape.L), i = Math.min(s.length - 2, Math.max(0, s.findLastIndex(q => q[0] <= x))), t = (x - s[i][0]) / (s[i + 1][0] - s[i][0])
    return { top: s[i][1] + (s[i + 1][1] - s[i][1]) * t, roof: s[i][3] + (s[i + 1][3] - s[i][3]) * t + 0.05 }
  }
  interface Cell { id: number; lo: Vec3; hi: Vec3 }
  const cells: Cell[] = []
  for (let k = 0; k + 1 < zs.length; k++) for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
    const outer = i === 0 || i === 3, z0 = zs[k], z1 = zs[k + 1]
    if (j === 0 && outer && AXLES.some(a => Math.abs(-a - (z0 + z1) / 2) < 0.05)) continue // a wheel
    if (j === 2 && outer) continue
    // bonnet, boot and roof are where the drawing has them
    const wide = (z: number, x: number) => (j < 2 ? x : Math.sign(x) * (x ? profile(z).roof : 0)), high = (z: number) => Math.min(ys[j + 1], profile(z).top)
    if (Math.max(high(z0), high(z1)) < ys[j] + 0.12) continue
    const low = (z: number) => Math.max(ys[j] + 0.02, high(z)), foot = (x: number) => (j < 2 ? x : Math.sign(x) * 0.65)
    const v: Vec3[] = [[foot(xs[i]), ys[j], z0], [foot(xs[i + 1]), ys[j], z0], [wide(z0, xs[i + 1]), low(z0), z0], [wide(z0, xs[i]), low(z0), z0], [foot(xs[i]), ys[j], z1], [foot(xs[i + 1]), ys[j], z1], [wide(z1, xs[i + 1]), low(z1), z1], [wide(z1, xs[i]), low(z1), z1]]
    const id = b.convex(v.map(put), [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]], stuffId('bodywork'), group)
    // most of the weight is in front and at the bottom
    loose(id, body, j === 2 ? 0.45 : j === 0 && !outer && z1 < -0.5 ? 2.6 : 1)
    const far = 9
    cells.push({ id, lo: [i === 0 || j === 2 && i === 1 ? -far : xs[i], j ? ys[j] : -far, k ? z0 : -far], hi: [i === 3 || j === 2 && i === 2 ? far : xs[i + 1], j === 2 ? far : ys[j + 1], k + 2 < zs.length ? z1 : far] })
  }

  const shell = polygons(g => car(g, () => 0.41, 'hatch', BLUE, 0, false)).flatMap(striped)
  for (const p of shell) draw(b, body, p, [0, MIDDLE, 0])
  const place = (p: Poly) => {
    let left = 1
    for (const c of cells) {
      let v: Corner[] = p.v
      for (let k = 0; k < 3 && v.length; k++) { v = side(v, k, c.lo[k], 1); v = side(v, k, c.hi[k], -1) }
      if (v.length < 3) continue
      left = 0
      const own = sub(b.pieces[c.id].com, put([0, 0, 0]))
      draw(b, c.id, { ...p, v }, own)
      // sheet metal has another side, seen once it is torn open
      if (p.s.mat !== MAT.GLASS) draw(b, c.id, { s: INSIDE, v: v.map(q => ({ p: q.p, n: mul(q.n, -1) })).reverse() }, own)
    }
    return left
  }
  const strays = shell.filter(place)
  // edges of the wheel houses reach below the pieces they belong to
  for (const p of strays) {
    const c = mul(p.v.reduce((s, q) => add(s, q.p), [0, 0, 0] as Vec3), 1 / p.v.length)
    const near = cells.reduce((a, q) => { const far = (e: Cell) => Math.hypot(...sub(b.pieces[e.id].com, put(c))); return far(q) < far(a) ? q : a })
    draw(b, near.id, p, sub(b.pieces[near.id].com, put([0, 0, 0])))
  }

  const wheels: number[] = [], marks: Record<string, number> = { car: body }
  for (const a of AXLES) for (const s of [-1, 1]) {
    const c: Vec3 = [s * (0.65 + HALF) / 2, R, -a], w = (HALF - 0.65) / 2, far = R / Math.cos(Math.PI / 8)
    const ring = (x: number) => Array.from({ length: 8 }, (_, i): Vec3 => { const q = ((i + 0.5) * Math.PI) / 4; return put([c[0] + x, R + Math.sin(q) * far, c[2] + Math.cos(q) * far]) })
    const faces = [[7, 6, 5, 4, 3, 2, 1, 0], [8, 9, 10, 11, 12, 13, 14, 15], ...Array.from({ length: 8 }, (_, i) => [i, (i + 1) % 8, 8 + ((i + 1) % 8), 8 + i])]
    const whole = led(put(c)), id = b.convex([...ring(-w), ...ring(w)], outwards([...ring(-w), ...ring(w)], faces), stuffId('bodywork'), group)
    loose(id, whole, 1.2)
    for (const p of polygons(g => wheel(g, a, R, s * (HALF - 0.03), s, R, 0.21, true, 0))) for (const body of [whole, id]) draw(b, body, p, c)
    marks[`wheel${wheels.push(whole)}`] = whole
  }
  return { marks, aside }
}

/** Leads the car and its wheels, which roll so that they stand as they were built when they are let go. */
export function drive(marks: Record<string, number>): Mover[] {
  const about = (a: number): [number, number, number, number] => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)]
  const last = way(moment(1e9)).z
  return [
    { body: marks.car, at: t => { const { p, pitch } = way(moment(t)); return { p, q: about(pitch) } } },
    ...AXLES.flatMap((a, k) => [-1, 1].map((s, i): Mover => ({
      body: marks[`wheel${k * 2 + i + 1}`],
      at: t => { const { p, pitch, z } = way(moment(t)); return { p: add(p, turned(pitch, [s * (0.65 + HALF) / 2, R - MIDDLE, -a])), q: about(pitch + (z - last) / R) } },
    }))),
  ]
}

/** Four cylinders, from idling through three gears to racing in the air. Ends where the wall is. */
export function motor(): Engine {
  const rate = 24000, end = LEAP + LIP / SPEED, samples = new Float32Array(Math.ceil(rate * (end + 0.05))), rnd = rng(11), GEARS = [0, 0.36, 0.68, 1.01]
  let turn = 0, revs = 900, low = 0, hiss = 0, was = 0
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate, part = clamp(((t - START) * SPEEDUP) / SPEED, 0, 1), k = part < GEARS[1] ? 0 : part < GEARS[2] ? 1 : 2
    // a blip of the throttle before the start, a longer pull in each gear, no load without the road
    const wants = t < START ? 950 + 3600 * Math.exp(-(((t - 0.3) / 0.1) ** 2)) : t < LEAP ? 3300 + (900 * k) + ((3700 - 900 * k) * (part - GEARS[k])) / (GEARS[k + 1] - GEARS[k]) : 7900
    revs += (wants - revs) / (rate * 0.018)
    turn += revs / 30 / rate // two of four cylinders fire with every turn of the crank
    const n = Math.floor(turn), u = turn - n, load = t < START ? 0.35 + (revs - 900) / 9000 : t < LEAP ? 1 : 0.75
    // each stroke is a thump that rings in the exhaust; no two cylinders are quite alike
    const uneven = [1, 0.84, 0.94, 0.78][n % 4], air = rnd() * 2 - 1
    const stroke = uneven * (Math.sin(Math.PI * 2 * u) * Math.exp(-2.2 * u) + 0.5 * Math.sin(Math.PI * 4 * u + 0.6) * Math.exp(-3 * u) + 0.22 * Math.sin(Math.PI * 10 * u) * Math.exp(-5 * u) + 0.4 * air * Math.exp(-7 * u))
    low += (Math.tanh((stroke + was * 0.35) * (1 + 1.8 * load)) - low) * (0.12 + 0.3 * load)
    was = low
    hiss += (air - hiss) * 0.25 // tyres and wind
    samples[i] = (low * (0.22 + 0.5 * load) + hiss * 0.3 * part ** 2) * Math.min(1, t / 0.05) * clamp((end + 0.03 - t) / 0.03, 0, 1) * 0.7
  }
  return { samples, rate, pos: [LANE, 2, FROM - 9] }
}

// ---------------------------------------------------------------------------------------------------------------
// Drawing

const BLUE = 0x1c4fa8, INSIDE: Surface = { mat: MAT.METAL, tint: [0.2, 0.2, 0.21], rand: 0.5 }
interface Corner { p: Vec3; n: Vec3 }
interface Poly { v: Corner[]; s: Surface; ao?: number }

/** What has been drawn with the nose towards +x, with the nose towards -z. */
function polygons(make: (g: Geo) => void): Poly[] {
  const g = new Geo(1 << 15)
  make(g)
  const { vertices, indices } = g.finish(), f = new Float32Array(vertices), u = new Uint32Array(vertices), i8 = new Int8Array(vertices), u8 = new Uint8Array(vertices), out: Poly[] = []
  for (let k = 0; k < indices.length; k += 3) {
    const at = [0, 1, 2].map(j => indices[k + j]), o = at[0] * 32
    out.push({
      v: at.map(i => ({ p: [f[i * 8 + 2], f[i * 8 + 1], -f[i * 8]], n: [i8[i * 32 + 18] / 127, i8[i * 32 + 17] / 127, -i8[i * 32 + 16] / 127] })),
      s: { mat: u8[o + 20], flags: u8[o + 21], rand: u8[o + 23] / 255, tint: [u8[o + 24] / 255, u8[o + 25] / 255, u8[o + 26] / 255] },
      ao: at.reduce((s, i) => s + ((u[i * 8 + 5] >>> 16) & 255), 0) / 765,
    })
  }
  return out
}
function draw(b: Mason, body: number, { v, s, ao }: Poly, from: Vec3) {
  const ids = v.map(q => b.mesh.vertex(sub(q.p, from), q.n, s, body, [q.p[0], q.p[2]], ao))
  for (let i = 1; i + 1 < ids.length; i++) b.mesh.triangle(ids[0], ids[i], ids[i + 1])
}
/** What of a polygon lies above (1) or below (-1) `d` along an axis. */
function side(v: Corner[], axis: number, d: number, way: number): Corner[] {
  const out: Corner[] = [], h = v.map(q => (q.p[axis] - d) * way)
  if (h.every(x => x >= 0)) return v
  v.forEach((a, i) => {
    const j = (i + 1) % v.length, e = v[j]
    if (h[i] >= 0) out.push(a)
    if (h[i] >= 0 !== h[j] >= 0) { const t = h[i] / (h[i] - h[j]); out.push({ p: mad(a.p, sub(e.p, a.p), t), n: norm(mad(a.n, sub(e.n, a.n), t)) }) }
  })
  return out.length > 2 ? out : []
}
/** Two white stripes from the bonnet over the roof to the back. */
function striped(p: Poly): Poly[] {
  const [red, , blue] = p.s.tint!
  if (p.s.mat !== MAT.METAL || blue < 0.6 || red > 0.2 || p.v.every(q => q.n[1] < 0.5)) return [p]
  const cuts = [-9, -0.36, -0.1, 0.1, 0.36, 9], out: Poly[] = []
  for (let k = 0; k < 5; k++) { const v = side(side(p.v, 0, cuts[k], 1), 0, cuts[k + 1], -1); if (v.length > 2) out.push({ ...p, v, s: k % 2 ? { ...p.s, tint: [0.93, 0.93, 0.91] } : p.s }) }
  return out
}
function outwards(verts: Vec3[], faces: number[][]) {
  const c = mul(verts.reduce(add, [0, 0, 0] as Vec3), 1 / verts.length)
  return faces.map(f => { const n = cross(sub(verts[f[1]], verts[f[0]]), sub(verts[f[2]], verts[f[0]])), o = sub(verts[f[0]], c); return n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0 ? [...f].reverse() : f })
}

/** Planks on scaffolding: level across the street, then up to the edge. */
function ramp(b: Mason) {
  const w = 1.45, t = 0.09, n = 19, pole: Surface = { mat: MAT.METAL, tint: [0.72, 0.73, 0.74], rand: 0.5 }, z = (k: number) => DECK - ((DECK - LIP) * k) / n
  const floor = (z: number) => (z > 24.5 ? MEADOW : z > 18.2 ? MEADOW * (() => { const u = (z - 18.2) / 6.3; return u * u * (3 - 2 * u) })() : 0)
  for (let k = 0; k < n; k++) {
    const a = z(k), e = z(k + 1), tone = b.span(0.82, 1), wood: Surface = { mat: MAT.WOOD, tint: [tone, 0.84 * tone, 0.62 * tone], rand: b.r() }, h = (q: number) => track(q)
    const id = b.prism([[a, h(a) - t], [e, h(e) - t], [e, h(e)], [a, h(a)]], [LANE, 0, 0], Z, Y, X, -w, w, 'wood', b.next(), () => wood, true), com = b.pieces[id].com
    const line = (p: Vec3, q: Vec3, r = 0.024) => b.mesh.tube(sub(p, com), sub(q, com), r, r, pole, 8, id)
    // a warning along both edges
    for (const s of [-1, 1]) {
      const edge = (d: number, q: number): Vec3 => sub([LANE + s * (w - d), h(q) + 0.004, q], com), c: Surface = { mat: MAT.PLASTER, tint: k % 2 ? [0.95, 0.95, 0.92] : [0.8, 0.12, 0.1], rand: 0.5 }
      const v = [edge(0.02, a), edge(0.02, e), edge(0.17, e), edge(0.17, a)]
      b.mesh.polygon(s > 0 ? v : v.reverse(), c, id)
    }
    if (k % 2 && k < n - 1) continue
    const under = h(e) - t - 0.03, foot = floor(e), x0 = LANE - w + 0.12, x1 = LANE + w - 0.12, next = k + 2 <= n ? z(Math.min(n, k + 3)) : e
    line([x0 - 0.2, under, e], [x1 + 0.2, under, e], 0.03)
    if (under - foot < 0.25) continue
    for (const x of [x0, x1]) line([x, foot, e], [x, under, e])
    line([x0, foot + 0.12, e], [x1, under - 0.05, e], 0.018)
    if (next < e && track(next) - t - 0.05 - floor(next) > 0.25) for (const x of [x0, x1]) { line([x, foot + 0.15, e], [x, track(next) - t - 0.05, next], 0.018); line([x, foot + 0.15, e], [x, floor(next) + 0.15, next], 0.018) }
  }
}
