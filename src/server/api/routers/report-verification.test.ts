import { expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { Role } from '@orm'
import { coreRouter as handheldRouter } from './listings/core'
import { coreRouter as pcRouter } from './pcListings/core'

vi.mock('@/server/db', () => ({ prisma: {} }))

const developerVerification = vi.hoisted(() => ({ verify: vi.fn(), unverify: vi.fn() }))
vi.mock('@/features/reports/developer-verification/server/developer-verification.service', () => ({
  createDeveloperVerificationService: () => developerVerification,
}))

const developerId = '00000000-0000-4000-a000-000000000001'
const reportId = '00000000-0000-4000-a000-000000000010'

it.each([
  { reportType: 'handheld', router: handheldRouter },
  { reportType: 'pc', router: pcRouter },
])(
  'passes the notes of a $reportType verification on and answers only public fields',
  async (kind) => {
    const answer = {
      id: '00000000-0000-4000-a000-000000000050',
      reportId,
      verifiedBy: developerId,
      verifiedAt: new Date('2026-12-01T00:00:00Z'),
      notes: 'Runs well',
    }
    developerVerification.verify.mockResolvedValue({
      ...answer,
      authorId: '00000000-0000-4000-a000-000000000002',
      developer: { id: developerId, name: 'Developer', profileImage: null },
    })
    const caller = kind.router.createCaller({
      prisma,
      headers: new Headers(),
      session: {
        user: {
          id: developerId,
          role: Role.DEVELOPER,
          email: null,
          name: null,
          permissions: [],
          showNsfw: false,
        },
      },
    })

    await expect(caller.verify({ reportId, notes: 'Runs well' })).resolves.toEqual({
      ...answer,
      developer: { id: developerId, name: 'Developer' },
    })
    expect(developerVerification.verify).toHaveBeenLastCalledWith({
      reportType: kind.reportType,
      reportId,
      actorId: developerId,
      notes: 'Runs well',
    })
  },
)
