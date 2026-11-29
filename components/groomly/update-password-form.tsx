'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export function UpdatePasswordForm() {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const router = useRouter()

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setErrorMessage('')
    if (password !== confirmation) {
      setErrorMessage('The passwords do not match.')
      return
    }

    setBusy(true)
    const { error } = await createClient().auth.updateUser({ password })
    setBusy(false)
    if (error) {
      setErrorMessage(error.code === 'weak_password' ? 'Choose a stronger password with at least 8 characters.' : 'This reset session may have expired. Request a fresh reset link and try again.')
      return
    }

    setMessage('Your password has been updated.')
    router.replace('/dashboard')
  }

  return (
    <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
      <label className="flex flex-col gap-2 text-sm font-medium" htmlFor="new-password">New password
        <input id="new-password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} className="focus-ring h-12 rounded-xl border border-border bg-background px-4" />
      </label>
      <label className="flex flex-col gap-2 text-sm font-medium" htmlFor="confirm-password">Confirm password
        <input id="confirm-password" type="password" autoComplete="new-password" minLength={8} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="focus-ring h-12 rounded-xl border border-border bg-background px-4" />
      </label>
      {errorMessage && <p className="text-sm text-red-700 dark:text-red-300" role="alert">{errorMessage}</p>}
      {message && <p className="rounded-xl bg-secondary px-4 py-3 text-sm leading-6" role="status">{message}</p>}
      <button type="submit" disabled={busy} className="button-primary w-full disabled:cursor-wait disabled:opacity-60">{busy ? 'Updating…' : 'Update password'}</button>
      <p className="text-center text-sm"><Link href="/auth/forgot-password" className="text-muted-foreground underline underline-offset-4">Request another reset link</Link></p>
    </form>
  )
}
