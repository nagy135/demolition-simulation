import type { Vec3 } from '../../../contracts'
import { rng } from '../../../math'
import { F, MAT, fbm, paint, shade, type Geo, type Paint } from '../../geo'
import { cctv } from './cctv'
import { Flat, black, chalk, digits, enamel, half, image, ivory, metal, plain, silk, steel, wood } from './kit'

const board = wood(0xc9a67a),
  upright = paint(MAT.GRAIN_Y, 0xc4a175),
  lit = (c: number) => paint(MAT.GLOW, c)

/** What the recorder shows: the yard from above, smaller pictures on two sides, one camera without a signal. */
function mosaic(g: Geo, x0: number, y0: number, x1: number, y1: number, z: number) {
  const gap = 0.0016,
    split = x0 + (x1 - x0) * 0.745,
    sill = y0 + (y1 - y0) * 0.27,
    wide = (x1 - x0) / 4,
    tall = (y1 - sill) / 2
  const show = ([a, b, c, d]: number[], n: number, eye: Vec3, target: Vec3, angle: number) => {
    const look = cctv(eye, target, angle, (c - a) / (d - b)),
      r = rng(n)
    image(g, MAT.GLOW, n, Math.round((n * (d - b)) / (c - a)), (u, v) => [a + (c - a) * u, b + (d - b) * v, z], (u, v) => {
      const e = 0.25 / n,
        four = [look(u - e, v - e), look(u + e, v - e), look(u - e, v + e), look(u + e, v + e)]
      return four[0].map((_, i) => (four.reduce((sum, c) => sum + c[i], 0) / 4) * (0.97 + 0.06 * r())) as Vec3
    })
    // the time in a corner
    digits(g, lit(0xf4f4f0), a + 0.006, d - 0.006 - n * 0.00005, z + 0.0002, n * 0.00005, '12:56')
  }
  show([x0, sill + gap, split - gap, y1], 170, [0.4, 8.4, 5.3], [0, 0, -2.4], 0.98)
  show([split + gap, sill + tall + gap, x1, y1], 58, [6.2, 3.4, 5.6], [-3, 0.4, -6], 1.05)
  show([split + gap, sill + gap, x1, sill + tall - gap], 58, [-6.6, 3.2, -4.6], [3, 1.2, 8], 1.05)
  show([x0, y0, x0 + wide - gap, sill - gap], 58, [8.4, 3, 6], [8.6, 0.6, -8], 0.95)
  show([x0 + wide + gap, y0, x0 + 2 * wide - gap, sill - gap], 58, [0, 4.2, -5.4], [-2, 0.4, -17], 1.05)
  for (let k = 0; k < 7; k++) g.box(lit(0xa08a3c), x0 + 2.3 * wide + k * 0.011, (y0 + sill) / 2, z, x0 + 2.3 * wide + 0.007 + k * 0.011, (y0 + sill) / 2 + 0.006, z + 0.0006, F.PZ)
  show([x0 + 3 * wide + gap, y0, x1, sill - gap], 58, [-7.9, 3.1, 8], [-6.5, 0.4, -5], 1)
}

/** Oak cabinet on the wall: the picture of the cameras, a flap with the controls of the house, a shelf with chargers and a door. */
export function monitor(f: Flat) {
  f.trim(2.9, 1.3, -4.9, g =>
    g.at(2.7, 0, -4.9, -half, () => {
      const w = 0.39,
        d = -0.23,
        t = 0.024,
        [foot, head] = [0.4, 2.19]
      // the case, open at the front
      for (const s of [-1, 1]) g.box(upright, Math.min(s * w, s * (w - t)), foot, d, Math.max(s * w, s * (w - t)), head, 0)
      for (const y of [foot, 1.145, 1.43, 1.612, head - t]) g.box(board, -w + t, y, d, w - t, y + t, -0.001)
      g.box(shade(board, 0.8), -w + t, 1.169, d, w - t, 1.43, d + 0.012)
      g.box(black, -w + t, 1.636, d, w - t, head - t, -0.06)
      // screen behind the edge of the case
      g.soft(black, -w + t + 0.002, 1.639, -0.06, w - t - 0.002, head - t - 0.002, -0.012, 0.006)
      g.box(enamel(0x08090b), -0.353, 1.732, -0.012, 0.353, 2.152, -0.0112, F.PZ)
      mosaic(g, -0.348, 1.737, 0.348, 2.147, -0.0108)
      g.box(metal(0x8f9498), 0.265, 1.672, -0.012, 0.33, 1.682, -0.0112, F.PZ)
      g.box(lit(0x4fb6ff), 0.335, 1.675, -0.012, 0.34, 1.68, -0.011, F.PZ)
      // flap with a picture tile and the control of the heating in its white frame
      g.box(board, -w + t + 0.003, 1.457, -0.022, w - t - 0.003, 1.609, -0.002)
      g.box(metal(0x6a6155), -0.343, 1.482, -0.002, -0.238, 1.587, 0.006)
      image(g, MAT.GLAZE, 26, 26, (u, v) => [-0.334 + 0.087 * u, 1.491 + 0.087 * v, 0.0066], (u, v) => {
        // a lamp behind blue glass
        const warm = Math.exp(-(((u - 0.55) / 0.2) ** 2) - ((v - 0.5) / 0.26) ** 2),
          k = fbm(u * 7, v * 7, 3)
        return [0.1 + 0.9 * warm, 0.2 + 0.42 * warm + 0.16 * k * (1 - warm), (0.36 + 0.4 * k) * (1 - warm) + 0.14 * warm]
      })
      g.soft(ivory, 0.19, 1.418, 0, 0.388, 1.612, 0.02, 0.006)
      g.box(black, 0.207, 1.468, 0.02, 0.371, 1.595, 0.0206, F.PZ)
      for (const [y, h, c] of [[1.472, 0.045, 0x8b9196], [1.517, 0.03, 0xb7bcc0], [1.547, 0.044, 0xd5dadd]]) g.box(lit(c), 0.211, y, 0.0206, 0.367, y + h, 0.0211, F.PZ)
      digits(g, lit(0x2c3338), 0.222, 1.556, 0.0212, 0.026, '21:5')
      // sockets, a plug and leads on the shelf
      const back = d + 0.012
      for (const y of [1.235, 1.315]) {
        g.soft(chalk, -0.35, y, back, -0.274, y + 0.076, back + 0.011, 0.004)
        g.tube(shade(chalk, 0.72), [-0.312, y + 0.038, back + 0.0105], [-0.312, y + 0.038, back + 0.0125], 0.021, 0.021, 22)
      }
      g.soft(ivory, -0.333, 1.25, back + 0.01, -0.291, 1.298, back + 0.05, 0.006)
      const lead = (c: Paint, k: number, x: number, z: number, n: number) => {
        const r = rng(k)
        const points: Vec3[] = [[-0.312, 1.25, back + 0.045], [-0.318, 1.195, back + 0.06], [-0.29, 1.174, back + 0.07]]
        for (let i = 0; i < n; i++) points.push([x + (0.03 + 0.03 * r()) * Math.cos(i * 1.1) * 1.7, 1.1735 + 0.0016 * (i % 5) + 0.004 * r(), z + (0.02 + 0.02 * r()) * Math.sin(i * 1.1)])
        points.push([x + 0.13, 1.1735, z + 0.03])
        g.pipe(c, points, 0.0022, 6)
        g.soft(c, x + 0.125, 1.1695, z + 0.025, x + 0.15, 1.178, z + 0.037, 0.002)
      }
      lead(black, 5, -0.13, -0.1, 24)
      lead(ivory, 8, -0.2, -0.075, 15)
      g.soft(ivory, -0.345, 1.1695, -0.07, -0.285, 1.19, -0.025, 0.006)
      g.soft(black, 0.02, 1.1695, -0.15, 0.13, 1.181, -0.08, 0.004)
      // the door with its round lock
      g.box(plain(0x2c2119), -w + t, foot + t, -0.04, w - t, 1.145, -0.024)
      g.box(upright, -w + t + 0.003, foot + t + 0.003, -0.023, w - t - 0.003, 1.142, -0.002)
      g.tube(steel, [-0.29, 1.065, -0.002], [-0.29, 1.065, 0.003], 0.024, 0.022, 28)
      g.tube(plain(0x3a3632), [-0.29, 1.065, 0.003], [-0.29, 1.065, 0.0036], 0.013, 0.013, 20)
      // access point on the wall above
      g.at(-0.19, 2.33, d, 0, () => {
        g.tube(ivory, [0, 0, 0], [0, 0, 0.022], 0.092, 0.096, 40)
        g.tube(ivory, [0, 0, 0.022], [0, 0, 0.034], 0.096, 0.07, 40)
        g.tube(lit(0xbfe2ff), [0, 0, 0.034], [0, 0, 0.0345], 0.012, 0.012, 20)
      })
    }),
  )
}

/** The dog's bed: a quilted rim around a cushion, lower where the dog gets in. */
export function basket(f: Flat, x: number, z: number, w: number, d: number) {
  f.trim(x, 0.1, z, g =>
    g.thing(() =>
      g.at(x, 0, z, 0, () => {
        const n = 44,
          outer = silk(0x242a3c),
          plush = silk(0xb3a28f),
          points: Vec3[] = [],
          // across the rim: out from the middle of the edge, and up
          section: [number, number][] = [[0.0, 0.006], [0.052, 0.03], [0.066, 0.1], [0.05, 0.17], [0.018, 0.2], [-0.022, 0.19], [-0.05, 0.15], [-0.056, 0.09], [-0.05, 0.05]]
        for (const [out, up] of section)
          for (let i = 0; i <= n; i++) {
            const a = (i / n) * 6.2832,
              [c, s] = [Math.cos(a), -Math.sin(a)],
              k = (Math.abs(c) ** 3.4 + Math.abs(s) ** 3.4) ** (-1 / 3.4),
              dip = 1 - 0.36 * Math.exp(-(((i / n - 0.5) * 6) ** 2)),
              puff = 1 + 0.05 * Math.sin(i * 2.1)
            points.push([c * k * (w / 2 - 0.066) + c * out * puff, up * (up > 0.06 ? dip * puff : 1), s * k * (d / 2 - 0.066) + s * out * puff])
          }
        g.sheet(n + 1, section.length, points, (_, j) => (j < 3 ? outer : plush), (_, j) => (j < 2 ? 0.7 : j > 6 ? 0.66 : 1))
        g.cushion(silk(0xa08d79), -w / 2 + 0.095, 0.01, -d / 2 + 0.095, w / 2 - 0.095, 0.075, d / 2 - 0.095, 0.03, 0.75)
      }),
    ),
  )
}
