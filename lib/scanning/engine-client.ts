import type { FaceFrameResult, Landmark3D, VisionAnalysisResult } from './types'
import { detectDeviceCapabilities, prefersMediaPipeGpu } from './device-capabilities'

type WorkerResponse = {
  id?: number
  type: 'ready' | 'status' | 'frame' | 'analysis' | 'error'
  message?: string
  landmarks?: Landmark3D[]
  facialTransformationMatrix?: number[] | null
  blendshapes?: Array<[string, number]>
  mask?: Uint8Array
  width?: number
  height?: number
  mesh?: Array<[number, number]>
}

type PendingRequest = {
  resolve: (value: WorkerResponse) => void
  reject: (error: Error) => void
}

export class BrowserScanEngine {
  private faceWorker: Worker | null = null
  private hairWorker: Worker | null = null
  private nextFaceId = 1
  private nextHairId = 1
  private faceReady: Promise<void> | null = null
  private hairReady: Promise<void> | null = null
  private facePending = new Map<number, PendingRequest>()
  private hairPending = new Map<number, PendingRequest>()
  private onStatus?: (message: string) => void
  private onMesh?: (connections: Array<[number, number]>) => void

  constructor(onStatus?: (message: string) => void, onMesh?: (connections: Array<[number, number]>) => void) {
    this.onStatus = onStatus
    this.onMesh = onMesh
  }

  async initialize() {
    if (this.faceReady) return this.faceReady
    const initialization = new Promise<void>((resolve, reject) => {
      try {
        this.faceWorker = new Worker('/models/mediapipe/scan-worker.js', { type: 'module' })
      } catch {
        reject(new Error('The local face worker could not start. Reload the app or choose a photo.'))
        return
      }
      const timeout = window.setTimeout(() => reject(new Error('Loading the local face model took too long. Connect once to cache the bundled model, then retry.')), 90_000)
      this.faceWorker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        const message = event.data
        if (message.type === 'status' && message.message) {
          this.onStatus?.(message.message)
          return
        }
        if (message.type === 'ready') {
          window.clearTimeout(timeout)
          if (message.mesh) this.onMesh?.(message.mesh)
          resolve()
          return
        }
        if (message.type === 'error' && message.id === undefined) {
          window.clearTimeout(timeout)
          reject(new Error(message.message || 'The local face model could not be loaded.'))
          return
        }
        if (message.id === undefined) return
        const pending = this.facePending.get(message.id)
        if (!pending) return
        this.facePending.delete(message.id)
        if (message.type === 'error') pending.reject(new Error(message.message || 'Local face analysis failed.'))
        else pending.resolve(message)
      }
      this.faceWorker.onerror = () => {
        window.clearTimeout(timeout)
        const error = new Error('The local face worker stopped unexpectedly. Try again or choose a photo.')
        for (const request of this.facePending.values()) request.reject(error)
        this.facePending.clear()
        this.faceWorker?.terminate()
        this.faceWorker = null
        this.faceReady = null
        reject(error)
      }
      const capabilities = detectDeviceCapabilities()
      this.faceWorker.postMessage({ type: 'initialize', preferGpu: prefersMediaPipeGpu(capabilities) })
    })
    this.faceReady = initialization.catch((error) => {
      this.faceWorker?.terminate()
      this.faceWorker = null
      this.faceReady = null
      throw error
    })
    return this.faceReady
  }

  private async initializeHair() {
    if (this.hairReady) return this.hairReady
    const initialization = new Promise<void>((resolve, reject) => {
      try {
        this.hairWorker = new Worker('/models/mediapipe/hair-worker.js', { type: 'module' })
      } catch {
        reject(new Error('The local head-hair worker could not start.'))
        return
      }
      const timeout = window.setTimeout(() => reject(new Error('Loading the local head-hair model took too long. Connect once to cache the bundled model, then retry.')), 90_000)
      this.hairWorker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        const message = event.data
        if (message.type === 'status' && message.message) {
          this.onStatus?.(message.message)
          return
        }
        if (message.type === 'ready') {
          window.clearTimeout(timeout)
          resolve()
          return
        }
        if (message.type === 'error' && message.id === undefined) {
          window.clearTimeout(timeout)
          reject(new Error(message.message || 'The local head-hair model could not be loaded.'))
          return
        }
        if (message.id === undefined) return
        const pending = this.hairPending.get(message.id)
        if (!pending) return
        this.hairPending.delete(message.id)
        if (message.type === 'error') pending.reject(new Error(message.message || 'Local head-hair segmentation failed.'))
        else pending.resolve(message)
      }
      this.hairWorker.onerror = () => {
        window.clearTimeout(timeout)
        const error = new Error('The local head-hair worker stopped unexpectedly.')
        for (const request of this.hairPending.values()) request.reject(error)
        this.hairPending.clear()
        this.hairWorker?.terminate()
        this.hairWorker = null
        this.hairReady = null
        reject(error)
      }
      const capabilities = detectDeviceCapabilities()
      this.hairWorker.postMessage({ type: 'initialize', preferGpu: prefersMediaPipeGpu(capabilities) })
    })
    this.hairReady = initialization.catch((error) => {
      this.hairWorker?.terminate()
      this.hairWorker = null
      this.hairReady = null
      throw error
    })
    return this.hairReady
  }

  private async requestFace(bitmap: ImageBitmap, timestamp: number): Promise<WorkerResponse> {
    await this.initialize()
    if (!this.faceWorker) throw new Error('The local face worker is unavailable.')
    const id = this.nextFaceId++
    return new Promise<WorkerResponse>((resolve, reject) => {
      this.facePending.set(id, { resolve, reject })
      try {
        this.faceWorker?.postMessage({ type: 'frame', id, bitmap, timestamp }, [bitmap])
      } catch {
        this.facePending.delete(id)
        bitmap.close()
        reject(new Error('This browser could not transfer the image to the local face worker.'))
      }
    })
  }

  private async requestHair(bitmap: ImageBitmap): Promise<WorkerResponse> {
    await this.initializeHair()
    if (!this.hairWorker) throw new Error('The local head-hair worker is unavailable.')
    const id = this.nextHairId++
    return new Promise<WorkerResponse>((resolve, reject) => {
      this.hairPending.set(id, { resolve, reject })
      try {
        this.hairWorker?.postMessage({ type: 'analysis', id, bitmap }, [bitmap])
      } catch {
        this.hairPending.delete(id)
        bitmap.close()
        reject(new Error('This browser could not transfer the image to the local head-hair worker.'))
      }
    })
  }

  async detectFrame(bitmap: ImageBitmap, timestamp = performance.now()): Promise<FaceFrameResult> {
    const result = await this.requestFace(bitmap, timestamp)
    return {
      landmarks: result.landmarks ?? [],
      facialTransformationMatrix: result.facialTransformationMatrix ?? null,
      blendshapes: result.blendshapes ?? [],
    }
  }

  async analyze(bitmap: ImageBitmap, timestamp = performance.now()): Promise<VisionAnalysisResult> {
    const hairBitmap = await createImageBitmap(bitmap)
    const [face, hair] = await Promise.all([this.requestFace(bitmap, timestamp), this.requestHair(hairBitmap)])
    return {
      landmarks: face.landmarks ?? [],
      facialTransformationMatrix: face.facialTransformationMatrix ?? null,
      blendshapes: face.blendshapes ?? [],
      headHairMask: hair.mask ?? null,
      headHairMaskWidth: hair.width ?? 0,
      headHairMaskHeight: hair.height ?? 0,
      engineStatus: 'MediaPipe Face Landmarker + MediaPipe HairSegmenter, local browser inference',
    }
  }

  dispose() {
    this.faceWorker?.postMessage({ type: 'dispose' })
    this.hairWorker?.postMessage({ type: 'dispose' })
    this.faceWorker?.terminate()
    this.hairWorker?.terminate()
    this.faceWorker = null
    this.hairWorker = null
    this.faceReady = null
    this.hairReady = null
    for (const request of this.facePending.values()) request.reject(new Error('Scan cancelled.'))
    for (const request of this.hairPending.values()) request.reject(new Error('Scan cancelled.'))
    this.facePending.clear()
    this.hairPending.clear()
  }
}
