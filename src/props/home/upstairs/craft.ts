import { BACK, BAY, CEILING, DECK, DOOR, SIDE, THICK, windows } from './plan'
import {
  Flat,
  ball,
  beech,
  birch,
  black,
  board,
  books,
  cherry,
  chalk,
  chest,
  clock,
  cover,
  dab,
  enamel,
  glass,
  glow,
  grip,
  half,
  heater,
  honey,
  ivory,
  on,
  pad,
  petals,
  picture,
  plain,
  rng,
  sconce,
  shade,
  shelving,
  silk,
  snakePlant,
  steel,
  stroke,
  switches,
  tub,
  wash,
  wenge,
  wood,
  type Geo,
  type Paint,
  type Vec3,
} from './parts'

const WALL = 0.98, // face of the wall towards the hall
  SOUTH = -3.89, // what belongs to the thick wall is drawn as if its face were here, and then moved there
  BEHIND = THICK.z0 - SOUTH,
  BESIDE = DOOR[0] + 5.95 // the same for what stands on both sides of the door, drawn with the door at -5.95
const ORANGE = wash(0xf08a32),
  OLIVE = wash(0xa2937a)

/** Upright border of two rows of brown squares. */
const border = (g: Geo) => {
  g.box(wash(0xe9e3d6), -0.055, 0.06, 0, 0.055, CEILING - 0.005, 0.006)
  for (let i = 0; 0.165 + i * 0.106 < CEILING; i++)
    for (const s of [0, 1]) if ((i + s) % 2) g.box(plain(0xb98363), s ? 0.004 : -0.05, 0.07 + i * 0.106, 0.006, s ? 0.05 : -0.004, 0.165 + i * 0.106, 0.0075)
}
/** Jar or tin with a lid. */
const jar = (g: Geo, x: number, y: number, z: number, r: number, h: number, c: Paint, lid: Paint = ivory) => {
  g.lathe(
    c,
    x,
    z,
    [
      [r * 0.92, y],
      [r, y + 0.006],
      [r, y + h * 0.8],
      [r * 0.8, y + h * 0.86],
    ],
    12,
    0.75
  )
  g.tube(lid, [x, y + h * 0.85, z], [x, y + h, z], r * 0.86, r * 0.86, 12)
}

export function craft(f: Flat) {
  // painted fields on the walls
  f.trim(WALL, 1.8, -7.45, g => g.box(OLIVE, WALL, 1.2, -7.49, WALL + 0.003, CEILING - 0.12, -7.42))
  on(f, BAY + 0.06, 1.2, -7.98, half, g => g.box(OLIVE, -0.37, 0.0, 0, 0.37, CEILING - 1.32, 0.003))
  on(f, WALL, 0, -7.36, half, border)
  f.trim(WALL, 1.2, -5.5, g => {
    g.box(ORANGE, WALL, 0.056, -7.305, WALL + 0.003, CEILING - 0.004, DOOR[0] - 0.06)
    g.box(ORANGE, WALL, 2.09, DOOR[0] - 0.06, WALL + 0.003, CEILING - 0.004, DOOR[1] + 0.06)
    g.box(ORANGE, WALL, 0.056, DOOR[1] + 0.06, WALL + 0.003, CEILING - 0.004, THICK.z0)
  })
  f.shifted(BEHIND, () => {
    on(f, 3.5, 0, SOUTH, Math.PI, border)
    on(f, 1.66, 0, SOUTH, Math.PI, border)
    f.trim(4.1, 1.2, SOUTH, g => g.box(ORANGE, 3.555, 0.056, SOUTH - 0.003, SIDE, CEILING - 0.004, SOUTH))
  })

  // the box above the stairs carries succulents on a slatted tray and a yellow cloth
  f.item(1.0, -8.33, 2.09, -7.49, 0.8, g => {
    const gold = [silk(0xd5a441), silk(0xc4912f)]
    g.box(ivory, 1.0, 0.765, -8.33, 2.08, 0.785, -7.5)
    cover(g, 1.0, -8.33, 2.085, -7.485, 0.79, { r: 0.13, f: 0.13 }, (i, j) => gold[(i * 7 + j * 3) % 5 ? 0 : 1], 0.01, 0.035)
    for (let i = 0; i < 13; i++) g.box(wenge, 1.12 + i * 0.066, 0.805, -8.12, 1.166 + i * 0.066, 0.822, -7.66)
    for (const z of [-8.05, -7.74]) g.box(wenge, 1.12, 0.797, z, 1.97, 0.806, z + 0.03)
    const pot = (x: number, z: number, r: number, h: number, c: number, rim: number) => {
      g.lathe(
        enamel(c),
        x,
        z,
        [
          [r * 0.6, 0.822],
          [r, 0.822 + h * 0.8],
        ],
        20,
        0.7
      )
      g.lathe(
        enamel(rim),
        x,
        z,
        [
          [r, 0.822 + h * 0.8],
          [r * 1.07, 0.822 + h],
          [r * 0.95, 0.822 + h],
          [0, 0.822 + h * 0.8],
        ],
        20
      )
    }
    pot(1.22, -7.78, 0.12, 0.08, 0x3d7a3c, 0xd6c02e)
    pot(1.24, -8.03, 0.09, 0.07, 0xd3b52a, 0x3d3a2a)
    pot(1.5, -8.0, 0.12, 0.13, 0xe6ddc8, 0xb98860)
    pot(1.74, -7.84, 0.11, 0.12, 0x6d5b47, 0x9c886a)
    const r = rng(12)
    for (const [x, z, y, n, c] of [
      [1.22, -7.78, 0.9, 46, [0x5f7d62, 0x7b8f77, 0x86617a]],
      [1.24, -8.03, 0.885, 22, [0x496b43, 0x7f9a63]],
    ] as [number, number, number, number, number[]][])
      for (let i = 0; i < n; i++) {
        const t = i * 2.4,
          q = 0.11 * Math.sqrt(i / n),
          p: Vec3 = [x + Math.cos(t) * q, y, z + Math.sin(t) * q]
        g.tube(plain(c[i % c.length]), p, [p[0] + Math.cos(t) * 0.014, y + 0.03 + r() * 0.02, p[2] + Math.sin(t) * 0.014], 0.011, 0.002, 5)
      }
    snakePlant(g, 1.5, 0.83, -8.0, 0.5)
    for (let i = 0; i < 30; i++) {
      const t = i * 2.4,
        a: Vec3 = [1.74, 0.93, -7.84],
        b: Vec3 = [1.74 + Math.cos(t) * 0.16, 0.93 + 0.09 * r(), -7.84 + Math.sin(t) * 0.14],
        e: Vec3 = [b[0] + Math.cos(t) * 0.05, b[1] - 0.08 * r(), b[2] + Math.sin(t) * 0.05]
      g.pipe(plain(0x7a2c55), [a, b, e], 0.003, 4)
      for (const p of [b, e]) dab3(g, plain(i % 3 ? 0x8f2f66 : 0x5f7a48), p)
    }
    for (let i = 0; i < 3; i++) g.at(1.42 + i * 0.09, 0.835, -7.62 + 0.02 * i, i, () => pad(g, () => silk(0x5b8fc0), 0.1, 0.035, 0.06, 0.6))
    g.pipe(
      enamel(0xc23232),
      Array.from({ length: 12 }, (_, i): Vec3 => [1.2 + 0.13 * Math.cos(i * 0.5), 0.805, -7.6 + 0.05 * Math.sin(i * 0.5)]),
      0.006,
      6
    )
  })
  // it goes on below the window, as high as the stairs under it need
  f.item(BAY + 0.065, -8.33, 0.995, -7.62, 0.8, g => {
    g.box(ivory, BAY + 0.065, 0.765, -8.33, 0.995, 0.785, -7.62)
    g.box(wenge, 0.3, 0.785, -8.2, 0.9, 0.803, -7.86)
    snakePlant(g, 0.45, 0.83, -8.03, 0.42)
    for (const [x, r, h, c] of [[0.45, 0.1, 0.12, 0xe6ddc8], [0.72, 0.09, 0.1, 0xb06a44]])
      g.lathe(enamel(c), x, -8.03, [[r * 0.62, 0.803], [r, 0.803 + h], [r * 0.94, 0.803 + h], [0, 0.803 + h * 0.85]], 20, 0.75)
    for (let i = 0; i < 34; i++) {
      const t = i * 2.4, q = 0.07 + 0.09 * ((i * 7) % 5) / 5, y = 0.98 + 0.012 * ((i * 11) % 9)
      g.pipe(plain(0x567a45), [[0.72, 0.89, -8.03], [0.72 + Math.cos(t) * q * 0.6, y, -8.03 + Math.sin(t) * q * 0.6], [0.72 + Math.cos(t) * q, y - 0.03, -8.03 + Math.sin(t) * q]], 0.003, 4)
      dab3(g, plain(i % 3 ? 0x5f8a4c : 0x7da05c), [0.72 + Math.cos(t) * q, y - 0.03, -8.03 + Math.sin(t) * q])
    }
  }, DECK + 0.03)
  on(f, BAY + 0.06, 1.72, -7.98, half, g => sconce(g))
  // window to the garden, board, narrow radiator; a shelf with two pictures between it and the store
  const [a, low, e] = windows.craft
  f.trim((a + e) / 2, 1.2, BACK, g =>
    g.at((a + e) / 2, 0, BACK, 0, () => {
      board(g, (a - e) / 2, (e - a) / 2, low, 0.1)
      grip(g, 0.03, 1.44)
    })
  )
  f.trim(2.3, 0.5, BACK, g => g.at(2.32, 0, BACK, 0, () => heater(g, 0, 0.36, 0.12, 0.58)))
  f.block(2.1, BACK, 2.5, BACK + 0.12)
  on(f, 2.36, 1.72, BACK, 0, g => {
    g.box(black, -0.22, 0, 0, 0.22, 0.02, 0.12)
    for (const s of [-1, 1]) {
      g.box(black, s * 0.14 - 0.01, -0.15, 0, s * 0.14 + 0.01, 0, 0.014)
      g.pipe(
        black,
        [
          [s * 0.14, -0.13, 0.01],
          [s * 0.14, -0.05, 0.04],
          [s * 0.14, -0.005, 0.1],
        ],
        0.008
      )
      g.at(s * 0.13, -0.25, 0.004, 0, () =>
        picture(
          g,
          0.1,
          0.14,
          plain(s > 0 ? 0x5a4a63 : 0x5b6347),
          z => {
            for (let i = 0; i < 9; i++)
              dab(
                g,
                plain((s > 0 ? [0xb0668b, 0x7fa0c9, 0xd8c8c8] : [0xb0a35a, 0xc7785a, 0xdcd8c4])[i % 3]),
                -0.028 + (i % 3) * 0.028,
                -0.045 + Math.floor(i / 3) * 0.042,
                0.013,
                0.018,
                i,
                z + i * 1e-4
              )
          },
          black,
          0.008
        )
      )
    }
    g.box(cherry, -0.07, 0.11, 0, 0.07, 0.17, 0.014)
  })
  on(f, 2.6, 1.08, BACK, 0, g => switches(g, 1, cherry))
  // orange chest and the clock above it
  f.item(3.62, BACK + 0.01, 4.14, -7.93, 0.8, g => {
    g.at(3.88, 0, -7.93, 0, () => chest(g, 0.52, 0.4, 0.8, 3, wood(0xe0983f), false, 1, 'knob'))
    g.box(enamel(0x2f8f86), 3.66, 0.801, -8.27, 4.1, 0.805, -7.97)
  })
  on(f, 3.86, 1.72, BACK, 0, g => {
    clock(g, 0.16, plain(0xddd3c0), wenge)
    for (let i = 0; i < 10; i++)
      dab(g, plain([0x9b7f63, 0xb4a78c, 0x6d7f6a][i % 3]), Math.cos(i * 2.4) * 0.05, Math.sin(i * 2.4) * 0.05, 0.02, 0.014, i, 0.0203 + i * 0.0001)
  })
  corner(f)
  desk(f)

  // west side: chest with the mirror, the door, a slender case, a brown one with games in the corner
  f.shifted(BESIDE, () => {
    f.item(WALL + 0.01, -6.82, 1.42, -6.07, 0.96, g => {
      g.at(1.42, 0, -6.445, half, () => chest(g, 0.74, 0.43, 0.96, 4, wood(0xdba870), true))
      g.box(cherry, 1.12, 0.96, -6.32, 1.3, 1.03, -6.2)
      g.lathe(
        honey,
        1.2,
        -6.46,
        [
          [0.02, 0.96],
          [0.03, 1.0],
          [0.012, 1.02],
          [0, 1.03],
        ],
        10
      )
      g.soft(birch, 1.12, 0.985, -6.76, 1.28, 1.0, -6.52, 0.004)
      for (const z of [-6.74, -6.54]) g.tube(birch, [1.2, 0.96, z], [1.2, 0.985, z], 0.01)
      const box = petals(0x55b0b8, [0xe9e4d4, 0xd6704a], 2)
      g.at(1.2, 1.03, -6.64, 0, () => pad(g, box, 0.11, 0.07, 0.2, 0.15))
    })
    on(f, WALL, 1.52, -6.44, half, g => {
      picture(g, 0.44, 0.44, plain(0x4e545c), z => {
        for (let i = 0; i < 12; i++) {
          const s = i % 4,
            t = -0.17 + 0.11 * Math.floor(i / 4 + (i % 3)),
            p = s === 0 ? [t, 0.165] : s === 1 ? [t, -0.165] : s === 2 ? [-0.165, t] : [0.165, t]
          for (const [k, c] of [
            [0.044, 0x8f8272],
            [0.034, 0x2f3338],
            [0.024, 0x5fa3ab],
            [0.012, 0x23262a],
          ])
            dab(g, plain(c), Math.max(-0.17, Math.min(0.17, p[0])), Math.max(-0.17, Math.min(0.17, p[1])), k, k, 0, z + (0.05 - k) * 0.03 + i * 2e-5, 14)
        }
        g.box(enamel(0xbfc8cd), -0.095, -0.095, 0.022, 0.095, 0.095, z + 0.003)
      })
    })
    on(f, WALL, 1.08, -6.12, half, g => switches(g, 1, plain(0xb4552f)))
    f.item(WALL + 0.005, -5.02, 1.24, -4.7, 2.02, g =>
      g.at(WALL + 0.01, 0, -4.86, half, () => {
        const L = [0.32, 0.58, 0.82, 1.06, 1.3, 1.54, 1.78]
        shelving(g, -0.155, 0.155, 0.25, 2.02, L, wood(0xc07c48))
        books(g, -0.125, 0.125, 0.07, 0.03, 0.22, 0.21, 21, [0x2a1f1d, 0x3a2622, 0x4b2f28])
        books(g, -0.125, 0.1, 0.34, 0.03, 0.22, 0.2, 22, [0x23262b, 0x3e444c, 0x7a2f2f])
        for (const [y, n, c] of [
          [0.6, 5, 0xc98a94],
          [0.84, 3, 0xe9e4da],
        ])
          for (let i = 0; i < n; i++) g.box(plain(i % 2 ? c : 0x8f9aa3), -0.12, y + i * 0.02, 0.03, 0.1 + 0.008 * (i % 3), y + 0.018 + i * 0.02, 0.23)
        g.at(0.03, 1.08, 0.14, 0, () => {
          for (let i = 0; i < 4; i++) g.tube(birch, [0, i * 0.028, 0], [0, 0.04 + i * 0.028, 0], 0.05 - i * 0.011, 0.012, 7)
        })
        g.box(ivory, -0.05, 1.32, 0.08, -0.04, 1.4, 0.2)
        books(g, -0.125, 0.06, 1.56, 0.03, 0.22, 0.2, 23)
        books(g, -0.125, 0.125, 1.8, 0.03, 0.22, 0.17, 24, [0xd8d3c8, 0x55606b, 0xb98f9a, 0x3f5660])
      })
    )
  })
  f.shifted(BEHIND, () => {
    f.item(1.02, -4.2, 1.58, SOUTH - 0.01, 2.14, g =>
      g.at(1.3, 0, SOUTH - 0.012, Math.PI, () => {
        const L = [0.34, 0.62, 0.88, 1.14, 1.4, 1.66, 1.9]
        const brown = wood(0x9a6a4b)
        shelving(g, -0.28, 0.28, 0.29, 2.14, L, brown)
        const box = (u: number, w: number, y: number, h: number, c: number, label = 0, z = 0.255, depth = 0.22) => {
          g.box(plain(c), u, y, z - depth, u + w, y + h, z)
          if (label) g.box(plain(label), u + w * 0.14, y + h * 0.2, z, u + w * 0.86, y + h * 0.8, z + 0.0012)
        }
        books(g, -0.25, 0.22, 0.07, 0.03, 0.23, 0.17, 31, [0x8fa6b8, 0xd8dad6, 0x5c7f96, 0xa89a8c])
        books(g, -0.25, 0.18, 0.36, 0.03, 0.26, 0.23, 32, [0x20302c, 0x1c1c20, 0x4a4660, 0x2c4038, 0x8c8a90])
        // laptops and folders lying one on the other, each on top of the last
        for (const [y, h, w, turn, c] of [
          [0.64, 0.026, 0.42, 0.0, 0x23262b],
          [0.666, 0.008, 0.4, 0.03, 0xc9cdd0],
          [0.674, 0.024, 0.4, 0.03, 0x1a1c20],
          [0.698, 0.018, 0.36, -0.05, 0x35393f],
          [0.716, 0.012, 0.33, 0.02, 0x15171a],
        ])
          g.at(-0.01, y, 0.145, turn, () => g.soft(enamel(c), -w / 2, 0, -0.1, w / 2, h, 0.1, 0.003))
        box(-0.245, 0.24, 0.9, 0.17, 0xb58d5c, 0xa77f50)
        {
          // red fire engine
          const red = enamel(0xb52a2c),
            y = 0.9
          g.soft(red, 0.03, y + 0.022, 0.09, 0.22, y + 0.085, 0.2, 0.006)
          g.soft(red, 0.15, y + 0.08, 0.095, 0.22, y + 0.135, 0.195, 0.008)
          g.box(enamel(0x9fb6c0), 0.158, y + 0.095, 0.194, 0.212, y + 0.125, 0.1965)
          g.box(ivory, 0.03, y + 0.045, 0.199, 0.15, y + 0.055, 0.2012)
          g.at(0.03, y + 0.1, 0.145, 0, () => {
            for (const z of [-0.022, 0.022]) g.tube(ivory, [0, 0, z], [0.17, 0.035, z], 0.005, 0.005, 6)
            for (let i = 0; i < 7; i++)
              g.tube(ivory, [0.012 + i * 0.024, 0.003 + i * 0.005, -0.022], [0.012 + i * 0.024, 0.003 + i * 0.005, 0.022], 0.003, 0.003, 5)
          })
          for (const x of [0.068, 0.185]) for (const z of [0.092, 0.188]) g.tube(black, [x, y + 0.022, z], [x, y + 0.022, z + 0.018], 0.022, 0.022, 14)
        }
        box(-0.245, 0.25, 1.16, 0.18, 0xb0875a, 0xa47c4e)
        tub(g, chalk, 0.035, 1.16, 0.07, 0.225, 1.285, 0.25)
        g.box(plain(0x3a3230), 0.047, 1.24, 0.082, 0.213, 1.262, 0.238)
        for (let i = 0; i < 9; i++)
          g.tube(
            plain(i % 2 ? 0x4f7c3c : 0x6d9a48),
            [0.09 + (i % 3) * 0.04, 1.26, 0.12 + Math.floor(i / 3) * 0.04],
            [0.07 + (i % 3) * 0.05, 1.31 + 0.012 * (i % 4), 0.11 + Math.floor(i / 3) * 0.045],
            0.012,
            0.002,
            5
          )
        // board games
        box(-0.245, 0.31, 1.42, 0.052, 0xe6e2da, 0x4f86b0)
        box(-0.245, 0.3, 1.472, 0.05, 0xeeeae2, 0xc23a34)
        box(-0.24, 0.23, 1.522, 0.022, 0x2f5f9c)
        box(-0.24, 0.23, 1.544, 0.026, 0xc4303a)
        box(-0.24, 0.23, 1.57, 0.03, 0xf0ece4, 0xd8d2c6)
        box(0.08, 0.08, 1.42, 0.075, 0xb8323a, 0xf0e8e0)
        box(-0.245, 0.29, 1.68, 0.14, 0xd6e0bf, 0xf4f4ee)
        g.box(plain(0x4c9a5c), -0.245, 1.8, 0.255, 0.045, 1.812, 0.2562)
        box(0.055, 0.18, 1.68, 0.125, 0xd5799c, 0xe09ab4)
        g.tube(ivory, [-0.2, 1.834, 0.17], [0.1, 1.874, 0.13], 0.014, 0.014, 12)
        g.soft(silk(0x5e6470), -0.245, 1.92, 0.035, 0.225, 2.09, 0.25, 0.018)
        for (const u of [-0.1, 0.08]) g.box(silk(0x474c57), u - 0.012, 1.925, 0.2495, u + 0.012, 2.085, 0.2515)
        // on top a blue bag and a yellow digger
        g.soft(silk(0x5fb2d6), -0.26, 2.14, 0.06, -0.08, 2.23, 0.24, 0.03)
        {
          const y = 2.14,
            yellow = enamel(0xf0b81e)
          for (const z of [0.09, 0.2]) g.soft(black, -0.05, y, z - 0.018, 0.13, y + 0.04, z + 0.018, 0.014)
          g.soft(yellow, -0.05, y + 0.042, 0.08, 0.1, y + 0.09, 0.21, 0.008)
          g.soft(yellow, -0.04, y + 0.09, 0.09, 0.04, y + 0.155, 0.17, 0.006)
          g.box(enamel(0x33424a), -0.03, y + 0.105, 0.17, 0.03, y + 0.145, 0.172)
          g.tube(yellow, [0.07, y + 0.08, 0.145], [0.16, y + 0.17, 0.145], 0.013, 0.011, 8)
          g.tube(yellow, [0.16, y + 0.17, 0.145], [0.23, y + 0.08, 0.145], 0.011, 0.009, 8)
          g.soft(yellow, 0.2, y + 0.02, 0.105, 0.255, y + 0.075, 0.185, 0.008)
        }
      })
    )
    // clock, painting of leaves, easel with a roll of paper, black round table
    on(f, 1.98, 1.72, SOUTH, Math.PI, g => clock(g, 0.13, plain(0xe6d9b4), wenge, [0xd98a3a, 0x3f8f96, 0xe2c14a, 0x6f9a55, 0xb5563a]))
    f.trim(2.02, 0.5, SOUTH, g =>
      g.at(
        2.0,
        0.53,
        SOUTH - 0.05,
        Math.PI,
        () =>
          picture(g, 0.62, 0.46, plain(0x14171a), z => {
            // big leaves split into fingers, bent over to one side
            let layer = 0
            for (const [bx, by, lean, size] of [
              [-0.14, -0.17, 0.35, 1],
              [0.02, -0.19, -0.2, 0.92],
              [0.2, -0.16, -0.5, 1.05],
            ]) {
              const rib = (t: number): [number, number] => [bx - lean * 0.2 * t * t * size, by + (0.36 * t - 0.06 * t * t) * size]
              for (let i = 0; i < 9; i++)
                for (const side of [-1, 1]) {
                  const t = 0.18 + i * 0.09,
                    [x, y] = rib(t),
                    l = 0.15 * size * Math.sin(Math.PI * (0.22 + 0.72 * t)),
                    tip: [number, number] = [x + side * l * 0.98, y - l * 0.32]
                  layer++
                  for (const [w, c, dz] of [
                    [0.034, [0x1f5a26, 0x2c7430, 0x174a22][i % 3], 0],
                    [0.017, [0x4c9a34, 0x68b038, 0x3c8a34][i % 3], 0.0005],
                    [0.005, 0xb8d650, 0.001],
                  ] as const)
                    stroke(
                      g,
                      plain(c),
                      [[x, y], [x + side * l * 0.45, y + l * 0.2], [x + side * l * 0.8, y + l * 0.06], tip],
                      w * size,
                      z + dz + layer * 2.5e-5,
                      0.003
                    )
                }
              stroke(g, plain(0x8fc24a), [rib(0), rib(0.35), rib(0.7), rib(1)], 0.009, z + 0.0032, 0.003)
            }
            for (const [x, y, t] of [
              [-0.02, -0.12, 0.5],
              [0.09, -0.1, -0.4],
              [0.05, -0.15, 0.1],
            ]) {
              dab(g, plain(0xd9622c), x, y, 0.045, 0.02, t, z + 0.0036, 12)
              dab(g, plain(0xf09a48), x + 0.008, y + 0.004, 0.024, 0.009, t, z + 0.004, 10)
            }
          }),
        1,
        0,
        -0.1
      )
    )
    f.item(1.76, -4.92, 2.36, -4.32, 0.64, g => {
      const x = 2.06,
        z = -4.62
      g.lathe(
        black,
        x,
        z,
        [
          [0.27, 0.585],
          [0.3, 0.592],
          [0.3, 0.62],
          [0.29, 0.628],
          [0, 0.628],
        ],
        40
      )
      g.lathe(
        black,
        x,
        z,
        [
          [0.24, 0.4],
          [0.25, 0.41],
          [0.25, 0.42],
          [0, 0.421],
        ],
        32
      )
      for (let i = 0; i < 4; i++) g.at(x, 0, z, i * half + 0.6, () => g.box(black, 0.235, 0, -0.024, 0.285, 0.6, 0.024))
      // pale scratches of a flower drawn on the top
      g.at(x - 0.1, 0.6285, z + 0.03, 0.4, () => {
        for (let i = 0; i < 7; i++) {
          const p = (k: number): Vec3 => [0.012 * i + 0.05 * Math.sin(k + i * 0.9) * (0.4 + k * 0.2), 0, 0.045 * Math.cos(k * 1.3 + i * 0.9)]
          for (let k = 0; k < 4; k++) g.tube(plain(i % 3 ? 0x8a8478 : 0xb09a4c), p(k), p(k + 1), 0.0012, 0.0012, 4)
        }
      })
      // a cardboard tube resting on the ledge of the easel
      g.tube(plain(0xcdb591), [1.85, 0.722, -4.37], [2.22, 0.658, -4.82], 0.027, 0.027, 20)
      g.tube(plain(0x5c4a3b), [2.22, 0.658, -4.82], [2.2213, 0.6578, -4.8216], 0.022, 0.022, 16)
    })
    // studio easel: two flat legs leaning together, a post between them, the ledge with metal trays, a prop behind
    f.trim(1.78, 0.9, -4.2, g =>
      g.at(1.78, 0, -4.29, Math.PI - 0.12, () => {
        const pine = wood(0xe0b27a),
          lean = -0.09
        g.at(
          0,
          0,
          0,
          0,
          () => {
            for (const s of [-1, 1]) {
              g.at(s * 0.255, 0, 0, 0, () => g.box(pine, -0.022, 0.005, -0.012, 0.022, 1.56, 0.012), 1, s * 0.115)
              for (const y of [0.92, 1.12, 1.38])
                g.at(s * (0.255 - y * 0.1155), y, 0.012, 0, () => g.box(shade(pine, 0.72), -0.023, -0.002, 0, 0.023, 0.002, 0.0008), 1, s * 0.115)
            }
            g.box(pine, -0.13, 1.25, 0.012, 0.13, 1.29, 0.032)
            g.box(pine, -0.025, 0.66, 0.014, 0.025, 1.25, 0.034)
            g.box(pine, 0.027, 0.93, 0.018, 0.04, 1.2, 0.03)
            g.box(steel, -0.026, 1.12, 0.034, 0.026, 1.138, 0.037)
            g.tube(steel, [0, 1.129, 0.037], [0, 1.129, 0.05], 0.007, 0.007, 10)
            g.box(pine, -0.3, 0.625, 0.012, 0.3, 0.665, 0.034)
            g.box(pine, -0.3, 0.645, 0.034, 0.3, 0.663, 0.115)
            g.box(shade(pine, 0.9), -0.3, 0.645, 0.115, 0.3, 0.682, 0.127)
            for (const [a, b] of [
              [-0.285, -0.02],
              [0.02, 0.285],
            ])
              tub(g, enamel(0x9aa3a6), a, 0.664, 0.04, b, 0.676, 0.112, 0.003)
            for (const [x, c] of [
              [-0.2, 0x7fa89c],
              [-0.12, 0xb9c4c2],
              [0.12, 0x8c9a9c],
            ])
              g.tube(enamel(c), [x - 0.035, 0.675, 0.076], [x + 0.035, 0.675, 0.08], 0.006, 0.005, 8)
          },
          1,
          0,
          lean
        )
        g.tube(pine, [0, 1.2, -0.12], [0, 0.01, -0.3], 0.013, 0.013, 8)
      })
    )
    f.block(1.5, -4.42, 2.09, SOUTH)
    // long ornament on the pier beside the opening
    on(f, 3.29, 1.62, SOUTH, Math.PI, g =>
      picture(
        g,
        0.09,
        0.62,
        plain(0x232022),
        z => {
          for (let i = 0; i < 26; i++)
            stroke(
              g,
              plain(0xd9d3c4),
              [
                [-0.028, -0.28 + i * 0.022],
                [0, -0.27 + i * 0.022 + 0.008 * Math.sin(i)],
                [0.028, -0.28 + i * 0.022],
              ],
              0.007,
              z,
              0.006
            )
        },
        wood(0xb65a35),
        0.014
      )
    )
    on(f, 3.29, 1.08, SOUTH, Math.PI, g => switches(g, 2, plain(0xb4552f)))
  })

  // for exercise: mat, trainer, roller and a grey bench
  f.trim(2.1, 0, -6.9, g => {
    const pink = silk(0xa3266c)
    g.box(pink, 1.81, 0, -7.4, 2.45, 0.012, -5.98)
    for (let i = 1; i < 4; i++) g.box(shade(pink, 0.7), 1.81, 0.012, -7.4 + i * 0.355, 2.45, 0.0126, -7.394 + i * 0.355)
  })
  f.item(1.75, -7.36, 2.27, -6.66, 0.44, g => {
    const blue = enamel(0x2f6fc0)
    for (const x of [1.81, 2.21]) {
      g.pipe(
        blue,
        [
          [x, 0.03, -7.26],
          [x, 0.015, -6.98],
          [x, 0.05, -6.82],
          [x, 0.2, -6.72],
          [x, 0.38, -6.78],
          [x, 0.42, -6.94],
        ],
        0.016,
        8
      )
      g.tube(black, [x, 0.41, -6.86], [x, 0.42, -7.0], 0.025, 0.025, 10)
    }
    g.tube(blue, [1.81, 0.42, -6.95], [2.21, 0.42, -6.95], 0.015)
    g.tube(black, [1.89, 0.42, -6.95], [2.13, 0.42, -6.95], 0.027, 0.027, 10)
    g.at(2.01, 0.07, -7.22, 0, () => pad(g, () => silk(0x26262b), 0.34, 0.1, 0.13, 0.5))
  })
  f.item(2.33, -6.86, 2.47, -6.72, 0.42, g => {
    g.tube(black, [2.4, 0, -6.79], [2.4, 0.42, -6.79], 0.065, 0.065, 18)
    g.tube(enamel(0x55555c), [2.4, 0.42, -6.79], [2.4, 0.421, -6.79], 0.03, 0.03, 14)
  })
  f.trim(2.4, 0.1, -7.15, g => {
    // stand with a pink column
    g.lathe(
      black,
      2.42,
      -7.15,
      [
        [0.1, 0.012],
        [0.105, 0.03],
        [0.03, 0.045],
        [0, 0.046],
      ],
      20
    )
    g.tube(enamel(0xd8669a), [2.42, 0.045, -7.15], [2.37, 0.36, -7.29], 0.024, 0.018, 12)
  })
  f.item(
    2.78,
    -7.02,
    3.12,
    -6.4,
    0.46,
    g => {
      g.at(2.95, 0.42, -6.71, 0, () => pad(g, () => silk(0x8b98a0), 0.32, 0.075, 0.6, 0.24))
      for (const x of [2.83, 3.07]) {
        g.pipe(
          black,
          [
            [x, 0.02, -6.98],
            [x, 0.02, -6.44],
          ],
          0.016
        )
        g.tube(black, [x, 0.02, -6.93], [x, 0.38, -6.5], 0.013)
        g.tube(black, [x, 0.02, -6.5], [x, 0.38, -6.93], 0.013)
      }
      for (const z of [-6.98, -6.44, -6.71]) g.tube(black, [2.83, z === -6.71 ? 0.2 : 0.02, z], [3.07, z === -6.71 ? 0.2 : 0.02, z], 0.013)
    },
    0,
    'cloth'
  )
}

/** Small leaf seen from both sides. */
function dab3(g: Geo, p: Paint, [x, y, z]: Vec3) {
  const q: Vec3[] = [
    [x - 0.012, y, z],
    [x, y - 0.004, z + 0.014],
    [x + 0.014, y + 0.004, z],
    [x, y + 0.002, z - 0.014],
  ]
  g.poly(p, q)
  g.poly(shade(p, 0.8), q.reverse())
}

/** Dark shelves around the corner beside the window, full of ornaments, paints and baskets. */
function corner(f: Flat) {
  const L = [0.42, 0.72, 1.02, 1.32, 1.62, 1.92],
    r = rng(64),
    x0 = 4.18
  f.item(x0, BACK + 0.01, SIDE - 0.01, -7.3, 2.0, g => {
    const p = wood(0x4e3029)
    g.box(shade(p, 0.6), x0, 0, BACK + 0.01, SIDE - 0.01, 2.0, BACK + 0.022)
    g.box(shade(p, 0.6), SIDE - 0.022, 0, BACK + 0.02, SIDE - 0.01, 2.0, -7.32)
    g.box(p, x0, 0, BACK + 0.02, x0 + 0.02, 2.0, -8.08)
    g.box(cherry, SIDE - 0.3, 0, -7.32, SIDE - 0.01, CEILING - 0.22, -7.3)
    for (const y of [0.05, ...L, 1.98]) {
      g.box(p, x0 + 0.02, y, BACK + 0.022, SIDE - 0.022, y + 0.02, -8.08)
      g.box(p, SIDE - 0.29, y, -8.08, SIDE - 0.022, y + 0.02, -7.32)
    }
    // from the bottom: baskets, bottles and tins, paper, jars, figures
    tub(g, enamel(0x2f9a72), 4.22, 0.075, -8.3, 4.46, 0.24, -8.1)
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 2; j++) g.box(shade(enamel(0x2f9a72), 0.45), 4.24 + i * 0.043, 0.1 + j * 0.06, -8.1, 4.27 + i * 0.043, 0.145 + j * 0.06, -8.0995)
    tub(g, enamel(0xc7ccd0), 4.37, 0.075, -7.98, 4.61, 0.3, -7.66)
    g.box(enamel(0xdfe2e3), 4.36, 0.3, -7.99, 4.62, 0.315, -7.65)
    tub(g, enamel(0xb5bcc2), 4.38, 0.075, -7.6, 4.6, 0.26, -7.36)
    for (let i = 0; i < 4; i++)
      jar(
        g,
        4.26 + i * 0.085,
        0.44,
        -8.2 + 0.03 * (i % 2),
        0.034,
        0.14 + 0.03 * (i % 3),
        plain([0x6d3b2a, 0xb98a4f, 0x3f6a72, 0xd6d0c2][i]),
        i % 2 ? black : ivory
      )
    for (let i = 0; i < 3; i++) {
      g.lathe(
        ivory,
        4.5,
        -7.96 + i * 0.075,
        [
          [0.026, 0.44],
          [0.028, 0.58],
          [0.01, 0.62],
          [0.006, 0.66],
          [0, 0.66],
        ],
        12
      )
    }
    for (let i = 0; i < 3; i++) jar(g, 4.48 + 0.02 * (i % 2), 0.44, -7.7 + i * 0.12, 0.05, 0.15, plain([0xb7a58c, 0x9c4a38, 0xcfc3a8][i]), steel)
    for (let i = 0; i < 5; i++)
      g.box(plain([0xe9e5da, 0xbfc7cc, 0xd8c8a4][i % 3]), 4.23, 0.74 + i * 0.013, -8.28, 4.44 - 0.01 * (i % 2), 0.751 + i * 0.013, -8.1)
    for (let i = 0; i < 6; i++) jar(g, 4.45 + 0.07 * (i % 2), 0.74, -7.92 + i * 0.09, 0.03, 0.08, plain([0x23202a, 0x5b2430, 0x21404a][i % 3]), ivory)
    for (let i = 0; i < 22; i++) ball(g, plain([0xe0b67c, 0xcf9d63][i % 2]), 4.25 + r() * 0.16, 1.055 + 0.022 * Math.floor(i / 8), -8.26 + r() * 0.12, 0.022)
    g.lathe(
      enamel(0x3e7450),
      4.5,
      -7.86,
      [
        [0.04, 1.04],
        [0.045, 1.1],
        [0.03, 1.1],
      ],
      12
    )
    ball(g, enamel(0xb3252f), 4.5, 1.08, -7.6, 0.04)
    g.lathe(
      black,
      4.33,
      -8.2,
      [
        [0.03, 1.34],
        [0.1, 1.37],
        [0.12, 1.4],
        [0.1, 1.39],
        [0, 1.36],
      ],
      18
    )
    g.box(birch, 4.21, 1.64, -8.28, 4.38, 1.73, -8.12)
    for (let i = 0; i < 6; i++) g.box(wenge, 4.225 + i * 0.023, 1.68, -8.12, 4.238 + i * 0.023, 1.692, -8.119)
    // two busts, a dancer
    for (const [z, y, c] of [
      [-7.86, 1.34, 0xb98763],
      [-7.52, 1.34, 0xc89a72],
      [-7.7, 1.64, 0x8f6a4a],
    ] as const) {
      g.lathe(
        wood(c),
        4.49,
        z,
        [
          [0.045, y],
          [0.05, y + 0.03],
          [0.022, y + 0.07],
          [0.02, y + 0.1],
        ],
        12
      )
      g.lathe(
        wood(c),
        4.49,
        z,
        [
          [0, y + 0.09],
          [0.036, y + 0.12],
          [0.042, y + 0.16],
          [0.03, y + 0.2],
          [0, y + 0.215],
        ],
        12
      )
    }
    g.pipe(
      wood(0xd6b07c),
      [
        [4.49, 1.64, -7.45],
        [4.47, 1.75, -7.46],
        [4.5, 1.82, -7.43],
        [4.44, 1.88, -7.48],
      ],
      0.012
    )
    // boxes on top, floodlight on the corner post
    for (let i = 0; i < 4; i++) tub(g, enamel(i < 2 ? 0x3f7fa6 : 0xb7c2c8), 4.2 + i * 0.11, 2.0, -8.32, 4.305 + i * 0.11, 2.13, -8.12, 0.006)
  })
  f.trim(4.4, 2.2, -7.3, g => {
    g.at(
      4.32,
      CEILING - 0.18,
      -7.33,
      -0.9,
      () => {
        g.soft(black, -0.09, -0.065, -0.03, 0.09, 0.065, 0.02, 0.01)
        g.box({ ...glow, r: 235, g: 235, b: 225 }, -0.07, -0.048, 0.02, 0.07, 0.048, 0.022)
        for (let i = 0; i < 6; i++) g.box(black, -0.08 + i * 0.029, -0.06, -0.048, -0.074 + i * 0.029, 0.06, -0.03)
        g.pipe(
          black,
          [
            [-0.1, 0, 0],
            [-0.1, 0.09, -0.02],
            [0.1, 0.09, -0.02],
            [0.1, 0, 0],
          ],
          0.007
        )
      },
      1,
      0,
      0.35
    )
    g.pipe(
      black,
      [
        [4.32, CEILING - 0.24, -7.36],
        [4.36, 1.9, -7.29],
        [4.38, 1.2, -7.285],
        [4.4, 0.3, -7.285],
      ],
      0.004,
      5
    )
    // bare cable where a lamp used to hang
    g.pipe(
      black,
      [
        [3.7, CEILING, -7.3],
        [3.71, CEILING - 0.06, -7.31],
        [3.69, CEILING - 0.1, -7.3],
        [3.72, CEILING - 0.12, -7.29],
      ],
      0.004,
      5
    )
  })
}

/** Corner desk below the east window with its hutch, sewing machine under a cover, and tools. */
function desk(f: Flat) {
  const p = wood(0xa35f3c),
    side = wood(0x7a4a35),
    y = 0.74
  const [z0, low, z1] = windows.desk,
    mid = (z0 + z1) / 2
  f.trim(SIDE, 1.3, mid, g =>
    g.at(SIDE, 0, mid, -half, () => {
      const w = (z1 - z0) / 2
      board(g, -w, w, low, 0.13)
      heater(g, 0, 1.0, 0.12, 0.56, 0.1)
      grip(g, 0.03, 1.42)
      g.tube(steel, [-w - 0.05, 2.12, 0.1], [w + 0.26, 2.12, 0.1], 0.009)
      // dark curtain with pale twigs, drawn to the side of the shelves
      const n = 25,
        m = 20,
        P: Vec3[] = [],
        dark = silk(0x4c484e),
        twig = silk(0xc9c7c4)
      for (let j = 0; j < m; j++)
        for (let i = 0; i < n; i++) P.push([-w - 0.03 + (0.28 * i) / (n - 1), 0.86 + (1.28 * j) / (m - 1), 0.12 + 0.02 * Math.sin((i / (n - 1)) * Math.PI * 7)])
      const of = (i: number, j: number) => ((i + Math.round(3 * Math.sin(j * 0.7))) % 9 === 0 || (i * 5 + j * 7) % 17 === 0 ? twig : dark)
      g.sheet(n, m, P, of)
      g.sheet(
        n,
        m,
        P.map((_, q) => {
          const a = P[Math.floor(q / n) * n + n - 1 - (q % n)]
          return [a[0], a[1], a[2] - 0.003] as Vec3
        }),
        of
      )
    })
  )
  const head = -7.28 - BEHIND // it begins at the shelves
  f.shifted(BEHIND, () => {
    f.item(4.02, head, SIDE - 0.13, -4.5, y + 0.02, g => {
      // the front edge swings out towards the return
      const edge = (z: number) => (z < -5.3 ? 4.04 : 4.04 - 0.46 * (1 - Math.cos((Math.min(1, (z + 5.3) / 0.62) * Math.PI) / 2)))
      const n = 40,
        at = (k: number) => head + (k * (SOUTH - 0.02 - head)) / n
      for (let k = 0; k < n; k++) {
        const a = at(k),
          e = at(k + 1),
          [u, v] = [edge(a), edge(e)]
        g.quad(p, v, y, e, SIDE - 0.13, y, e, SIDE - 0.13, y, a, u, y, a)
        g.quad(shade(p, 0.6), u, y - 0.028, a, SIDE - 0.13, y - 0.028, a, SIDE - 0.13, y - 0.028, e, v, y - 0.028, e)
        g.quad(p, u, y - 0.028, a, v, y - 0.028, e, v, y, e, u, y, a)
      }
      g.box(p, 4.04, y - 0.028, head - 0.002, SIDE - 0.13, y, head)
      for (const z of [head + 0.08, -5.36]) {
        g.tube(steel, [4.42, 0, z], [4.42, y - 0.03, z], 0.022)
        g.box(steel, 4.1, 0, z - 0.02, 4.5, 0.025, z + 0.02)
      }
      // sewing machine below its white cover
      g.at(4.28, y + 0.13, -5.62, 0.08, () => pad(g, (i, j) => shade(silk(0xe6e4df), 0.92 + 0.08 * Math.sin(i * 1.7 + j)), 0.24, 0.26, 0.4, 0.3))
      g.pipe(
        black,
        [
          [4.36, y + 0.004, -5.4],
          [4.3, y + 0.006, -5.3],
          [4.42, y + 0.006, -5.2],
          [4.5, y + 0.01, -5.24],
          [4.51, 0.5, -5.24],
        ],
        0.004,
        5
      )
    })
    f.item(3.6, -4.46, SIDE - 0.02, SOUTH - 0.01, y, g => {
      g.box(side, 3.58, 0, -4.5, 3.605, y - 0.028, SOUTH - 0.012)
      g.box(side, 3.605, 0.1, SOUTH - 0.03, SIDE - 0.13, y - 0.028, SOUTH - 0.014)
      g.at(4.2, 0, -4.44, Math.PI, () => chest(g, 0.36, 0.4, 0.5, 2, beech))
      // plastic box, tins, plate, scissors
      const blue = enamel(0x9cc4de)
      tub(g, blue, 4.16, y, -5.16, 4.44, y + 0.13, -4.82, 0.008)
      g.box(enamel(0xd8e7ef), 4.14, y + 0.12, -5.18, 4.46, y + 0.133, -5.165)
      for (let i = 0; i < 9; i++)
        g.at(4.22 + (i % 3) * 0.08, y + 0.06, -5.08 + Math.floor(i / 3) * 0.09, i, () =>
          pad(g, () => silk([0x4f9ac4, 0x68b26a, 0xd8dce0][i % 3]), 0.08, 0.05, 0.08, 0.6)
        )
      g.lathe(
        honey,
        4.02,
        -4.9,
        [
          [0.085, y],
          [0.088, y + 0.045],
          [0.08, y + 0.046],
          [0.078, y + 0.02],
          [0, y + 0.02],
        ],
        24
      )
      for (let i = 0; i < 20; i++)
        ball(
          g,
          enamel([0x44474c, 0xb9bcc0, 0x8a6b3f][i % 3]),
          4.02 + Math.cos(i * 2.4) * 0.06 * Math.sqrt(i / 20),
          y + 0.026,
          -4.9 + Math.sin(i * 2.4) * 0.06 * Math.sqrt(i / 20),
          0.012
        )
      g.lathe(
        black,
        3.96,
        -4.66,
        [
          [0.07, y],
          [0.074, y + 0.014],
          [0.066, y + 0.012],
        ],
        24
      )
      g.lathe(
        plain(0xe5dfd0),
        3.96,
        -4.66,
        [
          [0.062, y + 0.012],
          [0, y + 0.0125],
        ],
        24
      )
      for (let i = 0; i < 8; i++) g.at(3.96, y + 0.0132, -4.66, i * 0.785, () => g.box(plain(0x6d625a), 0.018, 0, -0.004, 0.052, 0.0004, 0.004))
      g.tube(enamel(0x8f9aa0), [3.82, y, -4.82], [3.82, y + 0.03, -4.82], 0.036, 0.036, 18)
      g.at(3.74, y + 0.006, -4.62, 0.7, () => {
        for (const s of [-1, 1]) {
          g.box(steel, 0, 0, s * 0.004 - 0.005, 0.12, 0.004, s * 0.004 + 0.005)
          for (let k = 0; k < 10; k++) {
            const c = (t: number): Vec3 => [-0.035 + 0.032 * Math.cos(t), 0.003, s * 0.022 + 0.017 * Math.sin(t)]
            g.tube(enamel(0x2f8aa0), c(k * 0.628), c(k * 0.628 + 0.628), 0.006, 0.006, 5)
          }
        }
      })
    })
    f.item(3.6, -4.16, 4.6, SOUTH - 0.012, 1.56, g =>
      g.at(4.1, 0, SOUTH - 0.014, Math.PI, () => {
        // hutch: a low wing on the open side, high shelves in the corner
        const w = 0.5
        g.box(side, w - 0.02, y, 0, w, 1.16, 0.26)
        g.box(side, 0.08, y, 0, 0.1, 1.56, 0.24)
        g.box(side, -w, y, 0, -w + 0.02, 1.56, 0.24)
        g.box(side, 0.1, 1.14, 0, w, 1.16, 0.27)
        g.box(p, -w - 0.02, 1.56, 0, 0.12, 1.58, 0.25)
        for (const h of [1.0, 1.28]) g.box(p, -w + 0.02, h, 0, 0.08, h + 0.018, 0.23)
        g.box(p, 0.1, 0.96, 0, w - 0.02, 0.975, 0.25)
        g.at(0.1, 1.36, 0.12, half, () => {
          dab(g, plain(0xb45a48), 0, 0.03, 0.03, 0.04, 0, 0.001, 10)
          stroke(
            g,
            plain(0xd9cfc0),
            [
              [-0.03, 0.05],
              [0, 0.0],
              [0.03, 0.05],
            ],
            0.012,
            0.002
          )
        })
        // brushes in a mug, pencils, small boxes, a green cutter
        g.lathe(
          enamel(0x5b5f68),
          0.3,
          0.12,
          [
            [0.034, 1.16],
            [0.04, 1.25],
            [0.036, 1.25],
          ],
          14
        )
        for (let i = 0; i < 14; i++) {
          const t = i * 2.4,
            e: Vec3 = [0.3 + Math.cos(t) * 0.04, 1.36 + 0.02 * (i % 3), 0.12 + Math.sin(t) * 0.04]
          g.tube(i % 3 ? black : cherry, [0.3 + Math.cos(t) * 0.014, 1.18, 0.12 + Math.sin(t) * 0.014], e, 0.003, 0.003, 5)
          g.tube(plain(0x2a2320), e, [e[0], e[1] + 0.024, e[2]], 0.006, 0.001, 5)
        }
        g.lathe(
          enamel(0xc2356f),
          -0.1,
          0.12,
          [
            [0.024, 1.018],
            [0.026, 1.09],
            [0.022, 1.09],
          ],
          12
        )
        for (let i = 0; i < 5; i++)
          g.tube(enamel([0xe2b52f, 0x3a77b5, 0x6cab48][i % 3]), [-0.1, 1.03, 0.12], [-0.1 + 0.02 * Math.cos(i), 1.14, 0.12 + 0.02 * Math.sin(i)], 0.003, 0.003, 5)
        for (let i = 0; i < 4; i++) jar(g, -0.4 + i * 0.06, 1.018, 0.12, 0.022, 0.05, black, honey)
        tub(g, enamel(0xd9dfe3), 0.14, 0.976, 0.06, 0.42, 1.03, 0.24, 0.005)
        g.box(enamel(0x7ed32f), 0.16, y + 0.002, 0.12, 0.4, y + 0.012, 0.22)
        books(g, -0.46, -0.1, 1.298, 0.02, 0.2, 0.2, 71)
        g.tube(glass, [-0.3, y, 0.14], [-0.3, y + 0.1, 0.14], 0.03, 0.03, 14)
      })
    )
  })
  // swivel chair made of a wooden shell, with a striped cloth over its back
  f.item(
    3.38,
    -6.62,
    3.86,
    -6.14,
    0.9,
    g =>
      g.at(3.62, 0, -6.38, half - 0.35, () => {
        for (let i = 0; i < 5; i++) {
          const t = i * 1.2566 + 0.3
          g.tube(steel, [0, 0.09, 0], [Math.cos(t) * 0.24, 0.06, Math.sin(t) * 0.24], 0.018, 0.012)
          g.tube(black, [Math.cos(t) * 0.24 - 0.012, 0.026, Math.sin(t) * 0.24], [Math.cos(t) * 0.24 + 0.012, 0.026, Math.sin(t) * 0.24], 0.026, 0.026, 10)
        }
        g.tube(steel, [0, 0.08, 0], [0, 0.42, 0], 0.024)
        const shell = wood(0xd99a4a)
        g.soft(shell, -0.2, 0.42, -0.2, 0.2, 0.45, 0.2, 0.02)
        g.at(
          0,
          0.62,
          -0.21,
          0,
          () => {
            g.soft(shell, -0.2, -0.05, -0.012, 0.2, 0.24, 0.012, 0.01)
            for (const u of [-0.1, 0, 0.1]) g.tube(shade(shell, 0.4), [u, 0.03, -0.0135], [u, 0.03, 0.0135], 0.022, 0.022, 14)
            const stripes = [0xd9d2bf, 0x9b4a3c, 0xe6dfcc, 0x7f8a86, 0xd9d2bf, 0xb06a4c].map(silk)
            cover(g, -0.215, -0.024, 0.215, 0.024, 0.255, { f: 0.17, b: 0.17 }, (_, j) => stripes[j % 6], 0.004, 0.03)
          },
          1,
          0,
          -0.14
        )
        for (const s of [-1, 1]) g.tube(steel, [s * 0.12, 0.42, -0.14], [s * 0.12, 0.62, -0.22], 0.011)
      }),
    0,
    'cloth'
  )
}
