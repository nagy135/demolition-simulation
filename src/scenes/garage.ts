import { Nearest, divide } from '../build/fit'
import { X, Y, Z, tile, type P2, type Rect, type Wall } from '../build/mason'
import { stuffId, type StuffName } from '../build/stuff'
import { MAT, type Vec3 } from '../contracts'
import { mad, sub } from '../math'
import { toHalf, type Surface } from '../mesh'
import { pottery } from '../props/home'
import { END, POST } from '../props/home/parking'
import { BAND, CORNER, GARAGE, HALL, HOUSE, NICHE, PARKING, PATIO, TERRACE, WINDOWS, WORKSHOP, garageRoof } from '../props/home/plan'
import type { Site } from './hillside'

// The long building on the left with the garage and the pottery in it, in pieces. It stands among the surroundings in most demolitions; this is
// the same building for the one that takes it along. What is in it is drawn by the same code and divided among its bodies.

const { x0, x1, z0, z1 } = GARAGE, { x0: W, x1: E, z0: S, pit, store } = WORKSHOP, { y: FLOOR, z0: BACK, z1: N, door } = PARKING
/** where the terrace ends in front of it */
const EDGE = 2.41
/** lower side of the roof, its thickness, and how far it reaches */
const under = (x: number) => garageRoof(x) + 0.005, DECK = 0.24, SLOPE = garageRoof(1) - garageRoof(0)
const paint = (mat: number, hex: number): Surface => ({ mat, tint: [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255], rand: 0.5 })
const cream = paint(MAT.RENDER, 0xf0dcbc), white = paint(MAT.RENDER, 0xfaf8f4), clay = paint(MAT.RENDER, 0xe6bd98), brick = paint(MAT.CLINKER, 0xffffff), dark = paint(MAT.METAL, 0x2c2b2d), boards = paint(MAT.WOOD, 0xa0603f), ceiling = paint(MAT.GLOW, 0x282726)
const FRAME: Vec3 = [0.478, 0.247, 0.157]

export function annexe(b: Site) {
  const first = b.pieces.length
  /** part of the ground, for what stands on it to hold on to */
  const foot = (a: number, e: number, y: number, c: number, d: number) => { b.prism([[a, y - 0.3], [e, y - 0.3], [e, y], [a, y]], [0, 0, 0], X, Y, Z, c, d, 'concrete', b.next(), undefined, true) }
  /** beam on a wall along the building, its upper side as steep as the roof */
  const plate = (a: number, e: number, y: number, c: number, d: number, out: Surface, left: Surface) => {
    const n = Math.ceil((d - c) / 1.3), g = b.next()
    for (let i = 0; i < n; i++) b.prism([[a, y], [e, y], [e, under(e)], [a, under(a)]], [0, 0, 0], X, Y, Z, c + ((d - c) * i) / n, c + ((d - c) * (i + 1)) / n, 'timber', g, k => (k === 3 || (!k && !i) ? out : k === 5 || (k === 1 && i + 1 === n) ? left : boards))
  }
  const banded = (c: Vec3) => (c[1] > BAND[0] && c[1] < BAND[1] ? brick : cream), inside = () => white
  const look = (foot: number) => ({ out: banded, inside, marks: { u: [], v: BAND.map(y => y - foot) } })

  // towards the terrace, with the windows; its foot is hidden behind the terrace
  const panes = WINDOWS.z.map((z): P2 => [z - WINDOWS.half, z + WINDOWS.half]), sill = BAND[0] + 0.06, top = garageRoof(E) - 0.13
  const east: Wall = { O: [x1, 0, N], A: [0, 0, -1], W: X }
  b.wall(east, { ...look(0), size: [N - HALL.front, top], t: x1 - E, grain: 0.5, holes: [[N - EDGE, -1, 99, TERRACE], [N - CORNER.z1, -1, 99, CORNER.y1], ...panes.map(([a, e]): Rect => [N - e, sill, N - a, BAND[1]])], reveal: (u, v) => (u > N - HALL.front - 0.01 ? banded([0, v, 0]) : paint(MAT.PLASTER, 0x7a3f28)) })
  plate(E, x1, top, HALL.front, N, cream, white)
  foot(E, x1, 0, EDGE, N); foot(E, x1, TERRACE, CORNER.z1, EDGE); foot(E, x1, NICHE, HALL.front, CORNER.z1)
  for (const [a, e] of panes) for (let i = 0; i < 3; i++) {
    const w = (e - a) / 3
    b.window([x1 - 0.155, (sill + BAND[1]) / 2, a + (i + 0.5) * w], [w / 2, (BAND[1] - sill) / 2, 0.026], FRAME, [[0, 0, -1], Y, X])
  }
  // to the left
  const ledge = garageRoof(x0) - 0.1
  b.wall({ O: [x0, 0, store.z0], A: Z, W: [-1, 0, 0] }, { size: [N - store.z0, ledge], t: W - x0, grain: 0.5, holes: [[-1, -1, BACK - store.z0, pit]], out: () => cream, inside, reveal: () => cream })
  plate(x0, W, ledge, store.z0, N, white, cream)
  foot(x0, W, pit, store.z0, BACK); foot(x0, W, 0, BACK, N)
  // the frame under the studio stands on the floor of the garage; on its white beam the wall between the studio and the door
  for (const a of [W, E - POST.t]) for (const z of POST.z) foot(a, a + POST.t, FLOOR, z, z + POST.t)
  foot(W, E, pit, WORKSHOP.rail, BACK)
  b.wall({ O: [W, END.y, END.z], A: X, W: Z }, { size: [E - W, under(E)], t: END.z - WORKSHOP.z1, grain: 0.4, out: () => white, inside, trim: [[0, under(W) - END.y, -SLOPE, 1]], reveal: () => white })
  // the street front with the door
  b.wall({ O: [x0, 0, z1], A: X, W: Z }, { ...look(0), size: [x1 - x0, under(x1)], t: z1 - N, grain: 0.5, holes: [[door.x0 - x0, -1, door.x1 - x0, door.h]], trim: [[0, under(x0), -SLOPE, 1]], reveal: () => cream })
  foot(x0, x1, 0, N, z1)
  // the back above the patio, the wall between store and hall, and what is above the white door
  b.wall({ O: [store.x1, PATIO, z0], A: [-1, 0, 0], W: [0, 0, -1] }, { size: [store.x1 - x0, 1], t: store.z0 - z0, out: () => cream, inside, trim: [[0, under(store.x1) - PATIO, SLOPE, 1]], reveal: () => cream })
  foot(x0, store.x1, PATIO, z0, store.z0)
  b.wall({ O: [HALL.left, NICHE, S], A: [0, 0, -1], W: X }, { size: [S - z0, 4 - NICHE], t: HALL.left - store.x1, grain: 0.5, out: () => clay, inside, reveal: () => white })
  plate(store.x1, HALL.left, 4, z0, S, clay, white)
  foot(store.x1, HALL.left, NICHE, z0, S)
  const head = NICHE + WORKSHOP.door.h
  b.wall({ O: [E, head, HALL.front], A: [-1, 0, 0], W: [0, 0, -1] }, { size: [E - HALL.left, 1], t: S - HALL.front, grain: 0.4, out: () => clay, inside, trim: [[0, under(E) - head, SLOPE, 1]], reveal: () => clay })
  foot(HALL.left, WORKSHOP.door.x0, NICHE, HALL.front, S)
  b.prism([[HALL.left, NICHE], [WORKSHOP.door.x0, NICHE], [WORKSHOP.door.x0, head], [HALL.left, head]], [0, 0, 0], X, Y, Z, HALL.front, S, 'hollow', b.next(), k => (k === 1 ? white : clay))
  // ledge below the frosted glass
  foot(x1, -HOUSE.side - 0.005, NICHE + 2.18, z0 - 0.18, z0)

  // roof: panels that lie on the walls, tiles on top
  const roof: number[] = [], xs = [-10.87, -10.26, -9.28, -8.3, -7.16, -6.6, -6.04, -HOUSE.side - 0.03], back = [-3.6, -3.12, -1.975, -0.99, -0.02], front = Array.from({ length: 8 }, (_, i) => -0.02 + (7.82 * (i + 1)) / 8), zs = [...back, ...front, 8.61], g = b.next()
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
    const a = xs[i], e = xs[i + 1], c = zs[j], d = zs[j + 1], x = (a + e) / 2, z = (c + d) / 2
    if (x > -6.6 && z > -0.02) continue
    const room = x > -10.26 && z < 7.8 && (z > -1.975 ? x < -7.16 : x < -8.3 && z > -3.12)
    const id = b.prism([[a, under(a)], [e, under(e)], [e, under(e) + DECK], [a, under(a) + DECK]], [0, 0, 0], X, Y, Z, c, d, 'timber', g, k => (k === 2 ? (room ? ceiling : boards) : k === 4 || (k === 0 && !j) || (k === 1 && j + 2 === zs.length) || (k === 3 && (i + 2 === xs.length || (e === -6.6 && z > -0.02))) || (k === 5 && !i) ? dark : boards))
    hollow(id, 0.45)
    roof.push(id)
  }
  const l = Math.hypot(1, SLOPE), Q: Vec3 = [-1 / l, -SLOPE / l, 0], P: Vec3 = [-SLOPE / l, 1 / l, 0], O: Vec3 = mad([-5.33, under(-5.33) + DECK, 0], P, -0.0295), COVER = 0.305, GAUGE = 0.3386
  for (let j = 0; j < 17; j++) for (let k = 0; k < 40; k++) {
    const u = -3.61 + k * COVER, q = j * GAUGE
    if (j < 4 && k > 11) continue
    // the first row ends at the wall of the house, and only its looks go on inside
    const id = b.prism([[u + 0.0066, q + (j ? 0.0066 : 0.157)], [u + COVER - 0.0066, q + (j ? 0.0066 : 0.157)], [u + COVER - 0.0066, q + GAUGE - 0.0066], [u + 0.0066, q + GAUGE - 0.0066]], O, Z, Q, P, 0.03, 0.052, 'pantile', b.next())
    tile(b, id, u, q, O, Q, P, COVER, GAUGE, [0.353, 0.29, 0.267], [0.3, 0.27, 0.24], Z, MAT.CONCRETE, 0.2)
  }

  function hollow(id: number, fill: number) { const p = b.pieces[id]; p.mass *= fill; p.inertia = p.inertia.map(v => v * fill) }
  // What is inside. A piece never longer than this: it breaks there
  const LONG = 1.3, { loose, above, bodies } = pottery()
  for (const { box: [a, e, c, d, f, h], stuff, fill } of bodies) {
    const n = [e - a, d - c, h - f].map(s => Math.max(1, Math.ceil(s / LONG - 0.01))), g = b.next(), at = (p: number, q: number, n: number, i: number) => p + ((q - p) * i) / n
    for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) for (let k = 0; k < n[2]; k++) {
      const [l, r, lo, hi] = [at(a, e, n[0], i), at(a, e, n[0], i + 1), at(c, d, n[1], j), at(c, d, n[1], j + 1)]
      hollow(b.prism([[l, lo], [r, lo], [r, hi], [l, hi]], [0, 0, 0], X, Y, Z, at(f, h, n[2], k), at(f, h, n[2], k + 1), stuff as StuffName, g), fill)
    }
  }
  const PAN = stuffId('pantile'), among = (ids: number[]) => {
    const near = new Nearest(id => b.pieces[id])
    for (const id of ids) near.add(id)
    return (p: Vec3) => near.at(p) ?? ids.reduce((s, i) => (Math.hypot(...sub(b.pieces[i].com, p)) < Math.hypot(...sub(b.pieces[s].com, p)) ? i : s))
  }
  const all = [...b.corner]
  for (let i = first; i < b.pieces.length; i++) if (!b.pieces[i].fixed && b.pieces[i].stuff !== PAN) all.push(i)
  for (const [mesh, ids] of [[loose, all], [above, roof]] as const) for (const s of divide(mesh, among(ids), toHalf)) b.fix(s)
}
