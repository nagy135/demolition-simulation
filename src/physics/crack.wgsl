const CHIPS = 1.0;
const SPRAY = 0.8; // how much of the speed of a charge its splinters keep
const HITS = 128u;
struct Hit { joules: atomic<u32>, who: atomic<u32>, at: atomic<u32> } // who: loudness of the loudest one << 18 | its number; at: place in quarter metres
struct Stats { energy: atomic<u32>, crack: atomic<u32>, glass: atomic<u32>, broken: atomic<u32>, wx: atomic<u32>, wy: atomic<u32>, wz: atomic<u32>, w: atomic<u32>, wood: atomic<u32>, metal: atomic<u32>, a: u32, b: u32, hits: array<Hit, HITS> }
@group(0) @binding(4) var<storage, read_write> kin: array<Kin>;
@group(0) @binding(5) var<storage, read> bondS: array<BondS>;
@group(0) @binding(6) var<storage, read_write> bondD: array<BondD>;
@group(0) @binding(7) var<storage, read> slots: array<Slot>;
@group(0) @binding(8) var<storage, read> points: array<vec4f>;
@group(0) @binding(9) var<storage, read_write> emitters: Emitters;
@group(0) @binding(10) var<storage, read_write> stats: Stats;
@group(0) @binding(11) var<storage, read> live: Live;
@group(0) @binding(12) var<storage, read_write> emitInfo: array<u32>;
struct Live { x: u32, y: u32, z: u32, count: u32, id: array<u32> }

/// dust, and `chips` splinters of a stuff
fn emit(pos: vec3f, mass: f32, vel: vec3f, radius: f32, stuff: u32, chips: f32, seed: u32) {
  let k = atomicAdd(&emitters.count, 1u);
  if (k < arrayLength(&emitters.e)) { emitters.e[k] = Emit(pos, mass, vel, radius); emitInfo[k] = stuff | (u32(clamp(chips, 0.0, 60.0) + rand(seed)) << 8u); }
}

/// so many square metres of a stuff have just been torn
fn heard(stuff: u32, area: f32) {
  let kind = stuffs[stuff].b.z;
  if (kind < 0.5) { atomicAdd(&stats.crack, u32(area * 1e3) + 1u); }
  else if (kind < 1.5) { atomicAdd(&stats.glass, u32(area * 1e4) + 1u); }
  else if (((WOODS >> stuff) & 1u) != 0u) { atomicAdd(&stats.wood, u32(area * 1e4) + 1u); }
  else { atomicAdd(&stats.metal, u32(area * 1e4) + 1u); }
}

/// Turns the load each bond has just carried into stresses, and cracks it where the material can't take them.
@compute @workgroup_size(64)
fn crack(@builtin(global_invocation_id) g: vec3u, @builtin(num_workgroups) w: vec3u) {
  let i = g.x + g.y * w.x * 64u;
  if (i >= P.bonds) { return; }
  var U = bondD[i];
  if (U.l.w > 1.5) { return; }
  let S = bondS[i];
  if (dyn[S.id.x].x.w < 0.0) { return; } // not there yet
  let M = stuffs[S.id.z & 255u];
  let joint = (S.id.z & 256u) != 0u;
  let rnd = f32(S.id.z >> 16u) / 65535.0;
  let a = S.id.x;
  let b = S.id.y;
  // fragments that hold on to each other are not torn apart by what sets them free
  let blown = select(max(select(0.0, 1.0, stat[a].blast.w <= P.time), select(0.0, 1.0, stat[b].blast.w <= P.time)), 0.0, stat[a].e.w > 0.0);
  let area = S.n.w;
  let n = S.n.xyz;
  let D = dyn[a];
  let O = dyn[b];
  let c = bondC(S, D, O);
  let pl = law(S, U, c.l, c.m);
  let N = -dot(pl.f, n) / area; // tension
  let sh = length(pl.f - n * dot(pl.f, n)) / area;
  let bend = 3.0 * abs(pl.m.y) / (area * S.rb.w) + 3.0 * abs(pl.m.z) / (area * S.ra.w);
  let twist = 2.0 * abs(pl.m.x) / (area * (S.ra.w + S.rb.w));
  let vary = 0.75 + 0.5 * rnd;
  let ft = select(M.a.x, M.b.w, joint) * vary;
  let fs = select(M.a.y, M.b.w * 1.3, joint) * vary;
  // reinforcement and arching carry bending well beyond the plain material
  var r = max(max((max(N, 0.0) + 0.45 * max(bend + min(N, 0.0), 0.0)) / ft, (sh + 0.7 * twist) / (fs + 0.7 * max(-N, 0.0))), max(-N, 0.0) / (M.a.z * vary));

  if (P.fracture == 0.0 || P.quiet > 0.0) {
    // whoever designed the building made every joint fit for the load it carries at rest
    bondD[i].oa.w = min(max(U.oa.w * 0.97, r), 4.0);
    return;
  }
  r /= max(1.0, U.oa.w * 1.7);

  let state = U.l.w;
  if (state < 0.5) {
    U.ol.w = max(U.ol.w + (r - 1.0) * P.h * 90.0, 0.0);
    if (blown > 0.5 || U.ol.w > 1.0) {
      let holds = M.a.w > 0.0 && blown < 0.5 && !(joint && rnd < 0.4) && r < 6.0;
      U.l.w = select(2.0, 1.0, holds);
      U.ol.w = 0.0;
      if (holds) { U.l = vec4f(U.l.xyz * 0.6, 1.0); U.m = vec4f(U.m.xyz * 0.4, 0.0); }
      let pa = dyn[a].x.xyz + rot(dyn[a].q, S.ra.xyz);
      let vel = 0.5 * (kin[a].v.xyz + kin[b].v.xyz);
      let kind = M.b.z;
      heard(S.id.z & 255u, area);
      if (kind > 0.5 && kind < 1.5) {
        kin[a].extra.y = 1.0;
        kin[b].extra.y = 1.0;
      }
      atomicAdd(&stats.broken, 1u);
      // a wall that merely cracks stays clean; it is the tearing and rubbing in motion that makes the cloud
      let dust = M.b.y * area * (mix(0.015, 0.15, smoothstep(0.5, 6.0, length(vel))) + 2.4 * blown);
      let bits = area * select(select(5.0, 50.0, kind > 0.5 && kind < 1.5), 0.6, kind > 1.5) * (1.0 + 7.0 * blown) * CHIPS;
      if (dust > 0.001 || bits > 0.0) {
        let q = vec3f(rand(i), rand(i + 71717u), rand(i + 91813u)) * 2.0 - 1.0;
        let push = n * select(-1.0, 1.0, rnd > 0.5) * 1.5 + q * 1.5 + blown * (stat[a].blast.xyz + stat[b].blast.xyz) * SPRAY;
        emit(pa, dust, vel + push, 0.35 + 0.5 * S.ra.w, S.id.z & 255u, bits, i + P.step * 31u);
      }
      let ca = min(0.3, area) * clamp(M.b.y * 4.0, 0.0, 1.0); // wood that snaps makes little dust, a hook none
      kin[a].extra.x = min(1.0, kin[a].extra.x + ca);
      kin[b].extra.x = min(1.0, kin[b].extra.x + ca);
    }
  } else {
    // plastic flow: what exceeds the yield load becomes permanent opening
    let e = c.l - U.ol.xyz;
    let th = c.m - U.oa.xyz;
    let L = length(e);
    let A = length(th);
    let el = 0.004;
    let ea = 0.02;
    if (L > el) { let s = e * (1.0 - el / L); U.ol = vec4f(U.ol.xyz + s, U.ol.w); U.m.w += length(s); }
    if (A > ea) { let s = th * (1.0 - ea / A); U.oa = vec4f(U.oa.xyz + s, U.oa.w); U.m.w += length(s) * 0.12; }
    if (U.m.w > max(M.b.x, 0.0) * (0.35 + 1.3 * rnd) || blown > 0.5) {
      U.l.w = 2.0;
      atomicAdd(&stats.broken, 1u);
      heard(S.id.z & 255u, area);
      let pa = D.x.xyz + rot(D.q, S.ra.xyz);
      emit(pa, M.b.y * area * 0.15, 0.5 * (kin[a].v.xyz + kin[b].v.xyz), 0.4, S.id.z & 255u, area * 5.0 * CHIPS, i + P.step * 17u);
    }
  }
  bondD[i] = U;
}

/// Energy lost where things hit each other, as sound and dust. Runs before velocities are updated.
@compute @workgroup_size(64)
fn impact(@builtin(global_invocation_id) g: vec3u) {
  if (g.x >= live.count) { return; }
  let i = live.id[g.x];
  let s = slots[i];
  let o = idOf(s.r.w);
  if (o == NONE) { return; }
  let N = -dot(s.l.xyz, s.n.xyz);
  if (N <= 0.0) { return; }
  let pt = points[i >> 1u];
  let a = idOf(pt.w);
  let A = dyn[a];
  let r = rot(A.q, pt.xyz);
  let p = A.x.xyz + r;
  let n = rot(dyn[o].q, s.n.xyz);
  let va = kin[a].v.xyz + cross(kin[a].w.xyz, r);
  let vo = kin[o].v.xyz + cross(kin[o].w.xyz, p - dyn[o].x.xyz);
  let hit = -dot(va - vo, n);
  if (hit < 0.8) { return; }
  let E = min(0.5 * N * P.h * hit, 0.25 * A.x.w * hit * hit); // joules
  let kJ = E * 0.001;
  // It sounds like the lighter of the two; what stands on the ground is as heavy as the earth.
  let ma = select(A.x.w, 1e9, A.x.w <= 0.0);
  let mo = select(dyn[o].x.w, 1e9, dyn[o].x.w <= 0.0);
  // A tile pinched in the heap takes great forces and trembles without going anywhere. No blow is worth more than the
  // speed with which the two have really been coming together for the last tenth of a second.
  let pace = length(kin[a].last.xyz - kin[o].last.xyz);
  let loud = min(E, 1.2 * min(ma, mo) * pace * pace) * smoothstep(0.35, 1.2, pace);
  let k = u32(loud * 0.01 + rand(i * 7u + P.step));
  if (k > 0u) {
    atomicAdd(&stats.energy, k);
    let c = vec3u(clamp(p + vec3f(512, 0, 512), vec3f(0), vec3f(1023)));
    let q = min(k, 4096u);
    atomicAdd(&stats.wx, c.x * q / 16u);
    atomicAdd(&stats.wy, c.y * q / 16u);
    atomicAdd(&stats.wz, c.z * q / 16u);
    atomicAdd(&stats.w, q);
  }
  if (loud > 1.0) {
    let who = select(o, a, ma <= mo);
    let cell = hash(who) % HITS;
    atomicAdd(&stats.hits[cell].joules, u32(loud));
    let key = (u32(clamp(log2(loud) * 8.0, 0.0, 255.0)) << 18u) | who;
    if (atomicMax(&stats.hits[cell].who, key) < key) {
      let c = vec3u(clamp(p * 4.0 + vec3f(1024, 64, 1024), vec3f(0), vec3f(2047, 1023, 2047)));
      atomicStore(&stats.hits[cell].at, c.x | (c.y << 11u) | (c.z << 21u));
    }
  }
  let M = stuffs[stat[a].b.z];
  let dust = E * 6e-6 * M.b.y;
  let chance = min(1.0, dust / 0.08);
  if (rand(i * 13u + P.step * 977u) < chance) {
    let q = vec3f(rand(i + P.step), rand(i + 7u * P.step), rand(i + 31u * P.step)) * 2.0 - 1.0;
    emit(p, dust / chance, vo + (n + q * 0.8) * min(hit * 0.35, 6.0), 0.4 + 0.3 * stat[a].i0.w, stat[a].b.z, 0.3 * CHIPS, i + P.step * 13u);
  }
  kin[a].extra.x = min(1.0, kin[a].extra.x + kJ * 2.0 / max(A.x.w * 0.02, 0.2));
}
