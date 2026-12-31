import { FLAG, MAT, VERTEX_STRIDE, type MeshData, type Vec3 } from './contracts'
import { cross, dot, len, mad, norm, sub } from './math'

const f16 = new Float32Array(1)
const u32 = new Uint32Array(f16.buffer)
export function toHalf(x: number): number {
  f16[0] = x
  const v = u32[0]
  const s = (v >>> 16) & 0x8000
  const e = ((v >>> 23) & 0xff) - 112
  if (e <= 0) return s
  if (e >= 31) return s | 0x7bff
  return s | (e << 10) | ((v >>> 13) & 0x3ff)
}

export interface Surface {
  mat: number
  tint?: Vec3 // sRGB 0..1
  flags?: number
  rand?: number // 0..1
}

/** Collects triangles in the shared vertex layout. */
export class MeshWriter {
  private buf = new ArrayBuffer(VERTEX_STRIDE * 4096)
  private f = new Float32Array(this.buf)
  private u = new Uint32Array(this.buf)
  private idx = new Uint32Array(8192)
  vertexCount = 0
  indexCount = 0

  private grow(v: number, i: number) {
    if ((this.vertexCount + v) * VERTEX_STRIDE > this.buf.byteLength) {
      const b = new ArrayBuffer(Math.max(this.buf.byteLength * 2, (this.vertexCount + v) * VERTEX_STRIDE))
      new Uint8Array(b).set(new Uint8Array(this.buf))
      this.buf = b
      this.f = new Float32Array(b)
      this.u = new Uint32Array(b)
    }
    if (this.indexCount + i > this.idx.length) {
      const n = new Uint32Array(Math.max(this.idx.length * 2, this.indexCount + i))
      n.set(this.idx)
      this.idx = n
    }
  }

  vertex(p: Vec3, n: Vec3, s: Surface, body = 0, uv: [number, number] = [0, 0], ao = 1): number {
    this.grow(1, 0)
    const o = this.vertexCount * 8
    this.f[o] = p[0]
    this.f[o + 1] = p[1]
    this.f[o + 2] = p[2]
    this.u[o + 3] = body
    const sn = (x: number) => Math.round(Math.max(-1, Math.min(1, x)) * 127) & 255
    this.u[o + 4] = sn(n[0]) | (sn(n[1]) << 8) | (sn(n[2]) << 16)
    const un = (x: number) => Math.round(Math.max(0, Math.min(1, x)) * 255) & 255
    this.u[o + 5] = (s.mat | ((s.flags ?? 0) << 8) | (un(ao) << 16) | (un(s.rand ?? 0.5) << 24)) >>> 0
    const t = s.tint ?? [1, 1, 1]
    this.u[o + 6] = (un(t[0]) | (un(t[1]) << 8) | (un(t[2]) << 16) | (255 << 24)) >>> 0
    this.u[o + 7] = (toHalf(uv[0]) | (toHalf(uv[1]) << 16)) >>> 0
    return this.vertexCount++
  }

  /** Counter-clockwise seen from outside. */
  triangle(a: number, b: number, c: number) {
    this.grow(0, 3)
    this.idx[this.indexCount++] = a
    this.idx[this.indexCount++] = b
    this.idx[this.indexCount++] = c
  }

  /** Flat polygon, corners counter-clockwise seen from outside. */
  polygon(ps: Vec3[], s: Surface, body = 0, ao = 1) {
    let n: Vec3 = [0, 0, 0]
    for (let i = 1; i + 1 < ps.length; i++) {
      const c = cross(sub(ps[i], ps[0]), sub(ps[i + 1], ps[0]))
      n = [n[0] + c[0], n[1] + c[1], n[2] + c[2]]
    }
    n = norm(n)
    const u = norm(sub(ps[1], ps[0]))
    const v = cross(n, u)
    const first = this.vertexCount
    for (const p of ps) this.vertex(p, n, s, body, [dot(sub(p, ps[0]), u), dot(sub(p, ps[0]), v)], ao)
    for (let i = 1; i + 1 < ps.length; i++) this.triangle(first, first + i, first + i + 1)
  }

  /** Box with half sizes h along the axes (default: world axes). */
  box(c: Vec3, h: Vec3, s: Surface, body = 0, axes: [Vec3, Vec3, Vec3] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
    const at = (x: number, y: number, z: number) => mad(mad(mad(c, axes[0], x * h[0]), axes[1], y * h[1]), axes[2], z * h[2])
    this.polygon([at(1, -1, 1), at(1, -1, -1), at(1, 1, -1), at(1, 1, 1)], s, body)
    this.polygon([at(-1, -1, -1), at(-1, -1, 1), at(-1, 1, 1), at(-1, 1, -1)], s, body)
    this.polygon([at(-1, 1, 1), at(1, 1, 1), at(1, 1, -1), at(-1, 1, -1)], s, body)
    this.polygon([at(-1, -1, -1), at(1, -1, -1), at(1, -1, 1), at(-1, -1, 1)], s, body)
    this.polygon([at(-1, -1, 1), at(1, -1, 1), at(1, 1, 1), at(-1, 1, 1)], s, body)
    this.polygon([at(1, -1, -1), at(-1, -1, -1), at(-1, 1, -1), at(1, 1, -1)], s, body)
  }

  /** Round bar, cone or disc from a to b with smooth sides and flat caps. */
  tube(a: Vec3, b: Vec3, ra: number, rb: number, s: Surface, sides = 12, body = 0, caps = true) {
    const d = norm(sub(b, a))
    const u = norm(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]))
    const v = cross(d, u)
    const L = len(sub(b, a))
    const slope = (ra - rb) / (L || 1)
    const first = this.vertexCount
    for (let i = 0; i <= sides; i++) {
      const t = (i / sides) * Math.PI * 2
      const r: Vec3 = [
        u[0] * Math.cos(t) + v[0] * Math.sin(t),
        u[1] * Math.cos(t) + v[1] * Math.sin(t),
        u[2] * Math.cos(t) + v[2] * Math.sin(t),
      ]
      const n = norm(mad(r, d, slope))
      this.vertex(mad(a, r, ra), n, s, body, [t * ra, 0])
      this.vertex(mad(b, r, rb), n, s, body, [t * ra, L])
    }
    for (let i = 0; i < sides; i++) {
      const o = first + i * 2
      this.triangle(o, o + 2, o + 3)
      this.triangle(o, o + 3, o + 1)
    }
    if (!caps) return
    const ring = (c: Vec3, r: number, flip: boolean) => {
      const ps: Vec3[] = []
      for (let i = 0; i < sides; i++) {
        const t = ((flip ? -i : i) / sides) * Math.PI * 2
        ps.push(mad(mad(c, u, Math.cos(t) * r), v, Math.sin(t) * r))
      }
      this.polygon(ps, s, body)
    }
    if (rb > 0.001) ring(b, rb, false)
    if (ra > 0.001) ring(a, ra, true)
  }

  sphere(c: Vec3, r: number | Vec3, s: Surface, rings = 12, body = 0) {
    const R: Vec3 = typeof r === 'number' ? [r, r, r] : r
    const seg = rings * 2
    const first = this.vertexCount
    for (let i = 0; i <= rings; i++)
      for (let j = 0; j <= seg; j++) {
        const p = (i / rings) * Math.PI
        const t = (j / seg) * Math.PI * 2
        const d: Vec3 = [Math.sin(p) * Math.cos(t), Math.cos(p), Math.sin(p) * Math.sin(t)]
        this.vertex([c[0] + d[0] * R[0], c[1] + d[1] * R[1], c[2] + d[2] * R[2]], norm([d[0] / R[0], d[1] / R[1], d[2] / R[2]]), s, body, [t * R[0], p * R[1]])
      }
    for (let i = 0; i < rings; i++)
      for (let j = 0; j < seg; j++) {
        const a = first + i * (seg + 1) + j
        const b = a + seg + 1
        this.triangle(a, a + 1, b + 1)
        this.triangle(a, b + 1, b)
      }
  }

  /** Attach a detail mesh in world coordinates to a moving piece, preserving packed normals, UVs and shading. */
  attach(m: { u: Uint32Array; idx: Uint32Array; nv: number; ni: number }, body: number, com: Vec3) {
    this.grow(m.nv, m.ni)
    this.u.set(m.u.subarray(0, m.nv * 8), this.vertexCount * 8)
    for (let i = this.vertexCount * 8; i < (this.vertexCount + m.nv) * 8; i += 8) {
      this.f[i] -= com[0]
      this.f[i + 1] -= com[1]
      this.f[i + 2] -= com[2]
      this.u[i + 3] = body
    }
    for (let i = 0; i < m.ni; i++) this.idx[this.indexCount++] = this.vertexCount + m.idx[i]
    this.vertexCount += m.nv
  }

  finish(): MeshData {
    return { vertices: this.buf.slice(0, this.vertexCount * VERTEX_STRIDE), indices: this.idx.slice(0, this.indexCount) }
  }
}

export { FLAG, MAT }
