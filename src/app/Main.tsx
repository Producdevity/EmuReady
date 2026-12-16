'use client'

import * as Sentry from '@sentry/nextjs'
import { type PropsWithChildren, type ErrorInfo, useState } from 'react'
import { ErrorBoundary, type ErrorBoundaryProps, type FallbackProps } from 'react-error-boundary'
import { ErrorFallback, LoadingSpinner } from '@/components/ui'
import useMounted from '@/hooks/useMounted'
import { reloadAfterCrash } from '@/lib/reload-after-crash'

function Main(props: PropsWithChildren) {
  const mounted = useMounted()
  const [isReloading, setIsReloading] = useState(false)
  // Avoid using pathname at render time to keep SSR/CSR markup identical
  const pathname = typeof window !== 'undefined' ? window.location.pathname : undefined

  const handleError: ErrorBoundaryProps['onError'] = (error: unknown, info: ErrorInfo) => {
    Sentry.withScope((scope) => {
      scope.setContext('errorBoundary', {
        pathname,
        componentStack: info.componentStack,
      })
      scope.setTag('error.boundary', true)
      scope.setLevel('error')
      Sentry.captureException(error)
    })

    console.error('[Main] ErrorBoundary', error, info)
    setIsReloading(reloadAfterCrash())
  }

  const handleReset: ErrorBoundaryProps['onReset'] = (details) => {
    Sentry.captureMessage('Error boundary was reset', {
      level: 'info',
      tags: { 'error.boundary.reset': true, pathname },
      extra: { reason: details.reason },
    })

    console.error('[Main] ErrorBoundary reset', details)
    if (mounted) window.location.reload()
  }

  return (
    <main className="flex-1 flex flex-col pt-20">
      <ErrorBoundary
        fallbackRender={isReloading ? renderReloading : renderCrash}
        onReset={handleReset}
        onError={handleError}
      >
        {props.children}
      </ErrorBoundary>
    </main>
  )
}

function renderReloading() {
  return <LoadingSpinner text="Reloading the page..." />
}

function renderCrash(props: FallbackProps) {
  return (
    <ErrorFallback
      error={props.error}
      resetErrorBoundary={props.resetErrorBoundary}
      message="This page stopped working. Trying again usually fixes it."
    />
  )
}

export default Main
