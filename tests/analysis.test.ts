import { describe, expect, it } from 'vitest'
import { classifyFaceShape } from '@/lib/vision/analyze'
import { calculateLandmarkStability, estimateFacePose, evaluateScanQuality } from '@/lib/scanning/quality'
import { compareFrontScans } from '@/lib/scanning/comparison-engine'
import type { ScanRecord } from '@/lib/local/database'
import type { Landmark3D } from '@/lib/scanning/types'

function faceLandmarks(yawDegrees = 0): Landmark3D[] {
  const points = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 }))
  const left = { x: 0.3, y: 0.48, z: 0 }
  const right = { x: 0.7, y: 0.48, z: 0 }
  const yawOffset = Math.tan(yawDegrees * Math.PI / 180) * 0.4 / 3
  points[234] = left
  points[454] = right
  points[10] = { x: 0.5, y: 0.2, z: 0 }
  points[152] = { x: 0.5, y: 0.8, z: 0 }
  points[1] = { x: 0.5 + yawOffset, y: 0.5, z: 0 }
  points[33] = { x: 0.4, y: 0.4, z: 0 }
  points[263] = { x: 0.6, y: 0.4, z: 0 }
  points[105] = { x: 0.42, y: 0.39, z: 0 }
  points[334] = { x: 0.58, y: 0.39, z: 0 }
  return points
}

function texturedImageData(width = 96, height = 96): ImageData {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const offset = (y * width + x) * 4
    const value = (x + y) % 2 === 0 ? 80 : 175
    data[offset] = value
    data[offset + 1] = value
    data[offset + 2] = value
    data[offset + 3] = 255
  }
  return { data, width, height, colorSpace: 'srgb' } as ImageData
}

describe('face-shape geometry labels', () => {
  it('labels a low width-to-length ratio as long', () => {
    expect(classifyFaceShape(0.64, 0.82)).toBe('Long')
  })

  it('uses both face and jaw ratios for broad shapes', () => {
    expect(classifyFaceShape(0.86, 0.91)).toBe('Round')
    expect(classifyFaceShape(0.78, 0.93)).toBe('Square')
  })

  it('keeps less certain geometries in broad estimate categories', () => {
    expect(classifyFaceShape(0.72, 0.8)).toBe('Oval')
    expect(classifyFaceShape(0.79, 0.8)).toBe('Diamond / oval')
  })
})

describe('scan quality and pose rules', () => {
  it('accepts a centered, stable front view with clear edges', () => {
    const landmarks = faceLandmarks()
    const pose = estimateFacePose(landmarks, null)
    const report = evaluateScanQuality({ landmarks, imageData: texturedImageData(), angle: 'front', pose, stabilityScore: 100 })
    expect(report.accepted).toBe(true)
    expect(report.factors.framing).toBe(100)
    expect(report.guidance).toContain('Capture')
  })

  it('routes positive and negative turn estimates to subject-left and subject-right stages', () => {
    const imageData = texturedImageData()
    const leftPose = estimateFacePose(faceLandmarks(32), null)
    const rightPose = estimateFacePose(faceLandmarks(-32), null)
    expect(evaluateScanQuality({ landmarks: faceLandmarks(32), imageData, angle: 'left', pose: leftPose, stabilityScore: 100 }).accepted).toBe(true)
    expect(evaluateScanQuality({ landmarks: faceLandmarks(-32), imageData, angle: 'right', pose: rightPose, stabilityScore: 100 }).accepted).toBe(true)
    expect(evaluateScanQuality({ landmarks: faceLandmarks(), imageData, angle: 'left', pose: estimateFacePose(faceLandmarks(), null), stabilityScore: 100 }).accepted).toBe(false)
  })

  it('rejects off-centre and soft frames with actionable reasons', () => {
    const offCentre = faceLandmarks()
    offCentre[234] = { x: 0.5, y: 0.48, z: 0 }
    offCentre[454] = { x: 0.9, y: 0.48, z: 0 }
    offCentre[1] = { x: 0.7, y: 0.5, z: 0 }
    const offCentreReport = evaluateScanQuality({ landmarks: offCentre, imageData: texturedImageData(), angle: 'front', pose: estimateFacePose(offCentre, null), stabilityScore: 100 })
    expect(offCentreReport.accepted).toBe(false)
    expect(offCentreReport.issues).toContain('Centre your face inside the guide.')

    const flat = new Uint8ClampedArray(96 * 96 * 4).fill(120)
    const softImage = { data: flat, width: 96, height: 96, colorSpace: 'srgb' } as ImageData
    const softReport = evaluateScanQuality({ landmarks: faceLandmarks(), imageData: softImage, angle: 'front', pose: estimateFacePose(faceLandmarks(), null), stabilityScore: 100 })
    expect(softReport.accepted).toBe(false)
    expect(softReport.issues).toContain('Hold still and clean the camera lens; the image looks soft.')
  })

  it('scores stable landmarks only after multiple frames', () => {
    const points = faceLandmarks()
    expect(calculateLandmarkStability([points, points])).toBe(50)
    expect(calculateLandmarkStability([points, points, points])).toBe(100)
  })

  it('compares accepted front-view estimates and marks missing hair masks as unavailable', () => {
    const makeScan = (id: string, beardCoverage: number): ScanRecord => ({
      id,
      createdAt: '2026-02-01T10:00:00.000Z',
      imageDataUrl: 'data:image/webp;base64,AA==',
      imageWidth: 32,
      imageHeight: 32,
      landmarks: [[0.5, 0.5]],
      regions: {},
      faceShape: 'Oval',
      landmarkCount: 478,
      faceRatio: 0.75,
      beardCoverage,
      moustacheContrast: 10,
      symmetry: 95,
      lighting: 'good',
      recommendations: [],
      captures: [{
        angle: 'front',
        capturedAt: '2026-02-01T10:00:00.000Z',
        imageDataUrl: 'data:image/webp;base64,AA==',
        imageWidth: 32,
        imageHeight: 32,
        landmarks3d: [],
        facialTransformationMatrix: null,
        blendshapes: [],
        pose: { yawDegrees: 0, pitchDegrees: 0, rollDegrees: 0, source: 'landmark-proxy' },
        quality: { score: 95, accepted: true, factors: { framing: 100, pose: 100, visibility: null, lighting: 100, sharpness: 90, stability: 100 }, issues: [], guidance: 'Ready.' },
        headHair: null,
        facialHairAppearance: { lowerFace: beardCoverage, leftCheek: 20, rightCheek: 20, chin: 20, moustache: 10, label: 'unvalidated-image-texture-proxy' },
      }],
    })
    const comparison = compareFrontScans(makeScan('newer', 35), makeScan('older', 21))

    expect(comparison.qualityComparable).toBe(true)
    expect(comparison.textureProxyDifference).toBe(14)
    expect(comparison.headHairMaskAreaDifference).toBeNull()
    expect(comparison.warnings.join(' ')).toContain('not proof of biological growth')
  })
})
