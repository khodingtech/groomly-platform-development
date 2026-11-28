import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { clearLocalData, deleteScan, exportScans, getGrowthData, getGroomingFocus, getScans, saveGrowthData, saveScan, setGroomingFocus, type ScanRecord } from '@/lib/local/database'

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

  it('persists Growth Academy progress and clears it with local data', async () => {
    const progress = { focus: 'hair', completed: { '2026-11-28': ['morning'] } }
    await saveGrowthData(progress)
    await expect(getGrowthData<typeof progress>()).resolves.toEqual(progress)
    await clearLocalData()
    await expect(getGrowthData()).resolves.toBeUndefined()
  })

  it('exports the local grooming preference with scan data', async () => {
    await setGroomingFocus('moustache')
    const archive = JSON.parse(await (await exportScans()).text())
    expect(archive.preferences.groomingFocus).toBe('moustache')
    expect(archive.preferences.theme).toBe('light')
    expect(archive.scans).toEqual([])
  })
})
