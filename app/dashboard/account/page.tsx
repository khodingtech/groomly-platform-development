'use client'

import { useDashboardSession } from '@/components/groomly/dashboard-auth-gate'
import { DevicePinSettings } from '@/components/groomly/device-pin-settings'

export default function AccountPage() {
  const session = useDashboardSession()

  return (
    <div className="mx-auto max-w-3xl pb-8">
      <p className="eyebrow">Account</p>
      <h1 className="editorial-title mt-2 text-3xl sm:text-4xl">Your Groomly access</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">Manage the account you use to sign in and the optional quick unlock for this browser.</p>
      <section className="surface mt-6 p-5 sm:p-6" aria-labelledby="account-email-title">
        <p className="eyebrow">Signed in</p>
        <h2 id="account-email-title" className="mt-2 text-lg font-semibold">Email address</h2>
        <p className="mt-1 break-all text-sm text-muted-foreground">{session?.user.email ?? 'Loading account…'}</p>
      </section>
      <DevicePinSettings />
      <aside className="mt-6 rounded-2xl bg-secondary p-5 text-sm leading-6 text-muted-foreground">
        <h2 className="font-semibold text-foreground">Your data stays on this device</h2>
        <p className="mt-2">Signing in does not upload or sync your scans, photos, or journal. Keep using Groomly on this browser to access its local history.</p>
      </aside>
    </div>
  )
}
