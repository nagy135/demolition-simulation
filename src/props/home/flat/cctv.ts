import type { Vec3 } from '../../../contracts'
import { cross, norm, sub } from '../../../math'
import { fbm } from '../../geo'

// What the cameras around a house see: a small invented yard, traced ray by ray. Metres, y upwards, the street at negative z.

interface Block { c: Vec3; h: Vec3; yaw: number; color: Vec3; windows?: boolean }
const blocks: Block[] = [],
  crowns: { c: Vec3; r: number; color: Vec3 }[] = []
const block = (x: number, y: number, z: number, w: number, h: number, d: number, color: Vec3, yaw = 0, windows = false) =>
  blocks.push({ c: [x, y + h / 2, z], h: [w / 2, h / 2, d / 2], yaw, color, windows })
const crown = (x: number, y: number, z: number, r: number, color: Vec3) => crowns.push({ c: [x, y, z], r, color })

const white: Vec3 = [0.8, 0.8, 0.78],
  leafy: Vec3 = [0.07, 0.13, 0.06]
const car = (x: number, z: number, yaw: number, color: Vec3) => {
  block(x, 0.28, z, 4.2, 0.55, 1.72, color, yaw)
  block(x - 0.15 * Math.cos(yaw), 0.83, z + 0.15 * Math.sin(yaw), 2.3, 0.5, 1.5, [0.03, 0.04, 0.05], yaw)
  block(x - 0.2 * Math.cos(yaw), 1.31, z + 0.2 * Math.sin(yaw), 1.5, 0.05, 1.36, color, yaw)
  for (const s of [-1.3, 1.3]) block(x + s * Math.cos(yaw), 0, z - s * Math.sin(yaw), 0.62, 0.6, 1.74, [0.02, 0.02, 0.02], yaw)
}
// the wall around the yard, a polygon open towards the house
const line: [number, number][] = [[-7.2, 4.6], [-7.6, 0.5], [-6.2, -4.2], [-2.2, -6], [2.8, -5.9], [6.4, -4], [7.6, 0.4], [7, 4.6]]
line.slice(1).forEach(([X, Z], i) => {
  const [x, z] = line[i],
    l = Math.hypot(X - x, Z - z)
  block((x + X) / 2, 0, (z + Z) / 2, l + 0.2, 1.25, 0.34, white, -Math.atan2(Z - z, X - x))
})
block(0, 0, 11, 17, 6.4, 9, [0.72, 0.3, 0.1], 0, true)
block(0, 6.4, 11, 18, 0.5, 10, [0.16, 0.06, 0.04])
car(-0.4, -1.1, 1.35, [0.02, 0.16, 0.62])
for (const [x, c] of [[-13, [0.5, 0.52, 0.55]], [-7.6, [0.07, 0.09, 0.12]], [-2, [0.7, 0.71, 0.72]], [4.2, [0.35, 0.04, 0.03]], [9.8, [0.25, 0.3, 0.34]]] as [number, Vec3][]) car(x, -9.6, 0.02, c)
for (const [x, w, c] of [[-15, 9, [0.66, 0.6, 0.48]], [-2, 11, white], [13, 10, [0.6, 0.42, 0.26]]] as [number, number, Vec3][]) {
  block(x, 0, -27, w, 5.2, 8, c, 0, true)
  block(x, 5.2, -27, w + 0.8, 1.4, 6, [0.24, 0.09, 0.06])
}
for (let i = 0; i < 34; i++) {
  const t = (i * 0.618) % 1,
    side = i % 2 ? 1 : -1
  crown(side * (9.6 + 2.6 * t), 0.5 + 0.8 * t, -7 + i * 0.62, 0.9 + 0.8 * ((i * 0.37) % 1), i % 3 ? leafy : [0.13, 0.17, 0.05])
}
for (let i = 0; i < 12; i++) crown(-22 + i * 4.1, 2 + 1.6 * ((i * 0.618) % 1), -20 - (i % 3), 1.5 + ((i * 0.37) % 1), i % 2 ? leafy : [0.05, 0.1, 0.06])
block(3.8, 0, 3.4, 0.7, 1.1, 0.7, [0.05, 0.16, 0.07])
block(4.8, 0, 3.4, 0.7, 1.1, 0.7, [0.04, 0.05, 0.3])

const sun = norm([-0.45, 0.72, 0.38])

/** Distance, normal and colour of the first thing a ray meets. */
function hit(o: Vec3, d: Vec3): { t: number; n: Vec3; color: Vec3 } | null {
  let t = 1e9,
    n: Vec3 = [0, 1, 0],
    color: Vec3 = [0, 0, 0]
  for (const b of blocks) {
    const [s, c] = [Math.sin(b.yaw), Math.cos(b.yaw)],
      turn = (x: number, z: number) => [x * c - z * s, x * s + z * c],
      [px, pz] = turn(o[0] - b.c[0], o[2] - b.c[2]),
      [dx, dz] = turn(d[0], d[2]),
      p = [px, o[1] - b.c[1], pz],
      q = [dx, d[1], dz]
    let near = -1e9,
      far = 1e9,
      axis = 0
    for (let k = 0; k < 3; k++) {
      const a = (-b.h[k] - p[k]) / (q[k] || 1e-9),
        e = (b.h[k] - p[k]) / (q[k] || 1e-9)
      if (Math.min(a, e) > near) [near, axis] = [Math.min(a, e), k]
      far = Math.min(far, Math.max(a, e))
    }
    if (near > far || near < 1e-3 || near >= t) continue
    t = near
    const sign = q[axis] > 0 ? -1 : 1,
      m = [0, 0, 0]
    m[axis] = sign
    n = [m[0] * c + m[2] * s, m[1], -m[0] * s + m[2] * c]
    color = b.color
    if (b.windows && axis !== 1) {
      const along = (axis ? p[0] + q[0] * t : p[2] + q[2] * t) + 40,
        up = p[1] + q[1] * t + b.h[1]
      if (along % 2.6 > 1.3 && up % 2.9 > 0.95 && up % 2.9 < 2.3) color = along % 2.6 < 1.4 || along % 2.6 > 2.5 || Math.abs((along % 2.6) - 1.95) < 0.04 ? [0.6, 0.6, 0.58] : [0.05, 0.07, 0.09]
    }
  }
  for (const b of crowns) {
    const p = sub(o, b.c),
      h = p[0] * d[0] + p[1] * d[1] + p[2] * d[2],
      q = h * h - (p[0] ** 2 + p[1] ** 2 + p[2] ** 2) + b.r * b.r
    if (q < 0) continue
    const near = -h - Math.sqrt(q)
    if (near < 1e-3 || near >= t) continue
    const at = o.map((v, k) => v + d[k] * near) as Vec3,
      rough = fbm(at[0] * 2.7 + at[1] * 1.9, at[2] * 2.7 + at[1] * 1.3, 5)
    t = near
    n = norm([(at[0] - b.c[0]) / b.r + (rough - 0.5) * 1.6, (at[1] - b.c[1]) / b.r + 0.3, (at[2] - b.c[2]) / b.r + (rough - 0.5) * 1.3])
    color = b.color.map(v => v * (0.45 + 1.3 * rough)) as Vec3
  }
  if (d[1] < 0 && -o[1] / d[1] < t) {
    t = -o[1] / d[1]
    n = [0, 1, 0]
    const x = o[0] + d[0] * t,
      z = o[2] + d[2] * t,
      grain = fbm(x * 1.3, z * 1.3, 9),
      inYard = Math.abs(x) < 7.4 && z > -6 && z < 7
    if (inYard) {
      // paving with open joints, darker where the cars stand
      const joint = Math.abs((x + 50) % 1.2) < 0.06 || Math.abs((z + 50) % 1.2) < 0.06
      const v = (joint ? 0.17 : 0.27) * (0.75 + 0.5 * grain)
      color = [v, v * 0.98, v * 0.94]
    } else if (z < -8 && z > -15.5) {
      const mark = Math.abs(z + 11.9) < 0.07 && (x + 90) % 4 < 2.2
      const v = mark ? 0.55 : 0.12 * (0.8 + 0.4 * grain)
      color = [v, v, v * 1.02]
    } else if (z < -6.9 && z > -18 && (z > -8 || z < -15.5)) color = [0.3, 0.29, 0.27].map(v => v * (0.8 + 0.4 * grain)) as Vec3
    else color = [0.1 + 0.06 * grain, 0.15 + 0.07 * grain, 0.05].map(v => v * (0.6 + 0.8 * grain)) as Vec3
  }
  return t < 1e8 ? { t, n, color } : null
}

/** A camera at `eye`. The result gives the colour (0 to 1) at u, v: from left to right, from bottom to top. */
export function cctv(eye: Vec3, target: Vec3, wide: number, aspect: number) {
  const f = norm(sub(target, eye)),
    r = norm(cross(f, [0, 1, 0])),
    up = cross(r, f)
  return (u: number, v: number): Vec3 => {
    const [a, b] = [(u * 2 - 1) * wide, ((v * 2 - 1) * wide) / aspect],
      // a cheap wide lens bends what is far from the middle
      k = 1 + 0.16 * (a * a + b * b),
      d = norm(f.map((w, i) => w + (r[i] * a + up[i] * b) * k) as Vec3),
      h = hit(eye, d)
    let c: Vec3
    if (!h) c = [0.55 + 0.2 * (1 - d[1]), 0.66 + 0.15 * (1 - d[1]), 0.82]
    else {
      const at = eye.map((w, i) => w + d[i] * h.t + h.n[i] * 0.01) as Vec3,
        light = Math.max(0, h.n[0] * sun[0] + h.n[1] * sun[1] + h.n[2] * sun[2]),
        lit = light > 0 && !hit(at, sun) ? light : 0,
        haze = 1 - Math.exp(-h.t / 260)
      c = h.color.map((w, i) => w * ([1.5, 1.42, 1.25][i] * lit + [0.34, 0.4, 0.5][i] * (0.65 + 0.35 * h.n[1])) * (1 - haze) + [0.6, 0.68, 0.78][i] * haze) as Vec3
    }
    const dim = 1 - 0.22 * ((u * 2 - 1) ** 2 + (v * 2 - 1) ** 2) * 0.7
    // such cameras draw harder and more colourful than the eye sees
    const grey = (c[0] + c[1] + c[2]) / 3
    return c.map((w, i) => Math.min(1, (Math.max(0, grey + (w - grey) * 1.5) * dim * [0.95, 1, 1.12][i]) ** 0.56)) as Vec3
  }
}
