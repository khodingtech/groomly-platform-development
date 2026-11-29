import type { HeadHairAnalysis, Landmark3D } from './types'

function estimateHairlinePosition(mask: Uint8Array, width: number, height: number, landmarks: Landmark3D[]) {
  const left = landmarks[234]
  const right = landmarks[454]
  const forehead = landmarks[10]
  const leftBrow = landmarks[105]
  const rightBrow = landmarks[334]
  if (!left || !right || !forehead || !leftBrow || !rightBrow) return null
  const xStart = Math.max(0, Math.floor(Math.min(left.x, right.x) * width))
  const xEnd = Math.min(width - 1, Math.ceil(Math.max(left.x, right.x) * width))
  const eyeLine = Math.min(height - 1, Math.ceil(((leftBrow.y + rightBrow.y) / 2) * height))
  let lastHairY = -1
  for (let y = 0; y <= eyeLine; y += 2) {
    for (let x = xStart; x <= xEnd; x += 2) {
      if (mask[y * width + x] === 1) lastHairY = Math.max(lastHairY, y)
    }
  }
  if (lastHairY < 0 || eyeLine <= forehead.y * height) return null
  const foreheadSpan = eyeLine - forehead.y * height
  return Math.round(Math.max(0, Math.min(100, ((lastHairY - forehead.y * height) / foreheadSpan) * 100)))
}

export function analyzeHeadHairMask(mask: Uint8Array, width: number, height: number, landmarks: Landmark3D[]): HeadHairAnalysis | null {
  if (!mask.length || width < 1 || height < 1) return null
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return null
  const output = context.createImageData(width, height)
  let hairPixels = 0
  for (let pixel = 0; pixel < mask.length; pixel++) {
    if (mask[pixel] !== 1) continue
    const offset = pixel * 4
    output.data[offset] = 181
    output.data[offset + 1] = 213
    output.data[offset + 2] = 192
    output.data[offset + 3] = 145
    hairPixels++
  }
  context.putImageData(output, 0, 0)
  return {
    engine: 'mediapipe-hair-segmenter',
    coveragePercent: Math.round(hairPixels / Math.max(mask.length, 1) * 100),
    hairlinePositionPercent: estimateHairlinePosition(mask, width, height, landmarks),
    maskDataUrl: canvas.toDataURL('image/png'),
    maskWidth: width,
    maskHeight: height,
    note: 'Head-hair segmentation only. Not beard segmentation, total scalp coverage, or a validated hairline measurement.',
  }
}
