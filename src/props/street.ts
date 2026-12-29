import type { Vec3 } from '../contracts'
import { F, FLAG, Geo, MAT, noise, paint, pick, shade, span, type Paint, type Rand } from './geo'
import { CHROME, DARK, GLASS, glazed } from './cars'

export const GALV = paint(MAT.METAL, 0xa9adae)
export const CONC = paint(MAT.CONCRETE, 0xe2dfd8)
const LAMPGLASS = paint(MAT.METAL, 0xeceeec)
const TIMBER = paint(MAT.WOOD, 0xf2eadc)

export function lampPost(g: Geo, x: number, z: number, yaw: number, h = 8.5, y = 0.12, double = false) {
  g.at(x, y, z, yaw, () => {
    g.tube(GALV, [0, 0, 0], [0, 1.1, 0], 0.085, 0.085, 10, true, 0.6)
    g.tube(GALV, [0, 1.1, 0], [0, h, 0], 0.075, 0.045, 10)
    for (const s of double ? [1, -1] : [1]) {
      g.pipe(GALV, [[0, h - 0.1, 0], [0.25 * s, h + 0.22, 0], [1.1 * s, h + 0.34, 0]], 0.032, 6)
      g.box(shade(GALV, 0.75), s > 0 ? 1 : -1.72, h + 0.3, -0.14, s > 0 ? 1.72 : -1, h + 0.4, 0.14)
      g.box(LAMPGLASS, s > 0 ? 1.1 : -1.66, h + 0.275, -0.11, s > 0 ? 1.66 : -1.1, h + 0.299, 0.11, F.ALL)
    }
    g.box(shade(GALV, 0.8), -0.06, 0.55, 0.086, 0.06, 0.95, 0.092)
  })
}

export function trafficLight(g: Geo, x: number, z: number, yaw: number, lit = 0, arm = true) {
  const housing = paint(MAT.METAL, 0x2d3033)
  const head = (X: number, Y: number) => g.at(X, Y, 0, 0, () => {
    g.box(housing, -0.14, 0, -0.1, 0.14, 0.92, 0.1)
    const on = [0xd8261c, 0xe0a020, 0x25b35a], off = [0x4a1512, 0x4a3812, 0x123d22]
    for (let i = 0; i < 3; i++) {
      const cy = 0.76 - i * 0.3
      g.tube(paint(i === lit ? MAT.GLOW : MAT.METAL, i === lit ? on[i] : off[i]), [0, cy, 0.09], [0, cy, 0.108], 0.1, 0.1, 12)
      g.at(0, cy, 0.1, 0, () => {
        for (let k = 0; k < 6; k++) {
          const a = Math.PI * (k / 6), b = Math.PI * ((k + 1) / 6), R = 0.115
          g.quad(housing, Math.cos(a) * R, Math.sin(a) * R, 0.2, Math.cos(a) * R, Math.sin(a) * R, 0, Math.cos(b) * R, Math.sin(b) * R, 0, Math.cos(b) * R, Math.sin(b) * R, 0.2)
        }
      })
    }
  })
  g.at(x, 0.12, z, yaw, () => {
    g.tube(GALV, [0, 0, 0], [0, arm ? 5.6 : 3.3, 0], 0.075, 0.06, 10, true, 0.6)
    head(0, 2.3)
    if (arm) {
      g.tube(GALV, [0, 5.45, 0], [-4.2, 5.6, 0], 0.05, 0.035, 8)
      head(-4.1, 5.05)
    }
  })
}

const SIGNS: ((g: Geo) => void)[] = [
  g => { // no stopping
    g.tube(paint(MAT.METAL, 0xb3201d), [0, 0, 0], [0, 0, 0.012], 0.3, 0.3, 20)
    g.tube(paint(MAT.METAL, 0x1f4f9c), [0, 0, 0.012], [0, 0, 0.018], 0.245, 0.245, 20)
    for (const a of [0.785, -0.785]) g.at(0, 0, 0.019, 0, () => g.box(paint(MAT.METAL, 0xb3201d), -0.24, -0.022, 0, 0.24, 0.022, 0.005), 1, a)
  },
  g => { // right of way
    const d = (r: number, z: number, c: number) => g.poly(paint(MAT.METAL, c), [[0, -r, z], [r, 0, z], [0, r, z], [-r, 0, z]])
    d(0.36, 0.01, 0xf2f2ee); d(0.26, 0.016, 0xe9b51c)
    g.poly(shade(GALV, 0.7), [[0, -0.36, 0], [-0.36, 0, 0], [0, 0.36, 0], [0.36, 0, 0]])
  },
  g => { // parking
    g.box(paint(MAT.METAL, 0x20509f), -0.3, -0.3, 0, 0.3, 0.3, 0.012)
    const w = paint(MAT.METAL, 0xf2f2ee)
    g.box(w, -0.11, -0.2, 0.012, -0.04, 0.2, 0.017, F.PZ); g.box(w, -0.04, 0.14, 0.012, 0.09, 0.2, 0.017, F.PZ)
    g.box(w, -0.04, -0.02, 0.012, 0.09, 0.04, 0.017, F.PZ); g.box(w, 0.06, 0.04, 0.012, 0.12, 0.14, 0.017, F.PZ)
  },
  g => { // construction ahead
    const t = (r: number, z: number, c: number) => g.poly(paint(MAT.METAL, c), [[-r, -r * 0.58, z], [r, -r * 0.58, z], [0, r * 1.15, z]])
    t(0.45, 0.01, 0xb8221f); t(0.33, 0.016, 0xf1f1ec)
    g.poly(shade(GALV, 0.7), [[0.45, -0.26, 0], [-0.45, -0.26, 0], [0, 0.52, 0]])
    g.box(paint(MAT.METAL, 0x1d1d1d), -0.14, -0.13, 0.017, 0.12, -0.07, 0.021, F.PZ); g.box(paint(MAT.METAL, 0x1d1d1d), -0.02, -0.07, 0.017, 0.05, 0.12, 0.021, F.PZ)
  },
]
export function sign(g: Geo, r: Rand, x: number, z: number, yaw: number, which = Math.floor(r() * 3), y = 0.12) {
  g.at(x, y, z, yaw + span(r, -0.12, 0.12), () => {
    g.tube(GALV, [0, 0, 0], [0, 2.75, 0], 0.03, 0.03, 8, true, 0.6)
    g.at(0, 2.42, 0.036, 0, () => SIGNS[which](g))
    if (r() < 0.4) g.box(paint(MAT.METAL, 0xeeeee9), -0.21, 1.72, 0.032, 0.21, 1.98, 0.042)
  }, 1, 0, span(r, -0.025, 0.025))
}

export function bin(g: Geo, r: Rand, x: number, z: number, yaw: number, y = 0.12) {
  g.rnd = Math.floor(r() * 256)
  g.at(x, y, z, yaw, () => g.lathe(paint(MAT.METAL, pick(r, [0x3a4a3f, 0x4a4d50, 0xb85a1e])), 0, 0, [[0.2, 0.08], [0.24, 0.75], [0.25, 0.86], [0.2, 0.93], [0.05, 0.96], [0, 0.96]], 14, 0.6))
}

/** Rubbish container on wheels, 120 to 1100 litres. */
export function wheelie(g: Geo, r: Rand, x: number, z: number, yaw: number, y = 0.12, big = false) {
  g.rnd = Math.floor(r() * 256)
  const lid = paint(MAT.METAL, pick(r, [0x7f8b86, 0xd2a62a, 0x3f6ea5, 0x7d5b3c])), p = paint(MAT.METAL, 0x44484a)
  const w = big ? 0.68 : 0.27, d = big ? 0.5 : 0.31, h = big ? 1.25 : 0.98
  g.at(x, y, z, yaw, () => {
    const a = 0.8
    g.quad(p, -w * a, 0.06, d * a, w * a, 0.06, d * a, w, h, d, -w, h, d, 0.5)
    g.quad(p, w * a, 0.06, -d * a, -w * a, 0.06, -d * a, -w, h, -d, w, h, -d, 0.5)
    g.quad(p, w * a, 0.06, d * a, w * a, 0.06, -d * a, w, h, -d, w, h, d, 0.5)
    g.quad(p, -w * a, 0.06, -d * a, -w * a, 0.06, d * a, -w, h, d, -w, h, -d, 0.5)
    g.quad(lid, -w - 0.02, h, d + 0.03, w + 0.02, h, d + 0.03, w + 0.02, h + 0.1, -d - 0.02, -w - 0.02, h + 0.1, -d - 0.02)
    g.box(lid, -w - 0.02, h - 0.04, -d - 0.02, w + 0.02, h, d + 0.03, F.SIDES)
    g.box(lid, -w - 0.02, h, -d - 0.03, w + 0.02, h + 0.1, -d - 0.02)
    for (const s of [1, -1]) g.tube(DARK, [s * (w - 0.06), 0.1, -d * 0.8], [s * w, 0.1, -d * 0.8], 0.1, 0.1, 10)
  })
}

export function bench(g: Geo, x: number, z: number, yaw: number, y = 0.12) {
  g.at(x, y, z, yaw, () => {
    for (const s of [-0.7, 0.7]) {
      g.box(DARK, s - 0.03, 0, -0.22, s + 0.03, 0.42, -0.17, F.ALL, 0.5); g.box(DARK, s - 0.03, 0, 0.17, s + 0.03, 0.42, 0.22, F.ALL, 0.5)
      g.box(DARK, s - 0.03, 0.38, -0.22, s + 0.03, 0.42, 0.22); g.quad(DARK, s - 0.03, 0.42, -0.2, s + 0.03, 0.42, -0.2, s + 0.03, 0.86, -0.32, s - 0.03, 0.86, -0.32)
    }
    for (let i = 0; i < 4; i++) g.box(TIMBER, -0.9, 0.425, -0.2 + i * 0.11, 0.9, 0.46, -0.11 + i * 0.11)
    for (let i = 0; i < 3; i++) g.at(0, 0.52 + i * 0.125, -0.235 - i * 0.034, 0, () => g.box(TIMBER, -0.9, 0, 0, 0.9, 0.1, 0.03), 1, 0, -0.26)
  })
}

export function busStop(g: Geo, r: Rand, x: number, z: number, yaw: number, y = 0.12) {
  const frame = paint(MAT.METAL, 0x4c5357)
  g.at(x, y, z, yaw, () => {
    for (const X of [-2, 0, 2]) g.box(frame, X - 0.04, 0, -0.74, X + 0.04, 2.35, -0.66, F.ALL, 0.6)
    for (const X of [-2, 2]) g.box(frame, X - 0.04, 0, 0.42, X + 0.04, 2.45, 0.5, F.ALL, 0.6)
    g.box(frame, -2.3, 2.45, -0.85, 2.3, 2.56, 0.85)
    for (const X of [-1.96, 0.04]) g.box(GLASS, X, 0.2, -0.705, X + 1.92, 2.2, -0.695)
    g.box(GLASS, -2.005, 0.2, -0.66, -1.995, 2.2, 0.42)
    g.box(frame, 1.93, 0.25, -0.62, 2.07, 2.25, 0.38)
    g.box(paint(MAT.PLASTER, pick(r, [0xc84b31, 0x2f7f95, 0xe0b040])), 1.915, 0.4, -0.55, 1.93, 2.1, 0.3)
    g.box(TIMBER, -1.7, 0.45, -0.62, 1.2, 0.5, -0.25)
    for (const X of [-1.5, 1]) g.box(frame, X, 0, -0.5, X + 0.05, 0.45, -0.38, F.ALL, 0.5)
  })
}

/** Bollards, manholes, drains: small things on the ground. */
export function manhole(g: Geo, x: number, z: number, y = 0) {
  const iron = paint(MAT.STEEL, 0x8c8782)
  g.tube(paint(MAT.CONCRETE, 0xa8a49c), [x, y - 0.02, z], [x, y + 0.005, z], 0.4, 0.4, 18)
  g.tube(iron, [x, y, z], [x, y + 0.01, z], 0.33, 0.33, 18)
  for (let i = -2; i <= 2; i++) g.box(shade(iron, 0.55), x - 0.22, y + 0.01, z + i * 0.1 - 0.018, x + 0.22, y + 0.015, z + i * 0.1 + 0.018, F.PY)
}
export function drain(g: Geo, x: number, z: number, yaw = 0, y = 0) {
  g.at(x, y, z, yaw, () => {
    g.box(paint(MAT.STEEL, 0x7d7873), -0.25, -0.02, -0.17, 0.25, 0.008, 0.17)
    for (let i = 0; i < 6; i++) g.box(paint(MAT.RUBBER, 0x909090), -0.2 + i * 0.072, 0.008, -0.13, -0.165 + i * 0.072, 0.014, 0.13, F.PY)
  })
}
export function bollard(g: Geo, x: number, z: number, y = 0.12) {
  g.lathe(paint(MAT.METAL, 0x3a3d3f), x, z, [[0.06, y], [0.055, y + 0.85], [0.03, y + 0.92], [0, y + 0.92]], 10, 0.6)
}
export function bicycleRack(g: Geo, x: number, z: number, yaw: number, n: number, y = 0.12) {
  g.at(x, y, z, yaw, () => { for (let i = 0; i < n; i++) g.pipe(GALV, [[i * 0.8, 0, -0.35], [i * 0.8, 0.8, -0.3], [i * 0.8, 0.8, 0.3], [i * 0.8, 0, 0.35]], 0.024, 6) })
}

// ---------------------------------------------------------------------------------------------------------------
// Demolition site

/** Fence panels along +x from (0, 0). cover: tarpaulin over the mesh. */
export function siteFence(g: Geo, r: Rand, L: number, cover: (i: number) => number | null, fine: boolean) {
  const W = 3.5, n = Math.max(1, Math.round(L / W)), w = L / n
  for (let i = 0; i < n; i++) {
    const c = cover(i)
    g.rnd = Math.floor(r() * 256)
    g.at(i * w + w / 2, 0, span(r, -0.05, 0.05), span(r, -0.022, 0.022), () => {
      const a = w / 2 - 0.06
      for (const s of [-1, 1]) g.tube(GALV, [s * a, 0.1, 0], [s * a, 2.02, 0], 0.021, 0.021, 5, false)
      for (const y of [0.16, 2]) g.tube(GALV, [-a, y, 0], [a, y, 0], 0.016, 0.016, 5, false)
      // foot block
      g.soft(shade(CONC, 0.86), a - 0.12, 0, -0.33, a + 0.2, 0.14, 0.33, 0.03, 0.5)
      if (c !== null) {
        // cloth with a few folds, tied to the frame
        const P: Vec3[] = [], nx = fine ? 9 : 2, ny = fine ? 4 : 2, seed = Math.floor(r() * 999)
        for (let j = 0; j < ny; j++) for (let k = 0; k < nx; k++) P.push([-a + (2 * a * k) / (nx - 1), 0.17 + (1.82 * j) / (ny - 1), 0.03 + 0.035 * noise(k * 0.8, j * 0.9, seed)])
        const cloth = paint(MAT.FABRIC, c)
        g.sheet(nx, ny, P, () => cloth, (_, j) => (j ? 1 : 0.7))
        g.sheet(nx, ny, P.map((_, q): Vec3 => { const o = P[Math.floor(q / nx) * nx + nx - 1 - (q % nx)]; return [o[0], o[1], o[2] - 0.012] }), () => cloth, (_, j) => (j ? 1 : 0.7))
      } else {
        const m = fine ? 22 : 8, t = fine ? 0.0035 : 0.006
        for (let k = 1; k < m; k++) g.tube(GALV, [-a + (2 * a * k) / m, 0.16, 0], [-a + (2 * a * k) / m, 2, 0], t, t, 3, false)
        for (let k = 1; k < (fine ? 8 : 3); k++) { const y = 0.16 + (1.84 * k) / (fine ? 8 : 3); g.tube(GALV, [-a, y, 0], [a, y, 0], t, t, 3, false) }
        if (fine && r() < 0.35) g.box(paint(MAT.METAL, pick(r, [0xe8b81c, 0xf0f0ea, 0xc6301f])), -0.3, 1.05, 0.012, 0.3, 1.5, 0.02)
      }
    }, 1, 0, span(r, -0.02, 0.02))
  }
}

/** Solid site hoarding along +x. */
export function hoarding(g: Geo, r: Rand, L: number, colour = 0xe6e6e0) {
  const W = 1.25, n = Math.max(1, Math.round(L / W)), w = L / n
  for (let i = 0; i < n; i++) {
    g.rnd = Math.floor(r() * 256)
    const p = shade(paint(MAT.PLASTER, colour), span(r, 0.88, 1.02)), y = 2.4 + span(r, -0.02, 0.02)
    g.at(i * w, 0, span(r, -0.008, 0.008), 0, () => {
      g.box(p, 0.006, 0.05, 0, w - 0.006, y, 0.02, F.ALL, 0.55)
      if (i % 2 === 0) { g.box(TIMBER, 0, 0, -0.1, 0.08, 2.35, -0.002, F.ALL, 0.6); g.at(0.04, 0, -1.2, -Math.PI / 2, () => g.box(TIMBER, 0, -0.04, -0.03, 2.2, 0.04, 0.03), 1, 0.96) }
    })
  }
  g.box(TIMBER, 0, 2.42, -0.06, L, 2.47, 0.06)
}

export function jersey(g: Geo, r: Rand, x: number, z: number, yaw: number, red = false) {
  g.rnd = Math.floor(r() * 256)
  const p = red ? paint(MAT.METAL, r() < 0.5 ? 0xc8402c : 0xe9e6e0) : shade(CONC, span(r, 0.85, 1))
  g.at(x, 0, z, yaw, () => {
    const s: [number, number][] = [[0.3, 0], [0.3, 0.08], [0.17, 0.33], [0.1, 0.8], [0.075, 0.82]], h = 0.985 + r() * 0.01
    for (let i = 0; i + 1 < s.length; i++) for (const k of [1, -1]) {
      const [za, ya] = s[i], [zb, yb] = s[i + 1]
      if (k > 0) g.quad(p, -h, ya, za, h, ya, za, h, yb, zb, -h, yb, zb, i ? 0.9 : 0.45, i ? 0.9 : 0.45, i ? 1 : 0.6)
      else g.quad(p, h, ya, -za, -h, ya, -za, -h, yb, -zb, h, yb, -zb, i ? 0.9 : 0.45, i ? 0.9 : 0.45, i ? 1 : 0.6)
    }
    g.quad(p, -h, 0.82, 0.075, h, 0.82, 0.075, h, 0.82, -0.075, -h, 0.82, -0.075)
    const end = s.map(([a, b]): Vec3 => [h, b, a]), rev = s.map(([a, b]): Vec3 => [h, b, -a]).reverse()
    g.poly(p, [...rev, ...end.slice(0)].map((_, i, a) => a[(i + 5) % a.length]).reverse(), 0.8)
    g.poly(p, [...rev, ...end].map((_, i, a) => a[(i + 5) % a.length]).map((q): Vec3 => [-h, q[1], q[2]]), 0.8)
    g.solid(-h, 0, -0.2, h, 0.82, 0.2)
  })
}

export function cone(g: Geo, r: Rand, x: number, z: number, y = 0) {
  const o = paint(MAT.METAL, 0xe0521c), w = paint(MAT.METAL, 0xf0efe9), a = r() * 6
  const make = () => {
    g.box(o, -0.19, 0, -0.19, 0.19, 0.035, 0.19, F.ALL, 0.6)
    const R = (h: number) => 0.14 - h * 0.155
    for (const [p, h0, h1] of [[o, 0.035, 0.24], [w, 0.24, 0.38], [o, 0.38, 0.52], [w, 0.52, 0.6], [o, 0.6, 0.73]] as [Paint, number, number][]) g.tube(p, [0, h0, 0], [0, h1, 0], R(h0), R(h1), 12, h1 === 0.73)
  }
  if (r() < 0.12) g.at(x, y + 0.16, z, a, make, 1, -1.42)
  else g.at(x, y, z, a, make)
}

export function pallet(g: Geo, r: Rand, x: number, z: number, yaw: number, y = 0, stack = 1) {
  g.at(x, y, z, yaw, () => {
    for (let k = 0; k < stack; k++) g.at(span(r, -0.03, 0.03), k * 0.144, span(r, -0.03, 0.03), span(r, -0.04, 0.04), () => {
      g.rnd = Math.floor(r() * 256)
      const t = shade(TIMBER, span(r, 0.65, 1))
      for (const Z of [-0.36, 0, 0.36]) { g.box(t, -0.6, 0, Z - 0.05, 0.6, 0.02, Z + 0.05, F.ALL, 0.4); for (const X of [-0.53, 0, 0.53]) g.box(t, X - 0.07, 0.02, Z - 0.05, X + 0.07, 0.1, Z + 0.05, F.SIDES, 0.5) }
      for (let i = 0; i < 7; i++) g.box(t, -0.6 + i * 0.184, 0.1, -0.4, -0.503 + i * 0.184, 0.122, 0.4)
    })
  })
}

/** Rubble skip, open, about 6 m long, partly filled. */
export function skip(g: Geo, r: Rand, x: number, z: number, yaw: number, colour = pick(r, [0x2f6d8f, 0xc9a227, 0x5a7a3f, 0x8d3a26]), fill = true) {
  g.rnd = Math.floor(r() * 256)
  const p = shade(paint(MAT.METAL, colour), 0.9), L = 2.8, W = 1.15, h = 1.55, t = 0.05
  g.at(x, 0, z, yaw, () => {
    const X0 = -L + 0.1, X1 = L - 0.6
    const side = (s: number, w: number, flip: boolean) => {
      const q: Vec3[] = [[X0, 0.18, s * w], [X1, 0.18, s * w], [L, h, s * w], [-L, h, s * w]]
      g.poly(p, s > 0 !== flip ? q : q.reverse(), 0.85)
    }
    for (const s of [1, -1]) {
      side(s, W, false); side(s, W - t, true)
      g.box(p, -L - 0.03, h, s > 0 ? W - 0.1 : -W - 0.04, L + 0.03, h + 0.08, s > 0 ? W + 0.04 : -W + 0.1)
      for (let i = 0; i < 7; i++) { const X = -L + 0.55 + i * 0.72; g.box(p, X, 0.25, s > 0 ? W : -W - 0.07, X + 0.08, h, s > 0 ? W + 0.07 : -W, F.ALL) }
      g.box(DARK, X0 + 0.2, 0, s * 0.5 - 0.06, X1, 0.18, s * 0.5 + 0.06, F.ALL, 0.4)
    }
    g.quad(p, X1, 0.18, W, X1, 0.18, -W, L, h, -W, L, h, W); g.quad(p, X0, 0.18, -W, X0, 0.18, W, -L, h, W, -L, h, -W)
    g.quad(p, L - 0.02, h, W, L - 0.02, h, -W, X1 - 0.02, 0.18, -W, X1 - 0.02, 0.18, W, 1, 1, 0.4); g.quad(p, -L + 0.02, h, -W, -L + 0.02, h, W, X0 + 0.02, 0.18, W, X0 + 0.02, 0.18, -W, 1, 1, 0.4)
    g.box(p, L, h, -W - 0.04, L + 0.08, h + 0.08, W + 0.04); g.box(p, -L - 0.08, h, -W - 0.04, -L, h + 0.08, W + 0.04)
    const n = 9, m = 5, P: Vec3[] = [], lvl = fill ? 1.25 : 0.3
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const e = 2.55 - (1.55 - lvl) * 0.35
      P.push([-e + (2 * e - 0.1) * (i / (n - 1)), lvl + (fill ? 0.35 * Math.sin((i / (n - 1)) * 3.14) * Math.sin((j / (m - 1)) * 3.14) + 0.1 * noise(i * 0.9, j * 0.9, 7) : 0), (W - t) * (1 - (2 * j) / (m - 1))])
    }
    g.sheet(n, m, P, () => paint(MAT.CONCRETE, 0xc4bbad, FLAG.BROKEN), () => 0.8)
    if (fill) for (let i = 0; i < 26; i++) rubble(g, r, span(r, -2, 1.8), lvl + 0.2, span(r, -0.8, 0.8), span(r, 0.06, 0.24))
    g.solid(-L, 0, -W, L, h, W)
  })
}

/** One irregular lump of concrete or brick. */
export function rubble(g: Geo, r: Rand, x: number, y: number, z: number, s: number, p = r() < 0.7 ? paint(MAT.CONCRETE, 0xdedad2, FLAG.BROKEN) : paint(MAT.BRICK, 0xffffff)) {
  g.rnd = Math.floor(r() * 256)
  const q = shade(p, span(r, 0.75, 1.05))
  g.at(x, y, z, r() * 6.28, () => {
    const a = s, b = s * span(r, 0.4, 0.9), c = s * span(r, 0.5, 0.95), j = () => span(r, 0.6, 1)
    const P: Vec3[] = [[-a * j(), -b * j(), c * j()], [a * j(), -b * j(), c * j()], [a * j(), -b * j(), -c * j()], [-a * j(), -b * j(), -c * j()], [-a * j(), b * j(), c * j()], [a * j(), b * j(), c * j()], [a * j(), b * j(), -c * j()], [-a * j(), b * j(), -c * j()]]
    for (const [i, k, l, m] of [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [3, 2, 1, 0]]) g.quad(q, ...P[i], ...P[k], ...P[l], ...P[m], 0.75, 0.75, 0.95)
  }, 1, span(r, -0.6, 0.6), span(r, -0.6, 0.6))
}

export function rubbleHeap(g: Geo, r: Rand, x: number, z: number, R: number, h: number, mat = paint(MAT.CONCRETE, 0xcfc5b4, FLAG.BROKEN), lumps = 90, y = 0) {
  const n = 25, m = 9, seed = Math.floor(r() * 1e4), P: Vec3[] = []
  const H = (a: number, f: number) => h * Math.pow(1 - f, 1.15) * (1 + 0.28 * noise(Math.cos(a) * 2.2 + 9, Math.sin(a) * 2.2 + f * 3, seed)) * (f > 0.98 ? 0 : 1)
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const a = ((i % (n - 1)) / (n - 1)) * Math.PI * 2, f = 1 - j / (m - 1), q = R * f * (1 + 0.14 * noise(Math.cos(a) * 1.7, Math.sin(a) * 1.7, seed + 5))
    P.push([x + Math.cos(a) * q, y + (j ? H(a, f) : -0.02), z - Math.sin(a) * q])
  }
  g.rnd = Math.floor(r() * 256)
  g.sheet(n, m, P, () => mat, (_, j) => (j ? 0.9 : 0.55), (i, j) => 0.9 + 0.16 * noise(i * 1.1, j * 1.3, seed))
  for (let i = 0; i < lumps; i++) {
    const a = r() * 6.28, f = Math.sqrt(r()) * 1.12
    rubble(g, r, x + Math.cos(a) * R * f, y + (f < 1 ? H(a, f) * 0.95 : 0.02), z - Math.sin(a) * R * f, span(r, 0.05, 0.13) * (1 + R * 0.12 * r()))
  }
  g.colliders.push({ c: g.world(x, y + h * 0.3, z), h: [R * 0.5, h * 0.3, R * 0.5], yaw: g.yaw })
}

export function hose(g: Geo, r: Rand, pts: [number, number][], colour = 0xc0392b, rad = 0.035) {
  const p = paint(MAT.FABRIC, colour), P: Vec3[] = []
  const at = (i: number) => pts[Math.min(pts.length - 1, Math.max(0, i))]
  for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k < 6; k++) {
    const t = k / 6, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    const f = (n: 0 | 1) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t)
    P.push([f(0), rad, f(1)])
  }
  P.push([pts.at(-1)![0], rad, pts.at(-1)![1]])
  g.pipe(p, P, rad, 6)
}

export function siteCabin(g: Geo, r: Rand, x: number, z: number, yaw: number, y = 0, colour = 0xdfe3e2) {
  g.rnd = Math.floor(r() * 256)
  const p = paint(MAT.METAL, colour), t = shade(p, 0.6), L = 3.03, W = 1.22, h = 2.6
  g.at(x, y, z, yaw, () => {
    g.box(p, -L, 0.12, -W, L, h - 0.1, W, F.SIDES, 0.75)
    g.box(t, -L - 0.03, 0.02, -W - 0.03, L + 0.03, 0.14, W + 0.03, F.ALL, 0.5); g.box(t, -L - 0.03, h - 0.12, -W - 0.03, L + 0.03, h, W + 0.03)
    for (const a of [-L, L - 0.1]) for (const b of [-W, W - 0.1]) g.box(t, a - (a < 0 ? 0.03 : -0.03), 0.12, b - (b < 0 ? 0.03 : -0.03), a + (a < 0 ? 0.1 : 0.13), h - 0.1, b + (b < 0 ? 0.1 : 0.13), F.SIDES, 0.7)
    g.box(shade(p, 0.85), -2.4, 0.16, W, -1.5, 2.2, W + 0.03); g.box(DARK, -1.64, 1.05, W + 0.03, -1.55, 1.09, W + 0.08)
    for (const X of [-0.6, 1.2]) { g.box(paint(MAT.METAL, 0xf2f2ee), X - 0.05, 0.95, W, X + 1.15, 2.05, W + 0.03); for (const q of [X, X + 0.57]) glazed(g, [[q, 1, W + 0.034], [q + 0.53, 1, W + 0.034], [q + 0.53, 2, W + 0.034], [q, 2, W + 0.034]]) }
    g.solid(-L, 0, -W, L, h, W)
  })
}

export function toilet(g: Geo, r: Rand, x: number, z: number, yaw: number) {
  const p = paint(MAT.METAL, 0x3f7fb5), w = paint(MAT.METAL, 0xe8e8e4)
  g.at(x, 0, z, yaw, () => {
    g.box(DARK, -0.58, 0, -0.6, 0.58, 0.12, 0.6, F.ALL, 0.5)
    g.soft(p, -0.55, 0.12, -0.55, 0.55, 2.1, 0.55, 0.05, 0.7)
    g.soft(w, -0.58, 2.1, -0.58, 0.58, 2.3, 0.58, 0.1)
    g.box(shade(p, 0.85), -0.42, 0.2, 0.55, 0.42, 1.98, 0.575); g.box(w, 0.28, 1.05, 0.575, 0.36, 1.16, 0.6)
  }, 1, 0, span(r, -0.01, 0.01))
}
export { CHROME, DARK, GLASS, TIMBER }
