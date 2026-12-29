import { FPS, type DustView, type Vec3 } from '../contracts'
import { buffer } from '../gpu'
import { norm, smooth } from '../math'
import { halfFormat, Kernel, volume, type Args } from './kernel'
import type { DustSim } from './sim'

/** One moment of the cloud, ready to be drawn.
 *  density: x times the uniform `scale` is the extinction per metre, y = share of the space that is dusty.
 *  light: b = openness towards the ground, a = sunlight past the nearest three cells */
export interface DustVolume extends DustView {
  /** xyz: how far the grains here have come since the detail pattern was laid out, for two overlapping generations that
   *  live long and two that are renewed quickly. w of the first: 0 .. 1, how much to use of the quick ones, which is
   *  where the air shears so much that the pattern would be drawn out into threads. w of the second and fourth: by
   *  how many mip levels the flow has squeezed the pattern of that pair */
  flow: GPUTextureView[]
  /** distance to the nearest block of 4^3 cells that has dust, in blocks */
  empty: GPUTextureView
  /** half the resolution of density */
  lightSize: Vec3
}

export const VIEW = /* wgsl */ `
struct View {
  min: vec3f, cell: f32,
  dims: vec3f, scale: f32,
  gen: array<vec4f, 4>, // per generation: offset of its pattern, weight
  sun: vec3f, time: f32,
}
`

/** m2 of shadow per kilogram of airborne dust */
export const OPACITY = 40

/** extinction per metre that dense dust approaches */
const THICK = 5

/** share of dusty space that is not worth drawing */
export const EMPTY = 0.01

const KEY = 2 // recorded frames per stored moment
const KEY_DT = KEY / FPS
const QUICK = 6 // so many times shorter do the quick generations live
const BRICK = 72 // words per brick of 8^3: eight blocks of 4^3, each two 16-bit end points and 64 4-bit weights
const CHUNK = 48 << 20
const VMAX = 60

const HISTORY = /* wgsl */ `
struct R { q: vec3i, tilesY: i32, key: f32, period: f32, keys: f32, h: f32, base0: u32, base1: u32, r0: u32, r1: u32, min: vec3f, r2: f32, sun: vec3f, r3: f32 }
fn past1(p: vec3f, k: i32) -> vec3f {
  let q = vec3f(r.q);
  let o = vec3f(0, f32(k % r.tilesY), f32(k / r.tilesY)) * q;
  let c = clamp(p, vec3f(.5), q - .5) + o;
  let s = textureSampleLevel(H, lin, c / vec3f(textureDimensions(H)), 0.).xyz;
  return s * abs(s) * ${VMAX}.;
}
fn past(p: vec3f, key: f32) -> vec3f { // velocity; p in quarter cells
  let k = clamp(key, 0., r.keys - 1.);
  let a = i32(floor(k));
  return mix(past1(p, a), past1(p, min(a + 1, i32(r.keys) - 1)), k - floor(k));
}
`

export class DustRecorder {
  readonly view: DustVolume
  private owned: { destroy(): void }[] = []
  private pools: GPUBuffer[] = []
  private table: GPUBuffer
  private counter: GPUBuffer
  private ru: GPUBuffer
  private uniforms: GPUBuffer
  private history: GPUTexture
  private q: Vec3
  private bricks: Vec3
  private tilesY: number
  private keyPool: number[] = []
  private keys = 0
  private used = 0
  private pending = 0
  private lastKey = 0
  private largest = 256 << 10
  private reads: { buf: GPUBuffer; pool: number }[] = []
  private free: GPUBuffer[] = []
  private decoded = [-1, -1]
  private asked = -1
  private shown = -1
  private fresh = false
  private k: Record<string, Kernel> = {}
  private encodeGroups = new Map<string, GPUBindGroup>()
  private decodeGroups = new Map<string, GPUBindGroup>()
  private encodeArgs: (pool: GPUBuffer, odd: number) => Args
  private decodeArgs: (pool: GPUBuffer, slot: number) => Args
  private slotU: GPUBuffer[]

  constructor(private device: GPUDevice, private sim: DustSim, frames: number) {
    const n = sim.cells
    const own = <T extends { destroy(): void }>(x: T) => (this.owned.push(x), x)
    const maxKeys = Math.ceil(frames / KEY) + 1
    this.q = n.map(x => x / 4) as Vec3
    this.bricks = n.map(x => x / 8) as Vec3
    const nb = this.bricks[0] * this.bricks[1] * this.bricks[2]
    const q = this.q
    this.tilesY = Math.min(maxKeys, Math.floor(2048 / q[1]))
    let tilesZ = Math.ceil(maxKeys / this.tilesY)
    this.tilesY = Math.ceil(maxKeys / tilesZ)
    this.history = own(volume(device, 'dust history', [q[0], q[1] * this.tilesY, q[2] * tilesZ], 'rgba8snorm'))
    this.table = own(buffer(device, 'dust bricks', nb * maxKeys * 4))
    this.counter = own(buffer(device, 'dust counter', 16))
    this.ru = own(buffer(device, 'dust recorder', 96, GPUBufferUsage.UNIFORM))
    this.uniforms = own(buffer(device, 'dust view', 112, GPUBufferUsage.UNIFORM))
    this.slotU = [0, 1, 2].map(i => own(buffer(device, `dust slot ${i}`, 32, GPUBufferUsage.UNIFORM)))
    this.pools.push(buffer(device, 'dust pool 0', CHUNK))
    const f1 = halfFormat(device, 1)
    const A = [0, 1].map(i => own(volume(device, `dust key ${i}`, n, f1)))
    const f2 = halfFormat(device, 2) // 8 bits would show their steps in a thin veil
    const density = own(volume(device, 'dust density', n, f2, 4))
    const raw = [0, 1].map(i => own(volume(device, `dust raw ${i}`, n, f2)))
    const empty = [0, 1].map(i => own(volume(device, `dust empty ${i}`, q, f1)))
    const half = n.map(x => x / 2) as Vec3
    const light = own(volume(device, 'dust light', half, 'rgba16float'))
    const flow = [0, 1, 2, 3].map(i => own(volume(device, `dust flow ${i}`, q, 'rgba16float')))
    const path = [0, 1, 2, 3].map(i => own(volume(device, `dust path ${i}`, q, 'rgba16float')))
    const lin = device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' })
    const mip = (l: number) => density.createView({ baseMipLevel: l, mipLevelCount: 1 })
    this.view = {
      density: density.createView(), light: light.createView(), uniforms: this.uniforms,
      flow: flow.map(f => f.createView()), empty: empty[1].createView(), lightSize: half,
    }
    const ru = { buffer: this.ru }

    // Recording
    const SLOT = `struct Slot { bricks: vec3u, base: u32, words: u32, a: u32, b: u32, c: u32 }\n`
    this.encodeArgs = (pool, odd) => ({
      '<uniform> s: Slot': { buffer: this.slotU[2] },
      'D: texture_3d<f32>': sim.dustPair[odd].createView(),
      '<storage, read_write> bricks: array<u32>': { buffer: this.table },
      '<storage, read_write> pool: array<u32>': { buffer: pool },
      '<storage, read_write> count: atomic<u32>': { buffer: this.counter },
    })
    this.k.encode = new Kernel(device, 'dust encode', this.encodeArgs(this.pools[0], 0), SLOT + /* wgsl */ `
var<workgroup> top: array<f32, 8>;
var<workgroup> at: u32;
@compute @workgroup_size(8) fn main(@builtin(workgroup_id) w: vec3u, @builtin(local_invocation_index) li: u32) {
  let o = w * 8u + 4u * vec3u(li & 1u, (li >> 1u) & 1u, li >> 2u);
  var v: array<f32, 64>;
  var lo = 1.; var hi = 0.;
  for (var i = 0u; i < 64u; i++) {
    let x = sqrt(min(textureLoad(D, o + vec3u(i & 3u, (i >> 2u) & 3u, i >> 4u), 0).x * ${OPACITY}. / 64., 1.));
    v[i] = x; lo = min(lo, x); hi = max(hi, x);
  }
  top[li] = hi;
  workgroupBarrier();
  if (li == 0u) {
    var m = 0.;
    for (var i = 0; i < 8; i++) { m = max(m, top[i]); }
    var a = 0u;
    if (m > .006) {
      let c = atomicAdd(&count, ${BRICK}u);
      if (c + ${BRICK}u <= s.words) { a = c + 1u; }
    }
    at = a;
    bricks[s.base + w.x + s.bricks.x * (w.y + s.bricks.y * w.z)] = a;
  }
  let a = workgroupUniformLoad(&at);
  if (a == 0u) { return; }
  let p = a - 1u + li * 9u;
  pool[p] = pack2x16unorm(vec2f(lo, hi));
  for (var k = 0u; k < 8u; k++) {
    var bits = 0u;
    for (var i = 0u; i < 8u; i++) { bits |= u32(round(saturate((v[k * 8u + i] - lo) / max(hi - lo, 1e-6)) * 15.)) << (4u * i); }
    pool[p + 1u + k] = bits;
  }
}`)
    this.k.air = new Kernel(device, 'dust record air', this.airArgs(0), SLOT + /* wgsl */ `
fn vel(p: vec3f) -> vec3f {
  let q = 1. / vec3f(textureDimensions(V));
  return vec3f(
    textureSampleLevel(V, lin, (p + vec3f(.5, 0, 0)) * q, 0.).x,
    textureSampleLevel(V, lin, (p + vec3f(0, .5, 0)) * q, 0.).y,
    textureSampleLevel(V, lin, (p + vec3f(0, 0, .5)) * q, 0.).z);
}
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let n = vec3f(textureDimensions(V));
  var sum = vec4f(0);
  for (var i = 0; i < 8; i++) {
    let p = vec3f(g) * 4. + 1. + 2. * vec3f(vec3i(i & 1, (i >> 1) & 1, i >> 2));
    sum += vec4f(vel(p), 1) * (.01 + textureSampleLevel(D, lin, p / n, 0.).x);
  }
  let v = clamp(sum.xyz / sum.w / ${VMAX}., vec3f(-1), vec3f(1));
  textureStore(H, vec3u(g.x, g.y + s.a, g.z + s.b), vec4f(sign(v) * sqrt(abs(v)), 0));
}`)

    // Playback
    this.decodeArgs = (pool, slot) => ({
      '<uniform> s: Slot': { buffer: this.slotU[slot] },
      '<storage, read> bricks: array<u32>': { buffer: this.table },
      '<storage, read> pool: array<u32>': { buffer: pool },
      [`O: texture_storage_3d<${f1}, write>`]: A[slot].createView(),
    })
    this.k.decode = new Kernel(device, 'dust decode', this.decodeArgs(this.pools[0], 0), SLOT + /* wgsl */ `
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let w = g / 8u;
  let a = bricks[s.base + w.x + s.bricks.x * (w.y + s.bricks.y * w.z)];
  var v = 0.;
  if (a > 0u) {
    let c = (g / 4u) & vec3u(1);
    let p = a - 1u + 9u * (c.x + 2u * c.y + 4u * c.z);
    let e = unpack2x16unorm(pool[p]);
    let l = g & vec3u(3);
    let i = l.x + 4u * l.y + 16u * l.z;
    v = mix(e.x, e.y, f32((pool[p + 1u + i / 8u] >> (4u * (i % 8u))) & 15u) / 15.);
  }
  textureStore(O, g, vec4f(v * v * 64., 0, 0, 0));
}`)
    this.k.blend = new Kernel(device, 'dust moment', {
      '<uniform> r: R': ru,
      'H: texture_3d<f32>': this.history.createView(),
      'A: texture_3d<f32>': A[0].createView(),
      'B: texture_3d<f32>': A[1].createView(),
      'lin: sampler': lin,
      [`O: texture_storage_3d<${f2}, write>`]: raw[0].createView(),
    }, HISTORY + /* wgsl */ `
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let p = vec3f(g) + .5;
  let n = vec3f(textureDimensions(A));
  let f = fract(r.key);
  let v = past(p / 4., r.key) * ${KEY_DT} / r.h;
  let a = textureSampleLevel(A, lin, (p - v * f) / n, 0.).x;
  let b = textureSampleLevel(B, lin, (p + v * (1. - f)) / n, 0.).x;
  // More than this cannot be told from it by eye, but would make steps of the cells at the edges.
  let top = ${THICK} * .9 / r.h;
  let s = 1. - exp(-mix(a, b, f) / top);
  textureStore(O, g, vec4f(s, 1. - exp(-s * ${THICK / 0.22}), 0, 0));
}`)
    // Two small blurs give the painter an edge several cells wide to carve billows into, free of the grid.
    for (const i of [0, 1])
      this.k[`blur${i}`] = new Kernel(device, 'dust blur', {
        'A: texture_3d<f32>': raw[i].createView(), 'lin: sampler': lin, [`O: texture_storage_3d<${f2}, write>`]: i ? mip(0) : raw[1].createView(),
      }, /* wgsl */ `
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let q = 1. / vec3f(textureDimensions(A));
  let p = vec3f(g) + .5;
  var s = vec4f(0);
  for (var i = 0; i < 8; i++) {
    s += textureSampleLevel(A, lin, (p + ${i ? 1.25 : 0.85} * (2. * vec3f(vec3i(i & 1, (i >> 1) & 1, i >> 2)) - 1.)) * q, 0.);
  }
  textureStore(O, g, s / 8.);
}`)
    for (let l = 1; l < 4; l++)
      this.k[`mip${l}`] = new Kernel(device, 'dust mip', {
        'A: texture_3d<f32>': mip(l - 1), 'lin: sampler': lin, [`O: texture_storage_3d<${f2}, write>`]: mip(l),
      }, /* wgsl */ `
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  textureStore(O, g, textureSampleLevel(A, lin, (vec3f(g) + .5) / vec3f(textureDimensions(O)), 0.));
}`)
    this.k.full = new Kernel(device, 'dust full', {
      'A: texture_3d<f32>': mip(0), [`O: texture_storage_3d<${f1}, write>`]: empty[0].createView(),
    }, /* wgsl */ `
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let n = vec3i(textureDimensions(A)) - 1;
  var m = 0.;
  for (var z = -1; z < 5; z++) { for (var y = -1; y < 5; y++) { for (var x = -1; x < 5; x++) { // and the cells around, which the filter mixes in
    m = max(m, textureLoad(A, clamp(vec3i(g) * 4 + vec3i(x, y, z), vec3i(0), n), 0).y);
  } } }
  textureStore(O, g, vec4f(select(9., 0., m > ${EMPTY}), 0, 0, 0));
}`)
    // Distance along one axis after the other, back and forth between the two textures.
    ;['vec3i(1, 0, 0)', 'vec3i(0, 1, 0)', 'vec3i(0, 0, 1)'].forEach((axis, i) => {
      this.k[`empty${i}`] = new Kernel(device, 'dust empty', {
        'A: texture_3d<f32>': empty[i % 2].createView(), [`O: texture_storage_3d<${f1}, write>`]: empty[(i + 1) % 2].createView(),
      }, /* wgsl */ `
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let n = vec3i(textureDimensions(A));
  var d = 9.;
  for (var i = -8; i <= 8; i++) {
    let q = vec3i(g) + i * ${axis};
    if (all(q >= vec3i(0)) && all(q < n)) { d = min(d, max(f32(abs(i)), textureLoad(A, q, 0).x)); }
  }
  textureStore(O, g, vec4f(d, 0, 0, 0));
}`)
    })
    for (const quick of [0, 1])
      this.k[`flow${quick}`] = new Kernel(device, 'dust flow', {
        '<uniform> r: R': ru,
        'H: texture_3d<f32>': this.history.createView(),
        'lin: sampler': lin,
        'O0: texture_storage_3d<rgba16float, write>': path[quick * 2].createView(),
        'O1: texture_storage_3d<rgba16float, write>': path[quick * 2 + 1].createView(),
      }, HISTORY + /* wgsl */ `
fn walk(start: vec3f, age: f32) -> vec3f { // metres travelled during the last \`age\` keys
  let N = ${quick ? 8 : 20};
  let ds = age / f32(N);
  let s = ds * ${KEY_DT} / (4. * r.h);
  var p = start;
  var k = r.key;
  for (var i = 0; i < N; i++) {
    let m = p - .5 * s * past(p, k - .25 * ds);
    p -= s * past(m, k - .5 * ds);
    k -= ds;
  }
  return (p - start) * 4. * r.h;
}
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let p = vec3f(g) + .5;
  let period = r.period${quick ? ` / ${QUICK}.` : ''};
  let x = past(p + vec3f(1, 0, 0), r.key) - past(p - vec3f(1, 0, 0), r.key);
  let y = past(p + vec3f(0, 1, 0), r.key) - past(p - vec3f(0, 1, 0), r.key);
  let z = past(p + vec3f(0, 0, 1), r.key) - past(p - vec3f(0, 0, 1), r.key);
  let shear = sqrt(dot(x, x) + dot(y, y) + dot(z, z)) / (8. * r.h);
  let life = r.period * ${KEY_DT};
  textureStore(O0, g, vec4f(walk(p, fract(r.key / period) * period), smoothstep(.9, 2.8, shear * life)));
  textureStore(O1, g, vec4f(walk(p, fract(r.key / period + .5) * period), 0));
}`)
    for (const quick of [0, 1])
      this.k[`squeeze${quick}`] = new Kernel(device, 'dust squeeze', {
        '<uniform> r: R': ru,
        'A: texture_3d<f32>': path[quick * 2].createView(),
        'B: texture_3d<f32>': path[quick * 2 + 1].createView(),
        'O0: texture_storage_3d<rgba16float, write>': flow[quick * 2].createView(),
        'O1: texture_storage_3d<rgba16float, write>': flow[quick * 2 + 1].createView(),
      }, /* wgsl */ `
struct R { q: vec3i, tilesY: i32, key: f32, period: f32, keys: f32, h: f32 }
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let p = vec3i(g);
  var m = 1.;
  for (var i = 0; i < 3; i++) {
    var e = vec3i(0);
    e[i] = 1;
    let a = max(p - e, vec3i(0)); let b = min(p + e, r.q - 1);
    let d = 1. / (4. * r.h * f32(b[i] - a[i]));
    m = max(m, length(vec3f(e) + d * (textureLoad(A, b, 0).xyz - textureLoad(A, a, 0).xyz)));
    m = max(m, length(vec3f(e) + d * (textureLoad(B, b, 0).xyz - textureLoad(B, a, 0).xyz)));
  }
  textureStore(O0, g, textureLoad(A, p, 0));
  textureStore(O1, g, vec4f(textureLoad(B, p, 0).xyz, min(log2(m), 5.)));
}`)
    this.k.light = new Kernel(device, 'dust light', {
      '<uniform> r: R': ru,
      'D: texture_3d<f32>': density.createView(),
      'lin: sampler': lin,
      'O: texture_storage_3d<rgba16float, write>': light.createView(),
    }, /* wgsl */ `
struct R { q: vec3i, tilesY: i32, key: f32, period: f32, keys: f32, h: f32, base0: u32, base1: u32, r0: u32, r1: u32, min: vec3f, r2: f32, sun: vec3f, r3: f32 }
fn depth(p0: vec3f, dir: vec3f, start: f32, first: f32, grow: f32, steps: i32) -> f32 { // optical depth; lengths in cells
  let n = vec3f(textureDimensions(D));
  var t = start; var l = first; var sum = 0.;
  for (var i = 0; i < steps; i++) {
    let p = p0 + dir * (t + .5 * l);
    if (any(p < vec3f(0)) || any(p > n) || sum > 30.) { break; }
    sum += textureSampleLevel(D, lin, p / n, clamp(log2(l * .8), 0., 3.)).x * l;
    t += l; l *= grow;
  }
  return sum * ${THICK} * .9;
}
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let p = (vec3f(g) + .5) * 2.;
  let sun = exp(-depth(p, r.sun, .6, 1.3, 1.14, 26));
  var sky = .3 * exp(-.6 * depth(p, vec3f(0, 1, 0), .5, 2., 1.5, 9));
  for (var i = 0; i < 5; i++) {
    let a = f32(i) * 1.2566 + .4;
    sky += .14 * exp(-.6 * depth(p, vec3f(.8 * cos(a), .6, .8 * sin(a)), .5, 2., 1.5, 9));
  }
  let ground = exp(-.6 * depth(p, vec3f(0, -1, 0), .5, 2., 1.5, 7));
  // The painter looks for itself at what is nearer than three cells.
  let far = exp(-depth(p, r.sun, 3., 1.6, 1.16, 22));
  textureStore(O, g, vec4f(sun, sky, ground, far));
}`)
  }

  private airArgs(odd: number): Args {
    const lin = this.device.createSampler({ magFilter: 'linear', minFilter: 'linear' })
    return {
      '<uniform> s: Slot': { buffer: this.slotU[2] },
      'V: texture_3d<f32>': this.sim.velocity.createView(),
      'D: texture_3d<f32>': this.sim.dustPair[odd].createView(),
      'lin: sampler': lin,
      'H: texture_storage_3d<rgba8snorm, write>': this.history.createView(),
    }
  }

  private put(enc: GPUCommandEncoder, dst: GPUBuffer, data: ArrayBuffer) {
    const b = this.device.createBuffer({ size: data.byteLength, usage: GPUBufferUsage.COPY_SRC, mappedAtCreation: true })
    new Uint8Array(b.getMappedRange()).set(new Uint8Array(data))
    b.unmap()
    enc.copyBufferToBuffer(b, 0, dst, 0, data.byteLength)
  }

  record(enc: GPUCommandEncoder, frame: number): void {
    if (frame % KEY) return
    const key = frame / KEY
    const [bx, by, bz] = this.bricks
    // Start a new pool while the worst that may still be on its way fits into this one.
    if (this.used + (this.pending + 1.5) * this.largest * 1.5 > CHUNK) {
      this.pools.push(buffer(this.device, `dust pool ${this.pools.length}`, CHUNK))
      enc.clearBuffer(this.counter)
      this.used = 0
      this.pending = 0
      this.lastKey = 0
      if (this.bytes > 520e6) console.warn(`[dust] recording has grown to ${(this.bytes / 1e6).toFixed(0)} MB`)
    }
    const pool = this.pools.length - 1
    const odd = this.sim.dust === this.sim.dustPair[1] ? 1 : 0
    const u = new Uint32Array(8)
    u.set([bx, by, bz, key * bx * by * bz, CHUNK / 4, (key % this.tilesY) * this.q[1], Math.floor(key / this.tilesY) * this.q[2]])
    this.put(enc, this.slotU[2], u.buffer)
    const id = `${pool} ${odd}`
    if (!this.encodeGroups.has(id)) this.encodeGroups.set(id, this.k.encode.bind(this.encodeArgs(this.pools[pool], odd)))
    if (!this.encodeGroups.has(`air ${odd}`)) this.encodeGroups.set(`air ${odd}`, this.k.air.bind(this.airArgs(odd)))
    const p = enc.beginComputePass({ label: 'dust record' })
    this.k.encode.run(p, bx, by, bz, this.encodeGroups.get(id))
    this.k.air.run(p, this.q[0] / 4, this.q[1] / 4, this.q[2] / 4, this.encodeGroups.get(`air ${odd}`))
    p.end()
    const buf = this.free.pop() ?? this.device.createBuffer({ size: 16, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })
    enc.copyBufferToBuffer(this.counter, 0, buf, 0, 16)
    this.reads.push({ buf, pool })
    this.pending++
    this.keyPool[key] = pool
    this.keys = key + 1
    this.decoded = this.decoded.map(k => (k >= key ? -1 : k))
  }

  async afterSubmit(): Promise<void> {
    const reads = this.reads
    this.reads = []
    await Promise.all(reads.map(async ({ buf, pool }) => {
      await buf.mapAsync(GPUMapMode.READ)
      const now = new Uint32Array(buf.getMappedRange())[0] * 4
      buf.unmap()
      this.free.push(buf)
      if (pool !== this.pools.length - 1) return
      this.largest = Math.max(256 << 10, now - this.lastKey, this.largest * 0.97)
      this.lastKey = this.used = Math.max(this.used, now)
      this.pending--
    }))
  }

  seek(enc: GPUCommandEncoder, frame: number, sunDir: Vec3): void {
    if (!this.keys) return
    // While the film runs, every second picture shows the cloud of the one before: nobody can tell, and it saves a third
    // of what dust costs. As soon as the film stands still the cloud is exact again.
    const runs = frame !== this.asked && Math.abs(frame - this.shown) < 2.5
    this.asked = frame
    this.fresh = !(runs && this.fresh)
    if (!this.fresh) return
    this.shown = frame
    const key = Math.min(Math.max(frame / KEY, 0), this.keys - 1)
    const a = Math.floor(key)
    const b = Math.min(a + 1, this.keys - 1)
    const [bx, by, bz] = this.bricks
    const d = this.sim.domain
    const h = d.cell
    const sun = norm(sunDir)
    // One generation of the detail pattern lives this many keys; small eddies turn faster than large ones.
    const period = Math.round((2 * Math.sqrt(h / 0.9)) / KEY_DT)
    const r = new ArrayBuffer(96)
    new Int32Array(r).set([...this.q, this.tilesY], 0)
    new Float32Array(r).set([key, period, this.keys, h], 4)
    new Float32Array(r).set([...d.min, 0, ...sun, 0], 12)
    this.put(enc, this.ru, r)
    const generations = [0, 0.5, 0, 0.5].flatMap((lag, i) => {
      const phase = (key / period) * (i > 1 ? QUICK : 1) + lag
      const c = Math.floor(phase) * 4 + i + 1 // every generation gets another part of the pattern
      // One of the two leads most of the time: an even mix of both would wash out the creases.
      const lead = smooth(0.12, 0.38, Math.min(phase % 1, 1 - (phase % 1)))
      return [...[7.31, 3.77, 11.93].map(x => (c * x * h) % (1000 * h)), Math.sin((Math.PI / 2) * lead)]
    })
    this.put(enc, this.uniforms, new Float32Array([
      ...d.min, h, ...this.sim.cells, (THICK * 0.9) / h, ...generations, ...sun, key * KEY_DT,
    ]).buffer)
    const p0 = [a, b]
    // The two decoded moments change places while playing, so usually only one has to be unpacked.
    p0.forEach((k, slot) => {
      if (this.decoded[slot] === k) return
      const u = new Uint32Array(8)
      u.set([bx, by, bz, k * bx * by * bz])
      this.put(enc, this.slotU[slot], u.buffer)
    })
    const [x, y, z] = this.sim.cells.map(c => c / 4)
    const p = enc.beginComputePass({ label: 'dust moment' })
    p0.forEach((k, slot) => {
      if (this.decoded[slot] === k) return
      this.decoded[slot] = k
      const id = `${this.keyPool[k]} ${slot}`
      if (!this.decodeGroups.has(id)) this.decodeGroups.set(id, this.k.decode.bind(this.decodeArgs(this.pools[this.keyPool[k]], slot)))
      this.k.decode.run(p, x, y, z, this.decodeGroups.get(id))
    })
    this.k.blend.run(p, x, y, z)
    this.k.blur0.run(p, x, y, z)
    this.k.blur1.run(p, x, y, z)
    for (let l = 1; l < 4; l++) this.k[`mip${l}`].run(p, x / 2 ** l, y / 2 ** l, z / 2 ** l)
    for (const name of ['full', 'empty0', 'empty1', 'empty2']) this.k[name].run(p, x / 4, y / 4, z / 4)
    this.k.flow0.run(p, x / 4, y / 4, z / 4)
    this.k.flow1.run(p, x / 4, y / 4, z / 4)
    this.k.squeeze0.run(p, x / 4, y / 4, z / 4)
    this.k.squeeze1.run(p, x / 4, y / 4, z / 4)
    this.k.light.run(p, x / 2, y / 2, z / 2)
    p.end()
  }

  get bytes() {
    const q = this.q
    return this.pools.length * CHUNK + this.table.size + this.history.height * this.history.depthOrArrayLayers * q[0] * 4
  }

  destroy() {
    for (const o of [...this.owned, ...this.pools, ...this.free]) o.destroy()
  }
}
