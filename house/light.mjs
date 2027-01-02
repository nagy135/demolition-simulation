// node house/light.mjs [day,evening,dusk] [threads]: works out the daylight inside the house and writes public/light/*.bin. Run it again after
// walls, windows or large furniture have changed. Rays go from every point of the grids of src/light.ts in all directions;
// what they meet is lit by sun, sky, lamps and by the light found in the round before. Four rounds.
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { gzipSync } from 'node:zlib';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const RAYS = [96, 128, 192, 448], ROUNDS = RAYS.length; // the last round decides how even the light is
const GROUND = [0.2, 0.185, 0.16];
const float = (v) => (v < 1024 ? 0 : 2 ** ((v >> 10) - 15) * (1 + (v & 1023) / 1024));

if (isMainThread) await main(); else work();

async function main() {
  process.chdir(new URL('..', import.meta.url).pathname);
  const t0 = Date.now(), say = (s) => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6) + ' s', s);
  const bundle = async (code) => { const r = await build({ stdin: { contents: code, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, platform: 'node', format: 'esm', tsconfigRaw: '{}' }); return import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64')); };
  const { parts, garageDoor, ROOMS, CELL, TABLE, MAT, LAMPS } = await bundle(`export { build as parts, garageDoor } from './house/model'; export * from './src/light'; export { TABLE } from './house/materials.js'; export { MAT } from './src/contracts'; export { LAMPS } from './house/lamps.js'`);
  // triangles of the buildings: corners, what they reflect, what they give off
  const tris = [], base = {}; for (const k in MAT) base[MAT[k]] = (TABLE[k] ?? TABLE.CONCRETE).slice(4, 7);
  const linear = (v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  let count = 0; const list = []; // without the shut door of the garage: that is lit through the open one
  for (const { mesh, around, name, far } of parts(1)) { if (around || far || /lawn|aviary|hut|garageDoor/.test(name)) continue; list.push(mesh); count += mesh.ni / 3; }
  { const open = garageDoor(1); list.push(open); count += open.ni / 3; }
  const shared = (n, T = Float32Array) => new T(new SharedArrayBuffer(n * T.BYTES_PER_ELEMENT)), P = shared(count * 9), C = shared(count * 6), two = shared(count, Uint8Array);
  let n = 0;
  for (const m of list) for (let i = 0; i < m.ni; i += 3) {
    const o = m.idx[i] * 8, mat = m.u[o + 5] & 255; if (mat === MAT.GLASS) continue;
    let far = false; for (let k = 0; k < 3; k++) { const v = m.idx[i + k] * 8; for (let c = 0; c < 3; c++) P[n * 9 + k * 3 + c] = m.f[v + c]; }
    if (P[n * 9 + 2] > 14 || P[n * 9 + 2] < -20) far = true; if (far) continue;
    const t = m.u[o + 6]; for (let c = 0; c < 3; c++) { const l = linear((t >> (c * 8)) & 255); C[n * 6 + c] = Math.min(0.9, l * base[mat][c]); C[n * 6 + 3 + c] = mat === MAT.GLOW ? l : 0; }
    two[n] = (m.u[o + 5] >> 8) & 2; n++;
  }
  say(`${n} triangles`);
  const tree = grow(P, n, shared); say(`${tree.nodes} boxes`);
  const total = ROOMS.reduce((s, r) => s + r.n[0] * r.n[1] * r.n[2], 0), skies = JSON.parse(readFileSync('public/sky/index.json', 'utf8'));
  // colour (3) and the way it comes from (3), then how much of what surrounds the point is the inside of something
  const field = shared(total * 7), next = shared(total * 7);
  const threads = Math.max(1, +process.argv[3] || Math.min(10, cpus().length - 3)), pool = Array.from({ length: threads }, () => new Worker(new URL(import.meta.url), { workerData: { P, C, two, N: tree.N, I: tree.I, field, next, ROOMS, CELL } }));
  const run = (job) => { let at = 0; const step = 200; return Promise.all(pool.map((w) => new Promise((done, fail) => { const give = () => { if (at >= total) { w.off('message', give); w.off('error', fail); return done(); } w.postMessage({ ...job, from: at, to: Math.min(total, at + step) }); at += step; }; w.on('message', give); w.once('error', fail); give(); }))); };
  mkdirSync('public/light', { recursive: true });
  // the sky, how far it is turned, and what else shines. The page turns its sun to 30 degrees; the demolition leaves its evening sky as it is
  const turnTo = (id, want) => { const [x, , z] = skies.find((s) => s.id === id).sun; return Math.atan2(x, z) - (want * Math.PI) / 180; };
  const faint = (f) => LAMPS.filter((l) => l.day).map((l) => ({ ...l, power: l.power * f }));
  const lights = [
    { name: 'day', sky: 'kloofendal_48d_partly_cloudy_puresky', turn: turnTo('kloofendal_48d_partly_cloudy_puresky', 30), sun: 1, glow: 0.35, lamps: faint(0.035) },
    { name: 'evening', sky: 'belfast_sunset_puresky', turn: -1.33, sun: 0, glow: 0, lamps: LAMPS },
    { name: 'dusk', sky: 'belfast_sunset_puresky', turn: 0, sun: 1, glow: 0.8, lamps: faint(0.09) },
  ];
  // which neighbours to the right, above and in front can be seen from a point
  const sees = shared(total, Uint8Array); for (const w of pool) w.postMessage({ sees }); await run({ look: true });
  for (const l of lights) {
    if (process.argv[2] && !process.argv[2].split(',').includes(l.name)) continue;
    const info = skies.find((s) => s.id === l.sky), raw = readFileSync(`public/sky/${l.sky}.bin`), sky = shared(info.width * info.height * 3), h16 = new Uint16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
    for (let i = 0; i < info.width * info.height; i++) for (let k = 0; k < 3; k++) sky[i * 3 + k] = float(h16[i * 4 + k]);
    const c = Math.cos(-l.turn), s = Math.sin(-l.turn), [x, y, z] = info.sun, sun = [c * x + s * z, y, -s * x + c * z];
    field.fill(0); const sum = new Float32Array(total * 7);
    for (let r = 0; r < ROUNDS; r++) {
      await run({ sky, w: info.width, h: info.height, rows: info.rows, turn: l.turn, sun, sunColor: info.sunColor.map((v) => v * l.sun), glow: l.glow, lamps: l.lamps, round: r });
      field.set(next); if (r === ROUNDS - 1) sum.set(next);
    }
    // points inside walls and furniture take what their neighbours have, and count little
    const good = new Float32Array(total); for (let i = 0; i < total; i++) good[i] = sum[i * 7 + 6] < 0.22 ? 1 : 0;
    let o = 0; for (const { n: [nx, ny, nz] } of ROOMS) {
      // evens out what chance left, among points that see each other
      for (let pass = 0; pass < 3; pass++) { const had = sum.slice(o * 7, (o + nx * ny * nz) * 7), step = [1, nx, nx * ny]; for (let i = 0; i < nx * ny * nz; i++) { if (!good[o + i]) continue; const at = [i % nx, Math.floor(i / nx) % ny, Math.floor(i / nx / ny)]; let w = 2; const m = new Float32Array(6); for (let k = 0; k < 6; k++) m[k] = 2 * had[i * 7 + k]; for (let a = 0; a < 3; a++) for (const e of [-1, 1]) { const q = at[a] + e, j = i + e * step[a]; if (q < 0 || q >= [nx, ny, nz][a] || !good[o + j] || !(sees[o + Math.min(i, j)] & (1 << a))) continue; w++; for (let k = 0; k < 6; k++) m[k] += had[j * 7 + k]; } for (let k = 0; k < 6; k++) sum[(o + i) * 7 + k] = m[k] / w; } }
      for (let pass = 0; pass < 3; pass++) { const had = good.slice(); for (let i = 0; i < nx * ny * nz; i++) { if (had[o + i]) continue; const X = i % nx, Y = Math.floor(i / nx) % ny, Z = Math.floor(i / nx / ny); let w = 0; const m = new Float32Array(6); for (const [a, b, d] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const p = X + a, q = Y + b, t = Z + d; if (p < 0 || q < 0 || t < 0 || p >= nx || q >= ny || t >= nz) continue; const j = o + (t * ny + q) * nx + p; if (!had[j]) continue; w++; for (let k = 0; k < 6; k++) m[k] += sum[j * 7 + k]; } if (w) { for (let k = 0; k < 6; k++) sum[(o + i) * 7 + k] = m[k] / w; good[o + i] = 0.05; } } }
      o += nx * ny * nz;
    }
    // red's and green's share, brightness as a logarithm in two bytes with the way it comes from, how much the point counts
    const lum = (i) => sum[i] * 0.2126 + sum[i + 1] * 0.7152 + sum[i + 2] * 0.0722, sorted = [], out = new Uint8Array(total * 8), byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
    for (let i = 0; i < total; i++) {
      const o = i * 7, L = Math.max(1e-6, lum(o)), all = sum[o] + sum[o + 1] + sum[o + 2] || 1, e = Math.max(0, Math.min(65535, Math.round(((Math.log2(L) + 13) / 16) * 65535))); if (good[i]) sorted.push(L);
      out.set([byte(sum[o] / all), byte(sum[o + 1] / all), e >> 8, byte(good[i])], i * 4); out.set([0, 1, 2].map((k) => byte(Math.max(-1, Math.min(1, sum[o + 3 + k] / L)) * 0.5 + 0.5)), (total + i) * 4); out[(total + i) * 4 + 3] = e & 255;
    }
    sorted.sort((a, b) => a - b);
    const zip = gzipSync(out, { level: 9 }); writeFileSync(`public/light/${l.name}.bin`, zip); say(`${l.name}: ${(zip.length / 1024).toFixed(0)} KB, brightest ${sorted.at(-1).toFixed(2)}, middle ${sorted[sorted.length >> 1].toFixed(3)}, inside something ${(100 * good.filter((g) => g < 1).length / total).toFixed(0)} %`);
  }
  for (const w of pool) w.terminate();
}

/** Boxes within boxes around the triangles: 8 numbers each, lower corner, upper corner, first child or triangle, how many triangles. */
function grow(P, n, shared) {
  const mid = new Float32Array(n * 3), lo = new Float32Array(n * 3), hi = new Float32Array(n * 3), I = shared(n, Uint32Array), N = shared(n * 2 * 8);
  for (let i = 0; i < n; i++) { I[i] = i; for (let c = 0; c < 3; c++) { const a = P[i * 9 + c], b = P[i * 9 + 3 + c], d = P[i * 9 + 6 + c]; lo[i * 3 + c] = Math.min(a, b, d); hi[i * 3 + c] = Math.max(a, b, d); mid[i * 3 + c] = (lo[i * 3 + c] + hi[i * 3 + c]) / 2; } }
  let nodes = 1; const todo = [[0, 0, n]], B = 12;
  while (todo.length) {
    const [k, from, to] = todo.pop(), o = k * 8, a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9], ma = [1e9, 1e9, 1e9], mb = [-1e9, -1e9, -1e9];
    for (let i = from; i < to; i++) { const t = I[i] * 3; for (let c = 0; c < 3; c++) { a[c] = Math.min(a[c], lo[t + c]); b[c] = Math.max(b[c], hi[t + c]); ma[c] = Math.min(ma[c], mid[t + c]); mb[c] = Math.max(mb[c], mid[t + c]); } }
    for (let c = 0; c < 3; c++) { N[o + c] = a[c] - 1e-5; N[o + 3 + c] = b[c] + 1e-5; }
    let best = Infinity, axis = -1, cut = 0; const size = to - from;
    if (size > 4) for (let c = 0; c < 3; c++) {
      if (mb[c] - ma[c] < 1e-6) continue; const s = B / (mb[c] - ma[c]) * 0.9999, cnt = new Uint32Array(B), L = Array.from({ length: B }, () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]);
      for (let i = from; i < to; i++) { const t = I[i] * 3, q = Math.floor((mid[t + c] - ma[c]) * s), l = L[q]; cnt[q]++; for (let d = 0; d < 3; d++) { if (lo[t + d] < l[d]) l[d] = lo[t + d]; if (hi[t + d] > l[d + 3]) l[d + 3] = hi[t + d]; } }
      const area = (l) => { const x = l[3] - l[0], y = l[4] - l[1], z = l[5] - l[2]; return x < 0 ? 0 : x * y + y * z + z * x; }, join = (p, q) => [0, 1, 2, 3, 4, 5].map((d) => (d < 3 ? Math.min(p[d], q[d]) : Math.max(p[d], q[d])));
      const right = []; let r = L[B - 1], m = cnt[B - 1]; for (let q = B - 2; q >= 0; q--) { right[q] = area(r) * m; r = join(r, L[q]); m += cnt[q]; }
      let l = L[0]; m = cnt[0]; for (let q = 0; q < B - 1; q++) { const cost = area(l) * m + right[q]; if (m && m < size && cost < best) { best = cost; axis = c; cut = ma[c] + (q + 1) / s; } l = join(l, L[q + 1]); m += cnt[q + 1]; }
    }
    if (axis < 0) { N[o + 6] = from; N[o + 7] = size; continue; }
    let i = from, j = to - 1; while (i <= j) { if (mid[I[i] * 3 + axis] < cut) i++; else { const t = I[i]; I[i] = I[j]; I[j] = t; j--; } }
    if (i === from || i === to) i = (from + to) >> 1;
    N[o + 6] = nodes; N[o + 7] = 0; todo.push([nodes, from, i], [nodes + 1, i, to]); nodes += 2;
  }
  return { N, I, nodes };
}

function work() {
  const { P, C, two, N, I, field, next, ROOMS, CELL } = workerData, stack = new Uint32Array(64), hit = { t: 0, tri: -1, back: false };
  const trace = (ox, oy, oz, dx, dy, dz, far, any) => {
    const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let best = far, tri = -1, top = 0; stack[top++] = 0;
    while (top) {
      const o = stack[--top] * 8, count = N[o + 7];
      if (count) {
        for (let k = N[o + 6], e = k + count; k < e; k++) {
          const t = I[k], a = t * 9, ex = P[a + 3] - P[a], ey = P[a + 4] - P[a + 1], ez = P[a + 5] - P[a + 2], fx = P[a + 6] - P[a], fy = P[a + 7] - P[a + 1], fz = P[a + 8] - P[a + 2];
          const px = dy * fz - dz * fy, py = dz * fx - dx * fz, pz = dx * fy - dy * fx, det = ex * px + ey * py + ez * pz; if (det > -1e-12 && det < 1e-12) continue;
          const inv = 1 / det, sx = ox - P[a], sy = oy - P[a + 1], sz = oz - P[a + 2], u = (sx * px + sy * py + sz * pz) * inv; if (u < 0 || u > 1) continue;
          const qx = sy * ez - sz * ey, qy = sz * ex - sx * ez, qz = sx * ey - sy * ex, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue;
          const d = (fx * qx + fy * qy + fz * qz) * inv; if (d > 1e-4 && d < best) { best = d; tri = t; hit.back = det < 0; if (any) return true; }
        }
        continue;
      }
      // the nearer child first
      const l = N[o + 6]; let near = -1, nt = Infinity, other = -1, ot = Infinity;
      for (let c = 0; c < 2; c++) {
        const q = (l + c) * 8, x0 = (N[q] - ox) * ix, x1 = (N[q + 3] - ox) * ix, y0 = (N[q + 1] - oy) * iy, y1 = (N[q + 4] - oy) * iy, z0 = (N[q + 2] - oz) * iz, z1 = (N[q + 5] - oz) * iz;
        const a = Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), 0), b = Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), best);
        if (a <= b) { if (a < nt) { other = near; ot = nt; near = l + c; nt = a; } else { other = l + c; ot = a; } }
      }
      if (other >= 0) stack[top++] = other; if (near >= 0) stack[top++] = near;
    }
    hit.t = best; hit.tri = tri; return tri >= 0;
  };
  const starts = []; let sum = 0; for (const r of ROOMS) { starts.push(sum); sum += r.n[0] * r.n[1] * r.n[2]; }
  const E = [0, 0, 0];
  /** light arriving on a surface, over pi, as the shaders read it */
  const arriving = (x, y, z, nx, ny, nz) => {
    E[0] = E[1] = E[2] = 0; const r = ROOMS.findIndex((q) => x > q.lo[0] && y > q.lo[1] && z > q.lo[2] && x < q.lo[0] + (q.n[0] - 1) * CELL && y < q.lo[1] + (q.n[1] - 1) * CELL && z < q.lo[2] + (q.n[2] - 1) * CELL); if (r < 0) return false;
    const q = ROOMS[r], gx = (x - q.lo[0]) / CELL, gy = (y - q.lo[1]) / CELL, gz = (z - q.lo[2]) / CELL, X = Math.floor(gx), Y = Math.floor(gy), Z = Math.floor(gz); let w = 0, vx = 0, vy = 0, vz = 0;
    for (let k = 0; k < 8; k++) {
      const a = k & 1, b = (k >> 1) & 1, c = k >> 2, o = (starts[r] + ((Z + c) * q.n[1] + Y + b) * q.n[0] + X + a) * 7, side = ((X + a - gx) * nx + (Y + b - gy) * ny + (Z + c - gz) * nz) * CELL;
      let m = (a ? gx - X : 1 - gx + X) * (b ? gy - Y : 1 - gy + Y) * (c ? gz - Z : 1 - gz + Z) + 0.001; m *= side > 0.02 ? 1 : side < -0.02 ? 0.001 : 0.1; if (field[o + 6] > 0.22) m *= 0.02;
      w += m; for (let i = 0; i < 3; i++) E[i] += field[o + i] * m; vx += field[o + 3] * m; vy += field[o + 4] * m; vz += field[o + 5] * m;
    }
    for (let i = 0; i < 3; i++) E[i] /= w; const L = Math.max(1e-6, E[0] * 0.2126 + E[1] * 0.7152 + E[2] * 0.0722) * w; vx /= L; vy /= L; vz /= L;
    const l = Math.min(0.98, Math.hypot(vx, vy, vz)) || 1e-6, s = Math.hypot(vx, vy, vz) || 1, t = 0.5 + 0.5 * (vx * nx + vy * ny + vz * nz) / s, p = 1 + 2 * l, a = (1 - l) / (1 + l), f = a + (1 - a) * (p + 1) * t ** p;
    for (let i = 0; i < 3; i++) E[i] *= f; return true;
  };
  let sees; const place = (i) => { let r = ROOMS.length - 1; while (starts[r] > i) r--; const q = ROOMS[r], j = i - starts[r]; return [j % q.n[0], Math.floor(j / q.n[0]) % q.n[1], Math.floor(j / q.n[0] / q.n[1])].map((v, k) => q.lo[k] + v * CELL); };
  parentPort.on('message', (job) => {
    if (job.sees) { sees = job.sees; return; }
    if (job.look) { for (let i = job.from; i < job.to; i++) { const [x, y, z] = place(i); let m = 0; for (let a = 0; a < 3; a++) if (!trace(x, y, z, a ? 1e-7 : 1, a === 1 ? 1 : 1e-7, a === 2 ? 1 : 1e-7, CELL, true)) m |= 1 << a; sees[i] = m; } return parentPort.postMessage(1); }
    const { sky, w, h, rows, turn, sun, sunColor, glow, lamps, round } = job, rays = RAYS[round], H = h / rows, ct = Math.cos(turn), st = Math.sin(turn), L = [0, 0, 0];
    const above = (dx, dy, dz) => { if (dy <= 0) { L[0] = GROUND[0]; L[1] = GROUND[1]; L[2] = GROUND[2]; return; } const X = ct * dx + st * dz, Z = -st * dx + ct * dz, x = Math.min(w - 1, Math.floor((Math.atan2(X, -Z) / (2 * Math.PI) + 0.5) * w)), y = Math.min(h - 1, Math.floor((Math.acos(Math.min(1, dy)) / Math.PI) * H)), o = (y * w + x) * 3; L[0] = sky[o]; L[1] = sky[o + 1]; L[2] = sky[o + 2]; };
    let mean = [0, 0, 0]; for (let i = 0; i < 400; i++) { const y = (i + 0.5) / 400, a = i * 2.399963, s = Math.sqrt(1 - y * y); above(s * Math.cos(a), y, s * Math.sin(a)); for (let c = 0; c < 3; c++) mean[c] += L[c] / 400; }
    let seed = (job.from + 1) * 7919 + round * 104729; const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 0) / 4294967296; };
    for (let i = job.from; i < job.to; i++) {
      let r = ROOMS.length - 1; while (starts[r] > i) r--; const q = ROOMS[r], j = i - starts[r], x = q.lo[0] + (j % q.n[0]) * CELL, y = q.lo[1] + (Math.floor(j / q.n[0]) % q.n[1]) * CELL, z = q.lo[2] + Math.floor(j / q.n[0] / q.n[1]) * CELL;
      const c = [0, 0, 0], v = [0, 0, 0], turnBy = random() * 6.2832, shift = random(); let inside = 0;
      for (let k = 0; k < rays; k++) {
        const dy = 1 - (2 * (k + shift)) / rays, s = Math.sqrt(Math.max(0, 1 - dy * dy)), a = turnBy + k * 2.399963, dx = s * Math.cos(a), dz = s * Math.sin(a);
        if (!trace(x, y, z, dx, dy, dz, 200, false)) above(dx, dy, dz);
        else {
          const t = hit.tri, d = hit.t, o = t * 9; if (hit.back && !two[t]) { inside++; L[0] = L[1] = L[2] = 0; }
          else {
            let nx = (P[o + 4] - P[o + 1]) * (P[o + 8] - P[o + 2]) - (P[o + 5] - P[o + 2]) * (P[o + 7] - P[o + 1]), ny = (P[o + 5] - P[o + 2]) * (P[o + 6] - P[o]) - (P[o + 3] - P[o]) * (P[o + 8] - P[o + 2]), nz = (P[o + 3] - P[o]) * (P[o + 7] - P[o + 1]) - (P[o + 4] - P[o + 1]) * (P[o + 6] - P[o]);
            const l = (nx * dx + ny * dy + nz * dz > 0 ? -1 : 1) / Math.hypot(nx, ny, nz); nx *= l; ny *= l; nz *= l;
            const X = x + dx * d + nx * 2e-3, Y = y + dy * d + ny * 2e-3, Z = z + dz * d + nz * 2e-3, e = [0, 0, 0];
            if (arriving(X, Y, Z, nx, ny, nz)) { e[0] = E[0]; e[1] = E[1]; e[2] = E[2]; } else { const o2 = 0.32 + 0.18 * ny; for (let b = 0; b < 3; b++) e[b] = mean[b] * o2; }
            const nl = nx * sun[0] + ny * sun[1] + nz * sun[2]; if (nl > 0 && sunColor[0] > 0 && !trace(X, Y, Z, sun[0], sun[1], sun[2], 100, true)) for (let b = 0; b < 3; b++) e[b] += sunColor[b] * nl / Math.PI;
            for (const m of lamps) { const ax = m.at[0] - X, ay = m.at[1] - Y, az = m.at[2] - Z, d2 = ax * ax + ay * ay + az * az, R2 = m.reach * m.reach; if (d2 > R2) continue; const len = Math.sqrt(d2), cos = (nx * ax + ny * ay + nz * az) / len; if (cos <= 0) continue; if (trace(X, Y, Z, ax / len, ay / len, az / len, len - 0.12, true)) continue; const f = (1 - d2 / R2) ** 2 / (d2 + 0.25) * cos * m.power; for (let b = 0; b < 3; b++) e[b] += m.color[b] * f; }
            for (let b = 0; b < 3; b++) L[b] = C[t * 6 + b] * e[b] + C[t * 6 + 3 + b] * glow;
          }
        }
        const g = L[0] * 0.2126 + L[1] * 0.7152 + L[2] * 0.0722; for (let b = 0; b < 3; b++) c[b] += L[b]; v[0] += g * dx; v[1] += g * dy; v[2] += g * dz;
      }
      for (let b = 0; b < 3; b++) { c[b] /= rays; v[b] /= rays; }
      // lamps themselves, seen from here: a quarter of what a surface facing them would get, and the way they are
      for (const m of lamps) { const ax = m.at[0] - x, ay = m.at[1] - y, az = m.at[2] - z, d2 = ax * ax + ay * ay + az * az, R2 = m.reach * m.reach; if (d2 > R2) continue; const len = Math.sqrt(d2); if (len > 0.15 && trace(x, y, z, ax / len, ay / len, az / len, len - 0.12, true)) continue; const f = (1 - d2 / R2) ** 2 / (d2 + 0.25) * m.power / 4; let g = 0; for (let b = 0; b < 3; b++) { c[b] += m.color[b] * f; g += m.color[b] * f * [0.2126, 0.7152, 0.0722][b]; } if (len > 0.01) { v[0] += g * ax / len; v[1] += g * ay / len; v[2] += g * az / len; } }
      next.set([...c, ...v, inside / rays], i * 7);
    }
    parentPort.postMessage(1);
  });
}
