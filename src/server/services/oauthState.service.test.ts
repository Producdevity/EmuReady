import crypto from 'node:crypto'
import { describe, it, expect, vi } from 'vitest'
import { oauthState } from './oauthState.service'

describe('oauthState', () => {
  it('signs and verifies tokens', () => {
    vi.stubEnv('INTERNAL_API_KEY', 'test-secret-Key-123')
    const token = oauthState.sign('user-123', 2)
    const payload = oauthState.verify(token)
    expect(payload.sub).toBe('user-123')
    expect(payload.exp).toBeGreaterThan(payload.iat)
  })

  it('rejects expired tokens', async () => {
    vi.stubEnv('INTERNAL_API_KEY', 'test-secret-Key-123')
    const token = oauthState.sign('user-123', -1)
    expect(() => oauthState.verify(token)).toThrow()
  })

  it.each([
    { sub: 'user-123', iat: 1, n: 'nonce' },
    { sub: 'user-123', iat: 1, exp: 'never', n: 'nonce' },
    { iat: 1, exp: 9_999_999_999, n: 'nonce' },
  ])('rejects the signed but incomplete payload %j', (payload) => {
    vi.stubEnv('INTERNAL_API_KEY', 'test-secret-Key-123')
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
    const signature = crypto
      .createHmac('sha256', 'test-secret-Key-123')
      .update(`${header}.${body}`)
      .digest('base64url')

    expect(() => oauthState.verify(`${header}.${body}.${signature}`)).toThrow('Invalid input')
  })
})
