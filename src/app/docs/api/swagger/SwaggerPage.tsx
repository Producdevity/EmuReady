'use client'

import { useTheme } from 'next-themes'
import { lazy, Suspense } from 'react'
import { ErrorBoundary } from 'react-error-boundary'
import { LoadError, PageSkeletonLoading } from '@/components/ui'
import useMounted from '@/hooks/useMounted'
import openApiDocument from '../../../../../public/api-docs/mobile-openapi.json'

import '@scalar/api-reference-react/style.css'

const REFERENCE_COLORS = `
  .light-mode,
  .dark-mode {
    --scalar-font: inherit;
    --scalar-background-1: var(--ground);
    --scalar-background-2: var(--surface);
    --scalar-background-3: var(--well);
    --scalar-background-accent: var(--accent-soft);
    --scalar-color-1: var(--ink);
    --scalar-color-2: var(--soft);
    --scalar-color-3: var(--soft);
    --scalar-color-accent: var(--accent);
    --scalar-border-color: var(--line);
    --scalar-button-1: var(--fill);
    --scalar-button-1-hover: var(--fill);
    --scalar-button-1-color: var(--on-fill);
    --scalar-sidebar-background-1: var(--ground);
    --scalar-sidebar-border-color: var(--line);
    --scalar-sidebar-color-1: var(--ink);
    --scalar-sidebar-color-2: var(--soft);
    --scalar-sidebar-color-active: var(--accent);
  }
`

const ApiReferenceReact = lazy(() =>
  import('@scalar/api-reference-react').then((mod) => ({ default: mod.ApiReferenceReact })),
)

export default function SwaggerPage() {
  const colorMode = useTheme().resolvedTheme === 'dark' ? 'dark' : 'light'
  const isMounted = useMounted()

  if (!isMounted) return <PageSkeletonLoading />

  return (
    <ErrorBoundary
      fallbackRender={(fallback) => (
        <div className="page-width py-10">
          <LoadError
            title="The API could not be shown"
            onRetry={() => fallback.resetErrorBoundary()}
          />
        </div>
      )}
    >
      <Suspense fallback={<PageSkeletonLoading />}>
        <ApiReferenceReact
          // The reference reads the color mode only when it is created.
          key={colorMode}
          configuration={{
            content: openApiDocument,
            theme: 'default',
            forceDarkModeState: colorMode,
            layout: 'modern',
            hideModels: false,
            authentication: { preferredSecurityScheme: 'ClerkAuth' },
            servers: [
              {
                url: `${window.location.origin}/api/mobile/trpc`,
                description: 'Mobile API Base URL',
              },
            ],
            customCss: `${REFERENCE_COLORS} .references-layout { font-family: inherit; }`,
          }}
        />
      </Suspense>
    </ErrorBoundary>
  )
}
