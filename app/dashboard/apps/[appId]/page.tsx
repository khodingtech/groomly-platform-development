import { notFound } from 'next/navigation'
import { AppWorkspace } from '@/components/groomly/app-workspace'
import { getGroomlyApp, groomlyApps } from '@/lib/groomly/apps'

export function generateStaticParams() {
  return groomlyApps.map(({ id }) => ({ appId: id }))
}

export default async function GroomlyAppPage({ params }: PageProps<'/dashboard/apps/[appId]'>) {
  const { appId } = await params
  const app = getGroomlyApp(appId)
  if (!app) notFound()
  return <AppWorkspace app={app} />
}
