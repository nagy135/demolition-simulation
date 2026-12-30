// Fetches the Poly Haven scans listed below and converts them into public/. Needed only when the list changes.
// node src/render/tools/assets.mjs <cache folder> [textures|sky] [id,id]      needs ffmpeg and cwebp; with ids only those
import { execFile } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { promisify } from 'node:util'

const run = promisify(execFile)
const cache = process.argv[2]
const only = process.argv[3]
const ids = process.argv[4]?.split(',')
const out = new URL('../../../public/', import.meta.url).pathname
const half = new Float32Array(1)
const halfBits = new Uint32Array(half.buffer)
const toHalf = x => {
  half[0] = x
  const v = halfBits[0]
  const e = ((v >>> 23) & 255) - 112
  return e <= 0 ? 0 : e >= 31 ? 0x7bff : (e << 10) | ((v >>> 13) & 1023)
}

// layer order is the texture array order in shaders.ts; metres is the real size of the scan
export const TEXTURES = [
  ['concrete_wall_007', 2.2], ['painted_plaster_wall', 2], ['rough_concrete', 1.2], ['gravel_embedded_concrete', 2],
  ['granular_concrete', 2.4], ['brick_wall_001', 3], ['rust_coarse_01', 2.2], ['rough_wood', 0.5],
  ['clay_roof_tiles_02', 2.5], ['asphalt_04', 4], ['concrete_pavement_02', 1.8], ['leafy_grass', 2], ['dirt', 2],
  ['bark_brown_02', 1], ['forest_leaves_03', 1.6],
]
const SKIES = ['qwantani_afternoon_puresky', 'kloofendal_48d_partly_cloudy_puresky', 'kloofendal_28d_misty_puresky', 'qwantani_late_afternoon_puresky', 'belfast_sunset_puresky']

async function get(url, file) {
  if (existsSync(file)) return
  const r = await fetch(url, { headers: { 'user-agent': 'asset-fetch/1.0' } })
  if (!r.ok) throw new Error(url + ' ' + r.status)
  writeFileSync(file, Buffer.from(await r.arrayBuffer()))
}

async function texture([id, metres], layer) {
  const files = await (await fetch('https://api.polyhaven.com/files/' + id, { headers: { 'user-agent': 'asset-fetch/1.0' } })).json()
  const f = {}
  for (const [k, names] of Object.entries({ diff: ['Diffuse', 'diff', 'col_1', 'col_01'], nor: ['nor_gl'], rough: ['Rough'], ao: ['AO'] })) {
    const n = names.find(n => files[n]?.['1k']?.jpg)
    if (!n) { console.log(id, 'has no', k, Object.keys(files).join()); continue }
    f[k] = `${cache}/${id}_${k}.jpg`
    await get(files[n]['1k'].jpg.url, f[k])
  }
  const ff = (...a) => run('ffmpeg', ['-v', 'error', '-y', ...a])
  const png = `${cache}/${id}_c.png`
  await ff('-i', f.diff, '-i', f.ao ?? f.diff, '-filter_complex', f.ao ? '[0]setsar=1,format=gbrp[a];[1]setsar=1,format=gray,format=gbrp[b];[a][b]blend=all_mode=multiply' : '[0]format=gbrp', '-frames:v', '1', png)
  await run('cwebp', ['-quiet', '-q', '82', '-m', '6', '-sharp_yuv', png, '-o', `${out}textures/${id}_c.webp`])
  await ff('-i', f.nor, '-i', f.rough, '-filter_complex', '[0]setsar=1,format=gbrp,extractplanes=r+g[r][g];[1]setsar=1,format=gray[b];[g][b][r]mergeplanes=0x001020:gbrp,format=yuvj444p', '-frames:v', '1', '-q:v', '4', `${out}textures/${id}_n.jpg`)
  const { stdout } = await promisify(execFile)('ffmpeg', ['-v', 'error', '-i', png, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { encoding: 'buffer', maxBuffer: 1 << 26 })
  const m = [0, 0, 0]
  for (let i = 0; i < stdout.length; i++) m[i % 3] += (stdout[i] / 255) ** 2.2
  return { id, metres, mean: m.map(x => +(x / (stdout.length / 3)).toFixed(4)) }
}

function readHdr(file) {
  const b = readFileSync(file)
  let p = 0
  const line = () => { let s = ''; while (b[p] !== 10) s += String.fromCharCode(b[p++]); p++; return s }
  while (line() !== '');
  const [, h, , w] = line().split(' ').map(Number)
  const px = new Float32Array(w * h * 3)
  const row = new Uint8Array(w * 4)
  for (let y = 0; y < h; y++) {
    p += 4
    for (let c = 0; c < 4; c++)
      for (let x = 0; x < w;) {
        const n = b[p++]
        if (n > 128) { row.fill(b[p++], c * w + x, c * w + x + n - 128); x += n - 128 }
        else { for (let i = 0; i < n; i++) row[c * w + x++] = b[p++] }
      }
    for (let x = 0; x < w; x++) {
      const s = 2 ** (row[3 * w + x] - 136)
      for (let c = 0; c < 3; c++) px[(y * w + x) * 3 + c] = row[c * w + x] * s
    }
  }
  return { w, h, px }
}

// The middle column of the picture looks along -z, the right half towards +x.
const dirOf = (x, y, w, h) => {
  const a = ((x + 0.5) / w - 0.5) * 2 * Math.PI, t = ((y + 0.5) / h) * Math.PI
  return [Math.sin(t) * Math.sin(a), Math.cos(t), -Math.sin(t) * Math.cos(a)]
}
const DOWN = 3 // degrees below the horizon that are kept
const RANGE = 4 // stops covered by the detail picture

async function sky(id) {
  await get(`https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/8k/${id}_8k.hdr`, `${cache}/${id}.hdr`)
  const { w, h, px } = readHdr(`${cache}/${id}.hdr`)
  const lum = i => px[i * 3] * 0.2126 + px[i * 3 + 1] * 0.7152 + px[i * 3 + 2] * 0.0722
  let peak = 0
  for (let i = 0; i < (w * h) / 2; i++) peak = Math.max(peak, lum(i))
  const c = [0, 0, 0]
  for (let i = 0; i < (w * h) / 2; i++) if (lum(i) > peak * 0.5) dirOf(i % w, Math.floor(i / w), w, h).forEach((v, k) => (c[k] += v * lum(i)))
  const l = Math.hypot(...c)
  const sun = c.map(v => v / l)
  // the glow around the sun stays in the picture, the disc becomes the sun light
  const R = 5, near = []
  const ring = [0, 0, 0, 0]
  for (let y = 0; y < h / 2; y++)
    for (let x = 0; x < w; x++) {
      const d = dirOf(x, y, w, h)
      const a = (Math.acos(Math.min(1, d[0] * sun[0] + d[1] * sun[1] + d[2] * sun[2])) * 180) / Math.PI
      if (a > R + 1) continue
      const i = y * w + x
      const o = ((2 * Math.PI) / w) * (Math.PI / h) * Math.sin(((y + 0.5) / h) * Math.PI)
      if (a > R) { for (let k = 0; k < 3; k++) ring[k] += px[i * 3 + k] * o; ring[3] += o }
      else near.push([i, a, o])
    }
  const rim = ring.slice(0, 3).map(v => v / ring[3])
  const E = [0, 0, 0]
  for (const [i, a, o] of near)
    for (let k = 0; k < 3; k++) {
      const v = px[i * 3 + k], cap = rim[k] * (1 + 2.5 * (1 - a / R) ** 2)
      if (v > cap) { E[k] += (v - cap) * o; px[i * 3 + k] = cap }
    }
  // brightness: total light on level ground becomes pi, so a white card reads 1
  const S = [0, 0, 0]
  for (let y = 0; y < h / 2; y++) {
    const t = ((y + 0.5) / h) * Math.PI
    const o = ((2 * Math.PI) / w) * (Math.PI / h) * Math.sin(t) * Math.cos(t)
    for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) S[k] += px[(y * w + x) * 3 + k] * o
  }
  const Y = v => v[0] * 0.2126 + v[1] * 0.7152 + v[2] * 0.0722
  const scale = Math.PI / (Y(E) * sun[1] + Y(S))
  console.log(id, 'peak', peak, 'sun', sun.map(v => v.toFixed(3)).join(), 'E sun', E.map(v => (v * scale).toFixed(3)).join(), 'E sky', S.map(v => (v * scale).toFixed(3)).join())
  const rows = Math.round((h * (90 + DOWN)) / 180 / 16) * 16
  const bw = 256, bh = rows / (w / bw)
  const f = w / bw
  let base = new Float32Array(bw * Math.ceil(bh) * 3)
  const BH = Math.ceil(bh)
  for (let y = 0; y < BH; y++)
    for (let x = 0; x < bw; x++) {
      const s = [0, 0, 0]
      let n = 0
      for (let j = 0; j < f && y * f + j < h; j++) for (let i = 0; i < f; i++) { for (let k = 0; k < 3; k++) s[k] += px[((y * f + j) * w + x * f + i) * 3 + k]; n++ }
      for (let k = 0; k < 3; k++) base[(y * bw + x) * 3 + k] = (s[k] / n) * scale
    }
  const at = (x, y, k) => {
    const X = Math.floor(x), Y0 = Math.floor(y), fx = x - X, fy = y - Y0
    const g = (i, j) => base[(Math.min(BH - 1, Math.max(0, j)) * bw + ((i + bw) % bw)) * 3 + k]
    return (g(X, Y0) * (1 - fx) + g(X + 1, Y0) * fx) * (1 - fy) + (g(X, Y0 + 1) * (1 - fx) + g(X + 1, Y0 + 1) * fx) * fy
  }
  const ppm = Buffer.alloc(w * rows * 3)
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < w; x++)
      for (let k = 0; k < 3; k++) {
        const r = (px[(y * w + x) * 3 + k] * scale) / at((x + 0.5) / f - 0.5, (y + 0.5) / f - 0.5, k)
        ppm[(y * w + x) * 3 + k] = Math.max(0, Math.min(255, Math.round(127.5 + (Math.log2(Math.max(r, 1e-4)) / RANGE) * 255)))
      }
  writeFileSync(`${cache}/${id}.ppm`, Buffer.concat([Buffer.from(`P6\n${w} ${rows}\n255\n`), ppm]))
  await run('cwebp', ['-quiet', '-q', '93', '-m', '4', `${cache}/${id}.ppm`, '-o', `${out}sky/${id}.webp`])
  const hf = new Uint16Array(bw * BH * 4)
  for (let i = 0; i < bw * BH; i++) for (let k = 0; k < 4; k++) hf[i * 4 + k] = k < 3 ? toHalf(base[i * 3 + k]) : 0x3c00
  writeFileSync(`${out}sky/${id}.bin`, Buffer.from(hf.buffer))
  return { id, width: bw, height: BH, rows: rows / h, sun, sunColor: E.map(v => +(v * scale).toFixed(4)) }
}

if (only !== 'sky') {
  const had = ids ? JSON.parse(readFileSync(out + 'textures/index.json', 'utf8')) : []
  const made = await Promise.all(TEXTURES.filter(t => !ids || ids.includes(t[0])).map(texture))
  writeFileSync(out + 'textures/index.json', JSON.stringify(TEXTURES.map(([id]) => made.find(t => t.id === id) ?? had.find(t => t.id === id)), null, 1))
}
if (only !== 'textures') {
  const had = ids ? JSON.parse(readFileSync(out + 'sky/index.json', 'utf8')) : []
  const made = await Promise.all((ids ?? SKIES).map(sky))
  writeFileSync(out + 'sky/index.json', JSON.stringify([...had.filter(s => !ids.includes(s.id)), ...made], null, 1))
}
