import { Builder, type Built } from '../build/builder'
import { FPS, VERTEX_LAYOUT, type Camera, type Vec3 } from '../contracts'
import { buffer, openGPU, readBuffer, shader } from '../gpu'
import { cameraMatrices } from '../math'
import { STUFF } from '../build/stuff'
import { city, hillside, industry, suburb } from '../props'
import { SCENES } from '../scenes'
import { razes } from '../scenes/scene'
import { Ears, Solver, Tape, type SolverOptions } from './solver'

const code = /* wgsl */ `
struct Pose { pos: vec3f, coat: f32, q: vec4f }
@group(0) @binding(0) var<uniform> vp: mat4x4f;
@group(0) @binding(1) var<storage, read> poses: array<Pose>;
struct V { @builtin(position) p: vec4f, @location(0) n: vec3f, @location(1) c: vec3f }
@vertex fn vs(@location(0) p: vec3f, @location(1) b: u32, @location(2) n: vec4f, @location(3) s: vec4u, @location(4) t: vec4f) -> V {
  let P = poses[b];
  let r = p + 2.0 * cross(P.q.xyz, cross(P.q.xyz, p) + P.q.w * p);
  let m = n.xyz + 2.0 * cross(P.q.xyz, cross(P.q.xyz, n.xyz) + P.q.w * n.xyz);
  return V(vp * vec4f(P.pos + r, 1), m, t.rgb * select(1.0, 0.75, (s.y & 1u) == 1u) * mix(0.9, 1.1, f32(s.w) / 255.0));
}
@fragment fn fs(v: V) -> @location(0) vec4f {
  let n = normalize(v.n);
  return vec4f(v.c * (0.35 + 0.65 * max(0.0, dot(n, normalize(vec3f(0.5, 0.8, 0.6)))) + 0.1 * n.x), 1);
}`

const q = new URLSearchParams(location.search)
const scenes: Record<string, () => { built: Built; options: SolverOptions; cam: Camera }> = {
  frame() {
    const b = new Builder(3)
    for (const x of [-3, 3]) for (const z of [-3, 3]) {
      b.block([x, -0.3, z], [0.4, 0.3, 0.4], 'concrete', {}, undefined, true)
      b.panel({ at: [x - 0.25, 0, z], u: [0, 1, 0], v: [1, 0, 0], size: [3, 0.5, 0.5], stuff: 'concrete', grain: 0.8, body: c => (x > 0 ? { blast: [(c[2] * 3) % 5, 1, 0, 1] } : undefined) })
    }
    b.panel({ at: [-4, 3.1, 4], u: [1, 0, 0], v: [0, 0, -1], size: [8, 8, 0.2], stuff: 'concrete', grain: 1, rebar: true })
    b.panel({ at: [-4, 3.2, 3.9], u: [1, 0, 0], v: [0, 1, 0], size: [8, 3, 0.2], stuff: 'brick', grain: 1, bricks: { length: 0.25, height: 0.0833 }, holes: [[2, 1, 3.5, 2.5]] })
    return { built: b.finish(), options: {}, cam: { eye: [12, 7, 14], target: [0, 2.5, 0], fov: 0.8 } }
  },
  drop() {
    const b = new Builder(3)
    b.panel({ at: [-4, 20, 4], u: [1, 0, 0], v: [0, 0, -1], size: [8, 8, 0.2], stuff: 'concrete', grain: 1, rebar: true })
    b.panel({ at: [-4, 20.1, 3.9], u: [1, 0, 0], v: [0, 1, 0], size: [8, 3, 0.2], stuff: 'concrete', grain: 1 })
    return { built: b.finish(), options: {}, cam: { eye: [22, 7, 24], target: [0, 7, 0], fov: 0.8 } }
  },
}

const canvas = document.querySelector('canvas')!
const device = await openGPU()
const format = navigator.gpu.getPreferredCanvasFormat()
const ctx = canvas.getContext('webgpu')!
ctx.configure({ device, format })
canvas.width = innerWidth
canvas.height = innerHeight
const module = shader(device, 'lab', code)
const pipeline = device.createRenderPipeline({
  layout: 'auto', vertex: { module, buffers: [VERTEX_LAYOUT] }, fragment: { module, targets: [{ format }] },
  primitive: { cullMode: 'back' }, depthStencil: { format: 'depth32float', depthCompare: 'greater', depthWriteEnabled: true },
})
const depth = device.createTexture({ size: [canvas.width, canvas.height], format: 'depth32float', usage: GPUTextureUsage.RENDER_ATTACHMENT }).createView()
const uni = buffer(device, 'vp', 64, GPUBufferUsage.UNIFORM)

const t0 = performance.now()
const id = q.get('scene') ?? 'frame'
const real = SCENES.find(x => x.id === id)
const model = real?.build(+(q.get('q') ?? 1), q.get('pattern') ?? undefined)
const s = real && model ? { built: model.built, options: { ...real.solver(model), colliders: { city, hillside, industry, suburb }[real.place.kind]({ clear: real.place.clear, razed: razes(real, q.get('pattern') ?? undefined) }).colliders }, cam: Object.values(real.views)[0] } : scenes[id]()
const buildMs = performance.now() - t0
// ?late=60: the charges wait, so that one can see whether the building stands by itself; ?calm=, ?eject=, ?quiet=
const late = +(q.get('late') ?? 0)
if (late) for (let i = 0; i < s.built.count; i++) s.built.blast[i * 4 + 3] += late
for (const k of ['calm', 'eject', 'quiet'] as const) if (q.has(k)) s.options[k] = +q.get(k)!
const solver = new Solver(device, s.built, { ...s.options, define: { ...s.options.define, ...Object.fromEntries([...q].filter(([k]) => /^[A-Z_]+$/.test(k)).map(([k, v]) => [k, +v])) }, substeps: +(q.get('sub') ?? s.options.substeps ?? 8), iterations: +(q.get('it') ?? s.options.iterations ?? 5) })
const seconds = +(q.get('seconds') ?? real?.seconds ?? 12)
const tape = new Tape(device, s.built.count, seconds * FPS)
const ears = new Ears(device, s.built, seconds * FPS, [])
const mesh = s.built.mesh
const vb = buffer(device, 'v', mesh.vertices, GPUBufferUsage.VERTEX)
const ib = buffer(device, 'i', mesh.indices, GPUBufferUsage.INDEX)
let cam = s.cam

async function run(frames: number) {
  const t = performance.now()
  for (let k = 0; k < frames && tape.recorded < seconds * FPS; k++) {
    const enc = device.createCommandEncoder()
    solver.frame(enc)
    const f = tape.recorded
    tape.record(enc, solver.tape, f)
    const done = ears.listen(enc, solver.stats, f)
    device.queue.submit([enc.finish()])
    done()
    if (k % 3 === 2) await device.queue.onSubmittedWorkDone()
  }
  await device.queue.onSubmittedWorkDone()
  return { ms: Math.round((performance.now() - t) / frames), broken: ears.broken, bonds: s.built.bondCount }
}
async function profile() {
  const set = device.createQuerySet({ type: 'timestamp', count: 1024 })
  solver.profile = { set, names: [] }
  const enc = device.createCommandEncoder()
  solver.frame(enc)
  const f = tape.recorded
  tape.record(enc, solver.tape, f)
  const out = buffer(device, 'q', 1024 * 8, GPUBufferUsage.QUERY_RESOLVE)
  enc.resolveQuerySet(set, 0, 1024, out, 0)
  device.queue.submit([enc.finish()])
  const t = new BigUint64Array(await readBuffer(device, out))
  const sum: Record<string, number> = {}
  solver.profile.names.forEach((n, i) => (sum[n] = (sum[n] ?? 0) + Number(t[i * 2 + 1] - t[i * 2]) / 1e6))
  solver.profile = undefined
  const live = new Uint32Array(await readBuffer(device, solver.raw.live, 0, 16))[3]
  return { live, ...Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, +v.toFixed(1)])) }
}
async function settle(n = s.options.settle) {
  const t = performance.now()
  await solver.settle(n)
  return Math.round(performance.now() - t)
}
/** how far things have moved from where they were built, and how fast they are */
async function probe() {
  const d = new Float32Array(await readBuffer(device, solver.raw.dyn))
  const k = new Float32Array(await readBuffer(device, solver.raw.kin))
  const B = s.built
  let sag = 0, vmax = 0, nan = 0, vsum = 0, low = 1e9, top = 0, topx = 0
  const vs: number[] = []
  let asleep = 0
  for (let i = 1; i < B.count; i++) {
    if (!B.mass[i]) continue
    const y = d[i * 16 + 1]
    if (!(Math.abs(y) < 1e6)) { nan++; continue }
    if (y < -50) continue // blown into fragments, or a fragment to come
    sag = Math.max(sag, B.com[i * 4 + 1] - y)
    low = Math.min(low, y)
    if (y > top) { top = y; topx = d[i * 16] }
    const v = Math.hypot(k[i * 28 + 8], k[i * 28 + 9], k[i * 28 + 10])
    vmax = Math.max(vmax, v)
    vs.push(v)
    if (d[i * 16 + 11] > 1.5) asleep++
    vsum += v
  }
  vs.sort((a, b) => a - b)
  const p = (x: number) => +vs[Math.floor((vs.length - 1) * x)].toFixed(3)
  return { asleep: +(asleep / vs.length).toFixed(3), v50: p(0.5), v90: p(0.9), v99: p(0.99), sag: +sag.toFixed(4), vmax: +vmax.toFixed(3), vmean: +(vsum / B.count).toFixed(4), nan, low: +low.toFixed(2), top: +top.toFixed(2), topx: +topx.toFixed(1) }
}
/** the least each kind of pass took in n frames: closest to the truth on a busy machine */
async function fastest(n = 10) {
  const out: Record<string, number> = {}
  for (let k = 0; k < n; k++) for (const [a, b] of Object.entries(await profile())) out[a] = Math.min(out[a] ?? 1e9, b as number)
  return out
}
/** how deep corners sit inside other pieces: share of all corners deeper than 1, 3 and 10 cm, and the worst */
async function overlap() {
  const d = new Float32Array(await readBuffer(device, solver.raw.dyn))
  const D = new Float32Array(await readBuffer(device, solver.raw.bondD))
  const B = s.built
  const cell = 1.5
  const cells = new Map<string, number[]>()
  const key = (x: number, y: number, z: number) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`
  for (let i = 1; i < B.count; i++) {
    const r = B.com[i * 4 + 3], [x, y, z] = d.subarray(i * 16, i * 16 + 3)
    for (let a = Math.floor((x - r) / cell); a <= Math.floor((x + r) / cell); a++)
      for (let b = Math.floor((y - r) / cell); b <= Math.floor((y + r) / cell); b++)
        for (let c = Math.floor((z - r) / cell); c <= Math.floor((z + r) / cell); c++) {
          const k = `${a},${b},${c}`
          const l = cells.get(k)
          if (l) l.push(i); else cells.set(k, [i])
        }
  }
  const held = new Set<number>()
  for (let b = 0; b < B.bondCount; b++) if (D[b * 16 + 3] < 1.5) held.add(B.bondBodies[b * 2] * 65536 + B.bondBodies[b * 2 + 1]).add(B.bondBodies[b * 2 + 1] * 65536 + B.bondBodies[b * 2])
  const rot = (q: Float32Array, v: number[], s: number) => {
    const [x, y, z, w] = [q[0] * s, q[1] * s, q[2] * s, q[3]]
    const t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]
    return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]
  }
  // a piece whose fragments have just taken over is gone in the next step
  const over = new Set<number>()
  for (let i = 1; i < B.count; i++) if (B.from[i] && d[i * 16 + 3] > 0) over.add(B.from[i])
  const deep = [0, 0, 0]
  let n = 0, worst = 0, under = 0
  for (let i = 1; i < B.count; i += 3) {
    if (!B.mass[i] || d[i * 16 + 1] < -50 || over.has(i)) continue
    for (let p = B.pointStart[i]; p < B.pointStart[i + 1]; p++) {
      const w = rot(d.subarray(i * 16 + 4, i * 16 + 8), [...B.points.subarray(p * 4, p * 4 + 3)], 1).map((v, k) => v + d[i * 16 + k])
      n++
      if (w[1] < -0.03) under++
      let most = 0
      for (const o of cells.get(key(w[0], w[1], w[2])) ?? []) {
        if (o === i || over.has(o) || held.has(i * 65536 + o)) continue
        const l = rot(d.subarray(o * 16 + 4, o * 16 + 8), w.map((v, k) => v - d[o * 16 + k]), -1)
        let far = -1e9
        for (let f = B.planeStart[o]; f < B.planeStart[o + 1] && far < 0; f++) far = Math.max(far, B.planes[f * 4] * l[0] + B.planes[f * 4 + 1] * l[1] + B.planes[f * 4 + 2] * l[2] - B.planes[f * 4 + 3])
        if (far < 0 && far > -1e8) most = Math.max(most, -far)
      }
      if (most > 0.01) deep[0]++
      if (most > 0.03) deep[1]++
      if (most > 0.1) deep[2]++
      worst = Math.max(worst, most)
    }
  }
  return { corners: n, over1cm: +((deep[0] / n) * 100).toFixed(2), over3cm: +((deep[1] / n) * 100).toFixed(2), over10cm: +((deep[2] / n) * 100).toFixed(2), worst: +worst.toFixed(2), under }
}
/** what the bonds use of their strength at rest, by kind */
async function stress() {
  const D = new Float32Array(await readBuffer(device, solver.raw.bondD))
  const B = s.built
  const by: Record<string, { u: number[]; broken: number; cracked: number }> = {}
  for (let i = 0; i < B.bondCount; i++) {
    const info = B.bondStuff[i]
    const e = (by[STUFF[info & 255].name + (info & 256 ? ' joint' : '')] ??= { u: [], broken: 0, cracked: 0 })
    e.u.push(D[i * 16 + 15])
    if (D[i * 16 + 3] > 1.5) e.broken++
    else if (D[i * 16 + 3] > 0.5) e.cracked++
  }
  return Object.entries(by).map(([k, e]) => {
    e.u.sort((a, b) => a - b)
    const p = (x: number) => +e.u[Math.floor((e.u.length - 1) * x)].toFixed(3)
    return `${k}: n ${e.u.length} use at rest median ${p(0.5)} p90 ${p(0.9)} p99 ${p(0.99)} max ${p(1)}, cracked ${e.cracked}, broken ${e.broken}`
  }).join(' | ')
}
function draw(time: number, c: Camera = cam) {
  cam = c
  const enc = device.createCommandEncoder()
  tape.seek(enc, time * FPS)
  device.queue.writeBuffer(uni, 0, cameraMatrices(c, canvas.width / canvas.height).viewProj as Float32Array<ArrayBuffer>)
  const p = enc.beginRenderPass({
    colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0.6, 0.66, 0.72, 1] }],
    depthStencilAttachment: { view: depth, depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'discard' },
  })
  p.setPipeline(pipeline)
  p.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: uni } }, { binding: 1, resource: { buffer: tape.poses } }] }))
  p.setVertexBuffer(0, vb)
  p.setIndexBuffer(ib, 'uint32')
  p.drawIndexed(mesh.indices.length)
  p.end()
  device.queue.submit([enc.finish()])
  return device.queue.onSubmittedWorkDone()
}
const B = s.built
const info = { build: Math.round(buildMs), bodies: B.count, bonds: B.bondCount, colors: B.colorStart.length - 1, points: B.pointStart[B.count], planes: B.planeStart[B.count], tris: mesh.indices.length / 3, verts: mesh.vertices.byteLength / 32, mass: Math.round(B.mass.reduce((a, b) => a + b, 0) / 1000), tape: Math.round(tape.bytes / 1e6), reach: +Math.max(...Array.from({ length: B.count }, (_, i) => B.com[i * 4 + 3])).toFixed(2) }
Object.assign(window, { lab: { overlap, fastest, profile, stress, run, settle, probe, draw, info, ears, solver, built: B, device, readBuffer, at: (eye: Vec3, target: Vec3, fov = 0.8) => ({ eye, target, fov }) } })
