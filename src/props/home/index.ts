import { VERTEX_STRIDE } from '../../contracts'
import { rng } from '../../math'
import { MAT, paint, Geo } from '../geo'
import { Forest } from '../nature'
import { DOORS, garage, gateway, terrace, yard } from './front'
import { sectional } from './parking'
import { first, gazebo, lawn, mast, tiers } from './garden'
import { Plot, apart, type Apart } from './kit'
import { back, court, left, passage, rockery } from './rear'
import { beyond, side } from './side'
import { beds, birdhouse, cages, climb, hut, shed, slopes } from './upper'
import { fill, vineyards, west } from './west'
import { PLOT, bed } from './plan'

export { BIRDS, parrot, type Bird } from './upper'
export { FIRST, PLOT, STEPS, TERRACE, bed, ground, land } from './plan'

/** Soil a hand below the surface, and where the ground drops the side of the higher part, so that no joint between two
 *  parts shows what lies behind the world. */
function soil(p: Plot) {
  const g = p.g, e = 0.3, nx = Math.ceil((PLOT.x1 - PLOT.x0) / e) + 2, nz = Math.ceil((PLOT.z1 - PLOT.z0) / e) + 2, X = (i: number) => PLOT.x0 + (i - 1) * e, Z = (j: number) => PLOT.z0 + (j - 1) * e
  const earth = paint(MAT.DIRT, 0xb09c84), wall = paint(MAT.CONCRETE, 0xb4a892), H = new Float32Array(nx * nz), house = (x: number, z: number) => Math.abs(x) < 5.6 && z < 0.3 && z > -9.3 || x > -0.4 && x < 5.6 && z <= -9.3 && z > -11.6
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = X(i), z = Z(j); if (house(x + e / 2, z + e / 2)) { H[j * nx + i] = NaN; continue } const q = [bed(x, z), bed(x + e, z), bed(x, z + e), bed(x + e, z + e), bed(x + e / 2, z + e / 2)], lo = Math.min(...q), up = Math.max(...q) - lo; H[j * nx + i] = (x > 7.5 && z > -0.5 ? Math.min(lo, 1.8) : lo) - (x > 12.3 || x < -9 ? 0.3 : 0.1) /* towards the neighbours the ground is uneven */ - (up < 0.5 ? up * 0.9 : 0) /* below the treads of stairs */ }
  g.rnd = 90
  const t = 0.12, drop = (q: number, o: number) => H[q] - H[o] > 0.12 // where the side is a wall of its own
  const rim = (o: number) => o % nx === 0 || o % nx === nx - 1 || o < nx || o >= nx * (nz - 1), cut = (q: number) => !rim(q) && [1, -1, nx, -nx].some(k => drop(q, q + k))
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const h = H[j * nx + i]; if (Number.isNaN(h)) continue
    const x = X(i), z = Z(j), side = (o: number, a: number, b: number, c: number, d: number) => {
      const k = H[o]; if (!(h - k > 0.001)) return
      if (h - k <= 0.12) { if (!rim(o) && !rim(j * nx + i)) g.quad(earth, a, k - 0.02, b, c, k - 0.02, d, c, h, d, a, h, b, 0.65); return }
      // Walls and risers stand on this line or just behind it, so the soil stays further back. Its ends meet the neighbours'.
      const m = h - k < 1 ? earth : wall, u = Math.sign(c - a), w = Math.sign(d - b), X = w * t, Z = u * -t, q = j * nx + i
      const end = (s: number) => { const n = s * (u + w * nx); return drop(o + n, o) ? t : drop(q, q + n) ? -t : 0 }, p = end(-1), e = end(1)
      const A = a + X - u * p, B = b + Z - w * p, C = c + X + u * e, D = d + Z + w * e
      g.quad(m, A, k - 0.35, B, C, k - 0.35, D, C, h + 0.03, D, A, h + 0.03, B, 0.6, 0.6, 0.85, 0.85)
      g.quad(earth, a, k - 0.3, b, c, k - 0.3, d, C, k - 0.3, D, A, k - 0.3, B, 0.5) // closes the slot, too deep to be seen as a ledge
    }
    const q = j * nx + i
    if (cut(q)) { const [a, b, c, d] = [-1, 1, -nx, nx].map(k => (drop(q, q + k) ? t : 0)); g.quad(earth, x + a, h, z + e - d, x + e - b, h, z + e - d, x + e - b, h, z + c, x + a, h, z + c, 0.7) }
    else if (i === 0 || H[q - 1] !== h || cut(q - 1)) { let n = 1; while (i + n < nx && H[q + n] === h && !cut(q + n)) n++; g.quad(earth, x, h, z + e, x + n * e, h, z + e, x + n * e, h, z, x, h, z, 0.7) }
    if (i + 1 < nx) side(j * nx + i + 1, x + e, z + e, x + e, z); if (i) side(j * nx + i - 1, x, z, x, z + e); if (j + 1 < nz) side((j + 1) * nx + i, x, z + e, x + e, z + e); if (j) side((j - 1) * nx + i, x + e, z, x, z)
  }
}

/** Everything around the orange house that stays, part by part from the street to the wood. What lies outside its walls
 *  belongs to `around`. */
export const PARTS: { place: 'gate' | 'garage' | 'side' | 'court' | 'lawn' | 'aviary' | 'hut' | 'around'; build: (p: Plot) => void }[] = [
  { place: 'gate', build: soil }, { place: 'gate', build: yard }, { place: 'gate', build: gateway }, { place: 'gate', build: terrace },
  { place: 'garage', build: garage }, { place: 'garage', build: passage }, { place: 'garage', build: left },
  { place: 'side', build: side },
  { place: 'court', build: back }, { place: 'court', build: court }, { place: 'court', build: rockery },
  { place: 'lawn', build: lawn }, { place: 'lawn', build: gazebo }, { place: 'lawn', build: mast }, { place: 'lawn', build: tiers }, { place: 'lawn', build: first },
  { place: 'aviary', build: cages }, { place: 'aviary', build: birdhouse }, { place: 'aviary', build: shed },
  { place: 'hut', build: climb }, { place: 'hut', build: beds }, { place: 'hut', build: slopes }, { place: 'hut', build: hut },
  { place: 'around', build: fill }, { place: 'around', build: beyond }, { place: 'around', build: west }, { place: 'around', build: vineyards },
]

/** Both renderers need the gate leaves and rear door separate from the fixed walls. */
export function buildPart(p: Plot, build: (p: Plot) => void, doors: Geo[]) {
  if (build === gateway) gateway(p, doors[0], doors[1])
  else if (build === garage) garage(p, doors[2])
  else build(p)
}

export const SEED = 29
/** What the demolition takes from the garage and the roof beside it, drawn in place. */
export function pottery(seed = SEED + 2): Apart {
  const parts = apart(), rest = new Geo(4096)
  PARTS.forEach(({ build }, i) => { if (build === garage || build === passage) { const p = new Plot(rest, rng(seed + i * 17), new Forest(rng(seed - 1))); p.apart = parts; buildPart(p, build, DOORS.map(() => rest)) } })
  return parts
}

/** `razed`: without the garage, of which only the floors are left. */
export function plot(g: Geo, forest: Forest, seed: number, razed = false) {
  const doors = DOORS.map(() => new Geo(512)), gone = razed ? apart() : undefined
  PARTS.forEach((part, i) => { const p = new Plot(g, rng(seed + i * 17), forest); p.apart = gone; buildPart(p, part.build, doors) })
  // Only these vertices change when walking. Keep the recorded demolition and its colliders intact.
  const offset = g.nv * VERTEX_STRIDE, open = new Geo(1024)
  open.rnd = g.rnd
  DOORS.forEach(({ x, z, yaw }, i) => {
    const door = doors[i]
    g.colliders.push(...door.colliders)
    g.stamp(door, 0, 0, 0)
    open.at(x, 0, z, yaw, () => open.stamp(door, -x, 0, -z))
  })
  // the door of the garage comes last: it has a place of its own, as it may hang anywhere between shut and open
  const closed = g.u.buffer.slice(offset, g.nv * VERTEX_STRIDE) as ArrayBuffer, garageDoor = razed ? undefined : g.nv * VERTEX_STRIDE
  if (!razed) sectional(g, 0)
  return { offset, closed, open: open.finish().vertices, garage: garageDoor }
}
