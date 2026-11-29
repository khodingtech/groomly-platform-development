'use client'

import Link from 'next/link'
import useSWR from 'swr'
import { ArrowRight, Camera, CircleHelp, LockKeyhole, ScanFace } from 'lucide-react'
import { getGroomingFocus, setGroomingFocus, type GroomingFocus } from '@/lib/local/database'

export function ScanIntroduction() {
  const { data: focus = 'general', error, mutate } = useSWR<GroomingFocus>('groomly-focus', getGroomingFocus)

  function updateFocus(value: string) {
    const nextFocus = value as GroomingFocus
    void mutate(setGroomingFocus(nextFocus), {
      optimisticData: nextFocus,
      rollbackOnError: true,
      revalidate: false,
    })
  }

  return <section className="mx-auto max-w-5xl">
    <div className="grid gap-6 lg:grid-cols-[1fr_.78fr] lg:items-center">
      <div>
        <p className="eyebrow">Groomly · scan introduction</p>
        <h1 className="editorial-title mt-3 max-w-xl text-5xl leading-[.98] tracking-[-.06em] sm:text-6xl">Your growth.<br /><em>Your routine.</em></h1>
        <p className="mt-4 max-w-lg text-sm leading-6 text-muted-foreground">A private three-view face scan and visual journal. No account, cloud sync or medical claims.</p>
        <Link href="/dashboard/scan" className="button-primary mt-5">Begin a local scan <ArrowRight size={15} /></Link>
        <div className="mt-5 max-w-lg rounded-xl border border-border bg-card px-4 py-3">
          <label htmlFor="grooming-focus" className="text-xs font-semibold">What would you like to track?</label>
          <select id="grooming-focus" value={focus} onChange={(event) => updateFocus(event.currentTarget.value)} aria-describedby="focus-note" className="mt-2 min-h-10 w-full rounded-lg border border-border bg-background px-3 text-xs">
            <option value="general">General appearance</option>
            <option value="beard">Beard coverage</option>
            <option value="moustache">Moustache appearance</option>
            <option value="forehead">Upper-forehead proxy</option>
          </select>
          <p id="focus-note" className="mt-2 text-[10px] leading-4 text-muted-foreground">Saved only in this browser and used to tailor your scan notes.</p>
          {error && <p role="alert" className="mt-2 text-[10px] text-[#a74b32]">Could not save this preference in browser storage.</p>}
        </div>
      </div>
      <div className="surface relative hidden overflow-hidden p-5 sm:p-7 lg:block"><div className="absolute -right-10 -top-12 size-48 rounded-full bg-secondary/80"/><div className="relative"><div className="flex items-center justify-between"><span className="eyebrow">Your scan, your device</span><span className="grid size-10 place-items-center rounded-full bg-secondary"><ScanFace size={19} /></span></div><div className="mt-8 grid gap-3 xl:grid-cols-2"><div className="rounded-xl bg-muted/70 p-4"><Camera size={17} className="text-[#668773]"/><p className="mt-5 text-sm font-semibold">Camera or photo</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Capture front and side views, switch cameras, or upload each view.</p></div><div className="rounded-xl bg-muted/70 p-4"><LockKeyhole size={17} className="text-[#668773]"/><p className="mt-5 text-sm font-semibold">Processed locally</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Face geometry and head-hair masks stay in this browser.</p></div></div><div className="mt-4 flex items-start gap-2 rounded-xl border border-border p-3"><CircleHelp size={15} className="mt-0.5 shrink-0 text-muted-foreground"/><p className="text-[10px] leading-4 text-muted-foreground">Beard and forehead values are heuristic estimates, not trained hair segmentation, follicle counts or diagnosis.</p></div></div></div>
    </div>
  </section>
}
