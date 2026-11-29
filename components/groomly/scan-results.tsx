'use client'

import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, RotateCcw, ShieldAlert, Sparkles } from 'lucide-react'
import type { ScanRecord } from '@/lib/local/database'
import type { ScanCaptureRecord } from '@/lib/scanning/types'

function Metric({ label, value, description }: { label: string; value: number; description: string }) {
  return <div className="rounded-2xl border border-border bg-card p-4">
    <div className="flex items-baseline justify-between gap-2"><p className="text-sm font-medium">{label}</p><span className="text-xl font-semibold tabular-nums">{Math.round(value)}<span className="text-xs text-muted-foreground">%</span></span></div>
    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-[#7c9c84]" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div>
    <p className="mt-2 text-[11px] leading-4 text-muted-foreground">{description}</p>
  </div>
}

function CaptureCard({ capture }: { capture: ScanCaptureRecord }) {
  const title = capture.angle === 'front' ? 'Front view' : capture.angle === 'left' ? 'Subject turned left' : 'Subject turned right'
  return <article className="rounded-xl border border-border p-3">
    <div className="mb-2 flex items-start justify-between gap-3"><div><p className="text-xs font-semibold">{title}</p><p className="mt-1 text-[10px] text-muted-foreground">Pose estimate {Math.round(capture.pose.yawDegrees)}° yaw · {capture.quality.score}/100 quality</p></div><span className="rounded-full bg-secondary px-2 py-1 text-[9px]">{capture.quality.accepted ? 'Accepted' : 'Review'}</span></div>
    <div className="relative overflow-hidden rounded-lg bg-muted" style={{ aspectRatio: `${capture.imageWidth} / ${capture.imageHeight}` }}>
      <Image src={capture.imageDataUrl} alt={`${title} scan saved locally`} width={capture.imageWidth} height={capture.imageHeight} unoptimized className="absolute inset-0 size-full object-contain" />
      {capture.headHair?.maskDataUrl && <Image src={capture.headHair.maskDataUrl} alt="Model-generated head-hair segmentation overlay" width={capture.headHair.maskWidth} height={capture.headHair.maskHeight} unoptimized className="pointer-events-none absolute inset-0 size-full object-fill" />}
      <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-0 size-full"><polygon points={[10, 338, 297, 332, 284, 251, 389, 356, 454, 397, 152, 172, 234, 93, 132, 58].map((index) => capture.landmarks3d[index]).filter(Boolean).map(([x, y]) => `${x},${y}`).join(' ')} fill="none" stroke="#f5f3ed" strokeWidth=".003" vectorEffect="non-scaling-stroke" /></svg>
    </div>
    {capture.headHair && <p className="mt-2 text-[10px] leading-4 text-muted-foreground">Head-hair mask area: {capture.headHair.coveragePercent}% of the image. Hairline estimate: {capture.headHair.hairlinePositionPercent === null ? 'not available' : `${capture.headHair.hairlinePositionPercent}% of the forehead-to-brow interval`}.</p>}
    <p className="mt-2 text-[10px] leading-4 text-muted-foreground">{capture.quality.guidance}</p>
  </article>
}

export function ScanResults({ scan, saved, onScanAgain }: { scan: ScanRecord; saved: boolean; onScanAgain: () => void }) {
  const captures = scan.captures ?? []
  const front = captures.find((capture) => capture.angle === 'front')
  const appearance = front?.facialHairAppearance
  return <section className="mx-auto max-w-5xl">
    <div className="mb-7 flex flex-wrap items-start justify-between gap-4"><div><p className="eyebrow">Scan complete · {new Date(scan.createdAt).toLocaleString()}</p><h1 tabIndex={-1} className="editorial-title mt-2 text-4xl tracking-tight outline-none md:text-5xl">Your visual notes.</h1><p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">A local visual record. These estimates are not calibrated to biological growth or clinical ground truth.</p></div><Link href="/dashboard/progress" className="button-secondary">View history <ArrowRight size={15} /></Link></div>
    {!saved && <div role="status" className="mb-5 rounded-xl border border-[#d4a766]/40 bg-[#d4a766]/10 p-3 text-sm">This result is visible now but browser storage did not save it. Check this browser&apos;s storage settings.</div>}
    <div className="grid gap-5 lg:grid-cols-[.92fr_1.08fr]">
      <div className="surface p-4"><p className="eyebrow">Three-view geometry</p><div className="mt-3 grid gap-3">{captures.map((capture) => <CaptureCard key={capture.angle} capture={capture} />)}</div><p className="mt-3 text-[10px] leading-4 text-muted-foreground">Left and right refer to the subject, not the preview. Front-camera preview mirroring is visual only; stored frames and landmark coordinates are unmirrored.</p></div>
      <div className="flex flex-col gap-4">
        <div className="surface p-5"><p className="eyebrow">Landmark geometry</p><div className="mt-2 flex items-end justify-between gap-2"><h2 className="editorial-title text-3xl">{scan.faceShape} face</h2><span className="rounded-full bg-secondary px-3 py-1 text-[10px] text-muted-foreground">{scan.landmarkCount} landmarks</span></div><p className="mt-2 text-xs leading-5 text-muted-foreground">A visible width-to-length and jaw-width ratio estimate. Facial expressions, pose and camera perspective can change it; this is not a fixed trait classification.</p>{scan.quality && <p className="mt-3 text-xs text-muted-foreground">Front-view scan quality: <strong className="text-foreground">{scan.quality.score}/100</strong> · framing, pose, landmark visibility, exposure, sharpness and stability heuristics.</p>}</div>
        {scan.headHair && <div className="surface p-5"><p className="eyebrow">Head-hair model output</p><p className="mt-2 text-sm font-semibold">MediaPipe HairSegmenter</p><p className="mt-1 text-xs leading-5 text-muted-foreground">The mask marks visible head hair in this image. It does not segment beard hair, establish density, or measure the full scalp. The hairline position is a visual estimate and may be unavailable.</p></div>}
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
          {appearance && <><Metric label="Lower-face texture proxy" value={appearance.lowerFace} description="Darkness and local texture heuristic in the mapped lower-face region. Not hair segmentation."/><Metric label="Left cheek texture proxy" value={appearance.leftCheek} description="Unvalidated pixel heuristic; lighting and hair colour can alter it."/><Metric label="Right cheek texture proxy" value={appearance.rightCheek} description="Unvalidated pixel heuristic; lighting and hair colour can alter it."/><Metric label="Chin texture proxy" value={appearance.chin} description="A relative image-texture estimate, not follicle count or density."/><Metric label="Moustache texture proxy" value={appearance.moustache} description="Upper-lip pixels only; not dedicated moustache recognition."/></>}
        </div>
        <div className="rounded-2xl border border-[#d4a766]/45 bg-[#d4a766]/10 p-4"><div className="flex items-start gap-2.5"><ShieldAlert size={16} className="mt-0.5 shrink-0 text-[#a9793d]"/><div><p className="text-xs font-semibold">Facial-hair segmentation is not available yet</p><p className="mt-2 text-xs leading-5 text-muted-foreground">No verified, commercial-use beard-specific model weights were selected. The facial-hair values above remain explicit texture proxies; no beard, moustache, sideburn, cheek, chin, jaw or neck segmentation mask is claimed.</p></div></div></div>
        <div className="rounded-2xl border border-border bg-secondary/60 p-4"><div className="flex items-start gap-2.5"><Sparkles size={16} className="mt-0.5 shrink-0 text-[#658073]"/><div><p className="text-xs font-semibold">Repeatable comparison notes</p><p className="mt-2 text-xs leading-5 text-muted-foreground">Compare captures with similar light, distance, angle, camera and grooming length. Changes in photo conditions can look like changes in hair. No follicle count, growth rate or hair-loss diagnosis is produced.</p><p className="mt-2 text-[10px] leading-4 text-muted-foreground">The crown, back and sides of the scalp are outside a frontal scan; use additional photos for those regions.</p></div></div></div>
      </div>
    </div>
    <div className="mt-6 flex flex-wrap gap-3"><button type="button" onClick={onScanAgain} className="button-primary"><RotateCcw size={15}/> Scan again</button><Link href="/dashboard" className="button-secondary">Back to start</Link></div>
  </section>
}
