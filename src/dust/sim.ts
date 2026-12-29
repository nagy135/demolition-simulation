import { EMITTERS, type DustDomain, type DustInputs, type Vec3 } from '../contracts'
import { buffer } from '../gpu'
import { rng } from '../math'
import { halfFormat, Kernel, volume, type Args } from './kernel'

/** What the air and the dust do. Rates are per second, lengths in metres. */
export const TUNING = {
  /** how firmly solids carry the air along, per unit of solid fraction */
  solidDrag: 600,
  /** momentum that emitted dust gives to the air, relative to its own */
  emitDrag: 2.5,
  /** pull on dust-laden air, 1 = as heavy as it is */
  weight: 0.8,
  /** upward acceleration per kg/m3 of freshly released dust, m/s2: heat of the blast and of the friction */
  warmth: 5,
  /** how fast that warmth is lost */
  cooling: 0.09,
  /** vorticity confinement, 0 .. 0.5 */
  swirl: 0.22,
  /** random stirring inside the cloud */
  stir: 0.5,
  /** sinking speed of the grains, m/s */
  settle: 0.12,
  /** share of the dust that falls out per second while it is fresh */
  fallout: 0.02,
  /** the same once it is old. Real clouds stay for minutes; this lets the rubble be seen before the film ends */
  clearing: 1.1,
  /** seconds after its release from which dust counts as old; fully so 1.6 times later */
  old: 3.5,
  /** kg/m3 that stay in the air as a veil */
  veil: 0.0006,
  /** friction of the ground */
  ground: 0.03,
  /** V-cycles per step */
  cycles: 2,
}
export type DustTuning = typeof TUNING

const U = /* wgsl */ `
struct U {
  min: vec3f, h: f32,
  dims: vec3f, dt: f32,
  wind: vec3f, time: f32,
  solidDrag: f32, emitDrag: f32, weight: f32, warmth: f32,
  cooling: f32, swirl: f32, stir: f32, settle: f32,
  fallout: f32, ground: f32, bodies: u32, clearing: f32,
  old: f32, veil: f32, pad0: f32, pad1: f32,
}
const E = array<vec3f, 3>(vec3f(.5, 0, 0), vec3f(0, .5, 0), vec3f(0, 0, .5));
fn windAt(y: f32) -> vec3f { return u.wind * clamp(.35 + .28 * log(max(y, .3)), 0., 1.6); }
`

// Velocity lives on the low faces of the cells; V.x of texel i is the flow through the face between i - 1 and i.
// Positions are in cells. The trilinear filter reads each component where it lives.
const VEL = /* wgsl */ `
fn vel(p: vec3f) -> vec3f {
  let q = 1. / u.dims;
  return vec3f(
    textureSampleLevel(V, lin, (p + E[0]) * q, 0.).x,
    textureSampleLevel(V, lin, (p + E[1]) * q, 0.).y,
    textureSampleLevel(V, lin, (p + E[2]) * q, 0.).z);
}
`

const STENCIL = /* wgsl */ `
struct L { n: vec3i, pad: i32 }
`

interface Level { n: Vec3; u: GPUBuffer; p: GPUBuffer; b: GPUBuffer; red: Kernel; black: Kernel; down?: Kernel; up?: Kernel }

export class DustSim {
  readonly cells: Vec3
  private u: GPUBuffer
  private owned: { destroy(): void }[] = []
  private couple: GPUBuffer
  private source: GPUBuffer
  private levels: Level[] = []
  private k: Record<string, Kernel>
  private dustTex: GPUTexture[]
  private alt: Record<string, GPUBindGroup>
  private odd = false
  private time = 0
  private started = false
  readonly velocity: GPUTexture
  readonly tuning: DustTuning

  /** kg/m3 in x, warmth in y */
  get dust() { return this.dustTex[this.odd ? 1 : 0] }
  get dustPair() { return this.dustTex }

  constructor(private device: GPUDevice, readonly domain: DustDomain, private inputs: DustInputs, tuning: Partial<DustTuning> = {}) {
    this.tuning = { ...TUNING, ...tuning }
    const n = (this.cells = domain.cells)
    const half = n.map(x => x / 2)
    const count = n[0] * n[1] * n[2]
    const own = <T extends { destroy(): void }>(x: T) => (this.owned.push(x), x)
    const f2 = halfFormat(device, 2)
    this.u = own(buffer(device, 'dust sim', 128, GPUBufferUsage.UNIFORM))
    this.couple = own(buffer(device, 'dust coupling', (count / 8) * 16))
    this.source = own(buffer(device, 'dust source', count * 4))
    const V = own(volume(device, 'air', n, 'rgba16float'))
    const T = own(volume(device, 'air 2', n, 'rgba16float'))
    const W = own(volume(device, 'air 3', n, 'rgba16float'))
    const F = own(volume(device, 'force', n, 'rgba16float'))
    const C = own(volume(device, 'coupling', half, 'rgba16float'))
    const D = [0, 1, 2].map(i => own(volume(device, `dust ${i}`, n, f2)))
    this.velocity = V
    this.dustTex = [D[0], D[1]]
    const noise = own(this.noise())
    const lin = device.createSampler({ magFilter: 'linear', minFilter: 'linear' })
    const wrap = device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' })
    const u = { buffer: this.u }
    const kernel = (label: string, args: Args, code: string) =>
      new Kernel(device, label, { '<uniform> u: U': u, ...args }, U + code)

    const splat = /* wgsl */ `
fn add(p: vec3f, radius: f32, k: f32, v: vec3f) { // p in coarse cells
  let R = clamp(radius, .5, 2.2) + .5;
  let n = vec3i(u.dims * .5);
  let lo = max(vec3i(floor(p - R)), vec3i(0));
  let hi = min(vec3i(floor(p + R)), n - 1);
  var sum = 0.;
  for (var z = lo.z; z <= hi.z; z++) { for (var y = lo.y; y <= hi.y; y++) { for (var x = lo.x; x <= hi.x; x++) {
    sum += max(0., 1. - length(vec3f(vec3i(x, y, z)) + .5 - p) / R);
  } } }
  if (sum <= 0.) { return; }
  for (var z = lo.z; z <= hi.z; z++) { for (var y = lo.y; y <= hi.y; y++) { for (var x = lo.x; x <= hi.x; x++) {
    let w = max(0., 1. - length(vec3f(vec3i(x, y, z)) + .5 - p) / R) / sum * k;
    if (w <= 0.) { continue; }
    let i = u32(x + n.x * (y + n.y * z)) * 4u;
    let q = vec4i(round(vec4f(w * v, w) * 4096.));
    atomicAdd(&Q[i], q.x); atomicAdd(&Q[i + 1u], q.y); atomicAdd(&Q[i + 2u], q.z); atomicAdd(&Q[i + 3u], q.w);
  } } }
}
`
    const Q = { '<storage, read_write> Q: array<atomic<i32>>': { buffer: this.couple } }
    this.k = {
      bodies: kernel('dust bodies', {
        ...Q,
        '<storage, read> pos: array<vec4f>': { buffer: inputs.bodyPos },
        '<storage, read> vel: array<vec4f>': { buffer: inputs.bodyVel },
      }, splat + /* wgsl */ `
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g: vec3u) {
  if (g.x >= u.bodies) { return; }
  let b = pos[g.x]; let v = vel[g.x];
  let p = (b.xyz - u.min) / (2. * u.h);
  if (v.w <= 0. || any(p < vec3f(0)) || any(p >= u.dims * .5)) { return; }
  let H = 2. * u.h;
  add(p, b.w * .7 / H, v.w / (H * H * H) * u.solidDrag * u.dt, clamp(v.xyz, vec3f(-70), vec3f(70)));
}`),
      emit: kernel('dust emitters', {
        ...Q,
        '<storage, read_write> S: array<atomic<u32>>': { buffer: this.source },
        '<storage, read> em: Em': { buffer: inputs.emitters },
      }, /* wgsl */ `
struct Emitter { pos: vec3f, mass: f32, vel: vec3f, radius: f32 }
struct Em { count: u32, a: u32, b: u32, c: u32, e: array<Emitter> }
` + splat + /* wgsl */ `
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g: vec3u) {
  if (g.x >= min(em.count, ${EMITTERS}u)) { return; }
  let e = em.e[g.x];
  let p = (e.pos - u.min) / u.h;
  if (!(e.mass > 0.) || any(p < vec3f(0)) || any(p >= u.dims)) { return; }
  let H = 2. * u.h;
  add(p * .5, e.radius / H, e.mass / (H * H * H) / 1.2 * u.emitDrag, clamp(e.vel, vec3f(-70), vec3f(70)));
  let R = clamp(e.radius / u.h, 1.1, 3.6);
  let n = vec3i(u.dims);
  let lo = max(vec3i(floor(p - R)), vec3i(0));
  let hi = min(vec3i(floor(p + R)), n - 1);
  var sum = 0.;
  for (var z = lo.z; z <= hi.z; z++) { for (var y = lo.y; y <= hi.y; y++) { for (var x = lo.x; x <= hi.x; x++) {
    let d = (vec3f(vec3i(x, y, z)) + .5 - p) / R;
    sum += max(0., 1. - dot(d, d));
  } } }
  if (sum <= 0.) { return; }
  for (var z = lo.z; z <= hi.z; z++) { for (var y = lo.y; y <= hi.y; y++) { for (var x = lo.x; x <= hi.x; x++) {
    let d = (vec3f(vec3i(x, y, z)) + .5 - p) / R;
    let w = max(0., 1. - dot(d, d)) / sum;
    if (w > 0.) { atomicAdd(&S[u32(x + n.x * (y + n.y * z))], u32(w * e.mass * 65536.)); }
  } } }
}`),
      couple: kernel('dust couple', {
        '<storage, read> Q: array<vec4i>': { buffer: this.couple },
        'C: texture_storage_3d<rgba16float, write>': C.createView(),
      }, /* wgsl */ `
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let n = vec3u(u.dims * .5);
  textureStore(C, g, vec4f(Q[g.x + n.x * (g.y + n.y * g.z)]) / 4096.);
}`),
      curl: kernel('dust curl', {
        'V: texture_3d<f32>': V.createView(),
        'lin: sampler': lin,
        'O: texture_storage_3d<rgba16float, write>': T.createView(),
      }, /* wgsl */ `
fn f(p: vec3f, c: u32) -> f32 { return textureSampleLevel(V, lin, (p + E[c]) / u.dims, 0.)[c]; }
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let p = vec3f(g) + .5;
  let x = vec3f(1, 0, 0); let y = vec3f(0, 1, 0); let z = vec3f(0, 0, 1);
  let w = vec3f(
    f(p + y, 2) - f(p - y, 2) - f(p + z, 1) + f(p - z, 1),
    f(p + z, 0) - f(p - z, 0) - f(p + x, 2) + f(p - x, 2),
    f(p + x, 1) - f(p - x, 1) - f(p + y, 0) + f(p - y, 0)) / (2. * u.h);
  textureStore(O, g, vec4f(w, length(w)));
}`),
      force: kernel('dust force', {
        'W: texture_3d<f32>': T.createView(),
        'V: texture_3d<f32>': V.createView(),
        'D: texture_3d<f32>': D[0].createView(),
        'N: texture_3d<f32>': noise.createView(),
        'lin: sampler': lin,
        'wrap: sampler': wrap,
        'O: texture_storage_3d<rgba16float, write>': F.createView(),
      }, VEL + /* wgsl */ `
fn m(p: vec3i) -> f32 { return textureLoad(W, clamp(p, vec3i(0), vec3i(u.dims) - 1), 0).w; }
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let i = vec3i(g);
  let d = textureLoad(D, i, 0).xy;
  let w = textureLoad(W, i, 0);
  let x = vec3i(1, 0, 0); let y = vec3i(0, 1, 0); let z = vec3i(0, 0, 1);
  let gr = vec3f(m(i + x) - m(i - x), m(i + y) - m(i - y), m(i + z) - m(i - z));
  let dusty = saturate(d.x * 40.);
  var a = u.swirl * u.h * cross(gr / (length(gr) + .02), w.xyz) * min(1., 8. / (w.w + .01)) * dusty;
  a.y += min(u.warmth * d.y, 5.) - min(9.8 * u.weight * d.x / (1.2 + d.x), 7.);
  if (dusty > 0.) {
    let p = (vec3f(g) + .5) * u.h;
    let v = vel(vec3f(g) + .5);
    let n = textureSampleLevel(N, wrap, p / 90. + u.time * vec3f(.013, .017, .011), 0.).xyz
      + .7 * textureSampleLevel(N, wrap, p.zxy / 37. - u.time * vec3f(.031, .023, .037), 0.).xyz;
    a += n * u.stir * dusty * (1. + 1.2 * length(v));
  }
  textureStore(O, g, vec4f(a, 0));
}`),
      advect: kernel('dust air', {
        'V: texture_3d<f32>': V.createView(),
        'lin: sampler': lin,
        'O: texture_storage_3d<rgba16float, write>': T.createView(),
      }, VEL + /* wgsl */ `
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  var o = vec3f(0);
  for (var c = 0u; c < 3u; c++) {
    let p = vec3f(g) + .5 - E[c];
    let b = p - vel(p) * u.dt / u.h;
    let out = any(b < vec3f(-.5)) || any(b > u.dims + .5);
    o[c] = select(textureSampleLevel(V, lin, (b + E[c]) / u.dims, 0.)[c], windAt(b.y * u.h)[c], out);
  }
  textureStore(O, g, vec4f(o, 0));
}`),
      correct: kernel('dust air correct', {
        'V: texture_3d<f32>': V.createView(),
        'T: texture_3d<f32>': T.createView(),
        'F: texture_3d<f32>': F.createView(),
        'C: texture_3d<f32>': C.createView(),
        'lin: sampler': lin,
        'O: texture_storage_3d<rgba16float, write>': W.createView(),
      }, VEL + /* wgsl */ `
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  var o = vec3f(0);
  let old = textureLoad(V, g, 0).xyz;
  let hat = textureLoad(T, g, 0).xyz;
  let n = vec3i(u.dims) - 1;
  for (var c = 0u; c < 3u; c++) {
    let p = vec3f(g) + .5 - E[c];
    let s = vel(p) * u.dt / u.h;
    let b = p - s;
    let e = p + s;
    var v = hat[c];
    if (all(b > vec3f(1)) && all(b < u.dims - 1.) && all(e > vec3f(1)) && all(e < u.dims - 1.)) {
      let back = textureSampleLevel(T, lin, (e + E[c]) / u.dims, 0.)[c];
      let q = vec3i(floor(b + E[c] - .5));
      var lo = 1e9; var hi = -1e9;
      for (var k = 0; k < 8; k++) {
        let x = textureLoad(V, clamp(q + vec3i(k & 1, (k >> 1) & 1, k >> 2), vec3i(0), n), 0)[c];
        lo = min(lo, x); hi = max(hi, x);
      }
      v = clamp(v + .5 * (old[c] - back), lo, hi);
    }
    v += u.dt * textureSampleLevel(F, lin, p / u.dims, 0.)[c];
    let k = textureSampleLevel(C, lin, p / u.dims, 0.);
    v = (v + k[c]) / (1. + k.w);
    o[c] = v;
  }
  if (g.y == 0u) {
    o.y = 0.;
    let f = 1. / (1. + u.dt * u.ground * (length(o.xz) + .5) / u.h * 4.);
    o.x *= f; o.z *= f;
  }
  // Calm the last cells before the open sides, so that nothing is reflected or sucked in.
  let q = min(vec3f(g), u.dims - 1. - vec3f(g));
  let edge = min(min(q.x, q.z), u.dims.y - 1. - f32(g.y));
  o = mix(o, windAt((f32(g.y) + .5) * u.h), .12 * saturate(1. - edge / 6.));
  textureStore(O, g, vec4f(clamp(o, vec3f(-90), vec3f(90)), 0));
}`),
    }

    // Pressure: multigrid on halved grids; p = 0 on the open faces, closed at the ground.
    let size = n
    for (let l = 0; ; l++) {
      const cnt = size[0] * size[1] * size[2]
      const lv = {
        n: size,
        u: own(buffer(device, `level ${l}`, new Int32Array([...size, 0]), GPUBufferUsage.UNIFORM)),
        p: own(buffer(device, `pressure ${l}`, cnt * 4)),
        b: own(buffer(device, `divergence ${l}`, cnt * 4)),
      }
      const smooth = (color: number) => new Kernel(device, `pressure smooth ${l}`, {
        '<uniform> l: L': { buffer: lv.u },
        '<storage, read_write> p: array<f32>': { buffer: lv.p },
        '<storage, read> b: array<f32>': { buffer: lv.b },
      }, STENCIL + /* wgsl */ `
override COLOR: i32;
@compute @workgroup_size(8, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let y = i32(g.y); let z = i32(g.z);
  let x = 2 * i32(g.x) + ((y + z + COLOR) & 1);
  let n = l.n;
  if (x >= n.x || y >= n.y || z >= n.z) { return; }
  let i = x + n.x * (y + n.y * z);
  let sy = n.x; let sz = n.x * n.y;
  var s = 0.; var d = 6.;
  if (x > 0) { s += p[i - 1]; } else { d += 1.; }
  if (x < n.x - 1) { s += p[i + 1]; } else { d += 1.; }
  if (y > 0) { s += p[i - sy]; } else { d -= 1.; }
  if (y < n.y - 1) { s += p[i + sy]; } else { d += 1.; }
  if (z > 0) { s += p[i - sz]; } else { d += 1.; }
  if (z < n.z - 1) { s += p[i + sz]; } else { d += 1.; }
  p[i] = (s - b[i]) / d;
}`, { COLOR: color })
      this.levels.push({ ...lv, red: smooth(0), black: smooth(1) })
      if (size.some(x => x % 2 || x < 6)) break
      size = size.map(x => x / 2) as Vec3
    }
    for (let l = 0; l + 1 < this.levels.length; l++) {
      const a = this.levels[l]
      const c = this.levels[l + 1]
      a.down = new Kernel(device, 'pressure down', {
        '<uniform> l: L': { buffer: a.u },
        '<storage, read> p: array<f32>': { buffer: a.p },
        '<storage, read> b: array<f32>': { buffer: a.b },
        '<storage, read_write> pc: array<f32>': { buffer: c.p },
        '<storage, read_write> bc: array<f32>': { buffer: c.b },
      }, STENCIL + /* wgsl */ `
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let n = l.n;
  let m = n / 2;
  let c = vec3i(g);
  if (any(c >= m)) { return; }
  let sy = n.x; let sz = n.x * n.y;
  var sum = 0.;
  for (var k = 0; k < 8; k++) {
    let q = 2 * c + vec3i(k & 1, (k >> 1) & 1, k >> 2);
    let i = q.x + n.x * (q.y + n.y * q.z);
    var s = 0.; var d = 6.;
    if (q.x > 0) { s += p[i - 1]; } else { d += 1.; }
    if (q.x < n.x - 1) { s += p[i + 1]; } else { d += 1.; }
    if (q.y > 0) { s += p[i - sy]; } else { d -= 1.; }
    if (q.y < n.y - 1) { s += p[i + sy]; } else { d += 1.; }
    if (q.z > 0) { s += p[i - sz]; } else { d += 1.; }
    if (q.z < n.z - 1) { s += p[i + sz]; } else { d += 1.; }
    sum += b[i] - s + d * p[i];
  }
  let j = c.x + m.x * (c.y + m.y * c.z);
  bc[j] = .5 * sum;
  pc[j] = 0.;
}`)
      a.up = new Kernel(device, 'pressure up', {
        '<uniform> l: L': { buffer: a.u },
        '<storage, read_write> p: array<f32>': { buffer: a.p },
        '<storage, read> pc: array<f32>': { buffer: c.p },
      }, STENCIL + /* wgsl */ `
fn at(q: vec3i, m: vec3i) -> f32 {
  let c = clamp(q, vec3i(0), m - 1);
  let open = q.x != c.x || q.z != c.z || q.y > c.y;
  return select(1., -1., open) * pc[c.x + m.x * (c.y + m.y * c.z)];
}
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let n = l.n;
  let q = vec3i(g);
  if (any(q >= n)) { return; }
  let c = q / 2;
  let o = 2 * (q & vec3i(1)) - 1;
  var e = 0.;
  for (var k = 0; k < 8; k++) {
    let s = vec3i(k & 1, (k >> 1) & 1, k >> 2);
    let w = mix(vec3f(.75), vec3f(.25), vec3f(s));
    e += w.x * w.y * w.z * at(c + s * o, n / 2);
  }
  p[q.x + n.x * (q.y + n.y * q.z)] += e;
}`)
    }
    const top = this.levels[0]
    this.k.divergence = kernel('dust divergence', {
      'V: texture_3d<f32>': W.createView(),
      '<storage, read_write> b: array<f32>': { buffer: top.b },
    }, /* wgsl */ `
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let n = vec3u(u.dims);
  let a = textureLoad(V, g, 0).xyz;
  let m = n - 1u;
  let d = textureLoad(V, vec3u(min(g.x + 1u, m.x), g.yz), 0).x - a.x
    + textureLoad(V, vec3u(g.x, min(g.y + 1u, m.y), g.z), 0).y - a.y
    + textureLoad(V, vec3u(g.xy, min(g.z + 1u, m.z)), 0).z - a.z;
  b[g.x + n.x * (g.y + n.y * g.z)] = d;
}`)
    this.k.project = kernel('dust project', {
      'W: texture_3d<f32>': W.createView(),
      '<storage, read> p: array<f32>': { buffer: top.p },
      'O: texture_storage_3d<rgba16float, write>': V.createView(),
    }, /* wgsl */ `
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let n = vec3u(u.dims);
  let i = g.x + n.x * (g.y + n.y * g.z);
  let c = p[i];
  var lo = vec3f(-c);
  if (g.x > 0u) { lo.x = p[i - 1u]; }
  if (g.y > 0u) { lo.y = p[i - n.x]; }
  if (g.z > 0u) { lo.z = p[i - n.x * n.y]; }
  var v = textureLoad(W, g, 0).xyz - (c - lo);
  if (g.y == 0u) { v.y = 0.; }
  textureStore(O, g, vec4f(v, 0));
}`)
    this.k.start = kernel('dust start', { 'O: texture_storage_3d<rgba16float, write>': V.createView() }, /* wgsl */ `
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  textureStore(O, g, vec4f(windAt((f32(g.y) + .5) * u.h), 0));
}`)

    // Dust
    const TRACE = VEL + /* wgsl */ `
fn trace(p: vec3f, s: f32) -> vec3f { // where the grains at p came from (s > 0) or go to
  let k = s * u.dt / u.h;
  let fall = vec3f(0, u.settle, 0);
  let a = vel(p) - fall;
  return p - k * (vel(p - .5 * k * a) - fall);
}
`
    const advectArgs = (from: GPUTexture): Args => ({
      '<uniform> u: U': u, 'V: texture_3d<f32>': V.createView(), 'D: texture_3d<f32>': from.createView(), 'lin: sampler': lin,
      [`O: texture_storage_3d<${f2}, write>`]: D[2].createView(),
    })
    const correctArgs = (from: GPUTexture, to: GPUTexture): Args => ({
      '<uniform> u: U': u, 'V: texture_3d<f32>': V.createView(), 'D: texture_3d<f32>': from.createView(), 'T: texture_3d<f32>': D[2].createView(), 'lin: sampler': lin,
      '<storage, read> S: array<u32>': { buffer: this.source },
      [`O: texture_storage_3d<${f2}, write>`]: to.createView(),
    })
    this.k.dust = new Kernel(device, 'dust advect', advectArgs(D[0]), U + TRACE + /* wgsl */ `
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let b = trace(vec3f(g) + .5, 1.);
  let in = all(b > vec3f(0)) && all(b < u.dims);
  textureStore(O, g, vec4f(select(vec2f(0), textureSampleLevel(D, lin, b / u.dims, 0.).xy, in), 0, 0));
}`)
    this.k.dust2 = new Kernel(device, 'dust correct', correctArgs(D[0], D[1]), U + TRACE + /* wgsl */ `
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let p = vec3f(g) + .5;
  let n = vec3u(u.dims);
  let b = trace(p, 1.);
  var d = textureLoad(T, g, 0).xy;
  if (all(b > vec3f(1)) && all(b < u.dims - 1.)) {
    let q = vec3i(floor(b - .5));
    var lo = vec2f(1e9); var hi = vec2f(-1e9);
    for (var k = 0; k < 8; k++) {
      let x = textureLoad(D, clamp(q + vec3i(k & 1, (k >> 1) & 1, k >> 2), vec3i(0), vec3i(n) - 1), 0).xy;
      lo = min(lo, x); hi = max(hi, x);
    }
    if (hi.x > 0.) {
      let e = trace(p, -1.);
      let back = textureSampleLevel(T, lin, e / u.dims, 0.).xy;
      d = clamp(d + .5 * (textureLoad(D, g, 0).xy - back), lo, hi);
    }
  }
  let add = f32(S[g.x + n.x * (g.y + n.y * g.z)]) / 65536. / (u.h * u.h * u.h);
  // Warmth is released in proportion to the dust and fades at a known rate, so the two together tell its age.
  let age = log(max(d.x, 1e-6) / max(d.y, 1e-6)) / u.cooling;
  let out = u.fallout + u.clearing * smoothstep(u.old, 1.6 * u.old, age) * saturate(1. - u.veil / max(d.x, 1e-6));
  d *= exp(-u.dt * (out + vec2f(0, u.cooling)));
  d += add;
  d = select(d, vec2f(0), d < vec2f(1e-5));
  textureStore(O, g, vec4f(min(d, vec2f(50)), 0, 0));
}`)
    this.alt = {
      dust: this.k.dust.bind(advectArgs(D[1])),
      dust2: this.k.dust2.bind(correctArgs(D[1], D[0])),
      force: this.k.force.bind({
        u, W: T.createView(), V: V.createView(), D: D[1].createView(), N: noise.createView(), lin, wrap, O: F.createView(),
      }),
    }
  }

  private noise(): GPUTexture {
    const n = 32
    const r = rng(7)
    const a = new Int8Array(n * n * n * 4)
    for (let i = 0; i < a.length; i++) a[i] = (r() * 2 - 1) * 127
    const t = volume(this.device, 'stir', [n, n, n], 'rgba8snorm')
    this.device.queue.writeTexture({ texture: t }, a, { bytesPerRow: n * 4, rowsPerImage: n }, [n, n, n])
    return t
  }

  step(enc: GPUCommandEncoder, dt: number): void {
    const { k, levels, cells: n } = this
    const t = this.tuning
    const d = this.domain
    const data = new Float32Array([
      ...d.min, d.cell, ...n, dt, ...(d.wind ?? [0, 0, 0]), this.time,
      t.solidDrag, t.emitDrag, t.weight, t.warmth, t.cooling, t.swirl, t.stir, t.settle, t.fallout, t.ground, 0, t.clearing,
      t.old, t.veil, 0, 0,
    ])
    new Uint32Array(data.buffer)[22] = this.inputs.bodies
    // Several steps may be encoded before one submit, so the time travels with the commands.
    const s = this.device.createBuffer({ size: data.byteLength, usage: GPUBufferUsage.COPY_SRC, mappedAtCreation: true })
    new Float32Array(s.getMappedRange()).set(data)
    s.unmap()
    enc.copyBufferToBuffer(s, 0, this.u, 0, data.byteLength)
    enc.clearBuffer(this.couple)
    enc.clearBuffer(this.source)
    this.time += dt
    const [x, y, z] = n.map(c => c / 4)
    const alt = (name: string) => (this.odd ? this.alt[name] : undefined)
    const p = enc.beginComputePass({ label: 'dust sim' })
    if (!this.started) k.start.run(p, x, y, z)
    this.started = true
    k.bodies.run(p, this.inputs.bodies / 64)
    k.emit.run(p, EMITTERS / 64)
    k.couple.run(p, x / 2, y / 2, z / 2)
    k.curl.run(p, x, y, z)
    k.force.run(p, x, y, z, alt('force'))
    k.advect.run(p, x, y, z)
    k.correct.run(p, x, y, z)
    k.divergence.run(p, x, y, z)
    for (let c = 0; c < t.cycles; c++) this.cycle(p, 0)
    k.project.run(p, x, y, z)
    k.dust.run(p, x, y, z, alt('dust'))
    k.dust2.run(p, x, y, z, alt('dust2'))
    p.end()
    this.odd = !this.odd
    void levels
  }

  private cycle(p: GPUComputePassEncoder, l: number) {
    const v = this.levels[l]
    const [x, y, z] = v.n
    const smooth = (times: number, flip: boolean) => {
      for (let i = 0; i < times * 2; i++) (i % 2 === (flip ? 1 : 0) ? v.red : v.black).run(p, x / 16, y / 4, z / 4)
    }
    if (!v.down || !v.up) return smooth(14, false)
    smooth(2, false)
    v.down.run(p, x / 8, y / 8, z / 8)
    this.cycle(p, l + 1)
    v.up.run(p, x / 4, y / 4, z / 4)
    smooth(2, true)
  }

  destroy() {
    for (const o of this.owned) o.destroy()
  }
}
