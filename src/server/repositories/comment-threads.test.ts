import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { CommentsRepository } from './comments.repository'
import { PcListingsRepository } from './pc-listings.repository'

const mocks = vi.hoisted(() => ({
  comment: { findMany: vi.fn() },
  pcListingComment: { findMany: vi.fn() },
  pcListingCommentVote: { findMany: vi.fn() },
  userBlock: { findMany: vi.fn() },
}))
vi.mock('@/server/db', () => ({ prisma: mocks }))

beforeEach(() => {
  vi.resetAllMocks()
  mocks.userBlock.findMany.mockResolvedValue([{ blockerId: 'me', blockedId: 'blocked' }])
  mocks.pcListingCommentVote.findMany.mockResolvedValue([])
})

describe('comment threads for a viewer with a block', () => {
  it('drops replies under a blocked author whose own comment the ban filter removed', async () => {
    mocks.comment.findMany
      .mockResolvedValueOnce([
        { id: 'root', parentId: null, userId: 'alice', votes: [] },
        { id: 'reply', parentId: 'banned-comment', userId: 'bob', votes: [] },
      ])
      .mockResolvedValueOnce([
        { id: 'root', parentId: null, userId: 'alice' },
        { id: 'banned-comment', parentId: 'root', userId: 'blocked' },
        { id: 'reply', parentId: 'banned-comment', userId: 'bob' },
      ])

    const comments = await new CommentsRepository(prisma).listByListing(
      'listing-1',
      undefined,
      'me',
    )

    expect(comments.map((comment) => comment.id)).toEqual(['root'])
  })

  it('removes block partners votes from visible comments', async () => {
    mocks.comment.findMany
      .mockResolvedValueOnce([
        {
          id: 'root',
          parentId: null,
          userId: 'alice',
          votes: [
            { id: 'v1', value: true, userId: 'blocked' },
            { id: 'v2', value: false, userId: 'bob' },
          ],
        },
      ])
      .mockResolvedValueOnce([{ id: 'root', parentId: null, userId: 'alice' }])

    const comments = await new CommentsRepository(prisma).listByListing(
      'listing-1',
      undefined,
      'me',
    )

    expect(comments[0]?.votes).toEqual([{ id: 'v2', value: false, userId: 'bob' }])
  })

  it('drops replies under a deleted PC comment by a blocked author', async () => {
    mocks.pcListingComment.findMany
      .mockResolvedValueOnce([
        { id: 'root', parentId: null, userId: 'alice' },
        { id: 'reply', parentId: 'deleted', userId: 'bob' },
      ])
      .mockResolvedValueOnce([
        { id: 'root', parentId: null, userId: 'alice' },
        { id: 'deleted', parentId: 'root', userId: 'blocked' },
        { id: 'reply', parentId: 'deleted', userId: 'bob' },
      ])

    const comments = await new PcListingsRepository(prisma).listCommentThread('pc-1', 'me')

    expect(comments.map((comment) => comment.id)).toEqual(['root'])
  })

  it('skips the thread lookup when the viewer has no blocks', async () => {
    mocks.userBlock.findMany.mockResolvedValue([])
    mocks.comment.findMany.mockResolvedValueOnce([
      { id: 'root', parentId: null, userId: 'alice', votes: [] },
    ])

    await new CommentsRepository(prisma).listByListing('listing-1', undefined, 'me')

    expect(mocks.comment.findMany).toHaveBeenCalledTimes(1)
  })
})
