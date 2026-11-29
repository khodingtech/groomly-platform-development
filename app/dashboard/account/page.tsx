'use client'

import { useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { useDashboardSession } from '@/components/groomly/dashboard-auth-gate'
import { DevicePinSettings } from '@/components/groomly/device-pin-settings'
import { getGroomlyProfile, saveGroomlyProfile, type GroomlyProfile } from '@/lib/local/profile'

export default function AccountPage() {
  const session = useDashboardSession()
  const { data: profile, error, isLoading, mutate } = useSWR('groomly-profile', getGroomlyProfile)
  const [notice, setNotice] = useState('')

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const next: GroomlyProfile = { displayName: String(formData.get('displayName') ?? '').trim(), focusArea: String(formData.get('focusArea') ?? '').trim() }
    try {
      await mutate(saveGroomlyProfile(next), { optimisticData: next, rollbackOnError: true, revalidate: false })
      setNotice('Shared profile saved on this device.')
    } catch {
      setNotice('Could not save your profile. Check browser storage and try again.')
    }
  }

  return (
    <div className="mx-auto max-w-3xl pb-8">
      <p className="eyebrow">Shared account & profile</p>
      <h1 className="editorial-title mt-2 text-3xl sm:text-4xl">Your Groomly account</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">One sign-in and one personal profile across all 17 apps.</p>
      <section className="surface mt-6 p-5 sm:p-6" aria-labelledby="account-email-title">
        <p className="eyebrow">Signed in</p><h2 id="account-email-title" className="mt-2 text-lg font-semibold">Email address</h2><p className="mt-1 break-all text-sm text-muted-foreground">{session?.user.email ?? 'Loading account…'}</p>
      </section>
      <section className="surface mt-4 p-5 sm:p-6" aria-labelledby="profile-title">
        <p className="eyebrow">Device-local profile</p><h2 id="profile-title" className="mt-2 text-lg font-semibold">Personalize your workspace</h2>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">Optional profile notes are stored only in this browser and are not shared with a service.</p>
        {isLoading ? <p role="status" className="mt-4 text-xs text-muted-foreground">Loading profile…</p> : error ? <p role="alert" className="mt-4 text-xs text-[#a74b32]">Could not read your local profile.</p> : <form onSubmit={saveProfile} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-xs font-medium">Display name<input name="displayName" maxLength={60} defaultValue={profile?.displayName} placeholder="How should Groomly address you?" className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm font-normal" /></label>
          <label className="grid gap-1 text-xs font-medium">Personal-care focus<input name="focusArea" maxLength={100} defaultValue={profile?.focusArea} placeholder="Optional, e.g. simple routines" className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm font-normal" /></label>
          <div className="sm:col-span-2"><button type="submit" className="button-primary min-h-10">Save profile</button>{notice && <p role="status" className="mt-2 text-xs text-muted-foreground">{notice}</p>}</div>
        </form>}
      </section>
      <DevicePinSettings />
      <aside className="mt-6 rounded-2xl bg-secondary p-5 text-sm leading-6 text-muted-foreground"><h2 className="font-semibold text-foreground">Your data stays on this device</h2><p className="mt-2">Sign-in protects access, but Groomly does not sync your profile, scans, routine entries or budget. Keep using this browser to access its local history.</p></aside>
    </div>
  )
}
