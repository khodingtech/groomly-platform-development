import { getActiveLocalProfileId, openGroomlyDatabase, withGroomlyStore } from '@/lib/local/database'
import { normalizeGroomlyAppId } from '@/lib/groomly/apps'

const WORKSPACE_STORE = 'workspaceRecords'
export type WorkspaceEntryType = 'expense' | 'monthly-target' | 'product' | 'provider' | 'learning-video'

export type WorkspaceEntry = {
  id: string
  profileId?: string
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
  entryType?: WorkspaceEntryType
  resourceUrl?: string
  resourceCategory?: string
  selfRating?: number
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

export async function getWorkspaceEntries(appId?: string): Promise<WorkspaceEntry[]> {
  const profileId = await getActiveLocalProfileId()
  const entries = await withGroomlyStore<WorkspaceEntry[]>(WORKSPACE_STORE, 'readonly', (store) => store.index('profileId').getAll(profileId))
  const canonicalAppId = appId ? normalizeGroomlyAppId(appId) : null
  return entries
    .filter((entry) => !appId || (canonicalAppId ? entry.appId === canonicalAppId : entry.appId === appId))
    .map((entry) => { const visibleEntry = { ...entry }; delete visibleEntry.profileId; return visibleEntry })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function saveWorkspaceEntry(entry: WorkspaceEntry): Promise<void> {
  const profileId = await getActiveLocalProfileId()
  const appId = normalizeGroomlyAppId(entry.appId)
  const title = entry.title.trim().slice(0, 100)
  const detail = entry.detail.trim().slice(0, 2_000)
  if (!appId) throw new Error('Choose one of the five Groomly apps.')
  if (!title) throw new Error('Add a short name before saving.')
  if (entry.amount !== undefined && (!Number.isFinite(entry.amount) || entry.amount < 0 || Math.round(entry.amount * 100) !== entry.amount * 100)) {
    throw new Error('Enter a valid amount with no more than two decimal places.')
  }
  if (entry.selfRating !== undefined && (!Number.isInteger(entry.selfRating) || entry.selfRating < 1 || entry.selfRating > 5)) {
    throw new Error('Self-rating must be between one and five.')
  }
  await withGroomlyStore<IDBValidKey>(WORKSPACE_STORE, 'readwrite', (store) => store.put({ ...entry, appId, profileId, title, detail }))
}

export async function deleteWorkspaceEntry(id: string): Promise<void> {
  const profileId = await getActiveLocalProfileId()
  await withGroomlyStore<undefined>(WORKSPACE_STORE, 'readwrite', (store) => store.delete([profileId, id]))
}

export async function clearWorkspaceEntries(): Promise<void> {
  const database = await openGroomlyDatabase()
  const profileId = await getActiveLocalProfileId()
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(WORKSPACE_STORE, 'readwrite')
    const request = transaction.objectStore(WORKSPACE_STORE).index('profileId').openCursor(IDBKeyRange.only(profileId))
    request.onsuccess = () => {
      const cursor = request.result
      if (!cursor) return
      cursor.delete()
      cursor.continue()
    }
    transaction.oncomplete = () => { database.close(); resolve() }
    transaction.onerror = () => { database.close(); reject(transaction.error ?? new Error('Could not clear local workspace.')) }
    transaction.onabort = () => { database.close(); reject(transaction.error ?? new Error('Could not clear local workspace.')) }
  })
}
