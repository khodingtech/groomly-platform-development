import Link from 'next/link'
import { BrandLogo } from '@/components/groomly/brand-logo'
import { AuthForm } from '@/components/groomly/auth-form'

type AuthPageProps = { mode: 'login' | 'sign-up' }

export function AuthPage({ mode }: AuthPageProps) {
  const isSignUp = mode === 'sign-up'

  return (
    <main className="min-h-dvh bg-background px-5 py-6 text-foreground">
      <header className="mx-auto flex max-w-6xl items-center justify-between">
        <BrandLogo />
        <Link href="/" className="text-sm text-muted-foreground underline-offset-4 hover:underline">Back to Groomly</Link>
      </header>
      <section className="mx-auto grid min-h-[calc(100dvh-88px)] max-w-5xl items-center gap-10 py-8 md:grid-cols-[1fr_.85fr] md:gap-16">
        <div className="hidden md:block">
          <p className="eyebrow">Your growth. Your routine. Your confidence.</p>
          <h1 className="editorial-title mt-5 max-w-lg text-6xl leading-[.98] tracking-[-.05em]">A more personal way to care.</h1>
          <p className="mt-5 max-w-md text-base leading-7 text-muted-foreground">Use a secure Groomly account to open your space. Your scans and journal still stay on this device unless you choose to export them.</p>
          <p className="mt-8 text-xs text-muted-foreground">Email and password are your account credentials. A device PIN is only an optional quick-unlock convenience.</p>
        </div>
        <div className="surface mx-auto w-full max-w-md p-6 sm:p-8">
          <p className="eyebrow">Groomly account</p>
          <h2 className="editorial-title mt-3 text-3xl">{isSignUp ? 'Create your account.' : 'Welcome back.'}</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{isSignUp ? 'A few details to get started.' : 'Sign in with your email and password.'}</p>
          <AuthForm mode={mode} />
        </div>
      </section>
    </main>
  )
}
