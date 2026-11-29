'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Camera, Check, ImagePlus, LoaderCircle, RotateCcw, TriangleAlert } from 'lucide-react'
import { analyzeImage } from '@/lib/vision/analyze'
import { getGroomingFocus, saveScan, type GroomingFocus, type ScanRecord } from '@/lib/local/database'
import { BrowserScanEngine } from '@/lib/scanning/engine-client'
import { calculateLandmarkStability, estimateFacePose, evaluateScanQuality } from '@/lib/scanning/quality'
import type { Landmark3D, ScanAngle, ScanCaptureRecord, ScanQualityReport } from '@/lib/scanning/types'
import { ScanLivePreview } from '@/components/groomly/scan-live-preview'
import { ScanResults } from '@/components/groomly/scan-results'

type AnalysisData = Omit<ScanRecord, 'id' | 'createdAt' | 'captures'>
const scanAngles: ScanAngle[] = ['front', 'left', 'right']
const angleLabels: Record<ScanAngle, string> = { front: 'Front', left: 'Turn left', right: 'Turn right' }

function cameraErrorMessage(error: unknown) {
  if (error instanceof DOMException && error.name === 'NotAllowedError') return 'Camera permission was denied. Allow camera access in browser settings, or choose a photo for this view.'
  if (error instanceof DOMException && error.name === 'NotFoundError') return 'No camera was found. You can still choose a photo for each scan view.'
  if (error instanceof DOMException && error.name === 'NotReadableError') return 'The camera is in use by another app. Close it and try again, or choose a photo.'
  return error instanceof Error ? error.message : 'Camera access is not available. Choose a photo for this view instead.'
}

export function ScanFlow() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const uploadRef = useRef<HTMLInputElement>(null)
  const engineRef = useRef<BrowserScanEngine | null>(null)
  const historyRef = useRef<Landmark3D[][]>([])
  const frontAnalysisRef = useRef<AnalysisData | null>(null)
  const scanGenerationRef = useRef(0)
  const [consent, setConsent] = useState(false)
  const [cameraActive, setCameraActive] = useState(false)
  const [cameraReady, setCameraReady] = useState(false)
  const [cameraFacing, setCameraFacing] = useState<'user' | 'environment'>('user')
  const [modelStatus, setModelStatus] = useState('Local models are cached during first setup.')
  const [landmarks, setLandmarks] = useState<Landmark3D[]>([])
  const [meshConnections, setMeshConnections] = useState<Array<[number, number]>>([])
  const [quality, setQuality] = useState<ScanQualityReport | null>(null)
  const [guide, setGuide] = useState('Centre your face in the guide to begin.')
  const [angleIndex, setAngleIndex] = useState(0)
  const [captures, setCaptures] = useState<ScanCaptureRecord[]>([])
  const [step, setStep] = useState<'capture' | 'processing' | 'results'>('capture')
  const [message, setMessage] = useState('Preparing local models…')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(true)
  const [scan, setScan] = useState<ScanRecord | null>(null)
  const currentAngle = scanAngles[angleIndex]

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
      engineRef.current?.dispose()
      engineRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!cameraActive || !cameraReady || step !== 'capture') return
    let running = true
    let inFlight = false
    let lastFrameAt = 0
    let frameId = 0
    const engine = engineRef.current

    const updateFrame = async (timestamp: number) => {
      if (!running) return
      const video = videoRef.current
      if (video && video.readyState >= 2 && video.videoWidth > 0 && timestamp - lastFrameAt >= 280 && !inFlight && engine) {
        inFlight = true
        lastFrameAt = timestamp
        try {
          const scale = Math.min(1, 512 / Math.max(video.videoWidth, video.videoHeight))
          const canvas = document.createElement('canvas')
          canvas.width = Math.max(1, Math.round(video.videoWidth * scale))
          canvas.height = Math.max(1, Math.round(video.videoHeight * scale))
          const context = canvas.getContext('2d', { willReadFrequently: true })
          if (!context) throw new Error('The camera frame could not be read on this device.')
          context.drawImage(video, 0, 0, canvas.width, canvas.height)
          const imageData = context.getImageData(0, 0, canvas.width, canvas.height)
          const bitmap = await createImageBitmap(canvas)
          const result = await engine.detectFrame(bitmap, timestamp)
          if (running) {
            const nextHistory = [...historyRef.current, result.landmarks].slice(-6)
            historyRef.current = nextHistory
            setLandmarks(result.landmarks)
            const stabilityScore = calculateLandmarkStability(nextHistory)
            const pose = estimateFacePose(result.landmarks, result.facialTransformationMatrix)
            const nextQuality = evaluateScanQuality({ landmarks: result.landmarks, imageData, angle: currentAngle, pose, stabilityScore })
            setQuality(nextQuality)
            setGuide(nextQuality.guidance)
            setModelStatus('Local face mesh ready')
          }
        } catch (cause) {
          if (running) {
            setLandmarks([])
            setQuality(null)
            setGuide(cause instanceof Error ? cause.message : 'Keep your full face visible and try again.')
          }
        } finally {
          inFlight = false
        }
      }
      if (running) frameId = window.requestAnimationFrame(updateFrame)
    }

    frameId = window.requestAnimationFrame(updateFrame)
    return () => {
      running = false
      window.cancelAnimationFrame(frameId)
    }
  }, [cameraActive, cameraReady, currentAngle, step])

  function getEngine() {
    if (!engineRef.current) {
      engineRef.current = new BrowserScanEngine(
        (status) => setModelStatus(status),
        (connections) => setMeshConnections(connections),
      )
    }
    return engineRef.current
  }

  function releaseCamera(disposeEngine = true) {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    if (disposeEngine) {
      engineRef.current?.dispose()
      engineRef.current = null
    }
  }

  function setCameraCaptureEnabled(enabled: boolean) {
    streamRef.current?.getVideoTracks().forEach((track) => { track.enabled = enabled })
  }

  function stopCamera() {
    releaseCamera()
    setCameraActive(false)
    setCameraReady(false)
    setLandmarks([])
    setQuality(null)
    setModelStatus('Local models are cached during first setup.')
  }

  async function startCamera(facing: 'user' | 'environment' = cameraFacing) {
    const operationId = scanGenerationRef.current
    setError('')
    setCameraReady(false)
    releaseCamera(false)
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('This browser does not support camera access. Choose a photo for each view.')
      setCameraActive(false)
      return
    }
    try {
      const facingMode = facing === 'environment' ? { exact: 'environment' as const } : { ideal: 'user' as const }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode, width: { ideal: 1280 }, height: { ideal: 960 } },
      })
      if (operationId !== scanGenerationRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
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
      setCameraFacing(facing)
      setCameraActive(true)
      setModelStatus('Loading local face landmarks and mesh…')
      await getEngine().initialize()
      if (operationId !== scanGenerationRef.current) return
      setCameraReady(true)
      historyRef.current = []
      setGuide('Centre your face in the guide and hold still.')
    } catch (cause) {
      if (operationId !== scanGenerationRef.current) return
      releaseCamera()
      setCameraActive(false)
      setCameraReady(false)
      setError(cameraErrorMessage(cause))
    }
  }

  async function completeCapture(source: CanvasImageSource, angle: ScanAngle, stabilityScore?: number) {
    if (!consent) return
    const operationId = scanGenerationRef.current
    setCameraCaptureEnabled(false)
    setError('')
    setStep('processing')
    setMessage(`Checking the ${angleLabels[angle].toLowerCase()} view on this device…`)
    let result: AnalysisData
    try {
      let focus: GroomingFocus = 'general'
      try { focus = await getGroomingFocus() } catch { focus = 'general' }
      result = await analyzeImage(source, setMessage, focus, getEngine(), angle, stabilityScore)
    } catch (cause) {
      if (operationId !== scanGenerationRef.current) return
      setCameraCaptureEnabled(true)
      setStep('capture')
      setError(cause instanceof Error ? cause.message : 'The scan could not be completed. Try a clear, well-lit photo.')
      return
    }
    if (operationId !== scanGenerationRef.current) return

    if (!result.quality?.accepted) {
      setLandmarks(result.landmarks3d?.map(([x, y, z]) => ({ x, y, z })) ?? [])
      setModelStatus(`Face Landmarker returned ${result.landmarkCount} points; ${result.headHair ? 'head-hair mask returned' : 'head-hair mask unavailable'}.`)
      setQuality(result.quality ?? null)
      setCameraCaptureEnabled(true)
      setGuide(result.quality?.guidance ?? 'Adjust the photo and try again.')
      setStep('capture')
      setError(result.quality?.guidance ?? 'This view did not meet scan-quality requirements.')
      return
    }

    const capture: ScanCaptureRecord = {
      angle,
      capturedAt: new Date().toISOString(),
      imageDataUrl: result.imageDataUrl,
      imageWidth: result.imageWidth,
      imageHeight: result.imageHeight,
      landmarks3d: result.landmarks3d?.map(([x, y, z]) => [x, y, z]) ?? [],
      facialTransformationMatrix: result.facialTransformationMatrix ?? null,
      blendshapes: result.blendshapes ?? [],
      pose: result.pose ?? { yawDegrees: 0, pitchDegrees: 0, rollDegrees: 0, source: 'landmark-proxy' },
      quality: result.quality,
      headHair: result.headHair ?? null,
      facialHairAppearance: result.facialHairAppearance ?? { lowerFace: 0, leftCheek: 0, rightCheek: 0, chin: 0, moustache: 0, label: 'unvalidated-image-texture-proxy' },
    }
    const nextCaptures = [...captures, capture]
    setCaptures(nextCaptures)
    if (angle === 'front') frontAnalysisRef.current = result

    const nextIndex = angleIndex + 1
    if (nextIndex < scanAngles.length) {
      setCameraCaptureEnabled(true)
      setAngleIndex(nextIndex)
      setQuality(null)
      setLandmarks([])
      historyRef.current = []
      setGuide(`Now capture the ${angleLabels[scanAngles[nextIndex]].toLowerCase()} view.`)
      setStep('capture')
      return
    }

    const front = frontAnalysisRef.current
    if (!front) {
      setCameraCaptureEnabled(true)
      setStep('capture')
      setError('The front view is missing. Retake the scan from the front view.')
      return
    }
    const completedScan: ScanRecord = {
      ...front,
      id: crypto.randomUUID?.() ?? `scan-${Date.now()}`,
      createdAt: new Date().toISOString(),
      captures: nextCaptures,
    }
    setScan(completedScan)
    try {
      await saveScan(completedScan)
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
    if (!quality?.accepted) {
      setError(quality?.guidance ?? 'Wait until the face mesh and scan-quality checks are ready.')
      return
    }
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) {
      setError('This browser could not read the camera frame. Choose a photo instead.')
      return
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    await completeCapture(canvas, currentAngle, quality.factors.stability ?? undefined)
  }

  async function readUpload(file?: File) {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Choose a photo file such as JPG, PNG or WebP.')
      return
    }
    if (file.size > 20 * 1024 * 1024) {
      setError('This photo is over 20 MB. Choose a smaller image to protect device memory.')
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
        await completeCapture(image, currentAngle)
      } finally { URL.revokeObjectURL(imageUrl) }
    }
    image.onerror = () => { URL.revokeObjectURL(imageUrl); setError('This image could not be opened. Try another photo.') }
    image.src = imageUrl
  }

  function retakePrevious() {
    const previousIndex = captures.length - 1
    const previous = captures[previousIndex]
    if (!previous) return
    setCaptures(captures.slice(0, -1))
    setAngleIndex(previousIndex)
    if (previous.angle === 'front') frontAnalysisRef.current = null
    setQuality(null)
    setError('Retake the selected view. Previous captures remain only in this page until the full scan is saved.')
    setStep('capture')
  }

  function cancelScan() {
    scanGenerationRef.current += 1
    stopCamera()
    setCaptures([])
    setAngleIndex(0)
    setScan(null)
    frontAnalysisRef.current = null
    historyRef.current = []
    setError('Scan cancelled. No capture from this session was saved.')
    setStep('capture')
  }

  if (step === 'processing') return <section aria-live="polite" className="mx-auto flex min-h-[65vh] max-w-xl flex-col items-center justify-center text-center"><div className="grid size-16 place-items-center rounded-full bg-secondary text-primary"><LoaderCircle size={25} className="animate-spin" /></div><p className="eyebrow mt-6">Local scan · view {Math.min(angleIndex + 1, scanAngles.length)} of {scanAngles.length}</p><h1 className="editorial-title mt-3 text-4xl">A moment of focus.</h1><p className="mt-3 max-w-sm text-sm leading-6 text-muted-foreground">{message}</p><p className="mt-8 text-xs text-muted-foreground">Images and measurements stay in this browser. No scan is uploaded.</p><button type="button" onClick={cancelScan} className="button-secondary mt-6">Cancel and discard captures</button></section>

  if (step === 'results' && scan) return <ScanResults scan={scan} saved={saved} onScanAgain={() => { setScan(null); setCaptures([]); setAngleIndex(0); frontAnalysisRef.current = null; setStep('capture'); setError('') }} />

  return <section className="mx-auto max-w-5xl">
    <div className="mb-3">
      <Link href="/dashboard" className="mb-2 hidden items-center gap-1.5 text-xs text-muted-foreground sm:inline-flex"><ArrowLeft size={14} /> Back home</Link>
      <p className="eyebrow hidden sm:block">Guided local scanner</p>
      <h1 className="editorial-title text-2xl tracking-tight sm:mt-2 sm:text-4xl md:text-5xl">Find your light.</h1>
      <p className="mt-1 hidden max-w-xl text-sm leading-6 text-muted-foreground sm:block">Capture front, subject-left and subject-right views. Each photo must pass on-device framing, pose, exposure, sharpness and stability checks before the scan advances.</p>
    </div>
    <ol aria-label="Three-view scan progress" className="mb-3 grid grid-cols-3 gap-1.5 sm:mb-4 sm:gap-2">{scanAngles.map((angle, index) => <li key={angle} aria-current={index === angleIndex ? 'step' : undefined} className={`flex min-h-9 items-center gap-1.5 rounded-xl border px-2 text-[10px] sm:min-h-10 sm:gap-2 sm:px-3 sm:text-[11px] ${index < captures.length ? 'border-[#9dbda5] bg-secondary text-foreground' : index === angleIndex ? 'border-primary bg-card font-semibold' : 'border-border text-muted-foreground'}`}><span className="grid size-5 shrink-0 place-items-center rounded-full bg-muted text-[9px]">{index < captures.length ? <Check size={12} /> : index + 1}</span>{angleLabels[angle]}</li>)}</ol>
    <div className="grid gap-3 md:grid-cols-[1.2fr_.8fr] md:gap-5">
      <div className="surface overflow-hidden p-2 sm:p-3"><ScanLivePreview videoRef={videoRef} active={cameraActive} facing={cameraFacing} angle={currentAngle} landmarks={landmarks} meshConnections={meshConnections} guide={cameraActive ? guide : 'Choose camera or upload a photo for this view.'} modelStatus={modelStatus} /><div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1"><span className="hidden text-[10px] text-muted-foreground md:block">Live mesh uses local 3D landmarks; preview mirroring does not change stored orientation.</span>{cameraActive && <button type="button" onClick={() => void startCamera(cameraFacing === 'user' ? 'environment' : 'user')} className="button-secondary min-h-8 px-3 text-[10px]">Switch to {cameraFacing === 'user' ? 'rear' : 'front'} camera</button>}</div></div>
      <div className="flex flex-col gap-2.5 sm:gap-3">
        <div className="surface p-2.5 sm:p-4">
          <label className="flex cursor-pointer items-start gap-2 text-[10px] leading-4 sm:text-xs sm:leading-5"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[#142a22]"/><span><span className="font-semibold">Consent required.</span> I agree to local face analysis and understand results are experimental, not medical advice.</span></label>
          <details className="mt-1.5 border-t border-border pt-1.5 text-[10px] leading-4 text-muted-foreground"><summary className="cursor-pointer font-medium text-foreground">Privacy & scan limits</summary><p className="mt-1">Face geometry and head-hair segmentation run locally. Facial-hair values are experimental image-texture proxies, not a beard segmentation model. First setup downloads about 19.7 MB of local model/runtime files; once cached, scans can work offline. Your photos never leave this device.</p></details>
        </div>
        {cameraActive && <div className={`rounded-xl border p-2.5 text-[10px] leading-4 sm:p-3 sm:text-xs ${quality?.accepted ? 'border-[#9dbda5]/50 bg-secondary text-foreground' : 'border-border bg-card text-muted-foreground'}`} role="status"><span className="font-semibold">{quality ? `Scan quality ${quality.score}/100` : 'Checking frame'}:</span> {guide}{quality && <span className="mt-1 block">Framing {quality.factors.framing} · pose {quality.factors.pose} · mesh visibility {quality.factors.visibility ?? 'n/a'} · light {quality.factors.lighting} · sharpness {quality.factors.sharpness} · stability {quality.factors.stability ?? 'n/a'}</span>}</div>}
        <div className="grid grid-cols-2 gap-2 md:flex md:flex-col md:gap-3">
          {!cameraActive ? <button type="button" onClick={() => void startCamera('user')} disabled={!consent} className="button-primary w-full px-2 text-[11px] disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"><Camera size={15}/> Allow camera</button> : <button type="button" onClick={() => void captureFrame()} disabled={!consent || !cameraReady || !quality?.accepted} className="button-primary w-full px-2 text-[11px] disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"><Camera size={15}/> {cameraReady ? 'Capture view' : 'Loading model…'}</button>}
          <input ref={uploadRef} type="file" accept="image/jpeg,image/png,image/webp,image/*" capture="user" className="sr-only" onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; void readUpload(file) }} aria-label={`Choose a photo for the ${angleLabels[currentAngle].toLowerCase()} view`}/>
          <button type="button" onClick={() => { if (cameraActive) stopCamera(); uploadRef.current?.click() }} disabled={!consent} className="button-secondary w-full px-2 text-[11px] disabled:opacity-45 sm:text-sm"><ImagePlus size={15}/> Choose photo</button>
          {cameraActive && <button type="button" onClick={stopCamera} className="button-secondary col-span-2 w-full md:col-span-1">Turn camera off</button>}
        </div>
        <p className="hidden text-center text-[10px] leading-4 text-muted-foreground sm:block">JPEG, PNG or WebP · up to 20 MB · each upload is checked against the active angle.</p>
        {captures.length > 0 && <button type="button" onClick={retakePrevious} className="button-secondary w-full"><RotateCcw size={14}/> Retake previous view</button>}
        <button type="button" onClick={cancelScan} className="min-h-8 text-[10px] text-muted-foreground underline">Cancel scan and discard captures</button>
      </div>
    </div>
    {quality && !cameraActive && <div role="status" className="mt-3 rounded-xl border border-border bg-card p-3 text-xs leading-5"><p className="font-semibold">View not accepted · quality {quality.score}/100</p><p className="mt-1">{guide}</p><p className="mt-1 text-[10px] text-muted-foreground">{modelStatus} · no result was saved. Adjust the image or choose another view.</p></div>}
    {error && <div role="alert" className="mt-3 flex items-start gap-2 rounded-xl border border-[#c47555]/35 bg-[#c47555]/10 p-3 text-xs leading-5"><TriangleAlert size={15} className="mt-0.5 shrink-0"/>{error}</div>}
    {captures.length > 0 && <div className="mt-4 rounded-2xl bg-muted/70 p-3 sm:p-4"><p className="text-xs font-semibold">Captured this session · {captures.length} of {scanAngles.length}</p><div className="mt-2 flex flex-wrap gap-2">{captures.map((capture) => <span key={capture.angle} className="rounded-full border border-border bg-card px-3 py-1.5 text-[10px]">{angleLabels[capture.angle]} · {capture.landmarks3d.length} points · {capture.headHair ? 'head-hair mask' : 'mask unavailable'} · quality {capture.quality.score}/100</span>)}</div><p className="mt-2 text-[10px] leading-4 text-muted-foreground">Captures stay in page memory until all views pass and the scan is saved. Cancel discards this session.</p></div>}
    <details className="mt-4 hidden rounded-2xl border border-border bg-secondary/40 p-4 md:block"><summary className="cursor-pointer text-xs font-semibold">Model and quality limits</summary><p className="mt-2 text-xs leading-5 text-muted-foreground">Head-hair segmentation marks visible head hair only. It does not assess the crown, back or entire scalp from a frontal photo. Scan quality thresholds are transparent heuristics and have not been clinically or demographically calibrated.</p></details>
  </section>
}
