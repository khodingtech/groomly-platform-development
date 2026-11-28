'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { Activity, ArrowRight, BookOpen, Camera, ChevronDown, Clock3, Droplets, Leaf, LockKeyhole, Pause, Play, Plus, RotateCcw, ShieldCheck, Sparkles, Trash2 } from 'lucide-react'
import { getGrowthData, saveGrowthData } from '@/lib/local/database'

type Focus = 'hair' | 'beard'
type PlanStatus = 'active' | 'paused' | 'complete'
type ProgressPhoto = { id: string; date: string; label: string; image: string }
type GrowthPlan = {
  id: string
  focus: Focus
  objective: string
  duration: 30 | 60 | 90
  startDate: string
  status: PlanStatus
  pausedDay?: number
  texture: string
  sensitivity: string
  completed: Record<string, string[]>
  notes: Record<string, string>
  photos: ProgressPhoto[]
}
type AcademyState = { plan?: GrowthPlan; focus: Focus }
type Task = { id: string; title: string; details: string; minutes: number; products: string[]; optional?: boolean }

const objectives = {
  hair: ['Improve hair-care consistency', 'Reduce breakage', 'Improve scalp-care habits', 'Maintain healthy hair', 'Improve hair length retention'],
  beard: ['Establish a beard-care routine', 'Improve beard conditioning', 'Reduce dryness and irritation', 'Maintain healthy beard hair', 'Track beard density and appearance'],
} as const

const phaseForDay = (day: number) => day <= 30
  ? { name: 'Foundation', eyebrow: '01 / 03', focus: 'Build steady habits, learn gentle cleansing and find products your hair and skin tolerate.' }
  : day <= 60
    ? { name: 'Consistency', eyebrow: '02 / 03', focus: 'Keep the routine sustainable, notice dryness or breakage, and adjust usage to your comfort.' }
    : { name: 'Maintenance & review', eyebrow: '03 / 03', focus: 'Review what feels effective, compare your own photos and shape a routine you can maintain.' }

const localDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const dateAtDay = (start: string, day: number) => {
  const date = new Date(`${start}T12:00:00`)
  date.setDate(date.getDate() + day - 1)
  return localDate(date)
}
const readableDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

function dayNumber(plan: GrowthPlan) {
  if (plan.status === 'paused' && plan.pausedDay) return plan.pausedDay
  const start = new Date(`${plan.startDate}T12:00:00`).getTime()
  const today = new Date(`${localDate(new Date())}T12:00:00`).getTime()
  return Math.max(1, Math.min(plan.duration, Math.floor((today - start) / 86400000) + 1))
}

function taskSet(plan: GrowthPlan, day: number): Task[] {
  const foundation = day <= 30
  const review = day > 60
  const isWashDay = (day + 1) % 4 === 0
  if (plan.focus === 'hair') {
    const morning: Task = {
      id: 'morning', title: 'Gentle scalp check-in', minutes: 2,
      details: foundation ? 'Notice how your scalp feels today. Keep hands gentle, and only add a familiar moisturiser if your scalp feels dry.' : review ? 'Check comfort and condition. Keep care light and skip anything that feels irritating.' : 'Check for dryness or discomfort before styling. Use only products that feel comfortable for you.',
      products: ['Optional: familiar scalp moisturiser'],
    }
    const evening: Task = {
      id: 'evening', title: isWashDay ? 'Wash day: cleanse and condition' : 'Low-tension hair care', minutes: isWashDay ? 10 : 3,
      details: isWashDay ? 'Wet hair thoroughly, shampoo the scalp gently with fingertips, rinse, apply conditioner to lengths and rinse as directed on the label.' : 'Detangle patiently from ends upward where appropriate. Choose a loose, comfortable style and avoid unnecessary heat or pulling.',
      products: isWashDay ? ['Shampoo suited to your scalp', 'Conditioner suited to your hair'] : ['Wide-tooth comb or usual gentle tool'],
    }
    const extra = day % 7 === 0 ? [{ id: 'review', title: 'Weekly hair & scalp notes', minutes: 3, details: 'Record how your scalp and lengths feel. Compare with your own previous notes; this is observation, not a growth measurement.', products: ['Your notes'] }] : []
    return [morning, evening, ...extra]
  }
  const morning: Task = {
    id: 'morning', title: 'Condition and shape', minutes: 3,
    details: foundation ? 'Check skin comfort. If your beard feels dry, use a small amount of a familiar beard conditioner or oil and distribute gently.' : review ? 'Use only the amount that leaves your beard comfortable. Skip products if skin feels irritated.' : 'Shape gently with your usual comb or brush. Conditioning is optional and should feel comfortable.',
    products: ['Optional: beard conditioner or oil', 'Comb or brush'],
  }
  const evening: Task = {
    id: 'evening', title: isWashDay ? 'Beard wash day' : 'Gentle skin check', minutes: isWashDay ? 5 : 2,
    details: isWashDay ? 'Rinse with lukewarm water, use a small amount of gentle beard wash, rinse thoroughly and pat dry. Avoid scrubbing.' : 'Check for tightness, dryness or irritation. Leave your skin alone if comfortable; use a familiar moisturiser only if needed.',
    products: isWashDay ? ['Gentle beard wash', 'Clean towel'] : ['Optional: familiar moisturiser'],
  }
  const extra = day % 7 === 0 ? [{ id: 'review', title: 'Weekly beard & skin notes', minutes: 3, details: 'Note comfort, dryness or irritation and how your routine felt. Appearance can vary with lighting and grooming; no scan measures biological growth.', products: ['Your notes'] }] : []
  return [morning, evening, ...extra]
}

const hairSteps = [
  { title: 'Wet hair thoroughly', caption: 'Use lukewarm water to wet the scalp and lengths before cleansing.', label: 'WATER · ALL OVER', flow: 'down' },
  { title: 'Use a modest amount', caption: 'Dispense the shampoo amount recommended for your hair length and the product label.', label: 'SHAMPOO · SCALP', flow: 'drop' },
  { title: 'Cleanse with fingertips', caption: 'Move fingertips gently across the scalp. Avoid scratching with nails or rough scrubbing.', label: 'FINGERTIPS · GENTLE CIRCLES', flow: 'circle' },
  { title: 'Rinse the scalp', caption: 'Rinse until shampoo is cleared. Let water run through the lengths without tangling them.', label: 'RINSE · ROOTS TO ENDS', flow: 'down' },
  { title: 'Condition the lengths', caption: 'Apply conditioner to the lengths or areas directed by its label; avoid the scalp if the product says so.', label: 'CONDITIONER · LENGTHS', flow: 'side' },
  { title: 'Rinse as directed', caption: 'Follow the product label. Gently squeeze out water and pat with a towel instead of rubbing.', label: 'FINISH · NO ROUGH RUBBING', flow: 'down' },
]
const beardSteps = [
  { title: 'Wash gently', caption: 'Use lukewarm water and a gentle beard wash when needed; daily washing is not required.', label: 'WASH · GENTLE', flow: 'down' },
  { title: 'Pat dry', caption: 'Use a clean towel to press away excess water. Avoid rubbing sensitive skin.', label: 'TOWEL · PRESS, DO NOT RUB', flow: 'side' },
  { title: 'Start with a little', caption: 'Use a small amount of beard oil or conditioner, following the product label.', label: 'SMALL AMOUNT · PALMS', flow: 'drop' },
  { title: 'Warm between palms', caption: 'Spread the product evenly over your palms and fingertips before applying.', label: 'PALMS · SPREAD EVENLY', flow: 'circle' },
  { title: 'Work through the beard', caption: 'Distribute gently through beard hair, then lightly across the skin. Stop if irritation occurs.', label: 'BEARD · ROOTS AND SKIN', flow: 'down' },
  { title: 'Comb or brush gently', caption: 'Use a clean comb or brush to shape without pulling. Choose a tool that suits your beard.', label: 'COMB · FOLLOW HAIR DIRECTION', flow: 'side' },
]

function TechniqueIllustration({ step, index, focus }: { step: (typeof hairSteps)[number]; index: number; focus: Focus }) {
  const isHair = focus === 'hair'
  const id = `${focus}-wash-${index}`
  return <div className="relative flex min-h-44 items-center justify-center overflow-hidden rounded-[1.25rem] bg-[#edf1eb] px-4 py-5 dark:bg-[#26372f]" role="img" aria-label={`${step.title}: ${step.caption}`}>
    <svg viewBox="0 0 280 150" className="h-36 w-full max-w-[280px]" aria-hidden="true">
      <defs><linearGradient id={`${id}-skin`} x1="0" x2="1" y1="0" y2="1"><stop stopColor="#e9c4a3" /><stop offset="1" stopColor="#d5a886" /></linearGradient><marker id={`${id}-arrow`} markerWidth="7" markerHeight="7" refX="5" refY="3.5" orient="auto"><path d="M0 0L7 3.5L0 7" fill="none" stroke="#557966" strokeWidth="1.4" /></marker></defs>
      <path d="M0 123 Q60 105 112 121 T280 116V150H0Z" fill="#dfe8df" className="dark:fill-[#30463a]" />
      <path d="M75 150 C78 119 89 107 116 100 L164 100 C193 108 205 123 208 150" fill="#315646" />
      <path d={isHair ? 'M104 50 Q103 22 140 20 Q177 22 176 50 L173 93 Q167 112 140 114 Q113 112 107 93Z' : 'M105 45 Q109 20 140 20 Q174 20 176 49 L171 87 Q167 102 158 108 L122 108 Q112 102 109 87Z'} fill={`url(#${id}-skin)`} stroke="#9d7458" strokeWidth="1.5" />
      {isHair ? <><path d="M104 54Q96 29 114 19Q141 4 164 17Q184 28 176 58L168 48Q159 42 152 30Q136 45 111 46Z" fill="#253c31" /><path d="M113 47Q140 42 162 28" fill="none" stroke="#557966" strokeWidth="3" strokeLinecap="round" /><text x="187" y="42" fill="#486955" fontSize="8" fontWeight="700">SCALP</text></> : <><path d="M109 71Q140 78 171 71L171 89Q164 107 140 109Q116 107 109 89Z" fill="#37483c" /><path d="M119 65Q140 72 161 65" fill="none" stroke="#8a7457" strokeWidth="2" /><text x="185" y="87" fill="#486955" fontSize="8" fontWeight="700">BEARD</text></>}
      <path d="M124 61h4M152 61h4" stroke="#76533e" strokeWidth="2.4" strokeLinecap="round" /><path d="M133 78Q140 81 147 78" fill="none" stroke="#a56f59" strokeWidth="1.5" strokeLinecap="round" />
      {step.flow === 'down' && <path d="M55 34v38m0 0l-5-7m5 7l5-7M224 35v40m0 0l-5-7m5 7l5-7" fill="none" stroke="#557966" strokeWidth="2" strokeLinecap="round" markerEnd={`url(#${id}-arrow)`} />}
      {step.flow === 'drop' && <><path d="M62 48c0-7 8-16 8-16s8 9 8 16a8 8 0 1 1-16 0Z" fill="#8cab91" /><path d="M74 59Q91 66 108 61" fill="none" stroke="#557966" strokeWidth="2" markerEnd={`url(#${id}-arrow)`} /></>}
      {step.flow === 'circle' && <><path d="M93 56a17 17 0 1 1 1 15" fill="none" stroke="#557966" strokeWidth="2" markerEnd={`url(#${id}-arrow)`} /><circle cx="94" cy="56" r="3" fill="#8cab91" /><circle cx="185" cy="57" r="3" fill="#8cab91" /></>}
      {step.flow === 'side' && <><path d="M75 96h38m0 0l-7-5m7 5l-7 5M205 97h-32m0 0l7-5m-7 5l7 5" fill="none" stroke="#557966" strokeWidth="2" markerEnd={`url(#${id}-arrow)`} /></>}
      <circle cx="24" cy="25" r="15" fill="#244534" /><text x="24" y="30" fill="white" fontSize="13" fontWeight="700" textAnchor="middle">{index + 1}</text>
    </svg>
    <span className="absolute bottom-3 left-3 right-3 rounded-full bg-white/80 px-3 py-1.5 text-center text-[9px] font-bold tracking-[.12em] text-[#425d4d] dark:bg-black/20 dark:text-[#d8e7dc]">{step.label}</span>
  </div>
}

function TechniqueGuide({ focus }: { focus: Focus }) {
  const steps = focus === 'hair' ? hairSteps : beardSteps
  return <section id="visual-guide" className="scroll-mt-24">
    <div className="mb-5"><p className="eyebrow">Learn by seeing</p><h2 className="editorial-title mt-1 text-3xl">{focus === 'hair' ? 'A gentler hair wash' : 'Beard oil, step by step'}</h2><p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">{focus === 'hair' ? 'A calm, label-led wash routine. Wash frequency depends on your hair and scalp.' : 'A light conditioning routine. Beard oil is cosmetic care; it does not create follicles or guarantee growth.'}</p></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{steps.map((step, index) => <article key={step.title} className="surface flex flex-col gap-3 p-3"><TechniqueIllustration step={step} index={index} focus={focus} /><div className="px-1 pb-1"><p className="text-sm font-semibold">{step.title}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{step.caption}</p></div></article>)}</div>
    <p className="mt-4 rounded-2xl border border-border bg-card px-4 py-3 text-xs leading-5 text-muted-foreground">Follow product labels and your own tolerance. If a product causes irritation, stop using it. Persistent, sudden or patchy hair loss deserves a professional medical assessment.</p>
  </section>
}

function ProgressBar({ value }: { value: number }) {
  return <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-[#71937b] transition-[width] duration-300" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div>
}

export function GrowthAcademy() {
  const [data, setData] = useState<AcademyState | null>(null)
  const [loading, setLoading] = useState(true)
  const [section, setSection] = useState<'plan' | 'guide' | 'products' | 'progress'>('plan')
  const [focus, setFocus] = useState<Focus>('hair')
  const [duration, setDuration] = useState<30 | 60 | 90>(30)
  const [objective, setObjective] = useState<string>(objectives.hair[0])
  const [texture, setTexture] = useState('Not sure yet')
  const [sensitivity, setSensitivity] = useState('No known sensitivity')
  const [photoLabel, setPhotoLabel] = useState('Weekly check-in')
  const [photoError, setPhotoError] = useState('')
  const [compareIds, setCompareIds] = useState<[string, string]>(['', ''])

  useEffect(() => {
    let cancelled = false
    getGrowthData<AcademyState>().then((saved) => {
      if (cancelled) return
      setData(saved ?? { focus: 'hair' })
      setFocus(saved?.focus ?? 'hair')
      if (saved?.plan) {
        setFocus(saved.plan.focus)
        setObjective(saved.plan.objective)
        setDuration(saved.plan.duration)
        setTexture(saved.plan.texture)
        setSensitivity(saved.plan.sensitivity)
      }
    }).catch(() => { if (!cancelled) setData({ focus: 'hair' }) }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const plan = data?.plan
  const day = plan ? dayNumber(plan) : 1
  const currentDate = plan ? dateAtDay(plan.startDate, day) : localDate(new Date())
  const phase = phaseForDay(day)
  const tasks = plan ? taskSet(plan, day) : []
  const doneToday = plan?.completed[currentDate] ?? []
  const completion = tasks.length ? Math.round(doneToday.filter((id) => tasks.some((task) => task.id === id)).length / tasks.length * 100) : 0
  const finishedDays = plan ? Object.entries(plan.completed).filter(([, ids]) => ids.includes('morning') && ids.includes('evening')).length : 0
  const streak = plan ? (() => { let n = 0; for (let i = day; i >= 1; i--) { const ids = plan.completed[dateAtDay(plan.startDate, i)] ?? []; if (ids.includes('morning') && ids.includes('evening')) n++; else if (i < day || ids.length) break } return n })() : 0
  const photos = plan?.photos ?? []

  async function persist(next: AcademyState) {
    setData(next)
    await saveGrowthData(next)
  }

  function chooseFocus(next: Focus) {
    setFocus(next)
    setObjective(objectives[next][0])
    if (data) void persist({ ...data, focus: next })
  }

  async function createPlan() {
    const nextPlan: GrowthPlan = {
      id: crypto.randomUUID(), focus, objective, duration, startDate: localDate(new Date()), status: 'active', texture, sensitivity,
      completed: {}, notes: {}, photos: [],
    }
    await persist({ focus, plan: nextPlan })
    setSection('plan')
  }

  async function toggleTask(taskId: string) {
    if (!plan) return
    const existing = plan.completed[currentDate] ?? []
    const completed = existing.includes(taskId) ? existing.filter((id) => id !== taskId) : [...existing, taskId]
    const nextPlan = { ...plan, completed: { ...plan.completed, [currentDate]: completed } }
    if (Object.keys(nextPlan.completed).length && day >= plan.duration && completed.length === tasks.length) nextPlan.status = 'complete'
    await persist({ ...data!, plan: nextPlan })
  }

  async function saveNote(value: string) {
    if (!plan) return
    await persist({ ...data!, plan: { ...plan, notes: { ...plan.notes, [currentDate]: value } } })
  }

  async function savePhoto(file?: File) {
    if (!plan || !file) return
    setPhotoError('')
    if (!file.type.startsWith('image/')) { setPhotoError('Choose a JPG, PNG or WebP image.'); return }
    if (file.size > 4 * 1024 * 1024) { setPhotoError('Choose an image smaller than 4 MB to keep local storage manageable.'); return }
    const reader = new FileReader()
    reader.onload = async () => {
      if (typeof reader.result !== 'string') { setPhotoError('This image could not be read.'); return }
      const photo: ProgressPhoto = { id: crypto.randomUUID(), date: localDate(new Date()), label: photoLabel.trim() || 'Progress photo', image: reader.result }
      try { await persist({ ...data!, plan: { ...plan, photos: [...plan.photos, photo] } }) }
      catch { setPhotoError('This browser could not save the photo. Free up local storage and try a smaller image.') }
    }
    reader.onerror = () => setPhotoError('This image could not be read. Try another file.')
    reader.readAsDataURL(file)
  }

  async function removePhoto(id: string) {
    if (!plan || !window.confirm('Delete this photo from this browser? This cannot be undone.')) return
    await persist({ ...data!, plan: { ...plan, photos: plan.photos.filter((photo) => photo.id !== id) } })
    setCompareIds(([first, second]) => [first === id ? '' : first, second === id ? '' : second])
  }

  async function pauseResume() {
    if (!plan) return
    if (plan.status === 'paused') {
      const pausedDay = plan.pausedDay ?? day
      const start = new Date(`${plan.startDate}T12:00:00`)
      start.setDate(start.getDate() + pausedDay - day)
      await persist({ ...data!, plan: { ...plan, startDate: localDate(start), status: 'active', pausedDay: undefined } })
    } else if (window.confirm('Pause this plan? Your current day and completed routine history will be kept.')) {
      await persist({ ...data!, plan: { ...plan, status: 'paused', pausedDay: day } })
    }
  }

  async function restartPlan() {
    if (!plan || !window.confirm('Restart this programme from day 1? Your current task history, notes and progress photos will be deleted.')) return
    await persist({ ...data!, plan: { ...plan, startDate: localDate(new Date()), status: 'active', pausedDay: undefined, completed: {}, notes: {}, photos: [] } })
  }

  if (loading || !data) return <section className="min-h-[50vh]" aria-label="Loading Growth Academy" />

  const links = [
    { id: 'plan' as const, label: 'My Growth Plans', short: 'Plans', icon: Activity },
    { id: 'guide' as const, label: 'Visual guides', short: 'Guides', icon: BookOpen },
    { id: 'products' as const, label: 'Recommended products', short: 'Products', icon: Leaf },
    { id: 'progress' as const, label: 'Progress tracker', short: 'Progress', icon: Camera },
  ]

  return <div className="mx-auto max-w-6xl">
    <header className="mb-7 rounded-[1.75rem] bg-[#182c23] px-5 py-7 text-white sm:px-8 sm:py-9">
      <div className="flex flex-wrap items-start justify-between gap-5"><div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#b5d5c0]">GROOMLY · GROWTH ACADEMY</p><h1 className="editorial-title mt-2 text-4xl tracking-tight sm:text-5xl">A routine that feels like yours.</h1><p className="mt-2 text-sm text-white/70">Learn. Follow. Grow.</p><p className="mt-4 max-w-2xl text-xs leading-5 text-white/65">Practical hair and beard care habits, visual lessons and a private progress journal. This is grooming education, not a promise of growth or medical advice.</p></div><div className="grid size-14 shrink-0 place-items-center rounded-full border border-white/15 bg-white/5 text-[#c1d8c7]"><Sparkles size={24} strokeWidth={1.4} /></div></div>
      <div className="mt-6 grid grid-cols-2 gap-2 pb-1 sm:flex sm:flex-nowrap" role="tablist" aria-label="Growth Academy sections">{links.map(({ id, label, short, icon: Icon }) => <button key={id} id={`tab-${id}`} type="button" role="tab" aria-selected={section === id} aria-controls={`panel-${id}`} onClick={() => setSection(id)} className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-full border px-3.5 text-[11px] font-medium transition-colors ${section === id ? 'border-[#c1d8c7] bg-[#c1d8c7] text-[#182c23]' : 'border-white/20 bg-white/5 text-white/80 hover:bg-white/10'}`}><Icon size={14} /><span className="sm:hidden">{short}</span><span className="hidden sm:inline">{label}</span></button>)}</div>
    </header>

    <div className="mb-6 flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-3"><span className="mr-1 text-[10px] font-semibold uppercase tracking-[.14em] text-muted-foreground">Your focus</span>{(['hair', 'beard'] as const).map((item) => <button key={item} type="button" onClick={() => chooseFocus(item)} aria-pressed={focus === item} className={`rounded-full px-4 py-2 text-xs font-semibold capitalize transition-colors ${focus === item ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}>{item === 'hair' ? 'Hair growth guide' : 'Beard growth guide'}</button>)}</div>

    <section id="panel-plan" role="tabpanel" aria-labelledby="tab-plan" hidden={section !== 'plan'} className="flex flex-col gap-6">
      {plan ? <>
        <div className="grid gap-4 lg:grid-cols-[1.2fr_.8fr]">
          <article className="surface p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="eyebrow">{plan.focus === 'hair' ? 'Hair' : 'Beard'} · {plan.duration}-day programme</p><h2 className="editorial-title mt-2 text-3xl">{plan.objective}</h2><p className="mt-2 text-xs text-muted-foreground">Started {readableDate(plan.startDate)} · Day {day} of {plan.duration}</p></div><span className={`rounded-full px-3 py-1.5 text-[10px] font-semibold capitalize ${plan.status === 'active' ? 'bg-secondary text-foreground' : 'bg-muted text-muted-foreground'}`}>{plan.status}</span></div>
            <div className="mt-5"><div className="mb-2 flex justify-between text-[11px]"><span className="font-semibold">{phase.name}</span><span className="text-muted-foreground">{phase.eyebrow}</span></div><ProgressBar value={(day - 1) / plan.duration * 100} /><p className="mt-2 text-xs leading-5 text-muted-foreground">{phase.focus}</p></div>
            <div className="mt-5 grid grid-cols-3 gap-2 border-t border-border pt-4"><div><p className="text-xl font-semibold tabular-nums">{completion}%</p><p className="mt-1 text-[10px] text-muted-foreground">today done</p></div><div><p className="text-xl font-semibold tabular-nums">{streak}</p><p className="mt-1 text-[10px] text-muted-foreground">day streak</p></div><div><p className="text-xl font-semibold tabular-nums">{finishedDays}</p><p className="mt-1 text-[10px] text-muted-foreground">days completed</p></div></div>
            <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => void pauseResume()} className="button-secondary min-h-10 px-4 text-xs">{plan.status === 'paused' ? <Play size={14} /> : <Pause size={14} />}{plan.status === 'paused' ? 'Resume plan' : 'Pause plan'}</button><button type="button" onClick={() => void restartPlan()} className="button-secondary min-h-10 px-4 text-xs"><RotateCcw size={14} /> Restart plan</button></div>
          </article>
          <article className="surface p-5 sm:p-6"><p className="eyebrow">Today · {readableDate(currentDate)}</p><div className="mt-2 flex items-baseline justify-between gap-3"><h2 className="editorial-title text-2xl">Your daily routine</h2><span className="text-xs text-muted-foreground">{doneToday.length}/{tasks.length}</span></div><ProgressBar value={completion} /><div className="mt-4 flex flex-col gap-3">{tasks.map((task) => { const complete = doneToday.includes(task.id); return <label key={task.id} className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3 transition-colors ${complete ? 'border-[#91b89e]/50 bg-secondary/70' : 'border-border hover:bg-muted/50'}`}><input type="checkbox" checked={complete} onChange={() => void toggleTask(task.id)} disabled={plan.status !== 'active'} className="mt-0.5 size-4 accent-[#315646]" /><span className="min-w-0 flex-1"><span className={`block text-xs font-semibold ${complete ? 'text-muted-foreground line-through' : ''}`}>{task.title}</span><span className="mt-1 block text-[11px] leading-5 text-muted-foreground">{task.details}</span><span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted-foreground"><span className="inline-flex items-center gap-1"><Clock3 size={12} />{task.minutes} min</span><span>{task.products.join(' · ')}</span></span></span></label> })}</div>
            {plan.status === 'paused' && <p className="mt-3 rounded-xl bg-muted p-3 text-xs text-muted-foreground">Your plan is paused. Resume it when you’re ready to continue.</p>}
            <label className="mt-4 block text-xs font-semibold">Today’s notes<textarea aria-label="Notes for today" rows={3} value={plan.notes[currentDate] ?? ''} onChange={(event) => void saveNote(event.target.value)} placeholder="How did your hair or skin feel?" className="mt-2 w-full resize-y rounded-xl border border-border bg-background px-3 py-2.5 text-xs font-normal outline-none transition focus:ring-2 focus:ring-ring" /></label>
          </article>
        </div>
        <section className="surface p-5 sm:p-6"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow">Coming up</p><h2 className="editorial-title mt-1 text-2xl">A week at a glance</h2></div><p className="text-[10px] text-muted-foreground">Wash days are spaced out. Rest is part of the routine.</p></div><div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-7">{Array.from({ length: 7 }, (_, index) => { const upcomingDay = Math.min(plan.duration, day + index); const upcomingTasks = taskSet(plan, upcomingDay); const date = dateAtDay(plan.startDate, upcomingDay); const wash = upcomingTasks.some((task) => task.title.toLowerCase().includes('wash day')); return <div key={index} className="rounded-xl bg-muted/70 p-2 text-center"><p className="text-[9px] text-muted-foreground">{new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short' })}</p><p className="mt-1 text-xs font-semibold">{new Date(`${date}T12:00:00`).getDate()}</p><p className="mt-1 truncate text-[9px] text-muted-foreground">{wash ? 'Wash' : index === 0 ? 'Today' : 'Gentle care'}</p></div> })}</div></section>
      </> : <div className="grid gap-5 lg:grid-cols-[1.1fr_.9fr]"><article className="surface p-5 sm:p-7"><p className="eyebrow">Start where you are</p><h2 className="editorial-title mt-2 text-3xl">Build a routine, not a promise.</h2><p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">Choose a goal and a programme length. Your daily guide is practical, with wash days spaced out and no scan required.</p>
        <fieldset className="mt-6"><legend className="text-xs font-semibold">Programme length</legend><div className="mt-2 grid grid-cols-3 gap-2">{([30, 60, 90] as const).map((length) => <button key={length} type="button" aria-pressed={duration === length} onClick={() => setDuration(length)} className={`min-h-[74px] rounded-2xl border p-3 text-left ${duration === length ? 'border-primary bg-secondary' : 'border-border hover:bg-muted'}`}><span className="block text-lg font-semibold">{length}</span><span className="text-[10px] text-muted-foreground">days</span></button>)}</div></fieldset>
        <label className="mt-5 block text-xs font-semibold">Your objective<select value={objective} onChange={(event) => setObjective(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-border bg-background px-3 text-xs font-normal outline-none focus:ring-2 focus:ring-ring">{objectives[focus].map((item) => <option key={item}>{item}</option>)}</select></label>
        <details className="mt-4 rounded-2xl border border-border bg-muted/40 p-4"><summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold">Personalise your routine <ChevronDown size={14} /></summary><div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-[11px] font-medium">Hair/beard texture<select value={texture} onChange={(event) => setTexture(event.target.value)} className="mt-1.5 min-h-10 w-full rounded-lg border border-border bg-background px-2 text-xs">{['Not sure yet', 'Straight', 'Wavy', 'Curly', 'Coily', 'Fine', 'Coarse'].map((item) => <option key={item}>{item}</option>)}</select></label><label className="text-[11px] font-medium">Skin/scalp sensitivity<select value={sensitivity} onChange={(event) => setSensitivity(event.target.value)} className="mt-1.5 min-h-10 w-full rounded-lg border border-border bg-background px-2 text-xs">{['No known sensitivity', 'Sometimes sensitive', 'Sensitive or easily irritated', 'Prefer not to say'].map((item) => <option key={item}>{item}</option>)}</select></label></div><p className="mt-2 text-[10px] leading-4 text-muted-foreground">No profile or face scan is required. Your current app keeps this information on this device.</p></details>
        <button type="button" onClick={() => void createPlan()} className="button-primary mt-5 w-full sm:w-auto"><Plus size={15} /> Create {duration}-day plan</button></article>
        <aside className="flex flex-col gap-4"><div className="rounded-[1.5rem] bg-[#e8eee8] p-5 dark:bg-[#26372f]"><p className="eyebrow">Your programme rhythm</p><div className="mt-3 flex flex-col gap-4">{[['01', 'Foundation', 'Days 1–30 · gentle habits & technique'], ['02', 'Consistency', 'Days 31–60 · notice comfort & adjust'], ['03', 'Maintenance & review', 'Days 61–90 · review what works for you']].map(([number, name, description]) => <div key={number} className="flex gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-[10px] font-bold text-[#315646] dark:bg-[#182c23] dark:text-[#c1d8c7]">{number}</span><div><p className="text-xs font-semibold">{name}</p><p className="mt-1 text-[10px] leading-4 text-muted-foreground">{description}</p></div></div>)}</div></div><p className="rounded-2xl border border-border bg-card p-4 text-xs leading-5 text-muted-foreground">If you have persistent, sudden or patchy hair loss, speak with a healthcare professional. Grooming products are not medical treatments.</p></aside></div>}
      </section>

    <section id="panel-guide" role="tabpanel" aria-labelledby="tab-guide" hidden={section !== 'guide'}><TechniqueGuide focus={focus} /></section>

    <section id="panel-products" role="tabpanel" aria-labelledby="tab-products" hidden={section !== 'products'} className="flex flex-col gap-5">
      <div><p className="eyebrow">Clicks · Dis-Chem · South Africa</p><h2 className="editorial-title mt-1 text-3xl">Thoughtful product picks.</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Recommendations should support your chosen routine—not promise new growth. We only show products with verified photographs, prices and direct product links.</p></div>
      <div className="surface flex flex-col items-center px-5 py-10 text-center"><span className="grid size-12 place-items-center rounded-full bg-secondary text-primary"><ShieldCheck size={22} /></span><h3 className="mt-4 text-sm font-semibold">No verified products to recommend yet</h3><p className="mt-2 max-w-md text-xs leading-5 text-muted-foreground">The catalogue has no verified Clicks or Dis-Chem listings. We won’t invent product images, prices or purchase links. Check back when an administrator-managed, verified catalogue is connected.</p><p className="mt-3 text-[10px] text-muted-foreground">{focus === 'hair' ? 'Your selected focus: hair care.' : 'Your selected focus: beard care.'} Stop using any product that causes irritation.</p></div>
      <div className="grid gap-3 sm:grid-cols-2">{(focus === 'hair' ? ['Shampoo suited to your scalp', 'Conditioner for your hair lengths'] : ['Gentle beard wash', 'Beard conditioner or oil', 'Beard comb or brush']).map((category) => <div key={category} className="surface flex items-start gap-3 p-4"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-primary"><Droplets size={16} /></span><div><p className="text-xs font-semibold">{category}</p><p className="mt-1 text-[11px] leading-5 text-muted-foreground">A category to consider, not a specific product endorsement. Check ingredients and product directions for your needs.</p></div></div>)}</div>
      <p className="text-[10px] leading-4 text-muted-foreground">Prices require a verification date. Outdated or unverified listings are not displayed. Hair loss that is sudden, persistent or patchy should be assessed by a professional.</p>
    </section>

    <section id="panel-progress" role="tabpanel" aria-labelledby="tab-progress" hidden={section !== 'progress'} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow">Private · on this device</p><h2 className="editorial-title mt-1 text-3xl">Your progress, your way.</h2><p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">Save starting and weekly photos, personal notes and side-by-side comparisons. Photos stay in this browser; you can remove each one whenever you like.</p></div>{plan && <span className="rounded-full bg-secondary px-3 py-1.5 text-[10px] font-medium">Day {day} · {plan.duration}-day plan</span>}</div>
      {!plan ? <div className="surface flex flex-col items-center px-5 py-10 text-center"><span className="grid size-12 place-items-center rounded-full bg-secondary"><Camera size={20} /></span><h3 className="mt-3 text-sm font-semibold">Create a plan to start your journal</h3><p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">Your photos and notes will be stored in this browser only.</p><button type="button" onClick={() => setSection('plan')} className="button-secondary mt-4 min-h-10 px-4 text-xs">Set up a plan <ArrowRight size={14} /></button></div> : <>
        <div className="grid gap-4 lg:grid-cols-[.8fr_1.2fr]"><article className="surface p-5"><p className="eyebrow">Add an observation</p><label className="mt-3 block text-xs font-semibold">Photo label<select value={photoLabel} onChange={(event) => setPhotoLabel(event.target.value)} className="mt-2 min-h-10 w-full rounded-xl border border-border bg-background px-3 text-xs font-normal"><option>Starting photo</option><option>Weekly check-in</option><option>Day 30 comparison</option><option>Day 60 comparison</option><option>Day 90 comparison</option><option>Personal progress photo</option></select></label><label className="mt-3 block cursor-pointer rounded-2xl border border-dashed border-border bg-muted/40 p-4 text-center"><Camera size={19} className="mx-auto text-muted-foreground" /><span className="mt-2 block text-xs font-semibold">Choose a private progress photo</span><span className="mt-1 block text-[10px] text-muted-foreground">JPG, PNG or WebP · up to 4 MB · saved only in this browser</span><input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Choose a private progress photo" onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; void savePhoto(file) }} /></label>{photoError && <p role="alert" className="mt-2 text-xs text-destructive">{photoError}</p>}<p className="mt-3 flex items-start gap-2 text-[10px] leading-4 text-muted-foreground"><LockKeyhole size={13} className="mt-0.5 shrink-0" />These photos are not uploaded or synced. Clearing this browser’s site data removes them.</p></article>
          <article className="surface p-5"><p className="eyebrow">Compare photos</p>{photos.length < 2 ? <p className="mt-3 text-xs leading-5 text-muted-foreground">Add at least two photos to compare side by side. Use similar lighting and angles for a more useful personal review; this is not a growth measurement.</p> : <div className="mt-3 grid gap-3 sm:grid-cols-2">{[0, 1].map((index) => <label key={index} className="text-[10px] font-semibold">{index === 0 ? 'First photo' : 'Second photo'}<select value={compareIds[index]} onChange={(event) => setCompareIds((current) => index === 0 ? [event.target.value, current[1]] : [current[0], event.target.value])} className="mt-1.5 min-h-10 w-full rounded-lg border border-border bg-background px-2 text-xs font-normal"><option value="">Choose a photo</option>{photos.map((photo) => <option key={photo.id} value={photo.id}>{photo.label} · {readableDate(photo.date)}</option>)}</select></label>)}</div>}
            {compareIds[0] && compareIds[1] && compareIds[0] !== compareIds[1] && <div className="mt-3 grid grid-cols-2 gap-2">{compareIds.map((id) => { const photo = photos.find((item) => item.id === id); return photo ? <figure key={id}><Image src={photo.image} alt={`${photo.label}, ${readableDate(photo.date)}`} width={800} height={600} unoptimized className="aspect-[4/3] w-full rounded-xl object-cover" /><figcaption className="mt-1 text-[10px] text-muted-foreground">{photo.label} · {readableDate(photo.date)}</figcaption></figure> : null })}</div>}
          </article></div>
        <article className="surface p-5"><div className="flex items-baseline justify-between gap-3"><div><p className="eyebrow">Progress timeline</p><h3 className="editorial-title mt-1 text-2xl">Your check-ins</h3></div><span className="text-[10px] text-muted-foreground">{photos.length} {photos.length === 1 ? 'photo' : 'photos'}</span></div>{photos.length ? <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[...photos].sort((a, b) => b.date.localeCompare(a.date)).map((photo) => <article key={photo.id} className="overflow-hidden rounded-2xl border border-border"><Image src={photo.image} alt={`${photo.label}, ${readableDate(photo.date)}`} width={800} height={600} unoptimized className="aspect-[4/3] w-full bg-muted object-cover" /><div className="flex items-center justify-between gap-2 p-3"><div><p className="text-xs font-semibold">{photo.label}</p><p className="mt-1 text-[10px] text-muted-foreground">{readableDate(photo.date)}</p></div><button type="button" onClick={() => void removePhoto(photo.id)} aria-label={`Delete ${photo.label} from ${readableDate(photo.date)}`} className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"><Trash2 size={15} /></button></div></article>)}</div> : <p className="mt-3 text-xs text-muted-foreground">No progress photos saved yet.</p>}
          <div className="mt-5 grid gap-2 border-t border-border pt-4 sm:grid-cols-3">{['Day 30', 'Day 60', 'Day 90'].filter((label) => Number(label.split(' ')[1]) <= plan.duration).map((label) => <div key={label} className="rounded-xl bg-muted/60 p-3"><p className="text-xs font-semibold">{label} review</p><p className="mt-1 text-[10px] leading-4 text-muted-foreground">Compare your photos and notes. Appearance changes are not a validated hair-growth measurement.</p></div>)}</div>
        </article>
        <article className="surface p-5"><p className="eyebrow">Personal notes</p><p className="mt-1 text-xs text-muted-foreground">A simple journal of how your routine feels.</p><label className="sr-only" htmlFor="progress-note">Progress notes</label><textarea id="progress-note" rows={4} value={plan.notes['progress'] ?? ''} onChange={(event) => void persist({ ...data, plan: { ...plan, notes: { ...plan.notes, progress: event.target.value } } })} placeholder="What feels comfortable? What would you like to change?" className="mt-3 w-full resize-y rounded-xl border border-border bg-background px-3 py-2.5 text-xs outline-none focus:ring-2 focus:ring-ring" /></article>
      </>}
    </section>
  </div>
}
