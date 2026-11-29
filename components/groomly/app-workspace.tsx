'use client'

import { FormEvent, useMemo, useState } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import { ArrowLeft, ArrowRight, BookOpen, Check, Circle, ExternalLink, Plus, Trash2 } from 'lucide-react'
import { AppIcon } from '@/components/groomly/app-icon'
import type { GroomlyApp } from '@/lib/groomly/apps'
import { getTheme } from '@/lib/local/database'
import { getGroomlyProfile } from '@/lib/local/profile'
import { deleteWorkspaceEntry, getWorkspaceEntries, isEntryCurrent, saveWorkspaceEntry, type WorkspaceEntry } from '@/lib/local/workspace'

const education = [
  { title: 'Start with a routine you can repeat', detail: 'A few comfortable, consistent steps are often easier to maintain than a long routine. Add one new product at a time and follow its label.' },
  { title: 'Keep product notes useful', detail: 'Record the product name, when you used it and how it felt. Your notes describe your experience; they do not establish a medical effect.' },
  { title: 'Compare photos thoughtfully', detail: 'Use similar lighting, distance and angles. A photo can support a visual journal, but ordinary face landmarks cannot measure hair or beard growth.' },
  { title: 'Know when to ask a professional', detail: 'Persistent irritation, pain or sudden changes deserve a qualified professional’s advice. Groomly offers general education, not diagnosis.' },
]

export function AppWorkspace({ app }: { app: GroomlyApp }) {
  const { data: entries = [], error, isLoading, mutate } = useSWR<WorkspaceEntry[]>(`groomly-workspace-${app.id}`, () => getWorkspaceEntries(app.id))
  const { data: allEntries = [] } = useSWR<WorkspaceEntry[]>('groomly-workspace', getWorkspaceEntries)
  const { data: theme = 'light' } = useSWR('groomly-theme', getTheme)
  const { data: profile } = useSWR('groomly-profile', getGroomlyProfile)
  const [title, setTitle] = useState('')
  const [detail, setDetail] = useState('')
  const [amount, setAmount] = useState('')
  const [duration, setDuration] = useState('7')
  const [cadence, setCadence] = useState<'daily' | 'weekly' | 'monthly' | 'once'>('daily')
  const [budgetMode, setBudgetMode] = useState<'expense' | 'monthly-target'>('expense')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState(false)

  const visibleEntries = useMemo(() => {
    if (app.kind !== 'assistant' || !search.trim()) return entries
    const query = search.toLowerCase()
    return allEntries.filter((entry) => `${entry.title} ${entry.detail} ${entry.appId}`.toLowerCase().includes(query))
  }, [allEntries, app.kind, entries, search])

  async function refresh() {
    await mutate()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const cleanTitle = title.trim()
    const parsedAmount = app.kind === 'budget' ? Number(amount) : undefined
    if (!cleanTitle) {
      setNotice('Add a short name before saving.')
      return
    }
    if (app.kind === 'budget' && (!Number.isFinite(parsedAmount) || parsedAmount === undefined || parsedAmount <= 0 || Math.round(parsedAmount * 100) !== parsedAmount * 100)) {
      setNotice('Enter an amount greater than zero with no more than two decimal places.')
      return
    }
    setSaving(true)
    setNotice('')
    try {
      const now = new Date().toISOString()
      const normalizedTitle = app.kind === 'challenge' ? `${duration}-day challenge · ${cleanTitle}` : cleanTitle
      const currentPeriod = now.slice(0, 7)
      const existingTarget = app.kind === 'budget' && budgetMode === 'monthly-target' ? entries.find((entry) => entry.entryType === 'monthly-target' && entry.period === currentPeriod) : undefined
      await saveWorkspaceEntry({
        id: existingTarget?.id ?? crypto.randomUUID(), appId: app.id,
        title: app.kind === 'budget' && budgetMode === 'monthly-target' ? 'Monthly budget target' : normalizedTitle,
        detail: detail.trim(), createdAt: existingTarget?.createdAt ?? now, updatedAt: now, completed: false,
        ...(parsedAmount !== undefined ? { amount: parsedAmount, period: currentPeriod } : {}),
        ...(app.kind === 'budget' ? { entryType: budgetMode } : {}),
        ...(app.kind === 'routine' ? { cadence } : {}),
        ...(app.kind === 'challenge' ? { cadence: 'daily' as const, checkIns: 0 } : {}),
      })
      setTitle('')
      setDetail('')
      setAmount('')
      setNotice(app.kind === 'challenge' ? 'Challenge saved on this device. Check in here when you complete a day.' : 'Saved on this device.')
      await refresh()
    } catch {
      setNotice('Could not save this entry in browser storage. Check available device storage and try again.')
    } finally {
      setSaving(false)
    }
  }

  async function toggleEntry(entry: WorkspaceEntry) {
    try {
      const wasCurrent = isEntryCurrent(entry)
      const checkIns = app.kind === 'challenge' ? Math.max(0, (entry.checkIns ?? 0) + (wasCurrent ? -1 : 1)) : entry.checkIns
      await saveWorkspaceEntry({ ...entry, completed: !wasCurrent, updatedAt: new Date().toISOString(), ...(checkIns !== undefined ? { checkIns } : {}) })
      await refresh()
      setNotice(wasCurrent ? 'Marked as not done.' : app.kind === 'challenge' ? 'Today’s self-reported challenge check-in was saved.' : 'Check-in saved on this device.')
    } catch {
      setNotice('Could not update this local entry.')
    }
  }

  async function removeEntry(id: string) {
    try {
      await deleteWorkspaceEntry(id)
      await refresh()
      setNotice('Entry removed from this device.')
    } catch {
      setNotice('Could not remove this local entry.')
    }
  }

  const currentPeriod = new Date().toISOString().slice(0, 7)
  const budgetEntries = entries.filter((entry) => entry.amount !== undefined && entry.entryType !== 'monthly-target' && entry.period === currentPeriod)
  const budgetTotal = budgetEntries.reduce((sum, entry) => sum + (entry.amount ?? 0), 0)
  const monthlyTarget = entries.find((entry) => entry.entryType === 'monthly-target' && entry.period === currentPeriod)?.amount
  const routineEntries = app.kind === 'routine' ? entries : []
  const completedRoutines = routineEntries.filter((entry) => isEntryCurrent(entry)).length
  const activeChallenge = entries.filter((entry) => entry.title.includes('-day challenge'))

  return <section className="mx-auto max-w-5xl pb-8">
    <header className="mb-5 flex items-center gap-3">
      <Link href="/dashboard#apps" aria-label="Back to all Groomly apps" className="focus-ring grid size-10 shrink-0 place-items-center rounded-full border border-border bg-card"><ArrowLeft size={17} /></Link>
      <AppIcon id={app.id} name={app.name} size={52} theme={theme} />
      <div className="min-w-0 flex-1"><p className="eyebrow">{app.group} · Groomly app</p><h1 className="editorial-title mt-0.5 text-2xl leading-tight sm:text-3xl">{app.name}</h1></div>
      <span className="hidden rounded-full bg-secondary px-3 py-1.5 text-[10px] font-semibold sm:inline-flex">{app.status === 'ready' ? 'Ready' : 'Limited availability'}</span>
    </header>

    <div className="surface grid gap-4 p-4 sm:grid-cols-[1fr_auto] sm:items-center sm:p-5">
      <div>{profile?.displayName && <p className="eyebrow">Welcome, {profile.displayName}</p>}<p className="text-sm font-semibold">{app.tagline}</p><p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">{app.description}</p></div>
      {app.id === 'beard' || app.id === 'hair' ? <Link href="/dashboard/growth-guide" className="button-secondary min-h-10 text-xs">Open care guide <ArrowRight size={14} /></Link> : null}
      {app.id === 'groomly-360' ? <Link href="/dashboard/progress" className="button-secondary min-h-10 text-xs">Open progress journal <ArrowRight size={14} /></Link> : null}
    </div>

    {app.status === 'limited' && <div role="status" className="mt-3 rounded-2xl border border-border bg-secondary/50 p-3 text-xs leading-5"><strong>Availability note.</strong> {app.id === 'market' ? 'No live catalog, retailer links or price data is connected.' : app.id === 'connect' ? 'No provider directory or bookings are available.' : app.id === 'ai' ? 'This screen does not call an AI model. The search below only finds text in your own saved Groomly entries.' : app.id === 'academy' ? 'Text-based learning cards are available; illustrated tutorials and learning-path tracking are not implemented yet.' : 'External inspiration sources are not connected; only your own saved notes appear here.'}</div>}

    {app.kind === 'dashboard' && <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Metric label="Workspace notes" value={String(allEntries.length)} />
      <Metric label="Completed check-ins" value={String(allEntries.filter((entry) => isEntryCurrent(entry)).length)} />
      <Metric label="Saved scans" value="Open journal" href="/dashboard/progress" />
      <Metric label="Recorded spend" value={`R ${allEntries.filter((entry) => entry.appId === 'budget' && entry.entryType !== 'monthly-target' && entry.period === currentPeriod).reduce((sum, entry) => sum + (entry.amount ?? 0), 0).toFixed(2)}`} />
    </div>}

    {app.kind === 'learning' && <div className="mt-4 grid gap-3 sm:grid-cols-2">{education.map((lesson) => <article key={lesson.title} className="surface p-4"><span className="grid size-9 place-items-center rounded-xl bg-secondary"><BookOpen size={17} /></span><h2 className="mt-3 text-sm font-semibold">{lesson.title}</h2><p className="mt-2 text-xs leading-5 text-muted-foreground">{lesson.detail}</p></article>)}<p className="sm:col-span-2 text-[10px] leading-4 text-muted-foreground">General information only. Follow product directions and consult a qualified professional for health concerns.</p></div>}

    {app.kind === 'assistant' && <div className="surface mt-4 p-4"><label htmlFor="local-search" className="text-xs font-semibold">Search your saved Groomly notes</label><p className="mt-1 text-[10px] text-muted-foreground">Search runs on this device. It does not generate advice or send your data anywhere.</p><input id="local-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Try: routine, beard, product…" className="mt-3 min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm" /><p role="status" className="mt-2 text-[10px] text-muted-foreground">{visibleEntries.length} matching saved {visibleEntries.length === 1 ? 'entry' : 'entries'}.</p></div>}

    {app.kind === 'challenge' && <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{[7, 30, 60, 90].map((days) => <button key={days} type="button" onClick={() => setDuration(String(days))} aria-pressed={duration === String(days)} className={`focus-ring rounded-2xl border p-3 text-left ${duration === String(days) ? 'border-primary bg-secondary' : 'border-border bg-card'}`}><span className="block text-lg font-semibold">{days}</span><span className="text-[10px] text-muted-foreground">days</span></button>)}</div>}

    {app.kind === 'budget' && <div className="surface mt-4 flex flex-wrap items-end justify-between gap-4 p-4"><div><p className="eyebrow">Spend this month · {currentPeriod}</p><p className="editorial-title mt-1 text-3xl">R {budgetTotal.toFixed(2)}</p>{monthlyTarget !== undefined && <p className="mt-1 text-xs text-muted-foreground">{budgetTotal <= monthlyTarget ? `R ${(monthlyTarget - budgetTotal).toFixed(2)} remaining of R ${monthlyTarget.toFixed(2)}` : `R ${(budgetTotal - monthlyTarget).toFixed(2)} over your R ${monthlyTarget.toFixed(2)} target`}</p>}</div><p className="max-w-sm text-[10px] leading-4 text-muted-foreground">Device-local ZAR entries. Set one monthly target; expenses are summed for this calendar month only.</p></div>}

    {app.kind !== 'learning' && <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,.9fr)]">
      <form onSubmit={handleSubmit} className="surface flex flex-col gap-3 p-4" aria-label={`Add to ${app.name}`}>
        <div><p className="eyebrow">{app.kind === 'budget' ? budgetMode === 'expense' ? 'New expense' : 'Monthly budget target' : app.kind === 'challenge' ? 'Start a challenge' : app.kind === 'routine' ? 'Routine builder' : app.kind === 'catalog' ? 'Personal wish list' : app.kind === 'directory' ? 'Personal search notes' : 'Your private notes'}</p><h2 className="mt-1 text-sm font-semibold">Add something to remember</h2></div>
        {app.kind === 'challenge' && <p className="text-[10px] text-muted-foreground">Selected duration: {duration} days. No streak is assumed; record your own check-ins below.</p>}
        {app.kind === 'budget' && <label className="grid gap-1 text-[11px] font-medium">Entry type<select value={budgetMode} onChange={(event) => setBudgetMode(event.target.value as typeof budgetMode)} className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm font-normal"><option value="expense">Record expense</option><option value="monthly-target">Set monthly target</option></select></label>}
        <label className="grid gap-1 text-[11px] font-medium">{app.kind === 'budget' && budgetMode === 'expense' ? 'Expense description' : 'Name'}<input required maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} placeholder={app.kind === 'budget' && budgetMode === 'monthly-target' ? 'Monthly grooming budget' : app.prompt} className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm font-normal" /></label>
        {app.kind === 'budget' && <label className="grid gap-1 text-[11px] font-medium">{budgetMode === 'expense' ? 'Expense amount (ZAR)' : 'Monthly target (ZAR)'}<input required type="number" min="0.01" step="0.01" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm font-normal" /></label>}
        {app.kind === 'routine' && <label className="grid gap-1 text-[11px] font-medium">Repeat<select value={cadence} onChange={(event) => setCadence(event.target.value as typeof cadence)} className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm font-normal"><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="once">One-time</option></select></label>}
        <label className="grid gap-1 text-[11px] font-medium">{app.kind === 'budget' ? 'Category or note' : 'Optional note'}<textarea maxLength={500} rows={app.kind === 'budget' ? 2 : 3} value={detail} onChange={(event) => setDetail(event.target.value)} placeholder={app.kind === 'budget' ? 'For example: skincare' : 'Add details for your future self'} className="resize-y rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal" /></label>
        <button type="submit" disabled={saving} className="button-primary w-full disabled:opacity-60"><Plus size={15} />{saving ? 'Saving…' : app.kind === 'challenge' ? 'Save challenge' : app.kind === 'budget' ? budgetMode === 'monthly-target' ? 'Save monthly target' : 'Record expense' : 'Save to this device'}</button>
        <p className="text-[10px] leading-4 text-muted-foreground">Private to this browser. Entries are not synced or uploaded.</p>
        {notice && <p role="status" className="rounded-lg bg-secondary px-3 py-2 text-xs">{notice}</p>}
      </form>

      <section className="surface p-4" aria-labelledby="saved-title">
        <div className="flex items-center justify-between gap-2"><div><p className="eyebrow">Local workspace</p><h2 id="saved-title" className="mt-1 text-sm font-semibold">{app.kind === 'assistant' ? 'Matching notes' : app.kind === 'budget' ? 'Expenses and monthly target' : app.kind === 'routine' ? 'Your routine steps' : app.kind === 'challenge' ? 'Your challenges' : app.kind === 'catalog' ? 'Your wish list' : app.kind === 'directory' ? 'Your notes' : 'Saved here'}</h2></div><span className="rounded-full bg-secondary px-2.5 py-1 text-[10px]">{visibleEntries.length}</span></div>
        {isLoading ? <p role="status" className="py-8 text-center text-xs text-muted-foreground">Loading local entries…</p> : error ? <p role="alert" className="py-8 text-center text-xs text-[#a74b32]">Could not read local entries. Refresh and try again.</p> : visibleEntries.length === 0 ? <div className="py-8 text-center"><Circle size={20} className="mx-auto text-muted-foreground" /><p className="mt-2 text-xs font-medium">Nothing saved yet.</p><p className="mt-1 text-[10px] text-muted-foreground">Add an entry here to keep it on this device.</p></div> : <ul className="mt-3 divide-y divide-border">{visibleEntries.map((entry) => <li key={entry.id} className="flex items-start gap-2 py-3 first:pt-1">{app.kind !== 'budget' && <button type="button" onClick={() => void toggleEntry(entry)} aria-label={`${isEntryCurrent(entry) ? 'Mark incomplete' : 'Mark complete'}: ${entry.title}`} className="focus-ring mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border border-border hover:bg-secondary">{isEntryCurrent(entry) ? <Check size={15} /> : <Circle size={14} />}</button>}<div className="min-w-0 flex-1"><p className={`break-words text-xs font-medium ${isEntryCurrent(entry) ? 'text-muted-foreground line-through' : ''}`}>{entry.title}</p>{entry.amount !== undefined && <p className="mt-1 text-xs font-semibold">R {entry.amount.toFixed(2)}</p>}{entry.detail && <p className="mt-1 whitespace-pre-wrap break-words text-[10px] leading-4 text-muted-foreground">{entry.detail}</p>}<p className="mt-1 text-[9px] text-muted-foreground">{new Date(entry.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}</p>{app.kind === 'challenge' && <ChallengeProgress entry={entry} />}</div><button type="button" onClick={() => void removeEntry(entry.id)} aria-label={`Delete ${entry.title}`} className="focus-ring grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"><Trash2 size={14} /></button></li>)}</ul>}
      </section>
    </div>}

    {app.kind === 'catalog' && <p className="mt-3 text-[10px] leading-4 text-muted-foreground">Your notes can hold your own product names and thoughts; Groomly does not verify availability, prices, ingredients or retailer claims.</p>}
    {app.kind === 'directory' && <p className="mt-3 text-[10px] leading-4 text-muted-foreground">Use this private space to remember what you want from a future appointment. No contact details or booking actions are provided.</p>}
    {app.id === 'style-finder' && <p className="mt-3 flex items-center gap-1 text-[10px] text-muted-foreground"><ExternalLink size={12} /> Images and external inspiration feeds are not connected.</p>}
    {(app.id === 'hair' || app.id === 'beard') && <Link href="/dashboard/scan" className="mt-4 inline-flex min-h-10 items-center gap-2 text-xs font-medium text-muted-foreground underline underline-offset-4">Open optional visual journal scan <ArrowRight size={13} /></Link>}
    {app.kind === 'routine' && <p className="mt-3 text-[10px] text-muted-foreground">{completedRoutines} of {routineEntries.length} listed routine steps marked complete. This is a simple check-in, not a medical or habit assessment.</p>}
    {app.kind === 'challenge' && activeChallenge.length > 0 && <p className="mt-3 text-[10px] text-muted-foreground">Challenge progress is self-reported with the check button. Groomly does not infer streaks or completion from device activity.</p>}
  </section>
}

function ChallengeProgress({ entry }: { entry: WorkspaceEntry }) {
  const target = Number(entry.title.match(/^(7|30|60|90)-day/)?.[1] ?? 0)
  const completed = Math.min(entry.checkIns ?? 0, target)
  if (!target) return null
  return <div className="mt-2"><div className="flex justify-between text-[9px] text-muted-foreground"><span>Self-reported check-ins</span><span>{completed} / {target} days</span></div><div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-label={`${entry.title} progress`} aria-valuemin={0} aria-valuemax={target} aria-valuenow={completed}><div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${(completed / target) * 100}%` }} /></div></div>
}

function Metric({ label, value, href }: { label: string; value: string; href?: string }) {
  const content = <><p className="eyebrow">{label}</p><p className="mt-2 truncate text-lg font-semibold">{value}</p>{href && <p className="mt-1 flex items-center gap-1 text-[10px] text-muted-foreground">View <ArrowRight size={12} /></p>}</>
  return href ? <Link href={href} className="surface p-3 transition-colors hover:bg-secondary">{content}</Link> : <div className="surface p-3">{content}</div>
}
