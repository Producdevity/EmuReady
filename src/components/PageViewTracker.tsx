'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { useAnalyticsConsent } from '@/hooks/useAnalyticsConsent'
import { trackPageView } from '@/lib/analytics'

/** Sends a page view per pathname, and one for the current page once analytics is accepted. */
function PageViewTracker() {
  const pathname = usePathname()
  const analyticsConsent = useAnalyticsConsent()

  useEffect(() => {
    if (analyticsConsent) trackPageView()
  }, [pathname, analyticsConsent])

  return null
}

export default PageViewTracker
