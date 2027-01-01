// Rigid pieces held together by breakable bonds. Each substep minimises inertia + constraint energy one body at a
// time (block descent), with multipliers that carry the loads over from step to step (after "Augmented Vertex Block
// Descent", Giles, Diaz, Yuksel 2025). Contacts are corners of one hull against faces of another.

struct Params {
  h: f32, invH2: f32, time: f32, gravity: f32,
  count: u32, slots: u32, fracture: f32, damp: f32,
  gridMin: vec3f, cell: f32,
  gridDims: vec3u, reach: f32,
  rope: vec4f, // tip, length
  ropeBody: u32, step: u32, statics: u32, bonds: u32,
  ropeTop: vec3f, friction: f32,
  quiet: f32, cable: f32, eject: f32, calm: f32,
}
struct Dyn { x: vec4f, q: vec4f, y: vec4f, qy: vec4f } // x.w mass, below 0: a fragment that is still part of its piece
struct Kin { x0: vec4f, q0: vec4f, v: vec4f, w: vec4f, last: vec4f, extra: vec4f, push: vec4f } // v.w: height it was built at; last: smoothed velocity, time at rest; extra: dust coat, broken glass, share of gravity; w.w: how fast its surroundings allow a loose piece to become, see `pace`; push: acceleration along x and z in the last step, and its mean with the bonded neighbours
struct Stat { i0: vec4f, i1: vec4f, r: vec4u, b: vec4u, blast: vec4f, e: vec4f } // i0: xx yy zz radius, i1: xy xz yz volume, r: points, planes, b: bonds, stuff, host; e: half sizes of the box around it, w: for a fragment the piece it hides in until the charge goes off, for that piece minus its first fragment
struct BondS { id: vec4u, ra: vec4f, rb: vec4f, n: vec4f, t: vec4f } // ra.w, rb.w half sizes along t and n x t, n.w area, t.w stiffness
struct BondD { l: vec4f, m: vec4f, ol: vec4f, oa: vec4f } // load at rest and w state; plastic opening and w: its sum, damage, use at rest
struct Slot { n: vec4f, r: vec4f, l: vec4f } // face of the other body: normal and distance; point there, body; force, first gap
struct Emit { pos: vec3f, mass: f32, vel: vec3f, radius: f32 }
struct Emitters { count: atomic<u32>, a: u32, b: u32, c: u32, e: array<Emit> }

const NONE = 0xffffffffu;
// Part of an error that is left alone in a step. Multipliers that survive from step to step act like an integral
// controller, which only stays stable if old errors are worked off slowly.
const ALPHA = 0.95;
const RECOVER = 0.4; // m/s at which pieces that sit inside each other move apart
const KC = 3.0;
const RELAX = 0.3; // length of the multipliers' steps; a full step after a single sweep over the bodies diverges
const CONTACTS = 1.0;
const ASLEEP = 1.5; // dyn.y.w: 1 calm, 2 asleep
const WAKING = 3.0;

@group(0) @binding(0) var<uniform> P: Params;
@group(0) @binding(1) var<storage, read_write> dyn: array<Dyn>;
@group(0) @binding(2) var<storage, read> stat: array<Stat>;

/// body numbers travel as plain floats, -1 = none
fn idOf(x: f32) -> u32 { return select(u32(x), NONE, x < 0.0); }
const GONE = -50.0; // height below which lies what is not there: fragments to come, pieces blown into fragments
fn rot(q: vec4f, v: vec3f) -> vec3f { let t = 2.0 * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
fn irot(q: vec4f, v: vec3f) -> vec3f { let t = 2.0 * cross(v, q.xyz); return v + q.w * t + cross(t, q.xyz); }
fn qmul(a: vec4f, b: vec4f) -> vec4f { return vec4f(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz)); }
fn conj(q: vec4f) -> vec4f { return vec4f(-q.xyz, q.w); }
fn vecOf(q: vec4f) -> vec3f { return 2.0 * q.xyz * select(-1.0, 1.0, q.w >= 0.0); }
fn turn(q: vec4f, w: vec3f) -> vec4f { return normalize(qmul(vec4f(w * 0.5, 1.0), q)); }
fn qmat(q: vec4f) -> mat3x3f {
  return mat3x3f(rot(q, vec3f(1, 0, 0)), rot(q, vec3f(0, 1, 0)), rot(q, vec3f(0, 0, 1)));
}
fn hash(a: u32) -> u32 { var x = a * 0x9e3779b1u; x = (x ^ (x >> 15u)) * 0x85ebca77u; x = (x ^ (x >> 13u)) * 0xc2b2ae3du; return x ^ (x >> 16u); }
fn rand(a: u32) -> f32 { return f32(hash(a) >> 8u) / 16777216.0; }

/// Do the boxes around two bodies stay apart by more than m? c: centre of the first in the frame of the second, q: its turn there
fn apart(c: vec3f, q: vec4f, a: vec3f, b: vec3f, m: f32) -> bool {
  let R = qmat(q);
  let Q = mat3x3f(abs(R[0]), abs(R[1]), abs(R[2]));
  if (any(abs(c) > b + Q * a + m)) { return true; }
  return any(abs(c * R) > a + b * Q + m);
}
fn skew(r: vec3f) -> mat3x3f { return mat3x3f(vec3f(0, r.z, -r.y), vec3f(-r.z, 0, r.x), vec3f(r.y, -r.x, 0)); }
fn inv3(m: mat3x3f) -> mat3x3f {
  let a = cross(m[1], m[2]);
  let b = cross(m[2], m[0]);
  let c = cross(m[0], m[1]);
  return transpose(mat3x3f(a, b, c)) * (1.0 / dot(m[0], a));
}

// --------------------------------------------------------------------------------------------------- bonds: law

struct Stuff { a: vec4f, b: vec4f } // ft fs fc yield; stretch dust kind joint
@group(0) @binding(3) var<uniform> stuffs: array<Stuff, 32>;

struct Pull { f: vec3f, m: vec3f, s: f32, sm: vec3f } // moment about n, t and n x t; s, sm: what is left of the stiffness

/// Force and moment between the two sides of a bond in the frame of the first body: elastic at first; once cracked,
/// anything in compression but only the reinforcement's yield load in tension.
fn law(S: BondS, U: BondD, l: vec3f, w: vec3f) -> Pull {
  let u = cross(S.n.xyz, S.t.xyz);
  let k = S.t.w * select(1.0, 0.02, P.fracture == 0.0 && stuffs[S.id.z & 255u].b.x < 0.0); // light walls carry nothing at rest
  let km = bondKm(S) * k;
  let f0 = k * (l - U.ol.xyz) + U.l.xyz;
  let d = w - U.oa.xyz;
  let m0 = km * vec3f(dot(d, S.n.xyz), dot(d, S.t.xyz), dot(d, u)) + U.m.xyz;
  var o = Pull(f0, m0, k, km);
  if (U.l.w < 0.5) { return o; }
  let F = stuffs[S.id.z & 255u].a.w * S.n.w;
  let n = S.n.xyz;
  let fn_ = dot(f0, n); // positive when pressed together
  let ft = f0 - n * fn_;
  let N = max(fn_, -F);
  let T = length(ft);
  let st = min(1.0, (F * 0.7 + 0.7 * max(fn_, 0.0)) / max(T, 1e-6));
  o.f = n * N + ft * st;
  o.s = k * max(min(st, select(1.0, F / max(-fn_, 1e-6), fn_ < -F)), 0.02);
  let lim = (F + max(fn_, 0.0) * 0.5) * 0.8 * vec3f(0.5 * (S.ra.w + S.rb.w), S.rb.w, S.ra.w);
  let sm = min(vec3f(1), lim / max(abs(m0), vec3f(1e-6)));
  o.sm = km * max(sm, vec3f(0.02));
  o.m = m0 * sm;
  return o;
}
/// bending stiffness about n, t and n x t relative to the stiffness in tension
fn bondKm(S: BondS) -> vec3f {
  let a = S.ra.w * S.ra.w;
  let b = S.rb.w * S.rb.w;
  return vec3f(0.15 * (a + b), 0.34 * b, 0.34 * a);
}
struct BondC { l: vec3f, m: vec3f, ra: vec3f, rb: vec3f }
fn bondC(S: BondS, a: Dyn, b: Dyn) -> BondC {
  var o: BondC;
  o.ra = rot(a.q, S.ra.xyz);
  o.rb = rot(b.q, S.rb.xyz);
  o.l = irot(a.q, a.x.xyz + o.ra - b.x.xyz - o.rb);
  o.m = -vecOf(qmul(conj(a.q), b.q));
  return o;
}
