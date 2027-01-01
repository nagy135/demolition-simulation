@group(0) @binding(4) var<storage, read> kin: array<Kin>;
@group(0) @binding(5) var<storage, read> bondD: array<BondD>;
@group(0) @binding(6) var<storage, read> adj: array<vec2u>;
@group(0) @binding(7) var<storage, read_write> slots: array<Slot>;
@group(0) @binding(8) var<storage, read> points: array<vec4f>;
@group(0) @binding(9) var<storage, read> planes: array<vec4f>;
@group(0) @binding(10) var<storage, read_write> grid: array<atomic<u32>>;
@group(0) @binding(11) var<uniform> statics: array<vec4f, 512>;
@group(0) @binding(12) var<storage, read_write> nodes: array<Node>;
@group(0) @binding(13) var<storage, read_write> near: array<u32>;
@group(0) @binding(14) var<storage, read_write> busy: array<vec2u>; // per body one bit for each of its slots in use
struct Node { p: vec3f, next: u32, v: vec3f, r: f32 }
const NEAR = 48u;
const CALM = 0x80000000u; // nothing around here moves much: what touches what is looked up less often
const SLOW = 0.4; // m/s: a piece moving less than this may come to rest
const HIT = 0.6; // and one that moves faster than this wakes what it is near to
const DEEP = 0x40000000u; // everything around here has come to rest: only then may a piece sleep, since sleepers don't give way
const ALONE = 0x20000000u; // everything around here sleeps
const LOOSE = 0x10000000u; // not tied into a standing part any more
const HOLD = 4.0; // substeps for which a list of neighbours is good

fn cellOf(p: vec3f) -> vec3i { return clamp(vec3i(floor((p - P.gridMin) / P.cell)), vec3i(0), vec3i(P.gridDims) - 1); }
fn cellId(c: vec3i) -> u32 { return u32(c.x) + P.gridDims.x * (u32(c.y) + P.gridDims.y * u32(c.z)); }

@compute @workgroup_size(256)
fn clearGrid(@builtin(global_invocation_id) g: vec3u, @builtin(num_workgroups) w: vec3u) {
  let i = g.x + g.y * w.x * 256u;
  if (i < P.gridDims.x * P.gridDims.y * P.gridDims.z) { atomicStore(&grid[i], NONE); }
}

@compute @workgroup_size(64)
fn fillGrid(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= P.count || i == 0u) { return; }
  if (stat[i].r.x == stat[i].r.y || dyn[i].x.y < GONE) { return; } // only there to be seen, or not there
  let p = dyn[i].x.xyz;
  nodes[i] = Node(p, atomicExchange(&grid[cellId(cellOf(p))], i), kin[i].v.xyz, stat[i].i0.w);
}

/// Everybody a body could touch during the next few substeps. Neighbours that are still bonded don't collide.
@compute @workgroup_size(32)
fn gather(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= P.count || i == 0u) { return; }
  let S = stat[i];
  let base = i * NEAR;
  var n = 0u;
  var calm = length(kin[i].v.xyz) < SLOW && dyn[i].x.w > 0.0;
  var deep = true;
  var alone = true;
  var nh = 0u;
  if (dyn[i].x.w > 0.0) {
    var held: array<u32, 32>;
    for (var e = S.b.x; e < S.b.y && nh < 32u; e++) {
      if (bondD[adj[e].x >> 1u].l.w > 1.5) { continue; }
      held[nh] = adj[e].y;
      nh++;
      if (length(kin[adj[e].y].v.xyz) > HIT) { calm = false; }
      if (kin[adj[e].y].last.w <= 0.0) { deep = false; }
    }
    let me = nodes[i];
    let span = vec3f(me.r + P.reach + 0.1);
    let lo = cellOf(me.p - span);
    let hi = cellOf(me.p + span);
    for (var cz = lo.z; cz <= hi.z; cz++) {
    for (var cy = lo.y; cy <= hi.y; cy++) {
    for (var cx = lo.x; cx <= hi.x; cx++) {
      var j = atomicLoad(&grid[cellId(vec3i(cx, cy, cz))]);
      while (j != NONE) {
        let o = j;
        let N = nodes[o];
        j = N.next;
        let d = me.p - N.p;
        let rr = me.r + N.r + 0.03 + min(length(me.v - N.v), 40.0) * P.h * HOLD;
        if (dot(d, d) > rr * rr || o == i || n >= NEAR - 1u) { continue; }
        var skip = false;
        for (var h = 0u; h < nh; h++) { if (held[h] == o) { skip = true; break; } }
        if (skip) { continue; }
        let go = 0.05 + min(length(me.v - N.v) + 1.0, 40.0) * P.h * HOLD;
        if (apart(irot(dyn[o].q, d), qmul(conj(dyn[o].q), dyn[i].q), S.e.xyz, stat[o].e.xyz, go)) { continue; }
        near[base + 1u + n] = o;
        n++;
        if (dot(N.v, N.v) > HIT * HIT) { calm = false; }
        if (dyn[o].x.w > 0.0) {
          if (dyn[o].y.w <= ASLEEP) { alone = false; }
          if (kin[o].last.w <= 0.0) { deep = false; }
        }
      }
    }}}
  }
  near[base] = n | select(0u, CALM, calm) | select(0u, DEEP, deep) | select(0u, LOOSE, nh <= 2u) | select(0u, ALONE, alone);
}

/// What of an overlap is left to later steps. Deep ones are worked off at walking pace: how far something has been pressed
/// into its neighbour says nothing about how fast it should come out again.
fn rest(gap: f32) -> f32 { return min(min(gap, (gap + RECOVER * P.h) / ALPHA), 0.0); }

struct Cand { gap: f32, q: u32, n: vec4f, loc: vec3f }
var<private> cand: array<Cand, 64>;

fn offer(k: u32, c: Cand) {
  let a = k * 2u;
  if (c.gap < cand[a].gap) {
    cand[a + 1u] = cand[a];
    cand[a] = c;
  } else if (c.gap < cand[a + 1u].gap) { cand[a + 1u] = c; }
}

@compute @workgroup_size(32)
fn narrow(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= P.count || i == 0u) { return; }
  let D = dyn[i];
  let S = stat[i];
  let np = min(S.r.y - S.r.x, 32u);
  let sleeps = D.y.w > ASLEEP && D.y.w < WAKING;
  if ((sleeps || ((near[i * NEAR] & CALM) != 0u && D.y.w < WAKING)) && P.step % 4u != 0u) { return; }
  if (sleeps && (near[i * NEAR] & ALONE) != 0u) { return; }
  if (D.x.w <= 0.0 || CONTACTS == 0.0) {
    busy[i] = vec2u(0);
    return;
  }
  for (var k = 0u; k < np * 2u; k++) { cand[k] = Cand(1e9, NONE, vec4f(0), vec3f(0)); }
  let X = D.x.xyz;
  let ri = S.i0.w;
  let v = kin[i].v.xyz;
  let w = kin[i].w.xyz;
  let M = qmat(D.q);

  if (X.y - ri < 0.03 - min(v.y, 0.0) * P.h) {
    for (var k = 0u; k < np; k++) {
      let r = M * points[S.r.x + k].xyz;
      let y = X.y + r.y;
      let sp = v.y + cross(w, r).y;
      if (y < 0.01 + max(-sp, 0.0) * P.h * 1.1) { offer(k, Cand(y, 0u, vec4f(0, 1, 0, 0), X + r)); }
    }
  }
  for (var b = 0u; b < P.statics; b++) {
    let c = statics[b * 2u];
    let h = statics[b * 2u + 1u].xyz;
    let d = X - c.xyz;
    let cs = cos(c.w);
    let sn = sin(c.w);
    let l = vec3f(cs * d.x - sn * d.z, d.y, sn * d.x + cs * d.z);
    if (any(abs(l) > h + ri + 0.3)) { continue; }
    for (var k = 0u; k < np; k++) {
      let r = M * points[S.r.x + k].xyz;
      let q = l + vec3f(cs * r.x - sn * r.z, r.y, sn * r.x + cs * r.z);
      let e = abs(q) - h;
      var n: vec3f;
      var gap: f32;
      if (e.x > e.y && e.x > e.z) { n = vec3f(sign(q.x), 0, 0); gap = e.x; }
      else if (e.y > e.z) { n = vec3f(0, sign(q.y), 0); gap = e.y; }
      else { n = vec3f(0, 0, sign(q.z)); gap = e.z; }
      if (gap > 0.15) { continue; }
      let nw = vec3f(cs * n.x + sn * n.z, n.y, -sn * n.x + cs * n.z);
      let sp = -dot(v + cross(w, r), nw);
      if (gap < 0.01 + max(sp, 0.0) * P.h * 1.1) { offer(k, Cand(gap, 0u, vec4f(nw, dot(nw, X + r) - gap), X + r)); }
    }
  }

  let first = i * NEAR;
  let n = near[first] & 0xffffu;
  for (var e = 1u; e <= n; e++) {
    let o = near[first + e];
    let d = X - dyn[o].x.xyz;
    let rr = ri + stat[o].i0.w + 0.12;
    if (dot(d, d) < rr * rr) { collide(i, o, np, X, D.q, v, w, S.r.x, ri); }
  }

  let old = busy[i];
  var now = vec2u(0);
  for (var k = 0u; k < np; k++) {
    let base = (S.r.x + k) * 2u;
    let bit = k * 2u;
    if (cand[bit].q == NONE && cand[bit + 1u].q == NONE) { continue; }
    let had = (old[bit >> 5u] >> (bit & 31u)) & 3u;
    let o0 = slots[base];
    let o1 = slots[base + 1u];
    for (var e = 0u; e < 2u; e++) {
      let c = cand[k * 2u + e];
      if (c.q == NONE) { continue; }
      now[bit >> 5u] |= 1u << ((bit + e) & 31u);
      var l = vec3f(0);
      if ((had & 1u) != 0u && idOf(o0.r.w) == c.q && dot(o0.n.xyz, c.n.xyz) > 0.95) { l = o0.l.xyz; }
      else if ((had & 2u) != 0u && idOf(o1.r.w) == c.q && dot(o1.n.xyz, c.n.xyz) > 0.95) { l = o1.l.xyz; }
      slots[base + e] = Slot(c.n, vec4f(c.loc, f32(c.q)), vec4f(l * 0.95, rest(c.gap)));
    }
  }
  busy[i] = now;
}

fn collide(i: u32, o: u32, np: u32, X: vec3f, q: vec4f, v: vec3f, w: vec3f, first: u32, ri: f32) {
  let O = dyn[o];
  let T = stat[o].r;
  let c = irot(O.q, X - O.x.xyz);
  let qr = qmul(conj(O.q), q);
  let fast = 0.012 + min(length(v - kin[o].v.xyz) + length(w) * ri + length(kin[o].w.xyz) * stat[o].i0.w, 30.0) * P.h * 1.1;
  if (apart(c, qr, stat[i].e.xyz, stat[o].e.xyz, fast)) { return; }
  let small = stat[i].e.w > 0.0 || stat[o].e.w > 0.0; // fragments are many: most of their corners are not worth a closer look
  for (var f = T.z; f < T.w; f++) {
    let pl = planes[f];
    if (dot(pl.xyz, c) - pl.w > ri + 0.12) { return; }
  }
  let vl = irot(O.q, v - kin[o].v.xyz);
  let wl = irot(O.q, w);
  let wo = irot(O.q, kin[o].w.xyz);
  for (var k = 0u; k < np; k++) {
    let r = rot(qr, points[first + k].xyz);
    let l = c + r;
    if (small && any(abs(l) > stat[o].e.xyz + fast)) { continue; }
    let u = vl + cross(wl, r) - cross(wo, l);
    // The face the point is nearest to leaving through, judged a moment ago when it was further out, so that fast
    // points are sent back where they came from.
    var best = -1e9;
    var pl = vec4f(0);
    for (var f = T.z; f < T.w; f++) {
      let p = planes[f];
      let s = dot(p.xyz, l - u * P.h * 1.5) - p.w;
      if (s > best) { best = s; pl = p; }
    }
    let gap = dot(pl.xyz, l) - pl.w;
    if (gap < 0.01 + clamp(-dot(u, pl.xyz) * P.h * 1.1, 0.0, 0.12)) { offer(k, Cand(gap, o, pl, l)); }
  }
}
