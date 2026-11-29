import Image from 'next/image'

export function AppIcon({ id, name, size = 48, theme = 'light', className = '' }: { id: string; name: string; size?: number; theme?: 'light' | 'dark'; className?: string }) {
  return <Image src={`/groomly/apps/${id}.${theme}.svg`} alt={`${name} logo`} width={size} height={size} className={className} unoptimized />
}
