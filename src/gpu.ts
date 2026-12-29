/** Opens a WebGPU device with everything the adapter offers. */
export async function openGPU(): Promise<GPUDevice> {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' })
  if (!adapter) throw new Error('This browser has no WebGPU. Open the page in a current version of Chrome or Edge.')
  const want: GPUFeatureName[] = ['timestamp-query', 'float32-filterable', 'shader-f16', 'texture-formats-tier1', 'subgroups', 'texture-compression-bc', 'indirect-first-instance']
  const requiredLimits: Record<string, number> = {}
  for (const k of [
    'maxBufferSize', 'maxStorageBufferBindingSize', 'maxStorageBuffersPerShaderStage', 'maxComputeWorkgroupStorageSize',
    'maxComputeInvocationsPerWorkgroup', 'maxComputeWorkgroupSizeX', 'maxComputeWorkgroupSizeY', 'maxComputeWorkgroupSizeZ',
    'maxTextureDimension3D', 'maxTextureDimension2D', 'maxSampledTexturesPerShaderStage', 'maxStorageTexturesPerShaderStage',
    'maxColorAttachmentBytesPerSample', 'maxBindGroups', 'maxTextureArrayLayers',
  ] as const) requiredLimits[k] = adapter.limits[k] as number
  const device = await adapter.requestDevice({
    requiredFeatures: want.filter(f => adapter.features.has(f)),
    requiredLimits,
  })
  let shown = 0
  device.addEventListener('uncapturederror', e => {
    if (shown++ < 12) console.error('[gpu]', (e as GPUUncapturedErrorEvent).error.message)
  })
  device.lost.then(i => i.reason !== 'destroyed' && console.error('[gpu] device lost:', i.message))
  return device
}

export function shader(device: GPUDevice, label: string, code: string): GPUShaderModule {
  const m = device.createShaderModule({ label, code })
  m.getCompilationInfo().then(info => {
    for (const x of info.messages)
      if (x.type === 'error') console.error(`[wgsl] ${label}:${x.lineNum}:${x.linePos} ${x.message}\n${code.split('\n')[x.lineNum - 1]}`)
  })
  return m
}

export function buffer(device: GPUDevice, label: string, data: number | ArrayBufferView | ArrayBuffer, usage = 0): GPUBuffer {
  const size = typeof data === 'number' ? data : data.byteLength
  const b = device.createBuffer({
    label,
    size: Math.max(16, Math.ceil(size / 16) * 16),
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC | usage,
  })
  if (typeof data !== 'number') {
    if (data instanceof ArrayBuffer) device.queue.writeBuffer(b, 0, data)
    else device.queue.writeBuffer(b, 0, data.buffer as ArrayBuffer, data.byteOffset, data.byteLength)
  }
  return b
}

export async function readBuffer(device: GPUDevice, src: GPUBuffer, offset = 0, size = src.size - offset): Promise<ArrayBuffer> {
  const b = device.createBuffer({ size, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })
  const e = device.createCommandEncoder()
  e.copyBufferToBuffer(src, offset, b, 0, size)
  device.queue.submit([e.finish()])
  await b.mapAsync(GPUMapMode.READ)
  const out = b.getMappedRange().slice(0)
  b.destroy()
  return out
}
