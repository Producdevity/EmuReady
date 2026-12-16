import * as Sentry from '@sentry/nextjs'
import { readStoredCookiePreferences } from '@/lib/consent'

type Integration = Parameters<typeof Sentry.addIntegration>[0]
type StreamedSpan = Parameters<NonNullable<Sentry.BrowserOptions['beforeSendSpan']>>[0]

const TRACES_SAMPLE_RATE = 0.1

const URL_FIELDS = [
  'url',
  'from',
  'to',
  'Referer',
  'http.url',
  'http.query',
  'http.request.header.referer',
  'url.full',
  'url.query',
]

function hasPerformanceConsent(): boolean {
  return readStoredCookiePreferences()?.performance === true
}

/**
 * Error reports are always sent. Tracing and Session Replay (which keeps its session in
 * sessionStorage) wait for the "Performance" cookie choice, which is read on every sample so a
 * change applies without a reload.
 */
export function sampleTraces(): number {
  return hasPerformanceConsent() ? TRACES_SAMPLE_RATE : 0
}

/**
 * Drops `BrowserSession`, which pings Sentry on every navigation and cannot be stopped when
 * consent is withdrawn.
 */
export function monitoringIntegrations(defaults: Integration[]): Integration[] {
  const integrations = defaults.filter((integration) => integration.name !== 'BrowserSession')
  return hasPerformanceConsent() ? [...integrations, Sentry.replayIntegration()] : integrations
}

function stripQuery(url: string): string {
  return url.replace(/[?#].*$/, '')
}

function stripUrlQueries(fields: Record<string, unknown> | undefined): void {
  if (!fields) return
  for (const name of URL_FIELDS) {
    const value = fields[name]
    if (typeof value === 'string') fields[name] = stripQuery(value)
  }
}

/** Query strings hold search text and API input. */
export function stripEventQueries<E extends Sentry.Event>(event: E): E {
  if (event.request) {
    event.request.url = event.request.url && stripQuery(event.request.url)
    delete event.request.query_string
    stripUrlQueries(event.request.headers)
  }
  return event
}

const UNKNOWN_FILENAMES = new Set(['', '<anonymous>', '[native code]'])

/**
 * Every script of ours is served from `/_next/`. An error whose stack names files but none of them
 * there was thrown by a browser extension, a web proxy or another injected script. Frames without
 * a file name say nothing about where the error came from.
 */
export function isThirdPartyError(event: Sentry.Event): boolean {
  const filenames = (event.exception?.values ?? [])
    .flatMap((exception) => exception.stacktrace?.frames ?? [])
    .map((frame) => frame.filename?.trim() ?? '')
    .filter((filename) => !UNKNOWN_FILENAMES.has(filename))
  return filenames.length > 0 && !filenames.some((filename) => filename.includes('/_next/'))
}

export function stripDataQueries<T extends { data?: Record<string, unknown> }>(item: T): T {
  stripUrlQueries(item.data)
  return item
}

/** A span attribute is either its raw value or `{ value, unit }`. */
export function stripSpanQueries(span: StreamedSpan): StreamedSpan {
  for (const name of URL_FIELDS) {
    const attribute: unknown = span.attributes[name]
    if (typeof attribute === 'string') {
      span.attributes[name] = stripQuery(attribute)
    } else if (
      typeof attribute === 'object' &&
      attribute !== null &&
      'value' in attribute &&
      typeof attribute.value === 'string'
    ) {
      attribute.value = stripQuery(attribute.value)
    }
  }
  return span
}

export function updatePerformanceMonitoringConsent(granted: boolean): void {
  if (!Sentry.getClient()) return
  const replay = Sentry.getReplay()
  if (!granted) {
    void replay?.stop()
    return
  }
  if (!replay) {
    Sentry.addIntegration(Sentry.replayIntegration())
    return
  }
  // A replay stopped by an earlier opt-out resumes in on-error mode rather than full recording.
  if (!replay.getReplayId()) replay.startBuffering()
}
