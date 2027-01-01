import type { Vec3 } from '../../../contracts'
import { LIFTED } from '../../../build/mason'
import { rng } from '../../../math'
import { F, MAT, paint, shade, thing, type Geo, type Paint } from '../../geo'
import { Flat, ball, black, chalk, enamel, glass, glow, half, honey, ivory, metal, plain, silk, steel, wenge, wood } from '../flat/kit'

export const WHITE: Vec3 = [0.98, 0.97, 0.945],
  CREAM: Vec3 = [0.97, 0.93, 0.83]
export const brass = metal(0xd9bd82),
  door = wood(0x6d4a3a),
  beech = wood(0xdca871),
  birch = wood(0xe6c795),
  cherry = wood(0xb0693f),
  mocha = wood(0x5e3b30),
  sill = wood(0x7a3f2e)
/** render in any colour */
export const wash = (c: number) => paint(MAT.WALL, c)

/** Runs `make` in front of a wall: u along it to the right, y up, z out of it. */
export const on = (f: Flat, x: number, y: number, z: number, yaw: number, make: (g: Geo) => void) => f.trim(x, y, z, g => g.at(x, y, z, yaw, () => make(g)))

function handle(g: Geo, u: number, side: number, z: number) {
  g.tube(brass, [u, 1.02, z], [u, 1.02, z + 0.009], 0.026, 0.026, 12)
  g.tube(brass, [u, 0.93, z], [u, 0.93, z + 0.006], 0.022, 0.022, 12)
  g.box(black, u - 0.003, 0.92, z + 0.006, u + 0.003, 0.942, z + 0.0068)
  g.tube(brass, [u, 1.02, z], [u, 1.02, z + 0.05], 0.009)
  g.tube(brass, [u, 1.02, z + 0.048], [u - side * 0.115, 1.026, z + 0.05], 0.0095, 0.008)
}

/** Walnut leaf with its hinge at the origin, reaching along +u, seen from both sides. */
export const leaf = thing(function (g: Geo, w: number, h: number = 2.0) {
  const n = 7
  for (let i = 0; i < n; i++) {
    g.rnd = 40 + i * 29
    g.box(shade(door, 0.86 + 0.28 * ((i * 0.37) % 1)), (i * w) / n, 0.008, -0.02, ((i + 1) * w) / n, h, 0.02)
  }
  g.box(steel, w, 0.86, -0.011, w + 0.002, 1.1, 0.011)
  handle(g, w - 0.065, 1, 0.02)
  g.at(0, 0, 0, Math.PI, () => handle(g, 0.065 - w, -1, 0.02))
  for (const y of [0.2, 1.05, 1.78]) g.tube(steel, [-0.008, y, 0.018], [-0.008, y + 0.09, 0.018], 0.009)
})

/**
 * Frame around an opening from `a` to `b` in a wall, and an open or closed leaf.
 * `hinge` is the coordinate of the hinge, `into` the side it opens to (+1 or -1 across the wall).
 */
export function doorway(f: Flat, axis: 'x' | 'z', at: number, a: number, b: number, hinge: number, into: number, open: boolean, half = 0.06) {
  const mid = (a + b) / 2,
    along = axis === 'x',
    w = b - a - 0.05
  const h = 2.03
  f.trim(along ? mid : at, 1, along ? at : mid, g => {
    const box = (p: Paint, u0: number, y0: number, d0: number, u1: number, y1: number, d1: number) =>
      along ? g.box(p, u0, y0, at + d0, u1, y1, at + d1) : g.box(p, at + d0, y0, u0, at + d1, y1, u1)
    const d = half + 0.014
    for (const [u, s] of [
      [a, -1],
      [b, 1],
    ]) {
      box(wenge, Math.min(u + s * 0.06, u - s * 0.022), 0, -d, Math.max(u + s * 0.06, u - s * 0.022), h + 0.05, d)
    }
    box(wenge, a - 0.06, h - 0.022, -d - 0.001, b + 0.06, h + 0.052, d + 0.001)
    box(steel, a, 0, -0.02, b, 0.004, 0.02)
    // the leaf turns about its hinge
    const s = hinge === a ? 1 : -1,
      p = hinge + s * 0.025
    const q = into * (half - 0.005)
    const yaw = open
      ? along
        ? into > 0
          ? -Math.PI / 2
          : Math.PI / 2
        : into > 0
          ? 0
          : Math.PI
      : along
        ? s > 0
          ? 0
          : Math.PI
        : s > 0
          ? -Math.PI / 2
          : Math.PI / 2
    g.at(along ? p : at + q, 0, along ? at + q : p, yaw, () => leaf(g, w))
  })
  if (!open) return along ? f.block(a, at - half, b, at + half) : f.block(at - half, a, at + half, b)
  const [c, e] = [at + into * half, at + into * (half + w)],
    lo = Math.min(c, e),
    hi = Math.max(c, e)
  if (along) f.block(hinge - 0.03, lo, hinge + 0.03, hi)
  else f.block(lo, hinge - 0.03, hi, hinge + 0.03)
}

/** Board, radiator with ribs and its valve below a window, in the local frame of the wall. */
export const heater = thing(function (g: Geo, u: number, w: number, y: number = 0.12, h: number = 0.6, z: number = 0.1) {
  const a = u - w / 2,
    b = u + w / 2,
    white = enamel(0xf3f1ea)
  g.box(white, a, y, z - 0.06, b, y + h, z)
  for (let x = a + 0.02; x < b - 0.01; x += 0.036) g.box(white, x, y + 0.02, z, x + 0.022, y + h - 0.02, z + 0.008, F.NOBOTTOM, 0.76)
  for (let x = a + 0.02; x < b - 0.02; x += 0.03) g.box(shade(white, 0.62), x, y + h, z - 0.05, x + 0.017, y + h + 0.002, z - 0.01)
  g.tube(steel, [b, y + h - 0.06, z - 0.03], [b + 0.04, y + h - 0.06, z - 0.03], 0.011)
  g.tube(ivory, [b + 0.04, y + h - 0.06, z - 0.03], [b + 0.11, y + h - 0.06, z - 0.03], 0.022, 0.019, 12)
  for (const x of [a + 0.03, b - 0.03]) g.tube(ivory, [x, 0, z - 0.03], [x, y + 0.02, z - 0.03], 0.009)
})
export const board = (g: Geo, u0: number, u1: number, y: number, depth = 0.17) => g.soft(sill, u0 - 0.05, y - 0.035, -0.1, u1 + 0.05, y, depth, 0.008)

/** Handles in the middle of a window with two or three sashes. */
export function grip(g: Geo, u: number, y: number) {
  g.box(brass, u - 0.012, y - 0.035, -0.062, u + 0.012, y + 0.035, -0.052)
  g.tube(brass, [u, y, -0.052], [u, y, -0.02], 0.007)
  g.tube(brass, [u, y, -0.022], [u, y - 0.11, -0.02], 0.008, 0.006)
}

export function spot(f: Flat, x: number, ceiling: number, z: number) {
  const y = ceiling - LIFTED // what is drawn stands on the floor, the ceiling does not
  f.trim(x, y, z, g => {
    g.tube(steel, [x, y - 0.01, z], [x, y + 0.002, z], 0.047, 0.05, 16)
    g.tube(glow, [x, y - 0.012, z], [x, y - 0.0095, z], 0.03, 0.032, 14)
  })
}
/** Bar with small spotlights, each turned its own way. */
export function spots(f: Flat, x: number, y: number, z: number, yaw: number, colours: number[], length = 0.62) {
  on(f, x, y, z, yaw, g => {
    g.tube(black, [0, -0.03, 0], [0, 0.002, 0], 0.045, 0.05, 14)
    g.tube(brass, [-length / 2, -0.04, 0], [length / 2, -0.04, 0], 0.011)
    colours.forEach((c, i) => {
      const u = -length / 2 + (length * (i + 0.15)) / (colours.length - 0.7),
        t = i * 2.1 + 0.6,
        d: Vec3 = [Math.cos(t) * 0.5, -0.8, Math.sin(t) * 0.5]
      const p = (k: number): Vec3 => [u + d[0] * k, -0.075 + d[1] * k, d[2] * k]
      g.tube(black, [u, -0.04, 0], p(0), 0.007)
      g.tube(enamel(c), p(-0.02), p(0.055), 0.02, 0.026, 12)
      g.tube(steel, p(0.055), p(0.1), 0.026, 0.045, 14, false)
      g.tube(glow, p(0.085), p(0.09), 0.036, 0.038, 14)
    })
  })
}

export const switches = (g: Geo, n: number, frame: Paint = chalk) => {
  for (let i = 0; i < n; i++) {
    const u = (i - (n - 1) / 2) * 0.071
    g.box(frame, u - 0.036, -0.041, 0, u + 0.036, 0.041, 0.009)
    g.box(frame === chalk ? ivory : shade(frame, 1.25), u - 0.025, -0.028, 0.009, u + 0.025, 0.028, 0.013)
  }
}

const CANVAS = 0.022
/** What lies on the picture being painted. Paint that overlaps earlier paint goes on top of it, however alike their depths
 *  are: at the same depth the two would flicker. */
let coats: { x0: number; y0: number; x1: number; y1: number; level: number }[] | null = null
const COAT = 0.00015
function coat(ps: Vec3[]) {
  if (!coats) return
  const xs = ps.map(p => p[0]),
    ys = ps.map(p => p[1]),
    [x0, y0, x1, y1] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
  let level = 0
  for (const c of coats) if (c.level >= level && c.x0 < x1 && c.x1 > x0 && c.y0 < y1 && c.y1 > y0) level = c.level + 1
  coats.push({ x0, y0, x1, y1, level })
  for (const p of ps) p[2] = CANVAS + (level + 1) * COAT
}

/** A flat blot of paint, turned by `t`. */
export function dab(g: Geo, p: Paint, x: number, y: number, rx: number, ry: number, t: number, z: number, n = 7) {
  const c = Math.cos(t),
    s = Math.sin(t)
  const ps = Array.from({ length: n }, (_, i): Vec3 => {
    const a = (i * 2 * Math.PI) / n,
      k = 0.86 + 0.14 * Math.sin(i * 5.3 + x * 40),
      u = Math.cos(a) * rx * k,
      v = Math.sin(a) * ry * k
    return [x + u * c - v * s, y + u * s + v * c, z]
  })
  coat(ps)
  g.poly(p, ps)
}
/** A line of paint of changing width. */
export function stroke(g: Geo, p: Paint, ps: [number, number][], w: number, z: number, w1 = w * 0.4) {
  for (let i = 0; i + 1 < ps.length; i++) {
    const [a, b] = [ps[i], ps[i + 1]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      nx = -(b[1] - a[1]) / l,
      ny = (b[0] - a[0]) / l
    const r = (k: number) => (w + ((w1 - w) * k) / (ps.length - 1)) / 2,
      [q, e] = [r(i), r(i + 1)]
    const edge: Vec3[] = [
      [a[0] - nx * q, a[1] - ny * q, z],
      [b[0] - nx * e, b[1] - ny * e, z],
      [b[0] + nx * e, b[1] + ny * e, z],
      [a[0] + nx * q, a[1] + ny * q, z],
    ]
    coat(edge)
    g.quad(p, ...edge[0], ...edge[1], ...edge[2], ...edge[3])
  }
}
/** Picture around the origin: canvas or a frame, then what `draw` adds from depth z on. */
export const picture = thing(function (g: Geo, w: number, h: number, ground: Paint, draw: (z: number) => void, frame?: Paint, border: number = 0.02) {
  const d = CANVAS
  if (frame) {
    for (const s of [-1, 1]) {
      g.box(frame, s > 0 ? w / 2 : -w / 2 - border, -h / 2 - border, 0, s > 0 ? w / 2 + border : -w / 2, h / 2 + border, d + 0.009)
      g.box(frame, -w / 2, s > 0 ? h / 2 : -h / 2 - border, 0, w / 2, s > 0 ? h / 2 + border : -h / 2, d + 0.009)
    }
  }
  g.box(ground, -w / 2, -h / 2, 0, w / 2, h / 2, d)
  coats = []
  draw(d + 0.0012)
  coats = null
})

export function meadow(g: Geo, w: number, h: number) {
  const r = rng(91)
  picture(g, w, h, plain(0xe9e2c4), z => {
    for (let i = 0; i < 26; i++)
      dab(
        g,
        plain([0xdcd3ab, 0xf2ecd6, 0xd3dcc0, 0xe8d3a6][i % 4]),
        (r() - 0.5) * w * 0.78,
        (r() - 0.42) * h * 0.7,
        0.05 + r() * 0.05,
        0.03 + r() * 0.04,
        r() * 3,
        z
      )
    for (let i = 0; i < 70; i++) {
      const x = (r() - 0.5) * w * 0.94,
        y = -h / 2 + 0.01,
        t = h * (0.24 + r() * 0.5),
        b = (r() - 0.5) * 0.06
      stroke(
        g,
        plain([0x4f6a3c, 0x6f8748, 0x8a9a5b, 0x38512f][i % 4]),
        [
          [x, y],
          [x + b * 0.4, y + t * 0.5],
          [x + b, y + t],
        ],
        0.008,
        z + 0.001 + i * 0.00002
      )
    }
    for (let i = 0; i < 9; i++) {
      const x = -w * 0.43 + (w * 0.86 * i) / 8 + (r() - 0.5) * 0.04,
        t = h * (0.5 + r() * 0.36),
        c = [0xa53b2e, 0xc4604a, 0x8a2b30, 0xd98a3b][i % 4]
      for (let k = 0; k < 11; k++)
        dab(
          g,
          shade(plain(c), 0.85 + r() * 0.4),
          x + (k % 2 ? 0.009 : -0.009),
          -h / 2 + t * (0.35 + 0.063 * k),
          0.014 - k * 0.0007,
          0.009,
          r(),
          z + 0.003 + k * 0.00005
        )
    }
    for (let i = 0; i < 34; i++)
      dab(
        g,
        plain([0x7c1f2c, 0x9c3140, 0xe3b93a, 0xf0ddb0, 0xb95447][i % 5]),
        (r() - 0.5) * w * 0.9,
        -h * 0.34 + r() * h * (i % 5 > 1 ? 0.62 : 0.2),
        0.012 + r() * 0.012,
        0.01 + r() * 0.01,
        r() * 3,
        z + 0.0045 + i * 0.00003
      )
  })
}
export function orangeFlowers(g: Geo, w: number, h: number) {
  const r = rng(5)
  picture(
    g,
    w,
    h,
    plain(0xf3f2ee),
    z => {
      for (const [x, y, s, c] of [
        [-0.05, 0.13, 1, 0xe3742c],
        [0.05, 0.06, 0.8, 0xa83a2a],
        [0.03, -0.05, 1.15, 0xf0a14c],
        [-0.07, 0.03, 0.75, 0x6d2430],
      ])
        for (let i = 0; i < 9; i++)
          dab(
            g,
            shade(plain(c), 0.86 + r() * 0.3),
            x + Math.cos(i * 2.4) * 0.027 * s,
            y + Math.sin(i * 2.4) * 0.027 * s,
            0.026 * s,
            0.017 * s,
            i * 2.4,
            z + i * 0.0001
          )
      for (let i = 0; i < 12; i++)
        stroke(
          g,
          plain(i % 3 ? 0x566070 : 0x9aa34e),
          [
            [-0.02 + r() * 0.05, -0.04],
            [(r() - 0.5) * 0.2, -0.1 - r() * 0.06],
            [(r() - 0.5) * 0.28, -0.13 - r() * 0.09],
          ],
          0.007,
          z + 0.002 + i * 0.0001
        )
      for (let i = 0; i < 16; i++)
        dab(g, plain([0xe3742c, 0x44506a, 0xc9b35c][i % 3]), (r() - 0.5) * w * 0.8, (r() - 0.5) * h * 0.8, 0.004 + r() * 0.004, 0.004, 0, z + 0.004)
    },
    black,
    0.014
  )
}
/** Dark blue leaves that rise from a point to a broad tuft, ochre streaks on the left, pale narcissi on the right. */
export function whiteFlowers(g: Geo, w: number, h: number) {
  const r = rng(17)
  picture(g, w, h, plain(0xc6c2bf), z => {
    // the ground: long upright strokes in greys, each barely different from its neighbours
    for (let i = 0; i < 120; i++) {
      const x = (r() - 0.5) * w * 0.94,
        y = (r() - 0.5) * h * 0.72,
        l = h * (0.05 + r() * 0.08),
        b = (r() - 0.5) * 0.012
      stroke(g, shade(plain([0xcdc9c6, 0xbdb8b5, 0xc9c3bd, 0xd4d1cd, 0xb7b1b0][i % 5]), 0.97 + r() * 0.06), [[x, y - l], [x + b, y], [x, y + l]], 0.012 + r() * 0.02, z, 0.004)
    }
    for (let i = 0; i < 13; i++) {
      const x = -w * (0.2 + 0.13 * r()),
        y = -h * 0.42 + h * 0.62 * r(),
        l = h * (0.08 + r() * 0.12)
      stroke(g, plain([0xc4b48a, 0xcabb95, 0xbca672][i % 3]), [[x - 0.004, y], [x, y + l * 0.5], [x + 0.005, y + l]], 0.012, z, 0.003)
    }
    // leaves: narrow at the foot, widest in the middle, some tips longer than the others
    const leaf = (x0: number, x1: number, top: number, wide: number, c: number) => {
      const n = 9,
        at = (t: number): [number, number] => [x0 + (x1 - x0) * t ** 0.8, -h * 0.45 + (top + h * 0.45) * t]
      for (let i = 0; i < n; i++) {
        const [a, b] = [i / n, (i + 1) / n],
          half = (t: number) => wide * Math.sin(Math.PI * Math.min(1, 0.1 + 0.9 * t)) ** 0.8 + 0.001
        stroke(g, shade(plain(c), 0.95 + 0.1 * r()), [at(a), at(b)], half(a) * 2, z, half(b) * 2)
      }
    }
    leaf(0.01, -0.035, h * 0.36, 0.022, 0x33434a)
    leaf(0.012, 0.075, h * 0.27, 0.026, 0x3a4b52)
    leaf(0.01, 0.02, h * 0.3, 0.034, 0x2b3a41)
    leaf(0.006, -0.05, h * 0.12, 0.022, 0x3f5259)
    leaf(0.016, 0.085, h * 0.05, 0.02, 0x31424a)
    leaf(0.01, 0.045, h * 0.2, 0.02, 0x253238)
    for (let i = 0; i < 16; i++) {
      const x = -0.035 + r() * 0.1,
        y = -h * 0.3 + r() * h * 0.42
      stroke(g, plain([0x546970, 0x1f2b31, 0x60767b][i % 3]), [[x * 0.7, y], [x, y + h * 0.09]], 0.004, z, 0.0015)
    }
    for (const [x, y, s] of [
      [0.115, 0.06, 1],
      [0.145, 0.025, 0.95],
      [0.12, -0.075, 0.9],
    ]) {
      for (let i = 0; i < 6; i++) {
        const a = i * 1.047 + x * 9
        dab(g, plain([0xf3e9cb, 0xe9d9a8, 0xf7f1dc][i % 3]), x + Math.cos(a) * 0.021 * s, y + Math.sin(a) * 0.021 * s, 0.02 * s, 0.014 * s, a, z, 12)
      }
      dab(g, plain(0xe4c878), x, y, 0.011 * s, 0.01 * s, 0, z, 12)
      dab(g, plain(0xcfa54a), x + 0.002, y - 0.002, 0.005 * s, 0.005 * s, 0, z, 10)
    }
  })
}
/** Relief of a rose: clay leaves with dark gaps. */
export function rose(g: Geo, w: number, h: number) {
  const clay = plain(0xcfc4b0),
    dark = plain(0x5b5349)
  picture(g, w, h, clay, z => {
    for (let ring = 0; ring < 5; ring++) {
      const n = 4 + ring * 2,
        R = 0.03 + ring * 0.036
      for (let i = 0; i < n; i++) {
        const a = (i * 2 * Math.PI) / n + ring * 0.8,
          arc = Array.from({ length: 7 }, (_, k): [number, number] => {
            const t = a + ((k / 6 - 0.5) * 2.5 * Math.PI) / n,
              q = R * (1 + 0.24 * Math.cos((k / 6 - 0.5) * 3))
            return [Math.cos(t) * q, 0.03 + Math.sin(t) * q * 1.08]
          })
        stroke(g, dark, arc, 0.005, z + 0.0002, 0.003)
        stroke(
          g,
          shade(clay, 1.14),
          arc.map(([x, y]) => [x * 0.95, 0.03 + (y - 0.03) * 0.95]),
          0.012,
          z + 0.0004,
          0.006
        )
      }
    }
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const y = -h * 0.42 + i * h * 0.24
        stroke(
          g,
          dark,
          [
            [s * w * 0.48, y],
            [s * w * 0.36, y + 0.035],
            [s * w * 0.28, y - 0.01],
            [s * w * 0.19, y + 0.03],
          ],
          0.006,
          z
        )
      }
    for (let i = 0; i < 9; i++) dab(g, dark, w * (0.12 + 0.03 * i), -h * 0.4 + 0.012 * ((i * 7) % 5), 0.004, 0.004, 0, z + 0.0006)
  })
}
/** Three canvases with cracked earth and turquoise. */
export function agate(g: Geo, s: number, k: number) {
  const r = rng(40 + k)
  picture(g, s, s, plain([0xd8d3cb, 0xb9a392, 0xe2ddd4][k]), z => {
    for (let i = 0; i < 12; i++)
      dab(
        g,
        plain([0x3fb0bd, 0x7ecbd0, 0xa08a78, 0x6b574c][i % 4]),
        (r() - 0.5) * s * 0.66,
        (r() - 0.5) * s * 0.66,
        0.03 + r() * 0.03,
        0.02 + r() * 0.03,
        0.9 + r() * 0.4,
        z + i * 0.0001
      )
    if (k === 1)
      for (let i = 5; i > 0; i--)
        dab(g, plain([0x37aebd, 0xd9cfc2, 0x5b463c, 0xb99f8a, 0x4a3930][i - 1]), 0.01, 0, i * 0.021, i * 0.025, 0.3, z + 0.004 - i * 0.0004, 14)
    else
      for (let i = 0; i < 7; i++)
        stroke(
          g,
          plain(i % 2 ? 0x43342c : 0x2f9aa8),
          [
            [-s * 0.4 + i * 0.03, -s * 0.42],
            [-s * 0.12 + i * 0.022, -s * 0.05],
            [s * 0.05 + i * 0.03, s * 0.42],
          ],
          0.022,
          z + 0.003 + i * 0.0002,
          0.005
        )
  })
}
export function tulips(g: Geo, w: number, h: number) {
  const r = rng(8)
  picture(
    g,
    w,
    h,
    plain(0xe5e2d4),
    z => {
      for (let i = 0; i < 13; i++) {
        const x = -w * 0.4 + (w * 0.8 * i) / 12,
          y = h * (0.05 + 0.34 * Math.abs(Math.sin(i * 2.3))),
          c = [0x5b6fa8, 0xa9486a, 0x6a4a86, 0xc98b9a, 0x3f5f93][i % 5]
        stroke(
          g,
          plain(i % 2 ? 0x6f8f57 : 0x8ca56f),
          [
            [x * 0.25 - 0.05, -h * 0.47],
            [x * 0.6 - 0.02, -h * 0.1],
            [x, y],
          ],
          0.009,
          z + i * 0.0001
        )
        for (const a of [-0.35, 0.35, 0]) dab(g, shade(plain(c), 0.9 + r() * 0.3), x + a * 0.03, y + 0.022, 0.013, 0.032, -a, z + 0.002 + i * 0.0001)
      }
    },
    chalk,
    0.012
  )
}

/** Trailing ivy in a clay pot. */
export const ivy = thing(function (g: Geo, x: number, y: number, z: number, s: number = 1) {
  const r = rng(77)
  g.at(
    x,
    y,
    z,
    0,
    () => {
      g.lathe(
        plain(0x8d6a55),
        0,
        0,
        [
          [0.05, 0],
          [0.068, 0.1],
          [0.075, 0.102],
          [0.075, 0.128],
          [0.06, 0.128],
        ],
        14,
        0.7
      )
      for (let i = 0; i < 130; i++) {
        const a = r() * 6.28,
          k = r(),
          q = 0.03 + 0.085 * Math.sqrt(k),
          h = 0.2 - 0.17 * k * k * (0.5 + r()),
          c = plain([0x3f7a2f, 0x5a9a3f, 0x2f5f2a, 0x79b04f][i % 4])
        g.at(
          Math.cos(a) * q,
          h,
          Math.sin(a) * q,
          a,
          () =>
            g.poly(
              c,
              [
                [-0.012, 0.004, 0],
                [0.004, 0.012, 0.013],
                [0.021, -0.004, 0],
                [0.004, 0.012, -0.013],
              ].reverse() as Vec3[]
            ),
          1
        )
        g.at(
          Math.cos(a) * q,
          h,
          Math.sin(a) * q,
          a,
          () =>
            g.poly(shade(c, 0.8), [
              [-0.012, 0.003, 0],
              [0.004, 0.011, 0.013],
              [0.021, -0.005, 0],
              [0.004, 0.011, -0.013],
            ] as Vec3[]),
          1
        )
      }
    },
    s
  )
})
/** Upright striped leaves with yellow edges. */
export const snakePlant = thing(function (g: Geo, x: number, y: number, z: number, s: number = 1) {
  g.at(
    x,
    y,
    z,
    0,
    () => {
      g.lathe(
        enamel(0x1d2a26),
        0,
        0,
        [
          [0.07, 0],
          [0.13, 0.05],
          [0.14, 0.11],
          [0.115, 0.15],
          [0.1, 0.14],
        ],
        18,
        0.7
      )
      for (let i = 0; i < 13; i++)
        g.at(Math.cos(i * 2.4) * 0.04, 0.12, Math.sin(i * 2.4) * 0.04, -i * 2.4, () => {
          const L = 0.28 + 0.21 * ((i * 0.618) % 1),
            lean = 0.1 + 0.34 * ((i * 0.37) % 1),
            n = 6
          const at = (k: number, e: number): Vec3 => [
            lean * L * (k / n) ** 1.6 * 1.6,
            L * (k / n),
            e * 0.026 * Math.sin(Math.PI * (0.22 + (0.78 * k) / n)) * 1.05,
          ]
          for (let k = 0; k < n; k++)
            for (const [e0, e1, c] of [
              [-1, -0.62, 0xd9cf62],
              [-0.62, 0.62, k % 2 ? 0x3f7038 : 0x578a48],
              [0.62, 1, 0xd9cf62],
            ]) {
              const q = [at(k, e0), at(k, e1), at(k + 1, e1), at(k + 1, e0)]
              g.poly(plain(c), q)
              g.poly(shade(plain(c), 0.82), q.reverse())
            }
        })
    },
    s
  )
})

/** Rows of books with changing heights and colours between u0 and u1. */
export function books(
  g: Geo,
  u0: number,
  u1: number,
  y: number,
  z0: number,
  z1: number,
  h: number,
  seed: number,
  colours = [0x7a2f2f, 0x2f4a6a, 0xd8cdb6, 0x3a3a3a, 0x8a6a3a, 0x4f6f55, 0xb9b3a8]
) {
  const r = rng(seed)
  for (let u = u0; u < u1 - 0.012; ) {
    const w = 0.014 + r() * 0.026,
      e = Math.min(u1, u + w)
    g.box(enamel(colours[Math.floor(r() * colours.length)]), u, y, z0, e - 0.001, y + h * (0.72 + 0.28 * r()), z1 - r() * 0.02, F.NOBOTTOM, 0.7)
    u = e
    if (r() < 0.06) u += 0.05
  }
}

/** Open case facing +z: sides, back and shelves at the given heights. */
export function shelving(g: Geo, u0: number, u1: number, depth: number, height: number, levels: number[], p: Paint, back = shade(p, 0.55)) {
  g.box(back, u0 + 0.001, 0, 0.0005, u1 - 0.001, height - 0.001, 0.012)
  for (const u of [u0, u1 - 0.02]) g.box(p, u, 0, 0, u + 0.02, height, depth)
  for (const y of [0.05, ...levels, height - 0.02]) g.box(p, u0 + 0.02, y, 0.012, u1 - 0.02, y + 0.02, depth - 0.004)
}

/** Chest facing +z with its fronts, `slot` for the grip cut of a Malm, else bow handles. */
export function chest(g: Geo, w: number, d: number, h: number, rows: number, p: Paint, slot = false, columns = 1, grips: 'bow' | 'knob' = 'bow') {
  g.box(shade(p, 0.82), -w / 2, 0, -d, w / 2, h - 0.022, -0.02, F.ALL, 0.7)
  g.box(p, -w / 2 - (slot ? 0 : 0.012), h - 0.022, -d, w / 2 + (slot ? 0 : 0.012), h, slot ? 0 : 0.012)
  const fh = (h - 0.075) / rows,
    fw = w / columns
  for (let i = 0; i < rows; i++)
    for (let c = 0; c < columns; c++) {
      const y = 0.05 + i * fh,
        a = -w / 2 + c * fw
      g.rnd = (i * 67 + c * 31 + 20) & 255
      g.box(p, a + 0.004, y + 0.003, -0.021, a + fw - 0.004, y + fh - (slot ? 0.016 : 0.004), 0, F.ALL, 0.9)
      if (slot) g.box(shade(p, 0.32), a + 0.01, y + fh - 0.016, -0.021, a + fw - 0.01, y + fh, -0.012)
      else
        for (const u of w / columns > 0.6 ? [a + fw * 0.25, a + fw * 0.75] : [a + fw / 2]) {
          const v = y + fh * 0.62
          if (grips === 'knob') g.box(brass, u - 0.013, v - 0.013, 0, u + 0.013, v + 0.013, 0.018)
          else
            g.pipe(
              steel,
              [
                [u - 0.055, v, 0],
                [u - 0.035, v - 0.008, 0.021],
                [u + 0.035, v - 0.008, 0.021],
                [u + 0.055, v, 0],
              ],
              0.006,
              6
            )
        }
    }
}

/** Cushion seen from everywhere; seam in the middle. */
export function pad(g: Geo, of: (i: number, j: number) => Paint, w: number, h: number, d: number, round = 0.42) {
  const n = 32,
    m = 16,
    P: Vec3[] = [],
    soft = (v: number) => Math.sign(v) * Math.abs(v) ** round
  for (let j = 0; j <= m; j++) {
    const t = Math.PI * (j / m - 0.5),
      k = soft(Math.cos(t))
    for (let i = 0; i <= n; i++) {
      const a = (i * Math.PI * 2) / n
      P.push([w * k * soft(Math.cos(a)) * 0.5, h * soft(Math.sin(t)) * 0.5, -d * k * soft(Math.sin(a)) * 0.5])
    }
  }
  g.sheet(n + 1, m + 1, P, of, (_, j) => (j === m / 2 ? 0.78 : 0.68 + 0.32 * Math.min(1, j / (m / 2))))
}

/** Cloth over a rectangle that hangs down at chosen sides, with small folds. Colours by cell. */
export function cover(
  g: Geo,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y: number,
  drop: { l?: number; r?: number; f?: number; b?: number },
  of: (i: number, j: number) => Paint,
  fold = 0.012,
  step = 0.045
) {
  const { l = 0, r = 0, f = 0, b = 0 } = drop
  const U = x1 - x0 + l + r,
    V = z1 - z0 + f + b,
    n = Math.max(3, Math.ceil(U / step)) + 1,
    m = Math.max(3, Math.ceil(V / step)) + 1,
    P: Vec3[] = []
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * U - l,
        v = f + z1 - z0 - (j / (m - 1)) * V
      const over = Math.max(0, -u) + Math.max(0, u - (x1 - x0)) + Math.max(0, -v) + Math.max(0, v - (z1 - z0))
      const w = fold * (Math.sin(u * 23 + v * 9) * 0.5 + Math.sin(v * 31 - u * 13) * 0.35 + Math.sin(u * 57 + v * 41) * 0.2)
      const out = over > 0 ? 0.008 + Math.abs(w) * 1.4 : 0
      P.push([
        x0 + Math.min(x1 - x0, Math.max(0, u)) + (u < 0 ? -out : u > x1 - x0 ? out : 0),
        y - over + (over > 0 ? 0 : w),
        z0 + Math.min(z1 - z0, Math.max(0, v)) + (v < 0 ? -out : v > z1 - z0 ? out : 0),
      ])
    }
  g.sheet(n, m, P, of, (i, j) => 0.86 + 0.14 * Math.sin(i * 0.9 + j * 0.7))
}
/** Colours in a pattern: large leaves on a pale ground. */
export const petals = (ground: number, colours: number[], every = 3) => {
  const base = silk(ground),
    set = colours.map(silk)
  return (i: number, j: number) => {
    const h = Math.abs(Math.sin(Math.floor(i / 2) * 12.9898 + Math.floor((j + (i >> 1)) / 2) * 78.233) * 43758.5453) % 1
    return h < 1 / every ? set[Math.floor(h * every * set.length) % set.length] : base
  }
}

/** Armchair with curved wooden arms and a flowered cover, facing +z. */
export function armchair(g: Geo) {
  const cloth = petals(0xcdbf9d, [0x5b2f2c, 0x7a4038, 0x4d5638, 0x38302a], 2),
    arm = wood(0x8a4f2c)
  g.at(0, 0.36, 0.03, 0, () => pad(g, cloth, 0.5, 0.17, 0.5, 0.35))
  g.at(0, 0.62, -0.23, 0, () => pad(g, cloth, 0.48, 0.44, 0.12, 0.35), 1, 0, -0.2)
  g.box(shade(silk(0xcdbf9d), 0.6), -0.23, 0.2, -0.22, 0.23, 0.31, 0.26)
  for (const s of [-1, 1]) {
    const x = s * 0.285
    g.pipe(
      arm,
      [
        [x, 0.62, -0.27],
        [x, 0.63, -0.05],
        [x, 0.625, 0.14],
        [x, 0.57, 0.26],
        [x, 0.44, 0.3],
        [x, 0.28, 0.24],
      ],
      0.021,
      8
    )
    g.tube(arm, [x * 0.86, 0.28, 0.23], [x * 0.95, 0, 0.27], 0.022, 0.015)
    g.tube(arm, [x * 0.86, 0.28, -0.2], [x * 0.95, 0, -0.3], 0.022, 0.015)
    g.tube(arm, [x, 0.28, 0.24], [x, 0.27, -0.22], 0.017)
  }
}

export const basket = thing((g: Geo, p: Paint, x: number, y: number, z: number, r: number, h: number) => {
  for (let i = 0; i < 6; i++)
    g.lathe(
      shade(p, i % 2 ? 1 : 0.82),
      x,
      z,
      [
        [r * (0.82 + 0.03 * i), y + (h * i) / 6],
        [r * (0.87 + 0.03 * i), y + (h * (i + 0.5)) / 6],
        [r * (0.84 + 0.03 * i), y + (h * (i + 1)) / 6],
      ],
      16,
      0.8
    )
  g.tube(shade(p, 0.4), [x, y + h * 0.5, z], [x, y + h * 0.52, z], r * 0.84, r * 0.84, 16)
})

/** Open-topped box with its flaps or a tub: four sides and a dark inside. */
export const tub = thing(function (g: Geo, p: Paint, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, t: number = 0.012) {
  g.box(p, x0, y0, z0, x1, y0 + t, z1)
  g.box(p, x0, y0, z0, x0 + t, y1, z1, F.ALL, 0.75)
  g.box(p, x1 - t, y0, z0, x1, y1, z1, F.ALL, 0.75)
  g.box(p, x0, y0, z0, x1, y1, z0 + t, F.ALL, 0.75)
  g.box(p, x0, y0, z1 - t, x1, y1, z1, F.ALL, 0.75)
})
export const carton = thing(function (g: Geo, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, open: boolean = false) {
  const c = plain(0xb98f60)
  if (!open) {
    g.box(c, x0, y0, z0, x1, y1, z1, F.ALL, 0.72)
    g.box(plain(0xd9c39a), (x0 + x1) / 2 - 0.025, y1, z0, (x0 + x1) / 2 + 0.025, y1 + 0.001, z1)
    return
  }
  tub(g, c, x0, y0, z0, x1, y1, z1, 0.006)
  const w = (x1 - x0) * 0.42
  g.quad(c, x0, y1, z1, x0, y1, z0, x0 - w * 0.7, y1 - 0.06, z0, x0 - w * 0.7, y1 - 0.06, z1)
  g.quad(c, x0, y1, z0, x0, y1, z1, x0 - w * 0.7, y1 - 0.061, z1, x0 - w * 0.7, y1 - 0.061, z0)
  g.quad(c, x1, y1, z0, x1, y1, z1, x1 + w * 0.7, y1 + 0.08, z1, x1 + w * 0.7, y1 + 0.08, z0)
  g.quad(c, x1, y1, z1, x1, y1, z0, x1 + w * 0.7, y1 + 0.079, z0, x1 + w * 0.7, y1 + 0.079, z1)
})

/** Split unit of an air conditioner, on a wall. */
export const cooler = thing(function (g: Geo, w: number = 0.74) {
  g.soft(ivory, -w / 2, 0.04, 0, w / 2, 0.27, 0.19, 0.02)
  g.box(chalk, -w / 2 + 0.01, 0, 0, w / 2 - 0.01, 0.045, 0.15)
  g.box(black, -w / 2 + 0.03, 0.006, 0.15, w / 2 - 0.03, 0.024, 0.153)
  g.box(enamel(0x67b7c4), w / 2 - 0.12, 0.17, 0.19, w / 2 - 0.06, 0.19, 0.1915)
})
export const sconce = thing(function (g: Geo) {
  g.tube(steel, [0, 0, 0], [0, 0, 0.018], 0.042, 0.038, 14)
  g.pipe(
    steel,
    [
      [0, 0, 0.018],
      [0, 0.03, 0.08],
      [0.02, 0.02, 0.13],
      [0.03, -0.03, 0.15],
    ],
    0.008
  )
  g.lathe(
    glow,
    0.03,
    0.15,
    [
      [0.052, -0.15],
      [0.045, -0.09],
      [0.028, -0.03],
      [0, -0.028],
    ],
    14
  )
})

/** Wall clock with twelve marks; `rim` gives its coloured blocks. */
export const clock = thing(function (g: Geo, r: number, face: Paint, marks: Paint, rim?: number[]) {
  g.tube(face, [0, 0, 0], [0, 0, 0.02], r, r, 28)
  if (rim)
    for (let i = 0; i < 24; i++)
      g.at(0, 0, 0, 0, () => g.box(enamel(rim[i % rim.length]), -0.021, r * 0.8, 0.004, 0.021, r * (1.07 + 0.05 * (i % 2)), 0.026 + 0.0006 * (i % 2)), 1, (i * Math.PI) / 12)
  for (let i = 0; i < 12; i++) g.at(0, 0, 0, 0, () => g.box(marks, -0.005, r * 0.58, 0.02, 0.005, r * 0.74, 0.022), 1, (i * Math.PI) / 6)
  g.at(0, 0, 0, 0, () => g.box(black, -0.005, -0.01, 0.022, 0.005, r * 0.46, 0.025), 1, -1.1)
  g.at(0, 0, 0, 0, () => g.box(black, -0.004, -0.01, 0.025, 0.004, r * 0.62, 0.027), 1, 0.4)
  g.tube(honey, [0, 0, 0.02], [0, 0, 0.03], 0.01, 0.008, 10)
})

export { F, MAT, Flat, ball, black, chalk, enamel, glass, glow, half, honey, ivory, paint, plain, rng, shade, silk, steel, wenge, wood }
export type { Geo, Paint, Vec3 }
