import type { Blast, DustView, Vec3 } from '../contracts'
import { buffer, shader } from '../gpu'
import type { CameraMatrices } from '../math'
import { VIEW } from '../dust/recorder'

const code = VIEW + /* wgsl */ `
struct U { viewProj: mat4x4f, eye: vec3f, time: f32, size: vec2f, tan: f32, each: f32, veil: vec4f }
struct Charge { pos: vec3f, time: f32, out: vec3f, power: f32 }
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var<storage, read> charges: array<Charge>;
@group(0) @binding(2) var depth: texture_2d<f32>;
@group(0) @binding(3) var D: texture_3d<f32>;
@group(0) @binding(4) var<uniform> v: View;
@group(0) @binding(5) var lin: sampler;
const DRAG = 2.6;
const OPEN = 1. / 90.; // seconds that the shutter of the camera is open
fn hash(a: u32) -> u32 { var x = a * 0x9e3779b1u; x = (x ^ (x >> 15u)) * 0x85ebca77u; x = (x ^ (x >> 13u)) * 0xc2b2ae3du; return x ^ (x >> 16u); }
fn rand(a: u32) -> f32 { return f32(hash(a) >> 8u) / 16777216.; }
fn fly(p: vec3f, w: vec3f, t: f32) -> vec3f { let e = vec3f(0, -9.81 / DRAG, 0); return p + e * t + (w - e) * (1. - exp(-DRAG * t)) / DRAG; }
struct V { @builtin(position) clip: vec4f, @location(0) at: vec2f, @location(1) @interpolate(flat) color: vec3f, @location(2) w: f32 }
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) k: u32) -> V {
  let none = V(vec4f(0, 0, -1, 1), vec2f(0), vec3f(0), 1.);
  let n = u32(u.each); let c = charges[k / n]; let s = k * 9u + 3u;
  let age = u.time - c.time; let life = .12 + .75 * pow(rand(s), 2.2);
  if (age <= 0. || age >= life) { return none; }
  // a cone around the hole, or all around where nothing is said about it
  let q = normalize(vec3f(rand(s + 1u), rand(s + 2u), rand(s + 3u)) * 2. - 1. + 1e-3);
  let some = dot(c.out, c.out) > .1;
  let dir = normalize(select(q + vec3f(0, .3, 0), c.out + q * (.15 + .75 * rand(s + 4u)), some));
  let w = dir * c.power * (9. + 34. * pow(rand(s + 5u), 1.7));
  let a = fly(c.pos, w, age); let b = fly(c.pos, w, max(age - OPEN, 0.));
  let ca = u.viewProj * vec4f(a, 1); let cb = u.viewProj * vec4f(b, 1);
  if (ca.w < .15 || cb.w < .15) { return none; }
  // what the dust in between lets through
  let size = v.dims * v.cell; var thick = 0.; let l = distance(a, u.eye);
  for (var j = 0; j < 14; j++) {
    let p = mix(a, u.eye, (f32(j) + .5) / 14. * min(1., 9. / l)); let uvw = (p - v.min) / size;
    if (all(uvw > vec3f(0)) && all(uvw < vec3f(1))) { thick += textureSampleLevel(D, lin, uvw, 1.).x; }
  }
  let clear = exp(-thick * u.veil.x * v.scale * min(l, 9.) / 14.);
  if (clear < .01) { return none; }
  let pa = ca.xy / ca.w * u.size * .5; let pb = cb.xy / cb.w * u.size * .5;
  let long = length(pa - pb); let along = select(vec2f(1, 0), (pa - pb) / long, long > .01); let across = vec2f(-along.y, along.x);
  let real = (.006 + .012 * rand(s + 6u)) / (ca.w * u.tan) * u.size.y * .5; // pixels
  let wide = max(real, .8);
  let e = array(vec2f(-1, -1), vec2f(1, -1), vec2f(-1, 1), vec2f(-1, 1), vec2f(1, -1), vec2f(1, 1))[i];
  let mid = select(cb, ca, e.x > 0.); let px = select(pb, pa, e.x > 0.) + along * e.x * wide * 1.5 + across * e.y * wide * 1.5;
  let left = 1. - age / life; let hot = left * (.55 + .45 * rand(s + 7u));
  let light = vec3f(1., .12 + .55 * hot, .01 + .3 * hot * hot) * hot * 30. * clear * min(1., real / wide) * smoothstep(0., .25, left);
  return V(vec4f(px / (u.size * .5) * mid.w, mid.z, mid.w), e * vec2f(1, 1.5), light, mid.w);
}
@fragment fn fs(i: V) -> @location(0) vec4f {
  if (textureLoad(depth, vec2i(i.clip.xy), 0).x * i.w > .1 * 1.02) { return vec4f(0); } // something solid in front
  return vec4f(i.color * exp(-i.at.y * i.at.y * 1.6) * mix(.35, 1., .5 + .5 * i.at.x), 0);
}
`

/** Splinters that glow, drawn as the streaks a camera makes of them. Where each is follows from the moment alone. */
export class Sparks {
  private pipeline: GPURenderPipeline
  private charges: GPUBuffer
  private u: GPUBuffer
  private lin: GPUSampler

  constructor(private device: GPUDevice, private blasts: Blast[], private each: number) {
    const module = shader(device, 'sparks', code)
    this.pipeline = device.createRenderPipeline({
      label: 'sparks', layout: 'auto', vertex: { module },
      fragment: { module, targets: [{ format: 'rgba16float', blend: { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } } }] },
    })
    this.charges = buffer(device, 'sparks', new Float32Array(blasts.flatMap(b => [...b.pos, b.time, ...(b.out ?? [0, 0, 0]), Math.cbrt(b.charge / 0.55)])))
    this.u = buffer(device, 'sparks frame', 112, GPUBufferUsage.UNIFORM)
    this.lin = device.createSampler({ magFilter: 'linear', minFilter: 'linear' })
  }

  draw(enc: GPUCommandEncoder, t: { color: GPUTextureView; depth: GPUTextureView; width: number; height: number; matrices: CameraMatrices; eye: Vec3; fov: number }, time: number, dust: DustView, smoke: boolean) {
    // the charges are sorted by time: only those of the last second can have any
    const from = this.blasts.findIndex(b => b.time > time - 0.9)
    let to = this.blasts.findIndex(b => b.time >= time)
    if (to < 0) to = this.blasts.length
    if (from < 0 || to <= from) return
    this.device.queue.writeBuffer(this.u, 0, new Float32Array([...t.matrices.viewProj, ...t.eye, time, t.width, t.height, Math.tan(t.fov / 2), this.each, smoke ? 1 : 0, 0, 0, 0]))
    const pass = enc.beginRenderPass({ label: 'sparks', colorAttachments: [{ view: t.color, loadOp: 'load', storeOp: 'store' }] })
    pass.setPipeline(this.pipeline)
    pass.setBindGroup(0, this.device.createBindGroup({ layout: this.pipeline.getBindGroupLayout(0), entries: [
      { buffer: this.u }, { buffer: this.charges }, t.depth, dust.density, { buffer: dust.uniforms }, this.lin,
    ].map((resource, binding) => ({ binding, resource })) }))
    pass.draw(6, (to - from) * this.each, 0, from * this.each)
    pass.end()
  }

  destroy() { this.charges.destroy(); this.u.destroy() }
}
