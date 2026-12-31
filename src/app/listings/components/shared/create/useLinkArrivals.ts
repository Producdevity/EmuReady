import { useEffect, useState } from 'react'
import { moveConfigOutOfAddress } from './link-storage'

/** A link to the page that is already open can differ only in its fragment, which reloads nothing. */
export function useLinkArrivals(): number {
  const [arrivals, setArrivals] = useState(0)

  useEffect(() => {
    moveConfigOutOfAddress()
    function handleHashChange() {
      if (moveConfigOutOfAddress()) setArrivals((count) => count + 1)
    }
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  return arrivals
}
