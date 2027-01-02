import type { Built } from '../build/builder'
import { STUFF } from '../build/stuff'
import type { Vec3 } from '../contracts'
import { clamp, rng } from '../math'

/** Numbers per piece: what it grows out of (xyz) and from which second on; where it comes from, as metres beside its place,
 *  and how long that takes; its place and how far it turns on the way. What doesn't turn grows as one thing with its neighbours. */
export const GROWTH = 12

/** One part of the house and the pieces it is made of, from the first to the one before the last. */
export interface Part { name: string; from: number; to: number }

/** Heights in the house and the second at which its walls have come that far. In between, a floor is furnished and the next one laid. */
const WALLS: [y: number, at: number][] = [[1.2, 0.5], [3.56, 2.1], [3.8, 2.9], [6.5, 4.9], [6.8, 7], [9.5, 8.9], [9.9, 10.6], [13.4, 12.3], [14.8, 13.4]]
/** Floors: up to which height one counts as this one, when it is laid and for how long. */
const FLOORS: [y: number, at: number, lasts: number][] = [[2, 0.3, 0.5], [4.4, 2.1, 0.8], [7.4, 6, 1], [99, 9.8, 0.9]]
/** When the rooms of a part are furnished, and for how long. */
const ROOMS: Record<string, [at: number, lasts: number]> = { rooms: [1.9, 0.3], groundFloor: [4, 1.9], firstFloor: [7.6, 1.8], secondFloor: [11, 1.4] }
/** The roof: rafters, then tiles row by row, then what hangs on it. */
const ROOF = { timber: [12.3, 1.2], tiles: [13.3, 1.9], rest: [15, 0.6] }
const SOLID = new Set(['concrete', 'partition', 'brick', 'masonry', 'thin', 'cast', 'block', 'hollow'])

const along = (list: [number, number][], y: number) => {
  let k = 0
  while (k < list.length - 2 && list[k + 1][0] < y) k++
  const [a, s] = list[k], [b, e] = list[k + 1]
  return s + (e - s) * clamp((y - a) / (b - a), 0, 1)
}

/** How a house puts itself up from the bottom to the top: walls in courses, floors from the front to the back, and the furniture
 *  of each storey before the next floor closes it. */
export function grow(built: Built, parts: Part[]): Float32Array<ArrayBuffer> {
  const { count, com, stuff, host, bondBodies, bondCount } = built, random = rng(7), out = new Float32Array(count * GROWTH)
  const at = (i: number): Vec3 => [com[i * 4], com[i * 4 + 1], com[i * 4 + 2]], name = (i: number) => STUFF[stuff[i]].name
  const part: string[] = new Array(count).fill('')
  for (const p of parts) part.fill(p.name, p.from, p.to)
  const thing = (i: number) => part[i] in ROOMS && !SOLID.has(name(i))

  // pieces that hold together are one piece of furniture, which grows from its foot
  const up = Int32Array.from({ length: count }, (_, i) => i), root = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }
  for (let k = 0; k < bondCount; k++) { const a = bondBodies[k * 2], b = bondBodies[k * 2 + 1]; if (thing(a) && thing(b) && part[a] === part[b]) up[root(a)] = root(b) }
  const things = new Map<number, { lo: Vec3; hi: Vec3; late: number }>()
  for (let i = 1; i < count; i++) if (thing(i)) {
    const p = at(i), r = root(i), t = things.get(r)
    if (!t) things.set(r, { lo: [...p], hi: [...p], late: random() })
    else for (let k = 0; k < 3; k++) { t.lo[k] = Math.min(t.lo[k], p[k]); t.hi[k] = Math.max(t.hi[k], p[k]) }
  }

  for (let i = 1; i < count; i++) {
    // panes come with their frames
    const j = host[i] || i, p = at(j), [x, y, z] = p, kind = name(j), deep = clamp((0.2 - z) / 9.4, 0, 1)
    random()
    let start: number, lasts = 0.7, pivot = p, from: Vec3 = [0, 1, 0], spin = 0
    const t = thing(j) ? things.get(root(j))! : undefined
    if (t) {
      const [s, long] = ROOMS[part[j]], mid = (t.lo[2] + t.hi[2]) / 2
      start = s + long * (0.75 * clamp((0.2 - mid) / 9.4, 0, 1) + 0.25 * t.late)
      pivot = [(t.lo[0] + t.hi[0]) / 2, t.lo[1], mid]
      from = [0, 0.25, 0]
      lasts = 0.6
    } else {
      const loose = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, side = Math.abs(Math.sin(i * 78.233) * 12543.123) % 1
      spin = (loose - 0.5) * 1.6 + Math.sign(loose - 0.5) * 0.3
      from = [(side - 0.5) * 0.5, 0.7 + 0.5 * loose, (loose - 0.5) * 0.5]
      if (part[j] === 'floors' || (part[j] === 'extension' && kind === 'cast')) {
        const [, s, long] = FLOORS.find(f => y < f[0])!
        start = s + long * (0.8 * deep + 0.2 * loose)
      } else if (part[j] === 'covering') {
        const [s, long] = kind === 'timber' ? ROOF.timber : kind === 'pantile' ? ROOF.tiles : ROOF.rest, high = clamp((y - 9) / 4.7, 0, 1)
        start = s + long * (0.85 * high + 0.15 * loose)
        if (kind === 'pantile') lasts = 0.45
      } else if (part[j] === 'gatehouse') start = 13.4 + clamp(y / 3.3, 0, 1) * 1.8 + 0.2 * loose
      else if (part[j] === 'terrace' || part[j] === 'corner') start = 0.2 + y * 0.25 + 0.2 * loose
      else if (part[j] === 'bush') start = 15.6
      // what stands within the walls follows them, windows when there is something to hold them
      else start = along(WALLS, y) + 0.25 * loose + (part[j] in ROOMS ? 0.5 : 0) + (SOLID.has(kind) ? 0 : 0.3)
    }
    out.set([...pivot, start, ...from, lasts, ...p, spin], i * GROWTH)
  }
  return out
}
