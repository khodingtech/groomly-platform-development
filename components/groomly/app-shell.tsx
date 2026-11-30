'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import useSWR from 'swr'
import { BookOpenText, House, Moon, ScanFace, Sun, UserRound } from 'lucide-react'
import { AppIcon } from '@/components/groomly/app-icon'
import { BrandLogo } from '@/components/groomly/brand-logo'
import { groomlyApps } from '@/lib/groomly/apps'
import { getTheme, setTheme } from '@/lib/local/database'

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { data: theme = 'light', mutate } = useSWR('groomly-theme', getTheme)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  async function toggleTheme() {
    const nextTheme = theme === 'dark' ? 'light' : 'dark'
    await setTheme(nextTheme)
    await mutate(nextTheme, { revalidate: false })
  }

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[248px] flex-col overflow-y-auto border-r border-border bg-card px-5 py-6 lg:flex">
        <BrandLogo large />
        <nav aria-label="Groomly overview" className="mt-10 flex flex-col gap-1">
          <Link href="/dashboard" className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"><House size={17} strokeWidth={1.8} /><span>Overview</span></Link>
          <Link href="/dashboard/scan" className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"><ScanFace size={17} strokeWidth={1.8} /><span>New scan</span></Link>
          <Link href="/dashboard/progress" className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"><BookOpenText size={17} strokeWidth={1.8} /><span>Progress journal</span></Link>
        </nav>
        <p className="eyebrow mt-7 px-3">Five Groomly apps</p>
        <nav aria-label="Groomly applications" className="mt-2 flex flex-col gap-1">
          {groomlyApps.map((app) => { const active = pathname === `/dashboard/apps/${app.id}`; return <Link key={app.id} href={`/dashboard/apps/${app.id}`} aria-current={active ? 'page' : undefined} className={`flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm transition-colors ${active ? 'bg-secondary font-semibold text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}><AppIcon id={app.id} name={app.name} size={30} theme={theme} /><span className="truncate">{app.name.replace('Groomly ', '')}</span></Link>})}
        </nav>
        <div className="mt-auto rounded-2xl bg-secondary p-4"><div className="flex items-center gap-2 text-xs font-semibold"><span className="size-2 rounded-full bg-[#71937b]" /> Local-only workspace</div><p className="mt-2 text-xs leading-5 text-muted-foreground">Your profile, routines and scans stay in this browser. They are not synced or protected by an online account.</p><Link href="/privacy" className="mt-3 inline-flex items-center gap-1 text-xs font-medium underline underline-offset-4">Privacy notes</Link></div>
        <p className="mt-4 px-2 text-[10px] text-muted-foreground">Groomly · Khoding Technologies</p>
      </aside>
      <div className="min-h-dvh lg:pl-[248px]">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur-sm md:px-8">
          <BrandLogo />
          <p className="hidden text-xs text-muted-foreground lg:block">Your growth. Your routine. Your confidence.</p>
          <div className="ml-auto flex items-center gap-2"><span className="hidden items-center gap-2 rounded-full border border-border px-3 py-1.5 text-[11px] text-muted-foreground sm:inline-flex"><span className="size-1.5 rounded-full bg-[#71937b]" /> This device</span><Link href="/dashboard/account" aria-label="Local profile settings" title="Local profile" className="focus-ring grid size-10 place-items-center rounded-full border border-border bg-card transition-colors hover:bg-muted"><UserRound size={16} /></Link><button type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} className="focus-ring grid size-10 place-items-center rounded-full border border-border bg-card transition-colors hover:bg-muted">{theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}</button></div>
        </header>
        <main className="mx-auto min-h-[calc(100dvh-123px)] w-full max-w-6xl overflow-y-auto overscroll-contain px-4 pb-24 pt-4 sm:px-6 md:pt-8 lg:min-h-0 lg:overflow-visible lg:px-10 lg:pb-12">{children}</main>
      </div>
      <nav aria-label="Groomly applications" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 items-center border-t border-border bg-card/95 px-2 pb-[max(.45rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur lg:hidden">
        {groomlyApps.map((app) => { const active = pathname === `/dashboard/apps/${app.id}`; return <Link key={app.id} href={`/dashboard/apps/${app.id}`} aria-current={active ? 'page' : undefined} className={`focus-ring flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-xl text-[9px] transition-colors ${active ? 'font-semibold text-foreground' : 'text-muted-foreground hover:text-foreground'}`}><AppIcon id={app.id} size={24} theme={theme} /><span className="max-w-full truncate">{app.name.replace('Groomly ', '')}</span></Link>})}
      </nav>
    </div>
  )
}
