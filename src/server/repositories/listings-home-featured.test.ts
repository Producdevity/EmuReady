import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { ListingsRepository } from './listings.repository'

const mocks = vi.hoisted(() => ({
  listing: { findMany: vi.fn() },
  verifiedDeveloper: { findMany: vi.fn() },
  userBlock: { findMany: vi.fn() },
}))
vi.mock('@/server/db', () => ({ prisma: mocks }))

const AUTHOR_ID = 'author-1'
const EMULATOR_ID = 'emulator-1'

function anonymousReport(id: string) {
  return {
    id,
    authorId: null,
    author: null,
    emulatorId: EMULATOR_ID,
    successRate: 0.4,
    upvoteCount: 7,
    downvoteCount: 3,
    voteCount: 10,
  }
}

beforeEach(() => {
  vi.resetAllMocks()
  mocks.userBlock.findMany.mockResolvedValue([])
  mocks.verifiedDeveloper.findMany.mockResolvedValue([])
})

describe('ListingsRepository.listHomeFeatured', () => {
  it('retains anonymous reports without transferring a surviving author developer status', async () => {
    const anonymous = anonymousReport('anonymous')
    const authored = {
      ...anonymousReport('authored'),
      authorId: AUTHOR_ID,
      author: { id: AUTHOR_ID, name: 'Report author' },
    }
    mocks.listing.findMany.mockResolvedValueOnce([anonymous, authored])
    mocks.verifiedDeveloper.findMany.mockResolvedValueOnce([
      { userId: AUTHOR_ID, emulatorId: EMULATOR_ID },
    ])

    const result = await new ListingsRepository(prisma).listHomeFeatured({})

    expect(result).toEqual([
      { ...anonymous, upVotes: 7, downVotes: 3, totalVotes: 10, isVerifiedDeveloper: false },
      { ...authored, upVotes: 7, downVotes: 3, totalVotes: 10, isVerifiedDeveloper: true },
    ])
    expect(mocks.verifiedDeveloper.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { OR: [{ userId: AUTHOR_ID, emulatorId: EMULATOR_ID }] },
      }),
    )
  })

  it('returns an all-anonymous selection without querying a null user ID', async () => {
    const reports = [anonymousReport('first'), anonymousReport('second')]
    mocks.listing.findMany.mockResolvedValueOnce(reports)

    const result = await new ListingsRepository(prisma).listHomeFeatured({})

    expect(result).toEqual(
      reports.map((report) => ({
        ...report,
        upVotes: 7,
        downVotes: 3,
        totalVotes: 10,
        isVerifiedDeveloper: false,
      })),
    )
    expect(mocks.verifiedDeveloper.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { OR: [] } }),
    )
  })
})
