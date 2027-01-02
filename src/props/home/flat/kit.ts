import { LIFTED, X, Y, Z, type Mason, type Rect } from '../../../build/mason'
import { Nearest, bounds, divide, extract, type Mesh } from '../../../build/fit'
import { stuffId, type StuffName } from '../../../build/stuff'
import { FLAG, type Vec3 } from '../../../contracts'
import { cross, norm, rng, sub } from '../../../math'
import { toHalf } from '../../../mesh'
import { F, Geo, MAT, paint, shade, thing, type Paint } from '../../geo'

export const LEVEL = 6.78,
  ATTIC = 9.83,
  HEIGHT = ATTIC - LEVEL - 0.22
export const stair = { foot: 1.96, top: -1.5, back: -8.65, front: -7.61, n: 16 }
export const wood = (c: number) => paint(MAT.WOOD, c),
  silk = (c: number) => paint(MAT.FABRIC, c)
/** dull paint, shiny enamel or lacquer, bare metal, floor and wall tiles */
export const plain = (c: number) => paint(MAT.WALL, c),
  enamel = (c: number) => paint(MAT.GLAZE, c),
  metal = (c: number) => paint(MAT.CHROME, c),
  stoneware = (c: number) => paint(MAT.TILE, c)
export const ivory = plain(0xfffcf1),
  chalk = plain(0xf0eee4),
  oak = wood(0xd09963),
  cherry = paint(MAT.GRAIN_Y, 0xa9673a),
  walnut = wood(0x754533)
export const wenge = wood(0x50342b),
  black = enamel(0x17161a),
  steel = metal(0xdfe2e2),
  glass = paint(MAT.GLASS)
export const honey = metal(0xf0bd62),
  glow = paint(MAT.GLOW, 0xffe6bc),
  half = Math.PI / 2

/** a thing this close to something hangs on it or stands on it */
const REACH = 0.075
const outward = (v: Vec3[], f: number[]) => norm(cross(sub(v[f[1]], v[f[0]]), sub(v[f[2]], v[f[0]])))
const apart = (a: Vec3, b: Vec3) => Math.hypot(...sub(a, b))

/** furniture longer than this comes apart at joints about this far from each other */
const JOINT = 1.25

// One collision hull per movable item, several for long ones. The small parts (knobs, handles, crockery, fabric) travel with it.
// Running the same plan without a builder collects only the obstacles for walking.
export class Flat {
  obstacles: Rect[] = []
  private mesh = new Geo(512)
  private structure: number[] = []
  private nearest?: Nearest
  private along = 0
  private aside = 0
  /** what stands on a piece of furniture or hangs on a wall, until all else is in its place */
  private things: { mesh: Mesh; on?: number[] }[] = []
  constructor(
    readonly b?: Mason,
    readonly level = LEVEL,
  ) {
    // Only walls and floors carry anything, not the tiles and laths under the roof, nor what stands beside the ground floor.
    const loose = level === LEVEL ? [] : (['tile', 'pantile', 'timber', 'wood', 'sheet', 'window', 'cloth', ...(level < LEVEL ? (['brick', 'masonry'] as const) : [])] as const).map(stuffId)
    b?.pieces.forEach(({ com: [x, y, z], host, stuff }, id) => {
      if (!host && Math.abs(x) < 5.4 && y >= level - 0.35 && y < level + 3.05 && z < 0 && z > -11.31 && !loose.includes(stuff)) this.structure.push(id)
    })
  }
  rememberWalls(start: number) {
    if (this.b)
      for (let i = start; i < this.b.pieces.length; i++) {
        this.structure.push(i)
        this.nearest?.add(i)
      }
  }
  /** Everything placed meanwhile stands this much nearer to the street, and to the right. */
  shifted(z: number, place: () => void, x = 0) {
    this.along += z
    this.aside += x
    place()
    this.along -= z
    this.aside -= x
  }
  block(x: number, z: number, X: number, Z: number) {
    this.obstacles.push([x + this.aside, z + this.along, X + this.aside, Z + this.along])
  }
  private form(make: (g: Geo) => void) {
    const g = this.mesh
    g.fine = true
    g.ni = g.nv = 0
    g.rnd = 128
    g.things = this.b?.breaks ? [] : undefined
    g.at(this.aside, this.level + LIFTED, this.along, 0, () => make(g))
    return g
  }
  item(x: number, z: number, right: number, front: number, top: number, make: (g: Geo) => void, bottom = 0, stuff: StuffName = 'wood') {
    if (bottom < 1.94 && top > 0.12) this.block(x, z, right, front)
    const b = this.b
    if (!b) return
    const low: Vec3 = [x + this.aside, bottom, z + this.along],
      high: Vec3 = [right + this.aside, top, front + this.along],
      size = high.map((h, k) => h - low[k]),
      k = size.indexOf(Math.max(...size)),
      n = b.breaks && stuff === 'wood' && size[k] > JOINT ? Math.round(size[k] / (JOINT * 0.7)) : 1,
      at = (i: number) => low[k] + (size[k] * i) / n
    const ids = Array.from({ length: n }, (_, i) => {
      const [l, h] = [[...low], [...high]]
      if (n > 1) [l[k], h[k]] = [at(i), at(i + 1)]
      return b.prism([[l[0], l[1]], [h[0], l[1]], [h[0], h[1]], [l[0], h[1]]], [0, this.level + LIFTED, 0], X, Y, Z, l[2], h[2], stuff, b.next())
    })
    // The box encloses hollow furniture. Keep the centre of mass and scale its inertia with the fill fraction.
    const fill = stuff === 'cloth' ? 0.24 : 0.13
    for (const id of ids) {
      const body = b.pieces[id]
      body.mass *= fill
      body.inertia = body.inertia.map(v => v * fill)
    }
    const g = this.apart(this.form(make), ids)
    if (n === 1) return b.mesh.attach(g, ids[0], b.pieces[ids[0]].com)
    const lift = k === 1 ? this.level + LIFTED : 0,
      joints = Array.from({ length: n - 1 }, (_, i) => at(i + 1) + lift),
      cuts: [number[], number[], number[]] = [[], [], []]
    cuts[k] = joints
    for (const s of divide(g, p => ids[joints.filter(j => j < p[k]).length], toHalf, cuts)) b.mesh.attach(s.mesh, s.id, b.pieces[s.id].com)
  }
  // Skirting, tiles, light fittings etc. go with the pieces of the building they are fixed to: what reaches over several
  // is divided among them, so that it breaks where they do.
  trim(x: number, y: number, z: number, make: (g: Geo) => void) {
    const b = this.b
    if (!b) return
    let best = Infinity,
      at = 0
    for (const id of this.structure) {
      const c = b.pieces[id].com
      const d = (c[0] - x - this.aside) ** 2 + (c[1] - this.level - y) ** 2 + (c[2] - z - this.along) ** 2
      if (d < best) {
        best = d
        at = id
      }
    }
    const g = this.form(make)
    if (!b.breaks) return b.mesh.attach(g, at, b.pieces[at].com)
    if (!this.nearest) {
      this.nearest = new Nearest(id => b.pieces[id])
      for (const id of this.structure) this.nearest.add(id)
    }
    for (const s of divide(this.apart(g), p => this.nearest!.at(p) ?? at, toHalf)) b.fix(s)
  }
  /** Puts the things among what has been drawn aside. */
  private apart(g: Geo, on?: number[]): Mesh {
    if (!g.things?.length) return g
    const { rest, taken } = extract(g, g.things)
    if (!rest.ni && on) return g
    for (const mesh of taken) this.things.push({ mesh, on })
    return rest
  }
  /** Gives each of the things a body where there is room for one, and lets it touch what holds it. To be called when
   *  everything else is there. */
  settle() {
    const b = this.b
    if (!b) return
    type Solid = { id: number; lo: Vec3; hi: Vec3 }
    const solid = (id: number): Solid => {
      const v = b.pieces[id].verts
      return { id, lo: [0, 1, 2].map(k => Math.min(...v.map(p => p[k]))) as Vec3, hi: [0, 1, 2].map(k => Math.max(...v.map(p => p[k]))) as Vec3 }
    }
    const near: Solid[] = []
    b.pieces.forEach((q, id) => {
      if (id && !q.host && !q.from && Math.abs(q.com[0]) < 6 && q.com[1] > this.level - 0.6 && q.com[1] < this.level + 3.8) near.push(solid(id))
    })
    for (const { mesh, on } of this.things) {
      const [lo, hi] = bounds(mesh),
        was = hi.map((h, k) => h - lo[k]),
        middle = lo.map((l, k) => (l + hi[k]) / 2) as Vec3,
        close = near.filter(s => s.lo.every((l, k) => l < hi[k] + REACH && s.hi[k] > lo[k] - REACH)),
        shared = (s: Solid, k: number) => Math.min(hi[k], s.hi[k]) - Math.max(lo[k], s.lo[k])
      // what is let into a cupboard or sunk into a cushion stays with it
      const top = on && Math.max(...on.map(id => solid(id).hi[1]))
      let free = top === undefined || lo[1] > top - 0.05
      for (const s of close) {
        const deep = [0, 1, 2].map(k => shared(s, k))
        if (Math.min(...deep) <= 0) continue
        // sloping ones fill only part of their box
        const { verts, faces } = b.pieces[s.id]
        if (
          faces.some(f => {
            const p = verts[f[0]],
              n = outward(verts, f)
            return n.reduce((sum, x, k) => sum + x * ((x > 0 ? lo[k] : hi[k]) - p[k]), 0) > -1e-4
          })
        )
          continue
        const k = deep.indexOf(Math.min(...deep))
        if (s.lo[k] + s.hi[k] < lo[k] + hi[k]) lo[k] = s.hi[k]
        else hi[k] = s.lo[k]
        free &&= hi[k] - lo[k] > Math.min(0.006, was[k] * 0.9) && (hi[k] - lo[k] > was[k] * 0.5 || was[k] < 0.06)
        if (!free) break
      }
      if (free) {
        let gap = REACH,
          side = -1,
          to = 0
        for (const s of close)
          for (let k = 0; k < 3; k++) {
            const [u, v] = [shared(s, (k + 1) % 3), shared(s, (k + 2) % 3)]
            if (u <= 0 || v <= 0 || u * v < 0.0016) continue
            for (const up of [0, 1]) {
              const d = up ? s.lo[k] - hi[k] : lo[k] - s.hi[k]
              if (d > REACH || !b.pieces[s.id].faces.some(f => outward(b.pieces[s.id].verts, f)[k] * (up ? -1 : 1) > 0.98)) continue
              // better on what carries it than beside something
              if (d > -1e-4 && d + (k === 1 && !up ? 0 : 0.012) < gap) [gap, side, to] = [d + (k === 1 && !up ? 0 : 0.012), k * 2 + up, up ? s.lo[k] : s.hi[k]]
            }
          }
        if (side < 0) free = false
        else if (side % 2) hi[side >> 1] = to
        else lo[side >> 1] = to
      }
      if (free) {
        const id = b.prism([[lo[0], lo[1]], [hi[0], lo[1]], [hi[0], hi[1]], [lo[0], hi[1]]], [0, 0, 0], X, Y, Z, lo[2], hi[2], 'hung', b.next())
        b.mesh.attach(mesh, id, b.pieces[id].com)
        near.push(solid(id))
      } else if (on) {
        const id = on.reduce((a, c) => (apart(b.pieces[c].com, middle) < apart(b.pieces[a].com, middle) ? c : a))
        b.mesh.attach(mesh, id, b.pieces[id].com)
      } else b.fix({ id: this.nearest?.at(middle) ?? this.structure.reduce((a, c) => (apart(b.pieces[c].com, middle) < apart(b.pieces[a].com, middle) ? c : a)), at: middle, mesh })
    }
    this.things = []
  }
}

export const ball = (g: Geo, p: Paint, x: number, y: number, z: number, r: number) => g.globe(p, x, y, z, r)

/** Seen from both sides, and lets a little light through: leaves, petals, hanging cloth. */
export const thin = (p: Paint): Paint => ({ ...p, m: p.m | (FLAG.THIN << 8) })

/** A leaf folded along its rib, which bends from a over b to c. */
export function blade(g: Geo, p: Paint, a: Vec3, b: Vec3, c: Vec3, w: number, n = 6) {
  const side: Vec3 = [-(c[2] - a[2]), 0, c[0] - a[0]],
    l = Math.hypot(side[0], side[2]) || 1,
    points: Vec3[] = []
  for (let j = 0; j <= n; j++) {
    const t = j / n,
      u = (1 - t) * (1 - t),
      v = 2 * t * (1 - t),
      wide = w * Math.sin(Math.PI * Math.min(1, 0.06 + 0.94 * t ** 0.8)) + 0.0005
    for (const s of [-1, 0, 1])
      points.push([
        a[0] * u + b[0] * v + c[0] * t * t + (s * side[0] * wide) / l,
        a[1] * u + b[1] * v + c[1] * t * t + Math.abs(s) * wide * 0.32,
        a[2] * u + b[2] * v + c[2] * t * t + (s * side[2] * wide) / l,
      ])
  }
  g.sheet(
    3,
    n + 1,
    points,
    () => thin(p),
    () => 0.94,
  )
}

/** Two rings of petals around a yellow heart. */
export function blossom(g: Geo, p: Paint, [x, y, z]: Vec3, r: number) {
  for (const [n, up, long] of [
    [7, 0.25, 1],
    [5, 0.75, 0.68],
  ])
    for (let i = 0; i < n; i++) {
      const a = ((i + up) * Math.PI * 2) / n,
        at = (d: number, h: number, w: number): Vec3 => [x + r * (d * Math.cos(a) - w * Math.sin(a)), y + r * h, z + r * (d * Math.sin(a) + w * Math.cos(a))]
      g.poly(thin(shade(p, 0.86 + 0.2 * ((i * 0.37) % 1))), [
        at(0.08, 0, 0),
        at(long * 0.62, up * 0.7, 0.34),
        at(long, up, 0.12),
        at(long, up, -0.12),
        at(long * 0.62, up * 0.7, -0.34),
      ])
    }
  g.globe(plain(0xd9a02c), x, y + r * 0.2, z, r * 0.24, 0.7)
}

/** Closed rings, each a rounded rectangle [half width, height, half depth], joined into a skin: basins, tubs, shades. */
export function shell(g: Geo, p: Paint, x: number, z: number, rings: [number, number, number][], round = 0.6, n = 40) {
  const points: Vec3[] = [],
    soft = (v: number) => Math.sign(v) * Math.abs(v) ** round
  for (const [w, y, d] of rings)
    for (let i = 0; i <= n; i++) {
      const a = (i * Math.PI * 2) / n
      points.push([x + w * soft(Math.cos(a)), y, z - d * soft(Math.sin(a))])
    }
  g.sheet(n + 1, rings.length, points, () => p)
}

/** Mixer tap at the origin: a base, a bent spout towards +z and a lever on top. */
export function tap(g: Geo, h: number, reach: number, r = 0.013) {
  g.lathe(
    steel,
    0,
    0,
    [
      [r * 2.1, 0],
      [r * 2.1, 0.006],
      [r * 1.7, 0.01],
      [r * 1.6, h * 0.32],
      [r, h * 0.36],
    ],
    20,
  )
  const bend: Vec3[] = [
    [0, h * 0.3, 0],
    [0, h * 0.72, 0],
  ]
  for (let i = 1; i <= 8; i++) {
    const a = (i * Math.PI) / 8
    bend.push([0, h * 0.72 + h * 0.28 * Math.sin(a), (reach / 2) * (1 - Math.cos(a))])
  }
  bend.push([0, h * 0.62, reach])
  g.pipe(steel, bend, r * 0.82, 12)
  g.tube(steel, [0, h * 0.6, reach], [0, h * 0.625, reach], r * 1.05, r * 1.05, 14)
  g.tube(steel, [r * 1.4, h * 0.2, 0], [r * 3.2, h * 0.21, 0], r * 0.9, r * 0.9, 14)
  g.tube(steel, [r * 2.8, h * 0.21, 0], [r * 5.2, h * 0.42, 0.01], r * 0.42, r * 0.3, 10)
}

/** Cloth hung over a hook or a rail at the origin, `w` wide below and gathered to `top` above, falling to -h. */
export function hung(g: Geo, p: Paint | ((i: number, j: number) => Paint), w: number, h: number, top = w, folds = 4, deep = 0.022) {
  const nx = 36,
    ny = 9,
    points: Vec3[] = []
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const u = i / nx,
        v = 1 - j / ny,
        wide = top + (w - top) * Math.sqrt(v)
      points.push([
        (u - 0.5) * wide + 0.006 * Math.sin(v * 7 + u * 5),
        -h * v - 0.018 * v * Math.sin(u * 5.1),
        0.03 + deep * (0.5 + v) * Math.sin(u * folds * 6.283 + 0.7 * Math.sin(v * 3)) + 0.012 * Math.sin(u * 3.1),
      ])
    }
  g.sheet(nx + 1, ny + 1, points, typeof p === 'function' ? p : () => thin(p), i => 0.84 + 0.16 * Math.sin((i / nx) * folds * 6.283))
}

/** A skin round a row of rings from the bottom up, [x, y, z, half width, half depth], gathered into folds towards the bottom. */
export function sack(g: Geo, p: Paint, rings: [number, number, number, number, number][], fold = 0, folds = 7, n = 36, round = 0.86) {
  const points: Vec3[] = [],
    soft = (v: number) => Math.sign(v) * Math.abs(v) ** round,
    m = rings.length - 1
  rings.forEach(([x, y, z, w, d], j) => {
    for (let i = 0; i <= n; i++) {
      const a = (i * Math.PI * 2) / n,
        k = 1 + fold * (1 - j / m) * Math.sin(a * folds + Math.sin(j * 0.55))
      points.push([x + w * k * soft(Math.cos(a)), y, z - d * k * soft(Math.sin(a))])
    }
  })
  g.sheet(
    n + 1,
    m + 1,
    points,
    () => p,
    (i, j) => 0.86 + 0.14 * Math.sin(((i % n) / n) * folds * 6.283 + Math.sin(j * 0.55)) * Math.min(1, fold * 12),
  )
}

/** A jacket on its hook at the origin, `h` long, the wall behind it: body, sleeves hanging at the sides, zip and collar or hood. */
export const coat = thing(function (g: Geo, color: number, h: number, w: number, o: { quilt?: boolean; hood?: number } = {}) {
  const c = silk(color),
    dark = silk(o.hood ?? color),
    rows = o.quilt ? 40 : 16,
    z = 0.105,
    puff = (y: number) => (o.quilt ? 0.009 * Math.abs(Math.sin((y * Math.PI) / 0.086)) : 0),
    along = (t: number, of: [number, number][]) => {
      let i = 0
      while (i < of.length - 2 && t > of[i + 1][0]) i++
      const [[a, u], [b, v]] = [of[i], of[i + 1]]
      return u + (v - u) * Math.min(1, (t - a) / (b - a))
    }
  const body = Array.from({ length: rows + 1 }, (_, j): [number, number, number, number, number] => {
    const t = j / rows,
      y = -h + (h - 0.06) * t
    const wide = along(t, [
        [0, 0.98],
        [0.4, 0.9],
        [0.72, 1],
        [0.86, 0.96],
        [0.93, 0.74],
        [1, 0.34],
      ]),
      deep = along(t, [
        [0, 0.082],
        [0.4, 0.074],
        [0.75, 0.09],
        [0.9, 0.074],
        [1, 0.05],
      ])
    return [0, y, z, w * wide + puff(y), deep + puff(y)]
  })
  sack(g, c, [[0, -h + 0.012, z, w * 0.9, 0.07], ...body], o.quilt ? 0.02 : 0.05)
  g.pipe(
    shade(dark, 0.55),
    body.filter((_, j) => j % (o.quilt ? 4 : 2) === 0).map(([, y, , , d]): Vec3 => [0.004, y, z + d * 1.01 + 0.001]),
    0.0035,
    6,
  )
  const arm = Math.min(0.6, h * 0.86)
  for (const s of [-1, 1]) {
    const n = o.quilt ? 28 : 10,
      sleeve = Array.from({ length: n + 1 }, (_, j): [number, number, number, number, number] => {
        const t = j / n,
          y = -0.1 - arm * (1 - t),
          out = w * 0.86 + 0.052 * Math.sin(Math.min(1, (1 - t) * 1.5) * 1.57) - 0.01 * (1 - t)
        return [s * out, y, z + 0.022 * (1 - t), 0.042 + 0.016 * t + puff(y) * 0.6, 0.046 + 0.018 * t + puff(y) * 0.6]
      })
    sack(g, c, [...sleeve, [s * w * 0.72, -0.066, z, 0.045, 0.05], [s * w * 0.5, -0.052, z, 0.006, 0.01]], 0.05, 5, 24)
    const [x, y, u, a, b] = sleeve[0]
    sack(
      g,
      shade(dark, 0.7),
      [
        [x, y + 0.004, u, 0.004, 0.004],
        [x, y - 0.012, u, a * 0.86, b * 0.86],
        [x, y + 0.03, u, a * 1.04, b * 1.04],
      ],
      0,
      5,
      20,
    )
    // slanted pocket
    g.tube(shade(dark, 0.6), [s * w * 0.46, -h * 0.72, z + 0.079], [s * w * 0.62, -h * 0.57, z + 0.073], 0.004, 0.004, 6)
  }
  if (o.hood)
    sack(
      g,
      dark,
      [
        [0, -0.24, z + 0.05, 0.03, 0.03],
        [0, -0.19, z + 0.045, 0.085, 0.06],
        [0, -0.1, z + 0.02, 0.105, 0.085],
        [0, -0.02, z - 0.015, 0.085, 0.075],
        [0, 0.03, z - 0.035, 0.045, 0.045],
        [0, 0.045, z - 0.04, 0.002, 0.002],
      ],
      0.07,
      9,
    )
  else {
    sack(
      g,
      dark,
      [
        [0, -0.085, z, w * 0.36, 0.062],
        [0, -0.03, z, 0.078, 0.06],
        [0, 0.004, z - 0.004, 0.07, 0.052],
        [0, 0.002, z - 0.004, 0.06, 0.044],
        [0, -0.05, z - 0.004, 0.056, 0.04],
      ],
      0.02,
    )
    g.tube(shade(dark, 0.3), [0, -0.05, z - 0.004], [0, -0.048, z - 0.004], 0.05, 0.05, 16)
  }
  g.pipe(
    steel,
    [
      [0, -0.05, z - 0.03],
      [0, 0.02, z - 0.04],
      [0, 0.034, z - 0.07],
      [0, 0.02, 0.004],
    ],
    0.004,
    8,
  )
})

/** Clothes thrown down: a crumpled heap w wide, h high and d deep, its middle at the origin. */
export const heap = thing(function (g: Geo, color: number, w: number, h: number, d: number, seed: number = 1) {
  const n = 18,
    points: Vec3[] = [],
    wave = (x: number, z: number) => Math.sin(x * 7 + seed * 2.1 + 2.2 * Math.sin(z * 5 + seed)) * 0.5 + 0.5
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * 2 - 1,
        v = (j / n) * 2 - 1,
        edge = Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 2.6)) * Math.sqrt(Math.max(0, 1 - Math.abs(v) ** 2.6)),
        a = wave(u, v)
      points.push([(u * w) / 2 + 0.012 * Math.sin(v * 6 + seed), h * edge * (0.5 + 0.5 * a), (-v * d) / 2 + 0.012 * Math.sin(u * 8 + seed)])
    }
  g.sheet(
    n + 1,
    n + 1,
    points,
    () => silk(color),
    (i, j) => 0.72 + 0.28 * wave((i / n) * 2 - 1, (j / n) * 2 - 1),
  )
})

export const mug = thing(function (g: Geo, p: Paint, x: number, y: number, z: number, h: number = 0.092, r: number = 0.04, yaw: number = 0.6) {
  g.lathe(
    p,
    x,
    z,
    [
      [r * 0.84, y],
      [r * 0.95, y + 0.006],
      [r, y + h],
      [r * 0.92, y + h],
      [r * 0.88, y + h * 0.75],
      [0, y + h * 0.72],
    ],
    22,
  )
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    at = (d: number, v: number): Vec3 => [x + c * d, y + h * v, z + s * d]
  g.pipe(p, [at(r * 0.9, 0.82), at(r * 1.5, 0.78), at(r * 1.62, 0.5), at(r * 1.35, 0.25), at(r * 0.88, 0.2)], r * 0.13, 8)
})

/** A door on its hinges at the origin, reaching w along x, with a lever on a plate on both faces. */
export const leaf = thing(function (g: Geo, p: Paint, w: number, h: number, edge: Paint = p, sides: number[] = [-1, 1]) {
  g.box(p, 0, 0.012, -0.02, w, h, 0.02)
  g.box(edge, w, 0.012, -0.0205, w + 0.004, h, 0.0205)
  g.box(steel, w + 0.004, 0.93, -0.009, w + 0.0055, 1.14, 0.009)
  for (const v of [0.22, 1.02, h - 0.24]) g.tube(steel, [-0.006, v, 0.017], [-0.006, v + 0.09, 0.017], 0.008, 0.008, 12)
  for (const s of sides) {
    g.box(steel, w - 0.085, 0.88, Math.min(s * 0.02, s * 0.027), w - 0.045, 1.11, Math.max(s * 0.02, s * 0.027))
    g.tube(steel, [w - 0.065, 1.055, s * 0.027], [w - 0.065, 1.055, s * 0.07], 0.0105, 0.0105, 14)
    g.pipe(
      steel,
      [
        [w - 0.065, 1.055, s * 0.068],
        [w - 0.1, 1.059, s * 0.071],
        [w - 0.15, 1.057, s * 0.069],
        [w - 0.19, 1.049, s * 0.063],
      ],
      0.0095,
      12,
    )
    g.tube(black, [w - 0.065, 0.935, s * 0.027], [w - 0.065, 0.935, s * 0.0276], 0.009, 0.009, 12)
  }
})

export const plant = thing(function (g: Geo, x: number, y: number, z: number, size: number = 1, bloom: boolean = false) {
  const rand = rng(Math.floor(1537 + Math.abs(x + z) * 389)),
    lush = size > 1.5
  g.at(
    x,
    y,
    z,
    0,
    () => {
      g.lathe(
        enamel([0xe3d5b9, 0xb8694a, 0xe9e6dc][Math.floor(rand() * 3)]),
        0,
        0,
        [
          [0.05, 0],
          [0.053, 0.004],
          [0.07, 0.1],
          [0.077, 0.104],
          [0.079, 0.122],
          [0.075, 0.126],
          [0.067, 0.122],
          [0.065, 0.108],
        ],
        24,
        0.68,
      )
      g.tube(plain(0x3a2b20), [0, 0.105, 0], [0, 0.112, 0], 0.066, 0.066, 20)
      const n = lush ? 40 : 22
      for (let i = 0; i < n; i++) {
        const t = i / n,
          h = 0.15 + rand() * (bloom ? 0.08 : 0.13),
          r = 0.04 + 0.085 * (1 - t) + rand() * 0.03,
          a = i * 2.4,
          c = Math.cos(a),
          s = Math.sin(a)
        const color = plain([0x60843c, 0x3f6935, 0x4d7a3a, 0x739650][i % 4])
        g.tube(shade(color, 0.8), [c * 0.012, 0.108, s * 0.012], [c * r * 0.4, h * 0.94, s * r * 0.4], 0.0022, 0.0015, 5)
        blade(
          g,
          color,
          [c * r * 0.4, h * 0.94, s * r * 0.4],
          [c * r * 0.9, h + 0.05, s * r * 0.9],
          [c * (r + 0.05), h - 0.012 + 0.03 * t, s * (r + 0.05)],
          0.02 + 0.01 * rand(),
        )
      }
      if (bloom)
        for (let i = 0; i < 9; i++) {
          const a = i * 2.4 + 0.5,
            r = 0.02 + 0.026 * Math.sqrt(i),
            top: Vec3 = [Math.cos(a) * r * 1.25, 0.275 - 0.007 * i + 0.02 * rand(), Math.sin(a) * r * 1.25]
          g.tube(plain(0x5c7f3c), [Math.cos(a) * 0.012, 0.108, Math.sin(a) * 0.012], top, 0.0022, 0.0016, 5)
          blossom(g, plain([0xe88a2a, 0xdd573c, 0xf0b43c][i % 3]), top, 0.03 + 0.007 * rand())
        }
    },
    size,
  )
})

/** A picture as a fine grid of coloured points, blended between them. `at` gives the place for u from left to right and v
 *  from bottom to top, `color` red, green and blue from 0 to 1. It faces +z. */
export function image(g: Geo, mat: number, n: number, m: number, at: (u: number, v: number) => Vec3, color: (u: number, v: number) => Vec3) {
  const first = g.nv
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      const [r, green, b] = color(i / n, j / m)
      g.v({ ...paint(mat, 0xffffff), r: r * 255, g: green * 255, b: b * 255 }, ...at(i / n, j / m), 0, 0, 1)
    }
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++) {
      const a = first + j * (n + 1) + i
      g.tri(a, a + 1, a + n + 2)
      g.tri(a, a + n + 2, a + n + 1)
    }
}

/** Figures of seven strokes on a display facing +z; x and y are the lower left corner, h their height. */
export function digits(g: Geo, p: Paint, x: number, y: number, z: number, h: number, text: string) {
  const w = h * 0.52,
    t = h * 0.11,
    on: Record<string, string> = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' }
  const bar = (a: number, b: number, c: number, d: number) => g.box(p, a, b, z, c, d, z + 0.0008, F.PZ)
  for (const s of text) {
    if (s === ':') {
      for (const v of [0.27, 0.65]) bar(x, y + h * v, x + t, y + h * v + t)
      x += t + h * 0.18
      continue
    }
    const m = h / 2
    for (const c of on[s]) {
      if (c === 'a') bar(x + t, y + h - t, x + w - t, y + h)
      if (c === 'g') bar(x + t, y + m - t / 2, x + w - t, y + m + t / 2)
      if (c === 'd') bar(x + t, y, x + w - t, y + t)
      if (c === 'b') bar(x + w - t, y + m + t * 0.2, x + w, y + h - t * 0.5)
      if (c === 'c') bar(x + w - t, y + t * 0.5, x + w, y + m - t * 0.2)
      if (c === 'f') bar(x, y + m + t * 0.2, x + t, y + h - t * 0.5)
      if (c === 'e') bar(x, y + t * 0.5, x + t, y + m - t * 0.2)
    }
    x += w + h * 0.18
  }
}

/** The lip along the upper edge y of a front facing +z, which hangs down in a shallow curve between a and b. */
export function grip(g: Geo, p: Paint, a: number, b: number, y: number, z: number, d = 0.024) {
  const n = 15
  g.sheet(
    n,
    2,
    Array.from({ length: n * 2 }, (_, i): Vec3 => {
      const u = (i % n) / (n - 1)
      return [a + (b - a) * u, i < n ? y - d * Math.sin(u * Math.PI) ** 0.6 : y, z + (i < n ? 0.006 : 0)]
    }),
    () => thin(p),
  )
}

// Cabinet fronts and pulls face +z in local coordinates.
export function drawers(g: Geo, x: number, z: number, yaw: number, width: number, height: number, rows: number, face = ivory, knobs = false, depth = 0.52) {
  g.at(x, 0, z, yaw, () => {
    const w = width / 2,
      h = (height - 0.09) / rows
    g.box(wenge, -w + 0.045, 0, -depth + 0.04, w - 0.045, 0.12, -0.065)
    g.box(shade(face, 0.64), -w, 0.09, -depth, w, height, -0.021)
    for (let i = 0; i < rows; i++) {
      const y = 0.09 + i * h
      g.box(face, -w + 0.005, y + 0.004, -0.022, w - 0.005, y + h - 0.004, 0, F.ALL, 0.88)
      if (knobs) for (const u of [-w * 0.68, w * 0.68]) ball(g, black, u, y + h * 0.55, 0.017, 0.018)
      else {
        const v = y + h - 0.045
        for (const u of [-w * 0.46, w * 0.46]) g.tube(steel, [u, v, 0], [u, v, 0.031], 0.006)
        g.tube(steel, [-w * 0.53, v, 0.03], [w * 0.53, v, 0.03], 0.008)
      }
    }
  })
}

export const radiator = thing(function (g: Geo, x: number, z: number, yaw: number, width: number) {
  g.at(x, 0, z, yaw, () => {
    const w = width / 2
    g.box(chalk, -w, 0.13, -0.1, w, 0.77, 0)
    for (let a = -w + 0.02; a < w; a += 0.034) g.box(ivory, a - 0.011, 0.14, 0, a + 0.011, 0.76, 0.009, F.NOBOTTOM, 0.76)
    for (const a of [-w + 0.04, w - 0.04]) g.tube(steel, [a, 0, -0.05], [a, 0.14, -0.05], 0.012)
    g.tube(ivory, [w, 0.68, -0.06], [w + 0.08, 0.68, -0.06], 0.024)
  })
})

const quarry = {
  dark: [0xb5916d, 0x9f7d5d, 0xc29f79, 0x876b52, 0xaa8765, 0xcbaa86, 0x7b6353, 0x987960, 0xb99674],
  light: [0xf3e7d2, 0xe6dccb, 0xd9d3c6, 0xf0e2c4],
  warm: [0xd2a676, 0xdab488, 0xc89a6c, 0xd0a47c, 0xbd8a6c, 0xdcba8e, 0xc69874, 0xaa7864],
}
/** One stone, its face towards +z broken rather than cut: flat facets between points that stand out by different amounts. */
function chip(g: Geo, p: Paint, x0: number, y0: number, x1: number, y1: number, z: number, r: () => number) {
  const n = Math.max(1, Math.round((x1 - x0) / 0.045)),
    e = Math.min(0.004, (y1 - y0) * 0.16),
    at = Array.from({ length: n + 1 }, (_, i) => {
      const x = x0 + ((x1 - x0) * i) / n,
        side = i && i < n ? (r() - 0.5) * 0.02 : 0,
        d = i && i < n ? 0.009 * (r() - 0.35) : -0.003
      return [
        [x + side, y0 + e, z + d - 0.005 * r()],
        [x + side * 0.4, y1 - e, z + d - 0.005 * r()],
      ] as [Vec3, Vec3]
    })
  g.rnd = Math.floor(r() * 255)
  for (let i = 0; i < n; i++) {
    const [[a, d], [b, c]] = [at[i], at[i + 1]]
    g.poly(shade(p, 0.94 + 0.12 * r()), [a, b, c, d])
    // the edges fall back to the joint
    g.poly(p, [[d[0], d[1], d[2]], [c[0], c[1], c[2]], [c[0], y1, -0.002], [d[0], y1, -0.002]], 0.95)
    g.poly(p, [[a[0], y0, -0.002], [b[0], y0, -0.002], b, a], 0.6)
  }
  const [a, d] = at[0],
    [b, c] = at[n]
  g.poly(p, [[x0, y0, -0.002], a, d, [x0, y1, -0.002]], 0.75)
  g.poly(p, [b, [x1, y0, -0.002], [x1, y1, -0.002], c], 0.75)
}

/** A face of split stone. Openings are given like those of a wall: from the left, from the floor, to the right, to the top. */
export function stone(g: Geo, x: number, z: number, yaw: number, w: number, h: number, kind: keyof typeof quarry = 'dark', holes: Rect[] = [], seed = 139) {
  const r = rng(seed),
    n = Math.round(h / 0.062),
    tones = quarry[kind]
  g.at(x, 0, z, yaw, () => {
    if (!holes.length) g.box(plain(0x6b5a4f), 0.034, 0, -0.04, w - 0.034, h, 0)
    for (let j = 0; j < n; j++) {
      const low = (j * h) / n,
        high = ((j + 1) * h) / n,
        open = holes.filter(([, y, , t]) => y < (low + high) / 2 && t > (low + high) / 2)
      let a = 0
      while (a < w) {
        const inside = open.find(([l, , e]) => a >= l - 0.001 && a < e - 0.001)
        if (inside) {
          a = inside[2]
          continue
        }
        const b = Math.min(w, a + 0.1 + r() * 0.26, ...open.filter(([l]) => l > a).map(([l]) => l))
        // one stone in three is two thin ones
        const parts = r() < 0.34 ? 2 : 1
        if (b - a > 0.004)
          for (let k = 0; k < parts; k++)
            chip(
              g,
              shade(paint(MAT.PLASTER, tones[Math.floor(r() * tones.length)]), 0.76 + r() * 0.28),
              a + 0.0012,
              low + (k * (high - low)) / parts + 0.0012,
              b - 0.0012,
              low + ((k + 1) * (high - low)) / parts - 0.0012,
              0.007 + 0.023 * r() ** 1.4,
              r,
            )
        a = b
      }
    }
    g.rnd = 128
  })
}

export const bottle = thing(function (g: Geo, x: number, y: number, z: number, color: number, s: number = 1) {
  g.at(
    x,
    y,
    z,
    0,
    () => {
      g.lathe(
        enamel(color),
        0,
        0,
        [
          [0.029, 0],
          [0.033, 0.004],
          [0.034, 0.118],
          [0.03, 0.138],
          [0.017, 0.156],
          [0.0135, 0.168],
          [0.0135, 0.19],
          [0, 0.19],
        ],
        18,
        0.75,
      )
      g.tube(chalk, [0, 0.037, 0], [0, 0.099, 0], 0.0346, 0.0346, 18)
      g.tube(black, [0, 0.18, 0], [0, 0.202, 0], 0.0155, 0.0155, 14)
    },
    s,
  )
})

/** Boards or tiles. Contact shade beneath the furniture and along the skirting is baked into their vertices, so both
 *  viewers get the same soft edge without adding a light or a transparent overlay. `rim` is the distance to the outer walls. */
export function flooring(
  f: Flat,
  areas: { x0: number; x1: number; z0: number; z1: number; h: number; w: number; d: number; board: boolean; color: Paint }[],
  rim: (x: number, z: number) => number,
  seed = 241,
) {
  const r = rng(seed)
  const contact = (x: number, z: number) => {
    let d = rim(x, z)
    for (const [a, b, c, e] of f.obstacles) {
      const dx = Math.max(a - x, 0, x - c),
        dz = Math.max(b - z, 0, z - e)
      if (dx < d && dz < d) d = Math.min(d, Math.sqrt(dx * dx + dz * dz))
    }
    return 0.99 - 0.52 * Math.exp(-Math.max(0, d) * 12)
  }
  for (const { x0, x1, z0, z1, h, w, d, board, color } of areas) {
    // mortar shows between tiles, a dark gap between boards
    f.trim((x0 + x1) / 2, h, (z0 + z1) / 2, g => g.box(board ? plain(0x2a211b) : plain(0xa9a49b), x0, h - 0.004, z0, x1, h - 0.0018, z1, F.PY))
    const n = Math.round((z1 - z0) / d)
    for (let j = 0; j < n; j++) {
      const z = z0 + (j * (z1 - z0)) / n,
        end = z0 + ((j + 1) * (z1 - z0)) / n
      // Stagger the short ends of the boards.
      for (let x = x0 - (board ? ((j % 3) * w) / 3 : 0); x < x1 - 0.002; x += w) {
        const a = Math.max(x, x0),
          b = Math.min(x + w, x1),
          gap = board ? 0.0008 : 0.0016
        if (b - a < 0.004) continue
        f.trim((a + b) / 2, h, (z + end) / 2, g => {
          g.rnd = Math.floor(r() * 255)
          const finish = shade(color, board ? 0.8 + 0.26 * r() : 0.975 + 0.025 * r())
          const nx = Math.ceil((b - a) / 0.13),
            nz = Math.ceil((end - z) / 0.13),
            points: Vec3[] = []
          for (let v = 0; v <= nz; v++)
            for (let u = 0; u <= nx; u++) points.push([a + gap + (u * (b - a - 2 * gap)) / nx, h, end - gap - (v * (end - z - 2 * gap)) / nz])
          g.sheet(
            nx + 1,
            nz + 1,
            points,
            () => finish,
            (u, v) => {
              const [x, , z] = points[v * (nx + 1) + u]
              return contact(x, z)
            },
          )
        })
      }
    }
  }
}
