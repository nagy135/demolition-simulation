import type { Vec3 } from '../../../contracts'
import { shade, type Geo, type Paint } from '../../geo'
import { black } from './kit'

/** A square cushion standing in the plane of x and y, its middle at the origin: pointed corners, edges drawn in between
 *  them. With `knobs` it is knitted from thick wool, so many bobbles along each side. */
export function pillow(g: Geo, p: Paint, size: number, deep: number, knobs = 0) {
  const n = knobs ? knobs * 5 : 22,
    s = size / 2,
    bobble = (t: number) => Math.abs(Math.sin(((t + 1) / 2) * Math.PI * knobs)) ** 0.7
  for (const side of [1, -1]) {
    const points: Vec3[] = [],
      low: number[] = []
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const u = ((i / n) * 2 - 1) * side,
          v = (j / n) * 2 - 1,
          full = ((1 - Math.abs(u) ** 3.2) * (1 - Math.abs(v) ** 3.2)) ** 0.62,
          k = knobs ? bobble(u) * bobble(v) : 0
        points.push([
          u * s * (1 - 0.09 * (1 - v * v)),
          v * s * (1 - 0.09 * (1 - u * u)),
          side * (full * (deep / 2) * (1 + 0.05 * Math.sin(u * 4 + v * 3)) + k * 0.011 * Math.min(1, full * 2.4)),
        ])
        low.push(knobs ? 0.62 + 0.38 * k : 0.74 + 0.26 * full)
      }
    g.sheet(
      n + 1,
      n + 1,
      points,
      () => p,
      (i, j) => low[j * (n + 1) + i]
    )
  }
}

/** Closed smooth line through points [z, y]. It has to run forward along the top. */
function loop(points: [number, number][], n = 60): [number, number][] {
  const m = points.length
  return Array.from({ length: n + 1 }, (_, k) => {
    const s = ((k % n) / n) * m,
      i = Math.floor(s),
      t = s - i,
      [a, b, c, d] = [-1, 0, 1, 2].map(o => points[(i + o + m) % m]),
      at = (q: 0 | 1) => b[q] + 0.5 * t * (c[q] - a[q] + t * (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q] + t * (3 * (b[q] - c[q]) + d[q] - a[q])))
    return [at(0), at(1)]
  })
}

/** Upholstery with the same outline from x0 to x1, its edges rounded by r. */
function bolster(g: Geo, p: Paint, outline: [number, number][], x0: number, x1: number, r: number) {
  const zs = outline.map(q => q[0]),
    ys = outline.map(q => q[1]),
    mid = [Math.min(...zs) + Math.max(...zs), Math.min(...ys) + Math.max(...ys)].map(v => v / 2),
    wide = [Math.max(...zs) - mid[0], Math.max(...ys) - mid[1]],
    points: Vec3[] = [],
    turn = [1, 0.8, 0.6, 0.4, 0.2, 0].map(t => (t * Math.PI) / 2),
    rows: [number, number][] = [
      ...turn.map((a): [number, number] => [x0 + r * (1 - Math.sin(a)), r * (1 - Math.cos(a))]),
      ...turn.reverse().map((a): [number, number] => [x1 - r * (1 - Math.sin(a)), r * (1 - Math.cos(a))]),
    ]
  const inner = Math.min(...wide)
  for (const [x, e] of [[x0 - 0.004, inner] as [number, number], ...rows, [x1 + 0.004, inner] as [number, number]])
    for (const [z, y] of outline) points.push([x, mid[1] + (y - mid[1]) * (1 - e / wide[1]), mid[0] + (z - mid[0]) * (1 - e / wide[0])])
  const n = outline.length
  g.sheet(
    n,
    rows.length + 2,
    points,
    () => p,
    (i, j) => (0.7 + 0.3 * Math.min(1, points[j * n + i][1] / 0.3)) * (j < 2 || j > rows.length - 1 ? 0.94 : 1)
  )
}

/** Reclining chair facing +z: arms that turn down in front, a seat in two halves which runs over into the foot rest, and a
 *  high back with a tuck below the head. */
export function recliner(g: Geo, p: Paint) {
  const seam = shade(p, 0.84)
  const arm = loop([
    [0, 0.075],
    [-0.3, 0.075],
    [-0.385, 0.12],
    [-0.4, 0.34],
    [-0.375, 0.53],
    [-0.27, 0.585],
    [-0.06, 0.6],
    [0.16, 0.612],
    [0.3, 0.6],
    [0.375, 0.545],
    [0.405, 0.43],
    [0.425, 0.27],
    [0.43, 0.12],
    [0.38, 0.075],
  ])
  bolster(g, p, arm, -0.415, -0.262, 0.032)
  bolster(g, p, arm, 0.262, 0.415, 0.032)
  const seat = loop([
    [0.05, 0.13],
    [-0.24, 0.16],
    [-0.27, 0.33],
    [-0.22, 0.45],
    [-0.02, 0.462],
    [0.2, 0.478],
    [0.36, 0.468],
    [0.45, 0.405],
    [0.468, 0.29],
    [0.45, 0.17],
    [0.38, 0.125],
  ])
  bolster(g, p, seat, -0.259, 0.0005, 0.018)
  bolster(g, p, seat, -0.0005, 0.259, 0.018)
  // height, middle, half width, half depth
  const rings: [number, number, number, number][] = [
      [0.13, -0.33, 0.255, 0.05],
      [0.3, -0.31, 0.262, 0.075],
      [0.43, -0.3, 0.268, 0.1],
      [0.54, -0.318, 0.285, 0.108],
      [0.64, -0.34, 0.298, 0.106],
      [0.72, -0.36, 0.302, 0.099],
      [0.765, -0.373, 0.302, 0.09],
      [0.79, -0.383, 0.301, 0.079],
      [0.803, -0.387, 0.301, 0.074],
      [0.816, -0.389, 0.301, 0.08],
      [0.845, -0.391, 0.301, 0.092],
      [0.9, -0.402, 0.301, 0.098],
      [0.97, -0.42, 0.299, 0.094],
      [1.03, -0.436, 0.295, 0.082],
      [1.065, -0.446, 0.288, 0.066],
      [1.083, -0.452, 0.276, 0.045],
      [1.09, -0.455, 0.256, 0.022],
      [1.091, -0.455, 0.1, 0.004],
    ],
    n = 72,
    points: Vec3[] = [],
    soft = (v: number, k: number) => Math.sign(v) * Math.abs(v) ** k
  for (const [y, z, w, d] of rings)
    for (let i = 0; i <= n; i++) {
      const a = (i * Math.PI * 2) / n,
        x = w * soft(Math.cos(a), 0.36),
        front = Math.max(0, -Math.sin(a)) ** 0.5,
        tuck = Math.exp(-(((y - 0.803) / 0.045) ** 2)) * front * (1 - (x / w) ** 6)
      points.push([x, y - 0.012 * front * (x / w) ** 2, z - d * soft(Math.sin(a), 0.5) + 0.007 * tuck * Math.sin(x * 74 + 2 * Math.sin(x * 23))])
    }
  g.sheet(
    n + 1,
    rings.length,
    points,
    () => p,
    (i, j) => {
      const front = i % n > n / 2 ? 1 : 0
      return (j === 8 && front ? 0.66 : 1) * (j < 3 ? 0.72 : 1)
    }
  )
  // piping along the edge of the back
  for (const s of [-1, 1])
    g.pipe(
      seam,
      rings.slice(3, -3).map(([y, z, w, d]): Vec3 => [s * (w * 0.921 + 0.001), y - 0.0055, z + d * 0.79]),
      0.0042,
      7
    )
  // runners
  for (const s of [-0.28, 0.28]) g.box(black, s - 0.03, 0, -0.32, s + 0.03, 0.09, 0.32)
}
