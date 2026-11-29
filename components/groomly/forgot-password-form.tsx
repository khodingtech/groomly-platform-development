'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    setErrorMessage('')

    const redirectUrl = new URL(process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ?? `${window.location.origin}/auth/callback`, window.location.origin)
    redirectUrl.searchParams.set('next', '/auth/update-password')
    const { error } = await createClient().auth.resetPasswordForEmail(email.trim(), { redirectTo: redirectUrl.toString() })
    setBusy(false)

    if (error) {
      setErrorMessage(error.status === 429 ? 'Too many requests. Please wait before trying again.' : 'We could not send the reset email. Please try again later.')
      return
    }
    setMessage('If an account exists for that email, a password reset link will arrive shortly.')
  }

  return (
    <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
      <label className="flex flex-col gap-2 text-sm font-medium" htmlFor="reset-email">Email address
        <input id="reset-email" type="email" autoComplete="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} className="focus-ring h-12 rounded-xl border border-border bg-background px-4" />
      </label>
      {errorMessage && <p className="text-sm text-red-700 dark:text-red-300" role="alert">{errorMessage}</p>}
      {message && <p className="rounded-xl bg-secondary px-4 py-3 text-sm leading-6" role="status">{message}</p>}
      <button type="submit" disabled={busy} className="button-primary w-full disabled:cursor-wait disabled:opacity-60">{busy ? 'Sending…' : 'Send reset link'}</button>
      <p className="text-center text-sm"><Link href="/auth/login" className="text-muted-foreground underline underline-offset-4">Back to sign in</Link></p>
    </form>
  )
}
