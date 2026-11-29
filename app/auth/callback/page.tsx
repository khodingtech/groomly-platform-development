'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function AuthCallbackPage() {
  const [failed, setFailed] = useState(false)
  const router = useRouter()

  useEffect(() => {
    let active = true

    async function finishSignIn() {
      const supabase = createClient()
      const searchParams = new URLSearchParams(window.location.search)
      const code = searchParams.get('code')
      const requestedNext = searchParams.get('next')
      const next = requestedNext?.startsWith('/') && !requestedNext.startsWith('//') && !requestedNext.includes('\\') ? requestedNext : '/dashboard'
      let hasSession = false

      try {
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code)
          hasSession = !error
        } else {
          const { data: { session } } = await supabase.auth.getSession()
          hasSession = Boolean(session)
        }
      } catch {
        hasSession = false
      }

      if (!active) return
      if (hasSession) router.replace(next)
      else setFailed(true)
    }

    void finishSignIn()
    return () => { active = false }
  }, [router])

  return (
    <main className="grid min-h-dvh place-items-center px-5 py-10">
      <section className="surface w-full max-w-md p-7 text-center sm:p-9">
        {failed ? (
          <>
            <p className="eyebrow">Account confirmation</p>
            <h1 className="editorial-title mt-3 text-3xl">This link could not be used.</h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">It may have expired or already been used. Sign in or request a fresh confirmation email.</p>
            <Link href="/auth/login" className="button-primary mt-6">Return to sign in</Link>
          </>
        ) : (
          <p className="text-sm text-muted-foreground" role="status">Confirming your email…</p>
        )}
      </section>
    </main>
  )
}
