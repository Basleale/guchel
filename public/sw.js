const CACHE_NAME = 'guchel-media-v4'

const MEDIA_ASSETS = [
  '/Mlog.png',
  '/Frame.jpg',
  '/Fast%201.png',
  '/Fast%202.png',
  '/Fast%203.png',
  '/Fast%204.png',
  '/Fisk%201.png',
  '/Fisk%202.png',
  '/Fisk%203.png',
  '/Fisk%204.png',
  '/Int.mp4',
  '/Intmob.mp4',
]

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        MEDIA_ASSETS.map((url) =>
          fetch(url)
            .then((res) => {
              if (res.ok) return cache.put(url, res)
            })
            .catch(() => {})
        )
      )
    )
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  )
})

async function handleRangeRequest(request, cachedResponse) {
  const rangeHeader = request.headers.get('range')
  if (!rangeHeader) return cachedResponse

  const buffer = await cachedResponse.arrayBuffer()
  const total = buffer.byteLength
  const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader)
  if (!match) return cachedResponse

  const start = Number(match[1])
  const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1
  const chunk = buffer.slice(start, end + 1)

  return new Response(chunk, {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': cachedResponse.headers.get('Content-Type') || 'video/mp4',
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': String(chunk.byteLength),
    },
  })
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return
  if (!MEDIA_ASSETS.includes(url.pathname)) return

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME)
      const cached = await cache.match(url.pathname)

      if (cached) {
        if (event.request.headers.has('range')) {
          return handleRangeRequest(event.request, cached.clone())
        }
        return cached
      }

      const networkResponse = await fetch(event.request)
      if (networkResponse.status === 200) {
        cache.put(url.pathname, networkResponse.clone()).catch(() => {})
      }
      return networkResponse
    })()
  )
})