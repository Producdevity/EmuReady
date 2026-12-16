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

describe('monitoringIntegrations', () => {
  const defaults = [{ name: 'BrowserSession' }, { name: 'Breadcrumbs' }]

  it('never includes the session pings and adds no replay without performance consent', () => {
    vi.mocked(readStoredCookiePreferences).mockReturnValue(null)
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

  it('adds replay after performance cookies are accepted', () => {
    vi.mocked(readStoredCookiePreferences).mockReturnValue({
      necessary: true,
      analytics: false,
      performance: true,
    })
    expect(monitoringIntegrations(defaults)).toEqual([
      { name: 'Breadcrumbs' },
      { name: 'ThirdPartyErrorsFilter' },
      { name: 'Replay' },
    ])
  })
})

describe('updatePerformanceMonitoringConsent', () => {
  beforeEach(() => sentry.getClient.mockReturnValue({}))
  afterEach(() => vi.clearAllMocks())

  it('adds replay when performance cookies are accepted', () => {
    sentry.getReplay.mockReturnValue(undefined)

    updatePerformanceMonitoringConsent(true)

    expect(sentry.addIntegration).toHaveBeenCalledWith({ name: 'Replay' })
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
