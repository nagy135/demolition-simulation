struct Pose { pos: vec3f, coat: f32, q: vec4f }
struct Seek { count: u32, t: f32, a: u32, b: u32 }
@group(0) @binding(0) var<uniform> U: Seek;
@group(0) @binding(1) var<storage, read> from_: array<vec4u>;
@group(0) @binding(2) var<storage, read> to_: array<vec4u>;
@group(0) @binding(3) var<storage, read_write> poses: array<Pose>;

fn open(t: vec4u) -> Pose {
  var p: Pose;
  p.pos = vec3f(vec3u(t.x & 0xfffffu, (t.x >> 20u) | ((t.y & 0xffu) << 12u), (t.y >> 8u) & 0xfffffu)) / 2048.0 - vec3f(256, 64, 256);
  p.coat = f32(t.y >> 28u) / 15.0;
  let r = (vec3f(vec3u(t.z & 0xfffffu, (t.z >> 20u) | ((t.w & 0xffu) << 12u), (t.w >> 8u) & 0xfffffu)) / 1048575.0 - 0.5) * 1.41421356;
  let big = (t.w >> 28u) & 3u;
  let l = sqrt(max(0.0, 1.0 - dot(r, r)));
  if (big == 0u) { p.q = vec4f(l, r); }
  else if (big == 1u) { p.q = vec4f(r.x, l, r.yz); }
  else if (big == 2u) { p.q = vec4f(r.xy, l, r.z); }
  else { p.q = vec4f(r, l); }
  return p;
}

@compute @workgroup_size(64)
fn unpack_(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= U.count) { return; }
  let a = open(from_[i]);
  var b = open(to_[i]);
  // a pane is there or not; a wall is there until its fragments start from where they were part of it
  let was = (from_[i].w >> 31u) == 0u;
  let is = (to_[i].w >> 31u) == 0u;
  if (b.pos.y < -60.0) { b = a; }
  if ((!was && !is) || (was != is && was == (U.t > 0.0))) { poses[i] = Pose(vec3f(0, -63, 0), 0, vec4f(0, 0, 0, 1)); return; }
  if (dot(a.q, b.q) < 0.0) { b.q = -b.q; }
  poses[i] = Pose(mix(a.pos, b.pos, U.t), mix(a.coat, b.coat, U.t), normalize(mix(a.q, b.q, U.t)));
}
