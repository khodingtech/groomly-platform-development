'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { getDevicePinKey, getDevicePinRecord } from '@/lib/groomly/device-pin'

const DashboardSessionContext = createContext<Session | null>(null)

export function useDashboardSession() {
  return useContext(DashboardSessionContext)
}

export function DashboardAuthGate({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [pinCheck, setPinCheck] = useState<{ email: string; enabled: boolean } | null>(null)
  const [pin, setPin] = useState('')
  const [pinError, setPinError] = useState('')
  const pathname = usePathname()
  const router = useRouter()

  useEffect(() => {
    const supabase = createClient()
    let active = true

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) {
        setSession(nextSession)
        setAuthChecked(true)
      }
    })

    void supabase.auth.getSession().then(({ data: { session: nextSession } }) => {
      if (active) {
        setSession(nextSession)
        setAuthChecked(true)
      }
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!authChecked || session) return
    const next = pathname.startsWith('/') && !pathname.startsWith('//') ? pathname : '/dashboard'
    router.replace(`/auth/login?next=${encodeURIComponent(next)}`)
  }, [authChecked, pathname, router, session])

  useEffect(() => {
    if (!session) return
    const email = session.user.email ?? ''
    let active = true
    queueMicrotask(() => {
      if (active) setPinCheck({ email, enabled: Boolean(email && getDevicePinRecord(email)) })
    })
    return () => { active = false }
  }, [session])

  async function unlock(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session?.user.email) return

    const record = getDevicePinRecord(session.user.email)
    if (!record) {
      setPinCheck({ email: session.user.email, enabled: false })
      return
    }

    try {
      const valid = await record.verify(pin)
      if (valid) {
        setPinError('')
        setPinCheck({ email: session.user.email, enabled: false })
        return
      }
      setPinError('That PIN did not match. Try again.')
    } catch {
      setPinError('Quick unlock is unavailable in this browser. Sign out and use your account password instead.')
    }
    setPin('')
  }

  async function resetPinAndSignOut() {
    if (session?.user.email) {
      window.localStorage.removeItem(getDevicePinKey(session.user.email))
    }
    await createClient().auth.signOut()
    router.replace('/auth/login')
  }

  if (!authChecked || (session && pinCheck?.email !== (session.user.email ?? ''))) {
    return <div className="grid min-h-dvh place-items-center px-5 text-sm text-muted-foreground" role="status">Checking your Groomly session…</div>
  }

  if (!session) return null

  if (pinCheck?.enabled) {
    return (
      <main className="grid min-h-dvh place-items-center px-5 py-10">
        <section className="surface w-full max-w-md p-6 sm:p-8" aria-labelledby="quick-unlock-title">
          <p className="eyebrow">This device</p>
          <h1 id="quick-unlock-title" className="editorial-title mt-3 text-3xl">Welcome back.</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">Enter your 4-digit quick-unlock PIN to open Groomly on this browser.</p>
          <form onSubmit={unlock} className="mt-6 flex flex-col gap-4">
            <label className="flex flex-col gap-2 text-sm font-medium" htmlFor="quick-unlock-pin">Quick-unlock PIN
              <input id="quick-unlock-pin" type="password" inputMode="numeric" autoComplete="current-password" pattern="[0-9]{4}" maxLength={4} required value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 4))} className="focus-ring h-12 rounded-xl border border-border bg-background px-4 text-center text-lg tracking-[.5em]" />
            </label>
            {pinError && <p className="text-sm text-red-700 dark:text-red-300" role="alert">{pinError}</p>}
            <button className="button-primary w-full" type="submit">Unlock Groomly</button>
          </form>
          <button type="button" onClick={resetPinAndSignOut} className="mt-5 text-left text-xs text-muted-foreground underline underline-offset-4">Forgot your PIN? Remove it and sign out</button>
          <p className="mt-5 border-t border-border pt-4 text-xs leading-5 text-muted-foreground">Quick unlock is only a convenience on this device. Your Supabase email and password are the real account credentials.</p>
        </section>
      </main>
    )
  }

  return <DashboardSessionContext.Provider value={session}>{children}</DashboardSessionContext.Provider>
}
