const OUTDATED_CACHE_PREFIX = 'emuready_v'

/**
 * Service workers from before December 2026 kept navigation data of old releases. Next.js loads
 * the scripts named in that data before it rejects it, and they replace the current ones.
 */
export async function deleteOutdatedPageCaches() {
  if (!('caches' in window)) return

  const cacheNames = await window.caches.keys()
  await Promise.all(
    cacheNames
      .filter((cacheName) => cacheName.startsWith(OUTDATED_CACHE_PREFIX))
      .map((cacheName) => window.caches.delete(cacheName)),
  )
}
