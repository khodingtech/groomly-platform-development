import { FaceLandmarker, FilesetResolver } from './vision_bundle.mjs'

self.addEventListener('message', async (event) => {
  const { bitmap } = event.data
  let landmarker

  try {
    self.postMessage({ type: 'status', message: 'Loading the bundled face landmark model…' })
    const vision = await FilesetResolver.forVisionTasks('/models/mediapipe', true)
    landmarker = await FaceLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: '/models/face_landmarker.task', delegate: 'CPU' },
      runningMode: 'IMAGE',
      numFaces: 1,
      minFaceDetectionConfidence: 0.55,
      minFacePresenceConfidence: 0.55,
      minTrackingConfidence: 0.5,
    })

    self.postMessage({ type: 'status', message: 'Detecting facial landmarks on this device…' })
    const result = landmarker.detect(bitmap)
    const landmarks = result.faceLandmarks[0]
    if (!landmarks || landmarks.length < 455) {
      throw new Error('No clear face was detected. Try a front-facing, well-lit photo with your full face in frame.')
    }
    self.postMessage({ type: 'result', landmarks: landmarks.map(({ x, y }) => ({ x, y })) })
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'The bundled face model could not run.'
    const message = /fetch|network|load.*model/i.test(detail)
      ? 'The local scan model could not be downloaded. Connect once to load the bundled model, then future scans can work offline.'
      : detail
    self.postMessage({ type: 'error', message })
  } finally {
    bitmap.close()
    landmarker?.close()
  }
})
