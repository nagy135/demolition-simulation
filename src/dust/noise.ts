import { byteFormat, Kernel, volume } from './kernel'

/** Tileable detail, 128^3 with mips: billows, round bumps with sharp creases between them, of 1/4 .. 1/64 of the tile.
 *  One small channel, because the ray march spends most of its time reading it. */
export function billows(device: GPUDevice): GPUTexture {
  const format = byteFormat(device, 1)
  const n = 128
  const t = volume(device, 'dust detail', [n, n, n], format, 6)
  const view = (l: number) => t.createView({ baseMipLevel: l, mipLevelCount: 1 })
  const make = new Kernel(device, 'dust detail', { [`O: texture_storage_3d<${format}, write>`]: view(0) }, /* wgsl */ `
fn hash(p: vec3i, s: u32) -> vec3f {
  var v = vec3u(p) * vec3u(1664525u) + vec3u(1013904223u + s * 7919u, 1013904223u, 1013904223u + s);
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> vec3u(16);
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return vec3f(v & vec3u(0xffffffu)) / 16777216.;
}
fn cell(p: vec3f, f: i32) -> f32 { // balls around scattered points: 0 at the tops, steep towards the creases
  let q = p * f32(f);
  let i = vec3i(floor(q));
  var d = 9.;
  for (var k = 0; k < 27; k++) {
    let o = vec3i(k % 3, (k / 3) % 3, k / 9) - 1;
    let c = i + o;
    let r = vec3f(c) + hash((c + f) % f, u32(f)) - q;
    d = min(d, dot(r, r));
  }
  return 1. - sqrt(1. - min(d * 1.05, .995));
}
fn grad(p: vec3f, f: i32) -> f32 {
  let q = p * f32(f);
  let i = vec3i(floor(q));
  let w = fract(q);
  let s = w * w * w * (w * (w * 6. - 15.) + 10.);
  var sum = 0.;
  for (var k = 0; k < 8; k++) {
    let o = vec3i(k & 1, (k >> 1) & 1, k >> 2);
    let g = hash((i + o + f) % f, 99u) * 2. - 1.;
    let m = mix(1. - s, s, vec3f(o));
    sum += dot(g, w - vec3f(o)) * m.x * m.y * m.z;
  }
  return sum;
}
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  let p0 = (vec3f(g) + .5) / 128.;
  let p = p0 + .03 * vec3f(grad(p0, 5), grad(p0.yzx, 5), grad(p0.zxy, 5)) + .012 * vec3f(grad(p0, 13), grad(p0.yzx, 13), grad(p0.zxy, 13));
  let q = fract(p + 1.);
  let a = cell(q, 4); let b = cell(q, 8); let c = cell(q, 16); let d = cell(q, 32); let e = cell(q, 64);
  textureStore(O, g, vec4f(min(1., 1.5 * (.42 * a + .25 * b + .17 * c + .1 * d + .06 * e)), 0, 0, 1));
}`)
  const lin = device.createSampler({ magFilter: 'linear', minFilter: 'linear' })
  const enc = device.createCommandEncoder()
  const p = enc.beginComputePass()
  make.run(p, n / 4, n / 4, n / 4)
  for (let l = 1; l < 6; l++) {
    const down = new Kernel(device, 'dust detail mip', {
      'A: texture_3d<f32>': view(l - 1), 'lin: sampler': lin, [`O: texture_storage_3d<${format}, write>`]: view(l),
    }, /* wgsl */ `
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) g: vec3u) {
  textureStore(O, g, textureSampleLevel(A, lin, (vec3f(g) + .5) / vec3f(textureDimensions(O)), 0.));
}`)
    const s = Math.max(1, (n >> l) / 4)
    down.run(p, s, s, s)
  }
  p.end()
  device.queue.submit([enc.finish()])
  return t
}
