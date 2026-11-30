'use client'

import { useMemo, useState, type FormEvent } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import { ArrowRight, BookOpenText, Check, Circle, ExternalLink, Plus, ScanFace, Trash2 } from 'lucide-react'
import { AppIcon } from '@/components/groomly/app-icon'
import type { GroomlyApp } from '@/lib/groomly/apps'
import { buildContextualRecommendations, compareGroomlyProgress, getGroomlyAIContext, groomlyAICapabilities, searchGroomlyKnowledge } from '@/lib/groomly/ai-engine'
import { deleteScan, getScans } from '@/lib/local/database'
import { fetchYouTubeMetadata, getYouTubeVideoId, type YouTubeMetadata } from '@/lib/groomly/youtube'
import { deleteWorkspaceEntry, getWorkspaceEntries, isEntryCurrent, saveWorkspaceEntry, type WorkspaceEntry } from '@/lib/local/workspace'

export function AppWorkspace({ app }: { app: GroomlyApp }) {
  const { data: entries = [], error, isLoading, mutate } = useSWR<WorkspaceEntry[]>(`groomly-workspace-${app.id}`, () => getWorkspaceEntries(app.id))
  const { data: context } = useSWR('groomly-ai-context', getGroomlyAIContext)
  const recommendation = context ? buildContextualRecommendations(app.id, context)[0] : ''

  async function refresh() {
    await mutate()
  }

  return <section className="mx-auto max-w-5xl pb-8">
    <header className="mb-5 flex items-center gap-3">
      <AppIcon id={app.id} size={52} />
      <div className="min-w-0 flex-1"><p className="eyebrow">One Groomly platform · shared on-device engine</p><h1 className="editorial-title mt-0.5 text-2xl leading-tight sm:text-3xl">{app.name}</h1></div>
      <span className="hidden rounded-full bg-secondary px-3 py-1.5 text-[10px] font-semibold sm:inline-flex">Local workspace</span>
    </header>

    <div className="surface grid gap-4 p-4 sm:grid-cols-[1fr_auto] sm:items-center sm:p-5">
      <div><p className="text-sm font-semibold">{app.tagline}</p><p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">{app.description}</p></div>
      <ul className="flex flex-wrap gap-2 sm:max-w-xs sm:justify-end">{app.features.map((feature) => <li key={feature} className="rounded-full bg-secondary px-2.5 py-1 text-[10px]">{feature}</li>)}</ul>
    </div>

    {recommendation && <aside className="mt-3 rounded-2xl border border-border bg-secondary/55 p-3" aria-label="Groomly AI local recommendation"><p className="text-[10px] font-semibold">Groomly AI · on-device guidance</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{recommendation}</p></aside>}

    {app.id === 'intelligence' && <IntelligenceWorkspace entries={entries} isLoading={isLoading} error={error} onRefresh={refresh} />}
    {app.id === 'studio' && <StudioWorkspace entries={entries} isLoading={isLoading} error={error} onRefresh={refresh} />}
    {app.id === 'care' && <CareWorkspace entries={entries} isLoading={isLoading} error={error} onRefresh={refresh} />}
    {app.id === 'market' && <MarketWorkspace entries={entries} isLoading={isLoading} error={error} onRefresh={refresh} />}
    {app.id === 'connect' && <ConnectWorkspace entries={entries} isLoading={isLoading} error={error} onRefresh={refresh} />}
  </section>
}

function IntelligenceWorkspace({ entries, isLoading: entriesLoading, error: entriesError, onRefresh }: EntryWorkspaceProps) {
  const { data: scans = [], isLoading, error, mutate } = useSWR('groomly-scans', getScans)
  const latestScan = scans[0]
  const comparison = compareGroomlyProgress(scans)

  async function removeLatest() {
    if (!latestScan || !window.confirm('Delete the latest saved scan from this browser?')) return
    await deleteScan(latestScan.id)
    await mutate()
  }

  return <div className="mt-4 grid gap-4 lg:grid-cols-[1.1fr_.9fr]">
    <section className="surface p-4 sm:p-5" aria-labelledby="intelligence-tools-title">
      <p className="eyebrow">Visual intelligence</p><h2 id="intelligence-tools-title" className="editorial-title mt-1 text-2xl">Observe, don&apos;t diagnose.</h2>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">The current on-device scan uses face landmarks and visible head-hair segmentation. Lower-face hair values are texture proxies. It does not measure scalp density, skin health or biological growth.</p>
      <div className="mt-4 flex flex-wrap gap-2"><Link href="/dashboard/scan" className="button-primary min-h-10 text-xs"><ScanFace size={15} /> Start a scan</Link><Link href="/dashboard/progress" className="button-secondary min-h-10 text-xs">Open progress journal <ArrowRight size={14} /></Link></div>
      {isLoading ? <p role="status" className="mt-5 text-xs text-muted-foreground">Reading this device&apos;s scan history…</p> : error ? <p role="alert" className="mt-5 text-xs text-destructive">Could not read saved scans from this browser.</p> : latestScan ? <div className="mt-5 rounded-xl border border-border p-3"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold">Latest visual record</p><p className="mt-1 text-[10px] text-muted-foreground">{new Date(latestScan.createdAt).toLocaleString()}</p></div><button type="button" onClick={() => void removeLatest()} className="focus-ring grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted" aria-label="Delete latest scan"><Trash2 size={14} /></button></div><dl className="mt-3 grid grid-cols-2 gap-2 text-xs"><div className="rounded-lg bg-muted/60 p-2"><dt className="text-[10px] text-muted-foreground">Landmark points</dt><dd className="mt-1 font-semibold">{latestScan.landmarkCount}</dd></div><div className="rounded-lg bg-muted/60 p-2"><dt className="text-[10px] text-muted-foreground">Face-shape estimate</dt><dd className="mt-1 font-semibold">{latestScan.faceShape}</dd></div></dl><p className="mt-2 text-[10px] leading-4 text-muted-foreground">These are outputs from the saved local analysis. They are not clinical measurements.</p></div> : <p className="mt-5 rounded-xl border border-dashed border-border p-4 text-xs text-muted-foreground">No scans saved yet. Groomly will not add sample results.</p>}
      {comparison && <aside className="mt-3 rounded-xl bg-muted/60 p-3"><p className="text-xs font-semibold">Comparison of your two latest records</p><p className="mt-1 text-[10px] leading-4 text-muted-foreground">Lower-face texture proxy changed by {Math.round(comparison.textureProxyDifference)} points. {comparison.qualityComparable ? 'Both front-view quality checks were accepted.' : 'Accepted front-view quality reports are not available for both records.'}</p>{comparison.headHairMaskAreaDifference !== null && <p className="mt-1 text-[10px] text-muted-foreground">Visible head-hair mask area difference: {Math.round(comparison.headHairMaskAreaDifference)} image points.</p>}<p className="mt-1 text-[10px] leading-4 text-muted-foreground">{comparison.warnings.join(' ')}</p></aside>}
      <div className="mt-4 grid gap-2 sm:grid-cols-3">{['Skin', 'Hair and scalp', 'Beard'].map((area) => <div key={area} className="rounded-xl bg-muted/60 p-3"><p className="text-xs font-semibold">{area}</p><p className="mt-1 text-[10px] leading-4 text-muted-foreground">Use your own notes; no diagnosis or validated measurement is available.</p></div>)}</div>
    </section>
    <section className="surface p-4 sm:p-5" aria-labelledby="ai-capabilities-title"><p className="eyebrow">Shared engine · not another app</p><h2 id="ai-capabilities-title" className="editorial-title mt-1 text-2xl">Groomly AI</h2><p className="mt-2 text-xs leading-5 text-muted-foreground">A local analysis and retrieval layer shared across Intelligence, Studio, Care, Market and Connect. This build does not call a generative AI service.</p><ul className="mt-4 flex flex-col gap-3">{groomlyAICapabilities.map((capability) => <li key={capability} className="flex gap-2 text-xs leading-5 text-muted-foreground"><span className="mt-1 size-1.5 shrink-0 rounded-full bg-primary" />{capability}</li>)}</ul><p className="mt-4 border-t border-border pt-3 text-[10px] leading-4 text-muted-foreground">Models run in this browser. Camera access requires permission. The first model load requires a connection; afterward the PWA may use cached model files when available.</p></section>
    <section className="surface p-4 lg:col-span-2" aria-labelledby="appearance-notes-title"><p className="eyebrow">Legacy notes preserved</p><h2 id="appearance-notes-title" className="mt-1 text-sm font-semibold">Appearance and profile notes</h2><p className="mt-1 text-[10px] leading-4 text-muted-foreground">Notes migrated from the previous hair, beard, skin, overview and Groomly AI areas remain available here.</p><SavedEntries entries={entries} isLoading={entriesLoading} error={entriesError} emptyTitle="No appearance notes saved" emptyDetail="Your old notes will appear here after the local data migration." onRefresh={onRefresh} compact /></section>
  </div>
}

function StudioWorkspace({ entries, isLoading, error, onRefresh }: EntryWorkspaceProps) {
  const [category, setCategory] = useState('Hairstyle')
  const [title, setTitle] = useState('')
  const [detail, setDetail] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!title.trim()) return setNotice('Add a short name for this style idea.')
    setSaving(true)
    try {
      const now = new Date().toISOString()
      await saveWorkspaceEntry({ id: crypto.randomUUID(), appId: 'studio', title: title.trim(), detail: detail.trim(), resourceCategory: category, createdAt: now, updatedAt: now, completed: false })
      setTitle('')
      setDetail('')
      setNotice('Style note saved on this device.')
      await onRefresh()
    } catch {
      setNotice('Could not save the style note. Check available browser storage.')
    } finally {
      setSaving(false)
    }
  }

  return <div className="mt-4 grid gap-4 lg:grid-cols-[.85fr_1.15fr]">
    <form onSubmit={submit} className="surface flex flex-col gap-3 p-4" aria-label="Save a style reference">
      <div><p className="eyebrow">Inspiration board</p><h2 className="mt-1 text-sm font-semibold">Save a look to explore</h2></div>
      <label className="grid gap-1 text-[11px] font-medium">Style area<select value={category} onChange={(event) => setCategory(event.target.value)} className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm font-normal"><option>Hairstyle</option><option>Beard</option><option>Skin care</option><option>Personal style</option></select></label>
      <label className="grid gap-1 text-[11px] font-medium">Name<input required maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="For example: textured crop" className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm font-normal" /></label>
      <label className="grid gap-1 text-[11px] font-medium">Notes<textarea maxLength={500} rows={4} value={detail} onChange={(event) => setDetail(event.target.value)} placeholder="What would you like to ask your stylist?" className="resize-y rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal" /></label>
      <button type="submit" disabled={saving} className="button-primary min-h-10 w-full disabled:opacity-60"><Plus size={15} />{saving ? 'Saving…' : 'Save style note'}</button>
      {notice && <p role="status" className="rounded-lg bg-secondary px-3 py-2 text-xs">{notice}</p>}
      <p className="text-[10px] leading-4 text-muted-foreground">No image search or virtual try-on is connected; nothing is generated or altered.</p>
    </form>
    <SavedEntries entries={entries} isLoading={isLoading} error={error} emptyTitle="Your inspiration board is ready" emptyDetail="Add a style idea or reference note to keep it on this device." onRefresh={onRefresh} />
  </div>
}

function CareWorkspace({ entries, isLoading, error, onRefresh }: EntryWorkspaceProps) {
  const [mode, setMode] = useState<'routine' | 'challenge'>('routine')
  const [title, setTitle] = useState('')
  const [detail, setDetail] = useState('')
  const [duration, setDuration] = useState('30')
  const [cadence, setCadence] = useState<'daily' | 'weekly' | 'monthly' | 'once'>('daily')
  const [knowledgeQuery, setKnowledgeQuery] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const guides = useMemo(() => searchGroomlyKnowledge(knowledgeQuery), [knowledgeQuery])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!title.trim()) return setNotice('Add a name before saving.')
    setSaving(true)
    try {
      const now = new Date().toISOString()
      await saveWorkspaceEntry({
        id: crypto.randomUUID(), appId: 'care',
        title: mode === 'challenge' ? `${duration}-day challenge · ${title.trim()}` : title.trim(),
        detail: detail.trim(), createdAt: now, updatedAt: now, completed: false,
        ...(mode === 'routine' ? { cadence } : { cadence: 'daily' as const, checkIns: 0 }),
      })
      setTitle('')
      setDetail('')
      setNotice(mode === 'challenge' ? 'Personal programme saved. Record check-ins yourself.' : 'Routine step saved on this device.')
      await onRefresh()
    } catch {
      setNotice('Could not save this care item. Check available browser storage.')
    } finally {
      setSaving(false)
    }
  }

  const routineEntries = entries.filter((entry) => entry.entryType !== 'learning-video' && !entry.title.match(/^(7|30|60|90)-day challenge/))
  const challengeEntries = entries.filter((entry) => entry.title.match(/^(7|30|60|90)-day challenge/))
  const videoEntries = entries.filter((entry) => entry.entryType === 'learning-video')

  return <div className="mt-4 flex flex-col gap-4">
    <div className="grid gap-4 lg:grid-cols-[.85fr_1.15fr]">
      <form onSubmit={submit} className="surface flex flex-col gap-3 p-4" aria-label="Add a care routine or programme">
        <div><p className="eyebrow">Your care plan</p><h2 className="mt-1 text-sm font-semibold">Add a routine or programme</h2></div>
        <label className="grid gap-1 text-[11px] font-medium">Plan type<select value={mode} onChange={(event) => setMode(event.target.value as typeof mode)} className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm font-normal"><option value="routine">Routine step</option><option value="challenge">Personal growth programme</option></select></label>
        {mode === 'challenge' && <label className="grid gap-1 text-[11px] font-medium">Programme length<select value={duration} onChange={(event) => setDuration(event.target.value)} className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm font-normal"><option value="30">30 days</option><option value="60">60 days</option><option value="90">90 days</option><option value="7">7 days</option></select></label>}
        {mode === 'routine' && <label className="grid gap-1 text-[11px] font-medium">Repeat<select value={cadence} onChange={(event) => setCadence(event.target.value as typeof cadence)} className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm font-normal"><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="once">One-time</option></select></label>}
        <label className="grid gap-1 text-[11px] font-medium">Name<input required maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} placeholder={mode === 'challenge' ? 'A grooming goal you choose' : 'Add a routine step'} className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm font-normal" /></label>
        <label className="grid gap-1 text-[11px] font-medium">Notes<textarea maxLength={500} rows={3} value={detail} onChange={(event) => setDetail(event.target.value)} placeholder="Optional notes" className="resize-y rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal" /></label>
        <button type="submit" disabled={saving} className="button-primary min-h-10 w-full disabled:opacity-60"><Plus size={15} />{saving ? 'Saving…' : mode === 'challenge' ? 'Start programme' : 'Save routine step'}</button>
        {notice && <p role="status" className="rounded-lg bg-secondary px-3 py-2 text-xs">{notice}</p>}
      </form>
      <div className="surface p-4">
        <div className="flex flex-wrap items-end justify-between gap-2"><div><p className="eyebrow">Growth Academy</p><h2 className="mt-1 text-sm font-semibold">Practical learning guides</h2></div><label className="sr-only" htmlFor="guide-search">Search learning guides</label><input id="guide-search" value={knowledgeQuery} onChange={(event) => setKnowledgeQuery(event.target.value)} placeholder="Search guides" className="min-h-10 w-full rounded-xl border border-border bg-background px-3 text-xs sm:w-44" /></div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">{guides.map((guide) => <article key={guide.id} className="rounded-xl border border-border p-3"><div className="flex items-center gap-2"><BookOpenText size={15} className="text-muted-foreground" /><p className="text-xs font-semibold">{guide.title}</p></div><p className="mt-2 text-[10px] leading-4 text-muted-foreground">{guide.detail}</p><p className="mt-2 text-[9px] text-muted-foreground">{guide.sourceLabel}</p></article>)}</div>
        {!guides.length && <p role="status" className="mt-4 text-xs text-muted-foreground">No guide matched that search.</p>}
        <p className="mt-3 text-[10px] leading-4 text-muted-foreground">General education only. These notes are not medical advice or a substitute for a qualified professional.</p>
      </div>
    </div>
    <section className="surface p-4" aria-label="Saved routines and programmes"><div className="grid gap-4 md:grid-cols-2"><div><p className="eyebrow">Routine</p><SavedEntries entries={routineEntries} isLoading={isLoading} error={error} emptyTitle="No routine steps yet" emptyDetail="Add a simple routine above and check in when you complete it." onRefresh={onRefresh} compact /></div><div><p className="eyebrow">Personal programmes</p><SavedEntries entries={challengeEntries} isLoading={isLoading} error={error} emptyTitle="No programmes yet" emptyDetail="Choose a duration and record your own progress." onRefresh={onRefresh} compact /></div></div></section>
    <LearningVideoLibrary entries={videoEntries} onRefresh={onRefresh} />
  </div>
}

const FEATURED_VIDEO_ID = 'q0ztRzAfpgg'

function LearningVideoLibrary({ entries, onRefresh }: { entries: WorkspaceEntry[]; onRefresh: () => Promise<void> }) {
  const [url, setUrl] = useState('')
  const [topic, setTopic] = useState('Hair and scalp')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [playingId, setPlayingId] = useState<string | null>(null)
  const { data: featuredVideo, error: featuredVideoError, isLoading: featuredVideoLoading } = useSWR<YouTubeMetadata>(`groomly-featured-video-${FEATURED_VIDEO_ID}`, () => fetchYouTubeMetadata(FEATURED_VIDEO_ID))

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const videoId = getYouTubeVideoId(url)
    if (!videoId) return setNotice('Paste a valid YouTube video or Shorts URL.')
    setSaving(true)
    setNotice('Verifying video details with YouTube…')
    try {
      const payload = await fetchYouTubeMetadata(videoId)
      if (entries.some((entry) => entry.resourceUrl === payload.videoUrl)) return setNotice('This video is already in your local library.')
      const now = new Date().toISOString()
      await saveWorkspaceEntry({
        id: crypto.randomUUID(), appId: 'care', title: payload.title, detail: `Channel: ${payload.channel}`, resourceUrl: payload.videoUrl, resourceCategory: topic, entryType: 'learning-video', createdAt: now, updatedAt: now, completed: false,
      })
      setUrl('')
      setNotice('Verified video saved in your local learning library.')
      await onRefresh()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not verify this video. Try again when online.')
    } finally {
      setSaving(false)
    }
  }

  async function saveFeaturedVideo() {
    if (!featuredVideo) return
    if (entries.some((entry) => entry.resourceUrl === featuredVideo.videoUrl)) return setNotice('This video is already in your local library.')
    setSaving(true)
    try {
      const now = new Date().toISOString()
      await saveWorkspaceEntry({ id: crypto.randomUUID(), appId: 'care', title: featuredVideo.title, detail: `Channel: ${featuredVideo.channel}`, resourceUrl: featuredVideo.videoUrl, resourceCategory: 'General grooming', entryType: 'learning-video', createdAt: now, updatedAt: now, completed: false })
      setNotice('Verified Cleveland Clinic video saved to your local library.')
      await onRefresh()
    } catch {
      setNotice('Could not save the featured video on this device.')
    } finally {
      setSaving(false)
    }
  }

  const videos = entries.filter((entry) => entry.resourceUrl && getYouTubeVideoId(entry.resourceUrl))

  return <section className="surface p-4" aria-labelledby="learning-videos-title">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="eyebrow">YouTube · free oEmbed API</p><h2 id="learning-videos-title" className="mt-1 text-sm font-semibold">Your learning videos</h2><p className="mt-1 max-w-xl text-[10px] leading-4 text-muted-foreground">Add a video you trust. Groomly verifies its title and channel with YouTube before saving it; metadata stays local after that. Playback needs an internet connection.</p></div><span className="rounded-full bg-secondary px-2.5 py-1 text-[10px]">{videos.length} saved</span></div>
    <form onSubmit={submit} className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_180px_auto]" aria-label="Save a YouTube learning video">
      <label className="sr-only" htmlFor="youtube-url">YouTube video URL</label><input id="youtube-url" type="url" inputMode="url" required maxLength={300} value={url} onChange={(event) => setUrl(event.target.value)} placeholder="Paste a YouTube video link" className="min-h-11 rounded-xl border border-border bg-background px-3 text-xs" />
      <label className="sr-only" htmlFor="youtube-topic">Learning topic</label><select id="youtube-topic" value={topic} onChange={(event) => setTopic(event.target.value)} className="min-h-11 rounded-xl border border-border bg-background px-3 text-xs"><option>Hair and scalp</option><option>Skin care</option><option>Beard care</option><option>Styling</option><option>General grooming</option></select>
      <button type="submit" disabled={saving} className="button-primary min-h-11 disabled:opacity-60"><Plus size={15} />{saving ? 'Checking…' : 'Add video'}</button>
    </form>
    {featuredVideo ? <article className="mt-3 rounded-xl border border-border p-3"><p className="eyebrow">Featured · general care</p><h3 className="mt-1 text-xs font-semibold">{featuredVideo.title}</h3><p className="mt-1 text-[10px] text-muted-foreground">Verified YouTube channel: {featuredVideo.channel}</p><div className="mt-3 flex flex-wrap items-center gap-2"><button type="button" onClick={() => setPlayingId(playingId === 'featured' ? null : 'featured')} className="button-secondary min-h-9 px-3 text-[10px]">{playingId === 'featured' ? 'Close player' : 'Play video'}</button><button type="button" onClick={() => void saveFeaturedVideo()} disabled={saving} className="button-primary min-h-9 px-3 text-[10px] disabled:opacity-60">Save to library</button><a href={featuredVideo.videoUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-1 text-[10px] underline underline-offset-4">Open on YouTube <ExternalLink size={11} /></a></div>{playingId === 'featured' && <iframe className="mt-3 aspect-video w-full rounded-lg" title={`YouTube video: ${featuredVideo.title}`} src={`https://www.youtube-nocookie.com/embed/${FEATURED_VIDEO_ID}`} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture; web-share" allowFullScreen />}</article> : <p role="status" className="mt-3 text-[10px] text-muted-foreground">{featuredVideoLoading ? 'Checking a featured care video with YouTube…' : featuredVideoError ? 'The featured video is unavailable right now. Add a video URL when online to verify it.' : ''}</p>}
    {notice && <p role="status" className="mt-2 text-[10px] text-muted-foreground">{notice}</p>}
    {videos.length > 0 ? <ul className="mt-3 grid gap-2 sm:grid-cols-2">{videos.map((video) => {
      const videoId = getYouTubeVideoId(video.resourceUrl ?? '')
      if (!videoId) return null
      return <li key={video.id} className="rounded-xl border border-border p-3"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-semibold">{video.title}</p><p className="mt-1 text-[10px] text-muted-foreground">{video.resourceCategory} · {video.detail}</p></div><button type="button" onClick={() => void removeEntry(video, onRefresh, setNotice)} className="focus-ring grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted" aria-label={`Remove ${video.title}`}><Trash2 size={13} /></button></div><div className="mt-3 flex items-center gap-3"><button type="button" onClick={() => setPlayingId(playingId === video.id ? null : video.id)} className="button-secondary min-h-9 px-3 text-[10px]">{playingId === video.id ? 'Close player' : 'Play video'}</button><a href={video.resourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[10px] underline underline-offset-4">Open on YouTube <ExternalLink size={11} /></a></div>{playingId === video.id && <iframe className="mt-3 aspect-video w-full rounded-lg" title={`YouTube video: ${video.title}`} src={`https://www.youtube-nocookie.com/embed/${videoId}`} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture; web-share" allowFullScreen />}</li>
    })}</ul> : <p className="mt-4 rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">No videos saved. Add a YouTube link from a source you trust.</p>}
  </section>
}

function MarketWorkspace({ entries, isLoading, error, onRefresh }: EntryWorkspaceProps) {
  const [mode, setMode] = useState<'product' | 'expense' | 'monthly-target'>('product')
  const [title, setTitle] = useState('')
  const [detail, setDetail] = useState('')
  const [amount, setAmount] = useState('')
  const [rating, setRating] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const currentPeriod = new Date().toISOString().slice(0, 7)
  const productEntries = entries.filter((entry) => entry.entryType === 'product' || !entry.entryType)
  const expenseEntries = entries.filter((entry) => entry.entryType === 'expense' && entry.period === currentPeriod)
  const monthlyTarget = entries.find((entry) => entry.entryType === 'monthly-target' && entry.period === currentPeriod)?.amount
  const spend = expenseEntries.reduce((sum, entry) => sum + (entry.amount ?? 0), 0)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!title.trim()) return setNotice('Add a name before saving.')
    const value = amount.trim() === '' ? undefined : Number(amount)
    const needsAmount = mode !== 'product'
    if (needsAmount && (!Number.isFinite(value) || value === undefined || value <= 0 || Math.round(value * 100) !== value * 100)) return setNotice('Enter an amount greater than zero with no more than two decimal places.')
    if (value !== undefined && (!Number.isFinite(value) || value < 0 || Math.round(value * 100) !== value * 100)) return setNotice('Enter a valid price with no more than two decimal places.')
    setSaving(true)
    try {
      const now = new Date().toISOString()
      const period = mode === 'product' ? undefined : currentPeriod
      const existingTarget = mode === 'monthly-target' ? entries.find((entry) => entry.entryType === 'monthly-target' && entry.period === currentPeriod) : undefined
      await saveWorkspaceEntry({
        id: existingTarget?.id ?? crypto.randomUUID(), appId: 'market',
        title: title.trim(), detail: detail.trim(), amount: value,
        ...(period ? { period } : {}), ...(mode === 'product' ? { entryType: 'product' as const, ...(rating ? { selfRating: Number(rating) } : {}) } : { entryType: mode }),
        createdAt: existingTarget?.createdAt ?? now, updatedAt: now, completed: false,
      })
      setTitle('')
      setDetail('')
      setAmount('')
      setRating('')
      setNotice(mode === 'product' ? 'Product note saved. Price and rating are your own entries.' : 'Budget entry saved on this device.')
      await onRefresh()
    } catch {
      setNotice('Could not save this Market entry. Check available browser storage.')
    } finally {
      setSaving(false)
    }
  }

  return <div className="mt-4 grid gap-4 lg:grid-cols-[.85fr_1.15fr]">
    <form onSubmit={submit} className="surface flex flex-col gap-3 p-4" aria-label="Add a product or budget entry">
      <div><p className="eyebrow">Your own product data</p><h2 className="mt-1 text-sm font-semibold">Compare and budget</h2></div>
      <label className="grid gap-1 text-[11px] font-medium">Entry type<select value={mode} onChange={(event) => setMode(event.target.value as typeof mode)} className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm font-normal"><option value="product">Product note</option><option value="expense">Record expense</option><option value="monthly-target">Set monthly budget</option></select></label>
      <label className="grid gap-1 text-[11px] font-medium">{mode === 'expense' ? 'Expense name' : mode === 'monthly-target' ? 'Budget name' : 'Product name'}<input required maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} placeholder={mode === 'product' ? 'Enter a product you are considering' : 'Personal-care spend'} className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm font-normal" /></label>
      <label className="grid gap-1 text-[11px] font-medium">{mode === 'product' ? 'Price you found (optional)' : 'Amount in ZAR'}<input required={mode !== 'product'} type="number" min="0" step="0.01" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm font-normal" /></label>
      {mode === 'product' && <label className="grid gap-1 text-[11px] font-medium">Your rating (optional)<select value={rating} onChange={(event) => setRating(event.target.value)} className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm font-normal"><option value="">Not rated</option><option value="1">1 out of 5</option><option value="2">2 out of 5</option><option value="3">3 out of 5</option><option value="4">4 out of 5</option><option value="5">5 out of 5</option></select></label>}
      <label className="grid gap-1 text-[11px] font-medium">{mode === 'product' ? 'Comparison notes' : 'Category or note'}<textarea maxLength={500} rows={3} value={detail} onChange={(event) => setDetail(event.target.value)} placeholder="Your own observations" className="resize-y rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal" /></label>
      <button type="submit" disabled={saving} className="button-primary min-h-10 w-full disabled:opacity-60"><Plus size={15} />{saving ? 'Saving…' : mode === 'product' ? 'Save product note' : mode === 'expense' ? 'Record expense' : 'Save budget'}</button>
      {notice && <p role="status" className="rounded-lg bg-secondary px-3 py-2 text-xs">{notice}</p>}
    </form>
    <div className="flex flex-col gap-4">
      <section className="surface p-4"><p className="eyebrow">Budget · {currentPeriod}</p><div className="mt-1 flex flex-wrap items-end justify-between gap-2"><p className="editorial-title text-3xl">R {spend.toFixed(2)}</p><p className="text-[10px] text-muted-foreground">{monthlyTarget === undefined ? 'No monthly target saved' : `of R ${monthlyTarget.toFixed(2)} target`}</p></div>{monthlyTarget !== undefined && <p className="mt-1 text-xs text-muted-foreground">{spend <= monthlyTarget ? `R ${(monthlyTarget - spend).toFixed(2)} remaining` : `R ${(spend - monthlyTarget).toFixed(2)} over your target`}</p>}</section>
      <section className="surface p-4"><div className="flex items-center justify-between gap-2"><div><p className="eyebrow">Personal comparison</p><h2 className="mt-1 text-sm font-semibold">Products you entered</h2></div><span className="rounded-full bg-secondary px-2.5 py-1 text-[10px]">{productEntries.length}</span></div><p className="mt-1 text-[10px] leading-4 text-muted-foreground">Prices and ratings are self-entered, not checked against a retailer or product database.</p><SavedEntries entries={productEntries} isLoading={isLoading} error={error} emptyTitle="No products saved" emptyDetail="Enter products and prices from sources you trust to compare your own notes." onRefresh={onRefresh} compact /></section>
      <section className="surface p-4"><div className="flex items-center justify-between"><div><p className="eyebrow">Recent spending</p><h2 className="mt-1 text-sm font-semibold">This month&apos;s expenses</h2></div><span className="text-[10px] text-muted-foreground">{expenseEntries.length} entries</span></div><SavedEntries entries={expenseEntries} isLoading={isLoading} error={error} emptyTitle="No expenses this month" emptyDetail="Add an expense to keep your budget current." onRefresh={onRefresh} compact /></section>
    </div>
  </div>
}

function ConnectWorkspace({ entries, isLoading, error, onRefresh }: EntryWorkspaceProps) {
  const [title, setTitle] = useState('')
  const [detail, setDetail] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!title.trim()) return setNotice('Add a provider or contact name.')
    setSaving(true)
    try {
      const now = new Date().toISOString()
      await saveWorkspaceEntry({ id: crypto.randomUUID(), appId: 'connect', title: title.trim(), detail: detail.trim(), entryType: 'provider', createdAt: now, updatedAt: now, completed: false })
      setTitle('')
      setDetail('')
      setNotice('Private provider note saved on this device.')
      await onRefresh()
    } catch {
      setNotice('Could not save this note. Check available browser storage.')
    } finally {
      setSaving(false)
    }
  }

  return <div className="mt-4 grid gap-4 lg:grid-cols-[.85fr_1.15fr]">
    <form onSubmit={submit} className="surface flex flex-col gap-3 p-4" aria-label="Add a local provider note">
      <div><p className="eyebrow">Private directory</p><h2 className="mt-1 text-sm font-semibold">Keep a contact note</h2><p className="mt-1 text-[10px] leading-4 text-muted-foreground">You provide the details; Groomly does not verify this contact.</p></div>
      <label className="grid gap-1 text-[11px] font-medium">Provider or contact name<input required maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Name or business" className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm font-normal" /></label>
      <label className="grid gap-1 text-[11px] font-medium">Location and notes<textarea maxLength={1_000} rows={5} value={detail} onChange={(event) => setDetail(event.target.value)} placeholder="Area, contact details, appointment notes" className="resize-y rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal" /></label>
      <button type="submit" disabled={saving} className="button-primary min-h-10 w-full disabled:opacity-60"><Plus size={15} />{saving ? 'Saving…' : 'Save contact note'}</button>
      {notice && <p role="status" className="rounded-lg bg-secondary px-3 py-2 text-xs">{notice}</p>}
    </form>
    <div className="flex flex-col gap-4"><aside className="rounded-2xl border border-border bg-secondary/55 p-4"><p className="text-xs font-semibold">Local-only boundary</p><p className="mt-1 text-[10px] leading-4 text-muted-foreground">Public community profiles, discussions, progress sharing, verified professionals and multi-person challenges require shared online accounts. They are unavailable in this local-only build and are not simulated.</p></aside><SavedEntries entries={entries} isLoading={isLoading} error={error} emptyTitle="Your private directory is empty" emptyDetail="Add contacts you already know; entries are not verified or shared." onRefresh={onRefresh} /></div>
  </div>
}

type EntryWorkspaceProps = { entries: WorkspaceEntry[]; isLoading: boolean; error: unknown; onRefresh: () => Promise<void> }

function SavedEntries({ entries, isLoading, error, emptyTitle, emptyDetail, onRefresh, compact = false }: EntryWorkspaceProps & { emptyTitle: string; emptyDetail: string; compact?: boolean }) {
  async function toggleEntry(entry: WorkspaceEntry) {
    const completed = isEntryCurrent(entry)
    const checkIns = entry.title.match(/^(7|30|60|90)-day challenge/) ? Math.max(0, (entry.checkIns ?? 0) + (completed ? -1 : 1)) : entry.checkIns
    await saveWorkspaceEntry({ ...entry, completed: !completed, updatedAt: new Date().toISOString(), ...(checkIns !== undefined ? { checkIns } : {}) })
    await onRefresh()
  }

  async function removeEntry(entry: WorkspaceEntry) {
    if (!window.confirm(`Remove “${entry.title}” from this device?`)) return
    await deleteWorkspaceEntry(entry.id)
    await onRefresh()
  }

  return <section className={compact ? 'mt-3' : 'surface p-4'} aria-label="Saved local entries">
    {isLoading ? <p role="status" className="py-6 text-center text-xs text-muted-foreground">Loading local entries…</p> : error ? <p role="alert" className="py-6 text-center text-xs text-destructive">Could not read local entries. Refresh and try again.</p> : entries.length === 0 ? <div className="rounded-xl border border-dashed border-border px-4 py-7 text-center"><Circle size={20} className="mx-auto text-muted-foreground" /><p className="mt-2 text-xs font-medium">{emptyTitle}</p><p className="mt-1 text-[10px] leading-4 text-muted-foreground">{emptyDetail}</p></div> : <ul className={compact ? 'divide-y divide-border' : 'mt-3 divide-y divide-border'}>{entries.map((entry) => <li key={entry.id} className="flex items-start gap-2 py-3 first:pt-1">{entry.appId === 'care' && entry.cadence && <button type="button" onClick={() => void toggleEntry(entry)} aria-label={`${isEntryCurrent(entry) ? 'Mark incomplete' : 'Mark complete'}: ${entry.title}`} className="focus-ring mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border border-border hover:bg-secondary">{isEntryCurrent(entry) ? <Check size={15} /> : <Circle size={14} />}</button>}<div className="min-w-0 flex-1"><p className={`break-words text-xs font-medium ${isEntryCurrent(entry) ? 'text-muted-foreground line-through' : ''}`}>{entry.title}</p>{entry.amount !== undefined && <p className="mt-1 text-xs font-semibold">R {entry.amount.toFixed(2)}</p>}{entry.selfRating !== undefined && <p className="mt-1 text-[10px] text-muted-foreground">Your rating: {entry.selfRating} / 5</p>}{entry.resourceCategory && entry.entryType !== 'learning-video' && <p className="mt-1 text-[10px] text-muted-foreground">{entry.resourceCategory}</p>}{entry.detail && <p className="mt-1 whitespace-pre-wrap break-words text-[10px] leading-4 text-muted-foreground">{entry.detail}</p>}<p className="mt-1 text-[9px] text-muted-foreground">{new Date(entry.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}{entry.checkIns ? ` · ${entry.checkIns} self-reported check-ins` : ''}</p></div><button type="button" onClick={() => void removeEntry(entry)} aria-label={`Delete ${entry.title}`} className="focus-ring grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"><Trash2 size={14} /></button></li>)}</ul>}
  </section>
}

async function removeEntry(entry: WorkspaceEntry, onRefresh: () => Promise<void>, setNotice: (message: string) => void) {
  if (!window.confirm(`Remove “${entry.title}” from this device?`)) return
  try {
    await deleteWorkspaceEntry(entry.id)
    await onRefresh()
    setNotice('Video removed from your local library.')
  } catch {
    setNotice('Could not remove this video.')
  }
}
