'use client'

import { Suspense } from 'react'
import { GamesContent } from '@/app/games/components/GamesContent'
import { LoadingSpinner } from '@/components/ui'

export default function GamesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center items-center min-h-96">
          <LoadingSpinner />
        </div>
      }
    >
      <GamesContent />
    </Suspense>
  )
}
