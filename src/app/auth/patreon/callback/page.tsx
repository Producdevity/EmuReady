'use client'

import { Suspense } from 'react'
import { PatreonCallbackClient } from '@/app/auth/patreon/callback/components/PatreonCallbackClient'
import { LoadingSpinner, Card } from '@/components/ui'

export default function PatreonCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center p-6">
          <Card className="p-8 max-w-md w-full text-center space-y-4">
            <LoadingSpinner size="lg" />
            <p className="text-sm text-gray-600 dark:text-gray-400">Finishing Patreon linking…</p>
          </Card>
        </div>
      }
    >
      <PatreonCallbackClient />
    </Suspense>
  )
}
