import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readStoredCookiePreferences } from '@/lib/consent'
import { SENTRY_APPLICATION_KEY } from '@config/sentry'
import { monitoringIntegrations, updatePerformanceMonitoringConsent } from './monitoring'

const sentry = vi.hoisted(() => ({
  addIntegration: vi.fn(),
  getClient: vi.fn(),
  getReplay: vi.fn(),
  replayIntegration: vi.fn(() => ({ name: 'Replay' })),
  thirdPartyErrorFilterIntegration: vi.fn(() => ({ name: 'ThirdPartyErrorsFilter' })),
}))

vi.mock('@sentry/nextjs', () => sentry)
vi.mock('@/lib/consent', () => ({ readStoredCookiePreferences: vi.fn() }))

function storePerformanceChoice(performance: boolean) {
  vi.mocked(readStoredCookiePreferences).mockReturnValue({
    necessary: true,
    analytics: false,
    performance,
  })
}

describe('monitoringIntegrations', () => {
  const defaults = [{ name: 'BrowserSession' }, { name: 'Breadcrumbs' }]

  it('never includes the session pings', () => {
    expect(monitoringIntegrations(defaults)).toEqual([
      { name: 'Breadcrumbs' },
      { name: 'ThirdPartyErrorsFilter' },
    ])
    expect(sentry.thirdPartyErrorFilterIntegration).toHaveBeenCalledWith({
      filterKeys: [SENTRY_APPLICATION_KEY],
      behaviour: 'drop-error-if-exclusively-contains-third-party-frames',
      ignoreSentryInternalFrames: true,
    })
  })
})

describe('updatePerformanceMonitoringConsent', () => {
  beforeEach(() => {
    sentry.getClient.mockReturnValue({ getIntegrationByName: sentry.getReplay })
    storePerformanceChoice(true)
  })
  afterEach(() => vi.clearAllMocks())

  it('adds replay once when performance cookies are accepted', async () => {
    sentry.getReplay.mockReturnValue(undefined)
    sentry.addIntegration.mockImplementation((replay) => sentry.getReplay.mockReturnValue(replay))

    updatePerformanceMonitoringConsent(true)
    updatePerformanceMonitoringConsent(true)

    await vi.waitFor(() => expect(sentry.addIntegration).toHaveBeenCalledWith({ name: 'Replay' }))
    await vi.dynamicImportSettled()
    expect(sentry.addIntegration).toHaveBeenCalledOnce()
  })

  it('adds no replay when performance cookies are declined while it loads', async () => {
    sentry.getReplay.mockReturnValue(undefined)

    updatePerformanceMonitoringConsent(true)
    storePerformanceChoice(false)

    await vi.dynamicImportSettled()
    expect(sentry.addIntegration).not.toHaveBeenCalled()
  })

  it('stops a running replay when performance cookies are declined', () => {
    const stop = vi.fn()
    sentry.getReplay.mockReturnValue({ stop })

    updatePerformanceMonitoringConsent(false)

    expect(stop).toHaveBeenCalledOnce()
    expect(sentry.addIntegration).not.toHaveBeenCalled()
  })

  it('resumes a stopped replay in on-error mode after a renewed opt-in', () => {
    const startBuffering = vi.fn()
    sentry.getReplay.mockReturnValue({ getReplayId: () => undefined, startBuffering })

    updatePerformanceMonitoringConsent(true)

    expect(startBuffering).toHaveBeenCalledOnce()
    expect(sentry.addIntegration).not.toHaveBeenCalled()
  })

  it('leaves a running replay alone on a repeated opt-in', () => {
    const startBuffering = vi.fn()
    sentry.getReplay.mockReturnValue({ getReplayId: () => 'replay-1', startBuffering })

    updatePerformanceMonitoringConsent(true)

    expect(startBuffering).not.toHaveBeenCalled()
  })

  it('does nothing when Sentry is disabled', () => {
    sentry.getClient.mockReturnValue(undefined)

    updatePerformanceMonitoringConsent(true)

    expect(sentry.addIntegration).not.toHaveBeenCalled()
  })
})
