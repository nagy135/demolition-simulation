import { FLAG, MAT, type MeshData, type Vec3 } from '../contracts'
import { add, cross, dot, len, mad, mul, norm, rng, sub } from '../math'
import { MeshWriter, type Surface } from '../mesh'
import { STUFF, stuffId, type StuffName } from './stuff'

/** Everything the solver and the renderer need to know about a building that has been cut into pieces.
 *  Body 0 is the world. */
export interface Built {
  count: number
  com: Float32Array // 4 per body: centre of mass, bounding radius
  mass: Float32Array // 0 = does not move by itself
  inertia: Float32Array // 6 per body: xx yy zz xy xz yz
  stuff: Uint8Array
  volume: Float32Array
  planeStart: Uint32Array // count + 1
  planes: Float32Array // 4 per plane, relative to the centre of mass: outward normal, distance
  pointStart: Uint32Array // count + 1
  points: Float32Array // 4 per point, relative to the centre of mass
  bondCount: number
  bondBodies: Uint32Array // 2 per bond
  bondShape: Float32Array // 12 per bond: anchor (from the first body's centre) + half length along t, normal + half length along n x t, t + area
  bondStuff: Uint32Array // stuff | joint flag << 8 | random << 16
  colorStart: Uint32Array // ranges of `order` whose bodies share no bond
  order: Uint32Array
  blast: Float32Array // 4 per body: velocity given by its charge, time of the charge (1e9 = none)
  host: Uint32Array // for panes of glass: the frame that carries them, 0 = none
  mesh: MeshData
}

interface Piece {
  verts: Vec3[]
  faces: number[][] // counter-clockwise seen from outside
  stuff: number
  group: number
  com: Vec3
  radius: number
  mass: number
  volume: number
  inertia: number[]
  fixed: boolean
  /** the piece this one is only drawn with, until that one's glass breaks */
  host?: number
  blast?: [number, number, number, number]
}

export interface Skin {
  mat?: number
  tint?: Vec3
}

export interface PanelOptions {
  /** corner of the mid-plane; the panel spans u * size[0], v * size[1] and is size[2] thick about that plane */
  at: Vec3
  u: Vec3
  v: Vec3
  size: Vec3
  stuff: StuffName
  /** typical size of a piece */
  grain: number | [number, number]
  /** openings: u0, v0, u1, v1 */
  holes?: [number, number, number, number][]
  /** look of the side towards u x v, the other side, and the outer edges */
  front?: Skin
  back?: Skin
  edge?: Skin
  /** bends the flat panel into its real shape */
  bend?: (u: number, v: number, w: number) => Vec3
  /** courses of whole bricks instead of irregular pieces */
  bricks?: { length: number; height: number }
  /** metres between points on crack lines; larger is cheaper */
  detail?: number
  rough?: number
  rebar?: boolean
  jitter?: number
  /** share of places where three small pieces take the place of one */
  mixed?: number
  /** pieces attached to the ground */
  fixed?: (c: Vec3) => boolean
  /** draws extra geometry on the piece that owns a place; called per piece */
  body?: (c: Vec3) => Partial<Pick<Piece, 'fixed' | 'blast'>> | undefined
}

/** Smooth, repeatable displacement that both sides of a crack agree on. */
function wobble(p: Vec3, a: number): Vec3 {
  const [x, y, z] = p
  const s = Math.sin
  return [
    a * (s(3.1 * x + 4.7 * y + 1.3 * z) * 0.5 + s(-7.9 * x + 3.3 * y + 8.1 * z + 1.7) * 0.33 + s(17.3 * y - 9.1 * z + 13.7 * x) * 0.22),
    a * (s(4.3 * x - 2.9 * y + 3.7 * z + 2.1) * 0.5 + s(6.1 * x + 9.7 * y - 5.3 * z) * 0.33 + s(-15.1 * x + 11.9 * z + 8.3 * y + 0.4) * 0.22),
    a * (s(-3.7 * x + 2.3 * y + 5.1 * z + 4.2) * 0.5 + s(8.7 * x - 4.1 * y + 7.3 * z + 0.9) * 0.33 + s(12.7 * x + 14.3 * y - 7.7 * z) * 0.22),
  ]
}

interface Poly {
  p: [number, number][]
  tag: number[] // tag[i] belongs to the edge p[i] -> p[i + 1]; >= 0 neighbouring piece, < 0 side of the rectangle
}

function clip(poly: Poly, mx: number, my: number, dx: number, dy: number, tag: number): Poly {
  const out: Poly = { p: [], tag: [] }
  const n = poly.p.length
  for (let i = 0; i < n; i++) {
    const a = poly.p[i]
    const b = poly.p[(i + 1) % n]
    const da = (a[0] - mx) * dx + (a[1] - my) * dy
    const db = (b[0] - mx) * dx + (b[1] - my) * dy
    if (da <= 0) {
      out.p.push(a)
      if (db <= 0) out.tag.push(poly.tag[i])
      else {
        out.tag.push(poly.tag[i])
        const t = da / (da - db)
        out.p.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
        out.tag.push(tag)
      }
    } else if (db <= 0) {
      const t = da / (da - db)
      out.p.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
      out.tag.push(poly.tag[i])
    }
  }
  return out
}

/** Drops edges too short to matter. */
function tidy(poly: Poly, min: number): Poly {
  const out: Poly = { p: [], tag: [] }
  const n = poly.p.length
  for (let i = 0; i < n; i++) {
    const a = poly.p[i]
    const b = poly.p[(i + 1) % n]
    if (n - (i - out.p.length) > 3 && Math.hypot(a[0] - b[0], a[1] - b[1]) < min) continue
    out.p.push(a)
    out.tag.push(poly.tag[i])
  }
  return out.p.length >= 3 ? out : poly
}

export class Builder {
  pieces: Piece[] = [{ verts: [], faces: [], stuff: 0, group: -1, com: [0, 0, 0], radius: 0, mass: 0, volume: 0, inertia: [0, 0, 0, 0, 0, 0], fixed: true }]
  mesh = new MeshWriter()
  private group = 0
  private random: () => number

  constructor(seed = 1) {
    this.random = rng(seed)
  }

  /** Any convex solid. Returns its body index. Corners in world space; the mesh is the caller's business. */
  convex(verts: Vec3[], faces: number[][], stuff: number, group: number, fixed = false): number {
    // volume, centre and inertia from tetrahedra against an inner point
    let o: Vec3 = [0, 0, 0]
    for (const v of verts) o = add(o, v)
    o = mul(o, 1 / verts.length)
    let V = 0
    let c: Vec3 = [0, 0, 0]
    const tets: [Vec3, Vec3, Vec3, number][] = []
    for (const f of faces)
      for (let i = 1; i + 1 < f.length; i++) {
        const a = sub(verts[f[0]], o)
        const b = sub(verts[f[i]], o)
        const d = sub(verts[f[i + 1]], o)
        const v = dot(a, cross(b, d)) / 6
        V += v
        c = mad(c, add(add(a, b), d), v / 4)
        tets.push([a, b, d, v])
      }
    V = Math.max(V, 1e-9)
    c = mul(c, 1 / V)
    const rho = STUFF[stuff].density
    let xx = 0, yy = 0, zz = 0, xy = 0, xz = 0, yz = 0
    for (const [a, b, d, v] of tets) {
      const q = [mul(c, -1), sub(a, c), sub(b, c), sub(d, c)]
      const s = add(add(q[0], q[1]), add(q[2], q[3]))
      const m = (i: number, j: number) => {
        let t = s[i] * s[j]
        for (const w of q) t += w[i] * w[j]
        return (t * v) / 20
      }
      xx += m(0, 0); yy += m(1, 1); zz += m(2, 2); xy += m(0, 1); xz += m(0, 2); yz += m(1, 2)
    }
    const com = add(o, c)
    let r = 0
    for (const v of verts) r = Math.max(r, len(sub(v, com)))
    this.pieces.push({
      verts, faces, stuff, group, com, radius: r, mass: V * rho, volume: V, fixed,
      inertia: [(yy + zz) * rho, (xx + zz) * rho, (xx + yy) * rho, -xy * rho, -xz * rho, -yz * rho],
    })
    return this.pieces.length - 1
  }

  /** One solid box, uncut. axes default to the world's. */
  block(c: Vec3, h: Vec3, stuff: StuffName, skin: Skin = {}, axes: [Vec3, Vec3, Vec3] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], fixed = false): number {
    const at = (x: number, y: number, z: number) => mad(mad(mad(c, axes[0], x * h[0]), axes[1], y * h[1]), axes[2], z * h[2])
    const v = [at(-1, -1, -1), at(1, -1, -1), at(1, 1, -1), at(-1, 1, -1), at(-1, -1, 1), at(1, -1, 1), at(1, 1, 1), at(-1, 1, 1)]
    const id = this.convex(v, [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]], stuffId(stuff), this.group++, fixed)
    const s = STUFF[stuffId(stuff)]
    this.mesh.box(sub(c, this.pieces[id].com), h, { mat: skin.mat ?? s.mat, tint: skin.tint ?? s.tint, rand: this.random() }, id, axes)
    return id
  }

  /** A window sash or a pair of them: glass in a frame that moves, falls and breaks out as one. */
  window(c: Vec3, h: Vec3, frame: Vec3 = [0.9, 0.9, 0.88], axes: [Vec3, Vec3, Vec3] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], bars = 0): number {
    const at = (x: number, y: number, z: number) => mad(mad(mad(c, axes[0], x * h[0]), axes[1], y * h[1]), axes[2], z * h[2])
    const v = [at(-1, -1, -1), at(1, -1, -1), at(1, 1, -1), at(-1, 1, -1), at(-1, -1, 1), at(1, -1, 1), at(1, 1, 1), at(-1, 1, 1)]
    const id = this.convex(v, [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]], stuffId('window'), this.group++)
    const o = sub(c, this.pieces[id].com)
    const part = (x: number, y: number, hx: number, hy: number, hz: number, s: Surface) => this.mesh.box(mad(mad(o, axes[0], x), axes[1], y), [hx, hy, hz], s, id, axes)
    const f = Math.min(0.06, h[0] * 0.2)
    const rand = this.random()
    const metal: Surface = { mat: MAT.METAL, tint: frame, rand }
    part(0, h[1] - f / 2, h[0], f / 2, h[2] * 0.9, metal)
    part(0, f / 2 - h[1], h[0], f / 2, h[2] * 0.9, metal)
    part(h[0] - f / 2, 0, f / 2, h[1] - f, h[2] * 0.9, metal)
    part(f / 2 - h[0], 0, f / 2, h[1] - f, h[2] * 0.9, metal)
    for (let k = 1; k <= bars; k++) part((2 * k * h[0]) / (bars + 1) - h[0], 0, f / 2, h[1] - f, h[2] * 0.7, metal)
    // the pane is a piece without a body of its own, so that it can vanish into shards while the frame falls on
    const p = this.pieces[id]
    this.pieces.push({ ...p, verts: [], faces: [], fixed: true, host: id })
    this.mesh.box(o, [h[0] - f, h[1] - f, 0.006], { mat: MAT.GLASS, tint: [0.82, 0.9, 0.9], rand }, this.pieces.length - 1, axes)
    return id
  }

  /** A slab, wall, column or beam, cut into pieces that hold together until something breaks them. */
  panel(o: PanelOptions): number[] {
    const [U, V, T] = o.size
    const n = cross(o.u, o.v)
    const stuff = stuffId(o.stuff)
    const S = STUFF[stuff]
    const group = this.group++
    const flat = (u: number, v: number, w: number): Vec3 => mad(mad(mad(o.at, o.u, u), o.v, v), n, w)
    const map = o.bend ?? flat
    const [gu, gv] = typeof o.grain === 'number' ? [o.grain, o.grain] : o.grain
    const ids: number[] = []

    // split around the openings into rectangles: full-height strips between them, then what is above and below
    const rects: [number, number, number, number][] = []
    const holes = o.holes ?? []
    if (!holes.length) rects.push([0, 0, U, V])
    else {
      const us = [...new Set([0, U, ...holes.flatMap(h => [h[0], h[2]])])].sort((a, b) => a - b)
      for (let i = 0; i + 1 < us.length; i++) {
        const mid = (us[i] + us[i + 1]) / 2
        const hs = holes.filter(h => h[0] < mid && h[2] > mid).sort((a, b) => a[1] - b[1])
        let v = 0
        for (const h of hs) {
          if (h[1] - v > 0.02) rects.push([us[i], v, us[i + 1], h[1]])
          v = Math.max(v, h[3])
        }
        if (V - v > 0.02) rects.push([us[i], v, us[i + 1], V])
      }
    }
    const isHole = (u: number, v: number) => u < 0 || v < 0 || u > U || v > V || holes.some(h => u > h[0] && u < h[2] && v > h[1] && v < h[3])

    for (const r of rects) {
      const w = r[2] - r[0]
      const h = r[3] - r[1]
      const cells: Poly[] = []
      if (o.bricks) {
        const { length: L, height: H } = o.bricks
        const rows = Math.max(1, Math.round(h / H))
        const row0 = Math.round(r[1] / H)
        for (let j = 0; j < rows; j++) {
          const v0 = r[1] + (h * j) / rows
          const v1 = r[1] + (h * (j + 1)) / rows
          const shift = (row0 + j) % 2 ? L / 2 : 0
          const cuts = [r[0]]
          for (let k = Math.floor(r[0] / L) - 1; k * L + shift < r[2]; k++) {
            const u = k * L + shift
            if (u > cuts[cuts.length - 1] + L * 0.2 && u < r[2] - L * 0.2) cuts.push(u)
          }
          cuts.push(r[2])
          for (let k = 0; k + 1 < cuts.length; k++)
            cells.push({ p: [[cuts[k], v0], [cuts[k + 1], v0], [cuts[k + 1], v1], [cuts[k], v1]], tag: [0, 0, 0, 0] })
        }
      } else {
        // strips narrower than a piece are cut more often along the other way
        const nx = Math.max(1, Math.ceil(w / gu - 0.35), h < gv * 0.6 ? Math.round(w / gu + 0.4) : 0)
        const ny = Math.max(1, Math.ceil(h / gv - 0.35))
        const j = o.jitter ?? 0.42
        // now and then a few pieces where one would be: concrete never breaks into equal parts
        const mixed = nx > 2 && ny > 2 ? (o.mixed ?? 0.22) : 0
        const seeds: [number, number][] = []
        const from = [0]
        for (let y = 0; y < ny; y++)
          for (let x = 0; x < nx; x++) {
            const u = r[0] + ((x + 0.5 + (y % 2 ? 0.2 : -0.2) * (nx > 1 && ny > 1 ? 1 : 0) + (this.random() - 0.5) * 2 * j * (nx > 1 ? 1 : 0.35)) * w) / nx
            const v = r[1] + ((y + 0.5 + (this.random() - 0.5) * 2 * j * (ny > 1 ? 1 : 0.35)) * h) / ny
            if (this.random() < mixed) {
              const turn = this.random() * 6.28
              for (let k = 0; k < 3; k++) seeds.push([u + (Math.cos(turn + k * 2.1) * 0.24 * w) / nx, v + (Math.sin(turn + k * 2.1) * 0.24 * h) / ny])
            } else seeds.push([u, v])
            from.push(seeds.length)
          }
        for (let y = 0; y < ny; y++)
          for (let x = 0; x < nx; x++)
          for (let me = from[y * nx + x]; me < from[y * nx + x + 1]; me++) {
            const s = seeds[me]
            let poly: Poly = { p: [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]], tag: [-1, -2, -3, -4] }
            for (let b = Math.max(0, y - 2); b <= Math.min(ny - 1, y + 2); b++)
              for (let a = Math.max(0, x - 2); a <= Math.min(nx - 1, x + 2); a++)
                for (let i = from[b * nx + a]; i < from[b * nx + a + 1]; i++) {
                  if (i === me) continue
                  const q = seeds[i]
                  poly = clip(poly, (s[0] + q[0]) / 2, (s[1] + q[1]) / 2, q[0] - s[0], q[1] - s[1], i)
                }
            if (poly.p.length >= 3) cells.push(tidy(poly, Math.min(gu, gv) * 0.06))
          }
      }
      for (const poly of cells) {
        const k = poly.p.length
        const verts: Vec3[] = []
        for (const [u, v] of poly.p) verts.push(map(u, v, -T / 2))
        for (const [u, v] of poly.p) verts.push(map(u, v, T / 2))
        const faces: number[][] = [[], []]
        for (let i = 0; i < k; i++) {
          faces[0].push(k - 1 - i)
          faces[1].push(k + i)
          const j = (i + 1) % k
          faces.push([i, j, k + j, k + i])
        }
        const id = this.convex(verts, faces, stuff, group)
        ids.push(id)
        const piece = this.pieces[id]
        const extra = o.body?.(piece.com)
        if (extra) Object.assign(piece, extra)
        if (o.fixed?.(piece.com)) piece.fixed = true
        this.skin(o, poly, id, r, isHole, map, S.mat, S.tint)
      }
    }
    return ids
  }

  private skin(
    o: PanelOptions, poly: Poly, id: number, r: [number, number, number, number],
    isHole: (u: number, v: number) => boolean, map: (u: number, v: number, w: number) => Vec3, mat: number, tint: Vec3,
  ) {
    const w = this.mesh
    const T = o.size[2]
    const com = this.pieces[id].com
    const rand = this.random()
    const front: Surface = { mat: o.front?.mat ?? mat, tint: o.front?.tint ?? tint, rand }
    const back: Surface = { mat: o.back?.mat ?? o.front?.mat ?? mat, tint: o.back?.tint ?? o.front?.tint ?? tint, rand }
    const edge: Surface = { mat: o.edge?.mat ?? front.mat, tint: o.edge?.tint ?? front.tint, rand }
    const broken: Surface = { mat, tint, rand, flags: FLAG.BROKEN }
    const k = poly.p.length

    if (o.bricks) {
      // the brick itself, and its half of the mortar joint slightly behind it
      const [a, , b] = poly.p
      const j = 0.005
      const q = (u: number, v: number, z: number) => sub(map(u, v, z), com)
      const shell = (i: number, z: number, f: Surface, bk: Surface, sd: Surface) => {
        const u0 = a[0] + i, v0 = a[1] + i, u1 = b[0] - i, v1 = b[1] - i, h = T / 2 - z
        w.polygon([q(u0, v0, h), q(u1, v0, h), q(u1, v1, h), q(u0, v1, h)], f, id)
        w.polygon([q(u1, v0, -h), q(u0, v0, -h), q(u0, v1, -h), q(u1, v1, -h)], bk, id)
        w.polygon([q(u0, v0, -h), q(u1, v0, -h), q(u1, v0, h), q(u0, v0, h)], sd, id)
        w.polygon([q(u1, v1, -h), q(u0, v1, -h), q(u0, v1, h), q(u1, v1, h)], sd, id)
        w.polygon([q(u1, v0, -h), q(u1, v1, -h), q(u1, v1, h), q(u1, v0, h)], sd, id)
        w.polygon([q(u0, v1, -h), q(u0, v0, -h), q(u0, v0, h), q(u0, v1, h)], sd, id)
      }
      const vary = (t: Vec3): Vec3 => mul(t, 0.78 + 0.4 * rand)
      const plastered = back.mat !== MAT.BRICK
      const mortar: Surface = { mat: MAT.MORTAR, tint: [0.72, 0.69, 0.64], rand }
      shell(j, 0, { ...front, tint: vary(front.tint!) }, plastered ? back : { ...back, tint: vary(back.tint!) }, { ...edge, tint: vary(edge.tint!) })
      shell(0, 0.004, mortar, plastered ? back : mortar, mortar)
      return
    }

    const rough = T < 0.05 ? 0 : (o.rough ?? Math.min(0.05, T * 0.22))
    const step = o.detail ?? 0.3
    const n = norm(sub(map(poly.p[0][0], poly.p[0][1], T / 2), map(poly.p[0][0], poly.p[0][1], -T / 2)))
    const inner = (t: number) => t >= 0
    /** displaced point on the outline; `depth` 0 = back surface, 1 = front surface */
    const at = (u: number, v: number, depth: number, move: boolean): Vec3 => {
      const p = map(u, v, (depth - 0.5) * T)
      if (!move || !rough) return p
      let d = wobble(p, rough)
      if (depth === 0 || depth === 1) d = mad(d, n, -dot(d, n))
      return add(p, d)
    }
    // outline, with extra points along cracks so that they run crookedly
    interface Out { u: number; v: number; move: boolean; edge: number }
    const ring: Out[] = []
    for (let i = 0; i < k; i++) {
      const a = poly.p[i]
      const b = poly.p[(i + 1) % k]
      const free = inner(poly.tag[i])
      const m = free && rough ? Math.max(1, Math.min(6, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step))) : 1
      for (let s = 0; s < m; s++) {
        const t = s / m
        const u = a[0] + (b[0] - a[0]) * t
        const v = a[1] + (b[1] - a[1]) * t
        // points on the rectangle's outline stay put, their neighbours there may be cut differently
        const e = 1e-4
        ring.push({ u, v, edge: i, move: u > r[0] + e && u < r[2] - e && v > r[1] + e && v < r[3] - e })
      }
    }
    for (const side of [1, 0]) {
      const s = side ? front : back
      const nn = mul(n, side ? 1 : -1)
      const first = w.vertexCount
      let c: [number, number] = [0, 0]
      for (const q of poly.p) c = [c[0] + q[0] / k, c[1] + q[1] / k]
      w.vertex(sub(at(c[0], c[1], side, false), com), nn, s, id, c)
      for (const q of ring) w.vertex(sub(at(q.u, q.v, side, q.move), com), nn, s, id, [q.u, q.v])
      for (let i = 0; i < ring.length; i++) {
        const a = first + 1 + i
        const b = first + 1 + ((i + 1) % ring.length)
        if (side) w.triangle(first, a, b)
        else w.triangle(first, b, a)
      }
    }
    // the sides, one strip per edge of the outline
    const layers = rough && T > 0.12 ? 2 : 1
    for (let i = 0; i < k; i++) {
      const pts = ring.filter(q => q.edge === i)
      const next = ring[(ring.indexOf(pts[pts.length - 1]) + 1) % ring.length]
      pts.push(next)
      const mid: [number, number] = [(poly.p[i][0] + poly.p[(i + 1) % k][0]) / 2, (poly.p[i][1] + poly.p[(i + 1) % k][1]) / 2]
      const dir = norm([poly.p[(i + 1) % k][1] - poly.p[i][1], poly.p[i][0] - poly.p[(i + 1) % k][0], 0])
      const outside = !inner(poly.tag[i]) && isHole(mid[0] + dir[0] * 0.02, mid[1] + dir[1] * 0.02)
      const s = outside ? edge : broken
      const L = outside ? 1 : layers
      const grid: Vec3[][] = []
      for (let l = 0; l <= L; l++)
        grid.push(pts.map(q => {
          const p = at(q.u, q.v, l / L, q.move)
          return sub(p, com)
        }))
      const first = w.vertexCount
      const N = pts.length
      for (let l = 0; l <= L; l++)
        for (let j = 0; j < N; j++) {
          const du = sub(grid[l][Math.min(j + 1, N - 1)], grid[l][Math.max(j - 1, 0)])
          const dv = sub(grid[Math.min(l + 1, L)][j], grid[Math.max(l - 1, 0)][j])
          w.vertex(grid[l][j], norm(cross(du, dv)), s, id, [j * step, (l / L) * T])
        }
      for (let l = 0; l < L; l++)
        for (let j = 0; j + 1 < N; j++) {
          const a = first + l * N + j
          w.triangle(a, a + 1, a + N + 1)
          w.triangle(a, a + N + 1, a + N)
        }
      if (o.rebar && !outside && inner(poly.tag[i]) && T >= 0.12) this.rebar(o, poly, i, id, map, com)
    }
  }

  /** Bars that stay hidden in the neighbouring piece until the two part. */
  private rebar(o: PanelOptions, poly: Poly, i: number, id: number, map: (u: number, v: number, w: number) => Vec3, com: Vec3) {
    const a = poly.p[i]
    const b = poly.p[(i + 1) % poly.p.length]
    const L = Math.hypot(b[0] - a[0], b[1] - a[1])
    const T = o.size[2]
    const out: [number, number] = [(b[1] - a[1]) / L, (a[0] - b[0]) / L]
    const bars = Math.floor(L / 0.22)
    const s: Surface = { mat: MAT.STEEL, tint: [0.5, 0.36, 0.28], rand: this.random() }
    for (let k = 0; k < bars; k++) {
      if (this.random() < 0.55) continue
      const t = (k + 0.5 + (this.random() - 0.5) * 0.5) / bars
      const reach = 0.1 + this.random() * 0.22
      const z = (this.random() < 0.5 ? -1 : 1) * T * 0.27
      const u = a[0] + (b[0] - a[0]) * t
      const v = a[1] + (b[1] - a[1]) * t
      const p = (d: number, sx: number, sz: number) => sub(map(u + out[0] * d + (b[0] - a[0]) / L * sx, v + out[1] * d + (b[1] - a[1]) / L * sx, z + sz), com)
      const bend = (this.random() - 0.5) * 0.3
      const p0 = p(-0.04, 0, 0)
      const p1 = p(reach * 0.55, bend * 0.05, 0)
      const p2 = p(reach, bend * reach, bend * T * 0.3)
      this.mesh.tube(p0, p1, 0.008, 0.008, s, 4, id, false)
      this.mesh.tube(p1, p2, 0.008, 0.008, s, 4, id, true)
    }
  }

  finish(): Built {
    const P = this.pieces
    const N = P.length
    const com = new Float32Array(N * 4)
    const mass = new Float32Array(N)
    const inertia = new Float32Array(N * 6)
    const volume = new Float32Array(N)
    const host = new Uint32Array(N)
    const stuff = new Uint8Array(N)
    const blast = new Float32Array(N * 4)
    const planeStart = new Uint32Array(N + 1)
    const pointStart = new Uint32Array(N + 1)
    const planes: number[] = []
    const points: number[] = []
    const faceData: { n: Vec3; d: number; v: Vec3[] }[][] = [[]]
    for (let i = 0; i < N; i++) {
      const p = P[i]
      com.set([...p.com, p.radius], i * 4)
      mass[i] = p.fixed ? 0 : p.mass
      volume[i] = p.host ? 0 : p.volume
      host[i] = p.host ?? 0
      stuff[i] = p.stuff
      inertia.set(p.inertia, i * 6)
      blast.set(p.blast ?? [0, 0, 0, 1e9], i * 4)
      planeStart[i] = planes.length / 4
      pointStart[i] = points.length / 4
      if (!i) continue
      const fs: { n: Vec3; d: number; v: Vec3[] }[] = []
      for (const f of p.faces) {
        const v = f.map(k => p.verts[k])
        let n: Vec3 = [0, 0, 0]
        for (let k = 1; k + 1 < v.length; k++) n = add(n, cross(sub(v[k], v[0]), sub(v[k + 1], v[0])))
        if (len(n) < 1e-10) continue
        n = norm(n)
        let d = -Infinity
        for (const q of v) d = Math.max(d, dot(n, sub(q, p.com)))
        planes.push(n[0], n[1], n[2], d)
        fs.push({ n, d, v })
      }
      faceData.push(fs)
      const pts: Vec3[] = [...p.verts]
      // long edges get points in between so that nothing slips through them
      for (const f of p.faces)
        for (let k = 0; k < f.length; k++) {
          const a = p.verts[f[k]]
          const b = p.verts[f[(k + 1) % f.length]]
          if (f[k] > f[(k + 1) % f.length] || pts.length > 26) continue
          const m = Math.min(4, Math.floor(len(sub(b, a)) / 0.85))
          for (let s = 1; s <= m; s++) pts.push(add(a, mul(sub(b, a), s / (m + 1))))
        }
      for (const q of pts.slice(0, 32)) points.push(q[0] - p.com[0], q[1] - p.com[1], q[2] - p.com[2], 0)
    }
    planeStart[N] = planes.length / 4
    pointStart[N] = points.length / 4

    const bonds = this.bonds(faceData)
    const { order, colorStart } = colour(N, bonds.bodies, mass)
    return {
      count: N, com, mass, inertia, stuff, volume, host, planeStart, pointStart,
      planes: new Float32Array(planes), points: new Float32Array(points),
      bondCount: bonds.bodies.length / 2,
      bondBodies: new Uint32Array(bonds.bodies),
      bondShape: new Float32Array(bonds.shape),
      bondStuff: new Uint32Array(bonds.stuff),
      order, colorStart, blast,
      mesh: this.mesh.finish(),
    }
  }

  /** Pieces whose faces touch are bonded over the area they share. */
  private bonds(faces: { n: Vec3; d: number; v: Vec3[] }[][]) {
    const P = this.pieces
    const bodies: number[] = []
    const shape: number[] = []
    const stuff: number[] = []
    const cell = 1.6
    const grid = new Map<number, number[]>()
    const key = (x: number, y: number, z: number) => (x + 512) * 1048576 + (y + 512) * 1024 + (z + 512)
    const lo: Vec3[] = []
    const hi: Vec3[] = []
    for (let i = 0; i < P.length; i++) {
      const a: Vec3 = [Infinity, Infinity, Infinity]
      const b: Vec3 = [-Infinity, -Infinity, -Infinity]
      for (const v of P[i].verts)
        for (let k = 0; k < 3; k++) {
          a[k] = Math.min(a[k], v[k] - 0.012)
          b[k] = Math.max(b[k], v[k] + 0.012)
        }
      lo.push(a)
      hi.push(b)
    }
    const seen = new Int32Array(P.length).fill(-1)
    for (let i = 1; i < P.length; i++) {
      const range = [0, 1, 2].map(k => [Math.floor(lo[i][k] / cell), Math.floor(hi[i][k] / cell)])
      for (let x = range[0][0]; x <= range[0][1]; x++)
        for (let y = range[1][0]; y <= range[1][1]; y++)
          for (let z = range[2][0]; z <= range[2][1]; z++) {
            const c = grid.get(key(x, y, z))
            if (!c) {
              grid.set(key(x, y, z), [i])
              continue
            }
            for (const j of c) {
              if (seen[j] === i) continue
              seen[j] = i
              if (P[i].fixed && P[j].fixed) continue
              if (lo[i][0] > hi[j][0] || lo[j][0] > hi[i][0] || lo[i][1] > hi[j][1] || lo[j][1] > hi[i][1] || lo[i][2] > hi[j][2] || lo[j][2] > hi[i][2]) continue
              this.touch(j, i, faces, bodies, shape, stuff)
            }
            c.push(i)
          }
    }
    return { bodies, shape, stuff }
  }

  private touch(i: number, j: number, faces: { n: Vec3; d: number; v: Vec3[] }[][], bodies: number[], shape: number[], stuff: number[]) {
    const P = this.pieces
    let area = 0
    let c: Vec3 = [0, 0, 0]
    let n: Vec3 = [0, 0, 0]
    let best: Vec3[] = []
    let bestArea = 0
    for (const f of faces[i])
      for (const g of faces[j]) {
        if (dot(f.n, g.n) > -0.97) continue
        const gap = dot(f.n, sub(g.v[0], f.v[0]))
        if (Math.abs(gap) > 0.012) continue
        // clip g's outline by f's edges
        let poly = g.v
        for (let k = 0; k < f.v.length && poly.length; k++) {
          const a = f.v[k]
          const e = cross(sub(f.v[(k + 1) % f.v.length], a), f.n)
          const next: Vec3[] = []
          for (let q = 0; q < poly.length; q++) {
            const s = poly[q]
            const t = poly[(q + 1) % poly.length]
            const ds = dot(e, sub(s, a))
            const dt = dot(e, sub(t, a))
            if (ds <= 0) next.push(s)
            if (ds < 0 !== dt < 0) next.push(add(s, mul(sub(t, s), ds / (ds - dt))))
          }
          poly = next
        }
        if (poly.length < 3) continue
        let A = 0
        let m: Vec3 = [0, 0, 0]
        for (let k = 1; k + 1 < poly.length; k++) {
          const t = Math.abs(dot(f.n, cross(sub(poly[k], poly[0]), sub(poly[k + 1], poly[0])))) / 2
          A += t
          m = mad(m, add(add(poly[0], poly[k]), poly[k + 1]), t / 3)
        }
        if (A < 2e-4) continue
        area += A
        c = add(c, m)
        n = mad(n, f.n, A)
        if (A > bestArea) {
          bestArea = A
          best = poly
        }
      }
    if (area < 1.5e-3) return
    c = mul(c, 1 / area)
    n = norm(n)
    // long axis of the shared area
    let t: Vec3 = [0, 0, 0]
    let far = 0
    for (let a = 0; a < best.length; a++) {
      const e = sub(best[(a + 1) % best.length], best[a])
      const L = len(e)
      if (L > far) {
        far = L
        t = e
      }
    }
    t = norm(mad(t, n, -dot(t, n)))
    const b = cross(n, t)
    let ha = 0.015
    let hb = 0.015
    for (const v of best) {
      ha = Math.max(ha, Math.abs(dot(sub(v, c), t)))
      hb = Math.max(hb, Math.abs(dot(sub(v, c), b)))
    }
    const same = P[i].group === P[j].group
    const s = same ? P[i].stuff : STUFF[P[i].stuff].joint < STUFF[P[j].stuff].joint ? P[i].stuff : P[j].stuff
    const ra = sub(c, P[i].com)
    bodies.push(i, j)
    shape.push(...ra, ha, ...n, hb, ...t, area)
    stuff.push((s | (same ? 0 : 256) | (Math.floor(this.random() * 65535) << 16)) >>> 0)
  }
}

/** Greedy colouring: bodies of one colour share no bond, so they can be solved at the same time. */
function colour(n: number, bodies: number[], mass: Float32Array) {
  const deg = new Uint32Array(n + 1)
  for (const b of bodies) deg[b + 1]++
  for (let i = 0; i < n; i++) deg[i + 1] += deg[i]
  const fill = deg.slice()
  const adj = new Uint32Array(bodies.length)
  for (let k = 0; k < bodies.length; k += 2) {
    adj[fill[bodies[k]]++] = bodies[k + 1]
    adj[fill[bodies[k + 1]]++] = bodies[k]
  }
  const col = new Int32Array(n).fill(-1)
  const groups: number[][] = Array.from({ length: 6 }, () => [])
  // the busiest first, each into the least filled colour that is still free
  const ids = Array.from({ length: n - 1 }, (_, i) => i + 1).filter(i => mass[i] > 0)
  const load = (i: number) => deg[i + 1] - deg[i]
  ids.sort((a, b) => load(b) - load(a))
  for (const i of ids) {
    let used = 0
    for (let k = deg[i]; k < deg[i + 1]; k++) if (col[adj[k]] >= 0) used |= 1 << col[adj[k]]
    let c = -1
    for (let q = 0; q < groups.length; q++) if (!((used >> q) & 1) && (c < 0 || groups[q].length < groups[c].length)) c = q
    if (c < 0) c = groups.push([]) - 1
    col[i] = c
    groups[c].push(i)
  }
  const colorStart = [0]
  const order: number[] = []
  for (const g of groups) {
    order.push(...g.sort((a, b) => a - b))
    colorStart.push(order.length)
  }
  return { order: new Uint32Array(order), colorStart: new Uint32Array(colorStart) }
}
