import { useCallback, useEffect, useRef } from 'react'
import { type AnalyticsEventParams, trackSearch } from '@/lib/analytics'

const SETTLE_MS = 1500
const MIN_LENGTH = 2

/** Sends `search` once typing has paused, not on every keystroke */
export function useSearchTracking(location: AnalyticsEventParams<'search'>['search_location']) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastTracked = useRef('')

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [])

  return useCallback(
    (value: string) => {
      if (timer.current) clearTimeout(timer.current)
      const term = value.trim()
      if (term.length < MIN_LENGTH) return
      timer.current = setTimeout(() => {
        if (term === lastTracked.current) return
        lastTracked.current = term
        trackSearch(term, location)
      }, SETTLE_MS)
    },
    [location],
  )
}
