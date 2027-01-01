import { describe, expect, it, vi } from 'vitest'
import { APPROVAL_TRUST_SOURCE } from '@/features/reports/approval/shared/approval-trust.types'
import { prisma } from '@/server/db'
import { ApprovalStatus, TrustAction } from '@orm'
import { ApprovalTrustRepository } from './approval-trust.repository'
import { ApprovalTrustService } from './approval-trust.service'

vi.mock('@/server/db', () => ({ prisma: {} }))

const { PENDING, APPROVED, REJECTED } = ApprovalStatus
const input = {
  reportId: 'report-1',
  reportType: 'handheld',
  authorId: 'author-1',
  actorId: 'reviewer-1',
} as const

function setup(contribution: number) {
  const repository = new ApprovalTrustRepository(prisma)
  return {
    service: new ApprovalTrustService(repository),
    read: vi.spyOn(repository, 'statusContribution').mockResolvedValue(contribution),
    append: vi.spyOn(repository, 'appendReconciliation').mockResolvedValue(),
  }
}

const approved = { action: TrustAction.LISTING_APPROVED, weight: 6 }
const rejected = { action: TrustAction.LISTING_REJECTED, weight: -8 }
const creditTaken = { action: TrustAction.ADMIN_ADJUSTMENT_NEGATIVE, weight: -6 }
const penaltyReturned = { action: TrustAction.ADMIN_ADJUSTMENT_POSITIVE, weight: 8 }

describe('approval trust', () => {
  it.each([
    [PENDING, APPROVED, 0, [approved]],
    [PENDING, REJECTED, 0, [rejected]],
    [APPROVED, PENDING, 6, [creditTaken]],
    [APPROVED, REJECTED, 6, [creditTaken, rejected]],
    [REJECTED, PENDING, -8, [penaltyReturned]],
    [REJECTED, APPROVED, -8, [penaltyReturned, approved]],
  ])('%s → %s undoes the old effect and adds the new one', async (from, to, before, entries) => {
    const run = setup(before)

    await run.service.reconcile({ ...input, previousStatus: from, newStatus: to })

    expect(run.append).toHaveBeenCalledExactlyOnceWith(
      'author-1',
      entries.map((entry) => expect.objectContaining(entry)),
    )
  })

  it.each([
    ['handheld', 'listingId'],
    ['pc', 'pcListingId'],
  ] as const)(
    'records which %s report and decision a change came from',
    async (reportType, key) => {
      const run = setup(0)
      const change = { ...input, reportType, previousStatus: PENDING, newStatus: APPROVED }

      await run.service.reconcile(change)

      expect(run.append).toHaveBeenCalledWith('author-1', [
        expect.objectContaining({
          metadata: expect.objectContaining({
            [key]: 'report-1',
            source: APPROVAL_TRUST_SOURCE,
            adminUserId: 'reviewer-1',
            previousStatus: PENDING,
            newStatus: APPROVED,
          }),
        }),
      ])
    },
  )

  it('undoes what was really logged, also when that differs from the old status', async () => {
    const run = setup(-2)

    await run.service.reconcile({ ...input, previousStatus: APPROVED, newStatus: REJECTED })

    expect(run.append).toHaveBeenCalledWith('author-1', [
      expect.objectContaining({ action: TrustAction.ADMIN_ADJUSTMENT_POSITIVE, weight: 2 }),
      expect.objectContaining(rejected),
    ])
  })

  it.each([
    [
      'an automatic approval that never gave trust',
      { previousStatus: APPROVED, newStatus: PENDING },
    ],
    ['an unchanged status', { previousStatus: APPROVED, newStatus: APPROVED }],
    [
      'a report without an author',
      { previousStatus: PENDING, newStatus: APPROVED, authorId: null },
    ],
  ])('changes nothing for %s', async (_case, change) => {
    const run = setup(0)

    await run.service.reconcile({ ...input, ...change })

    expect(run.append).not.toHaveBeenCalled()
  })
})
