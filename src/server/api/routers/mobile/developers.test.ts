import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { Role } from '@orm'
import { mobileDevelopersRouter } from './developers'

vi.unmock('@orm')
vi.unmock('@orm/client')
vi.mock('@/server/db', () => ({ prisma: {} }))

const developerVerification = vi.hoisted(() => ({ verify: vi.fn(), unverify: vi.fn() }))
vi.mock('@/features/reports/developer-verification/server/developer-verification.service', () => ({
  createDeveloperVerificationService: () => developerVerification,
}))

const USER_ID = '00000000-0000-4000-8000-000000000001'
const LISTING_ID = '00000000-0000-4000-8000-000000000002'
const VERIFICATION_ID = '00000000-0000-4000-8000-000000000003'

function createCaller(role: Role) {
  return mobileDevelopersRouter.createCaller({
    prisma,
    headers: new Headers(),
    apiKey: null,
    viewerId: USER_ID,
    session: {
      user: {
        id: USER_ID,
        email: null,
        name: null,
        role,
        permissions: [],
        showNsfw: false,
      },
    },
  })
}

const verification = {
  id: VERIFICATION_ID,
  reportId: LISTING_ID,
  authorId: '00000000-0000-4000-8000-000000000004',
  verifiedBy: USER_ID,
  verifiedAt: new Date('2026-12-01T00:00:00Z'),
  notes: 'Tested on device',
  developer: { id: USER_ID, name: 'Developer', profileImage: 'https://example.com/avatar.png' },
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('mobile developer verification', () => {
  it('verifies a handheld report through the service and keeps the mobile response shape', async () => {
    developerVerification.verify.mockResolvedValue(verification)

    const result = await createCaller(Role.DEVELOPER).verifyListing({
      listingId: LISTING_ID,
      notes: 'Tested on device',
    })

    expect(developerVerification.verify).toHaveBeenCalledWith({
      reportType: 'handheld',
      reportId: LISTING_ID,
      actorId: USER_ID,
      notes: 'Tested on device',
    })
    expect(result).toEqual({
      id: VERIFICATION_ID,
      listingId: LISTING_ID,
      verifiedBy: USER_ID,
      verifiedAt: verification.verifiedAt,
      notes: 'Tested on device',
      developer: verification.developer,
    })
  })

  it('requires the developer role', async () => {
    await expect(createCaller(Role.USER).verifyListing({ listingId: LISTING_ID })).rejects.toThrow()
    expect(developerVerification.verify).not.toHaveBeenCalled()
  })

  it('removes a verification by id through the service', async () => {
    developerVerification.unverify.mockResolvedValue(verification)

    const result = await createCaller(Role.DEVELOPER).removeVerification({
      verificationId: VERIFICATION_ID,
    })

    expect(developerVerification.unverify).toHaveBeenCalledWith({
      reportType: 'handheld',
      verificationId: VERIFICATION_ID,
      actorId: USER_ID,
      requestingUserRole: Role.DEVELOPER,
    })
    expect(result).toEqual({ message: 'Verification removed successfully' })
  })
})
