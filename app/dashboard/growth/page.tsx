import type { Metadata } from 'next'
import { GrowthAcademy } from '@/components/groomly/growth-academy'

export const metadata: Metadata = {
  title: 'Growth Guide',
  description: 'Groomly Growth Academy: visual hair and beard care guides, personal routines and private progress tracking.',
}

export default function GrowthGuidePage() {
  return <GrowthAcademy />
}
