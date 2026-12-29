import { usePathname } from 'next/navigation'
import { type RefObject, useEffect, useRef } from 'react'

/**
 * Puts the focus on the title after a page change, so the keyboard and screen readers start there.
 * A page that places the focus itself, such as a list after Back, keeps it.
 */
export function useTitleFocus(mainRef: RefObject<HTMLElement | null>) {
  const pathname = usePathname()
  const lastPathname = useRef(pathname)

  useEffect(() => {
    const main = mainRef.current
    if (!main || lastPathname.current === pathname) return

    function focusTitle() {
      if (main?.contains(document.activeElement)) return true
      const title = main?.querySelector('h1')
      if (!title) return false
      title.tabIndex = -1
      title.focus({ preventScroll: true })
      return true
    }

    lastPathname.current = pathname
    if (focusTitle()) return

    const observer = new MutationObserver(() => {
      if (focusTitle()) observer.disconnect()
    })
    observer.observe(main, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [mainRef, pathname])
}
