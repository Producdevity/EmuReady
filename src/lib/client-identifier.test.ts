import { afterEach, describe, expect, it, vi } from 'vitest'
import { getClientIdentifier } from './client-identifier'

afterEach(() => vi.unstubAllEnvs())

describe('getClientIdentifier', () => {
  const headers = new Headers({
    'cf-connecting-ip': '203.0.113.10',
    'x-forwarded-for': '198.51.100.20, 10.0.0.1',
  })

  it('prefers cf-connecting-ip when TRUST_CF_CONNECTING_IP is true', () => {
    vi.stubEnv('TRUST_CF_CONNECTING_IP', 'true')
    expect(getClientIdentifier(headers)).toBe('203.0.113.10')
  })

  it('ignores forgeable cf-connecting-ip by default and uses x-forwarded-for', () => {
    vi.stubEnv('TRUST_CF_CONNECTING_IP', '')
    expect(getClientIdentifier(headers)).toBe('198.51.100.20')
  })

  it('falls back to x-real-ip, then unknown', () => {
    expect(getClientIdentifier(new Headers({ 'x-real-ip': '198.51.100.99' }))).toBe('198.51.100.99')
    expect(getClientIdentifier(new Headers())).toBe('unknown')
  })
})
