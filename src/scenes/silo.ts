import { MAT, type Vec3 } from '../contracts'
import { Builder, type PanelOptions } from '../build/builder'
import { clamp } from '../math'
import type { Demolition } from './scene'

/** Slip-formed tower: R mid-plane of the wall, T its thickness, floor of the cell, top of the cell, then the head house. */
export const SILO = { R: 7.25, T: 0.34, floor: 9, top: 56 }

const START = 1.5
const MOUTH = 1.85 // half angle of the cut, radians from +x
const DOOR = 0.4 // angle from one opening to the next

/** Upper edge of the cut: highest in the middle of the falling side. */
const lip = (a: number) => 1.3 + 4.6 * clamp(1.12 - Math.abs(a) / MOUTH, 0, 1)
const when = (a: number) => START + (Math.abs(a) / MOUTH) * 0.4

const frac = (x: number) => x - Math.floor(x)
const dice = (c: Vec3, k: number) => frac(Math.sin(c[0] * 91.7 + c[1] * 47.3 + c[2] * 17.9 + k * 5.1) * 43758.5)
/** where a point is around the tower, 0 = +x, a quarter turn = +z */
const turnOf = (c: Vec3) => Math.atan2(c[2], c[0])

function build(quality = 1) {
  const b = new Builder(11)
  const { R, T, floor, top } = SILO
  const g = 1 / quality
  const X: Vec3 = [1, 0, 0]
  const Y: Vec3 = [0, 1, 0]
  const Z: Vec3 = [0, 0, 1]
  const back: Vec3 = [0, 0, -1]
  const TAU = Math.PI * 2

  type Rest = Omit<PanelOptions, 'at' | 'u' | 'v' | 'size' | 'bend'>
  /** wall around the axis; `from` is the angle of its seam, r may change with height */
  const ring = (y0: number, h: number, r: number, t: number, from: number, o: Rest, rTop = r, waves = 0) => {
    const U = TAU * r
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

  // footing, wall with the openings cut beforehand, shaft
  ring(-0.5, 0.5, R, T + 0.5, Math.PI, { stuff: 'shell', grain: [1.2, 1], fixed: () => true })
  const holes: [number, number, number, number][] = []
  for (let i = -4; i <= 4; i++) {
    const u = (Math.PI - i * DOOR) * R
    holes.push([u - 0.75, 0, u + 0.75, 2.1 + 2.2 * (1 - Math.abs(i) / 4.6)])
  }
  const wall = {
    stuff: 'shell' as const, rebar: true, detail: 0.28,
  }
  ring(0, 11.5, R, T, Math.PI, {
    ...wall, grain: 0.44 * g, holes,
    body: c => {
      const a = turnOf(c)
      if (Math.abs(a) > MOUTH || c[1] < 0.35 || c[1] > lip(a)) return
      const s = 5 + 9 * dice(c, 1) ** 1.5
      const d = a + (dice(c, 2) - 0.5) * 0.9
      return { blast: [Math.cos(d) * s, (dice(c, 3) - 0.35) * 5, Math.sin(d) * s, when(a) + dice(c, 4) * 0.02] }
    },
  })
  ring(11.5, top - 0.35 - 11.5, R, T, 2.5, { ...wall, grain: 0.62 * g }, R, 0.5)
  // floor of the cell with its funnel
  const slab = { stuff: 'shell' as const, rebar: true, detail: 0.35 }
  const ri = R - T / 2
  const r0 = 3.2
  b.panel({
    at: [0, floor, 0], u: X, v: Y, size: [TAU * 5, ri - r0, 0.45], ...slab, grain: 0.62 * g,
    bend: (u, v, w) => [Math.cos(u / 5) * (ri - v), floor + w, -Math.sin(u / 5) * (ri - v)].map((x, i) => (i === 1 ? floor + w : x)) as Vec3,
  })
  ring(floor - 0.225 - 4, 4, 0.8, 0.2, 1, { ...slab, grain: [0.45 * g, 0.6] }, r0 + 0.2)
  disc(top - 0.175, 0.35, R + 0.5, { ...slab, grain: 0.72 * g })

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
    const side = { stuff: 'concrete' as const, grain: 0.7 * g, rebar: true, detail: 0.35, front: { mat: MAT.PLASTER, tint: [0.8, 0.77, 0.7] as Vec3 } }
    for (const s of [1, -1]) {
      b.panel({ at: [(-s * L) / 2, y, s * (D / 2 - t / 2)], u: [s, 0, 0], v: Y, size: [L, h, t], ...side, holes: windows(L, 5) })
      b.panel({ at: [s * (L / 2 - t / 2), y, s * (D / 2 - t)], u: [0, 0, -s], v: Y, size: [D - 2 * t, h, t], ...side, holes: windows(D - 2 * t, 4) })
    }
    for (const x of [-2, 2]) for (const z of [-1.8, 1.8]) b.panel({ at: [x - 0.18, y, z], u: Y, v: X, size: [h, 0.36, 0.36], stuff: 'concrete', grain: [0.8, 0.8] })
    const over = y === top ? 0 : 0.35
    b.panel({ at: [-L / 2 - over, y + h + 0.125, D / 2 + over], u: X, v: back, size: [L + 2 * over, D + 2 * over, 0.25], stuff: 'concrete', grain: 0.8 * g, rebar: true, detail: 0.4 })
  }

  const blasts = []
  for (let j = -5; j <= 4; j++) {
    const a = (j + 0.5) * DOOR
    for (let y = 0.9; y < lip(a) - 0.3; y += 1.1) blasts.push({ time: when(a), pos: [Math.cos(a) * R, y, Math.sin(a) * R] as Vec3, charge: 0.9 })
  }
  void Z
  return { built: b.finish(), blasts }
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
  solver: () => ({ quiet: START - 0.05, reach: { min: [-40, -1, -45], max: [115, 72, 45] } }),
}
