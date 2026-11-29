import { AppShell } from '@/components/groomly/app-shell'
import { DashboardAuthGate } from '@/components/groomly/dashboard-auth-gate'

export default function DashboardLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <DashboardAuthGate><AppShell>{children}</AppShell></DashboardAuthGate>
}
