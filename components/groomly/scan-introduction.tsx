'use client'

import Link from 'next/link'
import useSWR from 'swr'
import { ArrowRight, ChartNoAxesColumnIncreasing, LockKeyhole, ScanFace } from 'lucide-react'
import { getGroomingFocus, getScans, setGroomingFocus, type GroomingFocus } from '@/lib/local/database'

export function ScanIntroduction() {
  const { data: focus = 'general', error: focusError, mutate } = useSWR<GroomingFocus>('groomly-focus', getGroomingFocus)
  const { data: scans = [] } = useSWR('groomly-scans', getScans)
  const latestScan = scans[0]

  function updateFocus(value: string) {
    const nextFocus = value as GroomingFocus
    void mutate(setGroomingFocus(nextFocus), {
      optimisticData: nextFocus,
      rollbackOnError: true,
      revalidate: false,
    })
  }

  return <section className="mx-auto max-w-5xl">
    <header className="mb-3 flex items-end justify-between gap-3">
      <div>
        <p className="eyebrow">Your grooming space</p>
        <h1 className="editorial-title mt-1 text-2xl leading-tight tracking-tight sm:text-4xl">Your grooming space.</h1>
      </div>
      <span className="mb-1 hidden rounded-full border border-border px-3 py-1.5 text-[10px] text-muted-foreground sm:inline-flex">Private by design</span>
    </header>

    <div className="rounded-[1.5rem] bg-primary p-4 text-primary-foreground sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[.18em] opacity-70">Your next step</p>
          <h2 className="mt-1.5 max-w-xs text-lg font-semibold leading-tight sm:text-2xl">Make a quick scan and start your journal.</h2>
          <p className="mt-1.5 max-w-sm text-[11px] leading-4 opacity-75 sm:text-xs sm:leading-5">Three guided views, processed privately on this device.</p>
        </div>
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white/10"><ScanFace size={21} /></span>
      </div>
      <Link href="/dashboard/scan" className="mt-3 inline-flex min-h-9 items-center gap-2 rounded-full bg-background px-4 text-xs font-semibold text-foreground transition-transform hover:-translate-y-0.5">Start a scan <ArrowRight size={14} /></Link>
    </div>

    <div className="mt-3 grid grid-cols-2 gap-3">
      <Link href="/dashboard/progress" className="surface flex min-h-[72px] items-center justify-between gap-2 px-4 py-3 transition-colors hover:bg-muted/50">
        <div><p className="text-[10px] text-muted-foreground">In your journal</p><p className="mt-1 text-xl font-semibold">{scans.length} <span className="text-xs font-normal text-muted-foreground">{scans.length === 1 ? 'scan' : 'scans'}</span></p></div>
        <ChartNoAxesColumnIncreasing size={18} className="shrink-0 text-muted-foreground" />
      </Link>
      <div className="surface flex min-h-[72px] flex-col justify-center px-4 py-3">
        <p className="text-[10px] text-muted-foreground">Latest check-in</p>
        <p className="mt-1 truncate text-xs font-semibold">{latestScan ? new Date(latestScan.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' }) : 'Ready when you are'}</p>
      </div>
    </div>

    <div className="mt-3 flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3">
      <div className="min-w-0 flex-1">
        <label htmlFor="grooming-focus" className="text-xs font-semibold">Choose your focus</label>
        <p className="mt-0.5 text-[10px] text-muted-foreground">Personalize your scan notes</p>
      </div>
      <select id="grooming-focus" value={focus} onChange={(event) => updateFocus(event.currentTarget.value)} aria-describedby="focus-note" className="min-h-10 max-w-[158px] rounded-lg border border-border bg-background px-2 text-[11px]">
        <option value="general">General appearance</option>
        <option value="beard">Beard coverage</option>
        <option value="moustache">Moustache appearance</option>
        <option value="forehead">Upper-forehead proxy</option>
      </select>
    </div>
    <p id="focus-note" className="sr-only">Your focus is saved only in this browser and used to tailor your scan notes.</p>
    {focusError && <p role="alert" className="mt-2 text-[10px] text-[#a74b32]">Could not save this preference in browser storage.</p>}

    <div className="mt-3 hidden items-center gap-2 px-1 text-[10px] leading-4 text-muted-foreground sm:flex"><LockKeyhole size={13} className="shrink-0" /><span>Scans and preferences stay on this device. No account or cloud sync.</span></div>
  </section>
}
