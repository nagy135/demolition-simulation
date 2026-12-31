import type { Vec3 } from '../../../contracts'
import { MAT, paint, shade } from '../../geo'
import {
  Flat,
  ball,
  black,
  bottle,
  chalk,
  cherry,
  coat,
  drawers,
  enamel,
  glass,
  glow,
  half,
  heap,
  honey,
  hung,
  ivory,
  leaf,
  metal,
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
} from './kit'
import { ANNEX } from '../plan'

export function entrance(f: Flat) {
  vestibule(f)
  f.trim(1.96, 1.4, -8.5, g => {
    // The rack of keys just before the stairs
    g.box(wenge, 1.96, 1.14, -8.64, 2, 1.77, -8.33)
    for (let i = 0; i < 8; i++) {
      const y = 1.24 + Math.floor(i / 2) * 0.14,
        z = -8.56 + (i % 2) * 0.15
      g.tube(honey, [2, y, z], [2.04, y, z], 0.015)
      g.tube(steel, [2.035, y, z], [2.035, y - 0.1, z + 0.015], 0.006)
      g.box(enamel([0x333333, 0xe29d25, 0x28549c, 0x307d64][i % 4]), 2.025, y - 0.061, z - 0.018, 2.045, y - 0.015, z + 0.018)
    }
  })
  // Glass bricks, closed cloakroom and open utility door.
  f.trim(3, 1, -7.41, g => {
    g.box(wenge, 2.91, 0, -8.54, 2.99, 2.12, -7.63)
    g.tube(steel, [2.83, 1, -7.77], [2.93, 1, -7.77], 0.018)
    g.tube(steel, [2.83, 1, -7.77], [2.83, 1, -7.9], 0.014)
    g.box(chalk, 2.932, 0.03, -7.06, 3.048, 2.64, -6.45)
    for (let i = 0; i < 13; i++)
      for (let j = 0; j < 3; j++) {
        const y = 0.065 + 0.196 * i,
          z = -7.033 + 0.19 * j
        g.soft(enamel((i + j) % 3 ? 0xc4e2e4 : 0xa2c8ce), 2.921, y, z, 3.057, y + 0.187, z + 0.178, 0.014, 0.63)
        g.box(glass, 2.913, y + 0.013, z + 0.013, 3.065, y + 0.166, z + 0.165)
      }
    // it opens into the utility room, so that nothing stands between the back door and the living room
    g.at(3.055, 0, -5.42, 0, () => leaf(g, wenge, 0.86, 2.05))
  })
  f.block(3.05, -5.45, 3.93, -5.39)
  // Monitor cabinet, stone pier, dog's bed
  f.trim(2.97, 1, -4.95, g => {
    g.box(oak, 2.71, 0.26, -5.29, 2.94, 1.04, -4.51)
    for (const z of [-5.29, -4.55]) g.box(oak, 2.7095, 1.0405, z, 2.9405, 2.22, z + 0.04)
    for (const y of [1.32, 1.62, 2.184]) g.box(oak, 2.711, y, -5.289, 2.939, y + 0.035, -4.511)
    g.box(black, 2.712, 1.655, -5.26, 2.93, 2.18, -4.54)
    for (let i = 0; i < 4; i++) {
      const z = -5.23 + (i % 2) * 0.34,
        y = 1.69 + Math.floor(i / 2) * 0.23
      g.box(paint(MAT.GLOW, 0x6593a5), 2.706, y, z, 2.71, y + 0.213, z + 0.324)
      g.box(plain(0x7d9965), 2.703, y, z, 2.706, y + 0.074, z + 0.324)
      g.box(chalk, 2.7, y + 0.045, z + 0.07, 2.704, y + 0.132, z + 0.19)
      g.box(walnut, 2.697, y + 0.13, z + 0.06, 2.701, y + 0.15, z + 0.203)
    }
    g.box(ivory, 2.69, 1.39, -4.79, 2.79, 1.56, -4.57)
    g.box(black, 2.68, 1.46, -4.765, 2.69, 1.54, -4.595)
    ball(g, steel, 2.69, 0.93, -5.21, 0.021)
    // it reaches past the dog's bed into the room
    stone(g, 2.3, -4.49, -half, 0.604, 2.78)
    stone(g, 3.23, -4.49, Math.PI, 0.93, 2.78)
    g.soft(silk(0x282731), 2.27, 0, -5.14, 2.83, 0.14, -4.57, 0.064)
    g.soft(silk(0xa58b77), 2.31, 0.12, -5.1, 2.79, 0.154, -4.61, 0.032)
    for (const a of [-5.14, -4.66]) g.soft(silk(0x776659), 2.28, 0.08, a, 2.83, 0.24, a + 0.09, 0.035)
  })
  f.block(2.27, -5.3, 3.22, -3.94)
  utility(f)
}

function vestibule(f: Flat) {
  const N = -9.003, // face of the wall towards the hall
    IN = ANNEX + 0.25 // face of the wall beside the entry
  // Brick doorway straight ahead of the one to the hall. Narrow fixed light and a wider glazed door that stands open.
  f.trim(2.55, 0.95, -11.1, g => {
    g.at(1.32, -0.055, 0, 0, () => {
      const frame = paint(MAT.GRAIN_Y, 0x4a2b1f)
      g.box(steel, 0.58, 0, -11.15, 1.88, 0.03, -11.03)
      g.box(frame, 0.58, 2.18, -11.14, 1.88, 2.25, -11.04)
      for (const x of [0.61, 1.5, 1.85]) g.box(frame, x - 0.03, 0.03, -11.14, x + 0.03, 2.2, -11.04)
      // stiles and rails; in the leaf a tall pane stands between two columns of small ones
      g.at(1.53, 0, -11.09, 0, () => {
        for (const a of [0, 0.225]) g.box(frame, a, 0.03, -0.034, a + 0.065, 2.18, 0.034)
        for (let i = 0; i < 5; i++) g.box(frame, 0.065, 0.03 + i * 0.515, -0.034, 0.225, 0.12 + i * 0.515, 0.034)
        g.box(glass, 0.06, 0.08, -0.005, 0.23, 2.12, 0.005)
      })
      g.at(0.64, 0, -11.06, -half, () => {
        const w = 0.82
        for (const a of [0, w - 0.1]) g.box(frame, a, 0.035, -0.034, a + 0.1, 2.18, 0.034)
        for (const y of [0.035, 2.08]) g.box(frame, 0.1, y, -0.034, w - 0.1, y + 0.1, 0.034)
        for (const a of [0.29, 0.475]) g.box(frame, a, 0.135, -0.034, a + 0.055, 1.72, 0.034)
        g.box(frame, 0.29, 1.72, -0.034, 0.53, 1.78, 0.034)
        g.box(frame, 0.385, 1.78, -0.034, 0.435, 2.08, 0.034)
        for (let i = 1; i < 4; i++)
          for (const [a, b] of [
            [0.1, 0.29],
            [0.53, w - 0.1],
          ])
            g.box(frame, a, 0.085 + i * 0.49, -0.034, b, 0.14 + i * 0.49, 0.034)
        g.box(glass, 0.09, 0.12, -0.005, w - 0.09, 2.09, 0.005)
        for (const s of [-1, 1]) {
          g.box(steel, w - 0.07, 0.86, Math.min(s * 0.034, s * 0.041), w - 0.03, 1.12, Math.max(s * 0.034, s * 0.041))
          g.tube(steel, [w - 0.05, 1.05, s * 0.04], [w - 0.05, 1.05, s * 0.085], 0.0105, 0.0105, 14)
          g.pipe(
            steel,
            [
              [w - 0.05, 1.05, s * 0.085],
              [w - 0.1, 1.053, s * 0.087],
              [w - 0.17, 1.045, s * 0.082],
            ],
            0.0095,
            12
          )
        }
      })
    })
  })
  f.block(1.88, -11.08, 2.08, -10.22)
  // Wardrobe with sliding doors: oak above and below, looking glass between
  f.item(3.75, -11.02, 5.02, -9.03, 2.5, g => {
    g.box(oak, 3.8, 0, -11.02, 5.04, 2.5, -9.03)
    g.box(steel, 3.735, 2.46, -11.03, 3.81, 2.51, -9.02)
    g.box(steel, 3.735, 0, -11.03, 3.81, 0.025, -9.02)
    for (const z of [-11.04, -9.045]) g.box(oak, 3.72, 0, z, 3.82, 2.53, z + 0.025)
    for (let i = 0; i < 3; i++) {
      const z = -11.015 + i * 0.657
      g.box(oak, 3.76, 0.026, z + 0.001, 3.8, 2.459, z + 0.654)
      g.box(metal(0xf2f6f6), 3.752, 0.52, z + 0.02, 3.77, 1.88, z + 0.635)
      for (const y of [0.51, 1.87]) g.box(steel, 3.75, y, z + 0.02, 3.77, y + 0.014, z + 0.635)
      for (const a of [z, z + 0.635]) g.box(steel, 3.742, 0.025, a, 3.775, 2.46, a + 0.02)
    }
  })
  // upholstered bench on turned legs, shoes below
  f.item(3.25, -10.75, 3.66, -9.8, 0.47, g => {
    const pale = plain(0xe6dcc8)
    g.box(pale, 3.255, 0.33, -10.745, 3.655, 0.41, -9.805)
    g.soft(silk(0x8a7d70), 3.25, 0.405, -10.75, 3.66, 0.475, -9.8, 0.022)
    g.box(pale, 3.275, 0.11, -10.72, 3.635, 0.13, -9.83)
    for (const x of [3.285, 3.625])
      for (const z of [-10.715, -9.835])
        g.lathe(
          pale,
          x,
          z,
          [
            [0.018, 0],
            [0.022, 0.03],
            [0.016, 0.06],
            [0.025, 0.11],
            [0.025, 0.14],
            [0.015, 0.17],
            [0.022, 0.24],
            [0.027, 0.33],
          ],
          18
        )
    for (let i = 0; i < 6; i++) {
      const c = enamel([0x1d1d21, 0x1d1d21, 0x4d6488, 0x4d6488, 0xb23a56, 0xb23a56][i]),
        z = -10.63 + i * 0.128 + (i % 2) * -0.02
      g.soft(plain(0xe9e6df), 3.3, 0.131, z, 3.57, 0.15, z + 0.09, 0.008)
      g.soft(c, 3.305, 0.148, z + 0.004, 3.565, 0.19, z + 0.086, 0.018)
      g.soft(c, 3.42, 0.17, z + 0.006, 3.565, 0.235, z + 0.084, 0.03)
    }
  })
  // Hat shelf of three rails, hooks on the front one
  f.trim(3.3, 1.6, -9.02, g => {
    const y = 1.75
    for (const z of [N - 0.05, N - 0.15, N - 0.26]) g.tube(steel, [2.94, y, z], [3.71, y, z], 0.0095, 0.0095, 14)
    g.tube(steel, [2.94, y - 0.075, N - 0.24], [3.71, y - 0.075, N - 0.24], 0.0085, 0.0085, 14)
    for (const x of [3.03, 3.33, 3.62]) {
      g.box(steel, x - 0.013, y - 0.32, N - 0.006, x + 0.013, y + 0.02, N)
      g.tube(steel, [x, y, N], [x, y, N - 0.275], 0.0075, 0.0075, 12)
      g.tube(steel, [x, y, N - 0.24], [x, y - 0.075, N - 0.24], 0.0065, 0.0065, 10)
      for (let i = 0; i < 4; i++) g.tube(steel, [x, y - 0.09 - i * 0.06, N], [x, y - 0.08 - i * 0.06, N - 0.05], 0.004, 0.005, 8)
    }
    for (const x of [2.94, 3.71]) g.globe(steel, x, y, N - 0.26, 0.016)
    // jackets, seen from the room
    g.at(3.56, y - 0.12, N - 0.02, Math.PI + 0.12, () => coat(g, 0x5b5140, 0.88, 0.195, { quilt: true, hood: 0x2a2622 }))
    g.at(3.335, y - 0.3, N - 0.01, Math.PI - 0.1, () => coat(g, 0x23252d, 0.74, 0.17))
    // rings with scarves drawn through them
    g.at(3.1, y - 0.085, N - 0.15, Math.PI, () => {
      const white = enamel(0xf4f2ee),
        ring = (x: number, v: number) =>
          g.pipe(
            white,
            Array.from({ length: 17 }, (_, i): Vec3 => [x + 0.034 * Math.cos(i * 0.3927), v + 0.034 * Math.sin(i * 0.3927), 0]),
            0.0045,
            8
          )
      g.pipe(
        white,
        [
          [0, -0.03, 0],
          [0, 0.0, 0],
          [0.014, 0.018, 0],
          [0.004, 0.036, 0],
          [-0.012, 0.024, 0],
        ],
        0.0035,
        8
      )
      for (const [a, v] of [
        [-0.066, -0.066],
        [0, -0.066],
        [0.066, -0.066],
        [-0.033, -0.125],
        [0.033, -0.125],
      ])
        ring(a, v)
      const p = [0x1f2524, 0x1f2524, 0xd9a02a, 0x2f8f86, 0x1f2524, 0xc9b23a].map(c => thin(silk(c)))
      g.at(0.03, -0.15, 0.015, 0.1, () => hung(g, (i, j) => p[Math.abs(Math.floor(i / 3 + 2.4 * Math.sin(j * 1.1))) % 6], 0.2, 0.86, 0.05, 3, 0.032))
      g.at(-0.045, -0.15, -0.01, -0.2, () => hung(g, silk(0x6e2350), 0.1, 0.6, 0.04, 2, 0.022))
      g.at(0.075, -0.09, -0.02, 0.2, () => hung(g, silk(0x2c2b33), 0.12, 0.78, 0.04, 2, 0.022))
    })
    const blue = [0x7f9fb4, 0x55738c, 0x9db7c4].map(c => thin(silk(c)))
    g.at(2.985, y - 0.1, N - 0.02, Math.PI - 0.15, () => hung(g, (i, j) => blue[(Math.floor(i / 5) + j) % 3], 0.13, 1.02, 0.045, 2, 0.028))
    // caps and a woollen hat lying on the rails
    const cap = (x: number, c: number, turn: number) =>
      g.at(x, y + 0.008, N - 0.15, turn, () => {
        const p = silk(c)
        g.lathe(
          p,
          0,
          0,
          [
            [0.088, 0],
            [0.092, 0.02],
            [0.086, 0.06],
            [0.066, 0.092],
            [0.03, 0.11],
            [0, 0.113],
          ],
          28
        )
        g.globe(p, 0, 0.113, 0, 0.008)
        const brim: Vec3[] = []
        for (let j = 0; j < 4; j++)
          for (let i = 0; i < 13; i++) {
            const a = -0.95 + (i / 12) * 1.9,
              r = 0.082 + (j / 3) * 0.075 * Math.cos(a * 0.9)
            brim.push([r * Math.sin(a), 0.012 - 0.012 * (j / 3) - 0.018 * Math.abs(Math.sin(a)), r * Math.cos(a)])
          }
        g.sheet(13, 4, brim, () => thin(p))
      })
    cap(3.0, 0x7f8468, Math.PI - 0.5)
    cap(3.2, 0x17171b, Math.PI + 0.35)
    g.at(3.37, y + 0.008, N - 0.15, 0, () => heap(g, 0xb23a2c, 0.17, 0.075, 0.19, 3))
    g.at(3.48, y + 0.008, N - 0.15, 0.4, () => heap(g, 0x8f5a26, 0.19, 0.085, 0.19, 5))
    g.at(3.63, y + 0.008, N - 0.15, 0, () => heap(g, 0x2c2a2b, 0.15, 0.05, 0.2, 8))
    // switches between the scarves and the frame, and by the entrance
    g.box(ivory, 2.905, 1.0, N - 0.011, 2.935, 1.085, N)
    g.box(chalk, 3.38, 1.03, -11.06, 3.61, 1.12, -11.036)
    ball(g, glow, 3.54, 1.065, -11.034, 0.008)
  })
  // Radiator and two oak boxes with what was thrown into them
  f.trim(IN + 0.04, 0.87, -9.69, g => g.at(IN - 0.2, 0, 0, 0, () => {
    radiator(g, 0.34, -9.72, half, 1)
    for (const y of [1.14, 1.75]) {
      const [a, b, h, t] = [-10.07, -9.42, 0.46, 0.022]
      g.box(shade(oak, 0.86), 0.2, y + t, a + t, 0.212, y + h - t, b - t)
      for (const v of [y, y + h - t]) g.box(oak, 0.2, v, a, 0.53, v + t, b)
      for (const z of [a, b - t]) g.box(oak, 0.2, y + t, z, 0.529, y + h - t, z + t)
    }
    const into = (y: number, z: number, x: number, turn: number, c: number, w: number, h: number, d: number, seed: number) =>
      g.at(x, y + 0.023, z, turn, () => heap(g, c, w, h, d, seed))
    into(1.14, -9.86, 0.38, 0.2, 0x24487e, 0.36, 0.09, 0.27, 2)
    into(1.14, -9.63, 0.38, -0.3, 0x1b2540, 0.33, 0.11, 0.28, 6)
    into(1.19, -9.8, 0.37, 0.7, 0x9a2738, 0.3, 0.12, 0.24, 4)
    into(1.75, -9.8, 0.37, 0.1, 0x1c1a1f, 0.42, 0.2, 0.28, 7)
    into(1.75, -9.56, 0.4, 0.5, 0xb7b0a8, 0.2, 0.08, 0.2, 9)
    // a sleeve hanging out over the edge
    g.at(0.525, 1.175, -9.58, half, () => hung(g, silk(0x1b2540), 0.1, 0.1, 0.09, 1, 0.008))
    // brush on the lower box
    g.soft(enamel(0x2a86c0), 0.34, 1.6, -9.98, 0.37, 1.62, -9.83, 0.008)
    g.soft(black, 0.325, 1.6, -9.83, 0.385, 1.635, -9.71, 0.012)
  }))
  // the door to the hall stands open into the room, clear of the radiator
  const SWING = 1.32
  f.trim(1.96, 1, -9.05, g => {
    g.at(1.965, 0, -9.035, Math.PI - SWING, () => leaf(g, cherry, 0.87, 2.055, wenge))
    // Plaster around the opening through what used to be the outer wall.
    g.box(chalk, 2.9, 0, -9.017, 5.05, 2.81, -9)
    g.box(chalk, IN, 2.1, -9.017, 2.9, 2.81, -9)
    g.box(chalk, 1.2, 0, -9.016, 1.9615, 2.095, -8.55)
    for (const [a, b] of [
      [IN, 1.925],
      [2.935, 3.7],
    ])
      g.box(chalk, a, 0, -9.027, b, 0.07, -9.015)
  })
  for (let i = 0; i < 5; i++) {
    const t = 0.1 + i * 0.18,
      x = 1.965 - t * Math.cos(SWING),
      z = -9.035 - t * Math.sin(SWING)
    f.block(x - 0.08, z - 0.08, x + 0.08, z + 0.08)
  }
  f.block(1.2, -9.05, 1.96, -8.54)
  // Woven rug below the coats, two bowls for the dog by the radiator
  f.trim(3, 0, -9.4, g => {
    const tones = [0x2a2624, 0x5a4636, 0x1f1d1e, 0x8a7258, 0x3a302a, 0xb09a7c].map(silk)
    for (let i = 0; i < 26; i++)
      g.box(tones[(i * 5 + (i % 4)) % 6], 2.5, 0.001, -9.7 + i * 0.022, 3.68, 0.009 + 0.002 * (i % 2), -9.7 + (i + 1) * 0.022 - 0.0015)
    for (let i = 0; i < 40; i++)
      for (const s of [-1, 1]) {
        const z = -9.695 + i * 0.0143,
          x = s < 0 ? 2.5 : 3.68
        g.tube(tones[(i * 3) % 6], [x, 0.005, z], [x + s * 0.045, 0.003, z + 0.008 * Math.sin(i * 2.7)], 0.0025, 0.0018, 5)
      }
    for (const [x, z] of [
      [IN + 0.36, -10.4],
      [IN + 0.33, -10.62],
    ]) {
      g.lathe(
        enamel(0x1d8fa8),
        x,
        z,
        [
          [0.085, 0.003],
          [0.092, 0.01],
          [0.074, 0.058],
          [0.07, 0.062],
          [0.064, 0.058],
          [0.058, 0.022],
          [0, 0.018],
        ],
        36
      )
      g.tube(black, [x, 0.001, z], [x, 0.007, z], 0.094, 0.094, 36)
      g.tube(plain(0x5b3d29), [x, 0.019, z], [x, 0.024, z], 0.056, 0.056, 26)
    }
  })
}

function utility(f: Flat) {
  for (const [z, yaw] of [
    [-6.84, 0],
    [-4.67, Math.PI],
  ]) {
    f.item(3.09, yaw ? z : z - 0.54, 4.89, yaw ? z + 0.54 : z, 0.91, g => {
      for (const x of [3.55, 4.43]) drawers(g, x, z, yaw, 0.878, 0.87, 3, ivory, true)
      g.box(ivory, 3.07, 0.87, yaw ? z - 0.02 : z - 0.55, 4.92, 0.91, yaw ? z + 0.55 : z + 0.02)
      g.at(3.98, 0, yaw ? -4.13 : -7.39, yaw, () => {
        for (let i = 0; i < 10; i++) g.box(plain(i % 2 ? 0xdbc0aa : 0xe7d2bb), -0.93, 0.22 * i, 0, 0.93, 0.22 * i + 0.217, 0.017)
        for (let i = 0; i < 6; i++) g.box(walnut, -0.93, 1.4 + i * 0.032, 0.017, 0.93, 1.413 + i * 0.032, 0.022)
        for (const x of [-0.5, 0.5]) g.tube(steel, [x, 2.1, 0], [x, 1.97, 0.14], 0.04)
        if (!yaw) {
          g.box(chalk, -0.7, 0.91, 0.08, -0.32, 1.27, 0.39)
          g.box(black, -0.68, 0.96, 0.39, -0.34, 1.24, 0.403)
          g.box(honey, -0.63, 1.17, 0.404, -0.46, 1.21, 0.41)
          g.lathe(
            honey,
            -0.53,
            0.22,
            [
              [0.064, 1.27],
              [0.122, 1.37],
              [0.1, 1.37],
              [0, 1.29],
            ],
            12
          )
          bottle(g, 0.46, 0.91, 0.36, 0x476259)
        } else {
          g.box(steel, 0.16, 1.48, 0.018, 0.65, 2.16, 0.057)
          g.tube(black, [0.45, 1.92, 0.05], [0.45, 1.92, 0.07], 0.065)
          g.lathe(ivory, 0.36, 0.33, [
            [0.134, 0.91],
            [0.159, 0.97],
            [0.12, 1.035],
            [0.15, 1.17],
            [0.04, 1.21],
            [0, 1.21],
          ])
          bottle(g, -0.04, 0.91, 0.2, 0x74a7aa, 1.6)
          g.soft(enamel(0x606468), -0.81, 0.91, 0.05, -0.49, 1.16, 0.31, 0.05)
        }
      })
    })
  }
  f.trim(4.93, 1, -6.87, g => {
    radiator(g, 4.81, -5.95, -half, 1.37)
    g.box(oak, 4.67, 0.865, -6.78, 5.04, 0.896, -5.087)
    plant(g, 4.76, 0.896, -6.48, 1.12, true)
    plant(g, 4.8, 0.896, -6.25, 0.73)
    for (let i = 0; i < 4; i++) g.soft(silk(0xae9986), 4.77, 2.12 + i * 0.07, -6.83, 4.92, 2.21 + i * 0.07, -5.06, 0.031)
  })
}
