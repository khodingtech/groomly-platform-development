'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import useSWR, { useSWRConfig } from 'swr'
import { ArrowDownToLine, ArrowRight, CalendarDays, ChevronDown, ImagePlus, ScanFace, ShieldAlert, Trash2 } from 'lucide-react'
import { clearLocalData, deleteScan, exportScans, getScans, type ScanRecord } from '@/lib/local/database'
import { compareFrontScans } from '@/lib/scanning/comparison-engine'
import { getWorkspaceEntries } from '@/lib/local/workspace'
import { groomlyApps } from '@/lib/groomly/apps'

function LandmarkPhoto({ scan }: { scan: ScanRecord }) {
  const polygon = (name: string) => (scan.regions[name] ?? []).map((index) => scan.landmarks[index]).filter(Boolean).map(([x, y]) => `${x},${y}`).join(' ')
  return <div className="relative overflow-hidden rounded-xl bg-muted" style={{ aspectRatio: `${scan.imageWidth} / ${scan.imageHeight}` }}><Image src={scan.imageDataUrl} alt="Saved local grooming scan with mapped landmarks" width={scan.imageWidth} height={scan.imageHeight} unoptimized className="absolute inset-0 size-full object-fill" />{scan.headHair?.maskDataUrl && <Image src={scan.headHair.maskDataUrl} alt="Visible head-hair segmentation overlay" width={scan.headHair.maskWidth} height={scan.headHair.maskHeight} unoptimized className="pointer-events-none absolute inset-0 size-full object-fill" />}<svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 size-full"><polygon points={polygon('face')} fill="none" stroke="#b5d5c0" strokeWidth=".004" vectorEffect="non-scaling-stroke"/><polygon points={polygon('beard')} fill="#b5d5c0" fillOpacity=".12" stroke="#d7eadc" strokeWidth=".003" strokeDasharray=".012 .01" vectorEffect="non-scaling-stroke"/>{scan.landmarks.map(([x, y], i) => <circle key={i} cx={x} cy={y} r=".0017" fill="#d7eadc" />)}</svg></div>
}

export function ProgressDashboard() {
  const { data: scans = [], error, isLoading, mutate } = useSWR('groomly-scans', getScans)
  const { data: workspaceEntries = [] } = useSWR('groomly-workspace', getWorkspaceEntries)
  const { mutate: mutateShared } = useSWRConfig()
  const [selected, setSelected] = useState<string>('')
  const [notice, setNotice] = useState('')
  const [filterMonth, setFilterMonth] = useState('')
  const filtered = useMemo(() => {
    if (!filterMonth) return scans
    return scans.filter((scan) => {
      const date = new Date(scan.createdAt)
      const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
      return month === filterMonth
    })
  }, [filterMonth, scans])
  const first = selected ? filtered.find((scan) => scan.id === selected) ?? filtered[0] : filtered[0]
  const second = first ? filtered.find((scan) => scan.id !== first.id) : undefined
  const comparison = first && second ? compareFrontScans(first, second) : null

  async function exportData() {
    const blob = await exportScans()
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `groomly-local-archive-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setNotice('Your local profile, workspace entries, scans and preferences were downloaded.')
  }

  async function removeOne(id: string) {
    if (!window.confirm('Delete this scan from this browser? This cannot be undone.')) return
    await deleteScan(id)
    await mutate()
    if (selected === id) setSelected('')
    setNotice('Scan deleted from this browser.')
  }

  async function removeAll() {
    if (!window.confirm('Delete all local Groomly data from this browser? This includes your profile, routines, notes, budget entries, challenges, scans and preferences. This cannot be undone.')) return
    await clearLocalData()
    await mutate([], { revalidate: false })
    const theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    await mutateShared('groomly-theme', theme, { revalidate: false })
    await mutateShared('groomly-focus', 'general', { revalidate: false })
    await Promise.all([
      mutateShared('groomly-profile', { displayName: '', focusArea: '' }, { revalidate: false }),
      mutateShared('groomly-workspace', [], { revalidate: false }),
      ...groomlyApps.map((app) => mutateShared(`groomly-workspace-${app.id}`, [], { revalidate: false })),
    ])
    document.documentElement.classList.toggle('dark', theme === 'dark')
    setSelected('')
    setNotice('All local Groomly data has been deleted.')
  }

  return <section>
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow">Your own record</p><h1 className="editorial-title mt-2 text-4xl tracking-tight md:text-5xl">Progress journal.</h1><p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">Your local visual journal. Compare scans in similar conditions; export includes your workspace and profile too.</p></div><Link href="/dashboard/scan" className="button-primary"><ScanFace size={16} /> New scan</Link></div>
    <div className="mt-6 grid gap-5 xl:grid-cols-[1.2fr_.8fr]">
      <div className="surface p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow">Visual comparison</p><p className="mt-1 text-xs text-muted-foreground">Side by side · no verified growth measurement</p></div><div className="flex items-center gap-2"><label htmlFor="scan-month" className="text-[10px] text-muted-foreground">Month</label><input id="scan-month" type="month" value={filterMonth} onChange={(event) => setFilterMonth(event.target.value)} className="min-h-10 rounded-full border border-border bg-background px-3 text-xs" />{filterMonth && <button type="button" onClick={() => setFilterMonth('')} className="min-h-10 px-2 text-xs text-muted-foreground underline">All dates</button>}</div></div>
        {isLoading ? <div className="mt-5 grid min-h-52 place-items-center text-sm text-muted-foreground" role="status">Opening your local journal…</div> : error ? <p role="alert" className="mt-5 text-sm text-[#a74b32]">Could not read this browser’s local storage.</p> : scans.length === 0 ? <div className="mt-5 rounded-2xl border border-dashed border-border px-6 py-10 text-center"><span className="mx-auto grid size-12 place-items-center rounded-full bg-secondary"><ImagePlus size={20} /></span><p className="mt-4 text-sm font-semibold">Your journal begins with one scan.</p><p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-muted-foreground">Take a front-facing photo in even light. Your first scan will appear here after the local analysis is saved.</p><Link href="/dashboard/scan" className="button-primary mt-5">Start a scan <ArrowRight size={14} /></Link></div> : filtered.length === 0 ? <div className="mt-5 rounded-xl border border-dashed border-border px-4 py-8 text-center text-xs text-muted-foreground">No scans are saved for this month.</div> : first ? <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {[first, second].map((scan, index) => scan ? <div key={scan.id} className="rounded-2xl border border-border p-3"><div className="mb-2 flex items-center justify-between"><span className="text-[10px] font-medium text-muted-foreground">{index === 0 ? 'Selected scan' : 'Comparison scan'}</span>{index === 0 && scans.length > 1 && <label className="sr-only" htmlFor="compare-scan">Choose scan to compare</label>}{index === 0 && scans.length > 1 && <select id="compare-scan" value={first.id} onChange={(event) => setSelected(event.target.value)} className="max-w-[130px] truncate rounded-full border border-border bg-background px-2 py-1 text-[10px]">{filtered.map((entry) => <option key={entry.id} value={entry.id}>{new Date(entry.createdAt).toLocaleDateString()}</option>)}</select>}</div><LandmarkPhoto scan={scan} /><p className="mt-2 text-xs font-medium">{new Date(scan.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}</p><p className="mt-1 text-[10px] text-muted-foreground">Lower-face texture proxy · {Math.round(scan.beardCoverage)}%</p></div> : <div key="empty" className="flex min-h-40 flex-col items-center justify-center rounded-2xl border border-dashed border-border p-4 text-center"><CalendarDays size={19} className="text-muted-foreground"/><p className="mt-2 text-xs font-medium">A second scan makes comparison possible.</p><p className="mt-1 text-[10px] text-muted-foreground">No sample images are added for you.</p></div>)}
          {comparison && <div className="sm:col-span-2 rounded-xl bg-muted/60 px-3 py-2 text-xs text-muted-foreground"><p>Lower-face texture-proxy difference: {Math.round(comparison.textureProxyDifference)} points. {comparison.qualityComparable ? 'Both front views passed the local quality gate.' : 'Comparable quality reports are unavailable for one or both views.'}</p>{comparison.headHairMaskAreaDifference !== null && <p className="mt-1">Head-hair mask area changed by {Math.round(comparison.headHairMaskAreaDifference)} image points; this is not scalp coverage.</p>}<p className="mt-1">{comparison.warnings.join(' ')}</p></div>}
        </div> : null}
      </div>
      <div className="surface flex flex-col p-4 sm:p-5"><div className="flex items-center justify-between"><div><p className="eyebrow">Local archive</p><p className="mt-1 text-xs text-muted-foreground">{scans.length} scans · {workspaceEntries.length} workspace entries</p></div><button type="button" onClick={exportData} className="button-secondary min-h-9 px-3 text-xs"><ArrowDownToLine size={14} /> Export all data</button></div>
        {notice && <p role="status" className="mt-3 rounded-lg bg-secondary px-3 py-2 text-xs">{notice}</p>}
        {scans.length > 0 && <div className="mt-4 max-h-[440px] overflow-auto pr-1">{filtered.length ? filtered.map((scan) => <div key={scan.id} className="flex items-center gap-3 border-t border-border py-3 first:border-0"><Image src={scan.imageDataUrl} alt="" width={48} height={48} unoptimized className="size-12 shrink-0 rounded-lg object-cover"/><div className="min-w-0 flex-1"><p className="truncate text-xs font-medium">{new Date(scan.createdAt).toLocaleString()}</p><p className="mt-1 text-[10px] text-muted-foreground">{scan.faceShape} geometry · {Math.round(scan.beardCoverage)}% texture proxy</p></div><button type="button" onClick={() => void removeOne(scan.id)} aria-label={`Delete scan from ${new Date(scan.createdAt).toLocaleDateString()}`} className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"><Trash2 size={15} /></button></div>) : <p role="status" className="border-t border-border py-5 text-xs text-muted-foreground">No scans are saved for this month.</p>}</div>}
        <div className="mt-auto border-t border-border pt-4"><p className="flex items-start gap-2 text-[10px] leading-4 text-muted-foreground"><ShieldAlert size={14} className="mt-0.5 shrink-0"/> Data is stored only in this browser. It is not backed up and may be removed by browser settings.</p><button type="button" onClick={() => void removeAll()} className="mt-3 inline-flex min-h-9 items-center gap-1.5 text-xs text-[#a74b32] hover:underline"><Trash2 size={13} /> Delete all local data</button></div>
      </div>
    </div>
    <div className="mt-5 rounded-2xl border border-border bg-secondary/40 p-4"><div className="flex items-center gap-2 text-xs font-semibold"><ChevronDown size={14} /> How to read these estimates</div><p className="mt-2 max-w-4xl text-xs leading-5 text-muted-foreground">The beard and upper-lip values are experimental dark-pixel and local-texture heuristics inside landmark-defined regions. They are not a beard segmentation model and can be affected by shadows, skin tone, camera quality and facial-hair colour. The separate head-hair mask is a MediaPipe model output, but it only marks visible head hair and is not a scalp-density or validated hairline measurement. Comparisons are visual notes only, not proof of biological growth.</p></div>
  </section>
}
