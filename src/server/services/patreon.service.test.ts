import { describe, expect, it, vi } from 'vitest'
import http from '@/rest/http'
import {
  hasActivePledgeForCampaign,
  hasPaidOnceForCampaign,
  PatreonError,
  patreonFetchIdentity,
} from './patreon.service'

vi.mock('@/rest/http', () => ({ default: { get: vi.fn(), post: vi.fn() } }))

const CAMPAIGN_ID = 'emuready'

function identityWith(campaignId: string, attributes: Record<string, unknown>) {
  return {
    included: [
      {
        type: 'member',
        attributes,
        relationships: { campaign: { data: { id: campaignId, type: 'campaign' } } },
      },
    ],
  }
}

describe('Patreon membership', () => {
  it('counts a payment to our campaign', () => {
    const identity = identityWith(CAMPAIGN_ID, { lifetime_support_cents: 100 })
    expect(hasPaidOnceForCampaign(identity, CAMPAIGN_ID)).toBe(true)
  })

  it('ignores a payment to another campaign', () => {
    const identity = identityWith('someone-else', { lifetime_support_cents: 100 })
    expect(hasPaidOnceForCampaign(identity, CAMPAIGN_ID)).toBe(false)
  })

  it('ignores a pledge that has not been paid yet', () => {
    const identity = identityWith(CAMPAIGN_ID, {
      lifetime_support_cents: 0,
      patron_status: 'active_patron',
    })
    expect(hasPaidOnceForCampaign(identity, CAMPAIGN_ID)).toBe(false)
    expect(hasActivePledgeForCampaign(identity, CAMPAIGN_ID)).toBe(true)
  })

  it('ignores an active pledge to another campaign and a former pledge to ours', () => {
    const other = identityWith('someone-else', { patron_status: 'active_patron' })
    const former = identityWith(CAMPAIGN_ID, { patron_status: 'former_patron' })
    expect(hasActivePledgeForCampaign(other, CAMPAIGN_ID)).toBe(false)
    expect(hasActivePledgeForCampaign(former, CAMPAIGN_ID)).toBe(false)
  })

  it.each([{}, { included: [null, { type: 'campaign' }, { type: 'member', attributes: 'x' }] }])(
    'finds no membership in an identity without members: %j',
    (identity) => {
      expect(hasPaidOnceForCampaign(identity, CAMPAIGN_ID)).toBe(false)
      expect(hasActivePledgeForCampaign(identity, CAMPAIGN_ID)).toBe(false)
    },
  )
})

describe('Patreon identity', () => {
  it('returns the identity and its stored copy', async () => {
    const body = { data: { id: 'patron-1', attributes: {} }, ...identityWith(CAMPAIGN_ID, {}) }
    vi.mocked(http.get).mockResolvedValueOnce({ status: 200, data: body })

    const result = await patreonFetchIdentity('token')

    expect(result.identity.data?.id).toBe('patron-1')
    expect(result.raw).toEqual(body)
  })

  it.each([null, 'text', { included: 'none' }])(
    'refuses an identity answer it cannot read: %j',
    async (body) => {
      vi.mocked(http.get).mockResolvedValueOnce({ status: 200, data: body })

      await expect(patreonFetchIdentity('token')).rejects.toBeInstanceOf(PatreonError)
    },
  )
})
