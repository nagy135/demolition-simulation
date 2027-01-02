import { CORE } from '../plan'
import { BATH, HEIGHT, REAR, SPINE, windows } from './plan'
import {
  F, LIT, beech, black, bottle, cable, chalk, curtain, dab, enamel, face, glass, graphite, half, laminate, heap, hung, jar, metal, oakTone, papers, picture, pine, plain, planks, plate, pot, ribs, rod, rng, bookcase, rack, shade, shell, shrub, sill, silk, socket, stand, steel, stoneware, stroke, tap, thin, tiled, tin, upturned, white, wood,
  type Flat, type Geo, type Paint, type Vec3,
} from './parts'
import { JOINT, TIMBER } from './entry'

// The kitchen: fronts of beech with bent steel handles along the left wall, everything else on racks opposite.

const WEST = BATH + 0.06,
  EAST = SPINE.x0,
  STREET = CORE.z0
const front = laminate(0xda9c5e),
  tile = stoneware(0xeddcc0),
  joint = plain(0x9a8468),
  cream = enamel(0xefe6cc)

/** Bent handle, its middle at u, y on a front at z. */
const bow = (g: Geo, u: number, y: number, z: number, w = 0.055) =>
  g.pipe(steel, [[u - w, y + 0.008, z], [u - w * 0.8, y + 0.006, z + 0.018], [u - w * 0.35, y - 0.008, z + 0.026], [u + w * 0.35, y - 0.008, z + 0.026], [u + w * 0.8, y + 0.006, z + 0.018], [u + w, y + 0.008, z]], 0.0062, 8)
const door = (g: Geo, a: number, b: number, y: number, t: number, z: number, p: Paint = front) => {
  g.rnd = Math.floor(a * 211 + y * 97) & 255
  g.soft(p, a + 0.002, y + 0.002, z - 0.018, b - 0.002, t - 0.002, z, 0.006)
}

export function kitchen(f: Flat) {
  units(f)
  above(f)
  garden(f)
  stores(f)
  corner(f)
  f.trim(-1.7, 2.7, -6.6, g => {
    g.lathe(LIT, -1.7, -6.6, [[0.001, HEIGHT - 0.1], [0.09, HEIGHT - 0.09], [0.145, HEIGHT - 0.055], [0.15, HEIGHT - 0.02]], 32)
    g.tube(chalk, [-1.7, HEIGHT - 0.02, -6.6], [-1.7, HEIGHT, -6.6], 0.16, 0.16, 32)
  })
  planks(f, [WEST - 0.06, REAR, EAST + 0.2, STREET], 0.155, 0.62, TIMBER, 0.0024, JOINT, 59, 0.17, -0.005, 0.3)
}

/** From the street corner: cooker, a door, drawers, the sink. u counts from the corner. */
function units(f: Flat) {
  const at = (u0: number, u1: number, d: number, h: number, make: (g: Geo) => void, bottom = 0) => stand(f, WEST, STREET, half, [u0, u1], [0, d], h, make, bottom)
  face(f, WEST, STREET, half, g => tiled(g, 0.001, 2.58, 0, 1.5, 0.15, 0.15, tile, joint, [[0.56, -1, 2.37, 0.84]]), 1)
  face(f, -2.55, STREET, Math.PI, g => {
    tiled(g, 0.001, 0.65, 0, 1.52, 0.15, 0.15, tile, joint)
    for (const u of [0.22, 0.34]) {
      g.tube(steel, [u, 1.34, 0.007], [u, 1.34, 0.012], 0.019, 0.019, 18)
      g.pipe(steel, [[u, 1.34, 0.012], [u, 1.335, 0.03], [u, 1.35, 0.042]], 0.006, 8)
      g.globe(u < 0.3 ? black : steel, u, 1.354, 0.044, 0.01)
    }
  }, 1)
  at(0.02, 0.53, 0.6, 0.86, g => {
    // gas cooker: drawer, oven, five worn knobs, four rings below their grate
    g.box(shade(white, 0.95), 0.022, 0.05, 0.02, 0.528, 0.84, 0.545)
    g.box(black, 0.03, 0, 0.05, 0.52, 0.05, 0.5)
    g.soft(white, 0.022, 0.055, 0.54, 0.528, 0.19, 0.565, 0.006)
    g.soft(white, 0.022, 0.2, 0.54, 0.528, 0.65, 0.57, 0.008)
    g.tube(chalk, [0.06, 0.62, 0.6], [0.49, 0.62, 0.6], 0.011, 0.011, 12)
    for (const u of [0.07, 0.48]) g.tube(chalk, [u, 0.62, 0.568], [u, 0.62, 0.6], 0.008, 0.008, 8)
    g.soft(white, 0.022, 0.665, 0.54, 0.528, 0.82, 0.575, 0.008)
    for (let i = 0; i < 5; i++) {
      const u = 0.09 + i * 0.07 + (i > 3 ? 0.06 : 0)
      g.tube(plain(0xc9a878), [u, 0.745, 0.575], [u, 0.745, 0.578], 0.026, 0.026, 18)
      g.tube(enamel(i > 3 ? 0x6b4a30 : 0xd9b47a), [u, 0.745, 0.576], [u, 0.745, 0.604], 0.018, 0.016, 18)
      g.box(shade(chalk, 0.6), u - 0.002, 0.75, 0.604, u + 0.002, 0.762, 0.6046)
    }
    g.soft(white, 0.018, 0.835, 0.02, 0.532, 0.856, 0.58, 0.007)
    for (const [u, z, r] of [[0.15, 0.17, 0.036], [0.4, 0.17, 0.045], [0.15, 0.42, 0.05], [0.4, 0.42, 0.036]]) {
      g.tube(steel, [u, 0.856, z], [u, 0.864, z], r * 1.25, r * 1.2, 22)
      g.tube(black, [u, 0.864, z], [u, 0.876, z], r, r * 0.92, 22)
      for (let k = 0; k < 4; k++) {
        const c = Math.cos(k * 1.5708),
          s = Math.sin(k * 1.5708)
        g.tube(black, [u + c * 0.03, 0.892, z + s * 0.03], [u + c * 0.118, 0.892, z + s * 0.118], 0.0045, 0.0045, 6)
      }
    }
    for (const u of [0.03, 0.275, 0.52]) g.tube(black, [u, 0.892, 0.05], [u, 0.892, 0.54], 0.005, 0.005, 6)
    for (const z of [0.05, 0.295, 0.54]) g.tube(black, [0.03, 0.892, z], [0.52, 0.892, z], 0.005, 0.005, 6)
    for (const u of [0.03, 0.52]) for (const z of [0.05, 0.54]) g.tube(black, [u, 0.856, z], [u, 0.892, z], 0.005, 0.005, 6)
  })
  // its lid leans against the tiles
  at(0.02, 0.53, 0.05, 1.36, g => g.soft(white, 0.024, 0.86, 0.014, 0.526, 1.36, 0.034, 0.006), 0.87)
  at(0.55, 2.36, 0.6, 0.9, g => {
    g.box(shade(front, 0.72), 0.552, 0.1, 0.01, 2.358, 0.86, 0.555)
    g.box(black, 0.56, 0, 0.05, 2.35, 0.1, 0.5)
    door(g, 0.55, 0.97, 0.1, 0.855, 0.575)
    bow(g, 0.86, 0.79, 0.575)
    let y = 0.1
    for (const h of [0.285, 0.29, 0.18]) {
      door(g, 0.97, 1.42, y, y + h, 0.575)
      bow(g, 1.195, y + h - 0.065, 0.575)
      y += h
    }
    for (const u of [1.42, 1.89]) door(g, u, u + 0.47, 0.1, 0.855, 0.575)
    bow(g, 1.78, 0.79, 0.575)
    bow(g, 2.0, 0.79, 0.575)
    g.rnd = 128
    // worktop around the sink
    const top = wood(0xb8803f)
    for (const [a, b, c, d] of [[0.545, 0, 1.44, 0.605], [2.33, 0, 2.375, 0.605], [1.44, 0, 2.33, 0.09], [1.44, 0.53, 2.33, 0.605]]) g.box(top, a, 0.862, b, c, 0.9, d)
    g.soft(top, 0.545, 0.862, 0.59, 2.375, 0.9, 0.612, 0.012)
    const s = metal(0xd2d5d5)
    // drainer with grooves, one bowl
    for (const [a, b, c, d] of [[1.43, 0.08, 1.93, 0.54], [2.29, 0.08, 2.34, 0.54], [1.93, 0.08, 2.29, 0.14], [1.93, 0.47, 2.29, 0.54]]) g.box(s, a, 0.896, b, c, 0.906, d)
    for (let i = 0; i < 9; i++) g.box(shade(s, 0.82), 1.47, 0.906, 0.13 + i * 0.043, 1.86, 0.909, 0.142 + i * 0.043)
    shell(g, s, 2.11, 0.305, [[0.19, 0.907, 0.176], [0.182, 0.904, 0.168], [0.174, 0.88, 0.158], [0.165, 0.76, 0.15], [0.12, 0.745, 0.11], [0.001, 0.742, 0.001]], 0.42, 44)
    g.tube(shade(s, 0.7), [2.11, 0.744, 0.305], [2.11, 0.748, 0.305], 0.035, 0.035, 20)
    g.at(1.95, 0.905, 0.115, 0.75, () => tap(g, 0.2, 0.2, 0.013))
    // pink rack for the plates
    const pink = enamel(0xf0b8c4)
    g.soft(pink, 1.49, 0.91, 0.36, 1.84, 0.935, 0.53, 0.008)
    g.soft(pink, 1.49, 0.93, 0.505, 1.84, 1.01, 0.53, 0.008)
    for (let i = 0; i < 12; i++) g.at(1.51 + i * 0.0285, 0.93, 0.43, 0, () => g.box(pink, -0.005, 0, -0.06, 0.005, 0.07, 0.06), 1, 0, 0)
  })
  at(0.56, 2.36, 0.35, 1.32, g => {
    const y = 0.901
    g.at(0.68, y, 0.2, 0.3, () => heap(g, 0xb7cf52, 0.24, 0.05, 0.14, 3))
    g.at(0.72, y + 0.02, 0.17, -0.4, () => heap(g, 0xe4eb9c, 0.15, 0.045, 0.1, 8))
    // oil, a box of tabs, a glass
    bottle(g, 1.03, y, 0.1, 0x1f2a1e, 1.45)
    g.soft(glass, 1.12, y, 0.08, 1.26, y + 0.07, 0.18, 0.006)
    g.box(chalk, 1.13, y + 0.004, 0.09, 1.25, y + 0.045, 0.17)
    jar(g, 1.33, y, 0.12, 0.04, 0.12, 0, 0)
    // the plates of the grill dry against the tiles
    for (const [u, flat] of [[1.47, 1], [1.72, 0]]) {
      g.at(u, y + 0.012, 0.055, 0, () => {
        g.soft(graphite, -0.115, 0, 0, 0.115, 0.4, 0.016, 0.006)
        if (!flat) for (let i = 0; i < 15; i++) g.box(shade(graphite, 1.35), -0.098, 0.03 + i * 0.024, 0.015, 0.098, 0.04 + i * 0.024, 0.022)
        else g.box(shade(graphite, 1.25), -0.095, 0.03, 0.016, 0.095, 0.37, 0.0175)
      }, 1, 0, -0.07)
    }
    // cutlery in its drum
    g.tube(metal(0xbfc2c2), [1.6, y + 0.01, 0.22], [1.6, y + 0.14, 0.22], 0.045, 0.045, 22, false)
    g.tube(shade(metal(0xbfc2c2), 0.4), [1.6, y + 0.012, 0.22], [1.6, y + 0.02, 0.22], 0.044, 0.044, 20)
    for (let i = 0; i < 26; i++) g.globe(black, 1.6 + 0.0455 * Math.cos(i * 0.483), y + 0.035 + (i % 4) * 0.027, 0.22 + 0.0455 * Math.sin(i * 0.483), 0.0045)
    for (let i = 0; i < 8; i++) g.tube(i % 3 ? steel : wood(0xc08a50), [1.6 + 0.02 * Math.cos(i), y + 0.03, 0.22 + 0.02 * Math.sin(i)], [1.6 + 0.055 * Math.cos(i * 1.3), y + 0.2 + 0.02 * (i % 3), 0.22 + 0.045 * Math.sin(i * 1.3)], 0.004, i % 3 ? 0.009 : 0.014, 8)
    // soap in amber plastic at the far end
    bottle(g, 2.24, y + 0.005, 0.06, 0xc98a26, 0.95)
    g.tube(steel, [2.24, y + 0.19, 0.06], [2.24, y + 0.235, 0.06], 0.004, 0.004, 8)
    g.box(plain(0xd8542e), 2.02, y + 0.005, 0.03, 2.1, y + 0.03, 0.075)
  }, 0.905)
  face(f, WEST, STREET, half, g => {
    for (const u of [1.13, 1.21]) g.at(0, 0, 0.0075, 0, () => socket(g, u, 1.15))
  })
}

function above(f: Flat) {
  const D = 0.32
  stand(f, WEST, STREET, half, [0.0, 0.54], [0, 0.48], 2.14, g => {
    g.box(shade(front, 0.75), 0.004, 1.76, 0.002, 0.536, 2.138, D - 0.02)
    for (const i of [0, 1]) {
      door(g, i * 0.27, 0.27 + i * 0.27, 1.76, 2.14, D)
      bow(g, i * 0.27 + 0.135, 1.81, D)
    }
    // extractor hood, its three buttons
    g.soft(graphite, 0.01, 1.62, 0.01, 0.53, 1.75, 0.45, 0.012)
    g.box(shade(graphite, 1.9), 0.03, 1.616, 0.04, 0.51, 1.621, 0.42)
    for (const u of [0.3, 0.34, 0.42]) g.box(metal(0xd8c69a), u, 1.7, 0.45, u + 0.022, 1.712, 0.4525)
    g.box(shade(graphite, 1.6), 0.04, 1.65, 0.45, 0.5, 1.655, 0.4506)
    g.at(0.07, 1.752, 0.4, 0, () => {
      g.soft(chalk, -0.05, 0, -0.03, 0.03, 0.07, 0.03, 0.01)
      g.tube(black, [0.045, 0.02, 0], [0.09, 0.02, 0.01], 0.018, 0.018, 12)
    })
  }, 1.62)
  stand(f, WEST, STREET, half, [0.54, 1.46], [0, D], 2.14, g => {
    g.box(shade(front, 0.75), 0.544, 1.42, 0.002, 1.456, 2.138, D - 0.02)
    for (const i of [0, 1]) {
      door(g, 0.54 + i * 0.46, 1.0 + i * 0.46, 1.42, 2.14, D)
      bow(g, 0.77 + i * 0.46 + (i ? -0.1 : 0.1), 1.475, D)
    }
  }, 1.42)
  // two doors with smoked panes: glasses, cups, bowls
  stand(f, WEST, STREET, half, [1.46, 2.38], [0, D], 2.14, g => {
    const p = shade(front, 0.85)
    for (const u of [1.462, 1.91, 2.362]) g.box(p, u, 1.42, 0.002, u + 0.016, 2.138, D - 0.02)
    g.box(shade(front, 0.22), 1.478, 1.42, 0.002, 2.362, 2.138, 0.01)
    const levels = [1.42, 1.64, 1.88]
    for (const y of [...levels, 2.12]) g.box(p, 1.478, y, 0.01, 2.362, y + 0.016, D - 0.03)
    for (const i of [0, 1]) {
      const a = 1.462 + i * 0.46,
        b = a + 0.456
      for (const [c, y, d, t] of [[a, 1.422, b, 1.49], [a, 2.07, b, 2.138], [a, 1.49, a + 0.07, 2.07], [b - 0.07, 1.49, b, 2.07]]) {
        g.rnd = (i * 90 + c * 60) & 255
        g.box(front, c, y, D - 0.018, d, t, D)
      }
      bow(g, a + (i ? 0.13 : 0.32), 1.455, D)
    }
    g.rnd = 128
    const r = rng(19)
    levels.forEach((y, k) => {
      for (let i = 0; i < 8; i++) {
        const u = 1.55 + i * 0.108 + (i > 3 ? 0.03 : 0),
          z = 0.1 + 0.1 * r(),
          c = enamel([0xf2efe6, 0xdd7a2c, 0xa8403a, 0xe9e4d6, 0x35589a, 0xd8642c][(i + k * 2) % 6])
        if ((i + k) % 3 === 0) g.tube(glass, [u, y + 0.016, z], [u, y + 0.13, z], 0.03, 0.034, 16)
        else if (k === 0) g.lathe(c, u, z, [[0.03, y + 0.016], [0.055, y + 0.05], [0.058, y + 0.07], [0.052, y + 0.07], [0.03, y + 0.03]], 20)
        else {
          g.lathe(c, u, z, [[0.034, y + 0.016], [0.037, y + 0.022], [0.038, y + 0.1], [0.034, y + 0.1], [0.032, y + 0.03]], 20)
          g.pipe(c, [[u - 0.034, y + 0.085, z + 0.012], [u - 0.06, y + 0.075, z + 0.02], [u - 0.055, y + 0.045, z + 0.02], [u - 0.034, y + 0.038, z + 0.012]], 0.0052, 7)
        }
      }
    })
  }, 1.42)
}

/** Window to the path behind the house, and the table under it with a chair put up. */
function garden(f: Flat) {
  const [a, low, e] = windows.kitchen,
    mid = (a + e) / 2,
    w = (e - a) / 2
  face(f, mid, REAR, 0, g => {
    sill(g, -w, w, low, 0.2, wood(0x5b3526))
    rod(g, -w - 0.22, w + 0.12, 2.5, 0.1)
    ribs(g, -w + 0.02, w - 0.1, 0.12, 0.74)
    g.soft(enamel(0xf3f1ea), -w + 0.09, low, 0.02, -w + 0.45, low + 0.12, 0.15, 0.02)
    g.box(plain(0x3a2b20), -w + 0.105, low + 0.108, 0.035, -w + 0.435, low + 0.121, 0.135)
    shrub(g, -w + 0.2, low + 0.12, 0.08, 0.26, 0.12, 6, 7, [0.055, 0.016], [0x5f7a5a, 0x4b6849, 0x748e6c], 3)
    shrub(g, -w + 0.34, low + 0.12, 0.09, 0.12, 0.07, 4, 5, [0.04, 0.012], [0x6b8a5c, 0x54734a], 5)
    g.tube(glass, [-w + 0.03, low, 0.08], [-w + 0.03, low + 0.09, 0.08], 0.034, 0.045, 16)
    g.soft(plain(0xb5543c), 0.22, low, 0.04, 0.4, low + 0.035, 0.12, 0.01)
  })
  // carrier bags beside the heater and on the table
  const bag = (g: Geo, x: number, z: number, y: number, w: number, h: number, d: number, of: (i: number, j: number) => Paint) => {
    const n = 28,
      m = 8,
      P: Vec3[] = []
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const t = (i / n) * 6.2832,
          s = (v: number) => Math.sign(v) * Math.abs(v) ** 0.45,
          k = 1 + 0.05 * Math.sin(t * 3 + j) + 0.06 * Math.sin(j * 0.5)
        P.push([x + (w / 2) * k * s(Math.cos(t)), y + (h * j) / m + (j === m ? 0.02 * Math.sin(t * 5) : 0), z - (d / 2) * k * s(Math.sin(t))])
      }
    g.sheet(n + 1, m + 1, P, (i, j) => thin(of(i, j)), (_, j) => 0.75 + 0.25 * (j / m))
  }
  f.item(-2.42, REAR + 0.12, -2.1, REAR + 0.4, 0.42, g => {
    const orange = plain(0xe58a2c),
      blue = plain(0x1f4f86),
      lime = plain(0xc9cf3c)
    bag(g, -2.26, REAR + 0.26, 0.004, 0.31, 0.38, 0.22, (i, j) => (i > 20 || i < 3 ? blue : (i + j) % 5 === 0 ? lime : shade(orange, 0.85 + 0.2 * ((i * 0.37 + j * 0.2) % 1))))
    g.at(-2.26, 0.3, REAR + 0.26, 0, () => heap(g, 0xcfd6d4, 0.24, 0.15, 0.17, 5))
    for (const s of [-1, 1]) g.pipe(lime, [[-2.33, 0.37, REAR + 0.26 + s * 0.1], [-2.3, 0.45, REAR + 0.26 + s * 0.08], [-2.21, 0.45, REAR + 0.26 + s * 0.08], [-2.18, 0.37, REAR + 0.26 + s * 0.1]], 0.007, 6)
  })
  const Y = 0.72
  f.item(-1.2, REAR + 0.14, -0.22, REAR + 0.72, Y, g => {
    const leg = wood(0x9a6538)
    for (const x of [-1.15, -0.3]) for (const z of [REAR + 0.19, REAR + 0.62]) g.box(leg, x, 0, z, x + 0.05, Y - 0.03, z + 0.05)
    g.box(leg, -1.17, Y - 0.11, REAR + 0.17, -0.25, Y - 0.012, REAR + 0.69)
    const cloth = [enamel(0xb9bbbd), enamel(0xc9cbcd), enamel(0xd8dadb)]
    const n = 60,
      m = 40,
      P: Vec3[] = [],
      over = 0.17,
      U = 0.96,
      V = 0.56
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const u = (i / n) * (U + 2 * over) - over,
          v = V + over - (j / m) * (V + over),
          o = Math.max(0, -u, u - U) + Math.max(0, v - V),
          k = o > 0 ? 0.012 + 0.014 * Math.abs(Math.sin((u + v) * 16)) : 0
        P.push([-1.19 + Math.min(U, Math.max(0, u)) + (u < 0 ? -k : u > U ? k * 0.2 : 0), Y - o, REAR + 0.15 + Math.min(V, v) + (v > V ? k : 0)])
      }
    g.sheet(n + 1, m + 1, P, (i, j) => thin(cloth[Math.sin(i * 0.9) + Math.sin(j * 1.1 + i * 0.3) > 1.1 ? 2 : (i * j) % 3 ? 0 : 1]))
  })
  f.item(-1.14, REAR + 0.16, -0.66, REAR + 0.74, 1.2, g => upturned(g, -0.93, Y + 0.004, REAR + 0.46, half + 0.1), Y + 0.01)
  f.item(-0.66, REAR + 0.02, -0.2, REAR + 0.7, 1.24, g => {
    const blue = plain(0x18508c),
      z = REAR
    bag(g, -0.52, z + 0.19, Y, 0.24, 0.44, 0.24, (_, j) => (j > 6 ? shade(blue, 1.35) : shade(blue, 0.9 + 0.12 * (j % 2))))
    g.at(-0.52, Y + 0.36, z + 0.19, 0, () => heap(g, 0xf1efe9, 0.2, 0.08, 0.18, 2))
    // empty bottles of green glass, a tin, the kettle
    for (const [x, d, s] of [[-0.35, 0.09, 1], [-0.27, 0.07, 1.05], [-0.24, 0.17, 0.95], [-0.34, 0.2, 0.9]])
      g.lathe(glass, x, z + d, [[0.05, Y], [0.056, Y + 0.01], [0.056, Y + 0.15 * s], [0.018, Y + 0.24 * s], [0.016, Y + 0.3 * s], [0.021, Y + 0.31 * s]], 20)
    g.soft(plain(0x9ea2a4), -0.3, Y, z + 0.26, -0.2, Y + 0.18, z + 0.36, 0.01)
    for (let i = 0; i < 6; i++) g.tube(plain(0x4d5254), [-0.3015, Y + 0.03 + i * 0.022, z + 0.31], [-0.3015, Y + 0.05 + i * 0.024, z + 0.29 + 0.012 * (i % 3)], 0.0014, 0.0014, 4)
    g.lathe(steel, -0.42, z + 0.4, [[0.062, Y + 0.02], [0.066, Y + 0.03], [0.05, Y + 0.18], [0.044, Y + 0.2], [0, Y + 0.206]], 30)
    g.tube(black, [-0.42, Y, z + 0.4], [-0.42, Y + 0.022, z + 0.4], 0.07, 0.068, 28)
    g.pipe(black, [[-0.375, Y + 0.18, z + 0.4], [-0.33, Y + 0.17, z + 0.4], [-0.325, Y + 0.09, z + 0.4], [-0.355, Y + 0.05, z + 0.4]], 0.0095, 8)
    g.at(-0.36, Y, z + 0.27, 0.2, () => heap(g, 0xc83c34, 0.12, 0.09, 0.08, 4))
    // two bowls of steel, one in the other; a spare base
    for (const k of [0, 1]) g.lathe(steel, -0.6, z + 0.58, [[0.05, Y + 0.004 + k * 0.014], [0.078 - k * 0.006, Y + 0.05 + k * 0.012], [0.084 - k * 0.006, Y + 0.056 + k * 0.012], [0.072 - k * 0.006, Y + 0.048 + k * 0.012], [0.04, Y + 0.012 + k * 0.014], [0, Y + 0.012 + k * 0.014]], 30)
    g.tube(black, [-0.42, Y, z + 0.6], [-0.42, Y + 0.02, z + 0.6], 0.072, 0.068, 28)
    g.tube(steel, [-0.42, Y + 0.02, z + 0.6], [-0.42, Y + 0.024, z + 0.6], 0.05, 0.05, 24)
    cable(g, [[-0.35, Y + 0.008, z + 0.6], [-0.28, Y + 0.008, z + 0.55], [-0.24, Y + 0.01, z + 0.63], [-0.22, Y - 0.1, z + 0.7]], 0.003)
  }, Y + 0.004)
}

function stores(f: Flat) {
  // bookcase: medicines, tins, the microwave oven, papers
  stand(f, EAST, -7.5, -half, [-0.34, 0.33], [0, 0.32], 1.9, g => {
    const levels = [0.36, 0.64, 0.92, 1.32, 1.6]
    bookcase(g, -0.34, 0.33, 0.3, 1.9, levels, oakTone)
    const r = rng(8),
      L = (i: number) => levels[i] + 0.018
    for (let i = 0; i < 8; i++) tin(g, -0.27 + i * 0.076, L(4), 0.13 + 0.05 * r(), 0.03, 0.1 + 0.05 * r(), [0xf4f4f0, 0x20242c, 0xf1ede2, 0xf4f4f0, 0xe6dccb, 0xf4f4f0, 0x24302c, 0xf6f6f2][i], [0xf6f6f2, 0xe9e9e4, 0x24262b][i % 3], [0xd86a34, 0x3b7ab0, 0xe9d24a, 0x4b8d5c][i % 4])
    g.box(plain(0xd8cdb8), -0.13, L(4), 0.06, 0.0, L(4) + 0.13, 0.1)
    for (const [u, c, t] of [[-0.26, 0xe9ecee, 0.12], [-0.21, 0x25282d, -0.08], [-0.15, 0xe9ecee, 0.2]]) g.at(u, L(3), 0.14, 0, () => g.soft(plain(c), -0.028, 0, -0.05, 0.028, 0.2, 0.05, 0.02), 1, t)
    for (let i = 0; i < 6; i++) tin(g, -0.06 + i * 0.066, L(3), 0.12 + 0.07 * (i % 2), 0.028, 0.08 + 0.06 * r(), [0x24466e, 0xb39a6c, 0x7a5a44, 0x2c7b80, 0x1f2226, 0x3c8f8c][i], [0xf2f2ee, 0x3b3b3e][i % 2], [0xf0ede4, 0xe0823a][i % 2])
    g.lathe(glass, 0.02, 0.22, [[0.05, L(3)], [0.085, L(3) + 0.02], [0.08, L(3) + 0.02]], 22)
    // microwave
    g.soft(enamel(0xf0efeb), -0.29, L(2), 0.02, 0.29, L(2) + 0.3, 0.33, 0.01)
    g.soft(shade(chalk, 0.96), -0.28, L(2) + 0.015, 0.325, 0.13, L(2) + 0.285, 0.342, 0.006)
    g.box(enamel(0x55585c), -0.24, L(2) + 0.05, 0.342, 0.09, L(2) + 0.25, 0.3435)
    for (const [y, q] of [[0.2, 0.026], [0.1, 0.03]]) g.tube(shade(chalk, 0.92), [0.21, L(2) + y, 0.33], [0.21, L(2) + y, 0.35], q, q * 0.9, 22)
    g.box(shade(chalk, 0.8), 0.15, L(2) + 0.02, 0.33, 0.27, L(2) + 0.045, 0.334)
    // pictures and leaflets, a heap of net
    papers(g, -0.14, L(1), 0.16, 8, 4, 0.22, [0xf0eee8, 0xd98a5c, 0x34363c, 0xe9e2d2, 0xb7c4cc])
    g.at(0.15, L(1), 0.16, 0, () => heap(g, 0x3c3c40, 0.26, 0.14, 0.2, 6))
    g.at(-0.15, L(0), 0.16, 0, () => heap(g, 0xddd3c2, 0.26, 0.13, 0.2, 9))
    g.at(0.13, L(0), 0.16, 0, () => heap(g, 0x5a5550, 0.26, 0.11, 0.2, 3))
    g.at(-0.05, 0.08, 0.16, 0.2, () => heap(g, 0xb9a07c, 0.4, 0.18, 0.22, 7))
    g.soft(plain(0x8a6f50), 0.13, 0.08, 0.05, 0.28, 0.24, 0.27, 0.012)
  })
  // fridge above freezer, drawings held by magnets, a tray on top
  stand(f, EAST, -6.83, -half, [-0.28, 0.29], [0, 0.62], 1.74, g => {
    const p = enamel(0xe9e8e2)
    g.box(p, -0.275, 0.05, 0.02, 0.285, 1.71, 0.54)
    g.box(shade(p, 0.45), -0.26, 0, 0.06, 0.27, 0.05, 0.5)
    g.soft(cream, -0.28, 1.7, 0.02, 0.29, 1.745, 0.585, 0.006)
    g.soft(p, -0.278, 0.06, 0.545, 0.288, 0.64, 0.595, 0.012)
    g.soft(p, -0.278, 0.71, 0.545, 0.288, 1.695, 0.595, 0.012)
    g.soft(cream, -0.278, 0.64, 0.545, 0.288, 0.668, 0.598, 0.006)
    g.soft(cream, -0.278, 0.68, 0.545, 0.288, 0.71, 0.6, 0.006)
    g.box(shade(cream, 0.55), -0.24, 0.669, 0.56, -0.02, 0.679, 0.597)
    g.box(graphite, -0.01, 1.715, 0.585, 0.06, 1.727, 0.5865)
    const z = 0.5955,
      ink = plain(0x55585f)
    const sheet = (u: number, y: number, w: number, h: number, t: number, draw: () => void) => g.at(u, y, z, 0, () => {
      g.box(plain(0xf6f5f0), -w / 2, -h / 2, 0, w / 2, h / 2, 0.0015)
      g.at(0, 0, 0.0018, 0, draw)
    }, 1, t)
    sheet(-0.02, 1.3, 0.3, 0.21, -0.22, () => stroke(g, ink, [[-0.12, 0.02], [-0.05, 0.05], [0.04, 0.04], [0.11, -0.01], [0.05, -0.05], [-0.06, -0.045], [-0.12, 0.02]], 0.0035, 0, 0.003))
    sheet(0.02, 1.02, 0.27, 0.19, 0.03, () => {
      for (const [u, c, q] of [[-0.09, 0xf0d23c, 0.022], [-0.06, 0xe27a72, 0.02], [0.0, 0xc7524a, 0.014], [0.07, 0xdf7a6c, 0.016]]) dab(g, plain(c), u, q * 1.2 - 0.02, q, q * 1.8, 0.2, Math.abs(u) * 0.004)
      stroke(g, plain(0x7fa9cc), [[-0.11, -0.06], [0.0, -0.055], [0.11, -0.065]], 0.008, 0, 0.008)
    })
    sheet(-0.14, 1.49, 0.13, 0.05, 0.32, () => stroke(g, ink, [[-0.05, 0.005], [0, -0.002], [0.05, 0.006]], 0.003, 0, 0.003))
    sheet(-0.11, 1.5, 0.07, 0.045, 0.2, () => g.box(plain(0xf2e487), -0.034, -0.02, 0.0002, 0.034, 0.02, 0.0012))
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9,
        u = 0.09 + (i ? 0.075 * Math.cos(a) : 0),
        y = 1.56 + (i ? 0.055 * Math.sin(a) : 0)
      g.at(u, y, z + 0.001 + i * 0.0014, 0, () => {
        dab(g, plain(0xf3f1ec), 0, 0, 0.026, 0.026, 0, 0, 12)
        dab(g, plain(i % 3 ? 0x6a6e76 : 0xd65a62), 0, -0.004, 0.012, 0.009, 0, 0.0004, 8)
        for (const s of [-1, 1]) dab(g, plain(0x3b3d43), s * 0.009, 0.008, 0.0035, 0.0045, 0, 0.0008, 6)
      })
    }
    for (let k = 0; k < 6; k++) g.globe(enamel(0xf0c81e), 0.06 + 0.013 * Math.cos(k * 1.047), 1.4 + 0.013 * Math.sin(k * 1.047), z + 0.008, 0.0085)
    g.globe(enamel(0x3a8a48), 0.06, 1.4, z + 0.012, 0.007)
    g.box(enamel(0x4a3a2c), 0.055, 1.0, z + 0.002, 0.095, 1.1, z + 0.009)
    g.box(chalk, 0.063, 1.04, z + 0.009, 0.087, 1.07, z + 0.0095)
    g.soft(graphite, -0.2, 1.746, 0.1, 0.21, 1.772, 0.5, 0.012)
  })
}

/** Beside the way to the front room: a rack of pine, a print above it, the bin. */
function corner(f: Flat) {
  const L = [0.12, 0.5, 0.92, 1.42]
  stand(f, -0.62, STREET, Math.PI, [-0.37, 0.36], [0, 0.34], 1.62, g => {
    rack(g, -0.37, 0.36, 0.33, 1.5, L, wood(0xdcb27c), 3)
    const y = (i: number) => L[i] + 0.013
    // the largest jar has a brass lid; the others a clip
    jar(g, -0.2, y(3), 0.15, 0.085, 0.3, 0.1, 0x6b5a3c, metal(0xcaa860))
    jar(g, 0.02, y(3), 0.2, 0.062, 0.15, 0.32, 0x2e211a, glass)
    g.pipe(steel, [[0.02, y(3) + 0.12, 0.265], [0.02, y(3) + 0.155, 0.27], [0.02, y(3) + 0.17, 0.2]], 0.002, 5)
    jar(g, 0.17, y(3), 0.2, 0.045, 0.14, 0.2, 0x231914, steel)
    jar(g, 0.27, y(3), 0.13, 0.04, 0.13, 0.5, 0x8a6a3c, metal(0xb98c3c))
    // sparkling water machine and its bottle, a flask with its cup
    g.soft(graphite, -0.02, y(2), 0.07, 0.13, y(2) + 0.012, 0.31, 0.01)
    g.soft(graphite, 0.0, y(2) + 0.01, 0.07, 0.11, y(2) + 0.36, 0.17, 0.02)
    g.soft(graphite, 0.0, y(2) + 0.27, 0.07, 0.11, y(2) + 0.4, 0.3, 0.02)
    g.tube(glass, [0.055, y(2) + 0.02, 0.24], [0.055, y(2) + 0.2, 0.24], 0.036, 0.036, 18)
    g.tube(steel, [0.055, y(2) + 0.2, 0.24], [0.055, y(2) + 0.27, 0.24], 0.012, 0.012, 12)
    bottle(g, -0.11, y(2), 0.2, 0x3b4046, 1.25)
    g.tube(steel, [-0.24, y(2), 0.17], [-0.24, y(2) + 0.24, 0.17], 0.034, 0.034, 24)
    g.tube(metal(0x8f9294), [-0.24, y(2) + 0.24, 0.17], [-0.24, y(2) + 0.31, 0.17], 0.03, 0.026, 24)
    g.lathe(steel, -0.29, 0.26, [[0.028, y(2)], [0.033, y(2) + 0.05], [0.029, y(2) + 0.05], [0.026, y(2) + 0.008]], 20)
    // milk in cartons, coffee, a crate
    for (let i = 0; i < 8; i++) {
      const u = -0.3 + (i % 4) * 0.066,
        z = 0.09 + Math.floor(i / 4) * 0.075
      g.box(plain(0xf4f6f7), u, y(1), z, u + 0.06, y(1) + 0.17, z + 0.066)
      g.box(plain(0x2f7ec2), u - 0.0005, y(1) + 0.1, z - 0.0005, u + 0.0605, y(1) + 0.145, z + 0.0668)
      g.tube(plain(0x2f7ec2), [u + 0.03, y(1) + 0.17, z + 0.033], [u + 0.03, y(1) + 0.183, z + 0.033], 0.012, 0.012, 12)
    }
    g.box(plain(0xb98f5c), 0.0, y(1), 0.05, 0.2, y(1) + 0.1, 0.3)
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) g.box(chalk, 0.005 + i * 0.04 + (j ? 0.02 : 0), y(1) + 0.02 + j * 0.035, 0.3, 0.022 + i * 0.04 + (j ? 0.02 : 0), y(1) + 0.05 + j * 0.035, 0.3008)
    jar(g, 0.25, y(1), 0.12, 0.042, 0.16, 0.8, 0x3a2418, metal(0x8a6a3c))
    jar(g, 0.25, y(1), 0.24, 0.042, 0.16, 0.7, 0x57381f, metal(0x8a6a3c))
    // water wrapped in pink film, a white box
    for (let i = 0; i < 6; i++) {
      const u = -0.27 + (i % 3) * 0.075,
        z = 0.1 + Math.floor(i / 3) * 0.08
      g.lathe(plain(0xc53a7c), u, z, [[0.034, y(0)], [0.036, y(0) + 0.15], [0.014, y(0) + 0.21], [0.014, y(0) + 0.235]], 14)
      g.tube(plain(0x6a2a5c), [u, y(0) + 0.235, z], [u, y(0) + 0.25, z], 0.016, 0.016, 12)
    }
    g.box(plain(0xdcdcd8), -0.02, y(0), 0.05, 0.3, y(0) + 0.24, 0.3)
    // oven gloves of sacking with red nets hang from the front posts
    for (const [u, z, t] of [[0.375, 0.29, half], [0.18, 0.345, 0.1], [0.3, 0.35, 0.3]]) {
      g.at(u, 1.38, z, t, () => {
        g.pipe(plain(0xd8342a), [[0, 0.08, 0], [0.01, 0.0, 0.01], [0.0, -0.05, 0.015]], 0.0025, 5)
        g.at(0, -0.16, 0.02, 0, () => g.cushion(silk(0x9a7a5c), -0.055, -0.13, -0.02, 0.055, 0.11, 0.025, 0.03))
        for (let i = 0; i < 6; i++) g.tube(plain(0xd8342a), [-0.055 + i * 0.022, -0.29, 0.048], [-0.045 + i * 0.018, -0.17, 0.05], 0.0018, 0.0018, 5)
        for (let i = 0; i < 4; i++) g.tube(plain(0xd8342a), [-0.055, -0.28 + i * 0.03, 0.049], [0.055, -0.275 + i * 0.03, 0.049], 0.0018, 0.0018, 5)
      })
    }
  })
  face(f, -0.6, STREET, Math.PI, g => {
    g.at(0, 2.02, 0, 0, () =>
      picture(g, 0.42, 0.56, plain(0xdfe6e4), z => {
        const r = rng(33),
          p = (c: number) => plain(c)
        for (let i = 0; i < 60; i++) dab(g, p([0xbfd2d3, 0x9fbdbf, 0xe9eeec, 0x7ea3a2, 0xd9cfd0, 0x5f8a80][i % 6]), (r() - 0.5) * 0.36, (r() - 0.5) * 0.48, 0.02 + 0.03 * r(), 0.012 + 0.016 * r(), r() * 3, z)
        for (let i = 0; i < 9; i++) stroke(g, p(i % 3 ? 0x2f3d42 : 0x4d7a72), Array.from({ length: 6 }, (_, k): [number, number] => [-0.19 + k * 0.075, -0.22 + i * 0.055 + 0.022 * Math.sin(k * 1.7 + i * 2)]), 0.006, z, 0.003)
        for (let i = 0; i < 12; i++) stroke(g, p(0x26343a), [[-0.17 + i * 0.03, 0.05 + 0.03 * Math.sin(i)], [-0.165 + i * 0.03, 0.12 + 0.04 * Math.sin(i * 2)]], 0.006, z, 0.002)
      }, graphite, 0.018)
    )
    plate(g, -0.31, 1.3, chalk, 0.03)
  }, 2)
  f.item(-1.6, STREET - 0.36, -1.16, STREET - 0.03, 0.74, g => {
    const x = -1.38,
      z = STREET - 0.2
    shell(g, enamel(0x17181b), x, z, [[0.15, 0.004, 0.115], [0.16, 0.02, 0.125], [0.195, 0.54, 0.15], [0.205, 0.55, 0.158], [0.205, 0.58, 0.158], [0.198, 0.585, 0.15]], 0.5, 48)
    // its lid swings
    const P: Vec3[] = []
    for (let j = 0; j <= 10; j++) for (let i = 0; i <= 12; i++) P.push([x - 0.185 + (0.37 * i) / 12, 0.585 + 0.15 * Math.sin((j / 10) * 3.1415) ** 0.7, z + 0.148 * Math.cos((j / 10) * 3.1416)])
    g.sheet(13, 11, P, () => thin(metal(0x8d9196)))
    for (const s of [-1, 1]) g.soft(graphite, x + s * 0.19 - 0.012, 0.56, z - 0.15, x + s * 0.19 + 0.012, 0.735, z + 0.15, 0.06)
  })
  // rubber band and bar for exercises in the doorway to the front room
  const y = 2.0,
    z = CORE.z1 - 0.05
  f.trim(-1.8, 2, z, g => {
    g.tube(black, [-2.535, y, z], [-1.785, y, z], 0.014, 0.014, 14)
    for (const x of [-2.53, -1.79]) g.tube(black, [x - 0.012, y, z], [x + 0.012, y, z], 0.028, 0.028, 18)
    const p = enamel(0xf0cf1c)
    g.pipe(p, [[-1.84, y + 0.012, z], [-1.852, y - 0.1, z + 0.022], [-1.85, 1.1, z + 0.016], [-1.846, 1.05, z], [-1.85, 1.1, z - 0.016], [-1.852, y - 0.1, z - 0.022], [-1.84, y + 0.012, z]], 0.0075, 8)
  })
}
