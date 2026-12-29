import { FLAG, MAT, VERTEX_STRIDE, type MeshData, type Vec3 } from '../contracts'
import { toHalf, type MeshWriter } from '../mesh'

export { FLAG, MAT }

/** Material, flags and sRGB tint, packed the way the vertex wants them. */
export interface Paint { m: number; r: number; g: number; b: number }
export const paint = (mat: number, hex = 0xffffff, flags = 0): Paint => ({ m: mat | (flags << 8), r: hex >> 16, g: (hex >> 8) & 255, b: hex & 255 })
export const shade = (p: Paint, f: number, fg = f, fb = f): Paint => ({ m: p.m, r: Math.min(255, p.r * f), g: Math.min(255, p.g * fg), b: Math.min(255, p.b * fb) })

export interface Collider { c: Vec3; h: Vec3; yaw: number }
export type Rand = () => number

/** Faces of a box, to leave out the ones nobody can see. */
export const F = { PX: 1, NX: 2, PY: 4, NY: 8, PZ: 16, NZ: 32, ALL: 63, NOBOTTOM: 55, SIDES: 51 }

/** Fast mesh collector with a transform. MeshWriter allocates several arrays per vertex, too slow for a million of them. */
export class Geo {
  private buf: ArrayBuffer
  f: Float32Array
  u: Uint32Array
  idx: Uint32Array
  nv = 0
  ni = 0
  /** random byte of the piece being written */
  rnd = 128
  colliders: Collider[] = []
  // columns of the rotation (with scale), then the origin
  private a = 1; private b = 0; private c = 0
  private d = 0; private e = 1; private g = 0
  private h = 0; private i = 0; private k = 1
  private x = 0; private y = 0; private z = 0
  private inv = 1
  yaw = 0

  constructor(vertices = 4096) {
    this.buf = new ArrayBuffer(vertices * VERTEX_STRIDE)
    this.f = new Float32Array(this.buf)
    this.u = new Uint32Array(this.buf)
    this.idx = new Uint32Array(vertices * 2)
  }

  room(v: number, i: number) {
    if ((this.nv + v) * VERTEX_STRIDE > this.buf.byteLength) {
      const b = new ArrayBuffer(Math.max(this.buf.byteLength * 2, (this.nv + v) * VERTEX_STRIDE))
      new Uint32Array(b).set(this.u)
      this.buf = b
      this.f = new Float32Array(b)
      this.u = new Uint32Array(b)
    }
    if (this.ni + i > this.idx.length) {
      const n = new Uint32Array(Math.max(this.idx.length * 2, this.ni + i))
      n.set(this.idx)
      this.idx = n
    }
  }

  /** Runs `make` with its coordinates moved, turned about y (x to -z), then pitched about z and rolled about x. */
  at(x: number, y: number, z: number, yaw: number, make: () => void, scale = 1, pitch = 0, roll = 0) {
    const o = [this.a, this.b, this.c, this.d, this.e, this.g, this.h, this.i, this.k, this.x, this.y, this.z, this.inv, this.yaw]
    this.x = o[0] * x + o[3] * y + o[6] * z + o[9]
    this.y = o[1] * x + o[4] * y + o[7] * z + o[10]
    this.z = o[2] * x + o[5] * y + o[8] * z + o[11]
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll)
    // Ry * Rz * Rx
    const m = [cy * cp, sp, -sy * cp, -cy * sp * cr + sy * sr, cp * cr, sy * sp * cr + cy * sr, cy * sp * sr + sy * cr, -cp * sr, -sy * sp * sr + cy * cr]
    const col = (j: number, r: number) => (o[r] * m[j] + o[r + 3] * m[j + 1] + o[r + 6] * m[j + 2]) * scale
    this.a = col(0, 0); this.b = col(0, 1); this.c = col(0, 2)
    this.d = col(3, 0); this.e = col(3, 1); this.g = col(3, 2)
    this.h = col(6, 0); this.i = col(6, 1); this.k = col(6, 2)
    this.inv = o[12] / scale
    this.yaw = o[13] + yaw
    make()
    this.a = o[0]; this.b = o[1]; this.c = o[2]
    this.d = o[3]; this.e = o[4]; this.g = o[5]
    this.h = o[6]; this.i = o[7]; this.k = o[8]
    this.x = o[9]; this.y = o[10]; this.z = o[11]
    this.inv = o[12]; this.yaw = o[13]
  }

  /** Where a local point ends up. */
  world(x: number, y: number, z: number): Vec3 {
    return [this.a * x + this.d * y + this.h * z + this.x, this.b * x + this.e * y + this.i * z + this.y, this.c * x + this.g * y + this.k * z + this.z]
  }

  solid(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
    const s = 1 / this.inv
    this.colliders.push({ c: this.world((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), h: [((x1 - x0) / 2) * s, ((y1 - y0) / 2) * s, ((z1 - z0) / 2) * s], yaw: this.yaw })
  }

  v(p: Paint, x: number, y: number, z: number, nx: number, ny: number, nz: number, ao = 1, tu = 0, tv = 0, tone = 1): number {
    if ((this.nv + 1) * VERTEX_STRIDE > this.buf.byteLength) this.room(1, 0)
    const o = this.nv * 8, f = this.f, u = this.u, s = this.inv * 127
    f[o] = this.a * x + this.d * y + this.h * z + this.x
    f[o + 1] = this.b * x + this.e * y + this.i * z + this.y
    f[o + 2] = this.c * x + this.g * y + this.k * z + this.z
    u[o + 3] = 0
    const X = (this.a * nx + this.d * ny + this.h * nz) * s
    const Y = (this.b * nx + this.e * ny + this.i * nz) * s
    const Z = (this.c * nx + this.g * ny + this.k * nz) * s
    u[o + 4] = (Math.round(X) & 255) | ((Math.round(Y) & 255) << 8) | ((Math.round(Z) & 255) << 16)
    u[o + 5] = (p.m | ((ao <= 0 ? 0 : ao >= 1 ? 255 : ao * 255) << 16) | (this.rnd << 24)) >>> 0
    const r = p.r * tone, g = p.g * tone, b = p.b * tone
    u[o + 6] = ((r > 255 ? 255 : r) | ((g > 255 ? 255 : g) << 8) | ((b > 255 ? 255 : b) << 16) | (255 << 24)) >>> 0
    u[o + 7] = tu === 0 && tv === 0 ? 0 : (toHalf(tu) | (toHalf(tv) << 16)) >>> 0
    return this.nv++
  }

  tri(a: number, b: number, c: number) {
    if (this.ni + 3 > this.idx.length) this.room(0, 3)
    this.idx[this.ni++] = a
    this.idx[this.ni++] = b
    this.idx[this.ni++] = c
  }

  /** Four corners counter-clockwise seen from outside, ambient occlusion per corner. */
  quad(
    p: Paint, ax: number, ay: number, az: number, bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number, dx: number, dy: number, dz: number, oa = 1, ob = oa, oc = 1, od = oc,
  ) {
    let nx = (by - ay) * (dz - az) - (bz - az) * (dy - ay)
    let ny = (bz - az) * (dx - ax) - (bx - ax) * (dz - az)
    let nz = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax)
    let l = Math.sqrt(nx * nx + ny * ny + nz * nz)
    if (l < 1e-9) {
      nx = (cy - by) * (dz - bz) - (cz - bz) * (dy - by)
      ny = (cz - bz) * (dx - bx) - (cx - bx) * (dz - bz)
      nz = (cx - bx) * (dy - by) - (cy - by) * (dx - bx)
      l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1
    }
    nx /= l; ny /= l; nz /= l
    const U = Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2 + (bz - az) ** 2), V = Math.sqrt((dx - ax) ** 2 + (dy - ay) ** 2 + (dz - az) ** 2)
    const o = this.v(p, ax, ay, az, nx, ny, nz, oa, 0, 0)
    this.v(p, bx, by, bz, nx, ny, nz, ob, U, 0)
    this.v(p, cx, cy, cz, nx, ny, nz, oc, U, V)
    this.v(p, dx, dy, dz, nx, ny, nz, od, 0, V)
    this.tri(o, o + 1, o + 2)
    this.tri(o, o + 2, o + 3)
  }

  poly(p: Paint, ps: Vec3[], ao = 1) {
    let nx = 0, ny = 0, nz = 0
    const [a] = ps
    for (let i = 1; i + 1 < ps.length; i++) {
      const b = ps[i], c = ps[i + 1]
      nx += (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1])
      ny += (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])
      nz += (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    }
    const l = Math.hypot(nx, ny, nz) || 1
    const o = this.nv
    for (const q of ps) this.v(p, q[0], q[1], q[2], nx / l, ny / l, nz / l, ao, q[0] - a[0], q[1] - a[1] + q[2] - a[2])
    for (let i = 1; i + 1 < ps.length; i++) this.tri(o, o + i, o + i + 1)
  }

  /** Box between two corners. `low` darkens the bottom edge where it meets the ground. */
  box(p: Paint, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, faces = F.ALL, low = 1, top = p) {
    if (faces & F.PX) this.quad(p, x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, low)
    if (faces & F.NX) this.quad(p, x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, low)
    if (faces & F.PY) this.quad(top, x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0)
    if (faces & F.NY) this.quad(p, x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1, low * 0.7, low * 0.7, low * 0.7)
    if (faces & F.PZ) this.quad(p, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, low)
    if (faces & F.NZ) this.quad(p, x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, low)
  }

  /** Box with its vertical edges and top edge bevelled: catches light like a moulded part. */
  soft(p: Paint, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, b: number, low = 1) {
    const ring = (y: number, i: number): Vec3[] => [
      [x0 + b + i, y, z1 - i], [x1 - b - i, y, z1 - i], [x1 - i, y, z1 - b - i], [x1 - i, y, z0 + b + i],
      [x1 - b - i, y, z0 + i], [x0 + b + i, y, z0 + i], [x0 + i, y, z0 + b + i], [x0 + i, y, z1 - b - i],
    ]
    const A = ring(y0, 0), B = ring(y1 - b, 0), C = ring(y1, b * 0.8)
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) & 7
      this.quad(p, ...A[i], ...A[j], ...B[j], ...B[i], low)
      this.quad(p, ...B[i], ...B[j], ...C[j], ...C[i])
    }
    this.poly(p, C)
  }

  /** Round bar or cone from a to b, smooth sides. */
  tube(p: Paint, a: Vec3, b: Vec3, ra: number, rb = ra, sides = 8, caps = true, low = 1) {
    let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]
    const L = Math.hypot(dx, dy, dz)
    if (L < 1e-6) return
    dx /= L; dy /= L; dz /= L
    let ux, uy, uz
    if (Math.abs(dy) < 0.9) { ux = -dz; uy = 0; uz = dx } else { ux = 0; uy = dz; uz = -dy }
    const ul = Math.hypot(ux, uy, uz)
    ux /= ul; uy /= ul; uz /= ul
    const wx = dy * uz - dz * uy, wy = dz * ux - dx * uz, wz = dx * uy - dy * ux
    const sl = (ra - rb) / L, q = 1 / Math.sqrt(1 + sl * sl)
    const o = this.nv
    for (let i = 0; i <= sides; i++) {
      const t = (i / sides) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t)
      const rx = ux * c + wx * s, ry = uy * c + wy * s, rz = uz * c + wz * s
      const nx = (rx + dx * sl) * q, ny = (ry + dy * sl) * q, nz = (rz + dz * sl) * q
      this.v(p, a[0] + rx * ra, a[1] + ry * ra, a[2] + rz * ra, nx, ny, nz, low, t * ra, 0)
      this.v(p, b[0] + rx * rb, b[1] + ry * rb, b[2] + rz * rb, nx, ny, nz, 1, t * ra, L)
    }
    for (let i = 0; i < sides; i++) {
      const k = o + i * 2
      this.tri(k, k + 2, k + 3)
      this.tri(k, k + 3, k + 1)
    }
    if (!caps) return
    for (const [c, r, e] of [[b, rb, 1], [a, ra, -1]] as [Vec3, number, number][]) {
      if (r < 0.004) continue
      const k = this.nv
      for (let i = 0; i < sides; i++) {
        const t = ((e * i) / sides) * Math.PI * 2, cc = Math.cos(t) * r, ss = Math.sin(t) * r
        this.v(p, c[0] + ux * cc + wx * ss, c[1] + uy * cc + wy * ss, c[2] + uz * cc + wz * ss, dx * e, dy * e, dz * e)
      }
      for (let i = 1; i + 1 < sides; i++) this.tri(k, k + i, k + i + 1)
    }
  }

  /** Tubes through a list of points. */
  pipe(p: Paint, ps: Vec3[], r: number, sides = 6) {
    for (let i = 0; i + 1 < ps.length; i++) this.tube(p, ps[i], ps[i + 1], r, r, sides, i === 0 || i + 2 === ps.length)
  }

  /** Shape turned about a vertical axis through (x, z): [radius, height] from the bottom up. */
  lathe(p: Paint, x: number, z: number, prof: [number, number][], sides = 16, low = 1, flat = false) {
    for (let i = 0; i + 1 < prof.length; i++) {
      const [r0, y0] = prof[i], [r1, y1] = prof[i + 1]
      const l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = (r0 - r1) / l
      const o = this.nv
      for (let j = 0; j <= sides; j++) {
        const t = (j / sides) * Math.PI * 2, c = Math.cos(t), s = -Math.sin(t)
        this.v(p, x + c * r0, y0, z + s * r0, c * nr, ny, s * nr, i === 0 ? low : 1, t * r0, y0)
        this.v(p, x + c * r1, y1, z + s * r1, c * nr, ny, s * nr, 1, t * r0, y1)
      }
      for (let j = 0; j < sides; j++) {
        const k = o + j * 2
        if (r0 > 1e-3) this.tri(k, k + 2, k + 3)
        if (r1 > 1e-3 || r0 <= 1e-3) this.tri(k, k + 3, k + 1)
      }
      if (flat) continue
    }
  }

  /** Smooth surface through a grid of points; paint may differ per cell, null leaves a hole. Counter-clockwise (i, j) → (i+1, j). */
  sheet(n: number, m: number, P: Vec3[], of: (i: number, j: number) => Paint | null, ao?: (i: number, j: number) => number, tone?: (i: number, j: number) => number) {
    const N = new Float64Array(n * m * 3)
    for (let j = 0; j + 1 < m; j++)
      for (let i = 0; i + 1 < n; i++) {
        const a = P[j * n + i], b = P[j * n + i + 1], c = P[(j + 1) * n + i + 1], d = P[(j + 1) * n + i]
        const ex = c[0] - a[0], ey = c[1] - a[1], ez = c[2] - a[2], fx = d[0] - b[0], fy = d[1] - b[1], fz = d[2] - b[2]
        const x = ey * fz - ez * fy, y = ez * fx - ex * fz, z = ex * fy - ey * fx
        for (const k of [j * n + i, j * n + i + 1, (j + 1) * n + i, (j + 1) * n + i + 1]) { N[k * 3] += x; N[k * 3 + 1] += y; N[k * 3 + 2] += z }
      }
    const seen = new Map<Paint, Int32Array>()
    for (let j = 0; j + 1 < m; j++)
      for (let i = 0; i + 1 < n; i++) {
        const p = of(i, j)
        if (!p) continue
        let ids = seen.get(p)
        if (!ids) seen.set(p, (ids = new Int32Array(n * m).fill(-1)))
        const id = (a: number, b: number) => {
          const k = b * n + a
          if (ids![k] < 0) {
            const l = Math.hypot(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]) || 1
            ids![k] = this.v(p, ...P[k], N[k * 3] / l, N[k * 3 + 1] / l, N[k * 3 + 2] / l, ao ? ao(a, b) : 1, 0, 0, tone ? tone(a, b) : 1)
          }
          return ids![k]
        }
        const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1)
        this.tri(a, b, c)
        this.tri(a, c, d)
      }
  }

  /** Copies a finished shape to a place: turned about y, scaled, its colours multiplied. */
  stamp(t: Geo, x: number, y: number, z: number, yaw = 0, scale = 1, r = 1, g = r, b = r, sy = scale) {
    this.room(t.nv, t.ni)
    const w = this.world(x, y, z), c = Math.cos(yaw + this.yaw), s = Math.sin(yaw + this.yaw), k = scale / this.inv, ky = sy / this.inv
    const base = this.nv, f = this.f, u = this.u, tf = t.f, tu = t.u, plain = r === 1 && g === 1 && b === 1
    for (let i = 0, o = base * 8, q = 0; i < t.nv; i++, o += 8, q += 8) {
      const X = tf[q] * k, Z = tf[q + 2] * k
      f[o] = c * X + s * Z + w[0]
      f[o + 1] = tf[q + 1] * ky + w[1]
      f[o + 2] = c * Z - s * X + w[2]
      u[o + 3] = 0
      const n = tu[q + 4], nx = (n << 24) >> 24, nz = (n << 8) >> 24
      u[o + 4] = ((c * nx + s * nz) & 255) | (n & 0xff00) | (((c * nz - s * nx) & 255) << 16)
      u[o + 5] = ((tu[q + 5] & 0xffffff) | (((tu[q + 5] >>> 24) ^ this.rnd) << 24)) >>> 0
      const h = tu[q + 6]
      u[o + 6] = plain ? h : (Math.min(255, (h & 255) * r) | (Math.min(255, ((h >> 8) & 255) * g) << 8) | (Math.min(255, ((h >> 16) & 255) * b) << 16) | (255 << 24)) >>> 0
      u[o + 7] = tu[q + 7]
    }
    for (let i = 0; i < t.ni; i++) this.idx[this.ni + i] = t.idx[i] + base
    this.nv += t.nv
    this.ni += t.ni
  }

  finish(): MeshData {
    return { vertices: this.buf.slice(0, this.nv * VERTEX_STRIDE), indices: this.idx.slice(0, this.ni) }
  }

  /** Hands everything to a MeshWriter as part of one body. */
  pour(w: MeshWriter, body: number) {
    const first = w.vertexCount
    const s8 = (x: number, k: number) => (((x << (24 - k)) >> 24) / 127)
    for (let i = 0, o = 0; i < this.nv; i++, o += 8) {
      const n = this.u[o + 4], s = this.u[o + 5], t = this.u[o + 6]
      w.vertex(
        [this.f[o], this.f[o + 1], this.f[o + 2]], [s8(n, 0), s8(n, 8), s8(n, 16)],
        { mat: s & 255, flags: (s >> 8) & 255, rand: (s >>> 24) / 255, tint: [(t & 255) / 255, ((t >> 8) & 255) / 255, ((t >> 16) & 255) / 255] },
        body, [0, 0], ((s >> 16) & 255) / 255,
      )
    }
    for (let i = 0; i < this.ni; i += 3) w.triangle(first + this.idx[i], first + this.idx[i + 1], first + this.idx[i + 2])
  }
}

/** Smooth value noise, about -1..1. */
export function noise(x: number, z: number, seed = 0): number {
  const X = Math.floor(x), Z = Math.floor(z)
  const h = (a: number, b: number) => {
    let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(seed, 1274126177)
    n = Math.imul(n ^ (n >>> 13), 1274126177)
    return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1
  }
  let u = x - X, v = z - Z
  u = u * u * (3 - 2 * u)
  v = v * v * (3 - 2 * v)
  const a = h(X, Z), b = h(X + 1, Z), c = h(X, Z + 1), d = h(X + 1, Z + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
export const fbm = (x: number, z: number, seed = 0) => noise(x, z, seed) * 0.55 + noise(x * 2.13, z * 2.13, seed + 1) * 0.3 + noise(x * 4.41, z * 4.41, seed + 2) * 0.15

export const pick = <T>(r: Rand, xs: readonly T[]): T => xs[Math.floor(r() * xs.length) % xs.length]
export const span = (r: Rand, a: number, b: number) => a + (b - a) * r()
