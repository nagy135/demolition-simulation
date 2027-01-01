import type { Vec3 } from '../../../contracts'
import { rng } from '../../../math'
import { F, MAT, paint, shade, type Geo } from '../../geo'
import { Flat, black, blade, enamel, glass, half, metal, plain, silk, thin, wood } from './kit'

// Against the stone wall of the living room: an old sideboard with the keyboard, fir twigs in a vase and a carved one of green clay.
const wall = -3.868,
  front = -3.5,
  [L, R] = [3.235, 4.735],
  TOP = 0.7,
  dark = wood(0x4a3428),
  rail = paint(MAT.GRAIN_X, 0x4a3428),
  post = paint(MAT.GRAIN_Y, 0x453024),
  brass = metal(0x8f7547)

function cabinet(g: Geo) {
  const inside = plain(0x1d1310),
    w = R - L,
    bays = [0, 0.49, 1.01, w],
    [low, high] = [0.1, TOP - 0.052]
  g.at(L, 0, front, 0, () => {
    const back = wall - front
    // carcass: back, floor, the two ends with a sunk field, a wall at each side of the drawers
    g.box(inside, 0.02, low, back, w - 0.02, high, back + 0.015)
    g.box(dark, 0.01, low - 0.02, back, w - 0.01, low, -0.012)
    for (const x of [0, w - 0.024]) g.box(post, x, 0.02, back, x + 0.024, high, -0.002)
    for (const x of [-0.006, w - 0.0]) for (const [a, b, y, t] of [[back, back + 0.05, 0.1, high], [-0.052, -0.002, 0.1, high], [back + 0.05, -0.052, 0.1, 0.17], [back + 0.05, -0.052, high - 0.06, high]]) g.box(post, x, y, a, x + 0.006, t, b)
    for (const x of bays.slice(1, 3)) g.box(inside, x - 0.01, low, back, x + 0.01, high, -0.02)
    // plinth with a curved apron, feet, and a moulded top
    g.box(rail, 0.03, 0.03, -0.03, w - 0.03, low, -0.014)
    for (const x of [0.03, w - 0.03]) for (const z of [back + 0.03, -0.03]) g.lathe(dark, x, z, [[0.02, 0], [0.026, 0.012], [0.03, 0.03], [0.022, 0.045], [0.032, 0.07], [0.034, 0.1]], 18)
    g.box(rail, -0.004, high, back, w + 0.004, high + 0.018, 0.006)
    g.box(rail, -0.012, high + 0.018, back, w + 0.012, high + 0.03, 0.014)
    g.soft(dark, -0.024, high + 0.03, back, w + 0.024, TOP, 0.026, 0.007)
    for (const x of bays) g.box(post, Math.max(0, x - 0.021), low, -0.02, Math.min(w, x + 0.021), high, 0)
    g.box(rail, 0, high - 0.022, -0.02, w, high, -0.001)
    g.box(rail, 0, low - 0.004, -0.02, w, low + 0.02, -0.001)
    const pull = (x: number, y: number) => {
      g.box(brass, x - 0.03, y - 0.011, 0.006, x + 0.03, y + 0.011, 0.0085)
      for (const s of [-1, 1]) g.globe(brass, x + s * 0.022, y + 0.002, 0.011, 0.005)
      g.pipe(brass, Array.from({ length: 9 }, (_, i): Vec3 => [x - 0.022 * Math.cos((i * Math.PI) / 8), y - 0.02 * Math.sin((i * Math.PI) / 8), 0.013]), 0.0026, 8)
    }
    // glazed doors at both ends. Glass over glasses would only turn milky: bars, and what stands behind them
    for (const k of [0, 2]) {
      const [a, b] = [bays[k] + 0.024, bays[k + 1] - 0.024],
        [y, t] = [low + 0.024, high - 0.026],
        s = 0.036
      for (const u of [a, b - s]) g.box(post, u, y, -0.018, u + s, t, 0.006)
      for (const v of [y, t - s]) g.box(rail, a + s, v, -0.018, b - s, v + s, 0.0055)
      for (const u of [1 / 3, 2 / 3]) g.box(post, a + (b - a) * u - 0.005, y + s, -0.012, a + (b - a) * u + 0.005, t - s, 0.002)
      g.box(rail, a + s, (y + t) / 2 - 0.005, -0.012, b - s, (y + t) / 2 + 0.005, 0.0015)
      g.globe(brass, k ? a + 0.018 : b - 0.018, (y + t) / 2, 0.016, 0.009)
      g.box(dark, a - 0.01, 0.355, back + 0.015, b + 0.01, 0.37, -0.03)
      for (let i = 0; i < 12; i++) {
        const shelf = i < 6 ? low : 0.37,
          x = a + 0.05 + (i % 6) * 0.068 + 0.01 * (i % 2),
          z = -0.1 - 0.08 * (i % 2)
        if (k === 0 || i % 3) {
          if (i < 6) g.lathe(glass, x, z, [[0.027, shelf], [0.03, shelf + 0.006], [0.034, shelf + 0.13], [0.031, shelf + 0.13], [0.027, shelf + 0.012], [0, shelf + 0.011]], 20)
          else g.lathe(glass, x, z, [[0.026, shelf], [0.004, shelf + 0.006], [0.004, shelf + 0.07], [0.028, shelf + 0.1], [0.032, shelf + 0.14], [0.026, shelf + 0.175]], 20)
        } else g.lathe(enamel(i % 2 ? 0xd8d2c4 : 0xa9b9bd), x, z, [[0.022, shelf], [0.034, shelf + 0.02], [0.038, shelf + 0.055], [0.034, shelf + 0.055], [0.02, shelf + 0.012], [0, shelf + 0.01]], 22)
      }
    }
    // three drawers between them, each a raised field in a frame
    const rows = 3,
      step = (high - 0.026 - low - 0.024) / rows
    for (let i = 0; i < rows; i++) {
      const [a, b, y] = [bays[1] + 0.024, bays[2] - 0.024, low + 0.024 + i * step],
        t = y + step - 0.005
      g.box(rail, a, y, -0.018, b, t, 0.002)
      g.box(rail, a + 0.018, y + 0.018, 0.002, b - 0.018, t - 0.018, 0.0065)
      for (const [A, B, p, q] of [[a + 0.011, b - 0.011, y + 0.011, y + 0.015], [a + 0.011, b - 0.011, t - 0.015, t - 0.011]]) g.box(shade(rail, 0.62), A, p, 0.002, B, q, 0.0026, F.PZ)
      for (const u of [0.25, 0.75]) pull(a + (b - a) * u, (y + t) / 2 + 0.008)
    }
  })
}

/** A keyboard of five octaves with a book on its stand. It faces +z; the origin lies at its left front corner. */
function keyboard(g: Geo, w: number) {
  const shell = plain(0x1b1b1f),
    d = -0.33
  g.soft(shell, 0, 0.006, d, w, 0.052, 0, 0.01)
  g.at(0, 0.05, d, 0, () => g.soft(shell, 0, -0.01, 0, w, 0.036, 0.17, 0.012), 1, 0, 0.1)
  for (const x of [0.06, w - 0.06]) for (const z of [-0.04, d + 0.04]) g.tube(black, [x, 0, z], [x, 0.008, z], 0.012, 0.012, 14)
  // keys
  const [a, b, white] = [0.032, w - 0.032, 36],
    k = (b - a) / white
  g.box(plain(0x0c0c0e), a - 0.004, 0.04, -0.158, b + 0.004, 0.0535, -0.006)
  for (let i = 0; i < white; i++) g.box(enamel(0xf7f5ee), a + i * k + 0.0006, 0.045, -0.15, a + (i + 1) * k - 0.0006, 0.062, -0.008)
  for (let i = 0; i < white - 1; i++) if (i % 7 !== 2 && i % 7 !== 6) g.box(enamel(0x101014), a + (i + 1) * k - 0.0055, 0.06, -0.15, a + (i + 1) * k + 0.0055, 0.0715, -0.062)
  for (const x of [0.006, w - 0.03]) g.soft(shell, x, 0.045, -0.155, x + 0.024, 0.066, -0.004, 0.004)
  // panel: speakers, display, rows of buttons, two dials
  g.at(0, 0.0865, d, 0, () => {
    for (const x of [0.03, w - 0.18]) for (let i = 0; i < 9; i++) g.box(plain(0x09090b), x, 0.0002, 0.03 + i * 0.012, x + 0.15, 0.001, 0.036 + i * 0.012, F.PY)
    g.box(enamel(0x20303a), w * 0.43, 0.0002, 0.05, w * 0.57, 0.0016, 0.1)
    g.box(paint(MAT.GLOW, 0x6fb3c9), w * 0.44, 0.0016, 0.056, w * 0.56, 0.002, 0.094, F.PY)
    for (let j = 0; j < 3; j++) for (let i = 0; i < 16; i++) if (Math.abs(i - 7.5) > 2.6) g.box(plain((i + j) % 6 ? 0x8b9196 : 0xb9473c), w * 0.24 + i * w * 0.0335, 0.0002, 0.05 + j * 0.024, w * 0.24 + i * w * 0.0335 + 0.016, 0.0036, 0.06 + j * 0.024)
    for (const x of [0.205, 0.225]) g.tube(metal(0x9a9ea2), [w * x, 0, 0.13], [w * x, 0.01, 0.13], 0.008, 0.007, 18)
  }, 1, 0, 0.1)
  // open book leaning on the stand
  g.at(w * 0.5, 0.088, d + 0.06, 0, () => {
    g.box(shell, -0.2, 0, -0.008, 0.2, 0.2, -0.003)
    g.box(shell, -0.2, 0, -0.004, 0.2, 0.012, 0.022)
    for (const s of [-1, 1]) {
      const P: Vec3[] = []
      for (let j = 0; j < 2; j++) for (let i = 0; i < 8; i++) {
        const u = s < 0 ? -1 + i / 7 : i / 7
        P.push([u * 0.165, 0.012 + j * 0.232, 0.004 + 0.016 * Math.sin(Math.abs(u) * 2.4) * (1 - 0.3 * Math.abs(u))])
      }
      g.sheet(8, 2, P, () => thin(plain(s < 0 ? 0xf1ecdd : 0xdfe7ee)))
      for (let m = 0; m < 5; m++)
        for (let l = 0; l < 5; l++) {
          const y = 0.212 - m * 0.041 - l * 0.0042,
            at = (u: number, v: number): Vec3 => [s * u * 0.165, v, 0.0052 + 0.016 * Math.sin(u * 2.4) * (1 - 0.3 * u)]
          for (let i = 0; i < 5; i++) {
            const [u, v] = [0.1 + i * 0.165, 0.1 + (i + 1) * 0.165]
            g.poly(plain(0x6a6660), s < 0 ? [at(v, y), at(u, y), at(u, y + 0.0009), at(v, y + 0.0009)] : [at(u, y), at(v, y), at(v, y + 0.0009), at(u, y + 0.0009)])
          }
        }
    }
  }, 1, 0, -0.3)
}

/** Fir twigs, curled willow and a few baubles in a tall brown vase. */
function twigs(g: Geo) {
  const r = rng(271),
    clay = enamel(0x3a211b),
    needle = [0x4b7a42, 0x649257, 0x3c6636].map(c => thin(plain(c)))
  g.lathe(clay, 0, 0, [[0.05, 0], [0.055, 0.006], [0.055, 0.07]], 32)
  g.lathe(enamel(0x5a2c20), 0, 0, [[0.055, 0.07], [0.055, 0.15]], 32)
  g.lathe(clay, 0, 0, [[0.055, 0.15], [0.056, 0.208], [0.052, 0.212], [0.048, 0.205], [0.046, 0.14], [0, 0.14]], 32)
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4,
      l = 0.17 + 0.14 * r(),
      lift = 0.25 + 0.75 * ((i * 0.37) % 1),
      // nothing grows into the stone behind it
      dir: Vec3 = [Math.cos(a), lift, Math.sin(a) * (Math.sin(a) < 0 ? 0.3 : 0.75)],
      n = Math.hypot(...dir),
      base: Vec3 = [0.022 * Math.cos(a), 0.19, 0.022 * Math.sin(a)],
      p = (t: number): Vec3 => [base[0] + (dir[0] / n) * l * t, base[1] + (dir[1] / n) * l * t - 0.05 * t * t * (1.2 - lift), base[2] + (dir[2] / n) * l * t]
    const spray = (q: (t: number) => Vec3, m: number, long: number) => {
      for (let k = 0; k < 4; k++) g.tube(plain(0x5b4431), q(k / 4), q((k + 1) / 4), 0.0024 - k * 0.0004, 0.002 - k * 0.0004, 5, false)
      for (let k = 2; k < m; k++) {
        const t = k / m,
          c = q(t),
          e = q(Math.min(1, t + 0.05)),
          u = e.map((v, j) => v - c[j]),
          s = Math.hypot(...u) || 1,
          f = u.map(v => v / s),
          side: Vec3 = [-f[2], 0, f[0]],
          turn = k * 2.1,
          o: Vec3 = [side[0] * Math.cos(turn), Math.sin(turn) * 0.8, side[2] * Math.cos(turn)],
          h = long * (1 - 0.45 * t),
          tip = c.map((v, j) => v + (o[j] * 0.85 + f[j] * 0.6) * h) as Vec3
        for (const w of [0.0019]) g.poly(needle[k % 3], [[c[0] - f[0] * w, c[1] - f[1] * w, c[2] - f[2] * w], [c[0] + f[0] * w, c[1] + f[1] * w, c[2] + f[2] * w], tip])
      }
    }
    spray(p, 92, 0.024)
    for (const s of [-1, 1]) {
      const o = p(0.4 + 0.12 * s * 0.5),
        [x, z] = [dir[0] * 0.7 - s * dir[2] * 0.8, dir[2] * 0.7 + s * dir[0] * 0.8 * (dir[2] + s * dir[0] < 0 ? 0.3 : 1)]
      spray(t => [o[0] + x * l * 0.42 * t, o[1] + (dir[1] / n) * l * 0.3 * t - 0.02 * t * t, o[2] + Math.max(-0.1, z * l * 0.42 * t)], 60, 0.02)
    }
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9,
      h = 0.36 + 0.16 * r(),
      c = 0.05 + 0.1 * r()
    g.pipe(plain(0x7c6a4a), Array.from({ length: 12 }, (_, k): Vec3 => {
      const t = k / 11
      return [0.02 * Math.cos(a) + c * Math.cos(a) * t + 0.018 * Math.sin(k * 1.5 + i), 0.18 + h * t, Math.max(-0.11, 0.02 * Math.sin(a) + c * Math.sin(a) * t + 0.014 * Math.cos(k * 1.5 + i))]
    }), 0.0021, 5)
  }
  for (const [x, y, z, c] of [[0.05, 0.4, 0.05, 0xb3272d], [-0.08, 0.3, 0.09, 0xd4b25c], [0.13, 0.27, 0.06, 0xb3272d], [-0.14, 0.26, 0.03, 0xdcdfe2]]) {
    g.globe(c === 0xd4b25c ? metal(c) : enamel(c), x, y, z, 0.014)
    g.tube(metal(0xc9b27a), [x, y + 0.013, z], [x, y + 0.03, z], 0.0012, 0.0012, 5)
  }
}

/** Green clay with deep folds that wind around it. */
function carved(g: Geo) {
  const n = 64,
    m = 30,
    P: Vec3[] = [],
    light: number[] = []
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      const t = j / m,
        a = (i / n) * 6.2832,
        r = 0.052 + 0.03 * Math.sin(0.35 + t * 2.1) - 0.012 * Math.exp(-(((t - 0.1) / 0.06) ** 2)) + (t > 0.95 ? 0.006 : 0),
        wave = Math.sin(a * 4 + 5 * Math.sin(t * 5.2) + t * 3) * Math.sin(t * 15 + 1.4 * Math.sin(a * 3)),
        deep = Math.min(1, t * 6) * Math.min(1, (1 - t) * 7)
      P.push([(r + 0.0095 * wave * deep) * Math.cos(-a), t * 0.25, (r + 0.0095 * wave * deep) * Math.sin(-a)])
      light.push(1 + 0.32 * wave * deep)
    }
  g.sheet(n + 1, m + 1, P, () => enamel(0x6f7638), (i, j) => Math.min(1, 0.72 + 0.28 * light[j * (n + 1) + i]), (i, j) => light[j * (n + 1) + i])
  g.lathe(enamel(0x3f4422), 0, 0, [[0.07, 0.25], [0.062, 0.25], [0.058, 0.12], [0, 0.11]], 32)
}

/** Long stiff leaves, banded, in a bowl on a white column. */
function snake(g: Geo) {
  const stone = plain(0xd8d3c8)
  g.lathe(stone, 0, 0, [[0.085, 0], [0.085, 0.03], [0.062, 0.05], [0.055, 0.08], [0.052, 0.56], [0.062, 0.6], [0.082, 0.62], [0.082, 0.65], [0, 0.65]], 28)
  g.lathe(plain(0xb8b2a2), 0, 0, [[0.045, 0.651], [0.085, 0.69], [0.094, 0.735], [0.086, 0.735], [0.074, 0.72], [0, 0.718]], 30)
  const r = rng(7)
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4,
      h = 0.17 + 0.17 * r(),
      c = 0.012 + 0.03 * r(),
      l = 0.03 + 0.055 * r()
    blade(g, plain([0x4c6b45, 0x5f7d50, 0x3d5a3a][i % 3]), [c * Math.cos(a), 0.715, c * Math.sin(a)], [(c + l * 0.3) * Math.cos(a), 0.715 + h * 0.6, (c + l * 0.3) * Math.sin(a)], [(c + l) * Math.cos(a), 0.715 + h, (c + l) * Math.sin(a)], 0.014)
  }
}

export function sideboard(f: Flat) {
  f.trim(3.98, 0.4, -3.9, cabinet)
  f.trim(3.98, 0.8, -3.9, g => {
    g.thing(() => g.at(3.43, TOP, -3.69, 0.3, () => twigs(g)))
    g.thing(() => g.at(3.625, TOP, -3.69, 0, () => carved(g)))
    g.thing(() => g.at(3.745, TOP, -3.505, 0, () => keyboard(g, 0.95)))
    // little sensor for the air, and a runner of cloth below the vases
    g.thing(() => g.at(3.3, TOP, -3.545, 0.2, () => {
      g.soft(black, -0.026, 0, -0.012, 0.026, 0.05, 0.008, 0.004)
      g.box(paint(MAT.GLOW, 0xbfd6e6), -0.021, 0.005, 0.008, 0.021, 0.045, 0.0086, F.PZ)
    }, 1, 0, -0.12))
    g.box(silk(0x5b2f28), 3.34, TOP, -3.8, 3.71, TOP + 0.0018, -3.6)
    g.thing(() => g.at(4.852, 0, -3.77, half, () => snake(g)))
  })
  f.block(3.2, -3.942, 4.95, -3.46)
}
