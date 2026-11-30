import Image from 'next/image'
import { getGroomlyApp } from '@/lib/groomly/apps'

export function AppIcon({ id, size = 48, theme = 'light', className = '' }: { id: string; name?: string; size?: number; theme?: 'light' | 'dark'; className?: string }) {
  const iconId = getGroomlyApp(id)?.iconId ?? id
  return <Image src={`/groomly/apps/${iconId}.${theme}.svg`} alt="" aria-hidden="true" width={size} height={size} className={className} unoptimized />
}
