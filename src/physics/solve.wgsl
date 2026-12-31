const LAZY = 2u;
const BRISK = 3.0;
@group(0) @binding(4) var<storage, read> bondS: array<BondS>;
@group(0) @binding(5) var<storage, read_write> bondD: array<BondD>;
@group(0) @binding(6) var<storage, read> adj: array<vec2u>;
@group(0) @binding(7) var<storage, read_write> slots: array<Slot>;
@group(0) @binding(8) var<storage, read> points: array<vec4f>;
@group(0) @binding(9) var<storage, read_write> links: array<atomic<u32>>;
@group(0) @binding(10) var<storage, read> order: array<u32>;
@group(0) @binding(11) var<storage, read> live: Live;
struct Live { x: u32, y: u32, z: u32, count: u32, id: array<u32> }
@group(1) @binding(0) var<uniform> range: vec4u;

var<private> A: mat3x3f;
var<private> B: mat3x3f;
var<private> G: mat3x3f;
var<private> gl: vec3f;
var<private> ga: vec3f;

fn push(K: mat3x3f, r: vec3f, f: vec3f) {
  let X = skew(r);
  let XK = X * K;
  A += K;
  B += XK;
  G += XK * transpose(X);
  gl += f;
  ga += cross(r, f);
  // curvature of the lever arm, lumped so that the system stays positive definite
  let d = dot(f, r);
  let h0 = 0.5 * (f * r.x + r * f.x) - vec3f(d, 0, 0);
  let h1 = 0.5 * (f * r.y + r * f.y) - vec3f(0, d, 0);
  let h2 = 0.5 * (f * r.z + r * f.z) - vec3f(0, 0, d);
  G[0].x += length(h0);
  G[1].y += length(h1);
  G[2].z += length(h2);
}

fn ident(k: f32) -> mat3x3f { return mat3x3f(vec3f(k, 0, 0), vec3f(0, k, 0), vec3f(0, 0, k)); }

struct Touch { f: vec3f, K: mat3x3f, on: bool, r: vec3f, p: vec3f }
/// Force of a contact in world space (as the gradient felt by the body that owns the point).
fn touch(s: Slot, qb: u32, p: vec3f, m: f32, step: f32) -> Touch {
  var o: Touch;
  o.p = p;
  let O = dyn[qb];
  if (O.x.y < GONE) { return o; }
  let loc = irot(O.q, p - O.x.xyz);
  let gap = dot(s.n.xyz, loc) - s.n.w;
  let k = KC * select(m, min(m, O.x.w), O.x.w > 0.0) * P.invH2 * step;
  let N = min(k * (gap - ALPHA * s.l.w) + dot(s.l.xyz, s.n.xyz), 0.0);
  if (N >= 0.0) { return o; }
  o.on = true;
  let d = loc - s.r.xyz;
  let ft = k * (d - s.n.xyz * dot(d, s.n.xyz)) + s.l.xyz - s.n.xyz * dot(s.l.xyz, s.n.xyz);
  let T = length(ft);
  let sc = min(1.0, -P.friction * N / max(T, 1e-9));
  let n = rot(O.q, s.n.xyz);
  o.f = n * N + rot(O.q, ft * sc);
  let kt = k * sc;
  o.K = ident(kt) + (k - kt) * mat3x3f(n * n.x, n * n.y, n * n.z);
  return o;
}

@compute @workgroup_size(64)
fn primal(@builtin(global_invocation_id) g: vec3u) {
  if (g.x >= range.y) { return; }
  let i = order[range.x + g.x];
  let S = stat[i];
  var D = dyn[i];
  if (D.x.w <= 0.0 || D.y.w > ASLEEP || (range.z >= LAZY && D.y.w > 0.5)) { return; } // what rests needs fewer sweeps
  if (S.e.w > 0.0 && S.b.x == S.b.y && f32(range.z) >= BRISK) { return; } // and single fragments, which carry little
  let m = D.x.w;
  A = ident(m * P.invH2);
  B = ident(0.0);
  let R = qmat(D.q);
  let I = mat3x3f(vec3f(S.i0.x, S.i1.x, S.i1.y), vec3f(S.i1.x, S.i0.y, S.i1.z), vec3f(S.i1.y, S.i1.z, S.i0.z));
  G = (R * I * transpose(R)) * P.invH2;
  gl = m * P.invH2 * (D.x.xyz - D.y.xyz);
  ga = G * vecOf(qmul(D.q, conj(D.qy)));

  for (var e = S.b.x; e < S.b.y; e++) {
    let id = adj[e].x >> 1u;
    if (bondD[id].l.w > 1.5) { continue; }
    let L = bondS[id];
    let first = (adj[e].x & 1u) == 0u;
    let O = dyn[adj[e].y];
    let c = bondC(L, select2(D, O, first), select2(O, D, first));
    let q = select(O.q, D.q, first);
    let pl = law(L, bondD[id], c.l, c.m);
    let sg = select(-1.0, 1.0, first);
    push(ident(pl.s), select(c.rb, c.ra, first), sg * rot(q, pl.f));
    let n = rot(q, L.n.xyz);
    let t = rot(q, L.t.xyz);
    let u = cross(n, t);
    ga += sg * (n * pl.m.x + t * pl.m.y + u * pl.m.z);
    let kn = pl.sm.x - pl.sm.z;
    let kt = pl.sm.y - pl.sm.z;
    G += ident(pl.sm.z) + kn * mat3x3f(n * n.x, n * n.y, n * n.z) + kt * mat3x3f(t * t.x, t * t.y, t * t.z);
  }

  let base = P.count * 2u;
  var guard = 0;
  var s = atomicLoad(&links[i]);
  while (s != NONE && guard < 80) {
    guard++;
    let r = rot(D.q, points[s >> 1u].xyz);
    let t = touch(slots[s], idOf(slots[s].r.w), D.x.xyz + r, m, 1.0);
    if (t.on) { push(t.K, r, t.f); }
    s = atomicLoad(&links[base + s * 2u]);
  }
  s = atomicLoad(&links[P.count + i]);
  guard = 0;
  while (s != NONE && guard < 160) {
    guard++;
    let pt = points[s >> 1u];
    let O = dyn[idOf(pt.w)];
    if (O.x.y < GONE) { s = atomicLoad(&links[base + s * 2u + 1u]); continue; }
    let p = O.x.xyz + rot(O.q, pt.xyz);
    let t = touch(slots[s], i, p, O.x.w, 1.0);
    if (t.on) { push(t.K, p - D.x.xyz, -t.f); }
    s = atomicLoad(&links[base + s * 2u + 1u]);
  }

  if (i == P.ropeBody) {
    let r = rot(D.q, P.ropeTop);
    let d = D.x.xyz + r - P.rope.xyz;
    let l = length(d);
    if (l > P.rope.w) {
      let u = d / l;
      let k = 20.0 * m * P.invH2;
      let f = k * (l - P.rope.w);
      push(ident(f / l) + (k - f / l) * mat3x3f(u * u.x, u * u.y, u * u.z), r, u * f);
    }
  }

  let Ai = inv3(A);
  let X = B * Ai;
  let sch = G - X * transpose(B);
  var dw = inv3(sch) * (ga - X * gl);
  var dx = Ai * (gl - transpose(B) * dw);
  dw *= min(1.0, 0.4 / max(length(dw), 1e-9));
  dx *= min(1.0, 0.4 / max(length(dx), 1e-9));
  D.x = vec4f(D.x.xyz - dx, m);
  D.q = turn(D.q, -dw);
  dyn[i].x = D.x;
  dyn[i].q = D.q;
}

fn select2(a: Dyn, b: Dyn, first: bool) -> Dyn { if (first) { return a; } return b; }

@compute @workgroup_size(64)
fn dualContact(@builtin(global_invocation_id) g: vec3u) {
  if (g.x >= live.count) { return; }
  let i = live.id[g.x];
  let s = slots[i];
  let qb = idOf(s.r.w);
  if (qb == NONE) { return; }
  let pt = points[i >> 1u];
  let D = dyn[idOf(pt.w)];
  if (D.x.w <= 0.0 || (D.y.w > ASLEEP && dyn[qb].y.w > ASLEEP)) { return; }
  let t = touch(s, qb, D.x.xyz + rot(D.q, pt.xyz), D.x.w, RELAX);
  slots[i].l = vec4f(select(vec3f(0), irot(dyn[qb].q, t.f), t.on), s.l.w);
}

/// End of a round of settling: what the bonds carry now becomes their load at rest, and the building goes back to
/// where it was drawn. Two rounds of this and it stands in balance without any sag.
@compute @workgroup_size(64)
fn preload(@builtin(global_invocation_id) g: vec3u, @builtin(num_workgroups) w: vec3u) {
  let i = g.x + g.y * w.x * 64u;
  if (i >= P.bonds) { return; }
  let S = bondS[i];
  let c = bondC(S, dyn[S.id.x], dyn[S.id.y]);
  let pl = law(S, bondD[i], c.l, c.m);
  let keep = select(1.0, 0.0, stuffs[S.id.z & 255u].b.x < 0.0 || dyn[S.id.x].x.w < 0.0);
  bondD[i].l = vec4f(pl.f * keep, 0);
  bondD[i].m = vec4f(pl.m * keep, 0);
}
