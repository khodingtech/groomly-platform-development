import Image from 'next/image'
import Link from 'next/link'
import { BrandLogo } from '@/components/groomly/brand-logo'
import { ArrowRight, ScanFace, ShieldCheck, Sparkles } from 'lucide-react'

export function MarketingPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 md:px-8">
        <BrandLogo large />
        <nav aria-label="Main navigation" className="hidden items-center gap-7 text-sm text-muted-foreground sm:flex"><Link href="/features">How it works</Link><Link href="/about">About</Link><Link href="/privacy">Privacy</Link><Link href="/dashboard/account">Local workspace</Link></nav>
        <Link href="/dashboard" className="button-primary">Open Groomly <ArrowRight size={15} aria-hidden="true" /></Link>
      </header>
      <section className="mx-auto grid min-h-[calc(100svh-80px)] max-w-6xl items-center gap-10 px-5 pb-12 pt-5 md:grid-cols-[1.02fr_.98fr] md:px-8 md:pb-16">
        <div className="relative z-10 py-5 md:py-12">
          <p className="eyebrow">Your growth. Your routine. Your confidence.</p>
          <h1 className="editorial-title mt-5 max-w-xl text-[clamp(3.35rem,8.5vw,6.5rem)] leading-[.93] tracking-[-.065em]">Your care,<br /><em>all in one place.</em></h1>
          <p className="mt-6 max-w-md text-base leading-7 text-muted-foreground">Explore five connected Groomly apps for appearance insights, personal style, care routines, thoughtful shopping and your own professional notes. Your workspace stays on this device.</p>
          <div className="mt-8 flex flex-wrap gap-3"><Link href="/dashboard" className="button-primary">Explore Groomly <ArrowRight size={15} aria-hidden="true" /></Link><Link href="/features" className="button-secondary">See how it works</Link></div>
          <div className="mt-10 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground"><span className="inline-flex items-center gap-2"><ShieldCheck size={15} /> Local-first by design</span><span>Free to use</span></div>
        </div>
        <div className="relative mx-auto w-full max-w-[570px] overflow-hidden rounded-[1.8rem] border border-border bg-[#e5e0d5] shadow-[0_24px_80px_-44px_rgba(20,42,34,.4)]">
          <Image src="/groomly-hero.png" alt="Portrait of a man with textured hair and a neatly groomed beard" width={1365} height={768} priority sizes="(max-width: 768px) 92vw, 48vw" className="h-[360px] w-full object-cover object-[68%_center] md:h-[530px]" />
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-[#142a22]/80 to-transparent p-5 pt-20 text-white"><div><p className="text-[10px] uppercase tracking-[.18em] text-white/70">Made for your own pace</p><p className="editorial-title mt-1 text-2xl">Observe. Understand. Care.</p></div><span className="grid size-10 place-items-center rounded-full border border-white/35 bg-white/10"><ScanFace size={19} /></span></div>
        </div>
      </section>
      <section className="border-t border-border bg-card">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-9 sm:grid-cols-3 md:px-8">
          {[['01', 'Five integrated apps', 'Intelligence, Studio, Care, Market and Connect share one workspace.'], ['02', 'Built for your own pace', 'Save routines, ideas and check-ins without a required paid service.'], ['03', 'Keep it yours', 'Workspace entries and scans stay in this browser until you export or delete them.']].map(([number, title, description], index) => {
            const Icon = [ScanFace, Sparkles, ShieldCheck][index]
            return <div key={number} className="flex gap-4"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-primary"><Icon size={18} /></span><div><p className="text-[10px] tracking-[.16em] text-muted-foreground">{number}</p><h2 className="mt-1 text-sm font-semibold">{title}</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p></div></div>
          })}
        </div>
      </section>
      <footer className="flex flex-wrap items-center justify-between gap-2 px-5 py-5 text-xs text-muted-foreground md:px-8"><span>Groomly · v0.1.0 · Khoding Technologies</span><div className="flex gap-4"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></div></footer>
    </main>
  )
}
