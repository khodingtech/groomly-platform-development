'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import useSWR from 'swr'
import { ArrowUpRight, Clock3, ScanFace, Sun, Moon } from 'lucide-react'
import { getTheme, setTheme } from '@/lib/local/database'

const navigation = [
  { href: '/dashboard', label: 'Start', icon: ScanFace },
  { href: '/dashboard/scan', label: 'Scan', icon: ScanFace },
  { href: '/dashboard/progress', label: 'Progress', icon: Clock3 },
]

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { data: theme = 'light', mutate } = useSWR('groomly-theme', getTheme)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined)
    }
  }, [])

  async function toggleTheme() {
    const nextTheme = theme === 'dark' ? 'light' : 'dark'
    await setTheme(nextTheme)
    await mutate(nextTheme, { revalidate: false })
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[248px] flex-col border-r border-border bg-card px-5 py-6 lg:flex">
        <Link href="/" className="flex items-center gap-2.5"><span className="brand-mark">g</span><span className="text-lg font-semibold tracking-tight">groomly<span className="text-[#789a84]">.</span></span></Link>
        <p className="eyebrow mt-12 px-3">Your private journal</p>
        <nav aria-label="Groomly sections" className="mt-3 flex flex-col gap-1">
          {navigation.map(({ href, label, icon: Icon }) => {
            const active = href === '/dashboard' ? pathname === href : pathname.startsWith(href)
            return <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors ${active ? 'bg-secondary font-semibold text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}><Icon size={17} strokeWidth={1.8} /><span>{label}</span></Link>
          })}
        </nav>
        <div className="mt-auto rounded-2xl bg-secondary p-4"><div className="flex items-center gap-2 text-xs font-semibold"><span className="size-2 rounded-full bg-[#71937b]" /> On-device mode</div><p className="mt-2 text-xs leading-5 text-muted-foreground">Your scans stay in this browser. Nothing is synced.</p><Link href="/privacy" className="mt-3 inline-flex items-center gap-1 text-xs font-medium">Privacy notes <ArrowUpRight size={13} /></Link></div>
        <p className="mt-4 px-2 text-[10px] text-muted-foreground">Groomly v0.1.0 · Khoding Technologies</p>
      </aside>
      <div className="min-h-screen lg:pl-[248px]">
        <header className="sticky top-0 z-10 flex h-[68px] items-center justify-between border-b border-border bg-background/95 px-5 backdrop-blur-sm md:px-8">
          <Link href="/" aria-label="Groomly home" className="flex items-center gap-2.5 lg:hidden"><span className="brand-mark">g</span><span className="font-semibold tracking-tight">groomly.</span></Link>
          <p className="hidden text-xs text-muted-foreground lg:block">Your growth. Your routine. Your confidence.</p>
          <div className="ml-auto flex items-center gap-2"><span className="hidden items-center gap-2 rounded-full border border-border px-3 py-1.5 text-[11px] text-muted-foreground sm:inline-flex"><span className="size-1.5 rounded-full bg-[#71937b]" /> Local only</span><button type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} className="focus-ring grid size-10 place-items-center rounded-full border border-border bg-card transition-colors hover:bg-muted">{theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}</button></div>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 md:pt-8 lg:px-10 lg:pb-12">{children}</main>
      </div>
      <nav aria-label="Mobile sections" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-border bg-card/95 px-2 pb-[max(.45rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur lg:hidden">
        {navigation.map(({ href, label, icon: Icon }) => {
          const active = href === '/dashboard' ? pathname === href : pathname.startsWith(href)
          return <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={`focus-ring flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-xl text-[10px] ${active ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}><Icon size={19} strokeWidth={active ? 2.2 : 1.8} /><span>{label}</span></Link>
        })}
      </nav>
    </div>
  )
}
