import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readStoredCookiePreferences } from '@/lib/consent'
import {
  isThirdPartyError,
  monitoringIntegrations,
  stripDataQueries,
  stripEventQueries,
  stripSpanQueries,
  updatePerformanceMonitoringConsent,
} from './monitoring'

const sentry = vi.hoisted(() => ({
  addIntegration: vi.fn(),
  getClient: vi.fn(),
  getReplay: vi.fn(),
  replayIntegration: vi.fn(() => ({ name: 'Replay' })),
}))

vi.mock('@sentry/nextjs', () => sentry)
vi.mock('@/lib/consent', () => ({ readStoredCookiePreferences: vi.fn() }))

describe('monitoringIntegrations', () => {
  const defaults = [{ name: 'BrowserSession' }, { name: 'Breadcrumbs' }]

  it('never includes the session pings and adds no replay without performance consent', () => {
    vi.mocked(readStoredCookiePreferences).mockReturnValue(null)
    expect(monitoringIntegrations(defaults)).toEqual([{ name: 'Breadcrumbs' }])
  })

  it('adds replay after performance cookies are accepted', () => {
    vi.mocked(readStoredCookiePreferences).mockReturnValue({
      necessary: true,
      analytics: false,
      performance: true,
    })
    expect(monitoringIntegrations(defaults)).toEqual([{ name: 'Breadcrumbs' }, { name: 'Replay' }])
  })
})

describe('query stripping', () => {
  it('removes queries from the page URL and referrer of an event', () => {
    expect(
      stripEventQueries({
        message: 'Failed',
        request: {
          url: 'https://www.emuready.com/games?search=secret#top',
          query_string: 'search=secret',
          headers: { Referer: 'https://www.emuready.com/?q=secret', 'User-Agent': 'Firefox' },
        },
      }),
    ).toEqual({
      message: 'Failed',
      request: {
        url: 'https://www.emuready.com/games',
        headers: { Referer: 'https://www.emuready.com/', 'User-Agent': 'Firefox' },
      },
    })
  })

  it('leaves an event without a request alone', () => {
    expect(stripEventQueries({ message: 'Failed' })).toEqual({ message: 'Failed' })
  })

  it('removes queries from breadcrumb URLs', () => {
    expect(
      stripDataQueries({
        data: {
          from: '/games?search=secret',
          to: '/games#secret',
          url: '/api/trpc/games.get?input=secret',
          'http.query': '?input=secret',
          status_code: 200,
        },
      }),
    ).toEqual({
      data: {
        from: '/games',
        to: '/games',
        url: '/api/trpc/games.get',
        'http.query': '',
        status_code: 200,
      },
    })
  })
})

describe('stripSpanQueries', () => {
  it('removes queries from raw and wrapped URL attributes and keeps the rest', () => {
    const span = stripSpanQueries({
      trace_id: 'trace',
      span_id: 'span',
      name: 'GET /api/trpc/games.get',
      start_timestamp: 1,
      status: 'ok',
      is_segment: true,
      attributes: {
        'url.full': 'https://www.emuready.com/api/trpc/games.get?input=secret',
        'http.query': { value: '?input=secret' },
        'http.request.header.referer': 'https://www.emuready.com/games#secret',
        'http.response.status_code': 200,
      },
    })

    expect(span.attributes).toEqual({
      'url.full': 'https://www.emuready.com/api/trpc/games.get',
      'http.query': { value: '' },
      'http.request.header.referer': 'https://www.emuready.com/games',
      'http.response.status_code': 200,
    })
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

describe('isThirdPartyError', () => {
  function errorFrom(...filenames: string[]) {
    return {
      exception: {
        values: [{ stacktrace: { frames: filenames.map((filename) => ({ filename })) } }],
      },
    }
  }

  it('flags errors thrown only by injected scripts', () => {
    expect(isThirdPartyError(errorFrom('app:///executors/200.js'))).toBe(true)
    expect(isThirdPartyError(errorFrom('app:///scripts/inpage.js', 'app:///listings'))).toBe(true)
    expect(isThirdPartyError(errorFrom('chrome-extension://abc/content.js'))).toBe(true)
  })

  it('keeps errors whose frames name no file', () => {
    expect(isThirdPartyError({ exception: { values: [{ stacktrace: { frames: [{}] } }] } })).toBe(
      false,
    )
    expect(isThirdPartyError(errorFrom('', '  ', '<anonymous>', '[native code]'))).toBe(false)
    expect(isThirdPartyError(errorFrom('<anonymous>', 'chrome-extension://abc/content.js'))).toBe(
      true,
    )
  })

  it('keeps errors that pass through our own bundle', () => {
    expect(
      isThirdPartyError(errorFrom('app:///executors/101.js', 'app:///_next/static/chunks/a.js')),
    ).toBe(false)
    expect(
      isThirdPartyError(
        errorFrom('https://www.emuready.com/_next/static/chunks/a.js', '<anonymous>'),
      ),
    ).toBe(false)
  })

  it('keeps errors without a stack, such as messages', () => {
    expect(isThirdPartyError({ message: 'Error fallback UI displayed' })).toBe(false)
    expect(isThirdPartyError({ exception: { values: [{ value: 'Failed' }] } })).toBe(false)
  })
})
