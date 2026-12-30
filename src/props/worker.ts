import { MeshWriter } from '../mesh'
import { CRANE, city, craneBase, craneUpper, hillside, industry, suburb, wreckingBall } from './index'

export const make = { city: () => city({ clear: { x: 45, z: 26 } }), industry: () => industry({ clear: { x: 16, z: 16 } }), suburb: () => suburb({ clear: { x: 24, z: 17 } }), hillside: () => hillside({ clear: { x: 9, z: 12 } }) }
onmessage = (e: MessageEvent<keyof typeof make>) => {
  const t = performance.now(), p = make[e.data](), ms = performance.now() - t
  const w = new MeshWriter()
  craneBase(w, 1); craneUpper(w, 2); wreckingBall(w, 3)
  const crane = w.finish()
  postMessage({ ...p, ms, crane, CRANE }, { transfer: [p.mesh.vertices, p.mesh.indices.buffer, crane.vertices, crane.indices.buffer] as Transferable[] })
}
