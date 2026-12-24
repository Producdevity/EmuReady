import { useSearchParams } from 'next/navigation'
import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
} from 'react'
import { addressQuery } from '@/features/reports/browse/shared/address/address-params'

export interface Overlay {
  /** The sheet and a panel inside it count as two. */
  openCount: number
  closeTop: () => void
}

type WriteParams = (params: URLSearchParams) => void

export interface Address {
  params: URLSearchParams
  /** Whether a choice on this page led to the address, not a link or Back. */
  isChosen: boolean
  /** Adds a step to the browser history, unless `replace` is set or nothing changed. */
  change: (write: WriteParams, options?: { replace?: boolean }) => void
}

const OVERLAY_STEP = 'reportFiltersOpen'

function isOverlayStep(): boolean {
  const state: unknown = window.history.state
  return typeof state === 'object' && state !== null && OVERLAY_STEP in state
}

function writeHistory(query: string, options: { replace: boolean; keepOverlay: boolean }) {
  const url = query ? `?${query}` : window.location.pathname
  const wasOverlayStep = isOverlayStep()

  if (options.replace) {
    window.history.replaceState(wasOverlayStep ? { [OVERLAY_STEP]: true } : null, '', url)
    return
  }
  if (!wasOverlayStep) {
    window.history.pushState(null, '', url)
    return
  }
  window.history.replaceState(null, '', url)
  if (options.keepOverlay) window.history.pushState({ [OVERLAY_STEP]: true }, '')
}

/**
 * The parameters of the page, and the only place that writes them.
 *
 * An open panel or sheet stands on a history step of its own with the same address, so Back closes
 * it before it undoes a choice. A panel closed another way leaves that step behind: the next change
 * uses it up, and Back passes over it.
 */
export function useAddress(overlay: Overlay): Address {
  const [query, setQuery] = useOptimistic(useSearchParams().toString())
  const params = useMemo(() => new URLSearchParams(query), [query])
  const [chosenQuery, setChosenQuery] = useState<string | null>(null)
  const overlayRef = useRef(overlay)
  const isOnOverlayStep = useRef(false)

  useEffect(() => {
    overlayRef.current = overlay
  }, [overlay])

  useEffect(() => {
    isOnOverlayStep.current = isOverlayStep()

    function handlePopState() {
      const hasLeftOverlayStep = isOnOverlayStep.current && !isOverlayStep()
      isOnOverlayStep.current = isOverlayStep()
      if (!hasLeftOverlayStep) return
      if (overlayRef.current.openCount > 0) overlayRef.current.closeTop()
      else window.history.back()
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    if (overlay.openCount === 0 || isOverlayStep()) return
    window.history.pushState({ [OVERLAY_STEP]: true }, '')
    isOnOverlayStep.current = true
  }, [overlay.openCount])

  const change = useCallback<Address['change']>(
    (write, options) => {
      // The address already holds earlier changes that are not rendered yet.
      const next = new URLSearchParams(window.location.search)
      const before = addressQuery(next)
      write(next)
      const nextQuery = addressQuery(next)
      if (nextQuery === before) return

      setChosenQuery(nextQuery)
      startTransition(() => {
        setQuery(nextQuery)
        writeHistory(nextQuery, {
          replace: options?.replace ?? false,
          keepOverlay: overlayRef.current.openCount > 0,
        })
        isOnOverlayStep.current = isOverlayStep()
      })
    },
    [setQuery],
  )

  return { params, isChosen: chosenQuery === addressQuery(params), change }
}
