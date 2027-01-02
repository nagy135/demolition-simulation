import type { Vec3 } from '../../contracts'
import { F, MAT, fbm, noise, paint, shade, type Paint } from '../geo'
import { C, mix, smooth, type P2, type Plot } from './kit'
import { CORNER, NICHE, WORKSHOP, garageRoof } from './plan'

// The pottery inside the long building on the left, after a walk through it on film: from the hall onto a tiled landing,
// down into a kitchen with sink and kiln, past a palisade and up wooden steps to the studio under the slope of the roof. The
// studio stands on beams: below it is the garage.

const { x0: W, x1: E, z0: S, z1: N, pit: LOW, up: UP, rail: RAIL, door, landing, down, climb, store } = WORKSHOP
/** the white ceiling hangs a finger below the boards of the roof */
const top = (x: number) => garageRoof(x) - 0.012
/** where the painted wall ends and the wooden steps begin */
const FOOT = climb.z0 - 0.02

const plain = paint(MAT.RENDER, 0xfaf8f4), black = paint(MAT.METAL, 0x1c1c1e), iron = paint(MAT.METAL, 0xb0b4b4), umber = paint(MAT.PAVING, 0x94705c), grout = paint(MAT.CONCRETE, 0xb09c88)
const vinyl = paint(MAT.PEBBLE, 0xb09a80), marble = paint(MAT.PLASTER, 0x46524c), oak = paint(MAT.WOOD, 0xdcbcb0), wenge = paint(MAT.WOOD, 0x4c3830), pine = paint(MAT.WOOD, 0xf0d0a0), carton = paint(MAT.PLASTER, 0xc09a6c), tub = paint(MAT.METAL, 0xf4f4f0)
const glaze = (hex: number) => paint(MAT.PLASTER, hex)
const GLAZES = [0x4c7c80, 0x88a094, 0xe8e0d0, 0xb87848, 0x38484c, 0xd8c8a8, 0x6c8ca0]

/** Everything from the walls inwards; the windows are openings in the wall towards the terrace, given by where they begin and end along z. */
export function workshop(p: Plot, windows: P2[], sill: number, head: number) {
  p.g.rnd = 60
  room(p, windows, sill, head)
  floors(p)
  p.into(p.of('loose'), () => { mural(p); counter(p); kitchen(p); storeroom(p); studio(p) })
  p.into(p.of('above'), () => overhead(p))
}

// ---------------------------------------------------------------------------------------------------------------
// Walls, ceiling, floors

function room(p: Plot, windows: P2[], sill: number, head: number) {
  const g = p.of('shell'), fixed = p.of('loose'), ceiling = paint(MAT.GLOW, p.ceiling), roof = (x: number) => top(x) + 0.004
  // walls along z: the one with the windows looks to -x, the other one to +x
  const east = (a: number, b: number, y0: number, y1: number) => { if (b - a > 0.001 && y1 > y0) g.quad(plain, E, y0, a, E, y0, b, E, y1, b, E, y1, a) }
  const across = (x0: number, x1: number, z: number, y0: number, to: number, c = plain, y1?: number) => { // `to`: which way it looks
    const q: Vec3[] = [[x0, y0, z], [x1, y0, z], [x1, y1 ?? roof(x1), z], [x0, y1 ?? roof(x0), z]]
    g.poly(c, to > 0 ? q : q.reverse())
  }
  for (const [a, b, y] of [[CORNER.z1, RAIL, LOW], [RAIL, N, UP]]) east(a, b, y, sill)
  east(S, CORNER.z1, LOW, NICHE); east(S, CORNER.z1, CORNER.y1, sill) // the piece between them is part of the demolition
  east(S, N, head, roof(E))
  let z = S; for (const [a, b] of [...windows].sort((u, v) => u[0] - v[0])) { east(z, a, sill, head); z = b } east(z, N, sill, head)
  for (const [a, b] of windows) {
    // frames and bars as they look from inside, a white board on the sill
    const frame = paint(MAT.WOOD, 0x8c4c34), x = E + 0.004, y0 = sill, bar = (c: number, d: number, e: number, f: number, t = 0) => fixed.box(frame, x - 0.012 - t, d, c, x + 0.06, f, e, F.NX | F.PY | F.NY | F.PZ | F.NZ, 0.95)
    const k0 = a + 0.002, k1 = b - 0.002, h0 = y0 + 0.002, h1 = head - 0.002 // clear of the reveal, or the two would flicker
    bar(k0, h0, a + 0.07, h1); bar(b - 0.07, h0, k1, h1); bar(a + 0.07, h0, b - 0.07, y0 + 0.07); bar(a + 0.07, head - 0.07, b - 0.07, h1)
    for (const k of [1, 2]) { const m = mix(a, b, k / 3); bar(m - 0.045, y0 + 0.003, m + 0.045, head - 0.003, 0.004) }
    p.rnd(); fixed.box(plain, E - 0.15, sill - 0.045, a - 0.05, E, sill - 0.004, b + 0.05, F.ALL & ~F.PX)
  }
  g.quad(plain, W, NICHE, S, W, NICHE, store.z0, W, roof(W), store.z0, W, roof(W), S)
  g.quad(plain, W, UP, N, W, UP, FOOT, W, roof(W), FOOT, W, roof(W), N); g.quad(plain, W, LOW, RAIL, W, LOW, FOOT, W, UP, FOOT, W, UP, RAIL)
  across(W, E, N, UP, -1)
  // beside and above the door, and the panel that hides the store
  across(door.x1, E, S, NICHE, 1); across(door.x0, door.x1, S, NICHE + door.h, 1); across(store.x1, door.x0, S, NICHE, 1)
  p.body(W, store.panel, NICHE + 0.02, 3.62, S - 0.03, S + 0.01, 'sheet', 1)
  fixed.box(paint(MAT.METAL, 0xf0f4f4), W, NICHE + 0.02, S - 0.03, store.panel, 3.62, S + 0.012, F.PZ | F.PX | F.NZ); across(W, store.panel, S, 3.62, 1)
  fixed.box(paint(MAT.PLASTER, 0xf8ecc4), door.x0 - 0.17, NICHE + 1.05, S, door.x0 - 0.09, NICHE + 1.29, S + 0.014, F.ALL & ~F.NZ)
  across(W, store.x1, store.z0, NICHE, 1); g.quad(plain, store.x1, NICHE, store.z0, store.x1, NICHE, S, store.x1, roof(store.x1), S, store.x1, roof(store.x1), store.z0, 0.8)
  g.quad(umber, store.x1 - 0.01, NICHE, store.z0, store.x1 - 0.01, NICHE, S, store.x1 - 0.01, NICHE + 0.08, S, store.x1 - 0.01, NICHE + 0.08, store.z0)
  // the ceiling, seen from below
  const lid = (x0: number, x1: number, z0: number, z1: number) => { const n = Math.ceil((z1 - z0) / 1.2); for (let i = 0; i < n; i++) { const a = mix(z0, z1, i / n), b = mix(z0, z1, (i + 1) / n); g.quad(ceiling, x0, top(x0), a, x1, top(x1), a, x1, top(x1), b, x0, top(x0), b) } }
  lid(W, E, S, N); lid(W, store.x1, store.z0, S)
}

/** Tiles standing on a plane z, seen from +z. */
function tiled(p: Plot, x0: number, x1: number, y0: number, y1: number, z: number, w = 0.3, h = 0.27) {
  const g = p.g, n = Math.max(1, Math.round((x1 - x0) / w)), m = Math.max(1, Math.round((y1 - y0) / h))
  g.quad(grout, x0, y0, z - 0.004, x1, y0, z - 0.004, x1, y1, z - 0.004, x0, y1, z - 0.004)
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) g.quad(p.vary(umber, 0.72, 1.04), mix(x0, x1, i / n) + 0.003, mix(y0, y1, j / m) + 0.003, z, mix(x0, x1, (i + 1) / n) - 0.003, mix(y0, y1, j / m) + 0.003, z, mix(x0, x1, (i + 1) / n) - 0.003, mix(y0, y1, (j + 1) / m) - 0.003, z, mix(x0, x1, i / n) + 0.003, mix(y0, y1, (j + 1) / m) - 0.003, z, 0.85)
}

function floors(p: Plot) {
  const g = p.g, h = (NICHE - LOW) / down.n
  const cover = (x0: number, x1: number, z0: number, z1: number, y: number) => g.quad(vinyl, x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0)
  cover(W, E, S, RAIL, LOW); cover(W, store.x1, store.z0, S, NICHE)
  // landing, steps down along the wall of the store, the wall itself
  p.slabs(landing.x0, S, E, landing.z1, NICHE, 0.31, 0.33, umber, { vary: 0.2, joint: grout })
  tiled(p, landing.x0, E, LOW, NICHE, landing.z1); tiled(p, W, landing.x0, LOW, NICHE, S)
  g.box(umber, W, NICHE - 0.012, S - 0.012, store.x1, NICHE + 0.006, S + 0.012, F.ALL)
  for (let i = 0; i < down.n; i++) {
    const x = landing.x0 - i * down.run, y = NICHE - i * h // the riser below the edge at x
    g.quad(p.vary(umber, 0.62, 0.8), x, y - h, S, x, y - h, landing.z1, x, y, landing.z1, x, y, S, 0.7)
    if (i + 1 < down.n) {
      for (let k = 0; k < 3; k++) { const a = mix(S, landing.z1, k / 3), b = mix(S, landing.z1, (k + 1) / 3); g.box(p.vary(umber, 0.8, 1.04), x - down.run - 0.012, y - h - 0.03, a + 0.002, x, y - h, b - 0.002, F.PY | F.NX | F.PZ) }
      tiled(p, x - down.run, x, LOW, y - h - 0.03, landing.z1, 0.27)
    }
  }
  // the studio: oak boards along the building on the beams of the garage, a palisade in front of its edge
  const n = 16, w = (E - W) / n, deck = p.of('loose')
  p.body(W, E, UP - 0.05, UP, RAIL, N, 'timber', 1)
  deck.quad(shade(oak, 0.4), W, UP - 0.006, N, E, UP - 0.006, N, E, UP - 0.006, RAIL, W, UP - 0.006, RAIL)
  for (let i = 0; i < n; i++) for (let z = RAIL - ((i * 0.47) % 1.25); z < N; z += 1.25) { const a = Math.max(RAIL, z), b = Math.min(N, z + 1.25); if (b - a > 0.02) deck.quad(p.vary(oak, 0.78, 1.06), W + i * w + 0.001, UP, b - 0.001, W + (i + 1) * w - 0.001, UP, b - 0.001, W + (i + 1) * w - 0.001, UP, a + 0.001, W + i * w + 0.001, UP, a + 0.001) }
  deck.quad(wenge, E, LOW, RAIL, climb.x1, LOW, RAIL, climb.x1, UP, RAIL, E, UP, RAIL, 0.5)
  p.body(climb.x1 + 0.02, E - 0.02, LOW, UP + 0.3, RAIL - 0.11, RAIL - 0.005, 'wood', 0.8)
  for (let x = E - 0.07; x > climb.x1 + 0.02; x -= 0.117) { p.rnd(); p.of('loose').tube(p.vary(wenge, 0.75, 1.05), [x, LOW, RAIL - 0.055], [x, UP + 0.31 + p.span(-0.012, 0.012), RAIL - 0.055], 0.057, 0.055, 10) }
  // wooden steps with grey edges
  const k = climb.n - 1, rise = (UP - LOW) / climb.n, run = (RAIL - climb.z0) / k, edge = paint(MAT.METAL, 0x8c9498), pale = paint(MAT.WOOD, 0xd8c8a0)
  for (let i = 0; i < climb.n; i++) {
    const z = climb.z0 + i * run, y = LOW + i * rise
    g.quad(p.vary(pale, 0.85, 1), climb.x1, y, z, W, y, z, W, y + rise, z, climb.x1, y + rise, z, 0.75); g.box(edge, W, y + rise - 0.03, z - 0.012, climb.x1 + 0.002, y + rise + 0.003, z + 0.025)
    if (i < k) { g.quad(p.vary(oak, 0.9, 1.05), W, y + rise, z + run, climb.x1, y + rise, z + run, climb.x1, y + rise, z, W, y + rise, z); g.quad(oak, climb.x1, LOW, z + run, climb.x1, LOW, z, climb.x1, y + rise, z, climb.x1, y + rise, z + run, 0.7); g.box(edge, climb.x1 - 0.02, y + rise - 0.02, z, climb.x1 + 0.004, y + rise + 0.004, z + run) }
  }
}

/** Beach on the wall: clouds over a turquoise sea, dry grass in front of it. */
function mural(p: Plot) {
  const g = p.g, z0 = S, z1 = FOOT, x = W + 0.004, y0 = LOW, H = top(W) - LOW, cell = p.fine < 0.5 ? 0.12 : 0.055, n = Math.round((z1 - z0) / cell), m = Math.round(H / cell)
  const blend = (a: number[], b: number[], t: number) => a.map((v, i) => mix(v, b[i], t)), sky = [92, 140, 214], pale = [150, 192, 236], cloud = [242, 246, 250], sea = [40, 150, 176], shoal = [96, 206, 204], sand = [226, 214, 184]
  g.rnd = 128
  const at = (i: number, j: number) => {
    const u = i / n, v = j / m, line = 0.36 + 0.02 * Math.sin(u * 5)
    let c = blend(pale, sky, smooth(line, 0.85, v))
    c = blend(c, cloud, smooth(0.02, 0.42, fbm(u * 5 + 3, v * 4.4, 21) + 0.9 * (v - 0.68)) * smooth(0.45, 0.62, v))
    if (v < line) c = blend(shoal, sea, smooth(0.16, line, v + 0.03 * noise(u * 9, v * 14, 5)))
    if (v < 0.17) c = blend(sand, c, smooth(0.1, 0.17, v + 0.03 * noise(u * 7, 3, 8)))
    return g.v({ m: MAT.PLASTER, r: c[0], g: c[1], b: c[2] }, x, y0 + H * v, z1 + (z0 - z1) * u, 1, 0, 0)
  }
  const id: number[] = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) id.push(at(i, j))
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; g.tri(id[a], id[a + 1], id[b + 1]); g.tri(id[a], id[b + 1], id[b]) }
  // blades and ears
  let layer = 0
  const r = p.r, blade = (z: number, y: number, dz: number, dy: number, w: number, c: Paint) => { const l = Math.hypot(dz, dy) || 1, a = (-dy / l) * w, b = (dz / l) * w, o = x + 0.003 + 0.009 * ((++layer * 0.618) % 1) /* each in front of the next */, q: Vec3[] = [[o, y - b, z - a], [o, y + b, z + a], [o, y + dy, z + dz]]; const s = (q[1][1] - q[0][1]) * (q[2][2] - q[0][2]) - (q[1][2] - q[0][2]) * (q[2][1] - q[0][1]); g.poly(c, s > 0 ? q : q.reverse()) }
  for (let i = p.many(420); i > 0; i--) { p.rnd(); const z = p.span(z0 + 0.1, z1 - 0.1); blade(z, y0 + 0.01, Math.max(z0 - z, Math.min(z1 - z, p.span(-0.22, 0.22))), 0.2 + 0.5 * r() ** 2, 0.004, glaze([0x8c8c4c, 0xa89c58, 0x6c7c48, 0xc8b478][(r() * 4) | 0])) }
  for (let i = 0; i < 15; i++) {
    const z = p.span(z0 + 0.35, z1 - 0.3), h = p.span(0.8, 1.45), lean = p.span(-0.3, 0.3), gold = glaze(0xd8a040); let q: P2 = [z, y0]
    for (let k = 1; k <= 6; k++) { const t = k / 6, e: P2 = [z + lean * t * t, y0 + h * t * (1 - 0.12 * t)]; blade(q[0], q[1], e[0] - q[0], e[1] - q[1], 0.005, gold); q = e }
    for (let k = 0; k < 11; k++) { const t = 0.72 + k * 0.026; p.rnd(); blade(z + lean * t * t, y0 + h * t * (1 - 0.12 * t), Math.sign(lean) * p.span(0.05, 0.12), p.span(-0.07, 0.01), 0.013, p.vary(gold, 0.85, 1.15)) }
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Small things

const cup = (p: Plot, c: Paint, x: number, y: number, z: number, r = 0.035, h = 0.08) => { p.crock(x, y, z, r, h); p.rnd(); p.g.lathe(c, x, z, [[0, y + 0.001], [r * 0.8, y + 0.002], [r, y + h], [r * 0.88, y + h], [r * 0.7, y + 0.012], [0, y + 0.012]], 12) }
const vase = (p: Plot, c: Paint, x: number, y: number, z: number, r = 0.06, h = 0.2) => { p.crock(x, y, z, r, h * 0.9); p.rnd(); p.g.lathe(c, x, z, [[r * 0.6, y], [r, y + h * 0.4], [r * 0.8, y + h * 0.7], [r * 0.4, y + h * 0.88], [r * 0.55, y + h], [r * 0.4, y + h], [0, y + h * 0.8]], 14) }
const plates = (p: Plot, c: Paint, x: number, y: number, z: number, r: number, n: number) => { p.crock(x, y, z, r, n * 0.018 + 0.001); for (let i = 0; i < n; i++) { p.rnd(); p.g.lathe(p.vary(c, 0.88, 1.05), x + p.span(-0.012, 0.012), z + p.span(-0.012, 0.012), [[r * 0.6, y + i * 0.018], [r, y + i * 0.018 + 0.014], [r, y + i * 0.018 + 0.019], [0, y + i * 0.018 + 0.01]], 16) } }
/** whatever a potter puts on a shelf, between x0 and x1 */
function pots(p: Plot, x0: number, x1: number, y: number, z0: number, z1: number, h: number) {
  const along = z1 - z0 > x1 - x0, L = along ? z1 - z0 : x1 - x0
  for (let t = 0.07; t < L - 0.05;) {
    const r = p.span(0.035, 0.07), x = along ? p.span(x0 + 0.08, x1 - 0.08) : x0 + t, z = along ? z0 + t : p.span(z0 + 0.08, z1 - 0.08), c = glaze(p.pick(GLAZES)), k = p.r()
    if (k < 0.45) cup(p, c, x, y, z, r * 0.8, Math.min(h, r * 1.8)); else if (k < 0.75) vase(p, c, x, y, z, r, Math.min(h, r * 3)); else plates(p, c, x, y, z, r * 1.25, 3)
    t += r * 2 + p.span(0.02, 0.06)
  }
}
/** Two ends with boards between them. */
function shelves(p: Plot, x0: number, x1: number, z0: number, z1: number, y: number, h: number, t: number, at: number[], thick: number) {
  const along = z1 - z0 > x1 - x0
  for (const s of [0, 1]) if (along) p.body(x0, x1, y, y + h, s ? z1 - t : z0, s ? z1 : z0 + t); else p.body(s ? x1 - t : x0, s ? x1 : x0 + t, y, y + h, z0, z1)
  for (const q of at) if (along) p.body(x0, x1, q - thick, q, z0 + t, z1 - t); else p.body(x0 + t, x1 - t, q - thick, q, z0, z1)
}
/** Rack of black angle iron with boards; returns the height of each. */
function rack(p: Plot, x0: number, x1: number, z0: number, z1: number, y: number, h: number, n: number) {
  const g = p.g, t = 0.035, board = paint(MAT.WOOD, 0xc8a880), at = Array.from({ length: n }, (_, i) => y + 0.09 + ((h - 0.12) * i) / (n - 1))
  p.rnd()
  shelves(p, x0, x1, z0, z1, y, h, t, at, 0.035)
  for (const x of [x0, x1 - t]) for (const z of [z0, z1 - t]) g.box(black, x, y, z, x + t, y + h, z + t)
  for (const q of at) { g.box(black, x0, q - 0.035, z0, x1, q - 0.004, z1, F.SIDES | F.NY); g.quad(p.vary(board, 0.9, 1.05), x0 + 0.004, q, z1 - 0.004, x1 - 0.004, q, z1 - 0.004, x1 - 0.004, q, z0 + 0.004, x0 + 0.004, q, z0 + 0.004, 0.85); g.box(black, x0, q - 0.02, z0, x1, q + 0.004, z0 + 0.004); g.box(black, x0, q - 0.02, z1 - 0.004, x1, q + 0.004, z1) }
  return at
}

// ---------------------------------------------------------------------------------------------------------------
// The lower part

/** Sink, fridge and cupboards below the wall with the windows, a narrow shelf above them. */
function counter(p: Plot) {
  const g = p.g, z0 = landing.z1 + 0.02, z1 = RAIL - 0.12, x = E - 0.57, y = LOW + 0.88, front = (a: number, b: number, c: Paint, y0 = LOW + 0.12, y1 = y - 0.045) => { p.rnd(); g.box(c, x - 0.018, y0, a + 0.003, x, y1, b - 0.003, F.ALL & ~F.PX) }
  g.box(shade(wenge, 0.7), x, LOW, z0, E, y - 0.03, z1, F.NX | F.NZ | F.PZ, 0.6); g.box(shade(wenge, 0.5), x + 0.05, LOW, z0, x + 0.06, LOW + 0.12, z1, F.NX)
  const fridge = 0.54, doors = [z0, z0 + 0.48, z0 + 0.96, z0 + 1.44, fridge]
  for (const [a, b] of [...doors.slice(1).map((b, i) => [doors[i], b]), [fridge + 0.6, z1]]) {
    front(a, b, wenge); g.box(shade(wenge, 0.8), x - 0.024, LOW + 0.2, a + 0.08, x - 0.018, y - 0.13, b - 0.08, F.NX | F.PY | F.NY | F.PZ | F.NZ)
    g.tube(iron, [x - 0.018, y - 0.1, b - 0.05], [x - 0.036, y - 0.1, b - 0.05], 0.009, 0.009, 8)
  }
  for (let i = 0; i < 3; i++) p.body(x, E - 0.02, LOW + 0.014, y - 0.035, mix(z0, z1, i / 3), mix(z0, z1, (i + 1) / 3), 'wood', 0.25)
  for (let i = 0; i < 4; i++) p.body(x - 0.035, E - 0.02, y - 0.035, y, mix(z0 - 0.01, z1 + 0.06, i / 4), mix(z0 - 0.01, z1 + 0.06, (i + 1) / 4), 'tile', 1)
  front(fridge, fridge + 0.6, paint(MAT.METAL, 0xf0f2f2), LOW + 0.04, y - 0.05); g.box(paint(MAT.METAL, 0xd8dcdc), x - 0.034, y - 0.36, fridge + 0.04, x - 0.018, y - 0.1, fridge + 0.065)
  // worktop around the basin
  const a = z0 + 0.1, b = z0 + 0.62, u = x + 0.09, v = E - 0.1
  p.rnd(); for (const [p0, q0, p1, q1] of [[x - 0.035, z0 - 0.01, E, a], [x - 0.035, b, E, z1 + 0.06], [x - 0.035, a, u, b], [v, a, E, b]]) g.box(marble, p0, y - 0.035, q0, p1, y, q1, F.ALL & ~F.PX)
  g.box(iron, u - 0.03, y, a - 0.03, v + 0.03, y + 0.005, a); g.box(iron, u - 0.03, y, b, v + 0.03, y + 0.005, b + 0.42); g.box(iron, u - 0.03, y, a, u, y + 0.005, b); g.box(iron, v, y, a, v + 0.03, y + 0.005, b)
  for (let i = 0; i < 7; i++) g.box(shade(iron, 0.85), u + 0.02 + i * 0.05, y + 0.005, b + 0.05, u + 0.03 + i * 0.05, y + 0.009, b + 0.38)
  const deep = y - 0.17, basin = (u: number, v: number, a: number, b: number) => { g.quad(iron, u, deep, b, v, deep, b, v, deep, a, u, deep, a, 0.6); g.quad(iron, u, deep, a, v, deep, a, v, y, a, u, y, a, 0.6); g.quad(iron, v, deep, b, u, deep, b, u, y, b, v, y, b, 0.6); g.quad(iron, u, deep, b, u, deep, a, u, y, a, u, y, b, 0.6); g.quad(iron, v, deep, a, v, deep, b, v, y, b, v, y, a, 0.6) }
  basin(u + 0.003, v - 0.003, a + 0.003, b - 0.003)
  g.tube(C.dark, [(u + v) / 2, deep + 0.002, (a + b) / 2], [(u + v) / 2, deep + 0.006, (a + b) / 2], 0.04, 0.04, 12)
  { const m = (a + b) / 2, t = v + 0.045; g.pipe(iron, [[t, y, m], [t, y + 0.2, m], [t - 0.05, y + 0.27, m], [t - 0.14, y + 0.26, m], [t - 0.17, y + 0.2, m]], 0.011, 8); g.tube(iron, [t, y + 0.03, m + 0.02], [t - 0.03, y + 0.06, m + 0.11], 0.008, 0.008, 6) }
  // stone behind it, the white shelf on top
  const l = y + 0.27, s = E - 0.13; p.rnd(); g.box(marble, E - 0.02, y, z0, E, l, z1 + 0.06, F.NX | F.NZ); g.box(plain, s, l, z0 - 0.02, E, l + 0.022, z1 + 0.06, F.ALL & ~F.PX)
  const L = l + 0.022, m = E - 0.065
  for (let i = 0; i < 3; i++) p.body(s, E, l, L, mix(z0 - 0.02, z1 + 0.06, i / 3), mix(z0 - 0.02, z1 + 0.06, (i + 1) / 3), 'wood', 1)
  p.body(s + 0.012, E - 0.01, L, L + 0.13, 0.74, 1.02, 'sheet', 1); p.body(E - 0.1, E, y + 1.17, y + 1.78, -0.5, 0.98, 'sheet', 0.8)
  { // green can, glasses, a tray, a roll, the radio, clay cups
    const can = glaze(0xb8dc20), z = z0 + 0.12; g.lathe(can, m, z, [[0.045, L], [0.062, L + 0.05], [0.055, L + 0.1], [0.025, L + 0.13], [0, L + 0.13]], 14); g.tube(can, [m, L + 0.05, z - 0.05], [m, L + 0.15, z - 0.14], 0.012, 0.008, 8); p.ring(can, [m, L + 0.12, z + 0.045], 0.04, 0.007, Math.PI / 2, 12)
    for (const [i, c] of [0xe0a090, 0xe86878, 0x88b89c, 0x6c9480].entries()) cup(p, glaze(c), m, L, z0 + 0.34 + i * 0.13, 0.032, 0.085)
    g.box(black, s + 0.01, L, 0.02, E - 0.01, L + 0.06, 0.2); g.tube(tub, [m, L + 0.035, 0.26], [m, L + 0.035, 0.46], 0.034, 0.034, 12); g.tube(black, [m, L, 0.56], [m, L + 0.05, 0.56], 0.013, 0.013, 8)
    g.box(black, s + 0.012, L, 0.74, E - 0.01, L + 0.13, 1.02); g.box(paint(MAT.METAL, 0x4c5458), s + 0.009, L + 0.05, 0.82, s + 0.013, L + 0.1, 0.94, F.NX); g.tube(iron, [E - 0.02, L + 0.13, 0.78], [E - 0.02, L + 0.34, 0.92], 0.003, 0.002, 5)
    for (let i = 0; i < 4; i++) cup(p, tub, m, L, 1.46 + i * 0.09, 0.028, 0.05); g.box(pine, s + 0.02, L, 1.18, E - 0.04, L + 0.015, 1.41)
  }
  { // on the worktop: mugs that hang by the sink, a jug, buckets, a jar, gloves, a board and a bowl
    for (let i = 0; i < 4; i++) { const z = z0 + 0.72 + i * 0.1; g.tube(black, [E - 0.05, l - 0.13, z], [E - 0.05, l - 0.03, z], 0.032, 0.036, 10); g.tube(black, [E - 0.02, l - 0.03, z], [E - 0.05, l - 0.03, z], 0.004, 0.004, 5) }
    const j = glaze(0xe4ece8); cup(p, j, x + 0.17, y, 0.02, 0.07, 0.17); p.ring(j, [x + 0.17, y + 0.1, 0.1], 0.045, 0.009, Math.PI / 2, 12)
    for (let i = 0; i < 5; i++) p.rock(x + 0.32 + p.span(-0.06, 0.06), y + 0.02, 0.36 + p.span(-0.1, 0.1), 0.05, tub, 0.8)
    const bx = E - 0.2; p.crock(bx, y, 1.12, 0.1, 0.36); g.tube(tub, [bx, y, 1.12], [bx, y + 0.19, 1.12], 0.09, 0.105, 16); g.tube(C.dark, [bx, y + 0.17, 1.12], [bx, y + 0.196, 1.12], 0.108, 0.108, 16); g.at(bx, y + 0.2, 1.12, 0.5, () => g.tube(tub, [0, 0, 0], [0, 0.17, 0], 0.085, 0.1, 16), 1, 0.35)
    g.tube(tub, [x + 0.2, y, 1.02], [x + 0.2, y + 0.11, 1.02], 0.04, 0.04, 12); g.tube(glaze(0xe89838), [x + 0.2, y + 0.03, 1.02], [x + 0.2, y + 0.08, 1.02], 0.041, 0.041, 12); g.tube(carton, [x + 0.16, y, 1.25], [x + 0.16, y + 0.05, 1.25], 0.07, 0.07, 14)
    for (const q of [-1, 1]) for (let i = 0; i < 4; i++) g.tube(paint(MAT.FABRIC, 0xf0e4c8), [x + 0.08, y + 0.014, 0.86 + q * 0.05 + i * 0.014], [x + 0.19, y + 0.012, 0.82 + q * 0.06 + i * 0.024], 0.012, 0.009, 6)
    g.box(p.vary(pine), x - 0.02, y, 1.38, x + 0.36, y + 0.02, 1.76); cup(p, glaze(0x4c3028), x + 0.28, y + 0.02, 1.46, 0.055, 0.06)
  }
  // on the wall: a clock of clay, two lamps, the board below the window, the heater above
  g.at(E - 0.004, y + 0.78, 0.36, -Math.PI / 2, () => { const f = glaze(0x2c2420); g.box(glaze(0xd8c0a0), -0.12, -0.15, 0, 0.12, 0.15, 0.016, F.ALL & ~F.NZ); for (const q of [-1, 1]) { g.tube(f, [q * 0.12, -0.17, 0.012], [q * 0.115, 0.17, 0.012], 0.013, 0.013, 7); g.tube(f, [-0.14, q * 0.15, 0.012], [0.14, q * 0.155, 0.012], 0.013, 0.013, 7) } g.tube(glaze(0x3c8070), [0, 0, 0.016], [0, 0, 0.024], 0.09, 0.09, 20); g.tube(f, [0, 0, 0.026], [0.045, 0.03, 0.026], 0.004, 0.003, 5); g.tube(f, [0, 0, 0.026], [-0.01, -0.07, 0.026], 0.003, 0.002, 5) })
  for (const z of [-0.12, 0.88]) { g.box(iron, E - 0.03, y + 0.6, z - 0.03, E, y + 0.72, z + 0.03); g.tube(tub, [E - 0.05, y + 0.64, z], [E - 0.08, y + 0.52, z - 0.03], 0.018, 0.028, 10) } g.tube(glaze(0xf0b820), [E - 0.03, y + 0.75, 0.88], [E - 0.045, y + 0.75, 0.88], 0.032, 0.03, 9)
  g.box(paint(MAT.METAL, 0xf4f6f4), E - 0.022, L + 0.01, 1.08, E, L + 0.7, 1.84, F.ALL & ~F.PX)
  g.box(tub, E - 0.1, y + 1.17, -0.5, E, y + 1.78, 0.98, F.ALL & ~F.PX); g.box(black, E - 0.02, y + 1.12, -0.78, E, y + 1.22, -0.69)
  // a yellow umbrella in the corner by the door
  p.rnd(); g.tube(paint(MAT.FABRIC, 0xe8d470), [E - 0.06, NICHE + 0.02, landing.z1 - 0.07], [E - 0.04, NICHE + 0.72, landing.z1 - 0.05], 0.035, 0.012, 9); g.tube(iron, [E - 0.04, NICHE + 0.7, landing.z1 - 0.05], [E - 0.035, NICHE + 0.84, landing.z1 - 0.045], 0.005, 0.005, 5)
}

/** Kiln, the table under a chequered cloth, the shelf by the sea. */
function kitchen(p: Plot) {
  const g = p.g
  { // kiln on four red legs, its lid of white firebricks
    const x = -8.72, z = -0.34, y = LOW + 0.2, R = 0.37, h = 0.56, red = paint(MAT.METAL, 0xb02420), body = paint(MAT.METAL, 0xd8d0b8), brick = paint(MAT.CONCRETE, 0xfff4dc)
    p.body(x - 0.32, x + 0.32, LOW, y + h + 0.085, z - 0.32, z + 0.32, 'block', 0.35)
    p.rnd(); g.tube(body, [x, y, z], [x, y + h, z], R, R, 32); g.tube(iron, [x, y + h - 0.07, z], [x, y + h - 0.01, z], R + 0.006, R + 0.006, 32); g.tube(brick, [x, y + h, z], [x, y + h + 0.085, z], R + 0.004, R + 0.004, 32)
    const line = glaze(0x9c8c70), Y = y + h + 0.0865; for (const q of [-0.13, 0.13]) { const e = Math.sqrt(R * R - q * q) - 0.01; g.box(line, x - e, Y - 0.002, z + q - 0.003, x + e, Y, z + q + 0.003, F.PY); g.box(line, x + q - 0.003, Y - 0.002, z - e, x + q + 0.003, Y, z + e, F.PY) }
    g.tube(brick, [x, Y, z], [x, Y + 0.006, z], 0.04, 0.036, 14); g.tube(C.dark, [x, Y + 0.006, z], [x, Y + 0.008, z], 0.014, 0.014, 8); g.tube(brick, [x - 0.1, Y, z + 0.22], [x - 0.1, Y + 0.035, z + 0.22], 0.045, 0.04, 14)
    for (let i = 0; i < 4; i++) { const a = 0.6 + i * 1.571, c = Math.cos(a) * (R + 0.02), s = Math.sin(a) * (R + 0.02); g.box(red, x + c - 0.02, LOW + 0.04, z + s - 0.02, x + c + 0.02, y + 0.16, z + s + 0.02); g.tube(C.dark, [x + c, LOW, z + s], [x + c, LOW + 0.045, z + s], 0.026, 0.022, 10) }
    const bx = x + R * 0.86, bz = z + R * 0.62
    p.beam(red, [bx - 0.05, y + h + 0.02, bz - 0.12], [bx + 0.15, y + h + 0.1, bz - 0.2], 0.03, 0.04); p.beam(red, [bx - 0.02, y + h - 0.24, bz], [bx + 0.15, y + h + 0.1, bz - 0.2], 0.026, 0.03)
    g.at(bx, y + h - 0.26, bz, -0.6, () => { g.box(C.dark, -0.05, -0.1, -0.1, 0.06, 0.12, 0.1); g.box(black, 0.0, -0.02, 0.1, 0.15, 0.13, 0.25); g.box(paint(MAT.GLOW, 0x4c98d8), 0.03, 0.06, 0.25, 0.1, 0.09, 0.252, F.PZ) })
    g.pipe(black, [[bx + 0.06, y + h - 0.3, bz], [bx + 0.14, LOW + 0.1, bz + 0.05], [bx + 0.3, LOW + 0.012, bz - 0.1], [E - 0.62, LOW + 0.012, bz - 0.35]], 0.007, 6)
  }
  { // table along the palisade: the cloth in squares, printed
    const x0 = climb.x1 + 0.05, x1 = -8.06, z0 = 1.04, z1 = 1.76, y = LOW + 0.74, n = 20, m = 11, drop = 0.17, tones = [0xe4e0d8, 0xe4e0d8, 0xb8aea4, 0x8c98cc, 0x5c4840, 0xc4c8dc, 0xa49a94]
    const seen = (i: number, j: number) => (i + j) % 2 ? tones[Math.floor(p.r() * 2)] : tones[2 + Math.floor(p.r() * 5)], cloth = (i: number, j: number) => paint(MAT.FABRIC, seen(i, j)), X = (i: number) => mix(x0, x1, i / n), Z = (j: number) => mix(z0, z1, j / m)
    p.body(x0, x1, y - 0.05, y, z0, z1); for (const x of [x0 + 0.03, x1 - 0.075]) p.body(x, x + 0.045, LOW, y - 0.05, z0 + 0.03, z1 - 0.03)
    g.rnd = 90
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) g.quad(cloth(i, j), X(i), y, Z(j + 1), X(i + 1), y, Z(j + 1), X(i + 1), y, Z(j), X(i), y, Z(j))
    const k = 3, hang = (i: number) => 0.012 + 0.012 * Math.sin(i * 1.1), Y = (j: number) => y - (drop * j) / k
    for (let j = 0; j < k; j++) {
      for (let i = 0; i < n; i++) { const o = (q: number, t: number) => z0 - (hang(q) * t) / k; g.quad(cloth(i, j), X(i + 1), Y(j + 1), o(i + 1, j + 1), X(i), Y(j + 1), o(i, j + 1), X(i), Y(j), o(i, j), X(i + 1), Y(j), o(i + 1, j), 0.85) }
      for (let i = 0; i < m; i++) { g.quad(cloth(i, j), x0 - 0.008, Y(j + 1), Z(i), x0 - 0.008, Y(j + 1), Z(i + 1), x0, Y(j), Z(i + 1), x0, Y(j), Z(i), 0.85); g.quad(cloth(i, j), x1 + 0.008, Y(j + 1), Z(i + 1), x1 + 0.008, Y(j + 1), Z(i), x1, Y(j), Z(i), x1, Y(j), Z(i + 1), 0.85) }
    }
    for (const x of [x0 + 0.05, x1 - 0.05]) for (const z of [z0 + 0.05, z1 - 0.05]) g.box(wenge, x - 0.025, LOW, z - 0.025, x + 0.025, y - 0.02, z + 0.025, F.SIDES)
    g.box(wenge, x0 + 0.02, y - 0.05, z0 + 0.02, x1 - 0.02, y - 0.012, z1 - 0.02, F.NY)
    p.rnd(); g.at(-8.3, y + 0.002, 1.36, 0.06, () => g.box(pine, -0.21, 0, -0.27, 0.21, 0.022, 0.27))
    // under it: a yellow swivel stool with plaster bats, a crate, the banding wheel in its tub
    const yellow = glaze(0xd0c050), sx = -8.42, sz = 1.3; p.body(sx - 0.17, sx + 0.17, LOW, LOW + 0.42, sz - 0.17, sz + 0.17); g.tube(yellow, [sx, LOW + 0.36, sz], [sx, LOW + 0.42, sz], 0.2, 0.21, 18); g.tube(pine, [sx, LOW + 0.1, sz], [sx, LOW + 0.36, sz], 0.03, 0.03, 10); for (let i = 0; i < 5; i++) { const a = i * 1.257; p.beam(yellow, [sx, LOW + 0.11, sz], [sx + Math.cos(a) * 0.24, LOW + 0.03, sz + Math.sin(a) * 0.24], 0.045, 0.035) } plates(p, tub, sx, LOW + 0.42, sz, 0.18, 5)
    p.body(-8.9, -8.69, LOW, LOW + 0.24, 1.16, 1.5)
    g.box(shade(tub, 0.85), -8.9, LOW, 1.16, -8.69, LOW + 0.24, 1.5, F.SIDES); g.box(glaze(0xb8a078), -8.88, LOW + 0.1, 1.18, -8.71, LOW + 0.2, 1.48, F.PY); for (let i = 0; i < 6; i++) g.tube(p.vary(pine), [-8.86 + i * 0.025, LOW + 0.18, 1.25 + (i % 3) * 0.06], [-8.84 + i * 0.022, LOW + 0.3, 1.3 + (i % 2) * 0.09], 0.01, 0.007, 6)
    const wx = -9.1, wz = 1.34; p.body(wx - 0.13, wx + 0.13, LOW, LOW + 0.4, wz - 0.13, wz + 0.13, 'sheet', 1); g.lathe(tub, wx, wz, [[0.13, LOW + 0.2], [0.18, LOW + 0.22], [0.185, LOW + 0.4], [0.17, LOW + 0.4], [0.16, LOW + 0.26], [0, LOW + 0.26]], 22); g.tube(iron, [wx, LOW + 0.26, wz], [wx, LOW + 0.34, wz], 0.14, 0.14, 20); g.box(tub, wx - 0.16, LOW + 0.1, wz - 0.16, wx + 0.16, LOW + 0.2, wz + 0.16); for (const q of [-1, 1]) for (const s of [-1, 1]) g.tube(tub, [wx + q * 0.14, LOW, wz + s * 0.14], [wx + q * 0.13, LOW + 0.1, wz + s * 0.13], 0.02, 0.022, 8)
  }
  { // open shelf of pale wood in front of the mural
    const x0 = W + 0.02, x1 = W + 0.33, z0 = S + 0.12, z1 = z0 + 0.62, h = 1.12, w = paint(MAT.WOOD, 0xf0dce0), t = 0.036
    shelves(p, x0, x1, z0, z1, LOW, h, t, [0.14, 0.36, 0.58, 0.82, h - 0.03].map(q => LOW + q - 0.008), 0.037)
    for (const x of [x0, x1 - t]) for (const z of [z0, z1 - t]) g.box(p.vary(w, 0.92, 1.04), x, LOW, z, x + t, LOW + h, z + t)
    for (const q of [0.14, 0.36, 0.58, 0.82, h - 0.03]) { for (const z of [z0, z1 - 0.02]) g.box(p.vary(w, 0.92, 1.04), x0 + t, LOW + q - 0.045, z, x1 - t, LOW + q, z + 0.02); for (const x of [x0, x1 - 0.02]) g.box(p.vary(w, 0.92, 1.04), x, LOW + q - 0.045, z0 + t, x + 0.02, LOW + q, z1 - t); g.box(p.vary(w, 0.85, 0.95), x0 + 0.01, LOW + q - 0.02, z0 + 0.01, x1 - 0.01, LOW + q - 0.008, z1 - 0.01, F.PY | F.NY); if (q < 1) pots(p, x0 + 0.02, x1 - 0.02, LOW + q - 0.007, z0 + 0.03, z1 - 0.03, 0.17) }
    const y = LOW + h - 0.037; p.crock(x0 + 0.17, y, z0 + 0.14, 0.09, 0.17); p.rnd(); p.ball(paint(MAT.METAL, 0xb87040), x0 + 0.17, y + 0.09, z0 + 0.14, 0.09, 18); vase(p, glaze(0x2c4c50), x0 + 0.13, y, z0 + 0.34, 0.07, 0.17); vase(p, glaze(0x38484c), x0 + 0.21, y, z0 + 0.46, 0.05, 0.22); vase(p, iron, x0 + 0.1, y, z0 + 0.53, 0.04, 0.16)
    p.stems(x0 + 0.13, y + 0.15, z0 + 0.34, 0.24, 0.16, 8, 0x4c4440)
  }
}

/** Beside the door, on the level of the landing: racks with boxes, a bucket, brooms, last autumn's pumpkins. */
function storeroom(p: Plot) {
  const g = p.g, box = (x0: number, x1: number, y: number, h: number, z0: number, z1: number, c = carton) => { p.body(x0, x1, y, y + h, z0, z1, 'cloth', 1); g.box(p.vary(c, 0.85, 1.05), x0, y, z0, x1, y + h, z1, F.ALL, 0.9); if (c === carton) g.box(shade(carton, 1.12), x0 + 0.001, y + h, (z0 + z1) / 2 - 0.025, x1 - 0.001, y + h + 0.001, (z0 + z1) / 2 + 0.025, F.PY) }
  { const x0 = -9.6, x1 = -8.76, z0 = store.z0 + 0.03, z1 = z0 + 0.38, at = rack(p, x0, x1, z0, z1, NICHE, 1.72, 5)
    const bx = x0 + 0.52, bz = z0 + 0.2, B = at[0]; p.crock(bx, B, bz, 0.18, 0.25); g.lathe(paint(MAT.PLASTER, 0x34383c), bx, bz, [[0.13, B], [0.18, B + 0.24], [0.185, B + 0.25], [0.17, B + 0.25], [0.12, B + 0.05], [0, B + 0.05]], 20); g.tube(glaze(0xe03060), [bx, B + 0.245, bz], [bx, B + 0.262, bz], 0.188, 0.188, 20, false)
    g.box(glaze(0x2c78c8), x0 + 0.08, B, z0 + 0.14, x0 + 0.28, B + 0.05, z0 + 0.3); g.box(glaze(0x2c78c8), x0 + 0.16, B + 0.05, z0 + 0.2, x0 + 0.2, B + 0.14, z0 + 0.24)
    cup(p, glaze(0xf0b010), x0 + 0.24, at[1], z0 + 0.22, 0.12, 0.09); g.tube(glaze(0xf0b010), [x0 + 0.12, at[1] + 0.08, z0 + 0.26], [x0 + 0.02, at[1] + 0.08, z0 + 0.34], 0.012, 0.012, 7)
    box(x0 + 0.3, x0 + 0.62, at[2], 0.27, z0 + 0.06, z0 + 0.33); box(x0 + 0.1, x0 + 0.68, at[3], 0.24, z0 + 0.05, z0 + 0.35)
    for (const [i, x] of [x0 + 0.42, x0 + 0.68].entries()) { // lanterns
      const o = paint(MAT.PLASTER, 0xf07818), R = 0.13, y = at[4], n = 24, m = 9, P: Vec3[] = []; p.crock(x, y, z0 + 0.19, R, 0.22, 'cloth'); p.rnd()
      for (let j = 0; j <= m; j++) for (let k = 0; k <= n; k++) { const e = -1.5708 + (3.1416 * j) / m, a = (-k / n) * 6.2832, r = R * Math.cos(e) * (0.9 + 0.1 * Math.abs(Math.cos(a * 4))); P.push([x + Math.cos(a) * r, y + R * 0.92 + Math.sin(e) * R * 0.92, z0 + 0.19 + Math.sin(a) * r]) }
      g.sheet(n + 1, m + 1, P, () => o); g.tube(paint(MAT.BARK, 0xa0a070), [x, y + 0.22, z0 + 0.19], [x + 0.02, y + 0.31, z0 + 0.2], 0.018, 0.012, 7)
      for (const q of i ? [-0.05, 0.05] : [0]) g.tube(C.dark, [x + q, y + 0.15, z0 + 0.19 + R * 0.86], [x + q, y + 0.15, z0 + 0.19 + R * 0.98], 0.03, 0.024, 3); g.box(C.dark, x - 0.05, y + 0.075, z0 + 0.19 + R * 0.8, x + 0.05, y + 0.1, z0 + 0.19 + R * 0.96)
    } }
  { const x0 = W + 0.02, x1 = W + 0.4, z0 = store.z0 + 0.03, z1 = S - 0.06, at = rack(p, x0, x1, z0, z1, NICHE, 1.62, 5) // hidden by the panel
    for (let i = 0; i < 2; i++) { const z = z0 + 0.1 + i * 0.5; g.soft(tub, x0 + 0.04, at[0], z, x1 - 0.03, at[0] + 0.14, z + 0.42, 0.03); g.soft(tub, x0 + 0.05, at[0] + 0.145, z, x1 - 0.04, at[0] + 0.22, z + 0.42, 0.03) }
    for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) box(x0 + 0.05, x1 - 0.05, at[1] + j * 0.062, 0.058, z0 + 0.08 + i * 0.31, z0 + 0.37 + i * 0.31, glaze(p.r() < 0.5 ? 0xe0b070 : 0xf0e8d8))
    box(x0 + 0.03, x1 - 0.02, at[2], 0.3, z0 + 0.12, z0 + 0.72); for (let i = 0; i < 7; i++) p.rock(x0 + 0.2 + p.span(-0.08, 0.08), at[4] + 0.06, z0 + 0.5 + p.span(-0.22, 0.22), 0.1, tub, 0.8) }
  for (const [x, z] of [[-8.58, -2.86], [-8.51, -2.8]]) { p.rnd(); g.tube(paint(MAT.WOOD, 0x7c4834), [x, NICHE + 0.08, z], [x + 0.03, NICHE + 1.42, z - 0.12], 0.012, 0.012, 8) } g.box(paint(MAT.BARK, 0x8c7058), -8.72, NICHE, -2.88, -8.45, NICHE + 0.1, -2.74, F.ALL, 0.6)
}

// ---------------------------------------------------------------------------------------------------------------
// The studio

function studio(p: Plot) {
  const g = p.g
  { // painted board at the edge: colours that thicken towards the steps; behind it a low rack with jars
    const x1 = E - 0.03, x0 = -8.52, z = RAIL + 0.09, y1 = UP + 1.08, dye = [0x20b890, 0x28b8d0, 0x28c050, 0x8c70d8, 0xf09830, 0xf0f0e8, 0x90e070, 0xc8a850, 0x188858], cell = 0.052, n = Math.floor((x1 - x0) / cell), m = Math.floor((y1 - UP) / cell)
    p.body(x0, x1, UP + 0.01, y1, z, z + 0.03, 'wood', 0.8)
    p.rnd(); g.box(glaze(0x20241f), x0, UP + 0.01, z, x1, y1, z + 0.03)
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const t = 1 - i / n, v = j / m; if (p.r() > smooth(0.05, 0.75, t) * 1.05 - (1 - v) * smooth(0.75, 0.1, t) * 0.75) continue
      const w = cell * p.span(0.36, 0.47), h = cell * p.span(0.36, 0.47), x = x0 + (i + 0.5) * cell, y = UP + 0.02 + (j + 0.5 + (i % 2 ? 0.25 : -0.1)) * cell, b = w * 0.35, q = z - 0.002; if (y + h > y1) continue
      p.rnd(); g.poly(p.vary(glaze(p.pick(dye)), 0.85, 1.1), ([[w, -h + b], [w - b, -h], [-w + b, -h], [-w, -h + b], [-w, h - b], [-w + b, h], [w - b, h], [w, h - b]] as P2[]).map(([a, c]): Vec3 => [x + a, y + c, q]))
    }
    const at = rack(p, x0 + 0.06, x1 - 0.05, z + 0.06, z + 0.38, UP, 1.06, 4); for (const q of [0, 1, 2]) for (let x = x0 + 0.12; x < x1 - 0.3; x += 0.32) g.box(p.vary(q === 1 ? carton : paint(MAT.PLASTER, 0x3c3c40), 0.8, 1.05), x, at[q], z + 0.1, x + 0.27, at[q] + 0.19, z + 0.34)
    for (let i = 0; i < 11; i++) { const x = x0 + 0.14 + i * 0.095, h = p.span(0.06, 0.13), r = p.span(0.03, 0.042), q = z + p.span(0.14, 0.3); p.crock(x, at[3], q, r, h); p.rnd(); g.tube(p.vary(tub, 0.85, 1), [x, at[3], q], [x, at[3] + h, q], r, r, 12); g.tube(glaze(p.pick([0xc82838, 0x6c4888, 0xf0f0ec, 0xf0f0ec, 0x3c3c40])), [x, at[3] + h, q], [x, at[3] + h + 0.018, q], r + 0.003, r + 0.003, 12) }
  }
  { // slab roller on a steel table
    const x0 = -9.12, x1 = -8.42, z0 = RAIL + 0.28 + 0.24, z1 = z0 + 0.62, y = UP + 0.72, cream = paint(MAT.PLASTER, 0xf0e4b8)
    p.body(x0, x1, UP, y, z0, z1, 'wood', 0.3)
    p.rnd(); g.box(paint(MAT.WOOD, 0x6c6460), x0, y - 0.03, z0, x1, y, z1); for (const x of [x0 + 0.05, x1 - 0.09]) { for (const z of [z0 + 0.04, z1 - 0.08]) g.box(iron, x, UP + 0.06, z, x + 0.04, y - 0.03, z + 0.04); g.box(iron, x, UP + 0.02, z0 + 0.02, x + 0.04, UP + 0.06, z1 - 0.02) } g.box(paint(MAT.WOOD, 0xa86c50), x0 + 0.09, y - 0.36, z0 + 0.05, x1 - 0.09, y - 0.2, z0 + 0.07); g.box(paint(MAT.METAL, 0x7c8890), x0 + 0.053, UP + 0.1, z0 + 0.043, x1 - 0.053, UP + 0.12, z1 - 0.043)
    for (let i = 0; i < 9; i++) g.box(paint(MAT.FABRIC, i % 2 ? 0xe8e4dc : [0xb83838, 0x5c6470][(i >> 1) % 2]), x0 + 0.12 + i * 0.026, UP + 0.12, z0 + 0.08, x0 + 0.146 + i * 0.026, UP + 0.145, z0 + 0.38)
    g.soft(cream, x0 + 0.02, y, z0 + 0.1, x1 - 0.02, y + 0.05, z0 + 0.54, 0.012); g.soft(cream, x0 + 0.3, y + 0.03, z0 + 0.06, x0 + 0.42, y + 0.2, z0 + 0.58, 0.02); g.tube(cream, [x0 + 0.5, y + 0.1, z0 + 0.1], [x0 + 0.5, y + 0.1, z0 + 0.54], 0.055, 0.055, 16)
    const P: Vec3[] = [], q = paint(MAT.FABRIC, 0xe8cc9c); for (let j = 0; j <= 5; j++) for (let i = 0; i <= 8; i++) P.push([x0 - 0.13 + i * 0.055, y + 0.058 + 0.008 * Math.sin(i * 1.3 + j) - 0.03 * (1 - smooth(0, 3, i)), z0 + 0.52 - j * 0.082]); g.sheet(9, 6, P, () => q)
  }
  { // work table with what is being made, stools around it
    const x0 = -8.94, x1 = -7.62, z0 = 3.65, z1 = 5.2, y = UP + 0.75, light = paint(MAT.WOOD, 0xc0a080)
    for (const s of [0, 1]) { p.body(x0, x1, y - 0.05, y, mix(z0, z1, s / 2), mix(z0, z1, (s + 1) / 2)); const z = s ? z1 - 0.085 : z0 + 0.04; p.body(x0 + 0.03, x1 - 0.03, UP, y - 0.05, z, z + 0.045) }
    p.rnd(); g.box(light, x0, y - 0.03, z0, x1, y, z1); for (const z of [z0 + 0.04, z1 - 0.08]) { for (const x of [x0 + 0.03, x1 - 0.07]) g.box(black, x, UP, z, x + 0.04, y - 0.03, z + 0.04); g.box(black, x0 + 0.03, UP + 0.01, z, x1 - 0.03, UP + 0.05, z + 0.04); g.box(black, x0 + 0.03, y - 0.07, z, x1 - 0.03, y - 0.03, z + 0.04) }
    for (let i = 0; i < 9; i++) { p.rnd(); g.at(p.span(x0 + 0.2, x1 - 0.2), y + 0.002 + i * 0.0015, p.span(z0 + 0.2, z1 - 0.7), p.span(-0.5, 0.5), () => g.box(p.vary(paint(MAT.PLASTER, 0xf4f0e8), 0.85, 1), -0.15, 0, -0.105, 0.15, 0.001, 0.105, F.PY | F.SIDES)) }
    p.body(-8.32, -8.01, y, y + 0.17, 4.36, 4.6, 'cloth', 1)
    for (let i = 0; i < 14; i++) g.box(paint(MAT.PLASTER, i % 2 ? 0xd8b88c : 0x8c6448), -8.32 + i * 0.022, y, 4.36, -8.298 + i * 0.022, y + 0.17, 4.6, F.NOBOTTOM)
    for (const [x, z] of [[-8.75, 4.82], [-8.35, 4.88]]) { p.body(x, x + 0.34, y, y + 0.029, z, z + 0.24); g.box(black, x, y, z, x + 0.34, y + 0.07, z + 0.24, F.SIDES); g.box(shade(black, 1.6), x + 0.01, y + 0.01, z + 0.01, x + 0.33, y + 0.03, z + 0.23, F.PY) } pots(p, -8.72, -8.02, y + 0.03, 4.82, 5.06, 0.1)
    for (const [x, z] of [[-7.86, 4.5], [-7.95, 4.32]]) { cup(p, glaze(0xe0c040), x, y, z, 0.045, 0.1); for (let i = 0; i < 9; i++) { const a = i * 0.7; g.tube(p.vary(pine, 0.6, 1.1), [x + Math.cos(a) * 0.015, y + 0.03, z + Math.sin(a) * 0.015], [x + Math.cos(a) * 0.035, y + p.span(0.17, 0.24), z + Math.sin(a) * 0.035], 0.004, 0.004, 5) } }
    for (const [x, z] of [[-9.0, 4.15], [-8.3, 3.44], [-8.5, 5.4]]) { const s = UP + 0.5, d = paint(MAT.RUBBER, 0x6c6c70); p.body(x - 0.15, x + 0.15, UP, s + 0.07, z - 0.15, z + 0.15, 'sheet', 0.8); p.rnd(); g.tube(d, [x, s, z], [x, s + 0.07, z], 0.17, 0.18, 18); g.tube(iron, [x, UP + 0.1, z], [x, s, z], 0.025, 0.025, 10); for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.3, c = x + Math.cos(a) * 0.23, e = z + Math.sin(a) * 0.23; g.tube(iron, [x, UP + 0.12, z], [c, UP + 0.07, e], 0.016, 0.012, 7); g.tube(black, [c - 0.012, UP + 0.026, e], [c + 0.012, UP + 0.026, e], 0.026, 0.026, 9) } }
  }
  { // second table and the folding chair before the end wall
    const x0 = -8.95, x1 = -8.25, z0 = N - 0.58, z1 = N - 0.04, y = UP + 0.74; p.body(x0, x1, UP, y, z0, z1, 'wood', 0.2); p.rnd(); g.box(paint(MAT.WOOD, 0x8c6c58), x0, y - 0.025, z0, x1, y, z1); for (const x of [x0 + 0.02, x1 - 0.05]) { for (const z of [z0 + 0.03, z1 - 0.06]) g.box(black, x, UP, z, x + 0.03, y - 0.025, z + 0.03); g.box(black, x, UP, z0 + 0.03, x + 0.03, UP + 0.03, z1 - 0.03); p.beam(black, [x + 0.015, UP + 0.03, z0 + 0.05], [x + 0.015, y - 0.03, z1 - 0.05], 0.012, 0.012) } pots(p, x0 + 0.06, x1 - 0.06, y, z0 + 0.08, z1 - 0.1, 0.12)
    const cx = -9.38, w = paint(MAT.WOOD, 0xc89058), a = N - 0.06; p.body(cx - 0.18, cx + 0.18, UP, UP + 0.84, a - 0.33, a - 0.02, 'wood', 0.15); for (const s of [-1, 1]) { p.beam(w, [cx + s * 0.17, UP, a - 0.2], [cx + s * 0.17, UP + 0.84, a - 0.02], 0.022, 0.035); p.beam(w, [cx + s * 0.145, UP, a - 0.02], [cx + s * 0.145, UP + 0.46, a - 0.24], 0.022, 0.03) } for (let i = 0; i < 3; i++) g.box(p.vary(w), cx - 0.17, UP + 0.58 + i * 0.09, a - 0.075 + i * 0.019, cx + 0.17, UP + 0.64 + i * 0.09, a - 0.063 + i * 0.019); for (let i = 0; i < 6; i++) g.box(p.vary(w), cx - 0.145, UP + 0.44, a - 0.35 + i * 0.045, cx + 0.145, UP + 0.455, a - 0.315 + i * 0.045)
  }
  { // racks: glazes in the corner by the window, greenware along the other wall
    const x0 = -8.13, x1 = E - 0.02, z0 = N - 0.4, z1 = N - 0.03, at = rack(p, x0, x1, z0, z1, UP, 1.34, 5)
    for (const i of [1, 2]) for (const x of [x0 + 0.05, x0 + 0.43]) for (let j = 0; j < 4; j++) g.box(p.vary(j % 2 ? pine : tub, 0.85, 1.02), x + p.span(0, 0.02), at[i] + j * 0.03, z0 + 0.03, x + 0.34, at[i] + j * 0.03 + 0.024, z1 - 0.03)
    pots(p, x0 + 0.04, x1 - 0.04, at[0], z0 + 0.04, z1 - 0.04, 0.2); pots(p, x0 + 0.04, x1 - 0.04, at[3], z0 + 0.04, z1 - 0.04, 0.16); pots(p, x0 + 0.3, x1 - 0.2, at[4], z0 + 0.06, z1 - 0.06, 0.14)
    vase(p, tub, x1 - 0.1, at[4], z0 + 0.2, 0.05, 0.2); p.stems(x1 - 0.1, at[4] + 0.17, z0 + 0.2, 0.26, 0.2, 16, 0x7c5c4c); cup(p, glaze(0x3c3c40), x0 + 0.14, at[4], z0 + 0.2, 0.05, 0.12); p.stems(x0 + 0.14, at[4] + 0.08, z0 + 0.2, 0.2, 0.18, 9, 0xb89868)
    for (const [a, b] of [[3.62, 4.66], [4.7, 5.74]]) { const s = rack(p, W + 0.02, W + 0.4, a, b, UP, 1.5, 5); for (const i of [1, 2]) for (let k = 0; k < 2; k++) { const z = a + 0.06 + k * 0.48; if (i === 1 && k) pots(p, W + 0.05, W + 0.38, s[i], z, z + 0.42, 0.2); else { p.body(W + 0.05, W + 0.39, s[i], s[i] + 0.17, z, z + 0.42, 'cloth', 1); g.box(black, W + 0.05, s[i], z, W + 0.39, s[i] + 0.17, z + 0.42, F.SIDES | F.PY) } } g.box(paint(MAT.FABRIC, 0xe8e0d0), W + 0.06, s[0], a + 0.08, W + 0.37, s[0] + 0.15, a + 0.6); pots(p, W + 0.05, W + 0.38, s[3], a + 0.05, b - 0.05, 0.2); pots(p, W + 0.05, W + 0.38, s[4], a + 0.05, b - 0.05, 0.12) }
  }
  { // aprons on their hooks, shoes below
    const hook = UP + 1.6
    p.body(W + 0.01, W + 0.13, hook - 1.15, hook, 2.92, 3.59, 'cloth', 0.6)
    for (const [i, [z, len, c, c2]] of ([[3.06, 0.85, 0xd8c890, 0xd8c890], [3.22, 0.98, 0xa8a49c, 0xe0dcd4], [3.37, 1.05, 0x9c9890, 0xe8e4dc], [3.5, 1.32, 0x2c3850, 0x2c3850]] as number[][]).entries()) {
      const n = 11, m = 7, P: Vec3[] = [], a = paint(MAT.FABRIC, c), b = paint(MAT.FABRIC, c2); p.rnd()
      for (let j = 0; j <= m; j++) for (let k = 0; k <= n; k++) { const t = j / m, w = 0.05 + 0.13 * smooth(0, 0.5, t), u = k / n - 0.5; P.push([W + 0.05 + 0.035 * i * 0.6 + 0.022 * Math.sin(k * 2.1 + i) * (0.4 + t) + 0.03 * (1 - 4 * u * u), hook - len * t, z - u * 2 * w]) }
      g.sheet(n + 1, m + 1, P, k => (k % 2 ? a : b)); g.tube(black, [W, hook + 0.01, z], [W + 0.07, hook + 0.025, z], 0.008, 0.008, 6)
    }
    for (const z of [3.32, 3.46]) { g.soft(paint(MAT.RUBBER, 0x3c3c40), W + 0.06, UP, z - 0.045, W + 0.32, UP + 0.07, z + 0.045, 0.02); g.box(tub, W + 0.057, UP, z - 0.047, W + 0.325, UP + 0.02, z + 0.047) }
  }
  { // mirror in a wreath of shards on the end wall, a flower of clay between the windows
    const wreath = (r0: number, r1: number, n: number, rows: number, tones: number[]) => { for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = ((i + (j % 2) / 2) / n) * 6.2832, b = a + (6.2832 / n) * 0.86, q = mix(r0, r1, j / rows), s = mix(r0, r1, (j + 0.86) / rows) + p.span(-0.012, 0.014), z = 0.014 + 0.003 * (j % 2) + 0.001 * p.r(), at = (t: number, r: number): Vec3 => [Math.cos(t) * r, Math.sin(t) * r, z]; p.rnd(); g.poly(p.vary(glaze(p.pick(tones)), 0.85, 1.1), [at(a, q), at(a, s), at(b, s), at(b, q)]) } }
    g.at(-8.85, UP + 1.33, N - 0.004, Math.PI, () => { g.tube(glaze(0xc8b8a0), [0, 0, 0], [0, 0, 0.012], 0.27, 0.27, 28); wreath(0.165, 0.27, 30, 3, [0xd84830, 0xf0a828, 0x3c98a0, 0xf0e8d8, 0x7ca848, 0xb85c90, 0xe8c858, 0x4c68a8]); g.tube(paint(MAT.METAL, 0xf4f8fa), [0, 0, 0.012], [0, 0, 0.018], 0.16, 0.16, 32) })
    g.at(E - 0.004, 3.8, 4.75, -Math.PI / 2, () => { g.tube(glaze(0x7c4828), [0, 0, 0], [0, 0, 0.03], 0.075, 0.06, 18); wreath(0.075, 0.17, 13, 2, [0xe8a828, 0xd87830, 0xb84c30, 0xe8c858]) })
    p.beam(black, [E - 0.02, UP + 0.86, 4.75], [E - 0.2, UP + 1.02, 4.71], 0.02, 0.02); g.box(black, E - 0.3, UP + 1.0, 4.63, E - 0.1, UP + 1.05, 4.81)
  }
}

/** Conduits and strip lights under the ceiling, bowls on chains above the table. */
function overhead(p: Plot) {
  const g = p.g, grey = paint(MAT.METAL, 0xa8acae), x = E - 0.09, y = top(x) - 0.1
  for (const o of [0, 0.07]) { g.tube(grey, [x - o, y + 0.02 - o * 0.2, S + 0.05], [x - o, y + 0.02 - o * 0.2, N - 0.05], 0.018, 0.018, 8); for (let z = S + 0.5; z < N; z += 1.1) g.box(grey, x - o - 0.024, y - o * 0.2, z, x - o + 0.024, y + 0.1, z + 0.02) }
  for (const z of [-0.6, 1.5, 4.4]) { g.box(plain, x - 0.2, y - 0.02, z, x - 0.13, y + 0.02, z + 1.25); g.tube(paint(MAT.GLOW, 0xfff2dc), [x - 0.165, y - 0.045, z + 0.03], [x - 0.165, y - 0.045, z + 1.22], 0.017, 0.017, 10) }
  { const a = x - 0.55, q = top(a); g.box(black, a - 0.03, q - 0.03, 1.2, a + 0.03, q, 1.42); g.tube(black, [a, q - 0.04, 1.31], [a - 0.05, q - 0.13, 1.36], 0.035, 0.045, 12) }
  for (const [i, bx] of [-8.35, -8.72, -9.08].entries()) {
    const z = 1.54 + i * 0.05, by = LOW + 2.12 - i * 0.05, r = 0.12 - i * 0.015, c = glaze([0x94a088, 0x9ca090, 0xf0ead8][i]), hook: Vec3 = [bx, top(bx), z]
    p.rnd(); if (i < 2) g.lathe(c, bx, z, [[0, by], [r * 0.6, by + 0.01], [r, by + 0.07], [r * 0.92, by + 0.09], [r * 0.6, by + 0.05], [0, by + 0.045]], 14, 1, true); else p.ball(c, bx, by + 0.07, z, r)
    for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.4, e: Vec3 = [bx + Math.cos(a) * r * 0.9, by + 0.085, z + Math.sin(a) * r * 0.9], L = 26; for (let j = 0; j < L; j++) { const s = j / L, t = (j + 0.8) / L; g.tube(C.dark, [mix(e[0], hook[0], s), mix(e[1], hook[1], s), mix(e[2], hook[2], s)], [mix(e[0], hook[0], t), mix(e[1], hook[1], t), mix(e[2], hook[2], t)], 0.004, 0.004, 4, false) } }
    if (i < 2) { p.rnd(); g.tube(glaze(0x6c8458), [bx, by + 0.05, z], [bx + 0.01, by + 0.13, z], 0.04, 0.012, 7) }
  }
}
