const DB_NAME = 'groomly-local-v1'
const DB_VERSION = 2
const WORKSPACE_STORE = 'workspace'

export type WorkspaceEntry = {
  id: string
  appId: string
  title: string
  detail: string
  createdAt: string
  updatedAt: string
  completed: boolean
  amount?: number
  period?: string
  cadence?: 'daily' | 'weekly' | 'monthly' | 'once'
  checkIns?: number
  entryType?: 'expense' | 'monthly-target'
}

export function isEntryCurrent(entry: WorkspaceEntry, now = new Date()): boolean {
  if (!entry.completed) return false
  if (!entry.cadence || entry.cadence === 'once') return true
  const updated = new Date(entry.updatedAt)
  if (Number.isNaN(updated.getTime())) return false
  if (entry.cadence === 'daily') return updated.toDateString() === now.toDateString()
  if (entry.cadence === 'monthly') return updated.getFullYear() === now.getFullYear() && updated.getMonth() === now.getMonth()
  const weekStart = (date: Date) => {
    const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate())
    copy.setDate(copy.getDate() - ((copy.getDay() + 6) % 7))
    return copy.toDateString()
  }
  return weekStart(updated) === weekStart(now)
}

function openWorkspaceDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('This browser does not support local Groomly storage.'))
      return
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains('scans')) request.result.createObjectStore('scans', { keyPath: 'id' })
      if (!request.result.objectStoreNames.contains('settings')) request.result.createObjectStore('settings', { keyPath: 'key' })
      if (!request.result.objectStoreNames.contains(WORKSPACE_STORE)) request.result.createObjectStore(WORKSPACE_STORE, { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Could not open local workspace.'))
  })
}

export async function getWorkspaceEntries(appId?: string): Promise<WorkspaceEntry[]> {
  const database = await openWorkspaceDatabase()
  try {
    const entries = await new Promise<WorkspaceEntry[]>((resolve, reject) => {
      const request = database.transaction(WORKSPACE_STORE, 'readonly').objectStore(WORKSPACE_STORE).getAll()
      request.onsuccess = () => resolve(request.result as WorkspaceEntry[])
      request.onerror = () => reject(request.error ?? new Error('Could not read local workspace.'))
    })
    return entries.filter((entry) => !appId || entry.appId === appId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  } finally {
    database.close()
  }
}

export async function saveWorkspaceEntry(entry: WorkspaceEntry): Promise<void> {
  const database = await openWorkspaceDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(WORKSPACE_STORE, 'readwrite')
      transaction.objectStore(WORKSPACE_STORE).put(entry)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error('Could not save to local workspace.'))
      transaction.onabort = () => reject(transaction.error ?? new Error('Local save was cancelled.'))
    })
  } finally {
    database.close()
  }
}

export async function deleteWorkspaceEntry(id: string): Promise<void> {
  const database = await openWorkspaceDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(WORKSPACE_STORE, 'readwrite')
      transaction.objectStore(WORKSPACE_STORE).delete(id)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error('Could not delete this local entry.'))
    })
  } finally {
    database.close()
  }
}

export async function clearWorkspaceEntries(): Promise<void> {
  const database = await openWorkspaceDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(WORKSPACE_STORE, 'readwrite')
      transaction.objectStore(WORKSPACE_STORE).clear()
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error('Could not clear local workspace.'))
    })
  } finally {
    database.close()
  }
}
