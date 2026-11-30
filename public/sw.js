const CACHE = 'groomly-shell-v10'
const APP_IDS = ['intelligence', 'studio', 'care', 'market', 'connect']
const LEGACY_APP_IDS = ['hair', 'beard', 'skin', 'body-care', 'smile-care', 'nail-care', 'scent', 'style-studio', 'style-finder', 'routine', 'groomly-360', 'budget', 'market', 'connect', 'ai', 'academy', 'challenges']
const APP_ICON_IDS = ['groomly-360', 'style-studio', 'routine', 'market', 'connect']
const APP_ROUTES = ['/', '/dashboard/', '/dashboard/scan/', '/dashboard/progress/', '/dashboard/account/', '/about/', '/features/', '/privacy/', '/terms/', ...new Set([...APP_IDS, ...LEGACY_APP_IDS])].map((id) => ['/', '/dashboard/', '/dashboard/scan/', '/dashboard/progress/', '/dashboard/account/', '/about/', '/features/', '/privacy/', '/terms/'].includes(id) ? id : `/dashboard/apps/${id}/`)
const APP_LOGOS = APP_ICON_IDS.flatMap((id) => [`/groomly/apps/${id}.light.svg`, `/groomly/apps/${id}.dark.svg`])
const LOCAL_FILES = [
  ...APP_LOGOS,
  '/offline-assets.json',
  '/manifest.webmanifest',
  '/icon.svg',
  '/groomly-hero.png',
  '/groomly-official.webp',
  '/models/face_landmarker.task',
  '/models/hair_segmentation.tflite',
  '/models/mediapipe/scan-worker.js',
  '/models/mediapipe/hair-worker.js',
  '/models/mediapipe/vision_bundle.mjs',
  '/models/mediapipe/vision_wasm_module_internal.js',
  '/models/mediapipe/vision_wasm_module_internal.wasm',
  '/models/LICENSE',
  '/models/NOTICE.txt',
]

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    await cache.addAll([...APP_ROUTES, ...LOCAL_FILES])
    const response = await cache.match('/offline-assets.json')
    if (!response) throw new Error('Offline asset manifest was not cached.')
    const assets = await response.json()
    if (!Array.isArray(assets) || assets.some((asset) => typeof asset !== 'string' || !asset.startsWith('/_next/static/'))) {
      throw new Error('Offline asset manifest contains an invalid path.')
    }
    for (let index = 0; index < assets.length; index += 12) {
      await cache.addAll(assets.slice(index, index + 12))
    }
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key.startsWith('groomly-') && key !== CACHE).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()))
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  event.respondWith((async () => {
    const cached = await caches.match(request)
    if (request.mode !== 'navigate' && cached) return cached

    try {
      const response = await fetch(request)
      if (response.ok && response.type === 'basic') {
        const cache = await caches.open(CACHE)
        await cache.put(request, response.clone())
      }
      return response
    } catch {
      if (cached) return cached
      return request.mode === 'navigate' ? caches.match('/dashboard/') : Response.error()
    }
  })())
})
