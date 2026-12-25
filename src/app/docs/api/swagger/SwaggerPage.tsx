'use client'

import { useTheme } from 'next-themes'
import { lazy, Suspense } from 'react'
import { ErrorBoundary } from 'react-error-boundary'
import { LoadError, PageSkeletonLoading } from '@/components/ui'
import useMounted from '@/hooks/useMounted'
import openApiDocument from '../../../../../public/api-docs/mobile-openapi.json'

import '@scalar/api-reference-react/style.css'

const ApiReferenceReact = lazy(() =>
  import('@scalar/api-reference-react').then((mod) => ({ default: mod.ApiReferenceReact })),
)

export default function SwaggerPage() {
  const { resolvedTheme } = useTheme()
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
          configuration={{
            content: openApiDocument,
            theme: resolvedTheme === 'dark' ? 'purple' : 'default',
            layout: 'modern',
            hideModels: false,
            authentication: { preferredSecurityScheme: 'ClerkAuth' },
            servers: [
              {
                url: `${window.location.origin}/api/mobile/trpc`,
                description: 'Mobile API Base URL',
              },
            ],
            customCss: '.references-layout { font-family: inherit; }',
          }}
        />
      </Suspense>
    </ErrorBoundary>
  )
}
