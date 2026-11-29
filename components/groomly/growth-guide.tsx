'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, Check, Droplets, Scissors, Sparkles } from 'lucide-react'

type GuideTab = 'hair' | 'beard' | 'routine'

const guideContent: Record<GuideTab, { label: string; eyebrow: string; title: string; intro: string; steps: string[]; icon: typeof Droplets }> = {
  hair: {
    label: 'Hair care',
    eyebrow: 'Hair guide',
    title: 'Care for the hair you have.',
    intro: 'A practical wash-day routine focused on gentle handling and scalp comfort.',
    steps: ['Wet your hair fully with comfortable, lukewarm water.', 'Use a small amount of shampoo and massage the scalp with fingertips.', 'Rinse thoroughly, then apply conditioner to the lengths that need it.', 'Rinse as directed on the product and pat dry without rough rubbing.'],
    icon: Droplets,
  },
  beard: {
    label: 'Beard care',
    eyebrow: 'Beard guide',
    title: 'Keep your routine simple.',
    intro: 'Cleanse gently, keep the skin comfortable and avoid adding more product than you need.',
    steps: ['Wash when your beard needs it with a gentle cleanser.', 'Pat the beard dry instead of rubbing the skin.', 'If your skin tolerates it, spread a small amount of conditioner or oil through the hair.', 'Comb gently and stop any product that causes irritation.'],
    icon: Scissors,
  },
  routine: {
    label: 'Daily routine',
    eyebrow: 'Routine builder',
    title: 'Small habits, kept consistently.',
    intro: 'Choose a few manageable steps. Washing every day is not necessary for everyone.',
    steps: ['Check how your scalp or skin feels before choosing products.', 'Cleanse only when needed and follow the product label.', 'Moisturise dry areas with a product that suits your skin.', 'Make a journal check-in when you want to compare your appearance.'],
    icon: Check,
  },
}

export function GrowthGuide() {
  const [tab, setTab] = useState<GuideTab>('hair')
  const content = guideContent[tab]
  const Icon = content.icon

  return <section className="mx-auto max-w-4xl">
    <header className="mb-4 flex items-center justify-between gap-3">
      <div>
        <p className="eyebrow">Growth Guide app</p>
        <h1 className="editorial-title mt-1 text-3xl tracking-tight sm:text-4xl">Learn. Follow. Grow.</h1>
      </div>
      <Link href="/dashboard" aria-label="Back to Groomly apps" className="focus-ring grid size-10 shrink-0 place-items-center rounded-full border border-border bg-card"><ArrowLeft size={17} /></Link>
    </header>

    <div aria-label="Growth Guide sections" className="grid grid-cols-3 gap-2 rounded-2xl bg-muted p-1.5" role="group">
      {(Object.keys(guideContent) as GuideTab[]).map((key) => <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)} className={`focus-ring min-h-10 rounded-xl px-2 text-xs font-semibold transition-colors ${tab === key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>{guideContent[key].label}</button>)}
    </div>

    <article className="mt-3 overflow-hidden rounded-[1.5rem] border border-border bg-card">
      <div className="flex items-start gap-4 bg-[#e6ecdf] p-4 text-[#263427] sm:p-6">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#d1ddc9]"><Icon size={21} /></span>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[.18em] opacity-70">{content.eyebrow}</p>
          <h2 className="editorial-title mt-1 text-2xl leading-tight sm:text-3xl">{content.title}</h2>
          <p className="mt-2 max-w-xl text-xs leading-5 opacity-80">{content.intro}</p>
        </div>
      </div>
      <ol className="grid gap-2 p-3 sm:grid-cols-2 sm:p-5">
        {content.steps.map((step, index) => <li key={step} className="flex min-h-14 items-start gap-3 rounded-xl border border-border/80 bg-background/60 p-3 text-xs leading-5">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-secondary text-[10px] font-semibold">{index + 1}</span>
          <span>{step}</span>
        </li>)}
      </ol>
    </article>

    <div className="mt-3 grid grid-cols-2 gap-3">
      <Link href="/dashboard/scan" className="focus-ring flex min-h-14 items-center justify-between gap-2 rounded-2xl bg-[#142a22] px-4 py-3 text-white transition-colors hover:bg-[#234337]">
        <span><span className="block text-[10px] text-white/65">Scan Studio</span><span className="mt-0.5 block text-xs font-semibold">Start a scan</span></span><Sparkles size={17} />
      </Link>
      <Link href="/dashboard/progress" className="focus-ring flex min-h-14 items-center justify-between gap-2 rounded-2xl bg-[#f0e3da] px-4 py-3 text-[#3d2921] transition-colors hover:bg-[#e8d6ca]">
        <span><span className="block text-[10px] text-[#3d2921]/65">Progress Journal</span><span className="mt-0.5 block text-xs font-semibold">View check-ins</span></span><ArrowRight size={17} />
      </Link>
    </div>
    <p className="mt-3 text-[10px] leading-4 text-muted-foreground">Grooming guidance is educational, not a promise of hair growth or medical advice. Follow product instructions and seek professional advice for persistent concerns.</p>
  </section>
}
