import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { clearLocalData, exportScans } from '@/lib/local/database'
import { getGroomlyProfile, saveGroomlyProfile } from '@/lib/local/profile'
import { deleteWorkspaceEntry, getWorkspaceEntries, isEntryCurrent, saveWorkspaceEntry, type WorkspaceEntry } from '@/lib/local/workspace'
import { groomlyApps } from '@/lib/groomly/apps'

afterEach(async () => clearLocalData())

const entry = (id: string, appId: string, createdAt: string): WorkspaceEntry => ({ id, appId, title: id, detail: '', createdAt, updatedAt: createdAt, completed: false })

describe('shared local Groomly workspace', () => {
  it('provides a unique route and identity for each of the 17 apps', () => {
    expect(groomlyApps).toHaveLength(17)
    expect(new Set(groomlyApps.map((app) => app.id)).size).toBe(17)
  })

  it('saves and filters entries by app while sharing one workspace', async () => {
    await saveWorkspaceEntry(entry('hair-note', 'hair', '2026-02-01T10:00:00.000Z'))
    await saveWorkspaceEntry(entry('skin-note', 'skin', '2026-02-02T10:00:00.000Z'))
    await expect(getWorkspaceEntries()).resolves.toHaveLength(2)
    await expect(getWorkspaceEntries('hair')).resolves.toMatchObject([{ id: 'hair-note', appId: 'hair' }])
    await deleteWorkspaceEntry('hair-note')
    await expect(getWorkspaceEntries()).resolves.toMatchObject([{ id: 'skin-note' }])
  })

  it('keeps a single profile locally and exports no data by default', async () => {
    await expect(getGroomlyProfile()).resolves.toEqual({ displayName: '', focusArea: '' })
    await expect(saveGroomlyProfile({ displayName: '  Alex  ', focusArea: '  Simple routines  ' })).resolves.toEqual({ displayName: 'Alex', focusArea: 'Simple routines' })
    await expect(getGroomlyProfile()).resolves.toEqual({ displayName: 'Alex', focusArea: 'Simple routines' })
  })

  it('exports and clears the shared profile and workspace alongside scans', async () => {
    await saveGroomlyProfile({ displayName: 'Sam', focusArea: 'Routine' })
    await saveWorkspaceEntry(entry('routine-step', 'routine', '2026-03-01T10:00:00.000Z'))
    const archive = JSON.parse(await (await exportScans()).text())
    expect(archive.profile.displayName).toBe('Sam')
    expect(archive.workspace).toMatchObject([{ id: 'routine-step' }])
    await clearLocalData()
    await expect(getGroomlyProfile()).resolves.toEqual({ displayName: '', focusArea: '' })
    await expect(getWorkspaceEntries()).resolves.toEqual([])
  })

  it('resets recurring completion by its daily, weekly or monthly cadence', () => {
    const now = new Date('2026-03-18T12:00:00')
    expect(isEntryCurrent({ ...entry('daily', 'routine', '2026-03-18T08:00:00'), completed: true, cadence: 'daily' }, now)).toBe(true)
    expect(isEntryCurrent({ ...entry('daily-old', 'routine', '2026-03-17T08:00:00'), completed: true, cadence: 'daily' }, now)).toBe(false)
    expect(isEntryCurrent({ ...entry('weekly', 'routine', '2026-03-16T08:00:00'), completed: true, cadence: 'weekly' }, now)).toBe(true)
    expect(isEntryCurrent({ ...entry('monthly-old', 'routine', '2026-02-28T08:00:00'), completed: true, cadence: 'monthly' }, now)).toBe(false)
  })
})
