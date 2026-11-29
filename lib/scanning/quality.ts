import type { FacePoseEstimate, Landmark3D, ScanAngle, ScanQualityReport } from './types'

const clamp = (value: number, min = 0, max = 100) => Math.max(min, Math.min(max, value))
const radiansToDegrees = (radians: number) => radians * 180 / Math.PI
const landmark = (points: Landmark3D[], index: number) => points[index]

export function estimateFacePose(points: Landmark3D[], matrix: number[] | null): FacePoseEstimate {
  if (matrix && matrix.length >= 16 && matrix.every(Number.isFinite)) {
    const r00 = matrix[0]
    const r10 = matrix[1]
    const r20 = matrix[2]
    const r21 = matrix[6]
    const r22 = matrix[10]
    const yaw = Math.asin(Math.max(-1, Math.min(1, -r20)))
    const pitch = Math.atan2(r21, r22)
    const roll = Math.atan2(r10, r00)
    if ([yaw, pitch, roll].every(Number.isFinite)) {
      return {
        yawDegrees: radiansToDegrees(yaw),
        pitchDegrees: radiansToDegrees(pitch),
        rollDegrees: radiansToDegrees(roll),
        source: 'transformation-matrix',
      }
    }
  }

  const nose = landmark(points, 1)
  const left = landmark(points, 234)
  const right = landmark(points, 454)
  const forehead = landmark(points, 10)
  const chin = landmark(points, 152)
  const eyeLeft = landmark(points, 33)
  const eyeRight = landmark(points, 263)
  if (!nose || !left || !right || !forehead || !chin || !eyeLeft || !eyeRight) {
    return { yawDegrees: 0, pitchDegrees: 0, rollDegrees: 0, source: 'landmark-proxy' }
  }

  const faceWidth = Math.max(Math.abs(right.x - left.x), 0.001)
  const cheekMidpoint = (left.x + right.x) / 2
  const faceHeight = Math.max(Math.abs(chin.y - forehead.y), 0.001)
  const eyeMidpointY = (eyeLeft.y + eyeRight.y) / 2
  const noseRelativeY = (nose.y - eyeMidpointY) / faceHeight
  const yawDegrees = radiansToDegrees(Math.atan2((nose.x - cheekMidpoint) * 3, faceWidth))
  const pitchDegrees = radiansToDegrees(Math.atan2((noseRelativeY - 0.28) * 1.8, 1))
  const rollDegrees = radiansToDegrees(Math.atan2(eyeRight.y - eyeLeft.y, eyeRight.x - eyeLeft.x))
  return { yawDegrees, pitchDegrees, rollDegrees, source: 'landmark-proxy' }
}

function imageQuality(data: Uint8ClampedArray, width: number, height: number, bounds: { left: number; right: number; top: number; bottom: number }) {
  let total = 0
  let count = 0
  let darkClipped = 0
  let brightClipped = 0
  let edgeTotal = 0
  let edgeCount = 0
  const left = Math.max(1, Math.floor(bounds.left * width))
  const right = Math.min(width - 1, Math.ceil(bounds.right * width))
  const top = Math.max(1, Math.floor(bounds.top * height))
  const bottom = Math.min(height - 1, Math.ceil(bounds.bottom * height))

  for (let y = 1; y < height - 1; y += 3) {
    for (let x = 1; x < width - 1; x += 3) {
      const offset = (y * width + x) * 4
      const luminance = data[offset] * 0.299 + data[offset + 1] * 0.587 + data[offset + 2] * 0.114
      total += luminance
      count++
      if (luminance <= 5) darkClipped++
      if (luminance >= 250) brightClipped++
      if (x >= left && x < right && y >= top && y < bottom) {
        const center = luminance * 4
        const leftOffset = offset - 4
        const rightOffset = offset + 4
        const aboveOffset = offset - width * 4
        const belowOffset = offset + width * 4
        const neighborhood = (pixelOffset: number) => data[pixelOffset] * 0.299 + data[pixelOffset + 1] * 0.587 + data[pixelOffset + 2] * 0.114
        edgeTotal += Math.abs(center - neighborhood(leftOffset) - neighborhood(rightOffset) - neighborhood(aboveOffset) - neighborhood(belowOffset))
        edgeCount++
      }
    }
  }

  const mean = count ? total / count : 0
  const darkRatio = count ? darkClipped / count : 1
  const brightRatio = count ? brightClipped / count : 1
  const edgeEnergy = edgeCount ? edgeTotal / edgeCount : 0
  const lighting = darkRatio > 0.45 || brightRatio > 0.35 || mean < 18 || mean > 246 ? 25 : 100
  const sharpness = clamp((edgeEnergy - 2) * 7, 0, 100)
  return { lighting, sharpness, edgeEnergy, darkRatio, brightRatio }
}

function poseFactor(angle: ScanAngle, pose: FacePoseEstimate) {
  const yaw = pose.yawDegrees
  const aligned = angle === 'front'
    ? Math.abs(yaw) <= 20
    : angle === 'left'
      ? yaw >= 18 && yaw <= 58
      : yaw <= -18 && yaw >= -58
  const pitchAligned = Math.abs(pose.pitchDegrees) <= 22
  const rollAligned = Math.abs(pose.rollDegrees) <= 18
  return { aligned: aligned && pitchAligned && rollAligned, score: aligned && pitchAligned && rollAligned ? 100 : 25 }
}

export function evaluateScanQuality(options: {
  landmarks: Landmark3D[]
  imageData: ImageData
  angle: ScanAngle
  pose: FacePoseEstimate
  stabilityScore?: number
}): ScanQualityReport {
  const { landmarks, imageData, angle, pose } = options
  const stability = options.stabilityScore === undefined ? null : clamp(options.stabilityScore)
  const issues: string[] = []
  if (landmarks.length < 468) {
    return {
      score: 0,
      accepted: false,
      factors: { framing: 0, pose: 0, visibility: null, lighting: 0, sharpness: 0, stability },
      issues: ['A stable face mesh was not detected.'],
      guidance: 'Centre your full face in the frame and try again.',
    }
  }

  const left = landmark(landmarks, 234)
  const right = landmark(landmarks, 454)
  const top = landmark(landmarks, 10)
  const bottom = landmark(landmarks, 152)
  const nose = landmark(landmarks, 1)
  const faceBounds = {
    left: Math.min(left.x, right.x),
    right: Math.max(left.x, right.x),
    top: Math.min(top.y, nose.y),
    bottom: Math.max(bottom.y, nose.y),
  }
  const faceWidth = faceBounds.right - faceBounds.left
  const faceHeight = bottom.y - top.y
  const centerX = (faceBounds.left + faceBounds.right) / 2
  const centerY = (top.y + bottom.y) / 2
  const clipped = faceBounds.left < 0.015 || faceBounds.right > 0.985 || top.y < 0.015 || bottom.y > 0.985
  const sizeOkay = faceHeight >= 0.32 && faceHeight <= 0.88 && faceWidth >= 0.18
  const centered = Math.abs(centerX - 0.5) <= 0.18 && Math.abs(centerY - 0.5) <= 0.23
  const framingScore = (sizeOkay ? 50 : 15) + (centered ? 35 : 10) + (clipped ? 0 : 15)
  if (clipped) issues.push('Keep your full face inside the frame.')
  if (!sizeOkay) issues.push(faceHeight < 0.32 ? 'Move closer so your face fills more of the guide.' : 'Move a little further away.')
  if (!centered) issues.push('Centre your face inside the guide.')

  const poseResult = poseFactor(angle, pose)
  const criticalLandmarks = [234, 454, 10, 152, 1, 33, 263, 61, 291, 13, 14, 0, 172, 397, 149, 377]
  const visibilityScores = criticalLandmarks.map((index) => landmarks[index]?.visibility).filter((value): value is number => Number.isFinite(value))
  const visibility = visibilityScores.length >= 8 ? Math.round(clamp(visibilityScores.reduce((sum, value) => sum + value, 0) / visibilityScores.length * 100)) : null
  if (visibility !== null && visibility < 60) issues.push('Landmark visibility is low. Remove obstructions from your forehead, eyes, cheeks and mouth.')
  if (!poseResult.aligned) {
    issues.push(angle === 'front' ? 'Face the camera directly and keep your chin level.' : angle === 'left' ? 'Turn your face slightly to your left, about 30–45 degrees.' : 'Turn your face slightly to your right, about 30–45 degrees.')
  }

  const quality = imageQuality(imageData.data, imageData.width, imageData.height, faceBounds)
  if (quality.lighting < 50) issues.push('Improve the light: face a window or move out of direct backlight.')
  if (quality.sharpness < 35) issues.push('Hold still and clean the camera lens; the image looks soft.')
  if (stability !== null && stability < 70) issues.push('Hold still until the face mesh settles.')

  const score = Math.round(
    framingScore * 0.26 + poseResult.score * 0.22 + (visibility ?? 75) * 0.1 + quality.lighting * 0.17 + quality.sharpness * 0.15 + (stability ?? 75) * 0.1,
  )
  const accepted = framingScore >= 80 && poseResult.aligned && (visibility === null || visibility >= 60) && quality.lighting >= 50 && quality.sharpness >= 35 && (stability === null || stability >= 70)
  return {
    score,
    accepted,
    factors: {
      framing: Math.round(framingScore),
      pose: poseResult.score,
      visibility,
      lighting: quality.lighting,
      sharpness: Math.round(quality.sharpness),
      stability: stability === null ? null : Math.round(stability),
    },
    issues,
    guidance: accepted ? 'Capture conditions look consistent. Hold still and capture this view.' : issues[0] ?? 'Adjust your position and try again.',
  }
}

export function calculateLandmarkStability(history: Landmark3D[][]): number {
  if (history.length < 3) return 50
  const centers = history.map((points) => {
    const left = landmark(points, 234)
    const right = landmark(points, 454)
    const top = landmark(points, 10)
    const bottom = landmark(points, 152)
    if (!left || !right || !top || !bottom) return null
    return [(left.x + right.x) / 2, (top.y + bottom.y) / 2, right.x - left.x, bottom.y - top.y]
  }).filter((value): value is number[] => value !== null)
  if (centers.length < 3) return 0
  const maxSpread = centers[0].map((_, index) => Math.max(...centers.map((point) => point[index])) - Math.min(...centers.map((point) => point[index])))
  const normalizedSpread = Math.max(maxSpread[0] / 0.03, maxSpread[1] / 0.03, maxSpread[2] / 0.04, maxSpread[3] / 0.04)
  return Math.round(clamp(100 - normalizedSpread * 100))
}
