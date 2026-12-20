import { describe, expect, it } from 'vitest'
import { createContentSecurityPolicy } from './content-security-policy'

const PRODUCTION_KEY = 'pk_live_Y2xlcmsuZW11cmVhZHkuY29tJA'
const STAGING_KEY = 'pk_live_Y2xlcmsuc3RhZ2luZy5lbXVyZWFkeS5jb20k'
const DEVELOPMENT_KEY = `pk_test_${Buffer.from('calm-owl-12.clerk.accounts.dev$').toString('base64')}`

describe('createContentSecurityPolicy', () => {
  it('allows only the production Clerk host for the production key', () => {
    const policy = createContentSecurityPolicy(PRODUCTION_KEY)

    expect(policy).not.toContain('clerk.accounts.dev')
    expect(policy).not.toContain('clerk.staging.emuready.com')
    expect(policy).toContain('https://clerk.emuready.com')
    expect(policy).toContain('wss://clerk.emuready.com')
  })

  it('allows only the staging Clerk host for the staging key', () => {
    const policy = createContentSecurityPolicy(STAGING_KEY)

    expect(policy).not.toContain('clerk.accounts.dev')
    expect(policy).not.toMatch(/(?<![.\w])clerk\.emuready\.com/)
    expect(policy).toContain('https://clerk.staging.emuready.com')
    expect(policy).toContain('wss://clerk.staging.emuready.com')
  })

  it('allows only the one development instance for a development key, never the wildcard', () => {
    const policy = createContentSecurityPolicy(DEVELOPMENT_KEY)

    expect(policy).toContain('https://calm-owl-12.clerk.accounts.dev')
    expect(policy).toContain('wss://calm-owl-12.clerk.accounts.dev')
    expect(policy).not.toContain('*.clerk.accounts.dev')
    expect(policy).not.toContain('clerk.emuready.com')
  })

  it('allows Clerk fraud checks on any port', () => {
    const connectSrc = createContentSecurityPolicy(PRODUCTION_KEY)
      .split(';')
      .find((directive) => directive.trim().startsWith('connect-src'))

    expect(connectSrc).toContain('https://*.protect.clerk.com:*')
  })

  it('allows no Clerk instance host without a key', () => {
    const policy = createContentSecurityPolicy(undefined)

    expect(policy).not.toContain('clerk.accounts.dev')
    expect(policy).not.toContain('clerk.emuready.com')
  })

  it.each([
    'sk_live_abc',
    'pk_live_not base64',
    `pk_live_${Buffer.from('evil.com/x$').toString('base64')}`,
  ])('rejects %s', (key) => {
    expect(() => createContentSecurityPolicy(key)).toThrow('not a Clerk publishable key')
  })
})
