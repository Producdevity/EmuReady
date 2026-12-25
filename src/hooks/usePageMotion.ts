import { usePathname } from 'next/navigation'
import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react'
import { animate } from '@/utils/animate'

const RISE_AND_FADE = [{ opacity: 0, transform: 'translateY(0.5rem)' }, { opacity: 1 }]

/** Lets a new page rise and fade in. Back and Forward show the page as it was, without movement. */
export function usePageMotion(mainRef: RefObject<HTMLElement | null>) {
  const pathname = usePathname()
  const lastPathname = useRef(pathname)
  const lastNavigation = useRef<NavigationType | null>(null)

  useEffect(() => {
    // Browsers without the Navigation API open pages without movement.
    const navigation = 'navigation' in window ? window.navigation : null

    function handleEntryChange(event: NavigationCurrentEntryChangeEvent) {
      lastNavigation.current = event.navigationType
    }

    navigation?.addEventListener('currententrychange', handleEntryChange)
    return () => navigation?.removeEventListener('currententrychange', handleEntryChange)
  }, [])

  useLayoutEffect(() => {
    if (lastPathname.current === pathname) return
    lastPathname.current = pathname

    if (lastNavigation.current === 'push' && mainRef.current) {
      animate(mainRef.current, RISE_AND_FADE, {
        duration: 180,
        easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
      })
    }
  }, [mainRef, pathname])
}
