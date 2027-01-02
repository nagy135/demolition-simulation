import { LIFTED, MORTAR, Mason, WHITE, X, Y, Z, facing, joinery, keep, lay, tile, type Masonry, type P2, type Rect, type Wall } from '../build/mason'
import type { CastOptions, PanelOptions, Skin } from '../build/builder'
import { STUFF, stuffId, type StuffName } from '../build/stuff'
import { MAT, type Blast, type Vec3 } from '../contracts'
import { add, cross, dot, mad, mul, norm, rng, sub } from '../math'
import type { Surface } from '../mesh'
import { ATTIC as F2, LEVEL as F1, stair } from '../props/home/flat/kit'
import { BEAM, firstFloor } from '../props/home/flat'
import { secondFloor } from '../props/home/upstairs'
import { groundFloor } from '../props/home/ground'
import { ENTRANCE, FLUE, SPINE, THROUGH } from '../props/home/ground/plan'
import { CEILING, POSTS, STORE, THICK, WING, storeDoor, windows } from '../props/home/upstairs/plan'
import { GATE } from '../props/home/front'
import { ANNEX, CELLAR, CORE, CORNER, COURT, ENTRY, GARAGE, HALL, HOUSE, NICHE, PLOT, POTTERY, SHAFT, TERRACE, WALL, bed, ground as earth } from '../props/home/plan'
import { thuja } from '../props/nature'
import { drive, motor, stunt } from './car'
import { annexe } from './garage'
import { grow, type Part } from './growth'
import type { Demolition, Model } from './scene'

// A family house from the seventies on a slope: a cellar behind a brick plinth, two storeys of concrete cast on site,
// half a metre thick, and rooms under a brown tiled roof whose back is flatter than its front. The front stands above a
// terrace, the street lies 2.2 m lower. The hill holds the house on three sides, so it has to come down on its own
// footprint. Walls like these don't crumble: they are cut through at the foot, and what stands on them drops as one.

/** outer faces: right (and left), front and rear; the depth between them */
const { side: HX, front: Z1, rear: Z0 } = HOUSE, D = Z1 - Z0
/** tops of the floors: ground, first, attic; upper edge of the walls */
const G = 3.78, EAVES = 10.08
const SLAB = 0.22
const COURSE = 0.15, ROWS = 42, L = 0.3
/** thickness of the outer leaf and of the whole wall */
const LEAF = 0.12, T = WALL
/** z of its inner faces, front and rear */
const I1 = Z1 - T, I0 = Z0 + T
/** height of the facing bricks above the terrace; the render begins there */
const PLINTH = 1.3

/** the roof: its ridge, and the lower edge of the rafters above any z */
const ZR = -4.5, RIDGE = 13.38, FRONT = (RIDGE - EAVES) / -ZR, REAR = 0.32
const under = (z: number) => (z > ZR ? RIDGE - FRONT * (z - ZR) : RIDGE + REAR * (z - ZR))
const RAFTER = 0.18, APEX = RIDGE + RAFTER
const EDGE = 6.1 // half length of the roof
const OUT = 0.75, BACK1 = -9.85, BACK2 = -12.15 // eaves: front, rear left, rear right over the extension
const LEFT = 23 // columns of tiles left of the wing, 40 in all
const STEP = -EDGE + LEFT * 0.305 // the wing's roof begins here
/** the chimney above the ground floor: x0, z0, x1, z1 */
const STACK: Rect = SHAFT
const MID: P2 = [-0.92, -0.77] // light wall between the rooms on the street

const ORANGE: Vec3 = [0.91, 0.57, 0.36]
const BROWN: Vec3 = [0.4, 0.315, 0.275]
const DARK: Vec3 = [0.25, 0.21, 0.195]
const FRAME: Vec3 = [0.42, 0.24, 0.18]
const CLAY: Vec3 = [0.92, 0.79, 0.64]
const ATTIC: Vec3 = [0.44, 0.325, 0.285]
const TILE: Vec3 = [0.5, 0.415, 0.39]
const MOSS: Vec3 = [0.42, 0.36, 0.33]
const PINE: Vec3 = [0.92, 0.84, 0.74]
/** colours of the facing bricks */
const REDS: Vec3[] = [[0.98, 0.7, 0.62], [1, 0.72, 0.62], [0.94, 0.66, 0.58], [0.98, 0.74, 0.66], [0.9, 0.62, 0.55], [0.78, 0.6, 0.56], [0.7, 0.56, 0.54], [0.95, 0.62, 0.53]]
/** facing bricks where they are only seen from afar */
const CLINKER: Surface = { mat: MAT.CLINKER, tint: [1, 1, 1], rand: 0.5 }
/** z of the covered place at the entrance */
const NOOK: P2 = [-4.92, -7.05]
const plaster = (tint: Vec3): Surface => ({ mat: MAT.PLASTER, tint, rand: 0.5 })
const render = (tint: Vec3): Surface => ({ mat: MAT.RENDER, tint, rand: 0.5 })
/** what the rooms are painted with */
const painting = (tint: Vec3): Surface => ({ mat: MAT.WALL, tint, rand: 0.5 })
const painted = (tint: Vec3): Surface => ({ mat: MAT.METAL, tint, rand: 0.5 })

const WALLS: Record<'front' | 'back' | 'west' | 'east', Wall> = {
  front: { O: [-HX, G, Z1], A: X, W: Z },
  back: { O: [HX, G, Z0], A: [-1, 0, 0], W: [0, 0, -1] },
  west: { O: [-HX, G, Z0], A: Z, W: [-1, 0, 0] },
  east: { O: [HX, G, Z1], A: [0, 0, -1], W: X },
}
type Side = keyof typeof WALLS

const EXT_IN: P2 = [STORE.x0 - 0.012, HX - T - 0.3]
/** Openings: along the wall in metres, courses from .. to, sashes, bars across each. */
interface Opening { u: P2; v: P2; sashes: number; bars: number; door?: boolean; /** in the wall towards the wing */ wing?: boolean }
const OPEN: Record<Side, Opening[]> = {
  front: [HX - 2.42, HX + 2.42].flatMap(c => [[8, 16], [27, 35]].map((v): Opening => ({ u: [c - 1.1, c + 1.1], v: v as P2, sashes: 4, bars: 2 }))),
  east: [
    { u: [1.1, 2.6], v: [27, 36], sashes: 3, bars: 2 }, { u: [5.29, 6.895], v: [26, 35], sashes: 2, bars: 2 }, { u: [8.17, 8.62], v: [28, 34], sashes: 1, bars: 2 },
    // the side entrance stands open: its leaf comes with the rooms
    { u: [Z1 - ENTRANCE[1], Z1 - ENTRANCE[0]], v: [0, 14], sashes: 0, bars: 0, door: true }, { u: [6.77, 7.05], v: [8, 13], sashes: 1, bars: 0 },
  ],
  west: [{ u: [6.5, 7.4], v: [29, 35], sashes: 2, bars: 1 }, { u: [2.25, 3.15], v: [9, 13], sashes: 2, bars: 0 }],
  back: [
    { u: [6.65, 8.44], v: [27, 35], sashes: 3, bars: 2 }, { u: [9.22, 9.68], v: [26, 36], sashes: 1, bars: 2 }, { u: [6.3, 7.55], v: [6, 15], sashes: 2, bars: 2 }, { u: [4.4, 5.2], v: [6, 15], sashes: 2, bars: 2 },
    { u: [9.35, 9.57], v: [8, 14], sashes: 0, bars: 0 }, // glass bricks, see bath.ts
    { u: [2.55, 4.25], v: [20, 34], sashes: 0, bars: 0, wing: true },
    { u: [HX - EXT_IN[1], HX - EXT_IN[0]], v: [(F2 - G) / COURSE, 43], sashes: 0, bars: 0, wing: true }, // the floor under the roof runs on into the wing
  ],
}

/** Colours of the rooms: storey, front or back, left or right of the middle wall. */
const PAPER: Vec3[][][] = [
  [[[0.97, 0.955, 0.925], [0.97, 0.955, 0.925]], [[0.97, 0.955, 0.925], [0.97, 0.955, 0.925]]],
  [[[0.76, 0.88, 0.84], [0.99, 0.975, 0.945]], [[0.98, 0.94, 0.89], [0.99, 0.975, 0.945]]],
]
const BLUE: Vec3 = [0.72, 0.8, 0.87] // the walls on the street, ground floor
const PARTING = [CORE.z1, CORE.z1 - 0.075] // where the rooms on the street end, left and right: inside the walls across
/** where they and the wall in the middle meet the outer walls, along each */
const SEAM: Record<Side, number> = { front: HX + (MID[0] + MID[1]) / 2, back: HX - (MID[0] + MID[1]) / 2, west: PARTING[0] - Z0, east: Z1 - PARTING[1] }
function paper(c: Vec3): Surface {
  if (c[1] < G - 0.05) return plaster([0.86, 0.85, 0.82])
  if (c[1] > F2 - 0.1) return painting([0.97, 0.955, 0.92])
  if (c[1] < F1 - 0.1 && c[2] > -0.4) return painting(BLUE)
  const right = c[0] > (MID[0] + MID[1]) / 2 ? 1 : 0
  return painting(PAPER[c[1] > F1 - 0.1 ? 1 : 0][c[2] > PARTING[right] ? 0 : 1][right])
}

interface Cast {
  /** along the wall and upwards, in metres */
  size: P2
  /** thickness, inwards from the outer face */
  t: number
  holes?: Rect[]
  trim?: Rect[]
  /** heights between which charges sit: concrete breaks small there */
  load?: P2[]
  grain?: number
  out: (c: Vec3) => Surface
  /** where the paint outside changes */
  marks?: { u: number[]; v: number[] }
  inside: (c: Vec3) => Surface
  /** where the paint inside changes */
  seams?: { u: number[]; v: number[] }
  reveal: (u: number, v: number) => Surface
}

/** A house whose cast walls are remembered for the drillers. */
export class Site extends Mason {
  walls: number[] = []
  /** the floors, and the concrete below the front wall */
  slabs: number[] = []
  plinth: number[] = []
  /** the foot of the garage's corner and the skirting on it: they stay unless they are charged */
  corner: number[] = []
  private pour = this.form()
  /** what the walls are made of */
  walling: StuffName = 'hollow'
  wall(w: Wall, o: Cast) {
    const at = (u: number, v: number, d: number) => mad(mad(mad(w.O, w.A, u), Y, v), w.W, -d)
    const paint = [{ side: 0 as const, u: o.seams?.u ?? [], v: o.seams?.v ?? [], skin: (u: number, v: number) => o.inside(at(u, v, o.t)) }, { side: 1 as const, u: o.marks?.u ?? [], v: o.marks?.v ?? [], skin: (u: number, v: number) => o.out(at(u, v, 0)) }]
    const ids = this.cast({
      at: at(0, 0, o.t / 2), u: w.A, v: Y, size: [o.size[0], o.size[1], o.t], stuff: this.walling, rebar: this.walling === 'cast', detail: 0.2, group: this.pour,
      holes: o.holes, trim: o.trim, paint, edge: o.reveal, front: { mat: MAT.CONCRETE }, back: { mat: MAT.CONCRETE },
      // it breaks in patches, here in rubble and there in slabs
      grain: (u, v) => { if (this.walling === 'cast') return o.load?.some(l => v > l[0] && v < l[1]) ? 0.3 : o.grain ?? 0.66; const n = 0.5 + 0.5 * Math.sin(u * 2.3 + 1.7 * Math.sin(v * 1.9)) * Math.sin(v * 2.9 + 1.3 * Math.sin(u * 1.4)); return o.load?.some(l => v > l[0] && v < l[1]) ? 0.26 + 0.3 * n : o.grain ?? 0.42 + 0.4 * n },
    })
    this.walls.push(...ids)
    return ids
  }
}

/** A wall or floor: a corner of its middle plane, its two directions, length, width, thickness, openings, and the slopes it ends at. */
export type Solid = Pick<CastOptions, 'at' | 'u' | 'v' | 'size' | 'holes' | 'trim'>

/** The house nobody has touched: walls and slabs in as few faces as their openings and colours allow. */
class Untouched extends Site {
  override breaks = false
  /** every wall and floor once more as a plain body, from which a cut can be worked out */
  plates: Solid[] = []
  override cast(o: CastOptions) { return this.plain(o) }
  override panel(o: PanelOptions) { return this.plain(o) }
  private plain(o: Omit<PanelOptions, 'grain' | 'edge'> & Pick<CastOptions, 'edge' | 'paint' | 'trim'>) {
    this.plates.push(o)
    const [U, V, H] = o.size, n = cross(o.u, o.v), holes = o.holes ?? [], stuff = stuffId(o.stuff), own: Surface = { mat: STUFF[stuff].mat, tint: STUFF[stuff].tint, rand: 0.5 }
    const map = (p: P2, w: number) => mad(mad(mad(o.at, o.u, p[0]), o.v, p[1]), n, w), S = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]
    const id = this.convex(S.map(s => map([((s[0] + 1) / 2) * U, ((s[1] + 1) / 2) * V], (s[2] * H) / 2)), [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]], stuff, 0), com = this.pieces[id].com
    const lines = (L: number, at: number[]) => [0, ...at.filter(x => x > 1e-3 && x < L - 1e-3), L].sort((a, b) => a - b).filter((x, i, l) => !i || x - l[i - 1] > 1e-3)
    const us = lines(U, [...holes.flatMap(h => [h[0], h[2]]), ...(o.paint ?? []).flatMap(p => p.u)]), vs = lines(V, [...holes.flatMap(h => [h[1], h[3]]), ...(o.paint ?? []).flatMap(p => p.v)])
    const none = (u: number, v: number) => u < 0 || v < 0 || u > U || v > V || holes.some(h => u > h[0] && u < h[2] && v > h[1] && v < h[3])
    const like = (k?: Skin, b = own): Surface => ({ ...b, mat: k?.mat ?? b.mat, tint: k?.tint ?? b.tint }), front = like(o.front), back = like(o.back, front)
    for (let j = 0; j + 1 < vs.length; j++) for (let i = 0; i + 1 < us.length; i++) {
      const u = (us[i] + us[i + 1]) / 2, v = (vs[j] + vs[j + 1]) / 2
      if (none(u, v)) continue
      let q: P2[] = [[us[i], vs[j]], [us[i + 1], vs[j]], [us[i + 1], vs[j + 1]], [us[i], vs[j + 1]]]
      for (const t of o.trim ?? []) q = keep(q, t[0], t[1], t[2], t[3])
      if (q.length < 3) continue
      const face = (side: 0 | 1) => { const p = o.paint?.find(x => x.side === side); return like(p?.skin(u, v), side ? front : back) }, at = (p: P2, w: number) => sub(map(p, w), com)
      this.mesh.polygon(q.map(p => at(p, H / 2)), face(1), id); this.mesh.polygon([...q].reverse().map(p => at(p, -H / 2)), face(0), id)
      q.forEach((a, k) => {
        const b = q[(k + 1) % q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m: P2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d: P2 = [(b[1] - a[1]) / l, (a[0] - b[0]) / l], slant = Math.abs(d[0]) > 1e-3 && Math.abs(d[1]) > 1e-3
        // cut open, a wall shows the back of its far end; where that lies against something else, a second one just before it is seen instead
        if (l > 1e-4 && d[0] * o.u[0] < -0.99 && none(m[0] + d[0] * 0.004, m[1])) { const s = (p: P2): P2 => [p[0] - d[0] * 0.004, p[1]]; this.mesh.polygon([at(s(a), -H / 2), at(s(b), -H / 2), at(s(b), H / 2), at(s(a), H / 2)], like(typeof o.edge === 'function' ? o.edge(m[0], m[1]) : o.edge, front), id) }
        if (l > 1e-4 && (slant || none(m[0] + d[0] * 0.004, m[1] + d[1] * 0.004))) this.mesh.polygon([at(a, -H / 2), at(b, -H / 2), at(b, H / 2), at(a, H / 2)], like(typeof o.edge === 'function' ? o.edge(m[0], m[1]) : o.edge, front), id)
      })
    }
    return [id]
  }
}

/** bands along the foot of each storey that are drilled and loaded */
const LOAD: P2[] = [[0.12, 2], [F1 - G + 0.12, F1 - G + 1.5]]
function shell(b: Site) {
  for (const name of ['front', 'back', 'west', 'east'] as const) {
    const wall = WALLS[name]
    const side = name === 'west' || name === 'east'
    const len = side ? D : HX * 2, from = side ? T : 0
    b.wall({ ...wall, O: mad(wall.O, wall.A, from) }, {
      // in front the rafters come down lower on a wall this thick
      size: [len - 2 * from, (name === 'front' ? ROWS - 1 : ROWS) * COURSE], t: T, load: LOAD, inside: paper,
      out: c => (name === 'east' && c[1] < ENTRY + 2.36 && c[2] < NOOK[0] && c[2] > NOOK[1] ? CLINKER : render(name === 'west' && c[2] > -3.2 && c[1] < 4.42 ? CLAY : ORANGE)),
      marks: name === 'east' ? { u: NOOK.map(z => Z1 - z - from), v: [ENTRY + 2.36 - G] } : name === 'west' ? { u: [-3.2 - Z0 - from], v: [4.42 - G] } : undefined,
      holes: [...OPEN[name].filter(o => !o.wing).map(({ u: [a, e], v: [r0, r1] }): Rect => [a - from, r0 * COURSE, e - from, r1 * COURSE]), ...(name === 'back' ? [[-1, EXT.y - G, HX - EXT.x0, 99] as Rect] : [])],
      seams: { u: [SEAM[name] - from], v: [F1 - 0.1 - G, F2 - 0.1 - G] },
      // the side entrance is bricked up to its frame
      reveal: (u, v) => (name === 'east' && v < 14 * COURSE + 0.01 && u > Z1 - ENTRANCE[1] - from - 0.01 && u < Z1 + 0.01 - ENTRANCE[0] - from ? CLINKER : render(!side && (u < 0.01 || u > len - 0.01) ? ORANGE : BROWN)),
    })
    for (const o of OPEN[name]) if (name !== 'back' || o.sashes) opening(b, wall, o.u[0], o.v[0] * COURSE, o.u[1], o.v[1] * COURSE, o, o.door ? 0 : undefined, o.door ? -0.15 : 0.05, o.door ? 0 : T)
  }
  // Between house and wing it is thinner: what stands on both sides leaves no more room.
  const low = EXT.y - G
  b.wall({ ...WALLS.back, O: [HX, EXT.y, EXT.z1] }, {
    size: [HX - EXT.x0, ROWS * COURSE - low], t: I0 - EXT.z1, load: LOAD.map(([a, e]): P2 => [a - low, e - low]), inside: paper, out: () => render(ORANGE),
    holes: OPEN.back.filter(o => o.wing).map(({ u: [a, e], v: [r0, r1] }): Rect => [a, r0 * COURSE - low, e, r1 * COURSE - low]),
    seams: { u: [], v: [F1 - 0.1 - EXT.y, F2 - 0.1 - EXT.y] }, reveal: u => render(u < 0.01 ? ORANGE : BROWN),
  })
}

/** Frame, sashes with bars, sill, and the brown band around it. `set` moves the window outwards, `deep` is the wall whose inner
 *  reveal it lines: plaster, and a board below. */
function opening(b: Mason, wall: Wall, u0: number, v0: number, u1: number, v1: number, o: Pick<Opening, 'sashes' | 'bars' | 'door'>, band = 0.2, set = 0, deep = 0) {
  const f = 0.06, back = -0.29 + set, out = -0.2 + set
  const g = b.next()
  const wood = painted(FRAME), brown = render(BROWN)
  const part = (a: number, c: number, e: number, d: number, s = wood, w0 = back, w1 = out, stuff: StuffName = 'wood', group = g) =>
    b.prism([[a, c], [e, c], [e, d], [a, d]], wall.O, wall.A, Y, wall.W, w0, w1, stuff, group, () => s)
  const split = (a: number, e: number, max: number) => { const n = Math.ceil((e - a) / max - 0.01); return Array.from({ length: n }, (_, i): P2 => [a + ((e - a) * i) / n, a + ((e - a) * (i + 1)) / n]) }
  if (band) {
    const h = b.next(), low = o.door ? 0 : band
    for (const [a, e] of split(u0 - band, u1 + band, 0.7)) {
      part(a, v1, e, v1 + band, brown, 0, 0.032, 'partition', h)
      if (low) part(a, v0 - band, e, v0, brown, 0, 0.032, 'partition', h)
    }
    for (const [c, d] of split(v0, v1, 0.7)) {
      part(u0 - band, c, u0, d, brown, 0, 0.032, 'partition', h)
      part(u1, c, u1 + band, d, brown, 0, 0.032, 'partition', h)
    }
  }
  if (!o.door) for (const [a, e] of split(u0, u1, 1.2)) part(a, v0, e, v0 + 0.022, painted(mul(BROWN, 0.85)), out + 0.004, 0.075, 'sheet', b.next())
  const line = (id: number, a: number, c: number, e: number, d: number, s = painting(PAPER[0][0][0])) => {
    if (deep) b.mesh.box(sub(mad(mad(mad(wall.O, wall.A, (a + e) / 2), Y, (c + d) / 2), wall.W, (back - deep) / 2), b.pieces[id].com), [(e - a) / 2, (d - c) / 2, (back + deep) / 2], s, id, [wall.A, Y, wall.W])
  }
  for (const [a, e] of split(u0, u1, 1.2)) {
    line(part(a, v1 - f, e, v1), a, v1 - 0.008, e, v1)
    if (!o.door) line(part(a, v0, e, v0 + f), a, v0, e, v0 + 0.008, wood)
  }
  const base = o.door ? v0 : v0 + f
  for (const [c, d] of split(base, v1 - f, 1.25)) { line(part(u0, c, u0 + f, d), u0, c - f, u0 + 0.008, d + f); line(part(u1 - f, c, u1, d), u1 - 0.008, c - f, u1, d + f) }
  if (o.door && o.sashes) {
    // two leaves, panes above and panels below
    const w = (u1 - u0 - 2 * f) / o.sashes, low = 0.62, h = v1 - f - base - low
    for (let i = 0; i < o.sashes; i++) {
      const u = u0 + f + (i + 0.5) * w, at = (v: number, d: number) => mad(mad(mad(wall.O, wall.A, u), Y, base + v), wall.W, d)
      const id = part(u - w / 2, base, u + w / 2, base + low, painted(mul(FRAME, 0.62)), -0.27, -0.225)
      b.mesh.box(sub(at(low / 2, -0.222), b.pieces[id].com), [w / 2 - 0.1, low / 2 - 0.1, 0.01], painted(mul(FRAME, 0.72)), id, [wall.A, Y, wall.W])
      const c = at(low + h / 2, -0.245), pane = b.window(c, [w / 2, h / 2, 0.026], mul(FRAME, 0.62), [wall.A, Y, wall.W]), p = sub(c, b.pieces[pane].com)
      for (let k = 1; k <= o.bars; k++) b.mesh.box(mad(p, Y, h * (k / (o.bars + 1) - 0.5)), [w / 2 - 0.03, 0.012, 0.017], wood, pane, [wall.A, Y, wall.W])
    }
    return
  }
  if (o.door) return
  const w = (u1 - u0 - 2 * f) / o.sashes, h = v1 - f - base
  for (let i = 0; i < o.sashes; i++) {
    const c = mad(mad(mad(wall.O, wall.A, u0 + f + (i + 0.5) * w), Y, base + h / 2), wall.W, out - 0.04)
    const id = b.window(c, [w / 2, h / 2, 0.026], FRAME, [wall.A, Y, wall.W])
    const p = sub(c, b.pieces[id].com)
    for (let k = 1; k <= o.bars; k++) b.mesh.box(mad(p, Y, h * (k / (o.bars + 1) - 0.5)), [w / 2 - 0.03, 0.012, 0.017], wood, id, [wall.A, Y, wall.W])
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Cellar, floors, walls inside

function cellar(b: Site) {
  const cast = { mat: MAT.CONCRETE, tint: [0.92, 0.9, 0.86] as Vec3 }, white = { mat: MAT.PLASTER, tint: [0.86, 0.85, 0.82] as Vec3 }
  const stay = () => true
  // what the hill leans against stays where it is
  b.panel({ at: [-HX, CELLAR - 0.1, Z1], u: X, v: [0, 0, -1], size: [HX * 2, D, 0.2], stuff: 'concrete', grain: 1, detail: 0.3, fixed: stay, front: cast, back: {} })
  b.panel({ at: [-HX, CELLAR, Z1 - T / 2], u: X, v: Y, size: [HX * 2, TERRACE - CELLAR, T], stuff: 'concrete', grain: 0.95, detail: 0.3, fixed: stay, front: cast, back: white })
  b.panel({ at: [HX, CELLAR, Z0 + T / 2], u: [-1, 0, 0], v: Y, size: [HX * 2, G - CELLAR, T], stuff: 'concrete', grain: 0.95, detail: 0.3, fixed: stay, front: cast, back: white })
  for (const s of [-1, 1]) b.panel({ at: [s * (HX - T / 2), CELLAR, s > 0 ? I1 : I0], u: [0, 0, -s], v: Y, size: [D - 2 * T, TERRACE - CELLAR, T], stuff: 'concrete', grain: 0.95, detail: 0.3, fixed: stay, front: cast, back: white })
  // the plinth: concrete behind facing bricks wherever it shows
  const H = PLINTH, over = G - TERRACE - H, w = T - LEAF, seen = 2.7, short = 0.65
  const ROW = H / 17, panes = [HX - 2.42, HX + 2.42].flatMap(c => [c - 0.54, c + 0.54]).map((c): Rect => [c - 0.415, 10 * ROW, c + 0.415, 17 * ROW])
  b.plinth = b.panel({ at: [LEAF - HX, TERRACE, Z1 - LEAF - w / 2], u: X, v: Y, size: [2 * (HX - LEAF), H, w], stuff: 'concrete', grain: 0.5, rebar: true, detail: 0.2, holes: panes.map((h): Rect => [h[0] - LEAF, h[1], h[2] - LEAF, h[3]]), front: cast, back: white, edge: CLINKER })
  // above it the render reaches down below the floor
  b.plinth.push(...b.panel({ at: [-HX, TERRACE + H, Z1 - T / 2], u: X, v: Y, size: [2 * HX, over, T], stuff: 'concrete', grain: 0.5, rebar: true, detail: 0.2, front: render(ORANGE), back: white, edge: render(ORANGE) }))
  for (const s of [-1, 1]) {
    b.panel({ at: [s * (HX - LEAF - w / 2), TERRACE, s > 0 ? I1 : Z1 - short], u: [0, 0, -s], v: Y, size: [(s > 0 ? seen : short) - T, H, w], stuff: 'concrete', grain: 0.5, rebar: true, detail: 0.2, front: cast, back: white })
    b.panel({ at: [s * (HX - T / 2), TERRACE + H, s > 0 ? I1 : Z1 - short], u: [0, 0, -s], v: Y, size: [(s > 0 ? seen : short) - T, over, T], stuff: 'concrete', grain: 0.5, rebar: true, detail: 0.2, front: s > 0 ? render(ORANGE) : render(CLAY), back: white })
    b.panel({ at: [s * (HX - T / 2), TERRACE, s > 0 ? Z1 - seen : I0], u: [0, 0, -s], v: Y, size: [D - T - (s > 0 ? seen : short), H + over, T], stuff: 'concrete', grain: 0.6, rebar: true, detail: 0.2, front: s > 0 ? render(ORANGE) : render(CLAY), back: white })
  }
  const brick = facing(b, REDS, MAT.CONCRETE)
  const bricks = { w: [-LEAF, 0] as P2, size: [0.25, ROW] as P2, rows: 17, draw: brick, shift: (r: number) => (r % 2) * 0.125 }
  lay(b, { ...WALLS.front, O: [-HX, TERRACE, Z1], ...bricks, holes: panes, reach: r => (r % 2 ? [LEAF, 2 * HX - LEAF] : [0, 2 * HX]) })
  lay(b, { ...WALLS.east, O: [HX, TERRACE, Z1], ...bricks, holes: [], reach: r => (r % 2 ? [0, seen] : [LEAF, seen]) })
  lay(b, { ...WALLS.west, O: [-HX, TERRACE, Z0], ...bricks, holes: [], reach: r => (r % 2 ? [D - short, D] : [D - short, D - LEAF]) })
  // these lie deeper, a brick and a half behind the face
  for (const h of panes) opening(b, { ...WALLS.front, O: [-HX, TERRACE, Z1 - 0.13] }, h[0], h[1], h[2], h[3], { sashes: 2, bars: 0 }, 0)
}

function floors(b: Site) {
  const x = HX - T
  for (const [y, tint] of [[G, [0.6, 0.56, 0.52]], [F1, [0.93, 0.76, 0.56]], [F2, [0.95, 0.85, 0.7]]] as [number, Vec3][])
    b.slabs.push(...b.cast({ at: [-x, y - SLAB / 2, I1], u: X, v: [0, 0, -1], size: [2 * x, D - 2 * T, SLAB], holes: [gap(y), ...(y === F2 ? [[stair.top + x, I1 - stair.front, stair.foot + x, I1 - stair.back] as Rect] : [])], stuff: 'cast', grain: () => 0.72, rebar: true, detail: 0.2, front: { mat: MAT.WOOD, tint }, back: { mat: MAT.WALL, tint: [0.95, 0.94, 0.91] }, edge: { mat: MAT.CONCRETE, tint: [0.9, 0.88, 0.84] } }))

  core(b, CELLAR, G - SLAB, x, [[CELLAR_DOOR[0] + x, 0, CELLAR_DOOR[1] + x, CELLAR_DOOR[2]], [STACK[0] + x, -1, STACK[2] + x, 9]])
  const [a, e, high] = THROUGH.study, [from, to, tall] = SPINE.door, z0 = I0
  core(b, G, F1 - SLAB, STACK[0], [[a + x, 0, e + x, high]])
  // the one between kitchen and television, which stands against its back
  b.wall({ O: [SPINE.x0, G, z0], A: Z, W: [-1, 0, 0] }, {
    size: [SPINE.z1 - z0, F1 - SLAB - G], t: SPINE.x1 - SPINE.x0, load: [[0.12, 1.9]], holes: [[from - z0, 0, to - z0, tall]],
    out: () => painting(PAPER[0][0][0]), inside: () => painting(PAPER[0][0][1]), reveal: () => plaster(WHITE),
  })
  const pale = () => painting(PAPER[1][0][1])
  b.wall({ O: [BEAM.x, F1 + BEAM.low, BEAM.z1], A: X, W: Z }, { size: [x - BEAM.x, F2 - SLAB - F1 - BEAM.low], t: BEAM.z1 - BEAM.z0, load: [[0, 1]], out: pale, inside: pale, reveal: pale })
}
/** Where the chimney passes the floor whose top is at y, in the slab's own measures. */
const gap = (y: number): Rect => { const [x0, z0, x1, z1] = y === G ? [STACK[0], CORE.z0, STACK[2], CORE.z1] : STACK; return [x0 + HX - T, I1 - z1, x1 + HX - T, I1 - z0] }
/** x from, x to, height */
const CELLAR_DOOR = [-2.55, -1.65, 1.95] as const
/** The wall in the middle, from the left side to `end`: the floors span from it to the front and to the back. Openings along x from the left. */
function core(b: Site, y: number, top: number, end: number, holes: Rect[]) {
  b.wall({ O: [T - HX, y, CORE.z1], A: X, W: Z }, {
    size: [end + HX - T, top - y], t: CORE.z1 - CORE.z0, load: [[0.12, 1.9]], holes, out: c => paper(mad(c, Z, 0.2)), inside: c => paper(mad(c, Z, -0.2)), reveal: () => plaster(WHITE),
  })
}

/** Two storeys of concrete behind the house, from z1 to z; the slab under them stays. */
const EXT = { x0: ANNEX, x1: HX, z: -11.3, z1: Z0 + 0.15, y: COURT - COURSE, t: 0.25 }
const BRICKS = 3.35 // height of the bricks on its rear wall
function extension(b: Site) {
  const { x0, x1, z, z1, y, t } = EXT, right = T - 0.1 // flush with the house outside, and as far from the left one as ever inside
  b.panel({ at: [x0, F1 - 0.06, z1 - 0.002], u: X, v: [0, 0, -1], size: [x1 - x0, z1 - z - 0.002, 0.12], stuff: 'concrete', grain: 0.9, detail: 0.3, fixed: () => true, front: { mat: MAT.PAVING, tint: [0.9, 0.85, 0.78] }, back: {} })
  const look = { t, load: [[0.12, 0.9]] as P2[], inside: () => painting([0.97, 0.96, 0.92]), out: () => render(ORANGE), reveal: (u: number) => render(u > x1 - 3.32 && u < x1 - 1.78 ? BROWN : ORANGE) }
  const door: Rect = [x1 - 3.2, COURSE, x1 - 1.9, 16 * COURSE], w = z1 - z, high = 23 * COURSE, back: Wall = { O: [x1, y, z], A: [-1, 0, 0], W: [0, 0, -1] }
  b.wall(back, { ...look, size: [x1 - x0, 30 * COURSE], holes: [door, [-1, high, T, 9]], out: c => (c[1] < y + BRICKS && c[0] > x0 + 0.32 ? CLINKER : render(ORANGE)), marks: { u: [x1 - x0 - 0.32], v: [BRICKS] } }) // the attic wall stands in the corner above
  // The open glazed leaf and fixed sidelight are built with the vestibule.
  b.wall({ O: [x1, y, z1], A: [0, 0, -1], W: X }, { ...look, t: right, size: [w - t, high] })
  // up to the rafters, and above the wall of the house on to that of the attic
  b.wall({ O: [x0, y, z + t], A: Z, W: [-1, 0, 0] }, { ...look, size: [I0 - z - t, under(I0) - y], holes: [[w - t, -1, 9, EAVES - y]], trim: [[0, under(z + t) - y, -REAR, 1]] })
  b.slabs.push(...b.panel({ at: [x0 + t, F2 - SLAB / 2, z1], u: X, v: [0, 0, -1], size: [x1 - x0 - t - right, w - t, SLAB], stuff: 'cast', grain: 0.7, rebar: true, detail: 0.2, front: { mat: MAT.WOOD, tint: PINE }, back: { mat: MAT.WALL, tint: WHITE } }))
}

// ---------------------------------------------------------------------------------------------------------------
// Under the roof

/** Beams along the house; their lower edges rest on courses of the attic walls. z from, to, lower edge, ends. */
const attic = (rows: number) => F2 + rows * COURSE
const PURLINS: [number, number, number, number, number][] = [
  [-4.6, -4.4, attic(22), -EDGE + 0.05, STACK[0]], [-4.6, -4.4, attic(22), STACK[2], EDGE - 0.05],
  [-2.2, -2.06, F2 + 1.74, -EDGE + 0.05, EDGE - 0.05], [-7, -6.86, attic(17), -EDGE + 0.05, EDGE - 0.05],
]
const PLATES: [number, number, number, number, number][] = [
  [I1 + 0.01, I1 + 0.31, EAVES - COURSE, -EDGE + 0.05, EDGE - 0.05], [I0 + 0.03, I0 + 0.32, attic(14), -EDGE + 0.05, WING], [-11.28, -11.07, EXT.y + 30 * COURSE, WING + 0.02, EDGE - 0.05],
]

function attics(b: Site) {
  const t = 0.3, x = HX - T, y = F2
  const look = { t, inside: () => painting([0.97, 0.955, 0.92]), out: () => render(ATTIC), reveal: () => render(ATTIC) }
  // the beams lie in slots
  const slots = (z: (u: number) => number) => PURLINS.slice(1).map((p): Rect => { const a = z(p[0]), e = z(p[1]); return [Math.min(a, e), p[2] - y, Math.max(a, e), 9] })
  const placed = ([a, low, e, top]: Rect, at: (v: number) => number): Rect => [Math.min(at(a), at(e)), low, Math.max(at(a), at(e)), top]
  const high = 24 * COURSE
  // gable walls, set back behind the little roofs; the eastern one crosses the rear wall of the house
  const gable = (wall: Wall, len: number, z: (u: number) => number, windows: Rect[]) => {
    const s = z(1) - z(0) // which way the front lies
    b.wall(wall, { ...look, size: [len, high], holes: [...windows, ...slots(z), [Math.min(z(EXT.z1), z(I0)), -1, Math.max(z(EXT.z1), z(I0)), EAVES - F2]], trim: [[z(I1), under(I1) - y, s * FRONT, 1], [z(-6), under(-6) - y, -s * REAR, 1]] })
    for (const o of windows) opening(b, wall, o[0], o[1], o[2], o[3], { sashes: 2, bars: 1 }, 0)
  }
  const zw = (z: number) => z - I0 - t, ze = (z: number) => I1 - z
  gable({ O: [-x, y, I0 + t], A: Z, W: [-1, 0, 0] }, D - 2 * T - t, zw, [placed(windows.bedroom, zw), placed(windows.blind, zw)])
  gable({ O: [x, y, I1], A: [0, 0, -1], W: X }, ze(EXT.z + EXT.t), ze, [placed(windows.kitchen, ze), placed(windows.desk, ze), placed(windows.store, ze)])
  const inner = x - t, back: Wall = { O: [inner, y, I0], A: [-1, 0, 0], W: [0, 0, -1] }, xb = (v: number) => inner - v
  const garden = [windows.guest, windows.landing, windows.craft].map(o => placed(o, xb))
  // it closes the gable's corner on the left, on the right it runs through to the wall of the wing
  b.wall(back, { ...look, size: [inner + x, 14 * COURSE], holes: [...garden, placed(storeDoor, xb)] })
  garden.forEach((o, i) => opening(b, back, o[0], o[1], o[2], o[3], { sashes: [3, 1, 2][i], bars: 1 }, 0))

  // the last piece of the wall in the middle stands on the beam below, between kitchen and craft room
  const from = STACK[2]
  b.wall({ O: [from, y, THICK.z1], A: X, W: Z }, { ...look, t: THICK.z1 - THICK.z0, size: [inner - from, CEILING], out: look.inside, reveal: look.inside, holes: [[THICK.door[0] - from, 0, THICK.door[1] - from, THICK.door[2]]] })

  // beams, posts, rafters
  const beam = (z0: number, z1: number, y0: number, a: number, e: number) => {
    const n = Math.ceil((e - a) / 1.9), g = b.next(), tint = mul(PINE, b.span(0.85, 1.02)), rand = b.r()
    const mid = z0 < ZR && z1 > ZR
    const top: P2[] = mid ? [[z1, under(z1)], [ZR, RIDGE], [z0, under(z0)]] : [[z1, under(z1)], [z0, under(z0)]]
    for (let i = 0; i < n; i++) b.prism([[z0, y0], [z1, y0], ...top], [a + ((e - a) * i) / n, 0, 0], Z, Y, X, 0, (e - a) / n, 'timber', g, () => ({ mat: MAT.WOOD, tint, rand }))
  }
  for (const p of [...PURLINS, ...PLATES]) beam(...p)
  for (const [px, purlin] of POSTS) { const [z0, z1, top] = PURLINS[purlin === 'front' ? 2 : 3]; b.long(px - 0.06, px + 0.06, y, top, z0, z1, 'wood', painting([0.97, 0.955, 0.92]), 0.9) }
  for (let i = 0; i < 16; i++) {
    const c = -6 + i * 0.8
    const run = (from: number, to: number) => {
      const n = Math.ceil(Math.abs(to - from) / b.span(1.5, 2)), g = b.next(), tint = mul(PINE, b.span(0.82, 1.05)), rand = b.r()
      for (let k = 0; k < n; k++) {
        const za = from + ((to - from) * k) / n, zb = from + ((to - from) * (k + 1)) / n
        b.prism([[za, under(za)], [zb, under(zb)], [zb, under(zb) + RAFTER], [za, under(za) + RAFTER]], [c - 0.04, 0, 0], Z, Y, X, 0, 0.08, 'timber', g, () => ({ mat: MAT.WOOD, tint, rand }))
      }
    }
    const cut = c > STACK[0] - 0.04 && c < STACK[2] + 0.04
    run(cut ? STACK[3] : ZR, OUT)
    run(cut ? STACK[1] : ZR, c > STEP ? BACK2 : BACK1)
  }
}

const COVER = 0.305, GAUGE = 0.345
interface Slope { O: Vec3; Q: Vec3; P: Vec3; along: Vec3 }
const down = (m: number, s: number): Slope => { const l = Math.hypot(1, m); return { O: [0, APEX, ZR], Q: [0, -m / l, s / l], P: [0, 1 / l, (s * m) / l], along: X } }

function covering(b: Mason) {
  /** battens and tiles between u0 and u1 along the ridge, `rows` courses down from q0 */
  const cover = (S: Slope, u0: number, cols: number, q0: number, rows: number, free: (u: number, q: number) => boolean, deck = false) => {
    for (let j = 0; j < rows; j++) {
      const q = q0 + j * GAUGE, g = b.next(), tint = mul([0.5, 0.42, 0.38], b.span(0.82, 1.05))
      const step = 4
      const batten = (from: number, to: number): void => {
        const a = u0 + from * COVER, e = u0 + to * COVER
        if (!free(a, q) || !free(e, q) || !free((a + e) / 2, q)) { if (to - from > 1) for (let k = from; k < to; k++) batten(k, k + 1); return }
        b.prism([[a, q + 0.015], [e, q + 0.015], [e, q + 0.065], [a, q + 0.065]], S.O, S.along, S.Q, S.P, 0, 0.03, 'timber', g, () => ({ mat: MAT.WOOD, tint, rand: 0.5 }))
      }
      for (let k = 0; k < cols && !deck; k += step) batten(k, Math.min(cols, k + step))
      for (let k = 0; k < cols; k++) {
        const u = u0 + k * COVER
        if (!free(u, q) || !free(u + COVER, q)) continue
        const id = b.prism([[u + 0.0066, q + 0.0066], [u + COVER - 0.0066, q + 0.0066], [u + COVER - 0.0066, q + GAUGE - 0.0066], [u + 0.0066, q + GAUGE - 0.0066]], S.O, S.along, S.Q, S.P, 0.03, 0.052, 'pantile', b.next())
        tile(b, id, u, q, S.O, S.Q, S.P, COVER, GAUGE, TILE, MOSS, S.along, MAT.MORTAR, 0.16)
      }
    }
  }
  const front = down(FRONT, 1), back = down(REAR, -1)
  const clear = (S: Slope, z: number) => (u: number, q: number) => u < STACK[0] - 0.01 || u > STACK[2] + 0.01 || Math.abs(q * S.Q[2]) > Math.abs(z - ZR) + 0.03
  cover(front, -EDGE, 40, 0.06, 19, clear(front, STACK[3]))
  cover(back, -EDGE, LEFT, 0.06, 16, clear(back, STACK[1]))
  cover(back, STEP, 40 - LEFT, 0.06, 23, clear(back, STACK[1]))

  // ridge: a lath on the tips of the rafters, and the tiles on it
  for (const [x0, x1] of [[-EDGE + 0.05, STACK[0] - 0.03], [STACK[2] + 0.03, EDGE - 0.05]]) for (const s of [-1, 1]) {
    const z = ZR + s * 0.04, k = 3, g = b.next()
    for (let i = 0; i < k; i++) b.prism([[ZR, APEX], [z, under(z) + RAFTER], [z, APEX + 0.045], [ZR, APEX + 0.045]], [x0 + ((x1 - x0) * i) / k, 0, 0], Z, Y, X, 0, (x1 - x0) / k, 'wood', g, () => ({ mat: MAT.WOOD, tint: PINE, rand: 0.5 }))
  }
  const n = 40, w = (2 * EDGE) / n
  for (let k = 0; k < n; k++) {
    const a = -EDGE + k * w, e = a + w, y = APEX + 0.045
    if (e > STACK[0] - 0.01 && a < STACK[2] + 0.01) continue
    const id = b.prism([[-0.04, y], [0.04, y], [0.11, y + 0.03], [0.07, y + 0.1], [-0.07, y + 0.1], [-0.11, y + 0.03]], [a + 0.0066, 0, ZR], Z, Y, X, 0, w - 0.0132, 'pantile', b.next())
    const c = b.pieces[id].com, m = 10
    const s: Surface = { mat: MAT.MORTAR, tint: mul(TILE, b.span(0.88, 1)), rand: b.r() }
    const at = (t: number, r: number, x: number): Vec3 => [x - c[0], y - 0.03 + Math.sin(t) * r - c[1], ZR + Math.cos(t) * r - c[2]]
    for (const [x0, x1, r] of [[a, e, 0.13], [e - 0.06, e + 0.012, 0.142]])
      for (let i = 0; i < m; i++) {
        const t0 = -0.35 + ((Math.PI + 0.7) * i) / m, t1 = -0.35 + ((Math.PI + 0.7) * (i + 1)) / m
        b.mesh.polygon([at(t0, r, x0), at(t1, r, x0), at(t1, r, x1), at(t0, r, x1)].reverse(), s, id)
        b.mesh.polygon([at(t0, r - 0.014, x0), at(t1, r - 0.014, x0), at(t1, r - 0.014, x1), at(t0, r - 0.014, x1)], s, id)
        for (const [xx, f] of [[x0, 1], [x1, 0]]) { const q = [at(t0, r, xx), at(t0, r - 0.014, xx), at(t1, r - 0.014, xx), at(t1, r, xx)]; b.mesh.polygon(f ? q.reverse() : q, s, id) }
      }
  }

  const brown = painted(BROWN), dark = painted(DARK)
  const run = (a: number, e: number, max: number, f: (a: number, e: number, g: number) => void) => { const k = Math.ceil((e - a) / max); let g = b.next(); const cut = Math.floor(b.r() * 3); for (let i = 0; i < k; i++) { if (i && i % 3 === cut) g = b.next(); f(a + ((e - a) * i) / k, a + ((e - a) * (i + 1)) / k, g) } }
  // boxed eaves: soffit, fascia, and the gutter in front of it
  const eaves = (s: number, z: number, wall: number, x0: number, x1: number, boxed: boolean) => {
    const low = boxed ? EAVES - 0.7 : under(z) - 0.12, top = under(z) + RAFTER - 0.02
    const [f0, f1] = s > 0 ? [z, z + 0.024] : [z - 0.024, z]
    run(x0, x1, 1.05, (a, e, g) => b.box(a, e, low, top, f0, f1, 'wood', brown, g))
    if (boxed) {
      run(x0, x1, 1.05, (a, e, g) => b.box(a, e, low - 0.02, low, Math.min(wall, f1), Math.max(wall, f1), 'wood', brown, g))
      for (const x of [x0, x1 - 0.02]) b.prism([[wall, low], [z, low], [z, under(z)], [wall, under(wall)]], [x, 0, 0], Z, Y, X, 0, 0.02, 'wood', b.next(), () => brown)
    }
    const y = top - 0.13, g0 = s > 0 ? f1 : f0
    run(x0, x1, 1.35, (a, e, g) => {
      const zz = [g0, g0 + s * 0.12].sort((p, q) => p - q)
      const v: Vec3[] = [[a, y, zz[0]], [e, y, zz[0]], [e, y + 0.09, zz[0]], [a, y + 0.09, zz[0]], [a, y, zz[1]], [e, y, zz[1]], [e, y + 0.09, zz[1]], [a, y + 0.09, zz[1]]]
      const id = b.convex(v, [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]], stuffId('sheet'), g)
      const c = b.pieces[id].com, R = 0.064, m = 8
      for (const [r, flip] of [[R, false], [R - 0.004, true]] as [number, boolean][])
        for (let i = 0; i < m; i++) {
          const p = (t: number): P2 => [g0 + s * (R - Math.cos(t) * r) - c[2], y + 0.078 - c[1] - Math.sin(t) * r]
          const [za, ya] = p((Math.PI * i) / m), [zb, yb] = p((Math.PI * (i + 1)) / m)
          const quad: Vec3[] = [[a - c[0], ya, za], [a - c[0], yb, zb], [e - c[0], yb, zb], [e - c[0], ya, za]]
          b.mesh.polygon(flip !== s < 0 ? quad.reverse() : quad, dark, id)
        }
      b.bar(id, [a, y + 0.08, g0 + s * 2 * R], [e, y + 0.08, g0 + s * 2 * R], 0.008, dark, 6, false)
    })
  }
  eaves(1, OUT, Z1, -EDGE + 0.05, EDGE - 0.05, true)
  eaves(-1, BACK1, 0, -EDGE + 0.05, STEP, false)
  eaves(-1, BACK2, 0, STEP + 0.02, EDGE - 0.05, false)
  // boards along the gables, and boarding below the rafters that stick out
  for (const s of [-1, 1]) {
    for (const [S, len] of [[front, 6.5], [back, s < 0 ? 5.55 : 7.95]] as [Slope, number][])
      run(0.16, len, 1.1, (a, e, g) => b.prism([[a, -0.2], [e, -0.2], [e, -0.004], [a, -0.004]], [s * EDGE, APEX, ZR], S.Q, S.P, [s, 0, 0], -0.048, 0.022, 'wood', g, () => brown))
    const x0 = s > 0 ? HX - T + 0.02 : -EDGE + 0.05, x1 = s > 0 ? EDGE - 0.05 : -(HX - T + 0.02)
    const gaps = [...PURLINS, ...PLATES].filter(p => (s > 0 ? p[4] > 5 : p[3] < -5)).map((p): P2 => [p[0] - 0.01, p[1] + 0.01])
    const boards = (from: number, to: number) => {
      let runs: P2[] = [[from, to]]
      for (const h of gaps) runs = runs.flatMap(([a, e]): P2[] => (h[0] >= e || h[1] <= a ? [[a, e]] : ([[a, h[0]], [h[1], e]] as P2[]).filter(q => q[1] - q[0] > 0.05)))
      for (const r of runs) run(r[0], r[1], 0.95, (a, e, g) => b.prism([[a, under(a) - 0.018], [e, under(e) - 0.018], [e, under(e)], [a, under(a)]], [x0, 0, 0], Z, Y, X, 0, x1 - x0, 'wood', g, () => brown))
    }
    boards(ZR, I1 - 0.02)
    boards((s < 0 ? BACK1 : BACK2) + 0.05, ZR)
  }

  // the little roofs that run back along both sides above the first storey
  for (const s of [-1, 1]) {
    const tan = 0.58, l = Math.hypot(1, tan), y0 = EAVES + 0.44, foot = EAVES - 0.42, z0 = s > 0 ? -11.4 : -9.5, z1 = -0.95
    const S: Slope = { O: [s * (HX - T), y0, 0], Q: [s / l, -tan / l, 0], P: [(s * tan) / l, 1 / l, 0], along: Z }
    const deck = (x: number) => y0 - tan * (x - (HX - T))
    run(z0, z1, 1, (a, e, g) => b.prism([[0.012, 0], [1.13, 0], [1.13, 0.03], [0.012, 0.03]], [S.O[0], S.O[1], a], S.Q, S.P, Z, 0, e - a, 'wood', g, () => brown))
    const cols = Math.floor((z1 - z0) / COVER)
    cover(S, z1 - cols * COVER, cols, 0.07, 3, () => true, true)
    const wedge = HX - T + 0.02
    for (let z = z1 - 0.1; z > z0; z -= 0.9) {
      if (z < EXT.z1 + 0.1) break
      b.prism([[wedge, EAVES], [HX - 0.02, EAVES], [HX - 0.02, deck(HX - 0.02)], [wedge, deck(wedge)]].map(([p, q]): P2 => [s * p, q]), [0, 0, z - 0.08], X, Y, Z, 0, 0.08, 'wood', b.next(), () => ({ mat: MAT.WOOD, tint: PINE, rand: 0.5 }))
    }
    const f = HX + 0.45
    run(z0, Z1 - 0.002, 1, (a, e, g) => {
      const [x0, x1] = s > 0 ? [f, f + 0.024] : [-f - 0.024, -f]
      b.box(x0, x1, foot, a > z1 - 0.5 ? foot + 0.24 : deck(f + 0.024) - 0.001, a, e, 'wood', brown, g)
      if (a > Z0 || s > 0) b.box(...((s > 0 ? [HX, f + 0.024] : [-f - 0.024, -HX]) as P2), foot - 0.02, foot, a, e, 'wood', brown, g)
    })
    b.prism([[HX, foot], [f, foot], [f, deck(f)], [HX, deck(HX)]].map(([p, q]): P2 => [s * p, q]), [0, 0, z0], X, Y, Z, 0, 0.02, 'wood', b.next(), () => brown)
  }

  // the canopy above the entrance: a steep little roof against the wall, a boarded gable with a ceramic flower
  {
    const [z1, z0] = [NOOK[0], NOOK[0] - 15 * COVER], x1 = HX + 1.26, y0 = ENTRY + 3.62, l = Math.SQRT1_2, w = HX + 0.004, low = y0 - (x1 - w), soffit = low - 0.2
    const S: Slope = { O: [w, y0, 0], Q: [l, -l, 0], P: [l, l, 0], along: Z }, len = (x1 - w) / l
    const drop = run
    drop(z0, z1, 1, (a, e, g) => { for (const k of [0, 1]) b.prism([[0.01 + (len * k) / 2, 0], [(len * (k + 1)) / 2, 0], [(len * (k + 1)) / 2, 0.03], [0.01 + (len * k) / 2, 0.03]], [S.O[0], S.O[1], a], S.Q, S.P, Z, 0, e - a, 'wood', g, () => brown) })
    cover(S, z0, 15, 0.05, 5, () => true, true)
    // gable, fascia, soffit
    const flat = (p: P2[], z: number) => b.prism(p, [0, 0, z], X, Y, Z, 0, 0.03, 'wood', b.next(), () => painted([0.3, 0.19, 0.14])), mid = (w + x1) / 2
    const gable = [flat([[w, low], [mid, low], [mid, y0 - (mid - w) - 0.01], [w, y0 - 0.01]], z1 - 0.03), flat([[mid, low], [x1, low], [mid, y0 - (mid - w) - 0.01]], z1 - 0.03)]
    flower(b, gable, [w, low, z1], x1 - w)
    b.box(w, x1 + 0.02, soffit, low, z1 - 0.03, z1 + 0.02, 'wood', brown)
    drop(z0, z1 - 0.03, 1.1, (a, e, g) => b.box(x1 - 0.004, x1 + 0.02, soffit, low - 0.01, a, e, 'wood', brown, g))
    drop(NOOK[1], z1 - 0.03, 1.1, (a, e, g) => b.box(w, x1 - 0.004, soffit, soffit + 0.02, a, e, 'wood', render(mul(ORANGE, 0.95)), g))
  }

  // downpipes on the front
  for (const x of [-4.93, 4.93]) {
    const g = b.next(), top = EAVES - 0.74, y0 = TERRACE + 0.06, k = 6
    for (let i = 0; i < k; i++) {
      const a = y0 + ((top - y0) * i) / k, e = y0 + ((top - y0) * (i + 1)) / k
      const id = b.prism([[x - 0.045, a], [x + 0.045, a], [x + 0.045, e], [x - 0.045, e]], [0, 0, Z1], X, Y, Z, 0, 0.09, 'sheet', i % 2 ? g : b.next())
      b.bar(id, [x, a, Z1 + 0.05], [x, e, Z1 + 0.05], 0.04, dark, 12, i === 0 || i === k - 1)
      b.bar(id, [x, e - 0.06, Z1 + 0.05], [x, e, Z1 + 0.05], 0.046, dark, 12)
      if (!i) b.bar(id, [x, a + 0.05, Z1 + 0.05], [x, a - 0.03, Z1 + 0.14], 0.04, dark, 12)
    }
  }
}

/** Lily of glazed clay on the boards of the canopy: cream leaves, a red scroll. */
function flower(b: Mason, gable: number[], o: Vec3, size: number) {
  const cream: Surface = { mat: MAT.PLASTER, tint: [0.93, 0.88, 0.74], rand: 0.5 }, red: Surface = { mat: MAT.PLASTER, tint: [0.84, 0.1, 0.06], rand: 0.5 }, dark: Surface = { mat: MAT.PLASTER, tint: [0.34, 0.09, 0.08], rand: 0.5 }
  const put = (pts: P2[], s: Surface) => {
    const id = pts[0][0] < 0.5 ? gable[0] : gable[1], c = b.pieces[id].com
    b.mesh.polygon(pts.map((p): Vec3 => [o[0] + p[0] * size - c[0], o[1] + p[1] * size - c[1], o[2] + 0.008 - c[2]]), s, id)
  }
  /** a leaf along a bent line, as wide as given in its middle */
  const petal = (x: number, y: number, a: number, L: number, w: number, bend: number, s: Surface) => {
    const n = 7, P = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, q = a + bend * t; return [x + Math.cos(q) * L * t, y + Math.sin(q) * L * t, q, Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08)) * w] })
    for (let i = 0; i < n; i++) { const [p, q] = [P[i], P[i + 1]], at = (v: number[], k: number): P2 => [v[0] - Math.sin(v[2]) * v[3] * k, v[1] + Math.cos(v[2]) * v[3] * k]; put([at(p, -1), at(q, -1), at(q, 1), at(p, 1)], s) }
  }
  for (const [a, L, k] of [[2.5, 0.27, -0.75], [2.15, 0.36, -0.7], [1.8, 0.42, -0.65], [1.5, 0.36, -0.6]]) petal(0.33, 0.32, a, L, 0.026, k, cream)
  petal(0.31, 0.3, 4.2, 0.22, 0.045, 0.3, red); petal(0.28, 0.32, 3.7, 0.17, 0.03, 0.4, dark); petal(0.25, 0.35, 3.3, 0.12, 0.022, 0.4, dark)
  for (let i = 0; i < 11; i++) { const at = (k: number): P2 => { const t = k / 11, a = -2.4 + t * 4.4; return t < 0.35 ? [0.33 + t * 0.55, 0.3 - Math.sin(t * 5) * 0.16] : [0.6 + Math.cos(a) * 0.1, 0.27 + Math.sin(a) * 0.1] }, [p, q] = [at(i), at(i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, w = 0.024, nx = (-(q[1] - p[1]) / l) * w, ny = ((q[0] - p[0]) / l) * w; put([[p[0] - nx, p[1] - ny], [q[0] - nx, q[1] - ny], [q[0] + nx, q[1] + ny], [p[0] + nx, p[1] + ny]], red) }
  for (let i = 0; i < 9; i++) { const x = 0.26 + 0.018 * i, y = 0.36 + 0.03 * Math.sin(i * 2.1), k = 0.013; put(Array.from({ length: 6 }, (_, j): P2 => [x + Math.cos(j * 1.047) * k, y + Math.sin(j * 1.047) * k]), cream) }
}

/** One shaft from the floor of the cellar to above the ridge, with a flue for the boiler and one for the fireplace. */
function chimney(b: Site) {
  const [x0, z0, x1, z1] = STACK, t = 0.12, top = RIDGE + 1.2, lead = APEX + 0.25, soot = plaster([0.5, 0.48, 0.46])
  const rise = (y: number, end: number, z0: number, z1: number, out: (c: Vec3) => Surface) => {
    const h = end - y, look = { t, grain: 0.6, load: [[0.12, 1.9]] as P2[], out, inside: () => soot, reveal: (_u: number, v: number) => out([x1, y + v, z0]), marks: { u: [], v: [lead - 0.45 - y, lead - y] } }
    b.wall({ O: [x0, y, z1], A: X, W: Z }, { ...look, size: [x1 - x0, h] })
    b.wall({ O: [x1, y, z0], A: [-1, 0, 0], W: [0, 0, -1] }, { ...look, size: [x1 - x0, h] })
    b.wall({ O: [x0, y, z0 + t], A: Z, W: [-1, 0, 0] }, { ...look, size: [z1 - z0 - 2 * t, h] })
    b.wall({ O: [x1, y, z1 - t], A: [0, 0, -1], W: X }, { ...look, size: [z1 - z0 - 2 * t, h] })
    b.wall({ O: [(x0 + x1 - t) / 2, y, z0 + t], A: Z, W: [-1, 0, 0] }, { ...look, out: () => soot, size: [z1 - z0 - 2 * t, h] })
  }
  // bare bricks in the cellar, a little proud of the wall; flush with it on the ground floor; sheet metal where it leaves the tiles
  rise(CELLAR, G - SLAB, CORE.z0 - 0.04, CORE.z1 + 0.04, () => CLINKER)
  rise(G - SLAB, F1 - SLAB, CORE.z0, CORE.z1, paper)
  rise(F1 - SLAB, F2 - SLAB, z0, z1, paper)
  rise(F2 - SLAB, top, z0, z1, c => (c[1] < lead - 0.45 ? CLINKER : c[1] < lead ? painted(DARK) : render(ATTIC)))
  // aprons from there over the next tiles, towards the garden and the street
  for (const [a, e] of [[z0, z0 - 0.27], [z1, z1 + 0.13]]) for (const k of [0, 1]) b.prism([[a, under(a) + RAFTER + 0.1], [e, under(e) + RAFTER + 0.1], [e, under(e) + RAFTER + 0.112], [a, under(a) + RAFTER + 0.112]], [x0 + (k * (x1 - x0)) / 2, 0, 0], Z, Y, X, 0, (x1 - x0) / 2, 'sheet', b.next(), () => painted(DARK))
  const g = b.next(), cap: Partial<Surface> = { mat: MAT.CONCRETE, tint: [0.42, 0.38, 0.36] }
  for (const [a, e, px, tall] of [[x0 - 0.08, x0 + 0.955, x0 + 0.715, 0], [x0 + 0.955, x1 + 0.08, x0 + 1.315, 1]]) {
    const id = b.box(a, e, top, top + 0.09, z0 - 0.08, z1 + 0.08, 'concrete', cap, g)
    const z = (z0 + z1) / 2, y = top + 0.09, steel = painted([0.3, 0.31, 0.3])
    b.bar(id, [px, y, z], [px, y + (tall ? 0.34 : 0.2), z], 0.085, steel, 14)
    b.bar(id, [px, y + (tall ? 0.36 : 0.22), z], [px, y + (tall ? 0.42 : 0.27), z], tall ? 0.16 : 0.11, painted([0.2, 0.27, 0.24]), 14)
    if (tall) b.bar(id, [x0 + 1.035, y, z], [x0 + 1.035, y + 0.95, z], 0.009, steel, 5)
  }
}

// ---------------------------------------------------------------------------------------------------------------
// In front of the house

/** A free-standing brick wall: every piece is two courses high and shows bricks on both faces. */
function courses(b: Mason) {
  return (id: number, poly: P2[], _: boolean[], m: Masonry) => {
    const com = b.pieces[id].com, at = (p: P2, w: number) => sub(mad(mad(mad(m.O, m.A, p[0]), Y, p[1]), m.W, w), com)
    const mortar: Surface = { mat: MAT.MORTAR, tint: mul(MORTAR, b.span(0.92, 1.04)), rand: b.r() }, [w0, w1] = m.w, g = 0.006
    const body = (q: P2[], a: number, e: number, s: Surface) => {
      b.mesh.polygon(q.map(p => at(p, e)), s, id)
      b.mesh.polygon([...q].reverse().map(p => at(p, a)), s, id)
      q.forEach((p, i) => { const n = q[(i + 1) % q.length]; b.mesh.polygon([at(p, a), at(n, a), at(n, e), at(p, e)], s, id) })
    }
    const us = poly.map(p => p[0]), u0 = Math.min(...us), u1 = Math.max(...us)
    body(poly.map((p): P2 => [Math.min(u1 - 0.009, Math.max(u0 + 0.009, p[0])), p[1]]), w0 + g, w1 - g, mortar)
    // rendered on the outside
    b.mesh.polygon([...poly].reverse().map(p => at(p, w0 - 0.004)), render([0.93, 0.9, 0.87]), id)
    const v0 = Math.min(...poly.map(p => p[1])), h = 0.075, l = 0.25
    for (const k of [0, 1]) for (let u = Math.floor(u0 / l) * l - (k * l) / 2; u < u1; u += l) {
      const a = Math.max(u0, u) + 0.005, e = Math.min(u1, u + l) - 0.005
      if (e - a > 0.03) body([[a, v0 + k * h + 0.005], [e, v0 + k * h + 0.005], [e, v0 + (k + 1) * h - 0.005], [a, v0 + (k + 1) * h - 0.005]], w0 + 0.004 * b.r(), w1 - 0.004 * b.r(), { mat: MAT.CONCRETE, tint: mul(b.pick(REDS), b.span(0.88, 1.02)), rand: b.r() })
    }
  }
}

/** The covered gate at the street: brick on one side, render on the other, a tiled lean-to above. */
function gatehouse(b: Site) {
  const { z0, z1 } = GATE, y0 = 0.06
  const stone = { mat: MAT.PAVING, tint: [0.9, 0.86, 0.8] as Vec3 }
  for (const [a, e] of [[5.6, 5.86], [7.65, 7.89]]) b.panel({ at: [a, y0 / 2, z1], u: X, v: [0, 0, -1], size: [e - a, z1 - z0, y0], stuff: 'concrete', grain: 0.8, detail: 0.4, fixed: () => true, front: stone, back: {} })
  lay(b, { O: [5.6, y0, z1], A: [0, 0, -1], W: X, w: [0, 0.26], size: [0.5, 0.15], rows: 20, holes: [], draw: courses(b), reach: () => [0, z1 - z0], shift: r => (r % 2) * 0.25 })
  b.wall({ O: [7.89, y0, z1], A: [0, 0, -1], W: X }, { size: [z1 - z0, 17 * COURSE], t: 0.24, out: () => render(CLAY), inside: () => render(CLAY), reveal: () => render(CLAY) })
  const tan = 0.2174, l = Math.hypot(1, tan), low = (x: number) => 3.24 - tan * (x - 5.44)
  const wood: Surface = { mat: MAT.WOOD, tint: [0.95, 0.67, 0.5], rand: 0.5 }
  for (const [a, e, y] of [[5.62, 5.84, y0 + 20 * COURSE], [7.68, 7.86, y0 + 17 * COURSE]]) for (let k = 0; k < 4; k++) b.prism([[a, y], [e, y], [e, low(e)], [a, low(a)]], [0, 0, z0 + ((z1 - z0) * k) / 4], X, Y, Z, 0, (z1 - z0) / 4, 'wood', b.next(), () => wood)
  const O: Vec3 = [5.34, low(5.34), 0], Q: Vec3 = [1 / l, -tan / l, 0], P: Vec3 = [tan / l, 1 / l, 0], len = 2.98
  for (let k = 0; k < 5; k++) {
    const z = z0 - 0.1 + k * 0.68, g = b.next()
    for (let i = 0; i < 3; i++) b.prism([[(len * i) / 3, 0], [(len * (i + 1)) / 3, 0], [(len * (i + 1)) / 3, 0.1], [(len * i) / 3, 0.1]], [O[0], O[1], z], Q, P, Z, 0, 0.07, 'wood', g, () => wood)
  }
  const za = z0 - 0.16, cols = 10
  for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) b.prism([[(len * i) / 3, 0.1], [(len * (i + 1)) / 3, 0.1], [(len * (i + 1)) / 3, 0.125], [(len * i) / 3, 0.125]], [O[0], O[1], za + (cols * COVER * k) / 4], Q, P, Z, 0, (cols * COVER) / 4, 'wood', b.next(), () => wood)
  const T0 = mad(O, P, 0.095)
  for (let j = 0; j < 8; j++) for (let k = 0; k < cols; k++) {
    const u = za + k * COVER, q = 0.05 + j * GAUGE
    const id = b.prism([[u + 0.0066, q + 0.0066], [u + COVER - 0.0066, q + 0.0066], [u + COVER - 0.0066, q + GAUGE - 0.0066], [u + 0.0066, q + GAUGE - 0.0066]], T0, Z, Q, P, 0.03, 0.052, 'tile', b.next())
    tile(b, id, u, q, T0, Q, P, COVER, GAUGE, TILE, MOSS, Z, MAT.MORTAR, 0.16)
  }
  // edges
  const f = b.next()
  for (let i = 0; i < 3; i++) b.prism([[(len * i) / 3, -0.06], [(len * (i + 1)) / 3, -0.06], [(len * (i + 1)) / 3, 0.12], [(len * i) / 3, 0.12]], [O[0], O[1], za + cols * COVER], Q, P, Z, 0, 0.03, 'wood', f, () => wood)
}

/** The concrete slabs that hold the terrace; the stones on top of them can be knocked off. */
function terrace(b: Mason) {
  const x0 = -6.99, n = 11, w = 1.147, g = b.next(), h = b.next()
  const grey: Vec3 = [1, 0.985, 0.95]
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w
    for (let k = 0; k < 2; k++) {
      const id = b.box(a, a + w, k * TERRACE / 2, (k + 1) * TERRACE / 2, 2.41, 2.65, 'concrete', { mat: MAT.CONCRETE, tint: [0.62, 0.61, 0.6] }, g)
      b.pieces[id].fixed = true
      const s: Partial<Surface> = { mat: MAT.CONCRETE, tint: mul(grey, b.span(0.9, 1.04)), rand: b.r() }
      b.deco(id, a + 0.006, a + w - 0.006, (k * TERRACE) / 2 + 0.006, ((k + 1) * TERRACE) / 2 - 0.006, 2.5, 2.654, s)
      for (const u of [0.24, 0.91]) for (const v of [0.24, 0.85]) b.deco(id, a + u - 0.012, a + u + 0.012, (k * TERRACE) / 2 + v - 0.012, (k * TERRACE) / 2 + v + 0.012, 2.65, 2.6555, { mat: MAT.RUBBER, tint: [1, 1, 1] })
    }
    const up = b.box(a, a + w, TERRACE, TERRACE + 0.45, 2.41, 2.65, 'concrete', { mat: MAT.CONCRETE, tint: mul(grey, b.span(0.92, 1.02)) }, g)
    b.pieces[up].fixed = true
    b.box(a + 0.002, a + w - 0.002, TERRACE + 0.45, TERRACE + 0.52, 2.37, 2.7, 'concrete', { mat: MAT.CONCRETE, tint: mul([1, 0.97, 0.92], b.span(0.95, 1.08)) }, h)
  }
}

/** The clipped thuja beside the steps: light, and it gives way. */
function bush(b: Mason) {
  const x = 4.62, z = 1.74, y = TERRACE + 0.03, H = 2.35
  const prof = (t: number) => 0.84 * (t < 0.3 ? 0.72 + 0.28 * Math.sin((t / 0.3) * 1.5708) : Math.max(0.05, 1 - ((t - 0.3) / 0.71) ** 1.7))
  const cuts = [0, 0.33, 0.66, 0.96], g = b.next(), n = 8, ids: number[] = []
  for (let k = 0; k < 3; k++) {
    const ring = (t: number) => Array.from({ length: n }, (_, i): Vec3 => { const a = (-i / n) * 2 * Math.PI, r = prof(t) * 0.82; return [x + Math.cos(a) * r, y + t * H, z + Math.sin(a) * r] })
    const lo = ring(cuts[k]), hi = ring(cuts[k + 1])
    const faces = [Array.from({ length: n }, (_, i) => n - 1 - i), Array.from({ length: n }, (_, i) => n + i), ...Array.from({ length: n }, (_, i) => [i, (i + 1) % n, n + ((i + 1) % n), n + i])]
    ids.push(b.convex([...lo, ...hi], faces, stuffId('cloth'), g))
  }
  thuja(b.mesh, ids.map((id, k) => ({ body: id, com: b.pieces[id].com, from: cuts[k], to: cuts[k + 1] })), [x, y, z], H, prof)
}

function rooms(b: Mason) {
  const pine: Vec3 = [1, 0.88, 0.7]
  const { cupboard } = joinery(b)
  // old things in the cellar
  cupboard(-4.9, -4.45, CELLAR, 1.9, -3.6, -1, 'x', pine, 0, MAT.WOOD, 4)
}

// ---------------------------------------------------------------------------------------------------------------
// The charges

const FIRE = 1.7, NEVER = 1e8
/** The rooms of the first floor from x0, z0 to x1, z1, in the order of the way from the bedroom window to that of the living
 *  room: charges that stand free in them (when, where, how big) and holes in the outer walls (when, where, facing where). */
const ROOMS: { room: Rect; free: [number, number, number, number, number][]; walls: [number, number, number, number, Vec3][] }[] = [
  { // bedroom
    room: [-4.95, -4.06, -0.72, -0.35],
    free: [[1.735, -1.8, 8.2, -3.85, 1], [1.785, -1.2, 8.3, -2.6, 0.8], [1.815, -4.75, 8.7, -3.7, 0.9]],
    walls: [[1.76, -5.2, 8.05, -3.2, [-1, 0, 0]]],
  },
  { // bathroom
    room: [-4.95, -8.65, -3.04, -3.94],
    free: [[1.93, -4.55, 8.7, -6.2, 1.1], [1.975, -4.6, 7.8, -7.55, 1.1], [2.03, -3.4, 8.7, -8.2, 1]],
    walls: [[1.932, -5.2, 8.35, -6.3, [-1, 0, 0]], [1.98, -5.2, 8.6, -7.6, [-1, 0, 0]], [2.05, -3.45, 8.3, -8.9, [0, 0, -1]]],
  },
  { // kitchen
    room: [-3.16, -8.65, 1.96, -3.94],
    free: [[2.17, -2.2, 8.6, -8.3, 1], [2.24, -1.3, 7.7, -7.4, 1], [2.32, 0.2, 8.3, -7.4, 1.1]],
    walls: [[2.2, -2.9, 7.6, -8.9, [0, 0, -1]]],
  },
  { // dining room
    room: [-0.72, -7.61, 3.05, -4.44],
    free: [[2.42, 1.3, 8.6, -7.35, 1], [2.5, 2.85, 8.3, -5, 1], [2.55, 2.7, 7.6, -6.9, 1.1], [2.62, 0.1, 8.4, -4.65, 0.9]],
    walls: [],
  },
  { // living room
    room: [-0.84, -4.73, 4.95, -0.35],
    free: [[2.7, 4.6, 7.8, -3.4, 1.1], [2.76, -0.5, 8.3, -2.2, 0.9], [2.83, 4.3, 8.6, -0.7, 1], [2.87, 0.6, 7.6, -0.8, 1]],
    walls: [[2.72, 5.2, 8.2, -3.3, [1, 0, 0]], [2.79, 5.2, 8.3, -0.75, [1, 0, 0]], [2.8, 0.9, 8.3, -0.1, [0, 0, 1]]],
  },
]
/** For the pattern that blows up everything: when the first charge of each of those rooms goes off, from the living room inwards. */
const INWARDS = [0.66, 0.56, 0.42, 0.26, 0.04]
/** What else it blows up: the room, its height from .. to, and the charges that stand free in it: when, where, how big. */
const EVERYWHERE: { room: Rect; y: P2; free: [number, number, number, number, number][] }[] = [
  // under the roof: craft room, store in the wing, guest room, hall, bedroom, kitchen; the partitions between them belong to both sides
  { room: [0.86, -8.4, 4.65, -4.6], y: [F2 - 0.05, 15], free: [[0.98, 2.2, F2 + 1.1, -6.8, 1.4], [1.02, 3.9, F2 + 0.7, -5.6, 1.2]] },
  { room: [1.35, -11.05, 4.65, -8.65], y: [F2 - 0.05, 15], free: [[1.06, 3.1, F2 + 0.9, -9.9, 1.3]] },
  { room: [-4.65, -8.35, -2.13, -4.1], y: [F2 - 0.05, 15], free: [[1.1, -3.2, F2 + 1, -6.9, 1.4], [1.14, -3.7, F2 + 0.8, -5.1, 1.2]] },
  { room: [-2.27, -8.4, 0.99, -2.7], y: [F2 - 0.05, 15], free: [[1.2, -0.3, F2 + 1.1, -6, 1.5], [1.26, -1.7, F2 + 1.3, -4, 1.3]] },
  { room: [-4.65, -4.22, -2.13, -0.85], y: [F2 - 0.05, 15], free: [[1.34, -3.5, F2 + 0.9, -2.5, 1.4]] },
  { room: [-1.27, -4.93, 4.65, -0.85], y: [F2 - 0.05, 15], free: [[1.4, 0.6, F2 + 1, -2.4, 1.4], [1.46, 3.3, F2 + 0.9, -2.6, 1.4]] },
  // the pottery from the hall to the street
  { room: [-10.2, -3.05, -8.4, -1.9], y: [1.65, 6], free: [[1.62, -9, 2.5, -2.4, 1.2]] },
  { room: [-10.2, -1.9, -7.27, 6.4], y: [1.03, 6], free: [[1.66, -8.4, 2, 0.4, 1.5], [1.72, -9.3, 2.2, 1.3, 1.3], [1.78, -8.5, 3.2, 3.2, 1.5], [1.84, -8.9, 3.2, 5, 1.6]] },
  // the garage below it, out to the door
  { room: [-10.2, 1.98, -7.27, 7.71], y: [0, 2.2], free: [[1.8, -9.45, 0.9, 3, 1.5], [1.87, -8.4, 0.5, 4.9, 1.9], [1.93, -8.6, 1.2, 7.1, 1.5]] },
  // the gate at the street
  { room: [5.5, 5.1, 8, 7.8], y: [0, 6], free: [[2.02, 6.75, 1.2, 6.5, 1.6], [2.06, 6.7, 2.4, 6.9, 1.4]] },
  // ground floor: the rooms on the street, kitchen, television, bath, vestibule
  { room: [-4.95, -4.6, 0.2, -0.35], y: [G - 0.05, F1 - SLAB], free: [[2.1, -3, 5, -2.2, 1.3]] },
  { room: [0.05, -4.75, 4.95, -0.35], y: [G - 0.05, F1 - SLAB], free: [[2.16, 1.2, 4.9, -2, 1.3], [2.19, 3.7, 5, -2.8, 1.3]] },
  { room: [-3.2, -8.65, -0.17, -5.1], y: [G - 0.05, F1 - SLAB], free: [[2.24, -1.7, 5, -6.8, 1.3]] },
  { room: [0.13, -8.65, 3.43, -4.6], y: [G - 0.05, F1 - SLAB], free: [[2.28, 1.7, 4.9, -6.8, 1.3]] },
  { room: [-4.95, -8.65, -3.32, -5.1], y: [G - 0.05, F1 - SLAB], free: [[2.3, -4.1, 5, -6.6, 1.2]] },
  { room: [3.55, -7.71, 4.95, -4.85], y: [G - 0.05, F1 - SLAB], free: [[2.33, 4.3, 5, -6.3, 1.2]] },
]
function charge(b: Site, pattern: string): Blast[] {
  const blasts: Blast[] = [], r = rng(77)
  const GLASS = stuffId('window'), light = [GLASS, ...(['wood', 'partition', 'sheet'] as const).map(stuffId)], walls = new Set(b.walls)
  const fittings = b.pieces.filter((q, i) => i && !walls.has(i) && !q.fixed && !q.host && light.includes(q.stuff))
  /** what each piece near a hole gets to feel: the hole that goes off first */
  const hit = new Map<number, { p: Vec3; out: Vec3; time: number; size: number; fine: number }>()
  const hole = (p: Vec3, out: Vec3, time: number, size: number, fine = 0.195) => {
    const t = FIRE + time + r() * 0.012
    blasts.push({ time: t, pos: mad(p, out, 0.16), charge: size * 0.55, out })
    for (const id of b.walls) {
      const q = b.pieces[id]
      if (q.fixed || Math.hypot(...sub(q.com, p)) > 0.4 * size ** 0.4 || (hit.get(id)?.time ?? 1e9) < t) continue
      hit.set(id, { p, out, time: t, size, fine })
    }
    // the blast takes along what is fixed to the wall there: frames and their glass, bands, sills, pipes
    for (const q of fittings) {
      const d = sub(q.com, p), l = Math.hypot(...d), late = t + 0.003 + l * 0.02
      if (l > (q.stuff === GLASS ? 1.3 : 0.85) || Math.abs(dot(d, out)) > 0.45 || (q.blast && q.blast[3] < late)) continue
      const v = size * (2 + 4 * r()) / (1 + (l / 0.6) ** 2)
      q.blast = [...add(mul(out, v), [(r() - 0.5) * 1.2, r() * 0.8, (r() - 0.5) * 1.2]), late]
    }
  }
  /** The wall bursts: what lies in front of the charge leaves through the outer face, what lies behind it goes into the
   *  room, fastest where the hole was and the smaller the faster. */
  const burst = () => {
    for (const [id, { p, out, time, size, fine }] of hit) {
      const side = r() < 0.3 ? -1 : 1, away = Math.hypot(...sub(b.pieces[id].com, p))
      // only what is close to a hole is crushed; the wall between two of them comes loose in slabs
      if (away > 0.27 + 0.1 * r() && r() < 0.8) {
        b.pieces[id].blast = [...add(mul(out, side * size * (1.2 + 3.2 * r() ** 1.6)), [(r() - 0.5) * 0.8, r() * 0.6, (r() - 0.5) * 0.8]), time + away * 0.05]
        continue
      }
      b.pieces[id].blast = [...add(mul(out, side * (3 + 5 * r())), [(r() - 0.5) * 3, r() * 2, (r() - 0.5) * 3]), time]
      const whole = r() < 0.2 ? 1.9 : 0.62 + 0.5 * r()
      b.shatter(id, r, c => { const d = sub(c, p); return whole * fine * (0.75 + 1.1 * Math.hypot(...d)) * (dot(d, out) < 0 ? 1.3 : 1) }, (c, volume) => {
        const d = sub(c, p), depth = dot(d, out), flat = mad(d, out, -depth), l = Math.hypot(...d)
        const s = depth + 0.08 + (r() - 0.5) * 0.12 > 0 ? 1 : -1
        const v = size * (6 + 15 * r() ** 1.7) * Math.min(1.5, Math.max(0.7, (0.002 / volume) ** 0.2)) / (1 + (l / 0.3) ** 2)
        return add(mul(out, s * v), add(mul(flat, (v * (0.3 + 0.7 * r())) / Math.max(0.12, l)), [(r() - 0.5) * 1.6, r() * 1.8, (r() - 0.5) * 1.6]))
      })
    }
  }
  /** The bang goes on ahead at the speed of sound and presses in windows that no charge is near, the closer the likelier. */
  const shock = () => {
    const panes = new Map<number, number>()
    for (const q of b.pieces) {
      if (q.stuff !== GLASS || q.fixed || q.host) continue
      const key = Math.round(q.com[0] / 1.5) * 1e4 + Math.round(q.com[1] / 1.5) * 100 + Math.round(q.com[2] / 1.5), luck = panes.get(key) ?? r()
      panes.set(key, luck)
      let when = NEVER, from: Vec3 = q.com
      for (const s of blasts) { const l = Math.hypot(...sub(q.com, s.pos)); if (l < 7.5 && luck < 1.25 - l / 6 && s.time + l / 340 < when) { when = s.time + l / 340; from = s.pos } }
      const late = when + 0.004 + r() * 0.05
      if (when < NEVER && !(q.blast && q.blast[3] < late)) q.blast = [...mul(norm(sub(q.com, from)), 0.4 + 1.4 * r()), late]
    }
  }
  /** Floors kick when the first charges near them go off: what merely stands or hangs in the rooms jumps and drops. */
  const jolt = () => {
    const loose = (['wood', 'cloth', 'sheet', 'glass', 'hung'] as const).map(stuffId), own = new Set([...b.walls, ...b.slabs]), PAN = stuffId('pantile'), BOARD = stuffId('partition')
    const first = (p: Vec3, reach: number) => { let when = NEVER, l = 0; for (const s of blasts) { const far = Math.hypot(...sub(p, s.pos)); if (far < reach && s.time + far / 900 < when) { when = s.time + far / 900; l = far } } return { when, l } }
    b.pieces.forEach((q, i) => {
      const [x, y, z] = q.com
      if (!i || q.fixed || q.host || q.blast || own.has(i)) return
      // a few tiles lose their hold and rattle down, boards of the ceilings crack and shed their plaster
      if (q.stuff === PAN || q.stuff === BOARD) {
        const { when } = first(q.com, 13)
        // close below the tiles their dust would come out through the roof
        if (when < NEVER && y > G && (q.stuff === PAN || y < under(z) - 0.9) && r() < (q.stuff === PAN ? 0.02 : 0.035)) q.blast = [0, q.stuff === PAN ? 0.5 * r() : -0.2 * r(), 0, when + (q.stuff === PAN ? 0.7 : 0.25) * r()]
        return
      }
      if (!loose.includes(q.stuff) || q.radius > 0.34 || y < G || y > F2 + 2 || Math.abs(x) > HX - T || z > I1 || z < EXT.z + EXT.t || r() < 0.3) return
      const { when, l } = first(q.com, 9)
      if (when < NEVER) q.blast = [(r() - 0.5) * 0.9, (0.5 + 1.3 * r()) / (1 + l / 8), (r() - 0.5) * 0.9, when + r() * 0.03]
    })
  }
  /** two rows of holes along a wall, u in metres, leaving out openings */
  const wall = (w: Wall, len: number, v: number[], gap: number, open: Opening[], when: (u: number, y: number) => number, size = 1, fine?: number) => {
    for (const [k, y] of v.entries()) for (let u = 0.35 + (k % 2) * gap * 0.5; u < len - 0.2; u += gap) {
      if (open.some(o => u > o.u[0] - 0.12 && u < o.u[1] + 0.12 && y > o.v[0] * COURSE - 0.1 && y < o.v[1] * COURSE + 0.1)) continue
      const t = when(u, y)
      if (t < NEVER) hole(mad(mad(mad(w.O, w.A, u), Y, y), w.W, -T / 2), w.W, t, size, fine)
    }
  }
  /** The same along the walls inside: first the one that carries, then those that stand against it. */
  const across = (y: number, t: number, high = (_z: number) => 9) => {
    const drill = (p: Vec3, out: Vec3, late: number) => { for (const v of [0.4, 0.95, 1.5]) if (v < high(p[2])) hole([p[0], y + v, p[2]], out, t + late, 1, 0.3) }
    const free = (v: number, doors: readonly (readonly [number, number, ...number[]])[]) => doors.every(d => v < d[0] - 0.1 || v > d[1] + 0.1)
    // upstairs there are only the chimney and the beam
    if (y === F1) { for (let x = STACK[0] + 0.3; x < STACK[2]; x += 0.5) drill([x, 0, (STACK[1] + STACK[3]) / 2], Z, 0.09 + Math.abs(x) * 0.012); for (let x = BEAM.x + 0.4; x < HX - T - 0.1; x += 0.62) hole([x, (y + BEAM.low + F2 - SLAB) / 2, (BEAM.z0 + BEAM.z1) / 2], Z, t + 0.09 + Math.abs(x) * 0.012, 1, 0.3); return }
    // under the roof only the thick wall beside the chimney
    if (y === F2) { for (let x = STACK[2] + 0.3; x < HX - T - 0.4; x += 0.62) if (free(x, [THICK.door as [number, number, number]])) drill([x, 0, (THICK.z0 + THICK.z1) / 2], Z, 0.09 + Math.abs(x) * 0.012); return }
    for (let x = T - HX + 0.3; x < (y === G ? FLUE[2] : HX - T) - 0.1; x += 0.62) if (free(x, [y === G ? THROUGH.study : CELLAR_DOOR])) drill([x, 0, (CORE.z0 + CORE.z1) / 2], Z, 0.09 + Math.abs(x) * 0.012)
    if (y === G) for (let z = I0 + 0.3; z < SPINE.z1 - 0.1; z += 0.62) if (free(z, [SPINE.door])) drill([(SPINE.x0 + SPINE.x1) / 2, 0, z], X, (I1 - z) * 0.022)
  }
  /** loads each of these pieces in its middle, or where `at` says */
  const raze = (ids: number[], out: Vec3 | ((c: Vec3) => Vec3), when: (c: Vec3) => number, size: number, fine = 0.24, at = (c: Vec3) => c) => {
    const marks: Vec3[] = []
    for (const id of ids) {
      const q = b.pieces[id], p = at(q.com), t = FIRE + when(p)
      if (q.fixed || t > NEVER || (hit.get(id)?.time ?? 1e9) < t) continue
      hit.set(id, { p, out: typeof out === 'function' ? out(q.com) : out, time: t, size, fine })
      if (marks.some(m => Math.hypot(...sub(m, p)) < 0.45)) continue
      marks.push(p)
      blasts.push({ time: t, pos: p, charge: size * 0.55, out: hit.get(id)!.out })
    }
  }
  /** Parts the house along a plane: small charges in the concrete that crosses it, all else there was sawn through. */
  const part = (n: Vec3, d: number, where: (c: Vec3) => boolean, when: (c: Vec3) => number, wide = 0) => {
    const crosses = (q: { verts: Vec3[]; com: Vec3 }) => { const s = q.verts.map(v => dot(v, n)); return Math.min(...s) < d + wide - 0.01 && Math.max(...s) > d - wide + 0.01 && where(q.com) }
    const cast = [...b.walls, ...b.slabs], solid = new Set([...cast, ...b.plinth])
    // a whole strip is thrown clear of the gap, to the front and the back
    const out = (c: Vec3): Vec3 => (!wide ? n : c[2] > I1 ? Z : c[2] < I0 ? [0, 0, -1] : n)
    raze(cast.filter(id => crosses(b.pieces[id])), out, when, wide ? 0.7 : 0.3, 0.3, c => (wide ? c : mad(c, n, d - dot(c, n))))
    b.pieces.forEach((q, i) => {
      const t = i && !solid.has(i) && !q.fixed && !q.host && crosses(q) ? FIRE + when(q.com) : 1e9
      if (t < (q.blast?.[3] ?? NEVER)) q.blast = [...mul(n, dot(q.com, n) > d ? 0.4 : -0.4), t]
    })
  }
  /** Sawn through, concrete still stands on itself but no longer holds on. */
  const saw = (n: Vec3, d: number, where: (c: Vec3) => boolean, time: number) => {
    for (const id of b.walls) {
      const q = b.pieces[id], s = q.verts.map(v => dot(v, n))
      if (!q.fixed && !hit.has(id) && Math.min(...s) < d && Math.max(...s) > d && where(q.com)) q.blast = [0, 0, 0, FIRE + time]
    }
  }
  /** One charge in the corner of the garage, at the foot of the passage. Behind the wall is the workshop: all of it flies
   *  out into the passage and the hall. */
  const garage = (time: number) => {
    const p: Vec3 = [CORNER.x0 + 0.05, 2.12, -1.84], out = norm([1, 0.12, -0.45]), t = FIRE + time
    blasts.push({ time: t, pos: [CORNER.x1 - 0.015, p[1], p[2]], charge: 0.55, out })
    for (const id of b.corner) {
      const q = b.pieces[id], d = sub(q.com, p)
      if (Math.hypot(d[1], d[2]) > 0.46) continue
      q.fixed = false
      if (q.stuff === stuffId('tile')) q.blast = [2 + 3 * r(), 1 + r(), -1.5 * r(), t]
      else hit.set(id, { p, out, time: t, size: 0.8, fine: 0.13 })
    }
  }
  /** A charge that stands free in a room: whatever is in there flies away from it, partitions beside it go to pieces. The
   *  concrete does not mind. To be called when the walls have burst. */
  const broken = new Set<number>(), thrown = new Map<number, number>()
  const goods = [GLASS, ...(['wood', 'cloth', 'sheet', 'hung'] as const).map(stuffId)], ROOM = 3.4
  const bomb = (p: Vec3, time: number, size: number, [x0, z0, x1, z1]: Rect, [low, high]: P2 = [F1 - 0.05, F2], reach = 1.25) => {
    blasts.push({ time, pos: p, charge: size, open: true })
    const thin = stuffId('partition'), keep = new Set([...b.walls, ...b.slabs, ...b.plinth, ...b.corner]), n = b.pieces.length
    for (let id = 1; id < n; id++) {
      const q = b.pieces[id], d = sub(q.com, p), l = Math.hypot(...d), late = time + 0.002 + l * 0.012
      if (l > ROOM || q.fixed || q.host || q.from || keep.has(id) || q.com[1] < low || q.com[1] > high || q.com[0] < x0 || q.com[0] > x1 || q.com[2] < z0 || q.com[2] > z1 || (q.blast && q.blast[3] < late && !thrown.has(id))) continue
      const push = (c: Vec3, k: number): Vec3 => { const e = sub(c, p), m = Math.hypot(...e); return add(mul(e, (size * k) / Math.max(0.15, m) / (1 + (m / 0.8) ** 2)), [(r() - 0.5) * 1.4, r() * 1.2, (r() - 0.5) * 1.4]) }
      if (q.stuff === thin) {
        if (l > reach || broken.has(id)) continue
        broken.add(id)
        q.blast = [...push(q.com, 7), late]
        b.shatter(id, r, c => 0.07 + 0.13 * Math.hypot(...sub(c, p)), c => push(c, 8 + 9 * r()))
      } else if (goods.includes(q.stuff) || (q.radius < 0.7 && l < 2.1)) {
        const [x, y, z] = q.com, near = 0.12 + 0.5 * q.radius
        let v = push(q.com, (5 + 5 * r()) / (1 + q.radius))
        if (goods.includes(q.stuff)) {
          const k = (size * (5 + 4 * r())) / (1 + q.radius) / (1 + (l / 1.7) ** 2), flat = Math.max(0.2, Math.hypot(d[0], d[2]))
          // a charge hangs above most things: its blast comes back from the floor and takes them along
          const up = y > high - 0.45 ? -0.3 : Math.max(d[1] / Math.max(0.15, l), 0.3 + 0.25 * r())
          v = [(d[0] / flat) * k + (r() - 0.5) * 0.8, up * k, (d[2] / flat) * k + (r() - 0.5) * 0.8]
        }
        // of several charges the one counts that throws it farthest
        const speed = Math.hypot(...v)
        if (speed < 1.5 * (thrown.get(id) ?? 0)) continue
        thrown.set(id, speed)
        // what hangs on a wall is thrown back by it
        if (x < x0 + near) v[0] = Math.abs(v[0]) + r(); else if (x > x1 - near) v[0] = -Math.abs(v[0]) - r()
        if (z < z0 + near) v[2] = Math.abs(v[2]) + r(); else if (z > z1 - near) v[2] = -Math.abs(v[2]) - r()
        q.blast = [...v, late]
      }
    }
  }
  /** Opens a roof above a charge: rafters, boards and tiles are thrown upwards and away from it. */
  const lift = (p: Vec3, time: number, size: number, reach = 2.5) => {
    const of = (['timber', 'pantile', 'tile'] as const).map(stuffId)
    for (const q of b.pieces) {
      const d = sub(q.com, p), l = Math.hypot(...d), late = time + 0.008 + l * 0.01
      if (l > reach || d[1] < 0.3 || q.fixed || !of.includes(q.stuff) || (q.blast && q.blast[3] < late)) continue
      const v = (size * (5 + 5 * r())) / (1 + (l / 2) ** 2)
      q.blast = [(d[0] / l) * v + (r() - 0.5) * 1.5, (d[1] / l) * v + 1 + 2 * r(), (d[2] / l) * v + (r() - 0.5) * 1.5, late]
    }
  }
  const TWO = [0.42, 1, 1.58], ROWS1 = [0.38, 0.82, 1.28, 1.75], ALL = [...ROWS1, 2.2, 2.6]
  // the rooms at the back stand on the slope and get their own
  const { x0, x1, z, z1, y } = EXT
  const round = (v: number[], t: number, wave = (_x: number) => 0) => {
    wall({ O: [x1, y, z1], A: [0, 0, -1], W: X }, z1 - z, v, 0.6, [], u => t + u * 0.02 + wave(x1), 0.8, 0.29)
    wall({ O: [x1, y, z], A: [-1, 0, 0], W: [0, 0, -1] }, x1 - x0, v, 0.6, [], u => t + 0.06 + u * 0.02 + wave(x1 - u), 0.8, 0.29)
    wall({ O: [x0, y, z], A: Z, W: [-1, 0, 0] }, z1 - z, v, 0.6, [], u => t + 0.16 - u * 0.02 + wave(x0), 0.8, 0.29)
  }
  /** its corners are cut, or it would come down as a box and stay one */
  const corners = (t: number, wave = (_x: number) => 0) => { for (const [x, out] of [[x1 - T / 2, 1], [x0 + T / 2, -1]]) for (let v = 1.5; v < 4.2; v += 0.36) hole([x, y + v, z + T / 2], [out * 0.7, 0, -0.7], t + v * 0.03 + wave(x), 0.9) }
  const up = [0.4, 0.85, 1.3].map(v => F1 - G + v)
  const down = (t: number) => {
    // cellar first, out of sight
    across(CELLAR, t)
    // ground floor: all of it within half a second, so that the storeys above drop in one piece
    wall(WALLS.front, 2 * HX, TWO, 0.86, OPEN.front, u => t + 0.08 + u * 0.024)
    wall(WALLS.east, D, TWO, 0.86, OPEN.east, u => t + 0.2 + u * 0.026)
    wall(WALLS.west, D, TWO, 0.86, OPEN.west, u => t + 0.2 + (D - u) * 0.026, 1, 0.24)
    across(G, t + 0.18)
    wall(WALLS.back, 2 * HX, TWO, 0.86, OPEN.back, u => t + 0.44 + Math.abs(u - HX) * 0.01, 1, 0.32)
    round([0.35, 0.75, 1.15], t + 0.46)
    corners(t + 0.72)
    round([2.1, 2.5], t + 1.16)
    // first floor, just before the falling block meets the ground
    wall(WALLS.front, 2 * HX, up, 0.66, OPEN.front, u => t + 1.1 + u * 0.016, 0.9)
    wall(WALLS.east, D, up, 0.66, OPEN.east, u => t + 1.2 + u * 0.02, 0.9)
    wall(WALLS.west, D, up, 0.66, OPEN.west, u => t + 1.2 + (D - u) * 0.02, 0.9, 0.24)
    across(F1, t + 1.2)
  }
  const plan: Record<string, () => void> = {
    /** A wave from the front to the back below each floor, the lower storey half a second ahead. */
    drop() { down(0) },
    /** One room after another, then what is under the roof, the garage and the gate, and when nothing is left in it the house. */
    all() {
      ROOMS.forEach(({ free, walls }, i) => { for (const [t, x, y, z, out] of walls) hole([x, y, z], out, INWARDS[i] + t - free[0][0], 1.3) })
      for (const [t, x, y, z, out] of [
        [1.03, 4.8, F2 + 0.6, -5.3, X], [1, 2.1, F2 + 0.55, -8.5, [0, 0, -1]], [1.15, -4.8, F2 + 0.5, -5, [-1, 0, 0]], [1.12, -2.4, F2 + 0.5, -8.5, [0, 0, -1]],
        [1.35, -4.8, F2 + 0.55, -2.2, [-1, 0, 0]], [1.47, 4.8, F2 + 0.6, -2.3, X], [1.07, 4.8, F2 + 0.5, -9, X], [1.08, 2.4, F2 + 0.6, -11.17, [0, 0, -1]],
      ] as [number, number, number, number, Vec3][]) hole([x, y, z], out, t, 1.5)
      // the chimney goes with the last of them
      raze(b.walls.filter(id => { const c = b.pieces[id].com; return c[1] > F2 + 1.4 && c[0] > STACK[0] && c[0] < STACK[2] && c[2] > STACK[1] && c[2] < STACK[3] }), c => norm([c[0], 0.3, c[2] - (STACK[1] + STACK[3]) / 2]), c => 1.5 + (c[1] - F2) * 0.015, 0.8, 0.3)
      // the garage from the back to the street
      const late = (z: number) => 1.64 + (z + 3.2) * 0.026, { x0, x1, z0, z1 } = GARAGE
      garage(1.63)
      for (let z = 7.1; z > -1.9; z -= 0.72) for (const y of z > 2.5 ? [0.6, 1.6, 2.75, 4.35] : [2.75, 4.35]) hole([x1 - 0.1, y, z], X, late(z), 1, 0.24)
      for (let z = 7.2; z > -3; z -= 0.8) for (const y of z > 2 ? [0.6, 1.7, 3.1] : [1.6, 3.1]) hole([x0 + 0.06, y, z], [-1, 0, 0], late(z), 1, 0.24)
      for (const [x, y] of [[-10.1, 0.7], [-10.1, 1.7], [-7.3, 0.7], [-7.3, 1.7], [-9.9, 2.9], [-9.1, 2.9], [-8.3, 2.9], [-7.5, 2.9], [-9.4, 3.8], [-8.5, 3.9], [-7.5, 4.25]]) hole([x, y, z1 - 0.2], Z, late(z1), 1.1)
      for (const [y, z] of [[2.4, -2.5], [3.5, -2.3], [3.6, -2.9]]) hole([HALL.left - 0.1, y, z], X, late(z), 0.9)
      for (const x of [-9.8, -8.9]) hole([x, 3.8, z0 + 0.08], [0, 0, -1], late(z0), 0.9)
      // the rendered wall of the gate
      for (const z of [7.3, 6.5, 5.7]) for (const y of [0.5, 1.3, 2.1]) hole([7.77, y, z], X, 2.03 + (7.7 - z) * 0.02, 0.9)
      down(1.9)
    },
    /** The same with charges in the rooms of the first floor: bedroom, bathroom, kitchen, dining room, living room. */
    rooms() {
      plan.drop()
      for (const { walls } of ROOMS) for (const [t, x, y, z, out] of walls) hole([x, y, z], out, t - FIRE, 1.1)
    },
    /** A wedge is taken out of the foot, as when felling a tree: high in front, nothing at the back. */
    tip() {
      const high = (back: number) => 3.1 * (1 - back / 9.8)
      part(Z, EXT.z1 - 0.15, c => c[0] > -0.4 && c[1] > COURT, () => 0)
      raze(b.plinth, Z, c => 0.05 + Math.abs(c[0]) * 0.015, 0.7)
      // the front of the floor goes with it, so that the edge drops to the terrace
      raze(b.slabs, Y, c => (c[1] < G && c[2] > -3.6 ? 0.08 - c[2] * 0.02 : NEVER), 0.5)
      across(CELLAR, 0, z => (z > -5.5 ? 9 : 0))
      wall(WALLS.front, 2 * HX, ALL, 0.62, OPEN.front, u => 0.1 + Math.abs(u - HX) * 0.015)
      across(G, 0.15, z => high(-z))
      wall(WALLS.east, D, ALL, 0.66, OPEN.east, (u, v) => (v < high(u) ? 0.15 + u * 0.05 : NEVER))
      wall(WALLS.west, D, ALL, 0.66, OPEN.west, (u, v) => (v < high(D - u) ? 0.15 + (D - u) * 0.05 : NEVER), 1, 0.24)
      // a second, smaller one above it while the house leans
      wall(WALLS.front, 2 * HX, up, 0.62, OPEN.front, u => 0.55 + Math.abs(u - HX) * 0.01)
      wall(WALLS.east, D, up, 0.66, OPEN.east, (u, v) => (v - up[0] < 1.3 - u * 0.25 ? 0.6 : NEVER))
      wall(WALLS.west, D, up, 0.66, OPEN.west, (u, v) => (v - up[0] < 1.3 - (D - u) * 0.25 ? 0.6 : NEVER), 1, 0.24)
      across(F1, 0.55, z => 1.8 + z * 0.25)
      // the hinge
      wall(WALLS.back, 2 * HX, [0.38], 0.66, OPEN.back, () => 1.1, 0.8)
      // leaning far enough, the upper storey is cut off at the back and slides over the edge
      wall(WALLS.back, 2 * HX, up, 0.66, OPEN.back, u => 3.3 + Math.abs(u - HX) * 0.01, 0.9, 0.3)
      wall(WALLS.east, D, up, 0.66, OPEN.east, (u, v) => (v - up[0] < 1.3 - u * 0.25 ? NEVER : 3.3 - u * 0.03), 0.9)
      wall(WALLS.west, D, up, 0.66, OPEN.west, (u, v) => (v - up[0] < 1.3 - (D - u) * 0.25 ? NEVER : 3.3 - (D - u) * 0.03), 0.9, 0.24)
      across(F1, 3.1, z => (1.8 + z * 0.25 < 0.4 ? 9 : 0))
      round([0.35, 0.75, 1.15], 3)
      corners(3.2)
      round([2.1, 2.5], 3.7)
    },
    /** A strip beside the middle wall goes from the ridge to the cellar. Then both halves lose their outer side, on two
     *  floors, and turn outwards over what is left standing beside the gap, sawn through at its foot. */
    split() {
      const mid = -0.42, half = 0.22, far = (x: number) => Math.abs(x - mid) - half
      const foot = (x: number) => (far(x) - 0.7) * 1.3, upper = (x: number) => (far(x) - 2.2) * 0.8
      part(Z, EXT.z1 - 0.15, c => c[0] > -0.4 && c[1] > COURT, () => 0)
      part(X, mid, c => c[2] < 1 && c[1] > TERRACE && !(c[1] > F2 && c[0] > STACK[0] && c[2] > STACK[1] - 0.1 && c[2] < STACK[3] + 0.1), c => (RIDGE - c[1]) * 0.02, half)
      const sides = (v: number[], t: number, high: (x: number) => number) => {
        const v0 = v === ALL ? 0 : up[0] - 0.4
        wall(WALLS.front, 2 * HX, v, 0.62, OPEN.front, (u, y) => (y - v0 < high(u - HX) ? t + 0.2 - far(u - HX) * 0.03 : NEVER))
        wall(WALLS.back, 2 * HX, v, 0.66, OPEN.back, (u, y) => (y - v0 < high(HX - u) ? t + 0.2 - far(HX - u) * 0.03 : NEVER), 1, 0.3)
        wall(WALLS.east, D, v, 0.66, OPEN.east, () => t)
        wall(WALLS.west, D, v, 0.66, OPEN.west, () => t, 1, 0.24)
      }
      sides(ALL, 0.5, foot)
      sides(up, 0.95, upper)
      saw(Y, G + 0.35, c => far(c[0]) < 2.2, 0.45)
      round([0.35, 0.75, 1.15], 4.1)
      corners(4.3)
      round([2.1, 2.5], 4.8)
      garage(0)
    },
    /** The core goes on all floors; then front and back from the middle to the corners, the sides last. */
    fold() {
      const mid = (MID[0] + MID[1]) / 2, late = (x: number) => 0.45 + Math.abs(x - mid) * 0.13
      for (const f of [CELLAR, G, F1, F2]) across(f, (f - CELLAR) * 0.02)
      part(X, mid, c => c[1] > G - 0.4 && c[2] < 1, c => 0.12 + (c[1] - G) * 0.02)
      for (const [v, t] of [[ROWS1, 0], [up, 0.3]] as [number[], number][]) {
        wall(WALLS.front, 2 * HX, v, 0.64, OPEN.front, u => t + late(u - HX))
        wall(WALLS.back, 2 * HX, v, 0.66, OPEN.back, u => t + late(HX - u), 1, 0.3)
      }
      wall(WALLS.east, D, ROWS1.slice(0, 2), 0.66, OPEN.east, () => 1.35, 0.8)
      wall(WALLS.west, D, ROWS1.slice(0, 2), 0.66, OPEN.west, () => 1.25, 0.8, 0.24)
      round([0.35, 0.75, 1.15], 0.6, x => Math.abs(x - mid) * 0.13)
      corners(0.9)
      round([2.1, 2.5], 1.5)
    },
    /** From the left wall to the right one in two seconds, on both floors. */
    wave() {
      const wave = (x: number) => (x + HX) * 0.2
      for (const [v, t] of [[ROWS1, 0], [up, 0.4]] as [number[], number][]) {
        wall(WALLS.west, D, v, 0.66, OPEN.west, u => t + u * 0.01, 1, 0.24)
        wall(WALLS.front, 2 * HX, v, 0.64, OPEN.front, u => t + wave(u - HX))
        wall(WALLS.back, 2 * HX, v, 0.66, OPEN.back, u => t + wave(HX - u), 1, 0.3)
        wall(WALLS.east, D, v, 0.66, OPEN.east, u => t + wave(HX) + u * 0.01)
      }
      for (const f of [CELLAR, G, F1]) across(f, wave(MID[0]) + (f === F1 ? 0.4 : 0))
      round([0.35, 0.75, 1.15], 0.1, wave)
      corners(0.4, wave)
      round([2.1, 2.5], 0.7, wave)
    },
    /** The upper storey first; each one below when the load lands on it. */
    top() {
      const storey = (v: number[], t: number, size: number) => {
        wall(WALLS.front, 2 * HX, v, 0.64, OPEN.front, u => t + Math.abs(u - HX) * 0.015, size)
        wall(WALLS.east, D, v, 0.66, OPEN.east, u => t + 0.05 + u * 0.01, size)
        wall(WALLS.west, D, v, 0.66, OPEN.west, u => t + 0.05 + (D - u) * 0.01, size, 0.24)
        wall(WALLS.back, 2 * HX, v, 0.66, OPEN.back, u => t + 0.1 + Math.abs(u - HX) * 0.01, size, 0.3)
      }
      storey([...up, F1 - G + 1.8, F1 - G + 2.2], 0, 1)
      across(F1, 0)
      round([0.35, 0.75, 1.15], 0.1)
      corners(0.3)
      round([2.1, 2.5], 0.7)
      storey(ROWS1, 1.15, 1)
      across(G, 1.15)
      across(CELLAR, 1.9)
      raze(b.plinth, Z, c => 1.95 + Math.abs(c[0]) * 0.015, 0.7)
    },
  }
  ;(plan[pattern] ?? plan.drop)()
  burst()
  if (pattern === 'rooms') for (const { room, free } of ROOMS) for (const [t, x, y, z, size] of free) bomb([x, y, z], t, size, room)
  if (pattern === 'all') {
    ROOMS.forEach(({ room, free }, i) => { for (const [t, x, y, z, size] of free) bomb([x, y, z], FIRE + INWARDS[i] + t - free[0][0], size * 1.25, room) })
    for (const { room, y: [low, high], free } of EVERYWHERE) for (const [t, x, y, z, size] of free) {
      bomb([x, y, z], FIRE + t, size, room, [low, high], 2)
      if (high !== F1 - SLAB) lift([x, y, z], FIRE + t, size)
    }
  }
  shock()
  jolt()
  return blasts.sort((a, b) => a.time - b.time)
}

/** The house as it stands, for pictures of it: its mesh in place, in the vertex layout of `MeshWriter`. */
export function untouched(rolls = 14) {
  const b = new Untouched(23)
  b.rolls = rolls
  assemble(b)
  const mesh = b.mesh.finish(), f = new Float32Array(mesh.vertices), u = new Uint32Array(mesh.vertices)
  for (let o = 0; o < f.length; o += 8) { const c = b.pieces[u[o + 3]].com; f[o] += c[0]; f[o + 1] += c[1]; f[o + 2] += c[2] }
  return { ...mesh, plates: b.plates }
}

/** The bit of the garage that can be blown out: blocks below the render, cream outside and white in the workshop. */
function corner(b: Site) {
  const { x0, x1, y0, y1, z0, z1 } = CORNER, cream: Skin = render([0.941, 0.863, 0.737]), h = (TERRACE - NICHE) / 3
  b.corner = b.panel({ at: [(x0 + x1) / 2, y0, z1], u: [0, 0, -1], v: Y, size: [z1 - z0, y1 - y0, x1 - x0], stuff: 'block', grain: 0.21, detail: 0.08, fixed: () => true, front: cream, edge: cream, back: render([0.98, 0.973, 0.957]) })
  for (const [k, a, e] of [[2, -1.77, -1.47], [1, z0, -1.77]]) {
    const id = b.box(x1, x1 + 0.012, y0 + k * h, y0 + k * h + 0.1, a, e, 'tile', { mat: MAT.PLASTER, tint: [0.361, 0.227, 0.188] })
    b.pieces[id].fixed = true
    b.corner.push(id)
  }
}

/** The parts of the house in the order they are made. */
const MAKERS: Record<string, (b: Site) => void> = { cellar, shell, floors, extension, attics, covering, chimney, rooms, gatehouse, terrace, bush, corner, firstFloor, secondFloor, groundFloor }
function assemble(b: Site): Part[] {
  return Object.entries(MAKERS).map(([name, make]) => { const from = b.pieces.length; make(b); return { name, from, to: b.pieces.length } })
}

function build(pattern = 'drop'): Model {
  const b = new Site(23)
  // a car gets through blockwork, but not through reinforced concrete
  if (pattern === 'car') b.walling = 'block'
  // halves that lean apart and a house that tips over have to hold together while they turn
  if (pattern === 'tip' || pattern === 'split') b.walling = 'cast'
  const parts = assemble(b)
  if (pattern === 'grow') { const built = b.finish(); return { built, blasts: [], growth: grow(built, parts) } }
  if (pattern === 'all') annexe(b)
  const how = pattern === 'car' ? { ...stunt(b), blasts: [] } : { blasts: charge(b, pattern) }
  return { built: b.finish(), ...how }
}

export const hillsideScene: Demolition = {
  id: 'hillside',
  name: 'Orange House',
  blurb: 'A family home on a slope, dropped into its own cellar',
  seconds: 17,
  look: { sky: 'dusk', skyTurn: 0, rooms: 'dusk' },
  patterns: [
    { id: 'drop', name: 'Straight down', blurb: 'The foot goes first, the house drops into its cellar' },
    { id: 'rooms', name: 'Room by room', blurb: 'Straight down, with one charge after another in the rooms of the first floor' },
    { id: 'tip', name: 'Tip forward', blurb: 'A wedge out of the front, and it falls towards the street' },
    { id: 'split', name: 'Split in half', blurb: 'One cut from ridge to cellar, the halves lean apart; one more charge takes a corner of the garage' },
    { id: 'fold', name: 'Fold inwards', blurb: 'The core sinks and pulls the walls in after it' },
    { id: 'wave', name: 'Side to side wave', blurb: 'From the left wall to the right in two seconds' },
    { id: 'top', name: 'From the top down', blurb: 'The upper floor first, then each one below' },
    { id: 'all', name: 'Everything explodes', blurb: 'Every room on every floor, the garage and the gate, and then the house itself', razes: true },
    { id: 'car', name: 'Car', blurb: 'No charges: a car jumps off a ramp into the kitchen', film: [[0, 'Meadow'], [1.35, 'Street'], [4.4, 'Above'], [8.2, 'Yard'], [11, 'Street']], lane: true, views: { Meadow: { eye: [5.8, 3.5, 43], target: [-1.6, 3.9, 20], fov: 0.86 } }, engine: motor },
    { id: 'grow', name: 'From the ground up', blurb: 'No charges and nothing falls: the house puts itself up, storey by storey', film: [[0, 'Street'], [3.4, 'Above'], [7, 'Yard'], [10.6, 'Above'], [14.6, 'Street']] },
  ],
  views: {
    Street: { eye: [12, 3, 24.6], target: [1.4, 5.1, 2.2], fov: 0.86 },
    Gate: { eye: [7.6, 1.7, 18.5], target: [0.2, 6.4, 0], fov: 0.66 },
    Yard: { eye: [-4.7, 1.55, 11.4], target: [0.9, 5.9, 0], fov: 1.04 },
    Above: { eye: [19, 21, 23], target: [0, 3.6, -2.5], fov: 0.62 },
    Garden: { eye: [8.1, 13.6, -25], target: [1.4, 7.2, -8], fov: 0.92 },
    Meadow: { eye: [15, 5, 29.5], target: [0, 5, 2], fov: 0.79 },
    Kitchen: { eye: [-0.62, 5.42, -5.35], target: [-2.6, 4.75, -7.6], fov: 1.2 },
    'Living room': { eye: [2.62, 5.42, -5.05], target: [0.9, 4.7, -7.6], fov: 1.2 },
    'Ground floor': { eye: [4.6, 5.42, -5.55], target: [0, 4.85, -5.9], fov: 1.15 },
    'Back door': { eye: [2.39, 8.53, -13.1], target: [2.6, 7.64, -10.5], fov: 1.18 },
    'First floor': { eye: [1.68, 8.42, -3.72], target: [2.48, 7.88, -0.95], fov: 1.25 },
    'Second floor': { eye: [-1.72, 11.45, -8.05], target: [-0.6, 10.75, -5.2], fov: 1.25 },
    Workshop: { eye: [-7.72, 3.4, -1.75], target: [-8.75, 2.3, 2.6], fov: 1.2 },
    Garage: { eye: [-9.3, 1.66, 9.6], target: [-8.72, 1.45, 4], fov: 1.0 },
  },
  film: [[0, 'Street'], [1.3, 'Living room'], [1.98, 'Gate'], [4.4, 'Street'], [7, 'Above'], [10.4, 'Yard'], [12.8, 'Garden'], [14.8, 'Street']],
  dust: { min: [-30, -0.3, -30], cells: [224, 88, 184], cell: 0.27, wind: [0.6, 0, -1.8], albedo: [0.66, 0.6, 0.545], rooms: POTTERY, rough: 1, gloom: 0.7, tuning: { swirl: 0.34, stir: 0.4, warmth: 2.4, emitDrag: 4, crowd: 0.7, fallout: 0.05, clumps: 1.5 } },
  fallout: { from: [-4, -3], to: [4, -3], start: 2.6, lasts: 9, reach: 15, strength: 0.75 },
  place: { kind: 'hillside', clear: { x: 9, z: 12 } },
  earth,
  // from the far side of the neighbour's house to this side of the pottery
  section: { lo: [-10.2, -1.7, PLOT.z0 + 0.2], hi: [27, 60, 9.3], ground: bed },
  build: (_, pattern) => build(pattern),
  solver: ({ marks }) => ({ quiet: 1.6, calm: 0.1, eject: marks ? 24 : 8, settle: 320, define: { STAND: 0.98, SPRAY: 0.5, GRIT: 0.62, SHARP: 9 }, ...(marks && { movers: drive(marks) }) }),
}

