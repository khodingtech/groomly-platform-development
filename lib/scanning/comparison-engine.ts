import type { ScanRecord } from '@/lib/local/database'

export interface FrontScanComparison {
  qualityComparable: boolean
  textureProxyDifference: number
  headHairMaskAreaDifference: number | null
  warnings: string[]
}

export function compareFrontScans(newer: ScanRecord, older: ScanRecord): FrontScanComparison {
  const newerFront = newer.captures?.find((capture) => capture.angle === 'front')
  const olderFront = older.captures?.find((capture) => capture.angle === 'front')
  const warnings: string[] = []
  const qualityComparable = Boolean(newerFront?.quality.accepted && olderFront?.quality.accepted)
  if (!qualityComparable) warnings.push('One or both records are legacy scans or did not preserve an accepted front-view quality report.')
  if (newer.lighting !== older.lighting) warnings.push('Lighting categories differ; interpret visual changes cautiously.')
  if (newer.imageWidth / newer.imageHeight !== older.imageWidth / older.imageHeight) warnings.push('Image aspect ratios differ; framing may not be directly comparable.')
  warnings.push('Texture and head-hair mask changes are visual estimates, not proof of biological growth.')
  return {
    qualityComparable,
    textureProxyDifference: newer.beardCoverage - older.beardCoverage,
    headHairMaskAreaDifference: newer.headHair && older.headHair ? newer.headHair.coveragePercent - older.headHair.coveragePercent : null,
    warnings,
  }
}
