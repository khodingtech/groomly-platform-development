import Link from 'next/link'
import { BrandLogo } from '@/components/groomly/brand-logo'
import { ForgotPasswordForm } from '@/components/groomly/forgot-password-form'

export default function ForgotPasswordPage() {
  return (
    <main className="min-h-dvh bg-background px-5 py-6 text-foreground">
      <header className="mx-auto flex max-w-6xl items-center justify-between"><BrandLogo /><Link href="/auth/login" className="text-sm text-muted-foreground underline-offset-4 hover:underline">Back to sign in</Link></header>
      <section className="surface mx-auto mt-[10vh] w-full max-w-md p-6 sm:p-8">
        <p className="eyebrow">Account recovery</p>
        <h1 className="editorial-title mt-3 text-3xl">Reset your password.</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">Enter your account email and we&apos;ll send a reset link if an account is registered.</p>
        <ForgotPasswordForm />
      </section>
    </main>
  )
}
