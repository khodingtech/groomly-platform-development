import { FilesetResolver, ImageSegmenter } from './vision_bundle.mjs'

let imageSegmenter
let visionFileset
let taskQueue = Promise.resolve()
let preferGpu = false

const postStatus = (message) => self.postMessage({ type: 'status', message })

async function createSegmenter() {
  if (!preferGpu) {
    postStatus('Head-hair segmentation is using the local CPU/WASM path for this device.')
    return ImageSegmenter.createFromOptions(visionFileset, {
      baseOptions: { modelAssetPath: '/models/hair_segmentation.tflite', delegate: 'CPU' },
      runningMode: 'IMAGE',
      outputCategoryMask: true,
      outputConfidenceMasks: false,
    })
  }
  try {
    return await ImageSegmenter.createFromOptions(visionFileset, {
      baseOptions: { modelAssetPath: '/models/hair_segmentation.tflite', delegate: 'GPU' },
      runningMode: 'IMAGE',
      outputCategoryMask: true,
      outputConfidenceMasks: false,
    })
  } catch {
    postStatus('Head-hair segmentation is using the local CPU/WASM fallback on this browser.')
    visionFileset = await FilesetResolver.forVisionTasks('/models/mediapipe', true)
    return ImageSegmenter.createFromOptions(visionFileset, {
      baseOptions: { modelAssetPath: '/models/hair_segmentation.tflite', delegate: 'CPU' },
      runningMode: 'IMAGE',
      outputCategoryMask: true,
      outputConfidenceMasks: false,
    })
  }
}

async function initialize(useGpu = preferGpu) {
  if (imageSegmenter) return
  preferGpu = useGpu
  postStatus('Loading the bundled head-hair segmentation model…')
  visionFileset = await FilesetResolver.forVisionTasks('/models/mediapipe', true)
  imageSegmenter = await createSegmenter()
  self.postMessage({ type: 'ready' })
}

async function processMessage({ type, id, bitmap, preferGpu: useGpu }) {
  if (type === 'dispose') {
    imageSegmenter?.close()
    imageSegmenter = undefined
    return
  }

  try {
    if (type === 'initialize') {
      await initialize(useGpu)
      return
    }
    if (type !== 'analysis') return
    await initialize(useGpu)
    if (!(bitmap instanceof ImageBitmap)) throw new Error('The image frame could not be prepared for local head-hair analysis.')
    const result = imageSegmenter.segment(bitmap)
    const categoryMask = result.categoryMask
    if (!categoryMask) throw new Error('The head-hair model returned no segmentation mask.')
    const mask = categoryMask.getAsUint8Array().slice()
    const response = { type: 'analysis', id, mask, width: categoryMask.width, height: categoryMask.height }
    categoryMask.close()
    result.confidenceMasks?.forEach((confidenceMask) => confidenceMask.close())
    self.postMessage(response, [mask.buffer])
  } catch (error) {
    self.postMessage({ type: 'error', id, message: error instanceof Error ? error.message : 'The head-hair model could not analyse this image.' })
  } finally {
    bitmap?.close?.()
  }
}

self.addEventListener('message', (event) => {
  taskQueue = taskQueue.then(() => processMessage(event.data)).catch(() => undefined)
})
