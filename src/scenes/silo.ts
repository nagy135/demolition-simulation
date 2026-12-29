import { MAT, type Vec3 } from '../contracts'
import { Builder, type PanelOptions } from '../build/builder'
import { clamp } from '../math'
import type { Demolition } from './scene'
import { dress } from './silo-paint'

/** Slip-formed tower: R outside of the wall, T its thickness, which is more at the foot; floor and top of the cell, on
 *  which the head house stands. */
export const SILO = { R: 7.42, T: 0.34, foot: 0.8, floor: 8.6, top: 56 }

const START = 1.5
const MOUTH = 2.12 // half angle of the cut, radians from +x
const DOOR = 0.4 // angle from one opening to the next

/** Upper edge of the cut: highest in the middle of the falling side. */
const lip = (a: number) => 1 + 5.9 * clamp(1.08 - Math.abs(a) / MOUTH, 0, 1)
const when = (a: number) => START + (Math.abs(a) / MOUTH) * 0.4

const frac = (x: number) => x - Math.floor(x)
const dice = (c: Vec3, k: number) => frac(Math.sin(c[0] * 91.7 + c[1] * 47.3 + c[2] * 17.9 + k * 5.1) * 43758.5)
/** where a point is around the tower, 0 = +x, a quarter turn = +z */
const turnOf = (c: Vec3) => Math.atan2(c[2], c[0])

function build(quality = 1) {
  const b = new Builder(11)
  const { R, T, foot, floor, top } = SILO
  const g = 1 / quality
  const X: Vec3 = [1, 0, 0]
  const Y: Vec3 = [0, 1, 0]
  const Z: Vec3 = [0, 0, 1]
  const back: Vec3 = [0, 0, -1]
  const TAU = Math.PI * 2

  type Rest = Omit<PanelOptions, 'at' | 'u' | 'v' | 'size' | 'bend'>
  /** wall around the axis over the angle `arc`, which starts at `from`; r is its mid-plane and may change with height */
  const ring = (y0: number, h: number, r: number, t: number, from: number, o: Rest, rTop = r, waves = 0, arc = TAU) => {
    const U = arc * r
    return b.panel({
      at: [0, y0, 0], u: X, v: Y, size: [U, h, t], ...o,
      bend: (u, v, w) => {
        // uneven sizes: the net is squeezed here and stretched there
        const e = waves * Math.sin((Math.PI * v) / h) ** 0.5
        const a = from - (u + e * 0.5 * Math.sin((u / U) * TAU * 9 + v * 0.8) * 0.6) / r
        const y = y0 + v + e * 0.5 * Math.sin((u / U) * TAU * 5 - v * 1.1)
        const q = r + (rTop - r) * (v / h) + w
        return [Math.cos(a) * q, y, Math.sin(a) * q]
      },
    })
  }
  const disc = (y: number, t: number, r: number, o: Rest) =>
    b.panel({
      at: [0, y, 0], u: X, v: back, size: [2 * r, 2 * r, t], ...o,
      bend: (u, v, w) => {
        const p = u / r - 1
        const q = v / r - 1
        return [r * p * Math.sqrt(1 - (q * q) / 2), y + w, -r * q * Math.sqrt(1 - (p * p) / 2)]
      },
    })

  // footing, foot of the wall with the openings cut beforehand, shaft
  const rf = R - foot / 2
  ring(-0.5, 0.5, rf, foot + 0.5, Math.PI, { stuff: 'shell', grain: [1.2, 1], fixed: () => true })
  const wall = { stuff: 'shell' as const, rebar: true, detail: 0.28 }
  const h0 = 9.4
  const side = MOUTH + 0.12
  const holes: [number, number, number, number][] = []
  for (let i = -4; i <= 4; i++) {
    const u = (side - i * DOOR) * rf
    holes.push([u - 0.75, 0, u + 0.75, 2.1 + 2.6 * (1 - Math.abs(i) / 4.8)])
  }
  const shell = new Set<number>()
  const own = (ids: number[]) => ids.forEach(i => shell.add(i))
  own(ring(0, h0, rf, foot, side, {
    ...wall, grain: 0.46 * g, holes,
    body: c => {
      const a = turnOf(c)
      if (Math.abs(a) > MOUTH || c[1] < 0.35 || c[1] > lip(a)) return
      const s = 5 + 9 * dice(c, 1) ** 1.5
      const d = a + (dice(c, 2) - 0.5) * 0.9
      return { blast: [Math.cos(d) * s, (dice(c, 3) - 0.35) * 5, Math.sin(d) * s, when(a) + dice(c, 4) * 0.02] }
    },
  }, rf, 0, 2 * side))
  own(ring(0, h0, rf, foot, -side, { ...wall, stuff: 'concrete', grain: 1.05 * g }, rf, 0, TAU - 2 * side))
  own(ring(h0, top - 0.35 - h0, R - T / 2, T, 2.5, { ...wall, grain: 0.62 * g }, R - T / 2, 0.5))
  // haunch on the step from the thick wall to the thin one
  ring(h0, 1.3, R - (T + foot) / 2, foot - T, 1.7, { ...wall, stuff: 'shell', grain: [0.9, 0.7] })
  // floor of the cell with its funnel
  const slab = { stuff: 'shell' as const, rebar: true, detail: 0.35 }
  const ri = R - foot
  const r0 = 3.2
  b.panel({
    at: [0, floor, 0], u: X, v: Y, size: [TAU * 5, ri - r0, 0.45], ...slab, grain: 0.62 * g,
    bend: (u, v, w) => [Math.cos(u / 5) * (ri - v), floor + w, -Math.sin(u / 5) * (ri - v)].map((x, i) => (i === 1 ? floor + w : x)) as Vec3,
  })
  ring(floor - 0.225 - 4, 4, 0.8, 0.2, 1, { ...slab, grain: [0.45 * g, 0.6] }, r0 + 0.2)
  disc(top - 0.175, 0.35, R + 0.35, { ...slab, grain: 0.72 * g })

  // head house
  const L = 11
  const D = 10
  const t = 0.2
  const levels = [top, top + 4.1]
  for (const y of levels) {
    const h = 3.85
    const windows = (len: number, n: number) => Array.from({ length: n }, (_, i): [number, number, number, number] => {
      const c = (len * (i + 0.5)) / n
      return [c - 0.7, 1.1, c + 0.7, 2.8]
    })
    const face = { stuff: 'shell' as const, grain: 0.7 * g, rebar: true, detail: 0.35, front: { mat: MAT.PLASTER, tint: [0.8, 0.77, 0.7] as Vec3 } }
    for (const s of [1, -1]) {
      b.panel({ at: [(-s * L) / 2, y, s * (D / 2 - t / 2)], u: [s, 0, 0], v: Y, size: [L, h, t], ...face, holes: windows(L, 5) })
      b.panel({ at: [s * (L / 2 - t / 2), y, s * (D / 2 - t)], u: [0, 0, -s], v: Y, size: [D - 2 * t, h, t], ...face, holes: windows(D - 2 * t, 4) })
    }
    for (const x of [-2, 2]) for (const z of [-1.8, 1.8]) b.panel({ at: [x - 0.18, y, z], u: Y, v: X, size: [h, 0.36, 0.36], stuff: 'shell', grain: [0.8, 0.8] })
    const over = y === top ? 0 : 0.35
    b.panel({ at: [-L / 2 - over, y + h + 0.125, D / 2 + over], u: X, v: back, size: [L + 2 * over, D + 2 * over, 0.25], stuff: 'shell', grain: 0.8 * g, rebar: true, detail: 0.4 })
  }

  const blasts = []
  for (let j = -5; j <= 4; j++) {
    const a = (j + 0.5) * DOOR
    for (let y = 0.9; y < lip(a) - 0.3; y += 1.1) blasts.push({ time: when(a), pos: [Math.cos(a) * rf, y, Math.sin(a) * rf] as Vec3, charge: 0.9 })
  }
  void Z
  return { built: dress(b.finish(), shell, R, top - 0.35), blasts }
}

export const siloScene: Demolition = {
  id: 'silo',
  name: 'Silo Tower',
  blurb: 'A 65 m concrete silo, cut at the foot and laid down along its lane',
  seconds: 16,
  look: { sky: 'day' },
  views: {
    Lane: { eye: [62, 1.8, 66], target: [16, 26, 0], fov: 0.95 },
  },
  dust: { min: [-72, 0, -88], cells: [224, 96, 176], cell: 1 },
  place: { kind: 'industry', clear: { x: 16, z: 16 } },
  build,
  solver: () => ({ quiet: START - 0.05, settle: 400, eject: 45, reach: { min: [-40, -1, -45], max: [115, 72, 45] } }),
}
