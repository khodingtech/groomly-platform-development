import type { Metadata, Viewport } from 'next'
import './globals.css'
import { ServiceWorkerRegistration } from '@/components/groomly/service-worker-registration'
import { Analytics } from '@vercel/analytics/next'

export const metadata: Metadata = {
  title: { default: 'Groomly — Your growth. Your routine. Your confidence.', template: '%s | Groomly' },
  description: 'A private, browser-first grooming journal with visual hair and beard care guides, personal routines, progress tracking and local scan analysis.',
  applicationName: 'Groomly',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Groomly', statusBarStyle: 'default' },
  robots: { index: true, follow: true },
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 5, themeColor: '#142A22' }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" suppressHydrationWarning><body><ServiceWorkerRegistration />{children}<Analytics /></body></html>
}
