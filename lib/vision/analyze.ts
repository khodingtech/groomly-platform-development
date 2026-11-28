import type { GroomingFocus, ScanRecord } from '@/lib/local/database'

type Landmark = { x: number; y: number; z?: number }
type LandmarkSet = Landmark[]
type AnalysisResult = Omit<ScanRecord, 'id' | 'createdAt'>
type AnalysisProgress = (message: string) => void

function detectLandmarks(bitmap: ImageBitmap, onProgress?: AnalysisProgress) {
  return new Promise<LandmarkSet>((resolve, reject) => {
    if (typeof Worker === 'undefined') {
      bitmap.close()
      reject(new Error('This browser does not support local worker-based face analysis. Try an up-to-date browser.'))
      return
    }

    let worker: Worker
    try {
      worker = new Worker('/models/mediapipe/landmark-worker.js', { type: 'module' })
    } catch {
      bitmap.close()
      reject(new Error('The local vision worker could not start. Reload the app and try again.'))
      return
    }
    const timeout = window.setTimeout(() => {
      worker.terminate()
      reject(new Error('On-device analysis took too long on this device. Try a smaller or brighter image.'))
    }, 120_000)
    const finish = () => {
      window.clearTimeout(timeout)
      worker.terminate()
    }

    worker.onmessage = (event: MessageEvent<{ type: string; message?: string; landmarks?: LandmarkSet }>) => {
      if (event.data.type === 'status' && event.data.message) {
        onProgress?.(event.data.message)
        return
      }
      finish()
      if (event.data.type === 'error') {
        reject(new Error(event.data.message || 'The bundled face model could not run.'))
      } else if (event.data.landmarks) {
        resolve(event.data.landmarks)
      } else {
        reject(new Error('The face model returned no landmark data.'))
      }
    }
    worker.onerror = () => {
      finish()
      reject(new Error('The local vision worker could not start. Reload the app and try again.'))
    }

    try {
      worker.postMessage({ bitmap }, [bitmap])
    } catch {
      finish()
      bitmap.close()
      reject(new Error('This browser could not transfer the image to the local vision worker.'))
    }
  })
}

const distance = (a: Landmark, b: Landmark) => Math.hypot(a.x - b.x, a.y - b.y)
const point = (landmarks: LandmarkSet, index: number) => landmarks[index]
const clampPercent = (value: number) => Math.round(Math.max(0, Math.min(100, value)))

export function classifyFaceShape(ratio: number, jawRatio: number) {
  if (ratio < 0.68) return 'Long'
  if (ratio > 0.82 && jawRatio > 0.88) return 'Round'
  if (jawRatio > 0.9) return 'Square'
  if (ratio < 0.76) return 'Oval'
  return 'Diamond / oval'
}

function inPolygon(x: number, y: number, polygon: Array<[number, number]>) {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i]
    const [xj, yj] = polygon[j]
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / ((yj - yi) || 1e-6) + xi) inside = !inside
  }
  return inside
}

function regionDarkness(data: Uint8ClampedArray, width: number, height: number, polygon: Array<[number, number]>, reference: number) {
  const xs = polygon.map(([x]) => x)
  const ys = polygon.map(([, y]) => y)
  const left = Math.max(2, Math.floor(Math.min(...xs) * width))
  const right = Math.min(width - 2, Math.ceil(Math.max(...xs) * width))
  const top = Math.max(2, Math.floor(Math.min(...ys) * height))
  const bottom = Math.min(height - 2, Math.ceil(Math.max(...ys) * height))
  let samples = 0
  let darkTextured = 0
  for (let y = top; y < bottom; y += 4) {
    for (let x = left; x < right; x += 4) {
      if (!inPolygon((x + 0.5) / width, (y + 0.5) / height, polygon)) continue
      const index = (y * width + x) * 4
      const luminance = data[index] * 0.299 + data[index + 1] * 0.587 + data[index + 2] * 0.114
      const rightIndex = index + 4
      const belowIndex = index + width * 4
      const neighbor = (data[rightIndex] * 0.299 + data[rightIndex + 1] * 0.587 + data[rightIndex + 2] * 0.114 + data[belowIndex] * 0.299 + data[belowIndex + 1] * 0.587 + data[belowIndex + 2] * 0.114) / 2
      const localTexture = Math.abs(luminance - neighbor)
      if (luminance < reference * 0.78 && localTexture > 4) darkTextured++
      samples++
    }
  }
  return samples ? clampPercent((darkTextured / samples) * 100 * 2.6) : 0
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

export async function analyzeImage(source: CanvasImageSource, onProgress?: AnalysisProgress, focus: GroomingFocus = 'general'): Promise<AnalysisResult> {
  const canvas = document.createElement('canvas')
  const sourceWidth = source instanceof HTMLVideoElement ? source.videoWidth : source instanceof HTMLImageElement ? source.naturalWidth : (source as HTMLCanvasElement).width
  const sourceHeight = source instanceof HTMLVideoElement ? source.videoHeight : source instanceof HTMLImageElement ? source.naturalHeight : (source as HTMLCanvasElement).height
  if (!Number.isFinite(sourceWidth) || !Number.isFinite(sourceHeight) || sourceWidth < 1 || sourceHeight < 1) {
    throw new Error('The selected image is not ready for local analysis.')
  }
  const scale = Math.min(1, 768 / Math.max(sourceWidth, sourceHeight))
  canvas.width = Math.max(1, Math.round(sourceWidth * scale))
  canvas.height = Math.max(1, Math.round(sourceHeight * scale))
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Your browser could not prepare this image for local analysis.')
  onProgress?.('Resizing the image on this device…')
  context.drawImage(source, 0, 0, canvas.width, canvas.height)
  const image = context.getImageData(0, 0, canvas.width, canvas.height)
  const averageLight = meanLuminance(image.data)
  const lighting: ScanRecord['lighting'] = averageLight < 58 ? 'dim' : averageLight > 205 ? 'bright' : 'good'
  const bitmap = await createImageBitmap(canvas)
  const landmarks = await detectLandmarks(bitmap, onProgress)
  onProgress?.('Calculating local image indicators…')

  const faceWidth = distance(point(landmarks, 234), point(landmarks, 454))
  const faceLength = distance(point(landmarks, 10), point(landmarks, 152))
  const jawWidth = distance(point(landmarks, 172), point(landmarks, 397))
  const ratio = faceWidth / Math.max(faceLength, 0.001)
  const jawRatio = jawWidth / Math.max(faceWidth, 0.001)
  const centerX = point(landmarks, 1).x
  const leftHalf = centerX - point(landmarks, 234).x
  const rightHalf = point(landmarks, 454).x - centerX
  const symmetry = clampPercent(100 - (Math.abs(leftHalf - rightHalf) / Math.max(faceWidth, 0.001)) * 200)

  const beardIndices = [234, 132, 93, 61, 13, 291, 323, 454, 397, 152, 172]
  const beardPolygon = beardIndices.map((index) => [point(landmarks, index).x, point(landmarks, index).y] as [number, number])
  const moustacheIndices = [61, 0, 291, 13, 14]
  const moustachePolygon = moustacheIndices.map((index) => [point(landmarks, index).x, point(landmarks, index).y] as [number, number])
  const cheekLuminance = (index: number) => {
    const x = Math.max(0, Math.min(canvas.width - 1, Math.floor(point(landmarks, index).x * canvas.width)))
    const y = Math.max(0, Math.min(canvas.height - 1, Math.floor(point(landmarks, index).y * canvas.height)))
    let total = 0
    let count = 0
    for (let offsetY = -2; offsetY <= 2; offsetY++) for (let offsetX = -2; offsetX <= 2; offsetX++) {
      const px = Math.max(0, Math.min(canvas.width - 1, x + offsetX))
      const py = Math.max(0, Math.min(canvas.height - 1, y + offsetY))
      const index = (py * canvas.width + px) * 4
      total += image.data[index] * 0.299 + image.data[index + 1] * 0.587 + image.data[index + 2] * 0.114
      count++
    }
    return total / count
  }
  const skinReference = (cheekLuminance(123) + cheekLuminance(352)) / 2
  const beardCoverage = regionDarkness(image.data, canvas.width, canvas.height, beardPolygon, skinReference)
  const moustacheContrast = regionDarkness(image.data, canvas.width, canvas.height, moustachePolygon, skinReference)
  const leftCheekIndices = [234, 132, 61, 172]
  const rightCheekIndices = [454, 323, 291, 397]
  const chinIndices = [149, 176, 152, 377, 378, 400]
  const regionPolygon = (indices: number[]) => indices.map((index) => [point(landmarks, index).x, point(landmarks, index).y] as [number, number])
  const leftCheekCoverage = regionDarkness(image.data, canvas.width, canvas.height, regionPolygon(leftCheekIndices), skinReference)
  const rightCheekCoverage = regionDarkness(image.data, canvas.width, canvas.height, regionPolygon(rightCheekIndices), skinReference)
  const chinCoverage = regionDarkness(image.data, canvas.width, canvas.height, regionPolygon(chinIndices), skinReference)
  const cheekCoverage = clampPercent((leftCheekCoverage + rightCheekCoverage) / 2)
  const regionalCoverage = [leftCheekCoverage, rightCheekCoverage, chinCoverage]
  const regionalMean = regionalCoverage.reduce((total, value) => total + value, 0) / regionalCoverage.length
  const beardPatchiness = clampPercent(Math.sqrt(regionalCoverage.reduce((total, value) => total + (value - regionalMean) ** 2, 0) / regionalCoverage.length))
  const foreheadIndices = [10, 109, 67, 103, 54, 21, 284, 332, 297, 338]
  const leftForeheadIndices = [10, 109, 67, 103, 54, 21]
  const rightForeheadIndices = [10, 338, 297, 332, 284, 251]
  const leftForeheadContrast = regionDarkness(image.data, canvas.width, canvas.height, regionPolygon(leftForeheadIndices), skinReference)
  const rightForeheadContrast = regionDarkness(image.data, canvas.width, canvas.height, regionPolygon(rightForeheadIndices), skinReference)
  const hairlineSymmetry = clampPercent(100 - Math.abs(leftForeheadContrast - rightForeheadContrast))
  const hairlineContrast = clampPercent((leftForeheadContrast + rightForeheadContrast) / 2)
  const foreheadExposure = clampPercent(distance(point(landmarks, 10), point(landmarks, 9)) / Math.max(faceLength, 0.001) * 500)
  const focusRecommendation: Record<GroomingFocus, string> = {
    beard: 'Beard focus: compare beard-region estimates only across photos with similar lighting, angle and grooming length.',
    moustache: 'Moustache focus: use the upper-lip contrast as a visual proxy; it does not identify individual hairs.',
    forehead: 'Forehead focus: this upper-forehead proxy is not a measured hairline or scalp exposure.',
    general: 'General focus: use consistent photos to compare visible appearance, not biological growth.',
  }
  const coverageRecommendation = beardCoverage < 28
    ? 'Try the same angle and lighting over time for a more useful visual comparison.'
    : beardCoverage < 58
      ? 'Keep grooming comfortable and consistent; the coverage estimate is an image heuristic, not a growth forecast.'
      : 'Choose grooming tools and products based on comfort and personal preference.'
  const recommendations = [focusRecommendation[focus], coverageRecommendation]

  return {
    imageDataUrl: canvas.toDataURL('image/webp', 0.76),
    imageWidth: canvas.width,
    imageHeight: canvas.height,
    landmarks: landmarks.map(({ x, y }) => [Number(x.toFixed(5)), Number(y.toFixed(5))]),
    regions: {
      face: [10, 338, 297, 332, 284, 251, 389, 356, 454, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 234, 93, 132, 58],
      jawline: [234, 172, 136, 150, 149, 176, 152, 377, 378, 397, 454],
      chin: chinIndices,
      beard: beardIndices,
      moustache: moustacheIndices,
      leftCheek: leftCheekIndices,
      rightCheek: rightCheekIndices,
      forehead: foreheadIndices,
    },
    faceShape: classifyFaceShape(ratio, jawRatio),
    landmarkCount: landmarks.length,
    faceRatio: Number(ratio.toFixed(3)),
    beardCoverage,
    beardPatchiness,
    cheekCoverage,
    moustacheContrast,
    foreheadExposure,
    hairlineContrast,
    hairlineSymmetry,
    symmetry,
    lighting,
    recommendations,
  }
}
