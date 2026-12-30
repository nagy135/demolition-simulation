// Draws the model: textures, sky, sun shadows, sky visibility, lamps.
import * as THREE from 'three';
import A from 'virtual:assets';
import { MAT } from '../src/contracts';
import { rng } from '../src/math';
import { DEPTH_FRAGMENT, DEPTH_VERTEX, FRAGMENT, SKY_FRAGMENT, SKY_VERTEX, VERTEX } from './shaders.js';

const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const EXPOSURE = 2.1;
export const LAMPS = 18;

async function layers(list, color, aniso) {
  const n = 512, data = new Uint8Array(n * n * 4 * list.length), c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true });
  const maps = await Promise.all(list.map((s) => createImageBitmap(new Blob([bytes(s)], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })));
  maps.forEach((m, i) => { g.drawImage(m, 0, 0, n, n); data.set(g.getImageData(0, 0, n, n).data, i * n * n * 4); m.close(); });
  const t = new THREE.DataArrayTexture(data, n, n, list.length);
  Object.assign(t, { format: THREE.RGBAFormat, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: aniso, colorSpace: color ? THREE.SRGBColorSpace : THREE.NoColorSpace, needsUpdate: true });
  return t;
}
/** Four independent cloudy patterns that repeat every 64 cells. */
function noiseVolume() {
  const n = 64, data = new Uint8Array(n * n * n * 4), random = rng(5);
  for (let c = 0; c < 4; c++) {
    const sum = new Float32Array(n * n * n);
    for (const [f, a] of [[4, 0.5], [8, 0.28], [16, 0.15], [32, 0.07]]) {
      const grid = Float32Array.from({ length: f * f * f }, random), cell = new Int32Array(n), next = new Int32Array(n), w = new Float32Array(n);
      for (let i = 0; i < n; i++) { const x = (i * f) / n, t = x - Math.floor(x); cell[i] = Math.floor(x); next[i] = (cell[i] + 1) % f; w[i] = t * t * (3 - 2 * t); }
      for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) {
        const a00 = (cell[z] * f + cell[y]) * f, a01 = (cell[z] * f + next[y]) * f, a10 = (next[z] * f + cell[y]) * f, a11 = (next[z] * f + next[y]) * f, wy = w[y], wz = w[z];
        for (let x = 0; x < n; x++, o++) { const g = (r) => grid[r + cell[x]] + (grid[r + next[x]] - grid[r + cell[x]]) * w[x], p = g(a00) + (g(a01) - g(a00)) * wy, q = g(a10) + (g(a11) - g(a10)) * wy; sum[o] += (p + (q - p) * wz) * a; }
      }
    }
    for (let i = 0; i < sum.length; i++) data[i * 4 + c] = Math.max(0, Math.min(255, ((sum[i] - 0.5) * 1.9 + 0.5) * 255));
  }
  const t = new THREE.Data3DTexture(data, n, n, n);
  Object.assign(t, { format: THREE.RGBAFormat, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, needsUpdate: true });
  return t;
}
const halves = (s) => new Uint16Array(bytes(s).buffer);
function skyMaps(s) {
  const env = new THREE.DataTexture(halves(s.levels[0]), 128, 64, THREE.RGBAFormat, THREE.HalfFloatType);
  env.mipmaps = s.levels.map((l, m) => ({ data: halves(l), width: 128 >> m, height: 64 >> m }));
  Object.assign(env, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, generateMipmaps: false, needsUpdate: true });
  const base = new THREE.DataTexture(halves(s.base), s.width, s.height, THREE.RGBAFormat, THREE.HalfFloatType);
  Object.assign(base, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, needsUpdate: true });
  return { env, base };
}
async function picture(s) {
  const t = new THREE.Texture(await createImageBitmap(new Blob([bytes(s)], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }));
  Object.assign(t, { flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, needsUpdate: true });
  return t;
}

export class Engine {
  static async create(renderer, lite) {
    const aniso = Math.min(lite ? 2 : 8, renderer.capabilities.getMaxAnisotropy());
    const [colors, normals, detailDay, detailEve] = await Promise.all([layers(A.colors, true, aniso), layers(A.normals, false, aniso), picture(A.day.detail), picture(A.evening.detail)]);
    return new Engine(renderer, lite, { colors, normals, detailDay, detailEve });
  }
  constructor(renderer, lite, maps) {
    this.renderer = renderer; this.lite = lite;
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = true;
    const day = skyMaps(A.day), eve = skyMaps(A.evening), n = lite ? 2048 : 4096;
    this.map = new THREE.WebGLRenderTarget(n, n, { depthBuffer: true, generateMipmaps: false });
    const depth = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); depth.compareFunction = THREE.LessEqualCompare; depth.minFilter = depth.magFilter = THREE.LinearFilter; this.map.depthTexture = depth;
    const one = new THREE.Data3DTexture(new Uint8Array([128, 191, 128, 255]), 1, 1, 1); one.needsUpdate = true;
    const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), u = (value) => ({ value });
    this.uniforms = {
      envDay: u(day.env), envEve: u(eve.env), baseDay: u(day.base), baseEve: u(eve.base), detailDay: u(maps.detailDay), detailEve: u(maps.detailEve), colors: u(maps.colors), normals: u(maps.normals), noise: u(noiseVolume()),
      openness: u(one), opennessCut: u(one), openLo: u(v3()), openDims: u(v3(1, 1, 1)), openCell: u(1), shadowMap: u(depth), shadowMatrix: u(new THREE.Matrix4()), shadowTexel: u(0.02),
      shDay: u(A.day.sh.map((s) => v3(...s))), shEve: u(A.evening.sh.map((s) => v3(...s))), eve: u(0), turnDay: u(0), turnEve: u(-1.33), haze: u(1 / 2600), gain: u(1), exposure: u(new THREE.Vector2(EXPOSURE, EXPOSURE * 0.36)),
      eye: u(v3()), sunDir: u(v3(0, 1, 0)), sunColor: u(v3(1, 1, 1)), size: u(new THREE.Vector2(1, 1)), cut: u(0), cutX: u(1e4), grow: u(0), lamps: u(0),
      lampAt: u(Array.from({ length: LAMPS }, () => new THREE.Vector4())), lampColor: u(Array.from({ length: LAMPS }, () => v3())), unproject: u(new THREE.Matrix4()), rows: u(A.day.rows), groundColor: u(v3(0.2, 0.185, 0.16)),
    };
    const fragment = FRAGMENT(A.means), make = (defines, o = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: fragment, defines: { LAMPS, TAPS: lite ? 6 : 12, ...(lite ? { LITE: 1 } : {}), ...defines }, ...o });
    const pane = { side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
    this.materials = { earth: make({ EARTH: 1 }), solid: make({ THIN: 1 }, { side: THREE.DoubleSide }), thin: make({ THIN: 1 }, { side: THREE.DoubleSide }), pane: make({ PANE: 1, THIN: 1 }, pane), solidCut: make({ CUT: 1 }), thinCut: make({ CUT: 1, THIN: 1 }, { side: THREE.DoubleSide }), paneCut: make({ CUT: 1, PANE: 1, THIN: 1 }, pane), cap: make({ CUT: 1, CAP: 1 }, { side: THREE.BackSide }) };
    this.depthMaterial = new THREE.ShaderMaterial({ vertexShader: DEPTH_VERTEX, fragmentShader: DEPTH_FRAGMENT, uniforms: { cutX: this.uniforms.cutX }, side: THREE.DoubleSide, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 });
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.sky = new THREE.Mesh(tri, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.uniforms, vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT(A.means), depthWrite: false }));
    this.sky.frustumCulled = false; this.sky.renderOrder = 5; this.scene.add(this.sky);
    this.sunCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 240);
    this.parts = []; this.cutting = false; this.shadowDirty = true;
    this.light(0, 0);
  }
  /** Splits a mesh into what is closed, leaves seen from both sides, and glass. */
  add(m, name, around = false, parent = null) {
    const { f, u, idx, nv, ni } = m, kind = (i) => { const s = u[idx[i] * 8 + 5]; return (s & 255) === MAT.GLASS ? 2 : (s >> 8) & 2 ? 1 : 0; };
    // triangles are kept together by what they are and by where they stand, so that whole blocks out of sight are skipped
    const cell = around ? 42 : 11, n = around ? 12 : 9, column = (v, mid) => Math.max(0, Math.min(n - 1, Math.floor((v - mid) / cell + n / 2)));
    const key = (i) => { const a = idx[i] * 8, b = idx[i + 2] * 8; return (kind(i) * n + column((f[a] + f[b]) / 2, 0)) * n + column((f[a + 2] + f[b + 2]) / 2, around ? 0 : -17); };
    const keys = new Uint16Array(ni / 3), counts = new Uint32Array(3 * n * n), at = new Uint32Array(3 * n * n);
    for (let i = 0; i < ni; i += 3) counts[(keys[i / 3] = parent ? kind(i) * n * n : key(i))] += 3;
    for (let k = 1; k < at.length; k++) at[k] = at[k - 1] + counts[k - 1];
    const from = at.slice(), sorted = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), low = Array.from(counts, (c) => (c ? [1e9, 1e9, 1e9] : null)), high = low.map((c) => c && [-1e9, -1e9, -1e9]);
    for (let i = 0; i < ni; i += 3) { const k = keys[i / 3], l = low[k], h = high[k]; for (let q = 0; q < 3; q++) { const v = idx[i + q]; sorted[at[k]++] = v; for (let c = 0; c < 3; c++) { const p = f[v * 8 + c]; if (p < l[c]) l[c] = p; if (p > h[c]) h[c] = p; } } }
    const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), S = new Uint8Array(nv * 4), T = new Uint8Array(nv * 4), n32 = new Uint32Array(N.buffer), s32 = new Uint32Array(S.buffer), t32 = new Uint32Array(T.buffer);
    for (let i = 0, o = 0; i < nv; i++, o += 8) { P[i * 3] = f[o]; P[i * 3 + 1] = f[o + 1]; P[i * 3 + 2] = f[o + 2]; n32[i] = u[o + 4]; s32[i] = u[o + 5]; t32[i] = u[o + 6]; }
    const free = function () { this.array = null; }, attr = (a, k, norm) => { const b = new THREE.BufferAttribute(a, k, norm); if (!parent) b.onUpload(free); return b; };
    const base = new THREE.BufferGeometry(); base.setAttribute('position', attr(P, 3)); base.setAttribute('normal', attr(N, 4, true)); base.setAttribute('surface', attr(S, 4, true)); base.setAttribute('tint', attr(T, 4, true));
    const index = attr(sorted, 1), group = new THREE.Group(); group.name = name;
    counts.forEach((count, k) => {
      if (!count) return;
      const type = ['solid', 'thin', 'pane'][Math.floor(k / (n * n))], g = new THREE.BufferGeometry(); for (const a in base.attributes) g.setAttribute(a, base.attributes[a]); g.setIndex(index); g.setDrawRange(from[k], count);
      g.boundingBox = new THREE.Box3(new THREE.Vector3(...low[k]), new THREE.Vector3(...high[k])); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
      const mesh = new THREE.Mesh(g, this.materials[type]); mesh.userData.key = type; mesh.renderOrder = type === 'pane' ? 10 : type === 'thin' ? 2 : 0; group.add(mesh);
      if (type === 'solid') { const c = new THREE.Mesh(g, this.materials.cap); c.visible = false; c.userData.cap = true; c.renderOrder = 1; group.add(c); }
    });
    (parent ?? this.scene).add(group); this.parts.push({ group, around, name }); this.shadowDirty = true;
    return group;
  }
  /** 3D pictures of how much sky each place sees */
  setOpenness(o, whole, cut) {
    const make = (d) => { const t = new THREE.Data3DTexture(d, ...o.n); Object.assign(t, { format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, wrapR: THREE.ClampToEdgeWrapping, unpackAlignment: 4, needsUpdate: true }); return t; };
    this.open = { n: o.n, lo: o.lo, cell: o.cell, whole };
    this.uniforms.openness.value = make(whole); this.uniforms.opennessCut.value = make(cut); this.uniforms.openLo.value.set(...o.lo); this.uniforms.openDims.value.set(...o.n); this.uniforms.openCell.value = o.cell;
  }
  setLamps(list) { list.slice(0, LAMPS).forEach((l, i) => { this.uniforms.lampAt.value[i].set(...l.at, l.reach); this.uniforms.lampColor.value[i].set(...l.color).multiplyScalar(l.power); }); this.uniforms.lamps.value = Math.min(LAMPS, list.length); }
  /** evening 0..1, cut 0..1: when the right side is taken away the sun comes round to light the opened rooms */
  light(eve, cut) {
    const u = this.uniforms, [x, y, z] = A.day.sun, az = Math.atan2(x, z), want = ((30 + 34 * cut) * Math.PI) / 180, h = Math.hypot(x, z), low = 1 - 0.18 * cut;
    u.turnDay.value = az - want; u.sunDir.value.set(Math.sin(want) * h, y * low, Math.cos(want) * h).normalize(); u.sunColor.value.set(...A.day.sunColor).multiplyScalar(EXPOSURE * (1 - eve) ** 2);
    u.eve.value = eve; u.grow.value = eve * eve; u.cut.value = cut; u.rows.value = A.day.rows; this.shadowDirty = true;
  }
  /** what is left of the plane x is drawn */
  slice(on, x) {
    this.uniforms.cutX.value = on ? x : 1e4;
    if (on === this.cutting) return; this.cutting = on;
    for (const p of this.parts) { if (p.around) p.group.visible = !on; for (const m of p.group.children) { if (m.userData.cap) m.visible = on; else if (m.userData.key) m.material = this.materials[m.userData.key + (on ? 'Cut' : '')]; } }
  }
  /** the hill below the cut, as a block: `b` gives its corners */
  earth(b) {
    if (!this.hill) { const g = new THREE.BufferGeometry(); this.hill = new THREE.Mesh(g, this.materials.earth); this.hill.frustumCulled = false; this.scene.add(this.hill); }
    this.hill.visible = !!b; if (!b) return;
    const g = this.hill.geometry, set = (k, a, n) => { const old = g.getAttribute(k); if (old && old.array.length === a.length) { old.array.set(a); old.needsUpdate = true; } else g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n)); };
    set('position', b.pos, 3); set('normal', b.nor, 3);
    if (!g.index) { set('tint', new Array(b.pos.length).fill(1), 3); const s = new Float32Array(b.top.length * 4); b.top.forEach((t, i) => { s[i * 4 + 2] = t; }); g.setAttribute('surface', new THREE.BufferAttribute(s, 4)); g.setIndex(b.idx); }
  }
  shadows() {
    const c = this.sunCamera, d = this.uniforms.sunDir.value, mid = new THREE.Vector3(1, 4, -17), r = 39;
    c.position.copy(mid).addScaledVector(d, 110); c.up.set(0, 1, 0); c.lookAt(mid); Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: 20, far: 210 }); c.updateProjectionMatrix(); c.updateMatrixWorld(true);
    this.uniforms.shadowMatrix.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); this.uniforms.shadowTexel.value = (2 * r) / this.map.width;
    const hidden = [], R = this.renderer; this.scene.traverse((o) => { if (o.isMesh && o.visible && (o === this.sky || o.userData.cap || o.userData.key === 'pane')) { o.visible = false; hidden.push(o); } if (o.isLine && o.visible) { o.visible = false; hidden.push(o); } });
    this.scene.overrideMaterial = this.depthMaterial; R.setRenderTarget(this.map); R.clear(); R.render(this.scene, c); R.setRenderTarget(null); this.scene.overrideMaterial = null;
    hidden.forEach((o) => { o.visible = true; }); this.shadowDirty = false;
  }
  /** a camera opens its shutter for longer inside a building */
  shutter(p) {
    const o = this.open; if (!o) return 1; const i = [0, 1, 2].map((k) => Math.floor((p.getComponent(k) - o.lo[k]) / o.cell)); if (i.some((v, k) => v < 0 || v >= o.n[k])) return 1;
    const w = o.whole[((i[2] * o.n[1] + i[1]) * o.n[0] + i[0]) * 4 + 3] / 255, t = Math.min(1, Math.max(0, (w - 0.12) / 0.3)); return 3 + (1 - 3) * t * t * (3 - 2 * t);
  }
  render(camera) {
    if (this.shadowDirty) this.shadows();
    const u = this.uniforms, R = this.renderer; camera.updateMatrixWorld(); u.eye.value.copy(camera.position); u.unproject.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); R.getDrawingBufferSize(u.size.value);
    const want = this.cutting ? 1 : this.shutter(camera.position), g = u.gain; g.value += (want - g.value) * (this.still ? 1 : 0.12);
    R.render(this.scene, camera); return Math.abs(want - g.value) > 0.01;
  }
}
