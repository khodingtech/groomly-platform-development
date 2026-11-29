const CACHE = 'groomly-shell-v7'
const APP_ROUTES = ['/', '/dashboard/', '/dashboard/scan/', '/dashboard/progress/', '/dashboard/growth/', '/about/', '/features/', '/privacy/', '/terms/']
const LOCAL_FILES = [
  '/offline-assets.json',
  '/manifest.webmanifest',
  '/icon.svg',
  '/groomly-hero.png',
  '/groomly-official.webp',
  '/models/mediapipe/landmark-worker.js',
  '/models/mediapipe/vision_bundle.mjs',
  '/models/mediapipe/vision_wasm_module_internal.js',
  '/models/mediapipe/vision_wasm_module_internal.wasm',
  '/models/face_landmarker.task',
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

    let response
    try {
      response = await fetch(request)
    } catch {
      if (cached) return cached
      if (request.mode === 'navigate') {
        return (await caches.match('/dashboard/')) ?? offlineResponse()
      }
      return offlineResponse()
    }

    if (response.ok && response.type === 'basic') {
      try {
        const cache = await caches.open(CACHE)
        await cache.put(request, response.clone())
      } catch {
        // A cache quota or write error must not discard a successful network response.
      }
    }
    return response
  })())
})

function offlineResponse() {
  return new Response('This resource is unavailable offline. Reconnect and try again.', {
    status: 503,
    statusText: 'Service Unavailable',
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}
