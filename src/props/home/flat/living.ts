import { rng } from '../../../math'
import type { Vec3 } from '../../../contracts'
import { F, Geo, MAT, paint, shade, type Paint } from '../../geo'
import {
  Flat,
  ball,
  black,
  bottle,
  chalk,
  digits,
  enamel,
  glass,
  glow,
  half,
  HEIGHT,
  honey,
  ivory,
  leaf,
  metal,
  mug,
  oak,
  plain,
  plant,
  radiator,
  silk,
  steel,
  stone,
  thin,
  walnut,
  wenge,
  wood,
} from './kit'
import { HEARTH } from './index'
import { FRONT } from './pantry'
import { pillow, recliner } from './soft'

// Pleated curtains, radiator and potted plants under the mullioned windows.
function windowSeat(f: Flat, x: number, z: number, yaw: number, width: number, bedroom = false) {
  f.trim(x, 1.3, z, g =>
    g.at(x, 0, z, yaw, () => {
      const w = width / 2,
        cloth = silk(bedroom ? 0x91857c : 0xe7d2bd)
      g.box(oak, -w - 0.035, 1.01, -0.08, w + 0.035, 1.044, 0.196)
      radiator(g, 0, 0.147, 0, width - 0.11)
      g.tube(steel, [-w - 0.27, 2.526, 0.2], [w + 0.27, 2.526, 0.2], 0.013)
      for (const s of [-1, 1]) {
        for (let i = 0; i < 9; i++) {
          const a = s * (w - 0.094 + 0.038 * i),
            b = a + s * 0.048
          g.tube(shade(cloth, 0.86 + (i % 3) * 0.055), [b, bedroom ? 0.072 : 0.95, 0.235 + 0.027 * (i % 2)], [a, 2.471, 0.232], 0.037, 0.028, 8, true, 0.78)
          g.tube(walnut, [a, 2.438, 0.221], [a, 2.534, 0.204], 0.009)
        }
      }
      for (let i = 0; i < (bedroom ? 2 : 5); i++) plant(g, (i - 1.72) * width * 0.123, 1.044, 0.102, 0.61 + (i % 3) * 0.125, i === 1)
    })
  )
}

// A quilt drawn over the corners of a mattress. The ridges taper off at the foot.
function quilt(g: Geo) {
  const p: Vec3[] = [],
    nx = 37,
    nz = 49
  const blue = silk(0x41819c),
    stripe = silk(0x508fa8)
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const u = i / (nx - 1),
        v = j / (nz - 1),
        edge = Math.max(0, Math.abs(v - 0.5) - 0.414)
      const drop = Math.max(0, u - 0.94) * 3.9 + edge * 3
      const fold = 0.021 * Math.sin(u * 19 + v * 9) + 0.013 * Math.sin(v * 46 + u * 7) + 0.009 * Math.sin(u * 72 + v * 27)
      p.push([
        -4.48 + Math.min(u, 0.94) * 1.811 + 0.083 * Math.cos(17 * v) * (1 - u),
        0.654 + fold - drop + 0.054 * Math.exp(-((u - 0.065) ** 2) * 174),
        -1.98 + Math.min(0.414, Math.max(-0.414, 0.5 - v)) * 2.168 + 0.015 * Math.sin(35 * u),
      ])
    }
  g.sheet(
    nx,
    nz,
    p,
    (_, j) => (j % 3 ? blue : stripe),
    (_, j) => (j === 0 || j === nz - 1 ? 0.75 : 1)
  )
}

export function bedroom(f: Flat) {
  windowSeat(f, -2.42, -0.35, Math.PI, 2.2, true)
  f.item(
    -4.89,
    -2.856,
    -2.78,
    -1.107,
    0.583,
    g => {
      g.box(wenge, -4.88, 0.085, -2.86, -2.8, 0.384, -1.1)
      g.soft(silk(0xf8efe4), -4.792, 0.315, -2.85, -2.785, 0.556, -1.108, 0.079, 0.76)
      g.box(walnut, -4.916, 0.2, -2.976, -4.838, 1.287, -0.995)
      for (let i = 0; i < 13; i++) g.box(wenge, -4.844, 0.605 + i * 0.051, -2.944, -4.79, 0.641 + i * 0.051, -1.022)
      for (const z of [-2.4, -1.54]) {
        g.at(
          -4.615,
          0.707,
          z,
          0,
          () => {
            cushion(g, silk(z < -2 ? 0x694e4d : 0x6292a7), 0.472, 0.232, 0.779, 0.51)
          },
          1,
          -0.38
        )
      }
      quilt(g)
    },
    0,
    'cloth'
  )
  f.trim(-4.92, 1.36, -1.98, g => {
    for (const z of [-3.88, -1]) {
      stone(g, -4.86, z + 0.88, half, 0.88, 1.12, true)
      g.box(ivory, -4.935, 1.12, z, -4.767, 1.158, z + 0.88)
      g.box(wenge, -4.82, 0.095, z + 0.22, -4.44, 0.507, z + 0.652)
      g.tube(steel, [-4.615, 0.505, z + 0.46], [-4.615, 0.82, z + 0.46], 0.017)
      g.tube(chalk, [-4.615, 0.762, z + 0.46], [-4.615, 0.907, z + 0.46], 0.108, 0.06)
      plant(g, -4.855, 1.159, z + 0.43, 0.69, true)
    }
    // A flush backing panel closes the little side light behind the headboard, retaining its exterior frame.
    g.box(paint(MAT.WALL, 0xc2e0d6), -4.953, 1.28, -2.712, -4.942, 2.32, -1.69)
    g.box(chalk, -4.939, 1.491, -2.492, -4.913, 2.371, -1.486)
    for (let i = 0; i < 47; i++) {
      const t = i * 0.38,
        point = (a: number): Vec3 => [-4.907, 1.934 + 0.285 * Math.sin(a) + 0.045 * Math.sin(a * 7), -2 + 0.306 * Math.cos(a * 1.41)]
      g.tube(wenge, point(t), point(t + 0.38), 0.003, 0.003, 4)
    }
  })
  f.block(-4.94, -3.67, -4.44, -3.2)
  f.block(-4.94, -1, -4.44, -0.35)
  // Cream wardrobe framed in dark wood: a short run beside the door, then across the corner to the chest of drawers
  const TALL = 2.698,
    LEFT = -2.2,
    BEND = -1.74,
    SIDE = -1.4,
    DEEP = -3.38,
    NEAR = -2.87
  const doors = (g: Geo, x: number, z: number, X: number, Z: number, n: number) => {
    const long = Math.hypot(X - x, Z - z),
      w = long / n
    g.at(x, 0, z, Math.atan2(z - Z, X - x), () => {
      g.box(wenge, 0, 0, -0.03, long, TALL - 0.07, 0)
      for (let i = 0; i < n; i++) {
        const a = w * i
        for (let k = 0; k < 4; k++) g.box(chalk, a + 0.013, 0.102 + k * 0.632, 0, a + w - 0.012, 0.712 + k * 0.632, 0.016, F.ALL, 0.91)
        const u = n > 1 && i % 2 ? a + 0.03 : a + w - 0.03
        g.box(steel, u - 0.012, 1.285, 0.014, u + 0.012, 1.45, 0.046)
      }
    })
  }
  f.item(LEFT, -3.93, -0.99, DEEP, TALL, g => {
    g.box(wenge, LEFT, 0, -3.93, BEND, TALL - 0.07, DEEP - 0.005)
    doors(g, LEFT, DEEP, BEND, DEEP, 1)
    doors(g, BEND, DEEP, SIDE, NEAR, 2)
    // the board on top follows the fronts and carries small lamps
    const y = TALL - 0.07,
      edge: [number, number][] = [
        [BEND + 0.03, DEEP + 0.05],
        [SIDE - 0.05, NEAR],
        [-0.99, NEAR],
        [-0.99, -3.93],
        [LEFT, -3.93],
        [LEFT, DEEP + 0.05],
      ]
    g.poly(wenge, edge.map(([x, z]): Vec3 => [x, TALL, z]))
    g.poly(wenge, edge.map(([x, z]): Vec3 => [x, y, z]).reverse())
    edge.forEach(([x, z], i) => {
      const [X, Z] = edge[(i + 1) % edge.length]
      g.poly(wenge, [
        [x, y, z],
        [X, y, Z],
        [X, TALL, Z],
        [x, TALL, z],
      ])
    })
  })
  f.item(SIDE, DEEP, -0.99, NEAR, TALL - 0.08, g => g.box(wenge, SIDE, 0, DEEP, -0.99, TALL - 0.08, NEAR))
  f.block(BEND + 0.1, DEEP, SIDE, -3.13)
  // yellow flowers in a meadow, between the door and the wardrobe
  f.trim(-2.58, 1.8, -3.93, g => {
    const [x0, y0, x1, y1] = [-2.82, 1.62, -2.36, 1.98],
      r = rng(61)
    g.box(plain(0xb9c9b0), x0, y0, -3.94, x1, y1, -3.915)
    for (let i = 0; i < 9; i++) g.box(plain([0xc9d6cf, 0xbfd2cb, 0xc6cf9f, 0xd2cf86, 0xb4bd78, 0x97a45f, 0x7e8f4d, 0x66793f, 0x53663a][i]), x0, y1 - (i + 1) * 0.04, -3.916, x1, y1 - i * 0.04, -3.9146, F.PZ)
    for (let i = 0; i < 70; i++) {
      const x = x0 + 0.015 + r() * 0.43,
        h = 0.06 + r() * 0.2,
        d = (r() - 0.5) * 0.05
      g.tube(plain([0x4f6434, 0x6d7f3f, 0x889a55][i % 3]), [x, y0 + 0.004, -3.9135], [Math.max(x0 + 0.005, Math.min(x1 - 0.005, x + d)), y0 + h, -3.9135], 0.0016, 0.0008, 4)
    }
    for (let i = 0; i < 34; i++) {
      const x = x0 + 0.03 + r() * 0.4,
        y = y0 + 0.07 + r() * 0.24,
        s = 0.007 + r() * 0.012
      g.tube(plain(i % 7 ? [0xf0c62a, 0xe9b51e, 0xf6dc62][i % 3] : 0x7fb0b4), [x, y, -3.9145], [x, y, -3.912 + i * 0.0001], s, s * 0.6, 8)
    }
  })
  f.item(-1.388, -2.846, -0.994, -1.954, 1.04, g => {
    // five white drawers in a dark frame, a shallow one behind glass on top
    g.at(-1.391, 0, -2.4, -half, () => {
      const w = 0.446
      g.box(wenge, -w, 0, -0.393, w, 1.03, -0.012)
      for (const x of [-w, w - 0.026]) g.box(wenge, x, 0, -0.02, x + 0.026, 1.03, 0)
      for (let i = 0; i < 7; i++) {
        const y = i < 6 ? 0.045 + i * 0.163 : 1.004
        g.box(wenge, -w + 0.026, y, -0.02, w - 0.026, y + 0.026, 0)
        if (i < 5) g.box(ivory, -w + 0.029, y + 0.029, -0.02, w - 0.029, y + 0.16, -0.004, F.ALL, 0.94)
      }
      g.box(enamel(0x8fa6b4), -w + 0.026, 0.886, -0.02, w - 0.026, 1.004, -0.005)
    })
    g.box(wenge, -1.402, 1.03, -2.856, -0.975, 1.053, -1.944)
    g.box(plain(0x19191b), -1.054, 1.36, -2.847, -0.974, 1.976, -1.96)
    g.box(enamel(0x0b0c0e), -1.0565, 1.38, -2.823, -1.052, 1.949, -1.982, F.NX)
    plant(g, -1.195, 1.053, -2.64, 0.806, true)
    g.box(black, -1.317, 1.054, -2.127, -1.226, 1.141, -1.977)
    g.at(-1.3175, 1.074, -2.112, -half, () => digits(g, paint(MAT.GLOW, 0xfe165b), 0, 0, 0, 0.05, '12:58'))
  })
  // the door to the lounge opens into this room, against the big plant in the corner
  f.trim(-0.97, 1.11, -1.321, g => g.at(-0.99, 0, -1.0, Math.PI - 0.12, () => leaf(g, wenge, 0.87, 2.04)))
  f.block(-1.87, -1.13, -0.97, -0.97)
  f.trim(-1.24, 0, -0.676, g => plant(g, -1.42, 0, -0.6, 2.2))
  f.block(-1.62, -0.8, -1.22, -0.35)
}

// A fir on a steel foot. Every bough carries twigs, every twig two rows of needles.
function tree(g: Geo) {
  const r = rng(731)
  for (let i = 0; i < 4; i++)
    g.at(0, 0, 0, i * half + 0.4, () =>
      g.pipe(
        black,
        [
          [0, 0.2, 0],
          [0.1, 0.12, 0],
          [0.22, 0.03, 0],
          [0.27, 0.012, 0],
        ],
        0.011,
        10
      )
    )
  g.tube(walnut, [0, 0.02, 0], [0, 2.2, 0], 0.026, 0.006, 12)
  const greens = [0x24503a, 0x2f5f3c, 0x1c4632, 0x3a6b42].map(c => thin(paint(MAT.FOLIAGE, c)))
  const twig = (a: Vec3, b: Vec3, wide: number, n: number) => {
    const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      l = Math.hypot(...d),
      flat = Math.hypot(d[0], d[2]) || 1,
      sx = -d[2] / flat,
      sz = d[0] / flat,
      p = greens[Math.floor(r() * 4)]
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        w = wide * (1.05 - 0.62 * t) * (0.8 + 0.4 * r()),
        x = a[0] + d[0] * t,
        y = a[1] + d[1] * t,
        z = a[2] + d[2] * t,
        k = 0.0052 + (0.2 * l) / n
      for (const s of [-1, 1]) {
        const up = (r() - 0.25) * w * 0.8,
          ex = x + sx * s * w + (d[0] / l) * w * 0.75,
          ez = z + sz * s * w + (d[2] / l) * w * 0.75
        g.poly(p, [
          [x - (d[0] / l) * k, y, z - (d[2] / l) * k],
          [x + (d[0] / l) * k, y, z + (d[2] / l) * k],
          [ex, y + up + (d[1] / l) * w * 0.75, ez],
        ])
      }
    }
  }
  for (let j = 0; j < 20; j++) {
    const y = 0.3 + j * 0.094,
      radius = 0.6 * (1 - j / 21.4),
      n = Math.max(6, 19 - j)
    for (let i = 0; i < n; i++) {
      const l = radius * (0.86 + 0.24 * r())
      g.at(0, y + 0.05 * r(), 0, (i * 6.283) / n + j * 0.9 + 0.2 * r(), () => {
        const lift = 0.02 + 0.009 * j,
          at = (t: number): Vec3 => [l * t, lift * t - l * 0.3 * t * (1 - t) - l * 0.1 * t + 0.05 * (1 - t), 0],
          tip = at(1)
        g.pipe(walnut, [at(0), at(0.4), at(0.75), tip], 0.0035, 5)
        twig(at(0.12), at(0.6), 0.05, 13)
        twig(at(0.55), tip, 0.045, 13)
        for (const [t, s] of [
          [0.3, 1],
          [0.42, -1],
          [0.55, 1],
          [0.68, -1],
          [0.8, 1],
          [0.9, -1],
        ]) {
          const [x, h] = at(t),
            q = l * 0.42 * (1.15 - t * 0.7)
          twig([x, h, 0], [x + q * 0.75, h - q * 0.1, s * q * 0.72], 0.04, 11)
        }
        if ((i + j * 2) % 4 === 0) {
          const c = [enamel(0xbb2530), ivory, metal(0xe0b45c), steel][Math.floor(r() * 4)],
            size = 0.026 + r() * 0.012,
            [x, h] = at(0.9)
          g.tube(honey, [x, h, 0], [x, h - 0.022, 0], 0.001, 0.001, 4)
          g.tube(honey, [x, h - 0.03, 0], [x, h - 0.02, 0], 0.006, 0.006, 8)
          ball(g, c, x, h - 0.028 - size, 0, size)
        }
      })
    }
  }
  // lights on a thin wire that winds upwards
  const wire = (i: number): Vec3 => {
    const a = i * 0.29,
      radius = 0.54 * (1 - i / 151)
    return [Math.cos(a) * radius, 0.38 + i * 0.0128, Math.sin(a) * radius]
  }
  for (let i = 0; i < 138; i++) {
    g.tube(wenge, wire(i), wire(i + 1), 0.0012, 0.0012, 3)
    if (i % 2) ball(g, glow, ...wire(i), 0.0055)
  }
  // a pointed glass top
  g.lathe(
    enamel(0xb82235),
    0,
    0,
    [
      [0.014, 2.14],
      [0.016, 2.18],
      [0.04, 2.21],
      [0.05, 2.245],
      [0.038, 2.285],
      [0.014, 2.32],
      [0.007, 2.38],
      [0.001, 2.47],
    ],
    24
  )
}

// A rounded cushion with a pinched seam around the middle. Sampling in latitude gives smooth highlights
// along the corners, even at arm's length.
function cushion(g: Geo, c: Paint, w: number, h: number, d: number, round = 0.42) {
  const mesh: Vec3[] = [],
    n = 32,
    m = 16
  const soft = (v: number) => Math.sign(v) * Math.abs(v) ** round
  for (let j = 0; j <= m; j++) {
    const t = Math.PI * (j / m - 0.5),
      k = soft(Math.cos(t)) * (j === m / 2 ? 0.985 : 1)
    for (let i = 0; i <= n; i++) {
      const a = (i * Math.PI * 2) / n
      mesh.push([w * k * soft(Math.cos(a)) * 0.5, h * soft(Math.sin(t)) * 0.5, -d * k * soft(Math.sin(a)) * 0.5])
    }
  }
  g.sheet(
    n + 1,
    m + 1,
    mesh,
    () => c,
    (_, j) => (j === m / 2 ? 0.78 : 0.68 + 0.32 * Math.min(1, j / (m / 2)))
  )
}

/** Two white plates on three legs that run on castors, with a mug. */
function sideTable(g: Geo, x: number, z: number) {
  for (const y of [0.165, 0.6]) {
    g.tube(enamel(0xf3f4f2), [x, y, z], [x, y + 0.012, z], 0.238, 0.238, 56)
    g.tube(steel, [x, y - 0.012, z], [x, y - 0.001, z], 0.232, 0.232, 56)
  }
  for (let i = 0; i < 3; i++) {
    const a = 0.5 + i * 2.094,
      c = x + 0.241 * Math.cos(a),
      s = z + 0.241 * Math.sin(a),
      at = (d: number, y: number): Vec3 => [c - d * Math.sin(a), y, s + d * Math.cos(a)]
    g.tube(steel, [c, 0.07, s], [c, 0.632, s], 0.009, 0.009, 14)
    g.tube(black, at(-0.013, 0.036), at(0.013, 0.036), 0.035, 0.035, 26)
    g.tube(steel, at(-0.0145, 0.036), at(0.0145, 0.036), 0.012, 0.012, 16)
    for (const d of [-0.017, 0.017]) g.tube(steel, at(d, 0.03), at(d * 0.5, 0.078), 0.004, 0.004, 8)
  }
  mug(g, enamel(0x6f8576), x + 0.06, 0.612, z + 0.05, 0.095, 0.043, 2.2)
}

function throwBlanket(g: Geo, c: Paint) {
  const points: Vec3[] = []
  const rows = [
    [0.72, -0.635],
    [0.93, -0.629],
    [0.973, -0.738],
    [0.971, -0.911],
    [0.903, -0.98],
    [0.497, -1.057],
    [0.463, -1.127],
  ]
  for (const [y, z] of rows)
    for (let i = 0; i <= 40; i++) {
      const u = i / 40
      points.push([2.46 + u * 0.58 + 0.033 * Math.cos(y * 7), y + 0.014 * Math.sin(13 * u), z + 0.017 * Math.sin(u * 44) + 0.004 * Math.sin(u * 97)])
    }
  g.sheet(
    41,
    rows.length,
    points,
    () => c,
    i => 0.86 + 0.13 * Math.cos(i * 1.12)
  )
  for (let i = 0; i < 41; i++) {
    const [x, y, z] = points[points.length - 41 + i]
    g.tube(c, [x, y, z], [x + 0.009, y - 0.057, z - 0.018], 0.004, 0.003, 4)
  }
}

function seat(g: Geo, c: Paint, w: number) {
  g.soft(shade(c, 0.78), -w / 2, 0.083, -0.43, w / 2, 0.316, 0.428, 0.044, 0.6)
  g.at(0, 0.37, 0.036, 0, () => cushion(g, c, w - 0.012, 0.204, 0.824, 0.29))
  g.at(0, 0.622, -0.315, 0, () => cushion(g, c, w - 0.012, 0.648, 0.24, 0.31), 1, 0, -0.149)
}

const taupe = plain(0x66564b)

// The end of the wall between lounge and kitchen: split stone on three sides, with painted bands between oak ledges that
// run round its corner. Towards the dining table two of them narrow to a single ledge above a radiator.
function pier(f: Flat) {
  const end = 1.2,
    side = -0.5,
    front = -3.6,
    back = -4.36
  const ring = (g: Geo, p: Paint, low: number, high: number, reach = side, e = 0) => {
    g.box(p, 0.2, low, -3.93, end + e, high, front + e)
    g.box(p, 0.95, low, -4.07, end + e, high, -3.93)
    g.box(p, reach, low, back - e, end + e, high, -4.07)
  }
  f.trim(0.7, 1.4, -4, g => {
    stone(g, 0.245, -3.9, 0, 0.766, 2.45)
    stone(g, 0.985, -3.9, half, 0.2, 2.45)
    stone(g, 1.011, -4.1, Math.PI, 1.511, 2.45)
  })
  // base, two bands, soffit: underside, top, how far they reach along the dining side
  for (const [low, high, reach] of [
    [0, 0.53, 0.9],
    [0.955, 1.298, 0.9],
    [1.72, 2.048, side],
    [2.44, HEIGHT, side],
  ])
    f.trim(0.7, (low + high) / 2, -4, g => {
      const roof = high === HEIGHT
      ring(g, oak, low, low + 0.026, reach, 0.016)
      ring(g, taupe, low + 0.026, roof ? high : high - 0.028, reach)
      if (!roof) ring(g, oak, high - 0.028, high, high === 1.298 ? side : reach, 0.016)
    })
  f.trim(0.7, 2.2, -3.7, g => {
    g.soft(black, 0.27, 2.048, -3.85, 0.47, 2.41, -3.66, 0.012)
    for (const [x, r] of [
      [0.62, 0.072],
      [0.785, 0.088],
    ]) {
      const drum: [number, number][] = [
        [r * 0.78, 2.05],
        [r * 0.94, 2.12],
        [r, 2.2],
      ]
      g.lathe(oak, x, -3.72, drum, 24)
      g.tube(black, [x, 2.186, -3.72], [x, 2.206, -3.72], r * 1.05, r * 1.05, 24)
      g.tube(chalk, [x, 2.206, -3.72], [x, 2.213, -3.72], r * 0.98, r * 0.96, 24)
    }
    // two loops of pale wood
    for (const [y, r] of [
      [2.105, 0.056],
      [2.205, 0.044],
    ])
      for (let i = 0; i < 14; i++) {
        const p = (k: number): Vec3 => [1.08 + r * 0.72 * Math.cos((k * Math.PI) / 7), y + r * Math.sin((k * Math.PI) / 7), -3.7]
        g.tube(wood(0xe0bf92), p(i), p(i + 1), 0.016, 0.016, 8)
      }
    g.tube(chalk, [0.92, 2.33, -3.88], [0.92, 2.33, -3.845], 0.052, 0.048, 20)
  })
  f.trim(0.7, 1.3, -3.7, g => {
    for (let i = 0; i < 5; i++)
      bottle(g, 0.31 + i * 0.062, 1.298, -3.72 - 0.05 * (i % 2), [0x4a3428, 0x6b4a2c, 0x7c8c3c, 0xb49a54, 0x3c4a30][i], 0.52 + 0.07 * (i % 3))
    for (const [x, r, c] of [
      [0.72, 0.022, 0x7c9c4c],
      [0.79, 0.026, 0x9a8c7c],
      [0.87, 0.024, 0x4c7890],
    ])
      g.lathe(
        enamel(c),
        x,
        -3.73,
        [
          [r * 0.8, 1.298],
          [r, 1.315],
          [r, 1.345],
          [r * 0.8, 1.356],
          [0, 1.356],
        ],
        16
      )
    g.tube(enamel(0x2a93b8), [0.97, 1.298, -3.71], [0.97, 1.322, -3.71], 0.062, 0.062, 24)
    g.tube(enamel(0x45abc9), [0.97, 1.322, -3.71], [0.97, 1.334, -3.71], 0.064, 0.06, 24)
    g.at(1.11, 1.298, -3.74, 0.3, () => g.box(black, -0.035, 0, -0.008, 0.035, 0.125, 0.008), 1, 0, -0.25)
  })
  f.trim(0.7, 0.6, -3.7, g => {
    for (let i = 0; i < 4; i++)
      g.box(plain([0x3f8f4c, 0xe8c832, 0x3f8f4c, 0xe8c832][i]), 0.29 + i * 0.045, 0.53, -3.84, 0.333 + i * 0.045, 0.63 + 0.012 * (i % 2), -3.7)
    for (const [x, c] of [
      [0.33, 0xb8322c],
      [0.4, 0x2c3440],
    ])
      g.tube(enamel(c), [x, 0.64, -3.77], [x, 0.735, -3.77], 0.02, 0.018, 12)
    g.tube(chalk, [0.53, 0.53, -3.76], [0.53, 0.72, -3.76], 0.034, 0.034, 20)
    g.at(0.72, 0.53, -3.72, 0.2, () => {
      g.box(chalk, -0.1, 0, -0.07, 0.1, 0.006, 0.07)
      g.box(plain(0xa8a49c), -0.085, 0.006, -0.055, 0.02, 0.0065, 0.055)
    })
  })
  // dining side: lantern and beaker above, a jar of dried flowers and small figures on the ledge
  f.trim(0.2, 1.7, -4.2, g => {
    g.lathe(
      plain(0x5f8a84),
      0.34,
      -4.22,
      [
        [0.044, 2.048],
        [0.05, 2.06],
        [0.05, 2.165],
        [0.043, 2.165],
        [0.042, 2.07],
        [0, 2.07],
      ],
      20
    )
    g.lathe(
      wenge,
      -0.12,
      -4.22,
      [
        [0.055, 2.048],
        [0.06, 2.07],
        [0.045, 2.1],
        [0.05, 2.15],
        [0.02, 2.17],
        [0, 2.17],
      ],
      16
    )
    for (let i = 0; i < 10; i++) {
      const p = (k: number): Vec3 => [-0.12 + 0.05 * Math.cos((k * Math.PI) / 10), 2.15 + 0.13 * Math.sin((k * Math.PI) / 10), -4.22]
      g.tube(black, p(i), p(i + 1), 0.004, 0.004, 5)
    }
    g.lathe(
      plain(0xe6d3a6),
      -0.3,
      -4.23,
      [
        [0.05, 1.298],
        [0.06, 1.31],
        [0.054, 1.36],
        [0.068, 1.45],
        [0.082, 1.475],
        [0.072, 1.475],
        [0.05, 1.4],
        [0, 1.4],
      ],
      24
    )
    for (let i = 0; i < 6; i++)
      g.tube(
        wenge,
        [-0.3 + 0.062 * Math.cos(i), 1.35, -4.23 + 0.062 * Math.sin(i)],
        [-0.3 + 0.068 * Math.cos(i + 0.5), 1.41, -4.23 + 0.068 * Math.sin(i + 0.5)],
        0.006,
        0.003,
        5
      )
    const r = rng(97)
    for (let i = 0; i < 46; i++) {
      const a = r() * 6.283,
        d = Math.sqrt(r()) * 0.09
      ball(
        g,
        plain([0x8a6f58, 0xa58a6c, 0x6f5546][i % 3]),
        -0.3 + d * Math.cos(a),
        1.49 + 0.06 * r() + 0.03 * (1 - d / 0.09),
        -4.23 + d * Math.sin(a),
        0.014 + 0.008 * r()
      )
    }
    for (let i = 0; i < 4; i++) g.tube(black, [-0.1 + 0.03 * i, 1.298, -4.24], [-0.06 - 0.02 * i, 1.37 + 0.02 * (i % 2), -4.21], 0.008, 0.005, 6)
    g.soft(plain(0x59655c), 0.03, 1.298, -4.27, 0.14, 1.318, -4.2, 0.006)
    for (const [x, c] of [
      [0.36, 0xf0ece2],
      [0.405, 0xa8484c],
    ]) {
      g.tube(plain(c), [x, 1.298, -4.25], [x, 1.36, -4.25], 0.02, 0.012, 10)
      ball(g, plain(0xd8b898), x, 1.374, -4.25, 0.014)
    }
    g.at(0, 0.17, 0, 0, () => radiator(g, 0.2, -4.14, Math.PI, 1.22))
  })
  f.block(side, back - 0.02, end + 0.02, front + 0.02)
  // logs in a printed basket
  f.trim(0.573, 0.2, -3.32, g => {
    const x = 0.573,
      z = -3.325,
      r = (y: number) => 0.176 + 0.2 * y
    g.lathe(
      plain(0x17414c),
      x,
      z,
      [
        [0, 0.004],
        [r(0), 0.004],
        [r(0.32), 0.32],
        [r(0.32) - 0.014, 0.32],
        [r(0) - 0.01, 0.02],
      ],
      28
    )
    const rand = rng(53)
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 26; i++) {
        const a = ((i + (j % 2) / 2) * Math.PI) / 13,
          y = 0.026 + j * 0.037,
          w = 0.055 + 0.03 * rand(),
          h = 0.011 + 0.005 * rand(),
          at = (u: number, v: number): Vec3 => [x + Math.cos(a - u) * (r(y + v) + 0.0025), y + v, z + Math.sin(a - u) * (r(y + v) + 0.0025)]
        g.poly(plain(i % 5 ? 0xe3eef0 : 0x74b0c0), [at(-w, 0), at(0, -h), at(w, 0), at(0, h)])
      }
    for (let i = 0; i < 9; i++) {
      const u = z - 0.115 + (i % 3) * 0.115 + 0.02 * (i % 2),
        y = 0.27 + 0.085 * Math.floor(i / 3),
        l = i > 5 ? 0.11 : 0.17
      g.tube(walnut, [x - l, y, u - 0.02], [x + l, y + 0.03, u + 0.02], 0.046, 0.05, 9)
      g.tube(wood(0xe6c390), [x + l, y + 0.03, u + 0.02], [x + l + 0.003, y + 0.03, u + 0.02], 0.045, 0.044, 9)
      g.tube(wood(0xe6c390), [x - l - 0.003, y, u - 0.02], [x - l, y, u - 0.02], 0.041, 0.041, 9)
    }
  })
  f.block(0.32, -3.58, 0.83, -3.08)
}

/** Plastered return at the end of the tall cupboards, as deep as they are. */
function cheek(f: Flat) {
  const side = -0.5,
    end = FRONT - 0.035
  f.trim(-0.72, 1.4, -4.8, g => {
    g.box(paint(MAT.WALL, 0xfcf9f2), -0.94, 0, end, side, HEIGHT, HEARTH - 0.06)
    g.box(wenge, -0.94, 0, end - 0.014, side + 0.014, 0.07, HEARTH - 0.06)
  })
  f.block(-0.95, end - 0.015, side, HEARTH - 0.06)
}

function fireplace(f: Flat) {
  f.item(-0.711, -3.927, 0.25, -3.137, 2.697, g => {
    const coal = plain(0x393133)
    g.box(taupe, -0.705, 0, -3.925, 0.176, 2.785, -3.157)
    stone(g, 0.183, -3.122, half, 0.793, 1.252)
    stone(g, -0.706, -3.158, 0, 0.914, 1.252)
    g.box(oak, -0.704, 1.25, -3.924, 0.239, 1.298, -3.107)
    g.box(coal, 0.176, 0.277, -3.897, 0.238, 1.088, -3.176)
    g.box(black, 0.23, 0.328, -3.846, 0.248, 1.036, -3.229)
    for (let i = 0; i < 4; i++) {
      const z = -3.72 + (i % 2) * 0.24,
        y = 0.426 + Math.floor(i / 2) * 0.157
      g.tube(walnut, [0.234, y, z + 0.089], [0.29, y + 0.027, z - 0.037], 0.081, 0.075)
      g.tube(oak, [0.29, y + 0.027, z - 0.037], [0.298, y + 0.03, z - 0.054], 0.057)
    }
    for (const z of [-3.84, -3.26]) g.box(black, 0.237, 0.35, z, 0.319, 1.011, z + 0.031)
    for (const y of [0.338, 0.989]) g.box(black, 0.239, y, -3.842, 0.321, y + 0.033, -3.224)
    g.tube(steel, [0.338, 0.459, -3.263], [0.338, 0.916, -3.263], 0.012)
    g.box(black, 0.168, 2.43, -3.758, 0.186, 2.58, -3.297)
    for (let i = 0; i < 4; i++) g.box(steel, 0.186, 2.444 + 0.034 * i, -3.744, 0.19, 2.452 + 0.034 * i, -3.309)
    for (let i = 0; i < 3; i++) bottle(g, 0.1, 1.298, -3.812 + i * 0.147, [0x8c212b, 0xede8c5, 0x6a5654][i], 0.746)
  })
  pier(f)
}

function television(f: Flat) {
  f.trim(-0.72, 1.236, -2.522, g => {
    // white wall shows between all this and the fireplace
    g.box(black, -0.713, 0.82, -2.985, -0.626, 1.43, -1.955)
    g.box(enamel(0x0b0c0e), -0.63, 0.836, -2.97, -0.6235, 1.414, -1.97, F.PX)
    g.box(oak, -0.7, 0.083, -2.84, -0.313, 0.126, -1.955)
    g.box(oak, -0.7, 0.531, -2.84, -0.313, 0.58, -1.955)
    for (const z of [-2.842, -1.991]) g.box(oak, -0.7, 0.101, z, -0.318, 0.54, z + 0.04)
    for (const y of [0.13, 0.258]) {
      g.box(black, -0.661, y, -2.72, -0.327, y + 0.117, -2.205)
      g.tube(steel, [-0.339, y + 0.057, -2.653], [-0.317, y + 0.057, -2.653], 0.033)
      g.box(glow, -0.329, y + 0.049, -2.414, -0.323, y + 0.062, -2.321)
    }
  })
  f.block(-0.72, -2.845, -0.313, -1.95)
}

export function lounge(f: Flat) {
  // both are drawn for a wall at -4
  f.shifted(HEARTH + 4, () => fireplace(f))
  f.shifted(-0.35, () => television(f))
  cheek(f)
  windowSeat(f, 2.42, -0.35, Math.PI, 2.2)
  windowSeat(f, 4.95, -1.7, -half, 1.5)
  f.item(0.368, -1.268, 1.121, -0.495, 2.191, g => g.at(0.75, 0, -0.862, 0.123, () => tree(g)), 0, 'cloth')
  f.item(-0.636, -0.899, 0.087, -0.378, 2.12, g => {
    g.box(wenge, -0.634, 0, -0.464, 0.085, 2.12, -0.375)
    for (const x of [-0.637, 0.044]) g.box(oak, x, 0, -0.908, x + 0.043, 2.124, -0.384)
    // open below, two doors above; dark inside
    g.box(plain(0x2a2320), -0.594, 0.655, -0.47, 0.044, 2.089, -0.462)
    for (const x of [-0.594, 0.04]) g.box(plain(0x2a2320), x, 0.655, -0.88, x + 0.004, 2.089, -0.47)
    for (const y of [0.05, 0.62, 2.089]) g.box(oak, -0.6, y, -0.905, 0.05, y + 0.035, -0.46)
    for (const y of [1.0, 1.37, 1.74]) g.box(enamel(0x3c4246), -0.594, y, -0.88, 0.044, y + 0.008, -0.47)
    g.box(plain(0xe9dfbd), -0.31, 0.085, -0.83, -0.03, 0.25, -0.55)
    g.box(plain(0xd3c79f), -0.315, 0.25, -0.835, -0.025, 0.275, -0.545)
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 5; j++) {
        const y = [0.655, 1.008, 1.378, 1.748][i],
          x = -0.51 + j * 0.115,
          z = -0.68 + 0.07 * (j % 2)
        if ((i + j) % 4 === 0) bottle(g, x, y, z, [0xd6c29c, 0x587064, 0x8c5841][j % 3], 0.95)
        else
          g.lathe(
            i % 2 ? ivory : glass,
            x,
            z,
            [
              [0.028, y],
              [0.006, y + 0.008],
              [0.006, y + 0.07],
              [0.034, y + 0.1],
              [0.031, y + 0.17],
            ],
            16
          )
      }
    // the doors themselves would only turn milky, their knobs and the line between them are enough
    g.box(black, -0.277, 0.655, -0.906, -0.273, 2.089, -0.9)
    for (const x of [-0.31, -0.24]) ball(g, steel, x, 1.2, -0.912, 0.009)
    plant(g, -0.233, 2.114, -0.56, 1.21)
  })
  const linen = silk(0xfff9e9),
    cocoa = silk(0x563934),
    yellow = silk(0xf2bc2d)
  f.item(
    1.648,
    -1.531,
    4.618,
    -0.657,
    0.781,
    g => {
      for (let i = 0; i < 3; i++) g.at(2.15 + i * 0.987, 0, -1.095, Math.PI, () => seat(g, linen, 0.987))
      g.soft(linen, 1.514, 0.116, -1.56, 1.749, 0.664, -0.657, 0.072)
      for (const x of [2.148, 3.126]) g.at(x, 1.001, -0.8, 0, () => cushion(g, linen, 0.627, 0.236, 0.248, 0.42))
      throwBlanket(g, yellow)
      g.at(1.99, 0.734, -1.067, 0.32, () => pillow(g, silk(0xe0b41c), 0.5, 0.2, 13), 1, 0.3, -0.5)
    },
    0,
    'cloth'
  )
  f.item(
    3.774,
    -3.337,
    4.642,
    -1.546,
    0.8,
    g => {
      for (const z of [-1.987, -2.874]) g.at(4.202, 0, z, -half, () => seat(g, linen, 0.89))
      g.soft(linen, 3.732, 0.143, -3.371, 4.643, 0.662, -3.19, 0.069)
      for (const [x, z, yaw, c] of [
        [3.735, -1.103, 0.14, cocoa],
        [4.187, -1.6, -half, cocoa],
        [4.059, -2.938, -half, silk(0x426341)],
      ] as const) {
        g.at(x, 0.68, z, yaw, () => pillow(g, c, 0.52, 0.22), 1, 0.13, -0.28)
      }
    },
    0,
    'cloth'
  )
  f.item(2.282, -2.549, 3.443, -1.748, 0.413, g => {
    for (const x of [2.297, 3.312]) g.box(wenge, x, 0.016, -2.511, x + 0.12, 0.394, -1.776)
    g.box(walnut, 2.287, 0.118, -2.514, 3.426, 0.148, -1.785)
    g.soft(walnut, 2.257, 0.36, -2.562, 3.47, 0.422, -1.735, 0.019)
    plant(g, 2.92, 0.422, -2.1, 0.94, true)
    g.box(black, 2.462, 0.422, -2.353, 2.521, 0.446, -2.138)
    for (let i = 0; i < 6; i++) ball(g, chalk, 2.49, 0.447, -2.33 + i * 0.025, 0.006)
    g.box(honey, 3.144, 0.423, -2.366, 3.317, 0.473, -2.252)
  })
  f.item(
    1.95,
    -3.5,
    2.86,
    -2.6,
    0.95,
    // turned to the television, its back to the piano
    g => g.at(2.4, 0, -3.05, -1.37, () => recliner(g, silk(0xb98f36))),
    0,
    'cloth'
  )
  f.trim(3.86, 1, -3.936, g => {
    stone(g, 2.3, -3.886, 0, 2.639, 2.775)
    g.box(walnut, 3.243, 0.032, -3.866, 4.731, 0.582, -3.49)
    g.box(black, 3.669, 0.585, -3.814, 4.719, 0.679, -3.47)
    for (let i = 0; i < 34; i++) {
      const x = 3.717 + i * 0.028
      g.box(ivory, x, 0.678, -3.705, x + 0.026, 0.697, -3.463)
      if (i % 7 !== 2 && i % 7 !== 6) g.box(black, x + 0.021, 0.696, -3.704, x + 0.036, 0.72, -3.572)
    }
    g.box(wenge, 4, 0.712, -3.773, 4.439, 1.004, -3.733)
    g.box(chalk, 4.028, 0.741, -3.732, 4.415, 0.978, -3.716)
    plant(g, 3.459, 0.582, -3.68, 1.612, true)
    sideTable(g, 2.95, -3.68)
  })
  f.block(3.2, -3.942, 4.82, -3.46)
  f.block(2.75, -3.94, 3.15, -3.48)
  f.trim(4.9, 1.4, -3.13, g => {
    g.tube(steel, [4.692, 0.016, -3.211], [4.692, 1.627, -3.211], 0.014)
    g.tube(steel, [4.692, 1.627, -3.211], [4.48, 1.756, -3.211], 0.013)
    g.lathe(
      chalk,
      4.474,
      -3.21,
      [
        [0.146, 1.572],
        [0.147, 1.592],
        [0.062, 1.75],
        [0.013, 1.763],
      ],
      16
    )
    g.tube(glow, [4.474, 1.576, -3.21], [4.474, 1.591, -3.21], 0.131)
    for (let i = 0; i < 3; i++) {
      const y = 1.34 + 0.238 * i
      g.box(walnut, 4.902, y, -3.073, 4.938, y + 0.214, -2.661)
      g.box(ivory, 4.891, y + 0.016, -3.056, 4.903, y + 0.197, -2.678)
      for (let j = 0; j < 6; j++) {
        const z = -3.008 + 0.05 * j
        g.tube(j % 3 ? plain(0x687d63) : honey, [4.882, y + 0.019, z], [4.882, y + 0.18 - 0.014 * j, z + 0.059], 0.008, 0.022)
      }
    }
  })
  f.trim(2, 2.794, -1.8, g => {
    // Recessed ceiling, corner speakers and a scalloped string of baubles across the front window
    const back = HEARTH + 0.068
    for (const [x, z, end] of [
      [-0.716, back, 2.34],
      [2.34, -3.932, 4.932],
      [-0.716, -0.609, 4.932],
    ])
      g.box(ivory, x, 2.654, z, end, 2.795, z + 0.256)
    for (const [x, z, end] of [
      [-0.709, back + 0.257, -0.608],
      [4.675, -3.675, -0.608],
      [2.34, back, -3.933],
    ])
      g.box(chalk, x, 2.654, z, x + 0.256, 2.795, end)
    for (const x of [0.134, 4.611]) g.box(black, x, 2.212, -0.564, x + 0.162, 2.465, -0.398)
    const point = (i: number): Vec3 => [1.01 + 0.138 * i, 2.557 - 0.143 * Math.abs(Math.sin((i * Math.PI) / 10)), -0.639]
    for (let i = 0; i < 20; i++) {
      g.tube(wenge, point(i), point(i + 1), 0.004, 0.004, 4)
      if (i % 2) {
        const [x, y, z] = point(i)
        ball(g, i % 4 === 1 ? enamel(0xb32635) : honey, x, y - 0.032, z, 0.037)
      }
    }
  })
}
