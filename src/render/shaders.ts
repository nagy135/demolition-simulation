import { REACH } from '../blast/fire'
import { FLAG, MAT } from '../contracts'
import { CELL, ROOMS, SIZE } from '../light'
import { ANNEX, HOUSE, garageRoof } from '../props/home/plan'

const constants = Object.entries(MAT).map(([k, v]) => `const ${k} = ${v}u;`).join('\n')

const frame = /* wgsl */ `
${constants}
const PI = 3.14159265;
const THIN = ${FLAG.THIN}u; const BROKEN = ${FLAG.BROKEN}u;
struct Pose { pos: vec3f, coat: f32, q: vec4f }
/** Where a building puts itself up, its pieces grow: below zero the coat is their size less 2. */
fn sizeOf(coat: f32) -> f32 { return select(1.0, coat + 2.0, coat < 0.0); }
struct Frame {
  viewProj: mat4x4f,
  invViewProj: mat4x4f,
  shadow: array<mat4x4f, 3>,   // near the camera, whole scene, surroundings
  shadowSize: array<vec4f, 3>, // metres per texel, metres of depth, on, texels
  eye: vec3f, time: f32,
  sunDir: vec3f, haze: f32,
  sunColor: vec3f, turn: f32,
  ground: vec3f, exposure: f32,
  size: vec2f, tan: vec2f,
  fwd: vec3f, flashes: f32,
  skyRows: f32, dust: f32, shadows: f32, rooms: f32,
  sh: array<vec4f, 9>,
  flash: array<vec4f, 16>,
  openLo: vec3f, openCell: f32, openDims: vec3f, pad2: f32,
  right: vec3f, pad3: f32, up: vec3f, pad4: f32,
  fallLine: vec4f, fallout: vec4f, // dust that settles: along which line it falls; how much, from when on, how far
  cutLo: vec4f, cutHi: vec4f, // the box a section has taken away; w: there is one
}
/** Whether a section has taken this place away. */
fn taken(p: vec3f, lo: vec4f, hi: vec4f) -> bool { return lo.w > 0.0 && all(p > lo.xyz) && all(p < hi.xyz); }
fn qrot(q: vec4f, v: vec3f) -> vec3f { let t = 2.0 * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
fn qinv(q: vec4f, v: vec3f) -> vec3f { let t = 2.0 * cross(-q.xyz, v); return v + q.w * t + cross(-q.xyz, t); }
/** Surfaces that lie in one plane would take turns from pixel to pixel. Each is drawn a little in front of where it is,
 *  0.1 to 0.6 mm by its look (less within 10 m), so that always the same one is seen. Only the depth moves: no gaps
 *  open at the edges. The inside of a crack stays where it is, or it would show as a hairline. */
fn ahead(eye: vec3f, w: vec3f, n: vec3f, look: vec4u) -> f32 {
  if ((look.y & (THIN | BROKEN)) != 0u) { return 1.0; }
  let to = eye - w;
  let d = (1e-4 + 5e-4 * fract(f32(look.w) / 256.0 + f32(look.x) * 0.618)) * min(0.1 * length(to), 1.0); let h = dot(normalize(n), to);
  let far = max(abs(h), max(0.03 * length(to), 4e-3));
  return 1.0 / (1.0 - sign(h) * d / far);
}
fn hash1(n: u32) -> f32 { var x = n * 747796405u + 2891336453u; x = ((x >> ((x >> 28u) + 4u)) ^ x) * 277803737u; return f32((x >> 22u) ^ x) / 4294967296.0; }
fn luma(c: vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }
`

const sky = /* wgsl */ `
fn turned(d: vec3f) -> vec3f {
  let c = cos(F.turn); let s = sin(F.turn);
  return vec3f(c * d.x + s * d.z, d.y, -s * d.x + c * d.z);
}
fn skyUv(d0: vec3f) -> vec2f {
  let d = turned(d0);
  return vec2f(atan2(d.x, -d.z) / (2.0 * PI) + 0.5, acos(clamp(d.y, -1.0, 1.0)) / PI);
}
fn envAt(d: vec3f, rough: f32) -> vec3f { return textureSampleLevel(env, clampU, skyUv(d), rough * 5.0).rgb * F.exposure; }
fn hazeAt(d: vec3f) -> vec3f {
  let h = envAt(normalize(vec3f(d.x, max(d.y, 0.0) + 0.09, d.z)), 0.3);
  let m = max(dot(d, F.sunDir), 0.0);
  return h * 0.9 + F.sunColor * (0.05 + 0.04 * pow(m, 12.0));
}
`

/** Everything solid. One pass writes what each of the four samples of a pixel shows (`fsNote`), window panes are
 *  blended into a picture of their own (`fsPane`), and a last pass lights every surface seen in a pixel once (`fsLight`). */
export const solid = /* wgsl */ `
${frame}
override CHIP = false;

@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var<storage, read> poses: array<Pose>;
@group(0) @binding(2) var<storage, read> rests: array<vec4f>;
@group(0) @binding(3) var colors: texture_2d_array<f32>;
@group(0) @binding(4) var normals: texture_2d_array<f32>;
@group(0) @binding(5) var noise: texture_3d<f32>;
@group(0) @binding(6) var env: texture_2d<f32>;
@group(0) @binding(7) var map0: texture_depth_2d;
@group(0) @binding(8) var map1: texture_depth_2d;
@group(0) @binding(9) var map2: texture_depth_2d;
@group(0) @binding(10) var wrap: sampler;
@group(0) @binding(11) var clampU: sampler;
@group(0) @binding(12) var compare: sampler_comparison;
@group(0) @binding(13) var point: sampler;
@group(0) @binding(14) var dustLight: texture_3d<f32>;
struct DustBox { lo: vec3f, cell: f32, dims: vec3f, scale: f32 }
@group(0) @binding(15) var<uniform> D: DustBox;
@group(0) @binding(16) var skyDetail: texture_2d<f32>;
@group(0) @binding(17) var skyBase: texture_2d<f32>;
@group(0) @binding(18) var<storage, read> chipPoses: array<ChipPose>;
@group(0) @binding(19) var<storage, read> chipLook: array<u32>;
@group(0) @binding(21) var cloudy: sampler;
@group(0) @binding(20) var openness: texture_3d<f32>;
@group(0) @binding(22) var rooms: texture_3d<f32>;
struct ChipPose { pos: vec3f, size: f32, q: vec4f }
const CUT = 16384u; // in a note: a face the section has left
const SOLID = 14.0; // metres: nothing in the surroundings that is sawn through is thicker
@group(1) @binding(0) var notes: texture_multisampled_2d<u32>;
@group(1) @binding(1) var tints: texture_multisampled_2d<f32>;
@group(1) @binding(2) var depths: texture_depth_multisampled_2d;
@group(1) @binding(3) var panes: texture_2d<f32>;
@group(1) @binding(4) var nearZ: texture_2d<f32>;
@group(1) @binding(5) var ao: texture_2d<f32>;
${sky}

struct V {
  @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) n: vec3f,             // rest space, its length carries the ambient occlusion
  @location(2) tint: vec3f,
  @location(3) @interpolate(flat, either) body: u32,
  @location(4) @interpolate(flat, either) surface: u32,
}

@vertex fn vs(@location(0) p: vec3f, @location(1) body: u32, @location(2) n: vec4f, @location(3) s: vec4u, @location(4) tint: vec4f) -> V {
  var o: V;
  var w = p; var m = n.xyz;
  if (body != 0u) { let P = poses[body]; w = P.pos + qrot(P.q, p * sizeOf(P.coat)); m = qrot(P.q, m); }
  o.world = w;
  o.clip = F.viewProj * vec4f(w, 1);
  if (F.cutLo.w > 0.0 && (s.y & BROKEN) == 0u && dot(m, F.eye - w) < 0.0) {
    // where two things touch, what is seen from inside comes first: between them there is no gap
    let to = F.eye - w; let h = abs(dot(normalize(m), to));
    o.clip.z /= 1.0 - 1e-3 / max(h, max(0.03 * length(to), 4e-3));
  } else { o.clip.z *= ahead(F.eye, w, m, s); }
  o.n = n.xyz * max(f32(s.z) / 255.0, 0.02);
  o.tint = tint.rgb;
  o.body = body;
  o.surface = s.x | (s.y << 8u) | (s.w << 24u);
  return o;
}

const ICO = array<vec3f, 12>(
  vec3f(-.526, .851, 0), vec3f(.526, .851, 0), vec3f(-.526, -.851, 0), vec3f(.526, -.851, 0),
  vec3f(0, -.526, .851), vec3f(0, .526, .851), vec3f(0, -.526, -.851), vec3f(0, .526, -.851),
  vec3f(.851, 0, -.526), vec3f(.851, 0, .526), vec3f(-.851, 0, -.526), vec3f(-.851, 0, .526));
fn chipShape(i: u32, look: u32) -> vec3f {
  let k = (look >> 24u) & 15u;
  let flat3 = vec3f(1.0, 0.45 + 0.5 * hash1(k * 7u + 1u), 0.55 + 0.4 * hash1(k * 7u + 2u));
  return ICO[i] * (0.4 + 0.75 * hash1(k * 31u + i + 99u)) * flat3 * 0.55;
}
@vertex fn vsChip(@builtin(vertex_index) i: u32, @builtin(instance_index) c: u32) -> V {
  var o: V;
  let P = chipPoses[c];
  let look = chipLook[c];
  var at = P.pos;
  if (P.size > 0.06 && at.y < P.size * 0.45) {
    // on the ground a stone lies on its lowest corner, not on the ball it is reckoned as
    var low = 0.0;
    for (var k = 0u; k < 12u; k++) { low = min(low, qrot(P.q, chipShape(k, look)).y); }
    at.y = mix(at.y, -(low + 0.02) * P.size, 1.0 - smoothstep(0.32, 0.45, at.y / P.size));
  }
  o.world = at + qrot(P.q, chipShape(i, look) * P.size);
  o.clip = F.viewProj * vec4f(o.world, 1);
  // smaller than a fraction of a pixel: not drawn
  if (P.size * F.size.y < o.clip.w * F.tan.y * 0.8 || taken(at, F.cutLo, F.cutHi)) { o.clip = vec4f(0, 0, 0, 0); }
  o.n = vec3f(0, 1, 0);
  o.tint = vec3f(1);
  o.body = c;
  o.surface = (look & 0xffu) | (${FLAG.BROKEN}u << 8u) | (look & 0xff000000u);
  return o;
}

struct Mat { layer: u32, scale: f32, base: vec3f, bump: f32, rough: vec2f, metal: f32, vary: f32 }
// layer, 1/metres, colour, relief, roughness = x + y * scan, metal, blotches
fn material(m: u32, broken: bool) -> Mat {
  switch (m) {
    case CONCRETE: { return Mat(0, 1.0 / 2.2, vec3f(.40, .385, .355), 1.0, vec2f(.25, .75), 0, 1.0); }
    case PLASTER: { return Mat(1, 1.0 / 2.0, vec3f(.80, .79, .77), .8, vec2f(.45, .55), 0, .6); }
    case RENDER: { return Mat(1, 1.0 / 2.0, vec3f(.80, .79, .77), .8, vec2f(.5, .5), 0, .14); }
    case BRICK: { return Mat(4, 1.0 / 1.1, vec3f(.36, .135, .075), 1.0, vec2f(.6, .4), 0, .5); }
    case BRICKWORK: { return Mat(5, 1.0 / 1.15, vec3f(.27, .135, .085), 1.0, vec2f(.4, .6), 0, .7); }
    case CLINKER: { return Mat(4, 1.0 / 1.1, vec3f(.385, .172, .12), .8, vec2f(.5, .5), 0, .4); }
    case GLASS: { return Mat(1, .15, vec3f(.03, .04, .04), .02, vec2f(.03, 0), 0, 0); }
    case METAL: { return Mat(1, .7, vec3f(.80, .80, .80), .12, vec2f(.32, .25), 0, .25); }
    case STEEL: { return Mat(6, 1.0 / 1.1, vec3f(.17, .085, .05), 1.0, vec2f(.35, .6), .35, .8); }
    case WOOD: { return Mat(7, 1.0 / 0.8, vec3f(.42, .29, .175), .8, vec2f(.3, .7), 0, .6); }
    case ROOF_TILE: { return Mat(8, 1.0 / 2.5, vec3f(.33, .125, .065), 1.2, vec2f(.4, .6), 0, .8); }
    case ASPHALT: { return Mat(9, 1.0 / 4.0, vec3f(.125, .123, .12), 1.0, vec2f(.5, .5), 0, 1.0); }
    case PAVING: { return Mat(10, 1.0 / 1.8, vec3f(.36, .34, .31), 1.0, vec2f(.5, .5), 0, .8); }
    case GRASS: { return Mat(11, 1.0 / 2.0, vec3f(.085, .115, .03), 1.3, vec2f(.6, .4), 0, 1.3); }
    case DIRT: { return Mat(12, 1.0 / 2.0, vec3f(.25, .19, .13), 1.3, vec2f(.6, .4), 0, 1.0); }
    case FOLIAGE: { return Mat(4, 1.3, vec3f(.135, .235, .06), .3, vec2f(.6, .25), 0, .5); }
    case BARK: { return Mat(13, 1.0, vec3f(.25, .19, .13), 1.2, vec2f(.6, .4), 0, .5); }
    case FABRIC: { return Mat(4, 2.0, vec3f(.75, .75, .75), .5, vec2f(.9, .1), 0, .3); }
    case RUBBER: { return Mat(4, 2.0, vec3f(.055, .055, .056), .3, vec2f(.65, .2), 0, .3); }
    case GLOW: { return Mat(1, 1.0, vec3f(.5, .5, .5), 0, vec2f(.4, 0), 0, 0); }
    case PEBBLE: { return Mat(3, 1.0 / 1.05, vec3f(.36, .325, .28), 1.15, vec2f(.35, .6), 0, .6); }
    case LITTER: { return Mat(14, 1.0 / 1.6, vec3f(.17, .115, .065), 1.3, vec2f(.6, .4), 0, 1.0); }
    case ROAD_PAINT: { return Mat(9, 1.0 / 4.0, vec3f(.72, .72, .69), .7, vec2f(.4, .5), 0, .8); }
    case WALL: { return Mat(1, 1.0, vec3f(.83, .82, .80), 0, vec2f(.80, .10), 0, .05); }
    case GRAIN_X, GRAIN_Y, GRAIN_Z: { return Mat(1, 1.0, vec3f(.46, .315, .19), 0, vec2f(.34, .20), 0, 0); }
    case CHROME: { return Mat(1, 1.0, vec3f(.80, .80, .79), 0, vec2f(.12, .16), 1, 0); }
    case GLAZE: { return Mat(1, 1.0, vec3f(.84, .84, .835), 0, vec2f(.10, .10), 0, 0); }
    case TILE: { return Mat(1, 1.0, vec3f(.78, .775, .76), 0, vec2f(.20, .16), 0, 0); }
    default: { return Mat(4, 1.0 / 1.2, vec3f(.48, .455, .41), 1.0, vec2f(.6, .4), 0, .7); }
  }
}
// mean linear colour of each scan, so that the material's own colour decides
fn mean(layer: u32) -> vec3f { switch (layer) { /*MEAN*/ default: { return vec3f(.2); } } }

struct Scan { col: vec3f, bump: vec3f, rough: f32 }
fn plane(layer: u32, p: vec3f, dx: vec3f, dy: vec3f, U: vec3f, W: vec3f) -> Scan {
  let uv = vec2f(dot(p, U), -dot(p, W)); let gx = vec2f(dot(dx, U), -dot(dx, W)); let gy = vec2f(dot(dy, U), -dot(dy, W));
  let c = textureSampleGrad(colors, wrap, uv, layer, gx, gy).rgb;
  let n = textureSampleGrad(normals, wrap, uv, layer, gx, gy).rgb;
  let t = n.xy * 2.0 - 1.0;
  return Scan(c, (t.x * U + t.y * W) / sqrt(max(1.0 - dot(t, t), 0.15)), n.z);
}
fn along(layer: u32, p: vec3f, dx: vec3f, dy: vec3f, axis: u32, n: vec3f) -> Scan {
  let s = select(-1.0, 1.0, n[axis] >= 0.0);
  let U = select(select(vec3f(s, 0, 0), vec3f(1, 0, 0), axis == 1u), vec3f(0, 0, -s), axis == 0u);
  return plane(layer, p, dx, dy, U, select(vec3f(0, 1, 0), vec3f(0, 0, -s), axis == 1u));
}
/** Scan mapped along the axes of rest space, or along the slope for things laid in rows. */
fn scan(layer: u32, p: vec3f, n: vec3f, dx: vec3f, dy: vec3f, rows: bool) -> Scan {
  if (rows && abs(n.y) < 0.95) {
    let U = normalize(vec3f(n.z, 0, -n.x));
    return plane(layer, p, dx, dy, U, cross(n, U));
  }
  var w = n * n; w *= w; w *= w;
  let one = select(select(2u, 1u, w.y >= w.z), 0u, w.x >= max(w.y, w.z));
  let i = (one + 1u) % 3u; let j = (one + 2u) % 3u;
  let two = select(j, i, w[i] >= w[j]);
  let a = along(layer, p, dx, dy, one, n);
  let k = max(w[two] / (w.x + w.y + w.z) - 0.06, 0.0) / 0.88;
  if (k == 0.0) { return a; }
  let b = along(layer, p, dx, dy, two, n);
  return Scan(mix(a.col, b.col, k), mix(a.bump, b.bump, k), mix(a.rough, b.rough, k));
}

fn lit(map: texture_depth_2d, i: u32, world: vec3f, n: vec3f) -> f32 {
  let size = F.shadowSize[i];
  let slope = 1.0 - max(dot(n, F.sunDir), 0.0);
  let p = (F.shadow[i] * vec4f(world + n * size.x * (0.8 + 1.8 * slope), 1)).xyz;
  let uv = p.xy * vec2f(0.5, -0.5) + 0.5;
  // how far away the things are that take the light
  let e = 1.0 / size.w;
  var sum = 0.0; var count = 0.0;
  /*SEARCH*/
  if (count == 0.0) { return 1.0; }
  if (count == 36.0) { return 0.0; }
  let r = clamp((p.z - sum / count) * size.y * 0.0047 / size.x, 1.6, 8.0) * e;
  var s = 0.0;
  /*DISC*/
  return s / 16.0;
}
fn inside(i: u32, world: vec3f) -> bool {
  let p = (F.shadow[i] * vec4f(world, 1)).xyz;
  return F.shadowSize[i].z > 0.0 && max(abs(p.x), abs(p.y)) < 0.985 && p.z > 0.0 && p.z < 1.0;
}
fn sunlight(world: vec3f, n: vec3f) -> f32 {
  if (inside(0u, world)) { return lit(map0, 0u, world, n); }
  if (inside(1u, world)) { return lit(map1, 1u, world, n); }
  if (inside(2u, world)) { return lit(map2, 2u, world, n); }
  return 1.0;
}
/** Dust between this point and the sun (x) and the sky (y). */
fn throughDust(world: vec3f) -> vec2f {
  if (F.dust == 0.0) { return vec2f(1); }
  let size = D.dims * D.cell;
  let q = (world - D.lo) / size;
  let e = 0.5 / D.dims;
  if (all(q >= vec3f(0)) && all(q <= vec3f(1))) {
    let l = textureSampleLevel(dustLight, clampU, clamp(q, e, 1.0 - e), 0.0).rg;
    return vec2f(l.r, .7 * l.g + .3 * pow(max(l.g, 1e-6), .3)); // some skylight finds its way through any cloud
  }
  // outside the box the cloud can still stand in the way of the sun
  let d = F.sunDir / size;
  let a = (vec3f(0) - q) / d; let b = (vec3f(1) - q) / d;
  let t0 = min(a, b); let t1 = max(a, b);
  let t = max(max(t0.x, t0.y), t0.z);
  if (t < 0.0 || t > min(min(t1.x, t1.y), t1.z)) { return vec2f(1); }
  return vec2f(textureSampleLevel(dustLight, clampU, clamp(q + d * t, e, 1.0 - e), 0.0).r, 1.0);
}

/** Mean openness to the sky (w) and where it lies (xyz). */
fn openAt(world: vec3f, n: vec3f) -> vec4f {
  let p = (world + n * F.openCell * 1.1 - F.openLo) / F.openCell;
  let q = p / vec3f(textureDimensions(openness));
  if (any(p.xz < vec2f(0.5)) || any(p.xz > F.openDims.xz - 0.5) || p.y > F.openDims.y - 0.5) { return vec4f(0, 0.5, 0, 1); }
  let e = min(min(p.x, p.z), min(F.openDims.x - p.x, F.openDims.z - p.z));
  let t = textureSampleLevel(openness, clampU, vec3f(q.x, max(q.y, 0.5 / vec3f(textureDimensions(openness)).y), q.z), 0.0);
  return mix(vec4f(0, 0.5, 0, 1), vec4f(t.xyz * 2.0 - 1.0, t.w), saturate((e - 0.5) / 6.0));
}
fn openTo(o: vec4f, n: vec3f) -> f32 { return mix(0.13, 1.0, smoothstep(0.0, 1.0, saturate(o.w + 1.9 * dot(o.xz, n.xz)))); }

fn irradiance(n0: vec3f) -> vec3f {
  let n = turned(n0);
  let s = &F.sh;
  return max(vec3f(0), (*s)[0].rgb + (*s)[1].rgb * n.y + (*s)[2].rgb * n.z + (*s)[3].rgb * n.x + (*s)[4].rgb * n.x * n.y
    + (*s)[5].rgb * n.y * n.z + (*s)[6].rgb * (3.0 * n.z * n.z - 1.0) + (*s)[7].rgb * n.x * n.z + (*s)[8].rgb * (n.x * n.x - n.y * n.y)) * F.exposure;
}
fn envBrdf(f0: vec3f, rough: f32, nv: f32) -> vec3f {
  let r = rough * vec4f(-1, -.0275, -.572, .022) + vec4f(1, .0425, 1.04, -.04);
  let a = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y;
  let ab = vec2f(-1.04, 1.04) * a + r.zw;
  return f0 * ab.x + ab.y;
}
fn ggx(n: vec3f, v: vec3f, l: vec3f, a2: f32, f0: vec3f) -> vec3f {
  let h = normalize(v + l);
  let nh = saturate(dot(n, h)); let nl = saturate(dot(n, l)); let nv = max(dot(n, v), 1e-3);
  let d = nh * nh * (a2 - 1.0) + 1.0;
  let vis = 0.5 / (nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2) + 1e-5);
  return (f0 + (1.0 - f0) * pow(1.0 - saturate(dot(v, h)), 5.0)) * min(a2 / (PI * d * d) * vis, 60.0);
}

/** How far inside the rooms of the standing house a place is; y: which of the two grids holds it. As in house/shaders.js. */
fn roomAt(p: vec3f) -> vec2f {
  let a = p - vec3f(${(0.27 - HOUSE.side).toFixed(3)}, 3.72, -11.2); let b = vec3f(${(HOUSE.side - 0.27).toFixed(3)}, 12.9, ${(HOUSE.front - 0.2).toFixed(3)}) - p;
  if (a.x > 0.0 && a.y > 0.0 && a.z > 0.0 && b.x > 0.0 && b.z > 0.0) {
    var d = min(min(a.x, a.z), min(b.x, b.z));
    d = min(d, 9.95 + min(3.38 - .7333 * (p.z + 4.5), 3.505 + .32 * (p.z + 4.5)) - p.y);
    if (p.z < ${(HOUSE.rear + 0.2).toFixed(3)}) { d = min(min(d, p.y - 6.72), max(p.z + ${(-HOUSE.rear - 0.14).toFixed(3)}, p.x - ${(ANNEX + 0.15).toFixed(3)})); }
    if (p.y > 9.62) { d = min(d, min(4.8 - abs(p.x), max(p.z + 8.5, p.x - ${(ANNEX + 0.15).toFixed(3)}))); }
    return vec2f(saturate(d * 14.0), 0);
  }
  let e = p - vec3f(-10.29, -.06, -3.17); let g = vec3f(-7.09, 0, 7.97) - p;
  return vec2f(saturate(min(min(min(e.x, e.y), min(g.x, g.z)), min(e.z, ${garageRoof(-10.32).toFixed(3)} + (p.x + 10.32) * .2569 - p.y)) * 14.0), 1);
}
struct Bounce { c: vec3f, way: vec3f }
/** Light around a place on a surface. Points of the grid behind the surface belong to the next room. */
fn gather(p: vec3f, n: vec3f, second: bool) -> Bounce {
  let lo = select(vec3f(${ROOMS[0].lo.join(', ')}), vec3f(${ROOMS[1].lo.join(', ')}), second); let dims = select(vec3f(${ROOMS[0].n.join(', ')}), vec3f(${ROOMS[1].n.join(', ')}), second);
  let g = clamp((p - lo) / ${CELL}, vec3f(0.001), dims - 1.001); let c = floor(g); let t = g - c;
  let base = vec3i(c) + vec3i(0, 0, select(0, ${ROOMS[1].from}, second));
  var col = vec3f(0); var way = vec3f(0); var w = 0.0; var bright = 0.0;
  for (var k = 0; k < 8; k++) {
    let i = vec3i(k & 1, (k >> 1u) & 1, k >> 2u); let o = vec3f(i); let q = mix(1.0 - t, t, o);
    let a = textureLoad(rooms, base + i, 0); let b = textureLoad(rooms, base + i + vec3i(0, 0, ${SIZE[2]}), 0);
    let m0 = (q.x * q.y * q.z + 0.001) * (0.002 + smoothstep(-0.05, 0.06, dot(o - t, n) * ${CELL})) * a.a;
    let m = m0 * exp2((a.b * 65280.0 + b.a * 255.0) / 65535.0 * 16.0 - 13.0); let tone = vec3f(a.rg, max(1.0 - a.r - a.g, 0.0));
    col += tone / max(luma(tone), 1e-3) * m; way += (b.rgb * 2.0 - 1.0) * m; bright += m; w += m0;
  }
  return Bounce(col / max(w, 1e-9), way / max(bright, 1e-9));
}
/** What of it a surface facing n gets. */
fn share(way: vec3f, n: vec3f) -> f32 {
  let l = clamp(length(way), 1e-3, 0.97); let p = 1.0 + 2.0 * l; let a = (1.0 - l) / (1.0 + l);
  return a + (1.0 - a) * (p + 1.0) * pow(saturate(0.5 + 0.5 * dot(way, n) / l), p);
}

/** A place on a surface. */
struct Hit {
  world: vec3f, rn: vec3f, tint: vec3f, vao: f32,
  body: u32, m: u32, broken: bool, thin: bool, chip: bool, clear: bool, cut: bool, rand: f32,
  wx: vec3f, wy: vec3f, // how the place moves from pixel to pixel
}
/** The noise repeats along its axes. Cut at an odd angle, no floor and no wall shows the same place twice. */
const ODD = mat3x3f(vec3f(0.47860, 0.79810, -0.36603), vec3f(-0.60726, 0.60197, 0.51853), vec3f(0.63418, -0.02589, 0.77275));
/** What solids look like where they are sawn through: walls and floors of the building all the same, as in a drawing. */
fn sawn(m: u32, tint: vec3f) -> vec3f {
  switch (m) {
    case BRICK: { return vec3f(.30, .105, .058); }
    case FOLIAGE: { return vec3f(.055, .065, .03); }
    case GRASS, LITTER, DIRT, PEBBLE, ASPHALT: { return vec3f(.20, .15, .105); }
    default: { return material(m, false).base * tint * tint * .8; }
  }
}
fn structural(m: u32) -> bool {
  switch (m) { case CONCRETE, PLASTER, BRICK, BRICKWORK, CLINKER, MORTAR, RENDER, WALL: { return true; } default: { return false; } }
}
struct Soil { col: vec3f, bump: vec3f }
/** Layers that follow the slope, bent and of uneven thickness, stones in some of them, humus on top. As in house/shaders.js. */
fn soil(p: vec3f, rn: vec3f, dx: vec3f, dy: vec3f, foot: f32, top: f32) -> Soil {
  let o = ODD * p;
  let big = textureSampleLevel(noise, cloudy, p * vec3f(.02, .023, .017), foot - 5.5);
  let mid = (0.5 * (textureSampleLevel(noise, cloudy, o * .071, foot - 3.8) + textureSampleLevel(noise, cloudy, o.zxy * .23, foot - 2.1)) - 0.5) * 1.35 + 0.5;
  let l = (p.y + 0.36 * p.z + (big.r - 0.5) * 7.0 + (mid.g - 0.5) * 0.5) * 0.62; let k = floor(l);
  let h = hash1(u32(i32(k) + 900)); let h2 = hash1(u32(i32(k) + 901)); let tone = mix(h, h2, smoothstep(0.78, 1.0, l - k));
  let e = scan(12u, p * .5, rn, dx * .5, dy * .5, false); let st = scan(3u, p * .55, rn, dx * .55, dy * .55, false);
  // far away the scans would show that they repeat
  let plain = smoothstep(-1.2, 1.4, foot); let ground = mix(e.col / mean(12u), vec3f(1), plain * 0.9); let rock = mix(st.col / mean(3u), vec3f(1), plain * 0.75);
  var col = mix(vec3f(.120, .078, .050), vec3f(.225, .155, .098), tone) * mix(vec3f(1), ground, 0.75);
  let lying = abs(rn.y) > 0.5; let side = abs(rn.x) > 0.5;
  let at = select(select(p.xy, p.zy, side), p.xz, lying); let U = select(vec3f(1, 0, 0), vec3f(0, 0, 1), side); let W = select(vec3f(0, 1, 0), vec3f(0, 0, 1), lying);
  let px = exp2(foot) / 64.0; var stones = 0.0; var lean = vec3f(0);
  for (var j = 0u; j < 2u; j++) {
    let cell = select(0.31, 0.74, j == 0u); var g = at / cell + f32(j) * 7.3; g.x += 0.37 * floor(g.y); let id = floor(g); let f = g - id - 0.5;
    let key = u32(i32(id.x) + 4096) * 1973u + u32(i32(id.y) + 4096) * 9277u + j * 77u; let b = hash1(key + 11u); let c = hash1(key + 23u);
    if (lying || hash1(key) > select(0.04, 0.32, h2 > 0.45)) { continue; }
    let t = (c - 0.5) * 1.2; let d = f - (vec2f(b, c) - 0.5) * 0.36;
    let w = vec2f(cos(t) * d.x - sin(t) * d.y, sin(t) * d.x + cos(t) * d.y) / vec2f(0.13 + 0.2 * b, 0.10 + 0.12 * c);
    let r = length(w) + (textureSampleLevel(noise, cloudy, vec3f(at * 1.1, c * 9.0), foot + 0.1).r - 0.5) * 0.5; let edge = 0.05 + px / (cell * 0.18);
    let on = (1.0 - smoothstep(1.0 - edge, 1.0 + edge, r)) * (1.0 - smoothstep(0.35, 1.2, px / (cell * 0.2)));
    if (on > stones) { stones = on; lean = (U * w.x + W * w.y) * 0.55; col = mix(col, mix(vec3f(.17, .15, .13), vec3f(.36, .32, .27), b) * rock, on); }
  }
  col = mix(col, vec3f(.105, .072, .046) * ground, smoothstep(0.35, 0.8, top + (mid.a - 0.5) * 0.7) * step(0.02, top));
  return Soil(col * (0.62 + 0.5 * textureSampleLevel(noise, cloudy, o * .31, foot - 1.7).g) * select(0.85, 0.5, lying), mix(e.bump * 0.9, st.bump * 0.5 + lean, stones));
}
/** Light leaving it towards the camera, and how much of what lies behind comes through. */
fn light(i: Hit) -> vec4f {
  let m = select(i.m, WALL, i.cut); let broken = i.broken; let thin = i.thin; let rand = i.rand; let rn = i.rn; var vao = i.vao;
  var pos = vec3f(0); var q = vec4f(0, 0, 0, 1); var size = 1.0; var coat = 0.0; var offset = vec3f(0);
  if (i.chip) {
    let P = chipPoses[i.body];
    pos = P.pos; q = P.q; coat = 0.5;
    offset = vec3f(rand * 17.0, rand * 5.0, rand * 29.0);
  } else {
    let P = poses[i.body];
    coat = max(P.coat, 0.0); size = max(sizeOf(P.coat), 0.05);
    if (i.body != 0u) { pos = P.pos; q = P.q; offset = rests[i.body].xyz; }
  }
  let p = qinv(q, i.world - pos) / size + offset;
  let dx = qinv(q, i.wx) / size; let dy = qinv(q, i.wy) / size;
  let toEye = F.eye - i.world;
  let dist = length(toEye);
  let v = toEye / dist;
  let ng = qrot(q, rn);
  let foot = log2(max(max(length(dx), length(dy)), 1e-4) * 64.0);

  // the surface itself
  var mat = material(m, broken);
  let odd = ODD * p;
  let blotch = 0.5 * (textureSampleLevel(noise, cloudy, odd * .043, foot - 4.5).rg + textureSampleLevel(noise, cloudy, odd.zxy * .0117, foot - 6.4).ba);
  let fine = textureSampleLevel(noise, cloudy, odd * .31 + blotch.x * 0.1, foot - 1.7).rgb;
  var albedo: vec3f; var rough: f32; var bump: vec3f; var metal = mat.metal;
  var hole = 1.0;
  if (i.cut) {
    if (i.m == DIRT && i.tint.b == 0.0) { let s = soil(p, rn, dx, dy, foot, i.tint.r); albedo = s.col; bump = s.bump; }
    else { albedo = sawn(i.m, i.tint) * (.86 + .28 * fine.g); bump = (fine - 0.5) * 0.25; }
    rough = 0.95;
  } else if (m == GLASS) {
    albedo = mat.base; rough = mat.rough.x; metal = 0;
    // panes are never quite flat nor quite parallel
    bump = (vec3f(rand, fract(rand * 7.3), fract(rand * 13.7)) - 0.5) * 0.014 + (fine - 0.5) * 0.01;
    if (broken) { rough = 0.35; albedo = vec3f(.25, .42, .37); }
  } else if (broken && (m == CONCRETE || m == PLASTER || m == MORTAR)) {
    let a = scan(2u, p / 1.2, rn, dx / 1.2, dy / 1.2, false);
    let r = abs(rn);
    let b = along(3u, p / 1.3 + 0.37, dx / 1.3, dy / 1.3, select(select(2u, 1u, r.y >= r.z), 0u, r.x >= max(r.y, r.z)), rn);
    let stones = b.col / mean(3u);
    let near = 1.0 - select(0.0, 0.85 * smoothstep(-1.0, 1.6, foot), i.body == 0u); // gravel seen from far away would show a grid
    albedo = vec3f(.42, .40, .365) * mix(vec3f(1), a.col / mean(2u), 0.7 * near) * mix(vec3f(1), stones, 0.65 * near);
    if (m != CONCRETE) { albedo *= 1.15; }
    bump = (a.bump * 1.3 + b.bump * 0.8 + (fine - 0.5) * 0.7) * near;
    rough = 0.93;
  } else if (m == CLINKER && !broken) {
    // facing bricks in a running bond, no two of the same shade, with pale joints
    let r = abs(rn); let flat1 = r.y > 0.7;
    let at = vec2f(select(select(p.x, p.z, r.x > r.z), p.x, flat1), select(p.y, p.z, flat1)) / vec2f(.25, .0762);
    let row = floor(at.y); let x = at.x + 0.5 * (row - 2.0 * floor(row * 0.5)); let col = floor(x);
    let off = vec2f(x - col, at.y - row);
    let edge = (0.5 - abs(off - 0.5)) * vec2f(.25, .0762); // metres to the end and to the bed of the brick
    let px = exp2(foot) / 64.0;
    let wide = 0.0042 + 0.002 * (fine.b - 0.5);
    let open2 = 1.0 - smoothstep(vec2f(wide - 0.6 * px), vec2f(wide + 0.6 * px + 0.0012), edge);
    let away = smoothstep(0.012, 0.045, px);
    let joint = mix(max(open2.x, open2.y), 0.14, away);
    let k = u32(i32(row) + 4096) * 1973u + u32(i32(col) + 4096) * 9277u + select(0u, 5u, r.x > r.z);
    let h = hash1(k); let h2 = hash1(k * 3u + 7u);
    let s = scan(0u, p / 0.9 + vec3f(h, h2, h) * 3.0 * f32(px < 0.01), rn, dx / 0.9, dy / 0.9, false);
    var c = mix(vec3f(.36, .150, .105), vec3f(.50, .245, .175), h);
    c = mix(c, vec3f(.29, .118, .092), step(0.84, h2)); c = mix(c, vec3f(.52, .30, .215), step(h2, 0.12));
    c = mix(c, vec3f(.42, .195, .138), away);
    albedo = mix(c, vec3f(.40, .355, .30), joint) * mix(vec3f(1), vec3f(luma(s.col / mean(0u))), 0.55);
    rough = 0.55 + 0.4 * s.rough;
    let lean = select(vec2f(0), sign(off - 0.5) * (1.0 - smoothstep(vec2f(wide), vec2f(wide + 0.004), edge)), px < 0.012) * (1.0 - away);
    let U = select(select(vec3f(1, 0, 0), vec3f(0, 0, 1), r.x > r.z), vec3f(1, 0, 0), flat1); let W = select(vec3f(0, 1, 0), vec3f(0, 0, 1), flat1);
    bump = s.bump * 0.7 + (U * lean.x + W * lean.y) * 0.45;
  } else if (m >= WALL) {
    // things in rooms: their patterns are drawn, not photographed. The house page draws the same (house/shaders.js)
    let px = exp2(foot) / 64.0;
    albedo = mat.base; rough = mat.rough.x + mat.rough.y * fine.r;
    if (m == GRAIN_X || m == GRAIN_Y || m == GRAIN_Z) {
      // sawn from one trunk: the rings are layers that wander along the grain, fibres and pores run with it
      let k = m - GRAIN_X; let l = p[k];
      let q2 = select(select(p.xy, p.xz, k == 1u), p.yz, k == 0u) + vec2f(3.7, 1.9) * rand;
      let far = textureSampleLevel(noise, cloudy, vec3f(q2 * .62, l * .13 + rand), max(foot - .7, 0.0)).r;
      let ring = (q2.x * .8 + q2.y * 1.05 + (far - .5) * .34 + (blotch.x - .5) * .05) / .013;
      let t = fract(ring); let each = hash1(u32(i32(floor(ring)) + 40000));
      let late = smoothstep(.15, .9, t) * (1.0 - smoothstep(.93, 1.0, t)); let near = 1.0 - smoothstep(.0022, .007, px);
      let fibre = vec2f(textureSampleLevel(noise, cloudy, vec3f(q2 * 13.0, l * .7), max(foot + 2.2, 0.0)).g, textureSampleLevel(noise, cloudy, vec3f(q2.yx * 37.0, l * 1.9), max(foot + 3.6, 0.0)).b);
      let tone = 1.0 + (.42 - late) * .26 * (.3 + each) * near + (fibre.x - .5) * .5 + (fibre.y - .5) * .26 + (far - .5) * .25;
      albedo *= pow(vec3f(max(tone, .25)), vec3f(1.0, 1.18, 1.42)); rough = mat.rough.x + mat.rough.y * fibre.x + .05 * late;
      bump = (vec3f(fibre.y, fibre.x, fibre.y) - .5) * .05 * near; bump[k] = 0.0;
    } else if (m == WALL) {
      // rolled on: a skin like an orange's
      let skin = textureSampleLevel(noise, cloudy, odd * 6.1, max(foot + 2.6, 0.0)).rgb;
      bump = (skin - .5) * .11 * (1.0 - smoothstep(.0015, .006, px)); rough = mat.rough.x;
    } else if (m == TILE) {
      let cloud = textureSampleLevel(noise, cloudy, odd * .8, max(foot - .3, 0.0)).r; let speck = textureSampleLevel(noise, cloudy, odd * 5.3, max(foot + 2.4, 0.0)).g;
      albedo *= 1.0 + (cloud - .5) * .17 + (speck - .5) * .12 + (rand - .5) * .04; rough = mat.rough.x + mat.rough.y * cloud; bump = (fine - .5) * .01;
    } else { bump = (fine - .5) * select(.008, .03, m == CHROME); }
    if (broken) { bump += (fine - 0.5) * 0.9; rough = 0.95; metal = 0; if (m == WALL) { albedo = vec3f(.45, .42, .38); } }
  } else {
    var at = p;
    // buildings that fall have real tiles; chimney pots and ridges are single pieces of clay, too
    let clay = m == ROOF_TILE && (i.body != 0u || abs(rn.y) < 0.35 || abs(rn.y) > 0.94);
    if (clay) { mat.layer = 4u; mat.scale = 1.0; at += rand * vec3f(7.1, 3.3, 9.7); }
    if (m == BRICK || m == FABRIC) { at += rand * vec3f(7.1, 3.3, 9.7); }
    let s = scan(mat.layer, at * mat.scale, rn, dx * mat.scale, dy * mat.scale, mat.layer == 5u || mat.layer == 8u);
    var c = s.col / mean(mat.layer);
    if (m == GRASS || m == DIRT || m == LITTER || m == ASPHALT || m == ROAD_PAINT) {
      // a second, larger copy hides the repetition
      let k = mat.scale * 0.37;
      let c2 = textureSampleGrad(colors, wrap, vec2f(at.z * .8 + at.x * .6, at.z * .6 - at.x * .8) * k + 0.4, mat.layer, vec2f(dx.z * .8 + dx.x * .6, dx.z * .6 - dx.x * .8) * k, vec2f(dy.z * .8 + dy.x * .6, dy.z * .6 - dy.x * .8) * k).rgb;
      c = mix(c, c2 / mean(mat.layer), 0.45);
      c = mix(c, vec3f(1), 0.7 * smoothstep(-0.5, 2.2, foot)); // from far away its larger patches would form a grid
    }
    if (m == METAL || m == PLASTER || m == GLOW) { c = mix(vec3f(luma(c)), c, 0.3); }
    if (m == WOOD) { c = mix(vec3f(1), c, 0.6); }
    if (m == BRICKWORK) { c = mix(vec3f(luma(c)), c, 0.75); c = mix(vec3f(1), c, 0.8); }
    if (m == METAL || m == GLOW || m == FOLIAGE || m == RUBBER || m == FABRIC || m == RENDER) { c = mix(vec3f(1), c, 0.35); }
    albedo = mat.base * c;
    rough = mat.rough.x + mat.rough.y * s.rough;
    bump = s.bump * mat.bump;
    if (m == FABRIC) {
      // threads over and under each other, and the unevenness of cloth that is used
      let r = abs(rn); let sideways = r.x > max(r.y, r.z); let lying = !sideways && r.y > r.z;
      let u = select(select(p.xy, p.xz, lying), p.zy, sideways) / .0055; let g = fract(u) - .5; let px = exp2(foot) / 64.0;
      let near = 1.0 - smoothstep(.0009, .0032, px); let sum = floor(u.x) + floor(u.y); let over = sum - 2.0 * floor(sum * .5) > .5;
      let yarn = select(cos(g.x * 3.0), cos(g.y * 3.0), over); let lean = select(vec2f(g.x, g.y * .3), vec2f(g.x * .3, g.y), over);
      bump += select(select(vec3f(lean, 0), vec3f(lean.x, 0, lean.y), lying), vec3f(0, lean.y, lean.x), sideways) * .75 * near;
      let worn = textureSampleLevel(noise, cloudy, odd * 2.3, max(foot + 1.2, 0.0)).rgb; bump += (worn - .5) * .16;
      albedo *= mix(1.0, .74 + .4 * yarn, near) * (.93 + .14 * worn.g);
    }
    if (broken) { bump = bump * 1.5 + (fine - 0.5) * 0.9; rough = 0.95; albedo *= 1.15; }
    if (clay) { albedo *= mix(vec3f(.62, .66, .72), vec3f(1.25, 1.2, 1.15), rand); }
    if (m == BRICK) { albedo *= mix(vec3f(.62, .58, .6), vec3f(1.25, 1.3, 1.3), rand) ; }
    if (m == FOLIAGE) {
      albedo *= mix(vec3f(.7, .8, .7), vec3f(1.45, 1.2, 1.1), rand);
      if (!thin) {
        // closed canopies
        let far = textureSampleLevel(noise, cloudy, p * .055, foot - 4.1).rgb;
        let crowns = textureSampleLevel(noise, cloudy, p * .19, foot - 2.4).rgb;
        let leaves = textureSampleLevel(noise, cloudy, p * 1.7, foot + 0.8).rgb;
        bump = (crowns - 0.5) * 1.8 + (far - 0.5) * 1.2 + (leaves - 0.5) * 2.5;
        albedo *= saturate(0.25 + 1.1 * crowns.g) * (0.35 + 1.3 * leaves.r) * mix(vec3f(1), vec3f(1.25, 1.05, .8), far.b);
      }
    }
  }
  if (!i.cut) { albedo *= i.tint * i.tint * (i.tint * 0.305306011 + 0.682171111) + i.tint * 0.012522878; }
  // weather: wide blotches, and streaks down the walls
  if (mat.vary > 0.0 && !i.cut) {
    var k = (blotch.x - 0.5) * 0.55 + (fine.g - 0.5) * 0.22;
    if (!broken && abs(rn.y) < 0.9) { k += (textureSampleLevel(noise, cloudy, p * vec3f(.42, .035, .42), foot - 1.2).b - 0.55) * 0.5 * (1.0 - abs(rn.y)); }
    albedo *= max(1.0 + k * mat.vary, 0.3);
    if (m == GRASS) { albedo = mix(albedo, albedo * vec3f(1.7, 1.25, 1.2), saturate((blotch.y - 0.5) * 3.0)); }
  }
  // what the demolition leaves on it
  let soiled = coat;
  var drift = vec2f(0.5); var grit = 1.0;
  if (i.body == 0u && !i.chip && !i.cut && F.fallout.x > 0.0) {
    // the cloud reaches a place later the further away it is, and takes a while to settle there
    let line = F.fallLine.zw - F.fallLine.xy; let off = i.world.xz - F.fallLine.xy;
    let far = length(off - line * saturate(dot(off, line) / max(dot(line, line), 0.01)));
    let since = (F.time - F.fallout.y - far / 12.0) / F.fallout.w;
    var much = F.fallout.x * exp(-far * far / (F.fallout.z * F.fallout.z)) * smoothstep(0.0, 1.0, since);
    if (much > 0.004) { much *= smoothstep(0.02, 0.12, openAt(i.world, ng).w); } // none of it in a room
    if (much > 0.004) {
      coat = max(coat, much * mix(0.3, 1.0, saturate(ng.y * 1.3)) * (0.65 + 0.7 * blotch.y));
      let w = ODD * i.world;
      drift = 0.45 * textureSampleLevel(noise, cloudy, w * .031, foot - 5.0).rg
        + 0.33 * textureSampleLevel(noise, cloudy, w.yzx * .083 + .3, foot - 3.6).gb
        + 0.22 * textureSampleLevel(noise, cloudy, w.zxy * .27 + .6, foot - 1.9).br;
      drift = saturate((drift - 0.5) * 1.7 + 0.5);
      grit = 0.86 + 0.28 * textureSampleLevel(noise, cloudy, w * 2.3, foot + 1.2).r * (0.6 + 0.8 * textureSampleLevel(noise, cloudy, w.zxy * .71, foot - 0.5).g);
    }
  }
  if (coat > 0.0) {
    let up = saturate(ng.y * 0.6 + 0.45);
    let settled = soiled < coat;
    var k = coat * (0.45 + 0.75 * up) + (select(fine.r, drift.x, settled) + blotch.x - 1.0) * 0.5 * coat;
    if (m == GLASS) { k *= 0.45; }
    k = saturate(k);
    // smears and dirt under the dust
    let smear = textureSampleLevel(noise, cloudy, odd * vec3f(.9, .7, .8) + 0.3, foot - 0.1).rg;
    albedo *= 1.0 - soiled * 0.55 * smoothstep(0.45, 0.75, smear.r);
    k *= 0.55 + 0.9 * select(smear.g, drift.y, settled);
    albedo = mix(albedo, vec3f(.325, .30, .26) * (0.75 + 0.5 * select(fine.b, drift.x, settled)) * grit, min(k, 1.0) * 0.9);
    rough = mix(rough, 0.96, k);
    bump *= 1.0 - 0.45 * k;
    metal *= 1.0 - k;
  }

  var n = qrot(q, normalize(rn + bump));
  // relief seen at a flat angle must not turn away from the eye, or it mirrors the sky from pixel to pixel
  if (dot(ng, v) > 0.0) { n = normalize(n + v * max(0.12 - dot(n, v), 0.0)); }
  let a2 = saturate(pow(max(rough, 0.03), 4.0) + min(dist * 0.0002, 0.05) * f32(!i.clear));
  let r2 = pow(a2, 0.25);
  let f0 = mix(vec3f(select(0.04, 0.015, m == FOLIAGE)), albedo, metal);
  let diffuse = albedo * (1.0 - metal);

  let haze = throughDust(i.world);
  let nl = dot(n, F.sunDir);
  var sun = 0.0;
  if (F.shadows > 0.0 && (dot(ng, F.sunDir) > 0.0 || thin)) {
    var sn = ng;
    if (thin && dot(ng, F.sunDir) < 0.0) { sn = -ng; }
    sun = sunlight(i.world, sn) * haze.x;
  }
  var direct = F.sunColor * sun * max(nl, 0.0) * (diffuse / PI + ggx(n, v, F.sunDir, a2, f0));
  if (thin) { direct += F.sunColor * sun * max(-nl, 0.0) * diffuse * vec3f(1.3, 1.3, .6) * 0.6 / PI; }
  var lit = vec3f(0);
  for (var k = 0u; k < u32(F.flashes); k++) {
    let l = F.flash[k].xyz - i.world;
    let d2 = dot(l, l);
    lit += vec3f(1, .78, .5) * F.flash[k].w * 260.0 / (d2 + 1.0) * exp(-d2 / ${(REACH * REACH).toFixed(1)}) * (diffuse / PI) * saturate(dot(n, l) / sqrt(d2) * 0.8 + 0.2);
  }
  // next to a charge everything would be white: its colour and grain stay to be seen
  direct += lit / (1.0 + max(lit.r, max(lit.g, lit.b)) / 2.2);
  let open = openAt(i.world, ng);
  var vis = openTo(open, ng);
  // the walls of a hollow light each other: what the air in its middle gets of the sky comes back from all sides
  vis += (1.0 - vis) * 0.5 * openAt(i.world + ng * F.openCell * 9.0, ng).w * (1.0 - smoothstep(0.1, 0.5, open.w));
  // leaves pass the light on to each other
  if (m == FOLIAGE) { vis = mix(vis, 1.0, 0.4); vao = sqrt(vao); direct += F.sunColor * diffuse * vec3f(.015, .017, .008) * haze.x; }
  // a ceiling faces the floor of its room, not the ground outside: it gets back what comes in through the windows
  let bounce = saturate(-ng.y) * (1.0 - smoothstep(0.1, 0.4, open.w));
  // rooms that have been cut open are there to be looked into
  var near = 0.0;
  if (F.cutLo.w > 0.0 && i.world.x < F.cutLo.x && all(i.world.yz > F.cutLo.yz) && all(i.world.yz < F.cutHi.yz)) { near = exp((i.world.x - F.cutLo.x) / 6.0); }
  vis = max(vis, 0.5 * near);
  var ambient = mix(irradiance(n), irradiance(vec3f(n.x, 0.25, n.z)) * vec3f(1.9, 1.76, 1.58), bounce) * diffuse / PI * vis;
  if (thin) { ambient = mix(ambient, irradiance(-n) * diffuse / PI * vis, 0.4); }
  let nv = saturate(dot(n, v));
  let r = reflect(-v, n);
  let mirror = envAt(r, r2) * envBrdf(f0, r2, nv) * saturate(1.0 + dot(r, ng) * 3.0) * openTo(open, r);
  ambient = ambient + mirror;
  if (F.rooms > 0.0 && !i.chip && !i.cut) {
    // light worked out for the house as it stood holds as long as a thing is in its place and the sky has not come in
    let at = roomAt(p);
    var kept = at.x * (1.0 - smoothstep(0.3, 0.6, open.w));
    if (i.body != 0u) { kept *= 1.0 - smoothstep(0.01, 0.25, distance(pos, offset)); }
    if (kept > 0.0) {
      let b = gather(p, rn, at.y > 0.5); let all = luma(b.c) * F.exposure;
      // the eye gets used to a dark room
      let c = mix(vec3f(luma(b.c)), b.c, 0.6) * F.exposure * 0.42 * pow(max(all, 1e-3), -0.6) * (1.0 + 0.8 * near);
      var soft = c * share(b.way, normalize(rn + bump)) * diffuse;
      if (thin) { soft = mix(soft, c * share(b.way, -rn) * diffuse, 0.4); }
      let back = qinv(q, r);
      let shine = c * clamp(1.0 + 2.2 * dot(b.way, back), 0.25, 3.5) * envBrdf(f0, r2, nv) * saturate(1.0 + dot(r, ng) * 3.0);
      ambient = mix(ambient, soft + shine, kept);
    }
  }
  ambient *= vao * haze.y;
  if (m == GLOW) { direct += i.tint * 2.5; }

  let T = exp(-dist * F.haze);
  let air = hazeAt(-v) * (1.0 - T);
  if (i.clear) {
    // light through the pane, and the sky in it from both faces
    let fres = 0.04 + 0.96 * pow(1.0 - nv, 5.0);
    let both = 2.0 * fres / (1.0 + fres);
    // inside the house a pane mirrors the room, not the sky
    var seen = envAt(r, r2) * haze.y;
    if (F.rooms > 0.0) {
      let hither = p + qinv(q, r) * 0.3; let at = roomAt(hither); let inside = at.x * (1.0 - smoothstep(0.3, 0.6, open.w));
      if (inside > 0.0) {
        let b = gather(hither, qinv(q, r), at.y > 0.5); let all = luma(b.c) * F.exposure;
        seen = mix(seen, mix(vec3f(luma(b.c)), b.c, 0.6) * F.exposure * 0.42 * pow(max(all, 1e-3), -0.6), inside);
      }
    }
    var glow = seen * both + F.sunColor * sun * max(nl, 0.0) * ggx(n, v, F.sunDir, max(a2, 0.0004), vec3f(0.04));
    var through = (1.0 - both) * 0.72;
    let dirt = saturate(coat * 0.6 + 0.03 + select(0.0, 0.35, broken));
    glow += (direct + ambient) * dirt;
    through *= 1.0 - dirt;
    return vec4f(glow * T + air, through * T);
  }
  return vec4f((direct + ambient) * T + air, 0);
}

struct Spray { @location(0) what: vec4u, @location(1) tint: vec4f, @location(2) pane: vec4f, @builtin(sample_mask) mask: u32 }
struct Note { @location(0) what: vec4u, @location(1) tint: vec4f, @location(2) pane: vec4f }
fn octa(n: vec3f) -> vec2f {
  let p = n.xy / (abs(n.x) + abs(n.y) + abs(n.z));
  return select((1.0 - abs(p.yx)) * select(vec2f(-1), vec2f(1), p >= vec2f(0)), p, n.z >= 0.0);
}
fn unocta(e: vec2f) -> vec3f {
  let z = 1.0 - abs(e.x) - abs(e.y);
  return normalize(vec3f(select((1.0 - abs(e.yx)) * select(vec2f(-1), vec2f(1), e >= vec2f(0)), e, z >= 0.0), z));
}
// what: normal 12 + 12 bits, random 8 bits, body 22 bits, material 5 bits, flags 3 bits
fn note(i: V, front: bool) -> Note {
  let flags = (i.surface >> 8u) & 3u;
  let l = length(i.n);
  var n = i.n / max(l, 1e-3);
  if (CHIP) { n = qinv(chipPoses[i.body].q, normalize(cross(dpdy(i.world), dpdx(i.world)))); }
  if ((flags & ${FLAG.THIN}u) != 0u && !front) { n = -n; }
  let e = vec2u(round((octa(n) * 0.5 + 0.5) * 4094.0));
  let r = i.surface >> 24u;
  return Note(
    vec4u(e.x | ((r >> 4u) << 12u), e.y | ((r & 15u) << 12u), i.body & 0xffffu, (i.body >> 16u) | ((i.surface & 31u) << 6u) | (flags << 11u) | (select(0u, 1u, CHIP) << 13u)),
    vec4f(i.tint, min(l, 1.0)), vec4f(0));
}
@fragment fn fsNote(i: V, @builtin(front_facing) front: bool) -> Note { return note(i, front); }
/** Large cards that stand for many leaves: leaves and gaps are cut out of them. */
@fragment fn fsSpray(i: V, @builtin(front_facing) front: bool) -> Spray { return fsSpray0(i, front); }
fn fsSpray0(i: V, front: bool) -> Spray {
  let k = textureSample(noise, cloudy, i.world * 0.62).r + 0.35 * (textureSample(noise, cloudy, i.world * 1.9).g - 0.5);
  let a = saturate((k - 0.47) / max(fwidth(k), 0.02) + 0.5);
  let m = u32(a * 4.0 + 0.5);
  if (m == 0u) { discard; }
  let n = note(i, front);
  return Spray(n.what, n.tint, n.pane, select(select(select(1u, 9u, m > 1u), 11u, m > 2u), 15u, m > 3u));
}
@fragment fn fsPane(i: V) -> Note { return pane(i); }
fn pane(i: V) -> Note {
  let l = length(i.n);
  let broken = ((i.surface >> 8u) & ${FLAG.BROKEN}u) != 0u;
  // nothing shows where a pane will break as long as its pieces are in place
  if (broken && i.body != 0u) {
    let P = poses[i.body];
    if (distance(P.pos, rests[i.body].xyz) < 0.004 && length(P.q.xyz) < 0.004) { discard; }
  }
  let r = light(Hit(i.world, i.n / max(l, 1e-3), i.tint, min(l, 1.0), i.body, GLASS, broken, false, false, true, false, f32(i.surface >> 24u) / 255.0, dpdx(i.world), dpdy(i.world)));
  return Note(vec4u(0), vec4f(0), r);
}

/** Where a ray from the eye leaves the box that is taken away: how many times its length (0: it never does), and the side. */
struct Way { t: f32, n: vec3f }
fn leaves(dir: vec3f) -> Way {
  if (F.cutLo.w == 0.0) { return Way(0, vec3f(0)); }
  let d = select(dir, vec3f(1e-6), abs(dir) < vec3f(1e-6));
  let a = (F.cutLo.xyz - F.eye) / d; let b = (F.cutHi.xyz - F.eye) / d;
  let n = min(a, b); let f = max(a, b); let t = min(f.x, min(f.y, f.z));
  if (t <= max(max(n.x, max(n.y, n.z)), 0.0)) { return Way(0, vec3f(0)); }
  return Way(t, -sign(d) * select(select(vec3f(0, 0, 1), vec3f(0, 1, 0), f.y == t), vec3f(1, 0, 0), f.x == t));
}
fn face(n: vec3f, m: u32, tint: vec3f) -> Note {
  let e = vec2u(round((octa(n) * 0.5 + 0.5) * 4094.0));
  return Note(vec4u(e, 0u, (m << 6u) | CUT), vec4f(tint, 1), vec4f(0));
}
/** With a section. Where the first thing behind it is seen from inside, the section goes through something solid: that
 *  gets a face there, in the plane of the section. Cracks that haven't opened yet count as inside. Its depth is put right as soon as it is read, see depthAt. */
@fragment fn fsNoteCut(i: V, @builtin(front_facing) front: bool) -> Note {
  let plain = note(i, front);
  if (taken(i.world, F.cutLo, F.cutHi)) { discard; }
  let flags = (i.surface >> 8u) & 3u; let m = i.surface & 31u;
  var crack = false;
  if (front && flags == BROKEN && i.body != 0u) { crack = distance(poses[i.body].pos, rests[i.body].xyz) < 0.03; }
  if ((front && !crack) || (flags & THIN) != 0u) { return plain; }
  let w = leaves(i.world - F.eye);
  var inside = w.t > 0.0 && w.t < 1.001 && w.n.y < 0.5; // where it stands on the ground nothing has been sawn
  if (i.body == 0u) { inside = inside && (1.0 - w.t) * distance(i.world, F.eye) < SOLID; }
  // what is further away than the piece is large is only seen through a gap
  else { inside = inside && distance(F.eye + (i.world - F.eye) * w.t, poses[i.body].pos) < rests[i.body].w * select(1.05, 3.0, crack) + select(0.03, 1.0, crack); }
  if (!inside) { if (front && (w.t <= 0.0 || w.n.y < 0.5)) { return plain; } discard; }
  return face(w.n, select(m, BRICK, i.body != 0u && structural(m)), max(i.tint, vec3f(0.02)));
}
@fragment fn fsSprayCut(i: V, @builtin(front_facing) front: bool) -> Spray {
  if (taken(i.world, F.cutLo, F.cutHi)) { discard; }
  return fsSpray0(i, front);
}
@fragment fn fsPaneCut(i: V) -> Note {
  if (taken(i.world, F.cutLo, F.cutHi)) { discard; }
  return pane(i);
}
/** The ground beside what is taken away. */
@fragment fn fsSoil(i: V) -> Note { return face(normalize(i.n), DIRT, vec3f(i.tint.r, 0, 0)); }

struct SkyV { @builtin(position) clip: vec4f }
@vertex fn vsSky(@builtin(vertex_index) i: u32) -> SkyV { return SkyV(vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0, 0, 1)); }
fn rayAt(px: vec2f) -> vec3f {
  let ndc = (px / F.size * 2.0 - 1.0) * vec2f(1, -1);
  return F.fwd + F.right * (ndc.x * F.tan.x) + F.up * (ndc.y * F.tan.y);
}
fn skyAt(ray: vec3f) -> vec3f {
  let d = normalize(ray);
  let uv = skyUv(d) * vec2f(1, 1.0 / F.skyRows);
  let e = 0.5 / vec2f(textureDimensions(skyBase));
  let at = vec2f(uv.x, min(uv.y, 1.0 - 4.0 * e.y));
  let detail = exp2((textureSampleLevel(skyDetail, clampU, at, 0.0).rgb - 0.5) * 4.0);
  var c = textureSampleLevel(skyBase, clampU, at, 0.0).rgb * detail * F.exposure;
  // the film curve takes colour and light out of a blue sky, a camera's picture keeps them
  c = max(mix(vec3f(luma(c)), c, 1.15), vec3f(0)) * (1.0 + 0.3 * saturate(2.5 * (c.b - c.r) / max(c.b, 1e-4)));
  let s = 1.0 - dot(d, F.sunDir);
  c += F.sunColor * (400.0 * smoothstep(1.35e-5, 0.9e-5, s));
  let low = hazeAt(d);
  c = mix(c, low, 1.0 - smoothstep(-0.01, 0.10, d.y) * (1.0 - exp(-max(d.y, 0.0) / max(F.haze * 900.0, 0.01))) );
  c = mix(c, F.ground * 0.6 + low * 0.35, smoothstep(-0.02, -0.35, d.y));
  return c;
}
/** Occlusion of the half size picture, taken from the neighbours at the same distance. */
fn occlusionAt(px: vec2f, z: f32) -> f32 {
  let h = (px - 1.0) * 0.5;
  let b = vec2i(floor(h)); let f = h - floor(h);
  let top = vec2i(textureDimensions(nearZ)) - 1;
  var s = 0.0; var w = 0.0;
  for (var k = 0; k < 4; k++) {
    let o = vec2i(k & 1, k >> 1);
    let q = clamp(b + o, vec2i(0), top);
    let bi = select(1.0 - f.x, f.x, o.x == 1) * select(1.0 - f.y, f.y, o.y == 1);
    let g = (bi + 0.02) / (abs(textureLoad(nearZ, q, 0).r - z) / z + 0.002);
    s += textureLoad(ao, q, 0).r * g; w += g;
  }
  let a = s / w;
  // light that bounces between pale surfaces fills the corners a little
  return max(a, ((a * 0.484 - 1.276) * a + 1.792) * a);
}
fn hitAt(what: vec4u, tint: vec4f, depth: f32, px: vec2f) -> Hit {
  let ray = rayAt(px);
  let z = 0.1 / depth;
  let rn = unocta(vec2f(what.xy & vec2u(4095u)) / 4094.0 * 2.0 - 1.0);
  let body = what.z | ((what.w & 63u) << 16u);
  let chip = (what.w & 8192u) != 0u;
  var n = rn;
  if (chip) { n = qrot(chipPoses[body].q, rn); } else if (body != 0u) { n = qrot(poses[body].q, rn); }
  // the next pixel's ray meets the same plane there
  let nr = dot(n, ray);
  let soft = select(nr, select(-0.02, 0.02, nr > 0.0), abs(nr) < 0.02);
  let sx = F.right * (2.0 * F.tan.x / F.size.x); let sy = F.up * (-2.0 * F.tan.y / F.size.y);
  let wx = z * (sx - ray * dot(n, sx) / soft); let wy = z * (sy - ray * dot(n, sy) / soft);
  let r = ((what.x >> 12u) << 4u) | (what.y >> 12u);
  return Hit(F.eye + ray * z, rn, tint.rgb, tint.a * occlusionAt(px, z), body, (what.w >> 6u) & 31u, (what.w & 2048u) != 0u, (what.w & 4096u) != 0u, chip, false, (what.w & CUT) != 0u, f32(r) / 255.0, wx, wy);
}
fn facing(a: vec4u) -> vec3f {
  let n = unocta(vec2f(a.xy & vec2u(4095u)) / 4094.0 * 2.0 - 1.0);
  let body = a.z | ((a.w & 63u) << 16u);
  if ((a.w & 8192u) != 0u) { return qrot(chipPoses[body].q, n); }
  return qrot(poses[body].q, n);
}
/** One shading does for both: the same material facing the same way at the same distance. */
fn alike(a: vec4u, b: vec4u, za: f32, zb: f32) -> bool {
  if (all(a == b)) { return true; }
  if ((a.w & 0x7fc0u) != (b.w & 0x7fc0u)) { return false; }
  let n = dot(facing(a), facing(b));
  if ((a.w & 4096u) != 0u) { return n > 0.5; }
  return n > 0.97 && abs(za - zb) < 0.02 * za;
}
const AT = array<vec2f, 4>(vec2f(.375, .125), vec2f(.875, .375), vec2f(.125, .625), vec2f(.625, .875));
fn depthAt(d: f32, what: vec4u, px: vec2f) -> f32 {
  if ((what.w & CUT) == 0u) { return d; }
  let t = leaves(rayAt(px)).t;
  return select(d, 0.1 / t, t > 0.0);
}
/** Nearest depth of every pixel, like the shader below, with a section. */
@fragment fn fsNearest(i: SkyV) -> @location(0) f32 {
  let p = vec2i(i.clip.xy); var d = 0.0;
  for (var k = 0u; k < 4u; k++) { d = max(d, depthAt(textureLoad(depths, p, k), textureLoad(notes, p, k), vec2f(p) + AT[k])); }
  return d;
}
struct Lit { @location(0) all: vec4f, @location(1) behind: vec4f } // behind: what the samples beyond an edge add to it, and their share
@fragment fn fsLight(i: SkyV) -> Lit {
  let p = vec2i(i.clip.xy);
  var what: array<vec4u, 4>; var depth: array<f32, 4>; var done = 0u;
  for (var k = 0u; k < 4u; k++) { what[k] = textureLoad(notes, p, k); depth[k] = depthAt(textureLoad(depths, p, k), what[k], vec2f(p) + AT[k]); }
  let nearest = max(max(depth[0], depth[1]), max(depth[2], depth[3]));
  var sum = vec3f(0); var weight = 0.0; var behind = vec4f(0);
  for (var k = 0u; k < 4u; k++) {
    if ((done & (1u << k)) != 0u) { continue; }
    var count = 1.0;
    var at = AT[k];
    for (var j = k + 1u; j < 4u; j++) {
      if ((done & (1u << j)) != 0u) { continue; }
      if ((depth[k] == 0.0) != (depth[j] == 0.0)) { continue; }
      if (depth[k] == 0.0 || alike(what[k], what[j], depth[k], depth[j])) { done |= 1u << j; count += 1.0; }
    }
    var c: vec3f;
    if (depth[k] == 0.0) { c = skyAt(rayAt(vec2f(p) + 0.5)); }
    else { c = light(hitAt(what[k], textureLoad(tints, p, k), depth[k], vec2f(p) + at)).rgb; }
    // bright samples count less, otherwise edges against the sky stay jagged
    let w = count / (1.0 + luma(c));
    sum += c * w; weight += w;
    if (depth[k] < .9 * nearest) { behind += vec4f(c, 1) * w; }
  }
  let pane = textureLoad(panes, p, 0);
  var col = sum / weight * pane.a + pane.rgb;
  if (F.flashes > 0.0) {
    let ray = normalize(rayAt(i.clip.xy));
    let z = 0.1 / max(nearest, 1e-7);
    for (var k = 0u; k < u32(F.flashes); k++) {
      let e = F.flash[k].xyz - F.eye;
      let t = dot(e, ray);
      if (t < 0.0 || t * dot(ray, F.fwd) > z + 1.0) { continue; }
      let d2 = dot(e, e) - t * t;
      col += vec3f(1, .72, .4) * F.flash[k].w * (24.0 * exp(-d2 * 9.0) + 0.5 * exp(-d2 * 0.4));
    }
  }
  return Lit(vec4f(col, 1), behind / weight * vec4f(vec3f(pane.a), 1));
}
`

export const depthOnly = /* wgsl */ `
struct Pose { pos: vec3f, coat: f32, q: vec4f }
struct ChipPose { pos: vec3f, size: f32, q: vec4f }
struct Sun { m: mat4x4f, lo: vec4f, hi: vec4f } // and the box a section has taken away
@group(0) @binding(0) var<uniform> S: Sun;
@group(0) @binding(1) var<storage, read> poses: array<Pose>;
@group(0) @binding(2) var<storage, read> chipPoses: array<ChipPose>;
fn qrot(q: vec4f, v: vec3f) -> vec3f { let t = 2.0 * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
@vertex fn vs(@location(0) p: vec3f, @location(1) body: u32) -> @builtin(position) vec4f {
  return S.m * vec4f(placed(p, body), 1);
}
fn placed(p: vec3f, body: u32) -> vec3f {
  if (body == 0u) { return p; }
  let P = poses[body];
  return P.pos + qrot(P.q, p * select(1.0, P.coat + 2.0, P.coat < 0.0));
}
fn taken(p: vec3f) -> bool { return S.lo.w > 0.0 && all(p > S.lo.xyz) && all(p < S.hi.xyz); }
struct V { @builtin(position) clip: vec4f, @location(0) world: vec3f }
@vertex fn vsCut(@location(0) p: vec3f, @location(1) body: u32) -> V { let w = placed(p, body); return V(S.m * vec4f(w, 1), w); }
@fragment fn fsCut(i: V) { if (taken(i.world)) { discard; } }
// a chip's shadow is a box about its size
@vertex fn vsChip(@builtin(vertex_index) i: u32, @builtin(instance_index) c: u32) -> @builtin(position) vec4f {
  let P = chipPoses[c];
  let k = vec3f(f32(i & 1u), f32((i >> 1u) & 1u), f32(i >> 2u)) - 0.5;
  if (P.size < 0.06 || taken(P.pos)) { return vec4f(0, 0, 0, 0); }
  return S.m * vec4f(P.pos + qrot(P.q, k * P.size * vec3f(.8, .5, .6)), 1);
}
`

/** Ambient occlusion at half size (GTAO after Jimenez et al.), then a blur that keeps to the surface. */
export const gtao = /* wgsl */ `
${frame}
@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var dstDepth: texture_storage_2d<r32float, write>;
@group(0) @binding(3) var dst: texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(4) var ao: texture_2d<f32>;

// metres in front of the camera at half size
@compute @workgroup_size(8, 8) fn shrink(@builtin(global_invocation_id) id: vec3u) {
  let top = vec2i(textureDimensions(src)) - 1;
  let p = vec2i(id.xy) * 2;
  var d = 0.0;
  for (var k = 0; k < 4; k++) { d = max(d, textureLoad(src, min(p + vec2i(k & 1, k >> 1), top), 0).r); }
  textureStore(dstDepth, id.xy, vec4f(select(1e6, 0.1 / max(d, 1e-9), d > 0.0)));
}

fn at(p: vec2i, z: f32, size: vec2f) -> vec3f { return vec3f(((vec2f(p) + 0.5) / size * 2.0 - 1.0) * vec2f(F.tan.x, -F.tan.y), 1.0) * z; }

const RADIUS = 2.2;
@compute @workgroup_size(8, 8) fn occlude(@builtin(global_invocation_id) id: vec3u) {
  let dims = vec2i(textureDimensions(src));
  let size = vec2f(dims);
  let p = vec2i(id.xy);
  if (any(p >= dims)) { return; }
  let z = textureLoad(src, p, 0).r;
  if (z > 3000.0) { textureStore(dst, p, vec4f(1)); return; }
  let top = dims - 1;
  let P = at(p, z, size);
  let zl = textureLoad(src, max(p - vec2i(1, 0), vec2i(0)), 0).r; let zr = textureLoad(src, min(p + vec2i(1, 0), top), 0).r;
  let zt = textureLoad(src, max(p - vec2i(0, 1), vec2i(0)), 0).r; let zb = textureLoad(src, min(p + vec2i(0, 1), top), 0).r;
  let ex = select(P - at(p - vec2i(1, 0), zl, size), at(p + vec2i(1, 0), zr, size) - P, abs(zr - z) < abs(zl - z));
  let ey = select(P - at(p - vec2i(0, 1), zt, size), at(p + vec2i(0, 1), zb, size) - P, abs(zb - z) < abs(zt - z));
  var n = normalize(cross(ex, ey));
  let v = normalize(-P);
  if (dot(n, v) < 0.0) { n = -n; }
  let pixels = min(RADIUS / z * size.y / (2.0 * F.tan.y), size.y * 0.16);
  let cell = u32((p.x & 3) * 4 + (p.y & 3));
  let turn = (f32((cell * 7u + 3u) % 16u) + 0.5) / 16.0;
  let jitter = (f32((cell * 11u + 5u) % 16u) + 0.5) / 16.0;
  var seen = 0.0;
  const SLICES = 3u; const STEPS = 5u;
  for (var s = 0u; s < SLICES; s++) {
    let phi = (f32(s) + turn) / f32(SLICES) * PI;
    let dir = vec3f(cos(phi), sin(phi), 0);
    let od = dir - dot(dir, v) * v;
    let axis = normalize(cross(od, v));
    let pn = n - axis * dot(n, axis);
    let l = length(pn);
    let cosN = saturate(dot(pn, v) / l);
    let g = sign(dot(od, pn)) * acos(cosN);
    let low = vec2f(cos(g + PI / 2.0), cos(g - PI / 2.0));
    var h = low;
    for (var k = 0u; k < STEPS; k++) {
      let t = (f32(k) + jitter) / f32(STEPS);
      let o = vec2f(dir.x, -dir.y) * max(t * t * pixels, f32(k) + 1.0);
      let a = clamp(p + vec2i(round(o)), vec2i(0), top); let b = clamp(p - vec2i(round(o)), vec2i(0), top);
      let da = at(a, textureLoad(src, a, 0).r, size) - P; let db = at(b, textureLoad(src, b, 0).r, size) - P;
      let la = length(da); let lb = length(db);
      h.x = max(h.x, mix(low.x, dot(da / la, v), saturate(2.0 - 2.0 * la / RADIUS)));
      h.y = max(h.y, mix(low.y, dot(db / lb, v), saturate(2.0 - 2.0 * lb / RADIUS)));
    }
    let h0 = -acos(clamp(h.y, -1.0, 1.0)); let h1 = acos(clamp(h.x, -1.0, 1.0));
    let a0 = (cosN + 2.0 * h0 * sin(g) - cos(2.0 * h0 - g)) / 4.0;
    let a1 = (cosN + 2.0 * h1 * sin(g) - cos(2.0 * h1 - g)) / 4.0;
    seen += l * (a0 + a1);
  }
  textureStore(dst, p, vec4f(saturate(seen / f32(SLICES))));
}
@group(0) @binding(5) var near: texture_2d<f32>;
@compute @workgroup_size(8, 8) fn blur(@builtin(global_invocation_id) id: vec3u) {
  let dims = vec2i(textureDimensions(ao));
  let p = vec2i(id.xy);
  if (any(p >= dims)) { return; }
  let z = textureLoad(near, p, 0).r;
  // slope of the surface, so that a tilted wall counts as one surface
  let gx = textureLoad(near, min(p + vec2i(1, 0), dims - 1), 0).r - z; let hx = z - textureLoad(near, max(p - vec2i(1, 0), vec2i(0)), 0).r;
  let gy = textureLoad(near, min(p + vec2i(0, 1), dims - 1), 0).r - z; let hy = z - textureLoad(near, max(p - vec2i(0, 1), vec2i(0)), 0).r;
  let slope = vec2f(select(hx, gx, abs(gx) < abs(hx)), select(hy, gy, abs(gy) < abs(hy)));
  var s = 0.0; var w = 0.0;
  for (var y = -2; y < 2; y++) { for (var x = -2; x < 2; x++) {
    let q = clamp(p + vec2i(x, y), vec2i(0), dims - 1);
    let e = textureLoad(near, q, 0).r - z - dot(slope, vec2f(f32(x), f32(y)));
    let k = exp(-abs(e) / (0.004 * z + 0.02));
    s += textureLoad(ao, q, 0).r * k; w += k;
  } }
  textureStore(dst, p, vec4f(s / max(w, 1e-4)));
}
`

/** Nearest depth of every pixel. */
export const nearest = /* wgsl */ `
@group(0) @binding(0) var samples: texture_depth_multisampled_2d;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0, 0, 1); }
@fragment fn fs(@builtin(position) c: vec4f) -> @location(0) f32 {
  let p = vec2i(c.xy);
  return max(max(textureLoad(samples, p, 0), textureLoad(samples, p, 1)), max(textureLoad(samples, p, 2), textureLoad(samples, p, 3)));
}
`

export const bloom = /* wgsl */ `
@group(0) @binding(0) var src: texture_2d<f32>;
@group(0) @binding(1) var add: texture_2d<f32>;
@group(0) @binding(2) var s: sampler;
@group(0) @binding(3) var dst: texture_storage_2d<rgba16float, write>;
override FIRST = false;
@compute @workgroup_size(8, 8) fn down(@builtin(global_invocation_id) id: vec3u) {
  let size = vec2f(textureDimensions(dst));
  let uv = (vec2f(id.xy) + 0.5) / size; let e = 0.5 / size;
  var c = vec3f(0); var w = 0.0;
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    let q = textureSampleLevel(src, s, uv + vec2f(f32(x), f32(y)) * e * 1.5, 0.0).rgb;
    var k = f32((2 - abs(x)) * (2 - abs(y)));
    if (FIRST) { k /= 1.0 + max(q.r, max(q.g, q.b)); }
    c += min(q, vec3f(60)) * k; w += k;
  } }
  textureStore(dst, id.xy, vec4f(c / w, 1));
}
@compute @workgroup_size(8, 8) fn up(@builtin(global_invocation_id) id: vec3u) {
  let size = vec2f(textureDimensions(dst));
  let uv = (vec2f(id.xy) + 0.5) / size; let e = 1.0 / vec2f(textureDimensions(add));
  var c = vec3f(0);
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    c += textureSampleLevel(add, s, uv + vec2f(f32(x), f32(y)) * e, 0.0).rgb * f32((2 - abs(x)) * (2 - abs(y))) / 16.0;
  } }
  textureStore(dst, id.xy, vec4f(mix(textureSampleLevel(src, s, uv, 0.0).rgb, c, 0.6), 1));
}
`

export const finish = /* wgsl */ `
${frame}
@group(0) @binding(0) var src: texture_2d<f32>;
@group(0) @binding(1) var glow: texture_2d<f32>;
@group(0) @binding(2) var s: sampler;
@group(0) @binding(3) var<uniform> F: Frame;
@group(0) @binding(4) var openness: texture_3d<f32>;
struct V { @builtin(position) clip: vec4f, @location(0) uv: vec2f, @location(1) @interpolate(flat) gain: f32 }
/** Inside a building a camera opens its shutter for longer: by up to two stops, depending on how much sky
 *  reaches the place where it stands. */
fn gain() -> f32 {
  let size = vec3f(textureDimensions(openness));
  let p = (F.eye - F.openLo) / F.openCell;
  if (any(p < vec3f(0.5)) || any(p > F.openDims - 0.5)) { return 1.0; }
  return mix(3.7, 1.0, smoothstep(0.15, 0.5, textureSampleLevel(openness, s, p / size, 0.0).w));
}
@vertex fn vs(@builtin(vertex_index) i: u32) -> V {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return V(vec4f(p * 2.0 - 1.0, 0, 1), vec2f(p.x, 1.0 - p.y), gain());
}
fn curve(x: vec3f) -> vec3f {
  let x2 = x * x; let x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}
// AgX after Troy Sobotka, fitted by Benjamin Wrensch
fn agx(c: vec3f) -> vec3f {
  let a = mat3x3f(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104);
  let b = mat3x3f(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116);
  let v = clamp(log2(max(a * c, vec3f(1e-10))), vec3f(-12.47393), vec3f(4.026069));
  var o = curve((v + 12.47393) / 16.5);
  // a little contrast and colour, as a camera's picture profile adds
  let l = dot(o, vec3f(.2126, .7152, .0722));
  o = pow(max(o, vec3f(0)), vec3f(1.32)) * 1.1;
  o = l + (o - dot(o, vec3f(.2126, .7152, .0722))) * 1.15 + (dot(o, vec3f(.2126, .7152, .0722)) - l);
  return b * o;
}
@fragment fn fs(i: V) -> @location(0) vec4f {
  var c = textureLoad(src, vec2i(i.clip.xy), 0).rgb;
  c = mix(c, textureSampleLevel(glow, s, i.uv, 0.0).rgb, 0.045);
  let e = i.uv - 0.5;
  c *= i.gain * (1.0 - 0.35 * dot(e, e));
  let o = saturate(agx(c));
  let g = fract(52.9829189 * fract(dot(i.clip.xy, vec2f(.06711056, .00583715)))) - 0.5;
  return vec4f(o + g / 255.0, 1);
}
`

/** Where the charges sit, drawn over the finished picture. */
export const marks = /* wgsl */ `
${frame}
struct Charge { off: vec3f, time: f32, body: u32, a: u32, b: u32, c: u32 }
@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var<storage, read> poses: array<Pose>;
@group(0) @binding(2) var<storage, read> charges: array<Charge>;
@group(0) @binding(3) var depth: texture_2d<f32>;
struct V { @builtin(position) clip: vec4f, @location(0) at: vec2f, @location(1) @interpolate(flat) r: f32, @location(2) @interpolate(flat) open: f32 }
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) k: u32) -> V {
  let n = arrayLength(&charges); let c = charges[k % n]; let p = poses[c.body];
  let at = p.pos + qrot(p.q, c.off); let mid = F.viewProj * vec4f(at, 1);
  let none = V(vec4f(0, 0, -1, 1), vec2f(0), 0.0, 0.0);
  if (F.time >= c.time || mid.w < 0.15 || taken(at, F.cutLo, F.cutHi)) { return none; }
  let ndc = mid.xy / mid.w;
  if (any(abs(ndc) > vec2f(1.1))) { return none; }
  let px = clamp(vec2i((ndc * vec2f(0.5, -0.5) + 0.5) * F.size), vec2i(0), vec2i(F.size) - 1);
  // depth is near / distance: does anything stand more than a hand in front of it?
  let open = textureLoad(depth, px, 0).r * (mid.w - 0.12) <= mid.z;
  if (open != (k >= n)) { return none; }
  let r = clamp(0.07 / (F.tan.y * mid.w) * 0.5, 0.0045, 0.03) * F.size.y;
  let q = array(vec2f(-1, -1), vec2f(1, -1), vec2f(-1, 1), vec2f(-1, 1), vec2f(1, -1), vec2f(1, 1))[i] * (r + 1.5);
  return V(vec4f(ndc + q * 2.0 / F.size, 0.5, 1), q, r, select(0.0, 1.0, open));
}
@fragment fn fs(v: V) -> @location(0) vec4f {
  let l = length(v.at); let cover = saturate(v.r - l + 0.5);
  let pink = vec3f(1, 0.36, 0.553);
  if (v.open < 0.5) { return vec4f(pink, 0.72 * cover); }
  let edge = saturate(l - v.r * 0.78 + 0.5); let core = saturate(v.r * 0.34 - l + 0.5);
  return vec4f(mix(mix(pink, vec3f(1), core), vec3f(0.16, 0.05, 0.09), edge), cover);
}
`
