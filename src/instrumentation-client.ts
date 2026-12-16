import * as Sentry from '@sentry/nextjs'
import { env } from '@/lib/env'
import {
  isThirdPartyError,
  monitoringIntegrations,
  sampleTraces,
  stripDataQueries,
  stripEventQueries,
} from '@/lib/monitoring'
import { deleteOutdatedPageCaches } from '@/lib/outdated-page-cache'
import { SENTRY_DATA_COLLECTION } from '@/lib/sentry-data-collection'

// Browsers that block site data reject this, and then there is no old cache either.
deleteOutdatedPageCaches().catch(() => {})

if (env.ENABLE_SENTRY) {
  Sentry.init({
    dsn: 'https://85ca585e45005d8786e361c3456518bf@o74828.ingest.us.sentry.io/4509717207318529',
    environment: env.APP_ENV,
    integrations: monitoringIntegrations,
    sampleRate: 1,
    tracesSampler: sampleTraces,
    traceLifecycle: 'static',
    dataCollection: SENTRY_DATA_COLLECTION,
    replaysSessionSampleRate: 0.1,
    replaysOnErrorSampleRate: 1,

    beforeBreadcrumb: stripDataQueries,
    beforeSendSpan: Sentry.withStaticSpan(stripDataQueries),
    beforeSendTransaction: stripEventQueries,

    beforeSend(event, hint) {
      const error = hint?.originalException
      const errorMessage = error?.toString() || event.exception?.values?.[0]?.value || ''
      const errorUrl = event.request?.url || ''

      const ignoredPatterns = [
        'productfruits',
        'my.productfruits.com',
        'pf - starting script',
        'chrome-extension://',
        'moz-extension://',
        'safari-extension://',
        'ResizeObserver loop',
      ]

      const shouldIgnore = ignoredPatterns.some(
        (pattern) =>
          errorMessage.toLowerCase().includes(pattern.toLowerCase()) ||
          errorUrl.toLowerCase().includes(pattern.toLowerCase()),
      )

      return shouldIgnore || isThirdPartyError(event) ? null : stripEventQueries(event)
    },
  })
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart
