import { useCallback, useEffect, useRef } from 'react'
import { type AnalyticsEventParams, trackEvent } from '@/lib/analytics'

const SETTLE_MS = 1500
const MIN_LENGTH = 2

/** Sends `search` without the typed words, once typing has paused */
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
        trackEvent('search', { search_location: location })
      }, SETTLE_MS)
    },
    [location],
  )
}
