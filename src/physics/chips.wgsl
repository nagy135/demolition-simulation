// Splinters: too small to push anything, but they fly, bounce off the pieces and come to rest on them. Each keeps the
// few points at which its flight changed, so that its place at any moment follows from a formula.
const GRIT = 1.0; // size of the splinters
const SHARP = 5.0; // the higher, the more small ones for each large one
struct Emits { count: u32, a: u32, b: u32, c: u32, e: array<Emit> }
struct Node { p: vec3f, next: u32, v: vec3f, r: f32 }
struct Chip { size: f32, legs: u32, a: u32, b: u32 }
struct Leg { p: vec3f, t: f32, v: vec3f, body: f32 } // body -1: in flight from p with v; else at rest there, v = turn
struct Counter { n: atomic<u32> }
@group(0) @binding(4) var<storage, read> kin: array<Kin>;
@group(0) @binding(5) var<storage, read> planes: array<vec4f>;
@group(0) @binding(6) var<storage, read> grid: array<u32>;
@group(0) @binding(7) var<storage, read> nodes: array<Node>;
@group(0) @binding(8) var<storage, read> emitters: Emits;
@group(0) @binding(9) var<storage, read> emitInfo: array<u32>;
@group(0) @binding(10) var<storage, read_write> chips: array<Chip>;
@group(0) @binding(11) var<storage, read_write> legs: array<Leg>;
@group(0) @binding(12) var<storage, read_write> chipLook: array<u32>;
@group(0) @binding(13) var<storage, read_write> counter: Counter;
@group(0) @binding(14) var<uniform> mats: array<vec4u, 8>;
@group(0) @binding(15) var<uniform> statics: array<vec4f, 512>;

fn cellOf(p: vec3f) -> vec3i { return clamp(vec3i(floor((p - P.gridMin) / P.cell)), vec3i(0), vec3i(P.gridDims) - 1); }
fn cellId(c: vec3i) -> u32 { return u32(c.x) + P.gridDims.x * (u32(c.y) + P.gridDims.y * u32(c.z)); }

@compute @workgroup_size(64)
fn spawn(@builtin(global_invocation_id) g: vec3u) {
  let j = g.x;
  if (j >= min(emitters.count, arrayLength(&emitters.e))) { return; }
  let info = emitInfo[j];
  let n = min(info >> 8u, 64u);
  if (n == 0u) { return; }
  let E = emitters.e[j];
  let stuff = info & 255u;
  let kind = stuffs[stuff].b.z;
  let first = atomicAdd(&counter.n, n);
  for (var k = 0u; k < n; k++) {
    let id = first + k;
    if (id >= arrayLength(&chips)) { return; }
    let s = id * 11u + 5u;
    let a = rand(s);
    let q = vec3f(rand(s + 1u), rand(s + 2u), rand(s + 3u)) * 2.0 - 1.0;
    let u = vec3f(rand(s + 4u), rand(s + 5u), rand(s + 6u)) * 2.0 - 1.0;
    var size = GRIT * (0.05 + 0.42 * pow(a, SHARP));
    if (kind > 0.5 && kind < 1.5) { size = 0.02 + 0.09 * a * a * a; }
    size = min(size, max(E.radius * 0.45, 0.06 * GRIT)); // no larger than a good bit of what broke
    chips[id] = Chip(size, 1u, 0u, 0u);
    chipLook[id] = mats[stuff / 4u][stuff % 4u] | (u32(rand(s + 7u) * 255.0) << 24u);
    legs[id * LEGS] = Leg(E.pos + q * E.radius * 0.5, P.time, E.vel * (0.5 + 0.9 * rand(s + 8u)) + u * 1.6, -1.0);
  }
}

@compute @workgroup_size(64)
fn hop(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= arrayLength(&chips)) { return; }
  let C = chips[i];
  if (C.legs == 0u) { return; }
  let L = legs[i * LEGS + C.legs - 1u];
  if (L.body >= 0.0) { return; }
  let t = P.time - L.t;
  if (t <= 0.0) { return; }
  var p = flyTo(L.p, L.v, t);
  let v = flyAt(L.v, t);
  let r = C.size * 0.3;
  var best = r;
  var hit = -1.0;
  var n = vec3f(0, 1, 0);
  for (var b = 0u; b < P.statics; b++) {
    let c = statics[b * 2u];
    let h = statics[b * 2u + 1u].xyz;
    let d = p - c.xyz;
    let cs = cos(c.w);
    let sn = sin(c.w);
    let l = vec3f(cs * d.x - sn * d.z, d.y, sn * d.x + cs * d.z);
    let e = abs(l) - h;
    let far = max(e.x, max(e.y, e.z));
    if (far >= best || far < -0.4) { continue; }
    best = far;
    hit = 0.0;
    if (far == e.y) { n = vec3f(0, sign(l.y), 0); }
    else { let m = select(vec2f(0, sign(l.z)), vec2f(sign(l.x), 0), far == e.x); n = vec3f(cs * m.x + sn * m.y, 0, cs * m.y - sn * m.x); }
  }
  if (p.y < r && p.y < best) { best = p.y; hit = 0.0; n = vec3f(0, 1, 0); }
  if (hit >= 0.0) {}
  else if (C.legs > 1u || t > 0.09) {
    let lo = cellOf(p - vec3f(P.reach));
    let hi = cellOf(p + vec3f(P.reach));
    for (var cz = lo.z; cz <= hi.z; cz++) {
    for (var cy = lo.y; cy <= hi.y; cy++) {
    for (var cx = lo.x; cx <= hi.x; cx++) {
      var o = grid[cellId(vec3i(cx, cy, cz))];
      while (o != NONE) {
        let N = nodes[o];
        let me = o;
        o = N.next;
        let w = p - N.p;
        if (dot(w, w) > (N.r + 0.4) * (N.r + 0.4)) { continue; }
        let d = p - dyn[me].x.xyz;
        if (dot(d, d) > (N.r + r) * (N.r + r)) { continue; }
        let l = irot(dyn[me].q, d);
        let S = stat[me].r;
        var far = -1e9;
        var m = vec3f(0);
        for (var f = S.z; f < S.w; f++) {
          let s = dot(planes[f].xyz, l) - planes[f].w;
          if (s > far) { far = s; m = planes[f].xyz; }
        }
        if (far < best && S.w > S.z) { best = far; hit = f32(me); n = rot(dyn[me].q, m); }
      }
    }}}
  }
  if (hit < 0.0) { return; }
  let b = u32(hit);
  p += n * (r - best);
  let vb = kin[b].v.xyz * select(1.0, 0.0, b == 0u) + cross(kin[b].w.xyz, p - dyn[b].x.xyz) * select(1.0, 0.0, b == 0u);
  var rel = v - vb;
  let vn = dot(rel, n);
  if (vn < 0.0) { rel = (rel - n * vn) * 0.6 - n * vn * (0.12 + 0.25 * rand(i * 3u + C.legs)); }
  var leg = Leg(p, P.time, vb + rel, -1.0);
  if (C.legs + 1u >= LEGS || (n.y > 0.35 && length(rel) < 1.4)) {
    let q = qmul(conj(dyn[b].q), tumble(i, P.time, C.size));
    leg = Leg(irot(dyn[b].q, p - dyn[b].x.xyz), P.time, q.xyz * select(-1.0, 1.0, q.w >= 0.0), hit);
  }
  legs[i * LEGS + C.legs] = leg;
  chips[i].legs = C.legs + 1u;
}
