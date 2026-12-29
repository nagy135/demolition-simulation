@group(0) @binding(7) var<storage, read> slots: array<Slot>;
@group(0) @binding(8) var<storage, read> busy: array<vec2u>;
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

@compute @workgroup_size(64)
fn link(@builtin(global_invocation_id) g: vec3u) {
  let a = g.x;
  if (a >= P.count) { return; }
  let first = stat[a].r.x * 2u;
  let mask = busy[a];
  for (var h = 0u; h < 2u; h++) {
    var m = mask[h];
    while (m != 0u) {
      let b = countTrailingZeros(m);
      m &= m - 1u;
      let i = first + h * 32u + b;
      let k = atomicAdd(&live.count, 1u);
      live.id[k] = i;
      if (k % 64u == 0u) { atomicAdd(&live.x, 1u); }
      let base = P.count * 2u + i * 2u;
      atomicStore(&links[base], atomicExchange(&links[a], i));
      let q = idOf(slots[i].r.w);
      if (q != 0u) { atomicStore(&links[base + 1u], atomicExchange(&links[P.count + q], i)); }
    }
  }
}
