'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

type AuthFormProps = { mode: 'login' | 'sign-up' }

function authErrorMessage(error: { code?: string; status?: number; message?: string }, mode: AuthFormProps['mode']) {
  if (error.status === 429 || error.code?.includes('rate_limit')) {
    return 'Too many attempts. Please wait a little before trying again.'
  }
  if (error.code === 'email_not_confirmed') {
    return 'Please confirm your email using the link we sent before signing in.'
  }
  if (mode === 'sign-up' && error.code === 'weak_password') {
    return 'Choose a stronger password with at least 8 characters.'
  }
  if (mode === 'sign-up' && error.code === 'email_address_invalid') {
    return 'Enter a valid email address.'
  }
  if (mode === 'login') return 'Invalid email or password.'
  return 'We could not create the account right now. Please try again.'
}

function getNextPath() {
  const next = new URLSearchParams(window.location.search).get('next')
  return next?.startsWith('/') && !next.startsWith('//') && !next.includes('\\') ? next : '/dashboard'
}

export function AuthForm({ mode }: AuthFormProps) {
  const [email, setEmail] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const router = useRouter()
  const isSignUp = mode === 'sign-up'

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setErrorMessage('')
    setMessage('')
    const supabase = createClient()

    if (isSignUp) {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ?? `${window.location.origin}/auth/callback`,
          data: { display_name: displayName.trim() },
        },
      })

      setBusy(false)
      if (error) {
        setErrorMessage(authErrorMessage(error, mode))
        return
      }
      if (data.session) {
        router.replace('/dashboard')
        return
      }
      setMessage('If this email can be registered, a confirmation link will arrive shortly. Check your inbox to finish setting up your account.')
      return
    }

    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (error) {
      setErrorMessage(authErrorMessage(error, mode))
      return
    }
    router.replace(getNextPath())
    router.refresh()
  }

  return (
    <form onSubmit={submit} className="mt-7 flex flex-col gap-4">
      {isSignUp && (
        <label className="flex flex-col gap-2 text-sm font-medium" htmlFor="display-name">Name
          <input id="display-name" type="text" autoComplete="name" maxLength={80} required value={displayName} onChange={(event) => setDisplayName(event.target.value)} className="focus-ring h-12 rounded-xl border border-border bg-background px-4" />
        </label>
      )}
      <label className="flex flex-col gap-2 text-sm font-medium" htmlFor="account-email">Email address
        <input id="account-email" type="email" autoComplete="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} className="focus-ring h-12 rounded-xl border border-border bg-background px-4" />
      </label>
      <label className="flex flex-col gap-2 text-sm font-medium" htmlFor="account-password">Password
        <input id="account-password" type="password" autoComplete={isSignUp ? 'new-password' : 'current-password'} minLength={isSignUp ? 8 : undefined} required value={password} onChange={(event) => setPassword(event.target.value)} className="focus-ring h-12 rounded-xl border border-border bg-background px-4" />
      </label>
      {!isSignUp && <p className="-mt-1 text-right text-xs"><Link href="/auth/forgot-password" className="text-muted-foreground underline underline-offset-4">Forgot password?</Link></p>}
      {errorMessage && <p className="text-sm text-red-700 dark:text-red-300" role="alert">{errorMessage}</p>}
      {message && <p className="rounded-xl bg-secondary px-4 py-3 text-sm leading-6" role="status">{message}</p>}
      <button type="submit" disabled={busy} className="button-primary mt-1 w-full disabled:cursor-wait disabled:opacity-60">
        {busy ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in'}
      </button>
      <p className="text-center text-sm text-muted-foreground">
        {isSignUp ? 'Already have an account? ' : 'New to Groomly? '}
        <Link href={isSignUp ? '/auth/login' : '/auth/sign-up'} className="font-semibold text-foreground underline underline-offset-4">{isSignUp ? 'Sign in' : 'Create an account'}</Link>
      </p>
    </form>
  )
}
