import type { Built } from '../build/builder'
import { FPS, type Blast, type DustDomain, type DustInputs, type Vec3 } from '../contracts'
import { Kernel } from '../dust/kernel'
import { buffer } from '../gpu'
import { add, clamp, cross, mad, mul, norm, rng } from '../math'
import { vigour } from './style'

const JETS = 2048 // emitters per frame
const WELLS = 256 // charges whose gas still expands
/** seconds in which most of the gas has left the hole */
const VENT = 0.05
/** cubic metres of hot gas and pressed out air per kilogram of explosive */
const VOLUME = 0.7
/** kilograms of ground concrete and soot that this gas carries, per kilogram */
const LOAD = 0.11

/** What the gas of the charges does to the air of the simulation: it shoots out of the holes and carries dust, it needs
 *  room and pushes the air in front of it out of the windows, and what is thrown trails the dust that sticks to it. */
export class Gas {
  private jets: GPUBuffer
  private wells: GPUBuffer
  private u: GPUBuffer
  private thrown: GPUBuffer
  private append: Kernel
  private trail: Kernel
  private swell: Kernel
  private last: number
  private strong: number[]

  constructor(private device: GPUDevice, built: Built, private blasts: Blast[], private domain: DustDomain, private inputs: DustInputs, divergence: GPUBuffer) {
    this.strong = blasts.map(vigour)
    this.last = Math.max(0, ...blasts.map(b => b.time)) + 1.2
    this.u = buffer(device, 'gas', 64, GPUBufferUsage.UNIFORM)
    this.jets = buffer(device, 'gas jets', JETS * 32)
    this.wells = buffer(device, 'gas wells', WELLS * 16)
    // when each piece was thrown, and how much dust it drags along: only some leave a trail that can be told from the rest
    const thrown = new Float32Array(built.count * 2), r = rng(19)
    for (let i = 0; i < built.count; i++) {
      const [x, y, z, t] = built.blast.subarray(i * 4, i * 4 + 4)
      thrown.set([t, t < 1e8 && Math.hypot(x, y, z) > 3 ? r() ** 4 : 0], i * 2)
    }
    this.thrown = buffer(device, 'gas thrown', thrown)
    const U = /* wgsl */ `
struct U { min: vec3f, h: f32, dims: vec3u, bodies: u32, lo: vec3i, jets: u32, time: f32, dt: f32, wells: u32, trail: f32 }
`
    const EM = /* wgsl */ `
struct Emitter { pos: vec3f, mass: f32, vel: vec3f, radius: f32 }
struct Em { count: atomic<u32>, a: u32, b: u32, c: u32, e: array<Emitter> }
fn put(e: Emitter) { let k = atomicAdd(&em.count, 1u); if (k < arrayLength(&em.e)) { em.e[k] = e; } }
`
    const u = { '<uniform> u: U': { buffer: this.u } }, em = { '<storage, read_write> em: Em': { buffer: inputs.emitters } }
    this.append = new Kernel(device, 'gas jets', { ...u, ...em, '<storage, read> jets: array<Emitter>': { buffer: this.jets } }, U + EM + /* wgsl */ `
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g: vec3u) { if (g.x < u.jets) { put(jets[g.x]); } }`)
    this.trail = new Kernel(device, 'gas trails', {
      ...u, ...em, '<storage, read> thrown: array<vec2f>': { buffer: this.thrown },
      '<storage, read> pos: array<vec4f>': { buffer: inputs.bodyPos }, '<storage, read> vel: array<vec4f>': { buffer: inputs.bodyVel },
    }, U + EM + /* wgsl */ `
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= u.bodies) { return; }
  let t = thrown[i]; let age = u.time - t.x;
  if (t.y < .02 || age < u.dt || age > 1.1) { return; }
  let v = vel[i].xyz; let speed = length(v); let r = pos[i].w;
  if (speed < 4. || pos[i].y < 0.) { return; }
  let mass = u.trail * t.y * min(r, .4) * speed * u.dt * exp(-age / .4);
  let n = clamp(u32(speed * u.dt / (.8 * u.h)) + 1u, 1u, 4u); // one after the other along the way since the last frame
  for (var k = 0u; k < n; k++) { put(Emitter(pos[i].xyz - v * u.dt * f32(k) / f32(n), mass / f32(n), v * .22, u.h)); }
}`)
    this.swell = new Kernel(device, 'gas swell', {
      ...u, '<storage, read> wells: array<vec4f>': { buffer: this.wells }, '<storage, read_write> b: array<f32>': { buffer: divergence },
    }, U + /* wgsl */ `
const R = 2.5;
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let c = u.lo + vec3i(g);
  if (any(c < vec3i(0)) || any(c >= vec3i(u.dims))) { return; }
  let p = vec3f(c) + .5;
  var q = 0.;
  for (var i = 0u; i < u.wells; i++) { let d = (wells[i].xyz - p) / R; q += wells[i].w * max(0., 1. - dot(d, d)); }
  if (q > 0.) { b[u32(c.x) + u.dims.x * (u32(c.y) + u.dims.y * u32(c.z))] -= q / (u.h * u.h * 1.6755 * R * R * R); }
}`)
  }

  private box: Vec3 = [0, 0, 0]
  private count = { jets: 0, wells: 0 }
  private get idle() { return this.time > this.last || this.time < this.blasts[0].time }
  private time = 0

  /** Before the air is moved on to this moment. */
  before(enc: GPUCommandEncoder, time: number) {
    this.time = time
    if (this.idle) return
    const { blasts, domain, device } = this, { min, cell, cells } = domain, dt = 1 / FPS, r = rng(Math.round(time * FPS) * 977)
    const jets: number[] = [], wells: number[] = []
    const lo: Vec3 = [1e9, 1e9, 1e9], hi: Vec3 = [-1e9, -1e9, -1e9]
    for (const [i, b] of blasts.entries()) {
      const strong = this.strong[i]
      const age = time - b.time
      if (age <= 0 || age > VENT * 6) continue
      // the share of all its gas that comes out within this frame, and the speed that is left
      const share = Math.exp(-Math.max(0, age - dt) / VENT) - Math.exp(-age / VENT), pace = Math.exp(-Math.max(0, age - dt) / (2 * VENT))
      const at = mad(b.pos, b.out ?? [0, 0, 0], 0.35), p = at.map((x, k) => (x - min[k]) / cell) as Vec3
      if (wells.length < WELLS * 4) {
        wells.push(...p, (VOLUME * b.charge * strong * share) / dt)
        for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k] - 3); hi[k] = Math.max(hi[k], p[k] + 3) }
      }
      const n = Math.max(3, Math.round(12 * pace)), size = Math.cbrt(b.charge / 0.55)
      // no hole blows out quite straight
      const own = rng(i * 131 + 3), lean = () => (own() - 0.5) * 1.1, axis = b.out && norm(add(b.out, [lean(), lean() + 0.12, lean()]))
      const side = axis && norm(cross(axis, Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), up = axis && cross(side!, axis)
      for (let k = 0; k < n && jets.length < JETS * 8; k++) {
        const a = r() * 6.283, straight = r() ** 0.4
        // most of it goes straight ahead and fast, the rest spreads along the wall
        const dir = axis ? norm(add(axis, add(mul(side!, Math.cos(a) * (1 - straight)), mul(up!, Math.sin(a) * (1 - straight))))) : norm([Math.cos(a), r() * 1.4 - 0.5, Math.sin(a)])
        const v = 27 * size * strong * (0.15 + 0.85 * straight) * pace, clump = 3 * r() ** 2
        jets.push(...mad(at, dir, 0.5 * r()), (LOAD * b.charge * strong * share * clump) / n, ...mul(dir, v), cell * (0.7 + 0.5 * r()))
      }
    }
    this.count = { jets: jets.length / 8, wells: wells.length / 4 }
    const from = lo.map(x => Math.max(0, Math.floor(x))) as Vec3
    this.box = this.count.wells ? (hi.map((x, k) => clamp(Math.ceil(x), 0, cells[k]) - from[k]) as Vec3) : [0, 0, 0]
    const f = new Float32Array(16), n = new Uint32Array(f.buffer), s = new Int32Array(f.buffer)
    f.set([...min, cell])
    n.set([...cells, this.inputs.bodies], 4)
    s.set(this.count.wells ? from : [0, 0, 0], 8)
    n[11] = this.count.jets
    f.set([time, dt], 12)
    n[14] = this.count.wells
    f[15] = 0.5
    const put = (to: GPUBuffer, data: Float32Array) => {
      if (!data.length) return
      const b = device.createBuffer({ size: data.byteLength, usage: GPUBufferUsage.COPY_SRC, mappedAtCreation: true })
      new Float32Array(b.getMappedRange()).set(data)
      b.unmap()
      enc.copyBufferToBuffer(b, 0, to, 0, data.byteLength)
    }
    put(this.u, f)
    put(this.jets, new Float32Array(jets))
    put(this.wells, new Float32Array(wells))
    const p = enc.beginComputePass({ label: 'gas' })
    if (jets.length) this.append.run(p, this.count.jets / 64)
    this.trail.run(p, this.inputs.bodies / 64)
    p.end()
  }

  /** Once it is known how much the air would have to give way: more so where gas comes out. */
  push = (p: GPUComputePassEncoder) => {
    if (!this.idle && this.count.wells && this.box.every(x => x > 0)) this.swell.run(p, ...(this.box.map(x => x / 4) as Vec3))
  }

  destroy() { for (const b of [this.jets, this.wells, this.u, this.thrown]) b.destroy() }
}
