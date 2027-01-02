import type { Built } from '../build/builder'
import { STUFF } from '../build/stuff'
import { EMITTERS, FPS, MAT, POSE_STRIDE, type DustInputs, type Hit, type SoundTrack, type Vec3 } from '../contracts'
import { buffer, shader } from '../gpu'
import { silence } from '../track'
import shared from './solver.wgsl?raw'
import solve from './solve.wgsl?raw'
import move from './move.wgsl?raw'
import contacts from './contacts.wgsl?raw'
import link from './link.wgsl?raw'
import crack from './crack.wgsl?raw'
import record from './record.wgsl?raw'
import unpackCode from './unpack.wgsl?raw'

export interface Collider { c: Vec3; h: Vec3; yaw: number }

/** A load that hangs from a moving point: the wrecking ball. */
export interface Rope {
  body: number
  /** where the rope is tied, relative to the body's centre */
  top: Vec3
  length: number
  tip: (time: number) => Vec3
  /** a weightless body that is drawn from the ball to the tip: built along y around its centre, `length` long */
  cable?: number
}

/** A weightless body that is led by hand. at: where its centre is, and how it is turned from the way it was built. */
export interface Mover {
  body: number
  at: (time: number) => { p: Vec3; q: [number, number, number, number] }
}

/** blows told apart in one frame, and the size of all that is counted */
const HITS = 128
const STATS = 48 + HITS * 12
/** what each stuff sounds like */
export const sounds = STUFF.map((s): Hit['kind'] => (s.kind === 1 ? 'glass' : s.kind === 2 ? (s.name === 'cloth' ? 'soft' : s.mat === MAT.WOOD ? 'wood' : 'metal') : (s.name === 'tile' || s.name === 'pantile') ? 'tile' : 'stone'))
const common = `const WOODS = ${sounds.reduce((m, k, i) => m | (k === 'wood' ? 1 << i : 0), 0)}u; // one bit for each stuff that snaps like timber\n` + shared

export interface SolverOptions {
  colliders?: Collider[]
  rope?: Rope
  movers?: Mover[]
  substeps?: number
  iterations?: number
  /** steps under load before the clock starts, so that the building stands calmly */
  settle?: number
  /** overrides constants of the shaders, for experiments */
  define?: Record<string, number>
  /** nothing can break before this moment; until then joints are graded for the loads they carry */
  quiet?: number
  /** m/s up to which moving parts are taken to be shaking rather than falling, 0.1 unless given; masonry rings more */
  calm?: number
  /** m/s sideways that debris may reach, 14 unless given */
  eject?: number
  /** the volume in which pieces find each other */
  reach?: { min: Vec3; max: Vec3 }
}

const SLOT = 48
const PARAMS = 144

type Pass = { pipeline: GPUComputePipeline; group: GPUBindGroup }

export class Solver implements DustInputs {
  readonly bodies: number
  readonly bodyPos: GPUBuffer
  readonly bodyVel: GPUBuffer
  readonly emitters: GPUBuffer
  readonly substeps: number
  readonly iterations: number
  private buffers: Record<string, GPUBuffer> = {}
  private pass: Record<string, Pass> = {}
  private params: GPUBuffer
  private paramStride = 256
  private ranges: GPUBuffer
  private rangeGroup: GPUBindGroup
  private colors: number
  private gridMin: Vec3
  private gridDims: Vec3
  private cell: number
  private reach: number
  private start: Float32Array<ArrayBuffer>
  private stepIndex = 0
  time = 0

  constructor(private device: GPUDevice, private built: Built, private options: SolverOptions = {}, tape?: GPUBuffer) {
    const N = built.count
    this.bodies = N
    this.substeps = options.substeps ?? 8
    this.iterations = options.iterations ?? 5
    const h = 1 / FPS / this.substeps

    const dyn = new Float32Array(N * 16)
    const stat = new Float32Array(N * 24)
    const statU = new Uint32Array(stat.buffer)
    const adjCount = new Uint32Array(N + 1)
    for (let b = 0; b < built.bondCount * 2; b++) adjCount[built.bondBodies[b] + 1]++
    for (let i = 0; i < N; i++) adjCount[i + 1] += adjCount[i]
    let big = 0
    for (let i = 0; i < N; i++) {
      const o = i * 16
      dyn.set(built.com.subarray(i * 4, i * 4 + 3), o)
      dyn[o + 3] = built.mass[i]
      dyn[o + 7] = 1
      dyn.set(dyn.subarray(o, o + 3), o + 8)
      dyn[o + 15] = 1
      const s = i * 24
      const I = built.inertia.subarray(i * 6, i * 6 + 6)
      stat.set([I[0], I[1], I[2], built.com[i * 4 + 3], I[3], I[4], I[5], built.volume[i]], s)
      statU.set([built.pointStart[i], built.pointStart[i + 1], built.planeStart[i], built.planeStart[i + 1]], s + 8)
      statU.set([adjCount[i], adjCount[i + 1], built.stuff[i], built.host[i]], s + 12)
      stat.set(built.blast.subarray(i * 4, i * 4 + 4), s + 16)
      for (let p = built.pointStart[i]; p < built.pointStart[i + 1]; p++)
        for (let k = 0; k < 3; k++) stat[s + 20 + k] = Math.max(stat[s + 20 + k], Math.abs(built.points[p * 4 + k]))
      // a fragment waits with its mass turned negative
      const whole = built.from[i]
      if (whole) {
        stat[s + 23] = whole
        if (!stat[whole * 24 + 23]) stat[whole * 24 + 23] = -i
        dyn[o + 3] *= -1
        dyn[o + 1] = dyn[o + 9] = -63
      }
      if (built.mass[i] > 0) big = Math.max(big, built.com[i * 4 + 3])
    }
    // a few large pieces must not make everybody search far: they look for the others themselves
    this.reach = big
    this.start = dyn
    const fill = adjCount.slice()
    const adj = new Uint32Array(built.bondCount * 4)
    const bondS = new Float32Array(built.bondCount * 20)
    const bondU = new Uint32Array(bondS.buffer)
    for (let b = 0; b < built.bondCount; b++) {
      const i = built.bondBodies[b * 2]
      const j = built.bondBodies[b * 2 + 1]
      adj.set([b << 1, j], fill[i]++ * 2)
      adj.set([(b << 1) | 1, i], fill[j]++ * 2)
      const s = built.bondShape.subarray(b * 12, b * 12 + 12)
      const o = b * 20
      bondU.set([i, j, built.bondStuff[b], 0], o)
      bondS.set(s.subarray(0, 4), o + 4)
      for (let k = 0; k < 3; k++) bondS[o + 8 + k] = s[k] + built.com[i * 4 + k] - built.com[j * 4 + k]
      bondS[o + 11] = s[7]
      bondS.set([s[4], s[5], s[6], s[11], s[8], s[9], s[10]], o + 12)
      const mi = built.mass[i] || built.mass[j]
      const mj = built.mass[j] || built.mass[i]
      const info = built.bondStuff[b]
      const soft = STUFF[info & 255].soft
      const span = Math.max(0.1, Math.hypot(s[0], s[1], s[2]) + Math.hypot(bondS[o + 8], bondS[o + 9], bondS[o + 10]))
      // about a tenth of real concrete's stiffness, and no more than the sweeps can deal with
      bondS[o + 19] = Math.min(((options.define?.E ?? 4) * 1e9 * soft * s[7]) / span, ((options.define?.KB ?? 60) * Math.min(mi, mj)) / (h * h))
    }
    const points = built.points.slice()
    for (let i = 0; i < N; i++) for (let p = built.pointStart[i]; p < built.pointStart[i + 1]; p++) points[p * 4 + 3] = i
    const slots = built.pointStart[N] * 2
    const kin = this.still()

    let lo: Vec3 = options.reach?.min ?? [Infinity, 0, Infinity]
    let hi: Vec3 = options.reach?.max ?? [-Infinity, 0, -Infinity]
    if (!options.reach)
      for (let i = 1; i < N; i++) {
        for (let k = 0; k < 3; k++) {
          lo[k] = Math.min(lo[k], built.com[i * 4 + k])
          hi[k] = Math.max(hi[k], built.com[i * 4 + k])
        }
      }
    if (!options.reach) {
      lo = [lo[0] - 50, -1, lo[2] - 50]
      hi = [hi[0] + 50, hi[1] + 4, hi[2] + 50]
    }
    this.cell = Math.max(0.6, Math.min(2, big * 1.3))
    this.gridMin = lo
    this.gridDims = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / this.cell)) as Vec3
    const cells = this.gridDims[0] * this.gridDims[1] * this.gridDims[2]

    const statics = new Float32Array(512 * 4)
    options.colliders?.slice(0, 256).forEach((c, i) => statics.set([...c.c, c.yaw, ...c.h, 0], i * 8))

    const B = this.buffers
    B.dyn = buffer(device, 'dyn', dyn)
    B.stat = buffer(device, 'stat', stat)
    B.kin = buffer(device, 'kin', kin)
    B.bondS = buffer(device, 'bondS', bondS)
    B.bondD = buffer(device, 'bondD', Math.max(1, built.bondCount) * 64)
    B.adj = buffer(device, 'adj', adj)
    B.points = buffer(device, 'points', points)
    B.planes = buffer(device, 'planes', built.planes)
    B.slots = buffer(device, 'slots', slots * SLOT)
    B.links = buffer(device, 'links', (N + slots) * 8)
    B.busy = buffer(device, 'busy', N * 8)
    B.live = buffer(device, 'live', 16 + slots * 4, GPUBufferUsage.INDIRECT)
    B.grid = buffer(device, 'grid', cells * 4)
    B.nodes = buffer(device, 'nodes', N * 32)
    B.near = buffer(device, 'near', N * 48 * 4)
    B.statics = buffer(device, 'statics', statics, GPUBufferUsage.UNIFORM)
    B.order = buffer(device, 'order', built.order)
    B.stats = buffer(device, 'stats', STATS)
    B.emitters = this.emitters = buffer(device, 'emitters', 16 + EMITTERS * 32)
    B.emitInfo = buffer(device, 'emitInfo', EMITTERS * 4)
    B.bodyPos = this.bodyPos = buffer(device, 'bodyPos', N * 16)
    B.bodyVel = this.bodyVel = buffer(device, 'bodyVel', N * 16)
    B.tape = tape ?? buffer(device, 'tape', N * 16)
    const stuffs = new Float32Array(32 * 8)
    STUFF.forEach((s, i) => stuffs.set([s.ft, s.fs, s.fc, s.yield, s.stretch, s.dust, s.kind, s.joint], i * 8))
    B.stuffs = buffer(device, 'stuffs', stuffs, GPUBufferUsage.UNIFORM)
    this.params = buffer(device, 'params', this.paramStride * 512, GPUBufferUsage.UNIFORM)
    this.colors = built.colorStart.length - 1
    const ranges = new Uint32Array((256 / 4) * Math.max(1, this.colors * this.iterations))
    for (let it = 0; it < this.iterations; it++)
      for (let c = 0; c < this.colors; c++) ranges.set([built.colorStart[c], built.colorStart[c + 1] - built.colorStart[c], it], (it * this.colors + c) * 64)
    this.ranges = buffer(device, 'ranges', ranges, GPUBufferUsage.UNIFORM)
    const rangeLayout = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform', hasDynamicOffset: true } }] })
    this.rangeGroup = device.createBindGroup({ layout: rangeLayout, entries: [{ binding: 0, resource: { buffer: this.ranges, size: 16 } }] })

    const make = (label: string, code: string, entries: string[]) => {
      const src = this.define(common + code)
      const module = shader(device, label, src)
      const used = [...src.matchAll(/@group\(0\) @binding\((\d+)\) var<(uniform|storage, read_write|storage, read)> (\w+)/g)]
      for (const entry of entries) {
        const names = reach(src, entry)
        const mine = used.filter(u => names.has(u[3]))
        const layout = device.createBindGroupLayout({
          entries: mine.map(u => ({
            binding: +u[1],
            visibility: GPUShaderStage.COMPUTE,
            buffer: {
              type: (u[2] === 'uniform' ? 'uniform' : u[2] === 'storage, read' ? 'read-only-storage' : 'storage') as GPUBufferBindingType,
              hasDynamicOffset: u[3] === 'P',
            },
          })),
        })
        const group = device.createBindGroup({
          layout,
          entries: mine.map(u => ({
            binding: +u[1],
            resource: u[3] === 'P' ? { buffer: this.params, size: PARAMS } : { buffer: B[u[3]] },
          })),
        })
        this.pass[entry] = {
          group,
          pipeline: device.createComputePipeline({
            label: entry,
            layout: device.createPipelineLayout({ bindGroupLayouts: entry === 'primal' ? [layout, rangeLayout] : [layout] }),
            compute: { module, entryPoint: entry },
          }),
        }
      }
    }
    make('solve', solve, ['primal', 'dualContact', 'preload'])
    make('move', move, ['burst', 'share', 'predict', 'finish'])
    make('contacts', contacts, ['clearGrid', 'fillGrid', 'gather', 'narrow'])
    make('link', link, ['clearLinks', 'link'])
    make('crack', crack, ['crack', 'impact'])
    make('record', record, ['pack'])
  }

  private writeParams(slot: number, h: number, fracture: boolean, damp: number) {
    const f = new Float32Array(PARAMS / 4)
    const u = new Uint32Array(f.buffer)
    const { built, options } = this
    f.set([h, 1 / (h * h), this.time, 9.81])
    u.set([built.count, built.pointStart[built.count] * 2], 4)
    f.set([fracture ? 1 : 0, damp], 6)
    f[28] = this.time < (options.quiet ?? 0) ? 1 : 0
    f.set([...this.gridMin, this.cell], 8)
    u.set(this.gridDims, 12)
    f[15] = this.reach
    const rope = options.rope
    if (rope) {
      f.set([...rope.tip(this.time), rope.length], 16)
      f.set(rope.top, 24)
    }
    f[29] = rope?.cable ?? -1
    f[30] = options.eject ?? 14
    f[31] = options.calm ?? 0.1
    u.set([rope?.body ?? 0xffffffff, this.stepIndex, Math.min(256, options.colliders?.length ?? 0), built.bondCount], 20)
    f[27] = 0.65
    this.device.queue.writeBuffer(this.params, slot * this.paramStride, f)
  }

  /** set to collect GPU time per kind of pass, for tuning */
  profile?: { set: GPUQuerySet; names: string[] }

  private substep(enc: GPUCommandEncoder, slot: number, fracture: boolean) {
    const prof = this.profile
    const begin = (name: string) => {
      if (!prof || prof.names.length >= prof.set.count / 2) return enc.beginComputePass()
      const i = prof.names.push(name) - 1
      return enc.beginComputePass({ timestampWrites: { querySet: prof.set, beginningOfPassWriteIndex: i * 2, endOfPassWriteIndex: i * 2 + 1 } })
    }
    let p = begin('collide')
    const next = (name: string) => {
      if (!prof) return
      p.end()
      p = begin(name)
    }
    const off = [slot * this.paramStride]
    const N = this.bodies
    const bonds = this.built.bondCount
    const run = (name: string, items: number, size: number) => {
      const s = this.pass[name]
      p.setPipeline(s.pipeline)
      p.setBindGroup(0, s.group, off)
      const n = Math.ceil(items / size)
      if (n <= 60000) p.dispatchWorkgroups(n)
      else p.dispatchWorkgroups(60000, Math.ceil(n / 60000))
    }
    const live = (name: string) => {
      p.setPipeline(this.pass[name].pipeline)
      p.setBindGroup(0, this.pass[name].group, off)
      p.dispatchWorkgroupsIndirect(this.buffers.live, 0)
    }
    // while the building settles nothing moves far enough to change what touches what
    const search = fracture || this.stepIndex % 8 === 0
    if (search && this.stepIndex % 4 === 0) {
      run('clearGrid', this.gridDims[0] * this.gridDims[1] * this.gridDims[2], 256)
      run('fillGrid', N, 64)
      run('gather', N, 32)
    }
    next('narrow')
    if (search) {
      run('narrow', N, 32)
      run('clearLinks', N * 2, 256)
      run('link', N, 64)
    }
    next('start')
    if (fracture && this.stepIndex % 4 === 3) run('burst', N, 64)
    run('share', N, 64)
    run('predict', N, 64)
    const start = this.built.colorStart
    for (let it = 0; it < this.iterations; it++) {
      next('bodies')
      const s = this.pass.primal
      p.setPipeline(s.pipeline)
      p.setBindGroup(0, s.group, off)
      for (let c = 0; c < this.colors; c++) {
        const n = start[c + 1] - start[c]
        if (!n) continue
        p.setBindGroup(1, this.rangeGroup, [(it * this.colors + c) * 256])
        p.dispatchWorkgroups(Math.ceil(n / 64))
      }
      next('forces')
      live('dualContact')
    }
    next('end')
    if (fracture) live('impact')
    if (bonds) run('crack', bonds, 64)
    run('finish', N, 64)
    p.end()
  }

  /** Finds the loads in every joint of the standing building, so that it doesn't sag when the clock starts. */
  async settle(steps = this.options.settle ?? 200, rounds = 3) {
    const h = 1 / FPS / this.substeps
    const { device } = this
    this.stepIndex = 0
    for (let r = 0; r < rounds; r++) {
      for (let s = 0; s < steps; s += 40) {
        const enc = device.createCommandEncoder()
        const n = Math.min(40, steps - s)
        for (let k = 0; k < n; k++) {
          this.writeParams(k, h, false, 0.94)
          this.substep(enc, k, false)
          this.stepIndex++
        }
        device.queue.submit([enc.finish()])
        await device.queue.onSubmittedWorkDone()
      }
      const enc = device.createCommandEncoder()
      const p = enc.beginComputePass()
      p.setPipeline(this.pass.preload.pipeline)
      p.setBindGroup(0, this.pass.preload.group, [0])
      const n = Math.ceil(this.built.bondCount / 64)
      if (n) p.dispatchWorkgroups(Math.min(n, 60000), Math.ceil(n / 60000))
      p.end()
      device.queue.submit([enc.finish()])
      this.place()
    }
  }

  /** Everything back to where it was built, at rest. */
  private place() {
    this.device.queue.writeBuffer(this.buffers.dyn, 0, this.start)
    this.device.queue.writeBuffer(this.buffers.kin, 0, this.still())
  }
  /** everybody at rest, fragments with their place inside the piece they are part of */
  private still() {
    const { com, from, count } = this.built
    const kin = new Float32Array(count * 28)
    for (let i = 0; i < count; i++) {
      kin[i * 28 + 7] = 1
      kin[i * 28 + 11] = com[i * 4 + 1]
      if (from[i]) for (let k = 0; k < 3; k++) kin[i * 28 + 16 + k] = com[i * 4 + k] - com[from[i] * 4 + k]
    }
    return kin
  }

  private lead() {
    for (const m of this.options.movers ?? []) {
      const { p, q } = m.at(this.time)
      this.device.queue.writeBuffer(this.buffers.dyn, m.body * 64, new Float32Array([...p, 0, ...q]))
    }
  }

  /** One recorded frame, or a part of its substeps so that pictures can be drawn in between. */
  frame(enc: GPUCommandEncoder, from = 0, to = this.substeps) {
    const h = 1 / FPS / this.substeps
    if (!from) {
      this.lead()
      enc.clearBuffer(this.emitters, 0, 16)
      enc.clearBuffer(this.buffers.stats)
      // a building at rest needs no work: it stands exactly as it was drawn until the first charge
      this.resting = this.time + 1 / FPS < (this.options.quiet ?? 0) && !this.options.rope
      if (this.resting) this.time += 1 / FPS
    }
    if (this.resting) {
      if (to < this.substeps) return
      this.writeParams(this.substeps - 1, h, true, 1)
    } else
      for (let k = from; k < to; k++) {
        this.time += h
        this.writeParams(k, h, true, 1)
        this.substep(enc, k, true)
        this.stepIndex++
      }
    if (to >= this.substeps) this.pack(enc)
  }
  private resting = false

  pack(enc: GPUCommandEncoder) {
    const p = enc.beginComputePass()
    p.setPipeline(this.pass.pack.pipeline)
    p.setBindGroup(0, this.pass.pack.group, [0])
    p.dispatchWorkgroups(Math.ceil(this.bodies / 64))
    p.end()
  }

  /** puts the scene's own numbers in place of the constants of a shader */
  define(src: string) {
    for (const [k, v] of Object.entries(this.options.define ?? {})) src = src.replace(new RegExp(`const ${k} = [^;]*;`), `const ${k} = ${v.toFixed(8)};`)
    return src
  }
  /** declarations that shaders working on the solver's buffers start with */
  readonly shared = common
  /** the parameters of the last substep */
  copyParams(enc: GPUCommandEncoder, to: GPUBuffer) { enc.copyBufferToBuffer(this.params, (this.substeps - 1) * this.paramStride, to, 0, PARAMS) }

  get stats() { return this.buffers.stats }
  get tape() { return this.buffers.tape }
  /** for tests */
  get raw() { return this.buffers }

  destroy() {
    for (const b of Object.values(this.buffers)) b.destroy()
    this.params.destroy()
    this.ranges.destroy()
  }
}

/** Names used by an entry point and by everything it calls; a stage may only bind ten storage buffers. */
function reach(src: string, entry: string): Set<string> {
  const bodies = new Map<string, Set<string>>()
  for (const part of src.split(/\n(?=(?:@compute[^\n]*\n)?fn )/)) {
    const m = part.match(/fn (\w+)/)
    if (m) bodies.set(m[1], new Set(part.split('\n}')[0].replace(/\/\/.*/g, '').match(/\b[a-zA-Z_]\w*\b/g)))
  }
  const out = new Set<string>()
  const visit = (f: string) => {
    for (const n of bodies.get(f) ?? []) {
      if (out.has(n)) continue
      out.add(n)
      visit(n)
    }
  }
  visit(entry)
  return out
}

/** Keeps the poses of every frame and gives them back for any moment in between. */
export class Tape {
  readonly poses: GPUBuffer
  readonly bytes: number
  recorded = 0
  private store: GPUBuffer[] = []
  private perChunk: number
  private stride: number
  private uniforms: GPUBuffer
  private pipeline: GPUComputePipeline

  constructor(private device: GPUDevice, private bodies: number, readonly frames: number) {
    this.stride = Math.ceil((bodies * 16) / 256) * 256
    this.perChunk = Math.max(1, Math.floor((256 << 20) / this.stride))
    for (let f = 0; f < frames; f += this.perChunk)
      this.store.push(buffer(device, 'tape ' + f, Math.min(this.perChunk, frames - f) * this.stride))
    this.bytes = frames * this.stride
    this.poses = buffer(device, 'poses', bodies * POSE_STRIDE)
    this.uniforms = buffer(device, 'seek', 16, GPUBufferUsage.UNIFORM)
    this.pipeline = device.createComputePipeline({ layout: 'auto', compute: { module: shader(device, 'unpack', unpackCode), entryPoint: 'unpack_' } })
  }

  record(enc: GPUCommandEncoder, tape: GPUBuffer, frame: number) {
    enc.copyBufferToBuffer(tape, 0, this.store[Math.floor(frame / this.perChunk)], (frame % this.perChunk) * this.stride, this.bodies * 16)
    this.recorded = frame + 1
  }

  seek(enc: GPUCommandEncoder, frame: number) {
    const last = Math.max(0, this.recorded - 1)
    const f = Math.min(Math.max(frame, 0), last)
    const a = Math.floor(f)
    const b = Math.min(a + 1, last)
    const u = new ArrayBuffer(16)
    new Uint32Array(u).set([this.bodies, 0, a, b])
    new Float32Array(u)[1] = f - a
    this.device.queue.writeBuffer(this.uniforms, 0, u)
    const at = (i: number) => ({ buffer: this.store[Math.floor(i / this.perChunk)], offset: (i % this.perChunk) * this.stride, size: this.bodies * 16 })
    const p = enc.beginComputePass()
    p.setPipeline(this.pipeline)
    p.setBindGroup(0, this.device.createBindGroup({
      layout: this.pipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: this.uniforms } },
        { binding: 1, resource: at(a) },
        { binding: 2, resource: at(b) },
        { binding: 3, resource: { buffer: this.poses } },
      ],
    }))
    p.dispatchWorkgroups(Math.ceil(this.bodies / 64))
    p.end()
  }

  destroy() {
    for (const b of this.store) b.destroy()
    this.poses.destroy()
    this.uniforms.destroy()
  }
}

/** Reads what each frame sounded like without holding up the simulation. */
export class Ears {
  readonly track: SoundTrack
  private free: GPUBuffer[] = []
  /** what has just landed, fading, to tell a blow from things that keep grinding */
  private recent: Hit[] = []
  pending = 0
  broken = 0
  constructor(private device: GPUDevice, private built: Built, frames: number, blasts: SoundTrack['blasts']) {
    this.track = silence(frames, blasts)
  }

  listen(enc: GPUCommandEncoder, stats: GPUBuffer, frame: number): () => void {
    const b = this.free.pop() ?? this.device.createBuffer({ size: STATS, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })
    enc.copyBufferToBuffer(stats, 0, b, 0, STATS)
    this.pending++
    return () =>
      b.mapAsync(GPUMapMode.READ).then(() => {
        const u = new Uint32Array(b.getMappedRange().slice(0))
        b.unmap()
        this.free.push(b)
        this.pending--
        const t = this.track
        t.rumble[frame] = u[0] / 10 // kilojoules; scaled for the ear by the caller
        t.crack[frame] = u[1] / 1e3 // square metres
        t.glass[frame] = u[2] / 1e4
        t.wood[frame] = u[8] / 1e4
        t.metal[frame] = u[9] / 1e4
        this.broken += u[3]
        const w = Math.max(1, u[7]) / 16
        t.center.set(u[7] ? [u[4] / w - 512, u[5] / w, u[6] / w - 512] : [0, 5, 0], frame * 3)
        t.hits[frame] = this.blows(u)
      }, () => {})
  }

  /** Pieces of one slab land together and are heard as one. */
  private blows(u: Uint32Array): Hit[] {
    const all: (Hit & { most: number })[] = []
    for (let k = 0; k < HITS; k++) {
      const [joules, who, at] = u.subarray(12 + k * 3, 15 + k * 3)
      if (joules < 5) continue
      const id = who & 0x3ffff, mass = this.built.mass[id] || 100
      all.push({ pos: [(at & 2047) / 4 - 256, ((at >>> 11) & 1023) / 4 - 16, (at >>> 21) / 4 - 256], energy: Math.min(joules, 400 * mass) / 1000, mass, kind: sounds[this.built.stuff[id]], most: 0 })
    }
    all.sort((a, b) => b.energy - a.energy)
    const out: typeof all = []
    for (const h of all) {
      const near = out.find(o => (o.kind === h.kind || h.energy < o.most * 0.2) && Math.hypot(o.pos[0] - h.pos[0], o.pos[1] - h.pos[1], o.pos[2] - h.pos[2]) < 2.5)
      if (!near) { out.push({ ...h, most: h.energy }); continue }
      near.energy += h.energy
      near.mass += h.mass
    }
    // what goes on where something has just landed is still the same blow, unless it is harder
    const heard = out.filter(h => {
      const last = this.recent.find(r => Math.hypot(r.pos[0] - h.pos[0], r.pos[1] - h.pos[1], r.pos[2] - h.pos[2]) < 2.5 && (r.kind === h.kind || r.energy > h.energy * 2))
      if (last && last.energy > h.energy * 0.7) return false
      this.recent.push({ ...h })
      return true
    })
    for (const r of this.recent) r.energy *= 0.8
    this.recent = this.recent.filter(r => r.energy > 0.02)
    return heard.filter(h => h.energy > 0.02).sort((a, b) => b.energy - a.energy).slice(0, 12).map(({ most: _, ...h }) => h)
  }
}
