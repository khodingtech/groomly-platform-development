import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { clearLocalData, exportScans, importLocalArchive } from '@/lib/local/database'
import { createLocalProfile, getGroomlyProfile, getLocalProfiles, saveGroomlyProfile, switchLocalProfile } from '@/lib/local/profile'
import { deleteWorkspaceEntry, getWorkspaceEntries, isEntryCurrent, saveWorkspaceEntry, type WorkspaceEntry } from '@/lib/local/workspace'
import { getGroomlyApp, groomlyApps } from '@/lib/groomly/apps'

afterEach(async () => clearLocalData())

const entry = (id: string, appId: string, createdAt: string): WorkspaceEntry => ({ id, appId, title: id, detail: '', createdAt, updatedAt: createdAt, completed: false })

describe('five-app local Groomly workspace', () => {
  it('exposes exactly five canonical apps and maps old app IDs to them', () => {
    expect(groomlyApps.map((app) => app.id)).toEqual(['intelligence', 'studio', 'care', 'market', 'connect'])
    expect(new Set(groomlyApps.map((app) => app.id)).size).toBe(5)
    expect(getGroomlyApp('hair')?.id).toBe('intelligence')
    expect(getGroomlyApp('style-finder')?.id).toBe('studio')
    expect(getGroomlyApp('academy')?.id).toBe('care')
    expect(getGroomlyApp('budget')?.id).toBe('market')
    expect(getGroomlyApp('connect')?.id).toBe('connect')
  })

  it('normalizes legacy app entries into a single canonical workspace', async () => {
    await saveWorkspaceEntry(entry('hair-note', 'hair', '2026-02-01T10:00:00.000Z'))
    await saveWorkspaceEntry(entry('skin-note', 'skin', '2026-02-02T10:00:00.000Z'))
    await expect(getWorkspaceEntries()).resolves.toHaveLength(2)
    await expect(getWorkspaceEntries('intelligence')).resolves.toMatchObject([{ id: 'skin-note', appId: 'intelligence' }, { id: 'hair-note', appId: 'intelligence' }])
    await expect(getWorkspaceEntries('hair')).resolves.toHaveLength(2)
    await deleteWorkspaceEntry('hair-note')
    await expect(getWorkspaceEntries()).resolves.toMatchObject([{ id: 'skin-note' }])
  })

  it('keeps local profiles and their notes separated on this browser', async () => {
    await saveGroomlyProfile({ displayName: 'Alex', focusArea: 'Simple routines' })
    await saveWorkspaceEntry(entry('shared-id', 'hair', '2026-02-01T10:00:00.000Z'))
    const profile = await createLocalProfile('Sam')
    await switchLocalProfile(profile.id)
    await saveGroomlyProfile({ displayName: 'Sam', focusArea: 'Routine' })
    await saveWorkspaceEntry(entry('shared-id', 'routine', '2026-02-02T10:00:00.000Z'))
    await expect(getGroomlyProfile()).resolves.toEqual({ displayName: 'Sam', focusArea: 'Routine' })
    await expect(getWorkspaceEntries()).resolves.toMatchObject([{ id: 'shared-id', appId: 'care' }])
    await switchLocalProfile('local-default')
    await expect(getGroomlyProfile()).resolves.toEqual({ displayName: 'Alex', focusArea: 'Simple routines' })
    await expect(getWorkspaceEntries()).resolves.toMatchObject([{ id: 'shared-id', appId: 'intelligence' }])
    await expect(getLocalProfiles()).resolves.toHaveLength(2)
  })

  it('round-trips the selected profile archive without deleting local data', async () => {
    await saveGroomlyProfile({ displayName: 'Taylor', focusArea: 'Hair care' })
    await saveWorkspaceEntry(entry('routine-step', 'routine', '2026-03-01T10:00:00.000Z'))
    const archive = await exportScans()
    const file = new File([await archive.text()], 'groomly-backup.json', { type: 'application/json' })
    const result = await importLocalArchive(file)
    expect(result).toEqual({ scans: 0, entries: 1 })
    const saved = JSON.parse(await (await exportScans()).text())
    expect(saved.profile.displayName).toBe('Taylor')
    expect(saved.workspace).toMatchObject([{ id: 'routine-step', appId: 'care' }])
    await clearLocalData()
    await expect(getGroomlyProfile()).resolves.toEqual({ displayName: '', focusArea: '' })
    await expect(getWorkspaceEntries()).resolves.toEqual([])
  })

  it('resets recurring completion by its daily, weekly or monthly cadence', () => {
    const now = new Date('2026-03-18T12:00:00')
    expect(isEntryCurrent({ ...entry('daily', 'care', '2026-03-18T08:00:00'), completed: true, cadence: 'daily' }, now)).toBe(true)
    expect(isEntryCurrent({ ...entry('daily-old', 'care', '2026-03-17T08:00:00'), completed: true, cadence: 'daily' }, now)).toBe(false)
    expect(isEntryCurrent({ ...entry('weekly', 'care', '2026-03-16T08:00:00'), completed: true, cadence: 'weekly' }, now)).toBe(true)
    expect(isEntryCurrent({ ...entry('monthly-old', 'care', '2026-02-28T08:00:00'), completed: true, cadence: 'monthly' }, now)).toBe(false)
  })
})
