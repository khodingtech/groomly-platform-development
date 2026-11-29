export interface DeviceCapabilities {
  camera: boolean
  worker: boolean
  imageBitmap: boolean
  webgl2: boolean
  webgpu: boolean
  deviceMemoryGiB: number | null
  hardwareConcurrency: number | null
}

type ExtendedNavigator = Navigator & { deviceMemory?: number; gpu?: unknown }

export function detectDeviceCapabilities(): DeviceCapabilities {
  const extendedNavigator = navigator as ExtendedNavigator
  let webgl2 = false
  try {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('webgl2')
    webgl2 = Boolean(context)
    context?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    webgl2 = false
  }

  return {
    camera: Boolean(navigator.mediaDevices?.getUserMedia),
    worker: typeof Worker !== 'undefined',
    imageBitmap: typeof createImageBitmap === 'function',
    webgl2,
    webgpu: Boolean(extendedNavigator.gpu),
    deviceMemoryGiB: typeof extendedNavigator.deviceMemory === 'number' ? extendedNavigator.deviceMemory : null,
    hardwareConcurrency: Number.isFinite(navigator.hardwareConcurrency) ? navigator.hardwareConcurrency : null,
  }
}

export function prefersMediaPipeGpu(capabilities: DeviceCapabilities): boolean {
  const lowMemory = capabilities.deviceMemoryGiB !== null && capabilities.deviceMemoryGiB <= 2
  const fewCores = capabilities.hardwareConcurrency !== null && capabilities.hardwareConcurrency <= 2
  return capabilities.webgl2 && !lowMemory && !fewCores
}
