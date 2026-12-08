import { beforeEach, describe, expect, it, vi } from 'vitest'
import analytics from '@/lib/analytics'
import { invalidateListingSeo, invalidatePcListingSeo } from '@/server/cache/invalidation'
import { ApprovalStatus, TrustAction } from '@orm'
import { completeReportApproval } from './report-approval.effects'

vi.mock('@/lib/analytics', () => ({
  default: { trust: { trustScoreChanged: vi.fn(), trustLevelChanged: vi.fn() } },
}))
vi.mock('@/server/cache/invalidation', () => ({
  invalidateListingSeo: vi.fn(),
  invalidatePcListingSeo: vi.fn(),
}))
vi.mock('@/server/utils/cache/instances', () => ({
  listingStatsCache: { delete: vi.fn() },
  invalidateCatalogCompatibilityCacheForDevice: vi.fn(),
}))

beforeEach(() => vi.resetAllMocks())

describe.each(['handheld', 'pc'] as const)('%s committed decision effects', (reportType) => {
  function input(status: ApprovalStatus) {
    const common = {
      id: 'report-1',
      status: ApprovalStatus.APPROVED,
      authorId: 'author-1',
      emulatorId: 'emulator-1',
      gameId: 'game-1',
      author: { userBans: [] },
      processedAt: null,
      processedNotes: null,
    }
    const report =
      reportType === 'handheld'
        ? { ...common, reportType, deviceId: 'device-1' }
        : { ...common, reportType, cpuId: 'cpu-1', gpuId: null }
    return {
      report,
      updated: {
        id: report.id,
        status,
        processedAt: status === ApprovalStatus.PENDING ? null : new Date('2026-01-01'),
      },
      trustChange: null,
    }
  }

  it('invalidates public content after a rejection', async () => {
    const decision = input(ApprovalStatus.REJECTED)
    await completeReportApproval(decision)
    expect(
      reportType === 'handheld' ? invalidateListingSeo : invalidatePcListingSeo,
    ).toHaveBeenCalledWith(decision.report)
  })

  it('invalidates an approved report returned to Pending', async () => {
    await completeReportApproval(input(ApprovalStatus.PENDING))
    expect(
      reportType === 'handheld' ? invalidateListingSeo : invalidatePcListingSeo,
    ).toHaveBeenCalledOnce()
  })

  it('tracks the committed reconciliation actions with their own weights', async () => {
    await completeReportApproval({
      ...input(ApprovalStatus.APPROVED),
      trustChange: {
        userId: 'author-1',
        action: TrustAction.LISTING_APPROVED,
        entries: [
          { action: TrustAction.ADMIN_ADJUSTMENT_POSITIVE, weight: 8 },
          { action: TrustAction.LISTING_APPROVED, weight: 6 },
        ],
        delta: 14,
        oldScore: 92,
        newScore: 106,
      },
    })
    expect(analytics.trust.trustScoreChanged).toHaveBeenCalledWith({
      userId: 'author-1',
      oldScore: 100,
      newScore: 106,
      action: TrustAction.LISTING_APPROVED,
      weight: 6,
    })
  })
})
