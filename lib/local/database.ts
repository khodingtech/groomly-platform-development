import type { FacePoseEstimate, FacialHairAppearanceProxy, HeadHairAnalysis, ScanCaptureRecord, ScanQualityReport } from '@/lib/scanning/types'
import { normalizeGroomlyAppId } from '@/lib/groomly/apps'
import type { WorkspaceEntry } from '@/lib/local/workspace'

export type GroomingFocus = 'beard' | 'moustache' | 'forehead' | 'general'
export const DEFAULT_LOCAL_PROFILE_ID = 'local-default'
const DB_NAME = 'groomly-local-v1'
const DB_VERSION = 4
const SCANS_STORE = 'scanRecords'
const LEGACY_SCANS_STORE = 'scans'
const SETTINGS_STORE = 'settings'
const WORKSPACE_STORE = 'workspaceRecords'
const LEGACY_WORKSPACE_STORE = 'workspace'
const PROFILES_STORE = 'profiles'

export interface ScanRecord {
  id: string
  profileId?: string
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

type SettingRecord = { key: string; value: unknown }

function addProfileMigration(transaction: IDBTransaction, oldVersion: number) {
  if (oldVersion >= 3) return
  const profiles = transaction.objectStore(PROFILES_STORE)
  const settings = transaction.objectStore(SETTINGS_STORE)
  const now = new Date().toISOString()
  const defaultProfile = { id: DEFAULT_LOCAL_PROFILE_ID, displayName: '', focusArea: '', createdAt: now }
  profiles.put(defaultProfile)

  const nameRequest = settings.get('profile-name')
  const focusRequest = settings.get('profile-focus-area')
  let remaining = 2
  const saveLegacyProfile = () => {
    remaining -= 1
    if (remaining === 0) {
      profiles.put({
        ...defaultProfile,
        displayName: typeof (nameRequest.result as SettingRecord | undefined)?.value === 'string' ? (nameRequest.result as SettingRecord).value as string : '',
        focusArea: typeof (focusRequest.result as SettingRecord | undefined)?.value === 'string' ? (focusRequest.result as SettingRecord).value as string : '',
      })
    }
  }
  nameRequest.onsuccess = saveLegacyProfile
  nameRequest.onerror = saveLegacyProfile
  focusRequest.onsuccess = saveLegacyProfile
  focusRequest.onerror = saveLegacyProfile

  const activeRequest = settings.get('active-profile-id')
  activeRequest.onsuccess = () => {
    if (!activeRequest.result) settings.put({ key: 'active-profile-id', value: DEFAULT_LOCAL_PROFILE_ID })
  }
}

function copyLegacyRecords(database: IDBDatabase, transaction: IDBTransaction, sourceName: string, targetName: string, recordsAreWorkspace: boolean) {
  if (!database.objectStoreNames.contains(sourceName)) return
  const sourceRequest = transaction.objectStore(sourceName).openCursor()
  const target = transaction.objectStore(targetName)
  sourceRequest.onsuccess = () => {
    const cursor = sourceRequest.result
    if (!cursor) {
      database.deleteObjectStore(sourceName)
      return
    }
    const record = cursor.value as Record<string, unknown>
    const profileId = typeof record.profileId === 'string' ? record.profileId : DEFAULT_LOCAL_PROFILE_ID
    const normalizedRecord = recordsAreWorkspace
      ? { ...record, appId: normalizeGroomlyAppId(String(record.appId ?? '')) ?? 'connect', profileId }
      : { ...record, profileId }
    target.put(normalizedRecord)
    cursor.continue()
  }
}

export function openGroomlyDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('This browser does not support local Groomly storage.'))
      return
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = (event) => {
      const database = request.result
      const transaction = request.transaction!
      const oldVersion = (event as IDBVersionChangeEvent).oldVersion
      const scans = database.objectStoreNames.contains(SCANS_STORE)
        ? transaction.objectStore(SCANS_STORE)
        : database.createObjectStore(SCANS_STORE, { keyPath: ['profileId', 'id'] })
      if (!database.objectStoreNames.contains(SETTINGS_STORE)) database.createObjectStore(SETTINGS_STORE, { keyPath: 'key' })
      const workspace = database.objectStoreNames.contains(WORKSPACE_STORE)
        ? transaction.objectStore(WORKSPACE_STORE)
        : database.createObjectStore(WORKSPACE_STORE, { keyPath: ['profileId', 'id'] })
      if (!database.objectStoreNames.contains(PROFILES_STORE)) database.createObjectStore(PROFILES_STORE, { keyPath: 'id' })
      if (!scans.indexNames.contains('profileId')) scans.createIndex('profileId', 'profileId', { unique: false })
      if (!workspace.indexNames.contains('profileId')) workspace.createIndex('profileId', 'profileId', { unique: false })
      addProfileMigration(transaction, oldVersion)
      if (oldVersion < 4) {
        copyLegacyRecords(database, transaction, LEGACY_SCANS_STORE, SCANS_STORE, false)
        copyLegacyRecords(database, transaction, LEGACY_WORKSPACE_STORE, WORKSPACE_STORE, true)
      }
    }
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close()
      resolve(request.result)
    }
    request.onerror = () => reject(request.error ?? new Error('Could not open local storage.'))
    request.onblocked = () => reject(new Error('Close other Groomly tabs to finish updating local storage.'))
  })
}

export async function withGroomlyStore<T>(storeName: string, mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openGroomlyDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, mode)
    const request = operation(transaction.objectStore(storeName))
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Local storage request failed.'))
    transaction.oncomplete = () => database.close()
    transaction.onerror = () => {
      database.close()
      reject(transaction.error ?? new Error('Local storage transaction failed.'))
    }
    transaction.onabort = () => {
      database.close()
      reject(transaction.error ?? new Error('Local storage transaction was cancelled.'))
    }
  })
}

export async function getActiveLocalProfileId(): Promise<string> {
  const record = await withGroomlyStore<SettingRecord | undefined>(SETTINGS_STORE, 'readonly', (store) => store.get('active-profile-id'))
  const id = typeof record?.value === 'string' ? record.value : DEFAULT_LOCAL_PROFILE_ID
  const profile = await withGroomlyStore<{ id: string } | undefined>(PROFILES_STORE, 'readonly', (store) => store.get(id))
  return profile?.id ?? DEFAULT_LOCAL_PROFILE_ID
}

export async function setActiveLocalProfileId(profileId: string): Promise<void> {
  const profile = await withGroomlyStore<{ id: string } | undefined>(PROFILES_STORE, 'readonly', (store) => store.get(profileId))
  if (!profile) throw new Error('That local profile is not available in this browser.')
  await withGroomlyStore<IDBValidKey>(SETTINGS_STORE, 'readwrite', (store) => store.put({ key: 'active-profile-id', value: profileId }))
}

export const getScans = async (): Promise<ScanRecord[]> => {
  const profileId = await getActiveLocalProfileId()
  const scans = await withGroomlyStore<ScanRecord[]>(SCANS_STORE, 'readonly', (store) => store.index('profileId').getAll(profileId))
  return scans.map((scan) => { const visibleScan = { ...scan }; delete visibleScan.profileId; return visibleScan }).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function saveScan(scan: ScanRecord): Promise<void> {
  const profileId = await getActiveLocalProfileId()
  await withGroomlyStore<IDBValidKey>(SCANS_STORE, 'readwrite', (store) => store.put({ ...scan, profileId }))
}

export async function deleteScan(id: string): Promise<void> {
  const profileId = await getActiveLocalProfileId()
  await withGroomlyStore<undefined>(SCANS_STORE, 'readwrite', (store) => store.delete([profileId, id]))
}

export async function getTheme(): Promise<'light' | 'dark'> {
  const result = await withGroomlyStore<SettingRecord | undefined>(SETTINGS_STORE, 'readonly', (store) => store.get('theme'))
  if (result?.value === 'dark' || result?.value === 'light') return result.value
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export const setTheme = (value: 'light' | 'dark') => withGroomlyStore<IDBValidKey>(SETTINGS_STORE, 'readwrite', (store) => store.put({ key: 'theme', value }))

export async function getGroomingFocus(): Promise<GroomingFocus> {
  const profileId = await getActiveLocalProfileId()
  const result = await withGroomlyStore<SettingRecord | undefined>(SETTINGS_STORE, 'readonly', (store) => store.get(`${profileId}:grooming-focus`))
  const legacy = profileId === DEFAULT_LOCAL_PROFILE_ID && !result
    ? await withGroomlyStore<SettingRecord | undefined>(SETTINGS_STORE, 'readonly', (store) => store.get('grooming-focus'))
    : undefined
  const value = result?.value ?? legacy?.value
  return value === 'beard' || value === 'moustache' || value === 'forehead' ? value : 'general'
}

export async function setGroomingFocus(value: GroomingFocus): Promise<GroomingFocus> {
  const profileId = await getActiveLocalProfileId()
  await withGroomlyStore<IDBValidKey>(SETTINGS_STORE, 'readwrite', (store) => store.put({ key: `${profileId}:grooming-focus`, value }))
  return value
}

export async function clearLocalData(): Promise<void> {
  const database = await openGroomlyDatabase()
  await new Promise<void>((resolve, reject) => {
    const storeNames = [SCANS_STORE, SETTINGS_STORE, WORKSPACE_STORE, PROFILES_STORE]
    if (database.objectStoreNames.contains(LEGACY_SCANS_STORE)) storeNames.push(LEGACY_SCANS_STORE)
    if (database.objectStoreNames.contains(LEGACY_WORKSPACE_STORE)) storeNames.push(LEGACY_WORKSPACE_STORE)
    const transaction = database.transaction(storeNames, 'readwrite')
    transaction.objectStore(SCANS_STORE).clear()
    transaction.objectStore(SETTINGS_STORE).clear()
    transaction.objectStore(WORKSPACE_STORE).clear()
    if (database.objectStoreNames.contains(LEGACY_SCANS_STORE)) transaction.objectStore(LEGACY_SCANS_STORE).clear()
    if (database.objectStoreNames.contains(LEGACY_WORKSPACE_STORE)) transaction.objectStore(LEGACY_WORKSPACE_STORE).clear()
    transaction.objectStore(PROFILES_STORE).clear()
    transaction.objectStore(PROFILES_STORE).put({ id: DEFAULT_LOCAL_PROFILE_ID, displayName: '', focusArea: '', createdAt: new Date().toISOString() })
    transaction.objectStore(SETTINGS_STORE).put({ key: 'active-profile-id', value: DEFAULT_LOCAL_PROFILE_ID })
    transaction.oncomplete = () => { database.close(); resolve() }
    transaction.onerror = () => { database.close(); reject(transaction.error ?? new Error('Could not clear local data.')) }
    transaction.onabort = () => { database.close(); reject(transaction.error ?? new Error('Could not clear local data.')) }
  })
}

export async function exportScans(): Promise<Blob> {
  const [{ getWorkspaceEntries }, { getGroomlyProfile, getLocalProfiles }] = await Promise.all([import('@/lib/local/workspace'), import('@/lib/local/profile')])
  const [scans, groomingFocus, theme, entries, profile, profiles, activeProfileId] = await Promise.all([getScans(), getGroomingFocus(), getTheme(), getWorkspaceEntries(), getGroomlyProfile(), getLocalProfiles(), getActiveLocalProfileId()])
  return new Blob([JSON.stringify({
    product: 'Groomly',
    version: '0.4.0',
    exportedAt: new Date().toISOString(),
    storage: 'This local file contains this profile’s scans, workspace entries, profile notes and preferences. It is not uploaded.',
    preferences: { groomingFocus, theme },
    profile,
    profiles: profiles.filter((item) => item.id === activeProfileId),
    scans,
    workspace: entries,
  }, null, 2)], { type: 'application/json' })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isScanRecord(value: unknown): value is ScanRecord {
  if (!isRecord(value)) return false
  return typeof value.id === 'string' && value.id.length > 0 && value.id.length <= 128 &&
    typeof value.createdAt === 'string' && Number.isFinite(Date.parse(value.createdAt)) &&
    typeof value.imageDataUrl === 'string' && /^data:image\/(?:jpeg|png|webp);base64,/.test(value.imageDataUrl) && value.imageDataUrl.length <= 80_000_000 &&
    Number.isInteger(value.imageWidth) && Number.isInteger(value.imageHeight) && Number(value.imageWidth) > 0 && Number(value.imageHeight) > 0 &&
    Array.isArray(value.landmarks) && value.landmarks.every((point) => Array.isArray(point) && point.length === 2 && point.every((coordinate) => typeof coordinate === 'number' && Number.isFinite(coordinate))) &&
    Array.isArray(value.recommendations) && value.recommendations.every((recommendation) => typeof recommendation === 'string' && recommendation.length <= 500) &&
    typeof value.faceShape === 'string' && Number.isFinite(value.beardCoverage) &&
    (value.lighting === 'good' || value.lighting === 'dim' || value.lighting === 'bright')
}

function isWorkspaceEntry(value: unknown): value is Record<string, unknown> & { id: string; appId: string; title: string; detail: string; createdAt: string; updatedAt: string; completed: boolean } {
  return isRecord(value) && typeof value.id === 'string' && value.id.length > 0 && value.id.length <= 128 &&
    typeof value.appId === 'string' && Boolean(normalizeGroomlyAppId(value.appId)) &&
    typeof value.title === 'string' && value.title.length <= 100 &&
    typeof value.detail === 'string' && value.detail.length <= 2_000 &&
    typeof value.createdAt === 'string' && Number.isFinite(Date.parse(value.createdAt)) &&
    typeof value.updatedAt === 'string' && Number.isFinite(Date.parse(value.updatedAt)) &&
    typeof value.completed === 'boolean' &&
    (value.amount === undefined || (typeof value.amount === 'number' && Number.isFinite(value.amount) && value.amount >= 0)) &&
    (value.selfRating === undefined || (Number.isInteger(value.selfRating) && Number(value.selfRating) >= 1 && Number(value.selfRating) <= 5)) &&
    (value.resourceUrl === undefined || (typeof value.resourceUrl === 'string' && value.resourceUrl.length <= 500)) &&
    (value.resourceCategory === undefined || (typeof value.resourceCategory === 'string' && value.resourceCategory.length <= 100))
}

export async function importLocalArchive(file: File): Promise<{ scans: number; entries: number }> {
  if (file.size <= 0 || file.size > 100 * 1024 * 1024) throw new Error('Choose a non-empty Groomly archive under 100 MB.')

  let archive: unknown
  try {
    archive = JSON.parse(await file.text())
  } catch {
    throw new Error('This file is not valid JSON.')
  }

  if (!isRecord(archive) || archive.product !== 'Groomly' || !Array.isArray(archive.scans) || !Array.isArray(archive.workspace)) {
    throw new Error('This is not a supported Groomly data archive.')
  }
  if (!archive.scans.every(isScanRecord) || !archive.workspace.every(isWorkspaceEntry)) {
    throw new Error('The archive contains invalid or unsupported records. No data was imported.')
  }

  const [{ getGroomlyProfile }, { normalizeGroomlyAppId: normalizeAppId }, currentProfileId] = await Promise.all([
    import('@/lib/local/profile'),
    import('@/lib/groomly/apps'),
    getActiveLocalProfileId(),
  ])
  const currentProfile = await withGroomlyStore<{ id: string; displayName: string; focusArea: string; createdAt: string } | undefined>(PROFILES_STORE, 'readonly', (store) => store.get(currentProfileId))
  const importedProfile = isRecord(archive.profile) ? archive.profile : {}
  const displayName = typeof importedProfile.displayName === 'string' ? importedProfile.displayName.slice(0, 60) : (await getGroomlyProfile()).displayName
  const focusArea = typeof importedProfile.focusArea === 'string' ? importedProfile.focusArea.slice(0, 100) : (await getGroomlyProfile()).focusArea
  const preferences = isRecord(archive.preferences) ? archive.preferences : {}
  const focus = preferences.groomingFocus === 'beard' || preferences.groomingFocus === 'moustache' || preferences.groomingFocus === 'forehead' ? preferences.groomingFocus : 'general'
  const theme = preferences.theme === 'dark' ? 'dark' : preferences.theme === 'light' ? 'light' : undefined
  const scans = archive.scans as ScanRecord[]
  const entries = (archive.workspace as WorkspaceEntry[]).map((entry) => ({ ...entry, appId: normalizeAppId(entry.appId)!, profileId: currentProfileId }))

  const database = await openGroomlyDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction([SCANS_STORE, SETTINGS_STORE, WORKSPACE_STORE, PROFILES_STORE], 'readwrite')
    const scanStore = transaction.objectStore(SCANS_STORE)
    scans.forEach((scan) => scanStore.put({ ...scan, profileId: currentProfileId }))
    const workspaceStore = transaction.objectStore(WORKSPACE_STORE)
    entries.forEach((entry) => workspaceStore.put(entry))
    const settingsStore = transaction.objectStore(SETTINGS_STORE)
    settingsStore.put({ key: `${currentProfileId}:grooming-focus`, value: focus })
    if (theme) settingsStore.put({ key: 'theme', value: theme })
    transaction.objectStore(PROFILES_STORE).put({
      id: currentProfileId,
      displayName,
      focusArea,
      createdAt: currentProfile?.createdAt ?? new Date().toISOString(),
    })
    transaction.oncomplete = () => { database.close(); resolve() }
    transaction.onerror = () => { database.close(); reject(transaction.error ?? new Error('The archive could not be imported.')) }
    transaction.onabort = () => { database.close(); reject(transaction.error ?? new Error('The archive import was cancelled.')) }
  })
  return { scans: scans.length, entries: entries.length }
}
