import { MAT, type Vec3 } from '../contracts'
import { Builder, type Built, type PanelOptions } from '../build/builder'
import { stuffId } from '../build/stuff'
import { clamp, cross, mad, sub } from '../math'
import type { Surface } from '../mesh'
import type { Demolition } from './scene'
import { dress } from './silo-paint'

/** Slip-formed tower: R outside of the wall, T its thickness, which is more at the foot; floor and top of the cell, on
 *  which the head house stands. */
export const SILO = { R: 7.42, T: 0.4, foot: 0.9, floor: 8.6, top: 56 }

const START = 1.5
const MOUTH = 2.4 // half angle of the cut, radians from +x
const DOOR = 0.4 // angle from one opening to the next

/** Upper edge of the cut: highest in the middle of the falling side. */
const lip = (a: number) => 1 + 5.9 * clamp(1.08 - Math.abs(a) / MOUTH, 0, 1)
const when = (a: number) => START + (Math.abs(a) / MOUTH) * 0.4

const frac = (x: number) => x - Math.floor(x)
const dice = (c: Vec3, k: number) => frac(Math.sin(c[0] * 91.7 + c[1] * 47.3 + c[2] * 17.9 + k * 5.1) * 43758.5)
/** where a point is around the tower, 0 = +x, a quarter turn = +z */
const turnOf = (c: Vec3) => Math.atan2(c[2], c[0])

/** The sides of a piece cut from a round wall are slightly twisted, and hulls made of planes stand out over them by a
 *  centimetre or two: neighbours would press against each other with thousands of tonnes from the start. So the pieces
 *  collide with hulls that are a little smaller than what is drawn. */
function ease(built: Built): Built {
  const { count, stuff, planeStart, planes, pointStart, points } = built
  const curved = [stuffId('concrete'), stuffId('shell')]
  for (let i = 1; i < count; i++) {
    if (!curved.includes(stuff[i])) continue
    let near = Infinity
    for (let p = planeStart[i]; p < planeStart[i + 1]; p++) near = Math.min(near, planes[p * 4 + 3])
    const k = 1 - Math.min(0.01 / Math.max(near, 0.01), 0.12)
    for (let p = planeStart[i]; p < planeStart[i + 1]; p++) planes[p * 4 + 3] *= k
    for (let p = pointStart[i]; p < pointStart[i + 1]; p++) for (let q = 0; q < 3; q++) points[p * 4 + q] *= k
  }
  return built
}

function build(quality = 1) {
  const b = new Builder(11)
  const { R, T, foot, floor, top } = SILO
  const g = 1 / quality
  const X: Vec3 = [1, 0, 0]
  const Y: Vec3 = [0, 1, 0]
  const back: Vec3 = [0, 0, -1]
  const TAU = Math.PI * 2

  type Rest = Omit<PanelOptions, 'at' | 'u' | 'v' | 'size' | 'bend'>
  /** wall around the axis over the angle `arc`, which starts at `from`; r is its mid-plane and may change with height */
  const ring = (y0: number, h: number, r: number, t: number, from: number, o: Rest, rTop = r, waves = 0, arc = TAU) => {
    const U = arc * r
    return b.panel({
      at: [0, y0, 0], u: X, v: Y, size: [U, h, t], ...o,
      bend: (u, v, w) => {
        // uneven sizes: the net is squeezed here and stretched there
        const e = waves * Math.max(0, Math.sin((Math.PI * v) / h)) ** 0.5
        const a = from - (u + e * 0.5 * Math.sin((u / U) * TAU * 9 + v * 0.8) * 0.6) / r
        const y = y0 + v + e * 0.5 * Math.sin((u / U) * TAU * 5 - v * 1.1)
        const q = r + (rTop - r) * (v / h) + w
        return [Math.cos(a) * q, y, Math.sin(a) * q]
      },
    })
  }
  const disc = (y: number, t: number, r: number, o: Rest) =>
    b.panel({
      at: [0, y, 0], u: X, v: back, size: [2 * r, 2 * r, t], ...o,
      bend: (u, v, w) => {
        const p = u / r - 1
        const q = v / r - 1
        return [r * p * Math.sqrt(1 - (q * q) / 2), y + w, -r * q * Math.sqrt(1 - (p * p) / 2)]
      },
    })

  // footing, foot of the wall with the openings cut beforehand, shaft
  const rf = R - foot / 2
  // the steel between wall and footing has been cut, so that the back only presses and does not hold the tower back: a
  // joint like that of masonry
  const cast = { mat: MAT.CONCRETE, tint: [0.62, 0.61, 0.58] as Vec3 }
  // it stands clear of the ground, which would otherwise take a share of the load while the building settles
  const base = 0.15
  ring(base - 0.5, 0.5, rf, foot + 0.5, Math.PI, { stuff: 'brick', grain: [1.2, 1], fixed: () => true, front: cast, edge: cast })
  const wall = { stuff: 'shell' as const, rebar: true, detail: 0.28 }
  const h0 = 9.4
  const side = MOUTH + 0.12
  const holes: [number, number, number, number][] = []
  for (let i = -5; i <= 5; i++) {
    const u = (side - i * DOOR) * rf
    holes.push([u - 0.75, 0, u + 0.75, 2.1 + 2.6 * (1 - Math.abs(i) / 5.8)])
  }
  const shell = new Set<number>()
  const own = (ids: number[]) => ids.forEach(i => shell.add(i))
  own(ring(base, h0 - base, rf, foot, side, {
    ...wall, grain: 0.46 * g, holes,
    body: c => {
      const a = turnOf(c)
      if (Math.abs(a) > MOUTH || c[1] < 0.45 || c[1] > lip(a)) return
      const s = 5 + 9 * dice(c, 1) ** 1.5
      const d = a + (dice(c, 2) - 0.5) * 0.9
      return { blast: [Math.cos(d) * s, (dice(c, 3) - 0.35) * 5, Math.sin(d) * s, when(a) + dice(c, 4) * 0.02] }
    },
  }, rf, 0, 2 * side))
  own(ring(base, h0 - base, rf, foot, -side, { ...wall, grain: 1.25 * g, mixed: 0 }, rf, 0, TAU - 2 * side))
  // a falling tower bends most in its lower third, so that has the tougher wall; what is above it breaks into slabs
  const h1 = 30
  own(ring(h0, h1 - h0, R - T / 2, T, 2.5, { ...wall, grain: 0.54 * g }, R - T / 2, 0.5))
  own(ring(h1, top - 0.35 - h1, R - T / 2, T, 2.5, { ...wall, stuff: 'concrete', grain: 0.54 * g }, R - T / 2, 0.5))
  // haunch on the step from the thick wall to the thin one
  ring(h0, 4.2, R - (T + foot) / 2, foot - T, 1.7, { ...wall, grain: [0.62 * g, 0.95 * g], mixed: 0 })
  // floor of the cell with its funnel
  const slab = { stuff: 'shell' as const, rebar: true, detail: 0.35 }
  const ri = R - foot
  const r0 = 3.2
  b.panel({
    at: [0, floor, 0], u: X, v: Y, size: [TAU * 5, ri - r0, 0.45], ...slab, grain: 0.62 * g,
    bend: (u, v, w) => [Math.cos(u / 5) * (ri - v), floor + w, -Math.sin(u / 5) * (ri - v)].map((x, i) => (i === 1 ? floor + w : x)) as Vec3,
  })
  ring(floor - 0.225 - 4, 4, 0.8, 0.2, 1, { ...slab, grain: [0.45 * g, 0.6] }, r0 + 0.2)
  const roof = disc(top - 0.175, 0.35, R + 0.35, { ...slab, grain: 0.72 * g })

  // head house
  const L = 11
  const D = 10
  const t = 0.25
  const h = 8.05
  const face = { stuff: 'shell' as const, grain: 0.75 * g, mixed: 0.12, rebar: true, detail: 0.35, front: { mat: MAT.PLASTER, tint: [0.8, 0.77, 0.7] as Vec3 } }
  for (const s of [1, -1])
    for (const [at, u, len, n] of [
      [[(-s * L) / 2, top, s * (D / 2 - t / 2)], [s, 0, 0], L, 5],
      [[s * (L / 2 - t / 2), top, s * (D / 2 - t)], [0, 0, -s], D - 2 * t, 4],
    ] as [Vec3, Vec3, number, number][]) {
      const holes: [number, number, number, number][] = []
      for (let i = 0; i < n; i++) for (const v of [1.1, 5.2]) holes.push([(len * (i + 0.5)) / n - 0.7, v, (len * (i + 0.5)) / n + 0.7, v + 1.7])
      b.panel({ at, u, v: Y, size: [len, h, t], ...face, holes })
      for (const q of holes) {
        const c = mad(mad(at, u, (q[0] + q[2]) / 2), Y, (q[1] + q[3]) / 2)
        // some have long been missing
        if (dice(c, 7) > 0.14) b.window(c, [(q[2] - q[0]) / 2, (q[3] - q[1]) / 2, 0.035], [0.62, 0.66, 0.62], [u, Y, cross(u, Y)], 1)
      }
    }
  const deck = { stuff: 'shell' as const, grain: 0.8 * g, mixed: 0.12, rebar: true, detail: 0.4 }
  b.panel({ at: [t - L / 2, top + 3.975, D / 2 - t], u: X, v: back, size: [L - 2 * t, D - 2 * t, 0.25], ...deck })
  b.panel({ at: [-L / 2 - 0.35, top + h + 0.125, D / 2 + 0.35], u: X, v: back, size: [L + 0.7, D + 0.7, 0.25], ...deck })
  for (const [y, high] of [[top, 3.85], [top + 4.1, h - 4.1]])
    for (const x of [-3, 0, 3]) for (const z of [-1.9, 1.9]) b.panel({ at: [x - 0.22, y, z], u: Y, v: X, size: [high, 0.44, 0.44], stuff: 'shell', rebar: true, grain: [1, 0.8] })
  // heads of the bucket elevators on the floor above the cell and on the roof
  const plant = [[-1.5, top, 0.9, 0.8, 1.1, 0.7], [-1.5, top, -1.2, 0.8, 1.1, 0.7], [1.6, top, 0, 0.6, 0.8, 1.3], [1.4, top + 4.1, 0.2, 1.1, 0.7, 0.6], [-1.2, top + 8.3, 1.4, 1.3, 0.85, 0.95], [2.9, top + 8.3, -2.2, 0.6, 0.5, 0.6]]
  for (const [x, y, z, hx, hy, hz] of plant) b.block([x, y + hy, z], [hx, hy, hz], 'sheet', { tint: [0.5, 0.56, 0.52] })

  // ---- what is only drawn, each part on the piece that carries it
  const steel: Surface = { mat: MAT.METAL, tint: [0.52, 0.5, 0.46], rand: 0.4 }
  const zinc: Surface = { mat: MAT.METAL, tint: [0.6, 0.62, 0.62], rand: 0.7 }
  const at = (a: number, r: number, y: number): Vec3 => [Math.cos(a) * r, y, Math.sin(a) * r]
  const rod = (id: number, p: Vec3, q: Vec3, r: number, s: Surface, sides = 5) => {
    const c = b.pieces[id].com
    b.mesh.tube(sub(p, c), sub(q, c), r, r, s, sides, id, false)
  }
  const rows: number[][] = []
  for (const id of shell) {
    const ys = b.pieces[id].verts.map(v => v[1])
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) (rows[y] ??= []).push(id)
  }
  /** the piece of the shell that shows at a place on the outside */
  const owner = (a: number, y: number) => rows[Math.floor(y)]?.find(id => {
    const v = b.pieces[id].verts
    const k = v.length / 2
    let left = 0
    for (let i = 0; i < k; i++) {
      const [p, q] = [v[k + i], v[k + ((i + 1) % k)]].map(w => {
        const d = a - Math.atan2(w[2], w[0])
        return [(d - Math.round(d / TAU) * TAU) * R, w[1] - y]
      })
      if (Math.abs(p[0]) > 3) return false
      if (p[0] * q[1] - p[1] * q[0] >= 0) left++
    }
    return left === k
  })

  // ladder in its cage, with a landing every nine metres
  const la = 2.2
  const w0 = 0.24 / R
  for (let i = 0; i < 178; i++) {
    const y = 2.6 + i * 0.3
    const id = owner(la, y + 0.15)
    if (id === undefined) continue
    for (const s of [-1, 1]) rod(id, at(la + s * w0, R + 0.2, y), at(la + s * w0, R + 0.2, y + 0.3), 0.024, steel)
    rod(id, at(la - w0, R + 0.2, y + 0.15), at(la + w0, R + 0.2, y + 0.15), 0.013, steel, 4)
    if (i % 5 === 0) for (const s of [-1, 1]) rod(id, at(la + s * w0, R - 0.02, y + 0.15), at(la + s * w0, R + 0.2, y + 0.15), 0.018, steel, 4)
    if (i < 7) continue
    const bow = [[-0.3, 0.2], [-0.37, 0.5], [-0.22, 0.82], [0, 0.93], [0.22, 0.82], [0.37, 0.5], [0.3, 0.2]].map(([u, d]) => [la + u / R, R + d])
    for (let k = 1; k < 6; k++) rod(id, at(bow[k][0], bow[k][1], y), at(bow[k][0], bow[k][1], y + 0.3), 0.012, steel, 4)
    if (i % 3 === 0) for (let k = 0; k < 6; k++) rod(id, at(bow[k][0], bow[k][1], y), at(bow[k + 1][0], bow[k + 1][1], y), 0.016, steel, 4)
    if (i % 30 === 0) {
      const c = b.pieces[id].com
      const n: Vec3 = [Math.cos(la), 0, Math.sin(la)]
      b.mesh.box(sub(at(la + 0.9 / R, R + 0.45, y), c), [0.45, 0.03, 0.5], steel, id, [n, Y, cross(n, Y)])
    }
  }
  // rain pipe and two cables
  for (const [a, r, d] of [[2.72, 0.075, 0.12], [2.76, 0.02, 0.03], [0.52, 0.02, 0.03], [-2.5, 0.075, 0.12]])
    for (let y = 0.3; y < top - 0.5; y += 0.4) {
      const id = owner(a, y + 0.2)
      if (id !== undefined) rod(id, at(a, R + d, y), at(a, R + d, Math.min(y + 0.4, top - 0.35)), r, zinc, r > 0.05 ? 8 : 4)
    }
  // railing along the edge of the roof
  const ra = R + 0.27
  const posts = 44
  for (const id of roof) {
    const rim = b.pieces[id].verts.filter(v => v[1] > top - 0.01 && Math.hypot(v[0], v[2]) > R + 0.34)
    if (rim.length < 2) continue
    const mid = Math.atan2(b.pieces[id].com[2], b.pieces[id].com[0])
    const turn = rim.map(v => Math.atan2(v[2], v[0]) - mid).map(d => mid + d - Math.round(d / TAU) * TAU)
    const [a0, a1] = [Math.min(...turn), Math.max(...turn)]
    for (const h of [0.55, 1.08]) rod(id, at(a0, ra, top + h), at(a1, ra, top + h), h > 1 ? 0.022 : 0.016, steel)
    for (let k = Math.ceil((a0 / TAU) * posts); k < (a1 / TAU) * posts; k++) rod(id, at((k / posts) * TAU, ra, top), at((k / posts) * TAU, ra, top + 1.08), 0.022, steel)
  }

  const blasts = []
  for (let j = -6; j <= 5; j++) {
    const a = (j + 0.5) * DOOR
    for (let y = 0.9; y < lip(a) - 0.3; y += 1.1) blasts.push({ time: when(a), pos: [Math.cos(a) * rf, y, Math.sin(a) * rf] as Vec3, charge: 0.9, out: [Math.cos(a), 0, Math.sin(a)] as Vec3 })
  }
  return { built: dress(ease(b.finish()), shell, R, top - 0.35), blasts }
}

export const siloScene: Demolition = {
  id: 'silo',
  name: 'Silo Tower',
  blurb: 'A 65 m concrete silo, cut at the foot and laid down along its lane',
  seconds: 16,
  look: { sky: 'late afternoon', skyTurn: 2.2 },
  views: {
    Lane: { eye: [100, 9, 43], target: [24, 25, 0], fov: 0.92 },
    Impact: { eye: [106, 2.2, 17], target: [22, 27, -1], fov: 0.95 },
    Drone: { eye: [-34, 88, 92], target: [32, 12, 0], fov: 0.78 },
    Telephoto: { eye: [66, 44, 245], target: [30, 32, 0], fov: 0.36 },
    Charges: { eye: [31, 1.8, 17.5], target: [0, 8, 0], fov: 0.8 },
    Behind: { eye: [-50, 11, -30], target: [18, 27, 0], fov: 0.95 },
    Neighbour: { eye: [47, 33, -36], target: [36, 13, 4], fov: 1.15 },
  },
  film: [[0, 'Lane'], [1.2, 'Charges'], [3, 'Behind'], [5, 'Telephoto'], [7.2, 'Impact'], [9.8, 'Drone'], [13.4, 'Lane']],
  dust: { min: [-72, 0, -88], cells: [224, 96, 176], cell: 1, wind: [0.8, 0, -2] },
  fallout: { from: [0, 0], to: [68, 0], start: 7.4, lasts: 7, reach: 27, strength: 0.9 },
  place: { kind: 'industry', clear: { x: 16, z: 16 } },
  build,
  // softer joints than usual: load finds its way through a wall this tall within a few sweeps, and the foot holds;
  // SIDE lets the tower tip over at its true speed
  solver: () => ({ quiet: START - 0.05, settle: 400, eject: 28, calm: 0.03, define: { E: 0.5, KB: 6, SIDE: 0.95 }, reach: { min: [-40, -1, -45], max: [115, 72, 45] } }),
}
