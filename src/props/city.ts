import { rng } from '../math'
import { F, Geo, MAT, paint, pick, shade, span, type Collider, type Rand } from './geo'
import { building, letters, style, type Style } from './buildings'
import { CAR_BOX, someCar, truck } from './cars'
import { ASPHALT, KERB_H, LAWN, PAVING, bend, countryside, kerbed, patch, relief, road, scatterTrees, siteGround, streetDetail, underlay, zebra } from './ground'
import { excavator } from './machines'
import { Forest, hedge, tuft } from './nature'
import { bench, bicycleRack, bin, bollard, busStop, cone, hoarding, hose, jersey, lampPost, pallet, rubbleHeap, sign, siteCabin, siteFence, skip, toilet, trafficLight, wheelie } from './street'

const RING = 3.5 // pavement width
type Rect = [x0: number, z0: number, x1: number, z1: number]
const mid = (q: Rect): [number, number] => [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2]

/** Distance from the site to the closest point of a rectangle. */
const gap = (q: Rect) => Math.hypot(Math.max(0, q[0], -q[2]), Math.max(0, q[1], -q[3]))
/** Distance that matters for detail: people watch from around the site and from the square in front of it (+z). */
export const focus = (x: number, z: number) => Math.min(Math.hypot(x, z), 34 + Math.hypot(Math.max(0, Math.abs(x) - 40), z - 105))
const lodAt = (d: number) => (d < 72 ? 0 : d < 110 ? 1 : d < 185 ? 2 : 3)

export function parkedCar(g: Geo, r: Rand, x: number, z: number, yaw: number, y = 0, solid = true) {
  const w = g.world(x, y, z), d = focus(w[0], w[2])
  g.at(x + span(r, -0.25, 0.25), y, z + span(r, -0.12, 0.12), yaw + span(r, -0.03, 0.03) + (r() < 0.12 ? Math.PI : 0), () => {
    someCar(g, r, d < 50 ? 0 : d < 84 ? 1 : d < 130 ? 2 : 3)
    if (solid && d < 160) g.solid(-CAR_BOX[0], 0, -CAR_BOX[2], CAR_BOX[0], CAR_BOX[1] * 2, CAR_BOX[2])
  })
}

/** Fence around the site with an open gate towards +z. */
function siteKit(g: Geo, r: Rand, cx: number, cz: number) {
  const pad = 0.6, fx = cx - pad, fz = cz - pad
  const cloth = [0x3f6f5a, 0xe3e1da, 0x2f5f8a]
  const c = pick(r, cloth), cover = () => (r() < 0.62 ? c : r() < 0.5 ? cloth[1] : null)
  const run = (L: number, x: number, z: number, yaw: number) => g.at(x, 0, z, yaw, () => siteFence(g, r, L, cover, true))
  const G = 7 // gate
  run(fx - G / 2, -fx, fz, 0); run(fx - G / 2, G / 2, fz, 0)
  g.at(-G / 2, 0, fz, 0.9, () => siteFence(g, r, 3.5, () => null, true)); g.at(G / 2, 0, fz, Math.PI - 1.25, () => siteFence(g, r, 3.5, () => null, true))
  g.at(fx, 0, -fz, Math.PI, () => hoarding(g, r, 2 * fx, 0xdfe2dd))
  run(2 * fz, fx, fz, Math.PI / 2); run(2 * fz, -fx, -fz, -Math.PI / 2)
}

export function city(opts: { clear: { x: number; z: number }; seed?: number }): { mesh: ReturnType<Geo['finish']>; colliders: Collider[] } {
  const seed = opts.seed ?? 7, r = rng(seed), g = new Geo(1 << 21), forest = new Forest(rng(seed + 1))
  // a strip around the free ground takes the fence and everything that stands on the site
  const cx = opts.clear.x + 8, cz = opts.clear.z + 5.5
  const near = Math.hypot(cx, cz) + 28
  // streets: centre and width; the first of each side bounds the site
  const lay = (first: number, w0: number, blocks: number[], widths: number[]) => {
    const out: { c: number; w: number }[] = [{ c: first + w0 / 2, w: w0 }]
    let e = first + w0
    for (let i = 0; i < blocks.length; i++) { e += blocks[i]; out.push({ c: e + widths[i] / 2, w: widths[i] }); e += widths[i] }
    return out
  }
  const jitter = (a: number[]) => a.map(x => x + Math.round(span(r, -9, 9)))
  const px = lay(cx + RING, 10, jitter([84, 100, 92, 88]), [9, 13, 9, 9]), nx = lay(cx + RING, 10, jitter([92, 78, 104, 90]), [10, 9, 12, 9])
  const pz = lay(cz + RING, 16, jitter([88, 84, 96, 90]), [10, 9, 11, 9]), nz = lay(cz + RING, 10, jitter([72, 90, 84, 92]), [9, 12, 9, 9])
  const X = [...nx.map(q => ({ c: -q.c, w: q.w })).reverse(), ...px], Z = [...nz.map(q => ({ c: -q.c, w: q.w })).reverse(), ...pz]
  const E = Math.max(-X[0].c, X.at(-1)!.c, -Z[0].c, Z.at(-1)!.c) + 60
  const H = relief(E, 90, seed)

  // ---- roads
  const cellAt = (d: number) => (d < near + 30 ? 2.2 : d < 260 ? 7 : 40)
  const cuts = (a: { c: number; w: number }[]) => { const o: [number, number, boolean][] = []; let e = -E; for (const s of a) { o.push([e, s.c - s.w / 2, false], [s.c - s.w / 2, s.c + s.w / 2, true]); e = s.c + s.w / 2 } o.push([e, E, false]); return o }
  const cxs = cuts(X), czs = cuts(Z)
  const blocks: Rect[] = []
  for (const [x0, x1, sx] of cxs) for (const [z0, z1, sz] of czs) {
    const q: Rect = [x0, z0, x1, z1]
    if (sx || sz) { g.rnd = 40; patch(g, ASPHALT, x0, z0, x1, z1, 0, cellAt(gap(q)), 1) } else blocks.push(q)
  }
  for (const s of Z) for (const [x0, x1, st] of cxs) if (!st) {
    const d = Math.hypot(Math.max(0, x0, -x1), s.c), fine = d < near + 20 ? 0 : d < 200 ? 1 : d < 330 ? 2 : 3
    if (fine < 3) g.at(x0, 0, s.c, 0, () => streetDetail(g, r, x1 - x0, s.w, fine, { lanes: s.w > 14 ? 4 : 2, bays: s.w < 14 && s.w > 9.5 ? [[9, x1 - x0 - 9]] : [] }))
  }
  for (const s of X) for (const [z0, z1, st] of czs) if (!st) {
    const d = Math.hypot(Math.max(0, z0, -z1), s.c), fine = d < near + 20 ? 0 : d < 200 ? 1 : d < 330 ? 2 : 3
    if (fine < 3) g.at(s.c, 0, z1, Math.PI / 2, () => streetDetail(g, r, z1 - z0, s.w, fine, { bays: s.w > 9.5 ? [[9, z1 - z0 - 9]] : [] }))
  }
  // crossings around the site
  for (const s of Z) for (const t of X) {
    const d = Math.hypot(s.c, t.c)
    if (d > near + 45) continue
    const a = t.w / 2 + 6, b = s.w / 2 + 6
    for (const k of [-1, 1]) {
      zebra(g, t.c + k * a, s.c - s.w / 2, s.c + s.w / 2)
      g.at(t.c, 0, s.c + k * b, Math.PI / 2, () => zebra(g, 0, -t.w / 2, t.w / 2))
      const o = 1.0
      trafficLight(g, t.c + k * (t.w / 2 + o), s.c + (s.w / 2 + o) * k, k > 0 ? Math.PI : 0, 0, s.w > 12)
      trafficLight(g, t.c - k * (t.w / 2 + o), s.c + (s.w / 2 + o) * k, k > 0 ? Math.PI / 2 : -Math.PI / 2, 2, false)
    }
  }

  // ---- parked cars and street furniture along the kerbs
  const along = (L: number, w: number, make: (f: () => void) => void, dist: number, sides = [1, -1]) => make(() => {
    const thin = dist > 220 ? 0.26 : dist > 130 ? 0.42 : 0.66
    if (w < 14 && w > 8.5 && dist < 330) for (const s of sides) for (let x = 12; x < L - 12; x += 5.6) if (r() < thin * (s > 0 ? 1 : 0.8)) parkedCar(g, r, x, s * (w / 2 - 1.12), s > 0 ? 0 : Math.PI)
    if (dist < 200) for (const s of sides) for (let x = 14 + (s > 0 ? 0 : 13); x < L - 6; x += 27) lampPost(g, x, s * (w / 2 + 0.6), s > 0 ? Math.PI / 2 : -Math.PI / 2, 8.4, KERB_H, dist < 90)
    if (dist < 130) for (const s of sides) for (let x = 9; x < L - 8; x += span(r, 11, 24)) {
      const k = r(), z = s * (w / 2 + 0.55), yaw = s > 0 ? Math.PI / 2 : -Math.PI / 2
      if (k < 0.3) sign(g, r, x, z, yaw)
      else if (k < 0.5) bin(g, r, x, z, yaw)
      else if (k < 0.62) for (let i = 0; i < 5; i++) bollard(g, x + i * 1.5, z)
      else if (k < 0.72) wheelie(g, r, x, s * (w / 2 + 2.9), yaw + Math.PI, KERB_H, true)
      else if (k < 0.8) bicycleRack(g, x, z + s * 0.5, 0, 4)
    }
  })
  for (const s of Z) for (const [x0, x1, st] of cxs) if (!st) along(x1 - x0, s.w, f => g.at(x0, 0, s.c, 0, f), Math.hypot(Math.max(0, x0, -x1), s.c))
  for (const s of X) for (const [z0, z1, st] of czs) if (!st) along(z1 - z0, s.w, f => g.at(s.c, 0, z1, Math.PI / 2, f), Math.hypot(Math.max(0, z0, -z1), s.c))

  // ---- blocks
  underlay(g, ASPHALT, E, cx + RING, cz + RING)
  for (const q of blocks) {
    const d = gap(q), fine = d < near ? 0 : d < 220 ? 1 : 2, [x0, z0, x1, z1] = q, edge = x0 <= -E || x1 >= E || z0 <= -E || z1 >= E
    const site = x0 < 0 && x1 > 0 && z0 < 0 && z1 > 0
    if (site) {
      kerbed(g, r, x0, z0, x1, z1, RING, 0)
      g.at(0, 0.004, 0, 0, () => siteGround(g, r, cx, cz)) // covers the footings
      continue
    }
    if (edge) { patch(g, LAWN, x0, z0, x1, z1, 0.004 - 0.01, 45, 2, 0.12); continue }
    kerbed(g, r, x0, z0, x1, z1, RING, fine)
    patch(g, PAVING, x0 + 1, z0 + 1, x1 - 1, z1 - 1, KERB_H - 0.03, 60)
    // the kerbed plinth as a thin solid
    if (fine === 0) g.solid(x0, -0.4, z0, x1, KERB_H, z1)
    const i: Rect = [x0 + RING, z0 + RING, x1 - RING, z1 - RING], [mx, mz] = mid(q)
    const front = Math.abs(mx) < cx + 5 && z0 > 0 && z0 < cz + 40
    if (front) square(g, r, forest, i)
    else if (d > 60 && r() < 0.1) park(g, r, forest, i, fine)
    else if (d > 40 && r() < 0.2) estate(g, r, forest, i)
    else if (d > 90 && r() < 0.12) offices(g, r, forest, i)
    else perimeter(g, r, forest, i)
  }

  site(g, r, cx, cz)
  street(g, r, forest, cx, cz)

  // ---- beyond the streets: loose suburbs, woods, hills, a few towers
  const out = [X[1], X[5], X[7]], outZ = [Z[2], Z[5], Z[7]]
  const onRoad = (x: number, z: number, d: number) => (Math.abs(z) > Math.abs(x) ? out.some(s => Math.abs(x - s.c) < d) : outZ.some(s => Math.abs(z - s.c) < d))
  const loose = (x: number, z: number, yaw: number, big: boolean, w: number) => {
    const st = style(r, { ground: 'flat', win: [1.5, 1.4], bay: big ? 3.4 : 3.8, kind: big ? pick(r, ['balconies', 'ribbon', 'punched'] as const) : 'punched' })
    g.at(x, H(x, z) - 0.6, z, yaw, () => building(g, r, { w, d: big ? span(r, 13, 18) : span(r, 9, 13), storeys: big ? Math.floor(span(r, 6, 17)) : 2 + Math.floor(r() * 3), st, lod: 3, roof: big ? 'flat' : 'pitched' }))
  }
  const exit = (x: number, z: number, dx: number, dz: number, w: number) => {
    const id = seed + Math.round(x + z) + dx + dz
    road(g, H, x, z, dx, dz, w, id)
    // houses thin out along the road
    for (const side of [1, -1]) for (let t = span(r, 12, 30); t < 560;) {
      const W = span(r, 11, 19), s = side * (w / 2 + span(r, 13, 17)) + bend(t, id)
      if (r() < 0.9 - t / 700) loose(x + dx * t - dz * s, z + dz * t + dx * s, Math.atan2(side * dz, -side * dx) + span(r, -0.05, 0.05), false, W)
      if (r() < 0.25) { const q = s + side * span(r, 13, 19); forest.put(g, pick(r, ['maple', 'linden', 'oak']), x + dx * t - dz * q, z + dz * t + dx * q, H(x + dx * t - dz * q, z + dz * t + dx * q), span(r, 0.6, 1)) }
      t += W + span(r, 9, 9 + t / 14)
    }
  }
  for (const s of [1, -1]) { for (const q of out) exit(q.c, s * E, 0, s, q.w); for (const q of outZ) exit(s * E, q.c, s, 0, q.w) }
  for (let i = 0; i < 80; i++) {
    const a = r() * 6.283, d = E + r() ** 1.7 * 900, x = Math.cos(a) * d * 1.25, z = Math.sin(a) * d * 1.25, big = r() < 0.2
    if (Math.max(Math.abs(x), Math.abs(z)) < E - 34 || onRoad(x, z, 84)) continue
    loose(x, z, Math.round((a + 0.3) * 1.27) * 0.785 + span(r, -0.2, 0.2), big, big ? span(r, 18, 46) : span(r, 11, 22))
  }
  countryside(g, E, H, seed, 60)
  scatterTrees(g, r, forest, 80, E * 0.98, E * 2, H, (x, z) => Math.max(Math.abs(x), Math.abs(z)) > E - 50 && !onRoad(x, z, 14))
  return { mesh: g.finish(), colliders: g.colliders }
}

/** Closed rows of town houses around a yard. */
function perimeter(g: Geo, r: Rand, forest: Forest, q: Rect) {
  const [x0, z0, x1, z1] = q, W = x1 - x0, D = z1 - z0, dp = Math.min(12.5, D * 0.3), dist = gap(q)
  const yard = r() < 0.5 ? LAWN : PAVING
  // yards reach a little under the pavement, or one sees through the seam
  patch(g, yard, x0 - 0.15, z0 - 0.15, x1 + 0.15, z1 + 0.15, KERB_H - 0.006, dist < 160 ? 5 : 30, 6, 0.16)
  const base = 3 + Math.floor(r() * 3)
  const line = (L: number, make: (f: () => void) => void, corner: boolean) => make(() => {
    let x = 0, first = true
    while (x < L - 1) {
      let w = span(r, 13, 25)
      if (L - x - w < 11) w = L - x
      const c = g.world(x + w / 2, 0, -dp / 2), d = Math.hypot(c[0], c[2]), lod = lodAt(d - 12)
      const st = style(r), storeys = Math.max(2, base + Math.floor(span(r, -1, 2.3))) + (corner && first && r() < 0.3 ? 1 : 0), last = x + w >= L - 0.01
      if (r() < 0.045 && !first && !last) { x += w * 0.7; first = false; continue } // a gap: war-time lot, now parking
      g.at(x + w / 2, KERB_H - 0.015, -dp / 2 - span(r, 0, 0.12), 0, () => building(g, r, { w, d: dp, storeys, st, lod, ends: [corner && first, corner && last], roof: r() < 0.45 ? 'pitched' : 'flat' }))
      x += w
      first = false
    }
  })
  line(W, f => g.at(x0, 0, z1, 0, f), true)
  line(W, f => g.at(x1, 0, z0, Math.PI, f), true)
  line(D - 2 * dp - 0.4, f => g.at(x1, 0, z1 - dp - 0.2, Math.PI / 2, f), false)
  line(D - 2 * dp - 0.4, f => g.at(x0, 0, z0 + dp + 0.2, -Math.PI / 2, f), false)
  const n = Math.round(((W - 2 * dp) * (D - 2 * dp)) / 260)
  for (let i = 0; i < n; i++) forest.put(g, pick(r, ['linden', 'maple', 'birch', 'maple']), span(r, x0 + dp + 5, x1 - dp - 5), span(r, z0 + dp + 5, z1 - dp - 5), KERB_H, span(r, 0.6, 0.95), 0)
  if (dist < 200) for (let i = 0; i < 5; i++) parkedCar(g, r, span(r, x0 + dp + 5, x1 - dp - 5), z0 + dp + 3.4, Math.PI / 2, KERB_H + 0.016, false)
}

/** Apartment slabs on lawns. */
function estate(g: Geo, r: Rand, forest: Forest, q: Rect) {
  const [x0, z0, x1, z1] = q, st = style(r, { kind: 'balconies', wall: paint(MAT.PLASTER, pick(r, [0xe6e2d6, 0xd6cfbf, 0xcbd0cf])), ground: 'flat', groundH: 3, storey: 2.85, bands: false }), W = Math.min(62, x1 - x0 - 14)
  patch(g, LAWN, x0 - 0.15, z0 - 0.15, x1 + 0.15, z1 + 0.15, KERB_H - 0.006, 6, 8, 0.2)
  const n = Math.max(1, Math.floor((z1 - z0) / 38)), storeys = 6 + Math.floor(r() * 6)
  for (let i = 0; i < n; i++) {
    const z = z0 + ((z1 - z0) * (i + 0.5)) / n, x = (x0 + x1) / 2 + span(r, -4, 4)
    g.at(x, KERB_H - 0.015, z, 0, () => building(g, r, { w: W, d: 12, storeys: storeys + Math.floor(span(r, -1, 2)), st: { ...st, seed: Math.floor(r() * 1e6) }, lod: lodAt(Math.hypot(x, z) - 20) }))
    patch(g, PAVING, x0 + 1, z + 9, x1 - 1, z + 11, KERB_H + 0.03, 4, 4)
    for (let k = 0; k < 7; k++) forest.put(g, pick(r, ['birch', 'linden', 'maple', 'oak']), span(r, x0 + 3, x1 - 3), z + pick(r, [-1, 1]) * span(r, 13, 17), KERB_H, span(r, 0.8, 1.05), 0)
  }
}

function offices(g: Geo, r: Rand, forest: Forest, q: Rect) {
  const [x0, z0, x1, z1] = q, x = (x0 + x1) / 2, z = (z0 + z1) / 2
  patch(g, PAVING, x0 - 0.15, z0 - 0.15, x1 + 0.15, z1 + 0.15, KERB_H - 0.006, 8, 3, 0.1)
  const glassy = r() < 0.65, st: Style = style(r, { kind: glassy ? 'curtain' : 'ribbon', wall: paint(glassy ? MAT.METAL : MAT.CONCRETE, pick(r, [0xb9c0c2, 0x8f989c, 0xd6d3ca])), frame: paint(MAT.METAL, 0x7d8488), storey: 3.6, groundH: 4.6, ground: 'flat', bands: false })
  const lod = lodAt(Math.hypot(x, z) - 20)
  g.at(x, KERB_H - 0.015, z, 0, () => building(g, r, { w: Math.min(44, x1 - x0 - 16), d: Math.min(26, z1 - z0 - 14), storeys: 9 + Math.floor(r() * 9), st, lod }))
  for (let k = 0; k < 8; k++) forest.put(g, 'maple', k % 2 ? x0 + 3 : x1 - 3, z0 + 4 + ((z1 - z0 - 8) * k) / 8, KERB_H, 0.7, 0)
}

function park(g: Geo, r: Rand, forest: Forest, q: Rect, fine: number) {
  const [x0, z0, x1, z1] = q
  patch(g, LAWN, x0 - 0.15, z0 - 0.15, x1 + 0.15, z1 + 0.15, KERB_H - 0.006, fine < 2 ? 5 : 20, 11, 0.2)
  const n = Math.round(((x1 - x0) * (z1 - z0)) / 230)
  for (let i = 0; i < n; i++) forest.put(g, pick(r, ['linden', 'oak', 'maple', 'birch', 'oak']), span(r, x0 + 4, x1 - 4), span(r, z0 + 4, z1 - 4), KERB_H, span(r, 0.75, 1.1), 0)
}

/** Open square in front of the site: the place to watch from. Lawns, paths, a car park; high trees only at its ends. */
function square(g: Geo, r: Rand, forest: Forest, q: Rect) {
  const [x0, z0, x1, z1] = q, W = x1 - x0, y = KERB_H, zp = z0 + 6, xm = (x0 + x1) / 2
  const cut = z0 + (z1 - z0) * 0.42
  // paved front, two lawns with a path between them, car park behind
  patch(g, PAVING, x0, z0, x1, zp, y, 2, 3, 0.1)
  const lawn = (a: number, b: number) => {
    patch(g, LAWN, a, zp, b, cut, y + 0.03, 1.6, 21, 0.22)
    const e = shade(paint(MAT.CONCRETE, 0xd5d0c6), 0.95)
    g.box(e, a - 0.1, y, zp - 0.1, b + 0.1, y + 0.05, zp, F.ALL & ~F.NY); g.box(e, a - 0.1, y, cut, b + 0.1, y + 0.05, cut + 0.1, F.ALL & ~F.NY); g.box(e, a - 0.1, y, zp, a, y + 0.05, cut, F.ALL & ~F.NY); g.box(e, b, y, zp, b + 0.1, y + 0.05, cut, F.ALL & ~F.NY)
    for (let i = 0; i < (b - a) * 9; i++) { const X = r() < 0.5 ? span(r, a, b) : pick(r, [a + 0.1, b - 0.1]), Zz = r() < 0.6 ? pick(r, [zp + 0.12, cut - 0.12]) + span(r, -0.08, 0.08) : span(r, zp, cut); tuft(g, r, X, Zz, span(r, 0.06, 0.16), y + 0.02, pick(r, [0xf0f2d0, 0xfff0c8, 0xe0e8c4]), 5) }
  }
  lawn(x0 + 3, xm - 2.5); lawn(xm + 2.5, x1 - 3)
  patch(g, PAVING, x0, zp, x0 + 2.9, cut + 0.1, y, 2, 3, 0.1); patch(g, PAVING, xm - 2.4, zp, xm + 2.4, cut + 0.1, y, 2, 3, 0.1); patch(g, PAVING, x1 - 2.9, zp, x1, cut + 0.1, y, 2, 3, 0.1)
  patch(g, PAVING, x0, cut + 0.1, x1, cut + 2.6, y, 2, 3, 0.1)
  patch(g, ASPHALT, x0 - 0.15, cut + 2.45, x1 + 0.15, z1 + 0.15, y - 0.006, 3, 5, 0.13)
  const L = paint(MAT.ROAD_PAINT, 0xe9e8e0)
  for (const [z, d] of [[cut + 8.2, 1], [z1 - 6, -1], [(cut + z1) / 2 + 1.5, 1]]) for (let x = x0 + 5; x < x1 - 5; x += 2.6) {
    g.quad(shade(L, 0.75 + 0.2 * r()), x - 0.05, y + 0.003, z + 2.5, x + 0.05, y + 0.003, z + 2.5, x + 0.05, y + 0.003, z - 2.5, x - 0.05, y + 0.003, z - 2.5)
    if (r() < 0.42) parkedCar(g, r, x + 1.3, z, (d * Math.PI) / 2, y)
  }
  for (const s of [-1, 1]) {
    const e = s < 0 ? x0 : x1
    for (let i = 0; i < 4; i++) forest.put(g, pick(r, ['linden', 'maple']), e - s * span(r, 6, 13), zp + 4 + i * 8.2, y, span(r, 0.75, 0.95), 104)
    for (let i = 0; i < 3; i++) forest.put(g, 'maple', e - s * 2, cut + 8 + i * 13, y, 0.65, 104)
  }
  for (let i = 0; i < 8; i++) forest.put(g, 'linden', x0 + 6 + ((W - 12) * i) / 7, z1 - 1.4, y, 0.62, 100)
  for (let i = 0; i < 6; i++) { const x = x0 + 12 + ((W - 24) * i) / 5; if (Math.abs(x - xm) > 5) bench(g, x, zp - 0.9, 0) }
  for (const x of [xm - 9, xm + 9, x0 + 5]) bin(g, r, x, zp - 0.9, 0)
  for (let i = 0; i < 5; i++) lampPost(g, x0 + 8 + ((W - 16) * i) / 4, cut + 1.2, Math.PI / 2, 5.2, y)
  g.at(x0 + 4, y, cut + 2.35, 0, () => hedge(g, r, W * 0.4, 0.95, 0.7, true)); g.at(x1 - 4 - W * 0.4, y, cut + 2.35, 0, () => hedge(g, r, W * 0.4, 0.9, 0.7, true))
}

/** Things on and around the demolition site of the hotel. */
function site(g: Geo, r: Rand, cx: number, cz: number) {
  siteKit(g, r, cx, cz)
  const inX = cx - 9
  g.at(-cx + 3.8, 0, 5, -Math.PI / 2 + 0.05, () => { excavator(g, 0xdc9f1e, 0.08); g.solid(-2.4, 0, -1.6, 2.4, 3.2, 1.6) })
  skip(g, r, cx - 2.4, cz - 9, 1.63); skip(g, r, cx - 5.2, cz - 9.8, 1.55, 0xb98a22, true)
  siteCabin(g, r, -inX + 11, cz - 2.6, 0); siteCabin(g, r, -inX + 17.4, cz - 2.6, 0, 0, 0xc9cfd0); g.at(0, 2.61, 0, 0, () => siteCabin(g, r, -inX + 11.05, cz - 2.63, 0, 0, 0xd8dcda))
  toilet(g, r, -inX + 22.2, cz - 2.2, 0)
  for (let i = 0; i < 7; i++) pallet(g, r, inX - 11 - (i % 4) * 1.6, cz - 2.2 - (i >> 2) * 1.3, span(r, -0.2, 0.2), 0, 1 + Math.floor(r() * 7))
  rubbleHeap(g, r, -cx + 4.2, -cz + 7, 3.2, 1.8, paint(MAT.DIRT, 0xc0b5a4), 130); rubbleHeap(g, r, cx - 4.1, -cz + 6.5, 3, 1.4, paint(MAT.DIRT, 0xb0a08c), 80)
  hose(g, r, [[-6, cz + 1.4], [-9, cz - 1.4], [-13, cz - 3], [-17, cz - 4.3], [-20, cz - 2.6]])
  hose(g, r, [[6, cz + 1.4], [8, cz - 2], [13, cz - 3.6], [18, cz - 4.4], [22, cz - 3]], 0xd9c9a0)
  g.at(0, 0, 0, 0, () => { // big board at the fence
    const w = paint(MAT.PLASTER, 0xf1efe8), b = paint(MAT.PLASTER, 0x23364d), x = -cx * 0.55
    for (const s of [-2.6, 2.6]) g.box(paint(MAT.WOOD, 0xc2a988), x + s - 0.07, 0, cz + 0.02, x + s + 0.07, 5.2, cz + 0.16)
    g.box(w, x - 3, 2.3, cz + 0.17, x + 3, 5.3, cz + 0.23); g.box(b, x - 3, 4.55, cz + 0.235, x + 3, 5.3, cz + 0.25, F.PZ | F.PY | F.NY)
    letters(g, 'DEMOLITION', x, 4.92, cz + 0.25, 0.42, w, 0.012); letters(g, 'KEEP CLEAR', x, 3.95, cz + 0.231, 0.34, b, 0.012); letters(g, 'BLAST SITE', x, 3.35, cz + 0.231, 0.34, paint(MAT.PLASTER, 0xa82a22), 0.012)
    for (let i = 0; i < 3; i++) g.box(paint(MAT.PLASTER, 0x9a9c9b), x - 2.4, 2.86 - i * 0.16, cz + 0.231, x + 2.4 - i * 0.7, 2.93 - i * 0.16, cz + 0.236, F.PZ)
  })
}

/** Closed streets around the site: barriers, cones, a few service vehicles, bus stop, street trees. */
function street(g: Geo, r: Rand, forest: Forest, cx: number, cz: number) {
  const e = cx + RING, zf = cz + RING
  for (let i = 0; i < 7; i++) { jersey(g, r, e + 14 + 0.04 * i, zf + 1.4 + i * 2.05, Math.PI / 2 + span(r, -0.04, 0.04), true); jersey(g, r, -e - 14.4, zf + 1.4 + i * 2.05, Math.PI / 2 + span(r, -0.04, 0.04), true) }
  for (let i = 0; i < 4; i++) { jersey(g, r, e + 1.4 + i * 2.05, zf + 19.6, span(r, -0.05, 0.05)); jersey(g, r, -e - 1.4 - i * 2.05, zf + 19.6, span(r, -0.05, 0.05)) }
  for (let i = 0; i < 16; i++) cone(g, r, -34 + i * 4.4 + span(r, -0.3, 0.3), zf + 0.7 + span(r, -0.2, 0.2))
  g.at(13, 0, zf + 2.1, 0.02, () => { truck(g, r, 'tipper'); g.solid(-4.1, 0, -1.25, 4.1, 2.9, 1.25) })
  g.at(-3, 0, zf + 1.9, Math.PI, () => { truck(g, r, 'box', 0xb8281e); g.solid(-4.1, 0, -1.25, 4.1, 3.4, 1.25) })
  busStop(g, r, 28, zf + 16 + 1.35, 0)
  sign(g, r, -e + 6, cz + RING - 0.6, 0, 3); sign(g, r, e - 6, cz + RING - 0.6, 0, 3)
  for (const s of [-1, 1]) for (const x of [0.86, 0.5]) forest.put(g, 'linden', s * cx * x, zf + 16 + 1.2, KERB_H, 0.55, 100)
}
