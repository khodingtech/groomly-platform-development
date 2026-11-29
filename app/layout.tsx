import type { Metadata, Viewport } from 'next'
import './globals.css'
import { ServiceWorkerRegistration } from '@/components/groomly/service-worker-registration'
import { Analytics } from '@vercel/analytics/next'

export const metadata: Metadata = {
  title: { default: 'Groomly — Your growth. Your routine. Your confidence.', template: '%s | Groomly' },
  description: 'Groomly brings 17 personal grooming apps into one private, local-first workspace for routines, care notes, budgets, education and visual journaling.',
  applicationName: 'Groomly',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [{ url: '/groomly-official.webp', type: 'image/webp', sizes: '1237x1271' }],
    apple: [{ url: '/groomly-official.webp', type: 'image/webp', sizes: '1237x1271' }],
  },
  appleWebApp: { capable: true, title: 'Groomly', statusBarStyle: 'default' },
  robots: { index: true, follow: true },
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 5, themeColor: '#142A22' }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" suppressHydrationWarning><body><ServiceWorkerRegistration />{children}<Analytics /></body></html>
}
