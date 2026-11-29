import type { Landmark3D } from './types'

export interface FaceGeometry {
  faceShape: string
  faceRatio: number
  jawRatio: number
  symmetry: number
  foreheadExposure: number
  regions: Record<string, number[]>
}

const distance = (a: Landmark3D, b: Landmark3D) => Math.hypot(a.x - b.x, a.y - b.y)
const percent = (value: number) => Math.round(Math.max(0, Math.min(100, value)))

export function classifyFaceShape(ratio: number, jawRatio: number) {
  if (ratio < 0.68) return 'Long'
  if (ratio > 0.82 && jawRatio > 0.88) return 'Round'
  if (jawRatio > 0.9) return 'Square'
  if (ratio < 0.76) return 'Oval'
  return 'Diamond / oval'
}

export function analyzeFaceGeometry(points: Landmark3D[]): FaceGeometry {
  const point = (index: number) => points[index]
  const faceWidth = distance(point(234), point(454))
  const faceLength = distance(point(10), point(152))
  const jawWidth = distance(point(172), point(397))
  const faceRatio = faceWidth / Math.max(faceLength, 0.001)
  const jawRatio = jawWidth / Math.max(faceWidth, 0.001)
  const centerX = point(1).x
  const leftHalf = centerX - point(234).x
  const rightHalf = point(454).x - centerX
  const symmetry = percent(100 - (Math.abs(leftHalf - rightHalf) / Math.max(faceWidth, 0.001)) * 200)
  return {
    faceShape: classifyFaceShape(faceRatio, jawRatio),
    faceRatio: Number(faceRatio.toFixed(3)),
    jawRatio: Number(jawRatio.toFixed(3)),
    symmetry,
    foreheadExposure: percent(distance(point(10), point(9)) / Math.max(faceLength, 0.001) * 500),
    regions: {
      face: [10, 338, 297, 332, 284, 251, 389, 356, 454, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 234, 93, 132, 58],
      jawline: [234, 172, 136, 150, 149, 176, 152, 377, 378, 397, 454],
      chin: [149, 176, 152, 377, 378, 400],
      beard: [234, 132, 93, 61, 13, 291, 323, 454, 397, 152, 172],
      moustache: [61, 0, 291, 13, 14],
      leftCheek: [234, 132, 61, 172],
      rightCheek: [454, 323, 291, 397],
      forehead: [10, 109, 67, 103, 54, 21, 284, 332, 297, 338],
    },
  }
}
