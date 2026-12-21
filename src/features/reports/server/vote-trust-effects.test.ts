import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { handleCommentVoteTrustEffects, handleListingVoteTrustEffects } from './vote-trust-effects'

const trust = vi.hoisted(() => ({ logAction: vi.fn(), reverseLogAction: vi.fn() }))

vi.mock('@/lib/trust/service', () => ({ TrustService: { inTransaction: () => trust } }))

beforeEach(() => {
  vi.clearAllMocks()
})

describe('vote changes without a known previous vote', () => {
  it.each(['updated', 'deleted'] as const)(
    'leaves trust alone for an %s report vote',
    async (action) => {
      await handleListingVoteTrustEffects({
        tx: prisma,
        action,
        currentValue: false,
        previousValue: null,
        userId: 'voter-1',
        listingId: 'report-1',
        listingType: 'handheld',
        authorId: 'author-1',
      })

      expect(trust.logAction).not.toHaveBeenCalled()
      expect(trust.reverseLogAction).not.toHaveBeenCalled()
    },
  )

  it('leaves trust alone for a removed comment vote', async () => {
    await handleCommentVoteTrustEffects({
      tx: prisma,
      trustAction: 'remove',
      newValue: false,
      previousValue: null,
      commentAuthorId: 'author-1',
      voterId: 'voter-1',
      commentId: 'comment-1',
      parentEntityId: 'report-1',
      listingType: 'handheld',
      updatedScore: 1,
      scoreChange: 0,
    })

    expect(trust.logAction).not.toHaveBeenCalled()
    expect(trust.reverseLogAction).not.toHaveBeenCalled()
  })
})
