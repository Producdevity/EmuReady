import * as Sentry from '@sentry/nextjs'
import { readStoredCookiePreferences } from '@/lib/consent'
import { logger } from '@/lib/logger'
import { TRACES_SAMPLE_RATE } from '@/lib/sentry-options'
import { SENTRY_APPLICATION_KEY } from '@config/sentry'

type Integration = Parameters<typeof Sentry.addIntegration>[0]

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
 * consent is withdrawn, and errors raised only by browser extensions, proxies and injected scripts.
 */
export function monitoringIntegrations(defaults: Integration[]): Integration[] {
  return [
    ...defaults.filter((integration) => integration.name !== 'BrowserSession'),
    Sentry.thirdPartyErrorFilterIntegration({
      filterKeys: [SENTRY_APPLICATION_KEY],
      behaviour: 'drop-error-if-exclusively-contains-third-party-frames',
      ignoreSentryInternalFrames: true,
    }),
  ]
}

function getReplay() {
  return Sentry.getClient()?.getIntegrationByName<ReturnType<typeof Sentry.replayIntegration>>(
    'Replay',
  )
}

async function addReplay() {
  try {
    const { replayIntegration } = await import('./session-replay')
    if (hasPerformanceConsent() && !getReplay()) Sentry.addIntegration(replayIntegration())
  } catch (error) {
    logger.warn('[Monitoring] session replay did not load', { error })
  }
}

export function updatePerformanceMonitoringConsent(granted: boolean): void {
  if (!Sentry.getClient()) return
  const replay = getReplay()
  if (!granted) {
    void replay?.stop()
    return
  }
  if (!replay) {
    void addReplay()
    return
  }
  // A replay stopped by an earlier opt-out resumes in on-error mode rather than full recording.
  if (!replay.getReplayId()) replay.startBuffering()
}
