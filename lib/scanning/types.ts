export type ScanAngle = 'front' | 'left' | 'right'

export interface Landmark3D {
  x: number
  y: number
  z: number
  visibility?: number
  presence?: number
}

export interface FacePoseEstimate {
  yawDegrees: number
  pitchDegrees: number
  rollDegrees: number
  source: 'transformation-matrix' | 'landmark-proxy'
}

export interface ScanQualityReport {
  score: number
  accepted: boolean
  factors: {
    framing: number
    pose: number
    visibility: number | null
    lighting: number
    sharpness: number
    stability: number | null
  }
  issues: string[]
  guidance: string
}

export interface HeadHairAnalysis {
  engine: 'mediapipe-hair-segmenter'
  coveragePercent: number
  hairlinePositionPercent: number | null
  maskDataUrl: string
  maskWidth: number
  maskHeight: number
  note: string
}

export interface FacialHairAppearanceProxy {
  lowerFace: number
  leftCheek: number
  rightCheek: number
  chin: number
  moustache: number
  label: 'unvalidated-image-texture-proxy'
}

export interface ScanCaptureRecord {
  angle: ScanAngle
  capturedAt: string
  imageDataUrl: string
  imageWidth: number
  imageHeight: number
  landmarks3d: Array<[number, number, number]>
  facialTransformationMatrix: number[] | null
  blendshapes: Array<[string, number]>
  pose: FacePoseEstimate
  quality: ScanQualityReport
  headHair: HeadHairAnalysis | null
  facialHairAppearance: FacialHairAppearanceProxy
}

export interface FaceFrameResult {
  landmarks: Landmark3D[]
  facialTransformationMatrix: number[] | null
  blendshapes: Array<[string, number]>
}

export interface VisionAnalysisResult extends FaceFrameResult {
  facialTransformationMatrix: number[] | null
  blendshapes: Array<[string, number]>
  headHairMask: Uint8Array | null
  headHairMaskWidth: number
  headHairMaskHeight: number
  engineStatus: string
}
