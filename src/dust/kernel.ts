import { shader } from '../gpu'

/** Binding declarations and what is bound to them, e.g. { '<uniform> u: U': { buffer } , 'V: texture_3d<f32>': view }.
 *  Declared in one place, so shader and bind group cannot disagree. Every binding must be used by the code. */
export type Args = Record<string, GPUBindingResource>

export class Kernel {
  readonly pipeline: GPUComputePipeline
  private group: GPUBindGroup
  constructor(private device: GPUDevice, private label: string, args: Args, code: string, constants?: Record<string, number>) {
    const decl = Object.keys(args).map((d, i) => `@group(0) @binding(${i}) var${d.startsWith('<') ? '' : ' '}${d};`).join('\n')
    this.pipeline = device.createComputePipeline({
      label,
      layout: 'auto',
      compute: { module: shader(device, label, code + '\n' + decl), entryPoint: 'main', constants },
    })
    this.group = this.bind(args)
  }
  /** Another set of resources for the same declarations. */
  bind(args: Args): GPUBindGroup {
    return this.device.createBindGroup({
      label: this.label,
      layout: this.pipeline.getBindGroupLayout(0),
      entries: Object.values(args).map((resource, binding) => ({ binding, resource })),
    })
  }
  run(pass: GPUComputePassEncoder, x: number, y = 1, z = 1, group = this.group) {
    pass.setPipeline(this.pipeline)
    pass.setBindGroup(0, group)
    pass.dispatchWorkgroups(Math.ceil(x), Math.ceil(y), Math.ceil(z))
  }
  /** As many workgroups as the graphics card itself has written down. */
  indirect(pass: GPUComputePassEncoder, args: GPUBuffer, offset = 0, group = this.group) {
    pass.setPipeline(this.pipeline)
    pass.setBindGroup(0, group)
    pass.dispatchWorkgroupsIndirect(args, offset)
  }
}

export function volume(device: GPUDevice, label: string, size: number[], format: GPUTextureFormat, mipLevelCount = 1): GPUTexture {
  return device.createTexture({
    label, size, format, mipLevelCount, dimension: '3d',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST,
  })
}

/** One- and two-channel half floats need texture-formats-tier1 to be written by shaders. */
export const halfFormat = (device: GPUDevice, channels: 1 | 2): GPUTextureFormat =>
  !device.features.has('texture-formats-tier1' as GPUFeatureName) ? (channels === 1 && device.features.has('float32-filterable') ? 'r32float' : 'rgba16float') : channels === 1 ? 'r16float' : 'rg16float'
