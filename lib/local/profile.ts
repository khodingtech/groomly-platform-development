import { DEFAULT_LOCAL_PROFILE_ID, getActiveLocalProfileId, openGroomlyDatabase, setActiveLocalProfileId, withGroomlyStore } from '@/lib/local/database'

type ProfileRecord = { id: string; displayName: string; focusArea: string; createdAt: string }
export type GroomlyProfile = { displayName: string; focusArea: string }
export type LocalProfile = GroomlyProfile & { id: string; createdAt: string }
const PROFILES_STORE = 'profiles'

function cleanProfile(profile: GroomlyProfile): GroomlyProfile {
  return { displayName: profile.displayName.trim().slice(0, 60), focusArea: profile.focusArea.trim().slice(0, 100) }
}

export async function getLocalProfiles(): Promise<LocalProfile[]> {
  const profiles = await withGroomlyStore<ProfileRecord[]>(PROFILES_STORE, 'readonly', (store) => store.getAll())
  if (profiles.length) return profiles.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const database = await openGroomlyDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(PROFILES_STORE, 'readwrite')
      transaction.objectStore(PROFILES_STORE).put({ id: DEFAULT_LOCAL_PROFILE_ID, displayName: '', focusArea: '', createdAt: new Date().toISOString() })
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error('Could not create a local profile.'))
    })
  } finally {
    database.close()
  }
  return getLocalProfiles()
}

export async function getGroomlyProfile(): Promise<GroomlyProfile> {
  const profileId = await getActiveLocalProfileId()
  const profile = await withGroomlyStore<ProfileRecord | undefined>(PROFILES_STORE, 'readonly', (store) => store.get(profileId))
  return { displayName: profile?.displayName ?? '', focusArea: profile?.focusArea ?? '' }
}

export async function saveGroomlyProfile(profile: GroomlyProfile): Promise<GroomlyProfile> {
  const clean = cleanProfile(profile)
  const profileId = await getActiveLocalProfileId()
  const existing = await withGroomlyStore<ProfileRecord | undefined>(PROFILES_STORE, 'readonly', (store) => store.get(profileId))
  await withGroomlyStore<IDBValidKey>(PROFILES_STORE, 'readwrite', (store) => store.put({ id: profileId, ...clean, createdAt: existing?.createdAt ?? new Date().toISOString() }))
  return clean
}

export async function createLocalProfile(displayName: string): Promise<LocalProfile> {
  const name = displayName.trim().slice(0, 60)
  if (!name) throw new Error('Enter a display name for this local profile.')
  if (typeof crypto === 'undefined' || !crypto.randomUUID) throw new Error('This browser cannot create a local profile ID.')
  const profile: LocalProfile = { id: crypto.randomUUID(), displayName: name, focusArea: '', createdAt: new Date().toISOString() }
  await withGroomlyStore<IDBValidKey>(PROFILES_STORE, 'readwrite', (store) => store.add(profile))
  return profile
}

export async function switchLocalProfile(profileId: string): Promise<void> {
  const profiles = await getLocalProfiles()
  if (!profiles.some((profile) => profile.id === profileId)) throw new Error('Choose a profile stored in this browser.')
  await setActiveLocalProfileId(profileId)
}
