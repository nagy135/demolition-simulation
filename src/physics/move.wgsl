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
    if (P.fracture > 0.0 && b.w > P.time - P.h && b.w <= P.time) { K.v = vec4f(K.v.xyz + b.xyz, 0); }
    let v = K.v.xyz;
    let grav = vec3f(0, -P.gravity, 0);
// Bonded pieces can only fall together if the first guess is already the fall of the last step. In a stack at
    // rest a full guess would feed itself, so it is held back until something really moves.
    let a = clamp(-(v.y - K.last.y) / (P.h * max(P.gravity, 0.1)), 0.0, 1.0) * mix(0.8, 1.0, smoothstep(0.02, 0.1, -v.y));
    D.y = vec4f(D.x.xyz + v * P.h + grav * P.h * P.h, 0);
    D.qy = turn(D.q, K.w.xyz * P.h);
    D.x = vec4f(D.x.xyz + v * P.h + grav * a * P.h * P.h, D.x.w);
    D.q = D.qy;
    K.last = vec4f(v, 0);
    dyn[i] = D;
  }
  kin[i] = K;
}

@compute @workgroup_size(64)
fn finish(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= P.count) { return; }
  let D = dyn[i];
  if (D.x.w <= 0.0) { return; }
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
  w *= min(1.0, 40.0 / max(length(w), 1e-6));
  kin[i].v = vec4f(v, 0);
  kin[i].w = vec4f(w, 0);
}
