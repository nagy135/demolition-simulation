import { CORE } from '../plan'
import { FRONT, HEIGHT, PIER, SIDE, windows } from './plan'
import {
  ball, beech, black, blade, cable, chalk, chandelier, curtain, dab, enamel, face, frosted, half, heap, jar, metal, monitor, pad, papers, picture, pile, plain, plate, pot, rng, ribs, rod, shade, shrub, silk, sill, socket, stand, steel, stroke, thin, wood,
  type Flat, type Geo, type Vec3,
} from './parts'

// The left room on the street: desks in both corners below the window, and a bed that holds what is in the way elsewhere.

const WEST = -SIDE,
  EAST = PIER.x0,
  REAR = CORE.z1
const yellow = enamel(0xf0cf6c),
  sage = silk(0xa3bdb2),
  canvas = silk(0xd9c8ad),
  mesh = silk(0x1c1c1f),
  nylon = enamel(0x18181b)

export function study(f: Flat) {
  window(f)
  desk(f)
  corner(f)
  drawers(f)
  bed(f)
  cupboards(f)
  chandelier(f, -2.75, -2.25, 0.25, HEIGHT, [0xff8a3c, 0xffffff], false)
  face(f, -2.79, REAR, 0, g => plate(g, 0, 1.2), 1)
  // stripe of blue behind the bed, a framed drawing in ink on it
  face(f, WEST, -3.45, half, g => {
    g.box(plain(0xa3bad8), -0.45, 0, 0, 0.45, HEIGHT, 0.0016)
    g.at(0.02, 1.72, 0.002, 0, () =>
      picture(g, 0.4, 0.31, plain(0xf2efe8), z => {
        const r = rng(8),
          ink = plain(0x35343a)
        for (const [x, y, s] of [
          [-0.05, 0.0, 1],
          [0.07, -0.02, 0.8],
        ]) {
          for (let i = 0; i < 9; i++) stroke(g, ink, [[x - 0.06 * s + i * 0.013 * s, y - 0.07 * s], [x - 0.05 * s + i * 0.012 * s, y + 0.02 * s * r()], [x - 0.02 * s + i * 0.005 * s, y + (0.05 + 0.03 * r()) * s]], 0.0035, z)
          for (let i = 0; i < 6; i++) stroke(g, ink, [[x - 0.06 * s, y - 0.05 * s + i * 0.018 * s], [x + 0.05 * s, y - 0.055 * s + i * 0.02 * s]], 0.0022, z)
        }
        for (const [x, y, c] of [
          [-0.09, 0.05, 0xc9745e],
          [0.03, 0.07, 0xd9b25a],
          [0.11, 0.03, 0x9a86a8],
          [-0.02, -0.05, 0xb98a72],
        ])
          dab(g, plain(c), x, y, 0.02, 0.013, r() * 3, z, 8)
      }, enamel(0x1d1d20), 0.013)
    )
  })
  // a small print on the wall towards the other room
  face(f, EAST, -1.52, -half, g => g.at(0, 1.62, 0, 0, () => picture(g, 0.095, 0.135, plain(0x3b3a38), z => {
    dab(g, plain(0x8d8b84), 0, 0.01, 0.028, 0.035, 0.3, z, 9)
    dab(g, plain(0xc9c5ba), 0.004, 0.018, 0.012, 0.016, 0, z, 9)
    stroke(g, plain(0xa7a49b), [[-0.03, -0.045], [0.03, -0.04]], 0.006, z)
  }, wood(0xd9b06a), 0.016)))
}

function window(f: Flat) {
  const [a, low, b] = windows.study,
    mid = (a + b) / 2,
    w = (b - a) / 2
  // seen from inside, u runs towards the left wall
  face(f, mid, FRONT, Math.PI, g => {
    sill(g, -w, w, low, 0.17)
    ribs(g, -0.86, 0.95, 0.14, 0.86)
    g.tube(steel, [-0.95, 0.94, 0.05], [1.0, 0.94, 0.05], 0.008, 0.008, 8)
    rod(g, -w - 0.36, w + 0.52, 2.53)
    curtain(g, canvas, -w - 0.3, -w + 0.03, 1.0, 2.52, 0.09)
    curtain(g, canvas, w + 0.0, w + 0.2, 1.06, 2.52, 0.1, 0.35)
    // jade plants in all kinds of pots
    const green = [0x3f6a3a, 0x4c7a42, 0x5b8a4c, 0x35603a]
    for (const [u, z, r, h, c, tall, stems] of [
      [-0.9, 0.06, 0.055, 0.1, 0xb9add0, 0.24, 6],
      [-0.72, 0.05, 0.05, 0.08, 0xb8643a, 0.16, 6],
      [-0.56, 0.06, 0.045, 0.08, 0x4a5a48, 0.17, 7],
      [-0.36, 0.06, 0.062, 0.11, 0xa3a36a, 0.25, 7],
      [-0.17, 0.055, 0.05, 0.1, 0x2d2d30, 0.28, 6],
      [0.0, 0.06, 0.055, 0.1, 0x2f4540, 0.18, 7],
      [0.2, 0.06, 0.085, 0.13, 0x26272b, 0.25, 8],
    ]) {
      pot(g, u, low, z, r, h, enamel(c), c === 0xb8643a)
      shrub(g, u, low + h * 0.86, z, tall, 0.075, stems, 9, [0.034, 0.018], green, Math.round(300 + u * 100))
    }
    g.at(-0.17, low, 0.125, 0, () => {
      g.box(plain(0xf1ece0), -0.036, 0, 0, 0.036, 0.075, 0.008)
      g.box(plain(0xd9773f), -0.02, 0.03, 0.008, 0.016, 0.06, 0.0085)
    }, 1, 0, -0.12)
  })
}

/** Angled desk in the corner towards the garage: computers, and all that gathers around them. */
function desk(f: Flat) {
  const top = 0.74,
    x0 = WEST + 0.01,
    x1 = -3.36,
    z1 = FRONT - 0.012
  f.item(x0, -1.02, x1, z1, top, g => {
    // the top narrows from the drawers to the wall in a curve
    const edge: [number, number][] = [
      [x1, -0.98],
      [-3.74, -0.98],
    ]
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * half
      edge.push([-3.84 - 0.5 * Math.sin(a), -1.48 + 0.5 * Math.cos(a)])
    }
    edge.push([-4.34, -1.8], [x0, -1.8])
    const all: [number, number][] = [[x0, z1], [x1, z1], ...edge]
    // the underside, then the band along the edge, then the top in strips so that the grain stays straight
    const y0 = top - 0.028
    for (let i = 1; i < all.length - 1; i++) {
      const [a, b] = [all[i], all[i + 1]]
      g.poly(beech, [[a[0], top, a[1]], [b[0], top, b[1]], [b[0], y0, b[1]], [a[0], y0, a[1]]])
    }
    const flat = (y: number, up: boolean) => {
      const parts: [number, number][][] = [[[x0, z1], [x1, z1], [x1, -0.98], [-3.84, -0.98], ...edge.slice(3, 11).map((p): [number, number] => p), [x0, -1.48]], [[x0, -1.48], [-4.34, -1.48], [-4.34, -1.8], [x0, -1.8]]]
      for (const P of parts) {
        const Q = P.map(([x, z]): Vec3 => [x, y, z])
        g.poly(beech, up ? Q : Q.reverse())
      }
    }
    flat(top, true)
    flat(y0, false)
    // drawers in yellow
    g.box(beech, -3.8, 0, -0.95, x1 + 0.03, y0, z1 - 0.12)
    g.box(shade(beech, 0.8), -3.78, 0, -0.956, x1 + 0.01, 0.06, -0.94)
    for (let i = 0; i < 3; i++) {
      const y = 0.07 + i * 0.213
      g.soft(yellow, -3.775, y, -0.968, x1 + 0.005, y + 0.205, -0.95, 0.004)
      g.pipe(metal(0x8f8a80), Array.from({ length: 7 }, (_, k): Vec3 => [-3.615 + 0.032 * Math.cos(Math.PI + k * 0.5236), y + 0.125 + 0.013 * Math.sin(Math.PI + k * 0.5236), -0.976]), 0.004, 6)
    }
    for (const [x, z] of [
      [x0 + 0.1, -1.7],
      [-4.42, -1.7],
      [x0 + 0.12, -0.5],
    ])
      g.tube(metal(0xb7babd), [x, 0, z], [x, y0, z], 0.026, 0.026, 18)
    // computer below, its cables along the wall
    g.soft(nylon, -4.62, 0.035, -1.18, -4.4, 0.5, -0.72, 0.006)
    g.box(plain(0xdedbd3), -4.68, 0, -1.24, -4.34, 0.035, -0.66)
    for (let i = 0; i < 9; i++) g.box(plain(0x060607), -4.6, 0.12 + i * 0.03, -1.182, -4.42, 0.132 + i * 0.03, -1.18)
    for (let i = 0; i < 5; i++) cable(g, [[-4.5 + i * 0.04, 0.4 - i * 0.03, -0.72], [-4.3 + i * 0.06, 0.2, -0.55], [-4.1 + i * 0.07, 0.06 + 0.02 * i, -0.5 - 0.03 * i], [-3.95, 0.12, -0.5], [-4.0 - i * 0.03, 0.4, -0.42], [-4.05 - i * 0.1, y0, -0.45]], 0.0035, i % 3 ? black : chalk)
    for (let i = 0; i < 6; i++) g.at(-4.05 + 0.05 * i, 0.012 * (i % 3), -0.62 + 0.04 * (i % 2), i, () => heap(g, [0x7a3b34, 0x2a2a2e, 0x4a4a50][i % 3], 0.14, 0.05, 0.08, i))
  })
  f.block(x0, -1.8, -4.34, -1.0)
  f.trim(-4.1, 1.0, -0.8, g => {
    const y = 0.741
    monitor(g, -3.95, y, -0.72, Math.PI + 0.12, 0.5, 0.31)
    // the larger one stands on a shelf over the keyboard
    g.at(-4.55, y, -0.82, Math.PI - 0.5, () => {
      g.box(beech, -0.29, 0.1, -0.1, 0.29, 0.118, 0.12)
      for (const u of [-0.26, 0.26]) g.box(beech, u - 0.01, 0, -0.09, u + 0.01, 0.1, 0.11)
      monitor(g, 0, 0.118, 0, 0, 0.56, 0.34)
      g.soft(nylon, -0.24, 0.002, 0.18, 0.24, 0.02, 0.31, 0.005)
      for (let j = 0; j < 4; j++) for (let i = 0; i < 14; i++) g.box(enamel(0x2a2a2e), -0.228 + i * 0.033, 0.02, 0.192 + j * 0.028, -0.2 + i * 0.033, 0.0245, 0.216 + j * 0.028)
      g.soft(nylon, 0.3, 0.002, 0.2, 0.36, 0.032, 0.3, 0.014)
      g.tube(enamel(0xe9e8e4), [0.22, 0.118, 0.03], [0.22, 0.128, 0.03], 0.03, 0.03, 16)
    })
    // speakers, parcel, papers; then the drift of small tools and adapters
    g.soft(nylon, -4.25, y, -0.52, -4.16, y + 0.17, -0.42, 0.008)
    g.at(-3.86, y, -0.62, 0.4, () => g.box(plain(0xc39a68), -0.09, 0, -0.012, 0.09, 0.12, 0.012), 1, 0, 0.3)
    g.box(plain(0xf1efea), -3.8, y, -0.72, -3.71, y + 0.1, -0.66)
    papers(g, -3.5, y, -0.84, 7, 21, 0.23)
    pile(g, -3.52, y, -0.5, 6, 23, 0.24, 0.17)
    const r = rng(311)
    for (let i = 0; i < 54; i++) {
      const x = -4.05 + 0.6 * r(),
        z = -0.92 + 0.26 * r(),
        s = 0.5 + r()
      g.at(x, y + 0.004 * (i % 3), z, r() * 3.1, () => {
        const c = [0x1a1a1d, 0x1a1a1d, 0x2b2b30, 0xd9352b, 0xe9b92e, 0x3a6fb0, 0xd9d6ce, 0x74777b][i % 8]
        if (i % 5 === 1) g.tube(enamel(c), [-0.05 * s, 0.007, 0], [0.05 * s, 0.007, 0], 0.006, 0.0045, 8)
        else if (i % 5 === 3) g.pipe(enamel(0x19191c), Array.from({ length: 13 }, (_, k): Vec3 => [0.035 * s * Math.cos(k * 0.52), 0.004 + 0.002 * (k % 2), 0.026 * s * Math.sin(k * 0.52)]), 0.0025, 5)
        else g.soft(enamel(c), -0.028 * s, 0, -0.016 * s, 0.028 * s, 0.014 * s + 0.004, 0.016 * s, 0.003)
      })
    }
    for (const [x, z] of [
      [-3.64, -0.55],
      [-3.68, -0.62],
      [-3.61, -0.64],
    ])
      jar(g, x, y, z, 0.026, 0.08, 0.5, 0x6a4a34, black)
  })
  // red picture beside the curtain and a small shelf
  face(f, -4.0, FRONT, Math.PI, g => {
    g.at(-0.05, 1.5, 0, 0, () => picture(g, 0.27, 0.42, plain(0x6e2a20), z => {
      dab(g, plain(0x3a2421), 0.02, -0.02, 0.075, 0.12, 0.2, z, 10)
      dab(g, plain(0x8f7f7a), 0.025, 0.06, 0.03, 0.06, 0.3, z, 9)
      dab(g, plain(0xb8aaa2), 0.02, 0.08, 0.012, 0.026, 0.3, z, 8)
      stroke(g, plain(0x9a4a34), [[-0.12, -0.17], [-0.05, -0.02], [-0.02, 0.17]], 0.02, z)
      stroke(g, plain(0x4a1c18), [[0.12, -0.19], [0.1, 0.0], [0.07, 0.19]], 0.03, z)
    }))
    g.box(chalk, 0.36, 1.6, 0, 0.78, 1.618, 0.13)
    for (const u of [0.42, 0.72]) g.box(chalk, u, 1.55, 0, u + 0.01, 1.6, 0.09)
    for (const [u, c] of [
      [0.42, 0xd9d2c4],
      [0.52, 0xb9a58c],
      [0.61, 0xc9c5bb],
    ]) {
      pot(g, u, 1.618, 0.065, 0.032, 0.07, enamel(c))
      shrub(g, u, 1.675, 0.065, 0.1, 0.035, 4, 7, [0.034, 0.012], [0x2c3a2c, 0x37482f, 0x202b22], Math.round(u * 900))
    }
    g.at(0.71, 1.618, 0.05, 0.1, () => picture0(g), 1, 0, -0.12)
    g.at(0.68, 0.24, 0, 0, () => socket(g, 0, 0))
  })
}
const picture0 = (g: Geo) => {
  g.box(enamel(0x15202f), -0.06, 0, 0, 0.06, 0.15, 0.008)
  g.box(plain(0x3b679c), -0.048, 0.012, 0.008, 0.048, 0.138, 0.0085)
  g.box(plain(0x9fc0dc), -0.02, 0.05, 0.0085, 0.03, 0.09, 0.009)
}

/** Beech desk across the corner by the wall of the other room, with a round convex mirror below. */
function corner(f: Flat) {
  const top = 0.76,
    L = 0.86,
    d = 0.36
  f.item(EAST - L, FRONT - L, EAST - 0.008, FRONT - 0.008, top, g =>
    // the corner of the room is the origin, x along the front wall, z into the room
    g.at(EAST - 0.01, 0, FRONT - 0.01, Math.PI, () => {
      const plan = (e: number): [number, number][] => [
        [0, 0],
        [0, L + e],
        [d + e * 0.4, L + e],
        [L + e, d + e * 0.4],
        [L + e, 0],
      ]
      const slab = (e: number, y0: number, y1: number, p = beech) => {
        const P = plan(e)
        g.poly(p, P.map(([x, z]): Vec3 => [x, y1, z]))
        g.poly(p, P.map(([x, z]): Vec3 => [x, y0, z]).reverse())
        for (let i = 1; i < 4; i++) {
          const [a, b] = [P[i], P[i + 1]]
          g.poly(p, [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]])
        }
      }
      slab(0, top - 0.024, top)
      slab(-0.03, top - 0.07, top - 0.026, shade(beech, 0.94))
      slab(-0.06, 0.09, 0.108)
      g.box(beech, 0.01, 0, L - 0.075, d - 0.02, top - 0.07, L - 0.055)
      g.box(beech, L - 0.075, 0, 0.01, L - 0.055, top - 0.07, d - 0.02)
      g.box(shade(beech, 0.8), 0.004, 0.1, 0.004, 0.02, top - 0.07, L - 0.08)
      g.box(shade(beech, 0.8), 0.02, 0.1, 0.004, L - 0.08, top - 0.07, 0.02)
      // drawer for a keyboard half pulled out
      g.at((L + d) / 2 - 0.07, 0.6, (L + d) / 2 - 0.07, Math.PI / 4, () => {
        g.box(beech, -0.29, 0, -0.26, 0.29, 0.014, 0.0)
        g.box(beech, -0.29, 0.0, -0.002, 0.29, 0.045, 0.014)
      })
      g.at(0.33, 0.33, 0.36, Math.PI / 4 - 0.25, () => {
        g.at(0, 0, 0, 0, () => g.lathe(metal(0xeef2f3), 0, 0, [[0.215, 0], [0.205, 0.02], [0.17, 0.045], [0.12, 0.065], [0.06, 0.077], [0, 0.08]], 48), 1, 0, half - 0.22)
        g.at(0, 0, 0, 0, () => g.lathe(steel, 0, 0, [[0.0, -0.01], [0.216, -0.008], [0.219, 0.002], [0.213, 0.004]], 48), 1, 0, half - 0.22)
      })
      g.at(0.13, 0.108, 0.62, 0.3, () => {
        g.tube(enamel(0xe9e4da), [0, 0, 0], [0, 0.12, 0], 0.028, 0.028, 16)
        g.tube(wood(0x6a2f1c), [0, 0.12, 0], [0, 0.25, 0], 0.012, 0.018, 12)
        g.tube(chalk, [0, 0.25, 0], [0, 0.31, 0], 0.02, 0.01, 12)
      })
      g.at(0.66, 0.2, 0.2, 0.4, () => {
        heap(g, 0xf0cf1e, 0.22, 0.26, 0.18, 3)
        g.at(-0.05, 0.1, 0.03, 0.4, () => heap(g, 0xd23a2a, 0.12, 0.16, 0.1, 7))
      })
      // on top: driftwood in a tray, jar, bottles of ink, a round white box, a flat case
      const y = top
      g.soft(enamel(0x1d1c1e), 0.18, y, 0.2, 0.4, y + 0.055, 0.34, 0.008)
      const r = rng(63),
        drift = plain(0x4a3a30)
      let p: Vec3 = [0.3, y + 0.05, 0.27]
      for (let k = 0; k < 15; k++) {
        const q: Vec3 = [0.3 + (r() - 0.5) * 0.2, y + 0.07 + 0.21 * r(), 0.27 + (r() - 0.5) * 0.13]
        g.tube(shade(drift, 0.75 + 0.6 * r()), p, q, 0.034 - 0.001 * k, 0.026 - 0.0008 * k, 8)
        p = q
      }
      g.lathe(enamel(0x222325), 0.2, 0.5, [[0.036, y], [0.044, y + 0.02], [0.028, y + 0.07], [0.03, y + 0.075]], 22)
      g.tube(thin(plain(0x5f8a74)), [0.2, y + 0.075, 0.5], [0.2, y + 0.115, 0.5], 0.034, 0.04, 20)
      for (let i = 0; i < 7; i++) {
        const x = 0.09 + 0.045 * (i % 3),
          z = 0.58 + 0.04 * i
        g.tube(metal(0xc3c6c8), [x, y, z], [x, y + 0.02 + 0.012 * (i % 3), z], 0.013, 0.013, 12)
      }
      g.lathe(enamel(0xf4f3ef), 0.66, 0.16, [[0.045, y], [0.052, y + 0.01], [0.052, y + 0.05], [0.045, y + 0.062], [0, y + 0.065]], 26)
      g.at(0.52, y, 0.2, 0.2, () => g.soft(wood(0x3b231b), -0.07, 0, -0.045, 0.07, 0.036, 0.045, 0.006))
    })
  )
  // dreamcatcher on the blue wall
  face(f, -1.13, FRONT, Math.PI, g => {
    const y = 1.62,
      R = 0.068,
      cord = plain(0x5b5550)
    const ring = (q: number, w: number) => g.pipe(cord, Array.from({ length: 29 }, (_, i): Vec3 => [q * Math.cos(i * 0.2244), y + q * Math.sin(i * 0.2244), 0.012]), w, 6)
    ring(R, 0.0042)
    for (let k = 0; k < 3; k++) {
      const [q, s] = [R * (1 - 0.27 * k), R * (0.73 - 0.27 * k)]
      for (let i = 0; i < 10; i++) for (const e of [-0.5, 0.5]) {
        const a = (i + k * 0.5) * 0.6283,
          b = a + e * 0.6283
        g.tube(cord, [q * Math.cos(a), y + q * Math.sin(a), 0.012], [s * Math.cos(b), y + s * Math.sin(b), 0.012], 0.0009, 0.0009, 4, false)
      }
    }
    g.tube(cord, [0, y + R, 0.01], [0, y + R + 0.16, 0.004], 0.0011, 0.0011, 4)
    for (const [u, l, c] of [
      [-0.045, 0.1, 0xc9ab8a],
      [-0.015, 0.13, 0xe9e2d6],
      [0.018, 0.12, 0xb99474],
      [0.046, 0.09, 0xe2d8c8],
    ]) {
      const t = y - Math.sqrt(R * R - u * u)
      g.tube(cord, [u, t, 0.012], [u, t - 0.05, 0.012], 0.0009, 0.0009, 4)
      ball(g, wood(0x9a5a38), u, t - 0.05, 0.013, 0.006)
      blade(g, plain(c), [u, t - 0.052, 0.012], [u + 0.004, t - 0.052 - l * 0.5, 0.017], [u - 0.004, t - 0.052 - l, 0.012], 0.022, 6)
    }
  })
}

/** Two sets of frosted drawers, heaped with books and cables. */
function drawers(f: Flat) {
  const z = -2.52
  stand(f, WEST, z, half, [-0.375, 0.375], [0, 0.44], 0.84, g => {
    frosted(g, -0.375, -0.003, 0.43, 0.84, 1, 3)
    frosted(g, 0.003, 0.375, 0.43, 0.84, 1, 3)
    const y = 0.84
    pile(g, -0.2, y, 0.2, 8, 31, 0.24, 0.2)
    const h = pile(g, 0.08, y, 0.14, 7, 37, 0.2, 0.15)
    pile(g, 0.1, h, 0.15, 4, 38, 0.17, 0.13, [0xe9e4d6, 0xc94a34, 0x2f4a78, 0xe2b23a])
    pile(g, 0.27, y, 0.13, 9, 41, 0.18, 0.15)
    g.box(plain(0xc79c6c), -0.02, y, 0.24, 0.3, y + 0.075, 0.42)
    g.soft(chalk, 0.0, y, 0.425 - 0.01, 0.12, y + 0.04, 0.435 + 0.02, 0.004)
    for (let i = 0; i < 4; i++) cable(g, Array.from({ length: 11 }, (_, k): Vec3 => [-0.33 + 0.05 * k, y + 0.16 + 0.03 * Math.sin(k * 1.3 + i) - 0.0025 * k * k, 0.31 + 0.02 * Math.cos(k + i * 2)]), 0.0028, i % 2 ? chalk : black)
  })
  face(f, WEST, -2.02, half, g => g.at(0, 0.32, 0, 0, () => plate(g, 0, 0, black)))
}

/** Swivel chair, upright at the origin. */
function swivel(g: Geo) {
  for (let i = 0; i < 5; i++) {
    const a = i * 1.2566,
      [c, s] = [Math.cos(a), Math.sin(a)]
    g.tube(nylon, [c * 0.03, 0.12, s * 0.03], [c * 0.29, 0.075, s * 0.29], 0.021, 0.014, 10)
    for (const k of [-1, 1]) g.tube(nylon, [c * 0.29 - s * 0.022 * k, 0.027, s * 0.29 + c * 0.022 * k], [c * 0.29 - s * 0.008 * k, 0.027, s * 0.29 + c * 0.008 * k], 0.027, 0.027, 16)
    g.tube(nylon, [c * 0.29, 0.03, s * 0.29], [c * 0.29, 0.08, s * 0.29], 0.008, 0.008, 8)
  }
  g.tube(nylon, [0, 0.09, 0], [0, 0.25, 0], 0.027, 0.025, 16)
  g.tube(steel, [0, 0.25, 0], [0, 0.4, 0], 0.014, 0.014, 14)
  g.box(nylon, -0.1, 0.39, -0.13, 0.1, 0.42, 0.13)
  g.at(0, 0.46, 0, 0, () => pad(g, () => mesh, 0.48, 0.085, 0.47, 0.5))
  g.box(nylon, -0.03, 0.4, -0.29, 0.03, 0.42, -0.1)
  g.tube(nylon, [0, 0.41, -0.28], [0, 0.66, -0.3], 0.022, 0.018, 10)
  g.at(0, 0.8, -0.29, 0, () => g.at(0, 0, 0, 0, () => pad(g, () => mesh, 0.44, 0.46, 0.06, 0.5), 1, 0, -0.1))
  for (const s of [-1, 1]) {
    g.pipe(nylon, [[s * 0.12, 0.41, -0.02], [s * 0.28, 0.42, -0.03], [s * 0.3, 0.52, -0.03], [s * 0.3, 0.66, -0.02]], 0.014, 10)
    g.soft(nylon, s * 0.3 - 0.04, 0.655, -0.15, s * 0.3 + 0.04, 0.685, 0.12, 0.012)
  }
}

function bed(f: Flat) {
  const x0 = WEST + 0.012,
    x1 = x0 + 2.0,
    z0 = REAR + 0.02,
    z1 = z0 + 1.3
  f.item(x0, z0, x1, z1, 0.5, g => {
    const board = wood(0xe2bf86)
    g.box(board, x0 + 0.02, 0, z0 + 0.02, x1 - 0.05, 0.27, z1 - 0.05)
    g.soft(sage, x0, 0.25, z0, x1, 0.5, z1, 0.055)
    // the seam of the fitted sheet, creased along the front
    for (let i = 0; i < 26; i++) {
      const x = x0 + 0.06 + i * 0.073
      g.tube(shade(sage, 0.93), [x, 0.3, z1 - 0.0015], [x + 0.03 * Math.sin(i * 1.7), 0.42, z1 - 0.002], 0.0055, 0.002, 5, false)
    }
  }, 0, 'cloth')
  f.trim(-4.0, 0.8, -3.8, g => {
    const y = 0.5
    // two swivel chairs, wheels in the air
    g.at(-4.15, y + 0.56, -3.72, 0.5, () => g.at(0, 0, 0, 0, () => g.at(0, -0.5, 0, 0, () => swivel(g)), 1, 0.12, Math.PI - 0.5))
    g.at(-3.38, y + 0.3, -3.86, 2.3, () => g.at(0, 0, 0, 0, () => g.at(0, -0.42, 0, 0, () => swivel(g)), 1, 0, half + 0.45))
    // orange frame of a trolley
    const orange = enamel(0xe2622a)
    g.at(-3.98, y + 0.02, -3.32, 0.12, () => {
      for (const s of [-1, 1]) g.soft(orange, s * 0.2 - 0.019, 0, -0.42, s * 0.2 + 0.019, 0.032, 0.17, 0.006)
      for (const z of [-0.4, 0.1, 0.13, 0.16]) g.tube(steel, [-0.2, 0.017, z], [0.2, 0.017, z], 0.009, 0.009, 12)
    })
    // rucksack against the wall
    g.at(-4.62, y, -3.42, 1.0, () => {
      g.at(0, 0.2, 0, 0, () => pad(g, () => mesh, 0.34, 0.42, 0.22, 0.6))
      g.at(0, 0.13, 0.12, 0, () => pad(g, () => silk(0x26262a), 0.25, 0.22, 0.09, 0.6))
      for (const s of [-1, 1]) g.pipe(nylon, [[s * 0.07, 0.36, 0.09], [s * 0.11, 0.38, 0.16], [s * 0.12, 0.2, 0.19], [s * 0.1, 0.04, 0.12]], 0.013, 8)
      g.pipe(nylon, [[-0.03, 0.41, 0], [-0.025, 0.45, 0], [0.025, 0.45, 0], [0.03, 0.41, 0]], 0.007, 8)
    })
    // striped cushion in the corner, another below it
    g.at(-3.7, y + 0.19, REAR + 0.15, 0.1, () => g.at(0, 0, 0, 0, () => pad(g, (i, j) => silk(Math.floor(j * 0.9 + 0.35 * Math.sin(i * 0.5)) % 3 === 0 ? 0xf0eee4 : 0x2f7a4a), 0.42, 0.34, 0.13, 0.55), 1, 0.08, -0.35))
    g.at(-3.92, y + 0.17, REAR + 0.1, -0.1, () => g.at(0, 0, 0, 0, () => pad(g, (i, j) => silk((i + j) % 3 ? 0xb98f86 : 0xd2b0a4), 0.4, 0.36, 0.12, 0.55), 1, -0.1, -0.3))
  })
}

/** Cupboard and a tower of grey translucent drawers behind the open door. */
function cupboards(f: Flat) {
  stand(f, EAST, -3.92, -half, [-0.46, 0.46], [0, 0.41], 1.95, g => {
    const orange = wood(0xd08a48)
    // left as seen from the room, next to the rear wall: a door above, open shelves below
    const [a, b, c] = [-0.46, -0.03, 0.455]
    g.box(shade(orange, 0.72), a + 0.002, 0.02, 0.002, b - 0.002, 1.88, 0.01)
    for (const u of [a, b - 0.018]) g.box(orange, u, 0, 0, u + 0.018, 1.88, 0.37)
    for (const y of [0.05, 0.33, 0.6, 0.86, 1.862]) g.box(orange, a + 0.018, y, 0.01, b - 0.018, y + 0.018, 0.36)
    g.soft(orange, a + 0.002, 0.865, 0.37, b - 0.002, 1.878, 0.388, 0.004)
    g.pipe(metal(0xc3c6c8), [[b - 0.05, 0.95, 0.388], [b - 0.05, 0.97, 0.41], [b - 0.05, 1.05, 0.41], [b - 0.05, 1.07, 0.388]], 0.005, 8)
    g.at(-0.24, 0.348, 0.2, 0.2, () => heap(g, 0xcfc6b4, 0.32, 0.11, 0.24, 2))
    g.at(-0.24, 0.42, 0.22, 0.8, () => heap(g, 0x5a5650, 0.22, 0.09, 0.18, 5))
    g.at(-0.26, 0.618, 0.2, 0, () => heap(g, 0x3d434c, 0.3, 0.1, 0.24, 3))
    g.at(-0.2, 0.068, 0.22, 0.4, () => heap(g, 0xeceae4, 0.28, 0.2, 0.24, 8))
    // the tower
    g.box(shade(orange, 0.72), b + 0.006, 0.02, 0.002, c - 0.002, 1.94, 0.01)
    for (const u of [b + 0.004, c - 0.018]) g.box(orange, u, 0, 0, u + 0.018, 1.95, 0.4)
    g.box(orange, b + 0.022, 1.932, 0, c - 0.018, 1.95, 0.4)
    g.box(orange, b + 0.022, 0.02, 0, c - 0.018, 0.045, 0.39)
    const n = 14,
      h = 1.88 / n,
      ice = enamel(0x9fb0ba),
      r = rng(19)
    for (let i = 0; i < n; i++) {
      const y = 0.048 + i * h
      g.rnd = 60 + ((i * 67) & 127)
      g.box(shade(ice, 0.86 + 0.14 * r()), b + 0.026, y + 0.006, 0.02, c - 0.022, y + h - 0.02, 0.385)
      g.soft(shade(ice, 1.12), b + 0.024, y + h - 0.03, 0.38, c - 0.02, y + h - 0.012, 0.402, 0.004)
      g.box(plain(0x55606a), b + 0.024, y + h - 0.012, 0.36, c - 0.02, y + h, 0.383)
      // what lies in them shows as pale blots
      for (let k = 0; k < 3; k++)
        if (r() < 0.6) {
          const u = b + 0.07 + r() * 0.3
          g.box(plain([0xe9e4dc, 0xe08a78, 0xd9b07a, 0x7f93a6][Math.floor(4 * r())]), u, y + 0.012, 0.385, u + 0.04 + 0.05 * r(), y + 0.03 + 0.05 * r(), 0.3856 + k * 0.0006)
        }
    }
    g.rnd = 128
  })
}
