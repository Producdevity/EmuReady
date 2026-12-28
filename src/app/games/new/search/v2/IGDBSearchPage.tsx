'use client'

import { Suspense } from 'react'
import { IGDBSearchContent } from '@/app/games/new/search/v2/components/IGDBSearchContent'
import { LoadingSpinner } from '@/components/ui'

export default function IGDBSearchPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[50vh] items-center justify-center">
          <LoadingSpinner size="lg" />
        </div>
      }
    >
      <IGDBSearchContent />
    </Suspense>
  )
}
