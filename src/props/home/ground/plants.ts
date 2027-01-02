import { ivy } from '../upstairs/parts'
import { CORE } from '../plan'
import { FRONT, HEIGHT, PIER, SIDE, windows } from './plan'
import {
  F, beech, birch, black, blade, carton, chair, chalk, chandelier, dab, enamel, face, frosted, half, heap, honeyPine, hung, jar, metal, papers, picture, pine, plain, pot, rack, ribs, rod, rng, shade, shrub, silk, sill, socket, stand, steel, stroke, thin, upturned, wood,
  type Flat, type Geo, type Vec3,
} from './parts'

// The right room on the street: plants on every chest and board, a table with its chairs put up, a bicycle on its head.

const WEST = PIER.x1,
  EAST = SIDE,
  REAR = CORE.z1
const leaves = [0x3f7a3c, 0x4f8c44, 0x2f6636, 0x64994c],
  dark = [0x23502f, 0x2c5e36, 0x1f4629, 0x386b3c]

export function plants(f: Flat) {
  window(f)
  table(f)
  cloth(f)
  bicycle(f)
  storage(f)
  chests(f)
  chandelier(f, 2.1, -2.55, -0.35, HEIGHT, [0xffffff, 0xffffff], true)
  face(f, 4.25, FRONT, Math.PI, g => socket(g, 0, 0.34))
}

function window(f: Flat) {
  const [a, low, b] = windows.plants,
    mid = (a + b) / 2,
    w = (b - a) / 2
  face(f, mid, FRONT, Math.PI, g => {
    sill(g, -w, w, low, 0.17)
    ribs(g, -0.95, 0.9, 0.14, 0.86)
    rod(g, -w - 0.25, w + 0.22, 2.56)
    // a string of prayer flags below the rod
    const r = rng(5),
      n = 19,
      at = (t: number): [number, number] => [-w - 0.2 + (2 * w + 0.36) * t, 2.525 - 0.05 * Math.sin(t * Math.PI) - 0.012 * Math.sin(t * 9)]
    for (let i = 0; i < n; i++) {
      const [u, y] = at(i / n),
        [U, Y] = at((i + 0.86) / n),
        h = 0.085 + 0.01 * r(),
        s = 0.012 * (r() - 0.5)
      const p = thin(silk([0x34508c, 0xf0ece0, 0xc9483c, 0x3f8a5a, 0xe2c23a][i % 5]))
      g.poly(p, [[u, y, 0.085], [u + s, y - h, 0.09 + s], [U + s, Y - h, 0.085 - s], [U, Y, 0.085]])
      for (let k = 0; k < 3; k++) g.box(shade(p, 0.7), u + 0.02, y - 0.03 - k * 0.018, 0.0895, U - 0.02, y - 0.024 - k * 0.018, 0.0905)
      g.tube(chalk, [u, y, 0.085], [...at((i + 1) / n), 0.085] as unknown as Vec3, 0.0014, 0.0014, 4, false)
    }
    for (const [u, r, h, c, tall, wide, size] of [
      [-0.9, 0.055, 0.1, 0x2b2c30, 0.2, 0.09, 0.05],
      [-0.72, 0.05, 0.09, 0x2b2c30, 0.24, 0.1, 0.045],
      [-0.55, 0.06, 0.09, 0xe9e4da, 0.17, 0.1, 0.04],
      [-0.36, 0.05, 0.1, 0xb8643a, 0.22, 0.08, 0.05],
      [0.62, 0.055, 0.09, 0x3a4a52, 0.2, 0.09, 0.045],
      [0.82, 0.05, 0.09, 0xb8643a, 0.18, 0.08, 0.045],
    ]) {
      pot(g, u, low, 0.06, r, h, enamel(c), c === 0xb8643a)
      shrub(g, u, low + h * 0.86, 0.06, tall, wide, 6, 9, [size, size * 0.45], dark, Math.round(500 + u * 90), 0.1)
    }
  })
}

function table(f: Flat) {
  const [x0, z0, x1, z1] = [1.2, -1.42, 2.75, -0.66],
    h = 0.74
  f.item(x0, z0, x1, z1, h, g => {
    g.soft(honeyPine, x0, h - 0.028, z0, x1, h, z1, 0.007)
    for (const x of [x0 + 0.04, x1 - 0.1]) for (const z of [z0 + 0.04, z1 - 0.1]) g.box(honeyPine, x, 0, z, x + 0.06, h - 0.028, z + 0.06)
    for (const z of [z0 + 0.05, z1 - 0.07]) g.box(honeyPine, x0 + 0.1, h - 0.12, z, x1 - 0.1, h - 0.028, z + 0.02)
    for (const x of [x0 + 0.05, x1 - 0.07]) g.box(honeyPine, x, h - 0.12, z0 + 0.1, x + 0.02, h - 0.028, z1 - 0.1)
  })
  f.trim(2, 1, -1, g => {
    upturned(g, 2.5, h, -1.0, 0.25)
    upturned(g, 1.98, h, -1.08, -0.12)
    // the large plant in its green pot
    const [x, z] = [1.47, -0.98]
    pot(g, x, h, z, 0.125, 0.21, enamel(0x8fae8c))
    for (let i = 0; i < 9; i++) g.tube(enamel(0x86a584), [x, h + 0.03 + i * 0.016, z], [x, h + 0.034 + i * 0.016, z], 0.1 + i * 0.0024, 0.1 + i * 0.0024, 26, false)
    shrub(g, x, h + 0.18, z, 0.62, 0.24, 11, 15, [0.105, 0.03], leaves, 91, 0.2)
    papers(g, 1.33, h, -1.24, 2, 4, 0.12)
    for (const [u, d, c, k] of [
      [1.27, -0.78, 0x2a3a5a, 0.05],
      [1.72, -0.75, 0xb8643a, 0.05],
      [2.2, -0.76, 0x2f3034, 0.045],
    ]) {
      pot(g, u, h, d, k, 0.09, enamel(c))
      shrub(g, u, h + 0.075, d, 0.2, 0.08, 5, 8, [0.07, 0.014], leaves, Math.round(u * 700), 0.25)
    }
  })
  // a chair pushed aside, on it a column of pale wood with small holes
  f.item(0.5, -1.85, 0.95, -1.4, 0.92, g =>
    g.at(0.73, 0, -1.62, 1.25, () => {
      chair(g)
      g.at(0.04, 0.452, 0.02, 0.2, () => {
        const p = wood(0xd9a878)
        g.soft(p, -0.055, 0, -0.045, 0.055, 0.62, 0.045, 0.004)
        for (let j = 0; j < 22; j++) for (let i = 0; i < 4; i++) g.tube(plain(0x6a4326), [-0.033 + i * 0.022, 0.05 + j * 0.025, 0.045], [-0.033 + i * 0.022, 0.05 + j * 0.025, 0.0456], 0.0044, 0.0044, 7)
        g.tube(black, [0, 0.62, 0], [0.02, 0.66, 0.02], 0.004, 0.003, 6)
      })
    })
  )
}

/** Jacket on a tripod, a printed cloth over a white board, planks and a hat: all along the wall of the other room. */
function cloth(f: Flat) {
  const [x, z] = [WEST + 0.6, -0.72]
  f.item(x - 0.3, z - 0.28, x + 0.3, z + 0.28, 1.45, g => {
    for (let i = 0; i < 3; i++) {
      const a = 0.4 + i * 2.094
      g.tube(black, [x + 0.03 * Math.cos(a), 0.95, z + 0.03 * Math.sin(a)], [x + 0.32 * Math.cos(a), 0.012, z + 0.32 * Math.sin(a)], 0.012, 0.01, 10)
      g.tube(steel, [x + 0.2 * Math.cos(a), 0.4, z + 0.2 * Math.sin(a)], [x + 0.32 * Math.cos(a), 0.014, z + 0.32 * Math.sin(a)], 0.0075, 0.0075, 8)
    }
    g.tube(black, [x, 0.9, z], [x, 1.42, z], 0.014, 0.014, 12)
    g.at(x, 1.46, z, 0.55, () => {
      const navy = silk(0x1c2436)
      g.at(0, 0, 0.02, 0, () => hung(g, navy, 0.62, 0.78, 0.3, 5, 0.045))
      g.at(0, 0, -0.02, Math.PI, () => hung(g, navy, 0.6, 0.7, 0.3, 5, 0.045))
      g.at(-0.28, -0.08, 0.02, 0.2, () => hung(g, navy, 0.16, 0.86, 0.1, 2, 0.04))
      g.at(0, -0.06, 0, 0, () => heap(g, 0x1c2436, 0.36, 0.1, 0.2, 3))
      // branches printed in gold over the back
      const gold = plain(0xb08a4a),
        r = rng(15)
      const twig = (u: number, y: number, a: number, l: number, w: number, n: number) => {
        const U = u + Math.cos(a) * l,
          Y = y + Math.sin(a) * l
        g.tube(gold, [u, y, 0.125], [U, Y, 0.125], w, w * 0.7, 5, false)
        if (n) for (const s of [-1, 1]) twig(U, Y, a + s * (0.3 + 0.35 * r()), l * (0.62 + 0.2 * r()), w * 0.68, n - 1)
      }
      for (const [u, a] of [
        [-0.1, 1.9],
        [0.03, 1.5],
        [0.14, 1.2],
      ])
        twig(u, -0.6, a, 0.15, 0.0065, 4)
    })
  }, 0, 'cloth')
  f.item(WEST + 0.01, -1.74, WEST + 0.24, -0.98, 1.95, g =>
    g.at(WEST + 0.15, 0, -1.36, half, () => {
      const w = 0.37
      g.at(0, 0, 0, 0, () => {
        g.box(plain(0xe9eaea), -w, 0, -0.03, w, 1.93, 0)
        g.box(chalk, -w - 0.004, 0, -0.032, -w + 0.012, 1.934, 0.003)
        g.box(chalk, w - 0.012, 0, -0.032, w + 0.004, 1.934, 0.003)
        g.box(chalk, -w, 0, -0.03, w, 0.012, 0.003)
        const c = 0.36,
          brown = plain(0x2a1c17)
        g.box(silk(0x2a1c17), -c, 0.42, 0.001, c, 1.945, 0.006)
        g.box(silk(0x2a1c17), -c, 1.935, -0.034, c, 1.945, 0.004)
        g.at(0, 1.34, 0.006, 0, () => mandala(g, c, brown))
      }, 1, 0, -0.062)
    })
  )
  // narrow boards beside it
  f.item(WEST + 0.01, -1.9, WEST + 0.2, -1.75, 1.25, g => {
    for (const [z, h, c] of [
      [-1.81, 1.22, 0xc99a5a],
      [-1.868, 0.98, 0xb98848],
    ])
      g.at(WEST + 0.11, 0, z, half, () => g.box(wood(c), -0.028, 0, -0.012, 0.028, h, 0.012), 1, 0, -0.07)
  })
  // straw hat on its nail
  face(f, WEST, -3.42, half, g =>
    g.at(0, 1.8, 0.008, 0, () =>
      g.at(0, 0, 0, 0, () => {
        const straw = plain(0xb98f58)
        g.lathe(thin(straw), 0, 0, [[0.155, 0.012], [0.12, 0.004], [0.088, 0.008], [0.083, 0.07], [0.07, 0.098], [0, 0.092]], 36)
        g.tube(plain(0x3a2a20), [0, 0.012, 0], [0, 0.036, 0], 0.0885, 0.0875, 36, false)
        for (let i = 0; i < 5; i++) g.pipe(shade(straw, 0.8), Array.from({ length: 33 }, (_, k): Vec3 => [(0.098 + i * 0.012) * Math.cos(k * 0.1964), 0.0075 + i * 0.0012, (0.098 + i * 0.012) * Math.sin(k * 0.1964)]), 0.0011, 4)
      }, 1, 0, half)
    )
  )
}

/** Rings of petals around a rosette, borders of small ornaments above and below. */
function mandala(g: Geo, c: number, ground: ReturnType<typeof plain>) {
  const gold = [0xa9773f, 0xc08d4e, 0x8a5a30, 0xd0a466].map(plain)
  let z = 0.0008
  const petal = (r0: number, r1: number, w: number, a: number, p: ReturnType<typeof plain>) => {
    const [s, k] = [Math.cos(a), Math.sin(a)],
      at = (r: number, d: number): Vec3 => [r * s - d * k, r * k + d * s, z]
    g.poly(p, [at(r0, 0), at(r0 + (r1 - r0) * 0.45, -w), at(r1, 0), at(r0 + (r1 - r0) * 0.45, w)])
  }
  let r = 0.022
  dab(g, gold[3], 0, 0, 0.018, 0.018, 0, z, 14)
  for (let k = 0; k < 11; k++) {
    const n = k < 2 ? 14 : 28,
      l = 0.016 + k * 0.0034,
      w = ((r + l * 0.45) * Math.PI) / n
    for (let i = 0; i < n; i++) {
      const a = ((i + (k % 2) / 2) * 2 * Math.PI) / n
      petal(r, r + l * 1.35, w * 0.86, a, gold[k % 3])
      z += 0.0004
      petal(r + l * 0.25, r + l * 1.05, w * 0.42, a, ground)
      z -= 0.0004
    }
    r += l
    z += 0.0001
  }
  // rows over the whole width where the rosette leaves room
  for (let y = -0.88; y < 0.6; y += 0.026)
    for (let u = -c + 0.02; u < c - 0.012; u += 0.026) {
      if (Math.hypot(u, y) < r + 0.012) continue
      const j = Math.round((y + 0.88) / 0.026),
        q = j % 4 === 0 ? 0.011 : 0.0066
      g.poly(gold[(j + (j % 4 ? 0 : 1)) % 4], [[u - q, y, 0.0008], [u, y - q * (j % 4 ? 1 : 0.5), 0.0008], [u + q, y, 0.0008], [u, y + q * (j % 4 ? 1 : 0.5), 0.0008]])
    }
}

/** Mountain bike standing on saddle and bar. */
function bicycle(f: Flat) {
  const R = 0.335
  f.item(0.31, -3.8, 2.05, -3.2, 1.06, g =>
    g.at(1.18, 0, -3.5, 0.1, () =>
      // drawn upright, then turned over
      g.at(0, 1.045, 0, 0, () => {
        const paintwork = enamel(0x5f7a6c),
          rubber = plain(0x1b1b1c),
          H: Vec3 = [-0.52, R, 0],
          W: Vec3 = [0.55, R, 0]
        for (const [x, y] of [H, W]) {
          const ring = (r: number, w: number, p: ReturnType<typeof plain>, n = 40) => g.pipe(p, Array.from({ length: n + 1 }, (_, i): Vec3 => [x + r * Math.cos((i * 6.2832) / n), y + r * Math.sin((i * 6.2832) / n), 0]), w, 9)
          ring(R - 0.024, 0.025, rubber)
          ring(R - 0.05, 0.011, enamel(0x26272a))
          for (let i = 0; i < 54; i++) {
            const a = (i * 6.2832) / 54
            g.at(x + (R + 0.0005) * Math.cos(a), y + (R + 0.0005) * Math.sin(a), 0, 0, () => g.box(rubber, -0.004, -0.006, -0.018 + 0.012 * (i % 2), 0.004, 0.006, 0.006 + 0.012 * (i % 2)), 1, a)
          }
          for (let i = 0; i < 28; i++) {
            const a = (i * 6.2832) / 28,
              b = a + (i % 4 < 2 ? 0.7 : -0.7)
            g.tube(steel, [x + 0.02 * Math.cos(b), y + 0.02 * Math.sin(b), i % 2 ? 0.026 : -0.026], [x + (R - 0.055) * Math.cos(a), y + (R - 0.055) * Math.sin(a), 0], 0.0011, 0.0011, 4, false)
          }
          g.tube(black, [x, y, -0.05], [x, y, 0.05], 0.018, 0.018, 14)
          g.tube(steel, [x, y, -0.036], [x, y, -0.034], 0.08, 0.08, 28)
        }
        const crank: Vec3 = [-0.09, 0.31, 0],
          seat: Vec3 = [-0.2, 0.74, 0],
          head: Vec3 = [0.36, 0.76, 0],
          low: Vec3 = [0.39, 0.64, 0]
        g.tube(paintwork, crank, seat, 0.017, 0.017, 14)
        g.tube(paintwork, [-0.17, 0.64, 0], head, 0.017, 0.018, 14)
        g.tube(paintwork, crank, low, 0.021, 0.022, 14)
        g.tube(paintwork, low, [0.345, 0.82, 0], 0.024, 0.024, 16)
        for (const s of [-1, 1]) {
          g.tube(paintwork, [-0.1, 0.31, s * 0.03], [H[0], H[1], s * 0.055], 0.011, 0.009, 10)
          g.tube(paintwork, [-0.18, 0.66, s * 0.02], [H[0], H[1], s * 0.055], 0.009, 0.008, 10)
          g.tube(black, [0.4, 0.6, s * 0.055], [0.49, 0.44, s * 0.055], 0.017, 0.017, 12)
          g.tube(shade(black, 1.5), [0.45, 0.5, s * 0.055], [W[0], W[1], s * 0.055], 0.021, 0.019, 12)
        }
        g.box(black, 0.375, 0.59, -0.07, 0.425, 0.63, 0.07)
        // seat post, saddle, stem and bar
        g.tube(black, seat, [-0.235, 0.93, 0], 0.0135, 0.0135, 12)
        g.at(-0.24, 0.96, 0, half, () => g.soft(black, -0.065, -0.022, -0.13, 0.065, 0.02, 0.13, 0.02))
        g.tube(black, [0.345, 0.82, 0], [0.34, 0.86, 0], 0.017, 0.017, 12)
        g.tube(black, [0.34, 0.85, 0], [0.42, 0.9, 0], 0.016, 0.016, 12)
        g.pipe(black, [[0.38, 0.95, -0.33], [0.41, 0.94, -0.2], [0.42, 0.9, -0.08], [0.42, 0.9, 0.08], [0.41, 0.94, 0.2], [0.38, 0.95, 0.33]], 0.0125, 12)
        for (const s of [-1, 1]) {
          g.tube(plain(0x141415), [0.385, 0.95, s * 0.22], [0.378, 0.951, s * 0.345], 0.0165, 0.0165, 12)
          g.tube(steel, [0.41, 0.93, s * 0.19], [0.46, 0.91, s * 0.28], 0.006, 0.005, 8)
          g.tube(black, [crank[0], crank[1], s * 0.05], [crank[0] + s * 0.17, crank[1] + s * 0.03, s * 0.075], 0.0105, 0.009, 10)
          g.box(black, crank[0] + s * 0.17 - 0.045, crank[1] + s * 0.03 - 0.009, s > 0 ? 0.08 : -0.17, crank[0] + s * 0.17 + 0.045, crank[1] + s * 0.03 + 0.009, s > 0 ? 0.17 : -0.08)
        }
        for (const [q, w] of [
          [0.085, 0.004],
          [0.06, 0.004],
        ])
          g.pipe(metal(0x8d9094), Array.from({ length: 25 }, (_, i): Vec3 => [crank[0] + q * Math.cos(i * 0.2618), crank[1] + q * Math.sin(i * 0.2618), 0.042]), w, 6)
        for (let k = 0; k < 5; k++) g.tube(metal(0x8d9094), [H[0], H[1], 0.03 + 0.004 * k], [H[0], H[1], 0.032 + 0.004 * k], 0.06 - 0.008 * k, 0.06 - 0.008 * k, 22)
        for (const s of [-1, 1]) g.tube(plain(0x3a3a3c), [crank[0], crank[1] + s * 0.085, 0.042], [H[0], H[1] + s * 0.05, 0.036], 0.004, 0.004, 6)
        // lamp and a bag at the bar
        g.tube(enamel(0xe2c52e), [0.46, 0.93, 0.05], [0.49, 0.93, 0.05], 0.018, 0.02, 14)
        g.soft(black, 0.46, 0.86, -0.07, 0.56, 1.0, 0.03, 0.02)
      }, 1, 0, Math.PI)
    )
  )
}

/** Wardrobe with boxes on it and the rack for clothes, along the wall of the television. */
function storage(f: Flat) {
  stand(f, WEST + 0.42, REAR, 0, [-0.4, 0.4], [0.005, 0.56], 1.76, g => {
    const p = wood(0xd9a064)
    g.box(shade(p, 0.9), -0.4, 0, 0.005, 0.4, 1.76, 0.535)
    for (const s of [0, 1]) g.soft(p, -0.398 + s * 0.4, 0.05, 0.535, -0.002 + s * 0.4, 1.755, 0.555, 0.003)
    for (const s of [-1, 1]) g.tube(metal(0xc3c6c8), [s * 0.03, 0.9, 0.578], [s * 0.03, 1.02, 0.578], 0.005, 0.005, 8)
    for (const s of [-1, 1]) for (const y of [0.9, 1.02]) g.tube(metal(0xc3c6c8), [s * 0.03, y, 0.555], [s * 0.03, y, 0.578], 0.004, 0.004, 8)
  })
  f.item(WEST + 0.03, REAR + 0.02, WEST + 0.8, REAR + 0.52, 2.44, g => {
    const y = 1.76,
      x = WEST + 0.02
    carton(g, x + 0.24, y, REAR + 0.02, x + 0.66, y + 0.34, REAR + 0.36)
    carton(g, x + 0.27, y + 0.341, REAR + 0.03, x + 0.63, y + 0.64, REAR + 0.33)
    g.box(chalk, x + 0.5, y + 0.12, REAR + 0.36, x + 0.62, y + 0.28, REAR + 0.3612)
    g.box(chalk, x + 0.3, y + 0.42, REAR + 0.33, x + 0.42, y + 0.5, REAR + 0.3312)
    g.at(x + 0.17, y, REAR + 0.3, 0.75, () => {
      g.soft(black, -0.2, 0.03, -0.015, 0.2, 0.34, 0.015, 0.004)
      g.box(enamel(0x0c0d11), -0.188, 0.042, 0.015, 0.188, 0.328, 0.0162)
      g.box(black, -0.1, 0, -0.07, 0.1, 0.03, 0.07)
    })
    g.at(x + 0.53, y, REAR + 0.44, 0.1, () => {
      g.soft(enamel(0x15161c), -0.2, 0, -0.07, 0.2, 0.2, 0.07, 0.03)
      g.box(plain(0xd8606a), 0.02, 0.09, 0.07, 0.13, 0.11, 0.0712)
      g.pipe(black, [[-0.1, 0.19, 0], [-0.08, 0.27, 0], [0.08, 0.27, 0], [0.1, 0.19, 0]], 0.009, 8)
    })
  }, 1.76)
  stand(f, WEST + 1.2, REAR, 0, [-0.36, 0.36], [0.005, 0.38], 1.5, g => {
    rack(g, -0.36, 0.36, 0.36, 1.48, [0.14, 0.5, 0.95, 1.44], wood(0xc77f48), 5)
    const at = (u: number, y: number, z: number, c: number, w: number, h: number, d: number, s: number, yaw = 0) => g.at(u, y, z, yaw, () => heap(g, c, w, h, d, s))
    at(-0.02, 0.96, 0.18, 0x2d3530, 0.62, 0.26, 0.38, 2)
    at(-0.16, 1.02, 0.24, 0x55604e, 0.36, 0.22, 0.26, 5, 0.4)
    at(0.08, 1.08, 0.18, 0x15161b, 0.36, 0.3, 0.3, 4, 0.3)
    at(-0.2, 1.12, 0.14, 0x34586e, 0.26, 0.12, 0.2, 7)
    g.at(-0.18, 1.08, 0.36, 0, () => hung(g, silk(0x6a7466), 0.24, 0.3, 0.2, 3, 0.02))
    g.at(-0.06, 1.0, 0.37, 0, () => hung(g, silk(0xcfcfc9), 0.13, 0.22, 0.12, 2, 0.015))
    at(-0.02, 0.512, 0.18, 0x26282a, 0.48, 0.16, 0.3, 6)
    at(0.06, 0.56, 0.2, 0x3a3f38, 0.3, 0.12, 0.2, 3, 0.7)
    at(-0.04, 0.152, 0.2, 0xb83a3e, 0.4, 0.13, 0.28, 8, 0.3)
    at(0.06, 0.2, 0.22, 0x7a7f8a, 0.22, 0.09, 0.16, 1)
    at(0.1, 1.452, 0.2, 0x6f7a84, 0.42, 0.09, 0.28, 9)
    // green board leaning against the wall
    g.at(-0.14, 1.452, 0.12, 0, () => g.soft(plain(0x86c4a4), -0.17, 0, -0.014, 0.17, 0.62, 0.014, 0.012), 1, 0, -0.12)
  })
}

/** Everything with frosted panes: the wardrobe, then chests of two heights full of pots. u runs from the rear wall to the street. */
function chests(f: Flat) {
  const z = -4.52
  stand(f, EAST, z, -half, [0, 1.56], [0, 0.56], 1.78, g => {
    frosted(g, 0, 0.78, 0.55, 1.78, 2, 1)
    frosted(g, 0.784, 1.56, 0.55, 1.78, 2, 1)
    // stickers, a red coat behind the first pane
    g.box(plain(0x1a1a1c), 0.02, 1.68, 0.5505, 0.06, 1.72, 0.5515)
    g.box(plain(0xc43a34), 0.02, 1.625, 0.5505, 0.06, 1.655, 0.5515)
    g.box(chalk, 0.09, 1.69, 0.5505, 0.17, 1.72, 0.5515)
  })
  f.trim(EAST - 0.3, 1.9, z + 0.8, g =>
    g.at(EAST, 1.78, z, -half, () => {
      // cardboard reaching over the edge, bound with violet tape
      const card = plain(0xb08254),
        tape = plain(0x3b2f58)
      g.at(0.78, 0.02, 0.36, 0, () => {
        g.box(card, -0.84, 0, -0.34, 0.74, 0.016, 0.34)
        g.box(tape, -0.845, -0.002, 0.325, 0.745, 0.018, 0.345)
        g.box(tape, 0.725, -0.002, -0.34, 0.746, 0.018, 0.325)
        g.box(tape, -0.846, -0.002, -0.34, -0.825, 0.018, 0.325)
        g.at(0.15, 0.0165, 0.2, 0.3, () => g.box(plain(0xc4502c), -0.12, 0, -0.008, 0.12, 0.0006, 0.008))
      }, 1, 0.012, 0.09)
      carton(g, 0.12, 0.05, 0.06, 0.78, 0.17, 0.42)
      pot(g, 1.36, 0.03, 0.26, 0.085, 0.13, enamel(0xe2d23a))
    })
  )
  f.trim(EAST - 0.3, 2.0, z + 1.4, g => {
    ivy(g, EAST - 0.27, 1.93, z + 1.36, 1.15)
    shrub(g, EAST - 0.27, 1.92, z + 1.36, 0.22, 0.2, 9, 9, [0.075, 0.04], [0x6fae44, 0x5a9a3c, 0x82bd52], 67, 0.35)
  })
  // poles in the corner
  f.item(EAST - 0.5, REAR + 0.01, EAST - 0.02, z - 0.01, 1.6, g => {
    for (let i = 0; i < 5; i++) {
      const x = EAST - 0.46 + i * 0.035
      g.tube(enamel(i % 2 ? 0xf0efec : 0xb3241f), [x, 0.005, REAR + 0.05], [x + 0.12, 1.32 + 0.07 * i, REAR + 0.035], 0.0105, 0.0105, 10)
    }
  })
  const low = 0.8,
    high = 0.98
  stand(f, EAST, -2.93, -half, [0, 0.76], [0, 0.48], low, g => frosted(g, 0, 0.76, 0.47, low, 2, 3, 5))
  stand(f, EAST, -2.15, -half, [0, 1.46], [0, 0.48], high, g => {
    frosted(g, 0, 0.728, 0.47, high, 1, 3)
    frosted(g, 0.732, 1.46, 0.47, high, 1, 3)
  })
  f.trim(EAST - 0.25, 1.1, -2.5, g =>
    g.at(EAST, 0, -2.93, -half, () => {
      const y = low
      const put = (u: number, z: number, y: number, r: number, h: number, c: number, tall: number, wide: number, size: [number, number], cs: number[], seed: number, stems = 7, n = 10, droop = 0) => {
        pot(g, u, y, z, r, h, enamel(c), c === 0xc06a3c)
        shrub(g, u, y + h * 0.86, z, tall, wide, stems, n, size, cs, seed, droop)
      }
      put(0.09, 0.16, y, 0.06, 0.11, 0x8a8a84, 0.4, 0.1, [0.11, 0.022], dark, 1, 5, 9, 0.2)
      put(0.14, 0.34, y, 0.055, 0.1, 0xb9b4a8, 0.22, 0.08, [0.055, 0.02], leaves, 2)
      put(0.32, 0.24, y, 0.07, 0.12, 0xb9a58c, 0.36, 0.11, [0.06, 0.02], leaves, 3, 8, 11)
      put(0.5, 0.18, y, 0.075, 0.13, 0xc06a3c, 0.28, 0.1, [0.05, 0.022], dark, 4)
      put(0.44, 0.38, y, 0.045, 0.08, 0xe9e4da, 0.12, 0.06, [0.04, 0.02], leaves, 5, 5, 7)
      jar(g, 0.24, y, 0.4, 0.03, 0.09, 0.4, 0x9a8a5a, metal(0xb9bcc0))
      jar(g, 0.62, y, 0.36, 0.036, 0.1, 0.6, 0xc9a45a, enamel(0xc43a34))
      g.at(0.68, y, 0.16, 0.2, () => carton(g, -0.05, 0, -0.06, 0.05, 0.09, 0.06))
      // a slab of bark stands among the pots on the higher ones
      const t = high
      put(0.9, 0.17, t, 0.075, 0.12, 0xc9bda8, 0.12, 0.08, [0.05, 0.02], dark, 6, 5, 7)
      g.at(0.9, t + 0.1, 0.17, 0.3, () => {
        const P: Vec3[] = []
        for (let i = 0; i < 12; i++) {
          const a = (i * 6.283) / 12
          P.push([0.075 * Math.cos(a) * (1 + 0.12 * Math.sin(i * 2.3)), 0.18 + 0.19 * Math.sin(a), 0.012])
        }
        const cork = wood(0x9a6a42)
        g.poly(cork, P)
        g.poly(cork, P.map(([a, b]): Vec3 => [a, b, -0.012]).reverse())
        for (let i = 0; i < 12; i++) {
          const [a, b] = [P[i], P[(i + 1) % 12]]
          g.poly(cork, [[a[0], a[1], 0.012], [a[0], a[1], -0.012], [b[0], b[1], -0.012], [b[0], b[1], 0.012]])
        }
      })
      put(1.06, 0.3, t, 0.07, 0.11, 0xb6b2a6, 0.22, 0.15, [0.17, 0.012], leaves, 7, 9, 8, 0.3)
      put(1.2, 0.16, t, 0.08, 0.14, 0xe9e6dd, 0.34, 0.14, [0.19, 0.014], leaves, 8, 10, 8, 0.25)
      put(1.4, 0.32, t, 0.08, 0.12, 0x7a5a3c, 0.2, 0.15, [0.1, 0.06], [0x7fc24a, 0x92cf56, 0x6ab03c], 9, 9, 9, 0.3)
      put(1.52, 0.15, t, 0.075, 0.13, 0x54585c, 0.24, 0.12, [0.09, 0.022], dark, 10, 8, 9, 0.2)
      put(1.92, 0.36, t, 0.06, 0.1, 0xc06a3c, 0.18, 0.1, [0.06, 0.03], leaves, 11, 6, 8, 0.2)
      // long arching stems with leaves in pairs
      pot(g, 1.78, t, 0.18, 0.1, 0.17, enamel(0x2b2c30))
      const r = rng(23)
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4,
          l = 0.5 + 0.2 * r(),
          out = 0.16 + 0.2 * r()
        const at = (s: number): Vec3 => [1.78 + Math.cos(a) * out * s ** 1.4, t + 0.14 + l * (s - 0.22 * s * s), 0.18 + Math.max(-0.14, Math.sin(a) * out * s ** 1.4)]
        g.pipe(plain(0x3f6a34), Array.from({ length: 7 }, (_, k) => at(k / 6)), 0.0062, 7)
        for (let k = 2; k < 11; k++) {
          const b = at(k / 10.5)
          for (const s of [-1, 1]) {
            const q = a + s * 1.2
            blade(g, plain(dark[k % 4]), b, [b[0] + Math.cos(q) * 0.034, b[1] + 0.03, b[2] + Math.sin(q) * 0.034], [b[0] + Math.cos(q) * 0.066, b[1] + 0.03, b[2] + Math.sin(q) * 0.066], 0.026, 4)
          }
        }
      }
    })
  )
}
