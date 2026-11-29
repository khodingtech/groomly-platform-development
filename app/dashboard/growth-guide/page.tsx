import type { Metadata } from 'next'
import { GrowthGuide } from '@/components/groomly/growth-guide'

export const metadata: Metadata = {
  title: 'Growth Guide',
  description: 'Practical hair and beard care guides inside Groomly.',
}

export default function GrowthGuidePage() {
  return <GrowthGuide />
}
