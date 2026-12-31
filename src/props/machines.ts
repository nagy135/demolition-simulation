import type { Vec3 } from '../contracts'
import { MeshWriter } from '../mesh'
import { F, Geo, MAT, paint, shade, type Paint } from './geo'
import { CHROME, DARK, glazed } from './cars'
import { GALV } from './street'

const SHOE = paint(MAT.STEEL, 0x8b847c)
const STEEL = paint(MAT.STEEL, 0xb5afa8)
const ROPE = paint(MAT.STEEL, 0x6d6a66)
const LAMP = paint(MAT.METAL, 0xe2e6e8)

/** Flat outline (x, y), counter-clockwise, given a thickness in z. */
export function plate(g: Geo, p: Paint, o: [number, number][], z0: number, z1: number, ao = 1) {
  g.poly(p, o.map(([x, y]): Vec3 => [x, y, z1]), ao)
  g.poly(p, o.map(([x, y]): Vec3 => [x, y, z0]).reverse(), ao)
  for (let i = 0; i < o.length; i++) {
    const a = o[i], b = o[(i + 1) % o.length]
    g.quad(p, a[0], a[1], z1, a[0], a[1], z0, b[0], b[1], z0, b[0], b[1], z1, ao)
  }
}

/** One crawler track running along x, bottom on y = 0. */
export function crawler(g: Geo, z: number, L: number, R: number, w: number, frame: Paint) {
  const a = L / 2 - R, straight = 2 * a, arc = Math.PI * R, total = 2 * straight + 2 * arc
  const n = Math.round(total / 0.19), pitch = total / n
  for (let i = 0; i < n; i++) {
    let s = i * pitch + 0.03, x, y, t
    if (s < straight) { x = -a + s; y = 0; t = 0 } else if ((s -= straight) < arc) { t = s / R; x = a + Math.sin(t) * R; y = R - Math.cos(t) * R } else if ((s -= arc) < straight) { x = a - s; y = 2 * R; t = Math.PI } else { s -= straight; t = Math.PI + s / R; x = -a + Math.sin(t) * R; y = R - Math.cos(t) * R }
    // the shoe lies along the direction (cos t, sin t); outside is below it at t = 0
    g.at(x, y, z, 0, () => {
      g.box(SHOE, -pitch * 0.47, 0.018, -w / 2, pitch * 0.47, 0.05, w / 2, F.ALL, 0.75)
      g.box(SHOE, -pitch * 0.4, 0, -w / 2, -pitch * 0.24, 0.018, w / 2, F.ALL, 0.6)
      g.box(shade(SHOE, 0.6), -pitch * 0.4, 0.05, -0.1, pitch * 0.4, 0.1, 0.1, F.SIDES)
    }, 1, t)
  }
  const outer = w * 0.36
  plate(g, frame, [[-a, R * 0.55], [a, R * 0.55], [a + R * 0.2, R], [a, R * 1.5], [-a, R * 1.5], [-a - R * 0.2, R]], z - outer * 0.6, z + outer * 0.6, 0.6)
  for (const x of [-a, a]) {
    g.tube(shade(frame, 0.8), [x, R, z - outer], [x, R, z + outer], R - 0.11, R - 0.11, 20)
    g.tube(DARK, [x, R, z - outer - 0.03], [x, R, z + outer + 0.03], R * 0.35, R * 0.35, 14)
  }
  const m = Math.round(straight / (R * 0.85))
  for (let i = 0; i < m; i++) g.tube(DARK, [-a + ((i + 0.5) * straight) / m, 0.24, z - outer + 0.008], [-a + ((i + 0.5) * straight) / m, 0.24, z + outer - 0.008], 0.13, 0.13, 10)
}

export function excavator(g: Geo, colour = 0xe0a21c, turn = 0.5, arm: 'rest' | 'raised' = 'rest') {
  const p = paint(MAT.METAL, colour), d = paint(MAT.METAL, 0x35373a)
  for (const z of [-1.15, 1.15]) crawler(g, z, 4.3, 0.46, 0.6, d)
  g.box(d, -1.1, 0.45, -0.9, 1.1, 0.95, 0.9, F.ALL, 0.5)
  g.tube(STEEL, [0, 0.95, 0], [0, 1.1, 0], 0.72, 0.72, 20)
  g.at(0, 1.1, 0, turn, () => {
    g.box(d, -2.3, 0, -1.3, 1.5, 0.22, 1.3, F.ALL, 0.6)
    g.soft(p, -1.75, 0.22, -1.32, -0.3, 1.35, 1.32, 0.09) // engine housing
    g.at(-2.05, 0.1, 0, 0, () => {
      const o: [number, number][] = [[-0.65, 0.15], [-0.4, 0], [0.3, 0], [0.3, 1.2], [-0.45, 1.2], [-0.7, 0.95]]
      plate(g, shade(p, 0.72), o, -1.308, 1.308)
    })
    g.box(d, -1.5, 1.35, -0.6, -0.7, 1.42, 0.6); g.tube(DARK, [-0.8, 1.35, -0.95], [-0.8, 1.95, -0.95], 0.06, 0.06, 10)
    for (let i = 0; i < 6; i++) g.box(DARK, -1.55 + i * 0.12, 0.6, 1.32, -1.49 + i * 0.12, 1.15, 1.328, F.PZ)
    // side box and tank opposite the cab
    g.soft(p, -0.25, 0.22, -1.32, 1.05, 0.95, -0.45, 0.06)
    // cab
    const c: [number, number][] = [[-0.2, 0.22], [1.3, 0.22], [1.42, 1.0], [1.15, 1.98], [-0.2, 1.98]]
    plate(g, p, c, 0.42, 1.34)
    for (const z of [1.344, 0.416]) {
      const q: Vec3[] = [[0.6, 0.62, z], [1.24, 0.62, z], [1.31, 1.02, z], [1.09, 1.86, z], [0.6, 1.86, z]], q2: Vec3[] = [[-0.08, 1.0, z], [0.52, 1.0, z], [0.52, 1.86, z], [-0.08, 1.86, z]]
      glazed(g, z > 1 ? q : q.reverse()); glazed(g, z > 1 ? q2 : q2.reverse())
    }
    glazed(g, [[1.427, 1.02, 1.28], [1.427, 1.02, 0.48], [1.168, 1.9, 0.48], [1.168, 1.9, 1.28]])
    glazed(g, [[1.322, 0.32, 1.28], [1.322, 0.32, 0.48], [1.418, 0.95, 0.48], [1.418, 0.95, 1.28]])
    glazed(g, [[-0.205, 1.05, 0.5], [-0.205, 1.05, 1.26], [-0.205, 1.88, 1.26], [-0.205, 1.88, 0.5]])
    g.box(d, -0.22, 1.98, 0.4, 1.2, 2.03, 1.36)
    g.box(LAMP, 1.05, 2.03, 0.55, 1.15, 2.13, 0.72); g.box(LAMP, 1.05, 2.03, 1.05, 1.15, 2.13, 1.22)
    // rails
    g.pipe(GALV, [[-1.7, 1.35, -1.2], [-1.7, 1.75, -1.2], [-0.35, 1.75, -1.2], [-0.35, 1.35, -1.2]], 0.018, 5)
    // boom, stick, bucket
    const rest = arm === 'rest'
    const B: Vec3 = [0.75, 0.75, -0.02]
    const boom: [number, number][] = rest
      ? [[0, -0.18], [1.6, 1.25], [2.6, 1.95], [5.1, 1.95], [5.2, 2.22], [2.5, 2.65], [1.35, 2.05], [-0.18, 0.12]]
      : [[0, -0.18], [0.75, 1.9], [1.5, 2.95], [3.9, 4.4], [3.85, 4.7], [1.35, 3.65], [0.3, 2.35], [-0.22, 0.05]]
    const tip: [number, number] = rest ? [5.1, 2.08] : [3.85, 4.53]
    const sa = rest ? -1.9 : -1.35
    g.at(B[0], B[1], B[2], 0, () => {
      plate(g, p, boom, -0.2, 0.2)
      // rams
      const mid: [number, number] = rest ? [2.15, 1.65] : [1.15, 2.5]
      for (const z of [-0.29, 0.29]) {
        const s: Vec3 = [0.42, -0.42, z], e: Vec3 = [mid[0], mid[1], z], h: Vec3 = [s[0] + (e[0] - s[0]) * 0.62, s[1] + (e[1] - s[1]) * 0.62, z]
        g.tube(d, s, h, 0.085, 0.085, 10); g.tube(CHROME, h, e, 0.05, 0.05, 10)
      }
      g.tube(STEEL, [mid[0], mid[1], -0.34], [mid[0], mid[1], 0.34], 0.06, 0.06, 10)
      g.at(tip[0], tip[1], 0, 0, () => {
        plate(g, p, [[-0.75, -0.02], [-0.1, -0.26], [2.7, -0.14], [2.7, 0.14], [0.2, 0.3], [-0.7, 0.24]], -0.15, 0.15)
        g.tube(STEEL, [0, 0, -0.26], [0, 0, 0.26], 0.07, 0.07, 10)
        g.tube(d, [0.1, 0.42, 0], [1.2, 0.4, 0], 0.075, 0.075, 10); g.tube(CHROME, [1.2, 0.4, 0], [2.05, 0.36, 0], 0.045, 0.045, 10)
        plate(g, STEEL, [[2, 0.05], [2.12, 0.05], [2.22, 0.42], [2.1, 0.42]], -0.18, 0.18)
        // bucket
        g.at(2.68, 0, 0, 0, () => {
          const b: [number, number][] = [[-0.12, -0.12], [0.12, -0.18], [0.75, -0.05], [1.0, 0.35], [0.85, 0.85], [0.35, 1.05], [0.1, 0.6], [-0.1, 0.2]]
          const dk = shade(STEEL, 0.75)
          for (const z of [-0.6, 0.56]) plate(g, dk, b, z, z + 0.04)
          for (let i = 1; i < 5; i++) {
            const u = b[i], v = b[i + 1]
            g.quad(dk, u[0], u[1], 0.56, u[0], u[1], -0.56, v[0], v[1], -0.56, v[0], v[1], 0.56); g.quad(dk, u[0], u[1], -0.56, u[0], u[1], 0.56, v[0], v[1], 0.56, v[0], v[1], -0.56, 0.45)
          }
          for (let i = 0; i < 5; i++) g.box(STEEL, 0.2, 1.0, -0.56 + i * 0.255, 0.34, 1.22, -0.46 + i * 0.255)
        }, 1, rest ? 0.9 : 0.5)
      }, 1, sa)
      const ra: Vec3 = rest ? [2.6, 2.7, 0] : [1.55, 3.85, 0], back: Vec3 = [tip[0] + Math.cos(sa) * -0.62 - Math.sin(sa) * 0.12, tip[1] + Math.sin(sa) * -0.62 + Math.cos(sa) * 0.12, 0]
      const m: Vec3 = [ra[0] + (back[0] - ra[0]) * 0.6, ra[1] + (back[1] - ra[1]) * 0.6, 0]
      g.tube(d, ra, m, 0.085, 0.085, 10); g.tube(CHROME, m, back, 0.05, 0.05, 10)
    })
  })
}

// ---------------------------------------------------------------------------------------------------------------
// Crawler crane for the wrecking ball

const RED = paint(MAT.METAL, 0xa9372a)
const CREAM = paint(MAT.METAL, 0xd9d2bf)
const FOOT: Vec3 = [1.35, 0.55, 0]

/** Heights and the point the hoist rope leaves the boom, metres. boomTip is in the coordinates of craneUpper. */
export const CRANE: { slewHeight: number; boomTip: Vec3 } = { slewHeight: 1.5, boomTip: [19, 24, 0] }

export function craneBase(w: MeshWriter, body: number): void {
  const g = new Geo()
  g.rnd = 90
  for (const z of [-1.7, 1.7]) crawler(g, z, 5.4, 0.56, 0.76, RED)
  // carbody between the tracks
  g.soft(RED, -1.05, 0.42, -0.95, 1.05, 1.22, 0.95, 0.08, 0.5)
  for (const x of [-1, 1]) g.box(shade(RED, 0.85), x - 0.24, 0.5, -1.62, x + 0.24, 1.0, 1.62, F.ALL, 0.5)
  g.tube(STEEL, [0, 1.22, 0], [0, 1.5, 0], 0.88, 0.88, 28)
  for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832; g.tube(DARK, [Math.cos(a) * 0.93, 1.24, Math.sin(a) * 0.93], [Math.cos(a) * 0.93, 1.3, Math.sin(a) * 0.93], 0.025, 0.025, 6) }
  for (const s of [-1, 1]) g.pipe(DARK, [[0.7 * s, 1.24, 0.6], [1.15 * s, 1.1, 1.0], [1.9 * s, 0.9, 1.35]], 0.022, 6)
  g.pour(w, body)
}

export function craneUpper(w: MeshWriter, body: number): void {
  const g = new Geo(20000)
  g.rnd = 60
  const T = CRANE.boomTip
  // revolving frame
  g.box(RED, -3.4, 0.02, -1.35, 1.6, 0.34, 1.35, F.ALL, 0.6)
  // engine housing with louvres and doors
  g.soft(CREAM, -3.0, 0.34, -1.3, 0.05, 1.95, 0.35, 0.07, 0.8)
  g.box(RED, -3.006, 0.34, -1.306, 0.056, 0.55, 0.356, F.SIDES, 0.7)
  for (const x of [-2.7, -1.9, -1.1]) {
    g.box(shade(CREAM, 0.93), x, 0.62, -1.316, x + 0.72, 1.75, -1.3, F.ALL)
    for (let i = 0; i < 7; i++) g.box(DARK, x + 0.1, 0.85 + i * 0.09, -1.322, x + 0.62, 0.885 + i * 0.09, -1.316, F.NZ)
    g.box(DARK, x + 0.62, 1.2, -1.34, x + 0.66, 1.32, -1.316)
  }
  g.tube(shade(STEEL, 0.7), [-2.2, 1.95, -0.7], [-2.2, 2.55, -0.7], 0.07, 0.07, 12); g.tube(shade(STEEL, 0.6), [-2.2, 2.55, -0.7], [-2.32, 2.7, -0.7], 0.07, 0.07, 12)
  g.box(DARK, -2.7, 1.95, -0.4, -1.7, 2.0, 0.1)
  // counterweight, cast in slabs
  for (let i = 0; i < 4; i++) g.soft(shade(RED, 0.92 + (i % 2) * 0.05), -3.95, 0.1 + i * 0.42, -1.45, -3.06, 0.5 + i * 0.42, 1.45, 0.06, i ? 0.95 : 0.6)
  // machinery deck: hoist drums with wound rope
  for (const [x, y, r] of [[-1.6, 0.85, 0.34], [-0.35, 0.8, 0.3]]) {
    g.tube(ROPE, [x, y, 0.5], [x, y, 1.12], r, r, 20)
    for (let i = 0; i < 12; i++) g.tube(shade(ROPE, i % 2 ? 0.75 : 1), [x, y, 0.5 + i * 0.05], [x, y, 0.548 + i * 0.05], r + 0.012, r + 0.012, 20, false)
    for (const z of [0.44, 1.12]) g.tube(RED, [x, y, z], [x, y, z + 0.05], r + 0.16, r + 0.16, 22)
    g.box(shade(RED, 0.8), x - 0.2, 0.34, 0.38, x + 0.2, y, 0.44); g.box(shade(RED, 0.8), x - 0.2, 0.34, 1.17, x + 0.2, y, 1.23)
  }
  // cab, forward on the right-hand side
  g.at(0.3, 0.3, 0.74, 0, () => { // clear of the foot of the boom
    const c: [number, number][] = [[0, 0], [1.62, 0], [1.78, 0.55], [1.55, 1.78], [0, 1.78]]
    plate(g, CREAM, c, 0, 0.98)
    const side = (z: number) => {
      const a: Vec3[] = [[0.72, 0.5, z], [1.63, 0.5, z], [1.66, 0.62, z], [1.47, 1.66, z], [0.72, 1.66, z]], b: Vec3[] = [[0.1, 0.8, z], [0.62, 0.8, z], [0.62, 1.66, z], [0.1, 1.66, z]]
      glazed(g, z > 0.5 ? a : a.reverse()); glazed(g, z > 0.5 ? b : b.reverse())
    }
    side(0.986); side(-0.006)
    glazed(g, [[1.787, 0.6, 0.92], [1.787, 0.6, 0.06], [1.576, 1.7, 0.06], [1.576, 1.7, 0.92]])
    glazed(g, [[1.667, 0.1, 0.92], [1.667, 0.1, 0.06], [1.777, 0.5, 0.06], [1.777, 0.5, 0.92]])
    g.box(RED, -0.03, 1.78, -0.04, 1.6, 1.85, 1.02)
    g.box(DARK, 0.66, 0.05, 0.98, 0.69, 1.7, 0.992); g.box(DARK, 0.74, 0.86, 0.985, 0.84, 0.9, 1.03)
    g.box(LAMP, 1.35, 1.85, 0.15, 1.45, 1.98, 0.33); g.box(LAMP, 1.35, 1.85, 0.65, 1.45, 1.98, 0.83)
    g.pipe(GALV, [[1.3, 0.1, 1.06], [1.3, 1.5, 1.06]], 0.014, 5)
  })
  // walkway and rail
  g.box(shade(GALV, 0.8), -3.0, 0.3, 1.35, 0.3, 0.34, 1.75)
  g.pipe(GALV, [[-3.0, 0.34, 1.72], [-3.0, 1.35, 1.72], [0.2, 1.35, 1.72], [0.2, 0.34, 1.72]], 0.018, 5); g.pipe(GALV, [[-3.0, 0.85, 1.72], [0.2, 0.85, 1.72]], 0.014, 5)
  for (const x of [-2.2, -1.4, -0.6]) g.tube(GALV, [x, 0.34, 1.72], [x, 1.35, 1.72], 0.014, 0.014, 5, false)
  // gantry (A-frame) holding the pendants
  const G: Vec3 = [-2.55, 4.6, 0]
  for (const s of [-1, 1]) {
    const z = s * 0.62
    g.tube(RED, [-3.2, 0.34, s * 0.95], [G[0], G[1], z], 0.08, 0.08, 10); g.tube(RED, [0.1, 0.34, s * 0.4], [G[0], G[1], z], 0.075, 0.075, 10)
    g.tube(shade(STEEL, 0.8), [G[0], G[1], z - 0.06], [G[0], G[1], z + 0.06], 0.24, 0.24, 18)
  }
  g.tube(RED, [G[0], G[1], -0.8], [G[0], G[1], 0.8], 0.07, 0.07, 10)
  g.tube(RED, [-2.9, 2.3, -0.79], [-2.9, 2.3, 0.79], 0.05, 0.05, 8)
  // lattice boom
  const D: Vec3 = [T[0] - 0.25 - FOOT[0], T[1] - FOOT[1], 0], L = Math.hypot(D[0], D[1]), X: Vec3 = [D[0] / L, D[1] / L, 0], Y: Vec3 = [-X[1], X[0], 0]
  const pt = (s: number, y: number, z: number): Vec3 => [FOOT[0] + X[0] * s + Y[0] * y, FOOT[1] + X[1] * s + Y[1] * y, z]
  const half = (s: number): [number, number] => { // half height, half width
    const a = Math.min(1, s / 4.6), b = Math.min(1, (L - s) / 4.2)
    return [Math.min(0.13 + 0.42 * a, 0.2 + 0.35 * b), Math.min(0.6 - 0.05 * a, 0.24 + 0.31 * b)]
  }
  const joints = [0, 1.15, 2.3, 3.45, 4.6]
  const straight = L - 4.2 - 4.6, k = Math.round(straight / 1.12)
  for (let i = 1; i <= k; i++) joints.push(4.6 + (straight * i) / k)
  for (const q of [1.05, 2.1, 3.15, 4.2]) joints.push(L - 4.2 + q)
  const sections = [4.6, 4.6 + (straight * 3) / k * Math.floor(k / 3), L - 4.2]
  for (let i = 0; i + 1 < joints.length; i++) {
    const a = joints[i], b = joints[i + 1], [ha, wa] = half(a), [hb, wb] = half(b), e = i % 2
    for (const y of [1, -1]) for (const z of [1, -1]) g.tube(RED, pt(a, y * ha, z * wa), pt(b, y * hb, z * wb), 0.052, 0.052, 8, false)
    for (const z of [1, -1]) {
      g.tube(RED, pt(a, (e ? 1 : -1) * ha, z * wa), pt(b, (e ? -1 : 1) * hb, z * wb), 0.026, 0.026, 6, false)
      g.tube(RED, pt(b, hb, z * wb), pt(b, -hb, z * wb), 0.022, 0.022, 6, false)
    }
    for (const y of [1, -1]) {
      g.tube(RED, pt(a, y * ha, (e ? 1 : -1) * wa), pt(b, y * hb, (e ? -1 : 1) * wb), 0.026, 0.026, 6, false)
      g.tube(RED, pt(b, y * hb, wb), pt(b, y * hb, -wb), 0.022, 0.022, 6, false)
    }
  }
  for (const s of sections) { // pinned joints between the sections
    const [h, z] = half(s)
    for (const a of [1, -1]) for (const b of [1, -1]) g.tube(STEEL, pt(s - 0.11, a * h, b * z), pt(s + 0.11, a * h, b * z), 0.075, 0.075, 8)
  }
  for (const z of [1, -1]) { // foot and head plates
    g.at(...pt(0, 0, 0), 0, () => plate(g, shade(RED, 0.9), [[-0.16, -0.16], [0.9, -0.3], [0.9, 0.3], [-0.16, 0.16]], z * 0.6 - 0.03, z * 0.6 + 0.03), 1, Math.atan2(X[1], X[0]))
    g.box(shade(RED, 0.85), FOOT[0] - 0.2, 0.34, z * 0.72 - 0.04, FOOT[0] + 0.2, FOOT[1] + 0.12, z * 0.72 + 0.04)
    g.at(...pt(L - 0.7, 0, 0), 0, () => plate(g, shade(RED, 0.9), [[-0.1, -0.24], [0.95, -0.32], [1.05, 0], [0.8, 0.3], [-0.1, 0.24]], z * 0.23 - 0.02, z * 0.23 + 0.02), 1, Math.atan2(X[1], X[0]))
  }
  g.tube(STEEL, [FOOT[0], FOOT[1], -0.8], [FOOT[0], FOOT[1], 0.8], 0.07, 0.07, 12)
  // sheaves at the head; the front one lets the hoist rope drop exactly at boomTip
  const R = 0.36, hub: Vec3 = [T[0] - R, T[1] + 0.02, 0]
  for (const z of [-0.09, 0.09]) for (const [c, r] of [[hub, R], [pt(L - 0.55, 0.42, 0), 0.26]] as [Vec3, number][]) {
    g.tube(shade(STEEL, 0.8), [c[0], c[1], z - 0.035], [c[0], c[1], z + 0.035], r, r, 24)
    g.tube(DARK, [c[0], c[1], z - 0.05], [c[0], c[1], z + 0.05], r * 0.3, r * 0.3, 12)
  }
  g.tube(STEEL, [hub[0], hub[1], -0.3], [hub[0], hub[1], 0.3], 0.05, 0.05, 10)
  // ropes: pendants from the gantry to the head, hoist rope along the top of the boom
  const headTop = pt(L - 0.35, 0.34, 0)
  const bridle: Vec3 = [G[0] + (headTop[0] - G[0]) * 0.22, G[1] + (headTop[1] - G[1]) * 0.22, 0]
  for (const s of [-1, 1]) {
    g.tube(ROPE, [bridle[0], bridle[1], s * 0.42], [headTop[0], headTop[1], s * 0.25], 0.018, 0.018, 6, false)
    for (const q of [0.1, 0.2, 0.3]) g.tube(ROPE, [G[0], G[1] + 0.2 - q, s * (0.56 + q * 0.2)], [bridle[0], bridle[1] + 0.05 - q * 0.3, s * (0.3 + q * 0.3)], 0.011, 0.011, 5, false)
    g.tube(STEEL, [bridle[0], bridle[1], s * 0.42 - 0.03], [bridle[0], bridle[1], s * 0.42 + 0.03], 0.16, 0.16, 14)
  }
  g.tube(RED, [bridle[0], bridle[1], -0.5], [bridle[0], bridle[1], 0.5], 0.05, 0.05, 8)
  const over = pt(L - 0.55, 0.42 + 0.26, 0)
  g.tube(ROPE, [-1.6, 1.19, 0.8], [over[0], over[1], 0.09], 0.013, 0.013, 6, false)
  g.tube(ROPE, [over[0], over[1], 0.09], [hub[0] - 0.02, hub[1] + R, 0.09], 0.013, 0.013, 6, false)
  g.tube(ROPE, [-0.35, 1.1, 0.8], pt(3.2, -0.2, 0.2), 0.013, 0.013, 6, false)
  g.pour(w, body)
}

/** Forged ball, 1.2 m, about 6 t with its shank; origin at the centre, shackle on top (rope end about y = 1.02). */
export function wreckingBall(w: MeshWriter, body: number): void {
  const g = new Geo()
  const iron = paint(MAT.STEEL, 0x8f8880)
  g.rnd = 200
  const rows = 28, cols = 48, P: Vec3[] = []
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const a = ((i % cols) / cols) * Math.PI * 2, e = -Math.PI / 2 + (j / rows) * Math.PI
    // slightly pear-shaped and battered
    const dent = 1 - 0.012 * Math.max(0, Math.sin(a * 3 + 1) * Math.sin(e * 5 + a)) - 0.008 * Math.max(0, Math.sin(a * 7 + e * 9))
    const r = 0.6 * dent
    P.push([Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, -Math.sin(a) * Math.cos(e) * r])
  }
  g.sheet(cols + 1, rows + 1, P, () => iron)
  g.lathe(iron, 0, 0, [[0.27, 0.5], [0.2, 0.62], [0.17, 0.72], [0.15, 0.74], [0, 0.74]], 20)
  // shackle
  const s = paint(MAT.STEEL, 0xa8a29a)
  for (const z of [-0.1, 0.1]) g.tube(s, [0, 0.72, z * 0.7], [0, 0.84, z], 0.045, 0.04, 10)
  const bow: Vec3[] = []
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; bow.push([0, 0.84 + Math.sin(a) * 0.14, Math.cos(a) * 0.1]) }
  g.pipe(s, bow, 0.036, 8)
  g.tube(s, [0, 0.8, -0.16], [0, 0.8, 0.16], 0.036, 0.036, 10)
  g.tube(ROPE, [0, 0.95, 0], [0, 1.2, 0], 0.03, 0.022, 8)
  g.pour(w, body)
}
