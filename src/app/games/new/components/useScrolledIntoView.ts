import { useEffect, useRef } from 'react'

/** On a phone the details open below the list, out of sight. */
export function useScrolledIntoView<TElement extends HTMLElement>() {
  const ref = useRef<TElement>(null)
  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [])
  return ref
}
