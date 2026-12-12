const CACHE_PREFIX = 'letz-28-'
const CACHE = CACHE_PREFIX + 'v7'
const SCOPE = new URL('./', self.registration.scope)
const INDEX = new URL('index.html', SCOPE).href
const OPTIONAL = [
  './images/picture-training/sport-park.jpg', './images/picture-training/london.jpg',
  './images/picture-training/living-room.jpg', './images/picture-training/rome.jpg',
  './images/picture-training/garden-argument.jpg',
]
const REQUIRED = ['./manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png']
async function cacheOptional(cache) {
  const files = [...OPTIONAL]
  try {
    const manifestUrl = new URL('./audio/lod/manifest.json', SCOPE)
    const response = await cache.match(manifestUrl) || await fetch(manifestUrl, { signal: AbortSignal.timeout(10000) })
    if (response.ok) {
      const manifest = await response.clone().json()
      await cache.put(new URL('./audio/lod/manifest.json', SCOPE), response)
      files.push(...manifest.map(file => './audio/lod/' + file))
    }
  } catch { /* optional media cannot prevent the app from updating */ }
  let index = 0
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (index < files.length) {
      const file = files[index++]
      try {
        const url = new URL(file, SCOPE)
        if (await cache.match(url)) continue
        const response = await fetch(url, { signal: AbortSignal.timeout(10000) })
        if (response.ok) await cache.put(url, response)
      } catch { /* cache on demand when online again */ }
    }
  }))
}
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    const response = await fetch(INDEX, { cache: 'reload' })
    if (!response.ok) throw new Error('Application shell unavailable')
    const html = await response.clone().text()
    const assets = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map(match => match[1])
    await cache.addAll([...REQUIRED, ...assets].map(file => new URL(file, SCOPE).href))
    await cache.put(INDEX, response)
    await self.skipWaiting()
  })())
})
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // CacheStorage is shared by every GitHub Pages application on this origin.
    const keys = await caches.keys()
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE).map(key => caches.delete(key)))
    await self.clients.claim()
  })())
})
self.addEventListener('message', event => {
  if (event.data === 'CACHE_OPTIONAL') event.waitUntil(caches.open(CACHE).then(cacheOptional))
})
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  const insideScope = url.pathname.startsWith(SCOPE.pathname)
  if (event.request.method !== 'GET' || url.origin !== SCOPE.origin || !insideScope) return
  event.respondWith((async () => {
    const cache = await caches.open(CACHE)
    if (event.request.mode === 'navigate') {
      // Use the shell belonging to this worker. Never mix new HTML with old cached assets.
      return (await cache.match(INDEX)) || fetch(event.request)
    }
    const cached = await cache.match(event.request)
    if (cached) return cached
    try {
      const response = await fetch(event.request)
      if (response.ok && response.status !== 206) {
        try { await cache.put(event.request, response.clone()) } catch { /* response remains usable when storage is full */ }
      }
      return response
    } catch { return Response.error() }
  })())
})
