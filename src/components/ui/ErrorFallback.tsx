'use client'

import * as Sentry from '@sentry/nextjs'
import { TriangleAlert } from 'lucide-react'
import { useEffect } from 'react'
import { Button } from './Button'

interface Props {
  error: unknown
  resetErrorBoundary: () => void
  message?: string
}

export function ErrorFallback(props: Props) {
  const error = props.error instanceof Error ? props.error : null

  useEffect(() => {
    if (error) {
      Sentry.captureMessage('Error fallback UI displayed', {
        level: 'warning',
        tags: { 'ui.error.fallback': true },
        extra: {
          errorMessage: error.message,
          errorName: error.name,
        },
      })
    }
  }, [error])

  const handleRetry = () => {
    Sentry.captureMessage('User attempted error recovery', {
      level: 'info',
      tags: { 'ui.error.retry': true },
      extra: { errorMessage: error?.message },
    })

    props.resetErrorBoundary()
  }

  return (
    <div role="alert" className="mx-auto my-10 w-full max-w-xl px-4 text-center">
      <TriangleAlert aria-hidden className="mx-auto mb-4 size-9 text-danger" strokeWidth={1.75} />
      <h2 className="text-section">Something went wrong</h2>
      <p className="mt-1 mb-5 wrap-anywhere text-soft">
        {props.message ?? error?.message ?? 'An unexpected error occurred'}
      </p>
      <Button variant="secondary" onClick={handleRetry}>
        Please try again
      </Button>
    </div>
  )
}
