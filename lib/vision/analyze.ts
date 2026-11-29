import type { GroomingFocus, ScanRecord } from '@/lib/local/database'
import { analyzeFaceGeometry, classifyFaceShape } from '@/lib/scanning/face-geometry-engine'
import { estimateFacialHairAppearanceProxy } from '@/lib/scanning/facial-hair-engine'
import { analyzeHeadHairMask } from '@/lib/scanning/head-hair-engine'
import { BrowserScanEngine } from '@/lib/scanning/engine-client'
import { evaluateScanQuality, estimateFacePose } from '@/lib/scanning/quality'
import type { ScanAngle } from '@/lib/scanning/types'

export { classifyFaceShape }
type AnalysisResult = Omit<ScanRecord, 'id' | 'createdAt' | 'captures'>
type AnalysisProgress = (message: string) => void

function sourceDimensions(source: CanvasImageSource) {
  if (source instanceof HTMLVideoElement) return { width: source.videoWidth, height: source.videoHeight }
  if (source instanceof HTMLImageElement) return { width: source.naturalWidth, height: source.naturalHeight }
  if (source instanceof HTMLCanvasElement) return { width: source.width, height: source.height }
  if (source instanceof ImageBitmap) return { width: source.width, height: source.height }
  if (typeof VideoFrame !== 'undefined' && source instanceof VideoFrame) return { width: source.displayWidth, height: source.displayHeight }
  return { width: 0, height: 0 }
}

function meanLuminance(data: Uint8ClampedArray) {
  let total = 0
  let count = 0
  for (let index = 0; index < data.length; index += 48) {
    total += data[index] * 0.299 + data[index + 1] * 0.587 + data[index + 2] * 0.114
    count++
  }
  return count ? total / count : 0
}

export async function analyzeImage(
  source: CanvasImageSource,
  onProgress?: AnalysisProgress,
  focus: GroomingFocus = 'general',
  engine?: BrowserScanEngine,
  angle: ScanAngle = 'front',
  stabilityScore?: number,
): Promise<AnalysisResult> {
  const { width: sourceWidth, height: sourceHeight } = sourceDimensions(source)
  if (!Number.isFinite(sourceWidth) || !Number.isFinite(sourceHeight) || sourceWidth < 1 || sourceHeight < 1) {
    throw new Error('The selected image is not ready for local analysis.')
  }
  const scale = Math.min(1, 768 / Math.max(sourceWidth, sourceHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(sourceWidth * scale))
  canvas.height = Math.max(1, Math.round(sourceHeight * scale))
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Your browser could not prepare this image for local analysis.')
  onProgress?.('Resizing the image on this device…')
  context.drawImage(source, 0, 0, canvas.width, canvas.height)
  const image = context.getImageData(0, 0, canvas.width, canvas.height)
  const averageLight = meanLuminance(image.data)
  const bitmap = await createImageBitmap(canvas)
  const ownsEngine = !engine
  const localEngine = engine ?? new BrowserScanEngine(onProgress)
  let vision
  try {
    onProgress?.('Preparing local face and head-hair models…')
    vision = await localEngine.analyze(bitmap)
  } finally {
    if (ownsEngine) localEngine.dispose()
  }
  onProgress?.('Combining local geometry and segmentation outputs…')

  const landmarks = vision.landmarks
  const geometry = analyzeFaceGeometry(landmarks)
  const pose = estimateFacePose(landmarks, vision.facialTransformationMatrix)
  const quality = evaluateScanQuality({ landmarks, imageData: image, angle, pose, stabilityScore })
  const facialHair = estimateFacialHairAppearanceProxy(image, landmarks)
  const headHair = vision.headHairMask
    ? analyzeHeadHairMask(vision.headHairMask, vision.headHairMaskWidth, vision.headHairMaskHeight, landmarks)
    : null
  const focusRecommendation: Record<GroomingFocus, string> = {
    beard: 'Beard focus: compare the same visible face regions under similar light and grooming length.',
    moustache: 'Moustache focus: the upper-lip value is a texture proxy, not a hair count or segmentation mask.',
    forehead: 'Hair focus: the model marks visible head hair only; a frontal photo cannot assess the crown or back of the scalp.',
    general: 'General focus: compare only similarly framed photos; differences can come from light, angle, or camera changes.',
  }
  const recommendations = [focusRecommendation[focus], 'Visual estimates are not calibrated to ground truth and should not be interpreted as biological growth or diagnosis.']
  const lighting: ScanRecord['lighting'] = quality.factors.lighting >= 50 ? 'good' : averageLight > 128 ? 'bright' : 'dim'

  return {
    imageDataUrl: canvas.toDataURL('image/webp', 0.76),
    imageWidth: canvas.width,
    imageHeight: canvas.height,
    landmarks: landmarks.map(({ x, y }) => [Number(x.toFixed(5)), Number(y.toFixed(5))]),
    regions: geometry.regions,
    faceShape: geometry.faceShape,
    landmarkCount: landmarks.length,
    faceRatio: geometry.faceRatio,
    beardCoverage: facialHair.lowerFace,
    cheekCoverage: Math.round((facialHair.leftCheek + facialHair.rightCheek) / 2),
    moustacheContrast: facialHair.moustache,
    symmetry: geometry.symmetry,
    lighting,
    recommendations,
    analysisVersion: 2,
    pose,
    quality,
    headHair,
    facialHairEngine: 'image-texture-proxy-only',
    facialHairAppearance: facialHair,
    landmarks3d: landmarks.map(({ x, y, z }) => [Number(x.toFixed(5)), Number(y.toFixed(5)), Number(z.toFixed(5))]),
    facialTransformationMatrix: vision.facialTransformationMatrix,
    blendshapes: vision.blendshapes,
  }
}
