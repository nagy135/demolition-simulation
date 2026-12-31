import type { Mason, Rect } from '../../../build/mason'
import type { StuffName } from '../../../build/stuff'
import { bottle, coat, heap as thrown, hung, metal, plant, radiator, shell, stoneware, tap, thin, blade } from '../flat/kit'
import { F, Flat, MAT, pad, carton, dab, picture, stroke, tub, basket, ball, black, brass, chalk, enamel, glass, glow, half, ivory, paint, plain, rng, shade, silk, steel, wash, type Geo, type Paint, type Vec3 } from '../upstairs/parts'

export { F, Flat, MAT, pad, carton, dab, picture, stroke, tub, basket, ball, blade, black, bottle, brass, chalk, coat, enamel, glass, glow, half, hung, ivory, metal, paint, plain, plant, radiator, rng, shade, shell, silk, steel, stoneware, tap, thin, wash }
export type { Geo, Mason, Paint, Rect, Vec3 }

/** Clothes and bags thrown on a board, a hair above it so that their hem doesn't fight with it. */
export const heap = (g: Geo, ...how: Parameters<typeof thrown> extends [Geo, ...infer R] ? R : never) => g.at(0, 0.0015, 0, 0, () => thrown(g, ...how))

const linear = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
const coded = (v: number) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055))
/** Wood that looks like this colour in the light: the grain is brown by itself, so the paint makes up for it. */
const grained = (mat: number, c: number) => {
  const own = mat === MAT.WOOD ? [0.42, 0.29, 0.175] : [0.46, 0.315, 0.19]
  const t = [c >> 16, (c >> 8) & 255, c & 255].map((v, i) => (linear(v) * 0.8) / own[i]),
    m = Math.max(1, ...t)
  const [r, g, b] = t.map(v => coded(v / m))
  return paint(mat, (r << 16) | (g << 8) | b)
}
export const wood = (c: number) => grained(MAT.WOOD, c),
  boards = (c: number) => grained(MAT.GRAIN_Z, c),
  /** the smooth fronts of cheap cupboards */
  laminate = (c: number) => paint(MAT.METAL, c)

export const beech = laminate(0xd29c5e),
  pine = wood(0xcf9450),
  honeyPine = wood(0xb06f36),
  birch = laminate(0xe2c08c),
  brown = wood(0x3f2d24),
  white = enamel(0xf3f1ea),
  graphite = enamel(0x232327),
  skirting = wood(0x876a48),
  oakTone = wood(0xb07a48),
  /** what a lamp shows of its bulb */
  LIT = paint(MAT.GLOW, 0xfff0da)

/** Runs `make` in front of a wall: u along it to the right, y up from the floor, z out of it. It goes with what stands at height `h`. */
export const face = (f: Flat, x: number, z: number, yaw: number, make: (g: Geo) => void, h = 1.3) => f.trim(x, h, z, g => g.at(x, 0, z, yaw, () => make(g)))

/** Furniture in the same frame: from u0 to u1 along the wall, from d0 to d1 out of it, as high as `top`. */
export function stand(f: Flat, x: number, z: number, yaw: number, [u0, u1]: number[], [d0, d1]: number[], top: number, make: (g: Geo) => void, bottom = 0, stuff: StuffName = 'wood') {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    xs: number[] = [],
    zs: number[] = []
  for (const u of [u0, u1])
    for (const d of [d0, d1]) {
      xs.push(x + u * c + d * s)
      zs.push(z - u * s + d * c)
    }
  f.item(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), top, g => g.at(x, 0, z, yaw, () => make(g)), bottom, stuff)
}

/** Tiles w by h on a wall between two heights, their joints counted from u0 and from the lower edge. `open` leaves out windows. */
export function tiled(g: Geo, u0: number, u1: number, y0: number, y1: number, w: number, h: number, p: Paint, joint: Paint, open: Rect[] = [], vary = 0.05) {
  const n = Math.max(1, Math.round((u1 - u0) / w)),
    m = Math.max(1, Math.round((y1 - y0) / h)),
    du = (u1 - u0) / n,
    dy = (y1 - y0) / m
  const parts = (a: number, b: number, c: number, d: number, make: (a: number, b: number, c: number, d: number) => void) => {
    // what a window leaves of a rectangle: below, above, left and right of it
    const o = open.find(o => a < o[2] - 1e-3 && c > o[0] + 1e-3 && b < o[3] - 1e-3 && d > o[1] + 1e-3)
    if (!o) return make(a, b, c, d)
    if (b < o[1]) make(a, b, c, o[1])
    if (d > o[3]) make(a, o[3], c, d)
    const [l, t] = [Math.max(b, o[1]), Math.min(d, o[3])]
    if (a < o[0]) make(a, l, o[0], t)
    if (c > o[2]) make(o[2], l, c, t)
  }
  const e = 0.0014
  parts(u0, y0, u1, y1, (a, b, c, d) => g.box(joint, a, b, 0.0005, c, d, 0.004, F.PZ | F.PX | F.NX | F.PY))
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++)
      parts(u0 + i * du, y0 + j * dy, u0 + (i + 1) * du, y0 + (j + 1) * dy, (a, b, c, d) => {
        if (c - a < 0.008 || d - b < 0.008) return
        g.rnd = (i * 47 + j * 91) & 255
        g.box(shade(p, 1 - vary * ((i * 0.37 + j * 0.61 + ((i * j) % 5) * 0.13) % 1)), a + e, b + e, 0.002, c - e, d - e, 0.0075, 63 - F.NZ)
      })
  g.rnd = 128
}

/** Square tiles laid diagonally between four walls. */
export function diamonds(f: Flat, x0: number, x1: number, z0: number, z1: number, size: number, p: Paint, joint: Paint, y = -0.006) {
  f.trim((x0 + x1) / 2, 0, (z0 + z1) / 2, g => g.box(joint, x0, y - 0.004, z0, x1, y - 0.0018, z1, F.PY))
  const d = size * Math.SQRT1_2,
    r = rng(97)
  const cut = (q: number[][], k: number, at: number, s: number) => {
    const out: number[][] = []
    q.forEach((a, i) => {
      const b = q[(i + 1) % q.length],
        u = s * (a[k] - at),
        v = s * (b[k] - at)
      if (u <= 0) out.push(a)
      if (u < 0 !== v < 0 && u !== v) out.push(a.map((c, j) => c + ((b[j] - c) * u) / (u - v)))
    })
    return out
  }
  const near = (x: number, z: number) => {
    let q = Math.min(x - x0, x1 - x, z - z0, z1 - z)
    for (const [a, b, c, e] of f.obstacles) q = Math.min(q, Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - z, 0, z - e)))
    return 1 - 0.5 * Math.exp(-Math.max(0, q) * 11)
  }
  for (let i = 0; x0 + i * d < x1 + d; i++)
    for (let j = i % 2; z0 + j * d < z1 + d; j += 2) {
      const x = x0 + i * d,
        z = z0 + j * d,
        tone = shade(p, 0.9 + 0.14 * r()),
        k = d - 0.0022
      let q = [
        [x, z + k],
        [x + k, z],
        [x, z - k],
        [x - k, z],
      ]
      q = cut(cut(cut(cut(q, 0, x0, -1), 0, x1, 1), 1, z0, -1), 1, z1, 1)
      if (q.length < 3) continue
      const c = [0, 1].map(a => q.reduce((s, v) => s + v[a], 0) / q.length)
      f.trim(c[0], 0, c[1], g => {
        // in fans of small pieces, so that the shade along the walls stays soft
        g.rnd = Math.floor(r() * 255)
        const n = 4
        q.forEach((a, i) => {
          const b = q[(i + 1) % q.length]
          const at = (s: number, t: number): Vec3 => [c[0] + (a[0] - c[0]) * s + (b[0] - c[0]) * t, y, c[1] + (a[1] - c[1]) * s + (b[1] - c[1]) * t]
          const v = (s: number, t: number) => {
            const w = at(s / n, t / n)
            return g.v(tone, w[0], w[1], w[2], 0, 1, 0, near(w[0], w[2]))
          }
          for (let s = 0; s < n; s++)
            for (let t = 0; t < n - s; t++) {
              const [k0, k1, k2] = [v(s, t), v(s + 1, t), v(s, t + 1)]
              g.tri(k0, k1, k2)
              if (s + t < n - 1) g.tri(k1, v(s + 1, t + 1), k2)
            }
        })
      })
    }
}

/** Boards or long tiles that run along z. Their shade along walls and below furniture is baked in as in the flat above. */
export function planks(f: Flat, [x0, z0, x1, z1]: Rect, wide: number, long: number, color: Paint, gap: number, joint: Paint, seed: number, vary = 0.26, y = -0.005, streaks = 0) {
  const r = rng(seed)
  const near = (x: number, z: number) => {
    let q = Math.min(x - x0 + 0.02, x1 - x + 0.02, z - z0 + 0.02, z1 - z + 0.02)
    for (const [a, b, c, e] of f.obstacles) q = Math.min(q, Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - z, 0, z - e)))
    return 0.99 - 0.5 * Math.exp(-Math.max(0, q) * 11)
  }
  f.trim((x0 + x1) / 2, 0, (z0 + z1) / 2, g => g.box(joint, x0, y - 0.004, z0, x1, y - 0.0018, z1, F.PY))
  const n = Math.round((x1 - x0) / wide)
  for (let i = 0; i < n; i++) {
    const a = x0 + ((x1 - x0) * i) / n,
      b = x0 + ((x1 - x0) * (i + 1)) / n
    for (let z = z0 - ((i * 0.5 + (i % 5) * 0.07) % 1) * long; z < z1 - 0.002; z += long) {
      const c = Math.max(z, z0),
        d = Math.min(z + long, z1)
      if (d - c < 0.006) continue
      f.trim((a + b) / 2, 0, (c + d) / 2, g => {
        g.rnd = Math.floor(r() * 255)
        const tone = shade(color, 1 - vary * r()),
          nx = streaks ? 5 : 2,
          nz = Math.max(1, Math.ceil((d - c) / (streaks ? 0.09 : 0.14))),
          worn = Array.from({ length: streaks ? (nx + 1) * (nz + 1) : 0 }, () => 1 - streaks * r() * r()),
          P: Vec3[] = []
        for (let v = 0; v <= nz; v++) for (let u = 0; u <= nx; u++) P.push([a + gap + (u * (b - a - 2 * gap)) / nx, y, d - gap - (v * (d - c - 2 * gap)) / nz])
        g.sheet(
          nx + 1,
          nz + 1,
          P,
          () => tone,
          (u, v) => near(P[v * (nx + 1) + u][0], P[v * (nx + 1) + u][2]),
          streaks ? (u, v) => worn[v * (nx + 1) + u] : undefined
        )
      })
    }
  }
}

const plastic = enamel(0xf6f5f1)
/** White leaf with its hinge at the origin, reaching along +u: handle and plate of white plastic on both faces, chipped edge. */
export function leaf(g: Geo, w: number, h = 1.99, p = white) {
  g.box(p, 0, 0.012, -0.019, w, h, 0.019)
  g.box(wood(0xb99a70), w, 0.012, -0.0185, w + 0.0012, h, 0.0185)
  g.box(steel, w + 0.001, 0.95, -0.009, w + 0.0026, 1.16, 0.009)
  for (const s of [-1, 1]) {
    const z = (v: number) => s * v,
      box = (a: number, b: number, c: number, d: number, e: number, k: number, q: Paint) => g.box(q, a, b, Math.min(z(c), z(k)), d, e, Math.max(z(c), z(k)))
    box(w - 0.082, 0.88, 0.019, w - 0.046, 1.12, 0.025, plastic)
    g.box(black, w - 0.067, 0.915, Math.min(z(0.025), z(0.0256)), w - 0.061, 0.935, Math.max(z(0.025), z(0.0256)))
    g.tube(plastic, [w - 0.064, 1.05, z(0.025)], [w - 0.064, 1.05, z(0.062)], 0.009, 0.009, 12)
    g.pipe(
      plastic,
      [
        [w - 0.064, 1.05, z(0.06)],
        [w - 0.1, 1.056, z(0.064)],
        [w - 0.14, 1.05, z(0.062)],
        [w - 0.175, 1.036, z(0.056)],
      ],
      0.0088,
      10
    )
  }
  for (const y of [0.2, 1.0, h - 0.25]) g.tube(plastic, [-0.006, y, 0.02], [-0.006, y + 0.085, 0.02], 0.0085, 0.0085, 10)
}

/** Boards painted white around an opening in a wall, its lining, and a strip of metal on the floor. */
export function casing(f: Flat, axis: 'x' | 'z', at: number, a: number, b: number, high: number, t: number, wide = 0.1, p = white, strip = true) {
  const along = axis === 'x',
    mid = (a + b) / 2,
    d = t / 2
  for (const u of [a, b, mid])
    f.trim(along ? u : at, u === mid ? high + 0.1 : 1, along ? at : u, g => {
      const box = (q: Paint, u0: number, y0: number, d0: number, u1: number, y1: number, d1: number) => (along ? g.box(q, u0, y0, at + d0, u1, y1, at + d1) : g.box(q, at + d0, y0, u0, at + d1, y1, u1))
      if (u === mid) {
        box(p, a, high - 0.016, -d - 0.001, b, high + 0.001, d + 0.001)
        for (const s of [-1, 1]) box(p, a - wide, high - 0.002, Math.min(s * d, s * (d + 0.018)), b + wide, high + wide, Math.max(s * d, s * (d + 0.018)))
        if (strip) box(metal(0xb9bab6), a, -0.004, -d - 0.01, b, 0.003, d + 0.01)
        return
      }
      const s = u === a ? -1 : 1
      box(p, Math.min(u, u - s * 0.016), 0, -d - 0.001, Math.max(u, u - s * 0.016), high, d + 0.001)
      for (const k of [-1, 1]) box(p, Math.min(u - s * 0.002, u + s * wide), 0, Math.min(k * d, k * (d + 0.018)), Math.max(u - s * 0.002, u + s * wide), high - 0.002, Math.max(k * d, k * (d + 0.018)))
    })
}

/** Curtain of folds between u0 and u1, from its rod down to y0. */
export function curtain(g: Geo, p: Paint, u0: number, u1: number, y0: number, y1: number, z: number, gather = 0) {
  const n = Math.max(18, Math.round((u1 - u0) / 0.012)),
    m = 10,
    folds = Math.max(4, Math.round((u1 - u0) / 0.055)),
    P: Vec3[] = [],
    c = (u0 + u1) / 2
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        v = j / m,
        u = u0 + (u1 - u0) * t
      P.push([u + (c - u) * gather * Math.sin(v * 3.14), y0 + (y1 - y0) * v, z + 0.022 * Math.sin(t * folds * 6.283 + Math.sin(v * 2.4)) * (1.1 - 0.4 * v)])
    }
  g.sheet(
    n + 1,
    m + 1,
    P,
    () => thin(p),
    i => 0.78 + 0.22 * Math.sin((i / n) * folds * 6.283)
  )
}
/** Rod with its brackets. */
export function rod(g: Geo, u0: number, u1: number, y: number, z = 0.09, p = steel, r = 0.009) {
  g.tube(p, [u0, y, z], [u1, y, z], r, r, 10)
  for (const u of [u0, u1]) g.globe(p, u, y, z, r * 1.7)
  for (const u of [u0 + 0.12, u1 - 0.12]) {
    g.tube(p, [u, y, 0], [u, y, z], 0.005, 0.005, 6)
    g.tube(p, [u, y, 0], [u, y, 0.006], 0.018, 0.018, 12)
  }
}
/** Window board of brown wood. */
export const sill = (g: Geo, u0: number, u1: number, y: number, depth = 0.17, p = wood(0x64321e)) => g.soft(p, u0 - 0.06, y - 0.034, -0.06, u1 + 0.06, y, depth, 0.008)

/** Ribbed radiator whose back is 3 cm from the wall. */
export function ribs(g: Geo, u0: number, u1: number, y0: number, y1: number) {
  g.box(white, u0, y0, 0.03, u1, y1, 0.09)
  for (let u = u0 + 0.018; u < u1 - 0.02; u += 0.034) g.box(white, u, y0 + 0.02, 0.09, u + 0.021, y1 - 0.02, 0.098, F.NOBOTTOM, 0.78)
  for (let u = u0 + 0.015; u < u1 - 0.02; u += 0.028) g.box(shade(white, 0.6), u, y1, 0.04, u + 0.016, y1 + 0.002, 0.08)
  for (const u of [u0 + 0.03, u1 - 0.03]) g.tube(ivory, [u, 0, 0.06], [u, y0 + 0.02, 0.06], 0.009, 0.009, 8)
  g.tube(ivory, [u1, y1 - 0.06, 0.06], [u1 + 0.075, y1 - 0.06, 0.06], 0.021, 0.018, 12)
}

/** Light switch or socket. */
export const plate = (g: Geo, u: number, y: number, p = black, w = 0.04) => {
  g.soft(p, u - w, y - 0.04, 0, u + w, y + 0.04, 0.009, 0.004)
  g.box(shade(p, 1.25), u - w * 0.7, y - 0.028, 0.009, u + w * 0.7, y + 0.028, 0.0115)
}
export const socket = (g: Geo, u: number, y: number) => {
  plate(g, u, y, chalk)
  g.tube(shade(chalk, 0.8), [u, y, 0.0115], [u, y, 0.0122], 0.021, 0.021, 14)
  for (const s of [-1, 1]) g.tube(black, [u + s * 0.009, y, 0.0121], [u + s * 0.009, y, 0.0126], 0.0028, 0.0028, 6)
}

/** Ladder-back chair of pine, its middle at the origin, looking to +z. */
export function chair(g: Geo, p = honeyPine) {
  for (const s of [-1, 1]) {
    g.box(p, s * 0.185 - 0.017, 0, 0.15, s * 0.185 + 0.017, 0.43, 0.184)
    g.box(p, s * 0.185 - 0.017, 0, -0.2, s * 0.185 + 0.017, 0.45, -0.166)
    g.at(s * 0.185, 0.45, -0.183, 0, () => g.box(p, -0.017, 0, -0.017, 0.017, 0.46, 0.017), 1, 0, -0.11)
    g.box(p, s * 0.185 - 0.01, 0.16, -0.166, s * 0.185 + 0.01, 0.19, 0.15)
    g.box(p, s * 0.185 - 0.01, 0.37, -0.166, s * 0.185 + 0.01, 0.42, 0.15)
  }
  g.box(p, -0.17, 0.37, 0.156, 0.17, 0.42, 0.176)
  g.box(p, -0.17, 0.2, 0.16, 0.17, 0.225, 0.176)
  g.soft(p, -0.21, 0.43, -0.2, 0.21, 0.452, 0.205, 0.01)
  for (const [y, h] of [
    [0.58, 0.05],
    [0.7, 0.05],
    [0.82, 0.065],
  ])
    g.at(0, y, -0.183 - (y - 0.45) * 0.11, 0, () => g.box(p, -0.17, 0, -0.008, 0.17, h, 0.008), 1, 0, -0.11)
}
/** The same standing on its seat, legs up. `y` is the height of the table. */
export const upturned = (g: Geo, x: number, y: number, z: number, yaw: number, p = honeyPine) => g.at(x, y + 0.455, z, yaw, () => g.at(0, 0, 0, 0, () => chair(g, p), 1, 0, Math.PI))

/** Open rack of posts and slats, its back against the wall. */
export function rack(g: Geo, u0: number, u1: number, d: number, h: number, levels: number[], p: Paint, slats = 5) {
  for (const u of [u0, u1 - 0.036]) {
    for (const z of [0.004, d - 0.04]) g.box(p, u, 0, z, u + 0.036, h, z + 0.036)
    for (const y of levels) g.box(p, u + 0.006, y - 0.045, 0.04, u + 0.03, y - 0.004, d - 0.04)
  }
  for (const y of levels) {
    for (const z of [0.012, d - 0.03]) g.box(p, u0 + 0.036, y - 0.045, z, u1 - 0.036, y - 0.004, z + 0.018)
    for (let i = 0; i < slats; i++) {
      const w = (d - 0.012) / slats
      g.rnd = (i * 53 + y * 90) & 255
      g.box(p, u0 + 0.03, y - 0.004, 0.006 + i * w + 0.004, u1 - 0.03, y + 0.012, 0.006 + (i + 1) * w - 0.004)
    }
  }
}

/** Closed bookcase without doors: sides, back and boards. */
export function bookcase(g: Geo, u0: number, u1: number, d: number, h: number, levels: number[], p: Paint, back = shade(p, 0.7)) {
  g.box(back, u0 + 0.001, 0, 0.002, u1 - 0.001, h - 0.002, 0.008)
  for (const u of [u0, u1 - 0.018]) g.box(p, u, 0, 0, u + 0.018, h, d)
  for (const y of [0.06, ...levels, h - 0.018]) g.box(p, u0 + 0.018, y, 0.008, u1 - 0.018, y + 0.018, d - 0.003)
  g.box(p, u0 + 0.018, 0, d - 0.03, u1 - 0.018, 0.06, d - 0.014)
}

const milk = enamel(0xc9d6e2)
/** Light wood around frosted panes. Doors reach the whole height, else there are `rows` drawers. */
export function frosted(g: Geo, u0: number, u1: number, d: number, h: number, columns: number, rows: number, open = -1) {
  const w = (u1 - u0) / columns,
    foot = 0.1,
    fh = (h - 0.03 - foot) / rows
  g.box(shade(birch, 0.86), u0 + 0.004, foot, 0, u1 - 0.004, h - 0.022, d - 0.022)
  g.box(birch, u0, h - 0.024, 0, u1, h, d)
  for (const u of [u0, ...Array.from({ length: columns - 1 }, (_, i) => u0 + (i + 1) * w - 0.02), u1 - 0.04]) for (const z of [0.01, d - 0.05]) g.box(birch, u, 0, z, u + 0.04, foot + 0.01, z + 0.04)
  for (let i = 0; i < columns; i++)
    for (let j = 0; j < rows; j++) {
      const a = u0 + i * w + 0.003,
        b = u0 + (i + 1) * w - 0.003,
        y = foot + j * fh + 0.003,
        t = foot + (j + 1) * fh - 0.003,
        out = open === i * rows + j ? 0.13 : 0,
        e = rows > 1 ? 0.034 : 0.075,
        z = d - 0.02 + out
      g.rnd = (i * 71 + j * 37 + 30) & 255
      g.box(birch, a, y, z, b, y + e, z + 0.02)
      g.box(birch, a, t - e, z, b, t, z + 0.02)
      g.box(birch, a, y + e, z, a + e, t - e, z + 0.02)
      g.box(birch, b - e, y + e, z, b, t - e, z + 0.02)
      g.box(milk, a + e, y + e, z + 0.004, b - e, t - e, z + 0.012)
      if (rows > 1) {
        g.box(wood(0xd79a58), (a + b) / 2 - 0.09, t - 0.026, z + 0.02, (a + b) / 2 + 0.09, t - 0.012, z + 0.034)
        if (out) for (const u of [a + 0.02, b - 0.03]) g.box(birch, u, y + 0.02, d - 0.03, u + 0.01, t - 0.03, z)
      } else {
        const u = i % 2 ? a + e / 2 : b - e / 2
        g.box(wood(0xd08c4c), u - 0.013, h * 0.42, z + 0.02, u + 0.013, h * 0.42 + 0.17, z + 0.034)
      }
    }
  g.rnd = 128
}

/** Two white shades on a bar that hangs from chains, along u. The bulbs glow warm or white. */
export function chandelier(f: Flat, x: number, z: number, yaw: number, ceiling: number, bulbs: [number, number], ribbed: boolean) {
  const iron = enamel(0x3a3634)
  f.item(x - 0.3, z - 0.3, x + 0.3, z + 0.3, ceiling - 0.02, g =>
    g.at(x, 0, z, yaw, () => {
      const bar = ceiling - 0.52
      g.tube(iron, [0, ceiling - 0.05, 0], [0, ceiling, 0], 0.03, 0.05, 16)
      g.globe(iron, 0, ceiling - 0.07, 0, 0.032)
      const link = (a: Vec3, b: Vec3, turn: number) => {
        const m: Vec3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
          d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
          s: Vec3 = turn ? [0, 0, 0.0085] : [(d[1] / 0.03) * 0.0085, (-d[0] / 0.03) * 0.0085, 0]
        g.pipe(
          iron,
          [a, [m[0] + s[0], m[1] + s[1], m[2] + s[2]], b, [m[0] - s[0], m[1] - s[1], m[2] - s[2]], a],
          0.0022,
          5
        )
      }
      const chain = (P: Vec3[]) => {
        let k = 0
        for (let i = 0; i + 1 < P.length; i++) {
          const [a, b] = [P[i], P[i + 1]],
            n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.026)),
            at = (t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
          for (let j = 0; j < n; j++) link(at(j / n - 0.04 / n), at((j + 1) / n + 0.04 / n), k++ % 2)
        }
      }
      for (const s of [-1, 1]) {
        chain([
          [s * 0.02, ceiling - 0.09, 0],
          [s * 0.29, bar + 0.02, 0],
        ])
        for (const [u, low] of [
          [0.035, 0.36],
          [0.085, 0.3],
        ])
          chain([
            [s * 0.012, ceiling - 0.09, 0.02],
            [s * u, ceiling - low, 0.024],
            [s * (u + 0.028), ceiling - low, 0.024],
            [s * (u + 0.02), ceiling - 0.16, 0.01],
          ])
      }
      g.tube(iron, [-0.4, bar, 0], [0.4, bar, 0], 0.0115, 0.0115, 12)
      for (const u of [-0.4, 0, 0.4]) g.globe(iron, u, bar, 0, 0.02)
      bulbs.forEach((c, i) => {
        const u = i ? 0.29 : -0.29,
          lit = c === 0xffffff,
          opal = lit ? paint(MAT.GLOW, 0xfff6e6) : enamel(0xf4ede1)
        g.tube(iron, [u, bar - 0.075, 0], [u, bar, 0], 0.026, 0.018, 14)
        const prof: [number, number][] = []
        for (let k = 0; k <= 9; k++) {
          const t = (k / 9) * 1.5
          prof.push([0.026 + 0.116 * Math.sin(t), bar - 0.075 - 0.115 * (1 - Math.cos(t))])
        }
        const [r, y] = prof[9]
        // outside, lip and inside
        g.lathe(opal, u, 0, [[r - 0.003, y - 0.001], [r + 0.004, y - 0.004], [r + 0.004, y + 0.006], ...prof.slice(0, 9).reverse()], ribbed ? 40 : 30)
        g.lathe(shade(lit ? glow : opal, lit ? 1 : 0.95), u, 0, [...prof.map(([a, b]): [number, number] => [Math.max(0.001, a - 0.004), b - 0.004])], 30)
        if (ribbed) for (let k = 0; k < 26; k++) {
          const a = (k * 6.283) / 26
          g.pipe(shade(opal, 0.86), prof.slice(2).map(([q, h]): Vec3 => [u + (q + 0.0015) * Math.cos(a), h, (q + 0.0015) * Math.sin(a)]), 0.0014, 4)
        }
        g.globe(lit ? paint(MAT.GLOW, 0xffffff) : paint(MAT.GLOW, 0xff8a3c), u, bar - 0.13, 0, 0.034)
      })
    }), ceiling - 0.8, 'sheet')
}

/** Pot with its soil, standing on y. */
export function pot(g: Geo, x: number, y: number, z: number, r: number, h: number, p: Paint, saucer = false) {
  if (saucer) g.lathe(p, x, z, [[r * 0.8, y], [r * 1.1, y + 0.012], [r * 1.05, y + 0.012], [r * 0.8, y + 0.006]], 20)
  g.lathe(
    p,
    x,
    z,
    [
      [r * 0.72, y],
      [r * 0.76, y + 0.003],
      [r * 0.95, y + h * 0.82],
      [r, y + h * 0.83],
      [r * 1.01, y + h],
      [r * 0.92, y + h],
      [r * 0.88, y + h * 0.86],
    ],
    22,
    0.72
  )
  g.tube(plain(0x35281f), [x, y + h * 0.84, z], [x, y + h * 0.87, z], r * 0.9, r * 0.9, 18)
}

/** Shrub with stems and leaves of a given size: jade plants, a lemon tree, a rubber plant. */
export function shrub(g: Geo, x: number, y: number, z: number, h: number, wide: number, stems: number, leaves: number, size: [number, number], colours: number[], seed: number, droop = 0) {
  const r = rng(seed),
    bark = plain(0x6a5a3c)
  for (let i = 0; i < stems; i++) {
    const a = i * 2.4 + r(),
      lean = wide * (0.25 + 0.75 * r()),
      top: Vec3 = [x + Math.cos(a) * lean, y + h * (0.62 + 0.38 * r()), z + Math.sin(a) * lean],
      mid: Vec3 = [x + Math.cos(a) * lean * 0.35, y + h * 0.42, z + Math.sin(a) * lean * 0.35]
    g.pipe(bark, [[x + Math.cos(a) * 0.01, y, z + Math.sin(a) * 0.01], mid, top], 0.0028 + h * 0.004, 5)
    for (let k = 0; k < leaves; k++) {
      const t = 0.18 + (0.82 * k) / (leaves - 1),
        q = k * 2.4 + a,
        base: Vec3 = t < 0.5 ? [x + (mid[0] - x) * t * 2, y + (mid[1] - y) * t * 2, z + (mid[2] - z) * t * 2] : [mid[0] + (top[0] - mid[0]) * (t * 2 - 1), mid[1] + (top[1] - mid[1]) * (t * 2 - 1), mid[2] + (top[2] - mid[2]) * (t * 2 - 1)],
        l = size[0] * (0.7 + 0.5 * r()),
        up = 0.35 + 0.5 * r() - droop
      blade(
        g,
        plain(colours[Math.floor(r() * colours.length)]),
        base,
        [base[0] + Math.cos(q) * l * 0.55, base[1] + l * up, base[2] + Math.sin(q) * l * 0.55],
        [base[0] + Math.cos(q) * l, base[1] + l * (up * 0.7 - droop), base[2] + Math.sin(q) * l],
        size[1],
        4
      )
    }
  }
}

/** Glass jar with something in it and a lid. */
export function jar(g: Geo, x: number, y: number, z: number, r: number, h: number, full: number, inside: number, lid?: Paint) {
  if (full > 0) g.tube(plain(inside), [x, y + 0.006, z], [x, y + 0.006 + h * full, z], r * 0.93, r * 0.93, 18)
  g.lathe(
    glass,
    x,
    z,
    [
      [r * 0.9, y],
      [r, y + 0.01],
      [r, y + h * 0.78],
      [r * 0.76, y + h * 0.9],
      [r * 0.76, y + h],
    ],
    20
  )
  g.tube(shade(glass, 0.9), [x, y, z], [x, y + 0.005, z], r * 0.9, r * 0.9, 18)
  if (lid) g.tube(lid, [x, y + h * 0.97, z], [x, y + h * 1.08, z], r * 0.82, r * 0.82, 18)
}

/** Round tin or plastic pot with a label and a lid. */
export function tin(g: Geo, x: number, y: number, z: number, r: number, h: number, body: number, lid: number, label?: number) {
  g.tube(enamel(body), [x, y, z], [x, y + h * 0.82, z], r, r, 18)
  g.tube(enamel(lid), [x, y + h * 0.82, z], [x, y + h, z], r * 0.86, r * 0.84, 18)
  if (label !== undefined) g.tube(plain(label), [x, y + h * 0.2, z], [x, y + h * 0.62, z], r * 1.012, r * 1.012, 18, false)
}

/** Sheets of paper and leaflets lying about. */
export function papers(g: Geo, x: number, y: number, z: number, n: number, seed: number, wide = 0.2, colours = [0xf4f2ec, 0xe9e6dd, 0xd9dfe6, 0xf0dcc0]) {
  const r = rng(seed)
  for (let i = 0; i < n; i++) g.at(x + (r() - 0.5) * wide * 0.7, y + i * 0.0032, z + (r() - 0.5) * 0.06, (r() - 0.5) * 0.9, () => g.box(plain(colours[i % colours.length]), -wide / 2, 0, -wide * 0.34, wide / 2, 0.0026, wide * 0.34))
}

/** Pile of books lying flat. */
export function pile(g: Geo, x: number, y: number, z: number, n: number, seed: number, w = 0.21, d = 0.15, colours = [0x2b2d38, 0xd8d3c6, 0x7a3330, 0x394f66, 0xc6b48a, 0x4a4a4c]) {
  const r = rng(seed)
  let h = y
  for (let i = 0; i < n; i++) {
    const t = 0.012 + 0.022 * r(),
      k = 0.82 + 0.2 * r()
    g.at(x + (r() - 0.5) * 0.02, h, z, (r() - 0.5) * 0.25, () => {
      const c = plain(colours[Math.floor(r() * colours.length)])
      g.box(plain(0xf1ecdf), (-w * k) / 2 + 0.003, 0.002, -d / 2 + 0.003, (w * k) / 2 - 0.003, t - 0.002, d / 2 - 0.003)
      g.box(c, (-w * k) / 2, 0, -d / 2, (w * k) / 2, 0.0022, d / 2)
      g.box(c, (-w * k) / 2, t - 0.0022, -d / 2, (w * k) / 2, t, d / 2)
      g.box(c, (-w * k) / 2, 0.002, d / 2 - 0.0035, (w * k) / 2, t - 0.002, d / 2)
    })
    h += t + 0.0005
  }
  return h
}

/** Flat screen on its foot, facing +z. */
export function monitor(g: Geo, x: number, y: number, z: number, yaw: number, w: number, h: number) {
  g.at(x, y, z, yaw, () => {
    g.soft(graphite, -0.1, 0, -0.08, 0.1, 0.012, 0.08, 0.005)
    g.box(graphite, -0.022, 0.01, -0.03, 0.022, 0.15, -0.012)
    g.soft(graphite, -w / 2, 0.1, -0.014, w / 2, 0.1 + h, 0.014, 0.004)
    g.box(enamel(0x0c0d11), -w / 2 + 0.01, 0.116, 0.014, w / 2 - 0.01, 0.09 + h, 0.0152)
  })
}
/** Cable along points. */
export const cable = (g: Geo, P: Vec3[], r = 0.0028, p = black) => g.pipe(p, P, r, 6)
