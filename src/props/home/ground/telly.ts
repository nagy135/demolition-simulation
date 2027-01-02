import { FLUE, HEIGHT, LIGHT, REAR, SPINE, TELLY, windows } from './plan'
import {
  F, black, bottle, brown, cable, chalk, curtain, dab, enamel, face, glass, graphite, half, LIT, heap, hung, metal, oakTone, pad, papers, picture, pile, plain, planks, plate, ribs, rng, rod, shade, sill, silk, socket, stand, steel, stroke, thin, tin, wood,
  type Flat, type Geo, type Vec3,
} from './parts'
import { JOINT, TIMBER } from './entry'

// The room behind the vestibule: television and records, a bed below the window, weights in the corner.

const EAST = TELLY - 0.06,
  WEST = SPINE.x1,
  STREET = LIGHT

/** how far the seats, the bed and the weights stand clear of the thicker wall to the kitchen */
const CLEAR = 0.08
export function telly(f: Flat) {
  television(f)
  shelf(f)
  corner(f)
  f.shifted(0, () => weights(f), CLEAR / 2)
  // poster of a film over the chimney's shoulder, the thermostat round its edge
  face(f, 1.34, STREET, Math.PI, g => {
    g.at(0, 1.78, 0, 0, () =>
      picture(g, 0.74, 0.5, plain(0x1b1a1c), z => {
        const p = (c: number) => plain(c)
        // two dark figures before a crowd, letters in yellow
        const r = rng(12)
        for (let i = 0; i < 46; i++) dab(g, p([0x4b4038, 0x6e5a48, 0x2e2b2f, 0x8c7560][i % 4]), (r() - 0.5) * 0.7, -0.06 + r() * 0.2, 0.012 + 0.014 * r(), 0.014, r() * 3, z)
        dab(g, p(0xe9e3d8), -0.2, 0.02, 0.075, 0.15, 0.12, z, 9)
        dab(g, p(0xc99c7c), -0.19, 0.17, 0.028, 0.036, 0, z, 9)
        dab(g, p(0x17161a), -0.19, 0.195, 0.034, 0.022, 0, z, 9)
        stroke(g, p(0xd9d3c8), [[-0.14, 0.1], [-0.05, 0.16], [0.0, 0.13]], 0.04, z, 0.02)
        dab(g, p(0x0e0e11), 0.19, -0.06, 0.09, 0.15, -0.1, z, 9)
        dab(g, p(0xb78b6c), 0.17, 0.1, 0.028, 0.035, 0, z, 9)
        dab(g, p(0x3c2a20), 0.17, 0.125, 0.034, 0.024, 0, z, 9)
        stroke(g, p(0x0e0e11), [[0.12, -0.02], [0.03, 0.02], [-0.02, 0.0]], 0.045, z, 0.02)
        for (let i = 0; i < 7; i++) g.box(p(0xe7b13a), -0.33 + i * 0.042, -0.205 + (i % 3) * 0.004, z + 0.0004, -0.3 + i * 0.042, -0.155, z + 0.0008, F.PZ)
      }, graphite, 0.03)
    )
  })
  face(f, FLUE[2], -4.82, half, g => {
    g.soft(plain(0x8c8f92), -0.045, 1.44, 0, 0.03, 1.54, 0.024, 0.005)
    g.soft(chalk, 0.03, 1.45, 0, 0.055, 1.53, 0.024, 0.005)
    g.tube(black, [0.078, 1.5, 0], [0.078, 1.5, 0.03], 0.016, 0.014, 14)
  })
  for (const [x, z] of [[0.95, -5.75], [2.45, -5.75], [0.95, -6.9], [2.45, -6.9], [0.95, -8.0], [2.45, -8.0]] as const)
    f.trim(x, 2.7, z, g => {
      g.tube(steel, [x, HEIGHT - 0.008, z], [x, HEIGHT + 0.002, z], 0.044, 0.047, 18)
      g.tube(LIT, [x, HEIGHT - 0.0105, z], [x, HEIGHT - 0.0075, z], 0.031, 0.031, 16)
    })
  // the vacuum cleaner on its round
  f.item(1.79, -6.9, 2.11, -6.58, 0.1, g => {
    g.lathe(graphite, 1.95, -6.74, [[0.15, 0.012], [0.165, 0.02], [0.168, 0.07], [0.16, 0.084], [0, 0.085]], 40)
    g.tube(enamel(0x36363b), [1.95, 0.085, -6.74], [1.95, 0.099, -6.74], 0.042, 0.04, 24)
    g.box(enamel(0xb23a36), 1.98, 0.0852, -6.66, 2.0, 0.0862, -6.63)
    g.pipe(shade(graphite, 1.8), Array.from({ length: 33 }, (_, i): Vec3 => [1.95 + 0.135 * Math.cos(i * 0.1964), 0.0846, -6.74 + 0.135 * Math.sin(i * 0.1964)]), 0.0016, 4)
  })
  planks(f, [WEST, REAR, TELLY, STREET], 0.155, 0.62, TIMBER, 0.0024, JOINT, 47, 0.17, -0.005, 0.3)
}

function television(f: Flat) {
  const oak = oakTone
  // cabinet with a slot for boxes above one wide drawer
  stand(f, EAST, -6.98, -half, [-0.56, 0.5], [0, 0.44], 0.6, g => {
    g.box(shade(oak, 0.8), -0.53, 0.06, 0.005, 0.47, 0.33, 0.4)
    for (const u of [-0.55, 0.45]) g.box(oak, u, 0.0, 0.0, u + 0.04, 0.565, 0.42)
    g.soft(oak, -0.57, 0.565, 0, 0.51, 0.596, 0.45, 0.006)
    g.box(shade(oak, 0.35), -0.51, 0.34, 0.01, 0.45, 0.565, 0.02)
    g.box(oak, -0.51, 0.33, 0.01, 0.45, 0.352, 0.415)
    g.box(oak, -0.507, 0.075, 0.4, 0.447, 0.325, 0.42)
    for (const [a, b, c, d] of [[-0.507, 0.075, 0.447, 0.115], [-0.507, 0.285, 0.447, 0.325], [-0.507, 0.115, -0.46, 0.285], [0.4, 0.115, 0.447, 0.285]]) g.box(oak, a, b, 0.42, c, d, 0.428)
    for (const u of [-0.27, 0.21]) g.globe(enamel(0x6a4a30), u, 0.2, 0.434, 0.014)
    g.soft(graphite, -0.4, 0.352, 0.12, -0.06, 0.4, 0.37, 0.004)
    g.box(shade(graphite, 1.7), -0.36, 0.366, 0.37, -0.2, 0.372, 0.3706)
    g.soft(graphite, 0.05, 0.352, 0.16, 0.3, 0.385, 0.36, 0.004)
  })
  stand(f, EAST, -6.98, -half, [-0.52, 0.46], [0.05, 0.4], 1.08, g => {
    const y = 0.597
    // turntable with papers on its lid
    g.soft(wood(0xa8713f), -0.22, y, 0.06, 0.2, y + 0.06, 0.39, 0.006)
    g.tube(graphite, [-0.05, y + 0.06, 0.22], [-0.05, y + 0.078, 0.22], 0.148, 0.148, 44)
    for (const r of [0.13, 0.11, 0.09, 0.07]) g.pipe(shade(graphite, 1.5), Array.from({ length: 41 }, (_, i): Vec3 => [-0.05 + r * Math.cos(i * 0.157), y + 0.0785, 0.22 + r * Math.sin(i * 0.157)]), 0.0008, 4)
    g.tube(enamel(0xb23f34), [-0.05, y + 0.078, 0.22], [-0.05, y + 0.0796, 0.22], 0.045, 0.045, 24)
    g.pipe(steel, [[0.15, y + 0.1, 0.12], [0.14, y + 0.1, 0.2], [0.08, y + 0.095, 0.3], [0.05, y + 0.088, 0.31]], 0.004, 8)
    g.tube(steel, [0.15, y + 0.06, 0.12], [0.15, y + 0.106, 0.12], 0.017, 0.015, 16)
    for (const [a, b, c, d] of [[-0.215, 0.065, 0.195, 0.068], [-0.215, 0.382, 0.195, 0.385], [-0.215, 0.068, -0.212, 0.382], [0.192, 0.068, 0.195, 0.382]]) g.box(glass, a, y + 0.066, b, c, y + 0.15, d)
    g.box(glass, -0.215, y + 0.15, 0.065, 0.195, y + 0.153, 0.385)
    papers(g, -0.02, y + 0.154, 0.22, 5, 8, 0.29)
    // speakers: black cloth in front, wood at the sides
    for (const u of [-0.33, 0.36]) {
      g.box(wood(0xc58a4e), u - 0.075, y, 0.1, u + 0.075, y + 0.245, 0.28)
      g.box(silk(0x161618), u - 0.069, y + 0.006, 0.28, u + 0.069, y + 0.239, 0.29)
    }
    // the globe on a block of old timber
    const u = -0.455
    g.tube(wood(0x8a5a30), [u, y, 0.2], [u, y + 0.2, 0.2], 0.062, 0.062, 8)
    g.tube(shade(wood(0x8a5a30), 1.25), [u, y + 0.2, 0.2], [u, y + 0.203, 0.2], 0.06, 0.06, 8)
    g.tube(wood(0x5b3a22), [u, y + 0.203, 0.2], [u, y + 0.225, 0.2], 0.05, 0.035, 18)
    globe(g, u, y + 0.355, 0.2, 0.125)
  }, 0.6)
  // the screen, turned a little on its arm, and what hangs down from it
  stand(f, EAST, -7.0, -half, [-0.66, 0.66], [0.02, 0.2], 1.98, g => {
    g.box(graphite, -0.1, 1.38, 0.0, 0.1, 1.72, 0.02)
    g.tube(graphite, [0, 1.55, 0.02], [0.02, 1.55, 0.12], 0.02, 0.02, 10)
    g.at(0, 1.56, 0.13, 0.045, () => {
      g.box(graphite, -0.4, -0.2, -0.03, 0.4, 0.22, 0)
      g.soft(enamel(0x121215), -0.655, -0.37, -0.012, 0.655, 0.37, 0.022, 0.004)
      g.box(enamel(0x0a0b0f), -0.647, -0.355, 0.022, 0.647, 0.362, 0.0228)
      g.box(steel, -0.03, -0.366, 0.022, 0.03, -0.36, 0.0232)
    }, 1, 0, 0.05)
    cable(g, [[0.1, 1.24, 0.06], [0.05, 1.12, 0.02], [0.18, 0.95, 0.012], [0.24, 0.7, 0.012], [0.22, 0.61, 0.02]], 0.0045)
    cable(g, [[0.36, 1.24, 0.05], [0.3, 1.16, 0.014], [0.06, 1.1, 0.012]], 0.003)
    cable(g, [[-0.1, 1.24, 0.05], [0.02, 1.1, 0.02], [0.2, 0.9, 0.014]], 0.003)
  }, 1.1, 'sheet')
  face(f, EAST, -7.64, -half, g => plate(g, 0, 1.14))
  face(f, EAST, -6.33, -half, g => plate(g, 0, 1.12))
  face(f, EAST, -5.65, -half, g => {
    g.tube(chalk, [-0.42, 2.42, 0], [-0.42, 2.42, 0.03], 0.055, 0.05, 24)
    g.tube(enamel(0x9a8fd0), [-0.42, 2.42, 0.03], [-0.42, 2.42, 0.034], 0.02, 0.018, 16)
  }, 2.4)
}

/** An old globe: pale seas, continents in ochre, a brass bow. */
export function globe(g: Geo, x: number, y: number, z: number, r: number) {
  const n = 40,
    m = 24,
    P: Vec3[] = []
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      const a = (i * 6.2832) / n,
        b = (j / m - 0.5) * 3.1416
      P.push([x + r * Math.cos(b) * Math.cos(a), y + r * Math.sin(b), z - r * Math.cos(b) * Math.sin(a)])
    }
  const land = [plain(0xd99a4c), plain(0xc97c3e), plain(0xe3c07a)],
    sea = plain(0xeadfc0)
  g.sheet(n + 1, m + 1, P, (i, j) => {
    const a = (i * 6.2832) / n,
      b = (j / m - 0.5) * 3.1416,
      v = Math.sin(a * 2 + 0.6) * Math.cos(b * 1.7 - 0.5) + 0.55 * Math.sin(a * 3 - b * 4 + 1) + 0.35 * Math.sin(a * 7 + b * 5)
    return v > 0.52 && Math.abs(b) < 1.3 ? land[(i + j * 3) % 3] : sea
  })
  const brass = metal(0xc9a45c)
  g.pipe(brass, Array.from({ length: 17 }, (_, i): Vec3 => [x + (r + 0.012) * Math.sin(0.35 + i * 0.196), y - (r + 0.012) * Math.cos(0.35 + i * 0.196), z]), 0.004, 6)
  g.tube(brass, [x, y - r - 0.03, z], [x + 0.02, y - r * 0.98, z], 0.009, 0.006, 10)
  g.tube(wood(0x6a4126), [x - 0.01, y + r, z], [x - 0.012, y + r + 0.022, z], 0.012, 0.006, 10)
}

function shelf(f: Flat) {
  const p = wood(0x5e3018),
    levels = [0.08, 0.42, 0.76, 1.08, 1.44, 1.8]
  stand(f, 3.08, STREET, Math.PI, [-0.35, 0.34], [0, 0.3], 1.94, g => {
    for (const u of [-0.345, 0.31]) {
      g.box(p, u, 0, 0.004, u + 0.026, 1.93, 0.27)
      // the front edge was sawn in waves
      for (let i = 0; i < 6; i++) g.soft(p, u, 0.04 + i * 0.32, 0.26, u + 0.026, 0.3 + i * 0.32, 0.292, 0.01)
    }
    for (const y of levels) {
      g.rnd = (y * 91) & 255
      g.box(shade(p, 1.25), -0.32, y - 0.02, 0.004, 0.31, y, 0.265)
    }
    g.rnd = 128
    const r = rng(66)
    // boots and bags at the foot
    g.at(-0.12, levels[0], 0.14, 0.2, () => heap(g, 0x20242b, 0.36, 0.2, 0.2, 2))
    g.at(0.18, levels[0], 0.15, 0, () => heap(g, 0xc2cf3a, 0.14, 0.12, 0.16, 4))
    g.at(0.16, levels[1], 0.14, 0, () => heap(g, 0x1b1c20, 0.26, 0.2, 0.2, 7))
    g.box(plain(0xe9dfc9), -0.28, levels[1], 0.06, 0.0, levels[1] + 0.16, 0.24)
    g.globe(plain(0x3a3a3c), -0.14, levels[1] + 0.09, 0.24, 0.012)
    // a flask, tape, cables, an orange torch
    bottle(g, 0.2, levels[2], 0.12, 0x18191c, 1.15)
    bottle(g, 0.11, levels[2], 0.09, 0x2b3a5a, 1)
    g.at(-0.12, levels[2], 0.13, 0.1, () => heap(g, 0x141417, 0.24, 0.1, 0.18, 9))
    g.tube(enamel(0xf0741e), [-0.26, levels[2] + 0.03, 0.2], [-0.1, levels[2] + 0.03, 0.235], 0.022, 0.028, 16)
    g.tube(enamel(0xe6c229), [0.02, levels[2], 0.22], [0.02, levels[2] + 0.03, 0.22], 0.042, 0.042, 22)
    // keys, a glass, a green reel
    g.at(0.12, levels[3], 0.13, 0, () => heap(g, 0x1d1d20, 0.24, 0.14, 0.18, 1))
    g.tube(chalk, [-0.05, levels[3], 0.2], [-0.05, levels[3] + 0.006, 0.2], 0.06, 0.06, 24)
    g.tube(glass, [-0.22, levels[3], 0.12], [-0.22, levels[3] + 0.13, 0.12], 0.034, 0.036, 18)
    g.tube(enamel(0x3f8f58), [-0.14, levels[3], 0.2], [-0.14, levels[3] + 0.028, 0.2], 0.03, 0.03, 18)
    // little boxes, a jar, screws
    g.box(plain(0xa62d28), 0.02, levels[4], 0.1, 0.22, levels[4] + 0.05, 0.24)
    g.box(plain(0x7a4a2c), -0.24, levels[4], 0.08, -0.04, levels[4] + 0.075, 0.23)
    g.box(chalk, -0.2, levels[4] + 0.075, 0.1, -0.08, levels[4] + 0.095, 0.21)
    for (let i = 0; i < 5; i++) tin(g, 0.24 - i * 0.055, levels[4] + (i % 2 ? 0.05 : 0), i % 2 ? 0.17 : 0.06, 0.021, 0.05 + 0.02 * r(), [0xf0ece0, 0xc98a3c, 0xe9e2cf, 0x5a7d8c, 0x2c2c30][i], 0x2c2c30)
    // a camera bag and a radio on the very top
    g.soft(silk(0x1c1c1f), -0.28, levels[5], 0.05, -0.06, levels[5] + 0.12, 0.24, 0.03)
    g.soft(graphite, 0.0, levels[5], 0.08, 0.14, levels[5] + 0.09, 0.22, 0.006)
    g.at(0.23, levels[5], 0.14, 0.4, () => heap(g, 0x2a2523, 0.14, 0.08, 0.16, 3))
  })
}

function corner(f: Flat) {
  // west wall: the switch beside the kitchen door, the bird
  face(f, WEST, -6.62, half, g => plate(g, 0, 1.24))
  face(f, WEST, -7.32, half, g =>
    g.at(0, 1.68, 0, 0, () =>
      picture(g, 0.62, 0.44, plain(0x8a5a48), z => {
        const r = rng(4),
          p = (c: number) => plain(c)
        for (let i = 0; i < 40; i++) dab(g, p([0x8f5f4c, 0x7a4a3e, 0xa4735c, 0x94644f][i % 4]), (r() - 0.5) * 0.52, (r() - 0.5) * 0.34, 0.05, 0.035, r() * 3, z)
        for (const [u, w] of [[-0.25, 0.035], [-0.2, 0.02], [0.2, 0.05]]) stroke(g, p(0x5b3129), [[u, 0.215], [u + 0.01, 0], [u - 0.004, -0.215]], w, z, w)
        stroke(g, p(0x4a2b22), [[-0.04, 0.02], [0.08, 0.06], [0.2, 0.17], [0.27, 0.2]], 0.022, z, 0.01)
        dab(g, p(0xd2632c), 0.1, 0.0, 0.062, 0.075, 0.5, z, 11)
        dab(g, p(0xe88a4a), 0.095, -0.02, 0.04, 0.05, 0.5, z, 10)
        dab(g, p(0x54382e), 0.135, 0.045, 0.045, 0.052, 0.7, z, 10)
        dab(g, p(0xd2632c), 0.085, 0.075, 0.034, 0.03, 0, z, 10)
        dab(g, p(0x121214), 0.075, 0.083, 0.006, 0.006, 0, z, 8)
        stroke(g, p(0x2c211e), [[0.056, 0.078], [0.03, 0.07]], 0.01, z, 0.002)
      })
    )
  )
  f.shifted(0, () => seats(f), CLEAR)
  bed(f)
}

function seats(f: Flat) {
  // wing chair in ribbed green with a blanket thrown into it
  const green = silk(0x2c2f24)
  f.item(0.08, -7.66, 0.92, -6.84, 1.02, g =>
    g.at(0.46, 0, -7.24, half - 0.18, () => {
      const rib = (i: number) => shade(green, i % 2 ? 0.82 : 1.06)
      g.box(shade(green, 0.7), -0.33, 0.12, -0.3, 0.33, 0.3, 0.33)
      for (const u of [-0.28, 0.28]) for (const z of [-0.26, 0.28]) g.tube(brown, [u, 0, z], [u, 0.13, z], 0.018, 0.026, 10)
      g.at(0, 0.38, 0.06, 0, () => pad(g, rib, 0.56, 0.2, 0.62, 0.3))
      g.at(0, 0.72, -0.27, 0, () => pad(g, rib, 0.62, 0.68, 0.2, 0.34), 1, 0, -0.16)
      for (const s of [-1, 1]) {
        g.at(s * 0.34, 0.45, 0.05, 0, () => pad(g, rib, 0.15, 0.32, 0.72, 0.42))
        g.at(s * 0.33, 0.8, -0.18, s * 0.25, () => pad(g, rib, 0.12, 0.44, 0.3, 0.45))
      }
      g.at(0.05, 0.47, 0.12, 0.4, () => heap(g, 0x3a2a24, 0.5, 0.17, 0.44, 6))
      g.at(-0.1, 0.5, 0.36, 0, () => hung(g, silk(0x3a2a24), 0.3, 0.3, 0.26, 3, 0.02))
      g.soft(plain(0x7fae3c), 0.02, 0.6, 0.18, 0.1, 0.625, 0.23, 0.006)
      g.at(0.02, 0.24, 0.37, 0, () => hung(g, ((i: number, j: number) => thin(silk((i * 7 + j * 5) % 3 ? 0xe9e6de : 0x2b2b2d))) as never, 0.5, 0.17, 0.5, 5, 0.006))
    })
  )
  // low table of teak with a shelf for papers
  f.item(1.02, -7.68, 1.46, -6.72, 0.5, g =>
    g.at(1.24, 0, -7.2, half + 0.05, () => {
      const teak = wood(0x8c4a20)
      g.soft(teak, -0.47, 0.465, -0.21, 0.47, 0.492, 0.21, 0.006)
      for (let i = 0; i < 3; i++) g.box(shade(teak, 0.7), -0.468, 0.4921, -0.1 + i * 0.1, 0.468, 0.4925, -0.098 + i * 0.1)
      for (const s of [-1, 1])
        for (const t of [-1, 1]) g.tube(teak, [s * 0.37, 0.465, t * 0.15], [s * 0.44, 0, t * 0.18], 0.019, 0.012, 12)
      for (let i = 0; i < 6; i++) g.box(teak, -0.38, 0.22, -0.145 + i * 0.05, 0.38, 0.232, -0.115 + i * 0.05)
      for (const s of [-1, 1]) g.tube(teak, [s * 0.4, 0.215, -0.15], [s * 0.4, 0.215, 0.15], 0.009, 0.009, 8)
      papers(g, -0.08, 0.234, 0, 9, 23, 0.28)
      pile(g, 0.22, 0.234, 0.0, 3, 5)
    })
  )
}

function bed(f: Flat) {
  const [a, low, e] = windows.bed,
    mid = (a + e) / 2,
    w = (e - a) / 2
  face(f, mid, REAR, 0, g => {
    sill(g, -w, w, low, 0.14)
    ribs(g, -w - 0.12, w + 0.18, 0.14, 0.72)
    rod(g, -w - 0.32, w + 0.3, 2.46, 0.11)
    const cream = silk(0xe6d8c2)
    curtain(g, cream, -w - 0.2, -w + 0.12, 0.8, 2.45, 0.11, 0.12)
    curtain(g, shade(cream, 1.04), -w + 0.02, -w + 0.17, 0.84, 2.45, 0.135, -0.18)
    g.tube(glass, [-0.06, low, 0.06], [-0.06, low + 0.17, 0.06], 0.032, 0.032, 18)
    g.tube(chalk, [-0.06, low + 0.004, 0.06], [-0.06, low + 0.1, 0.06], 0.028, 0.028, 16)
    cable(g, [[0.02, 0.72, 0.1], [0.1, 0.62, 0.12], [0.06, 0.5, 0.13]], 0.003, chalk)
  })
  f.shifted(0, () => frame(f), CLEAR)
}

/** Black bed along the wall; branches in black on the cream cover. */
function frame(f: Flat) {
  f.item(0.06, -8.52, 1.56, -7.72, 0.44, g => {
    const wood0 = enamel(0x1b1a1c)
    for (const [x, z] of [[0.1, -8.5], [1.5, -8.5], [0.1, -7.78], [1.5, -7.78]]) g.box(wood0, x, 0, z, x + 0.045, 0.3, z + 0.045)
    g.box(wood0, 0.08, 0.16, -8.51, 1.555, 0.3, -7.73)
    const cream = silk(0xeadcc4),
      ink = silk(0x25262a),
      pale = silk(0xf4efe6)
    g.soft(pale, 0.1, 0.28, -8.49, 1.53, 0.37, -7.75, 0.04)
    const X0 = 0.09,
      Z0 = -8.5,
      U = 1.45,
      V = 0.76,
      drop = 0.2,
      n = 116,
      m = 78
    const P: Vec3[] = []
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const u = (i / n) * (U + drop),
          v = (1 - j / m) * (V + drop),
          ou = Math.max(0, u - U),
          ov = Math.max(0, v - V),
          wave = 0.012 * Math.sin(u * 9 + v * 5) + 0.008 * Math.sin(v * 17 - u * 6)
        P.push([X0 + Math.min(u, U) + (ou ? 0.02 + 0.01 * Math.sin(v * 22) : 0), 0.392 + (ou || ov ? 0 : wave) - (ou + ov) * 0.92, Z0 + Math.min(v, V) + (ov ? 0.02 + 0.012 * Math.sin(u * 20) : 0)])
      }
    const twig = (u: number, v: number) => {
      // boughs that part from a stem running along the bed
      let d = 9
      for (let k = 0; k < 7; k++) {
        const c = 0.1 + k * 0.21,
          s = k % 2 ? 1 : -1,
          t = u - c
        if (t > 0 && t < 0.5) d = Math.min(d, Math.abs(v - 0.24 - 0.05 * Math.sin(u * 7) - s * t * (0.55 + 0.1 * k) * (0.7 + 0.5 * Math.sin(t * 11 + k))) + t * 0.006)
      }
      return Math.min(d, Math.abs(v - 0.24 - 0.05 * Math.sin(u * 7)) - 0.006)
    }
    g.sheet(n + 1, m + 1, P, (i, j) => {
      const u = (i / n) * (U + drop),
        v = (1 - j / m) * (V + drop)
      if (v > 0.68 && v < 0.75) return thin(ink)
      if (v >= 0.75) return thin(pale)
      return thin(twig(u, v) < 0.0085 ? ink : cream)
    }, (i, j) => 0.88 + 0.12 * Math.sin(i * 0.5 + j * 0.4))
    // headboard: three slats leaning against the wall
    g.at(0.09, 0.3, -8.12, 0, () => {
      for (let i = 0; i < 3; i++) g.box(wood0, -0.03, 0.02 + i * 0.13, -0.38, -0.008, 0.13 + i * 0.13, 0.38)
      for (const z of [-0.36, 0.34]) g.box(wood0, -0.032, -0.3, z, 0.0, 0.42, z + 0.03)
    }, 1, 0.12)
    g.soft(silk(0xd8cbb4), 0.14, 0.38, -8.42, 0.44, 0.5, -7.92, 0.05)
  })
}

function weights(f: Flat) {
  const frame = enamel(0xeceae2),
    iron = enamel(0x2b3f4c)
  f.item(1.6, -8.6, 2.74, -8.28, 1.02, g => {
    for (const x of [1.82, 2.34]) {
      g.box(frame, x, 0, -8.44, x + 0.03, 0.93, -8.41)
      g.box(frame, x, 0, -8.6, x + 0.03, 0.03, -8.28)
      g.tube(frame, [x + 0.015, 0.93, -8.425], [x + 0.015, 0.97, -8.385], 0.009, 0.009, 8)
      g.tube(frame, [x + 0.015, 0.93, -8.425], [x + 0.015, 0.98, -8.455], 0.009, 0.009, 8)
      g.box(frame, x + 0.004, 0.5, -8.44, x + 0.026, 0.52, -8.3)
    }
    for (const y of [0.3, 0.62]) g.box(frame, 1.85, y, -8.437, 2.34, y + 0.025, -8.413)
    g.tube(graphite, [1.6, 0.955, -8.42], [2.74, 0.955, -8.42], 0.0125, 0.0125, 14)
    for (const x of [1.68, 2.64]) {
      g.tube(iron, [x - 0.014, 0.955, -8.42], [x + 0.014, 0.955, -8.42], 0.105, 0.105, 36)
      g.tube(shade(iron, 0.7), [x - 0.017, 0.955, -8.42], [x + 0.017, 0.955, -8.42], 0.04, 0.04, 20)
      for (const s of [-1, 1]) g.tube(steel, [x + s * 0.018, 0.955, -8.42], [x + s * 0.042, 0.955, -8.42], 0.022, 0.022, 14)
    }
  })
  f.item(1.95, -8.26, 2.21, -7.12, 0.54, g => {
    const red = enamel(0xb3202a)
    g.soft(red, 1.95, 0.45, -8.25, 2.21, 0.535, -7.13, 0.03)
    g.box(shade(red, 0.4), 1.965, 0.435, -8.235, 2.195, 0.452, -7.145)
    for (const z of [-8.16, -7.25]) {
      for (const x of [1.975, 2.16]) g.box(frame, x, 0, z, x + 0.026, 0.44, z + 0.026)
      for (const y of [0.02, 0.41]) g.box(frame, 1.99, y, z, 2.17, y + 0.024, z + 0.024)
    }
    for (const x of [1.976, 2.16]) g.box(frame, x, 0.41, -8.15, x + 0.024, 0.434, -7.24)
    g.tube(steel, [2.08, 0.03, -8.1], [2.08, 0.06, -7.25], 0.011, 0.011, 10)
  })
  f.item(1.62, -8.05, 1.9, -7.72, 0.16, g => {
    for (const [z, t] of [[-7.95, 0.2], [-7.8, -0.3]])
      g.at(1.76, 0.062, z, t, () => {
        g.tube(steel, [-0.14, 0, 0], [0.14, 0, 0], 0.012, 0.012, 12)
        for (const u of [-0.095, 0.095]) for (const k of [0, 1]) g.tube(graphite, [u - 0.012 + k * Math.sign(u) * 0.022, 0, 0], [u + 0.01 + k * Math.sign(u) * 0.022, 0, 0], 0.06 - k * 0.012, 0.06 - k * 0.012, 24)
      })
  })
  face(f, 2.4, REAR, 0, g => {
    socket(g, 0.1, 0.32)
    g.globe(steel, -0.55, 1.75, 0.004, 0.006)
  })
}
