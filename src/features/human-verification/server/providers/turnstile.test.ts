import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HUMAN_VERIFICATION_ACTION } from '@/features/human-verification/shared/constants'
import { getRequestIp, isTurnstileConfigured, verifyTurnstileToken } from './turnstile'

const fetchMock = vi.fn<typeof fetch>()

function answer(body: object, status = 200) {
  fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }))
}

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('TURNSTILE_SECRET_KEY', 'secret')
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://www.emuready.com')
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('turnstile provider', () => {
  it.each([
    ['', '', false],
    ['secret', '', false],
    ['', 'site-key', false],
    ['secret', 'site-key', true],
  ])('with secret "%s" and site key "%s" is configured: %s', (secret, siteKey, configured) => {
    vi.stubEnv('TURNSTILE_SECRET_KEY', secret)
    vi.stubEnv('NEXT_PUBLIC_TURNSTILE_SITE_KEY', siteKey)
    expect(isTurnstileConfigured()).toBe(configured)
  })

  it('prefers Cloudflare connecting IP over forwarded headers', () => {
    const headers = new Headers({
      'cf-connecting-ip': '203.0.113.10',
      'x-forwarded-for': '198.51.100.1, 198.51.100.2',
      'x-real-ip': '192.0.2.1',
    })

    expect(getRequestIp(headers)).toBe('203.0.113.10')
  })

  it('sends the token, secret and address to Cloudflare and accepts its yes', async () => {
    answer({ success: true, action: HUMAN_VERIFICATION_ACTION, hostname: 'www.emuready.com' })

    await expect(
      verifyTurnstileToken({ token: 'token', remoteIp: '203.0.113.10' }),
    ).resolves.toEqual({ success: true, errorCodes: [] })

    const [url, request] = fetchMock.mock.calls[0]
    expect(url).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify')
    expect(request).toMatchObject({ method: 'POST', signal: expect.any(AbortSignal) })
    const body = request?.body
    if (!(body instanceof URLSearchParams)) throw new Error('The body is not a form')
    expect(Object.fromEntries(body)).toMatchObject({
      secret: 'secret',
      response: 'token',
      remoteip: '203.0.113.10',
    })
  })

  it.each([
    ['another action', { action: 'login', hostname: 'www.emuready.com' }, 'action-mismatch'],
    ['no action', { hostname: 'www.emuready.com' }, 'action-mismatch'],
    ['no hostname', { action: HUMAN_VERIFICATION_ACTION }, 'hostname-missing'],
    [
      'another hostname',
      { action: HUMAN_VERIFICATION_ACTION, hostname: 'evil.example' },
      'hostname-mismatch',
    ],
  ])('refuses a successful answer for %s', async (_case, body, errorCode) => {
    answer({ success: true, ...body })

    await expect(verifyTurnstileToken({ token: 'token' })).resolves.toEqual({
      success: false,
      errorCodes: [errorCode],
    })
  })

  it('accepts the answer for the test keys of Cloudflare, which name another action', async () => {
    vi.stubEnv('TURNSTILE_SECRET_KEY', '1x0000000000000000000000000000000AA')
    answer({ success: true, action: 'test' })

    await expect(verifyTurnstileToken({ token: 'XXXX.DUMMY.TOKEN.XXXX' })).resolves.toEqual({
      success: true,
      errorCodes: [],
    })
  })

  it('passes on why Cloudflare refused a token', async () => {
    answer({ success: false, 'error-codes': ['timeout-or-duplicate'] })

    await expect(verifyTurnstileToken({ token: 'expired' })).resolves.toEqual({
      success: false,
      errorCodes: ['timeout-or-duplicate'],
    })
  })

  it('refuses without a secret key and asks nobody', async () => {
    vi.stubEnv('TURNSTILE_SECRET_KEY', '')

    await expect(verifyTurnstileToken({ token: 'token' })).resolves.toMatchObject({
      success: false,
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    ['takes too long', new DOMException('Timed out', 'TimeoutError'), 'siteverify-timeout'],
    ['cannot be reached', new Error('network unavailable'), 'siteverify-request-failed'],
  ])('refuses when Cloudflare %s', async (_case, error, errorCode) => {
    fetchMock.mockRejectedValue(error)

    await expect(verifyTurnstileToken({ token: 'token' })).resolves.toEqual({
      success: false,
      errorCodes: [errorCode],
    })
  })

  it('refuses when Cloudflare answers with an error status', async () => {
    answer({ success: true }, 500)

    await expect(verifyTurnstileToken({ token: 'token' })).resolves.toEqual({
      success: false,
      errorCodes: ['siteverify-http-500'],
    })
  })
})
