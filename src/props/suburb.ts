import type { Vec3 } from '../contracts'
import { rng } from '../math'
import { F, Geo, MAT, paint, pick, shade, span, type Collider, type Rand } from './geo'
import { house } from './buildings'
import { truck } from './cars'
import { parkedCar } from './city'
import { ASPHALT, KERB_H, LAWN, PAVING, countryside, patch, relief, road, scatterTrees, siteGround, streetDetail, underlay, KERB } from './ground'
import { excavator } from './machines'
import { Forest, hedge, tuft } from './nature'
import { bin, cone, hose, jersey, lampPost, pallet, rubbleHeap, sign, siteCabin, siteFence, skip, toilet, wheelie } from './street'

const TIMBER = paint(MAT.WOOD, 0xe8e2d6)

/** Wooden garden fence along +x. */
export function boards(g: Geo, r: Rand, L: number, h: number, fine: boolean, colour = 0xd8d6d0) {
  const p = paint(MAT.WOOD, colour), n = Math.max(1, Math.round(L / 1.8)), u = L / n
  for (let i = 0; i < n; i++) {
    g.rnd = Math.floor(r() * 256)
    g.at(i * u, 0, 0, 0, () => {
      g.box(shade(p, 0.8), -0.045, 0, -0.045, 0.045, h + 0.08, 0.045, F.NOBOTTOM, 0.5)
      if (!fine) { g.box(shade(p, span(r, 0.85, 1.05)), 0.045, 0.06, -0.012, u - 0.045, h, 0.012, F.NOBOTTOM, 0.6); return }
      const m = Math.round(u / 0.13), q = (u - 0.09) / m
      for (let k = 0; k < m; k++) g.box(shade(p, span(r, 0.78, 1.08)), 0.045 + k * q + 0.006, 0.05 + 0.02 * r(), 0.014, 0.045 + (k + 1) * q - 0.006, h - 0.02 * r(), 0.034, F.PZ | F.NZ | F.PY, 0.6)
      for (const y of [0.35, h - 0.3]) g.box(shade(p, 0.85), 0.045, y, -0.03, u - 0.045, y + 0.08, 0.013)
    }, 1, 0, span(r, -0.02, 0.02))
  }
}

/** Things people keep behind the house, between z0 (far) and z1. */
function garden(g: Geo, r: Rand, W: number, z0: number, z1: number) {
  const x = span(r, -W / 2 + 3, W / 2 - 3), z = span(r, z0 + 3.5, z1 - 1), k = r(), white = paint(MAT.METAL, 0xe4e4de)
  if (z1 - z0 < 6) return
  if (k < 0.2) { // trampoline
    const p = paint(MAT.METAL, 0x5a6064)
    g.lathe(paint(MAT.FABRIC, 0x3a5f8a), x, z, [[1.75, 0.78], [1.75, 0.83], [1.4, 0.84]], 20); g.lathe(paint(MAT.FABRIC, 0x2a2b2d), x, z, [[1.4, 0.83], [0, 0.8]], 20)
    for (let i = 0; i < 6; i++) { const a = i * 1.0472; g.tube(p, [x + Math.cos(a) * 1.7, 0, z + Math.sin(a) * 1.7], [x + Math.cos(a) * 1.7, 2.5, z + Math.sin(a) * 1.7], 0.025, 0.025, 5) }
  } else if (k < 0.45) { // table, chairs, parasol
    g.tube(white, [x, 0.7, z], [x, 0.74, z], 0.6, 0.6, 14); g.tube(white, [x, 0, z], [x, 2.35, z], 0.022, 0.022, 6)
    g.lathe(paint(MAT.FABRIC, pick(r, [0xd8cdb0, 0x9c3b30, 0x3e6b58])), x, z, [[1.4, 2.1], [0, 2.5]], 8)
    for (let i = 0; i < 4; i++) g.at(x + Math.cos(i * 1.57 + 0.4) * 0.95, 0, z + Math.sin(i * 1.57 + 0.4) * 0.95, -i * 1.57 - 0.4, () => { g.box(white, -0.22, 0.4, -0.22, 0.22, 0.44, 0.22); g.box(white, 0.18, 0.44, -0.22, 0.22, 0.88, 0.22); for (const a of [-0.2, 0.17]) for (const b of [-0.2, 0.17]) g.box(white, a, 0, b, a + 0.03, 0.4, b + 0.03, F.SIDES) })
  } else if (k < 0.62) { // washing line
    for (const s of [-2.2, 2.2]) { g.tube(white, [x + s, 0, z], [x + s, 1.9, z], 0.03, 0.03, 6); g.box(white, x + s - 0.02, 1.86, z - 0.5, x + s + 0.02, 1.9, z + 0.5) }
    for (const q of [-0.4, 0, 0.4]) { g.tube(white, [x - 2.2, 1.88, z + q], [x + 2.2, 1.88, z + q], 0.006, 0.006, 3, false); let a = -1.9; while (a < 1.6) { const w = span(r, 0.4, 1.1), h = span(r, 0.5, 1.2); if (r() < 0.6) g.box(paint(MAT.FABRIC, pick(r, [0xf0eee6, 0x8fa8bd, 0xb8605a, 0xd9c98a, 0x50585f])), x + a, 1.87 - h, z + q - 0.01, x + a + w, 1.87, z + q + 0.01); a += w + 0.12 } }
  } else if (k < 0.8) { // vegetable beds
    for (let i = 0; i < 3; i++) { g.box(TIMBER, x - 1.6, 0, z + i * 1.3 - 0.45, x + 1.6, 0.22, z + i * 1.3 + 0.45, F.NOBOTTOM, 0.6, paint(MAT.DIRT, 0xb8a898)); for (let q = 0; q < 14; q++) tuft(g, r, x - 1.5 + q * 0.23, z + i * 1.3 + span(r, -0.3, 0.3), span(r, 0.15, 0.45), 0.2, pick(r, [0xd8f0b0, 0xc0dca0, 0xf4f0c0]), 6) }
  } else { // greenhouse
    const gl = paint(MAT.GLASS)
    g.at(x, 0, z, 0, () => {
      for (const s of [1, -1]) { g.box(gl, -1.5, 0.05, s > 0 ? 1.2 : -1.21, 1.5, 1.6, s > 0 ? 1.21 : -1.2, s > 0 ? F.PZ : F.NZ); g.quad(gl, s * -1.5, 1.6, s * 1.2, s * 1.5, 1.6, s * 1.2, s * 1.5, 2.3, 0, s * -1.5, 2.3, 0) }
      for (let i = 0; i <= 5; i++) for (const s of [1, -1]) { const X = -1.5 + i * 0.6; g.tube(white, [X, 0, s * 1.2], [X, 1.6, s * 1.2], 0.018, 0.018, 4, false); g.tube(white, [X, 1.6, s * 1.2], [X, 2.3, 0], 0.018, 0.018, 4, false) }
      for (const [y, q] of [[0.05, 1.2], [1.6, 1.2], [2.3, 0], [1.6, -1.2], [0.05, -1.2]]) g.tube(white, [-1.5, y, q], [1.5, y, q], 0.022, 0.022, 4)
    })
  }
}

/** Low garden wall along +x. */
function gardenWall(g: Geo, L: number, h: number, brick: boolean) {
  const p = brick ? paint(MAT.BRICKWORK, 0xe6d0c2) : paint(MAT.PLASTER, 0xd8d0c0)
  g.box(p, 0, 0, -0.12, L, h, 0.12, F.SIDES, 0.55); g.box(paint(MAT.CONCRETE, 0xd3cdc2), -0.03, h, -0.16, L + 0.03, h + 0.06, 0.16)
}

export function powerPole(g: Geo, x: number, z: number, h = 8.6, y = 0): Vec3[] {
  const p = paint(MAT.WOOD, 0xb4aca0), c = paint(MAT.PLASTER, 0xd8d2c4), arms: Vec3[] = []
  g.tube(p, [x, y, z], [x, y + h, z], 0.15, 0.1, 10, true, 0.6)
  for (const k of [0, 1]) {
    const Y = y + h - 0.35 - k * 0.75, a = k ? 0.75 : 1.05
    g.box(shade(p, 0.9), x - 0.055, Y - 0.06, z - a, x + 0.055, Y + 0.06, z + a)
    for (const s of [-0.92, k ? 0.92 : 0, 0.92]) { if (k && s === 0) continue; const Z = z + s * a; g.lathe(c, x, Z, [[0.03, Y + 0.06], [0.05, Y + 0.1], [0.035, Y + 0.14], [0.05, Y + 0.18], [0.02, Y + 0.23], [0, Y + 0.23]], 8); arms.push([x, Y + 0.22, Z]) }
  }
  return arms.slice(0, 5)
}
/** Wire hanging between two points. */
export function wire(g: Geo, a: Vec3, b: Vec3, sag: number, r = 0.011, n = 12) {
  const p = paint(MAT.RUBBER, 0xc8c8c8), P: Vec3[] = []
  for (let i = 0; i <= n; i++) { const t = i / n; P.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]) }
  for (let i = 0; i < n; i++) g.tube(p, P[i], P[i + 1], r, r, 4, false)
}

export function suburb(opts: { clear: { x: number; z: number }; seed?: number }): { mesh: ReturnType<Geo['finish']>; colliders: Collider[] } {
  const seed = opts.seed ?? 11, r = rng(seed), g = new Geo(1 << 21), forest = new Forest(rng(seed + 1))
  // a strip around the free ground takes the fence and everything that stands on the site
  const cx = opts.clear.x + 6.5, cz = opts.clear.z + 0.8, E = 330, H = relief(E, 130, seed)
  const PV = 2, RW = 6.4 // pavement and carriageway
  // streets run along x: one past the front of the site, others behind and in front, joined by two cross streets
  const zs = [cz + PV + RW / 2 + 0.6]
  const pitch = Math.max(78, 2 * (zs[0] + cz + 1.4)) // the gardens behind end short of the site
  const rows = [zs[0] - 3 * pitch, zs[0] - 2 * pitch, zs[0] - pitch, zs[0], zs[0] + pitch, zs[0] + 2 * pitch]
  const cross = [-(cx + 128), cx + 104]
  const lod = (d: number) => (d < 60 ? 0 : d < 105 ? 1 : d < 200 ? 2 : 3)
  const base = paint(MAT.CONCRETE, 0xd8d2c6)

  // ---- lawn everywhere the streets are not, finer near the site
  const hw = PV + RW / 2
  const zcut = [-E, ...rows.flatMap(z => [z - hw, z + hw]), E], xcut = [-E, ...cross.flatMap(x => [x - hw, x + hw]), E]
  for (let j = 0; j + 1 < zcut.length; j++) for (let i = 0; i + 1 < xcut.length; i++) {
    const road = j % 2 === 1, cr = i % 2 === 1, [x0, x1, z0, z1] = [xcut[i], xcut[i + 1], zcut[j], zcut[j + 1]]
    if (road || cr) continue
    const siteCell = x0 < 0 && x1 > 0 && z0 < 0 && z1 > 0
    if (!siteCell) { const d = Math.hypot(Math.max(0, x0, -x1), Math.max(0, z0, -z1)); patch(g, LAWN, x0, z0, x1, z1, 0, d < 60 ? 2.5 : 9, 5, 0.22); continue }
    patch(g, LAWN, x0, z0, -cx, z1, 0, 2, 5, 0.22); patch(g, LAWN, cx, z0, x1, z1, 0, 2, 5, 0.22); patch(g, LAWN, -cx, z0, cx, -cz, 0, 1.6, 5, 0.22)
    if (z1 > cz) patch(g, PAVING, -cx, cz, cx, z1, 0, 1.5, 5, 0.12)
  }
  underlay(g, LAWN, E, cx, cz)
  // ---- carriageways, kerbs, pavements
  const strip = (L: number, make: (f: () => void) => void, d: number) => make(() => {
    const cell = d < 60 ? 1.6 : d < 160 ? 5 : 20
    g.rnd = 50
    patch(g, ASPHALT, 0, -RW / 2, L, RW / 2, 0, cell, 2, 0.17)
    for (const s of [1, -1]) {
      const n = Math.max(1, Math.round(L / (d < 60 ? 2 : 14)))
      for (let i = 0; i < n; i++) {
        const a = (L * i) / n, b = (L * (i + 1)) / n, t = shade(KERB, span(r, 0.84, 1)), z = RW / 2, k = z + 0.14, e = z + PV
        const q = (za: number, ya: number, zb: number, yb: number, p = t, o1 = 1, o2 = 1) => s > 0 ? g.quad(p, b, ya, za, a, ya, za, a, yb, zb, b, yb, zb, o1, o1, o2) : g.quad(p, a, ya, -za, b, ya, -za, b, yb, -zb, a, yb, -zb, o1, o1, o2)
        q(z, -0.02, z, KERB_H, t, 0.5); q(z, KERB_H, k, KERB_H)
        g.quad(shade(base, 0.7), s > 0 ? a : b, -0.01, s * e, s > 0 ? b : a, -0.01, s * e, s > 0 ? b : a, KERB_H, s * e, s > 0 ? a : b, KERB_H, s * e, 0.5)
      }
      if (s > 0) patch(g, PAVING, 0, RW / 2 + 0.14, L, RW / 2 + PV, KERB_H, d < 60 ? 1.6 : 10, 3, 0.13)
      else patch(g, PAVING, 0, -RW / 2 - PV, L, -RW / 2 - 0.14, KERB_H, d < 60 ? 1.6 : 10, 3, 0.13)
      if (d < 60) g.solid(0, -0.3, s > 0 ? RW / 2 : -RW / 2 - PV, L, KERB_H, s > 0 ? RW / 2 + PV : -RW / 2)
    }
    if (d < 250) streetDetail(g, r, L, RW, d < 60 ? 0 : d < 150 ? 1 : 2, { centre: false })
  })
  const xi = [-E, ...cross.flatMap(x => [x - hw, x + hw]), E]
  for (const z of rows) for (let i = 0; i + 1 < xi.length; i += 2) strip(xi[i + 1] - xi[i], f => g.at(xi[i], 0, z, 0, f), Math.hypot(Math.max(0, xi[i], -xi[i + 1]), z))
  for (const x of cross) {
    for (let j = 0; j + 1 < zcut.length; j += 2) strip(zcut[j + 1] - zcut[j], f => g.at(x, 0, zcut[j + 1], Math.PI / 2, f), Math.hypot(x, Math.max(0, zcut[j], -zcut[j + 1])))
    for (const z of rows) {
      patch(g, ASPHALT, x - RW / 2, z - hw, x + RW / 2, z + hw, 0, 3, 2, 0.17); patch(g, ASPHALT, x - hw, z - RW / 2, x - RW / 2, z + RW / 2, 0, 3, 2, 0.17); patch(g, ASPHALT, x + RW / 2, z - RW / 2, x + hw, z + RW / 2, 0, 3, 2, 0.17)
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const a = x + sx * RW / 2, b = x + sx * hw, c = z + sz * RW / 2, d = z + sz * hw; g.box(PAVING, Math.min(a, b), -0.02, Math.min(c, d), Math.max(a, b), KERB_H, Math.max(c, d), F.NOBOTTOM, 0.6) }
    }
  }

  // ---- plots with houses on both sides of every street
  const plot = (W: number, depth: number, d: number, make: (f: () => void) => void) => make(() => {
    // local: x along the street, street edge at z = 0, garden towards -z
    const L = lod(d), w = span(r, 9, 12.5), dd = span(r, 8, 10), storeys = r() < 0.75 ? 2 : 1, setback = span(r, 5.5, 8), garage = r() < 0.5 && W > w + 7.5
    const hx = garage ? -1.9 : span(r, -1, 1), hz = -setback - dd / 2, turn = span(r, -0.025, 0.025), door = hx + span(r, -1.5, 1.5)
    g.at(hx, 0, hz, turn, () => house(g, r, { w, d: dd, storeys, lod: L, garage, porch: r() < 0.45, hip: r() < 0.25 ? span(r, 0.6, 1) : 0 }))
    if (L > 2) return
    const drive = garage ? hx + w / 2 + 1.6 : W / 2 - 2.1, beside = drive - 1.7 > hx + w / 2, dl = garage ? setback + 0.7 : beside ? setback + 4 : setback - 0.2 // on narrow plots the car stands in front of the house
    g.rnd = Math.floor(r() * 256)
    patch(g, pick(r, [PAVING, ASPHALT, PAVING]), drive - 1.5, -dl, drive + 1.5, 0, 0.022, 2, 3, 0.12)
    if (L < 2) { patch(g, PAVING, door - 0.6, -setback + 0.05, door + 0.6, 0, 0.018, 1.5, 4, 0.12); patch(g, PAVING, hx - 3, hz - dd / 2 - 3.2, hx + 3, hz - dd / 2, 0.03, 2, 4, 0.1) }
    if (r() < 0.62) parkedCar(g, r, drive, -dl + (garage || beside ? 3.2 : 2.6), r() < 0.5 ? Math.PI / 2 : -Math.PI / 2, 0.024)
    // front boundary, leaving drive and path open
    const k = r(), parts: [number, number][] = [[-W / 2 + 0.3, door - 0.8], [door + 0.8, drive - 1.7], [drive + 1.7, W / 2 - 0.3]]
    for (const [a, b] of parts) if (b - a > 0.8) g.at(a, 0, -0.35, 0, () => {
      if (k < 0.35) hedge(g, r, b - a, span(r, 0.9, 1.3), 0.6, d < 42, pick(r, [0xd8e2c4, 0xc4d2b4, 0xf0f0cc]))
      else if (k < 0.6) gardenWall(g, b - a, 0.6, r() < 0.6)
      else if (k < 0.8) boards(g, r, b - a, 0.95, d < 52, pick(r, [0xffffff, 0xd0c8ba]))
    })
    // side and back boundaries
    const back = -depth
    g.at(-W / 2, 0, -setback - 1, Math.PI / 2, () => (r() < 0.6 ? boards(g, r, depth - setback - 1, 1.75, d < 52, pick(r, [0xd6d4cc, 0xbfc3c4, 0xeee2d0])) : hedge(g, r, depth - setback - 1, span(r, 1.5, 2.1), 0.8, d < 42)))
    g.at(-W / 2, 0, back + 0.06, 0, () => boards(g, r, W, 1.7, false)) // the garden behind has its own
    if (L < 2) {
      if (r() < 0.6) g.at(span(r, -W / 2 + 2.5, W / 2 - 2.5), 0, back + 2.2, pick(r, [0, Math.PI]), () => { // shed
        const c = shade(TIMBER, span(r, 0.7, 1)); g.box(c, -1.3, 0, -1, 1.3, 2, 1, F.SIDES, 0.6)
        g.quad(paint(MAT.ASPHALT, 0xb5b0a8), -1.45, 2, 1.15, 1.45, 2, 1.15, 1.45, 2.35, -1.15, -1.45, 2.35, -1.15); g.box(shade(c, 0.8), -0.4, 0.05, 1, 0.4, 1.85, 1.02)
      })
      if (r() < 0.8) wheelie(g, r, drive + 1.9, -setback - 0.4, 0.1, 0.0)
      for (let i = 0; i < 4; i++) { const s = r() < 0.5 ? -1 : 1; forest.put(g, 'shrub', s * span(r, 2, W / 2 - 1), pick(r, [-setback + 0.9, -1.4, back + 1.5]), 0, span(r, 0.45, 0.95), 40) }
    }
    if (L < 2) garden(g, r, W, back, -setback - dd - 3.6)
    const n = Math.floor(span(r, 1, 3.4))
    for (let i = 0; i < n; i++) forest.put(g, pick(r, ['maple', 'birch', 'linden', 'spruce', 'maple', 'oak']), span(r, -W / 2 + 2, W / 2 - 2), span(r, back + 2, -setback - dd - 5), 0, span(r, 0.5, 0.9), 40)
    if (r() < 0.35) forest.put(g, pick(r, ['maple', 'birch']), span(r, -W / 2 + 1.5, W / 2 - 3), -span(r, 2, 3), 0, span(r, 0.45, 0.65), 40)
  })
  for (const z of rows) for (const s of [1, -1]) {
    let x = -E + 8
    while (x < E - 24) {
      let W = span(r, 16, 23)
      const e = z + s * hw // edge of the pavement
      // the side of the front street that holds the site: fill up to its fences exactly
      const mine = z === zs[0] && s < 0
      if (mine && x < cx && x + W > -cx) { if (x < -cx - 13) W = -cx - x; else { x = cx; continue } }
      const m = x + W / 2
      if (cross.some(c => Math.abs(m - c) < W / 2 + hw)) { x += 3; continue }
      const d = Math.hypot(m, e - s * -8), depth = (pitch - 2 * hw) / 2
      plot(W, depth, d, f => g.at(m, 0, e, s < 0 ? 0 : Math.PI, f))
      if (d < 235 && r() < 0.42 && !(z === zs[0] && Math.abs(Math.abs(m) - cx - 15) < 4)) parkedCar(g, r, m, z + s * (RW / 2 - 1.15), s > 0 ? 0 : Math.PI)
      x += W
    }
  }

  // ---- power line and lamps along the front street
  const zl = zs[0] + hw - 0.45
  let last: Vec3[] | null = null
  for (let x = -224; x <= 230; x += 37.5) {
    if (cross.some(c => Math.abs(x - c) < 6)) { continue }
    const a = powerPole(g, x, zl, 8.6, KERB_H)
    if (last) a.forEach((p, i) => wire(g, last![i], p, 0.75, 0.011, Math.abs(x) < 90 ? 14 : 6))
    if (Math.abs(x) < 120 && Math.round((x + 224) / 37.5) % 2) wire(g, a[4], [x + 7, 5.4, zl + 9], 0.35, 0.009, 8)
    last = a
  }
  for (const z of rows) for (let x = -E + 20; x < E; x += 42) if (Math.hypot(x, z) < 230 && !cross.some(c => Math.abs(x - c) < 7)) lampPost(g, x + (z === zs[0] ? 9 : 0), z - RW / 2 - 0.5, Math.PI / 2 * -1, 6.2)

  // ---- the site
  siteGround(g, r, cx, cz, undefined, 0.7)
  const fence = (L: number, x: number, z: number, yaw: number, c = 0.7) => g.at(x, 0, z, yaw, () => siteFence(g, r, L, () => (r() < c ? 0x3f6f5a : null), true))
  fence(cx - 4.5, -cx + 0.3, cz - 0.4, 0); fence(cx - 4.5, 4.2, cz - 0.4, 0); g.at(-4.2, 0, cz - 0.4, -0.3, () => siteFence(g, r, 3.5, () => null, true))
  fence(2 * cz - 1, cx - 0.4, cz - 0.4, Math.PI / 2, 0.85); fence(2 * cz - 1, -cx + 0.4, -cz + 0.4, -Math.PI / 2, 0.8)
  g.at(-cx, 0, -cz + 0.1, 0, () => boards(g, r, 2 * cx, 1.75, true, 0xc9c8c4))
  if (cz > 12) g.at(cx - 3.4, 0, -2, Math.PI / 2, () => { excavator(g, 0xd8a01f, 0.06); g.solid(-2.4, 0, -1.6, 2.4, 3, 1.6) })
  skip(g, r, cx - 2.1, cz - 5.4, 1.6, 0x2f6d8f); toilet(g, r, cx - 1.5, cz - 1.5, -1.5)
  for (let i = 0; i < 3; i++) pallet(g, r, -cx + 2 + i * 1.5, cz - 1.9, span(r, -0.15, 0.15), 0, 1 + Math.floor(r() * 5))
  siteCabin(g, r, -cx + 2.1, cz - 7.2, Math.PI / 2 + 0.02, 0, 0xd9dcda)
  rubbleHeap(g, r, cx - 3.5, -cz + 3.4, 2.1, 1, paint(MAT.DIRT, 0xbfae98), 60)
  hose(g, r, [[cx - 5.6, cz + 0.7], [cx - 5, cz - 1.4], [cx - 4.3, cz - 4], [cx - 5.6, cz - 7], [cx - 4.8, cz - 9.6]])
  for (let i = 0; i < 2600; i++) { const e = r() < 0.5, x = e ? pick(r, [-1, 1]) * (cx - r() * 0.7) : span(r, -cx, cx), z = e ? span(r, -cz, cz) : (r() < 0.7 ? -1 : 1) * (cz - r() * 0.4); tuft(g, r, x, z, span(r, 0.08, 0.32), 0, pick(r, [0xf0f2d0, 0xfff0c0, 0xd4dfb8, 0xffe8b0]), 5) }
  for (let i = 0; i < 9; i++) cone(g, r, -9 + i * 2.3 + span(r, -0.2, 0.2), zs[0] - RW / 2 + 0.5)
  for (let i = 0; i < 3; i++) { jersey(g, r, cx + 15, zs[0] - 2.1 + i * 2.05, Math.PI / 2, true); jersey(g, r, -cx - 15, zs[0] - 2.1 + i * 2.05, Math.PI / 2, true) }
  sign(g, r, cx + 13, zs[0] - RW / 2 - 0.5, -Math.PI / 2 + Math.PI, 3); sign(g, r, -cx - 13, zs[0] - RW / 2 - 0.5, -Math.PI / 2, 3)
  g.at(12.5, 0, zs[0] - 1.6, 0.015, () => { truck(g, r, 'tipper', 0xe0dfd8); g.solid(-4.1, 0, -1.25, 4.1, 2.9, 1.25) })
  bin(g, r, -cx - 22, zs[0] - RW / 2 - 0.6, 0)
  // grass at the edges of the neighbours' lawns
  for (let i = 0; i < 3400; i++) { const a = r() * 6.283, d = Math.max(cx, cz) + 1 + r() ** 1.6 * 34, x = Math.cos(a) * d, z = Math.sin(a) * d; if ((Math.abs(x) < cx + 0.1 && Math.abs(z) < cz + 0.1) || Math.abs(z - zs[0]) < hw + 0.05) continue; tuft(g, r, x, z, span(r, 0.05, 0.13), 0, pick(r, [0xf0f2d0, 0xfff0c8, 0xe0e8c4]), 4) }

  countryside(g, E, H, seed)
  for (const x of cross) for (const s of [1, -1]) road(g, H, x, s * E, 0, s, RW, seed + x + s)
  for (const s of [1, -1]) road(g, H, s * E, zs[0], s, 0, RW, seed + 5 * s)
  // the other streets end at a hedge
  for (const z of rows) if (z !== zs[0]) for (const s of [1, -1]) {
    g.at(s * (E - 0.6), 0, z + hw + 3, Math.PI / 2, () => hedge(g, r, 2 * hw + 6, 1.5, 0.9, false))
    for (const q of [-7, 1, 8]) forest.put(g, pick(r, ['maple', 'birch', 'oak']), s * (E + 3), z + q + span(r, -2, 2), 0, span(r, 0.6, 0.9))
  }
  scatterTrees(g, r, forest, 110, E * 1.0, E * 2.6, H, (x, z) => Math.max(Math.abs(x), Math.abs(z)) > E + 6 && Math.abs(z - zs[0]) > 14 && cross.every(c => Math.abs(x - c) > 14))
  return { mesh: g.finish(), colliders: g.colliders }
}
