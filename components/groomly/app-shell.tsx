'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { BrandLogo } from '@/components/groomly/brand-logo'
import { usePathname, useRouter } from 'next/navigation'
import useSWR from 'swr'
import { ArrowUpRight, ChartNoAxesColumnIncreasing, House, LogOut, ScanFace, Sun, Moon, UserRound, Grid2X2 } from 'lucide-react'
import { AppIcon } from '@/components/groomly/app-icon'
import { groomlyApps } from '@/lib/groomly/apps'
import { getTheme, setTheme } from '@/lib/local/database'
import { createClient } from '@/lib/supabase/client'

const navigation = [
  { href: '/dashboard', label: 'Home', icon: House },
  { href: '/dashboard#apps', label: 'Apps', icon: Grid2X2 },
  { href: '/dashboard/scan', label: 'Scan', icon: ScanFace },
  { href: '/dashboard/progress', label: 'Journal', icon: ChartNoAxesColumnIncreasing },
  { href: '/dashboard/account', label: 'Account', icon: UserRound },
]

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const isScanner = pathname.startsWith('/dashboard/scan')
  const { data: theme = 'light', mutate } = useSWR('groomly-theme', getTheme)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  async function toggleTheme() {
    const nextTheme = theme === 'dark' ? 'light' : 'dark'
    await setTheme(nextTheme)
    await mutate(nextTheme, { revalidate: false })
  }

  async function signOut() {
    await createClient().auth.signOut()
    router.replace('/auth/login')
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[248px] flex-col overflow-y-auto border-r border-border bg-card px-5 py-6 lg:flex">
        <BrandLogo large />
        <p className="eyebrow mt-12 px-3">Your Groomly apps</p>
        <nav aria-label="Groomly sections" className="mt-3 flex flex-col gap-1">
          {navigation.map(({ href, label, icon: Icon }) => {
            const active = href === '/dashboard#apps' ? false : href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(href)
            return <Link key={href} href={href} aria-current={active && href !== '/dashboard#apps' ? 'page' : undefined} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors ${active ? 'bg-secondary font-semibold text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}><Icon size={17} strokeWidth={1.8} /><span>{label}</span></Link>
          })}
        </nav>
        <p className="eyebrow mt-7 px-3">All 17 apps</p>
        <nav aria-label="Groomly applications" className="mt-2 flex max-h-[38vh] flex-col gap-1 overflow-y-auto pr-1">
          {groomlyApps.map((app) => {
            const active = pathname === `/dashboard/apps/${app.id}`
            return <Link key={app.id} href={`/dashboard/apps/${app.id}`} aria-current={active ? 'page' : undefined} className={`flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-xs transition-colors ${active ? 'bg-secondary font-semibold text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}><AppIcon id={app.id} name={app.name} size={25} theme={theme} /><span className="truncate">{app.name}</span></Link>
          })}
        </nav>
        <div className="mt-auto rounded-2xl bg-secondary p-4"><div className="flex items-center gap-2 text-xs font-semibold"><span className="size-2 rounded-full bg-[#71937b]" /> On-device mode</div><p className="mt-2 text-xs leading-5 text-muted-foreground">Your profile, routines, notes and scans stay in this browser. Nothing is synced.</p><Link href="/privacy" className="mt-3 inline-flex items-center gap-1 text-xs font-medium">Privacy notes <ArrowUpRight size={13} /></Link></div>
        <p className="mt-4 px-2 text-[10px] text-muted-foreground">Groomly v0.1.0 · Khoding Technologies</p>
      </aside>
      <div className="min-h-screen lg:pl-[248px]">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur-sm md:px-8">
          <BrandLogo />
          <p className="hidden text-xs text-muted-foreground lg:block">Your growth. Your routine. Your confidence.</p>
          <div className="ml-auto flex items-center gap-2"><span className="hidden items-center gap-2 rounded-full border border-border px-3 py-1.5 text-[11px] text-muted-foreground sm:inline-flex"><span className="size-1.5 rounded-full bg-[#71937b]" /> Local only</span><button type="button" onClick={signOut} aria-label="Sign out of Groomly" title="Sign out" className="focus-ring grid size-10 place-items-center rounded-full border border-border bg-card transition-colors hover:bg-muted"><LogOut size={16} /></button><button type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} className="focus-ring grid size-10 place-items-center rounded-full border border-border bg-card transition-colors hover:bg-muted">{theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}</button></div>
        </header>
        <main className={`mx-auto h-[calc(100dvh-123px)] w-full max-w-6xl overflow-y-auto overscroll-contain sm:px-6 md:pt-8 lg:h-auto lg:overflow-visible lg:px-10 lg:pb-12 ${isScanner ? 'px-3 pt-2 pb-3' : 'px-4 pt-4 pb-3'}`}>{children}</main>
      </div>
      <nav aria-label="Main app navigation" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 items-center border-t border-border bg-card/95 px-3 pb-[max(.45rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur lg:hidden">
        {navigation.map(({ href, label, icon: Icon }) => {
          const active = href === '/dashboard#apps' ? false : href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(href)
          const isScanTab = href === '/dashboard/scan'
          return <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={`focus-ring flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] transition-colors ${isScanTab ? 'font-semibold text-foreground' : active ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>
            <span className={`grid size-9 place-items-center rounded-full transition-colors ${isScanTab ? active ? 'bg-primary text-primary-foreground' : 'bg-secondary text-foreground' : ''}`}><Icon size={isScanTab ? 19 : 18} strokeWidth={active ? 2.2 : 1.8} /></span>
            <span>{label}</span>
          </Link>
        })}
      </nav>
    </div>
  )
}
