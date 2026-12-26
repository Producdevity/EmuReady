import { useEffect, useState } from 'react'

/** Tells whether the element with `ref` has been in view. `rootMargin` grows or shrinks the view. */
export function useWasSeen(rootMargin: string) {
  const [element, ref] = useState<Element | null>(null)
  const [wasSeen, setWasSeen] = useState(false)

  useEffect(() => {
    if (!element || wasSeen) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setWasSeen(true)
      },
      { rootMargin },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [element, rootMargin, wasSeen])

  return { ref, wasSeen }
}
