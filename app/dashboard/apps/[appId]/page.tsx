import { notFound, redirect } from 'next/navigation'
import { AppWorkspace } from '@/components/groomly/app-workspace'
import { getGroomlyApp, getLegacyGroomlyAppIds, groomlyApps } from '@/lib/groomly/apps'

export function generateStaticParams() {
  const ids = new Set([...groomlyApps.map(({ id }) => id), ...getLegacyGroomlyAppIds()])
  return Array.from(ids, (appId) => ({ appId }))
}

export default async function GroomlyAppPage({ params }: PageProps<'/dashboard/apps/[appId]'>) {
  const { appId } = await params
  const app = getGroomlyApp(appId)
  if (!app) notFound()
  if (appId !== app.id) redirect(`/dashboard/apps/${app.id}`)
  return <AppWorkspace app={app} />
}
