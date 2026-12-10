const RELOAD_GRACE_MS = 5 * 60 * 1000

/**
 * Crashes are often old code in an open tab meeting a new release, which a reload fixes. A page
 * that crashes again soon after a reload is left alone, so it cannot loop.
 */
export function reloadAfterCrash(): boolean {
  if (!navigator.onLine) return false

  const wasReloaded = performance
    .getEntriesByType('navigation')
    .some((entry) => 'type' in entry && entry.type === 'reload')
  if (wasReloaded && performance.now() < RELOAD_GRACE_MS) return false

  window.location.reload()
  return true
}
