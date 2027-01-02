import type { Built } from '../build/builder'
import { FPS, POSE_STRIDE, type Hit, type SoundTrack } from '../contracts'
import { buffer, shader } from '../gpu'
import { GROWTH } from '../scenes/growth'
import { sounds } from './solver'

const code = /* wgsl */ `
struct Pose { pos: vec3f, coat: f32, q: vec4f }
struct Way { pivot: vec3f, start: f32, off: vec3f, lasts: f32, home: vec3f, spin: f32 }
@group(0) @binding(0) var<uniform> time: vec4f;
@group(0) @binding(1) var<storage, read> ways: array<Way>;
@group(0) @binding(2) var<storage, read_write> poses: array<Pose>;
@compute @workgroup_size(64) fn grow(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= arrayLength(&ways)) { return; }
  let w = ways[i];
  if (i == 0u) { poses[i] = Pose(vec3f(0), 0, vec4f(0, 0, 0, 1)); return; }
  let t = clamp((time.x - w.start) / w.lasts, 0.0, 1.0);
  // below zero the coat of dust says how large the piece is, see shaders.ts
  if (t <= 0.0) { poses[i] = Pose(vec3f(0, -63, 0), -2.0, vec4f(0, 0, 0, 1)); return; }
  if (t >= 1.0) { poses[i] = Pose(w.home, 0, vec4f(0, 0, 0, 1)); return; }
  let u = 1.0 - t; let left = u * u * u;
  if (w.spin == 0.0) {
    let size = 1.0 - u * u * (2.2 * u - 1.2); // a little too large before it is right
    poses[i] = Pose(w.pivot + (w.home - w.pivot) * size + w.off * left, size - 2.0, vec4f(0, 0, 0, 1));
    return;
  }
  let a = normalize(vec3f(sin(f32(i) * 1.7), 0.4, cos(f32(i) * 2.9))); let h = w.spin * left * 0.5;
  poses[i] = Pose(w.home + w.off * left, smoothstep(0.0, 0.5, t) - 2.0, vec4f(a * sin(h), cos(h)));
}
`

/** A building that puts itself up. Where its pieces are follows from the time alone, so that nothing has to be simulated. */
export class Growth {
  private pipeline: GPUComputePipeline
  private time: GPUBuffer
  private ways: GPUBuffer
  private group: GPUBindGroup

  constructor(private device: GPUDevice, private built: Built, private plan: Float32Array<ArrayBuffer>, poses: GPUBuffer) {
    if (poses.size < built.count * POSE_STRIDE) throw new Error('Too few poses')
    this.time = buffer(device, 'growth, time', 16, GPUBufferUsage.UNIFORM)
    this.ways = buffer(device, 'growth', plan)
    this.pipeline = device.createComputePipeline({ layout: 'auto', compute: { module: shader(device, 'growth', code), entryPoint: 'grow' } })
    this.group = device.createBindGroup({ layout: this.pipeline.getBindGroupLayout(0), entries: [this.time, this.ways, poses].map((b, binding) => ({ binding, resource: { buffer: b } })) })
  }

  seek(enc: GPUCommandEncoder, time: number) {
    this.device.queue.writeBuffer(this.time, 0, new Float32Array([time, 0, 0, 0]))
    const pass = enc.beginComputePass({ label: 'growth' })
    pass.setPipeline(this.pipeline)
    pass.setBindGroup(0, this.group)
    pass.dispatchWorkgroups(Math.ceil(this.built.count / 64))
    pass.end()
  }

  /** A knock for what comes to its place, the heaviest few of each moment. */
  knocks(track: SoundTrack) {
    const { plan, built: { count, mass, stuff, host } } = this, all: Hit[][] = track.hits.map(() => [])
    for (let i = 1; i < count; i++) {
      const o = i * GROWTH, frame = Math.round((plan[o + 3] + plan[o + 7] * 0.75) * FPS)
      if (host[i] || frame >= all.length) continue
      const kg = mass[i] || 40
      all[frame].push({ pos: [plan[o + 8], plan[o + 9], plan[o + 10]], energy: 0.03 * Math.sqrt(kg), mass: kg, kind: sounds[stuff[i]] })
    }
    all.forEach((list, f) => {
      const kinds = new Set<string>()
      track.hits[f] = list.sort((a, b) => b.energy - a.energy).filter(h => !kinds.has(h.kind) && kinds.add(h.kind)).slice(0, 2)
      track.center.set([0, 6, -4], f * 3)
    })
  }

  destroy() { this.time.destroy(); this.ways.destroy() }
}
