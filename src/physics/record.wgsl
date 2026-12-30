// Poses packed into 16 bytes per body and frame: 20 bits per axis of position (half a millimetre) + 4 bits of dust,
// and the three smallest quaternion components in 20 bits each. The highest bit hides what is not there, but a fragment
// already says where it will be.
struct Pose { pos: vec3f, coat: f32, q: vec4f }
@group(0) @binding(4) var<storage, read> kin: array<Kin>;
@group(0) @binding(5) var<storage, read_write> tape: array<vec4u>;
@group(0) @binding(6) var<storage, read_write> bodyPos: array<vec4f>;
@group(0) @binding(7) var<storage, read_write> bodyVel: array<vec4f>;

@compute @workgroup_size(64)
fn pack(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= P.count) { return; }
  var D = dyn[i];
  if (f32(i) == P.cable) {
    let end = dyn[P.ropeBody].x.xyz + rot(dyn[P.ropeBody].q, P.ropeTop);
    let d = normalize(P.rope.xyz - end);
    D.x = vec4f((P.rope.xyz + end) * 0.5, 0);
    D.q = normalize(vec4f(d.z, 0, -d.x, 1.0 + d.y)); // from y to d
  }
  let host = stat[i].b.w;
  if (host != 0u) {
    D = dyn[host];
    if (kin[host].extra.y > 0.5) { D.x.y = -63.0; }
  }
  let own = D;
  let part = stat[i].e.w;
  var hide = 0u;
  if (part > 0.0 && D.x.w < 0.0) {
    let W = dyn[u32(part)];
    D = Dyn(vec4f(W.x.xyz + rot(W.q, kin[i].last.xyz), 0), W.q, W.y, W.qy);
    hide = 1u;
  }
  if (part < 0.0 && dyn[u32(max(-part, 0.0))].x.w > 0.0) { hide = 1u; }
  let u = vec3u(clamp((D.x.xyz + vec3f(256, 64, 256)) * 2048.0, vec3f(0), vec3f(1048575)) + 0.5);
  let coat = u32(clamp(kin[i].extra.x, 0.0, 1.0) * (0.4 + 0.5 * rand(i)) * 15.0 + 0.5);
  let a = abs(D.q);
  var big = 3u;
  if (a.x >= a.y && a.x >= a.z && a.x >= a.w) { big = 0u; }
  else if (a.y >= a.z && a.y >= a.w) { big = 1u; }
  else if (a.z >= a.w) { big = 2u; }
  let s = select(1.0, -1.0, D.q[big] < 0.0);
  var r: vec3f;
  var k = 0u;
  for (var e = 0u; e < 4u; e++) { if (e != big) { r[k] = D.q[e] * s; k++; } }
  let v = vec3u(clamp(r * 0.70710678 + 0.5, vec3f(0), vec3f(1)) * 1048575.0 + 0.5);
  tape[i] = vec4u(u.x | (u.y << 20u), (u.y >> 12u) | (u.z << 8u) | (coat << 28u), v.x | (v.y << 20u), (v.y >> 12u) | (v.z << 8u) | (big << 28u) | (hide << 31u));
  bodyPos[i] = vec4f(own.x.xyz, stat[i].i0.w);
  bodyVel[i] = vec4f(kin[i].v.xyz, select(0.0, stat[i].i1.w, own.x.w > 0.0));
}
