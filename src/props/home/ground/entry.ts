import { HOUSE } from '../plan'
import { CLOSET, ENTRANCE, HEIGHT, LIGHT, REAR, SIDE, TELLY, windows } from './plan'
import {
  MAT, beech, black, bottle, brown, cable, chalk, coat, diamonds, enamel, face, glow, half, heap, hung, ivory, metal, paint, pine, plain, planks, plate, ribs, shade, shell, sill, silk, stand, steel, stoneware, tap, thin, tiled, tub, carton, white, wood,
  type Flat, type Geo, type Vec3,
} from './parts'

// Behind the brown door: coats, boxes and things on their way to the cellar. The lavatory lies beyond the rear wall.

const WEST = TELLY + 0.06,
  STREET = LIGHT,
  BACK = CLOSET + 0.05
const plaid = (i: number, j: number) => {
  const [a, b] = [i % 6, j % 4]
  return thin(silk(b === 0 ? (a < 3 ? 0x2f8f8c : 0x27343f) : a < 2 ? 0x3aa5a0 : a === 3 ? 0xc9736f : b === 2 ? 0x4868a8 : 0xece7dc))
}

/** Leaf of the entrance: a dark board with three raised fields, hinge at the origin, reaching along +u. */
function entrance(g: Geo, w: number, h: number) {
  const p = brown,
    dark = shade(p, 0.72)
  g.box(p, 0, 0.012, -0.024, w, h, 0.024)
  for (const s of [-1, 1])
    for (const [y0, y1] of [
      [0.12, 0.8],
      [0.92, 1.2],
      [1.32, h - 0.13],
    ]) {
      const z = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]),
        [c, d] = z(0.024, 0.036),
        [e, k] = z(0.024, 0.031)
      for (const [a, b, l, m] of [
        [0.11, y0, w - 0.11, y0 + 0.025],
        [0.11, y1 - 0.025, w - 0.11, y1],
        [0.11, y0 + 0.025, 0.135, y1 - 0.025],
        [w - 0.135, y0 + 0.025, w - 0.11, y1 - 0.025],
      ])
        g.box(p, a, b, c, l, m, d)
      g.box(dark, 0.135, y0 + 0.025, s > 0 ? 0.024 : -0.0255, w - 0.135, y1 - 0.025, s > 0 ? 0.0255 : -0.024)
      g.soft(p, 0.17, y0 + 0.06, e, w - 0.17, y1 - 0.06, k, 0.005)
    }
  g.box(steel, w, 0.9, -0.012, w + 0.003, 1.2, 0.012)
  for (const s of [-1, 1]) {
    g.box(steel, w - 0.085, 0.92, Math.min(s * 0.024, s * 0.032), w - 0.035, 1.17, Math.max(s * 0.024, s * 0.032))
    g.tube(steel, [w - 0.06, 1.1, s * 0.032], [w - 0.06, 1.1, s * 0.075], 0.01, 0.01, 14)
    g.tube(steel, [w - 0.06, 1.1, s * 0.072], [w - 0.18, 1.1, s * 0.072], 0.0105, 0.009, 14)
    g.tube(black, [w - 0.06, 0.97, s * 0.032], [w - 0.06, 0.97, s * 0.0335], 0.009, 0.009, 12)
  }
  for (const y of [0.22, 1.02, h - 0.28]) g.tube(steel, [-0.008, y, 0.024], [-0.008, y + 0.11, 0.024], 0.01, 0.01, 10)
}

export function vestibule(f: Flat) {
  const [far, near, high] = ENTRANCE
  f.item(4.08, far - 0.03, SIDE + 0.02, far + 0.04, high - 0.07, g => g.at(SIDE + 0.01, 0, far + 0.075, Math.PI + 0.06, () => entrance(g, near - far - 0.13, high - 0.07)))
  f.trim(SIDE, 0, (far + near) / 2, g => {
    g.box(brown, SIDE, -0.004, far, HOUSE.side, 0.012, near)
  })
  // matchboard as high as a chest beside the door, the meter behind its little window
  face(f, (WEST + SIDE) / 2, STREET, Math.PI, g => {
    const w = (SIDE - WEST) / 2 - 0.001,
      n = 15
    for (let i = 0; i < n; i++) {
      const a = -w + (2 * w * i) / n
      g.rnd = (i * 83) & 255
      g.box(shade(pine, 0.86 + 0.2 * ((i * 0.37) % 1)), a + 0.002, 0, 0.004, a + (2 * w) / n - 0.002, 1.28, 0.02)
      g.box(shade(pine, 0.5), a - 0.002, 0, 0.002, a + 0.002, 1.28, 0.012)
    }
    g.rnd = 128
    g.box(pine, -w, 1.28, 0.002, w, 1.31, 0.034)
    g.box(shade(pine, 0.9), -w, 0, 0.02, w, 0.06, 0.03)
    g.soft(enamel(0xf0f1ef), -0.32, 1.12, 0.02, 0.08, 1.86, 0.055, 0.006)
    g.box(shade(chalk, 0.75), -0.305, 1.135, 0.055, 0.065, 1.845, 0.0556)
    g.box(enamel(0xf0f1ef), -0.3, 1.14, 0.0555, 0.06, 1.84, 0.059)
    g.soft(black, -0.16, 1.55, 0.058, -0.08, 1.75, 0.063, 0.0045)
    g.box(plain(0xc62f28), -0.27, 1.8, 0.059, -0.02, 1.825, 0.0596)
    g.box(plain(0xf0c928), -0.14, 1.36, 0.059, -0.09, 1.41, 0.0596)
    g.box(plain(0xd23b30), -0.14, 1.3, 0.059, -0.09, 1.35, 0.0596)
    g.tube(steel, [0.035, 1.5, 0.058], [0.035, 1.5, 0.068], 0.011, 0.011, 14)
    plate(g, 0.24, 1.5, chalk)
    g.soft(plain(0xe4d49a), 0.3, 2.02, 0, 0.34, 2.12, 0.02, 0.004)
    cable(g, [[0.32, 2.12, 0.006], [0.32, HEIGHT, 0.006]], 0.0035, chalk)
  })
  // beside the way into the room: a plaid shirt, a tall looking glass, shoes and the slim cabinet for them
  face(f, WEST, -6.42, half, g => {
    g.tube(steel, [0, 1.95, 0], [0, 1.96, 0.06], 0.006, 0.006, 8)
    g.at(0, 1.96, 0.03, 0, () => {
      hung(g, plaid as never, 0.27, 1.32, 0.09, 4, 0.03)
      g.at(-0.03, -0.1, 0.045, 0.2, () => hung(g, plaid as never, 0.16, 0.98, 0.06, 2, 0.026))
    })
  })
  face(f, WEST, -6.84, half, g => {
    for (const s of [-1, 1]) g.box(beech, s * 0.2 - 0.035, 0.72, 0, s * 0.2 + 0.035, 2.02, 0.022)
    for (const y of [0.72, 1.95]) g.box(beech, -0.165, y, 0, 0.165, y + 0.07, 0.022)
    g.box(metal(0xf2f6f6), -0.165, 0.79, 0.004, 0.165, 1.95, 0.012)
  })
  f.item(WEST, -7.04, WEST + 0.3, -6.52, 0.1, g => {
    for (const [z, t, c] of [
      [-6.64, 0.1, 0x1c1b1e],
      [-6.75, -0.05, 0x1c1b1e],
      [-6.88, 0.05, 0x4a3a30],
      [-6.98, -0.02, 0x4a3a30],
    ])
      g.at(WEST + 0.16, 0, z, t, () => {
        g.soft(enamel(0x141416), -0.13, 0.001, -0.042, 0.13, 0.022, 0.042, 0.02)
        shell(g, plain(c), 0, 0, [[0.127, 0.02, 0.039], [0.122, 0.05, 0.036], [0.075, 0.085, 0.032], [0.06, 0.09, 0.028], [0.055, 0.05, 0.024]], 0.7, 20)
      })
  })
  stand(f, WEST, -7.39, half, [-0.29, 0.29], [0, 0.26], 1.0, g => {
    g.box(shade(beech, 0.86), -0.285, 0.03, 0, 0.285, 1.0, 0.24)
    g.box(beech, -0.29, 1.0, 0, 0.29, 1.022, 0.26)
    for (let i = 0; i < 3; i++) {
      g.rnd = 60 + i * 60
      g.box(beech, -0.282, 0.05 + i * 0.316, 0.238, 0.282, 0.358 + i * 0.316, 0.256)
      g.box(shade(beech, 0.3), -0.06, 0.344 + i * 0.316, 0.2562, 0.06, 0.354 + i * 0.316, 0.2568)
    }
    g.box(chalk, -0.1, 1.022, 0.07, 0.12, 1.03, 0.2)
    g.soft(enamel(0xd9642c), -0.06, 1.03, 0.09, 0.08, 1.085, 0.18, 0.006)
  })
  // coats under the shelf, the wardrobe with a glass in its door
  const rear = (x: number, make: (g: Geo) => void, h = 1.4) => face(f, x, BACK, 0, make, h)
  rear(4.02, g => {
    g.tube(steel, [-0.17, 1.85, 0.12], [0.16, 1.85, 0.12], 0.009, 0.009, 10)
    for (const u of [-0.17, 0.16]) g.tube(steel, [u, 1.85, 0], [u, 1.85, 0.12], 0.007, 0.007, 8)
  })
  ;[
    [3.93, 0x6f8294, 0.95, 0.14, 0.02],
    [4.02, 0x33343a, 1.2, 0.15, 0.09],
    [4.1, 0x8f8f8c, 1.16, 0.15, 0.17],
  ].forEach(([x, c, h, w, out], i) =>
    f.item(x - 0.1, BACK + 0.02 + out, x + 0.09, BACK + 0.2 + out, 1.84, g => g.at(x, 1.83, BACK + out, [0.9, 0.35, 0.6][i], () => coat(g, c, h, w * 0.86, i === 2 ? { hood: 0xb9b8b2 } : {})), 0.62, 'cloth')
  )
  f.item(4.2, BACK, 4.7, BACK + 0.4, 1.93, g =>
    g.at(4.45, 0, BACK, 0, () => {
      g.box(shade(beech, 0.88), -0.25, 0, 0, 0.25, 1.93, 0.38)
      for (const s of [0, 1]) {
        g.rnd = 80 + s * 90
        g.box(beech, -0.249 + s * 0.25, 0.05, 0.38, -0.001 + s * 0.25, 1.925, 0.398)
        g.tube(steel, [s ? 0.03 : -0.03, 0.98, 0.425], [s ? 0.03 : -0.03, 1.12, 0.425], 0.006, 0.006, 10)
        for (const y of [0.98, 1.12]) g.tube(steel, [s ? 0.03 : -0.03, y, 0.398], [s ? 0.03 : -0.03, y, 0.425], 0.005, 0.005, 8)
      }
      for (let i = 0; i < 4; i++) g.box(metal(0xf2f6f6), -0.215, 0.48 + i * 0.3, 0.398, -0.06, 0.777 + i * 0.3, 0.4015)
    })
  )
  f.item(3.72, BACK, SIDE - 0.01, BACK + 0.42, 2.34, g => {
    const y = 2.0,
      z = BACK
    g.box(beech, 3.72, y - 0.024, z, SIDE - 0.01, y, z + 0.4)
    const green = plain(0x2e5f4a)
    g.soft(green, 3.76, y, z + 0.03, 4.16, y + 0.27, z + 0.36, 0.008)
    for (let i = 0; i < 4; i++) g.box(shade(green, 0.86), 3.762, y + 0.05 + i * 0.05, z + 0.36, 4.158, y + 0.058 + i * 0.05, z + 0.3635)
    g.box(chalk, 3.8, y + 0.1, z + 0.362, 3.9, y + 0.2, z + 0.3645)
    g.soft(plain(0xc99b62), 3.99, y + 0.12, z + 0.36, 4.08, y + 0.15, z + 0.366, 0.008)
    tub(g, enamel(0xb9d23c), 4.17, y, z + 0.16, 4.4, y + 0.06, z + 0.4, 0.008)
    g.box(plain(0x24242a), 4.19, y + 0.062, z + 0.03, 4.31, y + 0.26, z + 0.24)
    g.box(plain(0xe7d23a), 4.21, y + 0.09, z + 0.24, 4.25, y + 0.12, z + 0.2412)
    carton(g, 4.33, y + 0.0, z + 0.02, 4.55, y + 0.26, z + 0.25)
    g.box(chalk, 4.36, y + 0.12, z + 0.25, 4.45, y + 0.19, z + 0.2512)
    tub(g, enamel(0x3a2a24), 4.42, y, z + 0.27, 4.72, y + 0.05, z + 0.41, 0.008)
    carton(g, 4.6, y + 0.0, z + 0.03, 4.91, y + 0.24, z + 0.26, true)
    g.box(plain(0x22352e), 4.66, y + 0.17, z + 0.26, 4.86, y + 0.195, z + 0.2612)
    g.box(plain(0xf08a94), 4.65, y + 0.08, z + 0.26, 4.72, y + 0.12, z + 0.2612)
    g.box(chalk, 4.74, y + 0.05, z + 0.26, 4.8, y + 0.09, z + 0.2612)
  }, 1.96)
  f.item(4.73, BACK + 0.01, 4.93, BACK + 0.24, 1.8, g => g.at(4.82, 1.8, BACK, 0.1, () => coat(g, 0x27324a, 1.05, 0.13, { quilt: true })), 0.72, 'cloth')
  // brooms and a spade in the corner, tied together
  f.item(4.78, BACK + 0.25, 4.94, BACK + 0.36, 1.62, g => {
    for (const [x, z, X, Z, h, c] of [
      [4.84, 0.3, 4.92, 0.27, 1.6, 0xc99a5e],
      [4.88, 0.33, 4.93, 0.3, 1.52, 0xb98648],
      [4.82, 0.34, 4.9, 0.32, 1.46, 0xd6ac70],
    ])
      g.tube(wood(c), [x, 0.03, BACK + z], [X, h, BACK + Z], 0.011, 0.011, 10)
    for (const y of [1.12, 1.14, 1.16]) g.tube(plain(0x6d6558), [4.872, y, BACK + 0.27], [4.93, y + 0.005, BACK + 0.335], 0.007, 0.007, 8)
    g.pipe(enamel(0xf08a1c), [[4.86, 0.92, BACK + 0.37], [4.85, 1.0, BACK + 0.4], [4.86, 1.07, BACK + 0.4], [4.89, 1.08, BACK + 0.39], [4.9, 1.0, BACK + 0.37], [4.86, 0.92, BACK + 0.37]], 0.012, 10)
    g.tube(black, [4.84, 0.02, BACK + 0.36], [4.88, 0.92, BACK + 0.37], 0.012, 0.012, 10)
  })
  // the small window in its deep reveal; scarves on the board, a heater below, wire and frames leaning against it
  const [a, low, e, head] = windows.coats,
    mid = (a + e) / 2
  face(f, SIDE, mid, -half, g => {
    const w = (e - a) / 2
    sill(g, -w, w, low + 0.012, 0.1, wood(0xb0603a))
    g.box(brown, -w, low + 0.02, -0.256, -w + 0.02, head, -0.25)
    g.at(-0.02, low + 0.012, 0.02, 0, () => {
      heap(g, 0x9a5432, 0.3, 0.13, 0.15, 5)
      g.at(0.03, 0.06, 0.01, 0.5, () => heap(g, 0x3c4636, 0.2, 0.09, 0.12, 2))
      g.at(-0.09, 0.0, 0.07, 0, () => hung(g, ((i: number, j: number) => thin(silk((i + j) % 2 ? 0x1e2022 : 0xe9e6df))) as never, 0.1, 0.14, 0.09, 2, 0.008))
    })
    // a black opening where the flue once was
    g.box(plain(0x231f1e), -w - 0.28, low + 0.32, 0.001, -w - 0.12, low + 0.54, 0.003)
    g.box(chalk, -w - 0.12, low + 0.31, 0.001, -w - 0.112, low + 0.55, 0.006)
  })
  stand(f, SIDE, -6.86, -half, [-0.42, 0.38], [0, 0.1], 0.86, g => {
    ribs(g, -0.38, 0.34, 0.16, 0.86)
    g.at(0.08, 0.865, 0.06, 0.2, () => heap(g, 0x6f4636, 0.34, 0.1, 0.17, 3))
    g.at(0.1, 0.88, 0.11, 0.1, () => hung(g, silk(0x6f4636), 0.2, 0.24, 0.17, 2, 0.012))
  })
  stand(f, SIDE, -6.86, -half, [-0.45, 0.4], [0.12, 0.36], 0.86, g => {
    const iron = metal(0x8f9290)
    g.at(0, 0.01, 0.2, 0, () => {
      g.pipe(iron, [[-0.4, 0, 0], [-0.4, 0.8, 0], [0.38, 0.8, 0], [0.38, 0, 0], [-0.4, 0, 0]], 0.007, 6)
      g.tube(iron, [0, 0, 0], [0, 0.8, 0], 0.005, 0.005, 6)
      for (let i = 0; i < 26; i++) {
        const u = -0.4 + i * 0.045
        for (const s of [0, 1]) {
          const p: Vec3 = [u, 0, 0],
            q: Vec3 = [u + 0.4, 0.8, 0]
          const t0 = Math.max(0, (-0.4 - p[0]) / 0.4),
            t1 = Math.min(1, (0.38 - p[0]) / 0.4)
          if (t1 <= t0) continue
          const at = (t: number): Vec3 => [(s ? -1 : 1) * (p[0] + (q[0] - p[0]) * t) - (s ? 0.02 : 0), 0.8 * t, s * 0.002]
          g.tube(iron, at(t0), at(t1), 0.0011, 0.0011, 4, false)
        }
      }
    }, 1, 0, -0.1)
    for (const [z, h, u, w] of [
      [0.27, 0.62, 0.02, 0.36],
      [0.33, 0.4, -0.06, 0.32],
    ])
      g.at(u, 0.004, z, 0, () => {
        const p = wood(0xb98a50)
        for (const s of [-1, 1]) g.box(p, s * w - 0.024, 0, -0.02, s * w + 0.024, h, 0.02)
        for (const y of [0, h - 0.048]) g.box(p, -w + 0.024, y, -0.019, w - 0.024, y + 0.048, 0.019)
      }, 1, 0, -0.12)
  })
  f.item(4.72, -6.42, 4.92, -6.23, 1.02, g => {
    g.tube(enamel(0x1b1b1d), [4.82, 0.004, -6.325], [4.84, 1.02, -6.325], 0.085, 0.085, 22)
    g.tube(plain(0x0c0c0d), [4.84, 1.018, -6.325], [4.84, 1.021, -6.325], 0.06, 0.06, 18)
  })
  // under the ceiling: a coil of cable, its loose end, the glass lamp
  f.trim(SIDE, 2.5, -6.6, g => {
    const grey = plain(0xb5b7b6)
    for (let k = 0; k < 7; k++) g.pipe(grey, Array.from({ length: 25 }, (_, i): Vec3 => [SIDE - 0.014 - 0.004 * k, 2.47 + (0.085 + 0.004 * Math.sin(k * 2)) * Math.cos(i * 0.2618), -6.62 + (0.07 + 0.004 * Math.cos(k * 3)) * Math.sin(i * 0.2618)]), 0.003, 5)
    for (const y of [2.38, 2.56]) g.tube(black, [SIDE - 0.006, y, -6.62], [SIDE - 0.05, y, -6.62], 0.006, 0.006, 6)
    for (const k of [0, 1]) cable(g, [[SIDE - 0.02, 2.55, -6.62], [SIDE - 0.012, 2.52 - k * 0.02, -6.4], [SIDE - 0.012, 2.5 - k * 0.02, -6.1], [SIDE - 0.02, 2.57, -5.9]], 0.0028, grey)
    g.soft(wood(0xa87b48), SIDE - 0.03, 2.55, -5.92, SIDE - 0.01, 2.575, -5.8, 0.004)
  })
  f.trim(4.2, 2.7, -5.75, g => {
    g.lathe(paint(MAT.GLOW, 0xeef4ff), 4.2, -5.75, [[0.001, HEIGHT - 0.095], [0.07, HEIGHT - 0.088], [0.115, HEIGHT - 0.06], [0.125, HEIGHT - 0.02]], 28)
    g.tube(steel, [4.2, HEIGHT - 0.022, -5.75], [4.2, HEIGHT, -5.75], 0.142, 0.142, 28)
  })
  f.trim(4.2, 2.7, -6.75, g => {
    g.tube(chalk, [WEST, HEIGHT - 0.035, -6.72], [SIDE, HEIGHT - 0.035, -6.72], 0.026, 0.026, 14, false)
    cable(g, [[4.2, HEIGHT - 0.006, -5.88], [4.26, HEIGHT - 0.006, -6.3], [4.3, HEIGHT - 0.012, -6.7]], 0.003, chalk)
  })
  // outside: a waste bin, the chair of dark mesh and garden shoes stand with the steps
  planks(f, [WEST - 0.06, BACK, SIDE, STREET], 0.155, 0.62, TIMBER, 0.0024, JOINT, 31, 0.17, -0.005, 0.3)
}
/** Tiles that look like greyed boards, throughout the rear half of the floor. */
/** long tiles that look like worn timber */
export const TIMBER = stoneware(0x9b8d7e),
  JOINT = plain(0x5c534b)

export function lavatory(f: Flat) {
  const beige = stoneware(0xe0c3a4),
    joint = plain(0xcbb59b),
    north = CLOSET - 0.05
  // tiled as high as the shelf over the cistern
  f.item(4.77, REAR + 0.01, SIDE, north - 0.01, 1.16, g => {
    face0(g, 4.77, (REAR + north) / 2, -half, () => tiled(g, -0.41, 0.41, 0.0, 1.15, 0.205, 0.29, beige, joint))
    g.box(chalk, 4.775, 0, REAR + 0.011, SIDE - 0.002, 1.148, north - 0.011)
    g.box(shade(beige, 1.03), 4.76, 1.148, REAR + 0.009, SIDE - 0.001, 1.166, north - 0.009)
    // flush plate, bottles on the shelf
    g.soft(metal(0xc9cbc9), 4.748, 0.94, -8.37, 4.762, 1.08, -8.15, 0.005)
    for (const [z, w] of [
      [-8.29, 0.045],
      [-8.2, 0.032],
    ])
      g.tube(steel, [4.75, 1.01, z], [4.744, 1.01, z], w, w, 22)
    const y = 1.166
    bottle(g, 4.86, y, -8.3, 0x3fa6b8, 1.15)
    bottle(g, 4.87, y, -8.14, 0x24252a, 1.05)
    bottle(g, 4.84, y, -8.05, 0x3a2f2c, 0.95)
    for (const z of [-8.52, -8.45, -8.39]) g.tube(enamel(0xe2ddd2), [4.85, y, z], [4.85, y + 0.05, z], 0.022, 0.02, 14)
  })
  face(f, 4.16, REAR, 0, g => {
    tiled(g, -0.61, 0.6, 0, 1.15, 0.2, 0.29, beige, joint)
    g.soft(ivory, 0.32, 2.2, 0, 0.42, 2.42, 0.045, 0.006)
    g.box(shade(chalk, 0.6), 0.335, 2.23, 0.045, 0.405, 2.27, 0.0456)
  }, 0.8)
  face(f, 4.16, north, Math.PI, g => tiled(g, -0.6, 0.61, 0, 1.15, 0.2, 0.29, beige, joint), 0.8)
  // pan with its lid up
  f.item(4.24, -8.45, 4.76, -8.07, 0.8, g => {
    const china = enamel(0xf4f3ef)
    g.at(4.76, 0, -8.26, -half, () => {
      const rings: [number, number, number][] = [
        [0.075, 0.09, 0.1],
        [0.1, 0.13, 0.17],
        [0.13, 0.24, 0.21],
        [0.172, 0.36, 0.245],
        [0.18, 0.4, 0.25],
        [0.176, 0.408, 0.246],
        [0.135, 0.404, 0.19],
        [0.12, 0.34, 0.165],
        [0.06, 0.24, 0.09],
        [0.001, 0.22, 0.001],
      ]
      shell(g, china, 0, 0.25, rings, 0.86, 48)
      g.box(china, -0.09, 0.14, 0, 0.09, 0.39, 0.12)
      // seat and lid
      const ring = (r0: number, r1: number, y: number) => {
        const P: Vec3[] = []
        for (const k of [r1, r0]) for (let i = 0; i <= 40; i++) P.push([Math.sin((i * 6.283) / 40) * k * 0.172, y, 0.25 - Math.cos((i * 6.283) / 40) * k * 0.235])
        g.sheet(41, 2, P, () => thin(china))
      }
      ring(0.62, 1.04, 0.42)
      g.at(0, 0.43, 0.03, 0, () => {
        shell(g, china, 0, 0, [[0.001, 0, 0.001], [0.172, 0.0, 0.012]], 1, 8)
        const P: Vec3[] = [[0, 0.2, 0.02]]
        for (let i = 0; i <= 40; i++) P.push([0.176 * Math.cos(i * 0.157), 0.2 + 0.2 * Math.sin(i * 0.157), 0.012])
        for (let i = 1; i <= 40; i++) g.poly(thin(china), [P[0], P[i], P[i + 1]])
        g.pipe(china, P.slice(1), 0.009, 8)
      }, 1, 0, -0.12)
      for (const s of [-1, 1]) g.tube(steel, [s * 0.07, 0.41, 0.045], [s * 0.07, 0.44, 0.045], 0.012, 0.012, 12)
    })
  })
  f.item(4.5, -8.62, 4.68, -8.46, 0.3, g => {
    g.tube(steel, [4.59, 0.012, -8.54], [4.59, 0.25, -8.54], 0.074, 0.074, 28)
    g.lathe(steel, 4.59, -8.54, [[0.077, 0.25], [0.077, 0.262], [0.05, 0.282], [0, 0.288]], 28)
    g.tube(black, [4.59, 0, -8.54], [4.59, 0.014, -8.54], 0.077, 0.077, 24)
    g.box(black, 4.57, 0.008, -8.46, 4.61, 0.02, -8.43)
  })
  // little basin, its trap and the cloth in front of the pipes; a white step
  f.item(3.72, REAR + 0.01, 4.1, REAR + 0.29, 0.86, g =>
    g.at(3.91, 0, REAR + 0.008, 0, () => {
      const china = enamel(0xf4f3ef)
      shell(g, china, 0, 0.145, [[0.06, 0.7, 0.05], [0.12, 0.74, 0.1], [0.178, 0.81, 0.137], [0.182, 0.835, 0.14], [0.176, 0.838, 0.134], [0.15, 0.825, 0.11], [0.1, 0.77, 0.07], [0.001, 0.755, 0.001]], 0.76, 44)
      g.at(-0.02, 0.832, 0.035, 0, () => tap(g, 0.12, 0.09, 0.011))
      g.tube(chalk, [0, 0.36, 0.1], [0, 0.72, 0.12], 0.018, 0.018, 14)
      g.lathe(chalk, 0, 0.12, [[0.02, 0.46], [0.034, 0.47], [0.034, 0.56], [0.02, 0.57]], 18)
      g.pipe(chalk, [[0, 0.5, 0.12], [0, 0.44, 0.09], [0, 0.42, 0.04], [0, 0.42, 0]], 0.014, 10)
      g.at(-0.08, 0.5, 0.1, 0.15, () => hung(g, silk(0x6fc7bf), 0.17, 0.48, 0.05, 3, 0.018))
      g.box(chalk, -0.02, 0.0, 0.03, 0.18, 0.13, 0.24)
      g.box(shade(chalk, 0.8), 0.0, 0.13, 0.05, 0.16, 0.132, 0.22)
    })
  )
  f.trim(4.05, 2.7, -8.23, g => {
    g.tube(chalk, [4.05, HEIGHT - 0.01, -8.23], [4.05, HEIGHT, -8.23], 0.06, 0.06, 20)
    g.globe(glow, 4.05, HEIGHT - 0.05, -8.23, 0.045)
  })
  roll(f)
  diamonds(f, WEST, 4.77, REAR, north, 0.3, stoneware(0xd8b592), plain(0xb49b80))
}
/** Paper on its holder beside the pan. */
function roll(f: Flat) {
  face(f, 4.42, CLOSET - 0.05, Math.PI, g => {
    g.tube(steel, [0, 0.72, 0.008], [0, 0.72, 0.07], 0.006, 0.006, 8)
    g.tube(chalk, [-0.05, 0.71, 0.068], [0.05, 0.71, 0.068], 0.05, 0.05, 20)
    g.box(chalk, -0.049, 0.6, 0.116, 0.049, 0.71, 0.1175)
  }, 0.8)
}
const face0 = (g: Geo, x: number, z: number, yaw: number, make: () => void) => g.at(x, 0, z, yaw, make)
