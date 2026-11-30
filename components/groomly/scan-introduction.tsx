'use client'

import Image from 'next/image'
import Link from 'next/link'
import useSWR from 'swr'
import { ArrowRight, HardDrive, ScanFace } from 'lucide-react'
import { getGroomingFocus, getScans, getTheme, setGroomingFocus, type GroomingFocus } from '@/lib/local/database'
import { getWorkspaceEntries, isEntryCurrent } from '@/lib/local/workspace'
import { getGroomlyProfile } from '@/lib/local/profile'
import { groomlyApps } from '@/lib/groomly/apps'
import { AppIcon } from '@/components/groomly/app-icon'

export function ScanIntroduction() {
  const { data: focus = 'general', error: focusError, mutate } = useSWR<GroomingFocus>('groomly-focus', getGroomingFocus)
  const { data: scans = [] } = useSWR('groomly-scans', getScans)
  const { data: entries = [] } = useSWR('groomly-workspace', getWorkspaceEntries)
  const { data: theme = 'light' } = useSWR('groomly-theme', getTheme)
  const { data: profile } = useSWR('groomly-profile', getGroomlyProfile)

  function updateFocus(value: string) {
    const nextFocus = value as GroomingFocus
    void mutate(setGroomingFocus(nextFocus), { optimisticData: nextFocus, rollbackOnError: true, revalidate: false })
  }

  const today = new Date().toISOString().slice(0, 10)
  const currentMonth = today.slice(0, 7)
  const completedToday = entries.filter((entry) => entry.appId === 'care' && isEntryCurrent(entry) && entry.updatedAt.slice(0, 10) === today).length
  const totalSpend = entries.filter((entry) => entry.appId === 'market' && entry.entryType === 'expense' && entry.period === currentMonth).reduce((sum, entry) => sum + (entry.amount ?? 0), 0)

  return <section className="mx-auto max-w-6xl pb-8">
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div><p className="eyebrow">Groomly · your personal care hub</p><h1 className="editorial-title mt-1 text-3xl leading-tight tracking-tight sm:text-4xl">{profile?.displayName ? `Welcome, ${profile.displayName}.` : 'Care, all in one place.'}</h1><p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">Five connected apps for appearance insights, personal style, care routines, thoughtful shopping and your own professional notes.</p></div>
      <Link href="/dashboard/scan" className="button-primary"><ScanFace size={16} /> Start a local scan</Link>
    </header>

    <section aria-label="Featured grooming routine" className="relative mb-6 isolate flex min-h-[220px] overflow-hidden rounded-[1.6rem] bg-[#142a22] text-white shadow-[0_22px_64px_-38px_rgba(20,42,34,.65)] sm:min-h-[260px]">
      <Image src="/images/dashboard-ritual.png" alt="A sunlit grooming vanity with a comb, folded towel, and care products" fill priority sizes="(max-width: 768px) 100vw, 1152px" className="-z-20 object-cover object-[68%_center]" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-[#142a22]/95 via-[#142a22]/75 to-[#142a22]/10" />
      <div className="relative z-10 flex max-w-xl flex-col items-start justify-center p-5 sm:p-8">
        <p className="text-[10px] font-medium uppercase tracking-[.2em] text-white/70">A little care goes a long way</p>
        <h2 className="editorial-title mt-2 text-3xl leading-tight tracking-[-.04em] sm:text-4xl">Make space for your routine.</h2>
        <p className="mt-2 max-w-sm text-xs leading-5 text-white/75 sm:text-sm sm:leading-6">Build small rituals that feel good, fit your day, and help you show up as yourself.</p>
        <Link href="/dashboard/apps/care" className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-full bg-white px-4 text-xs font-semibold text-[#142a22] transition-colors hover:bg-white/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Explore Groomly Care <ArrowRight size={14} aria-hidden="true" /></Link>
      </div>
    </section>

    <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
      <div className="surface p-3"><p className="eyebrow">Applications</p><p className="mt-1 text-xl font-semibold">5</p><p className="text-[10px] text-muted-foreground">One local workspace</p></div>
      <div className="surface p-3"><p className="eyebrow">Care check-ins</p><p className="mt-1 text-xl font-semibold">{completedToday}</p><p className="text-[10px] text-muted-foreground">Self-reported today</p></div>
      <div className="surface p-3"><p className="eyebrow">Visual journal</p><p className="mt-1 text-xl font-semibold">{scans.length}</p><p className="text-[10px] text-muted-foreground">Saved on this device</p></div>
      <div className="surface p-3"><p className="eyebrow">Spent this month</p><p className="mt-1 text-xl font-semibold">R {totalSpend.toFixed(2)}</p><p className="text-[10px] text-muted-foreground">Your recorded prices</p></div>
    </div>

    <section id="apps" className="scroll-mt-20 mb-6" aria-labelledby="groomly-apps-title">
      <div className="mb-3"><p className="eyebrow">One platform · five applications</p><h2 id="groomly-apps-title" className="editorial-title mt-1 text-2xl">Your Groomly apps</h2></div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {groomlyApps.map((app) => <Link key={app.id} href={`/dashboard/apps/${app.id}`} className="surface group flex min-h-[172px] flex-col justify-between p-4 transition-all hover:-translate-y-0.5 hover:border-[#91b89e] hover:shadow-sm sm:p-5">
          <div className="flex items-start justify-between gap-2"><AppIcon id={app.id} size={48} theme={theme} /><span className="rounded-full bg-secondary px-2 py-1 text-[9px] font-medium text-muted-foreground">On this device</span></div>
          <div><p className="text-sm font-semibold leading-5">{app.name}</p><p className="mt-1 max-w-md text-xs leading-5 text-muted-foreground">{app.tagline}</p><ArrowRight size={14} className="mt-2 text-muted-foreground transition-transform group-hover:translate-x-1" aria-hidden="true" /></div>
        </Link>)}
      </div>
    </section>

    <div className="grid gap-3 sm:grid-cols-2">
      <div className="surface flex flex-wrap items-center justify-between gap-3 p-3"><div><label htmlFor="grooming-focus" className="text-[11px] font-semibold">Scan focus</label><p className="mt-0.5 text-[10px] text-muted-foreground">Personalize scan notes</p></div><select id="grooming-focus" value={focus} onChange={(event) => updateFocus(event.currentTarget.value)} aria-describedby="focus-note" className="min-h-10 rounded-lg border border-border bg-background px-3 text-xs"><option value="general">General</option><option value="beard">Beard</option><option value="moustache">Moustache</option><option value="forehead">Hairline</option></select></div>
      <div className="surface flex items-center gap-2 p-3"><HardDrive size={16} className="shrink-0 text-muted-foreground" /><p className="text-[10px] leading-4 text-muted-foreground">Your profile and scans are stored in this browser. They are not account-secured, synced or backed up unless you export them.</p></div>
    </div>
    <p id="focus-note" className="sr-only">Your scan focus is saved only in this browser and used to tailor scan notes.</p>
    {focusError && <p role="alert" className="mt-2 text-[10px] text-[#a74b32]">Could not save this preference in browser storage.</p>}
  </section>
}
