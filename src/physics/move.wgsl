const HELD = 0.8;
// The same sideways, for towers that tip over: without it they gain speed across far too slowly. 0 = off, 0.95 = nearly
// the true fall. A scene switches it on with `define`.
const SIDE = 0.0;
@group(0) @binding(4) var<storage, read_write> kin: array<Kin>;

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
    if (P.fracture > 0.0 && b.w > P.time - P.h && b.w <= P.time) { K.v = vec4f(K.v.xyz + b.xyz, K.v.w); }
    // Rubble comes to rest: what has fallen, touches something and has hardly moved for a while, among others that
    // don't move either, is left alone until something near it does.
    let around = near[i * 48u];
    let fell = (around & 0x10000000u) != 0u && abs(D.x.y - K.v.w) > min(3.0, 0.4 * K.v.w) && P.fracture > 0.0;
    let calm = (around >> 31u) != 0u && fell;
    // pieces grinding in a heap crush each other's corners, which eats up their speed
    let grinds = fell && (around & 0xffffu) > 5u && length(K.v.xyz) < 3.0;
    let v = K.v.xyz * select(select(1.0, 0.98, grinds), 0.95, calm);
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
    let fall = mix(clamp(K.extra.w, 0.0, 1.0), 1.0, spin);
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
  let side = length(v.xz);
  let e = P.eject;
  if (side > e) { v = vec3f(v.x, v.y, v.z) * vec3f((e + (side - e) * 0.6) / side, 1.0, (e + (side - e) * 0.6) / side); }
  if (v.y > e * 0.5) { v.y = e * 0.5 + (v.y - e * 0.5) * 0.6; }
  v *= min(1.0, 60.0 / max(length(v), 1e-6));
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
  kin[i].extra.w = sum / n;
  a /= n;
  if (n < 2.0 || length(a) > 1.5 * P.gravity) { a = vec2f(0.0); }
  kin[i].push = vec4f(kin[i].push.xy, a);
}
