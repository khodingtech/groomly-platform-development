'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { getDevicePinKey, getDevicePinRecord, saveDevicePin } from '@/lib/groomly/device-pin'
import { useDashboardSession } from '@/components/groomly/dashboard-auth-gate'

export function DevicePinSettings() {
  const session = useDashboardSession()
  const email = session?.user.email ?? ''
  const { data: enabled, mutate } = useSWR<boolean>(email ? getDevicePinKey(email) : null, () => Boolean(getDevicePinRecord(email)))
  const [pin, setPin] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')
    setMessage('')
    if (pin !== confirmation) {
      setErrorMessage('The PINs do not match.')
      return
    }

    setBusy(true)
    try {
      await saveDevicePin(email, pin)
      await mutate(true, { revalidate: false })
      setPin('')
      setConfirmation('')
      setMessage('Quick unlock is enabled for this browser. Your PIN itself was not saved.')
    } catch {
      setErrorMessage('We could not save the PIN on this device. Check your browser storage settings and try again.')
    } finally {
      setBusy(false)
    }
  }

  function remove() {
    window.localStorage.removeItem(getDevicePinKey(email))
    void mutate(false, { revalidate: false })
    setMessage('Quick unlock has been removed from this browser.')
    setErrorMessage('')
  }

  return (
    <section className="surface mt-6 p-5 sm:p-6" aria-labelledby="pin-settings-title">
      <p className="eyebrow">This browser only</p>
      <h2 id="pin-settings-title" className="mt-2 text-lg font-semibold">Quick-unlock PIN</h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">An optional 4-digit convenience lock for this browser. It is not a replacement for your account password and does not encrypt your journal or scans.</p>
      {enabled === undefined ? (
        <p className="mt-5 text-sm text-muted-foreground" role="status">Checking device settings…</p>
      ) : enabled ? (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium">Enabled on this browser</p>
          <button type="button" onClick={remove} className="button-secondary">Remove PIN</button>
        </div>
      ) : (
        <form onSubmit={save} className="mt-5 flex flex-col gap-4 sm:max-w-sm">
          <label className="flex flex-col gap-2 text-sm font-medium" htmlFor="new-device-pin">New 4-digit PIN
            <input id="new-device-pin" type="password" inputMode="numeric" autoComplete="new-password" pattern="[0-9]{4}" maxLength={4} required value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 4))} className="focus-ring h-12 rounded-xl border border-border bg-background px-4 text-center tracking-[.5em]" />
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium" htmlFor="confirm-device-pin">Confirm PIN
            <input id="confirm-device-pin" type="password" inputMode="numeric" autoComplete="new-password" pattern="[0-9]{4}" maxLength={4} required value={confirmation} onChange={(event) => setConfirmation(event.target.value.replace(/\D/g, '').slice(0, 4))} className="focus-ring h-12 rounded-xl border border-border bg-background px-4 text-center tracking-[.5em]" />
          </label>
          <button type="submit" disabled={busy} className="button-primary disabled:cursor-wait disabled:opacity-60">{busy ? 'Saving…' : 'Enable quick unlock'}</button>
        </form>
      )}
      {errorMessage && <p className="mt-4 text-sm text-red-700 dark:text-red-300" role="alert">{errorMessage}</p>}
      {message && <p className="mt-4 text-sm text-muted-foreground" role="status">{message}</p>}
      <p className="mt-4 text-xs leading-5 text-muted-foreground">Groomly stores a salted PIN verifier in local browser storage, not the PIN itself. A short PIN is still guessable by someone with access to this browser profile.</p>
    </section>
  )
}
