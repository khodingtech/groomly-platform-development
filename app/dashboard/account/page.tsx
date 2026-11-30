'use client'

import { useState, type FormEvent, type ChangeEvent } from 'react'
import useSWR from 'swr'
import { ArrowDownToLine, ArrowUpFromLine, Plus, UserRound } from 'lucide-react'
import { getActiveLocalProfileId, exportScans, importLocalArchive } from '@/lib/local/database'
import { createLocalProfile, getGroomlyProfile, getLocalProfiles, saveGroomlyProfile, switchLocalProfile, type GroomlyProfile } from '@/lib/local/profile'

export default function AccountPage() {
  const { data: profile, error, isLoading, mutate } = useSWR('groomly-profile', getGroomlyProfile)
  const { data: profiles = [], mutate: mutateProfiles } = useSWR('groomly-local-profiles', getLocalProfiles)
  const { data: activeProfileId } = useSWR('groomly-active-profile', getActiveLocalProfileId)
  const [newProfileName, setNewProfileName] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const next: GroomlyProfile = { displayName: String(formData.get('displayName') ?? '').trim(), focusArea: String(formData.get('focusArea') ?? '').trim() }
    try {
      await mutate(saveGroomlyProfile(next), { optimisticData: next, rollbackOnError: true, revalidate: false })
      await mutateProfiles()
      setNotice('Profile saved in this browser.')
    } catch {
      setNotice('Could not save this profile. Check browser storage and try again.')
    }
  }

  async function selectProfile(profileId: string) {
    try {
      await switchLocalProfile(profileId)
      window.location.reload()
    } catch {
      setNotice('Could not switch local profiles.')
    }
  }

  async function addProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    try {
      const created = await createLocalProfile(newProfileName)
      await switchLocalProfile(created.id)
      window.location.reload()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not create a local profile.')
    } finally {
      setBusy(false)
    }
  }

  async function downloadArchive() {
    setBusy(true)
    try {
      const blob = await exportScans()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `groomly-local-archive-${new Date().toISOString().slice(0, 10)}.json`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000)
      setNotice('This profile’s local data was downloaded. Keep the file somewhere safe.')
    } catch {
      setNotice('Could not export local data. Check available browser storage.')
    } finally {
      setBusy(false)
    }
  }

  async function uploadArchive(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    setBusy(true)
    try {
      const imported = await importLocalArchive(file)
      await Promise.all([mutate(), mutateProfiles()])
      setNotice(`Imported ${imported.scans} scans and ${imported.entries} entries into the selected local profile.`)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not import this archive.')
    } finally {
      setBusy(false)
      input.value = ''
    }
  }

  return (
    <div className="mx-auto max-w-3xl pb-8">
      <p className="eyebrow">This browser · local profiles</p>
      <h1 className="editorial-title mt-2 text-3xl sm:text-4xl">Your Groomly workspace</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">Organize device-local grooming notes and scan history into separate profiles. These profiles are not accounts and do not sync across devices.</p>

      <section className="surface mt-6 p-5 sm:p-6" aria-labelledby="local-profile-title">
        <div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary"><UserRound size={18} /></span><div><p className="eyebrow">Local profile</p><h2 id="local-profile-title" className="mt-1 text-lg font-semibold">Choose a workspace</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">Switching profiles changes which local records you see. It does not lock or encrypt them.</p></div></div>
        <label htmlFor="local-profile-select" className="mt-4 grid gap-1 text-xs font-medium">Active profile<select id="local-profile-select" value={activeProfileId ?? ''} onChange={(event) => void selectProfile(event.target.value)} className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm font-normal">{profiles.map((item) => <option key={item.id} value={item.id}>{item.displayName || 'Unnamed profile'}</option>)}</select></label>
        {isLoading ? <p role="status" className="mt-4 text-xs text-muted-foreground">Loading profile…</p> : error ? <p role="alert" className="mt-4 text-xs text-destructive">Could not read this local profile.</p> : <form onSubmit={saveProfile} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-xs font-medium">Display name<input name="displayName" maxLength={60} defaultValue={profile?.displayName} placeholder="How should Groomly address you?" className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm font-normal" /></label>
          <label className="grid gap-1 text-xs font-medium">Personal-care focus<input name="focusArea" maxLength={100} defaultValue={profile?.focusArea} placeholder="Optional, e.g. simple routines" className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm font-normal" /></label>
          <div className="sm:col-span-2"><button type="submit" className="button-primary min-h-10">Save profile</button></div>
        </form>}
        <form onSubmit={addProfile} className="mt-5 flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:items-end">
          <label htmlFor="new-profile-name" className="grid flex-1 gap-1 text-xs font-medium">Add another local profile<input id="new-profile-name" required maxLength={60} value={newProfileName} onChange={(event) => setNewProfileName(event.target.value)} placeholder="Name for this device-only workspace" className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm font-normal" /></label>
          <button type="submit" disabled={busy} className="button-secondary min-h-11 disabled:opacity-60"><Plus size={15} /> Create and switch</button>
        </form>
      </section>

      <section className="surface mt-4 p-5 sm:p-6" aria-labelledby="local-data-title">
        <p className="eyebrow">Data portability</p><h2 id="local-data-title" className="mt-1 text-lg font-semibold">Back up or restore this profile</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">Exports contain the selected profile&apos;s notes, scan images, analysis outputs and preferences. The archive is not encrypted; store it carefully. Import merges by record ID and does not erase existing records.</p>
        <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => void downloadArchive()} disabled={busy} className="button-primary min-h-10 disabled:opacity-60"><ArrowDownToLine size={15} /> Export profile</button><label className="button-secondary min-h-10 cursor-pointer"><ArrowUpFromLine size={15} /> Import archive<input type="file" accept="application/json,.json" disabled={busy} onChange={(event) => void uploadArchive(event)} className="sr-only" /></label></div>
        {notice && <p role="status" className="mt-3 rounded-lg bg-secondary px-3 py-2 text-xs">{notice}</p>}
      </section>

      <aside className="mt-5 rounded-2xl border border-border bg-secondary/50 p-4 text-xs leading-5 text-muted-foreground"><h2 className="font-semibold text-foreground">Local-only limitations</h2><ul className="mt-2 flex flex-col gap-1.5"><li>There is no login, password recovery, remote account, or sync in this build.</li><li>Old Supabase passwords no longer sign in. Existing cloud records are not deleted, but this app no longer reads them.</li><li>Anyone with access to this browser profile can switch local profiles and view their data. This is organization, not security.</li><li>To move data between devices, export the profile and import its archive on the other device.</li></ul></aside>
    </div>
  )
}
