import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { Role } from '@orm'
import { CommentsRepository } from './comments.repository'
import { PcListingsRepository } from './pc-listings.repository'

const mocks = vi.hoisted(() => ({
  comment: { findMany: vi.fn() },
  commentVote: { findMany: vi.fn() },
  listing: { findUnique: vi.fn() },
  pcListing: { findUnique: vi.fn() },
  pcListingComment: { findMany: vi.fn() },
  pcListingCommentVote: { findMany: vi.fn() },
  userBlock: { findMany: vi.fn() },
}))
vi.mock('@/server/db', () => ({ prisma: mocks }))

beforeEach(() => {
  vi.resetAllMocks()
  mocks.userBlock.findMany.mockResolvedValue([{ blockerId: 'me', blockedId: 'blocked' }])
  mocks.pcListingCommentVote.findMany.mockResolvedValue([])
  mocks.commentVote.findMany.mockResolvedValue([])
  mocks.listing.findUnique.mockResolvedValue({ authorId: null })
  mocks.pcListing.findUnique.mockResolvedValue({ authorId: null })
})

describe('comments of a report hidden by a block', () => {
  it('refuses the thread when the viewer blocked the report author', async () => {
    mocks.listing.findUnique.mockResolvedValue({ authorId: 'blocked' })
    mocks.comment.findMany.mockResolvedValue([])

    await expect(
      new CommentsRepository(prisma).listByListing('listing-1', undefined, 'me'),
    ).rejects.toThrow('You blocked the author of this Compatibility Report')
    await expect(
      new CommentsRepository(prisma).listThread('listing-1', {
        viewerId: 'me',
      }),
    ).rejects.toThrow('You blocked the author of this Compatibility Report')
  })

  it('refuses the PC thread when the report author blocked the viewer', async () => {
    mocks.userBlock.findMany.mockResolvedValue([{ blockerId: 'blocked', blockedId: 'me' }])
    mocks.pcListing.findUnique.mockResolvedValue({ authorId: 'blocked' })
    mocks.pcListingComment.findMany.mockResolvedValue([])

    await expect(
      new PcListingsRepository(prisma).listCommentThread('pc-1', { viewerId: 'me' }),
    ).rejects.toThrow('This Compatibility Report is not available')
  })

  it('skips the report lookup for signed-out viewers', async () => {
    mocks.comment.findMany.mockResolvedValue([])

    await new CommentsRepository(prisma).listByListing('listing-1')

    expect(mocks.listing.findUnique).not.toHaveBeenCalled()
  })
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

    const comments = await new PcListingsRepository(prisma).listCommentThread('pc-1', {
      viewerId: 'me',
    })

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

describe('reply chain authors', () => {
  const thread = [
    { id: 'root', parentId: null, userId: 'alice' },
    { id: 'sibling', parentId: 'root', userId: 'carol' },
    { id: 'reply', parentId: 'root', userId: 'bob' },
    { id: 'deep', parentId: 'reply', userId: 'alice' },
  ]

  it('lists the comment author and every ancestor author once, from one thread query', async () => {
    mocks.comment.findMany.mockResolvedValueOnce(thread)

    await expect(
      new CommentsRepository(prisma).replyChainAuthorIds('listing-1', 'deep'),
    ).resolves.toEqual(['alice', 'bob'])
    expect(mocks.comment.findMany).toHaveBeenCalledTimes(1)
    expect(mocks.comment.findMany).toHaveBeenCalledWith({
      where: { listingId: 'listing-1' },
      select: { id: true, parentId: true, userId: true },
    })
  })

  it('walks the PC report thread the same way', async () => {
    mocks.pcListingComment.findMany.mockResolvedValueOnce(thread)

    await expect(
      new PcListingsRepository(prisma).replyChainAuthorIds('pc-1', 'deep'),
    ).resolves.toEqual(['alice', 'bob'])
    expect(mocks.pcListingComment.findMany).toHaveBeenCalledTimes(1)
  })
})

describe('comments that must stay hidden', () => {
  const deleted = {
    id: 'deleted',
    parentId: null,
    userId: 'alice',
    content: 'Text its author removed',
    deletedAt: new Date('2026-12-01T10:00:00Z'),
    votes: [],
  }
  const handheld = () => new CommentsRepository(prisma)
  const pc = () => new PcListingsRepository(prisma)

  beforeEach(() => {
    mocks.comment.findMany.mockResolvedValue([deleted])
    mocks.pcListingComment.findMany.mockResolvedValue([deleted])
  })

  it.each([
    ['Handheld Report', () => handheld().listThread('listing-1', { viewerId: 'me' })],
    ['Handheld Report in the app', () => handheld().listByListing('listing-1', Role.USER, 'me')],
    ['Handheld Report in the app, signed out', () => handheld().listByListing('listing-1')],
    ['PC Report', () => pc().listCommentThread('pc-1', { viewerId: 'me' })],
  ])('never returns the text of a deleted comment: %s', async (_report, list) => {
    const comments = await list()

    expect(comments).toHaveLength(1)
    expect(comments[0]?.content).toBe('')
  })

  it.each([
    [
      'Handheld Report',
      mocks.comment.findMany,
      (viewerRole: Role) => handheld().listThread('listing-1', { viewerRole }),
    ],
    [
      'PC Report',
      mocks.pcListingComment.findMany,
      (viewerRole: Role) => pc().listCommentThread('pc-1', { viewerRole }),
    ],
  ])('leaves out banned authors for everyone below moderator: %s', async (_report, query, list) => {
    await list(Role.USER)
    expect(query.mock.calls[0]?.[0].where.user.userBans.none.isActive).toBe(true)

    await list(Role.MODERATOR)
    expect(query.mock.calls[1]?.[0].where.user).toBeUndefined()
  })
})
