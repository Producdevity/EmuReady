const CACHE_NAME = 'emuready_images_v0.15.0'
const PRECACHED_IMAGES = [
  '/favicon/favicon-16x16.png',
  '/favicon/favicon-32x32.png',
  '/favicon/apple-touch-icon.png',
  '/favicon/android-chrome-192x192.png',
  '/favicon/android-chrome-512x512.png',
  '/favicon/badge-96x96.png',
]
const NOTIFICATION_ICON = '/favicon/android-chrome-192x192.png'
const NOTIFICATION_BADGE = '/favicon/badge-96x96.png'
const IMAGE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000
const CACHED_AT_HEADER = 'sw-cached-at'
const IMAGE_PATH_PATTERN = /\.(png|jpg|jpeg|gif|webp|svg|ico)$/i

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(precacheImages())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(replaceOldCaches())
})

self.addEventListener('fetch', (event) => {
  if (isCacheableImage(event.request)) event.respondWith(respondWithImage(event))
})

self.addEventListener('push', (event) => {
  const message = readPushMessage(event.data)
  if (message) event.waitUntil(showNotification(message))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(openPage(event.notification.data?.url))
})

async function precacheImages() {
  const cache = await caches.open(CACHE_NAME)
  await cache.addAll(PRECACHED_IMAGES)
}

async function replaceOldCaches() {
  const names = await caches.keys()
  await Promise.all(names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name)))
  await clients.claim()
}

// Pages, scripts and API responses belong to one build or one user, so only images are cached.
function isCacheableImage(request) {
  if (request.method !== 'GET' || request.mode === 'navigate') return false

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return false
  if (url.pathname.startsWith('/_next/') || url.pathname.startsWith('/api/')) return false
  return IMAGE_PATH_PATTERN.test(url.pathname)
}

async function respondWithImage(event) {
  const cache = await caches.open(CACHE_NAME)
  const cached = await cache.match(event.request)
  if (!cached) return fetchAndCache(event, cache)

  if (!isFresh(cached)) event.waitUntil(fetchAndCache(event, cache).catch(() => {}))
  return cached
}

function isFresh(response) {
  const cachedAt = response.headers.get(CACHED_AT_HEADER)
  return cachedAt !== null && Date.now() - Number(cachedAt) < IMAGE_MAX_AGE_MS
}

async function fetchAndCache(event, cache) {
  const response = await fetch(event.request)
  if (response.status === 200 && response.type === 'basic') {
    event.waitUntil(cache.put(event.request, withCachedAt(response.clone())).catch(() => {}))
  }
  return response
}

function withCachedAt(response) {
  const headers = new Headers(response.headers)
  headers.set(CACHED_AT_HEADER, Date.now().toString())
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

function readPushMessage(data) {
  try {
    const message = data?.json()
    if (typeof message?.title !== 'string' || typeof message.body !== 'string') return null
    return message
  } catch {
    return null
  }
}

function showNotification(message) {
  return self.registration.showNotification(message.title, {
    body: message.body,
    icon: NOTIFICATION_ICON,
    badge: NOTIFICATION_BADGE,
    vibrate: [100, 50, 100],
    data: { url: typeof message.url === 'string' ? message.url : '/' },
  })
}

async function openPage(url) {
  const target = new URL(typeof url === 'string' ? url : '/', self.location.origin)
  const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true })
  const openWindow = windows.find((client) => isSamePage(new URL(client.url), target))
  return openWindow ? openWindow.focus() : clients.openWindow(target.href)
}

function isSamePage(a, b) {
  return (
    a.origin === b.origin && withoutTrailingSlash(a.pathname) === withoutTrailingSlash(b.pathname)
  )
}

function withoutTrailingSlash(pathname) {
  return pathname.replace(/\/+$/, '')
}
