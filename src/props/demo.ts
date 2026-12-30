// Viewer for the surroundings. window.show(place), window.look(eye, target, fov), window.sky(name, turn)
import type { Camera, MeshData, Vec3 } from '../contracts'
import { buffer, openGPU } from '../gpu'
import { Renderer, SKIES } from '../render/renderer'
import type { Collider } from './index'

const canvas = document.querySelector('canvas')!, info = document.querySelector('#info')!
const device = await openGPU(), ctx = canvas.getContext('webgpu')!, format = navigator.gpu.getPreferredCanvasFormat()
ctx.configure({ device, format })
const renderer = await Renderer.create(device, format)
const poses = buffer(device, 'poses', 128), rest = buffer(device, 'rest', 64)
const camera: Camera = { eye: [60, 30, 130], target: [0, 15, 0], fov: 0.8 }

function draw() {
  canvas.width = innerWidth * devicePixelRatio
  canvas.height = innerHeight * devicePixelRatio
  const enc = device.createCommandEncoder()
  renderer.draw(enc, ctx.getCurrentTexture().createView(), canvas.width, canvas.height, { camera, poses, rest, time: 0, flashes: [] })
  device.queue.submit([enc.finish()])
}

const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
interface Answer { mesh: MeshData; colliders: Collider[]; ms: number; crane: MeshData; CRANE: { slewHeight: number; boomTip: Vec3 } }
let answer: Answer
async function show(name: string) {
  answer = await new Promise<Answer>((ok, no) => { worker.onmessage = e => ok(e.data); worker.onerror = e => no(new Error(e.message)); worker.postMessage(name) })
  const p = new Float32Array(32), c = answer.CRANE, at: Vec3 = [-16, 0, 0]
  for (let i = 0; i < 4; i++) p[i * 8 + 7] = 1
  p.set(at, 8); p.set([at[0], c.slewHeight, 0], 16); p.set([at[0] + c.boomTip[0], 8, 0], 24)
  device.queue.writeBuffer(poses, 0, p)
  renderer.setBounds([0, 12, 0], name === 'suburb' || name === 'hillside' ? 40 : 75)
  renderer.setMeshes(name === 'suburb' ? [answer.mesh, answer.crane] : [answer.mesh])
  const s = `${name}: ${(answer.mesh.indices.length / 3e6).toFixed(3)} M triangles, ${(answer.mesh.vertices.byteLength / 32e6).toFixed(3)} M vertices, ${answer.ms.toFixed(0)} ms, ${answer.colliders.length} colliders`
  info.textContent = s
  draw()
  return s
}
async function look(eye: Vec3, target: Vec3, fov = 0.8) {
  Object.assign(camera, { eye, target, fov })
  draw()
  await device.queue.onSubmittedWorkDone()
  draw()
  await device.queue.onSubmittedWorkDone()
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
}
Object.assign(window, { show, look, sky: async (name = SKIES[0], turn = 0) => { await renderer.setLook({ sky: name, skyTurn: turn }); draw() }, SKIES, data: () => answer })
canvas.onpointermove = e => {
  if (!e.buttons) return
  const d = camera.eye.map((x, i) => x - camera.target[i]), R = Math.hypot(...d)
  const a = Math.atan2(d[2], d[0]) + e.movementX * 0.005, b = Math.max(-0.1, Math.min(1.5, Math.asin(d[1] / R) + e.movementY * 0.005))
  camera.eye = [camera.target[0] + Math.cos(a) * Math.cos(b) * R, Math.max(0.5, camera.target[1] + Math.sin(b) * R), camera.target[2] + Math.sin(a) * Math.cos(b) * R]
  draw()
}
canvas.onwheel = e => { const k = Math.exp(e.deltaY * 0.001); camera.eye = camera.eye.map((x, i) => camera.target[i] + (x - camera.target[i]) * k) as Vec3; draw() }
Object.assign(window, { ready: true })
