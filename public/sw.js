const STATIC_CACHE = 'guchel-static-assets-v5'
const ASSET_EXT_RE = /\.(png|jpe?g|webp|gif|svg|avif|ico|mp4|webm|woff2?)$/i

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== STATIC_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('message', (event) => {
  const data = event.data
  if (!data || typeof data !== 'object') return

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting()
    return
  }

  // Triggered only when a new Vercel deployment changes buildVersion
  if (data.type === 'PURGE_IMAGE_CACHE') {
    event.waitUntil(caches.delete(STATIC_CACHE))
  }
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  // Never cache API calls or dynamic Next.js data
  if (url.pathname.startsWith('/api/')) return

  // Cache-First for all public/ static assets (Mlog.png, food photos, videos, etc.)
  if (ASSET_EXT_RE.test(url.pathname)) {
    // Skip partial range requests (video seeking) from cache.put
    if (req.headers.has('range')) return

    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(req)
        if (cached) return cached

        const networkRes = await fetch(req)
        if (networkRes && networkRes.status === 200) {
          cache.put(req, networkRes.clone()).catch(() => {})
        }
        return networkRes
      })
    )
  }
})