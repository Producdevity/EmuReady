'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { Button, NoticePage } from '@/components/ui'
import { trackEvent } from '@/lib/analytics'

export default function NotFound() {
  useEffect(() => {
    trackEvent('page_not_found', {})
  }, [])

  return (
    <NoticePage
      leading={<p className="text-hero">404</p>}
      title="Page not found"
      detail="The page was moved or deleted."
    >
      <Button asChild>
        <Link href="/games">View games</Link>
      </Button>
      <Button asChild variant="secondary">
        <Link href="/">Go home</Link>
      </Button>
    </NoticePage>
  )
}
