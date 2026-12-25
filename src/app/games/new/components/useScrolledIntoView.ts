import { useEffect, useRef } from 'react'
import { scrollToElement } from '@/utils/scroll-to-element'

/** On a phone the details open below the list, out of sight. */
export function useScrolledIntoView<TElement extends HTMLElement>() {
  const ref = useRef<TElement>(null)
  useEffect(() => {
    scrollToElement(ref.current, 'nearest')
  }, [])
  return ref
}
