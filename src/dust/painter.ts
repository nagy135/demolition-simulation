import type { DustDomain, DustPainter, DustTarget, DustView } from '../contracts'
import { buffer, shader } from '../gpu'
import { NEAR, norm, sub } from '../math'
import { Kernel, volume } from './kernel'
import { billows } from './noise'
import { EMPTY, VIEW, type DustVolume } from './recorder'

const FLASHES = 24

/** How the cloud looks. */
export const LOOK = {
  /** rays per picture are kept below about this; one ray serves 2 x 2 pixels or more */
  rays: 480e3,
  /** how deep the billows are cut into the edges of the cloud, about 0 .. 1.5 */
  carve: 1,
  /** width of the edges that this leaves, 0 .. 1: small is crisp */
  soft: 0.08,
  /** cells per tile of the detail pattern: smaller means finer billows */
  tile: 20,
  /** how much the billows shade themselves */
  relief: 1,
}
export type DustLook = typeof LOOK

const P = /* wgsl */ `
struct P {
  inv: mat4x4f,
  shadow: mat4x4f,
  eye: vec3f, near: f32,
  fwd: vec3f, pixel: f32,
  size: vec2f, low: vec2f,
  sun: vec3f, flashes: f32,
  sunColor: vec3f, carve: f32,
  sky: vec3f, soft: f32,
  ground: vec3f, tile: f32,
  albedo: vec3f, relief: f32,
  flash: array<vec4f, ${FLASHES}>,
}
`

export class DustVolumePainter implements DustPainter {
  readonly look: DustLook
  private view: DustVolume
  private u: GPUBuffer
  private lit: GPUTexture
  private detail: GPUTexture
  private lin: GPUSampler
  private wrap: GPUSampler
  private cmp: GPUSampler
  private composite: GPURenderPipeline
  private low?: { w: number; h: number; tex: GPUTexture[]; views: GPUTextureView[] }
  private march?: Kernel
  private smooth?: Kernel
  private light?: Kernel

  constructor(private device: GPUDevice, view: DustView, private domain: DustDomain, look: Partial<DustLook> = {}) {
    this.look = { ...LOOK, ...look }
    this.view = view as DustVolume
    this.u = buffer(device, 'dust painter', 64 * 2 + 16 * 8 + 16 * FLASHES, GPUBufferUsage.UNIFORM)
    this.lit = volume(device, 'dust lit', this.view.lightSize, 'rgba16float')
    this.detail = billows(device)
    this.lin = device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' })
    this.wrap = device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' })
    this.cmp = device.createSampler({ compare: 'less-equal', magFilter: 'linear', minFilter: 'linear' })
    const m = shader(device, 'dust composite', P + /* wgsl */ `
@group(0) @binding(0) var<uniform> u: P;
@group(0) @binding(1) var depth: texture_2d<f32>;
@group(0) @binding(2) var near: texture_2d<f32>;
@group(0) @binding(3) var far: texture_2d<f32>;
@group(0) @binding(4) var range: texture_2d<f32>;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u) * 4. - 1., f32(i >> 1u) * 4. - 1., 0, 1);
}
@fragment fn fs(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let z = 1. / max(textureLoad(depth, vec2i(at.xy), 0).x / u.near, 1e-5);
  let q = at.xy * u.low / u.size - .5;
  let b = floor(q);
  let f = q - b;
  var sum = vec4f(0); var weight = 0.;
  for (var k = 0; k < 4; k++) {
    let o = vec2f(f32(k & 1), f32(k >> 1));
    let i = vec2i(clamp(b + o, vec2f(0), u.low - 1.));
    let r = textureLoad(range, i, 0).xy;
    let w2 = mix(1. - f, f, o);
    let miss = max(r.x - z, z - r.y) / z;
    let w = (w2.x * w2.y + 1e-4) / (1. + pow(max(miss, 0.) * 60., 2.));
    sum += w * mix(textureLoad(near, i, 0), textureLoad(far, i, 0), saturate((z - r.x) / max(r.y - r.x, 1e-3)));
    weight += w;
  }
  return sum / weight;
}`)
    this.composite = device.createRenderPipeline({
      label: 'dust composite',
      layout: 'auto',
      vertex: { module: m },
      fragment: { module: m, targets: [{ format: 'rgba16float', blend: {
        color: { srcFactor: 'one', dstFactor: 'src-alpha' }, alpha: { srcFactor: 'zero', dstFactor: 'one' },
      } }] },
    })
  }

  private resize(w: number, h: number) {
    if (this.low?.w === w && this.low.h === h) return this.low
    this.low?.tex.forEach(t => t.destroy())
    const tex = (['rgba16float', 'rgba16float', 'rg32float', 'rgba16float', 'rgba16float'] as const).map(format => this.device.createTexture({
      label: 'dust rays', size: [w, h], format, usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
    }))
    return (this.low = { w, h, tex, views: tex.map(t => t.createView()) })
  }

  draw(enc: GPUCommandEncoder, t: DustTarget): void {
    const { device, view, look } = this
    const scale = Math.max(2, Math.ceil(Math.sqrt((t.width * t.height) / look.rays) - 0.1))
    const low = this.resize(Math.ceil(t.width / scale), Math.ceil(t.height / scale))
    const flashes = t.flashes.slice().sort((a, b) => b.strength - a.strength).slice(0, FLASHES)
    const a = this.domain.albedo ?? [0.78, 0.755, 0.72]
    const data = new Float32Array(this.u.size / 4)
    data.set(t.matrices.invViewProj, 0)
    data.set(t.shadow.matrix, 16)
    data.set([
      ...t.camera.eye, NEAR,
      ...norm(sub(t.camera.target, t.camera.eye)), (2 * Math.tan(t.camera.fov / 2)) / low.h,
      t.width, t.height, low.w, low.h,
      ...t.sunDir, flashes.length,
      ...t.sunColor, look.carve,
      ...t.skyColor, look.soft,
      ...t.groundColor, look.tile * this.domain.cell,
      ...a, look.relief,
      ...flashes.flatMap(f => [...f.pos, f.strength]),
    ], 32)
    const s = device.createBuffer({ size: data.byteLength, usage: GPUBufferUsage.COPY_SRC, mappedAtCreation: true })
    new Float32Array(s.getMappedRange()).set(data)
    s.unmap()
    enc.copyBufferToBuffer(s, 0, this.u, 0, data.byteLength)

    const lightArgs = {
      '<uniform> u: P': { buffer: this.u },
      '<uniform> v: View': { buffer: view.uniforms },
      'L: texture_3d<f32>': view.light,
      'S: texture_depth_2d': t.shadow.map,
      'D: texture_3d<f32>': view.density,
      'G: texture_3d<f32>': view.empty,
      'lin: sampler': this.lin,
      'cmp: sampler_comparison': this.cmp,
      'O: texture_storage_3d<rgba16float, write>': this.lit.createView(),
    }
    this.light ??= new Kernel(device, 'dust lit', lightArgs, P + VIEW + /* wgsl */ `
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let size = vec3f(textureDimensions(L));
  let uvw = (vec3f(g) + .5) / size;
  let p = v.min + uvw * v.dims * v.cell;
  if (textureLoad(G, vec3i(uvw * vec3f(textureDimensions(G))), 0).x > 1.5) { return; } // no dust here or in the blocks around
  // Scattering softens the edge between lit and dark dust over about this distance; so does the shadow of solids.
  var l = vec4f(0);
  var lit = 0.;
  for (var i = 0; i < 8; i++) {
    let k = vec3f(vec3i(i & 1, (i >> 1) & 1, i >> 2)) - .5;
    l += textureSampleLevel(L, lin, uvw + 1.7 * k / size, 0.) / 8.;
    let o = k * v.cell * 1.2;
    let s = u.shadow * vec4f(p + o, 1);
    let uv = s.xy * vec2f(.5, -.5) + .5;
    let ok = all(uv > vec2f(0)) && all(uv < vec2f(1));
    lit += select(1., textureSampleCompareLevel(S, cmp, uv, s.z - .0004), ok) / 8.;
  }
  // Light that has been scattered many times gets around corners and deep into the cloud.
  let deep = .4 * pow(l.a, .35) + .6 * pow(max(l.r, 1e-6), .06);
  var c = u.sunColor * .0796 * 1.15 * deep * (.7 + .3 * lit);
  // The sky's blue is mostly lost among the pale grains.
  let sky = mix(u.sky, dot(u.sky, vec3f(.2126, .7152, .0722)) * vec3f(1.05, 1., .93), .65);
  c += sky * l.g * .8;
  c += u.ground * l.b * .8 * (.35 + .65 * l.g);
  for (var i = 0; i < i32(u.flashes); i++) {
    let d = u.flash[i].xyz - p;
    let r = length(d);
    if (r > 60.) { continue; }
    let through = exp(-.35 * textureSampleLevel(D, lin, uvw + .5 * d / (v.dims * v.cell), 2.).x * v.scale * r);
    c += vec3f(1, .62, .3) * u.flash[i].w * 900. * through / (r * r + 2.) * smoothstep(60., 30., r);
  }
  textureStore(O, g, vec4f(c, l.a * lit));
}`)

    const marchArgs = {
      '<uniform> u: P': { buffer: this.u },
      '<uniform> v: View': { buffer: view.uniforms },
      'D: texture_3d<f32>': view.density,
      'F0: texture_3d<f32>': view.flow[0],
      'F1: texture_3d<f32>': view.flow[1],
      'F2: texture_3d<f32>': view.flow[2],
      'F3: texture_3d<f32>': view.flow[3],
      'G: texture_3d<f32>': view.empty,
      'L: texture_3d<f32>': this.lit.createView(),
      'N: texture_3d<f32>': this.detail.createView(),
      'depth: texture_2d<f32>': t.depth,
      'lin: sampler': this.lin,
      'wrap: sampler': this.wrap,
      'O0: texture_storage_2d<rgba16float, write>': low.views[0],
      'O1: texture_storage_2d<rgba16float, write>': low.views[1],
      'O2: texture_storage_2d<rg32float, write>': low.views[2],
    }
    this.march ??= new Kernel(device, 'dust march', marchArgs, P + VIEW + /* wgsl */ `
const TURN = mat3x3f(.36, .48, -.8, -.8, .6, 0., .48, .64, .6);
fn hg(c: f32, g: f32) -> f32 { return .0796 * (1. - g * g) / pow(1. + g * g - 2. * g * c, 1.5); }

// Where the detail pattern is read: two overlapping generations of it.
struct Where { a: vec3f, b: vec3f, wa: f32, wb: f32, squeeze: f32 }
fn noise(w: Where, level: f32) -> f32 {
  let lod = level + 1.4 * w.squeeze;
  return w.wa * (textureSampleLevel(N, wrap, w.a, lod).x - .27) + w.wb * (textureSampleLevel(N, wrap, w.b, lod).x - .27);
}
fn grain(w: Where, lod: f32, near: f32) -> f32 { // finer still, only for close views
  if (near <= 0.) { return 0.; }
  return near * .45 * noise(Where(TURN * w.a.yzx * 4.7, TURN * w.b.yzx * 4.7, w.wa, w.wb, w.squeeze), max(lod, 0.));
}
fn moved(w: Where, d: vec3f) -> Where { return Where(w.a + d, w.b + d, w.wa, w.wb, w.squeeze); }
fn coarse(w: Where) -> Where { return Where(TURN * w.a / 3.7, TURN * w.b / 3.7, w.wa, w.wb, w.squeeze); }
fn veil(d: vec2f) -> f32 { return 1. - smoothstep(.055, .22, d.x / max(d.y, .02) / v.scale); }
// Extinction with the billows cut in: a share d.y of the space is dusty, and the noise decides which. y: how far the
// share is from the edge of the billow, negative inside.
fn cut(d: vec2f, n: f32) -> vec2f {
  let q = clamp(.42 + 2.6 * n * u.carve, .06, .94);
  let soft = mix(.4, u.soft, smoothstep(0., .5, d.y));
  let inner = d.x / max(d.y, .02);
  let x = inner * smoothstep(-.5 * soft, .5 * soft + .1, d.y - q);
  // Dust that is thin everywhere has no billows left; it hangs in the air in wisps.
  let dense = 1. - veil(d);
  return vec2f(mix(d.x * clamp(1. - 13. * n, 0., 3.) * smoothstep(${EMPTY}, ${5 * EMPTY}, d.y - .5 * max(n + .04, 0.)), x, dense), (q - .5 * soft - d.y) * dense);
}

struct Dust { x: f32, away: f32, n: f32, wide: f32, w: Where } // extinction, distance to the edge, detail, its large part, and where it was read
fn dust(at: vec3f, uvw: vec3f, s: vec2f, lod: f32) -> Dust {
  var o: Dust;
  let near = smoothstep(-.4, -1.6, lod);
  let f = textureSampleLevel(F0, lin, uvw, 0.);
  var fine = 0.;
  // Close to the change-over both pairs are mixed so that the contrast stays the same.
  if (f.w < .99) {
    let g = textureSampleLevel(F1, lin, uvw, 0.);
    let m = cos(1.5708 * f.w);
    o.w = Where((at + f.xyz + v.gen[0].xyz) / u.tile, (at + g.xyz + v.gen[1].xyz) / u.tile, v.gen[0].w * m, v.gen[1].w * m, g.w);
    o.wide = noise(coarse(o.w), lod - 1.9); fine = noise(o.w, lod) + grain(o.w, lod + 2.2, near);
  }
  if (f.w > .01) {
    let a = textureSampleLevel(F2, lin, uvw, 0.).xyz;
    let b = textureSampleLevel(F3, lin, uvw, 0.);
    let m = sin(1.5708 * f.w);
    let q = Where((at + a + v.gen[2].xyz) / u.tile, (at + b.xyz + v.gen[3].xyz) / u.tile, v.gen[2].w * m, v.gen[3].w * m, b.w);
    o.wide += noise(coarse(q), lod - 1.9); fine += noise(q, lod) + grain(q, lod + 2.2, near);
    if (f.w > .5) { o.w = q; }
  }
  o.n = .5 * o.wide + .6 * fine;
  let c = cut(s, o.n);
  o.x = c.x; o.away = c.y;
  return o;
}

@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  let low = vec2u(u.low);
  if (any(g.xy >= low)) { return; }
  // Nearest and farthest solid among the pixels of this ray; the picture is composed from both.
  let scale = vec2i(round(u.size / u.low));
  var d0 = 0.; var d1 = 1.;
  for (var y = 0; y < scale.y; y++) { for (var x = 0; x < scale.x; x++) {
    let d = textureLoad(depth, min(vec2i(g.xy) * scale + vec2i(x, y), vec2i(u.size) - 1), 0).x;
    d0 = max(d0, d); d1 = min(d1, d);
  } }
  let ndc = (vec2f(g.xy) + .5) * vec2f(scale) / u.size * vec2f(2, -2) + vec2f(-1, 1);
  let h = u.inv * vec4f(ndc, 1, 1);
  let dir = normalize(h.xyz / h.w - u.eye);
  let along = dot(dir, u.fwd);
  let z = vec2f(u.near) / max(vec2f(d0, d1), vec2f(1e-5 * u.near));
  textureStore(O2, g.xy, vec4f(z, 0, 0));
  let stop = z / along;

  let size = v.dims * v.cell;
  let q0 = (v.min - u.eye) / dir;
  let q1 = (v.min + size - u.eye) / dir;
  let enter = max(max(min(q0.x, q1.x), min(q0.y, q1.y)), max(min(q0.z, q1.z), 0.));
  let leave = min(min(max(q0.x, q1.x), max(q0.y, q1.y)), max(q0.z, q1.z));
  let end = min(leave, stop.y);

  let c = dot(dir, u.sun);
  let phase = .55 * hg(c, .72) + .3 * hg(c, .3) + .15 * hg(c, -.25);
  var light = vec3f(0); var clear = 1.;
  var mark = vec4f(0, 0, 0, 1); var marked = false;
  // An ordered pattern of 4 x 4 offsets hides the steps.
  let o = vec2u(g.xy) & vec2u(3u);
  let jitter = f32(((o.x ^ o.y) & 1u) * 8u + (o.y & 1u) * 4u + (((o.x ^ o.y) >> 1u) & 1u) * 2u + (o.y >> 1u)) / 16.;
  let fine = v.cell * .42;
  var t = enter + jitter * fine;
  var last = 0.;
  var stride = 0.;
  let grid = vec3f(textureDimensions(G));
  let block = 4. * v.cell;
  let ahead = dir > vec3f(0);
  // Neighbouring rays wait for each other, so looking for dust and shading it are kept in separate loops.
  var left = 150;
  while (left > 0 && t < end) {
    var base = fine; var ds = fine; var lod = 0.; var thin = 0.;
    var o: Dust; var s = vec2f(0); var uvw = vec3f(0);
    while (left > 0 && t < end) {
      // Walk to where there may be dust.
      while (left > 0 && t < end) {
        left--;
        let p = u.eye + dir * t;
        uvw = (p - v.min) / size;
        base = max(fine * mix(.55, 1., smoothstep(30., 110., t / v.cell)), t * u.pixel * 2.);
        let gap = textureLoad(G, vec3i(uvw * grid), 0).x;
        if (gap > .5) { // leave the empty box around this point
          let c = floor((p - v.min) / block);
          let far = (v.min + (c + select(vec3f(1. - gap), vec3f(gap), ahead)) * block - u.eye) / dir;
          t = max(t, min(far.x, min(far.y, far.z))) + (.05 + 2. * jitter) * fine;
          last = 0.; stride = 0.;
          continue;
        }
        s = textureSampleLevel(D, lin, uvw, 0.).xy * vec2f(v.scale, 1);
        if (s.y >= .05 || (s.y >= ${EMPTY} && veil(s) > 0.)) { break; }
        let around = textureSampleLevel(D, lin, uvw + dir * 2. * v.cell / size, 2.).y;
        stride = max(base * 2.4, 3.5 * v.cell * (1. - around / ${EMPTY})); t += stride; last = 0.;
      }
      if (t >= end) { break; }
      // Thin dust needs few steps; its detail is averaged over them. A veil with nothing denser close by needs the fewest.
      thin = veil(s);
      var most = s.x;
      if (thin > 0.) {
        let next = textureSampleLevel(D, lin, uvw + dir * 2. * v.cell / size, 2.).xy * vec2f(v.scale, 1);
        thin = min(thin, veil(next)); most = max(most, next.x);
      }
      ds = max(base, mix(min(.16 / s.x, 3. * base) * (1. - s.y), min(.12 / most, 2. * v.cell), thin * thin));
      lod = log2(max(max(t * u.pixel, (ds - base) * .3) * 128. / u.tile, .05)); // below 0 the pattern is magnified
      o = dust(u.eye + dir * t, uvw, s, lod);
      if (o.x > 0.) {
        let edge = mix(last, o.x, .2);
        if ((o.x - last) * min(stride, 2.6 * base) > .25 && stride > .3 * base) { // walked into a billow: find its surface
          var a = t - stride;
          for (var k = 0; k < 4; k++) {
            let m = .5 * (a + t);
            let p = u.eye + dir * m;
            let q = (p - v.min) / size;
            let sm = textureSampleLevel(D, lin, q, 0.).xy * vec2f(v.scale, 1);
            let om = dust(p, q, sm, lod);
            if (om.x > edge) { t = m; o = om; s = sm; uvw = q; } else { a = m; }
          }
        }
        break;
      }
      stride = max(clamp(o.away * 1.8 * v.cell * exp2(-o.w.squeeze), .3 * base, 2.6 * base), ds * thin);
      t += stride; last = 0.;
    }
    if (t >= end || left <= 0) { break; }
    if (!marked && t > stop.x) { mark = vec4f(light, clear); marked = true; }
    ds = clamp(mix(1.2, .7, clear) / o.x, .35 * base, ds);
    stride = ds;
    ds = min(ds, end - t + .01);
    let tau = .5 * (o.x + last) * ds;
    last = o.x;
    t += ds;
    let l = textureSampleLevel(L, lin, uvw, 0.);
    // What stands between here and the sun: the next billow in detail, then the cloud behind it.
    let r = clamp(t * u.pixel * 7., .22 * v.cell, .8 * v.cell);
    var near = s.x;
    if (thin < 1.) {
      near = mix(cut(textureSampleLevel(D, lin, uvw + u.sun * r / size, 0.).xy * vec2f(v.scale, 1), .5 * o.wide + .6 * noise(moved(o.w, u.sun * r / u.tile), lod + .7)).x, near, thin);
    }
    let next = textureSampleLevel(D, lin, uvw + u.sun * v.cell * 2.3 / size, 1.).x * v.scale;
    let shade = (near * max(1.4 * r, .5 * v.cell) + next * 1.6 * v.cell) * u.relief;
    let sun = .75 * exp(-shade) + .25 * exp(-.25 * shade);
    // Less of the sky reaches the creases between the billows.
    let open = mix(1.12, .52, smoothstep(-.08, .16, o.n));
    let glow = l.rgb * open * (.65 + .35 * exp(-.3 * shade)) + u.sunColor * phase * l.a * sun * 1.5;
    let k = exp(-tau);
    light += clear * (1. - k) * u.albedo * glow;
    clear *= k;
    if (clear < .025) { break; }
  }
  if (clear < .025) { light /= 1. - clear; clear = 0.; }
  let all = vec4f(light, clear);
  textureStore(O1, g.xy, all);
  textureStore(O0, g.xy, select(all, mark, marked));
}`)
    // The offsets of the rays leave a faint pattern that repeats every four rays. Averaged over just that length it
    // is gone. Rays that end at another depth do not count, so the edges of things stay sharp.
    const smoothArgs = {
      'A0: texture_2d<f32>': low.views[0],
      'A1: texture_2d<f32>': low.views[1],
      'Z: texture_2d<f32>': low.views[2],
      'O0: texture_storage_2d<rgba16float, write>': low.views[3],
      'O1: texture_storage_2d<rgba16float, write>': low.views[4],
    }
    this.smooth ??= new Kernel(device, 'dust smooth', smoothArgs, /* wgsl */ `
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  let size = vec2i(textureDimensions(A0));
  let at = vec2i(g.xy);
  if (any(at >= size)) { return; }
  let z = textureLoad(Z, at, 0).xy;
  var a = vec4f(0); var b = vec4f(0); var w = vec2f(0);
  for (var y = -2; y <= 2; y++) { for (var x = -2; x <= 2; x++) {
    let q = clamp(at + vec2i(x, y), vec2i(0), size - 1);
    let k = select(1., .5, abs(x) == 2) * select(1., .5, abs(y) == 2);
    let miss = abs(textureLoad(Z, q, 0).xy - z) / z * 40.;
    let v = k / (1. + miss * miss);
    a += v.x * textureLoad(A0, q, 0); b += v.y * textureLoad(A1, q, 0); w += v;
  } }
  textureStore(O0, at, a / w.x);
  textureStore(O1, at, b / w.y);
}`)

    const l = view.lightSize
    let p = enc.beginComputePass({ label: 'dust lit' })
    this.light.run(p, l[0] / 4, l[1] / 4, l[2] / 4, this.light.bind(lightArgs))
    p.end()
    p = enc.beginComputePass({ label: 'dust rays' })
    this.march.run(p, low.w / 8, low.h / 8, 1, this.march.bind(marchArgs))
    this.smooth.run(p, low.w / 8, low.h / 8, 1, this.smooth.bind(smoothArgs))
    p.end()
    const r = enc.beginRenderPass({ label: 'dust composite', colorAttachments: [{ view: t.color, loadOp: 'load', storeOp: 'store' }] })
    r.setPipeline(this.composite)
    r.setBindGroup(0, device.createBindGroup({
      layout: this.composite.getBindGroupLayout(0),
      entries: [{ buffer: this.u }, t.depth, low.views[3], low.views[4], low.views[2]].map((resource, binding) => ({ binding, resource })),
    }))
    r.draw(3)
    r.end()
  }

  destroy() {
    this.u.destroy()
    this.lit.destroy()
    this.detail.destroy()
    this.low?.tex.forEach(t => t.destroy())
  }
}
