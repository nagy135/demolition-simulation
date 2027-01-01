import type { MeshData } from './contracts'
import { city, hillside, industry, suburb } from './props'
import { SCENES } from './scenes'
import { razes } from './scenes/scene'

/** Cutting a building into tens of thousands of pieces and putting up a town around it, off the page's thread. */
export type Order = { id: string; part: 'model' | 'place'; quality: number; pattern?: string }

const buffers = (x: unknown, out = new Set<Transferable>()): Set<Transferable> => {
  if (x instanceof ArrayBuffer) out.add(x)
  else if (ArrayBuffer.isView(x)) out.add(x.buffer as ArrayBuffer)
  else if (Array.isArray(x)) { if (typeof x[0] === 'object') x.forEach(y => buffers(y, out)) }
  else if (x && typeof x === 'object') Object.values(x).forEach(y => buffers(y, out))
  return out
}

onmessage = (e: MessageEvent<Order>) => {
  try {
    const scene = SCENES.find(s => s.id === e.data.id)!
    let result: unknown
    if (e.data.part === 'model') result = scene.build(e.data.quality, e.data.pattern)
    else {
      const { kind, clear } = scene.place
      const place: { mesh: MeshData } = { city, hillside, industry, suburb }[kind]({ clear, razed: razes(scene, e.data.pattern) })
      result = place
    }
    postMessage({ result }, { transfer: [...buffers(result)] })
  } catch (x) {
    postMessage({ error: String((x as Error)?.stack ?? x) })
  }
}
