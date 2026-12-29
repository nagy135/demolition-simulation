// Stand-in building for testing the renderer on its own. window.shoot(options) draws one picture.
import { EMITTERS, FLAG, MAT, POSE_STRIDE, type Camera, type Chips, type Flash, type Look, type MeshData, type Vec3 } from '../contracts'
import { buffer, openGPU } from '../gpu'
import { add, norm, rng } from '../math'
import { MeshWriter, type Surface } from '../mesh'
import { Renderer } from './renderer'

// edits elsewhere in the project must not cut a measurement short
import.meta.hot?.on('vite:beforeFullReload', () => { throw new Error('stays') })

const query = new URLSearchParams(location.search)
const device = await openGPU()
const canvas = document.querySelector('canvas')!
const context = canvas.getContext('webgpu')!
const format = navigator.gpu.getPreferredCanvasFormat()
context.configure({ device, format })
const renderer = await Renderer.create(device, format)
const random = rng(3)

interface Body { rest: Vec3; radius: number }
const bodies: Body[] = [{ rest: [0, 0, 0], radius: 0 }]
const w = new MeshWriter()
const X = 33, Z = 15, FLOORS = 16, H = 3.1, BAY = 3

/** Box broken into nx * ny * nz crooked pieces with rough inner faces. */
function broken(c: Vec3, h: Vec3, s: Surface, cut: [number, number, number]) {
  const cuts = cut.map((n, a) => Array.from({ length: n + 1 }, (_, i) => c[a] - h[a] + (2 * h[a] * (i + (i && i < n ? (random() - 0.5) * 0.5 : 0))) / n))
  for (let i = 0; i < cut[0]; i++) for (let j = 0; j < cut[1]; j++) for (let k = 0; k < cut[2]; k++) {
    const lo: Vec3 = [cuts[0][i], cuts[1][j], cuts[2][k]], hi: Vec3 = [cuts[0][i + 1], cuts[1][j + 1], cuts[2][k + 1]]
    const rest: Vec3 = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2]
    const body = bodies.push({ rest, radius: Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 }) - 1
    const p = (x: number, y: number, z: number): Vec3 => [(x ? hi : lo)[0] - rest[0], (y ? hi : lo)[1] - rest[1], (z ? hi : lo)[2] - rest[2]]
    const rough = { mat: s.mat === MAT.PLASTER ? MAT.CONCRETE : s.mat, flags: FLAG.BROKEN, rand: random() }
    const face = (on: boolean, ps: Vec3[]) => w.polygon(ps, on ? { ...s, rand: random() } : rough, body)
    face(i === cut[0] - 1, [p(1, 0, 1), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1)])
    face(i === 0, [p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0)])
    face(j === cut[1] - 1, [p(0, 1, 1), p(1, 1, 1), p(1, 1, 0), p(0, 1, 0)])
    face(j === 0, [p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)])
    face(k === cut[2] - 1, [p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)])
    face(k === 0, [p(1, 0, 0), p(0, 0, 0), p(0, 1, 0), p(1, 1, 0)])
  }
}
const concrete: Surface = { mat: MAT.CONCRETE }, render: Surface = { mat: MAT.PLASTER, tint: [0.93, 0.88, 0.78] }
const inner: Surface = { mat: MAT.PLASTER, tint: [0.9, 0.9, 0.88] }, glass: Surface = { mat: MAT.GLASS }, frame: Surface = { mat: MAT.METAL, tint: [0.92, 0.92, 0.92] }
const density = +(new URLSearchParams(location.search).get('cut') ?? 2)
for (let f = 0; f < FLOORS; f++) {
  const y = f * H
  for (let x = 0; x < X / BAY; x++) for (let z = 0; z < Z / BAY; z++)
    broken([-X / 2 + (x + 0.5) * BAY, y + H - 0.11, -Z / 2 + (z + 0.5) * BAY], [BAY / 2, 0.11, BAY / 2], concrete, [density, 1, density])
  for (const side of [-1, 1]) for (let x = 0; x < X / BAY; x++) {
    const cx = -X / 2 + (x + 0.5) * BAY, z = (side * Z) / 2, wall = z + side * 0.1
    broken([cx, y + 0.42, wall], [BAY / 2, 0.42, 0.1], render, [density, 1, 1])
    broken([cx, y + 2.62, wall], [BAY / 2, 0.27, 0.1], render, [density, 1, 1])
    for (const e of [-1, 1]) broken([cx + e * 1.25, y + 1.595, wall], [0.25, 0.755, 0.1], render, [1, density, 1])
    const rest: Vec3 = [cx, y + 1.595, wall - side * 0.04]
    const body = bodies.push({ rest, radius: 1.3 }) - 1
    const rand = random()
    for (const e of [-0.5, 0.5]) w.box([e, 0, 0], [0.47, 0.71, 0.006], { ...glass, rand: (rand + e * 0.2 + 1) % 1 }, body)
    for (const e of [-1, 0, 1]) w.box([e * 0.975, 0, 0], [0.03, 0.755, 0.035], frame, body)
    for (const e of [-1, 1]) w.box([0, e * 0.73, 0], [1, 0.025, 0.035], frame, body)
    if (random() < 0.35) w.box([(random() - 0.5) * 0.9, 0.1, -side * 0.25], [0.5, 0.65, 0.01], { mat: MAT.FABRIC, tint: [0.9, 0.86, 0.75] }, body)
    broken([cx, y + H / 2 - 0.11, side * 2.2], [BAY / 2, H / 2 - 0.12, 0.06], inner, [density, density, 1])
    broken([cx - BAY / 2, y + H / 2 - 0.11, side * 4.8], [0.05, H / 2 - 0.12, 2.5], inner, [1, density, density])
  }
  for (const side of [-1, 1]) for (let z = 0; z < Z / BAY; z++) broken([(side * X) / 2 + side * 0.1, y + H / 2, -Z / 2 + (z + 0.5) * BAY], [0.1, H / 2, BAY / 2], render, [1, density, density])
  for (let x = 0; x <= X / BAY; x += 2) for (const z of [-1, 1]) broken([-X / 2 + x * BAY * 0.99 + 0.2, y + H / 2, z * (Z / 2 - 0.35)], [0.2, H / 2, 0.2], concrete, [1, density, 1])
}
const standing = bodies.length

// rubble heap: the same kind of pieces, thrown on the ground
for (let i = 0; i < 1500; i++) {
  const s = 0.15 + random() ** 3 * 1.6
  const kind = random()
  broken([X, 4000, 0], [s, kind < 0.4 ? 0.11 : s * (0.3 + random() * 0.4), s * (0.4 + random() * 0.6)], kind < 0.7 ? concrete : kind < 0.85 ? render : { mat: MAT.BRICK }, [1 + (random() * 2 | 0), 1, 1 + (random() * 2 | 0)])
}
// bars sticking out of the heap
for (let i = 0; i < 260; i++) {
  const body = bodies.push({ rest: [0, 4000, 0], radius: 1 }) - 1
  let a: Vec3 = [0, 0, 0], d: Vec3 = norm([random() - 0.5, random() - 0.5, random() - 0.5])
  for (let k = 0; k < 5; k++) { const b = add(a, d.map(v => v * 0.4) as Vec3); w.tube(a, b, 0.009, 0.009, { mat: MAT.STEEL }, 6, body, false); a = b; d = norm(add(d, [random() * 0.6 - 0.3, random() * 0.6 - 0.3, random() * 0.6 - 0.3])) }
}

// surroundings
const flat = (x0: number, z0: number, x1: number, z1: number, y: number, s: Surface) => w.polygon([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], s)
flat(-900, -900, 900, -30, 0, { mat: MAT.GRASS }); flat(-900, 45, 900, 900, 0, { mat: MAT.GRASS })
flat(-900, -30, 900, 24, 0, { mat: MAT.DIRT }); flat(-900, 24, 900, 28, 0.12, { mat: MAT.PAVING })
flat(-900, 28, 900, 41, 0, { mat: MAT.ASPHALT }); flat(-900, 41, 900, 45, 0.12, { mat: MAT.PAVING })
for (let x = -300; x < 300; x += 9) flat(x, 34.4, x + 4, 34.55, 0.01, { mat: MAT.ROAD_PAINT })
for (let i = 0; i < 16; i++) {
  const x = -190 + i * 25, z = 60 + (i % 3) * 3, hx = 5, hz = 5, h = 6
  w.box([x, h / 2, z], [hx, h / 2, hz], { mat: i % 2 ? MAT.BRICKWORK : MAT.PLASTER, tint: i % 2 ? [1, 1, 1] : [0.95, 0.93, 0.86] })
  const roof: Surface = { mat: MAT.ROOF_TILE }
  w.polygon([[x - hx - 0.4, h - 0.3, z + hz + 0.4], [x + hx + 0.4, h - 0.3, z + hz + 0.4], [x + hx + 0.4, h + 4, z], [x - hx - 0.4, h + 4, z]], roof)
  w.polygon([[x + hx + 0.4, h - 0.3, z - hz - 0.4], [x - hx - 0.4, h - 0.3, z - hz - 0.4], [x - hx - 0.4, h + 4, z], [x + hx + 0.4, h + 4, z]], roof)
  for (const e of [-1, 1]) {
    w.polygon(e > 0 ? [[x + hx, h, z + hz], [x + hx, h, z - hz], [x + hx, h + 4, z]] : [[x - hx, h, z - hz], [x - hx, h, z + hz], [x - hx, h + 4, z]], { mat: MAT.PLASTER })
    for (const y of [1.6, 4.4]) for (const k of [-3, 0, 3]) w.box([x + k, y, z + e * (hz + 0.01)], [0.6, 0.7, 0.03], glass)
  }
}
for (let i = 0; i < 40; i++) {
  const x = -230 + random() * 460, z = random() < 0.5 ? 47 + random() * 8 : -40 - random() * 60, h = 5 + random() * 6
  w.tube([x, 0, z], [x, h * 0.6, z], 0.2, 0.1, { mat: MAT.BARK }, 8)
  for (let k = 0; k < 3500; k++) {
    const d = norm([random() - 0.5, random() - 0.5, random() - 0.5]), r = (0.45 + 0.55 * Math.cbrt(random())) * h * 0.36
    const c: Vec3 = [x + d[0] * r, h * 0.75 + d[1] * r * 1.1, z + d[2] * r], u = norm([random() - 0.5, random() - 0.5, random() - 0.5]), v = norm([random() - 0.5, random() - 0.5, random() - 0.5]), s = 0.13
    w.polygon([c, add(c, [u[0] * s, u[1] * s, u[2] * s]), add(c, [(u[0] + v[0]) * s, (u[1] + v[1]) * s, (u[2] + v[2]) * s]), add(c, [v[0] * s, v[1] * s, v[2] * s])], { mat: MAT.FOLIAGE, flags: FLAG.THIN, rand: random() })
  }
}

let meshes: MeshData[] = [w.finish()]
let bounds: [Vec3, number] = [[0, 24, 5], 48]
const real = query.has('hotel') || query.has('scene')
if (query.has('hotel')) {
  const [{ hotel }, { city }] = await Promise.all([import('../scenes/hotel'), import('../props')])
  const built = hotel(+(query.get('hotel') || 1)), place = city({ clear: { x: 45, z: 30 } })
  meshes = [place.mesh, built.mesh]
  bounds = [[0, 28, 0], 62]
  bodies.length = 1
  for (let i = 1; i < built.com.length / 4; i++) bodies.push({ rest: [built.com[i * 4], built.com[i * 4 + 1], built.com[i * 4 + 2]], radius: built.com[i * 4 + 3] })
}
// ?scene=house: a real scene as it stands before anything happens
let views: Record<string, Camera> = {}
if (query.has('scene')) {
  const [{ SCENES }, props] = await Promise.all([import('../scenes'), import('../props')])
  const scene = SCENES.find(s => s.id === query.get('scene'))!
  const { built } = scene.build(1)
  meshes = [props[scene.place.kind]({ clear: scene.place.clear }).mesh, built.mesh]
  views = scene.views
  bodies.length = 1
  let top = 0, side = 0
  for (let i = 1; i < built.com.length / 4; i++) {
    const [x, y, z, radius] = built.com.subarray(i * 4)
    bodies.push({ rest: [x, y, z], radius })
    top = Math.max(top, y); side = Math.max(side, Math.abs(x), Math.abs(z))
  }
  bounds = [[0, top / 2, 0], Math.hypot(side, top / 2) * 1.15]
}
console.log('bodies', bodies.length, 'triangles', meshes.map(m => m.indices.length / 3).join(' + '), 'vertices', meshes.map(m => m.vertices.byteLength / 32).join(' + '))
if (query.has('place')) {
  const props = await import('../props')
  const place = props[query.get('place') as 'suburb'](query.get('place') === 'suburb' ? { clear: { x: 8, z: 7 } } : { clear: { x: 12, z: 12 } })
  meshes = [place.mesh]
  bounds = [[0, 10, 0], 45]
  bodies.length = 1
}
renderer.setMeshes(meshes)
renderer.setBounds(...bounds)

const poses = new Float32Array((bodies.length * POSE_STRIDE) / 4), rest = new Float32Array(bodies.length * 4)
const heap = (x: number, z: number) => Math.max(0, 5.5 * Math.exp(-(((x - 24) / 13) ** 2) - ((z - 8) / 9) ** 2) - 0.3)
bodies.forEach((b, i) => {
  rest.set([...b.rest, b.radius], i * 4)
  let p = b.rest, q = [0, 0, 0, 1], coat = 0
  const top = !query.has('scene') && b.rest[1] > (FLOORS - 3) * H && b.rest[0] > 4 && b.rest[1] < 1000
  if ((!real && i >= standing) || (top && random() < 0.93)) {
    const x = 24 + (random() + random() + random() - 1.5) * 26, z = 8 + (random() + random() + random() - 1.5) * 18
    p = [x, heap(x, z) + Math.min(b.radius * 0.35, 0.5) - random() * 0.6, z]
    const n = norm([random() - 0.5, random() * 0.6, random() - 0.5]), a = random() * 6.28
    q = [n[0] * Math.sin(a / 2), n[1] * Math.sin(a / 2), n[2] * Math.sin(a / 2), Math.cos(a / 2)]
    coat = 0.4 + random() * 0.5
  }
  if (!i) p = [0, 0, 0]
  poses.set([...p, coat, ...q], i * 8)
})
const count = 40000
const chipData = new Float32Array(count * 8), chipLook = new Uint32Array(count)
for (let i = 0; i < count; i++) {
  const x = 24 + (random() + random() + random() - 1.5) * 34, z = 8 + (random() + random() + random() - 1.5) * 26
  const s = 0.02 + random() ** 4 * 0.22, n = norm([random() - 0.5, random() - 0.5, random() - 0.5])
  chipData.set([x, heap(x, z) + s * 0.2, z, s, ...n.map(v => v * 0.7), 0.71], i * 8)
  chipLook[i] = (random() < 0.85 ? MAT.CONCRETE : MAT.BRICK) | ((random() * 255) << 24)
}
const posesBuffer = buffer(device, 'poses', poses), restBuffer = buffer(device, 'rest', rest)
const chips: Chips = { poses: buffer(device, 'chips', chipData), look: buffer(device, 'looks', chipLook), count }

/** The real dust, blown out along the foot of the building: ?dust=<frames> */
const dust = await (async () => {
  const frames = +(query.get('dust') ?? 0)
  if (!frames) return
  const [{ DustSim }, { DustRecorder }, { DustVolumePainter }] = await Promise.all([import('../dust/sim'), import('../dust/recorder'), import('../dust/painter')])
  const domain = { min: [-100.8, 0, -100.8] as Vec3, cells: [224, 96, 224] as Vec3, cell: 0.9, wind: [1.6, 0, 0.7] as Vec3 }
  const inputs = { bodies: 1, bodyPos: buffer(device, 'bodyPos', 16), bodyVel: buffer(device, 'bodyVel', 16), emitters: buffer(device, 'emitters', 16 + EMITTERS * 32) }
  const sim = new DustSim(device, domain, inputs), recorder = new DustRecorder(device, sim, frames)
  const em = new Float32Array(4 + 48 * 8)
  new Uint32Array(em.buffer)[0] = 48
  for (let f = 0; f < frames; f++) {
    for (let i = 0; i < 48; i++) {
      const side = i % 2 ? 1 : -1
      em.set([(random() - 0.5) * 60, 1 + random() * 5, side * 11, 30 * Math.exp(-f / 25), (random() - 0.5) * 12, random() * 6, side * (10 + random() * 16), 2], 4 + i * 8)
    }
    device.queue.writeBuffer(inputs.emitters, 0, em)
    const enc = device.createCommandEncoder()
    sim.step(enc, 1 / 30)
    recorder.record(enc, f)
    device.queue.submit([enc.finish()])
    await recorder.afterSubmit()
  }
  const painter = new DustVolumePainter(device, recorder.view, domain)
  return { view: recorder.view, painter, seek: (enc: GPUCommandEncoder) => recorder.seek(enc, frames - 1, renderer.sunDir) }
})()

/** Milliseconds a fixed piece of work takes right now: tells how busy others keep the GPU. */
const yard = (() => {
  const module = device.createShaderModule({ code: `@group(0) @binding(0) var<storage, read_write> o: array<f32>;
    @compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) { var x = f32(id.x) * 1e-6; for (var i = 0; i < 6000; i++) { x = fract(sin(x * 12.9898 + 78.233) * 1.37); } o[id.x] = x; }` })
  const pipeline = device.createComputePipeline({ layout: 'auto', compute: { module, entryPoint: 'main' } })
  const out = buffer(device, 'yard', 4 << 18), set = device.createQuerySet({ type: 'timestamp', count: 2 }), resolve = device.createBuffer({ size: 256, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC })
  const group = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: out } }] })
  return async () => {
    const read = device.createBuffer({ size: 16, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST }), enc = device.createCommandEncoder()
    const pass = enc.beginComputePass({ timestampWrites: { querySet: set, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1 } })
    pass.setPipeline(pipeline); pass.setBindGroup(0, group); pass.dispatchWorkgroups(4096); pass.end()
    enc.resolveQuerySet(set, 0, 2, resolve, 0); enc.copyBufferToBuffer(resolve, 0, read, 0, 16)
    device.queue.submit([enc.finish()])
    await read.mapAsync(GPUMapMode.READ)
    const [a, b] = new BigUint64Array(read.getMappedRange())
    read.destroy()
    return Number(b - a) / 1e6
  }
})()

interface Options extends Partial<Camera> { look?: Look; flashes?: Flash[]; chips?: boolean; runs?: number }
async function shoot(o: Options = {}) {
  if (o.look) await renderer.setLook(o.look)
  canvas.width = Math.round(canvas.clientWidth * devicePixelRatio)
  canvas.height = Math.round(canvas.clientHeight * devicePixelRatio)
  const camera: Camera = { eye: [-62, 14, 88], target: [2, 20, 0], fov: 0.75, ...o }
  const best: Record<string, number> = {}
  // timing keeps a few pictures under way, otherwise the GPU lowers its clock
  if (o.runs) renderer.onTimings = ms => { for (const [k, v] of Object.entries(ms)) best[k] = Math.min(best[k] ?? 1e9, v) }
  const under: Promise<unknown>[] = [], finished: number[] = []
  for (let i = 0; i < (o.runs ?? 1); i++) {
    const enc = device.createCommandEncoder()
    dust?.seek(enc)
    renderer.draw(enc, context.getCurrentTexture().createView(), canvas.width, canvas.height, { camera, poses: posesBuffer, rest: restBuffer, time: 0, flashes: o.flashes ?? [], chips: o.chips === false ? undefined : chips, dust })
    device.queue.submit([enc.finish()])
    under.push(device.queue.onSubmittedWorkDone().then(() => finished.push(performance.now())))
    if (under.length > 3) await under.shift()
  }
  await Promise.all(under)
  // passes of neighbouring pictures overlap, so what one costs is the time from picture to picture
  for (let i = 5; i < finished.length; i++) best.each = Math.min(best.each ?? 1e9, (finished[i] - finished[i - 4]) / 4)
  if (o.runs) best.yard = Math.min(await yard(), await yard())
  await new Promise(r => setTimeout(r, o.runs ? 60 : 0))
  renderer.onTimings = undefined
  await new Promise(requestAnimationFrame)
  return o.runs ? `${canvas.width}x${canvas.height} ` + Object.entries(best).map(([k, v]) => `${k} ${v.toFixed(2)}`).join('  ') : undefined
}
Object.assign(window, { shoot, device, renderer, views })
await shoot()
document.title = 'ready'
