// Stand-in for the real scenes: boxes that come down floor by floor, plainly drawn, to judge the dust next to them.
// demo.html?house for the small one. In the console: await run(seconds); await show(time, 'ground'); play().
import { EMITTERS, FPS, type Camera, type DustDomain, type DustTarget, type Flash, type Vec3 } from '../contracts'
import { buffer, openGPU, shader } from '../gpu'
import { add, cameraMatrices, len, lookAt, matMul, mul, norm, ortho, rng } from '../math'
import { DustVolumePainter } from './painter'
import { DustRecorder } from './recorder'
import { DustSim } from './sim'

const house = location.search.includes('house')
const device = await openGPU()
const r = rng(3)

interface Box { half: Vec3; rest: Vec3; pos: Vec3; vel: Vec3; go: number; down: number; hit: boolean; solid: number; floor: number }
const S = house ? { w: 11, d: 9, floors: 2, storey: 3, nx: 8, nz: 6 } : { w: 60, d: 18, floors: 18, storey: 2.8, nx: 14, nz: 5 }
const boxes: Box[] = []
const box = (rest: Vec3, half: Vec3, solid: number, floor: number) => {
  // The collapse runs along the building; the middle goes first.
  const go = (house ? 0.8 : 1.1) + (Math.abs(rest[0] + S.w * 0.12) / S.w) * (house ? 0.5 : 1.7) + r() * 0.12
  const pile = (floor / S.floors) * (house ? 1.1 : 9) * (0.55 + 0.45 * r()) * (1 - 0.5 * Math.abs(rest[0] / S.w))
  boxes.push({ half, rest, pos: [...rest], vel: [0, 0, 0], go, down: pile + half[1], hit: false, solid, floor })
}
const cx = S.w / S.nx
const cz = S.d / S.nz
for (let f = 0; f < S.floors; f++)
  for (let i = 0; i < S.nx; i++)
    for (let k = 0; k < S.nz; k++) {
      const x = (i + 0.5) * cx - S.w / 2
      const z = (k + 0.5) * cz - S.d / 2
      const y = f * S.storey
      const t = house ? 0.1 : 0.14
      box([x, y + S.storey - t, z], [cx / 2 - 0.02, t, cz / 2 - 0.02], cx * cz * 2 * t, f)
      if (k === 0 || k === S.nz - 1) {
        const zz = z + (k ? 1 : -1) * (cz / 2 - 0.1)
        box([x, y + 0.5, zz], [cx / 2 - 0.02, 0.5, 0.1], cx * 0.2, f)
        box([x - cx / 2 + 0.5, y + S.storey / 2 + 0.3, zz], [0.45, S.storey / 2 - 0.5, 0.1], S.storey * 0.15, f)
      }
      if (i === 0 || i === S.nx - 1) box([x + (i ? 1 : -1) * (cx / 2 - 0.1), y + S.storey / 2 - t, z], [0.1, S.storey / 2 - t, cz / 2 - 0.02], cz * S.storey * 0.2, f)
    }

const domain: DustDomain = house
  ? { min: [-28.8, 0, -28.8], cells: [192, 96, 192], cell: 0.3, wind: [0.9, 0, 0.5], albedo: [0.74, 0.62, 0.52] }
  : { min: [-100.8, 0, -100.8], cells: [224, 96, 224], cell: 0.9, wind: [1.6, 0, 0.7] }
const inputs = {
  bodies: boxes.length,
  bodyPos: buffer(device, 'bodyPos', boxes.length * 16),
  bodyVel: buffer(device, 'bodyVel', boxes.length * 16),
  emitters: buffer(device, 'emitters', 16 + EMITTERS * 32),
}

const em = new Float32Array(4 + EMITTERS * 8)
const emU = new Uint32Array(em.buffer)
let count = 0
const emit = (p: Vec3, mass: number, v: Vec3, radius: number) => {
  if (count < EMITTERS) em.set([...p, mass, ...v, radius], 4 + 8 * count)
  count++
}
const poses: Float32Array[] = []
const blasts = [0.5, 0.62, 0.74].flatMap((t, j) =>
  Array.from({ length: house ? 0 : 10 }, (_, i) => ({ t: t + i * 0.02, pos: [((i + 0.5) / 10 - 0.5) * S.w, [1.6, 7.2, 24][j], 0] as Vec3 })))
let total = 0

/** One recorded frame of the collapse, made up but plausible. */
function advance(frame: number) {
  const dt = 1 / FPS
  const t = frame * dt
  count = 0
  const M = house ? 0.05 : 1
  for (const b of blasts)
    if (t >= b.t && t < b.t + 0.16)
      for (const side of [-1, 1])
        for (let k = 0; k < 3; k++)
          emit(add(b.pos, [(r() - 0.5) * 3, (r() - 0.5) * 1.2, side * (S.d / 2 + 0.5)]), 2 * M, [(r() - 0.5) * 9, r() * 5, side * (24 + r() * 18)], 1.1)
  for (const b of boxes) {
    if (t < b.go || b.hit) { if (b.hit) b.vel = [0, 0, 0]; continue }
    b.vel[1] -= 9.81 * (b.floor < 3 && !house ? 0.9 : 0.72) * dt
    b.vel[0] += (r() - 0.5) * 0.5
    b.vel[2] += (r() - 0.5) * 0.7 + Math.sign(b.rest[2]) * 0.05
    b.pos = add(b.pos, mul(b.vel, dt))
    // Floors crack on their way down and shed dust.
    if (r() < 0.1 && b.pos[1] < 16) emit(b.pos, 0.35 * M * b.solid * (0.5 + r()), mul(b.vel, 0.6), Math.min(2, len(b.half) * 0.6))
    if (b.pos[1] < b.down) {
      const v = -b.vel[1]
      b.pos[1] = b.down
      b.hit = true
      const m = 0.12 * v * b.solid * (house ? 0.35 : 1)
      for (let k = 0; k < 4; k++)
        emit(add(b.pos, [(r() - 0.5) * cx, r() * 1.2, (r() - 0.5) * cz]), m / 4, [(r() - 0.5) * 8 + b.rest[0] * 0.05, r() * 3, (r() - 0.5) * 8 + Math.sign(b.rest[2]) * 3], cx * 0.35)
    }
  }
  for (let i = 0; i < Math.min(count, EMITTERS); i++) total += em[4 + 8 * i + 3]
  const pos = new Float32Array(boxes.length * 4)
  const vel = new Float32Array(boxes.length * 4)
  boxes.forEach((b, i) => {
    pos.set([...b.pos, len(b.half)], i * 4)
    vel.set([...b.vel, b.solid], i * 4)
  })
  emU[0] = count
  device.queue.writeBuffer(inputs.bodyPos, 0, pos)
  device.queue.writeBuffer(inputs.bodyVel, 0, vel)
  device.queue.writeBuffer(inputs.emitters, 0, em, 0, 4 + 8 * Math.min(count, EMITTERS))
  poses[frame] = pos
}

const SECONDS = +(new URLSearchParams(location.search).get('s') ?? 22)
let sim = new DustSim(device, domain, inputs)
const recorder = new DustRecorder(device, sim, SECONDS * FPS)
let old: DustVolumePainter | undefined
let painter = new DustVolumePainter(device, recorder.view, domain)
// A changed painter takes over the recording that is already there.
import.meta.hot?.accept('./painter', m => {
  if (!m) return
  old?.destroy()
  old = painter
  painter = new m.DustVolumePainter(device, recorder.view, domain)
  Object.assign(window, { painter, swaps: ((window as { swaps?: number }).swaps ?? 0) + 1 })
})
let done = 0
async function run(seconds: number) {
  const t0 = performance.now()
  const from = done
  while (done < seconds * FPS) {
    advance(done)
    const enc = device.createCommandEncoder()
    sim.step(enc, 1 / FPS)
    recorder.record(enc, done)
    device.queue.submit([enc.finish()])
    done++
    if (done % 3 === 0) await recorder.afterSubmit()
  }
  await recorder.afterSubmit()
  await device.queue.onSubmittedWorkDone()
  return `${done} frames, ${((performance.now() - t0) / (done - from)).toFixed(1)} ms each, ${(total / 1000).toFixed(1)} t of dust, ${(recorder.bytes / 1e6).toFixed(0)} MB`
}

// Drawing
const canvas = document.querySelector('canvas')!
const context = canvas.getContext('webgpu')!
context.configure({ device, format: 'bgra8unorm' })
const sunDir = norm([0.55, 0.62, 0.56])
const sunColor: Vec3 = [5.2, 4.8, 4.2]
const skyColor: Vec3 = [0.42, 0.52, 0.68]
const groundColor: Vec3 = [0.32, 0.3, 0.27]
const R = domain.cells[0] * domain.cell * 0.72
const shadowMatrix = matMul(ortho(-R, R, -R, R, 0, 4 * R), lookAt(mul(sunDir, 2 * R), [0, 0, 0]))
const shadow = device.createTexture({ size: [2048, 2048], format: 'depth32float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING })
const cam = buffer(device, 'camera', 256, GPUBufferUsage.UNIFORM)
const boxBuf = buffer(device, 'boxes', boxes.length * 32)
const SOLID = /* wgsl */ `
struct C { vp: mat4x4f, inv: mat4x4f, sh: mat4x4f, eye: vec3f, a: f32, sun: vec3f, b: f32 }
struct B { p: vec4f, h: vec4f }
@group(0) @binding(0) var<uniform> c: C;
@group(0) @binding(1) var<storage, read> boxes: array<B>;
@group(0) @binding(2) var S: texture_depth_2d;
@group(0) @binding(3) var cmp: sampler_comparison;
@group(0) @binding(4) var L: texture_3d<f32>;
@group(0) @binding(5) var lin: sampler;
struct V { min: vec3f, cell: f32, dims: vec3f, scale: f32 }
@group(0) @binding(6) var<uniform> v: V;
struct O { @builtin(position) at: vec4f, @location(0) w: vec3f, @location(1) @interpolate(flat) n: vec3f, @location(2) @interpolate(flat) i: u32 }
fn corner(vi: u32, ii: u32) -> O {
  let face = vi / 6u; let k = vi % 6u;
  let uv = array<vec2f, 6>(vec2f(-1, -1), vec2f(1, -1), vec2f(1, 1), vec2f(-1, -1), vec2f(1, 1), vec2f(-1, 1))[k];
  let s = select(-1., 1., (face & 1u) == 1u);
  let ax = face / 2u;
  var n = vec3f(0); n[ax] = s;
  var q = vec3f(0); q[ax] = s; q[(ax + 1u) % 3u] = uv.x; q[(ax + 2u) % 3u] = uv.y;
  var o: O;
  if (ii == 0u) { o.w = vec3f(q.x * 900., select(-1., 0., q.y > 0.), q.z * 900.); } else { let b = boxes[ii - 1u]; o.w = b.p.xyz + q * b.h.xyz; }
  o.n = n; o.i = ii;
  return o;
}
@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> O { var o = corner(vi, ii); o.at = c.vp * vec4f(o.w, 1); return o; }
@vertex fn vsShadow(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> @builtin(position) vec4f { return c.sh * vec4f(corner(vi, ii).w, 1); }
struct F { @location(0) color: vec4f, @location(1) depth: f32 }
@fragment fn fs(o: O) -> F {
  let s = c.sh * vec4f(o.w + o.n * .15, 1);
  let uv = s.xy * vec2f(.5, -.5) + .5;
  var lit = 0.;
  for (var i = 0; i < 9; i++) { lit += textureSampleCompareLevel(S, cmp, uv + vec2f(f32(i % 3) - 1., f32(i / 3) - 1.) / 2048., s.z - .0005) / 9.; }
  let q = (o.w - v.min) / (v.dims * v.cell);
  var l = vec4f(1);
  if (all(q > vec3f(0)) && all(q < vec3f(1))) { l = textureSampleLevel(L, lin, q, 0.); }
  if (abs(o.w.y) < .01) { l = textureSampleLevel(L, lin, vec3f(q.x, .005, q.z), 0.); if (any(q.xz < vec2f(0)) || any(q.xz > vec2f(1))) { l = vec4f(1); } }
  var a = vec3f(.52, .49, .45);
  if (o.i == 0u) {
    a = vec3f(.2, .195, .185);
    let g = abs(fract(o.w.xz / 10.) - .5);
    a *= 1. - .12 * f32((i32(floor(o.w.x / 10.)) + i32(floor(o.w.z / 10.))) & 1);
  } else { a *= .75 + .4 * fract(f32(o.i) * .618); }
  let e = vec3f(${sunColor}) * max(dot(o.n, c.sun), 0.) * lit * l.x / 3.1416 + vec3f(${skyColor}) * (.6 + .4 * o.n.y) * l.y + vec3f(${groundColor}) * .3 * (1. - o.n.y) * l.y;
  let dist = length(o.w - c.eye);
  let sky = vec3f(.62, .72, .85);
  return F(vec4f(mix(sky, a * e, exp(-dist / 1500.)), 1), o.at.z);
}
@vertex fn vsSky(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i & 1u) * 4. - 1., f32(i >> 1u) * 4. - 1., 0, 1); }
@fragment fn fsSky(@builtin(position) at: vec4f) -> F {
  let h = c.inv * vec4f(at.x / c.a * 2. - 1., 1. - at.y / c.b * 2., 1, 1);
  let d = normalize(h.xyz / h.w - c.eye);
  let s = max(dot(d, c.sun), 0.);
  return F(vec4f(mix(vec3f(.62, .72, .85), vec3f(.16, .3, .62), pow(max(d.y, 0.), .55)) + vec3f(1., .9, .7) * (pow(s, 300.) * 8. + pow(s, 8.) * .15), 1), 0.);
}`
const m = shader(device, 'demo', SOLID)
const targets: GPUColorTargetState[] = [{ format: 'rgba16float' }, { format: 'r32float' }]
const layout = device.createBindGroupLayout({ entries: [
  { binding: 0, visibility: 3, buffer: { type: 'uniform' } }, { binding: 1, visibility: 1, buffer: { type: 'read-only-storage' } },
  { binding: 2, visibility: 2, texture: { sampleType: 'depth' } }, { binding: 3, visibility: 2, sampler: { type: 'comparison' } },
  { binding: 4, visibility: 2, texture: { viewDimension: '3d' } }, { binding: 5, visibility: 2, sampler: {} }, { binding: 6, visibility: 2, buffer: { type: 'uniform' } },
] })
const shadowLayout = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: 3, buffer: { type: 'uniform' } }, { binding: 1, visibility: 1, buffer: { type: 'read-only-storage' } }] })
const pl = device.createPipelineLayout({ bindGroupLayouts: [layout] })
const solid = device.createRenderPipeline({ layout: pl, vertex: { module: m, entryPoint: 'vs' }, fragment: { module: m, entryPoint: 'fs', targets }, depthStencil: { format: 'depth32float', depthCompare: 'greater', depthWriteEnabled: true } })
const sky = device.createRenderPipeline({ layout: pl, vertex: { module: m, entryPoint: 'vsSky' }, fragment: { module: m, entryPoint: 'fsSky', targets }, depthStencil: { format: 'depth32float', depthCompare: 'always', depthWriteEnabled: false } })
const shadowPipe = device.createRenderPipeline({ layout: device.createPipelineLayout({ bindGroupLayouts: [shadowLayout] }), vertex: { module: m, entryPoint: 'vsShadow' }, depthStencil: { format: 'depth32float', depthCompare: 'less', depthWriteEnabled: true } })
const group = device.createBindGroup({ layout, entries: [{ buffer: cam }, { buffer: boxBuf }, shadow.createView(), device.createSampler({ compare: 'less-equal', magFilter: 'linear', minFilter: 'linear' }), recorder.view.light, device.createSampler({ magFilter: 'linear', minFilter: 'linear' }), { buffer: recorder.view.uniforms }].map((resource, binding) => ({ binding, resource })) })
const shadowGroup = device.createBindGroup({ layout: shadowLayout, entries: [{ buffer: cam }, { buffer: boxBuf }].map((resource, binding) => ({ binding, resource })) })
const tm = shader(device, 'tone', /* wgsl */ `
@group(0) @binding(0) var t: texture_2d<f32>;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i & 1u) * 4. - 1., f32(i >> 1u) * 4. - 1., 0, 1); }
@fragment fn fs(@builtin(position) p: vec4f) -> @location(0) vec4f {
  let x = textureLoad(t, vec2i(p.xy), 0).rgb * .95;
  let y = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14);
  return vec4f(pow(saturate(y), vec3f(1. / 2.2)), 1);
}`)
const tone = device.createRenderPipeline({ layout: 'auto', vertex: { module: tm }, fragment: { module: tm, targets: [{ format: 'bgra8unorm' }] } })

const V = house
  ? { ground: { eye: [17, 1.7, 21], target: [0, 2.6, 0], fov: 0.8 }, air: { eye: [26, 22, 30], target: [0, 1, 0], fov: 0.7 }, near: { eye: [9, 1.6, 11], target: [0, 3, 0], fov: 1 }, far: { eye: [-60, 6, 70], target: [0, 4, 0], fov: 0.4 }, sun: { eye: [-22, 3, -21], target: [0, 4, 0], fov: 0.8 }, top: { eye: [1, 70, 1], target: [0, 0, 0], fov: 0.8 } }
  : { ground: { eye: [70, 1.8, 105], target: [0, 20, 0], fov: 0.85 }, air: { eye: [120, 95, 130], target: [0, 12, 0], fov: 0.75 }, near: { eye: [28, 1.7, 48], target: [-4, 14, 0], fov: 1 }, far: { eye: [-260, 30, 300], target: [0, 22, 0], fov: 0.42 }, sun: { eye: [-90, 6, -95], target: [0, 20, 0], fov: 0.8 }, top: { eye: [1, 260, 1], target: [0, 0, 0], fov: 0.8 } }
const views = V as Record<string, unknown> as Record<string, Camera>
const none = (format: GPUTextureFormat, sampleCount: number) => device.createTexture({ size: [1, 1], format, sampleCount, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING }).createView()
const behind = { color: none('rgba16float', 1), depth: none('depth32float', 4) }
let screen: { w: number; h: number; color: GPUTexture; depth: GPUTexture; z: GPUTexture } | undefined
let dusty = true
function draw(time: number, camera: Camera, scale = devicePixelRatio) {
  const w = Math.round(innerWidth * scale)
  const h = Math.round(innerHeight * scale)
  if (screen?.w !== w || screen.h !== h) {
    if (screen) for (const t of [screen.color, screen.depth, screen.z]) t.destroy()
    canvas.width = w
    canvas.height = h
    const tex = (format: GPUTextureFormat) => device.createTexture({ size: [w, h], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC })
    screen = { w, h, color: tex('rgba16float'), depth: tex('r32float'), z: tex('depth32float') }
  }
  const M = cameraMatrices(camera, w / h)
  device.queue.writeBuffer(cam, 0, new Float32Array([...M.viewProj, ...M.invViewProj, ...shadowMatrix, ...camera.eye, w, ...sunDir, h]))
  const f = Math.min(Math.max(time * FPS, 0), done - 1)
  const a = poses[Math.floor(f)], b = poses[Math.min(Math.floor(f) + 1, done - 1)], k = f % 1
  const data = new Float32Array(boxes.length * 8)
  boxes.forEach((q, i) => {
    for (let c = 0; c < 3; c++) data[i * 8 + c] = a[i * 4 + c] * (1 - k) + b[i * 4 + c] * k
    data.set(q.half, i * 8 + 4)
  })
  device.queue.writeBuffer(boxBuf, 0, data)
  const flashes: Flash[] = blasts.filter(q => time >= q.t && time < q.t + 0.09).map(q => ({ pos: q.pos, strength: 1 - (time - q.t) / 0.09 }))
  const enc = device.createCommandEncoder()
  recorder.seek(enc, f, sunDir)
  const s = enc.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: shadow.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' } })
  s.setPipeline(shadowPipe)
  s.setBindGroup(0, shadowGroup)
  s.draw(36, boxes.length, 0, 1)
  s.end()
  const p = enc.beginRenderPass({ colorAttachments: [
    { view: screen.color.createView(), loadOp: 'clear', storeOp: 'store' }, { view: screen.depth.createView(), loadOp: 'clear', storeOp: 'store' },
  ], depthStencilAttachment: { view: screen.z.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' } })
  p.setBindGroup(0, group)
  p.setPipeline(sky)
  p.draw(3)
  p.setPipeline(solid)
  p.draw(36, boxes.length + 1)
  p.end()
  const target: DustTarget = { color: screen.color.createView(), depth: screen.depth.createView(), behind, width: w, height: h, camera, matrices: M, sunDir, sunColor, skyColor, groundColor, shadow: { map: shadow.createView(), matrix: shadowMatrix }, flashes }
  if (dusty) painter.draw(enc, target)
  const o = enc.beginRenderPass({ colorAttachments: [{ view: context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store' }] })
  o.setPipeline(tone)
  o.setBindGroup(0, device.createBindGroup({ layout: tone.getBindGroupLayout(0), entries: [{ binding: 0, resource: screen.color.createView() }] }))
  o.draw(3)
  o.end()
  device.queue.submit([enc.finish()])
}

const show = async (time: number, view: string | Camera = 'ground', scale?: number) => {
  draw(time, typeof view === 'string' ? views[view] : view, scale)
  await device.queue.onSubmittedWorkDone()
  await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)))
}
/** Several moments and views side by side, laid over the page. sheet() removes it. */
async function sheet(times: number[] = [], names: (string | Camera)[] = ['ground'], columns = times.length) {
  document.querySelector('#sheet')?.remove()
  if (!times.length) return
  const n = times.length * names.length
  const rows = Math.ceil(n / columns)
  const w = Math.floor(innerWidth / columns)
  const h = Math.floor(innerHeight / rows)
  const c = Object.assign(document.createElement('canvas'), { id: 'sheet', width: w * columns, height: h * rows })
  c.style.cssText = 'position:fixed;inset:0;background:#000'
  const g = c.getContext('2d')!
  let i = 0
  for (const v of names)
    for (const t of times) {
      draw(t, typeof v === 'string' ? views[v] : v)
      // Tiles are filled to their shape, so choose rows and columns near the shape of the window.
      const a = Math.min(canvas.width / w, canvas.height / h)
      g.drawImage(canvas, (canvas.width - w * a) / 2, (canvas.height - h * a) / 2, w * a, h * a, (i % columns) * w, Math.floor(i / columns) * h, w - 2, h - 2)
      g.fillStyle = '#fff'
      g.font = '14px sans-serif'
      g.fillText(`${t} s`, (i % columns) * w + 6, Math.floor(i / columns) * h + 16)
      i++
      await device.queue.onSubmittedWorkDone()
    }
  document.body.append(c)
}
/** GPU milliseconds from the first pass to the last that f encodes, best and median of n. */
async function gpu(n: number, f: (enc: GPUCommandEncoder) => void) {
  const q = device.createQuerySet({ type: 'timestamp', count: 32 })
  const buf = device.createBuffer({ size: 256, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC })
  const all: number[] = []
  for (let i = 0; i < n; i++) {
    const enc = device.createCommandEncoder()
    let used = 0
    for (const name of ['beginComputePass', 'beginRenderPass'] as const) {
      const real = (enc[name] as (d: object) => never).bind(enc)
      ;(enc as unknown as Record<string, unknown>)[name] = (d: object) =>
        real({ ...d, timestampWrites: { querySet: q, beginningOfPassWriteIndex: used++, endOfPassWriteIndex: used++ } })
    }
    f(enc)
    enc.resolveQuerySet(q, 0, used, buf, 0)
    const out = device.createBuffer({ size: 256, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })
    enc.copyBufferToBuffer(buf, 0, out, 0, 256)
    device.queue.submit([enc.finish()])
    await recorder.afterSubmit()
    await out.mapAsync(GPUMapMode.READ)
    const t = [...new BigUint64Array(out.getMappedRange()).slice(0, used)].map(Number)
    all.push((Math.max(...t) - Math.min(...t)) / 1e6)
    out.destroy()
  }
  all.sort((x, y) => x - y)
  return `${all[0].toFixed(2)} (median ${all[n >> 1].toFixed(2)})`
}
async function cost(time: number, view = 'ground', w = 2880) {
  await show(time, view, w / innerWidth)
  const { w: width, h: height, color, depth } = screen!
  const camera = views[view]
  const target: DustTarget = { color: color.createView(), depth: depth.createView(), behind, width, height, camera, matrices: cameraMatrices(camera, width / height), sunDir, sunColor, skyColor, groundColor, shadow: { map: shadow.createView(), matrix: shadowMatrix }, flashes: [] }
  const seek = await gpu(12, e => recorder.seek(e, time * FPS + 0.5, sunDir))
  return `${view} ${time} s, ${width} x ${height}: seek ${seek} ms, draw ${await gpu(30, e => painter.draw(e, target))} ms`
}
/** The painter before the last change against the present one, taking turns, so that other work on the GPU hits both. */
async function versus(time: number, view = 'air', n = 25) {
  await show(time, view, 2880 / innerWidth)
  const { w: width, h: height, color, depth } = screen!
  const camera = views[view]
  const target: DustTarget = { color: color.createView(), depth: depth.createView(), behind, width, height, camera, matrices: cameraMatrices(camera, width / height), sunDir, sunColor, skyColor, groundColor, shadow: { map: shadow.createView(), matrix: shadowMatrix }, flashes: [] }
  const a: number[] = [], b: number[] = []
  for (let i = 0; i < n; i++) {
    a.push(parseFloat(await gpu(1, e => old!.draw(e, target))))
    b.push(parseFloat(await gpu(1, e => painter.draw(e, target))))
  }
  const f = (x: number[]) => { x.sort((p, q) => p - q); return `${x[0]} (median ${x[n >> 1]})` }
  return `${view} ${time} s: old ${f(a)} ms, new ${f(b)} ms`
}
const small = new OffscreenCanvas(720, 450)
const pixels = async (time: number, view: string | Camera) => {
  draw(time, typeof view === 'string' ? views[view] : view)
  const g = small.getContext('2d', { willReadFrequently: true })!
  g.drawImage(canvas, 0, 0, 720, 450)
  return g.getImageData(0, 0, 720, 450).data
}
const apart = (a: Uint8ClampedArray, b: Uint8ClampedArray) => {
  let s = 0
  for (let i = 0; i < a.length; i += 4) s += Math.abs(a[i] - b[i])
  return s / (a.length / 4)
}
/** Change from picture to picture in slow motion; a pop or flicker sticks out. Then the same moment reached by
 *  playing, jumping and going backwards, which must not differ at all. */
async function motion(t0: number, view: string | Camera = 'ground', n = 48, dt = 1 / 240) {
  const out: number[] = []
  let last = await pixels(t0, view)
  for (let i = 1; i <= n; i++) {
    const p = await pixels(t0 + i * dt, view)
    out.push(apart(p, last))
    last = p
  }
  const t = t0 + n * dt
  await pixels(t + 3, view)
  const jump = apart(await pixels(t, view), last)
  await pixels(t + dt, view)
  const back = apart(await pixels(t, view), last)
  return `${out.map(x => x.toFixed(2)).join(' ')} | jump ${jump} back ${back}`
}
/** A piece of the 2880 pixel picture at its true size, for judging sharpness. */
async function crop(time: number, view: string | Camera, x = 0.35, y = 0.5) {
  document.querySelector('#sheet')?.remove()
  draw(time, typeof view === 'string' ? views[view] : view, 2880 / innerWidth)
  const c = Object.assign(document.createElement('canvas'), { id: 'sheet', width: innerWidth, height: innerHeight })
  c.style.cssText = 'position:fixed;inset:0'
  c.getContext('2d')!.drawImage(canvas, canvas.width * x, canvas.height * y, innerWidth, innerHeight, 0, 0, innerWidth, innerHeight)
  document.body.append(c)
  await device.queue.onSubmittedWorkDone()
}
/** Spread of the values in the detail pattern. */
async function spread() {
  const t = (painter as unknown as { detail: GPUTexture }).detail
  const b = device.createBuffer({ size: 256 * 128 * 128, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ })
  const enc = device.createCommandEncoder()
  enc.copyTextureToBuffer({ texture: t }, { buffer: b, bytesPerRow: 256, rowsPerImage: 128 }, [128, 128, 128])
  device.queue.submit([enc.finish()])
  await b.mapAsync(GPUMapMode.READ)
  const a = new Uint8Array(b.getMappedRange()).filter((_, i) => i % 256 < 128).sort()
  const mean = a.reduce((x, y) => x + y, 0) / a.length / 255
  return `mean ${mean.toFixed(3)}, ` + [2, 10, 50, 90, 98].map(q => `${q} %: ${(a[Math.floor((a.length * q) / 100)] / 255).toFixed(2)}`).join(', ')
}
/** Mean and largest value of the picture before tone mapping, for counting things in shaders. */
async function mean() {
  const { w, h, color } = screen!
  const row = Math.ceil((w * 8) / 256) * 256
  const b = device.createBuffer({ size: row * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ })
  const enc = device.createCommandEncoder()
  enc.copyTextureToBuffer({ texture: color }, { buffer: b, bytesPerRow: row }, [w, h])
  device.queue.submit([enc.finish()])
  await b.mapAsync(GPUMapMode.READ)
  const a = new Uint16Array(b.getMappedRange())
  const f = (x: number) => (x >> 10 & 31 ? 2 ** ((x >> 10 & 31) - 15) * (1 + (x & 1023) / 1024) : (x & 1023) * 2 ** -24)
  const sum = [0, 0, 0], top = [0, 0, 0]
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) {
    const v = f(a[(y * row) / 2 + x * 4 + c])
    sum[c] += v
    if (v > top[c]) top[c] = v
  }
  b.destroy()
  return sum.map((s, c) => `${(s / w / h).toFixed(3)} (max ${top[c].toFixed(0)})`).join('  ')
}
const stepCost = (n = 20) => gpu(n, e => {
  advance(done)
  sim.step(e, 1 / FPS)
  recorder.record(e, done++)
})
let playing = 0
function play(view = 'ground', speed = 1) {
  cancelAnimationFrame(playing)
  const t0 = performance.now()
  const tick = () => {
    draw(((performance.now() - t0) / 1000 * speed) % (done / FPS), views[view])
    playing = requestAnimationFrame(tick)
  }
  tick()
}
Object.assign(window, { get done() { return done }, run, show, sheet, mean, spread, crop, motion, versus, cost, stepCost, play, views, painter, recorder, sim, device, dust: (on: boolean) => (dusty = on) })
