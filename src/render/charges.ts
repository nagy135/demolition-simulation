import type { Blast, Charges } from '../contracts'
import { buffer, shader } from '../gpu'
import type { Built } from '../build/builder'
import { marks } from './shaders'

/** Finds the piece every charge sits in, so that its mark goes along when the building starts to move. */
export function loaded(device: GPUDevice, built: Built, blasts: Blast[]): Charges | undefined {
  if (!blasts.length) return
  const { com, blast, from, count } = built
  const data = new Float32Array(blasts.length * 8), ids = new Uint32Array(data.buffer)
  blasts.forEach(({ pos: [x, y, z], time }, k) => {
    let best = 0, least = Infinity
    for (let i = 1; i < count; i++) {
      if (from[i]) continue
      const o = i * 4, d = (com[o] - x) ** 2 + (com[o + 1] - y) ** 2 + (com[o + 2] - z) ** 2
      if (d < least) { least = d; best = i }
    }
    const o = best * 4
    // a neighbour may take the piece away a moment before
    data.set([x - com[o], y - com[o + 1], z - com[o + 2], Math.min(time, blast[o + 3])], k * 8)
    ids[k * 8 + 4] = best
  })
  return { count: blasts.length, buffer: buffer(device, 'charges', data) }
}

/** Marks where the charges sit until they go off, walls or not: bright where one could see the hole, faint behind. */
export class ChargeMarks {
  private pipeline: GPURenderPipeline

  constructor(private device: GPUDevice, format: GPUTextureFormat) {
    const module = shader(device, 'charges', marks)
    this.pipeline = device.createRenderPipeline({
      label: 'charges', layout: 'auto', vertex: { module },
      fragment: { module, targets: [{ format, blend: { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } } }] },
    })
  }

  draw(enc: GPUCommandEncoder, view: GPUTextureView, frame: GPUBuffer, poses: GPUBuffer, depth: GPUTextureView, charges: Charges) {
    const pass = enc.beginRenderPass({ label: 'charges', colorAttachments: [{ view, loadOp: 'load', storeOp: 'store' }] })
    pass.setPipeline(this.pipeline)
    pass.setBindGroup(0, this.device.createBindGroup({ layout: this.pipeline.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: frame } }, { binding: 1, resource: { buffer: poses } },
      { binding: 2, resource: { buffer: charges.buffer } }, { binding: 3, resource: depth },
    ] }))
    pass.draw(6, charges.count * 2) // the hidden ones first
    pass.end()
  }
}
