// node house/build.mjs [out.html]: the Orange House and its garden as one portable page to walk around in.
// The geometry is that of the demolition scene; textures and skies are smaller copies of those in public/.
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
const out = resolve(process.argv[2] ?? 'dist/house.html');
process.chdir(new URL('..', import.meta.url).pathname);
const b64 = (f) => readFileSync(f).toString('base64');
const read = (f) => JSON.parse(readFileSync(f, 'utf8'));

// ---- skies: light on surfaces (nine numbers a colour) and ever blurrier copies for reflections
const GROUND = [0.2, 0.185, 0.16], half = new Float32Array(1), bits = new Uint32Array(half.buffer);
const toHalf = (x) => { half[0] = x; const v = bits[0], e = ((v >>> 23) & 255) - 112; return e <= 0 ? 0 : e >= 31 ? 0x7bff : (e << 10) | ((v >>> 13) & 1023); };
const float = (v) => (v < 1024 ? 0 : 2 ** ((v >> 10) - 15) * (1 + (v & 1023) / 1024));
function sky(id) {
  const info = read('public/sky/index.json').find((s) => s.id === id), raw = readFileSync(`public/sky/${id}.bin`), h16 = new Uint16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), { width: w, height: h } = info, H = h / info.rows;
  const light = (d) => { if (d[1] < 0) return GROUND; const x = Math.min(w - 1, Math.floor((Math.atan2(d[0], -d[2]) / (2 * Math.PI) + 0.5) * w)), y = Math.min(h - 1, Math.floor((Math.acos(Math.min(1, d[1])) / Math.PI) * H)), o = (y * w + x) * 4; return [float(h16[o]), float(h16[o + 1]), float(h16[o + 2])]; };
  const dir = (x, y, W, Q) => { const a = ((x + 0.5) / W - 0.5) * 2 * Math.PI, t = ((y + 0.5) / Q) * Math.PI; return [Math.sin(t) * Math.sin(a), Math.cos(t), -Math.sin(t) * Math.cos(a)]; };
  const sh = Array.from({ length: 9 }, () => [0, 0, 0]), weight = [1 / 4, 1 / 2, 1 / 2, 1 / 2, 15 / 16, 15 / 16, 5 / 64, 15 / 16, 15 / 64];
  for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) { const [X, Y, Z] = dir(x, y, 128, 64), c = light([X, Y, Z]), o = ((2 * Math.PI) / 128) * (Math.PI / 64) * Math.sin(((y + 0.5) / 64) * Math.PI), f = [1, Y, Z, X, X * Y, Y * Z, 3 * Z * Z - 1, X * Z, X * X - Y * Y]; for (let i = 0; i < 9; i++) for (let k = 0; k < 3; k++) sh[i][k] += c[k] * f[i] * weight[i] * o; }
  // a camera's white balance leaves shadows only slightly blue
  for (const s of sh) { const y = s[0] * 0.2126 + s[1] * 0.7152 + s[2] * 0.0722; for (let k = 0; k < 3; k++) s[k] += (y - s[k]) * 0.4; }
  const levels = [];
  for (let m = 0; m < 5; m++) {
    const W = 128 >> m, Q = 64 >> m, out = new Uint16Array(W * Q * 4), a2 = (m / 4) ** 4, count = m ? 256 : 16;
    for (let y = 0, o = 0; y < Q; y++) for (let x = 0; x < W; x++, o += 4) {
      let r = [0, 0, 0], sum = 0;
      if (!m) for (let i = 0; i < 16; i++) { const c = light(dir(x + (i % 4) / 4 - 0.375, y + (i >> 2) / 4 - 0.375, W, Q)); r = r.map((v, k) => v + c[k]); sum++; }
      else { const n = dir(x, y, W, Q), l0 = Math.hypot(n[2], n[0]) || 1, u = Math.abs(n[1]) < 0.9 ? [n[2] / l0, 0, -n[0] / l0] : [0, -n[2] / Math.hypot(n[2], n[1]), n[1] / Math.hypot(n[2], n[1])], v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
        for (let i = 0; i < count; i++) { const e = (i + 0.5) / count, p = i * 2.399963, ct = Math.sqrt((1 - e) / (1 + (a2 - 1) * e)), st = Math.sqrt(1 - ct * ct), hv = [0, 1, 2].map((k) => (u[k] * Math.cos(p) + v[k] * Math.sin(p)) * st + n[k] * ct), nh = n[0] * hv[0] + n[1] * hv[1] + n[2] * hv[2], l = [0, 1, 2].map((k) => 2 * nh * hv[k] - n[k]), nl = n[0] * l[0] + n[1] * l[1] + n[2] * l[2]; if (nl <= 0) continue; const c = light(l); r = r.map((q, k) => q + c[k] * nl); sum += nl; } }
      for (let k = 0; k < 3; k++) out[o + k] = toHalf(r[k] / sum); out[o + 3] = 0x3c00;
    }
    levels.push(Buffer.from(out.buffer).toString('base64'));
  }
  return { sh, levels, sun: info.sun, sunColor: info.sunColor, rows: info.rows, width: w, height: h, base: raw.toString('base64'), detail: b64(`house/sky/${id}.webp`) };
}
const list = read('public/textures/index.json');
const assets = { means: list.map((t) => t.mean), colors: list.map((t) => b64(`house/textures/${t.id}_c.webp`)), normals: list.map((t) => b64(`house/textures/${t.id}_n.webp`)), day: sky('kloofendal_48d_partly_cloudy_puresky'), evening: sky('belfast_sunset_puresky'), light: { day: b64('public/light/day.bin'), evening: b64('public/light/evening.bin') } };

const r = await build({ entryPoints: ['house/main.js'], bundle: true, minify: !process.env.PLAIN, format: 'iife', write: false, target: 'es2022', legalComments: 'none', tsconfigRaw: '{}',
  plugins: [{ name: 'assets', setup(b) { b.onResolve({ filter: /^virtual:assets$/ }, () => ({ path: 'assets', namespace: 'v' })); b.onLoad({ filter: /.*/, namespace: 'v' }, () => ({ contents: JSON.stringify(assets), loader: 'json' })); } }] });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const font = (w, s) => `@font-face{font-family:Barlow;font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${b64(`node_modules/@fontsource/barlow/files/barlow-${s}-${w}-normal.woff2`)}) format('woff2')}`;
const html = readFileSync('house/template.html', 'utf8').replace('/*WALK_CSS*/', () => readFileSync('src/ui/walk.css', 'utf8')).replace('/*FONTS*/', () => [500, 700].map((w) => font(w, 'latin')).join('\n')).replace('/*SCRIPT*/', () => js);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(out, (html.length / 1048576).toFixed(2) + ' MB');
