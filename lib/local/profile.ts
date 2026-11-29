const DB_NAME = 'groomly-local-v1'
const DB_VERSION = 2

type ProfileRecord = { key: string; value: string }
export type GroomlyProfile = { displayName: string; focusArea: string }

function openProfileDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('This browser does not support local profile storage.'))
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains('scans')) request.result.createObjectStore('scans', { keyPath: 'id' })
      if (!request.result.objectStoreNames.contains('settings')) request.result.createObjectStore('settings', { keyPath: 'key' })
      if (!request.result.objectStoreNames.contains('workspace')) request.result.createObjectStore('workspace', { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Could not open local profile storage.'))
  })
}

export async function getGroomlyProfile(): Promise<GroomlyProfile> {
  const database = await openProfileDatabase()
  try {
    return await new Promise<GroomlyProfile>((resolve, reject) => {
      const transaction = database.transaction('settings', 'readonly')
      const store = transaction.objectStore('settings')
      const nameRequest = store.get('profile-name')
      const focusRequest = store.get('profile-focus-area')
      transaction.oncomplete = () => resolve({ displayName: (nameRequest.result as ProfileRecord | undefined)?.value ?? '', focusArea: (focusRequest.result as ProfileRecord | undefined)?.value ?? '' })
      transaction.onerror = () => reject(transaction.error ?? new Error('Could not read local profile.'))
    })
  } finally {
    database.close()
  }
}

export async function saveGroomlyProfile(profile: GroomlyProfile): Promise<GroomlyProfile> {
  const displayName = profile.displayName.trim().slice(0, 60)
  const focusArea = profile.focusArea.trim().slice(0, 100)
  const database = await openProfileDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction('settings', 'readwrite')
      const store = transaction.objectStore('settings')
      store.put({ key: 'profile-name', value: displayName })
      store.put({ key: 'profile-focus-area', value: focusArea })
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error('Could not save local profile.'))
    })
    return { displayName, focusArea }
  } finally {
    database.close()
  }
}
