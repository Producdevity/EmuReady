import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { oauthState } from '@/server/services/oauthState.service'
import { PatreonError } from '@/server/services/patreon.service'
import { EntitlementSource } from '@orm'
import { createPatreonLinkService } from './patreon-link.service'
import type * as patreonService from '@/server/services/patreon.service'

const mocks = vi.hoisted(() => ({
  exchangeCode: vi.fn(),
  fetchIdentity: vi.fn(),
  campaignId: vi.fn(),
  hasPaidOnce: vi.fn(),
  hasActiveFromSource: vi.fn(),
  grant: vi.fn(),
  upsertExternalAccount: vi.fn(),
  recordProcessedWebhookEvent: vi.fn(),
}))

vi.mock('@/server/services/patreon.service', async (importOriginal) => ({
  ...(await importOriginal<typeof patreonService>()),
  patreonExchangeCode: mocks.exchangeCode,
  patreonFetchIdentity: mocks.fetchIdentity,
  getPatreonCampaignId: mocks.campaignId,
  hasPaidOnceForCampaign: mocks.hasPaidOnce,
}))

vi.mock('@/server/repositories/entitlements.repository', () => ({
  EntitlementsRepository: class MockEntitlementsRepository {
    hasActiveFromSource = mocks.hasActiveFromSource
    grant = mocks.grant
    upsertExternalAccount = mocks.upsertExternalAccount
    recordProcessedWebhookEvent = mocks.recordProcessedWebhookEvent
  },
}))

const USER_ID = '00000000-0000-4000-a000-000000000001'
const HEADERS = new Headers({ 'x-forwarded-proto': 'https', host: 'emuready.test' })
const service = createPatreonLinkService(prisma)

function callbackInput(userId = USER_ID) {
  return { code: 'code', state: oauthState.sign(userId, 600, 'https://signed.test/callback') }
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubEnv('INTERNAL_API_KEY', 'test-secret-that-is-long-enough-to-sign')
  vi.stubEnv('PATREON_CLIENT_ID', 'client')
  vi.stubEnv('PATREON_CLIENT_SECRET', 'secret')
  vi.stubEnv('PATREON_CAMPAIGN_ID', 'campaign')
  vi.stubEnv('PATREON_REDIRECT_URI', '')
  mocks.hasActiveFromSource.mockResolvedValue(false)
  mocks.exchangeCode.mockResolvedValue({ access_token: 'token' })
  mocks.fetchIdentity.mockResolvedValue({
    identity: { data: { id: 'patron', attributes: { email: 'patron@example.test' } } },
    raw: {},
  })
  mocks.campaignId.mockResolvedValue('campaign')
  mocks.hasPaidOnce.mockReturnValue(true)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('Patreon account linking', () => {
  it('sends the user to Patreon with a callback on the host they came from', () => {
    const url = new URL(service.start(USER_ID, HEADERS).url)

    expect(url.origin + url.pathname).toBe('https://www.patreon.com/oauth2/authorize')
    expect(url.searchParams.get('redirect_uri')).toBe('https://emuready.test/auth/patreon/callback')
    expect(oauthState.verify(url.searchParams.get('state') ?? '')).toMatchObject({
      sub: USER_ID,
      ru: 'https://emuready.test/auth/patreon/callback',
    })
  })

  it('refuses to start without client credentials', () => {
    vi.stubEnv('PATREON_CLIENT_SECRET', '')

    expect(() => service.start(USER_ID, HEADERS)).toThrow('not currently available')
  })

  it('grants access to a paying patron using the signed callback address', async () => {
    await expect(service.complete(USER_ID, callbackInput(), HEADERS)).resolves.toEqual({ ok: true })

    expect(mocks.exchangeCode).toHaveBeenCalledWith('code', 'https://signed.test/callback')
    expect(mocks.grant).toHaveBeenCalledWith(USER_ID, EntitlementSource.PATREON)
  })

  it('refuses a state signed for another user before contacting Patreon', async () => {
    await expect(
      service.complete(USER_ID, callbackInput('another-user'), HEADERS),
    ).rejects.toMatchObject({ kind: 'FORBIDDEN' })
    expect(mocks.exchangeCode).not.toHaveBeenCalled()
  })

  it('refreshes the linked account instead of granting access twice', async () => {
    mocks.hasActiveFromSource.mockResolvedValue(true)

    await expect(service.complete(USER_ID, callbackInput(), HEADERS)).resolves.toEqual({ ok: true })
    expect(mocks.grant).not.toHaveBeenCalled()
    expect(mocks.upsertExternalAccount).toHaveBeenCalledWith(
      expect.objectContaining({ userId: USER_ID, provider: 'patreon', externalId: 'patron' }),
    )
    expect(mocks.recordProcessedWebhookEvent).not.toHaveBeenCalled()
  })

  it('does not grant access without a paid month', async () => {
    mocks.hasPaidOnce.mockReturnValue(false)

    await expect(service.complete(USER_ID, callbackInput(), HEADERS)).resolves.toMatchObject({
      ok: false,
    })
    expect(mocks.grant).not.toHaveBeenCalled()
  })

  it('reports a used authorization code as a bad request', async () => {
    mocks.exchangeCode.mockRejectedValue(new PatreonError(400, 'invalid_grant'))

    await expect(service.complete(USER_ID, callbackInput(), HEADERS)).rejects.toMatchObject({
      kind: 'BAD_REQUEST',
    })
  })

  it('keeps the grant when saving the linked account fails', async () => {
    mocks.upsertExternalAccount.mockRejectedValue(new Error('unavailable'))

    await expect(service.complete(USER_ID, callbackInput(), HEADERS)).resolves.toEqual({ ok: true })
    expect(mocks.recordProcessedWebhookEvent).toHaveBeenCalledOnce()
  })
})
