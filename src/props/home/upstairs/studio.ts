import { KNEE, LOW, SIDE, THICK, headroom, windows } from './plan'
import {
  F,
  Flat,
  ball,
  birch,
  black,
  board,
  books,
  carton,
  chalk,
  cherry,
  dab,
  enamel,
  glass,
  glow,
  grip,
  half,
  ivory,
  mocha,
  on,
  pad,
  petals,
  picture,
  plain,
  rng,
  shade,
  silk,
  spots,
  steel,
  switches,
  tub,
  wenge,
  wood,
  type Geo,
  type Vec3,
} from './parts'

/** Oak chair with a dark seat and a woven back between bent posts, facing +z. */
function chair(g: Geo) {
  const oak = wood(0xc98b52),
    weave = silk(0x4a4644)
  for (const s of [-1, 1]) {
    g.pipe(
      oak,
      [
        [s * 0.19, 0, -0.23],
        [s * 0.19, 0.42, -0.19],
        [s * 0.19, 0.72, -0.21],
        [s * 0.19, 0.96, -0.28],
      ],
      0.02,
      7
    )
    g.tube(oak, [s * 0.19, 0, 0.2], [s * 0.18, 0.41, 0.18], 0.018, 0.021)
    g.tube(oak, [s * 0.185, 0.37, -0.19], [s * 0.18, 0.37, 0.18], 0.016)
  }
  for (const z of [-0.18, 0.18]) g.tube(oak, [-0.18, 0.37, z], [0.18, 0.37, z], 0.016)
  g.at(0, 0.44, 0, 0, () => pad(g, () => silk(0x39333a), 0.42, 0.075, 0.42, 0.3))
  g.pipe(
    steel,
    [
      [-0.23, 0.955, -0.27],
      [-0.1, 0.965, -0.295],
      [0.1, 0.965, -0.295],
      [0.23, 0.955, -0.27],
    ],
    0.013,
    7
  )
  for (let i = 0; i < 9; i++) g.tube(weave, [-0.18, 0.55 + i * 0.045, -0.198 - i * 0.009], [0.18, 0.55 + i * 0.045, -0.198 - i * 0.009], 0.007, 0.007, 5)
  for (let i = 0; i < 9; i++) g.tube(weave, [-0.16 + i * 0.04, 0.52, -0.194], [-0.16 + i * 0.04, 0.94, -0.275], 0.007, 0.007, 5)
}

/** Desk in the alcove beside the bedroom, the fridge and the boxes under the slope, the long table. */
export function study(f: Flat) {
  const oak = wood(0xc7a47c),
    r = rng(33)
  // everything on the desk is drawn in front of the wall: u from the pier to the eaves
  f.item(-2.13, -2.7, -1.52, -1.62, 0.76, g =>
    g.at(-2.14, 0, -2.16, half, () => {
      // u > 0 lies towards the pier
      g.box(oak, -0.54, 0.72, 0.01, 0.54, 0.75, 0.62)
      for (const u of [-0.5, 0.5]) for (const z of [0.08, 0.56]) g.tube(steel, [u, 0, z], [u, 0.72, z], 0.018)
      // drawers below, folders in a row beside them
      g.box(birch, 0.16, 0.06, 0.12, 0.5, 0.6, 0.55, F.ALL, 0.7)
      for (let i = 0; i < 3; i++) {
        g.box(birch, 0.165, 0.08 + i * 0.172, 0.55, 0.495, 0.245 + i * 0.172, 0.566)
        g.box(steel, 0.28, 0.16 + i * 0.172, 0.566, 0.38, 0.172 + i * 0.172, 0.585)
      }
      g.box(oak, -0.5, 0.24, 0.02, 0.14, 0.26, 0.3)
      for (let i = 0; i < 13; i++) {
        const u = -0.47 + i * 0.046
        g.box(plain([0x26395f, 0xeae6dc, 0x222226][i % 3]), u, 0.26, 0.03, u + 0.042, 0.56, 0.27)
        g.tube(steel, [u + 0.021, 0.32, 0.27], [u + 0.021, 0.32, 0.272], 0.01, 0.01, 8)
      }
      // screen, keyboard, printer, tower
      g.at(0.1, 0.75, 0.3, -0.12, () => {
        g.box(black, -0.1, 0, -0.08, 0.1, 0.014, 0.08)
        g.box(black, -0.02, 0.01, -0.03, 0.02, 0.15, -0.01)
        g.soft(enamel(0xb9bcbd), -0.23, 0.1, -0.02, 0.23, 0.42, 0.02, 0.008)
        g.box(enamel(0x1b2024), -0.205, 0.125, 0.018, 0.205, 0.398, 0.0215)
      })
      g.box(black, -0.08, 0.75, 0.42, 0.29, 0.768, 0.55)
      for (let i = 0; i < 5; i++)
        for (let k = 0; k < 14; k++)
          g.box(enamel(0x3b3a40), -0.07 + k * 0.025, 0.768, 0.43 + i * 0.022, -0.05 + k * 0.025, 0.773, 0.447 + i * 0.022, F.NOBOTTOM)
      g.soft(ivory, 0.34, 0.75, 0.45, 0.39, 0.775, 0.53, 0.012)
      g.soft(enamel(0x2a2b2f), 0.37, 0.75, 0.06, 0.53, 1.12, 0.44, 0.01)
      g.box(enamel(0x4b87c9), 0.44, 1.06, 0.44, 0.46, 1.064, 0.4415)
      g.soft(black, -0.52, 0.75, 0.1, -0.2, 0.87, 0.42, 0.02)
      g.box(ivory, -0.47, 0.87, 0.16, -0.25, 0.878, 0.38)
      g.box(enamel(0x3a6cc0), -0.23, 0.79, 0.42, -0.215, 0.8, 0.422)
      for (let i = 0; i < 6; i++)
        g.box(plain([0xf2efe6, 0xdfe5ea, 0xf0e2c8][i % 3]), -0.17 + r() * 0.02, 0.75 + i * 0.006, 0.15 + r() * 0.02, 0.0 + r() * 0.02, 0.755 + i * 0.006, 0.36)
      g.lathe(
        enamel(0xc3402f),
        0.3,
        0.3,
        [
          [0.03, 0.75],
          [0.034, 0.84],
          [0.03, 0.84],
        ],
        12
      )
      for (let i = 0; i < 6; i++)
        g.tube(
          enamel([0xe0b62f, 0x2f69a8, 0xcf3d33, 0x393939][i % 4]),
          [0.3, 0.78, 0.3],
          [0.3 + Math.cos(i) * 0.03, 0.92 + 0.01 * i, 0.3 + Math.sin(i) * 0.03],
          0.0035,
          0.0035,
          5
        )
    })
  )
  on(f, -2.14, 0, -2.3, half, g => {
    // three boards follow the slope: u to the pier grows, the eaves cut them short
    for (const [y, u0] of [
      [1.2, -0.42],
      [1.5, -0.12],
      [1.83, 0.14],
    ]) {
      g.box(oak, u0, y, 0.004, 0.42, y + 0.02, 0.27)
      for (const u of [u0 + 0.06, 0.38]) g.box(steel, u, y - 0.12, 0.004, u + 0.014, y, 0.02)
    }
    for (let i = 0; i < 7; i++) g.box(plain(i % 3 ? 0xefeadf : 0xcfd6db), -0.38 + 0.004 * i, 1.22 + i * 0.013, 0.03, -0.12 + 0.003 * i, 1.231 + i * 0.013, 0.25)
    books(g, 0.0, 0.38, 1.22, 0.03, 0.24, 0.22, 12)
    for (let i = 0; i < 9; i++) {
      const u = -0.08 + i * 0.05
      g.box(plain([0xe9e6de, 0xa6c13c, 0x2f3d5f, 0xe9e6de, 0x23232a][i % 5]), u, 1.52, 0.03, u + 0.045, 1.81, 0.25)
      g.box(ivory, u + 0.008, 1.62, 0.25, u + 0.037, 1.72, 0.2515)
    }
    g.soft(enamel(0x2f9bb0), 0.15, 1.85, 0.03, 0.27, 1.95, 0.24, 0.01)
    for (const [u, h] of [
      [0.31, 0.2],
      [0.38, 0.23],
    ])
      g.soft(black, u - 0.03, 1.85, 0.08, u + 0.03, 1.85 + h, 0.22, 0.008)
  })
  on(f, -2.14, 2.14, -2.62, half, g => {
    g.tube(chalk, [-0.02, -0.02, 0.05], [-0.02, -0.02, 0.09], 0.1, 0.1, 22)
    for (let i = 0; i < 18; i++) g.at(-0.02, -0.02, 0.092, 0, () => g.box(shade(chalk, 0.7), 0.02, -0.0015, 0, 0.095, 0.0015, 0.004), 1, (i * Math.PI) / 9)
  })
  on(f, -1.14, 1.08, -2.83, half, g => switches(g, 1))
  // swivel chair in red
  f.item(
    -1.42,
    -2.42,
    -0.94,
    -1.94,
    0.94,
    g =>
      g.at(-1.18, 0, -2.18, -half - 0.5, () => {
        const red = silk(0xb3262e)
        for (let i = 0; i < 5; i++) {
          const t = i * 1.2566
          g.tube(steel, [0, 0.1, 0], [Math.cos(t) * 0.23, 0.06, Math.sin(t) * 0.23], 0.017, 0.011)
          g.tube(black, [Math.cos(t) * 0.23 - 0.012, 0.026, Math.sin(t) * 0.23], [Math.cos(t) * 0.23 + 0.012, 0.026, Math.sin(t) * 0.23], 0.026, 0.026, 10)
        }
        g.tube(steel, [0, 0.08, 0], [0, 0.42, 0], 0.022)
        g.at(0, 0.46, 0, 0, () => pad(g, (i, j) => (j > 8 && i % 9 < 5 ? silk(0xd9b9b4) : red), 0.42, 0.08, 0.42, 0.35))
        g.at(0, 0.73, -0.2, 0, () => pad(g, () => red, 0.4, 0.42, 0.05, 0.3), 1, 0, -0.16)
        for (const s of [-1, 1])
          g.pipe(
            steel,
            [
              [s * 0.15, 0.42, 0],
              [s * 0.25, 0.46, 0],
              [s * 0.26, 0.64, 0.06],
              [s * 0.25, 0.64, -0.17],
              [s * 0.18, 0.6, -0.22],
            ],
            0.012
          )
      }),
    0,
    'cloth'
  )
  f.item(-1.44, -1.86, -1.24, -1.66, 0.28, g => {
    g.lathe(
      black,
      -1.34,
      -1.76,
      [
        [0.075, 0],
        [0.1, 0.28],
        [0.092, 0.28],
        [0.07, 0.02],
        [0, 0.02],
      ],
      18,
      0.6
    )
  })
  // small fridge with magnets, a low table with a yellow ball, cartons
  f.item(-2.12, -1.58, -1.66, -1.14, 0.84, g => {
    g.soft(ivory, -2.12, 0.02, -1.58, -1.68, 0.84, -1.14, 0.014)
    g.soft(ivory, -1.7, 0.04, -1.575, -1.66, 0.83, -1.145, 0.012)
    g.pipe(
      steel,
      [
        [-1.66, 0.5, -1.54],
        [-1.635, 0.5, -1.54],
        [-1.635, 0.72, -1.54],
        [-1.66, 0.72, -1.54],
      ],
      0.007
    )
    for (let i = 0; i < 7; i++)
      g.box(
        enamel([0xc8402f, 0xe2b63a, 0x3f78a8, 0x55964f][i % 4]),
        -1.66,
        0.42 + 0.05 * i,
        -1.42 + 0.03 * ((i * 5) % 7),
        -1.654,
        0.45 + 0.05 * i,
        -1.385 + 0.03 * ((i * 5) % 7)
      )
  })
  f.item(-1.56, -1.42, -0.68, KNEE - 0.02, 0.62, g => {
    g.box(cherry, -1.56, 0.34, -1.42, -0.68, 0.365, KNEE - 0.04)
    g.box(cherry, -1.52, 0.12, -1.38, -0.72, 0.14, KNEE - 0.06)
    for (const x of [-1.55, -0.73]) for (const z of [-1.41, KNEE - 0.09]) g.box(cherry, x, 0, z, x + 0.045, 0.34, z + 0.045)
    g.lathe(
      enamel(0xe3b32a),
      -1.26,
      -1.2,
      [
        [0, 0.37],
        [0.09, 0.39],
        [0.128, 0.46],
        [0.128, 0.5],
        [0.09, 0.57],
        [0, 0.6],
      ],
      20
    )
    for (let i = 0; i < 3; i++) g.box(plain([0x3a3230, 0x6f655c, 0x8d4b36][i]), -1.04, 0.365 + i * 0.03, -1.36, -0.78, 0.393 + i * 0.03, -1.12)
  })
  // the rest is drawn in front of KNEE and stands in front of the low wall
  f.shifted(LOW - KNEE, () => {
    f.item(-0.5, -1.44, -0.03, -1.02, 0.34, g => carton(g, -0.43, 0, -1.42, -0.09, 0.29, -1.04, true))
    f.item(0.02, -1.44, 0.5, KNEE - 0.04, 0.5, g => {
      carton(g, 0.04, 0, -1.42, 0.46, 0.27, -1.0)
      carton(g, 0.08, 0.27, -1.4, 0.4, 0.46, -1.06)
    })
    // long dark table below the slope with its chairs
    f.item(0.96, -1.82, 2.46, -1.14, 0.76, g => {
      g.soft(wenge, 0.96, 0.71, -1.82, 2.46, 0.755, -1.14, 0.006)
      g.box(shade(wenge, 0.7), 1.04, 0.62, -1.75, 2.38, 0.71, -1.21)
      for (const x of [0.99, 2.35]) for (const z of [-1.79, -1.25]) g.box(wenge, x, 0, z, x + 0.08, 0.71, z + 0.08)
    })
    for (const [x, z, yaw] of [
      [1.38, -2.02, 0.06],
      [2.04, -2.06, -0.12],
    ])
      f.item(x - 0.22, z - 0.24, x + 0.22, z + 0.17, 0.92, g => g.at(x, 0, z, yaw, () => chair(g), 0.93), 0, 'cloth')
    f.item(0.5, -1.72, 0.92, -1.3, 0.92, g => g.at(0.7, 0, -1.52, half, () => chair(g), 0.9), 0, 'cloth')
    // two low tables with folded blankets
    f.item(
      2.5,
      -1.55,
      3.86,
      KNEE - 0.03,
      0.62,
      g => {
        for (const [a, e] of [
          [2.5, 2.98],
          [3.04, 3.86],
        ]) {
          g.box(birch, a, 0.36, -1.52, e, 0.4, KNEE - 0.04)
          for (const x of [a, e - 0.05]) for (const z of [-1.52, KNEE - 0.09]) g.box(birch, x, 0, z, x + 0.05, 0.36, z + 0.05)
          g.box(birch, a + 0.05, 0.13, -1.48, e - 0.05, 0.15, KNEE - 0.08)
        }
        const plaid = petals(0xd8d2c6, [0x8c3b3f, 0x49525f, 0xa9b39a], 2)
        for (const [x, z, y, c] of [
          [3.22, -1.27, 0.4, 0x3d4a3e],
          [3.6, -1.26, 0.4, 0x2f3138],
          [3.24, -1.28, 0.455, 0x49453f],
          [3.58, -1.27, 0.455, 0x56614f],
        ])
          g.at(x, y + 0.03, z, 0.04, () => pad(g, () => silk(c), 0.36, 0.062, 0.44, 0.22))
        g.at(3.26, 0.54, -1.3, 0.06, () => pad(g, plaid, 0.34, 0.05, 0.38, 0.22))
        g.at(2.74, 0.43, -1.25, 0.1, () => pad(g, () => silk(0x37343a), 0.38, 0.07, 0.42, 0.24))
        tub(g, enamel(0xc9d2d4), 3.2, 0.15, -1.44, 3.66, 0.3, -1.1)
      },
      0,
      'cloth'
    )
  })
}

/** Ironing, freezer and the kitchen with its corner counter. */
export function kitchen(f: Flat) {
  const N = -3.77, // face of the light wall; what belongs to the thick one is drawn here too, and then moved back
    BACKWARDS = THICK.z1 - N,
    END = LOW - 0.4 // of the counter
  spots(f, 0.35, headroom(-3.35), -3.35, 0.12, [0xd9b52c, 0xb3262e, 0x2f52a3, 0xb3262e], 0.7)
  spots(f, 2.5, headroom(-3.35), -3.35, -0.3, [0x5a1c22, 0x5a1c22, 0x26262a, 0x5a1c22], 0.7)
  // ironing board with the steam station on it, laundry below
  f.item(
    -0.3,
    -3.66,
    0.86,
    -3.26,
    0.98,
    g => {
      const y = 0.82,
        P: Vec3[] = [],
        n = 26
      const wide = (k: number) => 0.17 * Math.min(1, Math.sqrt(k * 5.5)) * (k > 0.93 ? 1 - (k - 0.93) * 2.5 : 1)
      for (const s of [-1, 1])
        for (let i = 0; i <= n; i++) {
          const k = i / n
          P.push([-0.3 + k * 0.86, y + 0.03 * 0, -3.46 - s * Math.max(0.004, wide(k))])
        }
      const flowers = petals(0xc9d4d4, [0x8fa4a6, 0x6f8a93, 0xe6e1d2], 2)
      // seen from above: the row nearer to the viewer first
      const top = [...P.slice(0, n + 1).map((p): Vec3 => [p[0], p[1], -6.92 - p[2]]), ...P.slice(n + 1).map((p): Vec3 => [p[0], p[1], -6.92 - p[2]])]
      g.sheet(n + 1, 2, top, (i, j) => flowers(i, j))
      g.sheet(
        n + 1,
        2,
        [...top.slice(n + 1), ...top.slice(0, n + 1)].map((p): Vec3 => [p[0], p[1] - 0.028, p[2]]),
        () => silk(0x9aa6a8)
      )
      for (let i = 0; i < n; i++)
        for (const row of [0, n + 1]) {
          const [a, e] = row ? [top[row + i + 1], top[row + i]] : [top[i], top[i + 1]]
          g.quad(silk(0xb4c0c2), a[0], a[1] - 0.028, a[2], e[0], e[1] - 0.028, e[2], ...e, ...a)
        }
      for (const s of [-1, 1]) {
        g.tube(ivory, [-0.02, 0.79, -3.46 + s * 0.05], [0.62, 0.02, -3.46 + s * 0.05], 0.014)
        g.tube(ivory, [0.5, 0.79, -3.46 + s * 0.07], [-0.12, 0.02, -3.46 + s * 0.07], 0.014)
      }
      for (const x of [-0.12, 0.62]) g.tube(ivory, [x, 0.02, -3.62], [x, 0.02, -3.3], 0.016)
      // tray and station
      g.pipe(
        ivory,
        [
          [0.54, 0.8, -3.6],
          [0.84, 0.8, -3.6],
          [0.84, 0.8, -3.32],
          [0.54, 0.8, -3.32],
        ],
        0.011
      )
      for (let i = 0; i < 5; i++) g.tube(ivory, [0.6 + i * 0.05, 0.8, -3.6], [0.6 + i * 0.05, 0.8, -3.32], 0.006)
      g.soft(ivory, 0.56, 0.81, -3.59, 0.84, 0.92, -3.34, 0.03)
      g.box(enamel(0x23365a), 0.6, 0.86, -3.34, 0.8, 0.9, -3.337)
      g.at(
        0.69,
        0.925,
        -3.46,
        0.5,
        () => {
          const hull = (y: number, k: number): Vec3[] => [
            [0.13 * k, y, 0],
            [0.05, y, 0.052 * k],
            [-0.11 * k, y, 0.05 * k],
            [-0.11 * k, y, -0.05 * k],
            [0.05, y, -0.052 * k],
          ]
          const rings = [hull(0, 1), hull(0.03, 0.98), hull(0.075, 0.7)],
            c = [steel, ivory, enamel(0x22375f)]
          for (let k = 0; k < 2; k++)
            for (let i = 0; i < 5; i++) {
              const j = (i + 1) % 5
              g.quad(c[k], ...rings[k][j], ...rings[k][i], ...rings[k + 1][i], ...rings[k + 1][j])
            }
          g.poly(c[2], [...rings[2]].reverse())
          g.pipe(
            enamel(0x22375f),
            [
              [0.07, 0.06, 0],
              [0.05, 0.13, 0],
              [-0.07, 0.135, 0],
              [-0.1, 0.06, 0],
            ],
            0.014
          )
        },
        1.05
      )
      g.pipe(
        enamel(0x4a84b4),
        Array.from({ length: 22 }, (_, i): Vec3 => [0.58 + 0.022 * Math.cos(i * 1.5), 0.86 - i * 0.028, -3.3 + 0.022 * Math.sin(i * 1.5)]),
        0.006,
        5
      )
      const mesh = ivory
      tub(g, mesh, 0.1, 0.03, -3.6, 0.5, 0.27, -3.32)
      for (let i = 0; i < 9; i++)
        for (let j = 0; j < 3; j++) g.box(shade(mesh, 0.42), 0.125 + i * 0.041, 0.075 + j * 0.055, -3.32, 0.147 + i * 0.041, 0.11 + j * 0.055, -3.3195)
      g.at(0.3, 0.29, -3.46, 0, () => pad(g, petals(0x2e2f37, [0xd9dade, 0x8d95a0], 2), 0.36, 0.14, 0.25, 0.5))
      g.box(ivory, 0.5, 0.0, -3.5, 0.51, 0.03, -3.42)
    },
    0,
    'cloth'
  )
  on(f, 0.1, 1.72, N, 0, g => {
    g.tube(enamel(0xd9b52c), [0, 0, 0], [0, 0, 0.05], 0.03, 0.022, 12)
    g.tube(enamel(0xb3262e), [0.03, -0.01, 0.05], [0.07, -0.03, 0.09], 0.024, 0.03, 12)
    g.tube(glow, [-0.03, -0.02, 0.05], [-0.06, -0.05, 0.1], 0.02, 0.034, 12)
  })
  on(f, 0.52, 1.42, N, 0, g => {
    g.box(ivory, -0.018, -0.04, 0, 0.018, 0.04, 0.012)
    g.tube(shade(chalk, 0.6), [0, -0.04, 0.006], [0, -0.72, 0.006], 0.002, 0.002, 4)
  })
  f.shifted(BACKWARDS, () => {
    on(f, 1.94, 1.14, N, 0, g => switches(g, 1, plain(0xe6dcb8)))
    // chest freezer
    f.item(1.2, -3.74, 1.78, -3.22, 0.86, g => {
      g.soft(ivory, 1.21, 0.03, -3.74, 1.77, 0.78, -3.24, 0.012)
      g.soft(ivory, 1.2, 0.785, -3.745, 1.78, 0.86, -3.225, 0.02)
      g.box(shade(chalk, 0.7), 1.41, 0.8, -3.226, 1.57, 0.83, -3.222)
      g.box(black, 1.62, 0.07, -3.24, 1.7, 0.2, -3.238)
      for (let i = 0; i < 5; i++) g.box(shade(steel, 0.7), 1.625, 0.085 + i * 0.022, -3.238, 1.695, 0.092 + i * 0.022, -3.2365)
      g.box(shade(steel, 0.6), 1.45, 0.62, -3.24, 1.53, 0.632, -3.2385)
      for (const x of [1.25, 1.7]) g.tube(black, [x, 0, -3.3], [x, 0.03, -3.3], 0.018)
    })
  })
  // counter along both walls
  const top = plain(0xd6ccb8),
    front = wood(0x8b5b48)
  const bow = (g: Geo, u0: number, u1: number, y: number, z: number) =>
    g.pipe(
      steel,
      [
        [u0, y, z],
        [u0, y, z + 0.03],
        [u1, y, z + 0.03],
        [u1, y, z],
      ],
      0.006
    )
  f.shifted(BACKWARDS, () => {
    f.item(3.16, N + 0.01, 4.1, -3.22, 0.9, g => {
      g.box(shade(front, 0.6), 3.2, 0, N + 0.02, 4.1, 0.1, -3.3)
      g.box(front, 3.17, 0.1, N + 0.02, 4.1, 0.86, -3.245, F.ALL, 0.7)
      g.soft(top, 3.15, 0.86, N + 0.005, 4.1, 0.9, -3.21, 0.007)
      // oven
      g.box(steel, 3.2, 0.13, -3.245, 3.7, 0.84, -3.228)
      g.box(black, 3.2, 0.79, -3.228, 3.7, 0.845, -3.222)
      g.box(enamel(0x1c1b1e), 3.235, 0.18, -3.228, 3.665, 0.6, -3.223)
      g.box(enamel(0x2a2224), 3.27, 0.72, -3.228, 3.42, 0.765, -3.2255)
      for (let i = 0; i < 4; i++) g.box({ ...glow, r: 255, g: 40, b: 30 }, 3.29 + i * 0.03, 0.732, -3.2255, 3.308 + i * 0.03, 0.754, -3.2245)
      for (const u of [3.5, 3.58, 3.65]) g.tube(steel, [u, 0.742, -3.228], [u, 0.742, -3.2], 0.017, 0.014, 12)
      g.pipe(
        steel,
        [
          [3.25, 0.62, -3.228],
          [3.27, 0.64, -3.18],
          [3.45, 0.65, -3.165],
          [3.63, 0.64, -3.18],
          [3.65, 0.62, -3.228],
        ],
        0.012,
        8
      )
      // drawers beside it
      const heights = [0.12, 0.4, 0.62, 0.845]
      for (let i = 0; i < 3; i++) {
        g.rnd = i * 60
        g.box(cherry, 3.715, heights[i], -3.245, 4.05, heights[i + 1] - 0.006, -3.226)
        bow(g, 3.76, 4.0, heights[i + 1] - 0.05, -3.226)
      }
      // hob
      g.soft(black, 3.24, 0.9, -3.68, 3.68, 0.908, -3.3, 0.003)
      for (const [x, z, q] of [
        [3.35, -3.58, 0.07],
        [3.56, -3.58, 0.055],
        [3.35, -3.4, 0.055],
        [3.56, -3.4, 0.075],
      ])
        g.tube(enamel(0x3b3436), [x, 0.908, z], [x, 0.9086, z], q, q, 20)
    })
  })
  f.item(4.1, THICK.z1 + 0.01, SIDE - 0.01, END, 0.9, g => {
    g.box(shade(front, 0.6), 4.18, 0, THICK.z1 + 0.02, SIDE - 0.02, 0.1, END)
    g.box(front, 4.125, 0.1, THICK.z1 + 0.02, SIDE - 0.02, 0.86, END - 0.01, F.ALL, 0.7)
    g.soft(top, 4.09, 0.86, THICK.z1 + 0.005, SIDE - 0.002, 0.9, END + 0.01, 0.007)
    g.at(4.125, 0, END - 0.73, -half, () => {
      // doors below the sink, wide drawers towards the slope
      for (let i = -1; i < 3; i++) {
        const u = -0.76 + i * 0.27
        g.rnd = 90 + i * 50
        g.box(front, u + 0.003, 0.12, 0, u + 0.267, 0.845, 0.018)
        g.tube(steel, [u + 0.24, 0.62, 0.03], [u + 0.24, 0.8, 0.03], 0.005)
      }
      for (const [y0, y1] of [
        [0.12, 0.4],
        [0.406, 0.65],
        [0.656, 0.845],
      ]) {
        g.box(front, 0.055, y0, 0, 0.71, y1, 0.018)
        bow(g, 0.2, 0.56, y1 - 0.045, 0.018)
      }
    })
    // sink of dark stone, tap with a high neck
    g.at(-0.02, 0, -0.3, 0, () => {
      g.soft(enamel(0x3a3b3e), 4.2, 0.9, -3.5, 4.56, 0.908, -2.8, 0.003)
      g.box(enamel(0x16171a), 4.24, 0.9082, -3.12, 4.52, 0.9088, -2.86)
      for (let i = 0; i < 9; i++) g.box(enamel(0x26272a), 4.24, 0.9082, -3.46 + i * 0.034, 4.5, 0.9105, -3.445 + i * 0.034)
      g.tube(steel, [4.57, 0.9, -3.02], [4.57, 0.96, -3.02], 0.024, 0.02, 12)
      g.pipe(
        steel,
        [
          [4.57, 0.95, -3.02],
          [4.57, 1.14, -3.02],
          [4.55, 1.19, -3.02],
          [4.5, 1.2, -3.02],
          [4.45, 1.17, -3.02],
          [4.44, 1.12, -3.02],
        ],
        0.011,
        8
      )
      g.tube(steel, [4.57, 0.97, -3.02], [4.55, 1.0, -2.95], 0.006)
    })
    // washing-up, a dish, crumpled paper, a black case with two busts for necklaces
    g.soft(enamel(0x4fa85a), 4.45, 0.9, -4.0, 4.53, 0.935, -3.93, 0.008)
    g.lathe(
      glass,
      4.4,
      -4.16,
      [
        [0.05, 0.9],
        [0.075, 0.95],
        [0.07, 0.95],
      ],
      16
    )
    const r = rng(6)
    for (let i = 0; i < 16; i++)
      g.at(4.3 + r() * 0.22, 0.915 + r() * 0.03, -2.98 + r() * 0.24, r() * 6, () =>
        g.poly(ivory, [
          [-0.05, 0, 0.03],
          [0.05, 0.012, 0.02],
          [0.04, 0.02, -0.04],
          [-0.03, 0.006, -0.03],
        ])
      )
    g.soft(black, 4.22, 0.9, END - 0.35, 4.56, 1.09, END - 0.02, 0.01)
    g.box(steel, 4.217, 0.98, END - 0.22, 4.22, 1.0, END - 0.15)
    for (const [z, c] of [
      [END - 0.27, 0xe5dcc8],
      [END - 0.12, 0x2a2628],
    ])
      g.lathe(
        silk(c),
        4.4,
        z,
        [
          [0.045, 1.09],
          [0.068, 1.11],
          [0.072, 1.16],
          [0.05, 1.2],
          [0.025, 1.225],
          [0.025, 1.255],
          [0, 1.26],
        ],
        16
      )
  })
  // magazines and a frame stand at the end of the counter
  f.shifted(END + 1.69, () => {
    f.item(4.2, -1.68, 4.62, -1.3, 0.62, g => {
      books(g, 4.22, 4.6, 0.02, -1.66, -1.34, 0.56, 51, [0x8f979c, 0x3b3f45, 0xb8b3a6, 0x6d6258])
      g.box(steel, 4.2, 0, -1.68, 4.62, 0.02, -1.32)
    })
  })
  // window, its board and the shelves of glass
  const [z0, low, z1] = windows.kitchen,
    mid = (z0 + z1) / 2
  f.trim(SIDE, 1.3, mid, g =>
    g.at(SIDE, 0, mid, -half, () => {
      board(g, (z0 - z1) / 2, (z1 - z0) / 2, low, 0.08)
      grip(g, 0.03, 1.42)
    })
  )
  on(f, SIDE, 1.2, -2.36, -half, g => {
    for (const y of [0.02, 0.21]) {
      g.box(enamel(0xa9c9c6), -0.18, y, 0.004, 0.18, y + 0.007, 0.11)
      for (const u of [-0.13, 0.13]) {
        ball(g, enamel(0x2f7f9c), u, y - 0.012, 0.02, 0.017)
        g.tube(steel, [u, y - 0.004, 0], [u, y - 0.004, 0.08], 0.005)
      }
    }
    ball(g, enamel(0x2f8fa8), 0.05, 0.06, 0.055, 0.03)
    g.at(-0.02, 0.29, 0.03, 0, () =>
      picture(g, 0.12, 0.14, plain(0x7e9a5c), z => {
        for (let i = 0; i < 10; i++)
          dab(g, plain([0xf1ece0, 0x4f7038, 0xd8c04a][i % 3]), -0.035 + (i % 4) * 0.024, -0.04 + 0.04 * (i % 3), 0.012, 0.012, i, z + i * 1e-4)
      })
    )
    g.lathe(
      plain(0xb8764f),
      -0.13,
      0.05,
      [
        [0.018, 0.217],
        [0.03, 0.25],
        [0.014, 0.28],
        [0.018, 0.3],
        [0, 0.302],
      ],
      12
    )
  })
  on(f, SIDE, 1.15, -2.58, -half, g => switches(g, 2, plain(0xe6dcb8)))
  f.shifted(BACKWARDS, () => {
    // wall units, the open one towards the corner; a dried bunch and a book on top
    f.item(
      3.2,
      N + 0.005,
      4.3,
      -3.46,
      1.86,
      g => {
        g.box(cherry, 3.2, 1.5, N + 0.005, 3.84, 1.84, -3.485)
        g.rnd = 60
        g.box(wood(0x9a5638), 3.205, 1.505, -3.485, 3.835, 1.835, -3.466)
        bow(g, 3.4, 3.7, 1.535, -3.466)
        for (const y of [1.5, 1.665, 1.82]) g.box(cherry, 3.84, y, N + 0.005, 4.3, y + 0.02, -3.49)
        g.box(cherry, 4.28, 1.52, N + 0.005, 4.3, 1.82, -3.49)
        g.box(shade(cherry, 0.5), 3.84, 1.501, N + 0.006, 4.299, 1.839, N + 0.015)
        g.box(ivory, 3.9, 1.52, -3.7, 4.08, 1.54, -3.54)
        g.lathe(
          steel,
          4.18,
          -3.6,
          [
            [0.035, 1.685],
            [0.04, 1.76],
            [0.036, 1.76],
          ],
          12
        )
        g.lathe(
          chalk,
          3.34,
          -3.61,
          [
            [0.04, 1.84],
            [0.05, 1.93],
            [0.045, 1.95],
          ],
          14
        )
        for (let i = 0; i < 40; i++) {
          const t = i * 2.4,
            q = 0.075 * Math.sqrt((i + 1) / 40)
          ball(g, plain([0xb9a04a, 0x7d7a3a, 0xd0b866][i % 3]), 3.34 + Math.cos(t) * q, 2.03 + 0.05 * Math.cos(i * 1.7), -3.61 + Math.sin(t) * q, 0.017)
        }
        g.box(wenge, 3.45, 1.84, -3.72, 3.5, 2.12, -3.56)
        for (let i = 0; i < 4; i++)
          g.lathe(
            shade(mocha, 0.8),
            4.06,
            -3.62,
            [
              [0.12, 1.84 + i * 0.022],
              [0.13, 1.851 + i * 0.022],
              [0.12, 1.862 + i * 0.022],
            ],
            16
          )
        g.tube(steel, [3.86, 1.44, -3.72], [4.28, 1.44, -3.72], 0.006)
      },
      1.5
    )
    on(f, 4.0, 1.12, N, 0, g => {
      // splashback of old boards with a ladle rack, and the hooks beside it
      for (let i = 0; i < 5; i++) g.box(shade(wood(0x7b6353), 0.75 + ((i * 0.37) % 0.4)), -0.16, -0.2 + i * 0.115, 0, 0.2, -0.088 + i * 0.115, 0.012)
      for (let i = 0; i < 6; i++) {
        ball(g, plain([0xd8452f, 0xe2a42a, 0x6f9a3a][i % 3]), -0.11 + i * 0.022, -0.14 + 0.012 * (i % 3), 0.012, 0.014)
        g.tube(steel, [0.03 + i * 0.027, -0.17, 0.016], [0.03 + i * 0.027, 0.0, 0.016], 0.003)
        dab(g, steel, 0.03 + i * 0.027, 0.012, 0.009, 0.016, 0, 0.018)
      }
      for (let i = 0; i < 4; i++) g.tube(steel, [-0.02, 0.14 + i * 0.05, 0.09], [0.16, 0.14 + i * 0.05, 0.09], 0.003)
      for (const u of [-0.02, 0.16]) g.tube(steel, [u, 0.12, 0.012], [u, 0.3, 0.09], 0.003)
      g.box(ivory, 0, 0.14, 0.03, 0.14, 0.19, 0.08)
      g.box(ivory, -0.42, 0.02, 0, -0.2, 0.045, 0.02)
      for (const u of [-0.39, -0.31, -0.24]) {
        g.pipe(
          ivory,
          [
            [u, 0.03, 0.02],
            [u, 0.0, 0.05],
            [u, 0.03, 0.065],
          ],
          0.006
        )
        g.tube(steel, [u, 0.05, 0.025], [u, 0.12, 0.025], 0.008)
      }
    })
    // aprons on the end of the pier
    f.trim(3.14, 1.3, -3.7, g =>
      g.at(3.13, 1.62, N + 0.02, 0.35, () => {
        for (const [z, c, k] of [
          [0.02, 0x9a8b78, 1],
          [0.055, 0xc7b89c, 0.86],
        ] as const) {
          const n = 13,
            m = 16,
            P: Vec3[] = [],
            of = petals(c, [0x4b4038, 0xe5dbc3, 0x7d6a55], 2)
          for (let j = 0; j < m; j++)
            for (let i = 0; i < n; i++) {
              const v = 1 - j / (m - 1),
                w = 0.035 + 0.085 * Math.min(1, v * 2.4)
              P.push([(i / (n - 1) - 0.5) * 2 * w * k, -v * 0.86 * k, z + 0.02 * Math.sin((i / (n - 1)) * 11 + v * 3) * Math.min(1, v * 3)])
            }
          g.sheet(n, m, P, of)
          g.sheet(
            n,
            m,
            P.map((_, q) => {
              const p = P[Math.floor(q / n) * n + n - 1 - (q % n)]
              return [p[0], p[1], p[2] - 0.003] as Vec3
            }),
            of
          )
        }
        for (const u of [-0.03, 0.03])
          g.pipe(
            steel,
            [
              [u, 0.03, 0],
              [u, 0.01, 0.05],
              [u, 0.03, 0.07],
            ],
            0.006
          )
      })
    )
  })
}
