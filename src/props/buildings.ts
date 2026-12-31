import type { Vec3 } from '../contracts'
import { F, Geo, MAT, noise, paint, pick, shade, span, type Paint, type Rand } from './geo'
import { DARK, GLASS, PANE, glazed } from './cars'
import { GALV } from './street'

/** Where cameras are expected, metres from the origin. Walls that cannot be seen from there are left out. */
const VIEW = 330

export interface Style {
  wall: Paint
  trim: Paint
  frame: Paint
  kind: 'punched' | 'ribbon' | 'curtain' | 'balconies'
  bay: number
  win: [number, number]
  sill: number
  storey: number
  ground: 'shop' | 'flat' | 'blank'
  groundH: number
  bands: boolean
  shutters: number
  seed: number
  sign?: string
}

type What = 'win' | 'door' | 'french' | 'shop' | 'garage' | 'blind'
interface Hole { x0: number; x1: number; a: number; b: number; t: What }
interface Row { y0: number; y1: number; open: Hole[]; wall?: Paint }

const WALLS = [0xe4dcc6, 0xd9c49b, 0xc9c6bd, 0xeae6da, 0xd2b48c, 0xc7a78a, 0xb9c0b4, 0xe0cfae, 0xcfd3d2, 0xb98f73, 0xdcd4c8, 0xc4b59a]
const BRICKS = [0xffffff, 0xf0dccb, 0xd8c4b8, 0xffe6cf]
const FRAMES = [0xf0f0ec, 0xf0f0ec, 0xe4e2dc, 0x4a4036, 0x3b4044, 0x6a5443]

export function style(r: Rand, over: Partial<Style> = {}): Style {
  const brick = r() < 0.27, k = r()
  const wall = brick ? paint(MAT.BRICKWORK, pick(r, BRICKS)) : paint(MAT.PLASTER, pick(r, WALLS))
  const kind = k < 0.7 ? 'punched' : k < 0.85 ? 'balconies' : 'ribbon'
  const tall = r() < 0.4
  return {
    wall, trim: brick || r() < 0.5 ? paint(MAT.CONCRETE, 0xe6dfd2) : shade(wall, 1.08), frame: paint(MAT.PLASTER, pick(r, FRAMES)), kind,
    bay: span(r, 2.5, 3.5), win: [span(r, 1.05, 1.6), tall ? span(r, 1.75, 2.05) : span(r, 1.35, 1.6)], sill: tall ? 0.6 : 0.9, storey: tall ? span(r, 3.25, 3.6) : span(r, 2.85, 3.1),
    ground: r() < 0.62 ? 'shop' : 'flat', groundH: span(r, 3.5, 4.2), bands: r() < 0.55, shutters: r() < 0.4 ? 0.3 : 0.05, seed: Math.floor(r() * 1e6), ...over,
  }
}

/** What the windows of a wall look into. */
function backdrop(g: Geo, W: number, H: number) {
  const p = paint(MAT.PLASTER, 0x9c968a), t = H - 0.7, d = 1.4, e = Math.min(d, W * 0.45)
  g.quad(p, e, 0, -d, W - e, 0, -d, W - e, t, -d, e, t, -d, 0.3, 0.3, 0.3)
  // slanted ends keep corner windows from looking through the building
  g.quad(p, 0.04, 0, -0.04, e, 0, -d, e, t, -d, 0.04, t, -0.04, 0.3, 0.3, 0.3); g.quad(p, W - e, 0, -d, W - 0.04, 0, -0.04, W - 0.04, t, -0.04, W - e, t, -d, 0.3, 0.3, 0.3)
}

/** Is a wall of length W along the local x axis ever facing a camera? */
function seen(g: Geo, W: number) {
  const a = g.world(W / 2, 0, 0), b = g.world(W / 2, 0, 1)
  return a[0] * (b[0] - a[0]) + a[2] * (b[2] - a[2]) < VIEW
}

/** Opaque stand-ins for windows seen from afar: dark rooms, some with drawn curtains. */
const PANES = [0x262d31, 0x2e363b, 0x2e363b, 0x3a4347, 0x59605f, 0x8f8e86].map(c => paint(MAT.METAL, c))
const CURTAINS = [0xe9e6dc, 0xf2f0ea, 0xd9cfbb, 0xc9d0cf, 0xb79f86, 0xe2ddd0]

function pane(g: Geo, r: Rand, h: Hole, z: number, lod: number, st: Style, y: number) {
  const { x0, x1, t } = h, a = y + h.a, b = y + h.b, w = x1 - x0
  g.rnd = Math.floor(r() * 256)
  const gl = lod > 1 ? pick(r, PANES) : GLASS
  if (t === 'blind') { g.quad(shade(st.wall, 0.93), x0, a, z, x1, a, z, x1, b, z, x0, b, z, 0.7, 0.7, 0.6); return }
  if (t === 'garage') {
    const p = shade(st.frame, 0.93)
    if (lod > 0) { g.quad(p, x0, a, z, x1, a, z, x1, b, z, x0, b, z, 0.7, 0.7, 0.6); return }
    const n = 5, d = (b - a) / n
    for (let i = 0; i < n; i++) g.box(p, x0, a + i * d + 0.012, z, x1, a + (i + 1) * d - 0.012, z + 0.025, F.PZ | F.PY | F.NY, 0.85)
    g.quad(shade(p, 0.35), x0, a, z + 0.004, x1, a, z + 0.004, x1, b, z + 0.004, x0, b, z + 0.004, 0.5)
    return
  }
  if (t === 'door') {
    const p = paint(MAT.PLASTER, pick(r, [0x6b4a34, 0x4b5a48, 0x3c4c62, 0x7c3a2e, 0xd8d4ca, 0x54504c]))
    const top = b - a > 2.45 ? a + 2.1 : b
    g.quad(p, x0, a, z, x1, a, z, x1, top, z, x0, top, z, 0.6, 0.6, 0.75)
    if (top < b) g.quad(gl, x0, top, z, x1, top, z, x1, b, z, x0, b, z, 0.75)
    if (lod > 0) return
    const m = (x0 + x1) / 2
    for (const [p0, p1, q0, q1] of [[x0 + 0.12, m - 0.05, a + 0.15, a + 0.85], [m + 0.05, x1 - 0.12, a + 0.15, a + 0.85]]) g.box(shade(p, 0.85), p0, q0, z, p1, q1, z + 0.018, F.ALL & ~F.NZ)
    g.quad(gl, x0 + 0.16, a + 1.0, z + 0.008, x1 - 0.16, a + 1.0, z + 0.008, x1 - 0.16, a + 1.9, z + 0.008, x0 + 0.16, a + 1.9, z + 0.008)
    g.box(st.frame, x0, a, z, x0 + 0.07, b, z + 0.06, F.PZ | F.PX); g.box(st.frame, x1 - 0.07, a, z, x1, b, z + 0.06, F.PZ | F.NX); g.box(st.frame, x0 + 0.07, b - 0.07, z, x1 - 0.07, b, z + 0.06, F.PZ | F.NY)
    if (top < b) g.box(st.frame, x0 + 0.07, top - 0.03, z, x1 - 0.07, top + 0.04, z + 0.05, F.PZ | F.NY | F.PY)
    g.tube(GALV, [x1 - 0.17, a + 1.0, z + 0.05], [x1 - 0.17, a + 1.25, z + 0.05], 0.014, 0.014, 5)
    return
  }
  g.quad(gl, x0, a, z, x1, a, z, x1, b, z, x0, b, z, 0.85, 0.85, 0.6)
  if (lod > 1) return
  // curtains behind the glass; behind them the facade has one dim room wall
  if (t !== 'shop' && r() < 0.62) {
    const c = paint(MAT.FABRIC, pick(r, CURTAINS)), k = r() < 0.2 ? 0.5 : span(r, 0.12, 0.3), q = z - 0.05, e = w * k
    for (const [p0, p1] of k === 0.5 ? [[x0, x1]] : [[x0 - 0.02, x0 + e], [x1 - e, x1 + 0.02]]) g.quad(c, p0, a - 0.02, q, p1, a - 0.02, q, p1, b + 0.02, q, p0, b + 0.02, q, 0.65, 0.65, 0.5)
  }
  // frame, mullions, transom
  const f = t === 'shop' ? 0.075 : 0.06, d = lod ? 0.02 : 0.05, fr = t === 'shop' ? paint(MAT.METAL, st.seed & 1 ? 0x3c4043 : 0x8b8f90) : st.frame
  const bars: [number, number, number, number, number][] = [
    [x0, a, x0 + f, b, F.PX], [x1 - f, a, x1, b, F.NX], [x0 + f, a, x1 - f, a + f, F.PY], [x0 + f, b - f, x1 - f, b, F.NY],
  ]
  const n = t === 'shop' ? Math.max(1, Math.round(w / 1.7)) : w > 0.95 ? (w > 2 ? 3 : 2) : 1
  if (lod) bars.length = 0, bars.push([x0, a, x0 + f, b, 0], [x1 - f, a, x1, b, 0], [x0 + f, b - f, x1 - f, b, 0])
  for (let i = 1; i < n; i++) { const x = x0 + (w * i) / n; bars.push([x - f * 0.6, a + f, x + f * 0.6, b - f, F.PX | F.NX]) }
  if (b - a > 1.7 && (st.seed & 2 || t === 'shop')) { const y1 = b - (t === 'shop' ? 0.65 : (b - a) * 0.28); for (let i = 0; i < n; i++) bars.push([x0 + (w * i) / n + f * (i ? 0.6 : 1), y1 - f * 0.5, x0 + (w * (i + 1)) / n - f * (i + 1 < n ? 0.6 : 1), y1 + f * 0.5, F.PY | F.NY]) }
  if (t === 'shop') bars.push([x0 + f, a + f, x1 - f, a + 0.35, F.PY])
  for (const [p, q, s, u, faces] of bars) g.box(fr, p, q, z, s, u, z + d, F.PZ | (lod ? 0 : faces), 0.8)
  // roller shutter or blind, let down some way
  if (t !== 'shop' && r() < st.shutters) {
    const y0 = b - (b - a) * pick(r, [0.25, 0.4, 0.6, 1]), p = paint(MAT.PLASTER, st.seed & 4 ? 0xcfcac0 : 0xe6e4de)
    if (lod) g.quad(p, x0, y0, z + 0.05, x1, y0, z + 0.05, x1, b, z + 0.05, x0, b, z + 0.05, 0.9, 0.9, 0.65)
    else { const m = Math.ceil((b - y0) / 0.11); for (let i = 0; i < m; i++) { const q = y0 + ((b - y0) * i) / m, s = y0 + ((b - y0) * (i + 1)) / m; g.quad(p, x0, q, z + 0.075, x1, q, z + 0.075, x1, s, z + 0.062, x0, s, z + 0.062, 0.95, 0.95, 0.6) } }
  }
}

/** One storey of wall with real holes. The wall is the plane z = 0, seen from +z. */
export function row(g: Geo, r: Rand, W: number, q: Row, st: Style, lod: number, body: number) {
  const { y0, y1, open } = q, wall = q.wall ?? st.wall
  g.rnd = body
  const H = y1 - y0, low = y0 < 0.4 ? 0.62 : 1
  // piers: a strip between the edges of neighbouring holes, sharing their corners
  for (let i = 0; i <= open.length; i++) {
    const L = open[i - 1], R = open[i]
    const x0 = L ? L.x1 : 0, x1 = R ? R.x0 : W
    if (x1 - x0 < 1e-4) continue
    const lp = L ? [0, L.a, L.b, H] : [0, H], rp = R ? [0, R.a, R.b, H] : [0, H]
    const put = (x: number, y: number) => g.v(wall, x, y0 + y, 0, 0, 0, 1, y < 0.02 ? low : 1, x, y0 + y)
    const lv = lp.filter((y, k) => !k || y > lp[k - 1] + 1e-4), rv = rp.filter((y, k) => !k || y > rp[k - 1] + 1e-4)
    const li = lv.map(y => put(x0, y)), ri = rv.map(y => put(x1, y))
    let a = 0, b = 0
    while (a + 1 < li.length || b + 1 < ri.length) {
      if (b + 1 >= ri.length || (a + 1 < li.length && lv[a + 1] < rv[b + 1])) { g.tri(li[a], ri[b], li[a + 1]); a++ } else { g.tri(li[a], ri[b], ri[b + 1]); b++ }
    }
  }
  const d = lod > 1 ? 0.1 : 0.17
  for (const h of open) {
    const a = y0 + h.a, b = y0 + h.b
    if (h.a > 1e-4) g.quad(wall, h.x0, y0, 0, h.x1, y0, 0, h.x1, a, 0, h.x0, a, 0, low)
    if (h.b < H - 1e-4) g.quad(wall, h.x0, b, 0, h.x1, b, 0, h.x1, y1, 0, h.x0, y1, 0)
    const dd = h.t === 'shop' || h.t === 'door' ? d + 0.18 : h.t === 'garage' ? 0.25 : d, rv = shade(st.wall, h.t === 'shop' ? 0.85 : 0.97)
    g.quad(rv, h.x0, a, 0, h.x0, a, -dd, h.x0, b, -dd, h.x0, b, 0, 0.9, 0.5, 0.4, 0.8)
    g.quad(rv, h.x1, a, -dd, h.x1, a, 0, h.x1, b, 0, h.x1, b, -dd, 0.5, 0.9, 0.8, 0.4)
    g.quad(rv, h.x0, b, -dd, h.x1, b, -dd, h.x1, b, 0, h.x0, b, 0, 0.35, 0.35, 0.75)
    g.quad(h.t === 'win' ? st.trim : rv, h.x0, a, 0, h.x1, a, 0, h.x1, a, -dd, h.x0, a, -dd, 0.95, 0.95, 0.6)
    pane(g, r, h, -dd, lod, st, y0)
    g.rnd = body
    if (h.t === 'win' && lod < 2) g.box(st.trim, h.x0 - 0.06, a - 0.07, 0, h.x1 + 0.06, a - 0.002, 0.07, lod ? F.PZ | F.PY : F.ALL & ~F.NZ)
    if (h.t === 'win' && lod < 1 && st.seed & 8) { // surrounds
      g.box(st.trim, h.x0 - 0.13, a, 0, h.x0 - 0.002, b + 0.13, 0.025, lod ? F.PZ : F.ALL & ~F.NZ); g.box(st.trim, h.x1 + 0.002, a, 0, h.x1 + 0.13, b + 0.13, 0.025, lod ? F.PZ : F.ALL & ~F.NZ)
      g.box(st.trim, h.x0 - 0.002, b + 0.002, 0, h.x1 + 0.002, b + 0.13, 0.025, lod ? F.PZ : F.ALL & ~F.NZ)
    }
  }
}

export function balcony(g: Geo, r: Rand, x0: number, x1: number, y: number, depth: number, lod: number, st: Style) {
  const slab = paint(MAT.CONCRETE, 0xdedad0), rail = st.seed & 16 ? paint(MAT.METAL, 0x4b4f52) : GALV
  g.box(slab, x0, y - 0.18, 0.005, x1, y, depth, F.ALL & ~F.NZ)
  const h = 1.02, panel = (st.seed >> 5) % 3
  const side = (a: Vec3, b: Vec3, L: number) => {
    g.tube(rail, [a[0], y + h, a[2]], [b[0], y + h, b[2]], 0.025, 0.025, lod ? 4 : 6, false)
    if (panel === 0 && lod === 0) { const n = Math.round(L / 0.15); for (let i = 0; i <= n; i++) { const t = i / n, X = a[0] + (b[0] - a[0]) * t, Z = a[2] + (b[2] - a[2]) * t; g.tube(rail, [X, y, Z], [X, y + h, Z], i % 9 ? 0.011 : 0.02, i % 9 ? 0.011 : 0.02, 3, false) } } else {
      const p = panel === 1 ? paint(MAT.METAL, 0x9fb0ac) : panel === 2 ? shade(st.wall, 0.95) : paint(MAT.METAL, 0x74797c)
      const nx = (b[2] - a[2]) / L * 0.02, nz = -(b[0] - a[0]) / L * 0.02
      g.quad(p, a[0], y + 0.05, a[2], b[0], y + 0.05, b[2], b[0], y + h - 0.06, b[2], a[0], y + h - 0.06, a[2], 0.85)
      g.quad(p, b[0] + nx, y + 0.05, b[2] + nz, a[0] + nx, y + 0.05, a[2] + nz, a[0] + nx, y + h - 0.06, a[2] + nz, b[0] + nx, y + h - 0.06, b[2] + nz, 0.6)
    }
  }
  const e = 0.05, z = depth - e
  side([x0 + e, 0, z], [x1 - e, 0, z], x1 - x0 - 2 * e)
  side([x0 + e, 0, 0.02], [x0 + e, 0, z], z)
  side([x1 - e, 0, z], [x1 - e, 0, 0.02], z)
  if (lod === 0 && r() < 0.5) { // something on it
    const c = paint(MAT.FABRIC, pick(r, [0xc9b27c, 0x8f3b2c, 0x50705a, 0xd8d4c8]))
    if (r() < 0.35) g.quad(c, x0 + 0.1, y + 1.05, z - 0.03, x1 - 0.1, y + 1.05, z - 0.03, x1 - 0.1, y + 2.3, 0.05, x0 + 0.1, y + 2.3, 0.05)
    else g.box(shade(c, 0.9), x0 + 0.3, y, 0.35, x0 + 0.85, y + 0.8, 0.85, F.NOBOTTOM, 0.6)
  }
}

const GLYPH: Record<string, string> = {
  A: '00,25,40 12,32', B: '00,05,35,44,33,03 33,42,41,30,00', C: '41,30,10,01,04,15,35,44', D: '00,05,25,44,41,20,00', E: '40,00,05,45 03,33', F: '00,05,45 03,33', G: '44,35,15,04,01,10,30,41,43,23',
  H: '00,05 40,45 03,43', I: '20,25', K: '00,05 45,02 13,40', L: '05,00,40', M: '00,05,22,45,40', N: '00,05,40,45', O: '10,01,04,15,35,44,41,30,10', P: '00,05,35,44,43,32,02', R: '00,05,35,44,43,32,02 22,40',
  S: '01,10,30,41,42,33,13,04,15,35,44', T: '20,25 05,45', U: '05,01,10,30,41,45', V: '05,20,45', W: '05,10,23,30,45', X: '00,45 05,40', Y: '05,22,45 22,20', Z: '05,45,00,40',
}
/** Raised letters, centred on (x, y), facing +z. */
export function letters(g: Geo, text: string, x: number, y: number, z: number, h: number, p: Paint, depth = 0.05) {
  const u = h / 5, adv = u * 5.6
  let X = x - (text.length * adv - u * 1.6) / 2
  for (const ch of text) {
    for (const line of (GLYPH[ch] ?? '').split(' ')) {
      const pts = line.split(',').filter(Boolean).map((s): [number, number] => [X + +s[0] * u, y - h / 2 + +s[1] * u])
      for (let i = 0; i + 1 < pts.length; i++) {
        const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1])
        g.at(a[0], a[1], z + i * 0.0006, 0, () => g.box(p, -u * 0.36, -u * 0.36, 0, L + u * 0.36, u * 0.36, depth, F.ALL & ~F.NZ), 1, Math.atan2(b[1] - a[1], b[0] - a[0]))
      }
    }
    X += adv
  }
}
const SHOPS = ['BAKERY', 'OPTIK', 'CAFE', 'PHARMACY', 'BOOKS', 'FLORIST', 'BIKES', 'TAILOR', 'RADIO WERNER', 'NAILS', 'PIZZERIA', 'HOTEL ASTER', 'KIOSK', 'TOOLS', 'TRAVEL', 'MUSIC', 'SHOES', 'BANK']

/** Street or yard front, W wide, from y = 0. Returns its height. */
export function facade(g: Geo, r: Rand, W: number, storeys: number, st: Style, lod: number, front = true): number {
  const H = heightOf(st, storeys)
  if (!seen(g, W)) return H
  const body = st.seed & 255, gh = st.groundH
  g.rnd = body
  if (lod < 2) backdrop(g, W, H)
  if (st.kind === 'curtain') { curtain(g, r, W, H, storeys, st, lod); return H }
  if (lod >= 3) { flatFront(g, r, W, storeys, st, H); return H }
  const n = Math.max(1, Math.round((W - 0.6) / st.bay)), bay = (W - 0.6) / n
  const ribbon = st.kind === 'ribbon', ww = ribbon ? bay - 0.35 : Math.min(st.win[0], bay - 0.7)
  // ground floor
  const open: Hole[] = [], doorAt = n > 1 ? (st.seed >> 3) % n : -1
  if (st.ground === 'shop' && front) {
    for (let i = 0; i < n; i++) {
      const x = 0.3 + i * bay
      if (i === doorAt) open.push({ x0: x + bay / 2 - 0.65, x1: x + bay / 2 + 0.65, a: 0.03, b: 2.6, t: 'door' })
      else open.push({ x0: x + 0.16, x1: x + bay - 0.16, a: 0.12, b: gh - 0.95, t: 'shop' })
    }
  } else if (st.ground !== 'blank' || !front) for (let i = 0; i < n; i++) {
    const x = 0.3 + i * bay + bay / 2
    if (i === doorAt) open.push({ x0: x - 0.6, x1: x + 0.6, a: 0.03, b: 2.5, t: 'door' })
    else open.push({ x0: x - ww / 2, x1: x + ww / 2, a: 1.15, b: Math.min(gh - 0.45, 1.15 + st.win[1]), t: 'win' })
  }
  const base = st.ground === 'shop' && front ? shade(st.trim, 0.92) : st.seed & 64 ? shade(st.wall, 0.72) : st.wall
  row(g, r, W, { y0: 0, y1: gh, open, wall: base }, st, lod, body)
  if (st.ground === 'shop' && front) {
    // fascia, letters and awnings
    let a = 0.25
    while (a < W - 2) {
      const b = Math.min(W - 0.25, a + bay * pick(r, [1, 2, 2, 3])), c = pick(r, [0x2f3336, 0x7c2320, 0x1f4a44, 0xe7e2d6, 0x23406b, 0xc49a2c, 0x5a5f61, 0xd9d6ce])
      if (b - a > 1.6) {
        g.rnd = Math.floor(r() * 256)
        g.box(paint(MAT.METAL, c), a, gh - 0.85, 0.006, b - 0.06, gh - 0.2, 0.09, F.ALL & ~F.NZ)
        const word = pick(r, SHOPS), light = (c >> 16) + ((c >> 8) & 255) + (c & 255) < 420
        if (lod < 1 && word.length * 0.4 < b - a - 0.4) letters(g, word, (a + b) / 2, gh - 0.52, 0.09, 0.34, paint(MAT.PLASTER, light ? 0xf4f1e8 : 0x26282a), 0.03)
        if (lod < 2 && r() < 0.35) {
          const cloth = paint(MAT.FABRIC, pick(r, [0x8d2f2a, 0x31594a, 0xd7c9a4, 0x34506e, 0x6e6a62])), out = 1.3
          g.quad(cloth, a + 0.1, gh - 1.45, out, b - 0.16, gh - 1.45, out, b - 0.16, gh - 0.88, 0.1, a + 0.1, gh - 0.88, 0.1)
          g.quad(cloth, b - 0.16, gh - 1.46, out, a + 0.1, gh - 1.46, out, a + 0.1, gh - 0.89, 0.1, b - 0.16, gh - 0.89, 0.1, 0.6, 0.6, 0.4)
          g.quad(cloth, a + 0.1, gh - 1.65, out, b - 0.16, gh - 1.65, out, b - 0.16, gh - 1.45, out, a + 0.1, gh - 1.45, out)
        }
      }
      a = b
    }
  }
  g.rnd = body
  if (st.bands || st.ground === 'shop') g.box(st.trim, 0, gh - 0.12, 0.004, W, gh + 0.08, st.bands ? 0.14 : 0.05, F.ALL & ~F.NZ)
  // upper storeys share their columns
  const per = (st.seed >> 7) % 3 + 2, balconies = st.kind === 'balconies'
  for (let s = 1; s < storeys; s++) {
    const y0 = gh + (s - 1) * st.storey, holes: Hole[] = [], bal: [number, number][] = []
    for (let i = 0; i < n; i++) {
      const x = 0.3 + i * bay + bay / 2
      const loggia = balconies ? i % per === (st.seed & 1) : st.seed % 5 === 0 && i === n >> 1 && s < storeys - 1
      if (loggia) { holes.push({ x0: x - ww / 2, x1: x + ww / 2, a: 0.05, b: st.sill + st.win[1], t: 'french' }); if (s > 0) bal.push([x - bay * 0.48, x + bay * 0.48]) }
      else holes.push({ x0: x - ww / 2, x1: x + ww / 2, a: st.sill, b: Math.min(st.storey - 0.3, st.sill + st.win[1]), t: 'win' })
    }
    row(g, r, W, { y0, y1: s === storeys - 1 ? H : y0 + st.storey, open: holes }, st, lod, body)
    if (lod < 2 || balconies) for (const [a, b] of bal) balcony(g, r, a, b, y0 + 0.03, balconies ? 1.45 : 0.9, lod, st)
    if (st.bands && lod < 2 && s > 1 && st.seed & 32) g.box(st.trim, 0, y0 - 0.06, 0.004, W, y0 + 0.06, 0.06, F.ALL & ~F.NZ)
  }
  // rainwater pipe
  if (lod < 2) g.tube(shade(GALV, 0.9), [W - 0.14, 0.05, 0.09], [W - 0.14, H - 0.1, 0.09], 0.045, 0.045, lod ? 4 : 7, false)
  return H
}

export const heightOf = (st: Style, storeys: number) => st.groundH + (storeys - 1) * st.storey + 0.25

function curtain(g: Geo, r: Rand, W: number, H: number, storeys: number, st: Style, lod: number) {
  const n = Math.max(1, Math.round(W / 1.5)), u = W / n, far = lod > 1, step = far ? 2 : 1
  for (let s = 0; s < storeys; s++) {
    const y0 = s ? st.groundH + (s - 1) * st.storey : 0, y1 = s ? y0 + st.storey : st.groundH, sp = s ? 0.85 : 0.12
    if (s) g.quad(st.wall, 0, y0, 0, W, y0, 0, W, y0 + sp, 0, 0, y0 + sp, 0)
    for (let i = 0; i < n; i += step) {
      g.rnd = Math.floor(r() * 256)
      g.quad(far ? pick(r, PANES) : GLASS, i * u, y0 + (s ? sp : 0), -0.02, Math.min(n, i + step) * u, y0 + (s ? sp : 0), -0.02, Math.min(n, i + step) * u, y1, -0.02, i * u, y1, -0.02)
    }
    g.rnd = st.seed & 255
    if (!far) { g.box(st.frame, 0, y0 + sp - 0.03, -0.02, W, y0 + sp + 0.03, 0.05, F.PZ | F.PY | F.NY); g.box(st.frame, 0, y1 - 0.03, -0.02, W, y1 + 0.03, 0.05, F.PZ | F.PY | F.NY) }
  }
  g.quad(st.wall, 0, H - 0.25, 0, W, H - 0.25, 0, W, H, 0, 0, H, 0)
  if (lod < 3) for (let i = 0; i <= n; i += far ? 4 : 1) g.box(st.frame, Math.max(0, i * u - 0.03), 0, -0.02, Math.min(W, i * u + 0.03), H - 0.2, 0.09, F.PZ | F.PX | F.NX)
}

/** Far away: one wall, windows as panes a little proud of it. */
function flatFront(g: Geo, r: Rand, W: number, storeys: number, st: Style, H: number) {
  g.quad(st.wall, 0, 0, 0, W, 0, 0, W, H, 0, 0, H, 0, 0.7)
  const n = Math.max(1, Math.round((W - 0.6) / st.bay)), bay = (W - 0.6) / n
  const ribbon = st.kind === 'ribbon', balc = st.kind === 'balconies'
  for (let s = 0; s < storeys; s++) {
    const y0 = (s ? st.groundH + (s - 1) * st.storey : 0) + st.sill, y1 = y0 + (s ? st.win[1] : 1.7)
    if (ribbon) { g.rnd = Math.floor(r() * 256); g.quad(PANE, 0.4, y0, 0.03, W - 0.4, y0, 0.03, W - 0.4, y1, 0.03, 0.4, y1, 0.03, 0.8); continue }
    for (let i = 0; i < n; i++) {
      const x = 0.3 + i * bay + bay / 2, w = st.win[0] / 2
      g.rnd = Math.floor(r() * 256)
      g.quad(pick(r, PANES), x - w, y0, 0.03, x + w, y0, 0.03, x + w, y1, 0.03, x - w, y1, 0.03, 0.8)
    }
    if (balc && s) g.box(shade(st.wall, 0.88), W * 0.12, y0 - st.sill - 0.15, 0, W * 0.88, y0 - st.sill + 0.95, 1.2, F.ALL & ~F.NZ)
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Roofs

const BITUMEN = [paint(MAT.ASPHALT, 0xc9c6c0), paint(MAT.PAVING, 0xb9b3a8), paint(MAT.ASPHALT, 0xa7a39d)]

export function acUnit(g: Geo, r: Rand, x: number, y: number, z: number, yaw: number, s = 1, fine = true) {
  g.rnd = Math.floor(r() * 256)
  const p = paint(MAT.METAL, pick(r, [0xc9cbc9, 0xb4b7b6, 0xd8d6cf]))
  g.at(x, y, z, yaw, () => {
    for (const a of [-0.7, 0.7]) g.box(DARK, a - 0.06, 0, -0.5, a + 0.06, 0.15, 0.5, F.ALL, 0.5)
    g.box(p, -1, 0.15, -0.6, 1, 1.35, 0.6, F.ALL, 0.85)
    if (!fine) return
    for (const X of [-0.5, 0.5]) { g.tube(shade(p, 0.85), [X, 1.35, 0], [X, 1.47, 0], 0.42, 0.42, 14, false); g.tube(DARK, [X, 1.3, 0], [X, 1.36, 0], 0.4, 0.4, 14); g.box(p, X - 0.4, 1.4, -0.02, X + 0.4, 1.42, 0.02); g.box(p, X - 0.02, 1.4, -0.4, X + 0.02, 1.42, 0.4) }
    for (let i = 0; i < 8; i++) g.box(shade(p, 0.55), -0.9, 0.3 + i * 0.12, 0.6, 0.9, 0.34 + i * 0.12, 0.606, F.PZ)
  }, s)
}

export function chimney(g: Geo, r: Rand, x: number, y0: number, z: number, y1: number, pots: number, brick = r() < 0.7) {
  g.rnd = Math.floor(r() * 256)
  const p = brick ? paint(MAT.BRICKWORK, 0xe8d2c4) : paint(MAT.PLASTER, 0xc9c0b0), w = 0.24 * pots + 0.12
  g.box(p, x - w, y0, z - 0.29, x + w, y1, z + 0.29, F.SIDES)
  g.box(paint(MAT.CONCRETE, 0xc8c2b6), x - w - 0.06, y1, z - 0.35, x + w + 0.06, y1 + 0.1, z + 0.35)
  for (let i = 0; i < pots; i++) { const X = x - w + 0.36 + i * 0.48 - 0.12; g.tube(paint(MAT.ROOF_TILE, 0xffffff), [X, y1 + 0.1, z], [X, y1 + 0.45, z], 0.12, 0.1, 9, false); g.tube(DARK, [X, y1 + 0.1, z], [X, y1 + 0.38, z], 0.09, 0.09, 8) }
}

export function flatRoof(g: Geo, r: Rand, w: number, d: number, H: number, st: Style, lod: number) {
  const x = w / 2, z = d / 2, y = H - 0.55, t = 0.28, top = pick(r, BITUMEN)
  g.rnd = Math.floor(r() * 256)
  // roof surface with stains
  const nx = lod < 2 ? Math.ceil(w / 4) : 1, nz = lod < 2 ? Math.ceil(d / 4) : 1, seed = Math.floor(r() * 1e5), P: Vec3[] = []
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) P.push([-x + t + ((w - 2 * t) * i) / nx, y, z - t - ((d - 2 * t) * j) / nz])
  g.sheet(nx + 1, nz + 1, P, () => top, (i, j) => (nx > 1 && (i === 0 || j === 0 || i === nx || j === nz) ? 0.55 : 1), (i, j) => 0.88 + 0.16 * noise(i * 0.8, j * 0.8, seed))
  g.rnd = st.seed & 255
  for (const [x0, z0, x1, z1, f] of [[-x, z - t, x, z, F.NZ], [-x, -z, x, -z + t, F.PZ], [-x, -z + t, -x + t, z - t, F.PX], [x - t, -z + t, x, z - t, F.NX]]) if (lod < 3) g.box(st.wall, x0, y, z0, x1, H, z1, f, 0.7)
  const cop = lod < 2 ? GALV : st.trim, o = 0.06
  if (lod < 3) {
    g.box(cop, -x - o, H, z - t - 0.03, x + o, H + 0.05, z + o); g.box(cop, -x - o, H, -z - o, x + o, H + 0.05, -z + t + 0.03)
    g.box(cop, -x - o, H, -z + t + 0.03, -x + t + 0.03, H + 0.05, z - t - 0.03); g.box(cop, x - t - 0.03, H, -z + t + 0.03, x + o, H + 0.05, z - t - 0.03)
  } else { g.quad(top, -x, H, z, x, H, z, x, H, -z, -x, H, -z); return }
  if (Math.min(w, d) < 6) return
  // stair head and plant
  const sx = span(r, -x + 3, x - 4), sz = span(r, -z * 0.35, z * 0.35)
  const hs = shade(st.wall, 0.95)
  g.box(hs, sx, y, sz - 1.5, sx + 3, y + 2.6, sz + 1.5, F.SIDES, 0.7); g.box(top, sx - 0.15, y + 2.6, sz - 1.65, sx + 3.15, y + 2.75, sz + 1.65)
  if (lod < 2) g.box(paint(MAT.METAL, 0x7c8385), sx + 1, y + 0.05, sz + 1.5, sx + 1.95, y + 2.1, sz + 1.53)
  const free = (a: number) => a < sx - 2 || a > sx + 4.5
  const n = lod < 2 ? Math.min(9, Math.floor((w * d) / 55)) : 2
  for (let i = 0; i < n; i++) {
    const a = span(r, -x + 1.5, x - 1.5), b = span(r, -z + 1.5, z - 1.5), k = r()
    if (!free(a)) continue
    if (k < 0.35) acUnit(g, r, a, y, b, pick(r, [0, Math.PI / 2]), span(r, 0.8, 1.3), lod < 2)
    else if (k < 0.7) { g.tube(GALV, [a, y, b], [a, y + 0.7, b], 0.1, 0.1, 8, false); g.tube(shade(GALV, 0.8), [a, y + 0.72, b], [a, y + 0.86, b], 0.2, 0.06, 8) }
    else if (k < 0.85) { g.soft(paint(MAT.PLASTER, 0xe6e6e2), a - 0.7, y, b - 0.7, a + 0.7, y + 0.35, b + 0.7, 0.1, 0.6); g.box(paint(MAT.METAL, 0xdfe3e2), a - 0.5, y + 0.35, b - 0.5, a + 0.5, y + 0.42, b + 0.5) }
    else g.pipe(GALV, [[a, y + 0.2, b], [Math.min(x - 1, a + 4), y + 0.2, b], [Math.min(x - 1, a + 4), y + 0.2, Math.max(-z + 1, b - 2)]], 0.09, 6)
  }
  if (lod < 2 && r() < 0.5) { const a = span(r, -x + 1, x - 1); if (free(a)) { g.tube(GALV, [a, y, 0], [a, y + 3.4, 0], 0.022, 0.018, 5, false); for (let i = 0; i < 6; i++) g.tube(GALV, [a - 0.45 + i * 0.03, y + 2.4 + i * 0.16, 0], [a + 0.45 - i * 0.03, y + 2.4 + i * 0.16, 0], 0.007, 0.007, 3, false) } }
}

/** Pitched roof, ridge along x, eaves at y = H. Returns the ridge height. Gable ends get wall triangles. */
export function pitched(g: Geo, r: Rand, w: number, d: number, H: number, angle: number, st: Style, lod: number, tile: Paint, hip = 0, chimneys = true): number {
  const o = 0.45, x = w / 2, z = d / 2, k = Math.tan(angle), top = H + z * k, t = 0.16, y0 = H - o * k
  g.rnd = Math.floor(r() * 256)
  const gx = hip ? 0 : 0.3, hx = hip ? Math.min(x, z * hip) : 0
  const m = lod < 2 ? 4 : 1, n = lod < 2 ? Math.max(2, Math.round(w / 2.2)) : 1, seed = Math.floor(r() * 1e5)
  for (const s of [1, -1]) {
    // slope from the eaves to the ridge, narrowing if hipped
    const P: Vec3[] = []
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
      const f = j / m, half = (x + (hip ? o : gx)) - (hx + (hip ? o : 0)) * f, sag = lod < 2 ? 0.035 * noise(i * 0.7, j * 0.9 + s * 5, seed) * (j && j < m ? 1 : 0.3) * (hip && (i === 0 || i === n) ? 0 : 1) : 0
      P.push([s * (-half + (2 * half * i) / n), y0 + (top - y0) * f + t + sag, s * (z + o) * (1 - f)])
    }
    g.sheet(n + 1, m + 1, P, () => tile, undefined, (i, j) => 0.9 + 0.14 * noise(i * 0.9, j * 1.4 + s * 9, seed))
    const half = x + (hip ? o : gx)
    // eaves board, soffit, gutter
    g.quad(st.trim, -half * s, y0 - 0.02, s * (z + o), half * s, y0 - 0.02, s * (z + o), half * s, y0 + t, s * (z + o), -half * s, y0 + t, s * (z + o), 0.8)
    g.quad(st.trim, half * s, y0 - 0.02, s * (z + o), -half * s, y0 - 0.02, s * (z + o), -half * s, H - 0.02 + 0, s * z, half * s, H - 0.02, s * z, 0.6, 0.6, 0.4)
    if (lod < 2) {
      const N = 6, R = 0.075
      for (let q = 0; q < N; q++) {
        const a = Math.PI + (q / N) * Math.PI, b = Math.PI + ((q + 1) / N) * Math.PI, c = [Math.cos(a) * R, Math.sin(a) * R, Math.cos(b) * R, Math.sin(b) * R], Z = z + o + 0.085, Y = y0 + t - 0.03
        g.quad(GALV, half, Y + c[1], s * Z + c[0], -half, Y + c[1], s * Z + c[0], -half, Y + c[3], s * Z + c[2], half, Y + c[3], s * Z + c[2])
        g.quad(shade(GALV, 0.7), -half, Y + c[1], s * Z + c[0] * 0.94, half, Y + c[1], s * Z + c[0] * 0.94, half, Y + c[3] * 0.94, s * Z + c[2] * 0.94, -half, Y + c[3] * 0.94, s * Z + c[2] * 0.94, 0.6)
      }
      const X = s * (x - 0.15)
      g.pipe(GALV, [[X, y0 + 0.05, s * (z + o + 0.08)], [X, H - 0.55, s * (z + 0.09)], [X, 0.08, s * (z + 0.09)]], 0.045, 6)
    }
  }
  if (hip) for (const s of [1, -1]) g.poly(shade(tile, 0.96), [[s * (x + o), y0 + t, s * (z + o)], [s * (x + o), y0 + t, -s * (z + o)], [s * (x - hx), top + t, 0]])
  else for (const s of [1, -1]) {
    // gable wall and verge boards
    g.rnd = st.seed & 255
    g.poly(st.wall, [[s * x, H, s * z], [s * x, H, -s * z], [s * x, top - 0.02, 0]])
    for (const q of [1, -1]) {
      const X = s * (x + gx), A: Vec3 = [X, y0, q * (z + o)], B: Vec3 = [X, y0 + t, q * (z + o)], C: Vec3 = [X, top + t, 0], D: Vec3 = [X, top, 0]
      if (s * q > 0) g.quad(st.trim, ...A, ...D, ...C, ...B); else g.quad(st.trim, ...D, ...A, ...B, ...C)
      const I = s * x, a: Vec3 = [X, y0, q * (z + o)], b: Vec3 = [I, y0, q * (z + o)], c: Vec3 = [I, top, 0], e: Vec3 = [X, top, 0]
      if (s * q > 0) g.quad(st.trim, ...a, ...b, ...c, ...e, 0.5); else g.quad(st.trim, ...b, ...a, ...e, ...c, 0.5)
    }
  }
  if (lod < 2) g.tube(shade(tile, 0.92), [-x - gx + hx - 0.012, top + t + 0.01, 0], [x + gx - hx + 0.012, top + t + 0.01, 0], 0.1, 0.1, 8)
  if (chimneys) { const cx = span(r, -x + hx + 1, x - hx - 1), cz = pick(r, [-0.9, 0.9, 0.2]); chimney(g, r, cx, top - Math.abs(cz) * k - 0.4, cz, top + span(r, 0.7, 1.1), r() < 0.5 ? 1 : 2) }
  return top + t
}

/** Dormer on a slope that rises from (z = 0) towards -z; origin where its front meets the roof. */
export function dormer(g: Geo, r: Rand, w: number, h: number, angle: number, st: Style, tile: Paint, lod: number) {
  const back = -h / Math.tan(angle), x = w / 2
  row0(g, r, w, h, st, lod)
  for (const s of [1, -1]) g.poly(shade(st.wall, 0.9), s > 0 ? [[x, 0, 0], [x, h, back], [x, h, 0]] : [[-x, 0, 0], [-x, h, 0], [-x, h, back]], 0.85)
  const o = 0.15, k = 0.35, B = back - (x + o) * k / Math.tan(angle)
  for (const s of [1, -1]) {
    const a: Vec3 = [s * (x + o), h, 0.2], b: Vec3 = [0, h + (x + o) * k, 0.2], c: Vec3 = [0, h + (x + o) * k, B], d: Vec3 = [s * (x + o), h, back]
    if (s > 0) g.quad(tile, ...a, ...d, ...c, ...b); else g.quad(tile, ...d, ...a, ...b, ...c)
  }
  g.poly(st.wall, [[-x - o, h - 0.02, 0.19], [x + o, h - 0.02, 0.19], [0, h + (x + o) * k - 0.02, 0.19]])
}
function row0(g: Geo, r: Rand, w: number, h: number, st: Style, lod: number) {
  g.at(-w / 2, 0, 0, 0, () => row(g, r, w, { y0: 0, y1: h, open: [{ x0: 0.16, x1: w - 0.16, a: 0.3, b: h - 0.14, t: 'win' }] }, { ...st, seed: st.seed & ~8 }, lod, st.seed & 255))
}

// ---------------------------------------------------------------------------------------------------------------
// Whole buildings, footprint w along x and d along z, centred, front towards +z

export interface Block { w: number; d: number; storeys: number; st: Style; lod: number; ends?: [boolean, boolean]; roof?: 'flat' | 'pitched'; solid?: boolean }

/** ends: whether the left (-x) and right (+x) side have windows; party walls stay blank. */
export function building(g: Geo, r: Rand, b: Block) {
  const { w, d, storeys, st, lod } = b, H = heightOf(st, storeys), [le, ri] = b.ends ?? [true, true]
  g.at(-w / 2, 0, d / 2, 0, () => facade(g, r, w, storeys, st, lod))
  g.at(w / 2, 0, -d / 2, Math.PI, () => facade(g, r, w, storeys, st, Math.min(3, lod + 1), false))
  const party = (x: number, z: number, yaw: number) => g.at(x, 0, z, yaw, () => { if (seen(g, d)) { g.rnd = st.seed & 255; g.quad(shade(st.wall, 0.9), 0, 0, 0, d, 0, 0, d, H, 0, 0, H, 0, 0.6) } })
  if (ri) g.at(w / 2, 0, d / 2, Math.PI / 2, () => facade(g, r, d, storeys, st, lod)); else party(w / 2, d / 2, Math.PI / 2)
  if (le) g.at(-w / 2, 0, -d / 2, -Math.PI / 2, () => facade(g, r, d, storeys, st, lod)); else party(-w / 2, -d / 2, -Math.PI / 2)
  let top = H
  if (b.roof === 'pitched') {
    const tile = paint(MAT.ROOF_TILE, pick(r, [0xffffff, 0xe8d8d0, 0x9a9591, 0xf0e0d8])), a = span(r, 0.6, 0.85), side = shade(st.wall, 0.95)
    top = pitched(g, r, w, d, H, a, { ...st, wall: side }, lod, tile, 0, true)
    if (lod < 2) {
      const n = Math.floor(w / 4.2), z0 = d / 2 - 1.1
      for (const s of [1, -1]) for (let i = 0; i < n; i++) if (r() < 0.75) {
        const x = (i + 0.5) * (w / n) - w / 2
        g.at(s * x, H + 1.1 * Math.tan(a) + 0.17, s * z0, s > 0 ? 0 : Math.PI, () => dormer(g, r, 1.7, 1.55, a, st, tile, lod))
      }
    }
  } else flatRoof(g, r, w, d, H, st, lod)
  if (st.bands && lod < 3) { g.box(st.trim, -w / 2 - (le ? 0.25 : 0), H - 0.32, d / 2 + 0.004, w / 2 + (ri ? 0.25 : 0), H - 0.03, d / 2 + 0.25); if (lod < 2) for (let x = -w / 2 + 0.3; x < w / 2; x += 0.6) g.box(st.trim, x, H - 0.45, d / 2 + 0.004, x + 0.16, H - 0.32, d / 2 + 0.18, F.ALL & ~F.NZ) }
  if (b.solid !== false && lod < 2) g.solid(-w / 2, 0, -d / 2, w / 2, H, d / 2)
  return top
}

/** Detached house with a pitched roof. */
export function house(g: Geo, r: Rand, o: { w: number; d: number; storeys: number; lod: number; st?: Style; hip?: number; garage?: boolean; porch?: boolean; tile?: number }) {
  const brick = r() < 0.6
  const st = o.st ?? style(r, { wall: brick ? paint(MAT.BRICKWORK, pick(r, BRICKS)) : paint(MAT.PLASTER, pick(r, [0xefeade, 0xe2d6bd, 0xd9d8d2, 0xe9dcc6, 0xcfc3ae])), trim: paint(MAT.PLASTER, 0xf0ede4), frame: paint(MAT.PLASTER, pick(r, [0xf2f2ee, 0xf2f2ee, 0x5b4636, 0x404a4c])), storey: 2.75, groundH: 2.85, ground: 'flat', bands: false, shutters: 0.12 })
  const { w, d, storeys, lod } = o, H = 2.85 + (storeys - 1) * 2.75 + 0.15
  const tile = paint(MAT.ROOF_TILE, o.tile ?? pick(r, [0xffffff, 0xf2e0d6, 0x9b9692, 0x8b8a8c, 0xe6cfc2]))
  const body = st.seed & 255
  const wall = (W: number, door: number, big: boolean) => {
    if (!seen(g, W)) return
    if (lod > 2) { g.rnd = body; g.quad(st.wall, 0, 0, 0, W, 0, 0, W, H, 0, 0, H, 0, 0.6); for (let s = 0; s < storeys; s++) for (let i = 0; i < 3; i++) { const x = W * (0.2 + 0.3 * i); g.quad(pick(r, PANES), x - 0.55, s * 2.75 + 0.9, 0.03, x + 0.55, s * 2.75 + 0.9, 0.03, x + 0.55, s * 2.75 + 2.2, 0.03, x - 0.55, s * 2.75 + 2.2, 0.03) } return }
    if (lod < 2) backdrop(g, W, H)
    const n = Math.max(2, Math.round(W / 3.1)), bay = W / n
    for (let s = 0; s < storeys; s++) {
      const y0 = s ? 2.85 + (s - 1) * 2.75 : 0, y1 = s === storeys - 1 ? H : 2.85 + s * 2.75, open: Hole[] = []
      for (let i = 0; i < n; i++) {
        const x = (i + 0.5) * bay, k = noise(i * 3.7, s * 5.1 + W, st.seed)
        if (s === 0 && i === door) open.push({ x0: x - 0.55, x1: x + 0.55, a: 0.18, b: 2.35, t: 'door' })
        else if (s === 0 && big) open.push(i % 2 ? { x0: x - 1.1, x1: x + 1.1, a: 0.1, b: 2.3, t: 'french' } : { x0: x - 0.8, x1: x + 0.8, a: 0.85, b: 2.3, t: 'win' })
        else if (k > -0.62) { const ww = k > 0.35 ? 0.85 : 0.6; open.push({ x0: x - ww, x1: x + ww, a: 0.88, b: 2.25, t: 'win' }) }
      }
      row(g, r, W, { y0, y1, open }, st, lod, body)
      if (lod === 0 && st.wall.m === MAT.BRICKWORK) for (const h of open) g.box(shade(st.wall, 0.86, 0.8, 0.78), h.x0 - 0.1, y0 + h.b + 0.004, 0, h.x1 + 0.1, y0 + h.b + 0.23, 0.012, F.ALL & ~F.NZ)
    }
    if (lod < 2) g.box(shade(st.trim, 0.75), 0, 0, 0.004, door >= 0 ? (door + 0.5) * bay - 0.62 : W, 0.17, 0.035, F.ALL & ~F.NZ, 0.6)
    if (door >= 0 && lod < 2) {
      const x = (door + 0.5) * bay
      g.box(paint(MAT.CONCRETE, 0xd9d3c8), x - 0.8, 0, 0.004, x + 0.8, 0.16, 1.05, F.ALL & ~F.NZ, 0.6)
      if (o.porch) {
        const p = st.frame
        for (const s of [-1, 1]) g.box(p, x + s * 0.85 - 0.06, 0, 1.2, x + s * 0.85 + 0.06, 2.45, 1.32, F.SIDES, 0.6)
        g.quad(tile, x - 1.15, 2.42, 1.5, x + 1.15, 2.42, 1.5, x + 1.15, 2.82, 0.01, x - 1.15, 2.82, 0.01); g.quad(p, x + 1.15, 2.36, 1.5, x - 1.15, 2.36, 1.5, x - 1.15, 2.7, 0.01, x + 1.15, 2.7, 0.01, 0.6)
        g.box(p, x - 1.15, 2.3, 1.44, x + 1.15, 2.42, 1.5)
      } else g.box(paint(MAT.METAL, 0x6d7275), x - 0.85, 2.52, 0.004, x + 0.85, 2.588, 0.95)
    }
  }
  g.at(-w / 2, 0, d / 2, 0, () => wall(w, (st.seed >> 4) % Math.max(2, Math.round(w / 3.1)), false))
  g.at(w / 2, 0, -d / 2, Math.PI, () => wall(w, -1, true))
  g.at(w / 2, 0, d / 2, Math.PI / 2, () => wall(d, -1, false))
  g.at(-w / 2, 0, -d / 2, -Math.PI / 2, () => wall(d, -1, false))
  const a = span(r, 0.62, 0.85)
  pitched(g, r, w, d, H, a, st, lod, tile, o.hip ?? 0, true)
  if (lod < 2 && r() < 0.6) for (let i = 0; i < 2; i++) { // roof lights
    const s = r() < 0.5 ? 1 : -1, x = (i ? 1 : -1) * w * 0.22, f = 1.6
    g.at(x * s, H + f * Math.tan(a) + 0.17, s * (d / 2 - f), s > 0 ? 0 : Math.PI, () => g.at(0, 0, 0, 0, () => { g.box(DARK, -0.42, 0.0, -1.2, 0.42, 0.07, 0); glazed(g, [[-0.36, 0.074, -0.06], [0.36, 0.074, -0.06], [0.36, 0.074, -1.14], [-0.36, 0.074, -1.14]]) }, 1, 0, a))
  }
  if (o.garage) {
    const gw = 3.2, gd = 6, x = w / 2 + gw / 2 + 0.02, z = d / 2 - gd / 2 - 0.8
    g.at(x, 0, z, 0, () => {
      const s2 = { ...st, seed: st.seed & ~8 }
      g.at(-gw / 2, 0, gd / 2, 0, () => row(g, r, gw, { y0: 0, y1: 2.6, open: [{ x0: 0.35, x1: gw - 0.35, a: 0.01, b: 2.15, t: 'garage' }] }, s2, lod, body))
      g.at(gw / 2, 0, gd / 2, Math.PI / 2, () => row(g, r, gd, { y0: 0, y1: 2.6, open: [] }, s2, lod, body))
      g.at(gw / 2, 0, -gd / 2, Math.PI, () => row(g, r, gw, { y0: 0, y1: 2.6, open: [] }, s2, lod, body))
      g.at(-gw / 2, 0, -gd / 2, -Math.PI / 2, () => row(g, r, gd, { y0: 0, y1: 2.6, open: [] }, s2, lod, body))
      g.box(GALV, -gw / 2 - 0.1, 2.6, -gd / 2 - 0.1, gw / 2 + 0.1, 2.72, gd / 2 + 0.15, F.ALL, 1, BITUMEN[0])
      if (lod < 2) g.solid(-gw / 2, 0, -gd / 2, gw / 2, 2.7, gd / 2)
    })
  }
  if (lod < 2) g.solid(-w / 2, 0, -d / 2, w / 2, H, d / 2)
}

/** Plain hall with trapezoidal sheet walls. */
export function hall(g: Geo, r: Rand, w: number, d: number, H: number, colour: number, lod: number, o: { doors?: number; pitch?: number } = {}) {
  const p = paint(MAT.METAL, colour), plinth = paint(MAT.CONCRETE, 0xc9c4ba), seed = Math.floor(r() * 1e5), rise = (o.pitch ?? 0.1) * (d / 2)
  g.rnd = Math.floor(r() * 256)
  const side = (W: number, gable: boolean, doors: number) => {
    if (!seen(g, W)) return
    const holes: [number, number, number][] = []
    for (let i = 0; i < doors; i++) { const c = (W * (i + 0.5)) / doors; holes.push([c - 2, c + 2, 4.4]) }
    const hAt = (x: number) => H + (gable ? rise * (1 - Math.abs((2 * x) / W - 1)) : 0)
    const step = lod === 0 ? 0.25 : lod === 1 ? 1.2 : W, n = Math.max(1, Math.round(W / step)), u = W / n
    for (let i = 0; i < n; i++) {
      const a = i * u, b = a + u, hole = holes.find(h => b > h[0] + 0.01 && a < h[1] - 0.01), y = hole ? hole[2] : 0.5
      const tone = shade(p, 0.93 + 0.08 * noise(i * u * 0.35, 3, seed)), dz = 0.035
      if (!hole) g.quad(plinth, a, 0, 0.02, b, 0, 0.02, b, 0.5, 0.02, a, 0.5, 0.02, 0.6)
      if (lod === 0) {
        const m = a + u * 0.5, q = u * 0.12
        const s: [number, number][] = [[a, 0], [m - q, 0], [m, dz], [b - q, dz], [b, 0]]
        for (let k = 0; k < 4; k++) g.quad(tone, s[k][0], y, s[k][1], s[k + 1][0], y, s[k + 1][1], s[k + 1][0], hAt(s[k + 1][0]), s[k + 1][1], s[k][0], hAt(s[k][0]), s[k][1], 0.9)
      } else if (gable && lod > 1) g.poly(tone, [[0, y, 0], [W, y, 0], [W, H, 0], [W / 2, H + rise, 0], [0, H, 0]])
      else g.quad(tone, a, y, 0, b, y, 0, b, hAt(b), 0, a, hAt(a), 0, 0.9)
    }
    if (lod < 2) for (const [a, b, h] of holes) {
      const closed = r() < 0.75, z = closed ? -0.12 : -3.5, dp = paint(MAT.METAL, pick(r, [0xb9bdbd, 0x8d9294, 0xd9d9d3]))
      const fr = shade(p, 0.6)
      g.box(fr, a, 0, -0.12, a + 0.15, h, 0.06); g.box(fr, b - 0.15, 0, -0.12, b, h, 0.06); g.box(fr, a + 0.15, h - 0.18, -0.12, b - 0.15, h, 0.06)
      if (closed) for (let k = 0; k < 9; k++) g.box(dp, a + 0.15, k * 0.47 + 0.01, z, b - 0.15, k * 0.47 + 0.455, z + 0.03, F.PZ | F.PY | F.NY, 0.9)
      else {
        const q = paint(MAT.CONCRETE, 0x5a5854)
        g.quad(q, a, 0, z, b, 0, z, b, h, z, a, h, z, 0.15); g.quad(q, a, 0, 0, a, 0, z, a, h, z, a, h, 0, 0.6, 0.15, 0.15, 0.5); g.quad(q, b, 0, z, b, 0, 0, b, h, 0, b, h, z, 0.15, 0.6, 0.5, 0.15)
        g.quad(q, a, h, z, b, h, z, b, h, 0, a, h, 0, 0.1, 0.1, 0.4); g.quad(q, a, 0.012, 0, b, 0.012, 0, b, 0.012, z, a, 0.012, z, 0.8, 0.8, 0.15)
      }
    }
    // strip of roof-light windows
    if (lod < 2 && H > 6 && !gable) for (let x = 1.5; x + 2.6 < W; x += 3) g.box(PANE, x, H - 1.5, 0, x + 2.6, H - 0.7, 0.06, F.ALL & ~F.NZ)
  }
  g.at(-w / 2, 0, d / 2, 0, () => side(w, false, o.doors ?? 0))
  g.at(w / 2, 0, -d / 2, Math.PI, () => side(w, false, 0))
  g.at(w / 2, 0, d / 2, Math.PI / 2, () => side(d, true, o.doors ? 1 : 0))
  g.at(-w / 2, 0, -d / 2, -Math.PI / 2, () => side(d, true, 0))
  const roof = paint(MAT.METAL, 0xaeb0ac), e = 0.25, x = w / 2 + e, z = d / 2 + e, n = lod < 2 ? Math.round(w / (lod ? 2 : 0.6)) : 1
  for (const s of [1, -1]) {
    for (let i = 0; i < n; i++) {
      const a = -x + (2 * x * i) / n, b = -x + (2 * x * (i + 1)) / n, t = shade(roof, 0.88 + 0.16 * noise(i * 0.35, s * 3, seed))
      g.quad(t, s * a, H, s * z, s * b, H, s * z, s * b, H + rise + 0.05, 0, s * a, H + rise + 0.05, 0)
      if (lod === 0) g.quad(shade(t, 0.8), s * b - 0.02, H + 0.035, s * z, s * b + 0.02, H + 0.035, s * z, s * b + 0.02, H + rise + 0.085, 0, s * b - 0.02, H + rise + 0.085, 0)
    }
    g.quad(shade(p, 0.7), -x * s, H - 0.2, s * z, x * s, H - 0.2, s * z, x * s, H, s * z, -x * s, H, s * z)
    g.quad(shade(p, 0.6), x * s, H - 0.2, s * z, -x * s, H - 0.2, s * z, -x * s, H - 0.2, s * (z - e), x * s, H - 0.2, s * (z - e), 0.5)
  }
  if (lod < 2) for (let i = 0; i < Math.floor(w / 9); i++) { const X = -w / 2 + 5 + i * 9; g.tube(GALV, [X, H + rise * 0.9, 0.6], [X, H + rise + 0.8, 0.6], 0.32, 0.32, 12); g.tube(shade(GALV, 0.8), [X, H + rise + 0.8, 0.6], [X, H + rise + 1.1, 0.6], 0.5, 0.15, 12) }
  if (lod < 2) g.solid(-w / 2, 0, -d / 2, w / 2, H + rise * 0.5, d / 2)
}
