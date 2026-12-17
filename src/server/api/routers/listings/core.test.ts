import { describe, expect, it, beforeEach, vi } from 'vitest'
import { Role } from '@orm/client'

vi.unmock('@/server/api/trpc')
vi.unmock('@/server/api/root')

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

const developerVerification = vi.hoisted(() => ({ verify: vi.fn(), unverify: vi.fn() }))
vi.mock('@/features/reports/developer-verification/server/developer-verification.service', () => ({
  createDeveloperVerificationService: () => developerVerification,
}))

vi.mock('@/server/services/review-risk.service', () => ({
  attachReviewRiskProfileForViewer: mockAttachReviewRiskProfileForViewer,
}))

vi.mock('@/server/repositories/listings.repository', () => ({
  ListingsRepository: vi.fn().mockImplementation(function MockListingsRepository() {
    return { byIdWithAccess: mockRepositoryByIdWithAccess }
  }),
}))

const { coreRouter } = await import('./core')

const USER_ID = '00000000-0000-4000-a000-000000000001'
const AUTHOR_ID = '00000000-0000-4000-a000-000000000002'
const LISTING_ID = '00000000-0000-4000-a000-000000000010'

function createMockPrisma() {
  return {
    userBlock: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(null),
    },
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

describe('handheld report core router', () => {
  beforeEach(() => {
    vi.clearAllMocks()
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
