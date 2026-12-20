import { describe, expect, it, beforeEach, vi } from 'vitest'
import { prisma } from '@/server/db'
import { Role } from '@orm/client'
import { coreRouter } from './core'

vi.mock('@/server/db', () => ({ prisma: {} }))

const developerVerification = vi.hoisted(() => ({ verify: vi.fn(), unverify: vi.fn() }))
vi.mock('@/features/reports/developer-verification/server/developer-verification.service', () => ({
  createDeveloperVerificationService: () => developerVerification,
}))

const USER_ID = '00000000-0000-4000-a000-000000000001'
const AUTHOR_ID = '00000000-0000-4000-a000-000000000002'
const LISTING_ID = '00000000-0000-4000-a000-000000000010'
const VERIFICATION_ID = '00000000-0000-4000-8000-0000000000aa'

function createCaller(role: Role) {
  return {
    caller: coreRouter.createCaller({
      session: {
        user: {
          id: USER_ID,
          email: 'test@test.com',
          name: 'Test User',
          role,
          permissions: [],
          showNsfw: false,
        },
      },
      prisma,
      headers: new Headers(),
    }),
  }
}

describe('handheld report core router', () => {
  beforeEach(() => {
    vi.clearAllMocks()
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
      const { caller } = createCaller(Role.DEVELOPER)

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
      const { caller } = createCaller(Role.USER)

      await expect(caller.verifyListing({ listingId: LISTING_ID })).rejects.toThrow()
      expect(developerVerification.verify).not.toHaveBeenCalled()
    })

    it('removes a verification by its id', async () => {
      developerVerification.unverify.mockResolvedValue(verification)
      const { caller } = createCaller(Role.DEVELOPER)

      const result = await caller.removeVerification({ verificationId: VERIFICATION_ID })

      expect(developerVerification.unverify).toHaveBeenCalledWith({
        reportType: 'handheld',
        verificationId: VERIFICATION_ID,
        actorId: USER_ID,
        requestingUserRole: Role.DEVELOPER,
      })
      expect(result).toEqual({ message: 'Verification removed successfully' })
    })
  })
})
