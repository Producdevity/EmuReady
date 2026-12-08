import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import analytics from '@/lib/analytics'
import { logger } from '@/lib/logger'
import { prisma as database } from '@/server/db'
import { ListingsRepository } from '@/server/repositories/listings.repository'
import { paginate } from '@/server/utils/pagination'
import { trackTrustScoreChange, type TrustScoreChange } from '@/server/utils/trust-score-analytics'
import { type handleListingVoteTrustEffects } from '@/server/utils/vote-trust-effects'
import { calculateWilsonScore } from '@/utils/wilson-score'
import { type Prisma, Role, TrustAction, type Vote } from '@orm/client'

vi.unmock('@/server/api/trpc')
vi.unmock('@/server/api/root')

// Stub the api-keys schema so it doesn't pull unmocked enums from @orm
vi.mock('@/schemas/apiAccess', () => ({
  GetApiKeyUsageSchema: {},
  CreateApiKeySchema: {},
  UpdateApiKeySchema: {},
  RevokeApiKeySchema: {},
  ListApiKeysSchema: {},
}))

vi.mock('@/server/repositories/api-keys.repository', () => ({
  ApiKeysRepository: vi.fn().mockImplementation(function MockApiKeysRepository() {
    return {}
  }),
}))

const mockApplyTrustAction = vi.fn().mockResolvedValue(undefined)
const mockHandleListingVoteTrustEffects = vi
  .fn<typeof handleListingVoteTrustEffects>()
  .mockResolvedValue(undefined)
const mockHandleCommentVoteTrustEffects = vi.fn().mockResolvedValue(undefined)
const mockLogAction = vi.fn().mockResolvedValue(undefined)

vi.mock('@/lib/trust/service', () => ({
  applyTrustAction: (...args: unknown[]) => mockApplyTrustAction(...args),
  TrustService: vi.fn().mockImplementation(function MockTrustService() {
    return { logAction: mockLogAction }
  }),
}))

vi.mock('@/server/utils/vote-trust-effects', () => ({
  handleListingVoteTrustEffects: (input: Parameters<typeof handleListingVoteTrustEffects>[0]) =>
    mockHandleListingVoteTrustEffects(input),
  handleCommentVoteTrustEffects: (...args: unknown[]) => mockHandleCommentVoteTrustEffects(...args),
}))

vi.mock('@/server/utils/vote-counts', () => ({
  updateListingVoteCounts: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('@/lib/analytics', () => ({
  default: {
    engagement: { vote: vi.fn(), commentVote: vi.fn() },
    userJourney: { firstTimeAction: vi.fn() },
  },
}))

vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn() } }))
vi.mock('@/server/utils/trust-score-analytics', () => ({ trackTrustScoreChange: vi.fn() }))

const models = vi.hoisted(() => ({
  vote: { create: vi.fn(), delete: vi.fn(), update: vi.fn(), findUnique: vi.fn() },
  commentVote: { create: vi.fn(), delete: vi.fn(), update: vi.fn(), findUnique: vi.fn() },
  comment: { findUnique: vi.fn(), update: vi.fn() },
  listing: { findUnique: vi.fn(), findMany: vi.fn() },
  trustActionLog: { findMany: vi.fn() },
  userBlock: { findMany: vi.fn(), findFirst: vi.fn() },
  $transaction: vi.fn(),
}))
vi.mock('@/server/db', () => ({ prisma: models }))

const mockReplyChainAuthorIds = vi.hoisted(() => vi.fn())
vi.mock('@/server/repositories/comments.repository', () => ({
  CommentsRepository: vi.fn().mockImplementation(function MockCommentsRepository() {
    return {
      listByListing: vi.fn().mockResolvedValue([]),
      replyChainAuthorIds: mockReplyChainAuthorIds,
    }
  }),
}))

const mockRecordReportVoteNotification = vi.fn()
const mockRecordCommentVoted = vi.fn()
const mockRecordCommentCreated = vi.fn()
vi.mock('@/server/notifications/events/report-events', () => ({
  recordReportVoted: (...args: unknown[]) => mockRecordReportVoteNotification(...args),
}))
vi.mock('@/server/notifications/events/comment-events', () => ({
  recordCommentVoted: (...args: unknown[]) => mockRecordCommentVoted(...args),
  recordCommentCreated: (...args: unknown[]) => mockRecordCommentCreated(...args),
}))

const mockCreateHandheldComment = vi.hoisted(() => vi.fn())
vi.mock('@/server/services/report-comment.service', () => ({
  ReportCommentService: class {
    createHandheld = mockCreateHandheldComment
  },
}))

const { mobileListingsRouter } = await import('./listings')

const USER_ID = '00000000-0000-4000-a000-000000000001'
const AUTHOR_ID = '00000000-0000-4000-a000-000000000002'
const REPORT_AUTHOR_ID = '00000000-0000-4000-a000-000000000003'
const REPLIER_ID = '00000000-0000-4000-a000-000000000004'
const LISTING_ID = '00000000-0000-4000-a000-000000000010'
const COMMENT_ID = '00000000-0000-4000-a000-000000000020'
// Its own $transaction spy, so a call made with the root client does not match it.
const transaction: Prisma.TransactionClient = { ...database, $transaction: vi.fn() }
const trustChange: TrustScoreChange = {
  userId: USER_ID,
  action: TrustAction.UPVOTE,
  oldScore: 100,
  newScore: 101,
  delta: 1,
}

function voteRecord(value: boolean): Vote {
  return {
    id: 'vote-1',
    value,
    userId: USER_ID,
    listingId: LISTING_ID,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    nullifiedAt: null,
  }
}

function createCaller(viewerId: string | null = USER_ID) {
  return {
    caller: mobileListingsRouter.createCaller({
      session: {
        user: {
          id: USER_ID,
          email: 'test@test.com',
          name: 'Test User',
          role: Role.USER,
          permissions: [],
          showNsfw: false,
        },
      },
      prisma: database,
      headers: new Headers(),
      apiKey: null,
      viewerId,
    }),
    prisma: models,
  }
}

describe('mobile listings trust integration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRecordReportVoteNotification.mockReset().mockResolvedValue(undefined)
    mockRecordCommentVoted.mockReset().mockResolvedValue(undefined)
    mockRecordCommentCreated.mockReset().mockResolvedValue(undefined)
    mockHandleListingVoteTrustEffects.mockReset().mockResolvedValue(undefined)
    vi.mocked(analytics.engagement.vote).mockReset()
    vi.mocked(analytics.userJourney.firstTimeAction).mockReset()
    models.$transaction
      .mockReset()
      .mockImplementation(async (run: (tx: Prisma.TransactionClient) => Promise<unknown>) =>
        run(transaction),
      )
    models.userBlock.findMany.mockReset().mockResolvedValue([])
    models.userBlock.findFirst.mockReset().mockResolvedValue(null)
    models.vote.findUnique.mockReset().mockResolvedValue(null)
    models.vote.create.mockReset().mockResolvedValue(voteRecord(true))
    models.vote.update.mockReset().mockResolvedValue(voteRecord(false))
    models.vote.delete.mockReset().mockResolvedValue(undefined)
    models.trustActionLog.findMany.mockReset().mockResolvedValue([{ id: 'vote-action-1' }])
    models.commentVote.findUnique.mockReset().mockResolvedValue(null)
    models.commentVote.create
      .mockReset()
      .mockResolvedValue({ userId: USER_ID, commentId: COMMENT_ID, value: true })
    models.commentVote.update
      .mockReset()
      .mockResolvedValue({ userId: USER_ID, commentId: COMMENT_ID, value: false })
    models.commentVote.delete.mockReset().mockResolvedValue(undefined)
    models.comment.update.mockReset().mockResolvedValue({ id: COMMENT_ID, score: 1 })
    models.comment.findUnique.mockReset()
    models.listing.findUnique.mockReset().mockResolvedValue({ authorId: AUTHOR_ID })
    mockReplyChainAuthorIds.mockReset().mockResolvedValue([AUTHOR_ID])
  })

  describe('vote', () => {
    it('calls handleListingVoteTrustEffects with tx on new upvote', async () => {
      const { caller } = createCaller()

      await caller.vote({ listingId: LISTING_ID, value: true })

      expect(mockHandleListingVoteTrustEffects).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'created',
          currentValue: true,
          previousValue: null,
          userId: USER_ID,
          listingId: LISTING_ID,
          listingType: 'handheld',
          authorId: AUTHOR_ID,
          tx: expect.any(Object),
        }),
      )
    })

    it('calls handleListingVoteTrustEffects with action deleted on vote toggle', async () => {
      const { caller, prisma } = createCaller()
      prisma.vote.findUnique.mockResolvedValue(voteRecord(true))

      await caller.vote({ listingId: LISTING_ID, value: true })

      expect(mockHandleListingVoteTrustEffects).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'deleted',
          previousValue: true,
          listingType: 'handheld',
          tx: expect.any(Object),
        }),
      )
    })

    it('calls handleListingVoteTrustEffects with action updated on vote change', async () => {
      const { caller, prisma } = createCaller()
      prisma.vote.findUnique.mockResolvedValue(voteRecord(true))

      await caller.vote({ listingId: LISTING_ID, value: false })

      expect(mockHandleListingVoteTrustEffects).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'updated',
          currentValue: false,
          previousValue: true,
          tx: expect.any(Object),
        }),
      )
    })

    it('runs trust call inside the transaction', async () => {
      const { caller, prisma } = createCaller()

      await caller.vote({ listingId: LISTING_ID, value: true })

      expect(prisma.$transaction).toHaveBeenCalledTimes(1)
      expect(mockHandleListingVoteTrustEffects).toHaveBeenCalledWith(
        expect.objectContaining({ tx: transaction }),
      )
    })

    it('records LISTING_VOTED in the vote transaction', async () => {
      const { caller } = createCaller()

      await caller.vote({ listingId: LISTING_ID, value: true })

      expect(mockRecordReportVoteNotification).toHaveBeenCalledWith(transaction, {
        listingId: LISTING_ID,
        listingType: 'handheld',
        userId: USER_ID,
        action: 'created',
        value: true,
      })
    })

    it('passes the deleted action on toggle-off, which records nothing', async () => {
      const { caller, prisma } = createCaller()
      prisma.vote.findUnique.mockResolvedValue(voteRecord(true))

      await caller.vote({ listingId: LISTING_ID, value: true })

      expect(mockRecordReportVoteNotification).toHaveBeenCalledWith(
        transaction,
        expect.objectContaining({ action: 'deleted' }),
      )
    })

    it.each(['created', 'updated', 'deleted'] as const)(
      'preserves the mobile %s response and tracks the vote direction',
      async (action) => {
        const { caller, prisma } = createCaller()
        const value = action !== 'updated'
        if (action !== 'created') prisma.vote.findUnique.mockResolvedValue(voteRecord(true))

        const result = await caller.vote({ listingId: LISTING_ID, value })

        expect(result).toEqual(
          action === 'deleted' ? { id: 'vote-1', value: null, removed: true } : voteRecord(value),
        )
        expect(analytics.engagement.vote).toHaveBeenCalledExactlyOnceWith({
          listingId: LISTING_ID,
          voteValue: action === 'deleted' ? null : value,
          previousVote: action === 'created' ? null : true,
        })
        if (action === 'created') {
          expect(prisma.trustActionLog.findMany).toHaveBeenCalledExactlyOnceWith({
            where: { userId: USER_ID, action: { in: [TrustAction.UPVOTE, TrustAction.DOWNVOTE] } },
            select: { id: true },
            take: 2,
          })
          expect(analytics.userJourney.firstTimeAction).toHaveBeenCalledExactlyOnceWith({
            userId: USER_ID,
            action: 'first_vote',
          })
        } else {
          expect(prisma.trustActionLog.findMany).not.toHaveBeenCalled()
          expect(analytics.userJourney.firstTimeAction).not.toHaveBeenCalled()
        }
      },
    )

    it('does not track a first-vote milestone for an established voter', async () => {
      const { caller, prisma } = createCaller()
      prisma.trustActionLog.findMany.mockResolvedValue([{ id: 'action-1' }, { id: 'action-2' }])
      await caller.vote({ listingId: LISTING_ID, value: true })
      expect(analytics.engagement.vote).toHaveBeenCalledOnce()
      expect(analytics.userJourney.firstTimeAction).not.toHaveBeenCalled()
    })

    it('waits for commit before publishing trust changes and vote effects', async () => {
      const { caller, prisma } = createCaller()
      const commit = Promise.withResolvers<void>()
      mockHandleListingVoteTrustEffects.mockImplementation(async (input) => {
        input.trustChanges.push(trustChange)
      })
      prisma.$transaction.mockImplementationOnce(
        async (run: (tx: Prisma.TransactionClient) => Promise<unknown>) => {
          const result = await run(transaction)
          await commit.promise
          return result
        },
      )
      const pending = caller.vote({ listingId: LISTING_ID, value: true })
      try {
        await vi.waitFor(() => expect(mockHandleListingVoteTrustEffects).toHaveBeenCalledOnce())
        expect(trackTrustScoreChange).not.toHaveBeenCalled()
        expect(analytics.engagement.vote).not.toHaveBeenCalled()
        expect(prisma.trustActionLog.findMany).not.toHaveBeenCalled()
        commit.resolve()
        await expect(pending).resolves.toEqual(voteRecord(true))
        expect(trackTrustScoreChange).toHaveBeenCalledExactlyOnceWith(trustChange)
        expect(analytics.engagement.vote).toHaveBeenCalledOnce()
      } finally {
        commit.resolve()
      }
    })

    it('fails the vote and publishes no vote effects when LISTING_VOTED cannot be recorded', async () => {
      const { caller } = createCaller()
      const error = new Error('outbox unavailable')
      mockHandleListingVoteTrustEffects.mockImplementation(async (input) => {
        input.trustChanges.push(trustChange)
      })
      mockRecordReportVoteNotification.mockRejectedValueOnce(error)

      await expect(caller.vote({ listingId: LISTING_ID, value: true })).rejects.toThrow(
        'outbox unavailable',
      )
      expect(trackTrustScoreChange).not.toHaveBeenCalled()
      expect(analytics.engagement.vote).not.toHaveBeenCalled()
      expect(analytics.userJourney.firstTimeAction).not.toHaveBeenCalled()
    })

    it('publishes no vote effects when the transaction fails to commit', async () => {
      const { caller, prisma } = createCaller()
      mockHandleListingVoteTrustEffects.mockImplementation(async (input) => {
        input.trustChanges.push(trustChange)
      })
      prisma.$transaction.mockImplementationOnce(
        async (run: (tx: Prisma.TransactionClient) => Promise<unknown>) => {
          await run(transaction)
          throw new Error('Commit failed')
        },
      )
      await expect(caller.vote({ listingId: LISTING_ID, value: true })).rejects.toThrow(
        'Commit failed',
      )
      expect(trackTrustScoreChange).not.toHaveBeenCalled()
      expect(analytics.engagement.vote).not.toHaveBeenCalled()
      expect(analytics.userJourney.firstTimeAction).not.toHaveBeenCalled()
      expect(prisma.trustActionLog.findMany).not.toHaveBeenCalled()
    })

    it.each(['analytics', 'milestone lookup'] as const)(
      'keeps a committed vote successful when %s fails',
      async (failure) => {
        const { caller, prisma } = createCaller()
        const error = new Error(`${failure} failed`)
        if (failure === 'analytics') {
          vi.mocked(analytics.engagement.vote).mockImplementationOnce(() => {
            throw error
          })
        } else {
          prisma.trustActionLog.findMany.mockRejectedValueOnce(error)
        }
        await expect(caller.vote({ listingId: LISTING_ID, value: true })).resolves.toEqual(
          voteRecord(true),
        )
        expect(logger.error).toHaveBeenCalledWith(expect.stringContaining('Committed vote'), error)
        expect(analytics.userJourney.firstTimeAction).toHaveBeenCalledTimes(
          failure === 'milestone lookup' ? 0 : 1,
        )
      },
    )
  })

  describe('voteComment', () => {
    it('calls handleCommentVoteTrustEffects with listingType handheld on new upvote', async () => {
      const { caller, prisma } = createCaller()
      prisma.comment.findUnique.mockResolvedValue({
        id: COMMENT_ID,
        userId: AUTHOR_ID,
        listingId: LISTING_ID,
        listing: { authorId: AUTHOR_ID },
      })
      prisma.commentVote.findUnique.mockResolvedValue(null)

      await caller.voteComment({ commentId: COMMENT_ID, value: true })

      expect(mockHandleCommentVoteTrustEffects).toHaveBeenCalledWith(
        expect.objectContaining({
          trustAction: 'upvote',
          newValue: true,
          commentAuthorId: AUTHOR_ID,
          voterId: USER_ID,
          commentId: COMMENT_ID,
          parentEntityId: LISTING_ID,
          listingType: 'handheld',
        }),
      )
    })

    it('calls handleCommentVoteTrustEffects with change action on vote flip', async () => {
      const { caller, prisma } = createCaller()
      prisma.comment.findUnique.mockResolvedValue({
        id: COMMENT_ID,
        userId: AUTHOR_ID,
        listingId: LISTING_ID,
        listing: { authorId: AUTHOR_ID },
      })
      prisma.commentVote.findUnique.mockResolvedValue({
        userId: USER_ID,
        commentId: COMMENT_ID,
        value: true,
      })

      await caller.voteComment({ commentId: COMMENT_ID, value: false })

      expect(mockHandleCommentVoteTrustEffects).toHaveBeenCalledWith(
        expect.objectContaining({
          trustAction: 'change',
          newValue: false,
          previousValue: true,
          listingType: 'handheld',
        }),
      )
    })

    it('calls handleCommentVoteTrustEffects with remove action on vote toggle', async () => {
      const { caller, prisma } = createCaller()
      prisma.comment.findUnique.mockResolvedValue({
        id: COMMENT_ID,
        userId: AUTHOR_ID,
        listingId: LISTING_ID,
        listing: { authorId: AUTHOR_ID },
      })
      prisma.commentVote.findUnique.mockResolvedValue({
        userId: USER_ID,
        commentId: COMMENT_ID,
        value: true,
      })

      await caller.voteComment({ commentId: COMMENT_ID, value: true })

      expect(mockHandleCommentVoteTrustEffects).toHaveBeenCalledWith(
        expect.objectContaining({
          trustAction: 'remove',
          listingType: 'handheld',
        }),
      )
    })

    it('passes a new vote to the COMMENT_VOTED rule', async () => {
      const { caller, prisma } = createCaller()
      prisma.comment.findUnique.mockResolvedValue({
        id: COMMENT_ID,
        userId: AUTHOR_ID,
        listingId: LISTING_ID,
        listing: { authorId: AUTHOR_ID },
      })
      prisma.commentVote.findUnique.mockResolvedValue(null)

      await caller.voteComment({ commentId: COMMENT_ID, value: true })

      expect(mockRecordCommentVoted).toHaveBeenCalledWith(transaction, {
        listingType: 'handheld',
        commentId: COMMENT_ID,
        userId: USER_ID,
        action: 'created',
        value: true,
      })
    })

    it('passes a removed vote to the COMMENT_VOTED rule', async () => {
      const { caller, prisma } = createCaller()
      prisma.comment.findUnique.mockResolvedValue({
        id: COMMENT_ID,
        userId: AUTHOR_ID,
        listingId: LISTING_ID,
        listing: { authorId: AUTHOR_ID },
      })
      prisma.commentVote.findUnique.mockResolvedValue({
        userId: USER_ID,
        commentId: COMMENT_ID,
        value: true,
      })

      await caller.voteComment({ commentId: COMMENT_ID, value: true })

      expect(mockRecordCommentVoted).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ action: 'deleted' }),
      )
    })

    it('does nothing when asked to remove a vote that does not exist', async () => {
      const { caller, prisma } = createCaller()
      prisma.comment.findUnique.mockResolvedValue({
        id: COMMENT_ID,
        userId: AUTHOR_ID,
        listingId: LISTING_ID,
        listing: { authorId: AUTHOR_ID },
      })
      prisma.commentVote.findUnique.mockResolvedValue(null)

      await caller.voteComment({ commentId: COMMENT_ID, value: null })

      expect(prisma.commentVote.create).not.toHaveBeenCalled()
      expect(prisma.comment.update).not.toHaveBeenCalled()
      expect(mockRecordCommentVoted).not.toHaveBeenCalled()
    })

    it('rejects a vote on a reply below a block partner comment', async () => {
      const { caller, prisma } = createCaller()
      prisma.comment.findUnique.mockResolvedValue({
        id: COMMENT_ID,
        userId: REPLIER_ID,
        listingId: LISTING_ID,
        listing: { authorId: REPORT_AUTHOR_ID },
      })
      mockReplyChainAuthorIds.mockResolvedValue([REPLIER_ID, AUTHOR_ID])
      prisma.userBlock.findFirst.mockResolvedValue({ id: 'block-1' })

      await expect(caller.voteComment({ commentId: COMMENT_ID, value: true })).rejects.toThrow(
        'Cannot interact with this user',
      )

      expect(mockReplyChainAuthorIds).toHaveBeenCalledWith(LISTING_ID, COMMENT_ID)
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

    it('fetches existingVote inside the $transaction callback', async () => {
      const { caller, prisma } = createCaller()
      prisma.comment.findUnique.mockResolvedValue({
        id: COMMENT_ID,
        userId: AUTHOR_ID,
        listingId: LISTING_ID,
        listing: { authorId: AUTHOR_ID },
      })
      prisma.commentVote.findUnique.mockResolvedValue(null)

      await caller.voteComment({ commentId: COMMENT_ID, value: true })

      expect(prisma.$transaction).toHaveBeenCalledBefore(prisma.commentVote.findUnique)
    })
  })

  describe('getEmulatorConfig block visibility', () => {
    const listing = {
      id: LISTING_ID,
      authorId: AUTHOR_ID,
      emulator: { name: 'Unsupported Emulator' },
      game: { id: 'game-1', title: 'Game', system: { name: 'System' } },
      customFieldValues: [],
    }

    beforeEach(() => {
      models.listing.findUnique.mockReset().mockResolvedValue(listing)
      models.userBlock.findMany.mockResolvedValue([{ blockerId: USER_ID, blockedId: AUTHOR_ID }])
    })

    it("refuses a block partner's report config for a signed-in viewer", async () => {
      const { caller } = createCaller()

      await expect(caller.getEmulatorConfig({ listingId: LISTING_ID })).rejects.toThrow(
        'You blocked the author of this Compatibility Report',
      )
    })

    it("does not apply the API key owner's blocks when no user is signed in", async () => {
      const { caller, prisma } = createCaller(null)

      await expect(caller.getEmulatorConfig({ listingId: LISTING_ID })).rejects.toThrow(
        'Unsupported emulator type',
      )
      expect(prisma.userBlock.findMany).not.toHaveBeenCalled()
    })
  })

  describe('byUser viewer context', () => {
    beforeEach(() => {
      vi.spyOn(ListingsRepository.prototype, 'listByUserId').mockResolvedValue({
        listings: [],
        pagination: paginate({ total: 0, page: 1, limit: 20 }),
      })
    })

    afterEach(() => {
      vi.mocked(ListingsRepository.prototype.listByUserId).mockRestore()
    })

    it("lists a profile's reports with the signed-in viewer's visibility", async () => {
      const { caller } = createCaller()

      await caller.byUser({ userId: AUTHOR_ID })

      expect(ListingsRepository.prototype.listByUserId).toHaveBeenCalledWith(AUTHOR_ID, {
        userId: USER_ID,
        userRole: Role.USER,
        showNsfw: false,
      })
    })

    it("ignores the API key owner's role and settings when no user is signed in", async () => {
      const { caller } = createCaller(null)

      await caller.byUser({ userId: AUTHOR_ID })

      expect(ListingsRepository.prototype.listByUserId).toHaveBeenCalledWith(AUTHOR_ID, {
        userId: undefined,
        userRole: undefined,
        showNsfw: undefined,
      })
    })
  })
})

describe('mobile comment creation', () => {
  it('creates a Handheld Report comment through the shared service without a challenge', async () => {
    const comment = { id: COMMENT_ID }
    mockCreateHandheldComment.mockResolvedValue(comment)
    const { caller } = createCaller()

    const result = await caller.createComment({
      listingId: LISTING_ID,
      content: 'Runs well with these settings',
    })

    expect(mockCreateHandheldComment).toHaveBeenCalledExactlyOnceWith({
      reportId: LISTING_ID,
      content: 'Runs well with these settings',
      userId: USER_ID,
      parentId: undefined,
      challengeMode: 'block',
      headers: expect.any(Headers),
    })
    expect(result).toEqual(comment)
  })
})

describe('reports by game', () => {
  const GAME_ID = '00000000-0000-4000-a000-000000000030'
  const OLDER_LISTING_ID = '00000000-0000-4000-a000-000000000009'
  const record = {
    id: LISTING_ID,
    deviceId: '00000000-0000-4000-a000-000000000040',
    emulatorId: '00000000-0000-4000-a000-000000000050',
    notes: 'Runs at full speed',
    createdAt: new Date('2026-11-01T12:00:00.000Z'),
    upvoteCount: 4,
    downvoteCount: 1,
    device: { modelName: 'Odin 2', brand: { name: 'AYN' } },
    emulator: { name: 'Eden' },
    performance: { label: 'Perfect', rank: 1 },
  }

  beforeEach(() => {
    vi.clearAllMocks()
    models.userBlock.findMany.mockReset().mockResolvedValue([])
    models.listing.findMany
      .mockReset()
      .mockResolvedValue([record, { ...record, id: OLDER_LISTING_ID }])
  })

  describe('legacy byGame', () => {
    const legacyResponse = {
      listings: [],
      pagination: paginate({ total: 0, page: 1, limit: 100 }),
    }

    beforeEach(() => {
      vi.spyOn(ListingsRepository.prototype, 'listByGameId').mockResolvedValue(legacyResponse)
    })

    afterEach(() => {
      vi.mocked(ListingsRepository.prototype.listByGameId).mockRestore()
    })

    it('keeps the full legacy response when an app 1.1.x client sends a limit', async () => {
      const { caller } = createCaller()

      const appInput = { gameId: GAME_ID, limit: 50 }

      await expect(caller.byGame(appInput)).resolves.toBe(legacyResponse)
      expect(ListingsRepository.prototype.listByGameId).toHaveBeenCalledWith(GAME_ID, USER_ID)
      expect(models.listing.findMany).not.toHaveBeenCalled()
    })
  })

  describe('byGamePaged', () => {
    it('returns one slim page and a cursor when more reports follow', async () => {
      const { caller } = createCaller()

      const page = await caller.byGamePaged({ gameId: GAME_ID, limit: 1 })

      expect(page).toEqual({
        items: [
          {
            id: LISTING_ID,
            deviceId: record.deviceId,
            emulatorId: record.emulatorId,
            notes: record.notes,
            createdAt: record.createdAt,
            upVotes: 4,
            downVotes: 1,
            successRate: calculateWilsonScore(4, 1),
            device: record.device,
            emulator: record.emulator,
            performance: record.performance,
          },
        ],
        nextCursor: `2026-11-01T12:00:00.000Z_${LISTING_ID}`,
      })
      expect(models.listing.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 2 }))
    })

    it('reads the next page from the cursor', async () => {
      const { caller } = createCaller(null)
      models.listing.findMany.mockResolvedValue([])

      const page = await caller.byGamePaged({
        gameId: GAME_ID,
        cursor: `2026-11-01T12:00:00.000Z_${LISTING_ID}`,
      })

      expect(page).toEqual({ items: [], nextCursor: null })
      expect(models.listing.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 21 }))
      expect(models.userBlock.findMany).not.toHaveBeenCalled()
    })

    it.each([{ limit: 51 }, { limit: 0 }, { cursor: 'not-a-cursor' }])(
      'rejects %j before querying',
      async (input) => {
        const { caller } = createCaller()

        await expect(caller.byGamePaged({ gameId: GAME_ID, ...input })).rejects.toMatchObject({
          code: 'BAD_REQUEST',
        })
        expect(models.listing.findMany).not.toHaveBeenCalled()
      },
    )
  })
})
