import type { Vec3 } from '../contracts'
import { dot, norm, rng } from '../math'
import { toHalf } from '../mesh'
import { SIZE, spread } from '../light'

const root = import.meta.env.BASE_URL
interface TextureInfo { id: string; metres: number; mean: Vec3 }
interface SkyInfo { id: string; width: number; height: number; rows: number; sun: Vec3; sunColor: Vec3 }

const bitmap = async (url: string) =>
  createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })

export interface Textures { colors: GPUTexture; normals: GPUTexture; noise: GPUTexture; means: Vec3[] }

export async function loadTextures(device: GPUDevice): Promise<Textures> {
  const list: TextureInfo[] = await (await fetch(root + 'textures/index.json')).json()
  const size = 1024
  const make = (format: GPUTextureFormat) =>
    device.createTexture({
      label: 'materials', size: [size, size, list.length], format, mipLevelCount: 11,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
    })
  const colors = make('rgba8unorm-srgb')
  const normals = make('rgba8unorm')
  await Promise.all(list.flatMap((t, i) => [[colors, `${t.id}_c.webp`] as const, [normals, `${t.id}_n.jpg`] as const].map(async ([to, file]) => {
    const source = await bitmap(`${root}textures/${file}`)
    device.queue.copyExternalImageToTexture({ source }, { texture: to, origin: [0, 0, i] }, [size, size])
    source.close()
  })))
  mipmaps(device, colors)
  mipmaps(device, normals)
  return { colors, normals, noise: noiseVolume(device), means: list.map(t => t.mean) }
}

function mipmaps(device: GPUDevice, t: GPUTexture) {
  const module = device.createShaderModule({ code: `
    @group(0) @binding(0) var src: texture_2d<f32>;
    @vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0, 0, 1); }
    @fragment fn fs(@builtin(position) c: vec4f) -> @location(0) vec4f {
      let p = vec2i(c.xy) * 2;
      return (textureLoad(src, p, 0) + textureLoad(src, p + vec2i(1, 0), 0) + textureLoad(src, p + vec2i(0, 1), 0) + textureLoad(src, p + vec2i(1, 1), 0)) / 4.0;
    }` })
  const pipeline = device.createRenderPipeline({ layout: 'auto', vertex: { module }, fragment: { module, targets: [{ format: t.format }] } })
  const enc = device.createCommandEncoder()
  for (let layer = 0; layer < t.depthOrArrayLayers; layer++)
    for (let m = 1; m < t.mipLevelCount; m++) {
      const view = (l: number) => t.createView({ dimension: '2d', baseArrayLayer: layer, arrayLayerCount: 1, baseMipLevel: l, mipLevelCount: 1 })
      const pass = enc.beginRenderPass({ colorAttachments: [{ view: view(m), loadOp: 'clear', storeOp: 'store' }] })
      pass.setPipeline(pipeline)
      pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: view(m - 1) }] }))
      pass.draw(3)
      pass.end()
    }
  device.queue.submit([enc.finish()])
}

/** Four independent cloudy patterns that repeat every 64 cells. */
function noiseVolume(device: GPUDevice): GPUTexture {
  const n = 64
  let data = new Uint8Array(n * n * n * 4)
  const random = rng(5)
  for (let c = 0; c < 4; c++) {
    const sum = new Float32Array(n * n * n)
    for (const [f, a] of [[4, 0.5], [8, 0.28], [16, 0.15], [32, 0.07]]) {
      const grid = Float32Array.from({ length: f * f * f }, random)
      const s = f / n
      const cell = new Int32Array(n), next = new Int32Array(n), w = new Float32Array(n)
      for (let i = 0; i < n; i++) {
        const x = i * s, t = x - Math.floor(x)
        cell[i] = Math.floor(x); next[i] = (cell[i] + 1) % f; w[i] = t * t * (3 - 2 * t)
      }
      for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) {
        const a00 = (cell[z] * f + cell[y]) * f, a01 = (cell[z] * f + next[y]) * f, a10 = (next[z] * f + cell[y]) * f, a11 = (next[z] * f + next[y]) * f
        const wy = w[y], wz = w[z]
        for (let x = 0; x < n; x++, o++) {
          const g = (r: number) => grid[r + cell[x]] + (grid[r + next[x]] - grid[r + cell[x]]) * w[x]
          const p = g(a00) + (g(a01) - g(a00)) * wy, q = g(a10) + (g(a11) - g(a10)) * wy
          sum[o] += (p + (q - p) * wz) * a
        }
      }
    }
    for (let i = 0; i < sum.length; i++) data[i * 4 + c] = Math.max(0, Math.min(255, ((sum[i] - 0.5) * 1.9 + 0.5) * 255))
  }
  const t = device.createTexture({ label: 'noise', size: [n, n, n], dimension: '3d', format: 'rgba8unorm', mipLevelCount: 7, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST })
  for (let m = 0, s = n; m < 7; m++) {
    device.queue.writeTexture({ texture: t, mipLevel: m }, data, { bytesPerRow: s * 4, rowsPerImage: s }, [s, s, s])
    const h = s / 2
    if (h < 1) break
    const small = new Uint8Array(h * h * h * 4)
    for (let z = 0, o = 0; z < h; z++) for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) for (let c = 0; c < 4; c++, o++) {
      let v = 0
      for (let k = 0; k < 8; k++) v += data[(((z * 2 + (k >> 2)) * s + y * 2 + ((k >> 1) & 1)) * s + x * 2 + (k & 1)) * 4 + c]
      small[o] = v / 8
    }
    data = small
    s = h
  }
  return t
}

/** Light in the rooms, see src/light.ts: its colour, and behind that where it comes from. */
export async function loadRooms(device: GPUDevice, id?: string): Promise<GPUTexture> {
  const [w, h, d] = id ? SIZE : [1, 1, 1]
  const t = device.createTexture({ label: 'rooms', size: [w, h, d * 2], dimension: '3d', format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST })
  if (!id) return t
  const packed = (await fetch(`${root}light/${id}.bin`)).body!.pipeThrough(new DecompressionStream('gzip'))
  const all = new Uint8Array(w * h * d * 8), half = all.length / 2
  spread(new Uint8Array(await new Response(packed).arrayBuffer()), all.subarray(0, half), all.subarray(half))
  device.queue.writeTexture({ texture: t }, all, { bytesPerRow: w * 4, rowsPerImage: h }, [w, h, d * 2])
  return t
}

export const GROUND: Vec3 = [0.2, 0.185, 0.16]

export interface Sky {
  detail: GPUTexture
  base: GPUTexture
  env: GPUTexture
  /** nine coefficients of the light falling on a surface, vec4 each */
  sh: Float32Array
  rows: number
  sun: Vec3
  sunColor: Vec3
  skyColor: Vec3
}

export async function loadSky(device: GPUDevice, id: string): Promise<Sky> {
  const list: SkyInfo[] = await (await fetch(root + 'sky/index.json')).json()
  const info = list.find(s => s.id === id)!
  const [source, bin] = await Promise.all([bitmap(`${root}sky/${id}.webp`), fetch(`${root}sky/${id}.bin`).then(r => r.arrayBuffer())])
  const use = GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST
  const detail = device.createTexture({ label: 'sky', size: [source.width, source.height], format: 'rgba8unorm', usage: use | GPUTextureUsage.RENDER_ATTACHMENT })
  device.queue.copyExternalImageToTexture({ source }, { texture: detail }, [source.width, source.height])
  source.close()
  const { width: w, height: h } = info
  const base = device.createTexture({ label: 'sky base', size: [w, h], format: 'rgba16float', usage: use })
  device.queue.writeTexture({ texture: base }, bin, { bytesPerRow: w * 8 }, [w, h])

  const bits = new Uint16Array(bin)
  const px = new Float32Array(w * h * 3)
  const float = (v: number) => (v < 1024 ? 0 : 2 ** ((v >> 10) - 15) * (1 + (v & 1023) / 1024))
  for (let i = 0; i < w * h; i++) for (let k = 0; k < 3; k++) px[i * 3 + k] = float(bits[i * 4 + k])
  // radiance towards d, with lit ground below the horizon
  const H = h / info.rows
  const light = (d: Vec3, out: Vec3) => {
    if (d[1] < 0) { out[0] = GROUND[0]; out[1] = GROUND[1]; out[2] = GROUND[2]; return }
    const x = Math.min(w - 1, Math.floor((Math.atan2(d[0], -d[2]) / (2 * Math.PI) + 0.5) * w))
    const y = Math.min(h - 1, Math.floor((Math.acos(d[1]) / Math.PI) * H))
    const o = (y * w + x) * 3
    out[0] = px[o]; out[1] = px[o + 1]; out[2] = px[o + 2]
  }
  const dir = (x: number, y: number, W: number, HH: number): Vec3 => {
    const a = ((x + 0.5) / W - 0.5) * 2 * Math.PI, t = ((y + 0.5) / HH) * Math.PI
    return [Math.sin(t) * Math.sin(a), Math.cos(t), -Math.sin(t) * Math.cos(a)]
  }

  const sh = new Float32Array(36)
  const skyColor: Vec3 = [0, 0, 0]
  const c: Vec3 = [0, 0, 0]
  const weight = [1 / 4, 1 / 2, 1 / 2, 1 / 2, 15 / 16, 15 / 16, 5 / 64, 15 / 16, 15 / 64]
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 128; x++) {
      const [X, Y, Z] = dir(x, y, 128, 64)
      light([X, Y, Z], c)
      const o = ((2 * Math.PI) / 128) * (Math.PI / 64) * Math.sin(((y + 0.5) / 64) * Math.PI)
      const f = [1, Y, Z, X, X * Y, Y * Z, 3 * Z * Z - 1, X * Z, X * X - Y * Y]
      for (let i = 0; i < 9; i++) for (let k = 0; k < 3; k++) sh[i * 4 + k] += c[k] * f[i] * weight[i] * o
      if (Y > 0) for (let k = 0; k < 3; k++) skyColor[k] += (c[k] * o) / (2 * Math.PI)
    }

  // a camera's white balance leaves shadows only slightly blue
  for (let i = 0; i < 9; i++) {
    const y = sh[i * 4] * 0.2126 + sh[i * 4 + 1] * 0.7152 + sh[i * 4 + 2] * 0.0722
    for (let k = 0; k < 3; k++) sh[i * 4 + k] += (y - sh[i * 4 + k]) * 0.4
  }

  // ever blurrier copies for rough reflections
  const env = device.createTexture({ label: 'env', size: [256, 128], format: 'rgba16float', mipLevelCount: 6, usage: use })
  for (let m = 0; m < 6; m++) {
    const W = 256 >> m, HH = 128 >> m
    const data = new Uint16Array(W * HH * 4)
    const a2 = (m / 5) ** 4
    const count = m ? 48 << Math.min(m, 3) : 1
    for (let y = 0, o = 0; y < HH; y++)
      for (let x = 0; x < W; x++, o += 4) {
        const n = dir(x, y, W, HH)
        const u = norm(Math.abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [0, -n[2], n[1]])
        const v: Vec3 = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]
        let r = 0, g = 0, b = 0, sum = 0
        for (let i = 0; i < count; i++) {
          const e = (i + 0.5) / count, phi = i * 2.399963
          const ct = Math.sqrt((1 - e) / (1 + (a2 - 1) * e)), st = Math.sqrt(1 - ct * ct)
          const hv: Vec3 = [0, 1, 2].map(k => (u[k] * Math.cos(phi) + v[k] * Math.sin(phi)) * st + n[k] * ct) as Vec3
          const nh = dot(n, hv)
          const l: Vec3 = [2 * nh * hv[0] - n[0], 2 * nh * hv[1] - n[1], 2 * nh * hv[2] - n[2]]
          const nl = m ? dot(n, l) : 1
          if (nl <= 0) continue
          light(m ? l : n, c)
          r += c[0] * nl; g += c[1] * nl; b += c[2] * nl; sum += nl
        }
        data[o] = toHalf(r / sum); data[o + 1] = toHalf(g / sum); data[o + 2] = toHalf(b / sum); data[o + 3] = 0x3c00
      }
    device.queue.writeTexture({ texture: env, mipLevel: m }, data, { bytesPerRow: W * 8 }, [W, HH])
  }
  return { detail, base, env, sh, rows: info.rows, sun: info.sun, sunColor: info.sunColor, skyColor }
}
