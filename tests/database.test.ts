import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { clearLocalData, deleteScan, exportScans, getGroomingFocus, getScans, saveScan, setGroomingFocus, type ScanRecord } from '@/lib/local/database'

const scan = (id: string, createdAt: string): ScanRecord => ({
  id,
  createdAt,
  imageDataUrl: 'data:image/webp;base64,AA==',
  imageWidth: 32,
  imageHeight: 32,
  landmarks: [[0.5, 0.5]],
  regions: { face: [0] },
  faceShape: 'Oval',
  landmarkCount: 478,
  faceRatio: 0.75,
  beardCoverage: 25,
  beardPatchiness: 12,
  cheekCoverage: 18,
  moustacheContrast: 11,
  foreheadExposure: 24,
  hairlineContrast: 7,
  hairlineSymmetry: 93,
  symmetry: 98,
  lighting: 'good',
  recommendations: ['Keep photo conditions consistent.'],
})

afterEach(async () => {
  await clearLocalData()
})

describe('local scan history', () => {
  it('persists records and returns them newest first', async () => {
    await saveScan(scan('older', '2026-01-01T10:00:00.000Z'))
    await saveScan(scan('newer', '2026-02-01T10:00:00.000Z'))

    await expect(getScans()).resolves.toEqual([scan('newer', '2026-02-01T10:00:00.000Z'), scan('older', '2026-01-01T10:00:00.000Z')])
  })

  it('persists three-view geometry, quality and head-hair model outputs locally', async () => {
    const record = scan('multi-view', '2026-02-01T10:00:00.000Z')
    record.captures = [{
      angle: 'front',
      capturedAt: '2026-02-01T10:00:00.000Z',
      imageDataUrl: 'data:image/webp;base64,AA==',
      imageWidth: 32,
      imageHeight: 32,
      landmarks3d: [[0.5, 0.5, 0]],
      facialTransformationMatrix: null,
      blendshapes: [],
      pose: { yawDegrees: 0, pitchDegrees: 0, rollDegrees: 0, source: 'landmark-proxy' },
      quality: { score: 95, accepted: true, factors: { framing: 100, pose: 100, visibility: null, lighting: 100, sharpness: 85, stability: 100 }, issues: [], guidance: 'Capture conditions look consistent.' },
      headHair: null,
      facialHairAppearance: { lowerFace: 20, leftCheek: 18, rightCheek: 22, chin: 24, moustache: 10, label: 'unvalidated-image-texture-proxy' },
    }]
    await saveScan(record)

    const saved = await getScans()
    expect(saved[0].captures?.[0].landmarks3d).toEqual([[0.5, 0.5, 0]])
    expect(saved[0].captures?.[0].quality.accepted).toBe(true)
  })

  it('deletes one scan without clearing the rest', async () => {
    await saveScan(scan('keep', '2026-02-01T10:00:00.000Z'))
    await saveScan(scan('remove', '2026-01-01T10:00:00.000Z'))
    await deleteScan('remove')

    await expect(getScans()).resolves.toEqual([scan('keep', '2026-02-01T10:00:00.000Z')])
  })

  it('persists the grooming focus and clears it with local data', async () => {
    await expect(getGroomingFocus()).resolves.toBe('general')
    await setGroomingFocus('beard')
    await expect(getGroomingFocus()).resolves.toBe('beard')
    await clearLocalData()
    await expect(getGroomingFocus()).resolves.toBe('general')
  })

  it('exports the local grooming preference with scan data', async () => {
    await setGroomingFocus('moustache')
    const archive = JSON.parse(await (await exportScans()).text())
    expect(archive.preferences.groomingFocus).toBe('moustache')
    expect(archive.preferences.theme).toBe('light')
    expect(archive.scans).toEqual([])
  })
})
