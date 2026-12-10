import { type RefObject, useEffect, useEffectEvent, useRef } from 'react'
import { type OptionResults, type SelectOption } from './types'

const PRELOAD_DISTANCE = '400px'

interface Props {
  results: OptionResults<SelectOption>
  listRef: RefObject<HTMLDivElement | null>
  count: number
}

/** Loads the next options shortly before the end of the list comes into view. */
export function LoadMoreMarker(props: Props) {
  const markerRef = useRef<HTMLDivElement>(null)
  const loadMore = useEffectEvent(() => props.results.loadMore())
  const canLoadMore = props.results.hasMore && !props.results.isLoading && !props.results.hasError

  useEffect(() => {
    if (!canLoadMore || !markerRef.current) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) loadMore()
      },
      { root: props.listRef.current, rootMargin: PRELOAD_DISTANCE },
    )
    observer.observe(markerRef.current)
    return () => observer.disconnect()
  }, [canLoadMore, props.count, props.listRef])

  return <div ref={markerRef} aria-hidden className="h-px" />
}
