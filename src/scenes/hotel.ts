import { MAT, type Vec3 } from '../contracts'
import { Builder } from '../build/builder'
import { rng } from '../math'
import type { Demolition } from './scene'

export const HOTEL = { L: 66, D: 18, floors: 18, H: 3.2, H0: 4.6, T: 0.22 }

/** An 18-storey concrete frame hotel from the seventies. */
function build(quality = 1, floors = HOTEL.floors) {
  const b = new Builder(7)
  const { L, D, H, H0, T } = HOTEL
  const X: Vec3 = [1, 0, 0]
  const Y: Vec3 = [0, 1, 0]
  const Z: Vec3 = [0, 0, 1]
  const back: Vec3 = [0, 0, -1]
  const top = (f: number) => (f === 0 ? 0 : H0 + (f - 1) * H) // walking level of floor f
  const wall: Vec3 = [0.87, 0.84, 0.76]
  const accent: Vec3 = [0.62, 0.42, 0.3]
  const inside: Vec3[] = [[0.9, 0.88, 0.82], [0.82, 0.86, 0.84], [0.9, 0.82, 0.72], [0.78, 0.82, 0.88]]
  const colX = Array.from({ length: 12 }, (_, i) => -32.4 + (i * 64.8) / 11)
  const colZ = [-8.5, -2.6, 2.6, 8.5]
  const blastFloors = [0, 1, 2, 7, 12]
  const start = 1.5
  const g = 1 / quality
  const pick = rng(21)

  // charges: from the middle outwards, the rear row a moment later, upper floors after the lower ones
  const charge = (x: number, z: number, f: number) =>
    start + Math.abs(x) * 0.042 + (z < 0 ? 0.13 : 0) + (f > 2 ? 0.35 + f * 0.05 : f * 0.04)

  for (let f = 0; f <= floors; f++) {
    const y = top(f)
    if (f > 0)
      b.panel({ at: [-L / 2, y - T / 2, D / 2], u: X, v: back, size: [L, D, T], stuff: 'concrete', grain: 1.2 * g, rebar: true, detail: 0.45, front: { tint: f === floors ? [0.5, 0.5, 0.5] : [0.74, 0.7, 0.64] }, back: { mat: MAT.PLASTER, tint: [0.93, 0.93, 0.91] }, edge: { tint: [0.84, 0.82, 0.77] } })
    if (f === floors) break
    const h = (f === 0 ? H0 : H) - T
    for (const x of colX)
      for (const z of colZ) {
        const loaded = blastFloors.includes(f)
        const when = charge(x, z, f)
        if (f === 0) b.block([x, -0.3, z], [0.45, 0.3, 0.45], 'concrete', {}, undefined, true)
        b.panel({
          at: [x - 0.25, y, z], u: Y, v: X, size: [h, 0.5, 0.5], stuff: 'concrete', grain: loaded ? [0.42, 0.28] : [1.05, 1], rebar: true, detail: 0.25,
          body: c => {
            if (!loaded || c[1] < y + 0.25 || c[1] > y + h - 0.3) return
            const r = Math.sin(c[0] * 91.7 + c[1] * 47.3 + c[2] * 17.9) * 43758.5
            const q = r - Math.floor(r)
            const a = q * 40
            const s = 5 + 9 * ((q * 7.3) % 1)
            return { blast: [Math.cos(a) * s, (q - 0.4) * 5, Math.sin(a) * s, when] }
          },
        })
      }
    // facades with one window per room; in front the rooms have balconies
    const n = 22
    const w = L / n
    const balcony = (i: number) => f > 0 && i > 0 && i < n - 1
    for (const s of [1, -1]) {
      const holes: [number, number, number, number][] = []
      if (f > 0) for (let i = 0; i < n; i++) holes.push(s > 0 && balcony(i) ? [i * w + 0.55, 0.06, i * w + w - 0.55, 2.45] : [i * w + 0.65, 0.85, i * w + w - 0.65, 2.45])
      else for (let i = 0; i < 11; i++) holes.push([i * 6 + 0.7, 0.3, i * 6 + 5.3, 3.6])
      b.panel({ at: [(-s * L) / 2, y, s * (D / 2 - 0.07)], u: [s, 0, 0], v: Y, size: [L, h, 0.14], stuff: 'partition', grain: 1.1 * g, holes, detail: 0.4, front: { tint: f ? wall : accent }, back: { tint: inside[0] } })
      if (blastFloors.includes(f)) continue // stripped for the charges
      for (const [u0, v0, u1, v1] of holes) {
        if (pick() < 0.1) continue
        b.window([s * ((u0 + u1) / 2 - L / 2), y + (v0 + v1) / 2, s * (D / 2 - 0.07)], [(u1 - u0) / 2, (v1 - v0) / 2, 0.035], [0.86, 0.85, 0.8], [[s, 0, 0], Y, [0, 0, s]], 1)
      }
    }
    for (let i = 0; i < n; i++) {
      if (!balcony(i)) continue
      const x = -L / 2 + (i + 0.5) * w
      const hue = i % 4 < 2 ? accent : [0.83, 0.62, 0.33] as Vec3
      b.panel({ at: [x - 1.3, y - T / 2, D / 2 + 1.2], u: X, v: back, size: [2.6, 1.2, 0.16], stuff: 'concrete', grain: 1.3, rebar: true, detail: 0.6, front: { mat: MAT.PAVING, tint: [0.6, 0.56, 0.5] }, back: { mat: MAT.PLASTER, tint: [0.86, 0.85, 0.82] }, edge: { tint: [0.84, 0.82, 0.77] } })
      b.panel({ at: [x - 1.3, y - T / 2 + 0.08, D / 2 + 1.16], u: X, v: Y, size: [2.6, 1.05, 0.08], stuff: 'partition', grain: 0.9, detail: 0.5, front: { tint: hue }, back: { tint: wall } })
      for (const s of [-1, 1])
        b.panel({ at: [x + s * 1.26, y - T / 2 + 0.08, D / 2 + (s > 0 ? 1.12 : 0)], u: [0, 0, -s], v: Y, size: [1.12, 1.05, 0.08], stuff: 'partition', grain: 1.1, detail: 0.5, front: { tint: wall }, back: { tint: wall } })
    }
    // end walls
    for (const s of [-1, 1])
      b.panel({ at: [s * (L / 2 - 0.1), y, s * (D / 2 - 0.14)], u: [0, 0, -s], v: Y, size: [D - 0.28, h, 0.2], stuff: 'concrete', grain: 1.3 * g, rebar: true, detail: 0.45, front: { mat: MAT.PLASTER, tint: wall }, back: { mat: MAT.PLASTER, tint: inside[1] },
        // slots cut into the shear walls beforehand, and charges in what is left
        body: c => (blastFloors.includes(f) && c[1] < y + h * 0.75 && c[1] > y + 0.4 ? { blast: [s * (3 + 5 * Math.abs(Math.sin(c[1] * 9 + c[2] * 5))), 0.5, Math.sin(c[2] * 31 + c[1] * 17) * 3, charge(33, c[2], f)] } : undefined) })
    // light walls and glass are cleared out of the charged floors before the blast
    if (blastFloors.includes(f)) continue
    // corridor walls and room walls
    for (const z of [-2.6, 2.6])
      for (let i = 0; i + 1 < colX.length; i++) {
        const a = colX[i] + 0.25
        const e = colX[i + 1] - 0.25
        b.panel({ at: [a, y, z], u: X, v: Y, size: [e - a, h, 0.12], stuff: 'partition', grain: 1.4 * g, detail: 0.5, holes: [[0.8, 0, 1.8, 2.1], [e - a - 1.8, 0, e - a - 0.8, 2.1]], front: { tint: inside[2] }, back: { tint: inside[2] } })
      }
    for (let i = 0; i < colX.length; i++)
      for (const s of [-1, 1]) {
        b.panel({ at: [colX[i], y, s > 0 ? 2.85 : -8.25], u: Z, v: Y, size: [5.4, h, 0.12], stuff: 'partition', grain: 1.4 * g, detail: 0.5, front: { tint: inside[(i + f) % 4] }, back: { tint: inside[(i + f + 1) % 4] } })
        if (i + 1 < colX.length) {
          const x = (colX[i] + colX[i + 1]) / 2
          b.panel({ at: [x, y, s > 0 ? 2.66 : -8.86], u: Z, v: Y, size: [6.2, h, 0.12], stuff: 'partition', grain: 1.4 * g, detail: 0.5, front: { tint: inside[(i + f + 2) % 4] }, back: { tint: inside[(i + f + 3) % 4] } })
        }
      }
  }
  if (floors === HOTEL.floors) roof(b, top(floors))
  const blasts = blastFloors.flatMap(f => colX.flatMap(x => colZ.map(z => ({ time: charge(x, z, f), pos: [x, top(f) + 1.4, z] as Vec3, charge: 1.2 }))))
  return { built: b.finish(), blasts }
}

/** What stands on top: parapet, lift house, machines, and the name in letters taller than a man. */
function roof(b: Builder, y: number) {
  const { L, D } = HOTEL
  const X: Vec3 = [1, 0, 0]
  const Y: Vec3 = [0, 1, 0]
  const pale: Vec3 = [0.8, 0.78, 0.72]
  for (const s of [-1, 1]) {
    b.panel({ at: [(-s * L) / 2, y, s * (D / 2 - 0.1)], u: [s, 0, 0], v: Y, size: [L, 0.9, 0.2], stuff: 'concrete', grain: [1.5, 0.9], detail: 0.6, front: { mat: MAT.PLASTER, tint: pale }, back: { tint: pale }, edge: { mat: MAT.METAL, tint: [0.55, 0.56, 0.57] } })
    b.panel({ at: [s * (L / 2 - 0.1), y, s * (D / 2 - 0.2)], u: [0, 0, -s], v: Y, size: [D - 0.4, 0.9, 0.2], stuff: 'concrete', grain: [1.5, 0.9], detail: 0.6, front: { mat: MAT.PLASTER, tint: pale }, back: { tint: pale }, edge: { mat: MAT.METAL, tint: [0.55, 0.56, 0.57] } })
  }
  // lift house
  for (const [cx, hx] of [[-3, 5], [24, 3]]) {
    const z0 = -6.6, z1 = -0.8, h = 3.4
    const skin = { front: { mat: MAT.PLASTER, tint: [0.84, 0.81, 0.73] as Vec3 }, back: {} }
    for (const s of [-1, 1]) {
      b.panel({ at: [cx - s * hx, y, s > 0 ? z1 - 0.1 : z0 + 0.1], u: [s, 0, 0], v: Y, size: [hx * 2, h, 0.2], stuff: 'concrete', grain: 1.4, detail: 0.6, holes: s > 0 ? [[1, 0, 2, 2.1], [hx * 2 - 2.6, 1.6, hx * 2 - 1, 2.6]] : [], ...skin })
      b.panel({ at: [cx + s * (hx - 0.1), y, s > 0 ? z1 - 0.2 : z0 + 0.2], u: [0, 0, -s], v: Y, size: [z1 - z0 - 0.4, h, 0.2], stuff: 'concrete', grain: 1.4, detail: 0.6, ...skin })
    }
    b.panel({ at: [cx - hx - 0.25, y + h + 0.1, z1 + 0.25], u: X, v: [0, 0, -1], size: [hx * 2 + 0.5, z1 - z0 + 0.5, 0.2], stuff: 'concrete', grain: 1.4, detail: 0.6, rebar: true, front: { tint: [0.45, 0.45, 0.45] } })
  }
  // air handlers and vents
  for (const [x, z, a, c] of [[-24, -3, 1.5, 0.9], [-20, -3.4, 1.1, 0.8], [-13, 2, 1.8, 1], [9, -4, 1.4, 0.9], [13, -3.6, 1.2, 0.9], [16, 3, 0.9, 0.9], [-28, 4, 0.8, 0.8], [29.5, 4, 0.9, 1.4]]) {
    const h = 0.75
    const id = b.block([x, y + h, z], [a, h, c], 'sheet', { tint: [0.72, 0.74, 0.74] })
    const at = (dx: number, dy: number, dz: number, q: Vec3, tint: Vec3) => b.mesh.box([dx, dy, dz], q, { mat: MAT.METAL, tint }, id)
    for (let k = -3; k <= 3; k++) at(0, k * 0.17, c + 0.012, [a * 0.85, 0.05, 0.02], [0.3, 0.31, 0.32])
    for (const s of a > 1.3 ? [-0.5, 0.5] : [0]) b.mesh.tube([s * a, h, 0], [s * a, h + 0.16, 0], 0.42, 0.42, { mat: MAT.METAL, tint: [0.25, 0.26, 0.27] }, 18, id)
  }
  // the name
  const z = D / 2 - 1.2, foot = 1.3, H = 3.4, q = 0.28, red: Vec3 = [0.72, 0.09, 0.07]
  for (let k = 0; k < 8; k++) b.block([-9.8 + k * 2.8, y + (foot - 0.2) / 2, z], [0.07, (foot - 0.2) / 2, 0.07], 'steel')
  for (let k = 0; k < 7; k++) b.block([-8.4 + k * 2.8, y + foot - 0.1, z], [1.4, 0.1, 0.1], 'steel')
  const bar = (x0: number, y0: number, x1: number, y1: number) => b.block([(x0 + x1) / 2, y + foot + (y0 + y1) / 2, z], [(x1 - x0) / 2, (y1 - y0) / 2, 0.16], 'sheet', { tint: red })
  const letters: Record<string, [number, number, number, number][]> = {
    H: [[0, 0, q * 2, H], [2.4 - q * 2, 0, 2.4, H], [q * 2, H / 2 - q, 2.4 - q * 2, H / 2 + q]],
    O: [[0, 0, q * 2, H], [2.4 - q * 2, 0, 2.4, H], [q * 2, 0, 2.4 - q * 2, q * 2], [q * 2, H - q * 2, 2.4 - q * 2, H]],
    T: [[1.2 - q, 0, 1.2 + q, H - q * 2], [0, H - q * 2, 2.4, H]],
    E: [[0, 0, q * 2, H], [q * 2, 0, 2.2, q * 2], [q * 2, H / 2 - q, 1.9, H / 2 + q], [q * 2, H - q * 2, 2.2, H]],
    L: [[0, 0, q * 2, H], [q * 2, 0, 2.2, q * 2]],
  }
  ;[...'HOTEL'].forEach((c, i) => letters[c].forEach(([a, e, d, f]) => bar(-9.1 + i * 3.9 + a, e, -9.1 + i * 3.9 + d, f)))
}

export const hotel = (quality?: number, floors?: number) => build(quality, floors).built

export const hotelScene: Demolition = {
  id: 'hotel',
  name: 'Grand Hotel',
  blurb: 'Eighteen storeys, 240 charges, from the middle outwards',
  seconds: 17,
  look: { sky: 'clear', skyTurn: 3.35 },
  views: {
    Rooftop: { eye: [74, 31, 92], target: [0, 25, 0], fov: 0.72 },
    Street: { eye: [-54, 1.75, 74], target: [0, 31, 0], fov: 0.98 },
    Drone: { eye: [-88, 78, 88], target: [0, 22, 0], fov: 0.66 },
    Facade: { eye: [-16, 22, 46], target: [-5, 21, 0], fov: 0.86 },
    Rear: { eye: [66, 33, -92], target: [0, 29, 0], fov: 0.78 },
    Telephoto: { eye: [150, 42, 190], target: [0, 24, 0], fov: 0.3 },
  },
  film: [[0, 'Street'], [2.1, 'Facade'], [3.6, 'Rooftop'], [6.6, 'Street'], [9.2, 'Drone'], [13, 'Telephoto']],
  dust: { min: [-128, 0, -96], cells: [256, 96, 192], cell: 1, wind: [1.5, 0, -2] },
  fallout: { from: [-26, 0], to: [26, 0], start: 3.4, lasts: 8, reach: 60, strength: 0.88 },
  place: { kind: 'city', clear: { x: 45, z: 26 } },
  build: q => build(q),
  solver: () => ({ quiet: 1.47, settle: 280 }),
}
