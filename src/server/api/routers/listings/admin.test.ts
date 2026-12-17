import { describe, expect, it, beforeEach, vi } from 'vitest'
import { ReportApprovalService } from '@/features/reports/approval/server/report-approval.service'
import { prisma } from '@/server/db'
import { ApprovalStatus, Role } from '@orm'
import { adminRouter } from './admin'

vi.unmock('@/server/api/trpc')
vi.mock('@/server/db', () => ({ prisma: {} }))

const ADMIN_ID = '00000000-0000-4000-a000-000000000001'
const LISTING_ID = '00000000-0000-4000-a000-000000000010'

function createCaller(overrides: { role: Role }) {
  return {
    caller: adminRouter.createCaller({
      session: {
        user: {
          id: ADMIN_ID,
          email: 'admin@test.com',
          name: 'Admin User',
          role: overrides.role,
          permissions: [],
          showNsfw: false,
        },
      },
      prisma,
      headers: new Headers(),
    }),
  }
}

describe('listing admin decision transport', () => {
  beforeEach(() => vi.restoreAllMocks())

  it.each(['approve', 'reject'] as const)(
    'rejects a bulk %s request when nothing remains pending',
    async (decision) => {
      vi.spyOn(ReportApprovalService.prototype, 'reviewPending').mockResolvedValueOnce({
        approvedCount: 0,
        rejectedCount: 0,
        skippedCount: 1,
      })
      const { caller } = createCaller({ role: Role.SUPER_ADMIN })
      const request =
        decision === 'approve'
          ? caller.bulkApprove({ listingIds: [LISTING_ID] })
          : caller.bulkReject({ listingIds: [LISTING_ID], notes: 'Invalid' })
      await expect(request).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    },
  )

  it('passes an override to the shared workflow and returns its declared receipt', async () => {
    const change = vi.spyOn(ReportApprovalService.prototype, 'changeStatus').mockResolvedValueOnce({
      id: LISTING_ID,
      status: ApprovalStatus.REJECTED,
      processedAt: new Date(),
    })
    const { caller } = createCaller({ role: Role.SUPER_ADMIN })
    await expect(
      caller.overrideStatus({
        listingId: LISTING_ID,
        newStatus: ApprovalStatus.REJECTED,
        overrideNotes: 'Incorrect report',
      }),
    ).resolves.toMatchObject({ id: LISTING_ID, status: ApprovalStatus.REJECTED })
    expect(change).toHaveBeenCalledWith(
      expect.objectContaining({
        reportId: LISTING_ID,
        reportType: 'handheld',
        intent: 'override',
        notes: 'Incorrect report',
        actor: expect.objectContaining({ id: ADMIN_ID }),
      }),
    )
  })

  it('delegates resetting to Pending using the authenticated moderator', async () => {
    const change = vi
      .spyOn(ReportApprovalService.prototype, 'changeStatus')
      .mockResolvedValueOnce({ id: LISTING_ID, status: ApprovalStatus.PENDING, processedAt: null })
    const { caller } = createCaller({ role: Role.MODERATOR })
    await caller.resetToPending({ listingId: LISTING_ID })
    expect(change).toHaveBeenCalledWith(
      expect.objectContaining({
        reportId: LISTING_ID,
        reportType: 'handheld',
        newStatus: ApprovalStatus.PENDING,
        intent: 'reset',
        actor: expect.objectContaining({ id: ADMIN_ID }),
      }),
    )
  })
})
