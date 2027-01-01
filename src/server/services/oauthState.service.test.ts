import crypto from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { oauthState } from './oauthState.service'

const SECRET = 'test-secret-Key-123'

beforeEach(() => {
  vi.stubEnv('INTERNAL_API_KEY', SECRET)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('oauthState', () => {
  it('signs and verifies tokens', () => {
    const token = oauthState.sign('user-123', 2)
    const payload = oauthState.verify(token)
    expect(payload.sub).toBe('user-123')
    expect(payload.exp).toBeGreaterThan(payload.iat)
  })

  it('rejects a token that was changed or signed with another secret', () => {
    const [header, , signature] = oauthState.sign('user-123', 2).split('.')
    const [, otherPayload] = oauthState.sign('user-456', 2).split('.')
    expect(() => oauthState.verify(`${header}.${otherPayload}.${signature}`)).toThrow()

    const token = oauthState.sign('user-123', 2)
    vi.stubEnv('INTERNAL_API_KEY', 'another-secret')
    expect(() => oauthState.verify(token)).toThrow()
  })

  it('rejects expired tokens', () => {
    const token = oauthState.sign('user-123', -1)
    expect(() => oauthState.verify(token)).toThrow()
  })

  it.each([
    { sub: 'user-123', iat: 1, n: 'nonce' },
    { sub: 'user-123', iat: 1, exp: 'never', n: 'nonce' },
    { iat: 1, exp: 9_999_999_999, n: 'nonce' },
  ])('rejects the signed but incomplete payload %j', (payload) => {
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url')
    const signature = crypto
      .createHmac('sha256', SECRET)
      .update(`${header}.${body}`)
      .digest('base64url')

    expect(() => oauthState.verify(`${header}.${body}.${signature}`)).toThrow('Invalid input')
  })
})
