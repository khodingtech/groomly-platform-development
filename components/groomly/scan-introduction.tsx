'use client'

import Link from 'next/link'
import useSWR from 'swr'
import { ArrowRight, BookOpen, ChartNoAxesColumnIncreasing, LockKeyhole, ScanFace } from 'lucide-react'
import { getGroomingFocus, getScans, setGroomingFocus, type GroomingFocus } from '@/lib/local/database'

function AppTile({ href, title, description, icon: Icon, tone, detail }: {
  href: string
  title: string
  description: string
  icon: typeof ScanFace
  tone: 'forest' | 'sage' | 'clay'
  detail?: string
}) {
  const tones = {
    forest: 'bg-[#142a22] text-white',
    sage: 'bg-[#e6ecdf] text-[#263427]',
    clay: 'bg-[#f0e3da] text-[#3d2921]',
  }
  const iconTones = {
    forest: 'bg-white/10 text-white',
    sage: 'bg-[#d1ddc9] text-[#263427]',
    clay: 'bg-[#e5d0c2] text-[#3d2921]',
  }

  return <Link href={href} className={`focus-ring group flex min-h-[130px] flex-col justify-between rounded-[1.4rem] p-4 transition-transform hover:-translate-y-0.5 sm:min-h-[150px] sm:p-5 ${tones[tone]}`}>
    <div className="flex items-start justify-between gap-2">
      <span className={`grid size-10 place-items-center rounded-2xl ${iconTones[tone]}`}><Icon size={19} /></span>
      <ArrowRight size={16} className="mt-1 opacity-60 transition-transform group-hover:translate-x-0.5" />
    </div>
    <div>
      <p className="text-sm font-semibold">{title}</p>
      <p className="mt-1 text-[10px] leading-4 opacity-70">{detail ?? description}</p>
    </div>
  </Link>
}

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
    <header className="mb-4 flex items-end justify-between gap-3">
      <div>
        <p className="eyebrow">Groomly · your personal care hub</p>
        <h1 className="editorial-title mt-1 text-3xl leading-tight tracking-tight sm:text-4xl">Choose an app.</h1>
      </div>
      <span className="mb-1 hidden rounded-full border border-border px-3 py-1.5 text-[10px] text-muted-foreground sm:inline-flex">Private by design</span>
    </header>

    <div className="grid grid-cols-2 gap-3 sm:gap-4">
      <AppTile href="/dashboard/scan" title="Scan Studio" description="Local face and grooming scan" icon={ScanFace} tone="forest" />
      <AppTile href="/dashboard/growth-guide" title="Growth Guide" description="Hair, beard and routine guides" icon={BookOpen} tone="sage" />
      <AppTile href="/dashboard/progress" title="Progress Journal" description="Compare your saved check-ins" icon={ChartNoAxesColumnIncreasing} tone="clay" detail={`${scans.length} ${scans.length === 1 ? 'saved scan' : 'saved scans'} · ${latestScan ? new Date(latestScan.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' }) : 'ready when you are'}`} />
    </div>

    <div className="mt-3 grid grid-cols-2 gap-3">
      <div className="surface flex min-h-16 items-center justify-between gap-2 px-3 py-2.5">
        <div className="min-w-0"><label htmlFor="grooming-focus" className="text-[11px] font-semibold">Scan focus</label><p className="mt-0.5 text-[9px] text-muted-foreground">Personalize notes</p></div>
        <select id="grooming-focus" value={focus} onChange={(event) => updateFocus(event.currentTarget.value)} aria-describedby="focus-note" className="min-h-9 max-w-[120px] rounded-lg border border-border bg-background px-2 text-[10px]">
          <option value="general">General</option><option value="beard">Beard</option><option value="moustache">Moustache</option><option value="forehead">Hairline</option>
        </select>
      </div>
      <div className="surface flex min-h-16 items-center gap-2 px-3 py-2.5">
        <LockKeyhole size={15} className="shrink-0 text-muted-foreground" />
        <p className="text-[10px] leading-4 text-muted-foreground">Scans and preferences stay in this browser.</p>
      </div>
    </div>
    <p id="focus-note" className="sr-only">Your scan focus is saved only in this browser and used to tailor scan notes.</p>
    {focusError && <p role="alert" className="mt-2 text-[10px] text-[#a74b32]">Could not save this preference in browser storage.</p>}
  </section>
}
