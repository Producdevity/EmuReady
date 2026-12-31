import { useEffect, useState } from 'react'
import { keepLinkConfig } from './report-link'

/** Counts links opened while the page is already open, which only change the fragment. */
export function useLinkArrivals(): number {
  const [arrivals, setArrivals] = useState(0)

  useEffect(() => {
    keepLinkConfig()
    function handleHashChange() {
      if (keepLinkConfig()) setArrivals((count) => count + 1)
    }
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  return arrivals
}
