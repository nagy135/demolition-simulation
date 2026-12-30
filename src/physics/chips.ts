import { STUFF } from '../build/stuff'
import { MAT, type Chips as Drawn } from '../contracts'
import { buffer, shader } from '../gpu'
import code from './chips.wgsl?raw'
import type { Solver } from './solver'

const LEGS = 6

const flight = /* wgsl */ `
const LEGS = ${LEGS}u;
const DRAG = 0.35;
fn flyTo(p: vec3f, v: vec3f, t: f32) -> vec3f {
  let e = vec3f(0, -9.81 / DRAG, 0);
  return p + e * t + (v - e) * (1.0 - exp(-DRAG * t)) / DRAG;
}
fn flyAt(v: vec3f, t: f32) -> vec3f {
  let e = vec3f(0, -9.81 / DRAG, 0);
  return e + (v - e) * exp(-DRAG * t);
}
fn tumble(i: u32, t: f32, size: f32) -> vec4f {
  let a = normalize(vec3f(rand(i * 5u + 1u), rand(i * 5u + 2u), rand(i * 5u + 3u)) - vec3f(0.499));
  let h = (rand(i * 5u + 4u) * 6.28 + t * (2.0 + 9.0 * rand(i * 5u + 5u)) / (1.0 + size * 12.0)) * 0.5;
  return vec4f(a * sin(h), cos(h));
}
`

const show = /* wgsl */ `
struct Pose { pos: vec3f, coat: f32, q: vec4f }
struct Chip { size: f32, legs: u32, a: u32, b: u32 }
struct Leg { p: vec3f, t: f32, v: vec3f, body: f32 }
struct Out { pos: vec3f, size: f32, q: vec4f }
@group(0) @binding(0) var<uniform> time: vec4f;
@group(0) @binding(1) var<storage, read> chips: array<Chip>;
@group(0) @binding(2) var<storage, read> legs: array<Leg>;
@group(0) @binding(3) var<storage, read> poses: array<Pose>;
@group(0) @binding(4) var<storage, read_write> outs: array<Out>;
fn rot(q: vec4f, v: vec3f) -> vec3f { let t = 2.0 * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
fn qmul(a: vec4f, b: vec4f) -> vec4f { return vec4f(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz)); }
fn hash(a: u32) -> u32 { var x = a * 0x9e3779b1u; x = (x ^ (x >> 15u)) * 0x85ebca77u; x = (x ^ (x >> 13u)) * 0xc2b2ae3du; return x ^ (x >> 16u); }
fn rand(a: u32) -> f32 { return f32(hash(a) >> 8u) / 16777216.0; }
${flight}
@compute @workgroup_size(64)
fn place(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= arrayLength(&chips)) { return; }
  let C = chips[i];
  var k = i32(C.legs) - 1;
  while (k >= 0 && legs[i * LEGS + u32(k)].t > time.x) { k--; }
  if (k < 0) { outs[i] = Out(vec3f(0, -9, 0), 0.0, vec4f(0, 0, 0, 1)); return; }
  let L = legs[i * LEGS + u32(k)];
  if (L.body < 0.0) { outs[i] = Out(flyTo(L.p, L.v, time.x - L.t), C.size, tumble(i, time.x, C.size)); return; }
  let P = poses[u32(L.body)];
  outs[i] = Out(P.pos + rot(P.q, L.p), C.size, qmul(P.q, vec4f(L.v, sqrt(max(0.0, 1.0 - dot(L.v, L.v))))));
}
`

/** Splinters of a whole recording. */
export class Splinters implements Drawn {
  readonly poses: GPUBuffer
  readonly look: GPUBuffer
  private own: GPUBuffer[]
  private spawn: GPUComputePipeline
  private hop: GPUComputePipeline
  private place: GPUComputePipeline
  private groups: GPUBindGroup[]
  private placeGroup: GPUBindGroup
  private time: GPUBuffer

  constructor(private device: GPUDevice, private solver: Solver, poses: GPUBuffer, readonly count: number) {
    const chips = buffer(device, 'chips', count * 16)
    const legs = buffer(device, 'legs', count * LEGS * 32)
    const counter = buffer(device, 'chip counter', 16)
    const mats = new Uint32Array(32)
    STUFF.forEach((s, i) => (mats[i] = s.mat === MAT.GLASS ? MAT.METAL : s.mat))
    const matsU = buffer(device, 'chip mats', mats, GPUBufferUsage.UNIFORM)
    this.look = buffer(device, 'chip look', count * 4)
    this.poses = buffer(device, 'chip poses', count * 32)
    this.time = buffer(device, 'chip time', 16, GPUBufferUsage.UNIFORM)
    this.own = [chips, legs, counter, matsU, this.look, this.poses, this.time]
    const src = solver.define(solver.shared + flight + code)
    const module = shader(device, 'chips', src)
    const raw = solver.raw
    const make = (entryPoint: string, use: Record<number, GPUBuffer>) => {
      const pipeline = device.createComputePipeline({ label: entryPoint, layout: 'auto', compute: { module, entryPoint } })
      const group = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: Object.entries(use).map(([b, x]) => ({ binding: +b, resource: { buffer: x } })) })
      return { pipeline, group }
    }
    const now = buffer(device, 'chip params', 256, GPUBufferUsage.UNIFORM)
    this.own.push(now)
    this.now = now
    const a = make('spawn', { 0: now, 3: raw.stuffs, 8: raw.emitters, 9: raw.emitInfo, 10: chips, 11: legs, 12: this.look, 13: counter, 14: matsU })
    const b = make('hop', { 0: now, 1: raw.dyn, 2: raw.stat, 4: raw.kin, 5: raw.planes, 6: raw.grid, 7: raw.nodes, 10: chips, 11: legs, 15: raw.statics })
    this.spawn = a.pipeline
    this.hop = b.pipeline
    this.groups = [a.group, b.group]
    this.place = device.createComputePipeline({ layout: 'auto', compute: { module: shader(device, 'chip place', show), entryPoint: 'place' } })
    this.placeGroup = device.createBindGroup({
      layout: this.place.getBindGroupLayout(0),
      entries: [this.time, chips, legs, poses, this.poses].map((b, binding) => ({ binding, resource: { buffer: b } })),
    })
  }
  private now: GPUBuffer

  /** After the solver has moved the pieces by one recorded frame. */
  step(enc: GPUCommandEncoder) {
    this.solver.copyParams(enc, this.now)
    const p = enc.beginComputePass()
    p.setPipeline(this.hop)
    p.setBindGroup(0, this.groups[1])
    p.dispatchWorkgroups(Math.ceil(this.count / 64))
    p.setPipeline(this.spawn)
    p.setBindGroup(0, this.groups[0])
    p.dispatchWorkgroups(512)
    p.end()
  }

  /** Needs the poses of the pieces at that moment. */
  seek(enc: GPUCommandEncoder, time: number) {
    this.device.queue.writeBuffer(this.time, 0, new Float32Array([time, 0, 0, 0]))
    const p = enc.beginComputePass()
    p.setPipeline(this.place)
    p.setBindGroup(0, this.placeGroup)
    p.dispatchWorkgroups(Math.ceil(this.count / 64))
    p.end()
  }

  destroy() { for (const b of this.own) b.destroy() }
}
