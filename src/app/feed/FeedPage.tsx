'use client'

import { Suspense } from 'react'
import { FeedPageContent } from '@/app/feed/components/FeedPageContent'
import { LoadingSpinner } from '@/components/ui'

export default function FeedPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[50vh]">
          <LoadingSpinner size="lg" />
        </div>
      }
    >
      <FeedPageContent />
    </Suspense>
  )
}
