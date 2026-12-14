import { describe, expect, it, beforeEach, vi } from 'vitest'
import { isUserBanned } from '@/server/utils/query-builders'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, Role } from '@orm/client'

vi.unmock('@/server/api/trpc')
vi.unmock('@/server/api/root')

const mockApplyTrustAction = vi.fn().mockResolvedValue(undefined)
const mockHandleListingVoteTrustEffects = vi.fn().mockResolvedValue(undefined)
const mockHandleCommentVoteTrustEffects = vi.fn().mockResolvedValue(undefined)
const mockLogAction = vi.fn().mockResolvedValue(undefined)
const mockReverseLogAction = vi.fn().mockResolvedValue(undefined)
const mockCheckSpamContent = vi.fn().mockResolvedValue(undefined)
const mockRepositoryCreate = vi.fn()
const mockRepositoryList = vi.fn()
const mockRepositoryByIdWithAccess = vi.fn()
const mockAttachReviewRiskProfileForViewer = vi.fn(
  async (params: { listing: { id: string; authorId: string }; userRole?: Role | null }) => ({
    ...params.listing,
    authorRiskProfile:
      params.userRole === Role.MODERATOR
        ? { authorId: params.listing.authorId, signals: [], highestSeverity: null }
        : null,
    submissionRiskProfile:
      params.userRole === Role.MODERATOR
        ? { listingId: params.listing.id, signals: [], highestSeverity: null }
        : null,
  }),
)

vi.mock('@/lib/trust/service', () => ({
  applyTrustAction: (...args: unknown[]) => mockApplyTrustAction(...args),
  TrustService: vi.fn().mockImplementation(function MockTrustService() {
    return {
      logAction: mockLogAction,
      reverseLogAction: mockReverseLogAction,
    }
  }),
}))

vi.mock('@/server/utils/vote-trust-effects', () => ({
  handleListingVoteTrustEffects: (...args: unknown[]) => mockHandleListingVoteTrustEffects(...args),
  handleCommentVoteTrustEffects: (...args: unknown[]) => mockHandleCommentVoteTrustEffects(...args),
}))

vi.mock('@/server/utils/vote-counts', () => ({
  updateListingVoteCounts: vi.fn().mockResolvedValue(undefined),
}))

const mockRecordReportVoteNotification = vi.fn().mockResolvedValue(undefined)
vi.mock('@/server/notifications/events/report-events', () => ({
  recordReportVoted: (...args: unknown[]) => mockRecordReportVoteNotification(...args),
}))

const developerVerification = vi.hoisted(() => ({ verify: vi.fn(), unverify: vi.fn() }))
vi.mock('@/features/reports/developer-verification/server/developer-verification.service', () => ({
  createDeveloperVerificationService: () => developerVerification,
}))

vi.mock('@/server/utils/query-builders', () => ({
  isUserBanned: vi.fn().mockResolvedValue(false),
  listingWhereClause: vi.fn(() => ({})),
}))

vi.mock('@/server/utils/spam-check', () => ({
  checkSpamContent: (...args: unknown[]) => mockCheckSpamContent(...args),
}))

vi.mock('@/server/services/audit.service', () => ({
  logAudit: vi.fn().mockResolvedValue(undefined),
  buildDiff: vi.fn().mockReturnValue({}),
}))

vi.mock('@/server/services/review-risk.service', () => ({
  attachReviewRiskProfileForViewer: mockAttachReviewRiskProfileForViewer,
}))

vi.mock('@/server/repositories/listings.repository', () => ({
  ListingsRepository: vi.fn().mockImplementation(function MockListingsRepository() {
    return {
      byIdWithAccess: mockRepositoryByIdWithAccess,
      list: mockRepositoryList,
      create: mockRepositoryCreate,
      getExistingVote: vi.fn().mockResolvedValue(null),
    }
  }),
}))

const { coreRouter } = await import('./core')

const USER_ID = '00000000-0000-4000-a000-000000000001'
const AUTHOR_ID = '00000000-0000-4000-a000-000000000002'
const LISTING_ID = '00000000-0000-4000-a000-000000000010'
const ANONYMOUS_LISTING_ID = '00000000-0000-4000-a000-000000000011'

function createMockPrisma() {
  const mockTx = {
    trustActionLog: { findMany: vi.fn().mockResolvedValue([{ id: 'first-vote-action' }]) },
    pcListingVote: { count: vi.fn().mockResolvedValue(0) },
    vote: {
      create: vi
        .fn()
        .mockResolvedValue({ id: 'vote-1', value: true, userId: USER_ID, listingId: LISTING_ID }),
      delete: vi.fn().mockResolvedValue(undefined),
      update: vi
        .fn()
        .mockResolvedValue({ id: 'vote-1', value: false, userId: USER_ID, listingId: LISTING_ID }),
      findUnique: vi.fn().mockResolvedValue(null),
      count: vi.fn().mockResolvedValue(1),
    },
    listing: {
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn(),
      update: vi.fn().mockResolvedValue({}),
    },
    listingDeveloperVerification: { findMany: vi.fn().mockResolvedValue([]) },
    verifiedDeveloper: { findMany: vi.fn().mockResolvedValue([]) },
    userBan: { findMany: vi.fn().mockResolvedValue([]) },
    user: {
      findUnique: vi.fn().mockResolvedValue({ id: USER_ID }),
    },
    game: {
      findUnique: vi.fn().mockResolvedValue({ systemId: '00000000-0000-4000-a000-000000000040' }),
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

function createCaller(
  overrides: { userId?: string; role?: Role; permissions?: string[]; prisma?: MockPrisma } = {},
) {
  const prisma = overrides.prisma ?? createMockPrisma()
  return {
    caller: coreRouter.createCaller({
      session: {
        user: {
          id: overrides.userId ?? USER_ID,
          email: 'test@test.com',
          name: 'Test User',
          role: overrides.role ?? Role.USER,
          permissions: overrides.permissions ?? [],
          showNsfw: false,
        },
      },
      prisma: prisma as never,
      headers: new Headers(),
    }),
    prisma,
  }
}

describe('handheld listings trust integration (core.ts)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('get', () => {
    it.each([Role.USER, Role.MODERATOR])(
      'preserves anonymous reports and only enriches existing authors for %s',
      async (role) => {
        const anonymous = {
          id: ANONYMOUS_LISTING_ID,
          authorId: null,
          author: null,
          isVerifiedDeveloper: false,
        }
        const authored = {
          id: LISTING_ID,
          authorId: AUTHOR_ID,
          author: { id: AUTHOR_ID, name: 'Report author' },
          isVerifiedDeveloper: true,
        }
        const pagination = { page: 1, limit: 10, total: 2, pages: 1 }
        mockRepositoryList.mockResolvedValueOnce({
          listings: [anonymous, authored],
          pagination,
        })
        const { caller, prisma } = createCaller({ role })
        const verification = {
          listingId: ANONYMOUS_LISTING_ID,
          developer: { id: 'developer-1', name: 'Independent verifier' },
        }
        const ban = {
          id: 'ban-1',
          userId: AUTHOR_ID,
          reason: 'Moderation reason',
          bannedAt: new Date('2026-01-01T00:00:00Z'),
        }
        prisma.listingDeveloperVerification.findMany.mockResolvedValueOnce([verification])
        prisma.userBan.findMany.mockResolvedValueOnce([ban])

        const result = await caller.get({})

        expect(result).toEqual({
          listings: [
            { ...anonymous, developerVerifications: [verification] },
            {
              ...authored,
              author: {
                ...authored.author,
                ...(role === Role.MODERATOR ? { userBans: [ban] } : {}),
              },
              developerVerifications: [],
            },
          ],
          pagination,
        })
        if (role === Role.MODERATOR) {
          expect(prisma.userBan.findMany).toHaveBeenCalledWith(
            expect.objectContaining({
              where: expect.objectContaining({ userId: { in: [AUTHOR_ID] }, isActive: true }),
            }),
          )
        } else {
          expect(prisma.userBan.findMany).not.toHaveBeenCalled()
        }
      },
    )
  })

  describe('create', () => {
    it('runs spam checks before creating a handheld listing', async () => {
      mockRepositoryCreate.mockResolvedValue({
        id: LISTING_ID,
        status: ApprovalStatus.PENDING,
      })

      const { caller } = createCaller({ permissions: [PERMISSIONS.CREATE_LISTING] })

      await caller.create({
        gameId: '00000000-0000-4000-a000-000000000030',
        deviceId: '00000000-0000-4000-a000-000000000031',
        emulatorId: '00000000-0000-4000-a000-000000000032',
        performanceId: 1,
      })

      expect(mockCheckSpamContent).toHaveBeenCalledWith({
        prisma: expect.anything(),
        userId: USER_ID,
        content: '',
        entityType: 'listing',
        challengeMode: 'challenge',
        humanVerificationToken: undefined,
        headers: expect.any(Headers),
      })
      expect(mockRepositoryCreate).toHaveBeenCalled()
    })

    it('passes a human verification token to the spam check when retrying creation', async () => {
      mockRepositoryCreate.mockResolvedValue({
        id: LISTING_ID,
        status: ApprovalStatus.PENDING,
      })

      const { caller } = createCaller({ permissions: [PERMISSIONS.CREATE_LISTING] })

      await caller.create({
        gameId: '00000000-0000-4000-a000-000000000030',
        deviceId: '00000000-0000-4000-a000-000000000031',
        emulatorId: '00000000-0000-4000-a000-000000000032',
        performanceId: 1,
        notes: 'Amazing!! This runs perfectly!!',
        humanVerificationToken: 'verification-token',
      })

      expect(mockCheckSpamContent).toHaveBeenCalledWith({
        prisma: expect.anything(),
        userId: USER_ID,
        content: 'Amazing!! This runs perfectly!!',
        entityType: 'listing',
        challengeMode: 'challenge',
        humanVerificationToken: 'verification-token',
        headers: expect.any(Headers),
      })
      expect(mockRepositoryCreate).toHaveBeenCalled()
    })
  })

  describe('byId', () => {
    it('hides review risk profiles for non-reviewers', async () => {
      const listing = {
        id: LISTING_ID,
        authorId: AUTHOR_ID,
        customFieldValues: [],
      }
      mockRepositoryByIdWithAccess.mockResolvedValueOnce(listing)
      const { caller } = createCaller()

      const result = await caller.byId({ id: LISTING_ID })

      expect(mockRepositoryByIdWithAccess).toHaveBeenCalledWith(LISTING_ID, USER_ID, false)
      expect(mockAttachReviewRiskProfileForViewer).toHaveBeenCalledWith({
        prisma: expect.any(Object),
        listing,
        userRole: Role.USER,
      })
      expect(result).toMatchObject({
        id: LISTING_ID,
        authorRiskProfile: null,
        submissionRiskProfile: null,
      })
    })

    it('attaches review risk profiles for moderators viewing detail pages', async () => {
      const listing = {
        id: LISTING_ID,
        authorId: AUTHOR_ID,
        customFieldValues: [],
      }
      mockRepositoryByIdWithAccess.mockResolvedValueOnce(listing)
      const { caller, prisma } = createCaller({ role: Role.MODERATOR })

      await caller.byId({ id: LISTING_ID })

      expect(mockRepositoryByIdWithAccess).toHaveBeenCalledWith(LISTING_ID, USER_ID, true)
      expect(mockAttachReviewRiskProfileForViewer).toHaveBeenCalledWith({
        prisma,
        listing,
        userRole: Role.MODERATOR,
      })
    })
  })

  describe('vote', () => {
    it('refuses a shadow-banned voter before writing', async () => {
      const { caller, prisma } = createCaller()
      vi.mocked(isUserBanned).mockResolvedValueOnce(true)

      await expect(caller.vote({ listingId: LISTING_ID, value: true })).rejects.toThrow(
        'Unable to perform this action',
      )
      expect(isUserBanned).toHaveBeenCalledWith(prisma, USER_ID)
      expect(prisma.$transaction).not.toHaveBeenCalled()
    })

    it('calls handleListingVoteTrustEffects with tx on new upvote', async () => {
      const { caller, prisma } = createCaller()
      prisma.listing.findUnique.mockResolvedValue({ id: LISTING_ID, authorId: AUTHOR_ID })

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

    it('calls handleListingVoteTrustEffects with listingType handheld (not pc)', async () => {
      const { caller, prisma } = createCaller()
      prisma.listing.findUnique.mockResolvedValue({ id: LISTING_ID, authorId: AUTHOR_ID })

      await caller.vote({ listingId: LISTING_ID, value: true })

      const firstCall = mockHandleListingVoteTrustEffects.mock.calls[0][0] as {
        listingType: string
      }
      expect(firstCall.listingType).toBe('handheld')
    })

    it('calls handleListingVoteTrustEffects with action deleted on vote toggle', async () => {
      const { caller, prisma } = createCaller()
      prisma.listing.findUnique.mockResolvedValue({ id: LISTING_ID, authorId: AUTHOR_ID })
      prisma.vote.findUnique.mockResolvedValue({
        id: 'vote-1',
        value: true,
        userId: USER_ID,
        listingId: LISTING_ID,
      })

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
      prisma.listing.findUnique.mockResolvedValue({ id: LISTING_ID, authorId: AUTHOR_ID })
      prisma.vote.findUnique.mockResolvedValue({
        id: 'vote-1',
        value: true,
        userId: USER_ID,
        listingId: LISTING_ID,
      })

      await caller.vote({ listingId: LISTING_ID, value: false }) // change to downvote

      expect(mockHandleListingVoteTrustEffects).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'updated',
          currentValue: false,
          previousValue: true,
          listingType: 'handheld',
          tx: expect.any(Object),
        }),
      )
    })

    it('passes the transaction client to handleListingVoteTrustEffects', async () => {
      const { caller, prisma } = createCaller()
      prisma.listing.findUnique.mockResolvedValue({ id: LISTING_ID, authorId: AUTHOR_ID })

      await caller.vote({ listingId: LISTING_ID, value: true })

      expect(prisma.$transaction).toHaveBeenCalledTimes(1)

      const trustCall = mockHandleListingVoteTrustEffects.mock.calls[0][0] as {
        tx: unknown
      }
      // The tx passed should be the same mockTx object passed to the transaction callback
      expect(trustCall.tx).toBeDefined()
      expect(trustCall.tx).toHaveProperty('vote')
      expect(trustCall.tx).toHaveProperty('listing')
    })
  })

  describe('developer verification', () => {
    const verification = {
      id: 'verification-1',
      reportId: LISTING_ID,
      authorId: AUTHOR_ID,
      verifiedBy: USER_ID,
      verifiedAt: new Date('2026-12-01T00:00:00Z'),
      notes: null,
      developer: { id: USER_ID, name: 'Developer', profileImage: null },
    }

    it('verifies through the developer verification service and keeps the response shape', async () => {
      developerVerification.verify.mockResolvedValue(verification)
      const { caller } = createCaller({ role: Role.DEVELOPER })

      const result = await caller.verifyListing({ listingId: LISTING_ID })

      expect(developerVerification.verify).toHaveBeenCalledWith({
        reportType: 'handheld',
        reportId: LISTING_ID,
        actorId: USER_ID,
        notes: undefined,
      })
      expect(result).toEqual({
        id: 'verification-1',
        listingId: LISTING_ID,
        verifiedBy: USER_ID,
        verifiedAt: verification.verifiedAt,
        notes: null,
        developer: { id: USER_ID, name: 'Developer' },
      })
    })

    it('requires the developer role', async () => {
      const { caller } = createCaller({ role: Role.USER })

      await expect(caller.verifyListing({ listingId: LISTING_ID })).rejects.toThrow()
      expect(developerVerification.verify).not.toHaveBeenCalled()
    })

    it('unverifies the caller verification for the report', async () => {
      developerVerification.unverify.mockResolvedValue(verification)
      const { caller } = createCaller({ role: Role.DEVELOPER })

      const result = await caller.unverifyListing({ listingId: LISTING_ID })

      expect(developerVerification.unverify).toHaveBeenCalledWith({
        reportType: 'handheld',
        reportId: LISTING_ID,
        actorId: USER_ID,
      })
      expect(result).toEqual({ message: 'Verification removed successfully' })
    })
  })
})
