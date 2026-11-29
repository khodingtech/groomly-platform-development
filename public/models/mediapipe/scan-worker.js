import { FaceLandmarker, FilesetResolver } from './vision_bundle.mjs'

let faceLandmarker
let lastTimestamp = 0
let taskQueue = Promise.resolve()
let preferGpuDelegate = false

const postStatus = (message) => self.postMessage({ type: 'status', message })

async function createFaceLandmarker() {
  if (!preferGpuDelegate) {
    postStatus('Face landmarks are using the local CPU/WASM path for this device.')
    return FaceLandmarker.createFromOptions(await FilesetResolver.forVisionTasks('/models/mediapipe', true), {
      baseOptions: { modelAssetPath: '/models/face_landmarker.task', delegate: 'CPU' },
      runningMode: 'VIDEO',
      numFaces: 1,
      minFaceDetectionConfidence: 0.55,
      minFacePresenceConfidence: 0.55,
      minTrackingConfidence: 0.55,
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: true,
    })
  }
  const visionFileset = await FilesetResolver.forVisionTasks('/models/mediapipe', true)
  try {
    return await FaceLandmarker.createFromOptions(visionFileset, {
      baseOptions: { modelAssetPath: '/models/face_landmarker.task', delegate: 'GPU' },
      runningMode: 'VIDEO',
      numFaces: 1,
      minFaceDetectionConfidence: 0.55,
      minFacePresenceConfidence: 0.55,
      minTrackingConfidence: 0.55,
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: true,
    })
  } catch {
    postStatus('Face landmarks are using the local CPU/WASM fallback on this browser.')
    const fallbackFileset = await FilesetResolver.forVisionTasks('/models/mediapipe', true)
    return FaceLandmarker.createFromOptions(fallbackFileset, {
      baseOptions: { modelAssetPath: '/models/face_landmarker.task', delegate: 'CPU' },
      runningMode: 'VIDEO',
      numFaces: 1,
      minFaceDetectionConfidence: 0.55,
      minFacePresenceConfidence: 0.55,
      minTrackingConfidence: 0.55,
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: true,
    })
  }
}

async function initialize(useGpu = preferGpuDelegate) {
  if (faceLandmarker) return
  preferGpuDelegate = useGpu
  postStatus('Loading the bundled face model and local runtime…')
  faceLandmarker = await createFaceLandmarker()
  const mesh = FaceLandmarker.FACE_LANDMARKS_TESSELATION.map(({ start, end }) => [start, end])
  self.postMessage({ type: 'ready', mesh })
}

function ensureTimestamp(timestamp) {
  lastTimestamp = Math.max(Number.isFinite(timestamp) ? timestamp : 0, lastTimestamp + 1)
  return lastTimestamp
}

async function processMessage({ type, id, bitmap, timestamp, preferGpu }) {
  if (type === 'dispose') {
    faceLandmarker?.close()
    faceLandmarker = undefined
    return
  }

  try {
    if (type === 'initialize') {
      await initialize(preferGpu)
      return
    }
    if (type !== 'frame') return
    await initialize(preferGpu)
    if (!(bitmap instanceof ImageBitmap)) throw new Error('The image frame could not be prepared for local face analysis.')
    const result = faceLandmarker.detectForVideo(bitmap, ensureTimestamp(timestamp))
    const face = result.faceLandmarks[0]
    if (!face || face.length < 468) throw new Error('No stable face mesh was detected. Centre your face and try again.')
    self.postMessage({
      type: 'frame',
      id,
      landmarks: face.map(({ x, y, z = 0, visibility, presence }) => ({ x, y, z, visibility, presence })),
      facialTransformationMatrix: result.facialTransformationMatrixes?.[0]?.data ? Array.from(result.facialTransformationMatrixes[0].data) : null,
      blendshapes: (result.faceBlendshapes?.[0]?.categories ?? []).map(({ categoryName, score }) => [categoryName, score]),
    })
  } catch (error) {
    self.postMessage({ type: 'error', id, message: error instanceof Error ? error.message : 'The local face model could not analyse this image.' })
  } finally {
    bitmap?.close?.()
  }
}

self.addEventListener('message', (event) => {
  taskQueue = taskQueue.then(() => processMessage(event.data)).catch(() => undefined)
})
