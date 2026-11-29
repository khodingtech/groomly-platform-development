'use client'

import { useMemo, type RefObject } from 'react'
import { Camera, ScanFace } from 'lucide-react'
import type { Landmark3D, ScanAngle } from '@/lib/scanning/types'

const angleLabels: Record<ScanAngle, string> = {
  front: 'Front view',
  left: 'Turn slightly left',
  right: 'Turn slightly right',
}

export function ScanLivePreview({
  videoRef,
  active,
  facing,
  angle,
  landmarks,
  meshConnections,
  guide,
  modelStatus,
}: {
  videoRef: RefObject<HTMLVideoElement | null>
  active: boolean
  facing: 'user' | 'environment'
  angle: ScanAngle
  landmarks: Landmark3D[]
  meshConnections: Array<[number, number]>
  guide: string
  modelStatus: string
}) {
  const meshPath = useMemo(() => meshConnections
    .map(([start, end]) => {
      const from = landmarks[start]
      const to = landmarks[end]
      return from && to ? `M${from.x.toFixed(4)} ${from.y.toFixed(4)}L${to.x.toFixed(4)} ${to.y.toFixed(4)}` : ''
    })
    .filter(Boolean)
    .join(' '), [landmarks, meshConnections])

  return <div className="relative aspect-[16/9] overflow-hidden rounded-[1rem] bg-[#17231e] md:aspect-[4/3]">
    <video ref={videoRef} autoPlay muted playsInline aria-label="Live camera preview for local face mesh guidance" className={`absolute inset-0 size-full object-cover ${active ? 'block' : 'hidden'} ${facing === 'user' ? 'scale-x-[-1]' : ''}`} />
    {!active && <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center text-white/80"><span className="grid size-14 place-items-center rounded-full border border-white/15 bg-white/5"><Camera size={22} /></span><p className="mt-4 text-sm font-medium">Camera preview</p><p className="mt-1 text-xs text-white/55">Your camera opens only after consent.</p></div>}
    {active && landmarks.length > 0 && <svg viewBox="0 0 1 1" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className={`pointer-events-none absolute inset-0 size-full ${facing === 'user' ? 'scale-x-[-1]' : ''}`}><path d={meshPath} fill="none" stroke="#b5d5c0" strokeOpacity=".68" strokeWidth=".0013" vectorEffect="non-scaling-stroke"/><polygon points={[10, 338, 297, 332, 284, 251, 389, 356, 454, 397, 152, 172, 234, 93, 132, 58].map((index) => landmarks[index]).filter(Boolean).map(({ x, y }) => `${x},${y}`).join(' ')} fill="rgba(181,213,192,.04)" stroke="#ffffff" strokeWidth=".002" vectorEffect="non-scaling-stroke"/></svg>}
    {active && landmarks.length === 0 && <div aria-hidden="true" className="pointer-events-none absolute inset-[12%] rounded-[46%_46%_42%_42%] border border-white/45" />}
    {active && <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2"><span className="rounded-full bg-black/55 px-3 py-1.5 text-[10px] font-medium text-white">{angleLabels[angle]}</span><span className="inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5 text-[10px] text-white"><ScanFace size={12} /> {landmarks.length ? `${landmarks.length} points` : modelStatus}</span></div>}
    {active && <div className="absolute inset-x-3 bottom-3 rounded-xl bg-black/65 px-3 py-2 text-[11px] leading-4 text-white" role="status" aria-live="polite">{guide}</div>}
  </div>
}
