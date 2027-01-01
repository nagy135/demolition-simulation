import type { Vec3 } from '../../../contracts'
import { F, MAT, paint, shade, thing, type Geo, type Paint } from '../../geo'
import {
  Flat,
  HEIGHT,
  ball,
  black,
  bottle,
  chalk,
  cherry,
  digits,
  drawers,
  enamel,
  glass,
  glow,
  half,
  honey,
  hung,
  ivory,
  leaf,
  metal,
  mug,
  oak,
  plain,
  plant,
  shell,
  silk,
  steel,
  stoneware,
  tap,
  thin,
  walnut,
  wenge,
  wood,
} from './kit'
import { PASS } from './index'
import { pantry } from './pantry'
import { printed } from './print'

export function kitchen(f: Flat) {
  const top = wood(0x48322b),
    cream = enamel(0xfffce9)
  f.item(-3.02, -8.6, -2.46, -6.33, 0.9, g => {
    for (let i = 0; i < 3; i++) drawers(g, -2.46, -6.622 - i * 0.583, half, 0.582, 0.86, i === 1 ? 3 : 1, cream)
    g.box(top, -3.035, 0.856, -8.62, -2.429, 0.906, -6.31)
    g.box(black, -2.97, 0.905, -7.6, -2.48, 0.921, -6.81)
    for (const [x, z, r, h] of [
      [-2.74, -7, 0.148, 0.17],
      [-2.72, -7.4, 0.16, 0.069],
    ]) {
      g.lathe(
        h > 0.1 ? black : steel,
        x,
        z,
        [
          [r * 0.86, 0.921],
          [r * 0.97, 0.927],
          [r, 0.94],
          [r, 0.914 + h],
          [r * 1.03, 0.918 + h],
          [r * 1.03, 0.924 + h],
          [r * 0.9, 0.934 + h],
          [r * 0.4, 0.944 + h],
          [0, 0.946 + h],
        ],
        32
      )
      g.lathe(
        black,
        x,
        z,
        [
          [0.01, 0.943 + h],
          [0.012, 0.956 + h],
          [0.024, 0.962 + h],
          [0.02, 0.972 + h],
          [0, 0.974 + h],
        ],
        18
      )
      for (const s of [-1, 1])
        g.pipe(
          steel,
          [
            [x - 0.045, 0.9 + h, z + s * (r - 0.006)],
            [x - 0.034, 0.902 + h, z + s * (r + 0.034)],
            [x + 0.034, 0.902 + h, z + s * (r + 0.034)],
            [x + 0.045, 0.9 + h, z + s * (r - 0.006)],
          ],
          0.0065,
          8
        )
    }
    bottle(g, -2.78, 0.91, -7.76, 0xd4b898, 1.12)
    g.box(enamel(0xe6e2d8), -3.04, 0.91, -8.64, -3.023, 1.61, -6.31)
    for (let i = 0; i < 3; i++) {
      const z = -6.867 - i * 0.557
      for (let j = 0; j < 2; j++) {
        const y = j ? 2.035 : i === 1 ? 1.794 : 1.58
        g.box(cream, -3.025, y, z, -2.675, j ? 2.557 : 2.028, z + 0.55, F.ALL, 0.78)
      }
    }
    g.box(black, -3.02, 1.74, -7.42, -2.58, 1.8, -6.87)
    g.box(glow, -2.72, 1.734, -7.35, -2.66, 1.74, -6.94)
  })
  sinkRun(f, top, cream)
  pantry(f, cream)
  f.trim(PASS, 2.4, -5.72, g =>
    g.at(PASS + 3.1, 0, 0.02, 0, () => {
    g.tube(wenge, [-3.04, 2.405, -5.74], [-2.97, 2.405, -5.74], 0.21, 0.21, 28)
    g.tube(ivory, [-2.97, 2.405, -5.74], [-2.96, 2.405, -5.74], 0.2, 0.2, 28)
    for (let i = 0; i < 12; i++) ball(g, i % 2 ? honey : black, -2.956, 2.405 + 0.177 * Math.cos(i * 0.524), -5.74 + 0.177 * Math.sin(i * 0.524), 0.011)
    for (const [z, y] of [
      [-5.82, 2.547],
      [-5.675, 2.497],
    ])
      g.tube(black, [-2.95, 2.405, -5.74], [-2.95, y, z], 0.006)
  }),
  )
  dining(f)
}

// The worktop runs on below the window, turns at the wall and ends beside the green one. Everything in this corner
// stands under the upper end of the stairs, hence the dark ceiling of its own.
function sinkRun(f: Flat, top: Paint, cream: Paint) {
  const WALL = -1.01,
    slate = enamel(0x1b1c1f),
    lip = shade(top, 0.55)
  f.item(-2.445, -8.61, WALL, -8.08, 0.91, g => {
    g.box(wenge, -2.46, 0, -8.6, WALL, 0.12, -8.135)
    g.box(lip, -2.456, 0.83, -8.12, -1.504, 0.857, -8.083)
    // two flat fronts, the edge of the worktop curls over them as a grip
    for (const [a, b] of [
      [-2.456, -1.982],
      [-1.978, -1.504],
    ]) {
      g.box(cream, a, 0.124, -8.102, b, 0.84, -8.08, F.ALL, 0.9)
      const w = b - a
      g.sheet(
        13,
        2,
        Array.from({ length: 26 }, (_, i): Vec3 => {
          const u = (i % 13) / 12
          return [a + 0.03 + (w - 0.06) * u, i < 13 ? 0.858 - 0.026 * Math.sin(u * Math.PI) ** 0.6 : 0.858, -8.058]
        }),
        () => thin(lip)
      )
    }
    // the worktop leaves the sink open
    const [x0, x1, z0, z1] = [-1.975, -1.575, -8.53, -8.15]
    g.box(top, -2.443, 0.856, -8.645, x0, 0.906, -8.046)
    g.box(top, x1, 0.856, -8.645, WALL + 0.004, 0.906, -8.046)
    g.box(top, x0, 0.856, -8.645, x1, 0.906, z0)
    g.box(top, x0, 0.856, z1, x1, 0.906, -8.046)
    shell(
      g,
      slate,
      -1.775,
      -8.34,
      [
        [0.222, 0.905, 0.212],
        [0.222, 0.916, 0.212],
        [0.218, 0.919, 0.208],
        [0.19, 0.919, 0.18],
        [0.186, 0.914, 0.176],
        [0.18, 0.73, 0.17],
        [0.165, 0.715, 0.155],
        [0.001, 0.711, 0.001],
      ],
      0.2,
      64
    )
    g.tube(steel, [-1.775, 0.712, -8.34], [-1.775, 0.716, -8.34], 0.042, 0.038, 24)
    g.tube(black, [-1.775, 0.716, -8.34], [-1.775, 0.7164, -8.34], 0.026, 0.026, 18)
    // draining board with two cups upside down and a jug
    g.box(slate, -1.556, 0.905, -8.552, -1.215, 0.916, -8.128)
    for (const [a, b, c, d] of [
      [-1.556, -8.552, -1.215, -8.536],
      [-1.556, -8.144, -1.215, -8.128],
      [-1.231, -8.552, -1.215, -8.128],
    ])
      g.box(slate, a, 0.916, b, c, 0.921, d)
    for (let i = 0; i < 7; i++) g.box(shade(slate, 1.7), -1.535 + i * 0.043, 0.916, -8.52, -1.525 + i * 0.043, 0.9185, -8.16)
    for (const [x, z, c, h] of [
      [-1.46, -8.42, 0xd98f93, 0.085],
      [-1.37, -8.36, 0xf4f2ee, 0.09],
      [-1.46, -8.26, 0xf4f2ee, 0.1],
      [-1.33, -8.24, 0xe8e6e4, 0.075],
    ]) {
      mug(g, enamel(c), x, 0.918, z, h, 0.041, x * 9)
      if (c === 0xd98f93) for (let i = 0; i < 4; i++) g.tube(enamel(0xf4f2ee), [x, 0.932 + i * 0.018, z], [x, 0.94 + i * 0.018, z], 0.0412, 0.0414, 22)
    }
    // black mixer, soap pump and a green sponge behind the bowl
    g.at(-1.69, 0.906, -8.592, 0, () => {
      g.tube(black, [0, 0, 0], [0, 0.012, 0], 0.028, 0.026, 20)
      g.tube(black, [0, 0.01, 0], [0, 0.3, 0], 0.018, 0.016, 18)
      g.pipe(
        black,
        [
          [0, 0.29, 0],
          [0, 0.31, 0.02],
          [0, 0.312, 0.18],
        ],
        0.014,
        14
      )
      g.tube(black, [0, 0.315, 0.175], [0, 0.262, 0.18], 0.017, 0.015, 16)
      g.tube(steel, [0.016, 0.1, 0], [0.034, 0.1, 0], 0.013, 0.013, 14)
      g.tube(steel, [0.03, 0.1, 0], [0.075, 0.13, 0.01], 0.006, 0.005, 10)
    })
    g.tube(steel, [-1.86, 0.906, -8.59], [-1.86, 0.95, -8.59], 0.017, 0.014, 16)
    g.pipe(
      steel,
      [
        [-1.86, 0.95, -8.59],
        [-1.86, 0.985, -8.59],
        [-1.86, 0.99, -8.545],
      ],
      0.006,
      10
    )
    g.soft(enamel(0x3fae6b), -1.59, 0.907, -8.61, -1.5, 0.94, -8.565, 0.008)
    g.box(plain(0xe8d36a), -1.588, 0.94, -8.608, -1.502, 0.957, -8.567)
    // round board, spoon and fork
    g.lathe(
      oak,
      -2.24,
      -8.33,
      [
        [0.18, 0.906],
        [0.19, 0.911],
        [0.19, 0.922],
        [0.184, 0.927],
        [0, 0.927],
      ],
      48
    )
    for (const [x, turn] of [
      [-2.035, 0.5],
      [-2.01, -0.35],
    ])
      g.at(x, 0.9075, -8.22, turn, () => {
        g.tube(steel, [0, 0.003, 0.02], [0, 0.004, -0.09], 0.004, 0.0025, 8)
        if (turn > 0)
          g.lathe(
            steel,
            0,
            0.035,
            [
              [0.004, 0],
              [0.018, 0.003],
              [0.02, 0.006],
              [0, 0.003],
            ],
            16
          )
        else for (const u of [-0.009, 0, 0.009]) g.tube(steel, [u, 0.003, 0.02], [u, 0.004, 0.056], 0.002, 0.0012, 6)
      })
    // kettle, juice and wine in the corner
    g.at(-1.2, 0.906, -8.47, 0.5, () => {
      const green = enamel(0xa6c84e)
      g.tube(black, [0, 0, 0], [0, 0.02, 0], 0.082, 0.08, 28)
      g.lathe(
        green,
        0,
        0,
        [
          [0.079, 0.02],
          [0.082, 0.04],
          [0.078, 0.13],
          [0.066, 0.2],
          [0.05, 0.222],
          [0, 0.228],
        ],
        32
      )
      g.tube(steel, [0, 0.196, 0], [0, 0.206, 0], 0.0685, 0.066, 32)
      g.tube(black, [0, 0.224, 0], [0, 0.246, 0], 0.016, 0.013, 14)
      g.tube(green, [0.055, 0.15, 0], [0.098, 0.192, 0], 0.024, 0.014, 14)
      g.pipe(
        black,
        [
          [-0.055, 0.21, 0],
          [-0.105, 0.206, 0],
          [-0.122, 0.17, 0],
          [-0.116, 0.09, 0],
          [-0.08, 0.06, 0],
        ],
        0.0105,
        12
      )
    })
    flask(g, -1.09, -8.36, 0xe08a28, 0xf2ead8, 0.27, 0.036)
    flask(g, -1.09, -8.26, 0x1f2e22, 0xefe9da, 0.31, 0.037)
    flask(g, -1.08, -8.58, 0x4f86b8, 0xf4f4f2, 0.29, 0.034)
    // kitchen roll on a stand, a jar and a tied bag by the cooker
    g.tube(oak, [-2.86, 0.906, -8.46], [-2.86, 0.918, -8.46], 0.07, 0.07, 24)
    g.tube(chalk, [-2.86, 0.918, -8.46], [-2.86, 1.13, -8.46], 0.053, 0.053, 26)
    g.tube(oak, [-2.86, 1.13, -8.46], [-2.86, 1.165, -8.46], 0.012, 0.014, 12)
    g.lathe(
      enamel(0xa9623a),
      -2.66,
      -8.5,
      [
        [0.05, 0.906],
        [0.054, 0.91],
        [0.054, 0.98],
        [0.048, 0.985],
        [0, 0.985],
      ],
      26
    )
  })
  // the short end around the corner, its face towards the cooker, a striped towel on a knob
  f.item(-1.5, -8.08, WALL, -7.57, 0.91, g => {
    g.box(wenge, -1.45, 0, -8.1, WALL, 0.12, -7.625)
    g.box(shade(cream, 0.8), -1.482, 0.12, -8.1, WALL, 0.856, -7.6)
    g.box(cream, -1.504, 0.124, -8.074, -1.482, 0.84, -7.586, F.ALL, 0.9)
    g.box(cream, -1.482, 0.124, -7.6, WALL, 0.856, -7.582, F.ALL, 0.9)
    g.box(top, -1.538, 0.856, -8.05, WALL + 0.004, 0.906, -7.556)
    g.tube(black, [-1.504, 0.795, -7.72], [-1.53, 0.795, -7.72], 0.006, 0.006, 10)
    g.globe(black, -1.535, 0.795, -7.72, 0.015)
    const stripes = [thin(silk(0xdedad2)), thin(silk(0x7d7f80))]
    g.at(-1.5, 0.795, -7.72, -half, () => hung(g, i => stripes[i % 3 === 0 ? 1 : 0], 0.22, 0.55, 0.05, 4, 0.02))
  })
  f.trim(-1.9, 1.05, -8.7, g => {
    // window board with two small glasses and a dark-leaved plant
    g.box(top, -3.03, 1.035, -8.78, -1.17, 1.066, -8.52)
    plant(g, -2.84, 1.066, -8.62, 0.7)
    for (const x of [-2.52, -2.46]) {
      g.lathe(
        enamel(0xf3eef0),
        x,
        -8.6,
        [
          [0.018, 1.066],
          [0.026, 1.12],
          [0.024, 1.12],
          [0.017, 1.07],
          [0, 1.07],
        ],
        18
      )
      g.tube(enamel(0xc05a78), [x, 1.108, -8.6], [x, 1.117, -8.6], 0.0258, 0.0266, 18)
    }
    // dark ceiling with spots
    g.box(top, -3.04, 2.37, -8.65, -1.625, 2.76, -8.04)
    g.box(top, -1.63, 2.37, -8.65, WALL + 0.004, 2.418, -7.6)
    for (const x of [-2.7, -2.1, -1.5]) {
      g.tube(steel, [x, 2.364, -8.26], [x, 2.371, -8.26], 0.05, 0.053, 24)
      g.tube(glow, [x, 2.361, -8.26], [x, 2.365, -8.26], 0.036, 0.036, 20)
    }
    g.box(plain(0xb8d18a), WALL - 0.004, 0, -7.61, WALL + 0.002, 2.44, -7.49)
    // glazed splashback, dark boards above it on both walls
    const splash = enamel(0xe6e2d8)
    g.box(splash, WALL - 0.012, 0.906, -8.64, WALL + 0.002, 1.42, -7.6)
    g.box(splash, -1.17, 0.906, -8.652, WALL, 1.42, -8.638)
    g.box(wenge, WALL - 0.016, 1.42, -8.64, WALL + 0.002, 2.37, -7.6)
    g.box(wenge, -1.17, 1.42, -8.652, WALL, 2.37, -8.634)
    // red pot holder on a hook
    g.tube(steel, [WALL - 0.012, 1.3, -7.86], [WALL - 0.035, 1.305, -7.86], 0.004, 0.004, 8)
    g.at(WALL - 0.012, 1.3, -7.86, -half, () => {
      const red = thin(silk(0xd8341f)),
        pale = thin(silk(0xf3ece2))
      g.poly(red, [
        [0, 0, 0.012],
        [-0.085, -0.1, 0.02],
        [0.0, -0.235, 0.026],
        [0.095, -0.12, 0.02],
      ])
      g.poly(pale, [
        [0.03, -0.075, 0.024],
        [-0.035, -0.17, 0.0285],
        [-0.02, -0.188, 0.0285],
        [0.05, -0.09, 0.024],
      ])
    })
    // three shelves, each closed by a dark box at its near end
    const L = -1.245
    for (const [y, z] of [
      [1.47, -7.72],
      [1.755, -7.79],
      [2.03, -7.86],
    ]) {
      g.box(wenge, L, y, -8.634, WALL - 0.014, y + 0.018, z)
      g.box(plain(0xc9c2b8), L - 0.002, y + 0.001, -8.634, L, y + 0.017, z - 0.16)
      g.box(shade(wenge, 0.7), L + 0.004, y + 0.018, z - 0.17, WALL - 0.014, y + 0.142, z)
    }
    const at = (y: number) => y + 0.018,
      low = at(1.47),
      mid = at(1.755),
      high = at(2.03)
    for (const [z, h, c, q] of [
      [-8.57, 0.09, 0xe9e2d2, 0.036],
      [-8.49, 0.09, 0xe9e2d2, 0.036],
      [-8.4, 0.17, 0x25282b, 0.036],
      [-8.315, 0.16, 0x3b3f42, 0.034],
      [-8.23, 0.18, 0x1c1d20, 0.036],
      [-8.15, 0.13, 0x54585a, 0.034],
    ]) {
      g.tube(enamel(c), [-1.14, low, z], [-1.14, low + h, z], q, q, 24)
      g.tube(h < 0.1 ? oak : steel, [-1.14, low + h, z], [-1.14, low + h + 0.012, z], q * 0.96, q * 0.92, 24)
    }
    // a roll lying on its side
    g.tube(chalk, [-1.245, low + 0.055, -8.03], [-1.03, low + 0.055, -8.03], 0.055, 0.055, 28)
    g.tube(plain(0x6f665c), [-1.2465, low + 0.055, -8.03], [-1.2445, low + 0.055, -8.03], 0.021, 0.021, 18)
    // jar, sugar bowl with its spoon, cups in a row
    g.tube(enamel(0xe9e2d2), [-1.13, mid, -8.56], [-1.13, mid + 0.1, -8.56], 0.037, 0.037, 22)
    g.tube(oak, [-1.13, mid + 0.1, -8.56], [-1.13, mid + 0.113, -8.56], 0.036, 0.034, 22)
    g.lathe(
      enamel(0xb9b4ac),
      -1.13,
      -8.46,
      [
        [0.026, mid],
        [0.045, mid + 0.03],
        [0.042, mid + 0.07],
        [0.028, mid + 0.09],
        [0, mid + 0.095],
      ],
      22
    )
    g.tube(steel, [-1.14, mid + 0.08, -8.46], [-1.19, mid + 0.17, -8.5], 0.003, 0.004, 8)
    for (let i = 0; i < 4; i++)
      mug(g, enamel([0xd9d2c6, 0xf3f0ea, 0x9a8f86, 0xf3f0ea][i]), -1.14 + (i % 2) * 0.03, mid, -8.355 + i * 0.1, 0.088, 0.037, 2.6 + i * 0.3)
    // two small plants, a pink figure and the green box
    plant(g, -1.15, high, -8.55, 0.52)
    plant(g, -1.12, high, -8.43, 0.44)
    figure(g, 0xd9436a, -1.14, high, -8.32, 0.17)
    g.box(enamel(0x4fae8c), -1.225, high, -8.22, -1.04, high + 0.105, -7.9)
    g.box(shade(enamel(0x4fae8c), 0.85), -1.229, high + 0.072, -8.224, -1.036, high + 0.109, -7.896)
    g.at(-1.12, high + 0.111, -8.07, 0.3, () => g.box(plain(0xf2f2ee), -0.06, 0, -0.1, 0.06, 0.004, 0.11), 1, 0.05)
  })
  // open shelves between the wall cupboards and the window
  f.trim(-3.02, 2, -8.2, g => {
    const x0 = -3.03,
      x1 = -2.69,
      z0 = -8.32,
      z1 = -7.985
    for (const z of [z0, z1 - 0.018]) g.box(wenge, x0, 1.58, z, x1, 2.37, z + 0.018)
    for (const y of [1.581, 1.965, 2.351]) g.box(wenge, x0 + 0.001, y, z0 + 0.001, x1 - 0.001, y + 0.018, z1 - 0.001)
    g.box(shade(wenge, 0.6), x0 + 0.0015, 1.581, z0 + 0.002, x0 + 0.01, 2.369, z1 - 0.002)
    for (let i = 0, z = z0 + 0.024; i < 9; i++) {
      const w = 0.018 + ((i * 7) % 5) * 0.004,
        h = 0.2 + ((i * 5) % 7) * 0.012
      g.box(
        plain([0xb8433a, 0x3f6fa8, 0xe8e2d2, 0x6fa05a, 0x47505c, 0xdca13c, 0x8c4a6a, 0xefe8d8, 0x3f8f92][i]),
        x0 + 0.03,
        1.598,
        z,
        x0 + 0.24,
        1.598 + h,
        z + w
      )
      g.box(chalk, x0 + 0.032, 1.6, z + 0.002, x0 + 0.236, 1.6 + h, z + w - 0.002)
      z += w + 0.002
    }
    figure(g, 0xc8352b, -2.83, 1.983, -8.16, 0.3)
  })
}

/** A slim bottle on the worktop with its label and cap. */
const flask = thing(function (g: Geo, x: number, z: number, color: number, label: number, h: number, r: number) {
  const y = 0.906
  g.lathe(
    enamel(color),
    x,
    z,
    [
      [r * 0.92, y],
      [r, y + 0.006],
      [r, y + h * 0.58],
      [r * 0.86, y + h * 0.66],
      [r * 0.42, y + h * 0.76],
      [r * 0.36, y + h * 0.95],
      [0, y + h * 0.95],
    ],
    24
  )
  g.tube(plain(label), [x, y + h * 0.16, z], [x, y + h * 0.46, z], r * 1.012, r * 1.012, 24)
  g.tube(black, [x, y + h * 0.86, z], [x, y + h, z], r * 0.42, r * 0.42, 16)
})

/** A painted wooden bird on a white foot. */
const figure = thing(function (g: Geo, color: number, x: number, y: number, z: number, h: number) {
  const c = enamel(color)
  g.lathe(
    ivory,
    x,
    z,
    [
      [h * 0.13, y],
      [h * 0.12, y + h * 0.03],
      [h * 0.07, y + h * 0.1],
      [h * 0.09, y + h * 0.4],
    ],
    18
  )
  g.globe(c, x, y + h * 0.52, z, h * 0.15, 1.25)
  g.globe(c, x + h * 0.05, y + h * 0.78, z, h * 0.095)
  g.tube(honey, [x + h * 0.12, y + h * 0.78, z], [x + h * 0.22, y + h * 0.75, z], h * 0.03, h * 0.004, 8)
  for (let i = 0; i < 3; i++) g.globe(enamel(0xe59a2c), x + h * (0.0 + 0.05 * i), y + h * (0.88 - i * 0.012), z, h * 0.035)
  for (let i = 0; i < 4; i++)
    g.tube(
      enamel([0xe59a2c, 0x2f6fa0, 0xc8352b, 0x2e7d5b][i]),
      [x - h * 0.1, y + h * 0.55, z],
      [x - h * (0.22 + 0.03 * i), y + h * (0.86 - 0.09 * i), z],
      h * 0.035,
      h * 0.012,
      8
    )
})

/** On the green wall: a figure under a large flower head, black on white, and a pastel composition of arcs. */
function picture(g: Geo) {
  const ink = plain(0x24211f)
  g.thing(() => g.at(1.634, 1.906, -7.453, 0, () => {
    g.box(ink, -0.24, -0.42, -0.02, 0.24, 0.42, 0)
    g.box(plain(0xf6f3ea), -0.215, -0.395, 0, 0.215, 0.395, 0.002)
    for (let ring = 0; ring < 4; ring++)
      for (let i = 0; i < 9 + ring * 4; i++) {
        const a = (i * 6.283) / (9 + ring * 4) + ring * 0.3,
          r = 0.026 + ring * 0.029,
          c = Math.cos(a),
          s = Math.sin(a),
          at = (d: number, w: number): Vec3 => [(r + d) * c - w * s, 0.18 + (r + d) * s, 0.003 + ring * 0.0002]
        g.poly(ring === 3 && i % 3 ? plain(0x57504a) : ink, [at(-0.011, 0), at(0.002, -0.0095), at(0.014, 0), at(0.002, 0.0095)])
      }
    g.poly(ink, [
      [-0.006, -0.02, 0.003],
      [0.006, -0.02, 0.003],
      [0.012, 0.07, 0.003],
      [-0.004, 0.07, 0.003],
    ])
    for (const s of [-1, 1]) {
      const p: Vec3[] = [
        [0, -0.05, 0.003],
        [s * 0.07, -0.08, 0.003],
        [s * 0.055, -0.19, 0.003],
        [s * 0.085, -0.37, 0.003],
        [0, -0.37, 0.003],
      ]
      g.poly(ink, s > 0 ? p.reverse() : p)
    }
  }))
  // five paper flowers on thin stalks above the door
  g.thing(() => g.at(-0.41, 2.41, -7.453, 0, () => {
    g.box(ink, -0.34, -0.185, -0.02, 0.34, 0.185, 0)
    g.box(plain(0xf6f3ea), -0.318, -0.163, 0, 0.318, 0.163, 0.002)
    for (let i = 0; i < 6; i++) {
      const x = -0.235 + i * 0.094,
        y = 0.018 + 0.022 * Math.sin(i * 2.3)
      g.poly(ink, [
        [x - 0.0015, -0.155, 0.0026],
        [x + 0.0015, -0.155, 0.0026],
        [x + 0.0015, y, 0.0026],
        [x - 0.0015, y, 0.0026],
      ])
      for (let k = 0; k < 7; k++) {
        const a = (k * 6.283) / 7 + i,
          at = (d: number, t: number): Vec3 => [x + d * Math.cos(a + t), y + 0.02 + d * 0.8 * Math.sin(a + t), 0.003 + k * 0.0002 + i * 0.0001]
        g.poly(
          plain(
            [
              [0xc9782a, 0xe0a93a],
              [0x7c2f3c, 0xa8485a],
              [0x5a2f55, 0x8a4a72],
              [0x2f8a80, 0xe0b23c],
              [0xb5502e, 0xd9903c],
              [0x3c7f9a, 0x86b04a],
            ][i][k % 2]
          ),
          [at(0.004, 0), at(0.045, -0.42), at(0.057, 0), at(0.045, 0.42)]
        )
      }
    }
  }))
  g.thing(() => g.at(0.435, 1.33, -7.453, 0, () => {
    g.box(ink, -0.375, -0.27, -0.02, 0.375, 0.27, 0)
    g.box(plain(0xeadfce), -0.36, -0.255, 0, 0.36, 0.255, 0.002)
    const arc = (x: number, y: number, r0: number, r1: number, a: number, b: number, c: number, z: number) => {
      const X = (v: number) => Math.max(-0.355, Math.min(0.355, v)),
        Y = (v: number) => Math.max(-0.25, Math.min(0.25, v)),
        n = 20
      for (let i = 0; i < n; i++) {
        const p = (r: number, t: number): Vec3 => [X(x + r * Math.cos(t)), Y(y + r * Math.sin(t)), z],
          s = a + ((b - a) * i) / n,
          e = a + ((b - a) * (i + 1)) / n
        g.poly(plain(c), [p(r0, s), p(r1, s), p(r1, e), p(r0, e)])
      }
    }
    arc(-0.36, 0.27, 0.001, 0.62, 4.712, 6.283, 0xa9b48c, 0.0022)
    arc(-0.36, 0.27, 0.001, 0.5, 4.712, 6.283, 0xc9a07c, 0.0024)
    arc(-0.36, 0.27, 0.001, 0.36, 4.712, 6.283, 0xe9dcc6, 0.0026)
    for (let i = 0; i < 6; i++)
      arc(0.17, -0.02, 0.05, 0.42, i * 0.42 - 0.9, i * 0.42 - 0.56, [0xd9b48a, 0xe6cda2, 0x9aa67c, 0xc58d6b, 0xe3b04b, 0xb9b58c][i], 0.003 + i * 0.00005)
    arc(0.17, -0.02, 0.001, 0.07, 0, 6.283, 0xe9b25c, 0.0036)
    for (let i = 0; i < 4; i++) arc(-0.13, -0.02, 0.001, 0.17, i * 1.571 + 0.3, i * 1.571 + 1.05, i % 2 ? 0xf2ead8 : 0xe8b440, 0.0038)
    arc(-0.1, -0.25, 0.001, 0.14, 0, 3.142, 0xe5b74a, 0.0034)
    arc(-0.26, -0.25, 0.04, 0.12, 0, 3.142, 0xb59a88, 0.0035)
  }))
}

function dining(f: Flat) {
  f.trim(0.48, 1.25, -7.46, g => {
    const bar = wood(0x57362b)
    for (const x of [0.02, 0.82, 1.31]) g.box(bar, x, 0, -7.49, x + 0.032, 2.79, -7.443)
    for (const [y, a, b] of [
      [2.155, -1.01, 0.02],
      [2.63, -1.01, 0.02],
      [1.018, 0.05, 0.82],
      [1.61, 0.05, 0.82],
      [1.018, 0.85, 1.31],
      [1.8, 0.85, 1.31],
      [1.43, 1.34, 1.96],
      [2.36, 1.34, 1.96],
    ])
      g.box(bar, a, y, -7.488, b, y + 0.032, -7.441)
    // the door to the space below the stairs
    for (const x of [-0.875, 0.0]) g.box(wenge, x - 0.03, 0, -7.49, x + 0.03, 2.1, -7.446)
    g.box(wenge, -0.906, 2.04, -7.49, 0.031, 2.101, -7.445)
    g.at(-0.028, 0, -7.462, Math.PI, () => leaf(g, wenge, 0.815, 2.035, wenge, [-1]))
    picture(g)
    // the lamp hangs in two black frames, an ornament of cones below each
    g.thing(() => {
      for (const x of [-0.01, 1.28]) {
        for (const z of [-6.722, -6.508]) g.box(black, x - 0.011, 1.89, z - 0.006, x + 0.011, 2.82, z + 0.006)
        g.box(black, x - 0.011, 1.88, -6.728, x + 0.011, 1.891, -6.502)
        g.tube(black, [x, 1.745, -6.61], [x, 1.885, -6.61], 0.0015, 0.0015, 5)
        for (let j = 0; j < 7; j++)
          for (let i = 0; i < 9; i++) {
            const a = (i + (j % 2) / 2) * 0.698,
              r = 0.058 * Math.sin(0.5 + j * 0.38),
              y = 1.655 + j * 0.0155,
              at = (d: number, e: number, h: number): Vec3 => [x + d * Math.cos(a + e), y + h, -6.61 + d * Math.sin(a + e)]
            g.poly(thin(plain(j % 3 ? 0x6b4a34 : 0xa98a6a)), [at(r * 0.2, 0, 0.012), at(r * 0.9, -0.3, 0.004), at(r * 1.12, 0, -0.006), at(r * 0.9, 0.3, 0.004)])
          }
      }
      g.box(oak, -0.184, 1.902, -6.71, 1.46, 2.065, -6.52)
      g.box(glow, -0.123, 1.895, -6.69, 1.41, 1.91, -6.54)
    })
  })
  f.item(-0.17, -7, 1.48, -6.2, 0.765, g => {
    g.soft(wenge, -0.2, 0.7, -7.02, 1.51, 0.765, -6.18, 0.012)
    for (const x of [-0.122, 1.36]) for (const z of [-6.951, -6.34]) g.box(walnut, x, 0, z, x + 0.091, 0.71, z + 0.091)
    plant(g, 0.61, 0.765, -6.65, 1.35, true)
    g.thing(() =>
      g.at(1.11, 0.768, -6.62, 0.17, () => {
        g.box(ivory, -0.194, 0, -0.254, 0.194, 0.013, 0.254)
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 13; j++) {
            const x = -0.174 + i * 0.118,
              z = -0.22 + j * 0.034
            g.box(j % 5 ? black : i % 2 ? honey : plain(0xa04537), x, 0.013, z, x + 0.096, 0.015, z + (j % 5 ? 0.006 : 0.027))
          }
      })
    )
    for (const x of [0.21, 0.92])
      g.thing(() => {
        g.lathe(
          ivory,
          x,
          -6.383,
          [
            [0.04, 0.766],
            [0.078, 0.777],
            [0.08, 0.78],
            [0.05, 0.773],
            [0, 0.772],
          ],
          28
        )
        g.pipe(
          ivory,
          [
            [x + 0.042, 0.843, -6.383],
            [x + 0.066, 0.838, -6.383],
            [x + 0.064, 0.808, -6.383],
            [x + 0.038, 0.797, -6.383],
          ],
          0.0045,
          8
        )
        g.lathe(
          ivory,
          x,
          -6.383,
          [
            [0.022, 0.774],
            [0.031, 0.782],
            [0.044, 0.82],
            [0.046, 0.857],
            [0.043, 0.857],
            [0.04, 0.838],
            [0, 0.836],
          ],
          28
        )
      })
  })
  for (const x of [0.18, 1.09])
    for (const s of [-1, 1]) {
      const z = -6.6 + s * 0.574
      f.item(x - 0.208, z - 0.205, x + 0.208, z + 0.205, 0.934, g =>
        g.at(x, 0, z, s < 0 ? Math.PI : 0, () => {
          const c = silk(x < 1 ? 0xb47c5b : 0xd4a177)
          for (const u of [-0.177, 0.177]) for (const v of [-0.17, 0.17]) g.tube(walnut, [u, 0.01, v], [u, 0.452, v], 0.021, 0.026)
          g.soft(c, -0.213, 0.392, -0.214, 0.213, 0.468, 0.211, 0.028)
          g.soft(c, -0.212, 0.45, 0.147, 0.212, 0.957, 0.216, 0.026)
          if (s > 0 && x > 1) g.soft(silk(0x313442), -0.22, 0.552, 0.197, 0.16, 0.971, 0.29, 0.034)
        })
      )
    }
}

// The passage from kitchen to bedroom is also the laundry end of the bathroom.
export function bathroom(f: Flat) {
  const sand = plain(0xf5dfbe),
    tile = stoneware(0xf5e3c6)
  // cream tiles, two hands wide, on both long walls; those on the outer one can fly off
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 11; j++) {
      const a = -8.63 + 0.415 * j,
        y = i * 0.321
      f.item(
        -4.95,
        a + 0.001,
        -4.922,
        a + 0.414,
        y + 0.319,
        g => {
          g.rnd = (i * 47 + j * 91) % 255
          g.box(shade(tile, 0.965 + 0.05 * ((i * 0.37 + j * 0.61) % 1)), -4.942, y + 0.001, a + 0.001, -4.922, y + 0.319, a + 0.414)
        },
        y + 0.001,
        'tile'
      )
    }
  f.trim(-4, 1, -7.83, g => {
    const tiled = (x: number, X: number, a: number, b: number) => {
      const n = Math.round((b - a) / 0.42)
      for (let i = 0; i < 8; i++)
        for (let j = 0; j < n; j++) {
          g.rnd = (i * 47 + j * 91) % 255
          g.box(
            shade(tile, 0.965 + 0.05 * ((i * 0.37 + j * 0.61) % 1)),
            x,
            i * 0.321 + 0.001,
            a + ((b - a) * j) / n + 0.001,
            X,
            i * 0.321 + 0.319,
            a + ((b - a) * (j + 1)) / n - 0.001
          )
        }
      g.rnd = 128
    }
    tiled(-3.184, -3.16, -8.625, -6.28)
    g.box(sand, -4.93, 0, -8.64, -3.17, 0.87, -8.44)
    g.box(ivory, -4.93, 0.865, -8.65, -3.17, 0.91, -8.33)
    plant(g, -3.89, 0.91, -8.51, 0.83)
    for (let i = 0; i < 3; i++) bottle(g, -4.77 + i * 0.122, 0.91, -8.502, [0x212327, 0x573643, 0x343a4b][i])
    // hand shower on its rail, the hose hangs in a loop
    g.tube(steel, [-4.885, 1.02, -8.03], [-4.885, 1.93, -8.03], 0.009, 0.009, 14)
    for (const y of [1.04, 1.91]) g.tube(steel, [-4.922, y, -8.03], [-4.872, y, -8.03], 0.014, 0.014, 14)
    g.tube(steel, [-4.885, 1.78, -8.03], [-4.845, 1.79, -8.03], 0.016, 0.014, 14)
    g.tube(steel, [-4.85, 1.7, -8.03], [-4.82, 1.86, -8.03], 0.011, 0.013, 14)
    g.lathe(
      steel,
      -4.8,
      -8.03,
      [
        [0.012, 1.86],
        [0.044, 1.868],
        [0.046, 1.884],
        [0.02, 1.898],
        [0, 1.9],
      ]
        .reverse()
        .map(([r, y]) => [r, 3.76 - y] as [number, number]),
      24
    )
    const hose: Vec3[] = []
    for (let i = 0; i <= 16; i++) {
      const t = i / 16
      hose.push([-4.85 + 0.05 * Math.sin(t * 3.14), 1.7 - 0.95 * t - 0.33 * Math.sin(t * 3.14), -8.03 - 0.07 * t + 0.1 * Math.sin(t * 3.14)])
    }
    g.pipe(steel, hose, 0.006, 8)
  })
  f.item(-4.9, -8.39, -3.19, -7.61, 0.62, g => {
    // tiled front with a narrow mosaic band, the tub let in behind it
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 2; j++)
        g.box(
          shade(stoneware(0xf5e3c6), 0.96 + 0.05 * ((i * 0.37 + j * 0.6) % 1)),
          -4.922 + i * 0.3488 + 0.001,
          j * 0.277 + 0.001,
          -7.65,
          -4.922 + (i + 1) * 0.3488 - 0.001,
          j * 0.277 + 0.276,
          -7.61
        )
    for (let i = 0; i < 58; i++)
      g.box(stoneware([0xc99a6c, 0xe8cfa6, 0xb67f58][(i * 7) % 3]), -4.92 + i * 0.03 + 0.001, 0.556, -7.65, -4.89 + i * 0.03 - 0.001, 0.598, -7.609)
    g.box(sand, -4.92, 0, -7.66, -3.18, 0.597, -7.645)
    shell(
      g,
      enamel(0xbcd6e2),
      -4.05,
      -8.02,
      [
        [0.868, 0.598, 0.415],
        [0.872, 0.612, 0.42],
        [0.868, 0.632, 0.416],
        [0.8, 0.634, 0.35],
        [0.775, 0.622, 0.325],
        [0.755, 0.56, 0.305],
        [0.7, 0.27, 0.255],
        [0.62, 0.21, 0.2],
        [0.001, 0.2, 0.001],
      ],
      0.3,
      64
    )
    g.tube(steel, [-4.5, 0.205, -8.02], [-4.5, 0.209, -8.02], 0.032, 0.03, 20)
    // wall mixer with two handles
    g.tube(steel, [-4.922, 0.76, -8.1], [-4.87, 0.76, -8.1], 0.03, 0.03, 20)
    g.tube(steel, [-4.875, 0.76, -8.19], [-4.875, 0.76, -8.01], 0.021, 0.021, 18)
    for (const z of [-8.235, -8.01]) g.tube(steel, [-4.875, 0.76, z], [-4.875, 0.76, z + 0.045], 0.026, 0.026, 12)
    g.pipe(
      steel,
      [
        [-4.87, 0.75, -8.1],
        [-4.8, 0.742, -8.1],
        [-4.72, 0.738, -8.1],
        [-4.7, 0.715, -8.1],
      ],
      0.012,
      12
    )
    g.at(-3.36, 0.655, -7.63, 0, () => hung(g, silk(0x3c7c97), 0.3, 0.22, 0.26, 3, 0.012))
    g.soft(silk(0x3c7c97), -3.5, 0.63, -7.72, -3.22, 0.662, -7.6, 0.014)
  })
  f.item(-4.91, -7.43, -4.44, -6.64, 0.861, g => {
    const china = enamel(0xf4f3ee)
    // the bowl, a shelf against the wall for the tap, and the shield over the trap
    shell(
      g,
      china,
      -4.65,
      -7.044,
      [
        [0.1, 0.66, 0.13],
        [0.17, 0.7, 0.22],
        [0.235, 0.79, 0.3],
        [0.25, 0.845, 0.325],
        [0.248, 0.858, 0.323],
        [0.225, 0.86, 0.3],
        [0.205, 0.846, 0.28],
        [0.17, 0.78, 0.23],
        [0.1, 0.742, 0.13],
        [0.001, 0.738, 0.001],
      ],
      0.78,
      56
    )
    g.soft(china, -4.922, 0.79, -7.35, -4.8, 0.866, -6.738, 0.018)
    shell(
      g,
      china,
      -4.76,
      -7.044,
      [
        [0.05, 0.36, 0.06],
        [0.085, 0.38, 0.09],
        [0.1, 0.52, 0.1],
        [0.1, 0.69, 0.11],
      ],
      0.8
    )
    g.tube(steel, [-4.65, 0.739, -7.044], [-4.65, 0.743, -7.044], 0.024, 0.022, 20)
    g.at(-4.852, 0.865, -7.044, half, () => tap(g, 0.15, 0.13, 0.014))
    g.soft(plain(0xe8d9a8), -4.88, 0.866, -7.28, -4.82, 0.886, -7.19, 0.008)
    g.tube(enamel(0x7fa3a8), [-4.855, 0.866, -6.82], [-4.855, 0.96, -6.82], 0.032, 0.034, 20)
    for (let i = 0; i < 2; i++)
      g.tube(enamel([0xd8574a, 0x4a8fc0][i]), [-4.86, 0.9, -6.825 + i * 0.012], [-4.85 + i * 0.012, 1.05, -6.845 + i * 0.05], 0.0045, 0.0035, 8)
    // looking glass framed with small tiles, a rail of four spots above
    g.box(sand, -4.937, 1.112, -7.548, -4.904, 2.167, -6.574)
    for (let i = 0; i < 26; i++)
      for (let j = 0; j < 28; j++) {
        if (i > 1 && i < 24 && j > 1 && j < 26) continue
        g.box(
          stoneware([0xdcbfa2, 0xeadcc6, 0xd2ab8c, 0xe5cdb0][(i * 5 + j * 3 + i * j) % 4]),
          -4.906,
          1.112 + j * 0.03768 + 0.001,
          -7.548 + i * 0.03746 + 0.001,
          -4.898,
          1.112 + (j + 1) * 0.03768 - 0.001,
          -7.548 + (i + 1) * 0.03746 - 0.001
        )
      }
    g.box(metal(0xf2f6f6), -4.906, 1.187, -7.473, -4.895, 2.092, -6.649)
    // four frosted bulbs on a black rail
    g.box(black, -4.922, 2.2, -7.42, -4.875, 2.24, -6.86)
    for (let i = 0; i < 4; i++) {
      const z = -7.34 + i * 0.133
      g.tube(steel, [-4.875, 2.22, z], [-4.858, 2.22, z], 0.02, 0.024, 18)
      g.lathe(
        glow,
        -4.832,
        z,
        [
          [0, 2.178],
          [0.024, 2.183],
          [0.038, 2.2],
          [0.041, 2.22],
          [0.036, 2.242],
          [0.02, 2.258],
          [0, 2.262],
        ],
        22
      )
    }
  })
  f.item(-3.49, -7.293, -3.176, -6.27, 1.987, g => {
    g.box(wenge, -3.464, 0.695, -7.299, -3.17, 2.026, -6.273)
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 3; j++) {
        const z = -7.29 + i * 0.507,
          y = 0.709 + j * 0.435
        g.box(enamel((i + j) % 2 ? 0xe9a026 : 0x803031), -3.49, y, z, -3.46, y + 0.425, z + 0.494)
        g.tube(steel, [-3.49, y + 0.2, z + (i ? 0.061 : 0.437)], [-3.503, y + 0.2, z + (i ? 0.061 : 0.437)], 0.006, 0.006, 10)
        g.globe(steel, -3.509, y + 0.2, z + (i ? 0.061 : 0.437), 0.015)
      }
    for (let i = 0; i < 2; i++) {
      const y = 0.218 + i * 0.192,
        x = -3.79 + i * 0.216
      // white treads in a bent black frame
      for (const u of [x + 0.004, x + 0.108]) g.soft(ivory, u, y, -6.965, u + 0.098, y + 0.02, -6.55, 0.005)
      for (const z of [-6.978, -6.537])
        g.pipe(
          black,
          [
            [x - 0.012, 0.004, z],
            [x, y - 0.02, z],
            [x + 0.014, y + 0.008, z],
            [x + 0.2, y + 0.008, z],
            [x + 0.212, y - 0.02, z],
            i ? [x + 0.224, 0.004, z] : [x + 0.212, y + 0.1, z],
          ],
          0.011,
          8
        )
    }
  })
  shower(f)
  // flat glass scale on the floor by the wall
  f.item(-3.56, -6.52, -3.24, -6.2, 0.03, g =>
    g.at(-3.4, 0, -6.36, -half + 0.06, () => {
      for (const x of [-0.115, 0.115]) for (const z of [-0.115, 0.115]) g.tube(black, [x, 0, z], [x, 0.012, z], 0.016, 0.016, 14)
      g.soft(enamel(0x9aa2a5), -0.142, 0.01, -0.142, 0.142, 0.021, 0.142, 0.004)
      g.soft(enamel(0xf4f6f6), -0.15, 0.02, -0.15, 0.15, 0.028, 0.15, 0.003)
      for (const x of [-0.075, 0.075]) for (const z of [-0.03, 0.09]) g.tube(steel, [x, 0.028, z], [x, 0.0288, z], 0.024, 0.024, 24)
      g.box(enamel(0x1b1e22), -0.04, 0.028, -0.125, 0.04, 0.0287, -0.085)
      for (const x of [-0.02, -0.004, 0.012]) g.box(enamel(0x9fb0b4), x, 0.0287, -0.113, x + 0.008, 0.029, -0.097)
    })
  )
  washing(f)
  laundry(f)
}

/** A tiled niche behind a pier: raised tray, white cloth on a rail, no glass. The bedroom door stands open against the pier. */
function shower(f: Flat) {
  const cream = stoneware(0xf5e3c6),
    pale = stoneware(0xf7ead2),
    [x0, x1, z0, z1] = [-4.922, -4.1, -4.96, -4.064]
  f.block(x0, z0 - 0.02, x1 + 0.12, z1)
  f.block(-3.985, -4.95, -3.9, -4.06)
  f.trim(-4.05, 1, -4.5, g => {
    // the pier, plastered in white at its edge
    g.box(chalk, x1 + 0.006, 0, z0 - 0.005, x1 + 0.114, HEIGHT, z1)
    for (let i = 0; i < 9; i++)
      for (let j = 0; j < 2; j++) {
        const [a, b] = [i * 0.321 + 0.001, Math.min(HEIGHT, i * 0.321 + 0.319)],
          [c, d] = [z0 + 0.012 + j * 0.442, z0 + 0.012 + (j + 1) * 0.442 - 0.002]
        if (b - a < 0.02) continue
        g.rnd = (i * 47 + j * 91) % 255
        const p = shade(cream, 0.965 + 0.05 * ((i * 0.37 + j * 0.61) % 1))
        g.box(p, x1, a, c, x1 + 0.007, b, d)
        g.box(p, x1 + 0.113, a, c, x1 + 0.12, b, d)
        g.box(p, x0 + 0.02 + j * 0.4, a, z1 - 0.012, x0 + 0.02 + (j + 1) * 0.4 - 0.002, b, z1)
      }
    g.rnd = 128
    // step in front of the tray
    for (let j = 0; j < 2; j++) g.box(pale, x0 + j * 0.411 + 0.001, 0.001, z0 - 0.018, x0 + (j + 1) * 0.411 - 0.001, 0.2, z0 + 0.05)
    g.box(pale, x0, 0.2, z0 - 0.018, x1, 0.208, z0 + 0.05)
    const tray = enamel(0xf6f6f3)
    shell(
      g,
      tray,
      (x0 + x1) / 2,
      (z0 + 0.05 + z1) / 2,
      [
        [0.408, 0.17, 0.418],
        [0.408, 0.216, 0.418],
        [0.402, 0.222, 0.412],
        [0.36, 0.222, 0.37],
        [0.345, 0.212, 0.355],
        [0.335, 0.166, 0.345],
        [0.001, 0.158, 0.001],
      ],
      0.16,
      64
    )
    g.tube(steel, [-4.51, 0.16, -4.42], [-4.51, 0.165, -4.42], 0.045, 0.042, 24)
    // mixer, riser and hand shower on the wall at the back
    const w = z1 - 0.012
    for (const x of [-4.585, -4.435]) g.tube(steel, [x, 1.1, w], [x, 1.1, w - 0.05], 0.022, 0.02, 18)
    g.tube(steel, [-4.62, 1.1, w - 0.055], [-4.4, 1.1, w - 0.055], 0.022, 0.022, 18)
    g.tube(steel, [-4.51, 1.115, w - 0.06], [-4.51, 1.13, w - 0.14], 0.009, 0.007, 12)
    g.tube(steel, [-4.51, 1.25, w - 0.045], [-4.51, 2.02, w - 0.045], 0.0095, 0.0095, 14)
    for (const y of [1.27, 2.0]) g.tube(steel, [-4.51, y, w], [-4.51, y, w - 0.05], 0.013, 0.013, 12)
    g.tube(steel, [-4.51, 1.83, w - 0.06], [-4.51, 1.95, w - 0.12], 0.011, 0.013, 14)
    g.tube(steel, [-4.51, 1.965, w - 0.115], [-4.51, 1.94, w - 0.14], 0.045, 0.048, 24)
    g.pipe(
      steel,
      Array.from(
        { length: 15 },
        (_, i): Vec3 => [-4.51 + 0.13 * Math.sin((i / 14) * 3.14), 1.83 - 0.73 * (i / 14) - 0.3 * Math.sin((i / 14) * 3.14), w - 0.06]
      ),
      0.006,
      8
    )
    // rail and curtain, pushed aside to the pier
    g.tube(ivory, [x0, 2.06, z0 + 0.002], [x1, 2.06, z0 + 0.002], 0.0115, 0.0115, 16)
    for (const x of [x0, x1 - 0.012]) g.tube(ivory, [x, 2.06, z0 + 0.002], [x + 0.012, 2.06, z0 + 0.002], 0.026, 0.026, 18)
    g.at(x1 - 0.19, 2.035, z0 - 0.028, 0, () => hung(g, plain(0xfffdf8), 0.36, 1.79, 0.3, 7, 0.022))
    for (let i = 0; i < 8; i++) {
      const x = x1 - 0.33 + i * 0.041
      g.pipe(
        steel,
        Array.from({ length: 9 }, (_, k): Vec3 => [x, 2.056 + 0.022 * Math.cos(k * 0.785), z0 + 0.002 + 0.018 * Math.sin(k * 0.785)]),
        0.0018,
        5
      )
    }
  })
  f.trim(-3.92, 1, -4.1, g => g.at(-3.905, 0, -4.075, half, () => leaf(g, cherry, 0.85, 2.06)))
}

/** Around the corner from the kitchen door: a tall looking glass, the basket, and the washing machine with the dryer on top of it, let into the wall. */
function laundry(f: Flat) {
  const white = enamel(0xf6f6f4),
    [z0, z1] = [-4.69, -4.09],
    back = -2.48
  f.trim(-3.1, 1.2, -4.95, g => {
    // lining of the recess, a shelf above the machines
    g.box(chalk, -3.1, 0, z0, back, 2.5, z0 + 0.008)
    g.box(chalk, back, 0, z0, back + 0.01, 2.5, -4.06)
    g.box(chalk, -3.1, 2.49, z0, back, 2.5, -4.06)
    g.box(ivory, -3.08, 1.93, z0 + 0.008, back, 1.955, -4.062)
    g.soft(silk(0x1f1f24), -3, 1.955, -4.5, -2.72, 2.09, -4.24, 0.055)
    for (let i = 0; i < 3; i++) bottle(g, -2.98, 1.955, -4.17 + i * 0.001 - (i ? 0.42 + i * 0.03 : 0), [0x4c7fb0, 0xf0f0ee, 0x7b5aa0][i], 0.8)
    // the glass reaches almost to the floor; its upper part is frosted
    g.box(steel, -3.172, 0.06, -5.225, -3.16, 2.42, -4.715)
    g.box(metal(0xf2f6f6), -3.1745, 0.068, -5.217, -3.171, 1.86, -4.723)
    g.box(black, -3.176, 1.86, -5.225, -3.16, 1.885, -4.715)
    g.box(enamel(0xe4ebe8), -3.1745, 1.885, -5.217, -3.171, 2.412, -4.723)
  })
  const machine = (g: Geo, y: number, dryer: boolean) => {
    const w = 0.285,
      cy = y + 0.4,
      rim = dryer ? enamel(0xdfe1e2) : enamel(0x26272b)
    g.box(shade(white, 0.93), -w, y + 0.012, -0.56, w, y + 0.838, -0.02)
    g.soft(white, -w, y + 0.075, -0.05, w, y + 0.715, 0, 0.008)
    g.soft(white, -w, y + 0.718, -0.05, w, y + 0.84, 0.004, 0.008)
    g.box(shade(white, 0.86), -w + 0.004, y + 0.012, -0.05, w - 0.004, y + 0.072, -0.012)
    // porthole: rim, dark glass, the grip at its side
    g.tube(rim, [0, cy, -0.002], [0, cy, 0.024], 0.205, 0.192, 48)
    g.tube(shade(rim, 0.8), [0, cy, 0.024], [0, cy, 0.032], 0.178, 0.16, 48)
    g.tube(enamel(dryer ? 0x6d7478 : 0x14161a), [0, cy, 0.03], [0, cy, 0.046], 0.146, 0.1, 48)
    g.soft(shade(rim, 1.12), 0.158, cy - 0.05, 0.02, 0.186, cy + 0.05, 0.036, 0.006)
    // programme dial, display, buttons, and the drawer for the powder or the water
    g.tube(steel, [dryer ? 0.02 : -0.02, y + 0.78, 0.003], [dryer ? 0.02 : -0.02, y + 0.78, 0.026], 0.03, 0.027, 32)
    g.box(black, 0.075, y + 0.752, 0.004, 0.205, y + 0.806, 0.0055)
    digits(g, paint(MAT.GLOW, 0xbfe4ff), 0.105, y + 0.769, 0.006, 0.02, dryer ? '0:45' : '1:20')
    for (let i = 0; i < 4; i++) g.tube(shade(white, 0.8), [0.085 + i * 0.034, y + 0.738, 0.003], [0.085 + i * 0.034, y + 0.738, 0.007], 0.006, 0.006, 12)
    g.soft(shade(white, 0.97), -w + 0.014, y + 0.735, 0, -0.085, y + 0.825, 0.009, 0.004)
    g.box(shade(white, 0.7), -w + 0.03, y + 0.745, 0.009, -0.1, y + 0.751, 0.0095)
  }
  for (const dryer of [false, true]) {
    const y = dryer ? 0.862 : 0
    f.item(-3.13, -4.675, -2.55, -4.1, y + 0.84, g => g.at(-3.135, 0, -4.3875, -half, () => machine(g, y, dryer)), y)
  }
  // woven basket with a lid, looking out from behind the open door. Its box is narrower, to leave room to walk past
  f.item(-3.46, -5.295, -3.19, -4.955, 0.58, g => g.at(-0.07, 0, -0.025, 0, () => {
    const weave = plain(0xe3e0d6)
    g.soft(weave, -3.465, 0.004, -5.265, -3.195, 0.545, -4.935, 0.03)
    for (let i = 0; i < 22; i++) for (const [a, b] of [[-3.468, -3.462], [-3.198, -3.192]]) g.box(shade(weave, i % 2 ? 0.86 : 0.94), a, 0.035 + i * 0.0225, -5.238, b, 0.049 + i * 0.0225, -4.962)
    for (let i = 0; i < 22; i++) for (const [a, b] of [[-5.268, -5.262], [-4.938, -4.932]]) g.box(shade(weave, i % 2 ? 0.86 : 0.94), -3.438, 0.035 + i * 0.0225, a, -3.222, 0.049 + i * 0.0225, b)
    g.soft(plain(0xeae7de), -3.473, 0.54, -5.273, -3.187, 0.582, -4.927, 0.014)
    g.box(shade(weave, 0.55), -3.4745, 0.5, -5.15, -3.466, 0.522, -5.05)
  }))
  // the door from the kitchen stands open against the wall that juts out, its print towards the tub
  f.trim(-2.8, 1, -5.2, g => g.at(PASS - 0.092, 0, -5.325, Math.PI, () => printed(g, 0.74, 2.04)))
  f.block(-3.47, -5.36, PASS - 0.06, -5.22)
  f.trim(-2.95, 2.4, -5.2, g => {
    const [x, y, z] = [-2.93, 2.36, -5.22]
    g.tube(chalk, [x, y, z], [x, y, z - 0.008], 0.086, 0.082, 36)
    g.tube(plain(0x8e8f90), [x, y, z - 0.008], [x, y, z - 0.01], 0.07, 0.07, 36)
    for (let i = -3; i <= 3; i++) g.box(plain(0xb9babb), x - Math.sqrt(0.0047 - (i * 0.018) ** 2), y + i * 0.018 - 0.003, z - 0.013, x + Math.sqrt(0.0047 - (i * 0.018) ** 2), y + i * 0.018 + 0.003, z - 0.01)
  })
}

/** The long wall from the shower to the basin: ladder radiator with a shirt over it, dressing gown, glass shelves, brushes, hair dryer. */
function washing(f: Flat) {
  const W = -4.922,
    brown = silk(0x6b584d)
  f.item(W, -5.64, -4.8, -5.04, 1.72, g => {
    for (const z of [-5.61, -5.06]) g.tube(ivory, [-4.87, 0.3, z], [-4.87, 1.72, z], 0.017, 0.017, 16)
    for (const z of [-5.61, -5.06]) for (const y of [0.42, 1.6]) g.tube(ivory, [W, y, z], [-4.87, y, z], 0.01, 0.01, 10)
    for (const [y, n] of [
      [0.34, 9],
      [0.76, 9],
      [1.18, 7],
      [1.53, 5],
    ])
      for (let i = 0; i < n; i++) g.tube(ivory, [-4.862, y + i * 0.04, -5.61], [-4.862, y + i * 0.04, -5.06], 0.0105, 0.0105, 12)
    g.tube(steel, [-4.87, 0.3, -5.06], [-4.87, 0.24, -5.06], 0.014, 0.014, 12)
    g.tube(chalk, [-4.87, 0.27, -5.075], [-4.87, 0.27, -5.015], 0.02, 0.022, 16)
    // the shirt lies over the top, its sleeves hang down at the ends
    g.at(-4.862, 1.755, -5.335, half, () => {
      hung(g, brown, 0.6, 0.55, 0.57, 2, 0.007)
      g.at(0, 0, 0.0, Math.PI, () => hung(g, brown, 0.57, 0.3, 0.57, 2, 0.004))
      g.pipe(
        brown,
        [
          [-0.285, -0.008, 0],
          [-0.1, 0.004, 0],
          [0.12, 0.002, 0],
          [0.285, -0.01, 0],
        ],
        0.031,
        14
      )
      for (const s of [-1, 1])
        g.at(s * 0.295, -0.02, 0.022, s * 0.5, () => {
          hung(g, brown, 0.17, 0.3 + s * 0.06, 0.1, 1, 0.014)
          for (const y of [0.045, 0.06]) g.tube(silk(0xd9cdc2), [-0.075, -0.3 - s * 0.06 + y, 0.05], [0.075, -0.3 - s * 0.06 + y, 0.05], 0.0022, 0.0022, 6)
        })
    })
  })
  f.trim(-4.9, 1.2, -6.1, g => {
    // pole with an arm, a round shaving glass, the dressing gown on its hook
    const P = -5.98
    g.tube(steel, [-4.89, 1.42, P], [-4.89, 2.42, P], 0.012, 0.012, 16)
    for (const y of [1.46, 2.38]) g.tube(steel, [W, y, P], [-4.885, y, P], 0.014, 0.014, 14)
    g.tube(steel, [-4.88, 2.0, P - 0.02], [-4.85, 2.03, P + 0.3], 0.01, 0.01, 14)
    for (const t of [0.09, 0.18, 0.27])
      g.pipe(
        steel,
        [
          [-4.872, 2.0 + t * 0.09, P + t],
          [-4.868, 1.965 + t * 0.09, P + t],
          [-4.85, 1.965 + t * 0.09, P + t],
        ],
        0.004,
        8
      )
    g.tube(steel, [-4.89, 2.13, P], [-4.8, 2.13, P - 0.12], 0.005, 0.005, 10)
    g.at(-4.79, 2.15, P - 0.14, half - 0.35, () => {
      g.tube(steel, [0, 0, -0.008], [0, 0, 0.004], 0.078, 0.078, 32)
      g.tube(metal(0xf2f6f6), [0, 0, 0.004], [0, 0, 0.0052], 0.071, 0.071, 32)
    })
    g.at(-4.868, 1.94, P + 0.02, half, () => {
      const robe = silk(0x665449)
      hung(g, robe, 0.34, 1.42, 0.035, 4, 0.03)
      g.at(0.05, -0.015, 0.035, -0.12, () => hung(g, robe, 0.2, 1.28, 0.03, 2, 0.028))
      // a sleeve and its pale edging
      g.at(-0.07, -0.16, 0.055, 0.25, () => {
        hung(g, robe, 0.13, 0.62, 0.05, 1, 0.022)
        for (const y of [0.03, 0.05]) g.tube(silk(0xcfc3b6), [-0.06, -0.62 + y, 0.045], [0.06, -0.62 + y, 0.045], 0.0025, 0.0025, 6)
      })
      g.tube(robe, [0.0, 0, 0.012], [0.004, -0.1, 0.03], 0.012, 0.03, 12)
    })
    // two round glass shelves in chrome rings
    for (const y of [1.29, 1.47]) {
      const ring: Vec3[] = Array.from(
        { length: 29 },
        (_, i): Vec3 => [-4.812 + 0.108 * Math.cos((i * 6.283) / 28), y, -6.36 + 0.125 * Math.sin((i * 6.283) / 28)]
      )
      g.pipe(steel, ring, 0.0055, 8)
      g.poly(thin(enamel(0xb9cdca)), ring.slice(0, 28).reverse())
      g.tube(steel, [W, y, -6.36], [-4.912, y, -6.36], 0.018, 0.012, 14)
    }
    g.soft(enamel(0x9c2f2c), -4.86, 1.476, -6.44, -4.78, 1.51, -6.37, 0.01)
    g.tube(enamel(0x3d8f62), [-4.8, 1.476, -6.31], [-4.8, 1.505, -6.31], 0.026, 0.024, 18)
    g.tube(enamel(0xe8e3da), [-4.85, 1.296, -6.33], [-4.85, 1.36, -6.33], 0.022, 0.022, 18)
    // socket, rail with brushes and combs
    g.box(ivory, W, 1.1, -6.4, -4.91, 1.19, -6.32)
    g.tube(black, [-4.911, 1.145, -6.36], [-4.909, 1.145, -6.36], 0.02, 0.02, 18)
    g.tube(steel, [-4.885, 1.035, -6.54], [-4.885, 1.035, -6.17], 0.007, 0.007, 12)
    for (const z of [-6.53, -6.18]) g.tube(steel, [W, 1.035, z], [-4.88, 1.035, z], 0.009, 0.009, 12)
    for (const [z, h, c] of [
      [-6.22, 0.17, 0x2a2a2d],
      [-6.29, 0.2, 0x5b4636],
      [-6.36, 0.16, 0x1d1d20],
      [-6.43, 0.21, 0xb5582f],
      [-6.5, 0.17, 0x7a3030],
    ]) {
      g.pipe(
        steel,
        [
          [-4.88, 1.043, z],
          [-4.868, 1.03, z],
          [-4.868, 1.005, z],
        ],
        0.0025,
        6
      )
      g.tube(enamel(c), [-4.868, 1.01, z], [-4.868, 1.01 - h * 0.6, z], 0.005, 0.008, 10)
      g.soft(enamel(c), -4.884, 1.01 - h, z - 0.021, -4.852, 1.01 - h * 0.55, z + 0.021, 0.012)
    }
    // hair dryer in its ring, white towel on the arm below
    g.pipe(
      steel,
      Array.from({ length: 21 }, (_, i): Vec3 => [-4.82 + 0.082 * Math.cos(i * 0.314), 0.735, -6.27 + 0.082 * Math.sin(i * 0.314)]),
      0.005,
      8
    )
    g.tube(steel, [W, 0.735, -6.27], [-4.9, 0.735, -6.27], 0.014, 0.01, 14)
    g.tube(black, [-4.82, 0.66, -6.27], [-4.82, 0.8, -6.27], 0.036, 0.042, 22)
    g.tube(black, [-4.82, 0.79, -6.27], [-4.73, 0.71, -6.27], 0.018, 0.015, 14)
    g.tube(steel, [W, 0.79, -6.45], [-4.7, 0.76, -6.45], 0.0085, 0.0085, 14)
    g.at(-4.78, 0.775, -6.45, half - 0.25, () => hung(g, silk(0xf6f1ec), 0.27, 0.62, 0.05, 3, 0.03))
  })
  f.trim(-4.88, 0.1, -5.32, g => {
    // bath mat: red with a pale disc and an orange stripe
    g.soft(silk(0x9c2a22), -4.72, 0.002, -5.72, -4.1, 0.016, -5.03, 0.006)
    g.tube(silk(0xe9d3b0), [-4.34, 0.014, -5.45], [-4.34, 0.0172, -5.45], 0.17, 0.17, 40)
    g.tube(silk(0xd8702c), [-4.34, 0.0165, -5.45], [-4.34, 0.0178, -5.45], 0.09, 0.09, 32)
    g.box(silk(0xd8702c), -4.69, 0.0155, -5.2, -4.13, 0.0172, -5.12)
  })
}
