import * as Sentry from '@sentry/nextjs'
import { env } from '@/lib/env'
import { SENTRY_OPTIONS, TRACES_SAMPLE_RATE } from '@/lib/sentry-options'

type StreamedSpan = Parameters<NonNullable<Sentry.NodeOptions['beforeSendSpan']>>[0]

/** Next.js puts the raw request URL in `http.target` itself, where `dataCollection` does not reach. */
function stripRequestTargetQuery(span: StreamedSpan): StreamedSpan {
  const target = span.attributes['http.target']
  if (typeof target === 'string') span.attributes['http.target'] = target.replace(/[?#].*$/, '')
  return span
}

if (env.ENABLE_SENTRY) {
  Sentry.init({
    ...SENTRY_OPTIONS,
    ...(process.env.APP_VERSION ? { release: process.env.APP_VERSION } : {}),
    tracesSampleRate: TRACES_SAMPLE_RATE,
    beforeSendSpan: stripRequestTargetQuery,
  })
}
