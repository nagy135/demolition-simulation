import { FPS, type DustView, type Vec3 } from '../contracts'
import { buffer } from '../gpu'
import { norm } from '../math'
import { halfFormat, Kernel, volume, type Args } from './kernel'
import { ROW, type DustSim } from './sim'

/** One moment of the cloud, ready to be drawn. Nothing in it is made up for the picture: every wisp is dust that was
 *  carried there.
 *  density: times the uniform `scale` it is the extinction per metre.
 *  light: b = openness towards the ground */
export interface DustVolume extends DustView {
  /** sunlight that comes through the dust more than two cells of the air away */
  sun: GPUTextureView
  /** distance to the nearest brick of 8^3 cells that has dust, in bricks */
  empty: GPUTextureView
  /** a quarter of the resolution of density */
  lightSize: Vec3
  noise: GPUTextureView
}

export const VIEW = /* wgsl */ `
struct View {
  min: vec3f, cell: f32, // cells of the air; those of the density are half as wide
  dims: vec3f, scale: f32,
  sun: vec3f, time: f32,
}
`

/** m2 of shadow per kilogram of airborne dust */
const OPACITY = 14

/** optical depth of a cell that dense dust approaches. More cannot be told from it by eye, but would show the cells. */
const THICK = 1.1

/** share of THICK that is not worth drawing */
const EMPTY = 4e-4

const BRICK = 74 // words per brick of 8^3: its place, its speed, and eight blocks of 4^3, each two 16-bit end points and 64 4-bit weights
const CHUNK = 64 << 20
const VMAX = 60
/** From this size on only every second frame is kept; the dust has calmed down by then. */
const PLENTY = ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) < 8 ? 400e6 : 1000e6
/** square root of the extinction per metre, in units of 8, below which dust is left out */
const THIN = 0.004

export class DustRecorder {
  readonly view: DustVolume
  private owned: { destroy(): void }[] = []
  private pools: GPUBuffer[] = []
  private counter: GPUBuffer
  private uniforms: GPUBuffer
  private moment: GPUBuffer
  private list: GPUBuffer
  private args: GPUBuffer
  private bricks: Vec3
  private starts: GPUBuffer
  private keyPool: number[] = []
  /** the frame that each kept moment shows */
  private frames: number[] = []
  private last: number
  private used = 0
  private pending = 0
  private lastKey = 0
  private largest = 1 << 20
  private reads: { buf: GPUBuffer; pool: number }[] = []
  private free: GPUBuffer[] = []
  private decoded = [-1, -1]
  private shown = ''
  private k: Record<string, Kernel> = {}
  private groups = new Map<string, GPUBindGroup>()
  private encodeArgs: (pool: GPUBuffer, odd: number) => Args
  private where: GPUBuffer[]
  private whereArgs: (pool: GPUBuffer, slot: number) => Args
  private decodeArgs: (pool: GPUBuffer, slot: number) => Args
  private slotU: GPUBuffer[]

  constructor(private device: GPUDevice, private sim: DustSim, count: number) {
    const n = sim.cells, N = sim.fine, B = (this.bricks = sim.bricks)
    const own = <T extends { destroy(): void }>(x: T) => (this.owned.push(x), x)
    const nb = B[0] * B[1] * B[2], maxKeys = count
    this.last = count - 1
    this.starts = own(buffer(device, 'dust starts', (maxKeys + 1) * 8)) // first word and number of bricks of every moment
    this.counter = own(buffer(device, 'dust counter', 16))
    this.moment = own(buffer(device, 'dust moment', 48, GPUBufferUsage.UNIFORM))
    this.uniforms = own(buffer(device, 'dust view', 48, GPUBufferUsage.UNIFORM))
    this.slotU = [0, 1, 2].map(i => own(buffer(device, `dust slot ${i}`, 32, GPUBufferUsage.UNIFORM)))
    // where each brick of the two unpacked moments is, 0 = nowhere, and how fast it moves
    const where = [0, 1].map(i => own(buffer(device, `dust where ${i}`, nb * 4)))
    const speed = [0, 1].map(i => own(volume(device, `dust speed ${i}`, B, 'rgba16float')))
    // three lists of bricks: to unpack for either slot, and to show; each with its indirect arguments
    this.list = own(buffer(device, 'dust lists', (nb + 64) * 4 * 3))
    this.args = own(buffer(device, 'dust lists args', 96, GPUBufferUsage.INDIRECT))
    const state = own(buffer(device, 'dust state', nb * 4)) // bit 0, 1: unpacked in that slot; bit 2: shown
    this.pools.push(buffer(device, 'dust pool 0', CHUNK))
    const f1 = halfFormat(device, 1)
    const A = [0, 1].map(i => own(volume(device, `dust key ${i}`, N, f1)))
    const density = own(volume(device, 'dust density', N, f1, 4))
    const empty = [0, 1].map(i => own(volume(device, `dust empty ${i}`, B, f1)))
    const half = n.map(x => x / 2) as Vec3
    const light = own(volume(device, 'dust light', half, 'rgba16float'))
    const sun = own(volume(device, 'dust sun', n, f1))
    const lin = device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' })
    const wrap = device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' })
    const mip = (l: number) => density.createView({ baseMipLevel: l, mipLevelCount: 1 })
    this.view = { density: density.createView(), light: light.createView(), uniforms: this.uniforms, sun: sun.createView(), empty: empty[1].createView(), lightSize: half, noise: sim.noise.createView() }

    const at = `const B = vec3i(${B.join(', ')});\nfn at(b: vec3i) -> u32 { return u32(b.x + B.x * (b.y + B.y * b.z)); }\nfn brick(i: i32) -> vec3i { return vec3i(i % B.x, (i / B.x) % B.y, i / (B.x * B.y)); }\nfn cell(li: u32) -> vec3i { return vec3i(vec3u(li & 3u, (li >> 2u) & 3u, li >> 4u)); }\n`

    // Recording
    const SLOT = `struct Slot { key: u32, words: u32, a: u32, b: u32 }\n`
    this.encodeArgs = (pool, odd) => ({
      '<uniform> s: Slot': { buffer: this.slotU[2] },
      '<storage, read> list: array<u32>': { buffer: sim.list },
      'D: texture_3d<f32>': sim.dustPair[odd].createView(),
      'V: texture_3d<f32>': sim.velocity.createView(),
      'lin: sampler': lin,
      '<storage, read_write> pool: array<u32>': { buffer: pool },
      '<storage, read_write> count: atomic<u32>': { buffer: this.counter },
    })
    this.k.encode = new Kernel(device, 'dust encode', this.encodeArgs(this.pools[0], 0), SLOT + at + /* wgsl */ `
var<workgroup> top: array<f32, 8>;
var<workgroup> put: u32;
var<workgroup> many: u32;
fn vel(p: vec3f) -> vec3f {
  let q = 1. / vec3f(textureDimensions(V));
  return vec3f(
    textureSampleLevel(V, lin, (p + vec3f(.5, 0, 0)) * q, 0.).x,
    textureSampleLevel(V, lin, (p + vec3f(0, .5, 0)) * q, 0.).y,
    textureSampleLevel(V, lin, (p + vec3f(0, 0, .5)) * q, 0.).z);
}
@compute @workgroup_size(8) fn main(@builtin(workgroup_id) w: vec3u, @builtin(local_invocation_index) li: u32) {
  if (li == 0u) { many = list[0]; }
  let j = w.x + w.y * ${ROW}u;
  if (j >= workgroupUniformLoad(&many)) { return; }
  let b = brick(i32(list[1u + j]));
  let o = b * 8 + 4 * vec3i(vec3u(li & 1u, (li >> 1u) & 1u, li >> 2u));
  var v: array<f32, 64>;
  var lo = 1.; var hi = 0.;
  for (var i = 0u; i < 64u; i++) {
    let r = sqrt(min(textureLoad(D, o + cell(i), 0).x * ${OPACITY}. / 64., 1.));
    let x = r * smoothstep(${THIN}, ${THIN * 2.5}, r); // fades out what is too thin to keep, so that no brick ends in an edge
    v[i] = x; lo = min(lo, x); hi = max(hi, x);
  }
  top[li] = hi;
  workgroupBarrier();
  if (li == 0u) {
    var m = 0.;
    for (var i = 0; i < 8; i++) { m = max(m, top[i]); }
    put = 0u;
    if (m > ${THIN}) {
      let c = atomicAdd(&count, ${BRICK}u);
      if (c + ${BRICK}u <= s.words) {
        put = c + 1u;
        var sum = vec4f(0); // the speed of the dust rather than of the air around it
        for (var i = 0; i < 8; i++) {
          let p = vec3f(b) * 4. + 1. + 2. * vec3f(vec3i(i & 1, (i >> 1) & 1, i >> 2));
          sum += vec4f(vel(p), 1) * (.001 + textureSampleLevel(D, lin, p / vec3f(textureDimensions(V)), 0.).x);
        }
        let q = clamp(sum.xyz / sum.w / ${VMAX}., vec3f(-1), vec3f(1));
        let k = vec3u(round((sign(q) * sqrt(abs(q)) * .5 + .5) * 1023.));
        pool[c] = u32(at(b));
        pool[c + 1u] = k.x | (k.y << 10u) | (k.z << 20u);
      }
    }
  }
  let a = workgroupUniformLoad(&put);
  if (a == 0u) { return; }
  let p = a + 1u + li * 9u;
  pool[p] = pack2x16unorm(vec2f(lo, hi));
  for (var k = 0u; k < 8u; k++) {
    var bits = 0u;
    for (var i = 0u; i < 8u; i++) { bits |= u32(round(saturate((v[k * 8u + i] - lo) / max(hi - lo, 1e-6)) * 15.)) << (4u * i); }
    pool[p + 1u + k] = bits;
  }
}`)
    // The bricks of a moment lie one after the other. Written down before and after: where they start, and how many.
    this.k.start = new Kernel(device, 'dust start', {
      '<uniform> s: Slot': { buffer: this.slotU[2] }, '<storage, read> count: array<u32>': { buffer: this.counter }, '<storage, read_write> starts: array<vec2u>': { buffer: this.starts },
    }, SLOT + '@compute @workgroup_size(1) fn main() { starts[s.key] = vec2u(count[0], 0u); }')
    this.k.end = new Kernel(device, 'dust end', {
      '<uniform> s: Slot': { buffer: this.slotU[2] }, '<storage, read_write> count: array<u32>': { buffer: this.counter }, '<storage, read_write> starts: array<vec2u>': { buffer: this.starts },
    }, SLOT + `@compute @workgroup_size(1) fn main() { // what no longer fitted was not written
  let whole = s.words / ${BRICK}u;
  count[0] = min(count[0], whole * ${BRICK}u);
  starts[s.key].y = (count[0] - starts[s.key].x) / ${BRICK}u;
}`)

    // Playback. The bricks that a moment has, and those that the one before left behind, are written; all others stay.
    this.whereArgs = (pool, slot) => ({
      '<uniform> s: Slot': { buffer: this.slotU[slot] },
      '<storage, read> starts: array<vec2u>': { buffer: this.starts },
      '<storage, read> pool: array<u32>': { buffer: pool },
      '<storage, read_write> places: array<u32>': { buffer: where[slot] },
      'O: texture_storage_3d<rgba16float, write>': speed[slot].createView(),
    })
    this.decodeArgs = (pool, slot) => ({
      '<storage, read> list: array<u32>': { buffer: this.list },
      '<storage, read> places: array<u32>': { buffer: where[slot] },
      '<storage, read> pool: array<u32>': { buffer: pool },
      [`O: texture_storage_3d<${f1}, write>`]: A[slot].createView(),
    })
    this.where = where
    const LISTS = at + `const PART = ${nb + 64}u;\nstruct Lists { x: array<atomic<u32>> }\n`
    for (const slot of [0, 1]) {
      this.k[`where${slot}`] = new Kernel(device, 'dust where', this.whereArgs(this.pools[0], slot), SLOT + at + /* wgsl */ `
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g: vec3u) {
  let part = starts[s.key];
  if (g.x >= part.y) { return; }
  let a = part.x + g.x * ${BRICK}u;
  let q = vec3f((vec3u(pool[a + 1u]) >> vec3u(0u, 10u, 20u)) & vec3u(1023u)) / 511.5 - 1.;
  places[pool[a]] = a + 3u;
  textureStore(O, brick(i32(pool[a])), vec4f(q * abs(q) * ${VMAX}., 1));
}`)
      this.k[`still${slot}`] = new Kernel(device, 'dust still', { 'O: texture_storage_3d<rgba16float, write>': speed[slot].createView() },
        '@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) { textureStore(O, g, vec4f(0)); }')
      this.k[`plan${slot}`] = new Kernel(device, 'dust plan', {
        '<storage, read> places: array<u32>': { buffer: where[slot] },
        '<storage, read_write> state: array<u32>': { buffer: state }, '<storage, read_write> lists: Lists': { buffer: this.list },
      }, LISTS + /* wgsl */ `
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let b = vec3i(g);
  if (any(b >= B)) { return; }
  let i = at(b);
  let now = select(0u, ${1 << slot}u, places[i] > 0u);
  if ((now | (state[i] & ${1 << slot}u)) > 0u) { atomicStore(&lists.x[${slot}u * PART + 1u + atomicAdd(&lists.x[${slot}u * PART], 1u)], i); }
  state[i] = (state[i] & ${7 - (1 << slot)}u) | now;
}`)
    }
    this.k.plan2 = new Kernel(device, 'dust plan', { '<storage, read_write> state: array<u32>': { buffer: state }, '<storage, read_write> lists: Lists': { buffer: this.list } }, LISTS + /* wgsl */ `
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let b = vec3i(g);
  if (any(b >= B)) { return; }
  let i = at(b);
  var on = 0u;
  for (var k = 0; k < 27; k++) {
    let c = b + vec3i(k % 3, (k / 3) % 3, k / 9) - 1;
    if (all(c >= vec3i(0)) && all(c < B)) { on |= was[at(c)] & 3u; }
  }
  if (on > 0u || (was[i] & 4u) > 0u) { atomicStore(&lists.x[2u * PART + 1u + atomicAdd(&lists.x[2u * PART], 1u)], i); }
  state[i] = (was[i] & 3u) | select(0u, 4u, on > 0u);
}`.replace(/was\[/g, 'state['))
    this.k.count = new Kernel(device, 'dust count', { '<storage, read> lists: array<u32>': { buffer: this.list }, '<storage, read_write> args: array<vec4u, 6>': { buffer: this.args } }, /* wgsl */ `
@compute @workgroup_size(1) fn main() {
  for (var i = 0u; i < 3u; i++) {
    let n = lists[i * ${nb + 64}u];
    args[2u * i] = vec4u(${ROW}u, (n * 8u + ${ROW - 1}u) / ${ROW}u, 1u, 0u);
    args[2u * i + 1u] = vec4u(${ROW}u, (n + ${ROW - 1}u) / ${ROW}u, 1u, 0u);
  }
}`)
    /** cells of a brick in blocks of 4^3, eight workgroups to a brick */
    const cells = (part: number) => at + /* wgsl */ `
struct Place { brick: i32, block: u32, cell: vec3i }
fn place(w: vec3u, li: u32) -> Place {
  let i = w.x + w.y * ${ROW}u;
  if (i / 8u >= list[${part * (nb + 64)}u]) { return Place(-1, 0u, vec3i(0)); }
  let b = i32(list[${part * (nb + 64) + 1}u + i / 8u]);
  let s = i & 7u;
  return Place(b, s, brick(b) * 8 + 4 * vec3i(vec3u(s & 1u, (s >> 1u) & 1u, s >> 2u)) + cell(li));
}
`
    for (const slot of [0, 1])
      this.k[`decode${slot}`] = new Kernel(device, 'dust decode', this.decodeArgs(this.pools[0], slot), cells(slot) + /* wgsl */ `
@compute @workgroup_size(64) fn main(@builtin(workgroup_id) w: vec3u, @builtin(local_invocation_index) li: u32) {
  let q = place(w, li);
  if (q.brick < 0) { return; }
  let a = places[q.brick];
  var v = 0.;
  if (a > 0u) {
    let p = a - 1u + 9u * q.block;
    let e = unpack2x16unorm(pool[p]);
    v = mix(e.x, e.y, f32((pool[p + 1u + li / 8u] >> (4u * (li % 8u))) & 15u) / 15.);
  }
  textureStore(O, q.cell, vec4f(v * v * 64., 0, 0, 0));
}`)
    const SHOWN = { '<storage, read> list: array<u32>': { buffer: this.list } }
    this.k.blend = new Kernel(device, 'dust moment', {
      '<uniform> r: R': { buffer: this.moment },
      ...SHOWN,
      'H0: texture_3d<f32>': speed[0].createView(),
      'H1: texture_3d<f32>': speed[1].createView(),
      'A: texture_3d<f32>': A[0].createView(),
      'B1: texture_3d<f32>': A[1].createView(),
      'N: texture_3d<f32>': sim.noise.createView(),
      'lin: sampler': lin, 'wrap: sampler': wrap,
      [`O: texture_storage_3d<${f1}, write>`]: mip(0),
    }, cells(2) + /* wgsl */ `
struct R { ago: vec2f, part: vec2f, h: f32, time: f32, rough: f32, share: f32, wind: vec3f } // seconds until the two moments come, and their shares
/// Billows, about -1 .. 1, finer than what the simulation carries. q in metres.
fn billows(q: vec3f) -> f32 {
  let a = textureSampleLevel(N, wrap, q / 41., 0.).x;
  let b = textureSampleLevel(N, wrap, q.zxy / 19. + .37, 0.).y;
  let c = textureSampleLevel(N, wrap, q.yzx / 9.2 + .71, 0.).z;
  let d = textureSampleLevel(N, wrap, q / 5.3 + .13, 0.).x;
  return 1.1 - 3.2 * (.46 * abs(a) + .32 * abs(b) + .22 * abs(c) + .12 * abs(d));
}
/// What a breeze has left of the dust while it is switched on or off: thin dust goes first and the side the wind comes
/// from, holes open in between, and the thickest is the last to go. All in cells, so that it suits clouds of any size.
fn left(p: vec3f, thick: f32) -> f32 {
  let gone = 1. - r.share;
  let way = normalize(r.wind.xy);
  let q = p - vec3f(way.x, -.3, way.y) * gone * 30.; // the holes drift along
  let n = textureSampleLevel(N, wrap, q / 830., 0.).y * .55 + textureSampleLevel(N, wrap, q.zxy / 390. + .37, 0.).z * .3 + textureSampleLevel(N, wrap, q.yzx / 170. + .71, 0.).x * .15;
  let core = saturate(1. + .15 * log(thick + 1e-6));
  let lee = saturate(.5 + .5 * (dot(p.xz, r.wind.xy) * r.h + r.wind.z));
  let hold = .3 * core + .4 * saturate(.5 + 1.6 * n) + .3 * lee;
  // From -.35 to 1, slowest in the middle, where most of the dust is.
  let t = 2. * gone - 1.;
  let k = smoothstep(0., .35, hold - (.325 + .3 * t + .375 * t * t * t * t * t));
  return k * k * exp(-2.5 * gone);
}
@compute @workgroup_size(64) fn main(@builtin(workgroup_id) w: vec3u, @builtin(local_invocation_index) li: u32) {
  let g = place(w, li);
  if (g.brick < 0) { return; }
  let p = vec3f(g.cell) + .5;
  let n = vec3f(B) * 8.;
  let part = r.part;
  // Between two moments the dust goes on with the wind instead of fading from one to the other.
  let s = part.x * textureSampleLevel(H0, lin, p / n, 0.) + part.y * textureSampleLevel(H1, lin, p / n, 0.);
  let v = s.xyz / max(s.w, 1e-3) / r.h;
  var x = 0.;
  if (part.x > 0.) { x += part.x * textureSampleLevel(A, lin, (p + v * r.ago.x) / n, 0.).x; }
  if (part.y > 0.) { x += part.y * textureSampleLevel(B1, lin, (p + v * r.ago.y) / n, 0.).x; }
  if (r.rough > 0. && x > 0.) {
    // They ride on the dust. Two sets take turns, each starting anew while it can't be seen, so that none is drawn out for long.
    let turn = r.time / 1.3;
    let f = fract(vec2f(turn, turn + .5));
    let q = p * r.h; let way = v * r.h * 1.3;
    let n = mix(billows(q - way * (f.x - .5) + 7.3 * floor(turn)), billows(q - way * (f.y - .5) + 7.3 * floor(turn + .5) + 3.1), abs(2. * f.x - 1.));
    x *= mix(1., exp(3.2 * n - .8) * mix(.25, 1., saturate(.6 + 1.1 * n + .45 * log(x * 3. + 1e-4))), r.rough);
  }
  if (r.share < 1. && x > 0.) { x *= left(p, x * r.h); }
  textureStore(O, g.cell, vec4f(1. - exp(-x * r.h / ${THICK}), 0, 0, 0));
}`)
    this.k.mip1 = new Kernel(device, 'dust mip', { ...SHOWN, 'A: texture_3d<f32>': mip(0), 'lin: sampler': lin, [`O: texture_storage_3d<${f1}, write>`]: mip(1) }, at + /* wgsl */ `
@compute @workgroup_size(64) fn main(@builtin(workgroup_id) w: vec3u, @builtin(local_invocation_index) li: u32) {
  let i = w.x + w.y * ${ROW}u;
  if (i >= list[${2 * (nb + 64)}u]) { return; }
  let g = brick(i32(list[${2 * (nb + 64) + 1}u + i])) * 4 + cell(li);
  textureStore(O, g, textureSampleLevel(A, lin, (vec3f(g) + .5) / vec3f(B * 4), 0.));
}`)
    for (let l = 2; l < 4; l++)
      this.k[`mip${l}`] = new Kernel(device, 'dust mip', {
        'A: texture_3d<f32>': mip(l - 1), 'lin: sampler': lin, [`O: texture_storage_3d<${f1}, write>`]: mip(l),
      }, /* wgsl */ `
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  textureStore(O, g, textureSampleLevel(A, lin, (vec3f(g) + .5) / vec3f(textureDimensions(O)), 0.));
}`)
    this.k.full = new Kernel(device, 'dust full', {
      'A: texture_3d<f32>': mip(1), [`O: texture_storage_3d<${f1}, write>`]: empty[0].createView(),
    }, /* wgsl */ `
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let n = vec3i(textureDimensions(A)) - 1;
  var m = 0.;
  for (var z = -1; z < 5; z++) { for (var y = -1; y < 5; y++) { for (var x = -1; x < 5; x++) { // and the cells around, which the filter mixes in
    m = max(m, textureLoad(A, clamp(vec3i(g) * 4 + vec3i(x, y, z), vec3i(0), n), 0).x);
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
    const DEPTH = VIEW + /* wgsl */ `
fn depth(p0: vec3f, dir: vec3f, start: f32, first: f32, grow: f32, steps: i32) -> f32 { // optical depth; lengths in cells of the density
  let n = vec3f(textureDimensions(D));
  var t = start; var l = first; var sum = 0.;
  for (var i = 0; i < steps; i++) {
    let p = p0 + dir * (t + .5 * l);
    if (any(p < vec3f(0)) || any(p > n) || sum > 16.) { break; }
    sum += textureSampleLevel(D, lin, p / n, clamp(log2(l * .8), 0., 3.)).x * l;
    t += l; l *= grow;
  }
  return sum * ${THICK};
}
`
    this.k.light = new Kernel(device, 'dust light', {
      '<uniform> v: View': { buffer: this.uniforms },
      'D: texture_3d<f32>': density.createView(),
      'lin: sampler': lin,
      'O: texture_storage_3d<rgba16float, write>': light.createView(),
    }, DEPTH + /* wgsl */ `
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let p = (vec3f(g) + .5) * 4.;
  let sun = exp(-depth(p, v.sun, 1.2, 2.6, 1.14, 26));
  var sky = .3 * exp(-.6 * depth(p, vec3f(0, 1, 0), 1., 4., 1.5, 9));
  for (var i = 0; i < 5; i++) {
    let a = f32(i) * 1.2566 + .4;
    sky += .14 * exp(-.6 * depth(p, vec3f(.8 * cos(a), .6, .8 * sin(a)), 1., 4., 1.5, 9));
  }
  let ground = exp(-.6 * depth(p, vec3f(0, -1, 0), 1., 4., 1.5, 7));
  textureStore(O, g, vec4f(sun, sky, ground, 1));
}`)
    this.k.sun = new Kernel(device, 'dust sun', {
      '<uniform> v: View': { buffer: this.uniforms }, ...SHOWN, 'D: texture_3d<f32>': density.createView(), 'lin: sampler': lin, [`O: texture_storage_3d<${f1}, write>`]: sun.createView(),
    }, DEPTH + at + /* wgsl */ `
@compute @workgroup_size(64) fn main(@builtin(workgroup_id) w: vec3u, @builtin(local_invocation_index) li: u32) {
  let i = w.x + w.y * ${ROW}u;
  if (i >= list[${2 * (nb + 64)}u]) { return; }
  let g = brick(i32(list[${2 * (nb + 64) + 1}u + i])) * 4 + cell(li);
  // The painter looks for itself at what is nearer than two cells of the air.
  textureStore(O, g, vec4f(exp(-depth((vec3f(g) + .5) * 2., v.sun, 4., 1.6, 1.17, 24)), 0, 0, 0));
}`)
  }

  /** where the wind blows, along x and z, and what the way along it starts with: -1 .. 1 is across the cloud */
  private get breeze(): Vec3 {
    const { min, cell, cells, wind = [1, 0, 0] } = this.sim.domain, reach = 0.4 * cell * Math.min(cells[0], cells[2])
    const [x, , z] = norm([wind[0], 0, wind[2]])
    return [x / reach, z / reach, (min[0] * x + min[2] * z) / reach]
  }

  private put(enc: GPUCommandEncoder, dst: GPUBuffer, data: ArrayBuffer) {
    const b = this.device.createBuffer({ size: data.byteLength, usage: GPUBufferUsage.COPY_SRC, mappedAtCreation: true })
    new Uint8Array(b.getMappedRange()).set(new Uint8Array(data))
    b.unmap()
    enc.copyBufferToBuffer(b, 0, dst, 0, data.byteLength)
  }
  private group(id: string, make: () => GPUBindGroup) {
    let g = this.groups.get(id)
    if (!g) this.groups.set(id, (g = make()))
    return g
  }
  record(enc: GPUCommandEncoder, frame: number): void {
    const key = this.frames.length
    if (this.bytes > PLENTY && frame < this.last && frame === this.frames[key - 1] + 1) return
    // Start a new pool while the worst that may still be on its way fits into this one.
    if (this.used + (this.pending + 1.5) * this.largest * 1.5 > CHUNK) {
      this.pools.push(buffer(this.device, `dust pool ${this.pools.length}`, CHUNK))
      enc.clearBuffer(this.counter)
      this.used = 0
      this.pending = 0
      this.lastKey = 0
    }
    const pool = this.pools.length - 1
    const odd = this.sim.dust === this.sim.dustPair[1] ? 1 : 0
    this.put(enc, this.slotU[2], new Uint32Array([key, CHUNK / 4, 0, 0]).buffer)
    const p = enc.beginComputePass({ label: 'dust record' })
    this.k.start.run(p, 1)
    this.k.encode.indirect(p, this.sim.args, 16, this.group(`${pool} ${odd}`, () => this.k.encode.bind(this.encodeArgs(this.pools[pool], odd))))
    this.k.end.run(p, 1)
    p.end()
    const buf = this.free.pop() ?? this.device.createBuffer({ size: 16, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })
    enc.copyBufferToBuffer(this.counter, 0, buf, 0, 16)
    this.reads.push({ buf, pool })
    this.pending++
    this.keyPool[key] = pool
    this.frames.push(frame)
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
      this.largest = Math.max(1 << 20, now - this.lastKey, this.largest * 0.97)
      this.lastKey = this.used = Math.max(this.used, now)
      this.pending--
    }))
  }

  /** `share`: how much of the cloud is there while it is being switched on or off, 0 .. 1 */
  seek(enc: GPUCommandEncoder, frame: number, sunDir: Vec3, share = 1): void {
    const kept = this.frames
    if (!kept.length) return
    const at = Math.min(Math.max(frame, 0), kept[kept.length - 1])
    const id = [at, kept.length, share, ...sunDir].join()
    if (id === this.shown) return
    this.shown = id
    let a = Math.min(Math.floor(at), kept.length - 1)
    while (kept[a] > at) a--
    const b = Math.min(a + 1, kept.length - 1)
    // Moments with even numbers go to one slot and the others to the other, so that only one is unpacked at a time.
    const want = a === b ? [a, a] : a % 2 ? [b, a] : [a, b]
    const B = this.bricks, nb = B[0] * B[1] * B[2], d = this.sim.domain, sun = norm(sunDir)
    const ago = want.map(k => (kept[k] - at) / FPS), span = Math.max(kept[b] - kept[a], 1)
    const part = a === b ? [1, 0] : ago.map(x => 1 - (Math.abs(x) * FPS) / span)
    this.put(enc, this.moment, new Float32Array([...ago, ...part, d.cell / 2, at / FPS, d.rough ?? 0, share, ...this.breeze, 0]).buffer)
    this.put(enc, this.uniforms, new Float32Array([...d.min, d.cell, ...this.sim.cells, THICK / (d.cell / 2), ...sun, at / FPS]).buffer)
    const fresh = want.map((k, slot) => this.decoded[slot] !== k)
    want.forEach((k, slot) => {
      if (!fresh[slot]) return
      this.put(enc, this.slotU[slot], new Uint32Array([k, 0, 0, 0]).buffer)
      enc.clearBuffer(this.where[slot])
      this.decoded[slot] = k
    })
    for (let i = 0; i < 3; i++) enc.clearBuffer(this.list, i * (nb + 64) * 4, 4)
    const [x, y, z] = B
    const p = enc.beginComputePass({ label: 'dust moment' })
    fresh.forEach((f, slot) => {
      if (!f) return
      const pool = this.keyPool[want[slot]], k = this.k[`where${slot}`]
      this.k[`still${slot}`].run(p, x / 4, y / 4, z / 4)
      k.run(p, nb / 64, 1, 1, this.group(`${pool} at ${slot}`, () => k.bind(this.whereArgs(this.pools[pool], slot))))
      this.k[`plan${slot}`].run(p, x / 4, y / 4, z / 4)
    })
    this.k.plan2.run(p, x / 4, y / 4, z / 4)
    this.k.count.run(p, 1)
    fresh.forEach((f, slot) => {
      if (!f) return
      const pool = this.keyPool[want[slot]], k = this.k[`decode${slot}`]
      k.indirect(p, this.args, slot * 32, this.group(`${pool} from ${slot}`, () => k.bind(this.decodeArgs(this.pools[pool], slot))))
    })
    this.k.blend.indirect(p, this.args, 64)
    this.k.mip1.indirect(p, this.args, 80)
    this.k.mip2.run(p, x / 2, y / 2, z / 2)
    this.k.mip3.run(p, x / 4, y / 4, z / 4)
    for (const name of ['full', 'empty0', 'empty1', 'empty2']) this.k[name].run(p, x / 4, y / 4, z / 4)
    this.k.sun.indirect(p, this.args, 80)
    this.k.light.run(p, x / 2, y / 2, z / 2)
    p.end()
  }

  get bytes() { return this.pools.length * CHUNK }

  destroy() {
    for (const o of [...this.owned, ...this.pools, ...this.free]) o.destroy()
  }
}
