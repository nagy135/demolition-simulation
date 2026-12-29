import { MAT, type Vec3 } from '../contracts'
import { Builder } from '../build/builder'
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
    // facades with one window per room
    const n = 22
    const w = L / n
    const holes: [number, number, number, number][] = []
    if (f > 0) for (let i = 0; i < n; i++) holes.push([i * w + 0.7, 0.85, i * w + w - 0.7, 2.45])
    else for (let i = 0; i < 11; i++) holes.push([i * 6 + 0.7, 0.3, i * 6 + 5.3, 3.6])
    b.panel({ at: [-L / 2, y, D / 2 - 0.07], u: X, v: Y, size: [L, h, 0.14], stuff: 'partition', grain: 1.1 * g, holes, detail: 0.4, front: { tint: f ? wall : accent }, back: { tint: inside[0] } })
    b.panel({ at: [L / 2, y, -D / 2 + 0.07], u: [-1, 0, 0], v: Y, size: [L, h, 0.14], stuff: 'partition', grain: 1.1 * g, holes, detail: 0.4, front: { tint: f ? wall : accent }, back: { tint: inside[0] } })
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
  const blasts = blastFloors.flatMap(f => colX.flatMap(x => colZ.map(z => ({ time: charge(x, z, f), pos: [x, top(f) + 1.4, z] as Vec3, charge: 1.2 }))))
  return { built: b.finish(), blasts }
}

export const hotel = (quality?: number, floors?: number) => build(quality, floors).built

export const hotelScene: Demolition = {
  id: 'hotel',
  name: 'Grand Hotel',
  blurb: 'Eighteen storeys of concrete frame, 240 charges, from the middle outwards',
  seconds: 14,
  look: { sky: 'day' },
  views: {
    Street: { eye: [70, 34, 90], target: [0, 24, 0], fov: 0.75 },
  },
  dust: { min: [-128, 0, -96], cells: [256, 96, 192], cell: 1 },
  place: { kind: 'city', clear: { x: 45, z: 26 } },
  build: q => build(q),
  solver: () => ({ quiet: 1.45 }),
}
