'use client'

import { useEffect } from 'react'
import { NotFoundNotice } from '@/components/NotFoundNotice'
import { trackEvent } from '@/lib/analytics'

export function PageNotFound() {
  useEffect(() => {
    trackEvent('page_not_found', {})
  }, [])

  return (
    <NotFoundNotice
      title="Page not found"
      detail="The page was moved or deleted, or the address is wrong."
    />
  )
}
