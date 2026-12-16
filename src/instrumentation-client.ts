import * as Sentry from '@sentry/nextjs'
import { env } from '@/lib/env'
import { monitoringIntegrations, sampleTraces } from '@/lib/monitoring'
import { deleteOutdatedPageCaches } from '@/lib/outdated-page-cache'
import { SENTRY_OPTIONS } from '@/lib/sentry-options'

// Browsers that block site data reject this, and then there is no old cache either.
deleteOutdatedPageCaches().catch(() => {})

if (env.ENABLE_SENTRY) {
  Sentry.init({
    ...SENTRY_OPTIONS,
    integrations: monitoringIntegrations,
    tracesSampler: sampleTraces,
    replaysSessionSampleRate: 0.1,
    replaysOnErrorSampleRate: 1,
  })
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart
