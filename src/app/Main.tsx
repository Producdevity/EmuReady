'use client'

import * as Sentry from '@sentry/nextjs'
import { type PropsWithChildren, type ErrorInfo, useRef, useState } from 'react'
import { ErrorBoundary, type ErrorBoundaryProps, type FallbackProps } from 'react-error-boundary'
import { ErrorFallback, LoadingSpinner } from '@/components/ui'
import { usePageMotion } from '@/hooks/usePageMotion'
import { useTitleFocus } from '@/hooks/useTitleFocus'
import { reloadAfterCrash } from '@/lib/reload-after-crash'

function Main(props: PropsWithChildren) {
  const [isReloading, setIsReloading] = useState(false)
  const mainRef = useRef<HTMLElement>(null)
  usePageMotion(mainRef)
  useTitleFocus(mainRef)

  const handleError: ErrorBoundaryProps['onError'] = (error: unknown, info: ErrorInfo) => {
    Sentry.withScope((scope) => {
      scope.setContext('errorBoundary', {
        pathname: window.location.pathname,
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
      tags: { 'error.boundary.reset': true, pathname: window.location.pathname },
      extra: { reason: details.reason },
    })

    console.error('[Main] ErrorBoundary reset', details)
    window.location.reload()
  }

  return (
    <main ref={mainRef} className="flex min-h-[calc(100dvh-var(--header-height))] flex-1 flex-col">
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
      message="Something went wrong on this page. Please try again."
    />
  )
}

export default Main
