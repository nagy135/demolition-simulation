import type { Vec3 } from '../contracts'
import { F, FLAG, Geo, MAT, fbm, noise, paint, pick, shade, span, type Paint, type Rand } from './geo'
import type { Forest } from './nature'
import { drain, manhole } from './street'

export const ASPHALT = paint(MAT.ASPHALT, 0xe6e3de)
export const PAVING = paint(MAT.PAVING, 0xe4ded4)
export const LAWN = paint(MAT.GRASS, 0xf0eede)
export const SOIL = paint(MAT.DIRT, 0xe8dccb)
export const KERB = paint(MAT.CONCRETE, 0xdcd8d0)
export const LINE = paint(MAT.ROAD_PAINT, 0xf2f1ea)
export const KERB_H = 0.12

/** Flat piece of ground, cut into cells so stains and wear can vary its tone. */
export function patch(g: Geo, p: Paint, x0: number, z0: number, x1: number, z1: number, y: number, cell: number, seed = 0, vary = 0.13, ao?: (x: number, z: number) => number) {
  if (x1 - x0 < 0.01 || z1 - z0 < 0.01) return
  const n = Math.max(1, Math.round((x1 - x0) / cell)), m = Math.max(1, Math.round((z1 - z0) / cell))
  const o = g.nv
  g.room((n + 1) * (m + 1), n * m * 6)
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n, z = z1 + ((z0 - z1) * j) / m
    const w = g.world(x, 0, z), t = 1 + vary * (fbm(w[0] / 11, w[2] / 11, seed) * 1.1 + 0.5 * noise(w[0] / 2.3, w[2] / 2.3, seed + 9))
    g.v(p, x, y, z, 0, 1, 0, ao ? ao(x, z) : 1, x, z, t)
  }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const a = o + j * (n + 1) + i
    g.tri(a, a + 1, a + n + 2)
    g.tri(a, a + n + 2, a + n + 1)
  }
}

/** Plain ground 6 cm below the detailed one, leaving out the site: hairline seams then show earth instead of sky. */
export function underlay(g: Geo, p: Paint, E: number, cx: number, cz: number) {
  for (const [a, b, c, d] of [[-E, -E, E, -cz], [-E, cz, E, E], [-E, -cz, -cx, cz], [cx, -cz, E, cz]]) patch(g, p, a, b, c, d, -0.06, 40)
}

/** Raised block with kerb, rounded corners and a pavement ring of width `ring`; the asphalt cut off by the corners is filled in. */
export function kerbed(g: Geo, r: Rand, x0: number, z0: number, x1: number, z1: number, ring: number, fine: number, pave = PAVING, road = ASPHALT) {
  const R = Math.min(4.5, ring + 1), n = fine < 2 ? 5 : 1, y = KERB_H, k = 0.14, cell = fine === 0 ? 1.8 : fine === 1 ? 5 : 1e4
  const c: [number, number, number, number][] = [[x1, z1, 1, 1], [x1, z0, 1, -1], [x0, z0, -1, -1], [x0, z1, -1, 1]]
  g.rnd = Math.floor(r() * 256)
  // straight runs: kerb face, kerb top, paving
  const run = (len: number, make: (f: () => void) => void) => make(() => {
    const L = len - 2 * R, m = fine < 2 ? Math.max(1, Math.round(L / (fine ? 8 : 2))) : 1
    for (let i = 0; i < m; i++) {
      const a = (L * i) / m, b = (L * (i + 1)) / m, t = shade(KERB, fine < 2 ? 0.86 + 0.16 * r() : 0.95)
      g.quad(t, a, -0.02, 0, b, -0.02, 0, b, y - 0.015, 0, a, y - 0.015, 0, 0.55, 0.55, 1)
      g.quad(t, a, y - 0.015, 0, b, y - 0.015, 0, b, y, -0.02, a, y, -0.02)
      g.quad(t, a, y, -0.02, b, y, -0.02, b, y, -k, a, y, -k)
    }
    patch(g, pave, 0, -ring, L, -k, y, cell, 3, 0.1)
  })
  run(x1 - x0, f => g.at(x0 + R, 0, z1, 0, f))
  run(x1 - x0, f => g.at(x1 - R, 0, z0, Math.PI, f))
  run(z1 - z0, f => g.at(x1, 0, z1 - R, Math.PI / 2, f))
  run(z1 - z0, f => g.at(x0, 0, z0 + R, -Math.PI / 2, f))
  for (const [cx, cz, sx, sz] of c) {
    const ox = cx - sx * R, oz = cz - sz * R, ix = cx - sx * ring, iz = cz - sz * ring
    const at = (i: number, rad: number, yy: number): Vec3 => { const a = (i / n) * (Math.PI / 2); return [ox + sx * Math.cos(a) * rad, yy, oz + sz * Math.sin(a) * rad] }
    const flip = sx * sz > 0 // angle runs from x to z, which is clockwise from above when both signs agree
    const q = (p: Paint, a: Vec3, b: Vec3, e: Vec3, d: Vec3, o1 = 1, o2 = 1) => flip ? g.quad(p, ...b, ...a, ...d, ...e, o1, o1, o2) : g.quad(p, ...a, ...b, ...e, ...d, o1, o1, o2)
    for (let i = 0; i < n; i++) {
      q(KERB, at(i, R, -0.02), at(i + 1, R, -0.02), at(i + 1, R, y - 0.015), at(i, R, y - 0.015), 0.55)
      q(KERB, at(i, R, y - 0.015), at(i + 1, R, y - 0.015), at(i + 1, R - 0.02, y), at(i, R - 0.02, y))
      q(KERB, at(i, R - 0.02, y), at(i + 1, R - 0.02, y), at(i + 1, R - k, y), at(i, R - k, y))
      const t = (a: Vec3, b: Vec3, d: Vec3, p: Paint) => g.poly(p, flip ? [b, a, d] : [a, b, d])
      t(at(i, R - k, y), at(i + 1, R - k, y), [ix, y, iz], pave)
      t(at(i + 1, R, 0), at(i, R, 0), [cx, 0, cz], road)
    }
    // between the corner fan and the straight runs
    const a = at(0, R - k, y), b = at(n, R - k, y)
    const lx: Vec3 = [ix, y, oz], lz: Vec3 = [ox, y, iz]
    const tri = (p: Vec3[]) => { const s = (p[1][0] - p[0][0]) * (p[2][2] - p[0][2]) - (p[1][2] - p[0][2]) * (p[2][0] - p[0][0]); if (Math.abs(s) > 1e-6) g.poly(pave, s > 0 ? p.reverse() : p) }
    tri([a, [ix, y, iz], lx]); tri([b, [ix, y, iz], lz])
  }
}

export interface Road { c: number; w: number }

/** Marks and wear on a street that runs along local x, centre z = 0. */
export function streetDetail(g: Geo, r: Rand, L: number, w: number, fine: number, o: { centre?: boolean; bays?: [number, number][]; lanes?: number } = {}) {
  const y = 0.0065, line = (x0: number, z0: number, x1: number, z1: number) => g.quad(shade(LINE, 0.72 + 0.25 * r()), x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0)
  g.rnd = Math.floor(r() * 256)
  if (o.lanes === 4) {
    for (const s of [-0.12, 0.12]) line(1, s - 0.06, L - 1, s + 0.06)
    for (let x = 2; x < L - 4; x += 9) for (const s of [-1, 1]) line(x, s * w * 0.23 - 0.06, x + 3, s * w * 0.23 + 0.06)
  } else if (o.centre !== false) for (let x = 2; x < L - 4; x += fine > 1 ? 12 : 7.5) line(x, -0.06, x + (fine > 1 ? 6 : 3), 0.06)
  if (fine > 0) return
  for (const [a, b] of o.bays ?? []) for (let x = a; x <= b; x += 5.6) for (const s of [-1, 1]) line(x - 0.05, s > 0 ? w / 2 - 2.05 : -w / 2 + 0.3, x + 0.05, s > 0 ? w / 2 - 0.3 : -w / 2 + 2.05)
  // repairs, sealed cracks, gutters
  const done: number[][] = []
  for (let i = 0; i < L / 14; i++) {
    const x = r() * (L - 5), z = span(r, -w / 2 + 0.5, w / 2 - 2.5), a = span(r, 1, 5), b = span(r, 0.8, 2)
    if (z < 0.3 && z + b > -0.3) continue
    g.rnd = Math.floor(r() * 256)
    const tone = span(r, 0.62, 0.85)
    if (done.some(q => x < q[2] && x + a > q[0] && z < q[3] && z + b > q[1])) continue
    done.push([x, z, x + a, z + b])
    patch(g, shade(ASPHALT, tone), x, z, x + a, z + b, 0.004, 1.5, i, 0.05)
  }
  const tar = paint(MAT.RUBBER, 0xe0dedc)
  for (let i = 0; i < L / 9; i++) {
    let x = r() * (L - 8), z = span(r, -w / 2 + 0.5, w / 2 - 0.5), a = r() < 0.5 ? span(r, -0.2, 0.2) : span(r, 1.2, 1.9)
    for (let k = 0; k < 7; k++) {
      const s = span(r, 0.5, 1.3), X = x + Math.cos(a) * s, Z = Math.max(-w / 2 + 0.3, Math.min(w / 2 - 0.3, z + Math.sin(a) * s)), l = Math.hypot(X - x, Z - z) || 1, px = (-(Z - z) / l) * 0.022, pz = ((X - x) / l) * 0.022
      g.quad(tar, x + px, 0.009, z + pz, X + px, 0.009, Z + pz, X - px, 0.009, Z - pz, x - px, 0.009, z - pz)
      x = X; z = Z; a += span(r, -0.5, 0.5)
    }
  }
  for (let x = 8; x < L; x += 26) { drain(g, x, w / 2 - 0.2); drain(g, Math.min(L - 1, x + 9), -w / 2 + 0.2) }
  for (let x = 14; x < L; x += 41) manhole(g, x, span(r, -w * 0.3, w * 0.3), 0.0065)
}

export function zebra(g: Geo, x: number, z0: number, z1: number, w = 3.2) {
  for (let z = z0 + 0.3; z + 0.5 < z1; z += 1) g.quad(shade(LINE, 0.82), x - w / 2, 0.014, z + 0.5, x + w / 2, 0.014, z + 0.5, x + w / 2, 0.014, z, x - w / 2, 0.014, z)
}

/** Cleared ground of the demolition site: flat, dirty, with wheel tracks. */
export function siteGround(g: Geo, r: Rand, cx: number, cz: number, base = SOIL, cell = 1) {
  const n = Math.round((2 * cx) / cell), m = Math.round((2 * cz) / cell), seed = Math.floor(r() * 1e5), o = g.nv
  const crushed = paint(MAT.CONCRETE, 0xc9bfae, FLAG.BROKEN)
  g.rnd = 77
  g.room((n + 1) * (m + 1), n * m * 6)
  const tracks = Array.from({ length: 7 }, () => ({ a: span(r, -0.5, 0.5) + (r() < 0.5 ? 0 : Math.PI / 2), d: span(r, -0.8, 0.8) * Math.min(cx, cz), k: span(r, -0.006, 0.006) }))
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const x = -cx + (2 * cx * i) / n, z = cz - (2 * cz * j) / m
    let t = 1 + 0.17 * fbm(x / 9, z / 9, seed) + 0.1 * noise(x / 1.7, z / 1.7, seed + 4)
    for (const k of tracks) { const u = x * Math.cos(k.a) + z * Math.sin(k.a), v = -x * Math.sin(k.a) + z * Math.cos(k.a) - k.d - k.k * u * u; if (Math.abs(Math.abs(v) - 1.1) < 0.55) t *= 0.86 }
    g.v(base, x, 0, z, 0, 1, 0, 1, x, z, t)
  }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = o + j * (n + 1) + i; g.tri(a, a + 1, a + n + 2); g.tri(a, a + n + 2, a + n + 1) }
  // loose stones
  for (let i = 0; i < 700; i++) {
    const x = span(r, -cx, cx), z = span(r, -cz, cz), s = 0.015 + 0.05 * r() ** 3, a = r() * 6.28, c = Math.cos(a) * s, q = Math.sin(a) * s, p = shade(crushed, span(r, 0.7, 1))
    g.rnd = Math.floor(r() * 256)
    const T: Vec3 = [x, s * 0.8, z], A: Vec3 = [x + c, 0, z + q], B: Vec3 = [x - q, 0, z + c], C: Vec3 = [x - c, 0, z - q], D: Vec3 = [x + q, 0, z - c]
    g.poly(p, [B, A, T], 0.85); g.poly(p, [C, B, T], 0.85); g.poly(p, [D, C, T], 0.85); g.poly(p, [A, D, T], 0.85)
  }
}

/** Height of the land beyond the flat middle. */
export function relief(E: number, hills: number, seed: number) {
  return (x: number, z: number) => {
    const d = Math.max(Math.abs(x), Math.abs(z)) - E
    if (d <= 0) return 0
    const t = Math.min(1, d / 2600), a = Math.min(1, d / 260)
    return a * (3 * noise(x / 210, z / 210, seed) + 3) * Math.min(1, d / 500) + hills * t * t * (1.15 + 0.85 * noise(x / 900, z / 900, seed + 1) + 0.25 * noise(x / 310, z / 310, seed + 2)) - 0.02
  }
}

/** Fields, woods and hills from the square |x|, |z| = E out to the horizon. Woods are raised out of the land itself. */
export function countryside(g: Geo, E: number, H: (x: number, z: number) => number, seed: number, N = 90, trees = paint(MAT.GRASS, 0x93a68c)) {
  const rings: number[] = [E]
  while (rings.at(-1)! < 7000) rings.push(rings.at(-1)! * (1 + 3.4 / N) + 360 / N)
  const S = 4 * N, M = rings.length
  const field = [paint(MAT.GRASS, 0xf4f2dc), paint(MAT.GRASS, 0xfff0c0), paint(MAT.PLASTER, 0xa8986c), paint(MAT.GRASS, 0xd8dfc0), paint(MAT.DIRT, 0xd0c0a8), paint(MAT.GRASS, 0xf6eec8), paint(MAT.GRASS, 0xe2e8cc)]
  // long parcels between gently bent borders, twice as large far out
  const ca = Math.cos(0.45), sa = Math.sin(0.45), grain = (d: number) => (d > 1700 ? 2 : 1)
  const along = (x: number, z: number) => x * ca + z * sa + 150 * noise(x / 900, z / 900, seed + 21), across = (x: number, z: number) => z * ca - x * sa + 150 * noise(x / 900, z / 900, seed + 22)
  const hash = (a: number, b: number) => ((Math.imul(a * 73856093 ^ b * 19349663 ^ seed, 1274126177) >>> 8) & 0xffff) / 65536
  const kind = (x: number, z: number) => {
    const q = grain(Math.max(Math.abs(x), Math.abs(z))), b = Math.floor(across(x, z) / (110 * q)), a = Math.floor(along(x, z) / (260 * q) + hash(b, 7))
    return Math.floor(hash(a, b) * field.length)
  }
  const P = new Float64Array(M * S * 3), wood = new Uint8Array(M * S)
  for (let k = 0; k < M; k++) for (let i = 0; i < S; i++) {
    const R = rings[k], s = Math.floor(i / N), q = -R + (2 * R * (i % N)) / N, p = s === 0 ? [q, R] : s === 1 ? [R, -q] : s === 2 ? [-q, -R] : [-R, q]
    // slide the grid along its own lines onto the borders, so that they run straight instead of in steps
    if (k > 0) {
      const a = R - rings[k - 1], b = (2 * R) / N, G = grain(R), [ox, oz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][s]
      let da = 0, db = 0
      const pull = (nx: number, nz: number, by: number) => {
        const o = nx * ox + nz * oz, t = nx * oz - nz * ox
        if (Math.abs(a * o) >= Math.abs(b * t)) { const m = by / o; if (Math.abs(da + m) <= a * 0.5) { da += m; p[0] += ox * m; p[1] += oz * m } }
        else { const m = by / t; if (Math.abs(db + m) <= b * 0.5) { db += m; p[0] += oz * m; p[1] -= ox * m } }
      }
      for (let n = 0; n < 2; n++) {
        const v = across(p[0], p[1]) / (110 * G)
        pull(-sa, ca, (Math.round(v) - v) * 110 * G)
        const u = along(p[0], p[1]) / (260 * G) + hash(Math.floor(v), 7)
        pull(ca, sa, (Math.round(u) - u) * 260 * G)
      }
    }
    const [x, z] = p, y = H(x, z), d = R - E, far = Math.min(1, d / 2600)
    // more forest on high ground
    const f = 0.62 * noise(x / 330, z / 330, seed + 7) + 0.3 * noise(x / 120, z / 120, seed + 8) + 0.55 * far + y / 260 - 0.3
    const w = k > 1 && f > 0 ? 1 : 0, j = k * S + i
    wood[j] = w
    P[j * 3] = x; P[j * 3 + 1] = y + (w ? (9 + 6 * noise(x / 23, z / 23, 3) + 5 * noise(x / 61, z / 61, 4)) * Math.min(1, f * 9 + 0.5) : 0); P[j * 3 + 2] = z
  }
  g.rnd = 128
  for (let k = 0; k + 1 < M; k++) for (let i = 0; i < S; i++) {
    const n = (i + 1) % S, id = [(k + 1) * S + i, (k + 1) * S + n, k * S + n, k * S + i]
    const X = (P[id[0] * 3] + P[id[2] * 3]) / 2, Z = (P[id[0] * 3 + 2] + P[id[2] * 3 + 2]) / 2
    // -1 is forest, otherwise the field
    const of = (a: number, b: number, c: number) => wood[id[a]] | wood[id[b]] | wood[id[c]] ? -1 : kind((P[id[a] * 3] + P[id[b] * 3] + P[id[c] * 3]) / 3, (P[id[a] * 3 + 2] + P[id[b] * 3 + 2] + P[id[c] * 3 + 2]) / 3)
    const at = (f: number) => (q: number) => {
      const w = f < 0, x = P[q * 3], z = P[q * 3 + 2], e = 25, nx = H(x - e, z) - H(x + e, z), nz = H(x, z - e) - H(x, z + e)
      // tree tops scatter the light: tilt the normals a little
      const jx = w ? 9 * noise(x / 9, z / 9, 11) : 0, jz = w ? 9 * noise(x / 9, z / 9, 12) : 0, l = Math.hypot(nx + jx, 2 * e, nz + jz)
      return g.v(w ? trees : field[f], x, P[q * 3 + 1], z, (nx + jx) / l, (2 * e) / l, (nz + jz) / l, w ? (wood[q] ? 0.8 : 0.35) : 1, 0, 0, w ? 0.92 + 0.22 * noise(X / 37, Z / 37, 6) : 0.94 + 0.1 * noise(X / 45, Z / 45, 5))
    }
    // where a border crosses a cell, split the cell along it
    let A = of(0, 1, 2), B = of(0, 2, 3), turn = 0
    if (A === B) { const C = of(1, 2, 3), D = of(1, 3, 0); if (C !== D) { A = C; B = D; turn = 1 } }
    const o = [0, 1, 2, 3].map(q => id[(q + turn) % 4]), v = o.slice(0, 3).map(at(A)), e = A === B ? [v[0], v[2], at(A)(o[3])] : [o[0], o[2], o[3]].map(at(B))
    g.tri(v[0], v[1], v[2]); g.tri(e[0], e[1], e[2])
  }
}

/** Sideways drift of a country road after `t` metres. */
export const bend = (t: number, seed: number) => 45 * Math.min(1, t / 240) ** 2 * noise(t / 330, 0.5, seed)

/** A country road that leaves the edge at (x, z) in direction (dx, dz) and bends away over the land, `w` wide. */
export function road(g: Geo, H: (x: number, z: number) => number, x: number, z: number, dx: number, dz: number, w: number, seed: number, L = 1100) {
  const n = Math.round(L / 13), P: Vec3[] = []
  for (const [q, y] of [[0.5 * w + 1.4, -0.5], [0.5 * w, 0.16], [-0.5 * w, 0.16], [-0.5 * w - 1.4, -0.5]]) for (let i = 0; i <= n; i++) {
    const t = (i / n) * L, s = q * (1 - 0.2 * Math.min(1, t / 240)) + bend(t, seed), X = x + dx * t - dz * s, Z = z + dz * t + dx * s
    P.push([X, H(X, Z) + (i ? y : Math.min(y, 0.01)), Z])
  }
  g.rnd = 60
  g.sheet(n + 1, 4, P, (_, j) => (j === 1 ? ASPHALT : LAWN), undefined, i => 0.94 + 0.1 * noise(i / 3, 0.5, seed))
}

/** Rows and clumps of single trees around the edge, where they still read as trees. */
export function scatterTrees(g: Geo, r: Rand, forest: Forest, n: number, from: number, to: number, H: (x: number, z: number) => number, free: (x: number, z: number) => boolean = () => true) {
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, d = from + (to - from) * r() ** 1.7, x = Math.cos(a) * d, z = Math.sin(a) * d, k = r() < 0.5 ? 1 + Math.floor(r() * 3) : 6 + Math.floor(r() * 6), ang = r() * 3.14, clump = r() < 0.5
    for (let j = 0; j < k; j++) {
      const X = x + (clump ? span(r, -13, 13) : Math.cos(ang) * j * span(r, 6, 8)), Z = z + (clump ? span(r, -13, 13) : Math.sin(ang) * j * span(r, 6, 8))
      if (free(X, Z)) forest.put(g, pick(r, ['linden', 'maple', 'oak', 'oak', 'birch', 'poplar', 'spruce']), X, Z, H(X, Z) - 0.05, span(r, 0.8, 1.15))
    }
  }
}
export { F }
