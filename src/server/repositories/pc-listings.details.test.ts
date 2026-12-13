import { beforeEach, describe, expect, it, vi } from 'vitest'
import { calculateWilsonScore } from '@/utils/wilson-score'

const mocks = vi.hoisted(() => ({
  db: {
    pcListing: { findFirst: vi.fn() },
    pcListingVote: { findUnique: vi.fn(), count: vi.fn() },
    verifiedDeveloper: { findFirst: vi.fn() },
    userBlock: { findMany: vi.fn() },
  },
}))

vi.mock('@/server/db', () => ({ prisma: mocks.db }))

const { prisma } = await import('@/server/db')
const { PcListingsRepository } = await import('./pc-listings.repository')

const PC_LISTING_ID = '00000000-0000-4000-a000-000000000010'
const VIEWER_ID = '00000000-0000-4000-a000-000000000002'
const AUTHOR_ID = '00000000-0000-4000-a000-000000000003'
const EMULATOR_ID = '00000000-0000-4000-a000-000000000004'

describe('PcListingsRepository.getByIdWithDetails', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.db.pcListing.findFirst.mockResolvedValue({
      id: PC_LISTING_ID,
      authorId: AUTHOR_ID,
      emulatorId: EMULATOR_ID,
      upvoteCount: 7,
      downvoteCount: 2,
    })
    mocks.db.pcListingVote.findUnique.mockResolvedValue({ value: true })
    mocks.db.verifiedDeveloper.findFirst.mockResolvedValue(null)
    mocks.db.userBlock.findMany.mockResolvedValue([])
  })

  it('reports the stored vote counters, as the report lists do', async () => {
    const details = await new PcListingsRepository(prisma).getByIdWithDetails(
      PC_LISTING_ID,
      false,
      VIEWER_ID,
    )

    expect(details).toMatchObject({
      upvotes: 7,
      downvotes: 2,
      upVotes: 7,
      downVotes: 2,
      successRate: calculateWilsonScore(7, 2),
      userVote: true,
      isVerifiedDeveloper: false,
    })
    expect(mocks.db.pcListingVote.count).not.toHaveBeenCalled()
  })
})
