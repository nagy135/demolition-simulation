const HELD = 0.8;
// The same sideways, for towers that tip over: without it they gain speed across far too slowly. 0 = off, 0.95 = nearly
// the true fall. A scene switches it on with `define`.
const SIDE = 0.0;
// What small shaking leaves of its speed in a step while a piece still stands where it was built; masonry swallows
// vibrations. Without it a wall that nobody touches can shake itself loose after ten seconds. 1 = off, see `define`.
const STAND = 1.0;
@group(0) @binding(4) var<storage, read_write> kin: array<Kin>;

/// Charges: a piece breaks into the fragments that were part of it, each with its share of the motion and of the blast.
/// They wait for the moment just before neighbours are looked up again, or they would fly through things unseen.
@compute @workgroup_size(64)
fn burst(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= P.count || P.step % 4u != 3u) { return; }
  let S = stat[i];
  if (S.e.w <= 0.0 || dyn[i].x.w >= 0.0 || S.blast.w > P.time) { return; }
  let whole = u32(S.e.w);
  let D = dyn[whole];
  let r = rot(D.q, kin[i].last.xyz);
  let v = kin[whole].v.xyz + cross(kin[whole].w.xyz, r) + rot(D.q, S.blast.xyz);
  // what was led by hand and is let go flies on as it is; a charge makes things tumble
  let blown = select(1.0, 0.0, D.x.w == 0.0);
  let spin = blown * vec3f(rand(i * 3u), rand(i * 3u + 1u), rand(i * 3u + 2u)) * 2.0 - blown;
  dyn[i] = Dyn(vec4f(D.x.xyz + r, -dyn[i].x.w), D.q, vec4f(D.x.xyz + r, 0), D.q);
  kin[i].v = vec4f(v, kin[i].v.w);
  kin[i].w = vec4f(spin * length(S.blast.xyz) * 0.22 / max(S.i0.w, 0.05), 0);
  kin[i].last = vec4f(v, 0);
  kin[i].extra = vec4f(0.1 * blown, 0, 1, 1);
}

/// Where a body would go by itself.
@compute @workgroup_size(64)
fn predict(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= P.count) { return; }
  var D = dyn[i];
  var K = kin[i];
  K.x0 = D.x;
  K.q0 = D.q;
  if (D.x.w > 0.0) {
    let b = stat[i].blast;
    // its fragments have taken over
    if (stat[i].e.w < 0.0 && dyn[u32(-stat[i].e.w)].x.w > 0.0 && P.step % 4u == 0u) {
      dyn[i].x = vec4f(D.x.x, GONE - 13.0, D.x.z, 0.0);
      dyn[i].y = dyn[i].x;
      kin[i].v = vec4f(0, 0, 0, K.v.w);
      kin[i].w = vec4f(0);
      return;
    }
    if (stat[i].e.w == 0.0 && P.fracture > 0.0 && b.w > P.time - P.h && b.w <= P.time) {
      K.v = vec4f(K.v.xyz + b.xyz, K.v.w);
      // what is light and stands about doesn't slide off upright, it tumbles
      let push = length(b.xyz);
      if (push > 1.2 && D.x.w < 500.0 * stat[i].i1.w) {
        K.w = vec4f(K.w.xyz + (vec3f(rand(i * 3u), rand(i * 3u + 1u), rand(i * 3u + 2u)) * 2.0 - 1.0) * min(push * 0.35 / max(stat[i].i0.w, 0.1), 9.0), K.w.w);
      }
    }
    // Rubble comes to rest: what has fallen, touches something and has hardly moved for a while, among others that
    // don't move either, is left alone until something near it does.
    let around = near[i * 48u];
    let fell = (around & 0x10000000u) != 0u && abs(D.x.y - K.v.w) > min(3.0, 0.4 * K.v.w) && P.fracture > 0.0;
    let calm = (around >> 31u) != 0u && fell;
    // pieces grinding in a heap crush each other's corners, which eats up their speed
    let grinds = fell && (around & 0xffffu) > 5u && length(K.v.xyz) < 3.0;
    let shakes = !fell && length(K.v.xyz) < 0.05;
    let v = K.v.xyz * select(select(select(1.0, 0.98, grinds), 0.95, calm), STAND, shakes);
    if (shakes) { K.w = vec4f(K.w.xyz * STAND, K.w.w); }
    K.last = vec4f(mix(K.last.xyz, v, 0.05), K.last.w);
    let still = calm && (around & 0xffffu) != 0u && length(K.last.xyz) < 0.35;
    K.last.w = select(0.0, K.last.w + P.h, still);
    // waking takes a substep, in which what it touches is looked up afresh: the others may have moved
    let sleeps = K.last.w > 0.3 && (around & 0x40000000u) != 0u;
    if (sleeps || (D.y.w > ASLEEP && D.y.w < WAKING)) {
      K.v = vec4f(0, 0, 0, K.v.w);
      K.w = vec4f(0);
      K.extra.z = 0.0;
      K.push = vec4f(0);
      dyn[i].y = vec4f(D.x.xyz, select(WAKING, 2.0, sleeps));
      dyn[i].qy = D.q;
      kin[i] = K;
      return;
    }
    let grav = vec3f(0, -P.gravity, 0);
    // Bonded pieces can only fall together if the first guess is already the fall of the last step. In a stack at
    // rest a full guess would feed itself, so it is held back until something moves faster than P.calm.
    // A chunk that spins must not take its own circling for a fall, or it winds itself up.
    let spin = smoothstep(4.0, 8.0, length(K.w.xyz));
    // Nor must one that has been knocked upwards: it would expect to fall as little as in the last step, find itself
    // confirmed and glide on without any weight.
    let rises = smoothstep(0.2, 0.8, K.last.y);
    let fall = mix(clamp(K.extra.w, 0.0, 1.0), 1.0, max(spin, rises));
    let guess = grav * fall * mix(HELD, 1.0, smoothstep(P.calm * 0.3, P.calm, length(v)))
      + vec3f(K.push.z, 0.0, K.push.w) * SIDE * (1.0 - spin) * smoothstep(P.calm * 0.3, P.calm, length(v));
    D.y = vec4f(D.x.xyz + v * P.h + grav * P.h * P.h, select(0.0, 1.0, calm));
    D.qy = turn(D.q, K.w.xyz * P.h);
    D.x = vec4f(D.x.xyz + v * P.h + guess * P.h * P.h, D.x.w);
    D.q = D.qy;
    dyn[i] = D;
  }
  kin[i] = K;
}

// Two limits in one float, which holds 24 bits exactly: speed, and speed upwards.
fn packPace(speed: f32, up: f32) -> f32 { return ceil(clamp(speed, 0.0, 80.0) * 50.0) * 4096.0 + ceil(clamp(up, 0.0, 80.0) * 50.0); }
fn pace(p: f32) -> vec2f { let b = u32(p); return vec2f(f32(b >> 12u), f32(b & 4095u)) / 50.0; }
/// Speed of a body that only flies and has the energy of this one, which also spins. Passed on from one to the next it can
/// only shrink, unlike the speed of a corner: two spinning neighbours would allow each other ever more.
fn motion(v: vec3f, w: vec3f, r: f32) -> f32 { return sqrt(dot(v, v) + 0.3 * r * r * dot(w, w)); }
const WEDGE = 0.25; // share of its speed with which a falling piece may squeeze others upwards

@compute @workgroup_size(64)
fn finish(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= P.count) { return; }
  let D = dyn[i];
  if (D.x.w <= 0.0 || D.y.w > ASLEEP) { return; }
  let K = kin[i];
  var v = (D.x.xyz - K.x0.xyz) / P.h;
  var w = vecOf(qmul(D.q, conj(K.q0))) / P.h;
  // air drag on a tumbling block: terminal speed grows with its size
  let r = stat[i].i0.w;
  v *= P.damp / (1.0 + P.h * 0.0012 * length(v) / max(r, 0.05));
  w *= P.damp * (1.0 - 0.25 * P.h);
  // squeezed splinters must not leave like bullets: nothing here can throw things faster than this, sideways or up
  // except a charge, and that only the fragments it has just thrown
  let S = stat[i];
  let thrown = S.e.w > 0.0 && P.time - S.blast.w < 1.5;
  let side = length(v.xz);
  let e = max(P.eject, select(0.0, length(S.blast.xyz), thrown));
  let up = max(P.eject * 0.5, select(0.0, S.blast.y + 1.0, thrown));
  if (side > e) { v = vec3f(v.x, v.y, v.z) * vec3f((e + (side - e) * 0.6) / side, 1.0, (e + (side - e) * 0.6) / side); }
  if (v.y > up) { v.y = up + (v.y - up) * 0.6; }
  v *= min(1.0, 60.0 / max(length(v), 1e-6));
  // Nothing here bounces: a loose piece may be swept along by what touches it, but not overtake it. What is pinched in the
  // heap would otherwise store the load on it like a spring and shoot out as soon as it slips free. Pieces that hold on to
  // each other are left alone: slowing down one of them would push the whole chunk, which then takes off.
  if (K.w.w >= 0.0) {
    let top = pace(K.w.w);
    v.y = min(v.y, max(K.v.y, top.y));
    let k = min(1.0, (max(motion(K.v.xyz, K.w.xyz, r), top.x) + P.gravity * P.h) / max(motion(v, w, r), 1e-6));
    v *= k;
    w *= k;
  }
  w *= min(1.0, 8.0 / max(r, 0.2) / max(length(w), 1e-6)); // no corner of a piece runs much faster than 8 m/s around its middle
  kin[i].extra.z = clamp(-(v.y - K.v.y) / (P.h * max(P.gravity, 0.1)), -2.0, 2.0);
  kin[i].push = vec4f((v.xz - K.v.xz) / P.h, K.push.zw);
  kin[i].v = vec4f(v, K.v.w);
  kin[i].w = vec4f(w, 0);
}

@group(0) @binding(7) var<storage, read> near: array<u32>;
@group(0) @binding(5) var<storage, read> adj: array<vec2u>;
@group(0) @binding(6) var<storage, read> bondD: array<BondD>;
/// How much of gravity a piece followed in the last step, averaged with those it hangs together with: shaking cancels
/// out, a common fall remains.
@compute @workgroup_size(64)
fn share(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= P.count || dyn[i].x.w <= 0.0) { return; }
  let S = stat[i];
  var sum = kin[i].extra.z;
  var n = 1.0;
  var a = kin[i].push.xy;
  for (var e = S.b.x; e < S.b.y; e++) {
    if (bondD[adj[e].x >> 1u].l.w > 1.5) { continue; }
    sum += kin[adj[e].y].extra.z;
    n += 1.0;
    a += kin[adj[e].y].push.xy;
  }
  // how fast a loose piece may become by what it touches; the rope's ball and what is bonded have no limit
  kin[i].w.w = -1.0;
  if (n < 2.0 && i != P.ropeBody) {
    var speed = 0.0;
    var up = 0.0;
    let touching = near[i * 48u] & 0xffffu;
    for (var e = 1u; e <= touching; e++) {
      let o = near[i * 48u + e];
      let m = dyn[o].x.w;
      let fast = motion(kin[o].v.xyz, kin[o].w.xyz, stat[o].i0.w);
      let arm = length(kin[o].w.xyz) * min(stat[o].i0.w, distance(dyn[o].x.xyz, dyn[i].x.xyz));
      // a roof tile does not throw a wall
      let weight = select(1.0, min(1.0, 2.0 * m / (m + dyn[i].x.w)), m > 0.0);
      speed = max(speed, weight * fast);
      up = max(up, weight * max(kin[o].v.y + arm, WEDGE * fast));
    }
    kin[i].w.w = packPace(speed, up);
  }
  kin[i].extra.w = sum / n;
  a /= n;
  if (n < 2.0 || length(a) > 1.5 * P.gravity) { a = vec2f(0.0); }
  kin[i].push = vec4f(kin[i].push.xy, a);
}
