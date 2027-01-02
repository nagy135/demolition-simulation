import { FLAG, MAT, type MeshData, type Vec3 } from '../contracts'
import { buffer, shader } from '../gpu'
import { rng } from '../math'

/**
 * How much of the sky every place in and around the building sees, worked out anew for every picture: points spread
 * over all surfaces are counted into a coarse grid, then the light of a few directions is passed down through it
 * layer by layer. Keeps rooms dark until the walls are gone.
 */
const N = 96
const TALL = 96
const AREA = 0.2 // square metres one point stands for
const DIRECTIONS: [number, number, number][] = [[0, 1, 0]]
for (let i = 0; i < 6; i++) DIRECTIONS.push([Math.cos((i * Math.PI) / 3) * 0.64, 0.77, Math.sin((i * Math.PI) / 3) * 0.64])
for (let i = 0; i < 8; i++) DIRECTIONS.push([Math.cos(((i + 0.5) * Math.PI) / 4) * 0.93, 0.37, Math.sin(((i + 0.5) * Math.PI) / 4) * 0.93])
const COUNT = DIRECTIONS.length

const code = /* wgsl */ `
struct Pose { pos: vec3f, coat: f32, q: vec4f }
struct Box { lo: vec3f, cell: f32, dims: vec3u, points: u32, cutLo: vec4f, cutHi: vec4f } // and what a section has taken away
@group(0) @binding(0) var<uniform> B: Box;
@group(0) @binding(1) var<storage, read> poses: array<Pose>;
@group(0) @binding(2) var<storage, read> points: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> count: array<atomic<u32>>;
@group(0) @binding(4) var<storage, read_write> light: array<f32>;
@group(0) @binding(5) var result: texture_storage_3d<rgba8unorm, write>;
@group(1) @binding(0) var<uniform> layer: u32;
const DIR = array<vec3f, ${COUNT}>(${DIRECTIONS.map(d => `vec3f(${d.map(v => v.toFixed(4)).join(', ')})`).join(', ')});
fn qrot(q: vec4f, v: vec3f) -> vec3f { let t = 2.0 * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }

@compute @workgroup_size(128) fn splat(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= B.points) { return; }
  let p = points[id.x];
  let body = bitcast<u32>(p.w);
  var w = p.xyz;
  if (body != 0u) { w = poses[body].pos + qrot(poses[body].q, w); }
  if (B.cutLo.w > 0.0 && all(w > B.cutLo.xyz) && all(w < B.cutHi.xyz)) { return; }
  let c = vec3i(floor((w - B.lo) / B.cell));
  if (any(c < vec3i(0)) || any(c >= vec3i(B.dims))) { return; }
  atomicAdd(&count[(u32(c.y) * ${N}u + u32(c.z)) * ${N}u + u32(c.x)], 1u);
}

fn through(c: vec3i) -> f32 {
  if (any(c < vec3i(0)) || any(c >= vec3i(B.dims))) { return 1.0; }
  let n = f32(atomicLoad(&count[(u32(c.y) * ${N}u + u32(c.z)) * ${N}u + u32(c.x)]));
  return exp(-1.7 * n * ${AREA} / (B.cell * B.cell));
}
fn above(d: u32, x: i32, z: i32) -> f32 {
  if (layer == 0u || x < 0 || z < 0 || x >= ${N} || z >= ${N}) { return 1.0; }
  return light[(((layer + 1u) & 1u) * ${COUNT}u + d) * ${N * N}u + u32(z) * ${N}u + u32(x)];
}
@compute @workgroup_size(8, 8) fn sweep(@builtin(global_invocation_id) id: vec3u) {
  let y = i32(B.dims.y) - 1 - i32(layer);
  let p = vec3f(f32(id.x), 0, f32(id.y));
  var mean = 0.0; var lean = vec3f(0); var sum = 0.0;
  for (var d = 0u; d < ${COUNT}u; d++) {
    let step = DIR[d] / DIR[d].y;
    let q = p + step;
    let f = floor(q.xz); let t = q.xz - f; let i = vec2i(f);
    var l = mix(mix(above(d, i.x, i.y), above(d, i.x + 1, i.y), t.x), mix(above(d, i.x, i.y + 1), above(d, i.x + 1, i.y + 1), t.x), t.y);
    // what reaches this cell, before the cell itself takes its share
    let w = DIR[d].y + 0.15;
    mean += l * w; lean += l * w * DIR[d]; sum += w;
    if (d > 6u) {
      l *= through(vec3i(vec3f(p.x + 0.5 + step.x * 0.33, 0, p.z + 0.5 + step.z * 0.33)) + vec3i(0, y, 0));
      l *= through(vec3i(vec3f(p.x + 0.5 + step.x * 0.67, 0, p.z + 0.5 + step.z * 0.67)) + vec3i(0, y, 0));
    }
    l *= through(vec3i(i32(id.x), y, i32(id.y)));
    light[((layer & 1u) * ${COUNT}u + d) * ${N * N}u + id.y * ${N}u + id.x] = l;
  }
  textureStore(result, vec3i(i32(id.x), y, i32(id.y)), vec4f(lean / sum * 0.5 + 0.5, mean / sum));
}
`

export class Openness {
  readonly texture: GPUTexture
  /** { lo: vec3f, cell: f32, dims: vec3f, on: f32 } */
  readonly box = new Float32Array(8)
  private points?: GPUBuffer
  private total = 0
  private count: GPUBuffer
  private light: GPUBuffer
  private uniforms: GPUBuffer
  private layers: GPUBuffer
  private splat: GPUComputePipeline
  private sweep: GPUComputePipeline
  private main: GPUBindGroupLayout
  private layerGroup: GPUBindGroup

  constructor(private device: GPUDevice) {
    this.texture = device.createTexture({ label: 'openness', size: [N, TALL, N], dimension: '3d', format: 'rgba8unorm', usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING })
    this.count = buffer(device, 'surface count', N * N * TALL * 4)
    this.light = buffer(device, 'light passed down', N * N * COUNT * 2 * 4)
    this.uniforms = buffer(device, 'openness', 64, GPUBufferUsage.UNIFORM)
    const steps = new Uint32Array(64 * TALL)
    for (let i = 0; i < TALL; i++) steps[i * 64] = i
    this.layers = buffer(device, 'layers', steps, GPUBufferUsage.UNIFORM)
    const C = GPUShaderStage.COMPUTE
    this.main = device.createBindGroupLayout({ entries: [
      { binding: 0, visibility: C, buffer: {} },
      { binding: 1, visibility: C, buffer: { type: 'read-only-storage' } }, { binding: 2, visibility: C, buffer: { type: 'read-only-storage' } },
      { binding: 3, visibility: C, buffer: { type: 'storage' } }, { binding: 4, visibility: C, buffer: { type: 'storage' } },
      { binding: 5, visibility: C, storageTexture: { format: 'rgba8unorm', viewDimension: '3d' } },
    ] })
    const one = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: C, buffer: { hasDynamicOffset: true, minBindingSize: 4 } }] })
    this.layerGroup = device.createBindGroup({ layout: one, entries: [{ binding: 0, resource: { buffer: this.layers, size: 16 } }] })
    const layout = device.createPipelineLayout({ bindGroupLayouts: [this.main, one] })
    const module = shader(device, 'openness', code)
    this.splat = device.createComputePipeline({ layout, compute: { module, entryPoint: 'splat' } })
    this.sweep = device.createComputePipeline({ layout, compute: { module, entryPoint: 'sweep' } })
  }

  /** Spreads points over all surfaces that can stand in the way of light. */
  setMeshes(meshes: MeshData[], center: Vec3, radius: number) {
    const random = rng(11)
    let out = new Float32Array(1 << 18)
    let bits = new Uint32Array(out.buffer)
    let n = 0, carry = 0
    const reach = radius * 1.5
    for (const m of meshes) {
      const f = new Float32Array(m.vertices), u = new Uint32Array(m.vertices)
      for (let i = 0; i < m.indices.length; i += 3) {
        const a = m.indices[i] * 8, s = u[a + 5]
        if (((s >> 8) & FLAG.BROKEN) || (s & 255) === MAT.GLASS) continue
        const b = m.indices[i + 1] * 8, c = m.indices[i + 2] * 8, body = u[a + 3]
        const ux = f[b] - f[a], uy = f[b + 1] - f[a + 1], uz = f[b + 2] - f[a + 2]
        const vx = f[c] - f[a], vy = f[c + 1] - f[a + 1], vz = f[c + 2] - f[a + 2]
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
        const area = Math.hypot(nx, ny, nz) / 2
        if (!body && ((f[a + 1] < 0.4 && ny > 0.9 * area * 2) || area > 3000 || Math.abs(f[a] - center[0]) > reach + 30 || Math.abs(f[a + 2] - center[2]) > reach + 30)) continue
        // small triangles share points among them
        carry += area / AREA
        while (carry >= 1) {
          carry--
          let r = random(), t = random()
          if (r + t > 1) { r = 1 - r; t = 1 - t }
          if (n * 4 >= out.length) { const g = new Float32Array(out.length * 2); g.set(out); out = g; bits = new Uint32Array(g.buffer) }
          out[n * 4] = f[a] + ux * r + vx * t
          out[n * 4 + 1] = f[a + 1] + uy * r + vy * t
          out[n * 4 + 2] = f[a + 2] + uz * r + vz * t
          bits[n * 4 + 3] = body
          n++
        }
      }
    }
    this.total = n
    this.points?.destroy()
    this.points = buffer(this.device, 'surface points', out.subarray(0, Math.max(4, n * 4)))
    this.setBounds(center, radius)
  }

  setBounds(center: Vec3, radius: number) {
    const cell = Math.max(0.6, (2 * radius) / N)
    const tall = Math.min(TALL, Math.ceil((center[1] + radius) / cell))
    this.box.set([center[0] - (N * cell) / 2, 0, center[2] - (N * cell) / 2, cell, N, tall, N, 1])
    const d = new Float32Array(8), u = new Uint32Array(d.buffer)
    d.set(this.box.subarray(0, 4))
    u.set([N, tall, N, this.total], 4)
    this.device.queue.writeBuffer(this.uniforms, 0, d)
  }

  /** `cut`: the corners of the box a section has taken away, each followed by 1, or zeros */
  run(enc: GPUCommandEncoder, poses: GPUBuffer, cut: number[], timestampWrites?: GPUComputePassTimestampWrites) {
    if (!this.points) return
    this.device.queue.writeBuffer(this.uniforms, 32, new Float32Array(cut))
    enc.clearBuffer(this.count)
    const pass = enc.beginComputePass({ label: 'openness', timestampWrites })
    pass.setBindGroup(0, this.device.createBindGroup({ layout: this.main, entries: [this.uniforms, poses, this.points, this.count, this.light].map((b, binding) => ({ binding, resource: { buffer: b } as GPUBindingResource })).concat({ binding: 5, resource: this.texture.createView() }) }))
    pass.setBindGroup(1, this.layerGroup, [0])
    pass.setPipeline(this.splat)
    pass.dispatchWorkgroups(Math.ceil(this.total / 128))
    pass.setPipeline(this.sweep)
    for (let i = 0; i < this.box[5]; i++) {
      pass.setBindGroup(1, this.layerGroup, [i * 256])
      pass.dispatchWorkgroups(N / 8, N / 8)
    }
    pass.end()
  }

  destroy() {
    for (const x of [this.texture, this.points, this.count, this.light, this.uniforms, this.layers]) x?.destroy()
  }
}
