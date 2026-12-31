import { MAT, type Vec3 } from '../contracts'
import { Builder, type Built, type PanelOptions } from '../build/builder'
import { stuffId } from '../build/stuff'
import { cross, sub } from '../math'
import type { Surface } from '../mesh'
import { dress } from './cooling-paint'
import type { Demolition } from './scene'

/** Hyperboloid: radius of the waist and its height, how fast it widens; top of the pond wall, of the columns, of the shell. */
const TOWER = { waist: 18, neck: 60, flare: 42.8, pond: 1.1, legs: 7.2, top: 80 }
/** mid-plane of the shell */
const radius = (y: number) => TOWER.waist * Math.hypot(1, (y - TOWER.neck) / TOWER.flare)
/** how fast it widens */
const slope = (y: number) => (TOWER.waist ** 2 * (y - TOWER.neck)) / (TOWER.flare ** 2 * radius(y))
const RED: Vec3 = [0.74, 0.2, 0.14]
const WHITE: Vec3 = [0.98, 0.97, 0.94]
const BANDS = [{ from: 73.6, to: 78.4, tint: RED }, { from: 68.8, to: 73.6, tint: WHITE }, { from: 64, to: 68.8, tint: RED }]

const START = 1.5
const TAU = Math.PI * 2
const PAIRS = 36
// the charged side, radians from +x; a little more on one side, so that the tower also turns as it goes
const LEFT = -1.95
const RIGHT = 1.75

const frac = (x: number) => x - Math.floor(x)
const dice = (c: Vec3, k: number) => frac(Math.sin(c[0] * 91.7 + c[1] * 47.3 + c[2] * 17.9 + k * 5.1) * 43758.5)
const turnOf = (c: Vec3) => Math.atan2(c[2], c[0])
const charged = (a: number) => a > LEFT && a < RIGHT
const when = (a: number) => START + (Math.abs(a) / 2.2) * 0.5

/** The sides of a piece cut from a round wall are slightly twisted, and hulls made of planes stand out over them:
 *  neighbours would press against each other from the start. So the pieces collide with slightly smaller hulls. */
function ease(built: Built): Built {
  const { count, stuff, planeStart, planes, pointStart, points } = built
  const curved = [stuffId('shell'), stuffId('thin')]
  for (let i = 1; i < count; i++) {
    if (!curved.includes(stuff[i])) continue
    let near = Infinity
    for (let p = planeStart[i]; p < planeStart[i + 1]; p++) near = Math.min(near, planes[p * 4 + 3])
    const k = 1 - Math.min(0.01 / Math.max(near, 0.01), 0.1)
    for (let p = planeStart[i]; p < planeStart[i + 1]; p++) planes[p * 4 + 3] *= k
    for (let p = pointStart[i]; p < pointStart[i + 1]; p++) for (let q = 0; q < 3; q++) points[p * 4 + q] *= k
  }
  return built
}

function build(quality = 1) {
  const b = new Builder(19)
  const g = 0.86 / quality
  const X: Vec3 = [1, 0, 0]
  const Y: Vec3 = [0, 1, 0]
  type Rest = Omit<PanelOptions, 'at' | 'u' | 'v' | 'size' | 'bend'>
  /** a hoop of the tower, t thick, its middle `out` metres outside of the shell's */
  const hoop = (y0: number, y1: number, t: number, from: number, o: Rest, out = 0, r = radius((y0 + y1) / 2) + out) => {
    const h = y1 - y0
    return b.panel({
      at: [0, y0, 0], u: X, v: Y, size: [TAU * r, h, t], ...o,
      bend: (u, v, w) => {
        const a = from - u / r
        const q = radius(y0 + v) + out + w
        return [Math.cos(a) * q, y0 + v, Math.sin(a) * q]
      },
    })
  }

  const { pond, legs, top } = TOWER
  const wall = { stuff: 'shell' as const, rebar: true, detail: 0.34 }
  // the wall of the pond on its footing, which stands clear of the ground: that would otherwise take a share of the load
  const base = 0.15
  hoop(base - 0.5, base, 1.2, 1, { stuff: 'concrete', grain: [2.5, 1], fixed: () => true })
  hoop(base, pond, 0.8, 1, { ...wall, grain: [1.3 * g, 1], mixed: 0 })

  // columns in a zigzag from there to the lintel
  for (let i = 0; i < PAIRS; i++)
    for (const s of [-1, 1]) {
      const c = (i / PAIRS) * TAU
      const at = (a: number, y: number): Vec3 => [Math.cos(a) * radius(y), y, Math.sin(a) * radius(y)]
      const p = at(c + (s * 0.38) / radius(pond), pond)
      const q = at(c + s * (Math.PI / PAIRS - 0.38 / radius(legs)), legs)
      const m = (turnOf(p) + turnOf(q)) / 2
      const mid = Math.abs(turnOf(p) - turnOf(q)) > 3 ? Math.PI : m
      const L = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])
      const T: Vec3 = [-Math.sin(mid), 0, Math.cos(mid)]
      const N: Vec3 = [Math.cos(mid), 0, Math.sin(mid)]
      const loaded = charged(mid)
      const d = 0.64
      b.panel({
        at: p, u: Y, v: X, size: [L, d, d], ...wall, stuff: loaded ? 'shell' : 'concrete', detail: 0.25, grain: loaded ? [0.46, 0.34] : [0.8, 1.2],
        bend: (u, v, w) => [0, 1, 2].map(k => p[k] + ((q[k] - p[k]) * u) / L + T[k] * (v - d / 2) + N[k] * w) as Vec3,
        body: c => {
          if (!loaded || c[1] < pond + 0.3) return
          const s = 5 + 9 * dice(c, 1) ** 1.5
          const d = mid + (dice(c, 2) - 0.5) * 1.4
          return { blast: [Math.cos(d) * s, (dice(c, 3) - 0.4) * 5, Math.sin(d) * s, when(mid) + dice(c, 4) * 0.02] }
        },
      })
    }

  // lintel, cut through beforehand in nine places; above each cut a row of charges runs up the shell
  const slots = [-1.85, -1.4, -0.95, -0.5, -0.07, 0.36, 0.8, 1.22, 1.64]
  const from = 2.9
  const lintel = 8.5
  const rim = 79
  const r = radius((legs + lintel) / 2)
  const holes = slots.map(a => [(from - a) * r - 0.35, 0, (from - a) * r + 0.35, lintel - legs] as [number, number, number, number])
  const shell = hoop(legs, lintel, 0.75, from, { ...wall, grain: g, mixed: 0, holes })
  const ripped = 17
  shell.push(...hoop(lintel, rim, 0.26, from + 0.013, {
    ...wall, stuff: 'thin', grain: [g * 1.1, g],
    body: c => {
      const a = turnOf(c)
      const s = slots.find(s => Math.abs(s - a) * radius(c[1]) < 0.5)
      if (s === undefined || c[1] > ripped - 3 * Math.abs(s)) return
      const v = 5 + 8 * dice(c, 1) ** 2
      return { blast: [Math.cos(a) * v, (dice(c, 3) - 0.3) * 4, Math.sin(a) * v, when(a) + (c[1] - lintel) * 0.004] }
    },
  }, 0, 22))
  // stiffening ring with a walkway
  const crown = hoop(rim, top, 0.95, 2.5, { ...wall, stuff: 'thin', grain: g, mixed: 0 }, 0.3)
  shell.push(...crown)

  // the deck that once spread the water, on its own columns
  {
    const bay = 6.2
    const under = 7.5
    const heads = new Set<string>()
    for (let i = -5; i < 5; i++)
      for (let j = -5; j < 5; j++) {
        if (Math.hypot(i + 0.5, j + 0.5) * bay > 22.5) continue
        for (const k of [0, 1]) for (const l of [0, 1]) heads.add(`${i + k},${j + l}`)
        b.panel({ at: [i * bay, under + 0.1, (j + 1) * bay], u: X, v: [0, 0, -1], size: [bay, bay, 0.2], stuff: 'concrete', rebar: true, detail: 0.5, grain: 1.5, holes: [[2.3, 2.3, 3.9, 3.9]], front: { tint: [0.52, 0.52, 0.47] }, back: { tint: [0.6, 0.59, 0.54] } })
      }
    for (const h of heads) {
      const [x, z] = h.split(',').map(k => +k * bay)
      b.block([x, base - 0.25, z], [0.45, 0.25, 0.45], 'concrete', { tint: [0.6, 0.59, 0.54] }, undefined, true)
      b.panel({ at: [x - 0.2, base, z], u: Y, v: X, size: [under - base, 0.4, 0.4], stuff: 'concrete', rebar: true, detail: 0.5, grain: [1.2, 1], front: { tint: [0.6, 0.59, 0.54] } })
    }
  }

  // ---- what is only drawn, each part on the piece that carries it
  const steel: Surface = { mat: MAT.METAL, tint: [0.5, 0.49, 0.46], rand: 0.4 }
  const place = (a: number, y: number, out: number): Vec3 => [Math.cos(a) * (radius(y) + out), y, Math.sin(a) * (radius(y) + out)]
  const rod = (id: number, p: Vec3, q: Vec3, r: number, sides = 5) => b.mesh.tube(sub(p, b.pieces[id].com), sub(q, b.pieces[id].com), r, r, steel, sides, id, false)
  const rows: number[][] = []
  const way = 0.75 // angle of the ladder
  for (const id of shell) {
    const p = b.pieces[id]
    if (Math.abs(turnOf(p.com) - way) > 0.12) continue
    const ys = p.verts.map(v => v[1])
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) (rows[y] ??= []).push(id)
  }
  /** the piece of the shell that shows at a place on the outside */
  const owner = (a: number, y: number) => rows[Math.floor(y)]?.find(id => {
    const v = b.pieces[id].verts
    const k = v.length / 2
    for (let i = 0; i < k; i++) {
      const [p, q] = [v[k + i], v[k + ((i + 1) % k)]].map(w => [(a - turnOf(w)) * radius(y), w[1] - y])
      if (p[0] * q[1] - p[1] * q[0] < 0) return false
    }
    return true
  })
  // ladder in its cage
  for (let y = 8; y < top - 0.3; y += 0.3) {
    const id = owner(way, y + 0.15)
    if (id === undefined) continue
    const i = Math.round((y - 8) / 0.3)
    const at = (du: number, y: number, out: number) => place(way + du / radius(y), y, out + 0.13 + (y > rim - 0.3 ? 0.8 : 0))
    for (const s of [-0.24, 0.24]) rod(id, at(s, y, 0.2), at(s, y + 0.3, 0.2), 0.026)
    rod(id, at(-0.24, y + 0.15, 0.2), at(0.24, y + 0.15, 0.2), 0.014, 4)
    if (i % 5 === 0) for (const s of [-0.24, 0.24]) rod(id, at(s, y + 0.15, -0.02), at(s, y + 0.15, 0.2), 0.02, 4)
    if (i < 7) continue
    const bow = [[-0.3, 0.2], [-0.38, 0.52], [-0.22, 0.86], [0, 0.96], [0.22, 0.86], [0.38, 0.52], [0.3, 0.2]]
    for (let k = 1; k < 6; k++) rod(id, at(bow[k][0], y, bow[k][1]), at(bow[k][0], y + 0.3, bow[k][1]), 0.013, 4)
    if (i % 3 === 0) for (let k = 0; k < 6; k++) rod(id, at(bow[k][0], y, bow[k][1]), at(bow[k + 1][0], y, bow[k + 1][1]), 0.018, 4)
  }
  // railings on both sides of the walkway around the rim
  for (const id of crown)
    for (const out of [0.7, -0.1]) {
      const ends = b.pieces[id].verts.filter(v => v[1] > top - 0.01).map(turnOf)
      const mid = turnOf(b.pieces[id].com)
      const off = ends.map(a => a - mid).map(d => d - Math.round(d / TAU) * TAU)
      if (off.length < 3) continue
      const [a0, a1] = [mid + Math.min(...off), mid + Math.max(...off)]
      const at = (a: number, h: number): Vec3 => { const q = place(a, top, out); return [q[0], top + h, q[2]] }
      for (const h of [0.55, 1.1]) rod(id, at(a0, h), at(a1, h), h > 1 ? 0.024 : 0.017)
      const posts = 96
      for (let k = Math.ceil((a0 / TAU) * posts); k < (a1 / TAU) * posts; k++) rod(id, at((k / posts) * TAU, 0), at((k / posts) * TAU, 1.1), 0.024)
    }
  // floor of the drained pond and the apron around it
  const flat = (r0: number, r1: number, y: number, n: number, tint: Vec3, seed: number) => {
    for (let i = 0; i < n; i++) {
      const k = 0.86 + 0.24 * dice([i, r0, seed], 9)
      const p = (r: number, j: number): Vec3 => [Math.cos((j / n) * TAU) * r, y, Math.sin((j / n) * TAU) * r]
      b.mesh.polygon([p(r1, i), p(r0, i), p(r0, i + 1), p(r1, i + 1)], { mat: MAT.CONCRETE, tint: [tint[0] * k, tint[1] * k, tint[2] * k], rand: dice([i, r1, seed], 8) })
    }
  }
  const inner = radius(0.6) - 0.4
  for (let i = 0; i < 6; i++) flat((inner * i) / 6 + 0.001, (inner * (i + 1)) / 6, 0.04, i ? 24 + i * 4 : 12, [0.5, 0.5, 0.44], i)
  flat(inner + 0.8, inner + 3.4, 0.05, 64, [0.76, 0.75, 0.71], 7)

  const blasts = []
  for (let i = 0; i < PAIRS; i++) {
    const a = turnOf([Math.cos((i / PAIRS) * TAU), 0, Math.sin((i / PAIRS) * TAU)])
    if (!charged(a)) continue
    for (const y of [2, 5.2]) blasts.push({ time: when(a), pos: [Math.cos(a) * radius(y), y, Math.sin(a) * radius(y)] as Vec3, charge: 1, out: [Math.cos(a), 0, Math.sin(a)] as Vec3 })
  }
  for (const s of slots) for (let y = lintel + 0.6; y < ripped - 3 * Math.abs(s); y += 1.6) blasts.push({ time: when(s) + (y - lintel) * 0.004, pos: [Math.cos(s) * radius(y), y, Math.sin(s) * radius(y)] as Vec3, charge: 0.5, out: [Math.cos(s), 0, Math.sin(s)] as Vec3 })
  return { built: dress(ease(b.finish()), new Set(shell), slope, top, BANDS), blasts }
}

export const coolingScene: Demolition = {
  id: 'cooling',
  name: 'Cooling Tower',
  blurb: 'An 80 m concrete shell loses 42 of its 72 legs',
  seconds: 18,
  look: { sky: 'day' },
  views: {
    Yard: { eye: [112, 9, 92], target: [2, 35, 0], fov: 0.82 },
    Drone: { eye: [92, 104, 104], target: [4, 34, 0], fov: 0.78 },
    Feet: { eye: [58, 1.7, 22], target: [18, 16, -4], fov: 1 },
    Backlight: { eye: [-70, 1.8, 84], target: [2, 34, 0], fov: 1 },
    Rear: { eye: [-104, 26, -66], target: [2, 34, 0], fov: 0.8 },
    Rim: { eye: [-36, 124, 46], target: [6, 40, -2], fov: 0.86 },
    Telephoto: { eye: [150, 44, 214], target: [2, 36, 0], fov: 0.36 },
  },
  film: [[0, 'Yard'], [1.3, 'Feet'], [2.8, 'Backlight'], [4.7, 'Telephoto'], [7, 'Yard'], [10, 'Drone'], [14, 'Rear']],
  dust: { min: [-104, 0, -96], cells: [224, 88, 192], cell: 1, wind: [-1.2, 0, -2] },
  fallout: { from: [0, 0], to: [8, 0], start: 3.2, lasts: 8, reach: 58, strength: 0.9 },
  place: { kind: 'industry', clear: { x: 42, z: 42 } },
  build,
  // softer bonds than usual: with stiff ones a few chunks held by their bars never come to rest
  solver: () => ({ quiet: START - 0.05, settle: 400, define: { KB: 12, SIDE: 0.95 }, reach: { min: [-64, -1, -64], max: [76, 86, 64] } }),
}
