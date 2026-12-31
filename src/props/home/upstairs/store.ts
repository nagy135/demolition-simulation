import { SIDE, STORE, slopes, windows } from './plan'
import {
  Flat,
  ball,
  birch,
  black,
  board,
  carton,
  chalk,
  cherry,
  enamel,
  glass,
  half,
  ivory,
  ivy,
  pad,
  plain,
  rng,
  shade,
  silk,
  steel,
  tub,
  wood,
  type Geo,
  type Vec3,
} from './parts'

/** Metal shelf with corner posts of angle iron: x along the long side. */
function rack(g: Geo, x0: number, z0: number, x1: number, z1: number, h: number, levels: number[]) {
  for (const x of [x0, x1 - 0.028])
    for (const z of [z0, z1 - 0.028]) {
      g.box(steel, x, 0, z, x + 0.028, h, z + 0.028)
      for (let y = 0.1; y < h - 0.05; y += 0.1) g.box(black, x + 0.01, y, z - 0.0006, x + 0.018, y + 0.012, z + 0.0286)
    }
  for (const y of levels) {
    g.box(enamel(0xdfe3e4), x0 + 0.001, y, z0 + 0.001, x1 - 0.001, y + 0.025, z1 - 0.001)
    g.box(shade(steel, 0.8), x0 + 0.001, y - 0.006, z0 + 0.001, x1 - 0.001, y, z1 - 0.001)
  }
}

/** Store under the low roof of the wing: racks full of household things, a tumbling drum, a desk at the window. */
export function store(f: Flat) {
  const r = rng(404)
  const [z0, low, z1] = windows.store
  f.trim(SIDE, 1, (z0 + z1) / 2, g => g.at(SIDE, 0, (z0 + z1) / 2, -half, () => board(g, (z0 - z1) / 2, (z1 - z0) / 2, low, 0.06)))
  // rack beside the door, seen from its narrow end
  f.item(3.68, -9.12, 4.6, -8.7, 1.94, g => {
    const x0 = 3.68,
      x1 = 4.6
    rack(g, x0, -9.12, x1, -8.7, 1.94, [0.12, 0.52, 0.94, 1.36, 1.72])
    tub(g, enamel(0xe3e8ea), 3.74, 0.965, -9.09, 4.2, 1.27, -8.73, 0.01)
    tub(g, enamel(0xf1f0ea), 3.8, 1.0, -9.05, 4.08, 1.2, -8.78, 0.008)
    g.soft(enamel(0xa92333), 3.74, 0.545, -9.08, 4.0, 0.8, -8.74, 0.02)
    carton(g, 4.04, 0.545, -9.08, 4.4, 0.84, -8.74)
    carton(g, 3.76, 0.145, -9.08, 4.16, 0.42, -8.74)
    g.soft(enamel(0x4b88b8), 4.2, 0.145, -9.07, 4.52, 0.4, -8.75, 0.02)
    // bowls above, a red machine on the very top
    for (const [x, y, q, c] of [
      [3.86, 1.385, 0.12, 0xb8a52a],
      [3.87, 1.42, 0.125, 0xcbb63a],
      [4.16, 1.385, 0.11, 0x2f8f98],
      [4.4, 1.385, 0.1, 0xe5e7e6],
    ] as const)
      g.lathe(
        enamel(c),
        x,
        -8.91,
        [
          [q * 0.5, y],
          [q * 0.85, y + 0.06],
          [q, y + 0.12],
          [q * 0.95, y + 0.12],
          [q * 0.5, y + 0.01],
          [0, y + 0.01],
        ],
        20
      )
    g.lathe(
      glass,
      3.8,
      -8.8,
      [
        [0.05, 1.745],
        [0.075, 1.85],
        [0.07, 1.85],
      ],
      16
    )
    g.soft(enamel(0x8a1734), 4.0, 1.745, -9.08, 4.4, 1.93, -8.74, 0.05)
    g.tube(black, [3.999, 1.84, -8.91], [3.996, 1.84, -8.91], 0.03, 0.03, 16)
  })
  // second rack along the outer wall towards the eaves, cables and toys on it
  const left = STORE.x0 - 2.45 // drawn for a wall further to the right
  f.item(2.48 + left, -10.12, 2.92 + left, -9.2, 1.5, g => g.at(left, 0, 0, 0, () => {
    const x0 = 2.48,
      x1 = 2.92,
      a = -10.12,
      e = -9.2
    rack(g, x0, a, x1, e, 1.5, [0.1, 0.46, 0.82, 1.18])
    for (let i = 0; i < 3; i++) {
      g.box(ivory, 2.52, 1.205, a + 0.05 + i * 0.29, 2.88, 1.34, a + 0.29 + i * 0.29)
      g.box(enamel([0x2f77a8, 0xb9c4ca, 0x77a34f][i]), 2.88, 1.23, a + 0.08 + i * 0.29, 2.882, 1.31, a + 0.26 + i * 0.29)
    }
    // table fan
    g.at(
      2.72,
      1.36,
      -9.38,
      half,
      () => {
        g.lathe(
          chalk,
          0,
          0,
          [
            [0.08, -0.015],
            [0.03, 0.01],
            [0.015, 0.1],
          ],
          16
        )
        for (const q of [0.03, 0.06, 0.09, 0.115])
          for (let i = 0; i < 20; i++) {
            const c = (t: number): Vec3 => [Math.cos(t) * q, 0.16 + Math.sin(t) * q, 0.05 - q * 0.15]
            g.tube(chalk, c((i * Math.PI) / 10), c(((i + 1) * Math.PI) / 10), 0.0022, 0.0022, 4)
          }
        for (let i = 0; i < 3; i++)
          g.at(
            0,
            0.16,
            0.02,
            0,
            () =>
              g.poly(enamel(0xbfd0d6), [
                [0, -0.01, 0],
                [0.09, -0.035, 0.01],
                [0.095, 0.02, 0],
                [0, 0.01, 0],
              ]),
            1,
            i * 2.09
          )
      },
      1
    )
    g.soft(enamel(0x23539c), 2.53, 0.845, a + 0.06, 2.9, 1.08, a + 0.4, 0.03)
    carton(g, 2.54, 0.845, a + 0.46, 2.9, 1.09, e - 0.06)
    const loop = (y: number, z: number, c: number, q: number) =>
      g.pipe(
        enamel(c),
        Array.from(
          { length: 26 },
          (_, i): Vec3 => [2.72 + Math.cos(i * 0.72) * q * (1 + 0.12 * Math.sin(i)), y + 0.03 * Math.abs(Math.sin(i * 1.9)), z + Math.sin(i * 0.72) * q * 0.9]
        ),
        0.007,
        5
      )
    loop(0.5, -9.9, 0xe9e9e6, 0.13)
    loop(0.52, -9.88, 0xd7d9da, 0.1)
    loop(0.5, -9.46, 0x2a2a2e, 0.12)
    for (let i = 0; i < 9; i++)
      g.at(2.84, 0.5 + 0.02 * (i % 3), -9.72 + i * 0.03, i, () => pad(g, () => silk([0xd8407c, 0x2f8bc4, 0xe28a2b][i % 3]), 0.09, 0.05, 0.05, 0.7))
    carton(g, 2.54, 0.125, a + 0.05, 2.9, 0.4, a + 0.45, false)
    tub(g, enamel(0xd8dde0), 2.54, 0.125, a + 0.5, 2.9, 0.36, e - 0.05)
  }))
  // black crates along the eaves with two kettles, boards leaning beside them
  f.item(2.5, STORE.z0 + 0.02, 3.6, -10.56, 0.96, g => {
    const c = enamel(0x232326),
      za = STORE.z0 + 0.03,
      zb = -10.57
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 3; j++) {
        const x = 2.51 + i * 0.55,
          y = j * 0.26
        g.box(c, x, y, za, x + 0.54, y + 0.255, zb, 63, 0.7)
        for (let k = 0; k < 6; k++)
          for (let m = 0; m < 3; m++) g.box(black, x + 0.03 + k * 0.083, y + 0.04 + m * 0.065, zb, x + 0.09 + k * 0.083, y + 0.085 + m * 0.065, zb + 0.004)
      }
    for (const x of [2.86, 3.28]) {
      g.lathe(
        enamel(0x7e8a92),
        x,
        -10.8,
        [
          [0.08, 0.785],
          [0.105, 0.81],
          [0.1, 0.89],
          [0.05, 0.935],
          [0, 0.94],
        ],
        20
      )
      g.lathe(
        enamel(0x2f8fb0),
        x,
        -10.8,
        [
          [0.052, 0.934],
          [0.05, 0.942],
          [0.044, 0.944],
        ],
        20
      )
      g.tube(black, [x, 0.94, -10.8], [x, 0.96, -10.8], 0.014)
      g.tube(enamel(0x7e8a92), [x - 0.09, 0.84, -10.78], [x - 0.17, 0.9, -10.74], 0.02, 0.012)
    }
  })
  f.trim(3.75, 0.4, -10.8, g => {
    g.at(
      3.82,
      0,
      -10.62,
      0,
      () => {
        g.box(birch, -0.17, 0, -0.02, 0.15, 0.74, 0)
        g.box(plain(0xd9c69c), -0.02, 0, 0.0, 0.3, 0.56, 0.018)
      },
      1,
      0,
      -0.14
    )
    g.at(
      3.68,
      0,
      -10.6,
      0.1,
      () => {
        for (let i = 0; i < 11; i++) g.box(plain(0xe6ddc6), -0.06, 0.03 + i * 0.062, 0, 0.06, 0.07 + i * 0.062, 0.012)
      },
      1,
      0,
      -0.18
    )
  })
  f.block(3.6, STORE.z0, 4.2, -10.56)
  // desk below the window: screen, bottles and a poinsettia
  f.item(4.12, -10.4, SIDE - 0.01, -9.24, 0.7, g => {
    g.box(cherry, 4.12, 0.67, -10.4, SIDE - 0.01, 0.7, -9.24)
    for (const z of [-10.39, -9.27]) g.box(cherry, 4.15, 0, z, SIDE - 0.02, 0.67, z + 0.022)
    g.box(cherry, 4.2, 0.36, -10.37, SIDE - 0.02, 0.38, -9.27)
    g.box(enamel(0xcfd2d2), 4.22, 0.38, -10.2, 4.56, 0.52, -9.8)
    for (let i = 0; i < 7; i++) g.box(black, 4.218, 0.4 + i * 0.015, -10.16, 4.22, 0.407 + i * 0.015, -9.84)
    g.at(4.44, 0.7, -10.2, -half + 0.4, () => {
      g.box(black, -0.08, 0, -0.05, 0.08, 0.012, 0.05)
      g.box(black, -0.015, 0, -0.01, 0.015, 0.1, 0.01)
      g.box(black, -0.19, 0.07, -0.012, 0.19, 0.3, 0.012)
      g.box(enamel(0x1c2227), -0.178, 0.082, 0.012, 0.178, 0.288, 0.0135)
    })
    // red leaves over a grey pot
    tub(g, enamel(0x5c5d60), 4.28, 0.7, -9.78, 4.48, 0.83, -9.54, 0.01)
    for (let i = 0; i < 44; i++) {
      const t = i * 2.4,
        q = 0.03 + 0.12 * r(),
        y = 0.92 + 0.13 * r(),
        p: Vec3 = [4.38 + Math.cos(t) * q, y, -9.66 + Math.sin(t) * q]
      if (i % 4 === 0) g.tube(plain(0x5d6b3b), [4.38, 0.8, -9.66], p, 0.003, 0.002, 4)
      g.at(...p, -t, () => {
        const q: Vec3[] = [
          [-0.03, 0, 0],
          [0, 0.004, 0.02],
          [0.042, -0.012, 0],
          [0, 0.004, -0.02],
        ]
        const c = plain([0xc2202c, 0xa3182a, 0xd93b38, 0x4c6b38][i % 7 === 0 ? 3 : i % 3])
        g.poly(c, q)
        g.poly(shade(c, 0.75), q.reverse())
      })
    }
    for (const z of [-9.42, -9.34]) {
      g.lathe(
        glass,
        4.5,
        z,
        [
          [0.036, 0.7],
          [0.038, 0.88],
          [0.014, 0.94],
        ],
        12
      )
      g.tube(enamel(0xc83a34), [4.5, 0.94, z], [4.5, 0.965, z], 0.016, 0.016, 10)
    }
    g.box(black, 4.16, 0.7, -9.5, 4.3, 0.712, -9.3)
  })
  // tumbling drum on its side, tall white tub in front of it
  f.item(3.6, -9.92, 4.06, -9.3, 0.66, g => {
    const cream = enamel(0xe3d9be)
    g.tube(enamel(0x55595d), [3.66, 0.36, -9.6], [4.04, 0.36, -9.6], 0.26, 0.26, 30)
    g.tube(cream, [3.6, 0.36, -9.6], [3.67, 0.36, -9.6], 0.27, 0.285, 30)
    g.tube(shade(cream, 0.8), [3.594, 0.36, -9.6], [3.6, 0.36, -9.6], 0.12, 0.12, 24)
    for (let i = 0; i < 6; i++)
      for (const s of [-1, 1]) g.box(black, 3.592, 0.47 + i * 0.012, -9.6 + s * 0.06 - 0.03, 3.6, 0.475 + i * 0.012, -9.6 + s * 0.06 + 0.03)
    g.pipe(
      chalk,
      [
        [3.62, 0.6, -9.72],
        [3.56, 0.66, -9.7],
        [3.56, 0.66, -9.5],
        [3.62, 0.6, -9.48],
      ],
      0.01
    )
    for (const x of [3.7, 3.98]) g.box(black, x, 0, -9.82, x + 0.05, 0.13, -9.38)
  })
  f.item(3.62, -10.5, 4.04, -10.02, 0.6, g => {
    tub(g, enamel(0xe7ecee), 3.62, 0, -10.5, 4.04, 0.6, -10.02, 0.012)
    g.box(enamel(0xf4f5f4), 3.6, 0.56, -10.52, 4.06, 0.6, -10.5)
    g.box(enamel(0xb99f7d), 3.64, 0.3, -10.48, 4.02, 0.32, -10.04)
  })
  // things on the floor: a bag, a rolled hose, a plant past its best
  f.trim(3.5, 0.1, -10.3, g => {
    g.at(3.36, 0.09, -10.34, 0.4, () => pad(g, () => silk(0xe6e4dd), 0.26, 0.17, 0.22, 0.55))
    g.at(2.66, 0.07, -9.02, 0.2, () => pad(g, () => silk(0x3a2f3f), 0.3, 0.14, 0.26, 0.6))
    ball(g, enamel(0x3f7ab0), 2.95, 0.05, -10.36, 0.05)
    ivy(g, 2.7, 1.5, -10.02, 0.5)
  })
  // cables below the slope
  f.trim(3.3, 1.7, -9.7, g => {
    const y = (z: number) => slopes.rear(z) - 0.012
    g.pipe(
      chalk,
      [
        [2.9, y(-9.4), -9.4],
        [3.2, y(-9.7), -9.7],
        [3.3, y(-10.6), -10.6],
      ],
      0.005,
      5
    )
    g.box(wood(0x8a6b4d), STORE.x0 + 0.02, 1.3, STORE.z0 + 0.0, SIDE, 1.33, STORE.z0 + 0.03)
  })
}
