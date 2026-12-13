const CACHE_NAME = 'guchel-maed-v4'

const VIDEO_EXT_RE = /\.(mp4|webm|ogg|mov|m4v)$/i
const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|svg|avif|ico)$/i

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(caches.open(CACHE_NAME))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME) {
              return caches.delete(key)
            }
            return Promise.resolve(false)
          })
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

  if (data.type === 'PURGE_IMAGE_CACHE') {
    event.waitUntil(
      caches.open(CACHE_NAME).then((cache) =>
        cache.keys().then((requests) =>
          Promise.all(
            requests.map((req) => {
              const url = new URL(req.url)
              if (IMAGE_EXT_RE.test(url.pathname)) {
                return cache.delete(req)
              }
              return Promise.resolve(false)
            })
          )
        )
      )
    )
  }
})

async function pruneOldVariants(cache, url) {
  const keys = await cache.keys()
  await Promise.all(
    keys.map((existingReq) => {
      const existingUrl = new URL(existingReq.url)
      if (existingUrl.pathname === url.pathname && existingUrl.search !== url.search) {
        return cache.delete(existingReq)
      }
      return Promise.resolve(false)
    })
  )
}

self.addEventListener('fetch', (event) => {
  const { request } = event

  // Only intercept standard GET requests
  if (request.method !== 'GET') return

  // Critical for Chrome video reliability: never intercept Range requests
  if (request.headers.has('range')) return

  const url = new URL(request.url)

  // Ignore cross-origin requests (Vercel Blob, Supabase, Google Maps, etc.)
  if (url.origin !== self.location.origin) return

  // Always let API routes hit the network directly for real-time updates
  if (url.pathname.startsWith('/api/')) return

  // Never intercept videos — let Chrome stream natively with HTTP 206 Range support
  if (request.destination === 'video' || VIDEO_EXT_RE.test(url.pathname)) return

  // Images: Network-First with HTTP revalidation so updated public/ images always replace old copies
  if (request.destination === 'image' || IMAGE_EXT_RE.test(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME)
        try {
          const networkResponse = await fetch(request, { cache: 'no-cache' })
          if (networkResponse && networkResponse.ok && networkResponse.status === 200) {
            await pruneOldVariants(cache, url)
            await cache.put(request, networkResponse.clone())
          }
          return networkResponse
        } catch {
          const cached = await cache.match(request, { ignoreSearch: true })
          if (cached) return cached
          throw new Error('Image unavailable offline')
        }
      })()
    )
    return
  }

  // Pages & other same-origin assets: Network-First with offline cache fallback
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME)
      try {
        const networkResponse = await fetch(request)
        if (
          networkResponse &&
          networkResponse.ok &&
          networkResponse.status === 200 &&
          networkResponse.type === 'basic'
        ) {
          cache.put(request, networkResponse.clone()).catch(() => {})
        }
        return networkResponse
      } catch {
        const cached = await cache.match(request)
        if (cached) return cached
        if (request.mode === 'navigate') {
          const fallbackRoot = await cache.match(
            url.pathname.startsWith('/aleka') ? '/aleka' : '/'
          )
          if (fallbackRoot) return fallbackRoot
        }
        throw new Error('Resource unavailable offline')
      }
    })()
  )
})