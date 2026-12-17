import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ReportAdminEditService } from '@/features/reports/approval/server/report-admin-edit.service'
import { ReportApprovalService } from '@/features/reports/approval/server/report-approval.service'
import { prisma } from '@/server/db'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, PcOs, Role } from '@orm'
import { pcListingsRouter } from './pcListings'

vi.unmock('@/server/api/trpc')
vi.unmock('@/server/api/root')
vi.mock('@/server/db', () => ({ prisma: {} }))

const developerVerification = vi.hoisted(() => ({ verify: vi.fn(), unverify: vi.fn() }))
vi.mock('@/features/reports/developer-verification/server/developer-verification.service', () => ({
  createDeveloperVerificationService: () => developerVerification,
}))

const USER_ID = '00000000-0000-4000-a000-000000000001'
const AUTHOR_ID = '00000000-0000-4000-a000-000000000002'
const ADMIN_ID = '00000000-0000-4000-a000-000000000003'
const LISTING_ID = '00000000-0000-4000-a000-000000000010'
const VERIFICATION_ID = '00000000-0000-4000-a000-000000000050'

function createCaller(overrides: { userId?: string; role?: Role; permissions?: string[] } = {}) {
  return {
    caller: pcListingsRouter.createCaller({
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
      prisma,
      headers: new Headers(),
    }),
  }
}

describe('PC report router', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('verify', () => {
    const verification = {
      id: 'verification-1',
      reportId: LISTING_ID,
      authorId: AUTHOR_ID,
      verifiedBy: USER_ID,
      verifiedAt: new Date('2026-12-01T00:00:00Z'),
      notes: 'Runs well',
      developer: { id: USER_ID, name: 'Developer', profileImage: null },
    }

    it('verifies through the developer verification service and keeps the PC response shape', async () => {
      developerVerification.verify.mockResolvedValue(verification)
      const { caller } = createCaller({ role: Role.DEVELOPER })

      const result = await caller.verify({ pcListingId: LISTING_ID, notes: 'Runs well' })

      expect(developerVerification.verify).toHaveBeenCalledWith({
        reportType: 'pc',
        reportId: LISTING_ID,
        actorId: USER_ID,
        notes: 'Runs well',
      })
      expect(result).toEqual({
        id: 'verification-1',
        pcListingId: LISTING_ID,
        verifiedBy: USER_ID,
        verifiedAt: verification.verifiedAt,
        notes: 'Runs well',
        developer: { id: USER_ID, name: 'Developer' },
      })
    })

    it('requires the developer role', async () => {
      const { caller } = createCaller({ role: Role.USER })

      await expect(caller.verify({ pcListingId: LISTING_ID })).rejects.toThrow()
      expect(developerVerification.verify).not.toHaveBeenCalled()
    })

    it('removes a verification through the service', async () => {
      developerVerification.unverify.mockResolvedValue(verification)
      const { caller } = createCaller({ role: Role.DEVELOPER })

      const result = await caller.removeVerification({ verificationId: VERIFICATION_ID })

      expect(developerVerification.unverify).toHaveBeenCalledWith({
        reportType: 'pc',
        verificationId: VERIFICATION_ID,
        actorId: USER_ID,
        requestingUserRole: Role.DEVELOPER,
      })
      expect(result).toEqual({
        id: 'verification-1',
        pcListingId: LISTING_ID,
        verifiedBy: USER_ID,
        verifiedAt: verification.verifiedAt,
        notes: 'Runs well',
      })
    })
  })

  describe('decision transport', () => {
    beforeEach(() => vi.restoreAllMocks())

    it('delegates overrides with a PC target and authenticated actor', async () => {
      const change = vi
        .spyOn(ReportApprovalService.prototype, 'changeStatus')
        .mockResolvedValueOnce({
          id: LISTING_ID,
          status: ApprovalStatus.REJECTED,
          processedAt: new Date(),
        })
      const { caller } = createCaller({ userId: ADMIN_ID, role: Role.SUPER_ADMIN })
      await caller.overrideStatus({
        pcListingId: LISTING_ID,
        newStatus: ApprovalStatus.REJECTED,
        overrideNotes: 'Incorrect hardware',
      })
      expect(change).toHaveBeenCalledWith(
        expect.objectContaining({
          reportId: LISTING_ID,
          reportType: 'pc',
          intent: 'override',
          notes: 'Incorrect hardware',
          actor: expect.objectContaining({ id: ADMIN_ID }),
        }),
      )
    })

    it('returns the shared bulk approval result', async () => {
      const review = vi
        .spyOn(ReportApprovalService.prototype, 'reviewPending')
        .mockResolvedValueOnce({ approvedCount: 2, rejectedCount: 1, skippedCount: 1 })
      const { caller } = createCaller({ userId: ADMIN_ID, role: Role.MODERATOR })
      await expect(caller.bulkApprove({ pcListingIds: [LISTING_ID] })).resolves.toMatchObject({
        approvedCount: 2,
        rejectedCount: 1,
        skippedCount: 1,
      })
      expect(review).toHaveBeenCalledWith(
        expect.objectContaining({
          reportType: 'pc',
          newStatus: ApprovalStatus.APPROVED,
          reportIds: [LISTING_ID],
          actor: expect.objectContaining({ id: ADMIN_ID }),
        }),
      )
    })

    it('delegates admin edits without relying on an unused report payload', async () => {
      const update = vi.spyOn(ReportAdminEditService.prototype, 'updatePc').mockResolvedValueOnce({
        id: LISTING_ID,
        status: ApprovalStatus.APPROVED,
        processedAt: new Date(),
      })
      const { caller } = createCaller({
        userId: ADMIN_ID,
        role: Role.MODERATOR,
        permissions: [PERMISSIONS.APPROVE_LISTINGS],
      })
      const input = {
        id: LISTING_ID,
        gameId: '00000000-0000-4000-a000-000000000040',
        cpuId: '00000000-0000-4000-a000-000000000070',
        emulatorId: '00000000-0000-4000-a000-000000000060',
        performanceId: 1,
        memorySize: 16,
        os: PcOs.WINDOWS,
        osVersion: '11',
        status: ApprovalStatus.APPROVED,
        customFieldValues: [],
      }
      await caller.updateAdmin(input)
      expect(update).toHaveBeenCalledWith(input, expect.objectContaining({ id: ADMIN_ID }))
    })
  })
})
