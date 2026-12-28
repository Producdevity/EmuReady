'use client'

import * as Sentry from '@sentry/nextjs'
import { useEffect } from 'react'
import { reloadAfterCrash } from '@/lib/reload-after-crash'

interface Props {
  error: Error & { digest?: string }
}

export default function GlobalError(props: Props) {
  useEffect(() => {
    Sentry.captureException(props.error)
    reloadAfterCrash()
  }, [props.error])

  return (
    <html lang="en" style={{ colorScheme: 'light dark' }}>
      <body
        style={{
          display: 'grid',
          placeContent: 'center',
          minHeight: '100vh',
          margin: 0,
          padding: 24,
          textAlign: 'center',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <title>Something went wrong</title>
        <h1>Something went wrong</h1>
        <p>Please reload the page.</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{ justifySelf: 'center', minHeight: 44, padding: '0 24px', font: 'inherit' }}
        >
          Reload
        </button>
      </body>
    </html>
  )
}
