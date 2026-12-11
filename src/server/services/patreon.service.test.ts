import { describe, expect, it } from 'vitest'
import { hasActivePledgeForCampaign, hasPaidOnceForCampaign } from './patreon.service'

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

  it.each([null, {}, { included: 'none' }, { included: [null, { type: 'campaign' }] }])(
    'finds no membership in an unexpected answer: %j',
    (identity) => {
      expect(hasPaidOnceForCampaign(identity, CAMPAIGN_ID)).toBe(false)
      expect(hasActivePledgeForCampaign(identity, CAMPAIGN_ID)).toBe(false)
    },
  )
})
