import type { DustDomain, DustPainter, DustTarget, DustView } from '../contracts'
import { buffer, shader } from '../gpu'
import { FIRES, FIRE_SIZE, flame } from '../blast/style'
import { NEAR, norm, sub } from '../math'
import { Kernel, volume } from './kernel'
import { VIEW, type DustVolume } from './recorder'

const FLASHES = 24
const ROOMS = 2

/** How the cloud looks. Its shape comes from the simulation alone. */
export const LOOK = {
  /** rays per picture are kept below about this; one ray serves 2 x 2 pixels or more */
  rays: 480e3,
  /** length of a step through the cloud, in cells of its density */
  step: 0.75,
  /** how much of the sunlight that is scattered once comes straight from the sun: more is crisper */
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
  sunColor: vec3f, step: f32,
  sky: vec3f, gloom: f32,
  ground: vec3f, fires: f32,
  albedo: vec3f, relief: f32,
  flashColor: vec3f, pad2: f32,
  rooms: array<vec4f, ${ROOMS * 2}>,
  flash: array<vec4f, ${FLASHES}>,
  fire: array<vec4f, ${FIRES * FIRE_SIZE / 4}>,
}
`

export class DustVolumePainter implements DustPainter {
  readonly look: DustLook
  private view: DustVolume
  private u: GPUBuffer
  private lit: GPUTexture
  private lin: GPUSampler
  private cmp: GPUSampler
  private wrap: GPUSampler
  private composite: GPURenderPipeline
  private low?: { w: number; h: number; tex: GPUTexture[]; views: GPUTextureView[] }
  private march?: Kernel
  private light?: Kernel

  constructor(private device: GPUDevice, view: DustView, private domain: DustDomain, look: Partial<DustLook> = {}) {
    this.look = { ...LOOK, ...look }
    this.view = view as DustVolume
    this.u = buffer(device, 'dust painter', 64 * 2 + 16 * 9 + 32 * ROOMS + 16 * FLASHES + 4 * FIRES * FIRE_SIZE, GPUBufferUsage.UNIFORM)
    this.lit = volume(device, 'dust lit', this.view.lightSize, 'rgba16float')
    this.lin = device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' })
    this.wrap = device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat', addressModeW: 'repeat' })
    this.cmp = device.createSampler({ compare: 'less-equal', magFilter: 'linear', minFilter: 'linear' })
    const m = shader(device, 'dust composite', P + /* wgsl */ `
@group(0) @binding(0) var<uniform> u: P;
@group(0) @binding(1) var depth: texture_2d<f32>;
@group(0) @binding(2) var near: texture_2d<f32>;
@group(0) @binding(3) var far: texture_2d<f32>;
@group(0) @binding(4) var range: texture_2d<f32>;
@group(0) @binding(5) var behind: texture_2d<f32>;
@group(0) @binding(6) var samples: texture_depth_multisampled_2d;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u) * 4. - 1., f32(i >> 1u) * 4. - 1., 0, 1);
}
fn dust(at: vec2f, depth: f32) -> vec4f { // its light, and what gets through from this depth
  let z = 1. / max(depth / u.near, 1e-5);
  let q = at * u.low / u.size - .5;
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
}
@fragment fn fs(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let p = vec2i(at.xy);
  let a = dust(at.xy, textureLoad(depth, p, 0).x);
  let s = textureLoad(behind, p, 0);
  if (s.a <= 0.) { return a; }
  // On an edge the sky would shine through the dust if all of the pixel were taken to be as near as the edge.
  let d = min(min(textureLoad(samples, p, 0), textureLoad(samples, p, 1)), min(textureLoad(samples, p, 2), textureLoad(samples, p, 3)));
  let b = dust(at.xy, d);
  return vec4f(mix(a.rgb, b.rgb, s.a) + s.rgb * (b.a - a.a), a.a);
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
    const tex = (['rgba16float', 'rgba16float', 'rg32float'] as const).map(format => this.device.createTexture({
      label: 'dust rays', size: [w, h], format, usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
    }))
    return (this.low = { w, h, tex, views: tex.map(t => t.createView()) })
  }

  draw(enc: GPUCommandEncoder, t: DustTarget): void {
    const { device, view, look } = this
    const scale = Math.max(2, Math.ceil(Math.sqrt((t.width * t.height) / look.rays) - 0.1))
    const low = this.resize(Math.ceil(t.width / scale), Math.ceil(t.height / scale))
    const flashes = t.flashes.slice().sort((a, b) => b.strength - a.strength).slice(0, FLASHES)
    const a = this.domain.albedo ?? [0.7, 0.665, 0.615]
    const rooms = Array.from({ length: ROOMS }, (_, i) => this.domain.rooms?.[i] ?? { min: [0, 0, 0], max: [0, 0, 0], rise: 0 })
    const data = new Float32Array(this.u.size / 4)
    data.set(t.matrices.invViewProj, 0)
    data.set(t.shadow.matrix, 16)
    data.set([
      ...t.camera.eye, NEAR,
      ...norm(sub(t.camera.target, t.camera.eye)), (2 * Math.tan(t.camera.fov / 2)) / low.h,
      t.width, t.height, low.w, low.h,
      ...t.sunDir, flashes.length,
      ...t.sunColor, look.step,
      ...t.skyColor, this.domain.gloom ?? 0,
      ...t.groundColor, (t.fires?.length ?? 0) / FIRE_SIZE,
      ...a, look.relief,
      ...(t.fires ? [100, 38, 9] : [260, 161.2, 78]), 0,
      ...rooms.flatMap(r => [...r.min, r.rise, ...r.max, 0]),
      ...flashes.flatMap(f => [...f.pos, f.strength]),
    ], 32)
    if (t.fires) data.set(t.fires, data.length - FIRES * FIRE_SIZE)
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
  let deep = pow(.4 * pow(max(l.r, 1e-6), .3) + .6 * pow(max(l.r, 1e-6), .06), 1. + 1.6 * u.gloom);
  var c = u.sunColor * .0796 * .55 * deep * (.7 + .3 * lit);
  // The sky's blue is mostly lost among the pale grains.
  let sky = mix(u.sky, dot(u.sky, vec3f(.2126, .7152, .0722)) * vec3f(1.05, 1., .93), .65);
  let open = pow(.7 * l.g + .3 * pow(max(l.g, 1e-6), .3), 1. + .8 * u.gloom);
  c += sky * open * .66;
  c += u.ground * l.b * .8 * (.35 + .65 * open);
  for (var i = 0; i < i32(u.flashes); i++) {
    let d = u.flash[i].xyz - p;
    let r = length(d);
    if (r > 60.) { continue; }
    let through = exp(-.35 * textureSampleLevel(D, lin, uvw + .5 * d / (v.dims * v.cell), 2.).x * v.scale * r);
    c += u.flashColor * u.flash[i].w * through / (r * r + 2.) * smoothstep(60., 30., r);
  }
  textureStore(O, g, vec4f(c, lit));
}`)

    const marchArgs = {
      '<uniform> u: P': { buffer: this.u },
      '<uniform> v: View': { buffer: view.uniforms },
      'D: texture_3d<f32>': view.density,
      'S: texture_3d<f32>': view.sun,
      'G: texture_3d<f32>': view.empty,
      'L: texture_3d<f32>': this.lit.createView(),
      'depth: texture_2d<f32>': t.depth,
      'lin: sampler': this.lin,
      'N: texture_3d<f32>': view.noise,
      'wrap: sampler': this.wrap,
      'O0: texture_storage_2d<rgba16float, write>': low.views[0],
      'O1: texture_storage_2d<rgba16float, write>': low.views[1],
      'O2: texture_storage_2d<rg32float, write>': low.views[2],
    }
    this.march ??= new Kernel(device, 'dust march', marchArgs, P + VIEW + flame + /* wgsl */ `
fn hg(c: f32, g: f32) -> f32 { return .0796 * (1. - g * g) / pow(1. + g * g - 2. * g * c, 1.5); }
fn indoors(p: vec3f) -> bool {
  for (var i = 0; i < ${ROOMS * 2}; i += 2) {
    let a = u.rooms[i]; let b = u.rooms[i + 1];
    if (all(p > a.xyz) && all(p.xz < b.xz) && p.y < b.y + (p.x - b.x) * a.w) { return true; }
  }
  return false;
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

  // Light goes on from grain to grain. Each time it is scattered it is weaker and less directed, but gets deeper in.
  let c = dot(dir, u.sun);
  let phase = vec3f(.6 * hg(c, .7) + .4 * hg(c, -.15), .55 * (.6 * hg(c, .35) + .4 * hg(c, -.1)), .32 * hg(c, .1));

  let cell = .5 * v.cell;
  let block = 4. * v.cell;
  let grid = vec3f(textureDimensions(G));
  let ahead = dir > vec3f(0);
  var light = vec3f(0); var clear = 1.;
  var mark = vec4f(0, 0, 0, 1); var marked = false;
  // the fires this ray goes through, and from where to where
  var hits: array<u32, 8>; var many = 0u; var fire0 = 1e9; var fire1 = 0.;
  for (var i = 0u; i < u32(u.fires) && many < 8u; i++) {
    let f = u.fire[3u * i]; let r = f.w * 1.5 * u.fire[3u * i + 2u].w;
    let m = f.xyz - u.eye; let mid = dot(m, dir); let off = r * r - dot(m, m) + mid * mid;
    if (off <= 0.) { continue; }
    let half = sqrt(off);
    if (mid + half < enter || mid - half > end) { continue; }
    hits[many] = i; many++;
    fire0 = min(fire0, mid - half); fire1 = max(fire1, mid + half);
  }
  // The steps of all rays are at the same distances from the eye, so that rays next to each other see the same.
  var t = enter; var last = 0.; var before = enter;
  for (var i = 0; i < 420 && t < end; i++) {
    let uvw = (u.eye + dir * t - v.min) / size;
    let gap = textureLoad(G, clamp(vec3i(uvw * grid), vec3i(0), vec3i(grid) - 1), 0).x;
    let far = max(0., log2(t * u.pixel * 1.4 / cell));
    let ds = cell * u.step * exp2(floor(far * 2.) * .5);
    if (gap > .5 && (t < fire0 || t > fire1)) { // leave the empty box around this point
      let b = floor(uvw * grid);
      let q = (v.min + (b + select(vec3f(1. - gap), vec3f(gap), ahead)) * block - u.eye) / dir;
      t = max(t, min(min(q.x, min(q.y, q.z)), select(1e9, fire0 + 1e-3, t < fire0)));
      t = (floor(t / ds + .01) + 1.) * ds; // without the .01 rounding may keep a ray where it is
      last = 0.; before = t - ds;
      continue;
    }
    if (!marked && t > stop.x) { mark = vec4f(light, clear); marked = true; }
    let x = select(textureSampleLevel(D, lin, uvw, far).x * v.scale, 0., indoors(u.eye + dir * t));
    let wide = t - before;
    before = t;
    let tau = .5 * (x + last) * wide;
    last = x;
    if (many > 0u && t >= fire0 && t <= fire1 + wide) {
      let p = u.eye + dir * (t - .5 * wide);
      var thick = 0.; var hot = vec3f(0); var up = 0.;
      for (var j = 0u; j < many; j++) {
        let f = flame(p, hits[j]);
        if (f.x > 0.) { thick += f.x; hot += f.x * glow(f.y); up += f.x * clamp((p.y - u.fire[3u * hits[j]].y) / u.fire[3u * hits[j]].w, -1., 1.); }
      }
      if (thick > 0.) {
        let k = exp(-thick * wide);
        // cold soot is nearly black; what light it has comes from above
        let soot = .05 * (u.sky * (.6 + .4 * up / thick) + u.sunColor * .1);
        light += clear * (1. - k) * (hot / thick + soot);
        clear *= k;
        if (clear < .012) { break; }
      }
    }
    if (tau > 1e-5) {
      let at = uvw - dir * .5 * wide / size;
      // What stands between here and the sun: close by from the density itself, farther away from the volume of light.
      let s = u.sun * cell / size;
      let near = (textureSampleLevel(D, lin, at + s * .9, far).x * 1.8 + textureSampleLevel(D, lin, at + s * 2.9, max(far, .6)).x * 2.2) * cell * v.scale;
      let shade = near - log(max(textureSampleLevel(S, lin, at, 0.).x, 1e-5));
      let l = textureSampleLevel(L, lin, at, 0.);
      let sun = dot(phase, exp(-shade * vec3f(1., .4, .13))) * l.a;
      // Less of the sky gets in where there is dust all around.
      let open = mix(.55, .3, u.gloom) + mix(.55, .8, u.gloom) * exp(-.35 * near);
      let k = exp(-tau);
      light += clear * (1. - k) * u.albedo * (l.rgb * open + u.sunColor * sun * 1.3 * u.relief);
      clear *= k;
      if (clear < .012) { break; }
    }
    t = (floor(t / ds + .01) + 1.) * ds;
  }
  if (t >= end && last > 0.) { // the rest of the way to the solid behind
    let k = exp(-last * max(end - before, 0.));
    let l = textureSampleLevel(L, lin, (u.eye + dir * end - v.min) / size, 0.);
    light += clear * (1. - k) * u.albedo * (l.rgb * .8 + 1.3 * u.sunColor * l.a * dot(phase, exp(log(max(textureSampleLevel(S, lin, (u.eye + dir * end - v.min) / size, 0.).x, 1e-5)) * vec3f(1., .4, .13))));
    clear *= k;
  }
  if (clear < .012) { light /= 1. - clear; clear = 0.; }
  let all = vec4f(light, clear);
  textureStore(O1, g.xy, all);
  textureStore(O0, g.xy, select(all, mark, marked));
}`)

    const l = view.lightSize
    let p = enc.beginComputePass({ label: 'dust lit' })
    this.light.run(p, l[0] / 4, l[1] / 4, l[2] / 4, this.light.bind(lightArgs))
    p.end()
    p = enc.beginComputePass({ label: 'dust rays' })
    this.march.run(p, low.w / 8, low.h / 8, 1, this.march.bind(marchArgs))
    p.end()
    const r = enc.beginRenderPass({ label: 'dust composite', colorAttachments: [{ view: t.color, loadOp: 'load', storeOp: 'store' }] })
    r.setPipeline(this.composite)
    r.setBindGroup(0, device.createBindGroup({
      layout: this.composite.getBindGroupLayout(0),
      entries: [{ buffer: this.u }, t.depth, low.views[0], low.views[1], low.views[2], t.behind.color, t.behind.depth].map((resource, binding) => ({ binding, resource })),
    }))
    r.draw(3)
    r.end()
  }

  destroy() {
    this.u.destroy()
    this.lit.destroy()
    this.low?.tex.forEach(t => t.destroy())
  }
}
