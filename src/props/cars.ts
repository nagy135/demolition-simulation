import type { Vec3 } from '../contracts'
import { cross, norm, sub } from '../math'
import { F, FLAG, Geo, MAT, paint, pick, shade, span, type Paint, type Rand } from './geo'

export const RUBBER = paint(MAT.RUBBER, 0xffffff)
export const DARK = paint(MAT.METAL, 0x26272a)
export const GLASS = paint(MAT.GLASS, 0x59646a)
export const CHROME = paint(MAT.METAL, 0xc4c6c8)
const TYRE = paint(MAT.RUBBER, 0xf4f2f0)
/** Glass seen from afar or in front of something solid. */
export const PANE = paint(MAT.METAL, 0x2e363b)
const RIM = paint(MAT.METAL, 0x8d9193)
const LAMP = paint(MAT.METAL, 0xe2e6e8)
const BLACK = paint(MAT.RUBBER, 0xffffff)
const RED = paint(MAT.METAL, 0xa01a18)
const AMBER = paint(MAT.METAL, 0xd98a2a)
const PLATE = paint(MAT.METAL, 0xf0f0ea)

export const CAR_COLOURS = [0xe9e9e6, 0xdcdddc, 0x1c1d20, 0x26282c, 0x8d9296, 0xa7abae, 0x5b6066, 0x24344f, 0x31507a, 0x7a2a2a, 0x3d4a3e, 0x6b6052, 0xc7c1b4, 0x55707f, 0xe4e4e1, 0x303236, 0x9a9fa2]

interface Shape { L: number; W: number; s: [x: number, top: number, belt: number, roofHalf: number, what?: string][]; wheels: [number, number]; r: number; clear: number }
// stations from the nose (x = 0) backwards; `what` names the strip that follows: w windscreen, g side glass, p pillar, r rear window, b body
export const SHAPES: Record<string, Shape> = {
  hatch: { L: 4.18, W: 1.78, r: 0.315, clear: 0.2, wheels: [0.82, 3.4], s: [
    [0, 0.6, 0.56, 0.45], [0.07, 0.7, 0.66, 0.55], [0.3, 0.79, 0.74, 0.62], [0.95, 0.91, 0.86, 0.68, 'w'], [1.7, 1.37, 0.89, 0.56, 'g'], [2.25, 1.46, 0.91, 0.58, 'p'], [2.35, 1.465, 0.915, 0.58, 'g'],
    [3.1, 1.445, 0.95, 0.56, 'p'], [3.22, 1.435, 0.955, 0.56, 'G'], [3.5, 1.4, 0.97, 0.54, 'r'], [4.0, 1.0, 0.95, 0.56], [4.12, 0.88, 0.84, 0.6], [4.18, 0.7, 0.66, 0.55]] },
  sedan: { L: 4.72, W: 1.83, r: 0.33, clear: 0.2, wheels: [0.88, 3.72], s: [
    [0, 0.6, 0.56, 0.45], [0.08, 0.7, 0.66, 0.55], [0.35, 0.79, 0.74, 0.62], [1.25, 0.93, 0.88, 0.7, 'w'], [2.0, 1.36, 0.91, 0.55, 'g'], [2.5, 1.44, 0.93, 0.57, 'p'], [2.6, 1.445, 0.93, 0.57, 'g'],
    [3.25, 1.41, 0.95, 0.55, 'p'], [3.4, 1.385, 0.955, 0.54, 'R'], [4.08, 1.05, 0.98, 0.62], [4.58, 1.0, 0.95, 0.66], [4.67, 0.9, 0.86, 0.62], [4.72, 0.68, 0.64, 0.55]] },
  estate: { L: 4.76, W: 1.83, r: 0.33, clear: 0.2, wheels: [0.88, 3.72], s: [
    [0, 0.6, 0.56, 0.45], [0.08, 0.7, 0.66, 0.55], [0.35, 0.79, 0.74, 0.62], [1.25, 0.93, 0.88, 0.7, 'w'], [2.0, 1.38, 0.91, 0.56, 'g'], [2.5, 1.46, 0.93, 0.58, 'p'], [2.6, 1.465, 0.93, 0.58, 'g'],
    [3.35, 1.46, 0.95, 0.57, 'p'], [3.45, 1.455, 0.955, 0.57, 'g'], [4.1, 1.42, 0.97, 0.55, 'r'], [4.6, 1.0, 0.96, 0.6], [4.71, 0.9, 0.85, 0.62], [4.76, 0.68, 0.64, 0.55]] },
  suv: { L: 4.55, W: 1.87, r: 0.36, clear: 0.27, wheels: [0.86, 3.6], s: [
    [0, 0.76, 0.7, 0.5], [0.07, 0.88, 0.83, 0.6], [0.3, 0.97, 0.92, 0.68], [1.1, 1.07, 1.02, 0.72, 'w'], [1.75, 1.56, 1.05, 0.6, 'g'], [2.3, 1.66, 1.07, 0.62, 'p'], [2.4, 1.665, 1.07, 0.62, 'g'],
    [3.15, 1.655, 1.09, 0.61, 'p'], [3.27, 1.65, 1.09, 0.61, 'G'], [3.85, 1.6, 1.12, 0.58, 'r'], [4.32, 1.15, 1.09, 0.62], [4.49, 1.0, 0.95, 0.64], [4.55, 0.8, 0.74, 0.55]] },
  van: { L: 5.3, W: 1.96, r: 0.34, clear: 0.24, wheels: [0.92, 3.95], s: [
    [0, 0.72, 0.66, 0.6], [0.06, 0.9, 0.85, 0.68], [0.28, 1.04, 0.99, 0.74], [0.7, 1.16, 1.1, 0.8, 'w'], [1.4, 1.84, 1.12, 0.74, 'g'], [1.95, 1.98, 1.12, 0.78, 'p'], [2.1, 1.99, 1.12, 0.78],
    [3.2, 2.0, 1.12, 0.78], [5.1, 1.98, 1.12, 0.77], [5.24, 1.9, 1.1, 0.74], [5.3, 1.75, 1.0, 0.7]] },
}

/** Window in front of something solid: a dark pane with glass just before it. Corners counter-clockwise from outside. */
export function glazed(g: Geo, ps: Vec3[]) {
  const [a, b, c] = ps, n = norm(cross(sub(b, a), sub(c, a)))
  g.poly(BLACK, ps, 0.7)
  g.poly(GLASS, ps.map((p): Vec3 => [p[0] + n[0] * 0.007, p[1] + n[1] * 0.007, p[2] + n[2] * 0.007]))
}

export function wheel(g: Geo, x: number, y: number, z: number, side: number, r: number, w: number, fine: boolean, kind = 0) {
  const n = fine ? 16 : 9
  const a: Vec3 = [x, y, z], b: Vec3 = [x, y, z - side * w]
  const rim = r * 0.66, out = z + side * 0.006
  g.tube(TYRE, b, a, r, r, n, fine, 0.7)
  if (!fine) {
    const disc = (p: Paint, q: number, d: number) => g.poly(p, Array.from({ length: n }, (_, i): Vec3 => [x + Math.cos((i / n) * 6.2832) * q * side, y + Math.sin((i / n) * 6.2832) * q, z + side * d]))
    disc(TYRE, r, 0); disc(CHROME, rim * 0.8, 0.012)
    return
  }
  g.tube(RIM, [x, y, z - side * 0.03], [x, y, out], rim, rim, n)
  g.tube(CHROME, [x, y, z], [x, y, out + side * 0.01], rim * 0.2, rim * 0.16, 7)
  // openings between the spokes
  const holes = kind & 1 ? 10 : 5, wide = kind & 1 ? 0.2 : 0.36
  for (let i = 0; i < holes; i++) {
    const t = ((i + 0.5) / holes) * 6.2832 + x, P = (q: number, d: number): Vec3 => [x + Math.cos(t + q * side) * rim * d, y + Math.sin(t + q * side) * rim * d, out + side * 0.005]
    g.poly(BLACK, [P(-wide * 0.55, 0.36), P(-wide, 0.86), P(0, 0.93), P(wide, 0.86), P(wide * 0.55, 0.36)])
  }
}

/** A few dozen triangles that still have the outline of a car. */
function block(g: Geo, r: Rand, c: Shape, colour: number) {
  const p = paint(MAT.METAL, colour), W = c.W / 2, F0 = c.L / 2, st = c.s, cow = st.findIndex(q => q[4] === 'w'), rear = st.findIndex(q => q[4] === 'r' || q[4] === 'R')
  g.rnd = Math.floor(r() * 256)
  const pick4 = rear > 0 ? [st[cow], st[cow + 1], st[rear], st[rear + 1]] : [st[cow], st[cow + 1], st.at(-2)!, st.at(-1)!], y = st[cow][2]
  g.box(p, -F0, 0.32, -W, F0, y * 0.9, W, F.NOBOTTOM, 0.7); g.box(BLACK, -F0 + 0.2, 0.05, -W + 0.1, F0 - 0.2, 0.32, W - 0.1, F.SIDES)
  const o = pick4.map(([x, t], i): [number, number, number] => [F0 - x, i === 1 || i === 2 ? t : y * 0.9, i === 1 || i === 2 ? 0.6 : W - 0.08])
  for (let i = 0; i < 3; i++) { const a = o[i], b = o[i + 1]; g.quad(i === 1 ? p : PANE, a[0], a[1], a[2], a[0], a[1], -a[2], b[0], b[1], -b[2], b[0], b[1], b[2]) }
  for (const s of [1, -1]) { const q = o.map((v): Vec3 => [v[0], v[1], s * v[2]]); g.poly(rear > 0 ? PANE : p, s > 0 ? q : q.reverse()) }
  for (const w of c.wheels) for (const s of [1, -1]) g.poly(BLACK, Array.from({ length: 6 }, (_, i): Vec3 => [F0 - w + Math.cos(i * 1.0472) * c.r * s, c.r + Math.sin(i * 1.0472) * c.r, s * (W + 0.01)]))
}

/** Nose towards +x, standing on y = 0, centred. */
export function car(g: Geo, r: Rand, kind: string, colour: number, detail: number, wheels = true) {
  if (detail > 2) return block(g, r, SHAPES[kind], colour)
  const fine = detail === 0, plain = detail > 1
  const c = SHAPES[kind], half = c.W / 2, body = paint(MAT.METAL, colour), under = paint(MAT.RUBBER, 0xc0c0c0), glass = detail ? PANE : GLASS
  g.rnd = Math.floor(r() * 256)
  const seal = paint(MAT.METAL, 0x1b1c1e)
  // add stations around the wheel arches
  const xs = new Set<number>(c.s.map(s => s[0]))
  const R = c.r + 0.055
  if (!plain) for (const w of c.wheels) for (const k of fine ? [-1, -0.82, -0.45, 0, 0.45, 0.82, 1] : [-1, -0.6, 0.6, 1]) xs.add(+(w + k * R).toFixed(3))
  const st = [...xs].sort((a, b) => b - a) // from tail to nose
  const at = (x: number) => {
    let i = 0
    while (i + 2 < c.s.length && c.s[i + 1][0] <= x) i++
    const a = c.s[i], b = c.s[i + 1], t = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])))
    return { top: a[1] + (b[1] - a[1]) * t, belt: a[2] + (b[2] - a[2]) * t, roof: a[3] + (b[3] - a[3]) * t, i }
  }
  const n = st.length, m = plain ? 9 : 13, P: Vec3[] = new Array(n * m)
  const what: string[] = []
  st.forEach((x, i) => {
    const q = at(x)
    what[i] = c.s[Math.max(0, at(i + 1 < n ? (x + st[i + 1]) / 2 : x).i)][4] ?? 'b'
    const e = Math.min(x, c.L - x)
    const plan = 1 - 0.2 * Math.pow(Math.max(0, 1 - e / 0.5), 2.2) - 0.025 * Math.max(0, 1 - e / 1.6)
    const w = half * plan
    let b = c.clear + 0.1 * Math.max(0, 1 - e / 0.25)
    if (!plain) for (const k of c.wheels) if (Math.abs(x - k) < R + 1e-3) b = Math.max(b, c.r + Math.sqrt(Math.max(0, R * R - (x - k) ** 2)))
    const cabin = q.top - q.belt > 0.12
    const rows: [number, number][] = [
      [b, w * 0.965], [Math.max(b + 0.01, q.belt * 0.58), w], [Math.max(b + 0.02, q.belt - 0.06), w * 0.985], [q.belt, w * 0.945],
      cabin ? [q.top - 0.075, q.roof * plan + 0.05] : [q.top - 0.012, w * 0.86],
      cabin ? [q.top - 0.012, q.roof * plan - 0.05] : [q.top + 0.004, w * 0.72],
      [q.top + (cabin ? 0.025 : 0.022), 0],
    ]
    if (plain) rows.splice(1, 2, [q.belt * 0.6, w]), rows.splice(3, 1)
    rows.forEach(([y, z], j) => {
      const X = c.L / 2 - x
      P[j * n + i] = [X, y, z]
      P[(m - 1 - j) * n + i] = [X, y, -z]
    })
  })
  g.sheet(n, m, P, (i, j) => {
    let k = Math.min(j, m - 2 - j) // strip between station i and i + 1 (towards the nose)
    const s = what[i]
    if (plain) k = [1, 2, 3, 5][k]
    if (s === 'w' || s === 'r' || s === 'R') {
      if (k === 5) return glass
      if (k === 3 && s === 'w') return glass
    }
    if ((s === 'g' || s === 'G') && k === 3) return glass
    if (s === 'p' && k === 3) return seal
    return body
  }, (_, j) => { const k = Math.min(j, m - 1 - j); return k === 0 ? 0.45 : k === 1 ? 0.85 : 1 })
  const ring = (i: number) => Array.from({ length: m }, (_, j) => P[j * n + i])
  g.poly(body, ring(n - 1).reverse(), 0.8)
  g.poly(body, ring(0), 0.8)
  if (plain) {
    for (const w of c.wheels) for (const s of [1, -1]) { const z = s * (half + 0.004); g.poly(DARK, Array.from({ length: 8 }, (_, i): Vec3 => [c.L / 2 - w + Math.cos((i / 8) * 6.283) * c.r * s, c.r + Math.sin((i / 8) * 6.283) * c.r, z])) }
    g.box(RED, -c.L / 2 - 0.006, c.s[0][1], -half * 0.8, -c.L / 2 + 0.1, c.s[0][1] + 0.12, half * 0.8, F.NX)
    return
  }
  const tall = c.s[4][1] > 1.8
  // floor and dark wheel houses
  g.box(under, -c.L / 2 + 0.12, c.clear - 0.02, -half + 0.27, c.L / 2 - 0.12, c.r * 2 + 0.1, half - 0.27, F.ALL, 0.3)
  if (fine) { // seats and dashboard behind the glass
    const cow = c.s.find(q => q[4] === 'w')!, x1 = c.L / 2 - cow[0], seat = paint(MAT.FABRIC, 0x34363a)
    g.box(under, -c.L / 2 + 0.3, 0.6, -half + 0.12, x1 - 0.2, cow[2] - 0.08, half - 0.12, F.PY, 0.4)
    for (const x of tall ? [x1 - 1.5] : [x1 - 1.55, x1 - 2.45]) for (const z of [-0.38, 0.38]) g.box(seat, x, 0.6, z - 0.25, x + 0.16, cow[2] + 0.34, z + 0.25, F.NOBOTTOM, 0.4)
    if (tall) g.box(under, x1 - 1.75, 0.5, -half + 0.1, x1 - 1.7, 1.85, half - 0.1, F.ALL, 0.4)
  }
  if (wheels) for (const w of c.wheels) for (const s of [1, -1]) wheel(g, c.L / 2 - w, c.r, s * (half - 0.03), s, c.r, 0.21, fine, g.rnd)
  const front = c.L / 2, back = -front, hy = at(0.1).belt - 0.05, ty = at(c.L - 0.12).belt - 0.05
  // lamps, grille, plates
  for (const s of [1, -1]) {
    g.at(front - 0.04, hy, s * half * 0.69, -s * 0.36, () => {
      g.box(LAMP, -0.12, -0.075, -0.17, 0.06, 0.06, 0.17)
      if (fine) for (const q of [-0.08, 0.075]) g.tube(PANE, [0.05, -0.008, q], [0.064, -0.008, q], 0.045, 0.045, 10)
    })
    g.at(back + 0.09, ty - (tall ? 0.1 : 0), s * half * 0.8, s * 0.35, () => g.box(RED, -0.04, tall ? -0.2 : -0.1, -0.12, 0.1, tall ? 0.2 : 0.07, 0.1))
    // mirrors
    const cow = c.s.find(q => q[4] === 'w')!
    g.at(front - cow[0] - 0.42, cow[2] + 0.09, s * (half - 0.02), 0, () => {
      g.box(body, -0.05, -0.03, s > 0 ? 0 : -0.19, 0.08, 0.1, s > 0 ? 0.19 : 0)
      if (fine) g.quad(PANE, -0.052, -0.02, s > 0 ? 0.03 : -0.18, -0.052, -0.02, s > 0 ? 0.18 : -0.03, -0.052, 0.09, s > 0 ? 0.18 : -0.03, -0.052, 0.09, s > 0 ? 0.03 : -0.18)
    })
    if (fine) {
      // sill, door gaps, handles
      const sx0 = front - c.wheels[1] + R + 0.02, sx1 = front - c.wheels[0] - R - 0.02, z = half * 0.99
      g.box(seal, sx0, c.clear - 0.015, s > 0 ? z - 0.06 : -z - 0.0, sx1, c.clear + 0.07, s > 0 ? z : -z + 0.06, F.ALL, 0.5)
      const doors = c.s.filter(q => q[4] === 'p').map(q => q[0] + 0.05)
      const gaps = [c.s.find(q => q[4] === 'w')![0] + 0.3, ...doors]
      for (const d of gaps) {
        const q = at(d), y0 = Math.max(c.clear + 0.1, c.wheels.some(w => Math.abs(d - w) < R) ? c.r + R : 0), X = front - d
        const e = Math.min(d, c.L - d), plan = 1 - 0.025 * Math.max(0, 1 - e / 1.6), ym = q.belt * 0.58, yt = q.belt - 0.06
        const side = (y: number) => half * plan * (y < ym ? 0.965 + (0.035 * (y - c.clear)) / (ym - c.clear) : 1 - (0.015 * (y - ym)) / (yt - ym)) + 0.011
        for (const [a, b] of [[y0, ym], [Math.max(y0, ym), yt]]) {
          if (a >= b) continue
          const A = side(a), B = side(b)
          if (s > 0) g.quad(seal, X - 0.006, a, A, X + 0.006, a, A, X + 0.006, b, B, X - 0.006, b, B)
          else g.quad(seal, X + 0.006, a, -A, X - 0.006, a, -A, X - 0.006, b, -B, X + 0.006, b, -B)
        }
        if (d !== gaps[0]) g.box(body, X + 0.06, q.belt - 0.16, s > 0 ? half * 0.97 : -half - 0.02, X + 0.24, q.belt - 0.13, s > 0 ? half + 0.02 : -half * 0.97)
      }
    }
  }
  const gy = c.s[0][1]
  g.box(DARK, front - 0.02, gy - 0.13, -half * 0.34, front + 0.012, gy - 0.05, half * 0.34)
  g.box(DARK, front - 0.05, c.clear + 0.1, -half * 0.5, front + 0.014, c.clear + 0.17, half * 0.5)
  g.box(PLATE, front, c.clear + 0.2, -0.26, front + 0.024, c.clear + 0.31, 0.26)
  g.box(PLATE, back - 0.018, tall ? 0.72 : 0.5, -0.26, back + 0.03, tall ? 0.83 : 0.61, 0.26)
  g.box(seal, back - 0.012, c.clear + 0.1, -half * 0.62, back + 0.08, c.clear + 0.17, half * 0.62)
  if (fine && !tall) for (const s of [1, -1]) g.box(AMBER, front - 0.42, c.clear + 0.42, s > 0 ? half * 0.955 : -half * 0.955 - 0.008, front - 0.34, c.clear + 0.45, s > 0 ? half * 0.955 + 0.008 : -half * 0.955)
  if (fine && r() < 0.4 && !tall) for (const s of [1, -1]) g.tube(DARK, [front - 2.1, at(2.1).top + 0.035, s * 0.52], [front - 3.3, at(3.2).top + 0.045, s * 0.5], 0.014, 0.014, 5)
}

export function someCar(g: Geo, r: Rand, detail: number) {
  const k = r()
  car(g, r, k < 0.34 ? 'hatch' : k < 0.55 ? 'sedan' : k < 0.72 ? 'estate' : k < 0.92 ? 'suv' : 'van', k > 0.92 && r() < 0.7 ? 0xe8e8e4 : pick(r, CAR_COLOURS), detail)
}
export const CAR_BOX: [number, number, number] = [2.3, 0.75, 0.92]

/** Lorry with a box, tipper or container frame; nose towards +x, length about 8.5 m (or 14 m with trailer). */
export function truck(g: Geo, r: Rand, load: 'box' | 'tipper' | 'container' | 'tank', colour = pick(r, [0xe4e4e0, 0x2a4c7c, 0xb23a22, 0xd9a520, 0x3c6b4a])) {
  g.rnd = Math.floor(r() * 256)
  const cab = paint(MAT.METAL, colour), W = 1.24, L = load === 'container' ? 13.4 : 8.2
  const x1 = L / 2, xc = x1 - 2.1, x0 = -x1
  g.box(DARK, x0 + 0.1, 0.72, -0.45, x1 - 0.3, 0.98, 0.45, F.ALL, 0.5)
  // cab: side profile
  const pr: [number, number][] = [[x1 - 0.02, 0.45], [x1, 1.35], [x1 - 0.12, 2.35], [x1 - 0.42, 2.95], [xc, 3.0], [xc, 0.45]]
  for (const s of [1, -1]) {
    const face = pr.map(([x, y]): Vec3 => [x, y, s * (W - (y > 2 ? 0.05 : 0))])
    g.poly(cab, s > 0 ? face : face.reverse(), 0.95)
    const z = s * (W + 0.004), q: [number, number][] = [[xc + 0.55, 1.5], [x1 - 0.28, 1.42], [x1 - 0.36, 2.25], [xc + 0.55, 2.28]]
    const v = q.map(([x, y]): Vec3 => [x, y, z - s * (y > 2 ? 0.045 : 0)])
    glazed(g, s > 0 ? v : v.reverse())
    g.box(DARK, x1 - 0.1, 1.55, s > 0 ? W + 0.02 : -W - 0.22, x1 + 0.08, 2.15, s > 0 ? W + 0.22 : -W - 0.02)
  }
  for (let i = 0; i + 1 < pr.length; i++) {
    const a = pr[i], b = pr[i + 1], za = W - (a[1] > 2 ? 0.05 : 0), zb = W - (b[1] > 2 ? 0.05 : 0)
    g.quad(cab, a[0], a[1], za, a[0], a[1], -za, b[0], b[1], -zb, b[0], b[1], zb, i ? 1 : 0.6)
  }
  glazed(g, [[x1 + 0.002, 1.42, W - 0.14], [x1 + 0.002, 1.42, -W + 0.14], [x1 - 0.108, 2.3, -W + 0.16], [x1 - 0.108, 2.3, W - 0.16]])
  g.box(DARK, x1 - 0.02, 0.85, -0.8, x1 + 0.025, 1.22, 0.8)
  for (const s of [1, -1]) g.box(LAMP, x1 - 0.1, 0.6, s * 0.95 - 0.17, x1 + 0.03, 0.78, s * 0.95 + 0.17)
  g.box(PLATE, x1, 0.48, -0.26, x1 + 0.03, 0.59, 0.26)
  const axles = load === 'container' ? [x1 - 1.35, x1 - 4.6, x0 + 1.2, x0 + 2.5, x0 + 3.8] : [x1 - 1.35, x0 + 1.3, x0 + 2.65]
  for (const a of axles) for (const s of [1, -1]) {
    wheel(g, a, 0.5, s * (W - 0.02), s, 0.5, 0.32, false)
    g.box(DARK, a - 0.55, 1.04, s > 0 ? W - 0.36 : -W + 0.02, a + 0.55, 1.08, s > 0 ? W - 0.02 : -W + 0.36)
  }
  const b0 = x0, b1 = xc - 0.15
  if (load === 'box') {
    const p = paint(MAT.METAL, 0xe9e9e5)
    g.box(p, b0, 1.12, -W - 0.02, b1, 3.55, W + 0.02, F.ALL, 0.85)
    g.box(shade(cab, 0.9), b0 + 0.02, 1.7, -W - 0.026, b1 - 0.9, 2.5, W + 0.026, F.PZ | F.NZ)
  } else if (load === 'container') container(g, r, b0 + (b1 - b0) / 2 - 0.05, 1.12, 0, 0, 12.19 * 0.82)
  else if (load === 'tank') {
    const p = paint(MAT.METAL, 0xd7d9da)
    g.tube(p, [b0 + 0.1, 2.15, 0], [b1, 2.15, 0], 1.08, 1.08, 18)
    g.box(DARK, b0 + 0.4, 3.22, -0.25, b1 - 0.4, 3.27, 0.25)
  } else {
    const p = shade(paint(MAT.METAL, 0xb9682a), 0.95), t = 0.09
    g.box(p, b0, 1.1, -W, b1, 1.22, W, F.ALL, 0.7)
    g.box(p, b0, 1.22, W - t, b1, 2.35, W, F.ALL)
    g.box(p, b0, 1.22, -W, b1, 2.35, -W + t, F.ALL)
    g.box(p, b1 - t, 1.22, -W + t, b1, 2.6, W - t, F.ALL)
    g.box(p, b0, 1.22, -W + t, b0 + t, 2.3, W - t, F.ALL)
    for (let x = b0 + 0.5; x < b1 - 0.2; x += 0.85) for (const s of [1, -1]) g.box(p, x, 1.15, s > 0 ? W : -W - 0.06, x + 0.09, 2.3, s > 0 ? W + 0.06 : -W, F.SIDES)
    const n = 7, P: Vec3[] = []
    for (let j = 0; j < 5; j++) for (let i = 0; i < n; i++) P.push([b0 + t + ((b1 - b0 - 2 * t) * i) / (n - 1), 1.75 + Math.sin((i / (n - 1)) * 3.1) * 0.55 * Math.sin((j / 4) * 3.14) + r() * 0.12, W - t - ((2 * W - 2 * t) * j) / 4])
    g.sheet(n, 5, P, () => paint(MAT.CONCRETE, 0xc4bbad, FLAG.BROKEN))
  }
}

/** Shipping container, standing on y with its long side along x. */
export function container(g: Geo, r: Rand, x: number, y: number, z: number, yaw = 0, L = 12.19, colour = pick(r, [0x8a3324, 0x2f5577, 0x3f6b52, 0x9b9a92, 0xb0652a, 0x71302c, 0x35506a, 0xc3bfb3]), fine = true) {
  g.rnd = Math.floor(r() * 256)
  g.at(x, y, z, yaw, () => {
    const p = shade(paint(MAT.METAL, colour), span(r, 0.85, 1.05)), h = 2.59, w = 1.219, hl = L / 2
    const post = shade(p, 0.85)
    for (const sx of [1, -1]) for (const s of [1, -1]) g.box(post, sx > 0 ? hl - 0.12 : -hl, 0, s > 0 ? w - 0.12 : -w, sx > 0 ? hl : -hl + 0.12, h, s > 0 ? w : -w + 0.12, F.ALL, 0.6)
    for (const s of [1, -1]) for (const [a, b] of [[0, 0.14], [h - 0.1, h - 0.005]]) g.box(post, -hl + 0.12, a, s > 0 ? w - 0.08 : -w, hl - 0.12, b, s > 0 ? w : -w + 0.08, F.ALL, a ? 1 : 0.6)
    g.box(p, -hl + 0.06, 0.05, -w + 0.05, hl - 0.06, h - 0.03, w - 0.05, F.PY | F.NY | F.PX | F.NX | (fine ? 0 : F.PZ | F.NZ))
    if (fine) {
      // corrugated sides
      const step = 0.278, n = Math.floor((L - 0.24) / step), d = 0.036
      for (const s of [1, -1]) for (let i = 0; i < n; i++) {
        const a = -hl + 0.12 + i * step
        const pts: [number, number][] = [[a, 0], [a + 0.07, 0], [a + 0.139, -d], [a + 0.209, -d], [a + step, 0]]
        for (let k = 0; k < 4; k++) {
          const [xa, za] = pts[k], [xb, zb] = pts[k + 1], A = s * (w - 0.012 + za), B = s * (w - 0.012 + zb)
          if (s > 0) g.quad(p, xa, 0.14, A, xb, 0.14, B, xb, h - 0.1, B, xa, h - 0.1, A, 0.7)
          else g.quad(p, xb, 0.14, B, xa, 0.14, A, xa, h - 0.1, A, xb, h - 0.1, B, 0.7)
        }
      }
      for (const q of [-0.75, -0.35, 0.35, 0.75]) g.tube(CHROME, [hl - 0.03, 0.1, q], [hl - 0.03, h - 0.1, q], 0.018, 0.018, 5, false)
      g.box(DARK, hl - 0.061, 0.12, -0.012, hl - 0.05, h - 0.1, 0.012, F.PX)
    }
  })
}
export type { Paint }
