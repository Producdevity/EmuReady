'use client'

import { Suspense } from 'react'
import { TGDBSearchContent } from '@/app/games/new/search/components/TGDBSearchContent'
import { LoadingSpinner } from '@/components/ui'

export default function GameSearchPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[50vh] items-center justify-center">
          <LoadingSpinner size="lg" />
        </div>
      }
    >
      <TGDBSearchContent />
    </Suspense>
  )
}
