import type { FacePoseEstimate, FacialHairAppearanceProxy, HeadHairAnalysis, ScanCaptureRecord, ScanQualityReport } from '@/lib/scanning/types'

export type GroomingFocus = 'beard' | 'moustache' | 'forehead' | 'general'

export interface ScanRecord {
  id: string
  createdAt: string
  imageDataUrl: string
  imageWidth: number
  imageHeight: number
  landmarks: Array<[number, number]>
  regions: Record<string, number[]>
  faceShape: string
  landmarkCount: number
  faceRatio: number
  beardCoverage: number
  beardPatchiness?: number
  cheekCoverage?: number
  moustacheContrast: number
  foreheadExposure?: number
  hairlineContrast?: number
  hairlineSymmetry?: number
  symmetry: number
  lighting: 'good' | 'dim' | 'bright'
  recommendations: string[]
  analysisVersion?: 2
  captures?: ScanCaptureRecord[]
  pose?: FacePoseEstimate
  quality?: ScanQualityReport
  headHair?: HeadHairAnalysis | null
  facialHairEngine?: 'image-texture-proxy-only'
  facialHairAppearance?: FacialHairAppearanceProxy
  landmarks3d?: Array<[number, number, number]>
  facialTransformationMatrix?: number[] | null
  blendshapes?: Array<[string, number]>
}

const DB_NAME = 'groomly-local-v1'
const DB_VERSION = 2
const SCANS_STORE = 'scans'
const SETTINGS_STORE = 'settings'
const WORKSPACE_STORE = 'workspace'

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('This browser does not support local scan storage.'))
      return
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains(SCANS_STORE)) {
        database.createObjectStore(SCANS_STORE, { keyPath: 'id' })
      }
      if (!database.objectStoreNames.contains(SETTINGS_STORE)) {
        database.createObjectStore(SETTINGS_STORE, { keyPath: 'key' })
      }
      if (!database.objectStoreNames.contains(WORKSPACE_STORE)) {
        database.createObjectStore(WORKSPACE_STORE, { keyPath: 'id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Could not open local storage.'))
  })
}

async function withStore<T>(storeName: string, mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, mode)
    const request = operation(transaction.objectStore(storeName))
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Local storage request failed.'))
    transaction.oncomplete = () => database.close()
    transaction.onerror = () => reject(transaction.error ?? new Error('Local storage transaction failed.'))
  })
}

export const getScans = async (): Promise<ScanRecord[]> =>
  (await withStore<ScanRecord[]> (SCANS_STORE, 'readonly', (store) => store.getAll())).sort((a, b) => b.createdAt.localeCompare(a.createdAt))

export const saveScan = (scan: ScanRecord) => withStore<IDBValidKey>(SCANS_STORE, 'readwrite', (store) => store.put(scan))
export const deleteScan = (id: string) => withStore<undefined>(SCANS_STORE, 'readwrite', (store) => store.delete(id))

export async function getTheme(): Promise<'light' | 'dark'> {
  const result = await withStore<{ key: string; value: string } | undefined>(SETTINGS_STORE, 'readonly', (store) => store.get('theme'))
  if (result?.value === 'dark' || result?.value === 'light') return result.value
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export const setTheme = (value: 'light' | 'dark') => withStore<IDBValidKey>(SETTINGS_STORE, 'readwrite', (store) => store.put({ key: 'theme', value }))

export async function getGroomingFocus(): Promise<GroomingFocus> {
  const result = await withStore<{ key: string; value: unknown } | undefined>(SETTINGS_STORE, 'readonly', (store) => store.get('grooming-focus'))
  const value = result?.value
  return value === 'beard' || value === 'moustache' || value === 'forehead' ? value : 'general'
}

export async function setGroomingFocus(value: GroomingFocus): Promise<GroomingFocus> {
  await withStore<IDBValidKey>(SETTINGS_STORE, 'readwrite', (store) => store.put({ key: 'grooming-focus', value }))
  return value
}

export async function clearLocalData() {
  const database = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction([SCANS_STORE, SETTINGS_STORE, WORKSPACE_STORE], 'readwrite')
    transaction.objectStore(SCANS_STORE).clear()
    transaction.objectStore(SETTINGS_STORE).clear()
    transaction.objectStore(WORKSPACE_STORE).clear()
    transaction.oncomplete = () => { database.close(); resolve() }
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not clear local data.'))
  })
}

export async function exportScans() {
  const [{ getWorkspaceEntries }, { getGroomlyProfile }] = await Promise.all([import('@/lib/local/workspace'), import('@/lib/local/profile')])
  const [scans, groomingFocus, theme, entries, profile] = await Promise.all([getScans(), getGroomingFocus(), getTheme(), getWorkspaceEntries(), getGroomlyProfile()])
  return new Blob([JSON.stringify({
    product: 'Groomly',
    version: '0.2.0',
    exportedAt: new Date().toISOString(),
    storage: 'This local file contains saved scan images, heuristic results, workspace entries and preferences. It is not uploaded.',
    preferences: { groomingFocus, theme },
    profile,
    scans,
    workspace: entries,
  }, null, 2)], { type: 'application/json' })
}
