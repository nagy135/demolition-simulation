import { CORE } from '../plan'
import { BATH, HEIGHT, REAR, SHOWER, SIDE, windows } from './plan'
import {
  F, MAT, black, blade, bottle, cable, chalk, diamonds, enamel, face, glass, half, heap, hung, ivory, metal, paint, plain, plate, rng, shade, shell, silk, socket, stand, steel, stoneware, tap, thin, tiled, white, wood,
  type Flat, type Geo, type Paint, type Vec3,
} from './parts'

// Bathroom behind the kitchen: tub across the street end, shower in the rear corner, washing machine and basin side by side.

const WEST = -SIDE,
  EAST = BATH - 0.06,
  STREET = CORE.z0,
  TUB = CORE.z0 - 0.64,
  KERB = -4.16,
  HIGH = 2.05
const sky = stoneware(0xd3dce7),
  joint = plain(0xeceae2),
  cream = enamel(0xf1ead9),
  lilac = enamel(0x7f8fb4),
  china = enamel(0xf5f4f0)

/** White board with a blue frame around it, from u0 to u1. */
function panel(g: Geo, u0: number, u1: number, y0: number, y1: number, z: number, knob?: [number, number]) {
  const e = 0.042
  g.box(cream, u0 + e, y0 + e, z - 0.016, u1 - e, y1 - e, z - 0.004)
  for (const [a, b, c, d] of [
    [u0 + 0.002, y0, u0 + e, y1],
    [u1 - e, y0, u1 - 0.002, y1],
    [u0 + e, y0, u1 - e, y0 + e],
    [u0 + e, y1 - e, u1 - e, y1],
  ])
    g.soft(lilac, a, b, z - 0.018, c, d, z, 0.004)
  if (knob) stud(g, knob[0], knob[1], z)
}
const stud = (g: Geo, u: number, y: number, z: number) => {
  g.tube(steel, [u, y, z], [u, y, z + 0.012], 0.005, 0.005, 8)
  g.globe(steel, u, y, z + 0.018, 0.0105)
}

/** Shower curtain gathered at one side: white above, trees and reeds in grey ink below. */
function print(g: Geo, u0: number, u1: number, y0: number, y1: number, z: number, seed: number) {
  const n = 64,
    m = 44,
    r = rng(seed),
    P: Vec3[] = [],
    ink: number[] = []
  const folds = Math.round((u1 - u0) / 0.055)
  // trunks lean over the folds, their crowns are dense above the middle
  const trunks = Array.from({ length: 9 }, () => [r(), 0.42 + 0.2 * r(), 0.1 * (r() - 0.5)])
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      const s = i / n,
        v = j / m
      P.push([u0 + (u1 - u0) * s + 0.01 * Math.sin(v * 5 + s * 9), y0 + (y1 - y0) * v, z + 0.026 * Math.sin(s * folds * 6.283 + Math.sin(v * 2)) * (1.15 - 0.4 * v)])
      let d = 0
      for (const [x, top, lean] of trunks) {
        const near = Math.abs(s - x - lean * v)
        if (v < top && near < 0.008) d = Math.max(d, 0.34 + 0.2 * r())
        const crown = Math.hypot((s - x - lean * top) * 1.3, (v - top + 0.08) * 1.6)
        if (crown < 0.21) d = Math.max(d, (0.25 + 0.55 * r()) * (1 - crown / 0.23))
      }
      if (v < 0.3) d = Math.max(d, 0.55 * r() * (1 - v / 0.3) + 0.14)
      ink.push(d)
    }
  g.sheet(
    n + 1,
    m + 1,
    P,
    (i, j) => thin(shade(plain(0xf3f2ef), 1 - 0.78 * ink[Math.min(m, j) * (n + 1) + i])),
    i => 0.8 + 0.2 * Math.sin((i / n) * folds * 6.283)
  )
}

export function bathroom(f: Flat) {
  walls(f)
  tubs(f)
  shower(f)
  west(f)
  f.shifted(-0.25, () => east(f)) // clear of the tub
  rear(f)
  // round lamp in the middle, coving along the ceiling
  f.trim(-4.1, 2.7, -6.5, g => {
    g.lathe(paint(MAT.GLOW, 0xfff0da), -4.1, -6.5, [[0.001, HEIGHT - 0.09], [0.08, HEIGHT - 0.082], [0.125, HEIGHT - 0.05], [0.13, HEIGHT - 0.02]], 28)
    g.tube(chalk, [-4.1, HEIGHT - 0.02, -6.5], [-4.1, HEIGHT, -6.5], 0.142, 0.142, 28)
    for (const [w, h] of [
      [0.03, 0.075],
      [0.055, 0.05],
      [0.075, 0.025],
    ]) {
      g.box(ivory, WEST, HEIGHT - h, REAR, WEST + w, HEIGHT, STREET)
      g.box(ivory, EAST - w, HEIGHT - h, REAR, EAST, HEIGHT, STREET)
      g.box(ivory, WEST + w, HEIGHT - h, REAR, EAST - w, HEIGHT, REAR + w)
      g.box(ivory, WEST + w, HEIGHT - h, STREET - w, EAST - w, HEIGHT, STREET)
    }
  })
  diamonds(f, KERB, EAST, REAR, TUB + 0.02, 0.3, stoneware(0x4a628e), plain(0x93a0b4))
  diamonds(f, WEST, KERB, SHOWER + 0.05, TUB + 0.02, 0.3, stoneware(0x4a628e), plain(0x93a0b4))
}

function walls(f: Flat) {
  const w = windows.bath,
    long = STREET - REAR,
    c = (STREET + REAR) / 2
  // west: u runs towards the garden
  face(f, WEST, c, half, g => tiled(g, -long / 2, long / 2, 0, HIGH, 0.2, 0.256, sky, joint, [[c - w[2], w[1], c - w[0], w[3] + 0.2]]), 1)
  face(f, WEST, (w[0] + w[2]) / 2, half, g => {
    const h = (w[2] - w[0]) / 2
    // tiled board and cheeks of the deep reveal
    g.box(sky, -h, w[1] - 0.004, -0.26, h, w[1] + 0.006, 0.004)
    // frosted panes
    for (const s of [-1, 1]) g.box(thin(plain(0xd4dcdc)), s < 0 ? -h + 0.09 : 0.035, w[1] + 0.09, -0.298, s < 0 ? -0.035 : h - 0.09, w[3] - 0.09, -0.295, F.PZ | F.NZ)
    for (const s of [-1, 1]) g.box(sky, s < 0 ? -h : h - 0.006, w[1] + 0.006, -0.26, s < 0 ? -h + 0.006 : h, w[3], 0.004)
  })
  // the door leaves a gap with its casing
  face(f, EAST, c, -half, g => tiled(g, -long / 2, long / 2, 0, HIGH, 0.2, 0.256, sky, joint, [[-8.31 - c, -1, -7.39 - c, 3]]), 1)
  const wide = EAST - WEST,
    mid = (EAST + WEST) / 2
  face(f, mid, STREET, Math.PI, g => tiled(g, -wide / 2, wide / 2, 0, HIGH, 0.25, 0.2, shade(sky, 1.03), joint), 1)
  const b = windows.bricks
  face(f, mid, REAR, 0, g => tiled(g, -wide / 2, wide / 2, 0, HIGH, 0.2, 0.256, sky, joint, [[b[0] - mid, b[1], b[2] - mid, b[3]]]), 1)
}

function tubs(f: Flat) {
  f.item(WEST + 0.01, TUB, EAST - 0.01, STREET - 0.01, 0.58, g => {
    const a = WEST + 0.008,
      b = EAST - 0.008,
      mid = (a + b) / 2,
      w = (b - a) / 2
    g.at(mid, 0, TUB + 0.012, Math.PI, () => tiled(g, -w, w, 0, 0.53, 0.25, 0.177, sky, joint))
    g.box(plain(0xcfd4d8), a, 0, TUB + 0.014, b, 0.5, TUB + 0.05)
    const z = (TUB + STREET) / 2,
      d = (STREET - TUB) / 2 - 0.008
    // rim, then down into the tub
    shell(g, china, mid, z, [[w - 0.002, 0.53, d], [w, 0.55, d + 0.004], [w - 0.004, 0.576, d], [w - 0.05, 0.58, d - 0.045], [w - 0.07, 0.565, d - 0.06], [w - 0.12, 0.3, d - 0.09], [w - 0.18, 0.2, d - 0.13], [w - 0.3, 0.175, d - 0.2], [0.001, 0.17, 0.001]], 0.32, 72)
    g.tube(steel, [-3.8, 0.172, z], [-3.8, 0.176, z], 0.026, 0.026, 18)
  })
  // mixer over the rim, hand shower on its cradle; sponge and bottles
  face(f, EAST, (TUB + STREET) / 2, -half, g => {
    for (const u of [-0.075, 0.075]) g.tube(steel, [u, 0.74, 0.006], [u, 0.74, 0.05], 0.014, 0.014, 14)
    g.tube(steel, [-0.11, 0.74, 0.06], [0.11, 0.74, 0.06], 0.021, 0.021, 18)
    g.pipe(steel, [[0, 0.73, 0.07], [0, 0.735, 0.14], [0, 0.72, 0.18], [0, 0.69, 0.19]], 0.012, 10)
    g.tube(steel, [0, 0.76, 0.062], [0, 0.79, 0.075], 0.013, 0.01, 12)
    g.tube(steel, [0.05, 0.76, 0.06], [0.05, 0.82, 0.07], 0.01, 0.012, 12)
    g.pipe(steel, [[-0.04, 0.72, 0.06], [-0.08, 0.6, 0.1], [0.02, 0.56, 0.14], [0.08, 0.66, 0.1], [0.05, 0.82, 0.075]], 0.006, 8)
    g.at(0.05, 0.83, 0.07, 0, () => g.lathe(steel, 0, 0, [[0.012, 0], [0.014, 0.05], [0.033, 0.075], [0.034, 0.085], [0, 0.088]], 18), 1, 0, 0.7)
  }, 0.9)
  f.trim(-3.45, 0.6, -4.9, g => {
    bottle(g, -3.4, 0.58, -4.79, 0x2f3032, 0.8)
    bottle(g, -3.47, 0.58, -4.785, 0xd9ddd8, 0.72)
    // two oranges as sponge on their string
    g.tube(plain(0xd8d0bc), [EAST - 0.03, 1.62, -5.2], [EAST - 0.03, 1.52, -5.2], 0.0018, 0.0018, 5)
    g.globe(plain(0xf0a030), EAST - 0.045, 1.47, -5.2, 0.048, 1.2)
    g.tube(steel, [EAST, 1.62, -5.2], [EAST - 0.035, 1.62, -5.2], 0.006, 0.006, 8)
  })
  f.trim(-4.1, 1.9, TUB, g => {
    g.tube(chalk, [WEST + 0.004, 2.17, TUB + 0.03], [EAST - 0.004, 2.17, TUB + 0.03], 0.0125, 0.0125, 14)
    for (const x of [WEST + 0.004, EAST - 0.012]) g.tube(chalk, [x, 2.17, TUB + 0.03], [x + 0.008, 2.17, TUB + 0.03], 0.026, 0.026, 16)
    for (let i = 0; i < 9; i++) g.pipe(ivory, Array.from({ length: 9 }, (_, k): Vec3 => [WEST + 0.05 + i * 0.036, 2.166 + 0.019 * Math.cos(k * 0.785), TUB + 0.03 + 0.019 * Math.sin(k * 0.785)]), 0.0022, 5)
    g.at(0, 0, 0, 0, () => print(g, WEST + 0.03, WEST + 0.37, 0.33, 2.15, TUB - 0.004, 5))
  })
}

function shower(f: Flat) {
  const z = SHOWER - 0.05,
    y = 0.16
  // the floor of the shower lies behind a tiled kerb
  f.trim(-4.5, 0.05, -8, g => g.box(plain(0x9fb0c8), WEST, -0.01, REAR, KERB, 0.0, z, F.PY))
  diamonds(f, WEST, KERB - 0.05, REAR, z, 0.3, stoneware(0x3b5078), plain(0xb9c5d6), 0.012)
  f.item(KERB - 0.05, REAR + 0.01, KERB + 0.06, z, y, g => {
    const c = (REAR + z) / 2,
      w = (z - REAR) / 2 - 0.002
    g.box(chalk, KERB - 0.045, 0, REAR + 0.004, KERB + 0.052, y - 0.008, z - 0.002)
    for (const s of [-1, 1]) g.at(s < 0 ? KERB - 0.046 : KERB + 0.053, 0, c, s * half, () => tiled(g, -w, w, 0, y - 0.004, 0.2, y, sky, joint))
    g.box(shade(sky, 1.04), KERB - 0.054, y - 0.008, REAR + 0.003, KERB + 0.061, y, z - 0.001)
  })
  // both faces and the end of the screen, white strips along its edges
  const wide = 0.8,
    mid = WEST + wide / 2
  face(f, mid, z, Math.PI, g => tiled(g, -wide / 2, wide / 2, 0, HIGH, 0.2, 0.256, sky, joint), 1)
  face(f, mid, SHOWER + 0.05, 0, g => tiled(g, -wide / 2, wide / 2, 0, HIGH, 0.2, 0.256, sky, joint), 1)
  face(f, WEST + wide, SHOWER, half, g => {
    tiled(g, -0.05, 0.05, 0, HIGH, 0.1, 0.256, sky, joint)
    for (const s of [-1, 1]) g.tube(chalk, [s * 0.052, 0, 0.002], [s * 0.052, HIGH, 0.002], 0.0085, 0.0085, 10)
    g.box(chalk, -0.058, HIGH, -wide, 0.058, HIGH + 0.012, 0.01)
  }, 1)
  // riser with its head and mixer on the west wall
  face(f, WEST, -8.05, half, g => {
    g.pipe(steel, [[0, 1.1, 0.045], [0, 2.02, 0.045], [0, 2.1, 0.07], [0, 2.12, 0.14], [0, 2.09, 0.21]], 0.0095, 10)
    g.at(0, 2.08, 0.22, 0, () => g.lathe(steel, 0, 0, [[0, -0.02], [0.05, -0.018], [0.052, -0.008], [0.02, 0.012], [0.01, 0.02]], 24), 1, 0, 0.25)
    for (const y of [1.3, 1.95]) g.tube(steel, [0, y, 0.006], [0, y, 0.045], 0.007, 0.007, 8)
    g.tube(steel, [-0.1, 1.08, 0.05], [0.1, 1.08, 0.05], 0.02, 0.02, 18)
    for (const u of [-0.075, 0.075]) g.tube(steel, [u, 1.08, 0.006], [u, 1.08, 0.05], 0.022, 0.016, 14)
    g.tube(steel, [0, 1.095, 0.05], [0.02, 1.13, 0.09], 0.012, 0.007, 10)
    g.box(steel, -0.09, 0.018, 0.42, 0.01, 0.0195, 0.52)
  }, 1.2)
  f.trim(KERB, 1.9, -8.1, g => {
    g.tube(chalk, [KERB, 2.17, REAR + 0.003], [KERB, 2.17, z], 0.0125, 0.0125, 14)
    for (let i = 0; i < 9; i++) g.pipe(ivory, Array.from({ length: 9 }, (_, k): Vec3 => [KERB + 0.019 * Math.sin(k * 0.785), 2.166 + 0.019 * Math.cos(k * 0.785), REAR + 0.07 + i * 0.034]), 0.0022, 5)
    g.at(KERB, 0, REAR + 0.21, half, () => print(g, -0.17, 0.17, 0.19, 2.15, 0.012, 11))
  })
}

/** Below the window: two cabinets with their drawers, a towel thrown down, and the tubs beside them. */
function west(f: Flat) {
  const z = -6.72
  stand(f, WEST, z, half, [-0.56, 0.56], [0, 0.36], 0.83, g => {
    for (const [a, b, doors] of [
      [-0.56, 0.12, 2],
      [0.13, 0.56, 1],
    ] as const) {
      g.box(cream, a, 0.06, 0.012, b, 0.8, 0.33)
      g.box(shade(cream, 1.02), a - 0.004, 0.8, 0.01, b + 0.004, 0.822, 0.362)
      for (const u of [a, b - 0.035]) for (const d of [0.02, 0.29]) g.box(wood(0xd9b98c), u, 0, d, u + 0.035, 0.06, d + 0.035)
      const w = (b - a) / doors
      for (let i = 0; i < doors; i++) {
        g.soft(cream, a + i * w + 0.003, 0.655, 0.325, a + (i + 1) * w - 0.003, 0.79, 0.345, 0.004)
        stud(g, a + (i + 0.5) * w, 0.724, 0.345)
        panel(g, a + i * w + 0.002, a + (i + 1) * w - 0.002, 0.075, 0.645, 0.345, [doors === 1 ? a + 0.024 : i ? a + w + 0.024 : a + w - 0.024, 0.58])
      }
    }
    // tin of cream, towel, shampoo
    const y = 0.822
    g.tube(enamel(0x1f3f8c), [-0.4, y, 0.2], [-0.4, y + 0.014, 0.2], 0.05, 0.05, 26)
    g.tube(enamel(0x2a50a6), [-0.4, y + 0.014, 0.2], [-0.4, y + 0.03, 0.2], 0.052, 0.052, 26)
    g.at(0.12, y - 0.004, 0.19, 0.2, () => heap(g, 0x8f8782, 0.4, 0.17, 0.27, 4))
    g.at(0.05, y + 0.02, 0.24, 1.1, () => heap(g, 0x9d958f, 0.26, 0.11, 0.18, 9))
    for (const [u, d, c, k] of [
      [0.42, 0.22, 0xd9c52b, 0x3fae49],
      [0.49, 0.15, 0x1f2a22, 0x55c23a],
      [0.51, 0.25, 0x24302a, 0x55c23a],
    ])
      g.lathe(enamel(c), u, d, [[0.024, y], [0.028, y + 0.006], [0.028, y + 0.13], [0.016, y + 0.15]], 18), g.tube(enamel(k), [u, y + 0.148, d], [u, y + 0.19, d], 0.019, 0.017, 16)
  })
  const bin = (g: Geo, x: number, z: number, r: number, h: number, c: number) => {
    const p = thin(enamel(c))
    g.lathe(p, x, z, [[0, 0.006], [r * 0.78, 0.004], [r * 0.8, 0.012], [r, h - 0.02], [r * 1.05, h - 0.018], [r * 1.05, h], [r * 0.98, h], [r * 0.78, 0.02], [0, 0.018]], 30)
  }
  f.item(WEST + 0.02, SHOWER + 0.06, WEST + 0.33, SHOWER + 0.36 - 0.24, 0.36, g => bin(g, WEST + 0.4, SHOWER + 0.2, 0.125, 0.36, 0x9bd12e))
  f.item(WEST + 0.35, SHOWER + 0.06, WEST + 0.78, SHOWER + 0.36, 0.44, g => {
    bin(g, WEST + 0.62, SHOWER + 0.21, 0.145, 0.44, 0x1f3f9a)
    g.at(WEST + 0.62, 0.36, SHOWER + 0.21, 0.4, () => heap(g, 0x2d5a4a, 0.24, 0.11, 0.22, 6))
  })
}

function east(f: Flat) {
  // switch beside the door, dressing gown on its hook
  face(f, EAST, -7.2, -half, g => g.at(0, 0, 0.007, 0, () => plate(g, 0, 1.12, plain(0xe8d6a4), 0.042)), 1)
  f.trim(EAST, 1.8, -7.17, g =>
    g.at(EAST - 0.008, 1.92, -7.17, -half, () => {
      g.pipe(plain(0xe9dcc0), [[0, 0.08, 0], [0, 0.09, 0.05], [0, 0.05, 0.085], [0, 0, 0.08], [0, 0.01, 0.06]], 0.013, 10)
      g.at(0, 0.03, 0.05, 0, () => {
        hung(g, silk(0x12162e), 0.24, 1.6, 0.1, 4, 0.04)
        g.at(0.02, -0.02, 0.05, 0.3, () => hung(g, silk(0x151a34), 0.17, 1.42, 0.08, 3, 0.034))
        g.globe(silk(0x12162e), 0, -0.02, 0.06, 0.075, 0.8)
      })
    })
  )
  // tall cabinet with a drawer between its doors, watering can on top
  stand(f, EAST, -6.86, -half, [-0.18, 0.18], [0, 0.33], 1.9, g => {
    g.box(cream, -0.18, 0.05, 0.01, 0.18, 1.88, 0.3)
    g.box(shade(cream, 1.02), -0.184, 1.88, 0.008, 0.184, 1.9, 0.33)
    g.box(shade(cream, 0.8), -0.17, 0, 0.03, 0.17, 0.05, 0.27)
    panel(g, -0.178, 0.178, 0.06, 0.66, 0.316, [0.155, 0.6])
    g.soft(cream, -0.177, 0.67, 0.296, 0.177, 0.8, 0.316, 0.004)
    stud(g, 0, 0.735, 0.316)
    panel(g, -0.178, 0.178, 0.81, 1.875, 0.316, [0.155, 0.87])
    const green = enamel(0x1f7a55)
    g.at(-0.03, 1.9, 0.16, 0.5, () => {
      g.lathe(thin(green), 0, 0, [[0, 0.003], [0.095, 0.002], [0.1, 0.01], [0.105, 0.17], [0.11, 0.175], [0.104, 0.178]], 30)
      g.pipe(green, [[-0.09, 0.03, 0], [-0.16, 0.05, 0], [-0.13, 0.17, 0], [-0.06, 0.225, 0], [0.04, 0.225, 0], [0.095, 0.175, 0]], 0.0095, 10)
      g.tube(green, [0.09, 0.04, 0], [0.31, 0.27, 0], 0.021, 0.011, 14)
      g.lathe(enamel(0xe6b224), 0, 0, [[0, 0], [0, 0.001]], 6)
      g.at(0.31, 0.27, 0, 0, () => g.lathe(enamel(0xe6b224), 0, 0, [[0.013, 0], [0.034, 0.035], [0.034, 0.04], [0, 0.043]], 20), 1, -0.75)
    })
    g.at(0.02, 1.9, 0.25, 0.3, () => {
      const p = enamel(0x238a60)
      g.lathe(thin(p), 0, 0, [[0, 0.003], [0.06, 0.002], [0.065, 0.11], [0.06, 0.112]], 22)
      g.tube(p, [0.055, 0.03, 0], [0.2, 0.18, 0], 0.013, 0.008, 12)
    })
  })
  machine(f)
  basin(f)
}

function machine(f: Flat) {
  stand(f, EAST, -6.36, -half, [-0.3, 0.3], [0, 0.6], 0.86, g => {
    const d = 0.55
    g.soft(white, -0.298, 0.02, 0.03, 0.298, 0.83, d, 0.012)
    g.soft(shade(white, 1.02), -0.3, 0.83, 0.025, 0.3, 0.858, d + 0.012, 0.01)
    for (const u of [-0.25, 0.25]) for (const z of [0.08, 0.48]) g.tube(black, [u, 0, z], [u, 0.022, z], 0.02, 0.02, 12)
    // drawer, knob, display, porthole
    g.soft(shade(white, 0.97), -0.28, 0.72, d - 0.004, -0.1, 0.815, d + 0.008, 0.005)
    g.box(plain(0xb9bcc0), -0.245, 0.752, d + 0.008, -0.17, 0.766, d + 0.0086)
    g.tube(white, [0.0, 0.768, d], [0.0, 0.768, d + 0.026], 0.034, 0.031, 26)
    g.box(plain(0x8d9196), -0.002, 0.776, d + 0.026, 0.002, 0.797, d + 0.0264)
    g.box(enamel(0x15171b), 0.1, 0.748, d, 0.2, 0.795, d + 0.0025)
    for (let i = 0; i < 4; i++) g.tube(plain(0xcdd0d3), [0.225 + i * 0.016, 0.77, d], [0.225 + i * 0.016, 0.77, d + 0.004], 0.0052, 0.0052, 10)
    g.at(0, 0.42, d, 0, () => {
      const at = (p: Paint, prof: [number, number][]) => g.at(0, 0, 0, 0, () => g.lathe(p, 0, 0, prof, 44), 1, 0, half)
      at(shade(white, 0.97), [[0.215, 0], [0.217, 0.022], [0.2, 0.044], [0.165, 0.048], [0.155, 0.036]])
      at(metal(0xb9bdc1), [[0.156, 0.037], [0.148, 0.03]])
      at(enamel(0x1a1c20), [[0.149, 0.031], [0.13, 0.012], [0.09, 0.002], [0, -0.004]])
      g.soft(shade(white, 0.86), 0.168, -0.05, 0.044, 0.196, 0.05, 0.054, 0.004)
    })
    g.soft(shade(white, 0.96), 0.14, 0.05, d - 0.002, 0.27, 0.13, d + 0.004, 0.004)
    // detergent at the back, toothpaste
    const y = 0.858
    for (const [u, z, c, cap, s] of [
      [-0.22, 0.17, 0xf0a9b4, 0xf7f2f0, 1.1],
      [-0.13, 0.1, 0x7cc0dd, 0x24427e, 1.05],
      [-0.23, 0.07, 0xb9dcc8, 0xf4f4f2, 1],
    ]) {
      shell(g, enamel(c), u, z, [[0.001, y, 0.001], [0.046 * s, y + 0.002, 0.032], [0.049 * s, y + 0.08, 0.035], [0.045 * s, y + 0.16 * s, 0.032], [0.022, y + 0.215 * s, 0.02], [0.016, y + 0.225 * s, 0.016]], 0.75, 24)
      g.tube(enamel(cap), [u, y + 0.222 * s, z], [u, y + 0.265 * s, z], 0.02, 0.019, 16)
      g.at(u, y + 0.05, z + 0.035, 0, () => g.soft(plain(0xf4f1ee), -0.034, 0, -0.002, 0.034, 0.085, 0.0015, 0.001))
    }
    g.at(-0.02, y, 0.3, 0.5, () => {
      g.soft(enamel(0xf2f5f5), -0.075, 0, -0.018, 0.06, 0.016, 0.018, 0.007)
      g.box(plain(0x2fa9b8), -0.03, 0.0162, -0.016, 0.03, 0.0166, 0.016)
      g.tube(enamel(0x2fa9b8), [0.06, 0.009, 0], [0.085, 0.009, 0], 0.01, 0.009, 12)
    })
  })
}

function basin(f: Flat) {
  const z = -5.76
  stand(f, EAST, z, -half, [-0.27, 0.27], [0, 0.45], 0.86, g => {
    // low cabinet; the basin rides over it on a block
    g.box(cream, -0.28, 0.05, 0.01, 0.27, 0.58, 0.36)
    g.box(shade(cream, 1.02), -0.284, 0.58, 0.008, 0.274, 0.6, 0.385)
    g.box(shade(cream, 0.8), -0.27, 0, 0.03, 0.26, 0.05, 0.33)
    for (const s of [0, 1]) panel(g, -0.278 + s * 0.275, -0.005 + s * 0.275, 0.06, 0.57, 0.376, [s ? 0.022 : -0.03, 0.5])
    g.box(chalk, -0.06, 0.6, 0.05, 0.06, 0.68, 0.2)
    const rings: [number, number, number][] = [
      [0.06, 0.66, 0.05],
      [0.16, 0.7, 0.13],
      [0.262, 0.79, 0.205],
      [0.276, 0.835, 0.218],
      [0.272, 0.85, 0.214],
      [0.24, 0.846, 0.176],
      [0.21, 0.81, 0.15],
      [0.14, 0.745, 0.1],
      [0.05, 0.722, 0.04],
      [0.001, 0.72, 0.001],
    ]
    shell(g, china, 0, 0.226, rings, 0.82, 60)
    g.box(china, -0.24, 0.79, 0.004, 0.24, 0.848, 0.075)
    g.tube(steel, [0, 0.722, 0.23], [0, 0.726, 0.23], 0.02, 0.02, 16)
    g.at(0.0, 0.848, 0.05, 0, () => tap(g, 0.13, 0.11, 0.012))
    // soap in glass, black shaver on its stand
    g.lathe(glass, -0.16, 0.06, [[0.03, 0.85], [0.032, 0.856], [0.032, 0.92], [0.014, 0.94]], 20)
    g.tube(plain(0xe8dcb4), [-0.16, 0.853, 0.06], [-0.16, 0.9, 0.06], 0.029, 0.029, 18)
    g.pipe(steel, [[-0.16, 0.94, 0.06], [-0.16, 0.985, 0.06], [-0.16, 0.99, 0.095]], 0.0052, 8)
    g.lathe(enamel(0x17181b), 0.13, 0.055, [[0.022, 0.849], [0.024, 0.856], [0.019, 0.93], [0.027, 0.985], [0.024, 1.01], [0.02, 1.012]], 20)
    g.tube(steel, [0.13, 1.01, 0.055], [0.13, 1.03, 0.058], 0.018, 0.012, 14)
  })
  // mirror, the lamp above it hung with leaves; socket with the shaver's cable
  face(f, EAST, z, -half, g => {
    g.box(black, -0.202, 1.2, 0.007, 0.202, 1.9, 0.016)
    g.box(metal(0xf2f6f6), -0.2, 1.202, 0.0155, 0.2, 1.898, 0.019)
    g.soft(wood(0xc9a56a), -0.14, 1.93, 0.007, 0.14, 1.97, 0.04, 0.006)
    for (const u of [-0.1, 0, 0.1]) {
      g.tube(chalk, [u, 1.95, 0.04], [u, 1.95, 0.075], 0.016, 0.019, 12)
      g.globe(paint(MAT.GLOW, 0xfff3dc), u, 1.94, 0.1, 0.03)
    }
    const r = rng(77),
      green = [0x9cc84a, 0x86b83c, 0xb2d65c, 0x74a838]
    const vine = (P: Vec3[], n: number) => {
      g.pipe(plain(0x5b5a34), P, 0.0024, 5)
      for (let k = 0; k < n; k++) {
        const t = (k + 0.4) / n * (P.length - 1),
          i = Math.min(P.length - 2, Math.floor(t)),
          q = t - i,
          b = [0, 1, 2].map(c => P[i][c] + (P[i + 1][c] - P[i][c]) * q) as Vec3,
          a = r() * 6.283,
          l = 0.05 + 0.03 * r()
        blade(g, plain(green[k % 4]), b, [b[0] + Math.cos(a) * l * 0.5, b[1] - 0.004, b[2] + 0.018 + 0.02 * r()], [b[0] + Math.cos(a) * l * 0.9, b[1] - l * 0.8, b[2] + 0.02 + 0.02 * r()], 0.022 + 0.008 * r(), 4)
      }
    }
    vine([[-0.36, 1.76, 0.012], [-0.27, 1.82, 0.02], [-0.18, 1.86, 0.05], [-0.13, 1.97, 0.06], [0.02, 1.99, 0.06], [0.14, 1.98, 0.05]], 22)
    vine([[-0.17, 1.93, 0.07], [-0.2, 1.84, 0.075], [-0.19, 1.74, 0.07], [-0.2, 1.66, 0.06]], 13)
    vine([[0.14, 1.98, 0.05], [0.24, 1.96, 0.04], [0.3, 1.86, 0.03], [0.28, 1.7, 0.025], [0.31, 1.56, 0.025], [0.29, 1.4, 0.025], [0.27, 1.3, 0.025]], 26)
    vine([[0.24, 1.96, 0.04], [0.36, 1.93, 0.03], [0.4, 1.82, 0.025], [0.38, 1.7, 0.025]], 12)
    // a paper butterfly
    for (const s of [-1, 1]) g.at(-0.215, 1.63, 0.065, 0, () => g.poly(thin(plain(0xc9722a)), [[0, 0, 0], [s * 0.012, 0.022, 0.012], [s * 0.03, 0.02, 0.014], [s * 0.022, -0.01, 0.012], [s * 0.012, -0.022, 0.008]]))
    socket(g, -0.29, 1.14)
    g.soft(chalk, -0.32, 1.125, 0.012, -0.25, 1.165, 0.055, 0.008)
    g.tube(black, [-0.28, 1.12, 0.035], [-0.28, 1.09, 0.035], 0.013, 0.01, 12)
    cable(g, [[-0.28, 1.09, 0.035], [-0.27, 1.0, 0.03], [-0.29, 0.92, 0.03], [-0.24, 0.87, 0.04], [-0.1, 0.856, 0.03], [0.1, 0.856, 0.04]], 0.003)
  })
}

function rear(f: Flat) {
  // column of blue glass bricks, lit by the garden behind it; the rack for towels
  const [a, low, b, high] = windows.bricks,
    n = 5,
    h = (high - low) / n
  f.trim((a + b) / 2, (low + high) / 2, REAR, g => {
    for (let i = 0; i < n; i++) {
      g.rnd = 40 + i * 45
      g.soft(shade(enamel(0x2c5aa8), 0.8 + 0.14 * i), a + 0.004, low + i * h + 0.005, REAR - 0.12, b - 0.004, low + (i + 1) * h - 0.005, REAR + 0.002, 0.01)
      g.box(shade(enamel(0x5d8fd6), 0.8 + 0.12 * i), a + 0.03, low + i * h + 0.03, REAR + 0.002, b - 0.03, low + (i + 1) * h - 0.03, REAR + 0.0035)
    }
    g.box(chalk, a, low, REAR - 0.11, b, high, REAR - 0.004)
  })
  face(f, -3.62, REAR, 0, g => {
    for (const s of [-1, 1]) {
      g.soft(chalk, s * 0.24 - 0.022, 1.58, 0.007, s * 0.24 + 0.022, 1.68, 0.02, 0.006)
      g.pipe(chalk, [[s * 0.24, 1.6, 0.014], [s * 0.24, 1.6, 0.07], [s * 0.24, 1.65, 0.12], [s * 0.24, 1.66, 0.23]], 0.0105, 10)
    }
    for (const [y, z] of [
      [1.6, 0.07],
      [1.65, 0.12],
      [1.66, 0.175],
      [1.66, 0.23],
    ])
      g.tube(chalk, [-0.24, y, z], [0.24, y, z], 0.0075, 0.0075, 10)
  })
}
