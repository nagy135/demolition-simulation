@group(0) @binding(7) var<storage, read> slots: array<Slot>;
@group(0) @binding(8) var<storage, read> points: array<vec4f>;
@group(0) @binding(9) var<storage, read_write> links: array<atomic<u32>>;
@group(0) @binding(10) var<storage, read_write> live: Live;
struct Live { x: atomic<u32>, y: u32, z: u32, count: atomic<u32>, id: array<u32> }

// links: per body the head of the chain of contacts of its own corners, per body the head of the chain of contacts on
// its faces, then for every slot the next one in both chains.

@compute @workgroup_size(256)
fn clearLinks(@builtin(global_invocation_id) g: vec3u) {
  if (g.x < P.count * 2u) { atomicStore(&links[g.x], NONE); }
  if (g.x == 0u) { atomicStore(&live.x, 0u); live.y = 1u; live.z = 1u; atomicStore(&live.count, 0u); }
}

@compute @workgroup_size(256)
fn link(@builtin(global_invocation_id) g: vec3u, @builtin(num_workgroups) w: vec3u) {
  let i = g.x + g.y * w.x * 256u;
  if (i >= P.slots) { return; }
  let r = slots[i].r.w;
  if (r < 0.0) { return; }
  let k = atomicAdd(&live.count, 1u);
  live.id[k] = i;
  if (k % 64u == 0u) { atomicAdd(&live.x, 1u); }
  let a = idOf(points[i >> 1u].w);
  let base = P.count * 2u + i * 2u;
  atomicStore(&links[base], atomicExchange(&links[a], i));
  let q = idOf(r);
  if (q == 0u) { return; }
  atomicStore(&links[base + 1u], atomicExchange(&links[P.count + q], i));
}
