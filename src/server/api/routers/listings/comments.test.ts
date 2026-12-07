import { describe, expect, it, beforeEach, vi } from 'vitest'
import { CommentsRepository } from '@/server/repositories/comments.repository'
import { Role } from '@orm/client'

vi.unmock('@/server/api/trpc')
vi.unmock('@/server/api/root')

const mockHandleCommentVoteTrustEffects = vi.fn().mockResolvedValue(undefined)
const mockEmitNotificationEvent = vi.fn()
const mockCheckSpamContent = vi.fn().mockResolvedValue(undefined)
const mockAnalyticsComment = vi.fn()
const mockAnalyticsCommentVote = vi.fn()
const mockAnalyticsFirstTimeAction = vi.fn()
const mockLoggerError = vi.fn()

vi.mock('@/server/utils/vote-trust-effects', () => ({
  handleCommentVoteTrustEffects: (...args: unknown[]) => mockHandleCommentVoteTrustEffects(...args),
  handleListingVoteTrustEffects: vi.fn(),
  handleVoteTrustEffects: vi.fn(),
}))

vi.mock('@/server/notifications/eventEmitter', () => ({
  notificationEventEmitter: { emitNotificationEvent: mockEmitNotificationEvent },
  NOTIFICATION_EVENTS: {
    COMMENT_VOTED: 'COMMENT_VOTED',
    LISTING_COMMENTED: 'LISTING_COMMENTED',
    COMMENT_REPLIED: 'COMMENT_REPLIED',
  },
}))

vi.mock('@/server/utils/query-builders', () => ({
  isUserBanned: vi.fn().mockResolvedValue(false),
}))

vi.mock('@/server/utils/spam-check', () => ({
  checkSpamContent: (...args: unknown[]) => mockCheckSpamContent(...args),
}))

vi.mock('@/lib/analytics', () => ({
  default: {
    engagement: {
      comment: (...args: unknown[]) => mockAnalyticsComment(...args),
      commentVote: (...args: unknown[]) => mockAnalyticsCommentVote(...args),
    },
    userJourney: {
      firstTimeAction: (...args: unknown[]) => mockAnalyticsFirstTimeAction(...args),
    },
  },
}))

vi.mock('@/lib/logger', () => ({
  logger: {
    error: (...args: unknown[]) => mockLoggerError(...args),
  },
}))

const { commentsRouter } = await import('./comments')

const USER_ID = '00000000-0000-4000-a000-000000000001'
const AUTHOR_ID = '00000000-0000-4000-a000-000000000002'
const REPORT_AUTHOR_ID = '00000000-0000-4000-a000-000000000003'
const REPLIER_ID = '00000000-0000-4000-a000-000000000004'
const LISTING_ID = '00000000-0000-4000-a000-000000000010'
const COMMENT_ID = '00000000-0000-4000-a000-000000000020'
const PARENT_COMMENT_ID = '00000000-0000-4000-a000-000000000021'

function createMockPrisma() {
  const mockTx = {
    commentVote: {
      create: vi.fn().mockResolvedValue({ userId: USER_ID, commentId: COMMENT_ID, value: true }),
      delete: vi.fn().mockResolvedValue(undefined),
      update: vi.fn().mockResolvedValue({ userId: USER_ID, commentId: COMMENT_ID, value: false }),
      findUnique: vi.fn().mockResolvedValue(null),
    },
    comment: {
      count: vi.fn().mockResolvedValue(1),
      create: vi.fn().mockResolvedValue({
        id: COMMENT_ID,
        content: 'Runs well with these settings',
        userId: USER_ID,
        listingId: LISTING_ID,
        parentId: null,
        user: { id: USER_ID, name: 'Test User', profileImage: null },
      }),
      findUnique: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
      update: vi.fn().mockResolvedValue({ id: COMMENT_ID, score: 1 }),
    },
    listing: {
      findUnique: vi.fn().mockResolvedValue({ id: LISTING_ID }),
    },
    user: {
      findUnique: vi.fn().mockResolvedValue({ id: USER_ID }),
    },
    userBlock: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(null),
    },
  }

  return {
    ...mockTx,
    $transaction: vi.fn(async (cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx)),
  }
}

type MockPrisma = ReturnType<typeof createMockPrisma>

function createCaller(overrides: { userId?: string; role?: Role; prisma?: MockPrisma } = {}) {
  const prisma = overrides.prisma ?? createMockPrisma()
  return {
    caller: commentsRouter.createCaller({
      session: {
        user: {
          id: overrides.userId ?? USER_ID,
          email: 'test@test.com',
          name: 'Test User',
          role: overrides.role ?? Role.USER,
          permissions: [],
          showNsfw: false,
        },
      },
      prisma: prisma as never,
      headers: new Headers(),
    }),
    prisma,
  }
}

function flushBackgroundTasks(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

describe('handheld comments router — voteComment', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  function setupCommentMocks(prisma: MockPrisma) {
    prisma.comment.findUnique.mockResolvedValue({
      id: COMMENT_ID,
      userId: AUTHOR_ID,
      listingId: LISTING_ID,
      listing: { authorId: REPORT_AUTHOR_ID },
    })
    prisma.comment.findMany.mockResolvedValue([
      { id: COMMENT_ID, parentId: null, userId: AUTHOR_ID },
    ])
    prisma.commentVote.findUnique.mockResolvedValue(null)
    prisma.comment.update.mockResolvedValue({ id: COMMENT_ID, score: 1 })
  }

  it('dispatches trust effects with listingType handheld on new upvote', async () => {
    const { caller, prisma } = createCaller()
    setupCommentMocks(prisma)

    await caller.vote({ commentId: COMMENT_ID, value: true })

    expect(mockHandleCommentVoteTrustEffects).toHaveBeenCalledWith(
      expect.objectContaining({
        trustAction: 'upvote',
        commentAuthorId: AUTHOR_ID,
        voterId: USER_ID,
        commentId: COMMENT_ID,
        parentEntityId: LISTING_ID,
        listingType: 'handheld',
      }),
    )
  })

  it('rejects the vote before writing when the comment or report author is a block partner', async () => {
    const { caller, prisma } = createCaller()
    setupCommentMocks(prisma)
    prisma.userBlock.findFirst.mockResolvedValue({ id: 'block-1' })

    await expect(caller.vote({ commentId: COMMENT_ID, value: true })).rejects.toThrow(
      'Cannot interact with this user',
    )
    expect(prisma.userBlock.findFirst).toHaveBeenCalledWith({
      where: {
        OR: [
          { blockerId: USER_ID, blockedId: { in: [REPORT_AUTHOR_ID, AUTHOR_ID] } },
          { blockedId: USER_ID, blockerId: { in: [REPORT_AUTHOR_ID, AUTHOR_ID] } },
        ],
      },
      select: { id: true },
    })
    expect(prisma.commentVote.create).not.toHaveBeenCalled()
    expect(mockHandleCommentVoteTrustEffects).not.toHaveBeenCalled()
  })

  it('rejects a vote on a reply below a block partner comment', async () => {
    const { caller, prisma } = createCaller()
    setupCommentMocks(prisma)
    prisma.comment.findUnique.mockResolvedValue({
      id: COMMENT_ID,
      userId: REPLIER_ID,
      listingId: LISTING_ID,
      parentId: PARENT_COMMENT_ID,
      listing: { authorId: REPORT_AUTHOR_ID },
    })
    prisma.comment.findMany.mockResolvedValue([
      { id: PARENT_COMMENT_ID, parentId: null, userId: AUTHOR_ID },
      { id: COMMENT_ID, parentId: PARENT_COMMENT_ID, userId: REPLIER_ID },
    ])
    prisma.userBlock.findFirst.mockResolvedValue({ id: 'block-1' })
    const replyChain = vi.spyOn(CommentsRepository.prototype, 'replyChainAuthorIds')

    await expect(caller.vote({ commentId: COMMENT_ID, value: true })).rejects.toThrow(
      'Cannot interact with this user',
    )
    expect(replyChain).toHaveBeenCalledWith(LISTING_ID, COMMENT_ID)
    replyChain.mockRestore()
    expect(prisma.userBlock.findFirst).toHaveBeenCalledWith({
      where: {
        OR: [
          { blockerId: USER_ID, blockedId: { in: [REPORT_AUTHOR_ID, REPLIER_ID, AUTHOR_ID] } },
          { blockedId: USER_ID, blockerId: { in: [REPORT_AUTHOR_ID, REPLIER_ID, AUTHOR_ID] } },
        ],
      },
      select: { id: true },
    })
    expect(prisma.commentVote.create).not.toHaveBeenCalled()
  })

  it('still removes a vote cast before the block', async () => {
    const { caller, prisma } = createCaller()
    setupCommentMocks(prisma)
    prisma.userBlock.findFirst.mockResolvedValue({ id: 'block-1' })
    prisma.commentVote.findUnique.mockResolvedValue({
      userId: USER_ID,
      commentId: COMMENT_ID,
      value: true,
    })

    await caller.vote({ commentId: COMMENT_ID, value: true })

    expect(prisma.commentVote.delete).toHaveBeenCalledWith({
      where: { userId_commentId: { userId: USER_ID, commentId: COMMENT_ID } },
    })
    expect(prisma.userBlock.findFirst).not.toHaveBeenCalled()
  })

  it('rejects changing a vote cast before the block', async () => {
    const { caller, prisma } = createCaller()
    setupCommentMocks(prisma)
    prisma.userBlock.findFirst.mockResolvedValue({ id: 'block-1' })
    prisma.commentVote.findUnique.mockResolvedValue({
      userId: USER_ID,
      commentId: COMMENT_ID,
      value: true,
    })

    await expect(caller.vote({ commentId: COMMENT_ID, value: false })).rejects.toThrow(
      'Cannot interact with this user',
    )
    expect(prisma.commentVote.update).not.toHaveBeenCalled()
  })

  it('dispatches trust effects with change action on vote flip', async () => {
    const { caller, prisma } = createCaller()
    setupCommentMocks(prisma)
    prisma.commentVote.findUnique.mockResolvedValue({
      userId: USER_ID,
      commentId: COMMENT_ID,
      value: true,
    })

    await caller.vote({ commentId: COMMENT_ID, value: false })

    expect(mockHandleCommentVoteTrustEffects).toHaveBeenCalledWith(
      expect.objectContaining({
        trustAction: 'change',
        previousValue: true,
        newValue: false,
        listingType: 'handheld',
      }),
    )
  })

  it('dispatches trust effects with remove action on toggle-off', async () => {
    const { caller, prisma } = createCaller()
    setupCommentMocks(prisma)
    prisma.commentVote.findUnique.mockResolvedValue({
      userId: USER_ID,
      commentId: COMMENT_ID,
      value: true,
    })

    await caller.vote({ commentId: COMMENT_ID, value: true })

    expect(mockHandleCommentVoteTrustEffects).toHaveBeenCalledWith(
      expect.objectContaining({
        trustAction: 'remove',
        listingType: 'handheld',
      }),
    )
  })

  it('emits COMMENT_VOTED on new upvote', async () => {
    const { caller, prisma } = createCaller()
    setupCommentMocks(prisma)

    await caller.vote({ commentId: COMMENT_ID, value: true })

    expect(mockEmitNotificationEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: 'COMMENT_VOTED',
        entityId: COMMENT_ID,
        payload: expect.objectContaining({ voteValue: true, commentId: COMMENT_ID }),
      }),
    )
  })

  it('does NOT emit COMMENT_VOTED on toggle-off', async () => {
    const { caller, prisma } = createCaller()
    setupCommentMocks(prisma)
    prisma.commentVote.findUnique.mockResolvedValue({
      userId: USER_ID,
      commentId: COMMENT_ID,
      value: true,
    })

    await caller.vote({ commentId: COMMENT_ID, value: true })

    expect(mockEmitNotificationEvent).not.toHaveBeenCalled()
  })

  it('fetches existingVote inside the $transaction callback', async () => {
    const { caller, prisma } = createCaller()
    setupCommentMocks(prisma)

    await caller.vote({ commentId: COMMENT_ID, value: true })

    const txCall = vi.mocked(prisma.$transaction).mock.invocationCallOrder[0]
    const findUniqueCall = prisma.commentVote.findUnique.mock.invocationCallOrder[0]
    expect(txCall).toBeDefined()
    expect(findUniqueCall).toBeDefined()
    expect(findUniqueCall).toBeGreaterThan(txCall as number)
  })
})

describe('handheld comments router — create', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('runs spam checks before creating a handheld comment', async () => {
    const { caller, prisma } = createCaller()

    await caller.create({
      listingId: LISTING_ID,
      content: 'Runs well with these settings',
    })

    expect(mockCheckSpamContent).toHaveBeenCalledWith({
      prisma,
      userId: USER_ID,
      content: 'Runs well with these settings',
      entityType: 'comment',
      challengeMode: 'challenge',
      humanVerificationToken: undefined,
      headers: expect.any(Headers),
    })
    expect(prisma.comment.create).toHaveBeenCalled()
  })

  it('emits listing comment notification and analytics for a top-level comment', async () => {
    const { caller } = createCaller()

    await caller.create({
      listingId: LISTING_ID,
      content: 'Runs well with these settings',
    })

    expect(mockEmitNotificationEvent).toHaveBeenCalledWith({
      eventType: 'LISTING_COMMENTED',
      entityType: 'listing',
      entityId: LISTING_ID,
      triggeredBy: USER_ID,
      payload: {
        listingId: LISTING_ID,
        commentId: COMMENT_ID,
        parentId: undefined,
        commentText: 'Runs well with these settings',
      },
    })
    expect(mockAnalyticsComment).toHaveBeenCalledWith({
      action: 'created',
      commentId: COMMENT_ID,
      listingId: LISTING_ID,
      isReply: false,
      contentLength: 'Runs well with these settings'.length,
    })
    await flushBackgroundTasks()

    expect(mockAnalyticsFirstTimeAction).toHaveBeenCalledWith({
      userId: USER_ID,
      action: 'first_comment',
    })
  })

  it('emits reply notification and analytics for a child comment', async () => {
    const { caller, prisma } = createCaller()
    prisma.comment.findUnique.mockResolvedValue({ listingId: LISTING_ID })

    await caller.create({
      listingId: LISTING_ID,
      content: 'Replying with more settings',
      parentId: PARENT_COMMENT_ID,
    })

    expect(prisma.comment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          parent: { connect: { id: PARENT_COMMENT_ID } },
        }),
      }),
    )
    expect(mockEmitNotificationEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: 'COMMENT_REPLIED',
        payload: expect.objectContaining({
          listingId: LISTING_ID,
          commentId: COMMENT_ID,
          parentId: PARENT_COMMENT_ID,
          commentText: 'Replying with more settings',
        }),
      }),
    )
    expect(mockAnalyticsComment).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'reply',
        isReply: true,
      }),
    )
  })

  it('rejects a reply anywhere below a block partner comment', async () => {
    const { caller, prisma } = createCaller()
    prisma.comment.findUnique.mockResolvedValue({ listingId: LISTING_ID, userId: USER_ID })
    prisma.comment.findMany.mockResolvedValue([
      { id: COMMENT_ID, parentId: null, userId: AUTHOR_ID },
      { id: PARENT_COMMENT_ID, parentId: COMMENT_ID, userId: USER_ID },
    ])
    prisma.listing.findUnique.mockResolvedValue({ authorId: USER_ID })
    prisma.userBlock.findFirst.mockResolvedValue({ id: 'block-1' })

    await expect(
      caller.create({
        listingId: LISTING_ID,
        content: 'Replying inside a blocked thread',
        parentId: PARENT_COMMENT_ID,
      }),
    ).rejects.toThrow('Cannot interact with this user')

    expect(prisma.comment.findMany).toHaveBeenCalledWith({
      where: { listingId: LISTING_ID },
      select: { id: true, parentId: true, userId: true },
    })
    expect(prisma.userBlock.findFirst).toHaveBeenCalledWith({
      where: {
        OR: [
          { blockerId: USER_ID, blockedId: { in: [AUTHOR_ID] } },
          { blockedId: USER_ID, blockerId: { in: [AUTHOR_ID] } },
        ],
      },
      select: { id: true },
    })
    expect(prisma.comment.create).not.toHaveBeenCalled()
  })

  it('does not track first comment journey analytics after the first comment', async () => {
    const { caller, prisma } = createCaller()
    prisma.comment.count.mockResolvedValue(2)

    await caller.create({
      listingId: LISTING_ID,
      content: 'Another comment',
    })

    await flushBackgroundTasks()

    expect(mockAnalyticsFirstTimeAction).not.toHaveBeenCalled()
  })

  it('returns the created comment when first-comment analytics fails', async () => {
    const analyticsError = new Error('count failed')
    const { caller, prisma } = createCaller()
    prisma.comment.count.mockRejectedValue(analyticsError)

    const result = await caller.create({
      listingId: LISTING_ID,
      content: 'Runs well with these settings',
    })

    expect(result.id).toBe(COMMENT_ID)
    expect(prisma.comment.create).toHaveBeenCalled()

    await flushBackgroundTasks()

    expect(mockLoggerError).toHaveBeenCalledWith(
      '[ListingCommentService] Failed to track first comment analytics',
      expect.any(Error),
      {
        userId: USER_ID,
        commentId: COMMENT_ID,
      },
    )
  })

  it('does not check spam or create when the listing is missing', async () => {
    const { caller, prisma } = createCaller()
    prisma.listing.findUnique.mockResolvedValue(null)

    await expect(
      caller.create({
        listingId: LISTING_ID,
        content: 'Runs well with these settings',
      }),
    ).rejects.toThrow('Report not found')

    expect(mockCheckSpamContent).not.toHaveBeenCalled()
    expect(prisma.comment.create).not.toHaveBeenCalled()
  })

  it('does not check spam or create when the parent comment is missing', async () => {
    const { caller, prisma } = createCaller()
    prisma.comment.findUnique.mockResolvedValue(null)

    await expect(
      caller.create({
        listingId: LISTING_ID,
        content: 'Replying with more settings',
        parentId: PARENT_COMMENT_ID,
      }),
    ).rejects.toThrow('Parent comment not found')

    expect(mockCheckSpamContent).not.toHaveBeenCalled()
    expect(prisma.comment.create).not.toHaveBeenCalled()
  })

  it('does not check spam or create when the parent comment belongs to another handheld report', async () => {
    const { caller, prisma } = createCaller()
    prisma.comment.findUnique.mockResolvedValue({
      listingId: '00000000-0000-4000-a000-000000000099',
    })

    await expect(
      caller.create({
        listingId: LISTING_ID,
        content: 'Replying with more settings',
        parentId: PARENT_COMMENT_ID,
      }),
    ).rejects.toThrow('Parent comment not found')

    expect(mockCheckSpamContent).not.toHaveBeenCalled()
    expect(prisma.comment.create).not.toHaveBeenCalled()
  })

  it('passes a human verification token to the spam check when retrying creation', async () => {
    const { caller, prisma } = createCaller()

    await caller.create({
      listingId: LISTING_ID,
      content: 'Amazing!! This runs perfectly!!',
      humanVerificationToken: 'verification-token',
    })

    expect(mockCheckSpamContent).toHaveBeenCalledWith({
      prisma,
      userId: USER_ID,
      content: 'Amazing!! This runs perfectly!!',
      entityType: 'comment',
      challengeMode: 'challenge',
      humanVerificationToken: 'verification-token',
      headers: expect.any(Headers),
    })
    expect(prisma.comment.create).toHaveBeenCalled()
  })
})

describe('handheld comments router — edit', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('updates the comment without sending a notification', async () => {
    const { caller, prisma } = createCaller()
    prisma.comment.findUnique.mockResolvedValue({
      id: COMMENT_ID,
      content: 'Runs well',
      userId: USER_ID,
      listingId: LISTING_ID,
      deletedAt: null,
      user: { id: USER_ID },
      listing: { id: LISTING_ID, authorId: REPORT_AUTHOR_ID, pinnedCommentId: null },
    })
    prisma.comment.update.mockResolvedValue({
      id: COMMENT_ID,
      content: 'Runs well at 60 FPS',
      listingId: LISTING_ID,
    })

    await caller.edit({ commentId: COMMENT_ID, content: 'Runs well at 60 FPS' })

    expect(prisma.comment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: COMMENT_ID },
        data: expect.objectContaining({ content: 'Runs well at 60 FPS', isEdited: true }),
      }),
    )
    expect(mockEmitNotificationEvent).not.toHaveBeenCalled()
  })
})
