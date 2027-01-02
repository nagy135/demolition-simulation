import { LIFTED } from '../../../build/mason'
import { stair } from '../flat/kit'
import { BACK, CEILING, DOOR, KNEE, SIDE, windows } from './plan'
import {
  F,
  Flat,
  agate,
  armchair,
  ball,
  basket,
  beech,
  birch,
  black,
  board,
  books,
  chalk,
  cherry,
  chest,
  cooler,
  cover,
  dab,
  enamel,
  glass,
  grip,
  half,
  heater,
  honey,
  ivory,
  ivy,
  meadow,
  on,
  orangeFlowers,
  pad,
  petals,
  picture,
  plain,
  rose,
  sconce,
  shade,
  shelving,
  silk,
  snakePlant,
  steel,
  stroke,
  switches,
  tulips,
  wash,
  wenge,
  whiteFlowers,
  wood,
  mocha,
  type Geo,
  type Vec3,
} from './parts'

/** Hall with the stairs, and the corridor to the front rooms. */
export function hall(f: Flat) {
  // Three small canvases above the rail, the relief of a rose over the landing.
  ;[-1.02, -0.6, -0.18].forEach((x, i) => on(f, x, 1.5 - i * 0.27, BACK, 0, g => agate(g, 0.34, i)))
  on(f, -2.14, 1.5, -7.83, half, g => rose(g, 0.52, 0.7))
  on(f, -2.14, 1.5, -6.25, half, g => whiteFlowers(g, 0.58, 0.74))
  on(f, -2.14, 1.52, -4.28, half, g => orangeFlowers(g, 0.36, 0.5))
  on(f, -1.67, 1.5, -2.86, Math.PI, g => meadow(g, 0.7, 0.48))
  on(f, -2.14, 1.06, -5.72, half, g => switches(g, 1))
  on(f, -2.14, 1.06, -4.02, half, g => switches(g, 1))
  // window over the garden, with ivy on its sill
  const [a, low, e] = windows.landing
  f.trim((a + e) / 2, 1, BACK, g =>
    g.at((a + e) / 2, 0, BACK, 0, () => {
      board(g, (a - e) / 2, (e - a) / 2, low, 0.05)
      grip(g, (e - a) / 2 - 0.05, 1.42)
      ivy(g, (a - e) / 2 + 0.09, low, -0.03, 0.86)
    })
  )
  // oak on the parapet
  f.trim(-0.3, 0.93, -7.55, g => {
    g.soft(cherry, stair.top - 0.025, 0.93, -7.64, 0.86, 0.968, -7.46, 0.008)
    g.box(wood(0xb48c62), stair.top - 0.012, 0, -7.61, stair.top, 0.93, -7.49)
  })
  f.item(0.4, -7.47, 0.85, -6.58, 1.0, g => g.at(0.4, 0, -7.025, -half, () => chest(g, 0.88, 0.45, 1, 4, beech)))
  on(f, 0.86, 1.2, DOOR[0] - 0.18, -half, g => {
    switches(g, 2)
    g.box(black, -0.24, -0.045, 0, -0.16, 0.045, 0.014)
    stroke(
      g,
      honey,
      [
        [-0.225, -0.02],
        [-0.205, 0.022],
        [-0.178, 0.01],
      ],
      0.012,
      0.0145
    )
  })
  // the wall with the radiator and the fuse box
  f.trim(-0.2, 0.6, -5.12, g =>
    g.at(-0.42, 0, -5.12, Math.PI, () => {
      heater(g, 0, 1.12, 0.12, 0.78, 0.13)
      g.box(shade(chalk, 0.7), -0.19, 1.42, 0, 0.19, 1.92, 0.006)
      g.box(chalk, -0.182, 1.428, 0.004, 0.182, 1.912, 0.012)
      g.box(steel, 0.15, 1.65, 0.012, 0.165, 1.68, 0.015)
    })
  )
  f.block(-1.0, -5.27, 0.16, -5.12)
  // a white panel leans in the corner
  f.trim(0.6, 0.8, -5.2, g =>
    g.at(
      0.53,
      0,
      -5.23,
      Math.PI,
      () => {
        g.box(ivory, -0.24, 0.02, 0, 0.24, 1.52, 0.018)
        for (const u of [-0.241, 0.233]) g.box(steel, u, 0.019, -0.002, u + 0.008, 1.521, 0.02)
        g.box(shade(chalk, 0.8), -0.232, 0.84, 0.018, 0.232, 0.846, 0.0195)
      },
      1,
      0,
      -0.05
    )
  )
  f.block(0.28, -5.35, 0.8, -5.12)
  // hatch to the space below the ridge
  f.trim(-1.67, CEILING - 0.01, -3.9, g => {
    const y = CEILING - 0.001
    for (const x of [-1.98, -1.37]) g.box(shade(chalk, 0.6), x, y - 0.006, -4.45, x + 0.008, y, -3.45)
    for (const z of [-4.45, -3.458]) g.box(shade(chalk, 0.6), -1.98, y - 0.006, z, -1.362, y, z + 0.008)
    g.box(ivory, -1.968, y - 0.01, -4.438, -1.374, y, -3.462)
    g.tube(steel, [-1.67, y - 0.024, -3.55], [-1.67, y - 0.009, -3.55], 0.012)
  })
}

/** Wing chair in patchwork on wooden legs, facing +z. */
function patchwork(g: Geo) {
  const set = [0xe8e4dc, 0x7fa3ad, 0x9b8b80, 0xc9c4bc, 0x4f7480, 0xb7cdd2].map(silk),
    cloth = (i: number, j: number) => set[(Math.floor(i / 4) * 5 + Math.floor(j / 3) * 7) % 6]
  g.at(0, 0.4, 0.03, 0, () => pad(g, cloth, 0.56, 0.16, 0.54, 0.36))
  g.at(0, 0.74, -0.24, 0, () => pad(g, cloth, 0.54, 0.68, 0.14, 0.34), 1, 0, -0.16)
  for (const s of [-1, 1]) {
    g.at(s * 0.285, 0.55, 0.0, 0, () => pad(g, cloth, 0.09, 0.2, 0.46, 0.4))
    g.at(s * 0.265, 0.86, -0.2, -s * 0.5, () => pad(g, cloth, 0.08, 0.36, 0.2, 0.4))
    for (const z of [-0.2, 0.21]) g.tube(birch, [s * 0.2, 0.33, z], [s * 0.26, 0, z * 1.25], 0.02, 0.012)
  }
}

export function guest(f: Flat) {
  // The second window of this gable is closed from inside: boards fill the opening flush with the plaster, wear its
  // paint and lap over the joint by the thickness of a coat.
  const [near, sill, far, head] = windows.blind
  f.trim(-4.65, 1.2, -6, g => g.box(wash(0xf7f4eb), -SIDE - 0.006, sill - LIFTED - 0.004, near - 0.004, -SIDE + 0.0004, head - LIFTED + 0.004, far + 0.004, F.PX))
  const [a, low, e] = windows.guest,
    mid = (a + e) / 2
  f.trim(mid, 1, BACK, g =>
    g.at(mid, 0, BACK, 0, () => {
      const w = (e - a) / 2
      board(g, -w, w, low)
      heater(g, 0.1, 1.0, 0.13, 0.55)
      grip(g, w / 3 + 0.02, 1.42)
      // a small brass lamp and its shadow
      g.lathe(
        honey,
        0.12,
        0.05,
        [
          [0.05, low],
          [0.02, low + 0.02],
          [0.05, low + 0.05],
          [0.055, low + 0.075],
          [0.014, low + 0.1],
          [0, low + 0.12],
        ],
        14
      )
      g.pipe(
        honey,
        [
          [0.17, low + 0.06, 0.05],
          [0.22, low + 0.09, 0.05],
          [0.24, low + 0.1, 0.05],
        ],
        0.008
      )
    })
  )
  f.block(a, BACK, e, BACK + 0.12)
  // bookcase between the window and the corner, its broad side towards the door
  f.item(-4.63, BACK + 0.01, -4.16, -7.93, 2.14, g =>
    g.at(-4.395, 0, BACK + 0.012, 0, () => {
      const levels = [0.36, 0.67, 0.98, 1.28, 1.58, 1.86]
      shelving(g, -0.235, 0.235, 0.4, 2.14, levels, cherry, mocha)
      const u0 = -0.2,
        u1 = 0.2
      books(g, u0, u1, 0.07, 0.03, 0.36, 0.25, 3)
      for (let i = 0; i < 6; i++)
        g.box(enamel([0xb8392f, 0x2f6fa3, 0xe8e2d2, 0x3f8f5a, 0xd8b23c, 0x2b3a55][i]), u0, 0.38 + i * 0.036, 0.04, u1 - 0.02 * (i % 3), 0.413 + i * 0.036, 0.35)
      for (let i = 0; i < 5; i++)
        g.box(enamel([0x2c5d8f, 0xc2412f, 0xefe7d5, 0x6a3f75, 0xd98b2f][i]), u0 + 0.01, 0.69 + i * 0.04, 0.04, u1, 0.727 + i * 0.04, 0.34)
      g.at(0, 1.02, 0.2, 0.2, () => g.soft(ivory, -0.16, 0, -0.1, 0.12, 0.09, 0.1, 0.012))
      g.box(black, -0.17, 1.3, 0.1, -0.03, 1.4, 0.26)
      g.box(chalk, 0.0, 1.3, 0.1, 0.17, 1.33, 0.34)
      g.box(ivory, -0.02, 1.33, 0.12, 0.15, 1.355, 0.33)
      g.lathe(
        chalk,
        0.08,
        0.2,
        [
          [0.03, 1.6],
          [0.034, 1.68],
          [0.03, 1.68],
        ],
        12
      )
      g.tube(black, [-0.17, 1.66, 0.12], [-0.05, 1.7, 0.36], 0.026, 0.034, 12)
      for (let i = 0; i < 3; i++) g.box(plain([0xd9d5cb, 0xb9c0c4, 0xe7e2d6][i]), -0.16, 1.88 + i * 0.045, 0.05, 0.16, 1.92 + i * 0.045, 0.34)
    })
  )
  // stool with the snake plant, round table with a flower pot, armchair
  f.item(-4.36, -7.86, -4.02, -7.52, 0.45, g => {
    g.tube(birch, [-4.19, 0.42, -7.69], [-4.19, 0.45, -7.69], 0.17, 0.17, 20)
    for (let i = 0; i < 4; i++)
      g.at(-4.19, 0, -7.69, i * half + 0.7, () =>
        g.pipe(
          birch,
          [
            [0.1, 0.42, 0],
            [0.15, 0.4, 0],
            [0.165, 0.35, 0],
            [0.165, 0, 0],
          ],
          0.014
        )
      )
    snakePlant(g, -4.19, 0.45, -7.69, 1.02)
  })
  f.item(-3.72, -7.86, -2.98, -7.12, 0.62, g => {
    g.lathe(
      cherry,
      -3.35,
      -7.49,
      [
        [0.345, 0.595],
        [0.37, 0.605],
        [0.37, 0.617],
        [0.36, 0.622],
        [0, 0.622],
      ],
      32
    )
    g.lathe(
      black,
      -3.35,
      -7.49,
      [
        [0.24, 0.36],
        [0.27, 0.375],
        [0.26, 0.38],
        [0, 0.378],
      ],
      24
    )
    for (let i = 0; i < 4; i++) g.at(-3.35, 0, -7.49, i * half + 0.4, () => g.tube(wenge, [0.2, 0.6, 0], [0.31, 0, 0], 0.017, 0.012))
    g.lathe(
      honey,
      -3.27,
      -7.55,
      [
        [0.035, 0.622],
        [0.045, 0.7],
        [0.04, 0.7],
      ],
      12
    )
    for (let i = 0; i < 15; i++) {
      const t = i * 2.4,
        q = 0.03 + 0.012 * (i % 5)
      const p: Vec3 = [-3.27 + Math.cos(t) * q * 1.4, 0.75 + 0.05 * ((i * 0.618) % 1), -7.55 + Math.sin(t) * q * 1.4]
      g.tube(plain(0x6a7f4a), [-3.27, 0.69, -7.55], p, 0.002, 0.002, 4)
      ball(g, plain([0xd99aa8, 0xb8506a, 0xe8c9cd][i % 3]), ...p, 0.017)
    }
    g.box(black, -3.5, 0.622, -7.5, -3.38, 0.629, -7.44)
  })
  f.item(-4.5, -7.1, -3.9, -6.5, 1.02, g => g.at(-4.2, 0, -6.8, 1.05, () => patchwork(g), 0.9), 0, 'cloth')
  // long wall shelf with photographs, a small seascape below it
  on(f, -SIDE, 1.56, -6.45, half, g => {
    const w = 0.62
    g.box(shade(mocha, 0.8), -w + 0.001, 0.001, 0, w - 0.001, 0.199, 0.012)
    for (const y of [0, 0.18]) g.box(mocha, -w, y, 0, w, y + 0.022, 0.2)
    for (const u of [-w, w - 0.022]) g.box(mocha, u, 0.022, 0, u + 0.022, 0.18, 0.2)
    g.box(ivory, 0.3, 0.022, 0.05, 0.54, 0.05, 0.18)
    g.box(chalk, -0.28, 0.022, 0.05, -0.08, 0.036, 0.18)
    g.at(
      -0.36,
      0.297,
      0.09,
      0,
      () =>
        picture(g, 0.3, 0.19, plain(0x6f8a7c), z => {
          for (let i = 0; i < 12; i++)
            dab(g, plain([0xd8d0b8, 0x3f5f50, 0xb5503c, 0x9fb7a4][i % 4]), -0.11 + (i % 6) * 0.045, -0.05 + 0.05 * (i % 3), 0.03, 0.026, i, z + i * 1e-4)
        }),
      1,
      0,
      -0.12
    )
    g.at(
      0.34,
      0.302,
      0.09,
      0,
      () =>
        picture(g, 0.15, 0.2, plain(0x2b2a2e), z => {
          for (let i = 0; i < 9; i++)
            dab(g, plain([0xb2303a, 0xd9c2ac, 0xe9e4dc][i % 3]), -0.04 + (i % 3) * 0.04, -0.06 + 0.05 * Math.floor(i / 3), 0.02, 0.026, i, z + i * 1e-4)
        }),
      1,
      0,
      -0.12
    )
  })
  on(f, -SIDE, 1.36, -5.98, half, g =>
    picture(
      g,
      0.24,
      0.15,
      plain(0xe0a869),
      z => {
        stroke(
          g,
          plain(0x55606a),
          [
            [-0.12, -0.03],
            [0, -0.022],
            [0.12, -0.03],
          ],
          0.05,
          z,
          0.05
        )
        stroke(
          g,
          plain(0x2b2b33),
          [
            [-0.07, -0.022],
            [0, 0],
            [0.06, -0.018],
          ],
          0.025,
          z + 2e-4,
          0.01
        )
        dab(g, plain(0xf6dba4), 0.05, 0.035, 0.022, 0.022, 0, z + 3e-4, 12)
      },
      beech,
      0.028
    )
  )
  on(f, -SIDE, 1.98, -4.78, half, g => cooler(g, 0.66))
  on(f, -SIDE, 1.6, -4.5, half, g => sconce(g))
  // round side table, bed along the front wall, wardrobe behind the door
  f.item(-4.6, -5.68, -4.22, -5.3, 0.56, g => {
    for (const y of [0.545, 0.28])
      g.lathe(
        black,
        -4.41,
        -5.49,
        [
          [0.17, y],
          [0.19, y + 0.004],
          [0.19, y + 0.02],
          [0.18, y + 0.015],
          [0, y + 0.015],
        ],
        24
      )
    for (let i = 0; i < 4; i++) g.at(-4.41, 0, -5.49, i * half + 0.8, () => g.tube(black, [0.15, 0.55, 0], [0.175, 0, 0], 0.013))
    g.box(enamel(0x6b3230), -4.5, 0.562, -5.54, -4.37, 0.577, -5.45)
    g.lathe(
      glass,
      -4.34,
      -5.42,
      [
        [0.02, 0.56],
        [0.026, 0.64],
        [0.024, 0.64],
      ],
      10
    )
    g.box(ivory, -4.47, 0.297, -5.55, -4.33, 0.36, -5.43)
  })
  const lime = silk(0xa9b93a),
    leaves = petals(0xdfe0e4, [0x7c2f45, 0x2c2b30, 0x8a8f99, 0xa8677a], 2)
  f.item(
    -4.63,
    -5.14,
    -3.09,
    -4.24,
    0.86,
    g => {
      const frame = wood(0x8a5a44)
      g.box(frame, -4.63, 0.17, -5.14, -3.09, 0.35, -4.24, F.ALL, 0.6)
      for (const x of [-4.5, -3.2]) for (const z of [-5.06, -4.32]) g.tube(steel, [x, 0, z], [x, 0.17, z], 0.022)
      for (let i = 0; i < 3; i++) g.box(shade(frame, 0.92 + 0.07 * i), -4.64, 0.35 + i * 0.165, -5.16, -4.605, 0.508 + i * 0.165, -4.23)
      g.soft(lime, -4.6, 0.33, -5.12, -3.1, 0.5, -4.26, 0.045, 0.7)
      cover(g, -3.88, -5.11, -3.11, -4.27, 0.58, { f: 0.0, b: 0.17, r: 0.13 }, leaves, 0.055, 0.032)
      g.box(leaves(0, 1), -3.87, 0.49, -5.1, -3.12, 0.56, -4.28)
      g.at(-4.42, 0.58, -4.7, 0.12, () => pad(g, () => silk(0x8c9590), 0.3, 0.16, 0.5, 0.45), 1, 0.5)
      g.at(-4.29, 0.585, -4.72, -0.1, () => pad(g, leaves, 0.34, 0.13, 0.54, 0.45), 1, 0.34)
    },
    0,
    'cloth'
  )
  f.item(-2.99, -4.61, -2.28, -4.24, 2.12, g => {
    g.box(shade(cherry, 0.8), -2.99, 0, -4.59, -2.28, 2.12, -4.24)
    for (const [i, u] of [-2.985, -2.633].entries()) {
      g.rnd = 90 + i * 60
      g.box(wood(0xc07b45), u, 0.05, -4.61, u + 0.348, 2.11, -4.59)
      const h = i ? u + 0.03 : u + 0.318
      g.pipe(
        steel,
        [
          [h, 0.98, -4.61],
          [h, 0.98, -4.64],
          [h, 1.14, -4.64],
          [h, 1.14, -4.61],
        ],
        0.006
      )
    }
  })
  // low chest beside the door with a vase, tissues and a cable
  f.item(-2.72, -7.35, -2.27, -5.95, 0.78, g => {
    g.at(-2.72, 0, -6.65, -half, () => chest(g, 1.4, 0.44, 0.78, 3, wood(0xdfae74), true, 2))
    g.lathe(
      chalk,
      -2.45,
      -7.18,
      [
        [0.035, 0.78],
        [0.05, 0.84],
        [0.042, 0.9],
        [0.046, 0.91],
      ],
      14
    )
    for (let i = 0; i < 24; i++) {
      const t = i * 2.4,
        q = 0.03 + 0.09 * ((i * 0.618) % 1),
        p: Vec3 = [-2.45 + Math.cos(t) * q, 1.0 + 0.07 * ((i * 0.37) % 1), -7.18 + Math.sin(t) * q]
      g.tube(plain(0x7d7a74), [-2.45, 0.9, -7.18], p, 0.0018, 0.0018, 4)
      ball(g, plain(i % 3 ? 0xa79aa6 : 0xc9bdc4), ...p, 0.011)
    }
    g.at(-2.46, 0.78, -6.28, 0.25, () => {
      const box = petals(0xb98b54, [0x6d4a30, 0xe2cfa4], 2)
      g.box(box(0, 0), -0.07, 0, -0.13, 0.07, 0.09, 0.13)
      for (let i = 0; i < 8; i++)
        for (const s of [-1, 1])
          g.at(s * 0.0706, 0.045, -0.11 + i * 0.031, s * half, () => dab(g, plain(i % 2 ? 0x5e4029 : 0xe6d6ae), 0, ((i % 3) - 1) * 0.02, 0.014, 0.018, i, 0))
      g.at(0, 0.11, 0, 0.3, () => pad(g, () => ivory, 0.07, 0.09, 0.14, 0.8))
    })
    const cable: Vec3[] = Array.from({ length: 14 }, (_, i) => [-2.52 + 0.1 * Math.sin(i * 0.55), 0.785, -6.75 + i * 0.026 + 0.03 * Math.cos(i * 0.9)])
    g.pipe(enamel(0x4aa9b8), cable, 0.004, 5)
    g.pipe(
      chalk,
      cable.map(([x, y, z]): Vec3 => [x + 0.06, y, z * 0.5 - 3.45]),
      0.003,
      5
    )
  })
  on(f, -2.26, 1.32, -6.62, -half, g =>
    picture(g, 0.36, 0.6, plain(0xe4dfd2), z => {
      for (let i = 0; i < 7; i++)
        stroke(
          g,
          plain(i % 2 ? 0x2c2a2b : 0x8d8375),
          [
            [-0.06 + i * 0.02, -0.24],
            [0.05 - i * 0.012, 0],
            [-0.02 + i * 0.022, 0.2 - 0.02 * i],
          ],
          0.02,
          z + i * 1e-4,
          0.004
        )
    })
  )
  on(f, -2.26, 1.98, -7.95, -half, g => {
    g.box(black, -0.2, -0.04, 0, -0.04, 0.05, 0.016)
    g.tube(chalk, [0.06, 0, 0], [0.06, 0, 0.03], 0.055, 0.05, 18)
  })
  on(f, -2.26, 1.06, -5.72, -half, g => switches(g, 1))
}

/** Slatted heater, curtains with rings and what else belongs to the window of the bedroom. */
export function bedroom(f: Flat) {
  const [z0, low, z1] = windows.bedroom,
    mid = (z0 + z1) / 2
  f.trim(-SIDE, 1.2, mid, g =>
    g.at(-SIDE, 0, mid, half, () => {
      const w = (z1 - z0) / 2
      board(g, -w, w, low, 0.15)
      heater(g, 0.0, 0.8, 0.12, 0.6)
      grip(g, 0.03, 1.4)
      g.tube(chalk, [-w - 0.16, 2.02, 0.09], [w + 0.2, 2.02, 0.09], 0.008)
      const reds = [0xb3202a, 0xd8452f, 0x8f1a2c, 0xe06a3a].map(silk)
      for (const s of [-1, 1]) {
        const n = 25,
          m = 14,
          P: Vec3[] = []
        for (let j = 0; j < m; j++)
          for (let i = 0; i < n; i++)
            P.push([
              s * (w + 0.03) - 0.09 + (0.18 * i) / (n - 1),
              0.78 + (1.25 * j) / (m - 1),
              0.1 + 0.022 * Math.sin((i / (n - 1)) * Math.PI * 8) + 0.004 * Math.sin(j * 1.3),
            ])
        const of = (i: number, j: number) => reds[(Math.floor(i / 5) * 3 + Math.floor(j / 2) * 5 + (i % 4 === 0 ? 1 : 0)) % 4]
        g.sheet(n, m, P, of)
        g.sheet(
          n,
          m,
          P.map((_, k) => {
            const j = Math.floor(k / n),
              i = n - 1 - (k % n),
              p = P[j * n + i]
            return [p[0], p[1], p[2] - 0.003] as Vec3
          }),
          (i, j) => of(n - 2 - i, j)
        )
        for (let i = 0; i < 4; i++)
          g.tube(steel, [s * (w + 0.03) - 0.07 + i * 0.045, 2.0, 0.09], [s * (w + 0.03) - 0.065 + i * 0.045, 2.0, 0.09], 0.02, 0.02, 12)
      }
      basket(g, plain(0x9b7447), -0.16, low, 0.05, 0.065, 0.05)
      g.pipe(
        plain(0x7b5835),
        [
          [-0.22, low + 0.04, 0.05],
          [-0.2, low + 0.11, 0.05],
          [-0.12, low + 0.11, 0.05],
          [-0.1, low + 0.04, 0.05],
        ],
        0.005
      )
    })
  )
  // chest along the red wall with a wooden bowl and a golden cat
  f.item(-4.6, -4.09, -3.3, -3.72, 0.78, g => {
    const ash = wood(0xa88674)
    g.box(ash, -4.6, 0, -4.09, -3.3, 0.755, -3.74, F.ALL, 0.6)
    g.box(ash, -4.61, 0.755, -4.095, -3.29, 0.78, -3.72)
    g.box(birch, -4.61, 0.7802, -3.93, -3.29, 0.7812, -3.918)
    for (let i = 0; i < 3; i++) {
      const a = -4.595 + i * 0.432
      g.rnd = 70 * i + 30
      for (const [y, h] of [
        [0.06, 0.335],
        [0.4, 0.75],
      ])
        g.box(ash, a, y, -3.74, a + 0.427, h, -3.722)
      g.box(birch, a, 0.383, -3.736, a + 0.427, 0.392, -3.728)
    }
    g.lathe(
      wood(0x6e4a35),
      -4.42,
      -3.93,
      [
        [0.05, 0.781],
        [0.1, 0.81],
        [0.135, 0.85],
        [0.12, 0.845],
        [0.05, 0.8],
        [0, 0.797],
      ],
      20
    )
    g.lathe(
      honey,
      -4.1,
      -3.98,
      [
        [0.032, 0.781],
        [0.038, 0.81],
        [0.024, 0.85],
        [0.028, 0.875],
        [0.018, 0.9],
        [0, 0.903],
      ],
      12
    )
    for (const s of [-1, 1]) g.tube(honey, [-4.1 + s * 0.013, 0.895, -3.98], [-4.1 + s * 0.017, 0.92, -3.98], 0.008, 0.001, 5)
  })
  on(f, -4.05, 1.38, -4.1, 0, g =>
    g.at(0, 0, 0, 0, () => {
      const oval = (r: number, k: number): Vec3 => [Math.cos(k) * r * 0.62, Math.sin(k) * r, 0.02]
      for (let i = 0; i < 26; i++) {
        const t = (i * Math.PI) / 13
        g.tube(black, oval(0.2, t), oval(0.2, t + Math.PI / 13), 0.024, 0.024, 8)
      }
      g.poly(
        enamel(0xb8bfc4),
        Array.from({ length: 26 }, (_, i) => {
          const [x, y] = oval(0.19, (i * Math.PI) / 13)
          return [x, y, 0.016] as Vec3
        })
      )
    })
  )
  on(f, -3.5, 1.5, -4.1, 0, g => tulips(g, 0.46, 0.68))
  on(f, -SIDE, 2.04, -3.72, half, g => cooler(g, 0.62))
  on(f, -SIDE, 1.5, -2.47, half, g =>
    picture(
      g,
      0.2,
      0.27,
      plain(0x3b372c),
      z => {
        g.box(plain(0x1f1d1b), -0.02, -0.1, 0.022, 0.02, -0.02, z)
        for (let i = 0; i < 9; i++)
          dab(g, plain(i % 3 ? 0xe9e4d3 : 0xcfc49a), Math.cos(i * 2.4) * 0.035, 0.035 + Math.sin(i * 2.4) * 0.035, 0.015, 0.013, i, z + 3e-4 + i * 1e-4)
      },
      wenge,
      0.022
    )
  )
  f.item(-4.58, -2.56, -3.98, -1.94, 0.86, g => g.at(-4.29, 0, -2.26, 2.0, () => armchair(g), 0.92), 0, 'cloth')
  // night table in the low corner
  f.item(-4.6, -1.5, -4.08, KNEE - 0.02, 0.46, g => {
    g.box(wenge, -4.6, 0.42, -1.5, -4.08, 0.46, KNEE - 0.02)
    g.box(wenge, -4.58, 0.27, -1.48, -4.1, 0.42, KNEE - 0.03)
    for (const x of [-4.58, -4.14]) for (const z of [-1.48, KNEE - 0.08]) g.box(wenge, x, 0, z, x + 0.04, 0.27, z + 0.04)
  })
  // bed below the slope: slatted head, bare mattress, a tiger cushion and a folded blanket
  f.item(
    -4.0,
    -2.66,
    -2.78,
    KNEE - 0.01,
    0.62,
    g => {
      g.box(birch, -4.0, 0.05, -2.66, -2.78, 0.33, -2.63, F.ALL, 0.6)
      for (const x of [-4.0, -2.81]) g.box(birch, x, 0.05, -2.64, x + 0.03, 0.33, KNEE - 0.03, F.ALL, 0.6)
      for (const y of [0.46, 0.575]) g.box(birch, -4.0, y, KNEE - 0.05, -2.78, y + 0.085, KNEE - 0.025)
      for (const x of [-3.7, -3.1]) g.box(steel, x, 0.3, KNEE - 0.025, x + 0.02, 0.66, KNEE - 0.012)
      g.box(chalk, -3.965, 0.2, -2.625, -2.815, 0.4, KNEE - 0.06)
      const n = 42,
        m = 58,
        P: Vec3[] = [],
        tick = silk(0xeceae0)
      for (let j = 0; j < m; j++)
        for (let i = 0; i < n; i++) {
          const u = i / (n - 1),
            v = j / (m - 1),
            edge = Math.min(u, 1 - u, v, 1 - v)
          P.push([
            -3.965 + 1.15 * u,
            0.405 + 0.018 * Math.min(1, edge * 14) + 0.007 * Math.sin(u * 44 + 2 * Math.sin(v * 21)) * Math.sin(v * 52),
            -2.625 + 1.62 * (1 - v),
          ])
        }
      g.sheet(
        n,
        m,
        P,
        () => tick,
        i => (i === 0 || i === n - 1 ? 0.8 : 1)
      )
      const tiger = (i: number, j: number) => silk((i * 3 + j * 2 + ((i * j) % 5)) % 7 < 3 ? 0x2b2119 : i % 3 ? 0xe5cfa8 : 0xc99a5c)
      g.at(-3.45, 0.47, -1.72, 0.4, () => pad(g, tiger, 0.36, 0.1, 0.34, 0.42))
      for (const [x, z, yaw, s] of [
        [-3.72, -2.02, 0.5, 1],
        [-3.66, -1.98, 0.2, 0.82],
      ])
        g.at(x, 0.44 + (1 - s) * 0.25, z, yaw, () =>
          cover(g, -0.2 * s, -0.24 * s, 0.2 * s, 0.24 * s, 0.05, { l: 0.04, r: 0.04, f: 0.04, b: 0.04 }, () => silk(0xdfe0e8), 0.02, 0.03)
        )
    },
    0,
    'cloth'
  )
  // day bed along the inner wall below a quilt
  const plum = [silk(0x5a3a48), silk(0x4d303e)]
  f.item(
    -2.72,
    -2.32,
    -2.28,
    KNEE - 0.02,
    0.64,
    g => {
      g.box(plum[1], -2.7, 0.08, -2.3, -2.29, 0.62, KNEE - 0.03)
      cover(g, -2.71, -2.31, -2.285, KNEE - 0.03, 0.645, { l: 0.5, b: 0.46 }, (i, j) => plum[(i + j) % 2], 0.014, 0.04)
      for (const [y, z, t] of [
        [0.72, -2.0, 0.2],
        [0.8, -1.86, -0.25],
      ])
        g.at(-2.5, y, z, t, () => pad(g, () => silk(0x3b2b2d), 0.36, 0.13, 0.42, 0.45), 1, 0.12)
    },
    0,
    'cloth'
  )
  f.item(-2.86, -2.94, -2.28, -2.38, 0.86, g => g.at(-2.56, 0, -2.66, -half, () => armchair(g), 0.86), 0, 'cloth')
  on(f, -2.26, 1.42, -2.68, -half, g => {
    for (const [a, c, e, d] of [
      [-0.2, -0.28, -0.155, 0.28],
      [0.155, -0.28, 0.2, 0.28],
      [-0.155, -0.28, 0.155, -0.235],
      [-0.155, 0.235, 0.155, 0.28],
    ])
      g.box(beech, a, c, 0, e, d, 0.026)
    g.box(enamel(0xc3ccd2), -0.156, -0.236, 0, 0.156, 0.236, 0.012)
  })
  on(f, -2.26, 1.05, -2.9, -half, g => switches(g, 1))
  on(f, -2.26, 1.46, -2.12, -half, g => {
    g.box(beech, -0.17, 0, 0, 0.17, 0.014, 0.17)
    for (const [i, c] of [0xc4602e, 0xb5552a, 0x8e1a3a, 0x9c2145].entries())
      g.at(0, 0.036 + i * 0.036, 0.085, 0.1 * (i - 1), () => pad(g, () => silk(c), 0.3 - 0.02 * i, 0.044, 0.16, 0.3))
    g.pipe(
      steel,
      [
        [0.03, 0, 0.09],
        [0.03, -0.07, 0.09],
        [0.05, -0.09, 0.09],
      ],
      0.004
    )
    for (const z of [0.07, 0.1])
      g.pipe(
        black,
        [
          [0.05, -0.08, z],
          [0.04, -0.13, z],
          [-0.12, -0.21, z],
          [-0.1, -0.225, z],
          [0.19, -0.225, z],
          [0.2, -0.21, z],
          [0.04, -0.13, z],
        ],
        0.006
      )
  })
}
