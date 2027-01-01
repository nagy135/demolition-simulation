import type { Vec3 } from '../../../contracts'
import { F, MAT, paint, shade, type Geo, type Paint } from '../../geo'
import { Flat, HEIGHT, black, chalk, digits, enamel, glass, glow, grip, honey, metal, oak, plain, shell, silk, steel, thin, wenge } from './kit'

// The wall opposite the sink: fridge behind two pale doors, two ovens, a dark larder front beside them and above both an open
// recess with the coffee machine. Seen from the room, x runs to the right from the post and z towards the viewer.
const WIDE = { fridge: 0.63, ovens: 1.23, end: 1.58 },
  SHELF = 1.425,
  LID = 1.905,
  TOP = 2.55,
  BACK = -0.5

/** Where its fronts stand. The washing machine of the bathroom has its place behind it. */
export const FRONT = -5.18

export function pantry(f: Flat, cream: Paint) {
  const bark = paint(MAT.GRAIN_Y, 0x5c5350),
    pull = metal(0xa9a49e),
    lip = plain(0x857a74)
  f.item(-2.56, FRONT - 0.01, -0.9, FRONT - BACK, TOP, g =>
    g.at(-0.945, 0, FRONT, Math.PI, () => {
      const { fridge, ovens, end } = WIDE
      const front = (p: Paint, a: number, y: number, b: number, t: number) => g.box(p, a + 0.002, y + 0.002, -0.02, b - 0.002, t - 0.002, 0, F.ALL, 0.94)
      // carcass, open where the recess is
      g.box(wenge, 0.02, 0, BACK, end, 0.09, -0.06)
      g.box(shade(wenge, 0.5), 0.002, 0.09, BACK, fridge, LID, -0.021)
      g.box(shade(wenge, 0.5), fridge, 0.09, BACK, end, SHELF - 0.03, -0.021)
      g.box(shade(wenge, 0.5), 0.002, LID, BACK, end, TOP, -0.021)
      // fridge
      front(cream, 0, 0.09, fridge, 0.905)
      front(cream, 0, 0.905, fridge, LID)
      for (const [a, b] of [
        [0.53, 0.86],
        [0.945, 1.29],
      ]) {
        g.box(pull, fridge - 0.052, a, 0.022, fridge - 0.03, b, 0.034)
        for (const y of [a + 0.012, b - 0.03]) g.box(pull, fridge - 0.048, y, -0.001, fridge - 0.034, y + 0.018, 0.024)
      }
      drawings(g)
      // drawer below, larder front, three doors above; each opens by a lip along its edge
      front(bark, fridge, 0.09, ovens, 0.345)
      front(bark, ovens, 0.09, end, 0.345)
      front(bark, ovens, 0.345, end, SHELF - 0.032)
      grip(g, lip, fridge + 0.08, ovens - 0.08, 0.345, 0.004)
      grip(g, lip, ovens + 0.07, end - 0.07, 0.345, 0.004, 0.014)
      grip(g, lip, ovens + 0.07, end - 0.07, SHELF - 0.032, 0.004, 0.014)
      for (const [a, b] of [
        [0, fridge],
        [fridge, ovens],
        [ovens, end],
      ]) {
        front(bark, a, LID, b, TOP)
        grip(g, shade(bark, 0.7), a + 0.1, b - 0.1, LID + 0.006, 0.006, 0.02)
      }
      oven(g, fridge, 0.35, 0.945, pull)
      oven(g, fridge, 0.945, SHELF - 0.034, pull)
      recess(g)
      // post at the open end, strip of plaster at the other
      g.box(bark, -0.045, 0, BACK, 0, HEIGHT, 0.14)
      g.box(chalk, end, 0, BACK, end + 0.04, HEIGHT, -0.004)
      // plastered wall above
      g.box(chalk, 0, TOP, -0.08, end, HEIGHT, -0.03)
    })
  )
}

function oven(g: Geo, x: number, y: number, top: number, pull: Paint) {
  const w = WIDE.ovens - WIDE.fridge,
    pane = enamel(0x0c0c0f),
    head = top - 0.112
  g.at(x, 0, 0, 0, () => {
    g.box(black, 0.003, y + 0.003, -0.02, w - 0.003, head - 0.002, 0.004)
    g.box(black, 0.003, head + 0.002, -0.02, w - 0.003, top - 0.003, 0.004)
    // darker window, and a rack that shows through it
    g.box(pane, 0.055, y + 0.075, 0.004, w - 0.055, head - 0.085, 0.0055)
    for (const k of [0.36, 0.64]) g.box(enamel(0x2a2a2e), 0.075, y + (head - y) * k, 0.0055, w - 0.075, y + (head - y) * k + 0.003, 0.006, F.PZ)
    // flat bar on two feet
    g.box(pull, 0.035, head - 0.052, 0.034, w - 0.035, head - 0.026, 0.044)
    for (const a of [0.05, w - 0.07]) g.box(pull, a, head - 0.047, 0.003, a + 0.02, head - 0.031, 0.035)
    // knob, clock, maker's plate
    const m = head + 0.056
    g.tube(pull, [w * 0.44, m, 0.003], [w * 0.44, m, 0.009], 0.0235, 0.0235, 28)
    g.tube(black, [w * 0.44, m, 0.009], [w * 0.44, m, 0.026], 0.0195, 0.018, 28)
    g.tube(pull, [w * 0.44, m, 0.026], [w * 0.44, m, 0.0265], 0.012, 0.012, 20)
    digits(g, paint(MAT.GLOW, 0xa8b8ff), w * 0.6, m - 0.009, 0.0045, 0.018, '12:56')
    for (let i = 0; i < 3; i++) g.box(enamel(0x55555c), w * 0.27 + i * 0.022, m - 0.002, 0.004, w * 0.27 + i * 0.022 + 0.01, m + 0.002, 0.0048, F.PZ)
    g.box(enamel(0x8a8a90), w / 2 - 0.022, y + 0.036, 0.004, w / 2 + 0.022, y + 0.041, 0.0048, F.PZ)
  })
}

/** Two sheets by a child: somebody in a wide dress, and a fir. */
function drawings(g: Geo) {
  const sheet = plain(0xd9d2ee),
    pen = plain(0x8d7cc0),
    green = plain(0x4f9c62)
  const line = (p: Paint, points: [number, number][]) => {
    for (let i = 1; i < points.length; i++) g.tube(p, [...points[i - 1], 0.0022] as Vec3, [...points[i], 0.0022] as Vec3, 0.0011, 0.0011, 4)
  }
  g.at(0.36, 1.4, 0, 0, () => g.box(sheet, -0.074, -0.104, 0.0004, 0.074, 0.104, 0.0014), 1, 0.03)
  g.at(0.363, 1.4, 0, 0, () => {
    line(
      pen,
      Array.from({ length: 15 }, (_, i): [number, number] => [0.026 * Math.sin(i * 0.449), 0.052 + 0.03 * Math.cos(i * 0.449)])
    )
    line(pen, [
      [-0.008, 0.022],
      [-0.03, -0.03],
      [-0.05, -0.078],
      [0.045, -0.082],
      [0.026, -0.03],
      [0.008, 0.022],
    ])
    line(pen, [
      [-0.016, 0.006],
      [-0.052, -0.02],
    ])
    line(pen, [
      [0.016, 0.006],
      [0.05, -0.012],
    ])
  })
  g.at(0.37, 1.195, 0, 0, () => g.box(sheet, -0.066, -0.095, 0.0004, 0.066, 0.095, 0.0014), 1, -0.025)
  g.at(0.37, 1.19, 0, 0, () => {
    for (const [y, w] of [
      [0.03, 0.018],
      [0.0, 0.028],
      [-0.034, 0.038],
    ])
      line(green, [
        [0, y + 0.04],
        [-w, y],
        [w, y],
        [0, y + 0.04],
      ])
    line(pen, [
      [0, -0.034],
      [0, -0.058],
    ])
  })
}

function recess(g: Geo) {
  const cream = plain(0xfbeccb),
    a = WIDE.fridge,
    b = WIDE.end,
    t = 0.018,
    inner = F.ALL
  g.box(cream, a, SHELF - 0.03, BACK, b, SHELF, 0.012, inner)
  g.box(cream, a, LID - t, BACK, b, LID, 0.001, inner)
  for (const x of [a, b - t]) g.box(cream, x, SHELF, BACK, x + t, LID - t, 0.001, inner)
  g.box(cream, a + t, SHELF, BACK, b - t, LID - t, BACK + 0.02)
  // two square lamps in its ceiling
  for (const x of [a + 0.26, a + 0.7]) {
    g.box(steel, x - 0.034, LID - t - 0.004, -0.29, x + 0.034, LID - t, -0.222)
    g.box(glow, x - 0.025, LID - t - 0.0055, -0.281, x + 0.025, LID - t - 0.004, -0.231)
  }
  g.at(a + 0.17, SHELF, -0.3, 0.12, () => coffee(g))
  // egg boiler with a smoky lid, in front of it a paper napkin
  g.at(a + 0.405, SHELF, -0.31, 0, () => {
    shell(
      g,
      enamel(0xf2f0ec),
      0,
      0,
      [
        [0.07, 0, 0.07],
        [0.092, 0.012, 0.092],
        [0.1, 0.05, 0.1],
        [0.096, 0.058, 0.096],
        [0.001, 0.058, 0.001],
      ],
      1,
      40
    )
    shell(
      g,
      glass,
      0,
      0,
      [
        [0.094, 0.06, 0.094],
        [0.092, 0.1, 0.092],
        [0.07, 0.122, 0.07],
        [0.001, 0.126, 0.001],
      ],
      1,
      32
    )
    for (let i = 0; i < 5; i++) g.globe(plain(i % 2 ? 0xe4c3a0 : 0xf3e9dc), 0.05 * Math.cos(i * 1.257), 0.078, 0.05 * Math.sin(i * 1.257), 0.021)
    g.tube(black, [0, 0.124, 0], [0, 0.142, 0], 0.014, 0.011, 18)
    g.box(black, -0.018, 0.02, 0.097, 0.018, 0.04, 0.103)
  })
  g.at(a + 0.43, SHELF, -0.15, 0.3, () => {
    const fold: Vec3[] = [],
      red = thin(silk(0xc93440)),
      white = thin(silk(0xf5efe9))
    for (let j = 0; j < 7; j++)
      for (let i = 0; i < 7; i++)
        fold.push([-0.08 + i * 0.027, 0.004 + 0.05 * Math.max(0, Math.sin(i * 0.9 + j * 0.35)) * Math.sin((j / 6) * Math.PI), 0.07 - j * 0.023])
    g.sheet(7, 7, fold, (i, j) => ((i + j) % 3 ? white : red))
  })
  // a tray with a beaker and the steel cup of a blender, a white canister and a black jug at the end
  g.at(a + 0.67, SHELF, -0.33, -0.06, () => {
    g.box(oak, -0.15, 0.001, -0.1, 0.17, 0.011, 0.11)
    g.lathe(
      glass,
      -0.07,
      0,
      [
        [0.036, 0.012],
        [0.038, 0.014],
        [0.046, 0.15],
        [0.043, 0.15],
        [0.035, 0.018],
        [0, 0.018],
      ],
      28
    )
    g.lathe(
      metal(0xcfc3b8),
      0.045,
      -0.01,
      [
        [0.034, 0.012],
        [0.046, 0.016],
        [0.044, 0.03],
        [0.038, 0.036],
        [0.05, 0.13],
        [0.052, 0.17],
        [0.049, 0.178],
        [0, 0.18],
      ],
      32
    )
    g.soft(black, 0.02, 0.178, -0.03, 0.066, 0.235, 0.01, 0.006)
    g.at(0.02, 0.2, -0.01, 0, () => g.box(black, -0.05, 0, -0.008, 0, 0.012, 0.008), 1, 0.5)
    g.globe(plain(0xe8742c), 0.125, 0.026, 0.05, 0.016)
  })
  g.at(b - 0.115, SHELF, -0.12, 0, () => {
    g.lathe(
      enamel(0xeef0f1),
      0,
      0,
      [
        [0.066, 0],
        [0.07, 0.006],
        [0.077, 0.165],
      ],
      36
    )
    g.lathe(
      black,
      0,
      0,
      [
        [0.08, 0.163],
        [0.081, 0.195],
        [0.075, 0.204],
        [0, 0.206],
      ],
      36
    )
    g.tube(enamel(0xd2231f), [0.012, 0.204, 0], [0.012, 0.236, 0], 0.021, 0.019, 22)
    g.pipe(
      black,
      [
        [-0.07, 0.19, 0],
        [-0.108, 0.186, 0],
        [-0.114, 0.15, 0],
        [-0.1, 0.06, 0],
        [-0.07, 0.04, 0],
      ],
      0.009,
      10
    )
  })
  g.at(b - 0.09, SHELF, -0.36, 0, () =>
    g.lathe(
      black,
      0,
      0,
      [
        [0.06, 0],
        [0.066, 0.01],
        [0.056, 0.17],
        [0.05, 0.215],
        [0.03, 0.225],
        [0, 0.228],
      ],
      30
    )
  )
}

/** A machine that grinds and brews: panel and spout in front on the left, the water tank along its right side. */
function coffee(g: Geo) {
  const dull = plain(0x1b1b1e),
    silver = metal(0xc9ccd0)
  g.soft(black, -0.12, 0.012, -0.2, 0.12, 0.3, 0.06, 0.012)
  g.soft(dull, -0.118, 0.285, -0.19, 0.118, 0.352, -0.01, 0.016)
  g.soft(black, -0.12, 0.185, 0.03, 0.055, 0.298, 0.142, 0.012)
  // panel with its buttons and dial
  g.box(silver, -0.112, 0.2, 0.142, 0.046, 0.283, 0.1455)
  for (let i = 0; i < 3; i++) for (const x of [-0.092, 0.026]) g.tube(black, [x, 0.217 + i * 0.024, 0.145], [x, 0.217 + i * 0.024, 0.149], 0.0075, 0.007, 14)
  g.tube(black, [-0.034, 0.24, 0.145], [-0.034, 0.24, 0.158], 0.023, 0.021, 26)
  g.box(silver, -0.0355, 0.245, 0.158, -0.0325, 0.26, 0.1586, F.PZ)
  // two outlets, steam pipe with its handle
  g.soft(black, -0.068, 0.13, 0.075, 0.002, 0.19, 0.125, 0.006)
  for (const x of [-0.05, -0.016]) g.tube(silver, [x, 0.112, 0.1], [x, 0.134, 0.1], 0.0065, 0.0085, 14)
  g.pipe(
    silver,
    [
      [-0.128, 0.2, 0.08],
      [-0.14, 0.175, 0.095],
      [-0.142, 0.09, 0.108],
    ],
    0.0055,
    10
  )
  g.tube(dull, [-0.1405, 0.14, 0.1], [-0.142, 0.08, 0.109], 0.009, 0.008, 14)
  g.soft(dull, -0.142, 0.198, 0.05, -0.118, 0.23, 0.105, 0.007)
  // tray: polished rim, slotted grid
  g.soft(black, -0.118, 0, 0.04, 0.062, 0.034, 0.182, 0.006)
  g.box(silver, -0.119, 0.004, 0.18, 0.063, 0.031, 0.1845)
  for (let i = 0; i < 11; i++) g.box(silver, -0.106 + i * 0.0145, 0.034, 0.055, -0.098 + i * 0.0145, 0.0365, 0.172)
  // tank
  g.box(enamel(0x3b3e44), 0.12, 0.05, -0.17, 0.124, 0.235, 0.03)
  g.box(glass, 0.062, 0.04, 0.06, 0.119, 0.27, 0.132)
  g.box(plain(0x5d646c), 0.066, 0.044, 0.062, 0.115, 0.15, 0.128)
  g.box(honey, 0.074, 0.283, 0.06, 0.106, 0.286, 0.0605, F.PZ)
}
