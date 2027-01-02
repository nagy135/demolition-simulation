import { FLAG, MAT, VERTEX_LAYOUT, VERTEX_STRIDE, type DrawFrame, type Look, type MeshData, type Vec3 } from '../contracts'
import { buffer, shader } from '../gpu'
import { ChargeMarks } from './charges'
import { cameraMatrices, cross, len, lookAt, mad, matMul, mul, norm, ortho, sub, type Mat4 } from '../math'
import { GROUND, loadRooms, loadSky, loadTextures, type Sky, type Textures } from './assets'
import { Openness } from './openness'
import { soil } from './soil'
import * as wgsl from './shaders'

const LOOKS: Record<string, string> = {
  clear: 'qwantani_afternoon_puresky',
  'partly cloudy': 'kloofendal_48d_partly_cloudy_puresky',
  hazy: 'kloofendal_28d_misty_puresky',
  'late afternoon': 'qwantani_late_afternoon_puresky',
  dusk: 'belfast_sunset_puresky',
}
export const SKIES: string[] = Object.keys(LOOKS)

const HDR: GPUTextureFormat = 'rgba16float'
const NOTES: GPUTextureFormat = 'rgba16uint'
const TINTS: GPUTextureFormat = 'rgba8unorm'
/** makes a sunny scene come out like a well exposed photograph at Look.exposure 1 */
const EXPOSURE = 2.1
const FLASHES = 16
const NEAR_RADIUS = 28
// ranges of the index buffer: what never moves comes first
const OPAQUE = 0, THIN = 1, SPRAY = 2, GLASS = 3, KINDS = 4

const POSITION_ONLY: GPUVertexBufferLayout = { arrayStride: VERTEX_STRIDE, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'uint32' }] }

interface Targets {
  width: number
  height: number
  textures: GPUTexture[]
  depthMs: GPUTextureView
  notes: GPUTextureView
  tints: GPUTextureView
  panesMs: GPUTextureView
  panes: GPUTextureView
  depth: GPUTextureView
  behind: GPUTextureView
  color: GPUTextureView
  near: GPUTextureView
  groups: { nearest: GPUBindGroup; ao: GPUBindGroup[]; light: GPUBindGroup; bloom: { group: GPUBindGroup; pipeline: GPUComputePipeline; size: [number, number] }[]; finish: GPUBindGroup }
}

export class Renderer {
  sunDir: Vec3 = [0, 1, 0]
  /** light of the sun on a surface facing it */
  sunColor: Vec3 = [1, 1, 1]
  private shadows = true
  /** mean radiance of the sky dome */
  skyColor: Vec3 = [1, 1, 1]
  /** mean radiance of the lit ground */
  groundColor: Vec3 = [1, 1, 1]
  /** set to receive the milliseconds every pass took */
  onTimings?: (ms: Record<string, number>) => void

  private sky!: Sky
  private look: Look = { sky: SKIES[0] }
  private vertices?: GPUBuffer
  private indices?: GPUBuffer
  private ranges: { first: number; count: number }[] = Array.from({ length: KINDS * 2 }, () => ({ first: 0, count: 0 }))
  private center: Vec3 = [0, 20, 0]
  private radius = 80
  private spread = 200 // reach of the surroundings
  private surroundingsDirty = true
  private opened = -1 // moment for which the openness was last computed
  private last = -1
  private targets?: Targets
  private data = new Float32Array(252)
  private uniforms: GPUBuffer
  private shadowUniforms: GPUBuffer[]
  private maps: GPUTexture[]
  private empty: GPUBuffer
  private noDust: GPUTexture
  private openness: Openness
  private rooms?: GPUTexture
  /** the ground beside what a section takes away, and where that stood when it was made */
  private soil?: { vertices: GPUBuffer; indices: GPUBuffer; count: number }
  private cut = ''
  private queries?: { set: GPUQuerySet; resolve: GPUBuffer; read: GPUBuffer; busy: boolean; names: string[] }

  private constructor(private device: GPUDevice, private textures: Textures, private pipes: Awaited<ReturnType<typeof pipelines>>, private marks: ChargeMarks) {
    this.uniforms = buffer(device, 'frame', this.data.byteLength, GPUBufferUsage.UNIFORM)
    this.shadowUniforms = [0, 1, 2].map(i => buffer(device, 'shadow ' + i, 96, GPUBufferUsage.UNIFORM))
    // near the camera, whole scene, surroundings, and the part of the whole scene that never moves
    this.maps = [0, 1, 2, 3].map(i =>
      device.createTexture({ label: 'sun map ' + i, size: [4096, 4096], format: 'depth16unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST }))
    this.empty = buffer(device, 'empty', 256, GPUBufferUsage.UNIFORM)
    this.noDust = device.createTexture({ size: [1, 1, 1], dimension: '3d', format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING })
    this.openness = new Openness(device)
    if (device.features.has('timestamp-query'))
      this.queries = {
        set: device.createQuerySet({ type: 'timestamp', count: 32 }),
        resolve: device.createBuffer({ size: 256, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC }),
        read: device.createBuffer({ size: 256, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST }),
        busy: false, names: [],
      }
  }

  static async create(device: GPUDevice, format: GPUTextureFormat): Promise<Renderer> {
    const textures = await loadTextures(device)
    const r = new Renderer(device, textures, await pipelines(device, format, textures), new ChargeMarks(device, format))
    await r.setLook({ sky: SKIES[0] })
    return r
  }

  async setLook(look: Look): Promise<void> {
    const id = LOOKS[look.sky] ?? LOOKS[SKIES[0]]
    const [sky, rooms] = await Promise.all([loadSky(this.device, id), loadRooms(this.device, look.rooms)])
    const old = this.sky
    this.rooms?.destroy()
    this.rooms = rooms
    this.sky = sky
    if (old) for (const t of [old.detail, old.base, old.env]) t.destroy()
    this.look = look
    const turn = look.skyTurn ?? 0, e = (look.exposure ?? 1) * EXPOSURE
    const [x, y, z] = sky.sun
    this.sunDir = [Math.cos(turn) * x - Math.sin(turn) * z, y, Math.sin(turn) * x + Math.cos(turn) * z]
    this.sunColor = mul(sky.sunColor, e)
    this.shadows = Math.max(...sky.sunColor) > 0.2 // a sun that has set casts none, which saves drawing its maps
    this.skyColor = mul(sky.skyColor, e)
    this.groundColor = mul(GROUND, e)
    this.surroundingsDirty = true
  }

  /** Update a small part of the static scenery without rebuilding the scene. */
  updateVertices(offset: number, vertices: ArrayBuffer) {
    this.device.queue.writeBuffer(this.vertices!, offset, vertices)
    this.surroundingsDirty = true
  }

  setMeshes(meshes: MeshData[]): void {
    this.vertices?.destroy()
    this.indices?.destroy()
    let vertexBytes = 0, count = 0
    for (const m of meshes) { vertexBytes += m.vertices.byteLength; count += m.indices.length }
    const { device } = this
    this.vertices = device.createBuffer({ label: 'vertices', size: Math.max(32, vertexBytes), usage: GPUBufferUsage.VERTEX | GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST })
    const counts = new Array(KINDS * 2).fill(0)
    const kinds = meshes.map(m => {
      const v = new Uint32Array(m.vertices), f = new Float32Array(m.vertices)
      const kind = new Uint8Array(m.indices.length / 3)
      for (let t = 0; t < kind.length; t++) {
        const o = m.indices[t * 3] * 8
        const s = v[o + 5]
        let k = (s & 255) === MAT.GLASS ? GLASS : ((s >> 8) & FLAG.THIN) ? THIN : OPAQUE
        if (k === THIN && (s & 255) === MAT.FOLIAGE) {
          const b = m.indices[t * 3 + 1] * 8, c = m.indices[t * 3 + 2] * 8
          const e = (p: number, q: number): Vec3 => [f[q] - f[p], f[q + 1] - f[p + 1], f[q + 2] - f[p + 2]]
          if (len(cross(e(o, b), e(o, c))) > 0.14) k = SPRAY
        }
        kind[t] = k + (v[o + 3] ? KINDS : 0)
        counts[kind[t]] += 3
      }
      return kind
    })
    const at = new Array(KINDS * 2).fill(0)
    for (let i = 1; i < KINDS * 2; i++) at[i] = at[i - 1] + counts[i - 1]
    this.ranges = at.map((first, i) => ({ first, count: counts[i] }))
    const all = new Uint32Array(count)
    let base = 0, reach = 0
    meshes.forEach((m, i) => {
      const kind = kinds[i], idx = m.indices
      for (let t = 0, j = 0; t < kind.length; t++) {
        let o = at[kind[t]]
        all[o++] = idx[j++] + base; all[o++] = idx[j++] + base; all[o++] = idx[j++] + base
        at[kind[t]] = o
      }
      const f = new Float32Array(m.vertices), u = new Uint32Array(m.vertices)
      for (let o = 0; o < f.length; o += 8) if (!u[o + 3]) reach = Math.max(reach, Math.abs(f[o]), Math.abs(f[o + 2]))
      device.queue.writeBuffer(this.vertices!, base * VERTEX_STRIDE, m.vertices)
      base += m.vertices.byteLength / VERTEX_STRIDE
    })
    this.spread = Math.min(420, reach * 1.1)
    this.indices = device.createBuffer({ label: 'indices', size: Math.max(16, all.byteLength), usage: GPUBufferUsage.INDEX | GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST })
    device.queue.writeBuffer(this.indices, 0, all)
    this.openness.setMeshes(meshes, this.center, this.radius)
    this.opened = -1
    this.surroundingsDirty = true
  }

  setBounds(center: Vec3, radius: number): void {
    this.center = center
    this.radius = radius
    this.openness.setBounds(center, radius)
    this.surroundingsDirty = true
  }

  /** What the sun sees of a ball, and the metres per texel. */
  private sunMatrix(c: Vec3, r: number, back: number, snap = 0): Mat4 {
    const up: Vec3 = Math.abs(this.sunDir[1]) > 0.99 ? [1, 0, 0] : [0, 1, 0]
    if (snap) {
      const s = norm(cross(mul(this.sunDir, -1), up)), u = cross(s, mul(this.sunDir, -1))
      const step = (v: Vec3) => { const d = c[0] * v[0] + c[1] * v[1] + c[2] * v[2]; c = mad(c, v, Math.round(d / snap) * snap - d) }
      step(s); step(u)
    }
    return matMul(ortho(-r, r, -r, r, 0, back * 2), lookAt(mad(c, this.sunDir, back), c, up))
  }

  private resize(width: number, height: number): Targets {
    const { device, pipes } = this
    this.targets?.textures.forEach(t => t.destroy())
    const textures: GPUTexture[] = []
    const make = (label: string, format: GPUTextureFormat, usage: number, w = width, h = height, sampleCount = 1) => {
      const t = device.createTexture({ label, size: [w, h], format, usage, sampleCount })
      textures.push(t)
      return t.createView()
    }
    const { RENDER_ATTACHMENT: R, TEXTURE_BINDING: T, STORAGE_BINDING: S } = GPUTextureUsage
    const transient = (GPUTextureUsage as unknown as Record<string, number>).TRANSIENT_ATTACHMENT ?? 0
    const notes = make('notes', NOTES, R | T, width, height, 4), tints = make('tints', TINTS, R | T, width, height, 4)
    const panesMs = make('panes 4x', HDR, R | transient, width, height, 4), panes = make('panes', HDR, R | T)
    const depthMs = make('depth 4x', 'depth32float', R | T, width, height, 4)
    const depth = make('depth', 'r32float', R | T), color = make('color', HDR, R | T), behind = make('behind', HDR, R | T)
    const hw = Math.ceil(width / 2), hh = Math.ceil(height / 2)
    const near = make('near', 'r32float', S | T, hw, hh)
    const raw = make('ao raw', 'rgba8unorm', S | T, hw, hh), ao = make('ao', 'rgba8unorm', S | T, hw, hh)
    const group = (p: GPURenderPipeline | GPUComputePipeline, r: Record<number, GPUBindingResource>) =>
      device.createBindGroup({ layout: p.getBindGroupLayout(0), entries: Object.entries(r).map(([binding, resource]) => ({ binding: +binding, resource })) })
    const F = { buffer: this.uniforms }

    const levels: { view: GPUTextureView; size: [number, number] }[] = []
    for (let i = 0, w = hw, h = hh; i < 6 && Math.min(w, h) > 8; i++, w = Math.ceil(w / 2), h = Math.ceil(h / 2)) levels.push({ view: make('bloom', HDR, S | T, w, h), size: [w, h] })
    const steps: Targets['groups']['bloom'] = []
    levels.forEach((l, i) => {
      const pipeline = i ? pipes.bloomDown : pipes.bloomFirst
      steps.push({ pipeline, size: l.size, group: group(pipeline, { 0: i ? levels[i - 1].view : color, 2: pipes.clamp, 3: l.view }) })
    })
    let last = levels[levels.length - 1].view
    for (let i = levels.length - 2; i >= 0; i--) {
      const view = make('bloom up', HDR, S | T, ...levels[i].size)
      steps.push({ pipeline: pipes.bloomUp, size: levels[i].size, group: group(pipes.bloomUp, { 0: levels[i].view, 1: last, 2: pipes.clamp, 3: view }) })
      last = view
    }
    return (this.targets = {
      width, height, textures, depthMs, notes, tints, panesMs, panes, depth, color, behind, near,
      groups: {
        nearest: group(pipes.nearest, { 0: depthMs }),
        ao: [
          group(pipes.shrink, { 1: depth, 2: near }),
          group(pipes.occlude, { 0: F, 1: near, 3: raw }),
          group(pipes.blur, { 3: ao, 4: raw, 5: near }),
        ],
        light: device.createBindGroup({ layout: pipes.notesLayout, entries: [notes, tints, depthMs, panes, near, ao].map((resource, binding) => ({ binding, resource })) }),
        bloom: steps,
        finish: group(pipes.finish, { 0: color, 1: last, 2: pipes.clamp, 3: F, 4: this.openness.texture.createView() }),
      },
    })
  }

  /** Another place for the section. */
  private saw(s: DrawFrame['section']) {
    const key = s ? [s.at, ...s.box.lo, ...s.box.hi].join() : ''
    if (key === this.cut) return
    this.cut = key
    if (this.shadows) this.surroundingsDirty = true
    this.opened = -1
    this.soil?.vertices.destroy()
    this.soil?.indices.destroy()
    const m = s && soil(s.box, s.at)
    this.soil = m && { vertices: buffer(this.device, 'soil', new Uint8Array(m.vertices), GPUBufferUsage.VERTEX), indices: buffer(this.device, 'soil corners', m.indices, GPUBufferUsage.INDEX), count: m.indices.length }
  }

  draw(enc: GPUCommandEncoder, target: GPUTextureView, width: number, height: number, f: DrawFrame): void {
    const { device, pipes, sky } = this
    const t = this.targets?.width === width && this.targets.height === height ? this.targets : this.resize(width, height)
    const { camera } = f
    this.saw(f.section)
    const s = f.section, box = s ? [s.at, s.box.lo[1], s.box.lo[2], 1, ...s.box.hi, 1] : [0, 0, 0, 0, 0, 0, 0, 0]
    const m = cameraMatrices(camera, width / height)
    const fwd = norm(sub(camera.target, camera.eye))
    const flashes = [...f.flashes].sort((a, b) => b.strength - a.strength).slice(0, FLASHES)

    // sun maps
    const nearOn = len(sub(camera.eye, this.center)) < this.radius + 45
    const back = this.radius * 2 + 150, farBack = this.spread + 200
    const nearTexel = (2 * NEAR_RADIUS) / 4096
    const views = [
      this.sunMatrix(mad(camera.eye, fwd, NEAR_RADIUS * 0.85), NEAR_RADIUS, back, nearTexel),
      this.sunMatrix(this.center, this.radius, back),
      this.sunMatrix([0, 0, 0], this.spread, farBack),
    ]
    const d = this.data
    d.set(m.viewProj, 0)
    d.set(m.invViewProj, 16)
    views.forEach((v, i) => { d.set(v, 32 + i * 16); device.queue.writeBuffer(this.shadowUniforms[i], 0, v as Float32Array<ArrayBuffer>); device.queue.writeBuffer(this.shadowUniforms[i], 64, new Float32Array(box)) })
    d.set([nearTexel, back * 2, nearOn ? 1 : 0, 4096, (2 * this.radius) / 4096, back * 2, 1, 4096, (2 * this.spread) / 4096, farBack * 2, 1, 4096], 80)
    const tan = Math.tan(camera.fov / 2)
    d.set([...camera.eye, f.time, ...this.sunDir, 1 / (this.look.visibility ?? 6000), ...this.sunColor, this.look.skyTurn ?? 0, ...this.groundColor, (this.look.exposure ?? 1) * EXPOSURE], 92)
    d.set([width, height, (tan * width) / height, tan, ...fwd, flashes.length, sky.rows, f.dust ? 1 : 0, this.shadows ? 1 : 0, this.look.rooms ? 1 : 0], 108)
    d.set(sky.sh, 120)
    d.set(this.openness.box, 220)
    d.set([m.view[0], m.view[4], m.view[8], 0, m.view[1], m.view[5], m.view[9], 0], 228)
    flashes.forEach((x, i) => d.set([...x.pos, x.strength], 156 + i * 4))
    const fall = f.fallout
    d.set(fall ? [...fall.from, ...fall.to, fall.strength, fall.start, fall.reach, fall.lasts] : [0, 0, 0, 0, 0, 0, 1, 1], 236)
    d.set(box, 244)
    device.queue.writeBuffer(this.uniforms, 0, d)

    const q = this.onTimings && this.queries && !this.queries.busy ? this.queries : undefined
    if (q) q.names = []
    const stamp = (name: string): GPURenderPassTimestampWrites | undefined => {
      if (!q || q.names.length > 15) return
      const i = q.names.push(name) - 1
      return { querySet: q.set, beginningOfPassWriteIndex: i * 2, endOfPassWriteIndex: i * 2 + 1 }
    }

    const chips = f.chips?.count ? f.chips : undefined
    const shadowPass = (i: number, moving: boolean, still: boolean) => {
      const pass = enc.beginRenderPass({
        label: 'sun map', colorAttachments: [], timestampWrites: stamp('sun ' + i),
        depthStencilAttachment: { view: this.maps[i].createView(), depthClearValue: 1, depthLoadOp: still ? 'clear' : 'load', depthStoreOp: 'store' },
      })
      pass.setBindGroup(0, device.createBindGroup({ layout: pipes.shadowLayout, entries: [
        { binding: 0, resource: { buffer: this.shadowUniforms[i === 3 ? 1 : i] } },
        { binding: 1, resource: { buffer: f.poses } },
        { binding: 2, resource: { buffer: chips?.poses ?? this.empty } },
      ] }))
      if (this.vertices) {
        pass.setVertexBuffer(0, this.vertices)
        pass.setIndexBuffer(this.indices!, 'uint32')
        for (const k of [OPAQUE, THIN, SPRAY]) {
          pass.setPipeline(s ? pipes.shadowCut : k === OPAQUE ? pipes.shadow : pipes.shadowThin)
          for (const r of [still && this.ranges[k], moving && this.ranges[k + KINDS]]) if (r && r.count) pass.drawIndexed(r.count, 1, r.first)
        }
      }
      if (this.soil && still) {
        pass.setPipeline(pipes.shadowThin)
        pass.setVertexBuffer(0, this.soil.vertices)
        pass.setIndexBuffer(this.soil.indices, 'uint32')
        pass.drawIndexed(this.soil.count)
      }
      if (chips && moving) {
        pass.setPipeline(pipes.shadowChips)
        pass.setIndexBuffer(pipes.cube, 'uint16')
        pass.drawIndexed(36, chips.count)
      }
      pass.end()
    }
    // how open the surroundings of a place are changes slowly: during a film it is enough to look 20 times a second
    if (f.time !== this.opened && (f.time === this.last || this.opened < 0 || Math.abs(f.time - this.opened) > 0.045)) { this.openness.run(enc, f.poses, box, stamp('openness')); this.opened = f.time }
    this.last = f.time
    if (this.shadows || this.surroundingsDirty) {
      if (this.surroundingsDirty) { shadowPass(2, false, true); shadowPass(3, false, true); this.surroundingsDirty = false }
      enc.copyTextureToTexture({ texture: this.maps[3] }, { texture: this.maps[1] }, [4096, 4096])
    }
    if (this.shadows) {
      shadowPass(1, true, false)
      if (nearOn) shadowPass(0, true, true)
    }

    // solids
    const entries: GPUBindingResource[] = [
      { buffer: this.uniforms }, { buffer: f.poses }, { buffer: f.rest },
      this.textures.colors.createView(), this.textures.normals.createView(), this.textures.noise.createView(), sky.env.createView(),
      this.maps[0].createView(), this.maps[1].createView(), this.maps[2].createView(),
      pipes.wrap, pipes.clampU, pipes.compare, pipes.point,
      f.dust?.view.light ?? this.noDust.createView(), { buffer: f.dust?.view.uniforms ?? this.empty, size: 32 },
      sky.detail.createView(), sky.base.createView(),
      { buffer: chips?.poses ?? this.empty }, { buffer: chips?.look ?? this.empty },
      this.openness.texture.createView(), pipes.cloudy, this.rooms!.createView(),
    ]
    const main = enc.beginRenderPass({
      label: 'solids', timestampWrites: stamp('solids'),
      colorAttachments: [
        { view: t.notes, loadOp: 'clear', storeOp: 'store' },
        { view: t.tints, loadOp: 'clear', storeOp: 'store' },
        { view: t.panesMs, resolveTarget: t.panes, loadOp: 'clear', clearValue: [0, 0, 0, 1], storeOp: 'discard' },
      ],
      depthStencilAttachment: { view: t.depthMs, depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' },
    })
    const scene = device.createBindGroup({ layout: pipes.solidLayout, entries: entries.map((resource, binding) => ({ binding, resource })) })
    main.setBindGroup(0, scene)
    const kind = (k: number, pipeline: GPURenderPipeline) => {
      const parts = [this.ranges[k], this.ranges[k + KINDS]].filter(r => r.count)
      if (!parts.length) return
      main.setPipeline(pipeline)
      main.setVertexBuffer(0, this.vertices!)
      main.setIndexBuffer(this.indices!, 'uint32')
      for (const r of parts) main.drawIndexed(r.count, 1, r.first)
    }
    kind(OPAQUE, s ? pipes.solidCut : pipes.solid)
    kind(THIN, s ? pipes.thinCut : pipes.thin)
    kind(SPRAY, s ? pipes.sprayCut : pipes.spray)
    if (this.soil) {
      main.setPipeline(pipes.soil)
      main.setVertexBuffer(0, this.soil.vertices)
      main.setIndexBuffer(this.soil.indices, 'uint32')
      main.drawIndexed(this.soil.count)
    }
    if (chips) {
      main.setPipeline(pipes.chips)
      main.setIndexBuffer(pipes.ico, 'uint16')
      main.drawIndexed(60, chips.count)
    }
    kind(GLASS, s ? pipes.glassCut : pipes.glass)
    main.end()

    const full = (label: string, pipeline: GPURenderPipeline, group: GPUBindGroup, view: GPUTextureView, second?: GPUBindGroup, also: GPUTextureView[] = []) => {
      const pass = enc.beginRenderPass({ label, timestampWrites: stamp(label), colorAttachments: [view, ...also].map(view => ({ view, loadOp: 'clear', storeOp: 'store' }) as const) })
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, group)
      if (second) pass.setBindGroup(1, second)
      pass.draw(3)
      pass.end()
    }
    if (s) full('nearest', pipes.nearestCut, scene, t.depth, t.groups.light)
    else full('nearest', pipes.nearest, t.groups.nearest, t.depth)
    const ao = enc.beginComputePass({ label: 'occlusion', timestampWrites: stamp('occlusion') })
    ;[pipes.shrink, pipes.occlude, pipes.blur].forEach((p, i) => {
      ao.setPipeline(p)
      ao.setBindGroup(0, t.groups.ao[i])
      ao.dispatchWorkgroups(Math.ceil(width / 16), Math.ceil(height / 16))
    })
    ao.end()
    full('light', pipes.light, scene, t.color, t.groups.light, [t.behind])

    if (f.dust)
      f.dust.painter.draw(enc, {
        color: t.color, depth: t.depth, behind: { color: t.behind, depth: t.depthMs }, width, height, camera, matrices: m,
        sunDir: this.sunDir, sunColor: this.sunColor, skyColor: this.skyColor, groundColor: this.groundColor,
        shadow: { map: this.maps[1].createView(), matrix: views[1] }, flashes: f.flashes, fires: f.fires,
      })
    f.sparks?.draw(enc, { color: t.color, depth: t.depth, width, height, matrices: m, eye: camera.eye, fov: camera.fov })

    const glow = enc.beginComputePass({ label: 'bloom', timestampWrites: stamp('bloom') })
    for (const s of t.groups.bloom) {
      glow.setPipeline(s.pipeline)
      glow.setBindGroup(0, s.group)
      glow.dispatchWorkgroups(Math.ceil(s.size[0] / 8), Math.ceil(s.size[1] / 8))
    }
    glow.end()
    full('finish', pipes.finish, t.groups.finish, target)
    if (f.charges) this.marks.draw(enc, target, this.uniforms, f.poses, t.depth, f.charges)

    if (q) {
      enc.resolveQuerySet(q.set, 0, q.names.length * 2, q.resolve, 0)
      enc.copyBufferToBuffer(q.resolve, 0, q.read, 0, 256)
      q.busy = true
      const names = q.names
      queueMicrotask(() => device.queue.onSubmittedWorkDone().then(() => q.read.mapAsync(GPUMapMode.READ)).then(() => {
        const n = new BigUint64Array(q.read.getMappedRange())
        const ms: Record<string, number> = {}
        let lo = n[0], hi = n[1]
        names.forEach((name, i) => {
          ms[name] = Number(n[i * 2 + 1] - n[i * 2]) / 1e6
          if (n[i * 2] < lo) lo = n[i * 2]
          if (n[i * 2 + 1] > hi) hi = n[i * 2 + 1]
        })
        ms.total = Number(hi - lo) / 1e6
        q.read.unmap()
        q.busy = false
        this.onTimings?.(ms)
      }))
    }
  }

  destroy(): void {
    this.targets?.textures.forEach(t => t.destroy())
    for (const x of [this.vertices, this.indices, this.soil?.vertices, this.soil?.indices, this.uniforms, ...this.shadowUniforms, ...this.maps, this.empty, this.openness, this.rooms, this.noDust, this.textures.colors, this.textures.normals, this.textures.noise, this.sky.detail, this.sky.base, this.sky.env, this.queries?.set, this.queries?.resolve, this.queries?.read]) x?.destroy()
  }
}

async function pipelines(device: GPUDevice, format: GPUTextureFormat, textures: Textures) {
  const disc = Array.from({ length: 16 }, (_, i) => {
    const r = Math.sqrt((i + 0.5) / 16), a = i * 2.399963
    return `s += textureSampleCompareLevel(map, compare, uv + vec2f(${(r * Math.cos(a)).toFixed(4)}, ${(r * Math.sin(a)).toFixed(4)}) * r, p.z);`
  }).join('\n  ')
  const search = [[0, 0], [-3, -3], [3, -3], [-3, 3], [3, 3], [-8, 0], [8, 0], [0, -8], [0, 8]]
    .map(([x, y]) => `{ let g = textureGather(map, point, uv + vec2f(${x}, ${y}) * e); let near = step(g, vec4f(p.z)); sum += dot(g, near); count += dot(near, vec4f(1)); }`).join('\n  ')
  const code = wgsl.solid.replace('/*SEARCH*/', search).replace('/*DISC*/', disc).replace('/*MEAN*/', textures.means.map((m, i) => `case ${i}: { return vec3f(${m.join(', ')}); }`).join(' '))
  const solidModule = shader(device, 'solid', code)
  const depthModule = shader(device, 'depth', wgsl.depthOnly)

  const VF = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, FR = GPUShaderStage.FRAGMENT, VS = GPUShaderStage.VERTEX
  const storage = { type: 'read-only-storage' } as const
  const layouts: Omit<GPUBindGroupLayoutEntry, 'binding'>[] = [
    { visibility: VF, buffer: {} }, { visibility: VF, buffer: storage }, { visibility: FR, buffer: storage },
    { visibility: FR, texture: { viewDimension: '2d-array' } }, { visibility: FR, texture: { viewDimension: '2d-array' } },
    { visibility: FR, texture: { viewDimension: '3d' } }, { visibility: FR, texture: {} },
    { visibility: FR, texture: { sampleType: 'depth' } }, { visibility: FR, texture: { sampleType: 'depth' } }, { visibility: FR, texture: { sampleType: 'depth' } },
    { visibility: FR, sampler: {} }, { visibility: FR, sampler: {} }, { visibility: FR, sampler: { type: 'comparison' } }, { visibility: FR, sampler: { type: 'non-filtering' } },
    { visibility: FR, texture: { viewDimension: '3d' } }, { visibility: FR, buffer: {} },
    { visibility: FR, texture: {} }, { visibility: FR, texture: {} },
    { visibility: VF, buffer: storage }, { visibility: VS, buffer: storage },
    { visibility: FR, texture: { viewDimension: '3d' } }, { visibility: FR, sampler: {} }, { visibility: FR, texture: { viewDimension: '3d' } },
  ]
  const solidLayout = device.createBindGroupLayout({ entries: layouts.map((l, binding) => ({ binding, ...l })) })
  const notesLayout = device.createBindGroupLayout({ entries: ([
    { sampleType: 'uint', multisampled: true }, { sampleType: 'unfilterable-float', multisampled: true }, { sampleType: 'depth', multisampled: true },
    {}, { sampleType: 'unfilterable-float' }, {},
  ] as GPUTextureBindingLayout[]).map((texture, binding) => ({ binding, visibility: FR, texture })) })
  const layout = device.createPipelineLayout({ bindGroupLayouts: [solidLayout] })
  const solid = (label: string, o: { cull?: GPUCullMode; chips?: boolean; pane?: boolean; spray?: boolean; soil?: boolean; cut?: boolean }) =>
    device.createRenderPipelineAsync({
      label, layout, multisample: { count: 4 },
      vertex: { module: solidModule, entryPoint: o.chips ? 'vsChip' : 'vs', buffers: o.chips ? [] : [VERTEX_LAYOUT] },
      fragment: {
        module: solidModule, entryPoint: o.soil ? 'fsSoil' : (o.pane ? 'fsPane' : o.spray ? 'fsSpray' : 'fsNote') + (o.cut ? 'Cut' : ''), constants: o.chips ? { CHIP: 1 } : {},
        targets: [
          { format: NOTES, writeMask: o.pane ? 0 : 15 }, { format: TINTS, writeMask: o.pane ? 0 : 15 },
          { format: HDR, writeMask: o.pane ? 15 : 0, blend: { color: { srcFactor: 'one', dstFactor: 'src-alpha' }, alpha: { srcFactor: 'zero', dstFactor: 'src-alpha' } } },
        ],
      },
      primitive: { cullMode: o.cull ?? 'none' },
      depthStencil: { format: 'depth32float', depthWriteEnabled: !o.pane, depthCompare: 'greater' },
    })
  const shadowLayout = device.createBindGroupLayout({ entries: [
    { binding: 0, visibility: VF, buffer: {} }, { binding: 1, visibility: VS, buffer: storage }, { binding: 2, visibility: VS, buffer: storage },
  ] })
  const shadow = (cullMode: GPUCullMode, chips = false, cut = false) =>
    device.createRenderPipelineAsync({
      label: 'sun map', layout: device.createPipelineLayout({ bindGroupLayouts: [shadowLayout] }),
      vertex: { module: depthModule, entryPoint: chips ? 'vsChip' : cut ? 'vsCut' : 'vs', buffers: chips ? [] : [POSITION_ONLY] },
      ...(cut && { fragment: { module: depthModule, entryPoint: 'fsCut', targets: [] } }),
      primitive: { cullMode },
      depthStencil: { format: 'depth16unorm', depthWriteEnabled: true, depthCompare: 'less', depthBias: 2, depthBiasSlopeScale: 1.5 },
    })
  const late = (label: string, entryPoint: string, formats: GPUTextureFormat[]) =>
    device.createRenderPipelineAsync({
      label, layout: device.createPipelineLayout({ bindGroupLayouts: [solidLayout, notesLayout] }),
      vertex: { module: solidModule, entryPoint: 'vsSky' }, fragment: { module: solidModule, entryPoint, targets: formats.map(format => ({ format })) },
    })
  const screen = (label: string, code: string, f: GPUTextureFormat) => {
    const module = shader(device, label, code)
    return device.createRenderPipelineAsync({ label, layout: 'auto', vertex: { module }, fragment: { module, targets: [{ format: f }] } })
  }
  const gtaoModule = shader(device, 'occlusion', wgsl.gtao), bloomModule = shader(device, 'bloom', wgsl.bloom)
  const compute = (module: GPUShaderModule, entryPoint: string, constants?: Record<string, number>) =>
    device.createComputePipelineAsync({ label: entryPoint, layout: 'auto', compute: { module, entryPoint, constants } })

  const index = (a: number[]) => {
    const b = device.createBuffer({ size: Math.ceil(a.length / 2) * 4, usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST })
    device.queue.writeBuffer(b, 0, new Uint16Array(a))
    return b
  }
  const linear = { magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' } as const
  const [opaque, thin, spray, chips, glass, light, shadowSolid, shadowThin, shadowChips, nearest, finish, shrink, occlude, blur, bloomFirst, bloomDown, bloomUp, solidCut, thinCut, sprayCut, glassCut, soil, nearestCut, shadowCut] = await Promise.all([
    solid('solid', { cull: 'back' }), solid('thin', {}), solid('spray', { spray: true }), solid('chips', { chips: true, cull: 'back' }), solid('glass', { pane: true, cull: 'back' }),
    late('light', 'fsLight', [HDR, HDR]),
    shadow('back'), shadow('none'), shadow('none', true),
    screen('nearest', wgsl.nearest, 'r32float'), screen('finish', wgsl.finish, format),
    compute(gtaoModule, 'shrink'), compute(gtaoModule, 'occlude'), compute(gtaoModule, 'blur'),
    compute(bloomModule, 'down', { FIRST: 1 }), compute(bloomModule, 'down'), compute(bloomModule, 'up'),
    solid('solid, cut', { cut: true }), solid('thin, cut', { cut: true }), solid('spray, cut', { spray: true, cut: true }), solid('glass, cut', { pane: true, cull: 'back', cut: true }), solid('soil', { soil: true, cull: 'back' }),
    late('nearest, cut', 'fsNearest', ['r32float']), shadow('none', false, true),
  ])
  return {
    solidLayout, notesLayout, shadowLayout, solid: opaque, thin, spray, chips, glass, light, shadow: shadowSolid, shadowThin, shadowChips,
    nearest, finish, shrink, occlude, blur, bloomFirst, bloomDown, bloomUp, solidCut, thinCut, sprayCut, glassCut, soil, nearestCut, shadowCut,
    ico: index([0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1]),
    cube: index([0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3]),
    wrap: device.createSampler({ ...linear, addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat', maxAnisotropy: 4 }),
    cloudy: device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' }),
    clampU: device.createSampler({ ...linear, addressModeU: 'repeat' }),
    clamp: device.createSampler(linear),
    compare: device.createSampler({ magFilter: 'linear', minFilter: 'linear', compare: 'less-equal' }),
    point: device.createSampler(),
  }
}
