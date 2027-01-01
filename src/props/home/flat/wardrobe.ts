import type { Vec3 } from '../../../contracts'
import { rng } from '../../../math'
import { F, MAT, fbm, paint, shade, type Geo } from '../../geo'
import { Flat, black, blossom, digits, enamel, glow, half, image, metal, plain, steel, thin, wood } from './kit'

// The bedroom's fitted furniture: cream panels in frames of reddish brown wood, small plates of brushed steel to pull at.
const brown = wood(0x6e4c3a),
  stile = paint(MAT.GRAIN_Y, 0x694836),
  panel = paint(MAT.WALL, 0xf3eee4),
  gap = plain(0x1c1411),
  brushed = metal(0xc6c9ca),
  TALL = 2.698,
  LEFT = -2.4,
  BEND = -1.74,
  SIDE = -1.4,
  DEEP = -3.38,
  NEAR = -2.87,
  BACK = -3.93,
  WALL = -0.99

/** Doors in pairs along a line from (x, z) to (X, Z), which they face from the right. */
function doors(g: Geo, x: number, z: number, X: number, Z: number, n: number) {
  const long = Math.hypot(X - x, Z - z),
    w = long / n,
    [low, high] = [0.088, TALL - 0.074]
  g.at(x, 0, z, Math.atan2(z - Z, X - x), () => {
    g.box(gap, 0, low - 0.01, -0.03, long, high + 0.01, -0.006)
    g.box(brown, 0, 0, -0.03, long, low - 0.004, -0.004)
    for (let i = 0; i < n; i++) {
      const a = w * i + 0.0016,
        b = w * (i + 1) - 0.0016,
        t = 0.019,
        row = (high - low - 0.018) / 4
      for (const u of [a, b - t]) g.box(stile, u, low, -0.006, u + t, high, 0.016)
      for (let k = 0; k <= 4; k++) g.box(brown, a + t, low + k * row, -0.006, b - t, low + k * row + 0.018, 0.0152)
      for (let k = 0; k < 4; k++) g.box(panel, a + t, low + k * row + 0.018, -0.006, b - t, low + (k + 1) * row, 0.0115, F.PZ, 0.985)
      // a bent plate on the stile where the two of a pair meet
      const [u, s] = i % 2 ? [a, 1] : [b, -1],
        y = low + 2 * row + 0.009,
        p = (d: number) => u + s * d
      g.box(brushed, Math.min(p(0.001), p(0.03)), y - 0.041, 0.0155, Math.max(p(0.001), p(0.03)), y + 0.041, 0.0185)
      g.box(brushed, Math.min(p(0.001), p(0.0045)), y - 0.041, 0.018, Math.max(p(0.001), p(0.0045)), y + 0.041, 0.036)
    }
  })
}

export function wardrobe(f: Flat) {
  f.item(LEFT, BACK, WALL, DEEP, TALL, g => {
    g.box(gap, LEFT + 0.018, 0.02, BACK, BEND, TALL - 0.08, DEEP - 0.03)
    g.box(stile, LEFT, 0, BACK, LEFT + 0.018, TALL - 0.074, DEEP - 0.004)
    doors(g, LEFT, DEEP, BEND, DEEP, 2)
    doors(g, BEND, DEEP, SIDE, NEAR, 2)
    // the canopy follows the fronts, a hand's breadth in front of them, with a small lamp over each pair of doors
    const out = 0.11,
      long = Math.hypot(SIDE - BEND, NEAR - DEEP),
      [dx, dz] = [(SIDE - BEND) / long, (NEAR - DEEP) / long],
      // where the line before the slanted doors has a given z
      across = (z: number) => BEND - dz * out + ((z - DEEP - dx * out) * dx) / dz,
      y = TALL - 0.07
    // it begins at the inner corner, from where all others are in view
    const edge: [number, number][] = [[across(DEEP + out), DEEP + out], [across(NEAR), NEAR], [WALL, NEAR], [WALL, BACK], [LEFT - 0.004, BACK], [LEFT - 0.004, DEEP + out]]
    g.poly(brown, edge.map(([x, z]): Vec3 => [x, TALL, z]))
    g.poly(shade(brown, 0.8), edge.map(([x, z]): Vec3 => [x, y, z]).reverse())
    edge.forEach(([x, z], i) => {
      const [X, Z] = edge[(i + 1) % edge.length]
      g.poly(brown, [[x, y, z], [X, y, Z], [X, TALL, Z], [x, TALL, z]])
    })
    for (const [x, z] of [[(LEFT + BEND) / 2, DEEP + 0.058], [(BEND + SIDE) / 2 - dz * 0.058, (DEEP + NEAR) / 2 + dx * 0.058]]) {
      g.tube(steel, [x, y - 0.006, z], [x, y + 0.001, z], 0.034, 0.036, 28)
      g.tube(glow, [x, y - 0.0068, z], [x, y - 0.0058, z], 0.024, 0.024, 24)
    }
  })
  // the cheek towards the chest of drawers
  f.item(SIDE, DEEP, WALL, NEAR, TALL - 0.08, g => {
    g.box(gap, SIDE + 0.01, 0, DEEP, WALL, TALL - 0.08, NEAR - 0.02)
    g.box(stile, SIDE - 0.002, 0, NEAR - 0.02, WALL, TALL - 0.074, NEAR)
  })
  f.block(BEND + 0.1, DEEP, SIDE, -3.13)
}

/** Five white drawers and a shallow one of frosted glass; on top the alarm clock, a peony in a blue vase and a ring of white stone. */
export function chest(f: Flat) {
  f.item(-1.388, -2.846, -0.994, -1.954, 1.04, g => {
    g.at(-1.391, 0, -2.4, -half, () => {
      const w = 0.446,
        foot = 0.062,
        row = (1.028 - foot) / 6
      g.box(gap, -w + 0.02, 0.01, -0.393, w - 0.02, 1.03, -0.024)
      for (const s of [-1, 1]) g.box(stile, Math.min(s * w, s * (w - 0.022)), 0, -0.393, Math.max(s * w, s * (w - 0.022)), 1.03, 0)
      g.box(brown, -w + 0.022, 0, -0.03, w - 0.022, foot - 0.003, -0.006)
      for (let i = 0; i < 6; i++) {
        const y = foot + i * row,
          [a, b, top] = [-w + 0.0245, w - 0.0245, y + row - 0.003]
        // the front in its own frame
        g.box(brown, a, y, -0.024, b, y + 0.019, 0)
        g.box(brown, a, top - 0.019, -0.024, b, top, 0)
        for (const u of [a, b - 0.019]) g.box(stile, u, y + 0.019, -0.024, u + 0.019, top - 0.019, -0.0004)
        if (i < 5) g.box(plain(0xf7f4ee), a + 0.019, y + 0.019, -0.02, b - 0.019, top - 0.019, -0.0055, F.PZ)
        else {
          g.box(enamel(0xa9c4cd), a + 0.019, y + 0.019, -0.02, b - 0.019, top - 0.019, -0.0055, F.PZ)
          g.box(enamel(0x86a6b2), a + 0.036, y + 0.033, -0.0055, b - 0.036, top - 0.033, -0.005, F.PZ)
        }
        g.box(brushed, -0.046, top - 0.004, -0.01, 0.046, top - 0.001, 0.021)
        g.box(brushed, -0.046, top - 0.026, 0.0185, 0.046, top - 0.001, 0.021)
      }
    })
    g.box(brown, -1.41, 1.031, -2.86, -0.975, 1.056, -1.94)
    // television on the wall, a slim frame around dark glass
    g.box(plain(0x17171a), -1.036, 1.37, -2.847, -0.974, 1.976, -1.94)
    g.soft(black, -1.053, 1.362, -2.853, -1.03, 1.98, -1.934, 0.005)
    g.box(enamel(0x0a0b0d), -1.0545, 1.376, -2.846, -1.0525, 1.973, -1.941, F.NX)
    g.box(metal(0x777b80), -1.0546, 1.366, -2.42, -1.0525, 1.37, -2.37, F.NX)
    g.pipe(black, [[-1.0, 1.37, -2.3], [-0.984, 1.24, -2.315], [-0.982, 1.06, -2.28]], 0.005, 8)
    const top = 1.056
    g.thing(() =>
      g.at(-1.24, top, -2.735, -half - 0.25, () => {
        const grey = plain(0xa9abb0)
        g.soft(grey, -0.062, 0, -0.045, 0.062, 0.03, 0.05, 0.008)
        g.at(0, 0.024, -0.006, 0, () => {
          g.soft(grey, -0.058, 0, -0.016, 0.058, 0.098, 0.006, 0.007)
          g.box(paint(MAT.GLOW, 0xff3f86), -0.046, 0.034, 0.006, 0.046, 0.085, 0.0066, F.PZ)
          digits(g, plain(0x4a0f26), -0.036, 0.044, 0.0068, 0.032, '12:58')
          g.box(shade(grey, 0.7), -0.046, 0.012, 0.006, 0.046, 0.022, 0.0066, F.PZ)
        }, 1, 0, -0.24)
      }),
    )
    g.thing(() =>
      g.at(-1.15, top, -2.46, 0.4, () => {
        const r = rng(83)
        g.lathe(enamel(0x6fb1c4), 0, 0, [[0.044, 0], [0.052, 0.008], [0.062, 0.05], [0.064, 0.095], [0.054, 0.14], [0.046, 0.158], [0.05, 0.168], [0.045, 0.168], [0.04, 0.14], [0, 0.13]], 36)
        g.tube(plain(0x5f7c48), [0, 0.12, 0], [0.006, 0.2, 0.004], 0.004, 0.003, 7)
        // a full flower: rings of petals that close towards the middle
        for (let j = 0; j < 9; j++) {
          const n = 12 - j
          for (let i = 0; i < n; i++) {
            const a = (i / n) * 6.283 + j * 0.9,
              rise = -0.35 + j * 0.19, // the outer ones hang, the inner ones stand
              l = 0.062 - j * 0.0034 + 0.006 * r(),
              [c, s] = [Math.cos(a), Math.sin(a)],
              p: Vec3[] = []
            for (let v = 0; v < 5; v++)
              for (let u = -2; u <= 2; u++) {
                const t = v / 4,
                  turn = rise + t * 0.95,
                  d = 0.006 + l * t * Math.cos(turn * 0.8) * (1 - 0.03 * u * u * t),
                  h = 0.196 + j * 0.0025 + l * t * Math.sin(turn) + 0.0016 * u * u * t + 0.003 * Math.sin(u * 2 + i) * t,
                  q = (u / 2) * (0.006 + 0.021 * Math.sin(Math.min(1, t * 1.25) * 1.5))
                p.push([0.006 + c * d - s * q, h, 0.004 + s * d + c * q])
              }
            g.sheet(5, 5, p, () => thin(plain([0xf0e5b0, 0xf6efcf, 0xe8d993][(i + j) % 3])), (_, v) => 0.62 + 0.095 * v)
          }
        }
        for (const a of [0.4, 2.6, 4.4]) blossom(g, plain(0x6d8c4e), [0.03 * Math.cos(a), 0.176, 0.03 * Math.sin(a)], 0.034)
      }),
    )
    g.thing(() =>
      g.at(-1.2, top, -2.29, -half + 0.35, () => {
        const white = plain(0xece4dc),
          n = 30,
          P: Vec3[] = []
        for (let j = 0; j <= 10; j++)
          for (let i = 0; i <= n; i++) {
            const a = (i / n) * 6.2832,
              b = -(j / 10) * 6.2832,
              R = 0.046 + 0.024 * Math.cos(b)
            P.push([R * Math.cos(a), Math.max(0.0005, 0.066 + R * Math.sin(a)), 0.02 * Math.sin(b)])
          }
        g.sheet(n + 1, 11, P, () => white)
      }),
    )
  })
}

/** A meadow on canvas between the bathroom door and the wardrobe: runs of thin paint, stalks, yellow and white heads. */
export function meadow(f: Flat) {
  f.trim(-2.69, 1.8, -3.93, g =>
    g.thing(() => {
      const [x0, y0, x1, y1] = [-2.9, 1.58, -2.47, 1.99],
        z = -3.914,
        [w, h] = [x1 - x0, y1 - y0],
        r = rng(61),
        at = (u: number, v: number, k: number): Vec3 => [x0 + Math.min(0.995, Math.max(0.005, u)) * w, y0 + Math.min(0.995, Math.max(0.005, v)) * h, z + k * 0.0003]
      g.box(plain(0x8d9778), x0, y0, -3.94, x1, y1, z)
      const tones = [0x49533a, 0x566142, 0x68724b, 0x7f8857, 0x9ca072, 0xbcbd90, 0xcdd0ab, 0xc3cfc0, 0xb4c6c3]
      // clouds of colour, darker towards the ground
      const rgb = tones.map(c => [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255] as Vec3)
      image(g, MAT.WALL, 44, 42, (u, v) => at(u, v, 1), (u, v) => {
        const k = Math.max(0, Math.min(7.99, 1.2 + 6.6 * v ** 0.75 + 4 * (fbm(u * 5, v * 5, 17) - 0.5))),
          [a, b] = [rgb[Math.floor(k)], rgb[Math.floor(k) + 1]],
          dab = 0.88 + 0.24 * fbm(u * 26, v * 9, 23)
        return a.map((w, i) => Math.min(1, (w + (b[i] - w) * (k % 1)) * dab)) as Vec3
      })
      const spot = (c: number, k: number, u: number, v: number, s: number, m = 8) =>
        g.poly(plain(c), Array.from({ length: m }, (_, i) => {
          const a = (i / m) * 6.283,
            d = s * (0.65 + 0.5 * r())
          return at(u + d * Math.cos(a), v + d * Math.sin(a), k)
        }))
      for (let i = 0; i < 64; i++) {
        const u = 0.02 + r() * 0.96,
          top = 0.3 + r() * 0.5,
          lean = (r() - 0.5) * 0.2,
          c = plain([0x23261c, 0x2f3524, 0x8f9a5c, 0x1f2119][i % 4]),
          s = 0.0018 + r() * 0.0025
        for (let k = 0; k < 4; k++) {
          const p = (t: number): [number, number] => [u + lean * t * t, 0.01 + top * t],
            [[a, b], [A, B]] = [p(k / 4), p((k + 1) / 4)]
          g.poly(c, [at(a - s, b, 3), at(a + s, b, 3), at(A + s, B, 3), at(A - s, B, 3)])
        }
      }
      for (let i = 0; i < 60; i++) spot([0x25281e, 0xe9e8dc, 0xd9b52c][i % 3], 4, r(), 0.3 + r() * 0.66, 0.004 + r() * 0.006, 6)
      for (let i = 0; i < 24; i++) {
        const [u, v, s] = [0.06 + r() * 0.88, 0.28 + r() * 0.6, 0.02 + r() * 0.026],
          c = i % 5 === 1 ? 0xf1efe6 : i % 7 === 3 ? 0x8ea7ad : [0xf2c31c, 0xe6ae16, 0xf6d650][i % 3]
        for (let k = 0; k < 7; k++) {
          const a = k * 0.898 + i,
            p = (d: number, q: number) => at(u + s * (d * Math.cos(a) - q * Math.sin(a)), v + s * (d * Math.sin(a) + q * Math.cos(a)), 5 + (k % 3) * 0.5)
          g.poly(plain(c), [p(0.15, -0.12), p(0.75, -0.34), p(1.05, 0), p(0.75, 0.34), p(0.15, 0.12)])
        }
        spot(0xb9801c, 7, u, v, s * 0.26, 7)
      }
    }),
  )
}
