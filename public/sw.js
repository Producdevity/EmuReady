/* eslint-env serviceworker */
/* global self, caches, clients */
// @ts-check
/// <reference lib="webworker" />

/* ------------------------------------------------------------------ */
/* Custom typedefs so the IDE knows about Service-Worker-only fields. */
/* ------------------------------------------------------------------ */

/**
 * Base event for Service Worker listeners (adds waitUntil).
 * @typedef {Event & { waitUntil(promise: Promise<any>): void }} SWExtendableEvent
 */

/**
 * Fetch event (adds request and respondWith).
 * @typedef {SWExtendableEvent & {
 *   request: Request,
 *   respondWith(value: Response|Promise<Response>): void
 * }} SWFetchEvent
 */

/**
 * Push event (adds data with json()).
 * @typedef {SWExtendableEvent & {
 *   data: { json(): any } | null
 * }} SWPushEvent
 */

/**
 * Notification-click event (adds notification).
 * @typedef {SWExtendableEvent & {
 *   notification: Notification
 * }} SWNotificationClickEvent
 */

/* ------------------------------------------------------------------ */
/* EmuReady Service Worker.                                           */
/* ------------------------------------------------------------------ */

/** Name of the image cache used by this Service Worker. */
const CACHE_NAME = 'emuready_images_v0.15.0'

/** URLs cached during the installation step */
const urlsToCache = [
  '/favicon/favicon-16x16.png',
  '/favicon/favicon-32x32.png',
  '/favicon/apple-touch-icon.png',
  '/favicon/android-chrome-192x192.png',
  '/favicon/android-chrome-512x512.png',
]

/** Seconds before a cached image is refreshed */
const IMAGE_CACHE_DURATION = 7 * 24 * 60 * 60

const IMAGE_PATH_PATTERN = /\.(png|jpg|jpeg|gif|webp|svg|ico)$/i

/**
 * Install event: pre-cache static assets.
 * Fails the installation if **any** listed asset cannot be cached so that
 * a bad deploy rolls back automatically.
 * @param {SWExtendableEvent} event
 */
self.addEventListener(
  'install',
  /** @param {SWExtendableEvent} event */ (event) => {
    self.skipWaiting()
    event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(urlsToCache)))
  },
)

/**
 * Activate event: delete old caches and take control immediately.
 * @param {SWExtendableEvent} event
 */
self.addEventListener(
  'activate',
  /** @param {SWExtendableEvent} event */ (event) => {
    event.waitUntil(
      (async () => {
        const cacheNames = await caches.keys()
        await Promise.all(
          cacheNames
            .filter((cacheName) => cacheName !== CACHE_NAME)
            .map((cacheName) => caches.delete(cacheName)),
        )
        await clients.claim()
      })(),
    )
  },
)

/**
 * Pages, navigation payloads, scripts and API responses belong to one build or
 * one user, so only images may be served from this cache.
 * @param {URL} url
 * @returns {boolean}
 */
function isCacheableImage(url) {
  if (url.origin !== self.location.origin) return false
  if (url.pathname.startsWith('/_next/') || url.pathname.startsWith('/api/')) return false
  return IMAGE_PATH_PATTERN.test(url.pathname)
}

/**
 * Check if cached response is still fresh
 * @param {Response} response - The cached response
 * @param {number} maxAge - Maximum age in seconds
 * @returns {boolean} Whether the cache is still fresh
 */
function isCacheFresh(response, maxAge) {
  const cachedAt = response.headers.get('sw-cached-at')
  if (!cachedAt) return false

  const age = (Date.now() - parseInt(cachedAt)) / 1000
  return age < maxAge
}

/**
 * Normalize URL pathnames so notification clicks can focus an existing tab even
 * if it differs by query params, hash fragments, or a trailing slash.
 * @param {string} pathname
 * @returns {string}
 */
function normalizePathname(pathname) {
  if (pathname === '/') return pathname
  return pathname.replace(/\/+$/, '')
}

/**
 * Serve images from the cache and refresh them in the background once expired.
 * @param {SWFetchEvent} event - The fetch event triggered by the browser.
 */
self.addEventListener(
  'fetch',
  /** @param {SWFetchEvent} event */ (event) => {
    if (event.request.method !== 'GET' || event.request.mode === 'navigate') return
    if (!isCacheableImage(new URL(event.request.url))) return

    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(event.request)

        // Return cache if within validity period
        if (cached && isCacheFresh(cached, IMAGE_CACHE_DURATION)) {
          return cached
        }

        // Fetch from network
        const fetchPromise = fetch(event.request.clone())
          .then((response) => {
            // Cache only successful basic responses
            if (!response || response.status !== 200 || response.type !== 'basic') {
              return response
            }

            // Add timestamp header for cache expiration tracking
            const responseToCache = response.clone()
            const headers = new Headers(responseToCache.headers)
            headers.set('sw-cached-at', Date.now().toString())

            const modifiedResponse = new Response(responseToCache.body, {
              status: responseToCache.status,
              statusText: responseToCache.statusText,
              headers: headers,
            })

            event.waitUntil(cache.put(event.request, modifiedResponse).catch(() => {}))

            return response
          })
          .catch((error) => {
            if (cached) return cached
            throw error
          })

        // Implement stale-while-revalidate pattern
        if (cached) {
          event.waitUntil(fetchPromise.catch(() => {}))
          return cached
        }

        // Await network response when no cache exists
        return fetchPromise
      }),
    )
  },
)

/**
 * Push event: display a notification (no‑op if payload missing).
 * @param {SWPushEvent} event
 */
self.addEventListener(
  'push',
  /** @param {SWPushEvent} event */ (event) => {
    if (!event.data) return

    event.waitUntil(
      (async () => {
        /** @type {{title?: unknown, body?: unknown, url?: unknown}} */
        let data

        try {
          data = event.data.json()
        } catch {
          return
        }

        if (!data || typeof data !== 'object') return
        if (typeof data.title !== 'string' || typeof data.body !== 'string') return

        /** @type {NotificationOptions} */
        const options = {
          body: data.body,
          icon: '/favicon/android-chrome-192x192.png',
          badge: '/favicon/android-chrome-192x192.png',
          vibrate: [100, 50, 100],
          data: { url: typeof data.url === 'string' ? data.url : '/' },
        }

        await self.registration.showNotification(data.title, options)
      })(),
    )
  },
)

/**
 * Notification‑click event: focus an existing window if one is open, else open
 * a new one.
 * @param {SWNotificationClickEvent} event
 */
self.addEventListener(
  'notificationclick',
  /** @param {SWNotificationClickEvent} event */ (event) => {
    event.notification.close()
    event.waitUntil(
      clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
        const targetUrl = new URL(
          typeof event.notification.data?.url === 'string' ? event.notification.data.url : '/',
          self.location.origin,
        )
        const targetPathname = normalizePathname(targetUrl.pathname)

        for (const winClient of wins) {
          const clientUrl = new URL(winClient.url)
          const clientPathname = normalizePathname(clientUrl.pathname)

          if (clientUrl.origin === targetUrl.origin && clientPathname === targetPathname) {
            return winClient.focus()
          }
        }
        return clients.openWindow(targetUrl.href)
      }),
    )
  },
)
