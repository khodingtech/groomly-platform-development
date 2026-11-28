'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import NextImage from 'next/image'
import { ArrowLeft, ArrowRight, Camera, ImagePlus, LoaderCircle, ScanFace, RotateCcw, ShieldCheck, Sparkles, TriangleAlert } from 'lucide-react'
import { analyzeImage } from '@/lib/vision/analyze'
import { getGroomingFocus, saveScan, type GroomingFocus, type ScanRecord } from '@/lib/local/database'

function LandmarkPhoto({ scan, compact = false }: { scan: ScanRecord; compact?: boolean }) {
  const points = scan.landmarks
  const polygon = (name: string) => (scan.regions[name] ?? []).map((index) => points[index]).filter(Boolean).map(([x, y]) => `${x},${y}`).join(' ')
  return <div className={`relative overflow-hidden rounded-2xl bg-muted ${compact ? 'max-w-[280px]' : ''}`} style={{ aspectRatio: `${scan.imageWidth} / ${scan.imageHeight}` }}>
    <NextImage src={scan.imageDataUrl} alt="Your locally processed scan with facial landmark map" width={scan.imageWidth} height={scan.imageHeight} unoptimized className="absolute inset-0 size-full object-fill" />
    <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 size-full">
      <polygon points={polygon('face')} fill="none" stroke="#b5d5c0" strokeWidth=".004" vectorEffect="non-scaling-stroke" />
      <polygon points={polygon('jawline')} fill="none" stroke="#d7eadc" strokeWidth=".003" vectorEffect="non-scaling-stroke" />
      <polygon points={polygon('chin')} fill="#b5d5c0" fillOpacity=".07" stroke="#b5d5c0" strokeWidth=".002" vectorEffect="non-scaling-stroke" />
      <polygon points={polygon('forehead')} fill="#d6b18a" fillOpacity=".08" stroke="#d6b18a" strokeWidth=".0025" strokeDasharray=".01 .008" vectorEffect="non-scaling-stroke" />
      <polygon points={polygon('leftCheek')} fill="#b5d5c0" fillOpacity=".06" stroke="#b5d5c0" strokeWidth=".002" vectorEffect="non-scaling-stroke" />
      <polygon points={polygon('rightCheek')} fill="#b5d5c0" fillOpacity=".06" stroke="#b5d5c0" strokeWidth=".002" vectorEffect="non-scaling-stroke" />
      <polygon points={polygon('beard')} fill="#b5d5c0" fillOpacity=".13" stroke="#d7eadc" strokeWidth=".003" strokeDasharray=".012 .009" vectorEffect="non-scaling-stroke" />
      <polygon points={polygon('moustache')} fill="#e7c998" fillOpacity=".16" stroke="#ffe0a8" strokeWidth=".003" strokeDasharray=".009 .008" vectorEffect="non-scaling-stroke" />
      {points.map(([x, y], index) => <circle key={index} cx={x} cy={y} r=".0018" fill="#d7eadc" />)}
    </svg>
    <span className="absolute bottom-2 left-2 rounded-full bg-[#142a22]/80 px-2.5 py-1 text-[9px] font-medium text-white">{scan.landmarkCount} face landmarks · local</span>
  </div>
}

function Metric({ label, value, description }: { label: string; value: number; description: string }) {
  return <div className="rounded-2xl border border-border bg-card p-4">
    <div className="flex items-baseline justify-between gap-2"><p className="text-sm font-medium">{label}</p><span className="text-xl font-semibold tabular-nums">{Math.round(value)}<span className="text-xs text-muted-foreground">%</span></span></div>
    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-[#7c9c84] transition-[width]" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div>
    <p className="mt-2 text-[11px] leading-4 text-muted-foreground">{description}</p>
  </div>
}

export function ScanFlow() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const uploadRef = useRef<HTMLInputElement>(null)
  const [consent, setConsent] = useState(false)
  const [cameraActive, setCameraActive] = useState(false)
  const [cameraReady, setCameraReady] = useState(false)
  const [lighting, setLighting] = useState<'checking' | 'good' | 'dim' | 'bright'>('checking')
  const [step, setStep] = useState<'capture' | 'processing' | 'results'>('capture')
  const [message, setMessage] = useState('Preparing your private scan…')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(true)
  const [scan, setScan] = useState<ScanRecord | null>(null)
  const resultHeadingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (step !== 'results') return
    const frame = window.requestAnimationFrame(() => {
      window.scrollTo(0, 0)
      resultHeadingRef.current?.focus({ preventScroll: true })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [step])

  useEffect(() => {
    if (!cameraActive) return
    const timer = window.setInterval(() => {
      const video = videoRef.current
      if (!video || video.readyState < 2 || !video.videoWidth) return
      const sample = document.createElement('canvas')
      sample.width = 24
      sample.height = 24
      const context = sample.getContext('2d', { willReadFrequently: true })
      if (!context) return
      context.drawImage(video, 0, 0, 24, 24)
      const pixels = context.getImageData(0, 0, 24, 24).data
      let brightness = 0
      for (let i = 0; i < pixels.length; i += 4) brightness += (pixels[i] * .2126 + pixels[i + 1] * .7152 + pixels[i + 2] * .0722)
      const mean = brightness / (pixels.length / 4)
      setLighting(mean < 62 ? 'dim' : mean > 206 ? 'bright' : 'good')
    }, 1200)
    return () => window.clearInterval(timer)
  }, [cameraActive])

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
  }, [])

  async function startCamera() {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera access is not available in this browser. Choose a photo instead.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'user' }, width: { ideal: 1280 }, height: { ideal: 960 } } })
      streamRef.current = stream
      const video = videoRef.current
      if (!video) throw new Error('Camera preview is unavailable.')
      video.srcObject = stream
      await video.play()
      if (video.readyState < 2 || !video.videoWidth) {
        await new Promise<void>((resolve, reject) => {
          const timeout = window.setTimeout(() => reject(new Error('Camera preview did not start.')), 8000)
          video.addEventListener('loadeddata', () => { window.clearTimeout(timeout); resolve() }, { once: true })
        })
      }
      setCameraReady(true)
      setCameraActive(true)
    } catch {
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
      setCameraReady(false)
      setCameraActive(false)
      setError('Camera permission was denied or no front camera is available. You can still choose a photo from this device.')
    }
  }

  function stopCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setCameraActive(false)
    setCameraReady(false)
    setLighting('checking')
  }

  async function runAnalysis(source: CanvasImageSource) {
    if (!consent) return
    setError('')
    stopCamera()
    setStep('processing')
    setMessage('Preparing on-device image analysis…')
    let result
    try {
      let focus: GroomingFocus = 'general'
      try {
        focus = await getGroomingFocus()
      } catch {
        focus = 'general'
      }
      result = await analyzeImage(source, setMessage, focus)
    } catch (cause) {
      setStep('capture')
      setError(cause instanceof Error ? cause.message : 'The scan could not be completed. Try a clearer, front-facing photo.')
      return
    }
    const newScan: ScanRecord = { ...result, id: crypto.randomUUID?.() ?? `scan-${Date.now()}`, createdAt: new Date().toISOString() }
    setScan(newScan)
    try {
      await saveScan(newScan)
      setSaved(true)
    } catch {
      setSaved(false)
    }
    stopCamera()
    setStep('results')
  }

  async function captureFrame() {
    const video = videoRef.current
    if (!video || !video.videoWidth || !video.videoHeight) {
      setError('The camera is still starting. Wait a moment and try again.')
      return
    }
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height)
    await runAnalysis(canvas)
  }

  async function readUpload(file?: File) {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Choose a photo file such as JPG, PNG or WebP.')
      return
    }
    if (file.size > 20 * 1024 * 1024) {
      setError('This photo is over 20 MB. Choose a smaller image to protect your device memory.')
      return
    }
    setError('')
    const imageUrl = URL.createObjectURL(file)
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = async () => {
      try {
        if (image.naturalWidth * image.naturalHeight > 40_000_000) {
          setError('This photo is too large for safe browser processing. Choose an image under 40 megapixels.')
          return
        }
        await runAnalysis(image)
      } finally { URL.revokeObjectURL(imageUrl) }
    }
    image.onerror = () => { URL.revokeObjectURL(imageUrl); setError('This image could not be opened. Try another photo.') }
    image.src = imageUrl
  }

  const lightCopy = lighting === 'dim' ? 'A little dim — move toward a window or brighter room.' : lighting === 'bright' ? 'Very bright — avoid direct sunlight or strong backlight.' : lighting === 'good' ? 'Lighting looks comfortable.' : 'Checking camera light…'

  if (step === 'processing') return <section aria-live="polite" className="mx-auto flex min-h-[65vh] max-w-xl flex-col items-center justify-center text-center"><div className="grid size-16 place-items-center rounded-full bg-secondary text-primary"><LoaderCircle size={25} className="animate-spin" /></div><p className="eyebrow mt-6">On-device analysis</p><h1 className="editorial-title mt-3 text-4xl">A moment of focus.</h1><p className="mt-3 max-w-sm text-sm leading-6 text-muted-foreground">{message}</p><p className="mt-8 text-xs text-muted-foreground">Your image is processed in this browser. Nothing is uploaded.</p></section>

  if (step === 'results' && scan) return <section className="mx-auto max-w-5xl">
    <div className="mb-7 flex flex-wrap items-start justify-between gap-4"><div><p className="eyebrow">Scan complete · {new Date(scan.createdAt).toLocaleString()}</p><h1 ref={resultHeadingRef} tabIndex={-1} className="editorial-title mt-2 text-4xl tracking-tight outline-none md:text-5xl">Your visual notes.</h1><p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">A snapshot of visible patterns, not a diagnosis or growth measurement.</p></div><Link href="/dashboard/progress" className="button-secondary">View history <ArrowRight size={15} /></Link></div>
    {!saved && <div role="status" className="mb-5 rounded-xl border border-[#d4a766]/40 bg-[#d4a766]/10 p-3 text-sm">This result is visible now but browser storage did not save it. Check this browser’s storage settings.</div>}
    <div className="grid gap-5 lg:grid-cols-[.92fr_1.08fr]">
      <div className="surface p-3 sm:p-4"><LandmarkPhoto scan={scan} /><div className="flex flex-wrap gap-3 px-1 pb-1 pt-4 text-[10px] text-muted-foreground"><span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-[#b5d5c0]" /> Face outline</span><span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-[#d7eadc]" /> Lower-face region</span><span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-[#e7c998]" /> Upper lip</span><span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-[#d6b18a]" /> Forehead proxy</span></div></div>
      <div className="flex flex-col gap-4">
        <div className="surface p-5"><p className="eyebrow">Landmark-based estimate</p><div className="mt-2 flex items-end justify-between gap-2"><h2 className="editorial-title text-3xl">{scan.faceShape} face</h2><span className="rounded-full bg-secondary px-3 py-1 text-[10px] text-muted-foreground">{scan.landmarkCount} landmarks</span></div><p className="mt-2 text-xs leading-5 text-muted-foreground">Shape is estimated from visible face width and length ratios. Pose and camera angle can affect it.</p></div>
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2"><Metric label="Lower-face hair appearance" value={scan.beardCoverage} description="Darkness and texture estimate in the mapped beard region. Not trained segmentation." /><Metric label="Cheek-region appearance" value={scan.cheekCoverage} description="Independent texture estimate inside mapped cheek areas." /><Metric label="Patchiness proxy" value={scan.beardPatchiness} description="Variation among cheek and chin texture samples. Shadows can look like gaps; not segmentation." /><Metric label="Upper-lip contrast" value={scan.moustacheContrast} description="Relative dark-pixel contrast in the moustache region." /><Metric label="Upper forehead contrast proxy" value={scan.hairlineContrast} description="Local dark-texture heuristic in the mapped forehead region; not a scalp measurement." /><Metric label="Forehead height proxy" value={scan.foreheadExposure} description="A face-landmark ratio only; it does not locate a hairline." /><Metric label="Hairline contrast symmetry proxy" value={scan.hairlineSymmetry} description="Left/right texture similarity near the forehead. Not a verified hairline measurement." /></div>
        <div className="rounded-2xl border border-border bg-secondary/60 p-4"><div className="flex items-start gap-2.5"><Sparkles size={16} className="mt-0.5 shrink-0 text-[#658073]" /><div><p className="text-xs font-semibold">Gentle care prompts</p><ul className="mt-2 flex flex-col gap-1.5">{scan.recommendations.map((item) => <li key={item} className="text-xs leading-5 text-muted-foreground">{item}</li>)}</ul><p className="mt-2 text-[10px] leading-4 text-muted-foreground">General grooming education only. No diagnosis, medication advice or growth guarantee.</p></div></div></div>
      </div>
    </div>
    <div className="mt-6 flex flex-wrap gap-3"><button type="button" onClick={() => { setScan(null); setStep('capture'); setError('') }} className="button-primary"><RotateCcw size={15} /> Scan again</button><Link href="/dashboard" className="button-secondary">Back to start</Link></div>
  </section>

  return <section className="mx-auto max-w-4xl">
    <div className="mb-5"><Link href="/dashboard" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"><ArrowLeft size={14} /> Back to scan introduction</Link><p className="eyebrow mt-5">02 · Live face scanner</p><h1 className="editorial-title mt-2 text-4xl tracking-tight md:text-5xl">Find your light.</h1><p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">Face the camera directly, keep your expression relaxed, and remove strong backlight where possible.</p></div>
    <div className="grid gap-5 md:grid-cols-[1.2fr_.8fr]">
      <div className="surface overflow-hidden p-2.5 sm:p-3">
        <div className="relative aspect-[4/3] overflow-hidden rounded-[1rem] bg-[#17231e]">
          <video ref={videoRef} autoPlay muted playsInline aria-label="Front camera live preview" className={`absolute inset-0 size-full scale-x-[-1] object-cover ${cameraActive ? 'block' : 'hidden'}`} />
          {!cameraActive && <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center text-white/80"><span className="grid size-14 place-items-center rounded-full border border-white/15 bg-white/5"><Camera size={22} /></span><p className="mt-4 text-sm font-medium">Camera preview</p><p className="mt-1 text-xs text-white/55">Your camera opens only when you choose.</p></div>}
          {cameraActive && <><div aria-hidden="true" className="pointer-events-none absolute inset-[12%] rounded-[46%_46%_42%_42%] border border-white/55" /><div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-0 h-full border-l border-dashed border-white/20" /></>}
          {cameraActive && <div className="absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/55 px-3 py-1.5 text-[10px] text-white/90">Keep your face inside the guide</div>}
        </div>
      </div>
      <div className="flex flex-col gap-4">
        <div className="surface p-4"><div className="flex items-start gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-primary"><ShieldCheck size={17} /></span><div><p className="text-sm font-semibold">Your explicit consent</p><p className="mt-1 text-xs leading-5 text-muted-foreground">The selected image is analysed on this device and, if saved, stored in this browser only.</p></div></div><label className="mt-4 flex cursor-pointer items-start gap-3 border-t border-border pt-4 text-xs leading-5"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-0.5 size-4 accent-[#142a22]" /><span>I agree to local facial landmark and image-texture analysis. I understand this is an experimental estimate, not medical advice.</span></label></div>
        {cameraActive && <div className={`rounded-xl border p-3 text-xs ${lighting === 'good' ? 'border-[#9dbda5]/50 bg-secondary text-foreground' : 'border-border bg-card text-muted-foreground'}`} role="status">{lightCopy}</div>}
        {!cameraActive ? <button type="button" onClick={startCamera} disabled={!consent} className="button-primary w-full disabled:cursor-not-allowed disabled:opacity-45"><Camera size={16} /> Allow camera & start</button> : <button type="button" onClick={captureFrame} disabled={!consent || !cameraReady} className="button-primary w-full disabled:opacity-45"><ScanFace size={16} aria-hidden="true" /> {cameraReady ? 'Capture and analyse' : 'Preparing camera…'}</button>}
        {cameraActive && <button type="button" onClick={stopCamera} className="button-secondary w-full">Turn camera off</button>}
        <div className="relative flex items-center gap-3 text-[10px] text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">OR</div>
        <input ref={uploadRef} type="file" accept="image/jpeg,image/png,image/webp,image/*" capture="user" className="sr-only" onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; void readUpload(file) }} aria-label="Choose a photo to scan" />
        <button type="button" onClick={() => { stopCamera(); uploadRef.current?.click() }} disabled={!consent} className="button-secondary w-full disabled:opacity-45"><ImagePlus size={16} /> Choose a photo</button>
        <p className="text-center text-[10px] leading-4 text-muted-foreground">JPEG, PNG or WebP · up to 20 MB. A front-facing photo works best.</p>
      </div>
    </div>
    {error && <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-[#c47555]/35 bg-[#c47555]/10 p-3 text-xs leading-5"><TriangleAlert size={15} className="mt-0.5 shrink-0" />{error}</div>}
    <div className="mt-5 rounded-2xl bg-muted/70 p-4"><p className="text-xs font-semibold">For a more consistent comparison</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Use the same camera, distance, angle and room lighting each time. Groomly records appearance; it does not verify biological growth.</p></div>
  </section>
}

