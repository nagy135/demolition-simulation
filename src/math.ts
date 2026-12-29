import type { Camera, Vec3 } from './contracts'

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const mul = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s]
export const mad = (a: Vec3, b: Vec3, s: number): Vec3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s]
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const len = (a: Vec3) => Math.hypot(a[0], a[1], a[2])
export const norm = (a: Vec3): Vec3 => mul(a, 1 / (len(a) || 1))
export const mix3 = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Column-major 4x4, as WGSL wants it. */
export type Mat4 = Float32Array

export function matMul(a: Mat4, b: Mat4): Mat4 {
  const o = new Float32Array(16)
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]
      o[c * 4 + r] = s
    }
  return o
}

export function lookAt(eye: Vec3, target: Vec3, up: Vec3 = [0, 1, 0]): Mat4 {
  const f = norm(sub(target, eye))
  const s = norm(cross(f, up))
  const u = cross(s, f)
  return new Float32Array([
    s[0], u[0], -f[0], 0,
    s[1], u[1], -f[1], 0,
    s[2], u[2], -f[2], 0,
    -dot(s, eye), -dot(u, eye), dot(f, eye), 1,
  ])
}

/** Right-handed, reversed depth, no far plane: 1 at `near`, 0 at infinity. */
export function perspective(fov: number, aspect: number, near: number): Mat4 {
  const f = 1 / Math.tan(fov / 2)
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, 0, -1, 0, 0, near, 0])
}

/** Right-handed box projection with depth 0 at `near` and 1 at `far`. */
export function ortho(l: number, r: number, b: number, t: number, near: number, far: number): Mat4 {
  return new Float32Array([
    2 / (r - l), 0, 0, 0,
    0, 2 / (t - b), 0, 0,
    0, 0, 1 / (near - far), 0,
    -(r + l) / (r - l), -(t + b) / (t - b), near / (near - far), 1,
  ])
}

export function invert(m: Mat4): Mat4 {
  const a = Array.from(m)
  const o = new Float32Array(16)
  const s = [
    a[0] * a[5] - a[4] * a[1], a[0] * a[6] - a[4] * a[2], a[0] * a[7] - a[4] * a[3],
    a[1] * a[6] - a[5] * a[2], a[1] * a[7] - a[5] * a[3], a[2] * a[7] - a[6] * a[3],
  ]
  const c = [
    a[8] * a[13] - a[12] * a[9], a[8] * a[14] - a[12] * a[10], a[8] * a[15] - a[12] * a[11],
    a[9] * a[14] - a[13] * a[10], a[9] * a[15] - a[13] * a[11], a[10] * a[15] - a[14] * a[11],
  ]
  const d = 1 / (s[0] * c[5] - s[1] * c[4] + s[2] * c[3] + s[3] * c[2] - s[4] * c[1] + s[5] * c[0])
  o[0] = (a[5] * c[5] - a[6] * c[4] + a[7] * c[3]) * d
  o[1] = (-a[1] * c[5] + a[2] * c[4] - a[3] * c[3]) * d
  o[2] = (a[13] * s[5] - a[14] * s[4] + a[15] * s[3]) * d
  o[3] = (-a[9] * s[5] + a[10] * s[4] - a[11] * s[3]) * d
  o[4] = (-a[4] * c[5] + a[6] * c[2] - a[7] * c[1]) * d
  o[5] = (a[0] * c[5] - a[2] * c[2] + a[3] * c[1]) * d
  o[6] = (-a[12] * s[5] + a[14] * s[2] - a[15] * s[1]) * d
  o[7] = (a[8] * s[5] - a[10] * s[2] + a[11] * s[1]) * d
  o[8] = (a[4] * c[4] - a[5] * c[2] + a[7] * c[0]) * d
  o[9] = (-a[0] * c[4] + a[1] * c[2] - a[3] * c[0]) * d
  o[10] = (a[12] * s[4] - a[13] * s[2] + a[15] * s[0]) * d
  o[11] = (-a[8] * s[4] + a[9] * s[2] - a[11] * s[0]) * d
  o[12] = (-a[4] * c[3] + a[5] * c[1] - a[6] * c[0]) * d
  o[13] = (a[0] * c[3] - a[1] * c[1] + a[2] * c[0]) * d
  o[14] = (-a[12] * s[3] + a[13] * s[1] - a[14] * s[0]) * d
  o[15] = (a[8] * s[3] - a[9] * s[1] + a[10] * s[0]) * d
  return o
}

export interface CameraMatrices {
  view: Mat4
  proj: Mat4
  viewProj: Mat4
  invViewProj: Mat4
}
export const NEAR = 0.1
export function cameraMatrices(c: Camera, aspect: number): CameraMatrices {
  const view = lookAt(c.eye, c.target)
  const proj = perspective(c.fov, aspect, NEAR)
  const viewProj = matMul(proj, view)
  return { view, proj, viewProj, invViewProj: invert(viewProj) }
}

/** Repeatable random numbers: the same scene must come out the same every time. */
export function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
