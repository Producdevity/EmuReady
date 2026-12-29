import { beforeEach, describe, expect, it, vi } from 'vitest'
import { invalidateReportsSeo } from '@/server/cache/invalidation'
import { invalidateReportVerdictsForGame } from '@/server/utils/cache/instances'
import { ApprovalStatus } from '@orm'
import { completeReportApproval } from './report-approval.effects'

vi.mock('@/server/cache/invalidation', () => ({ invalidateReportsSeo: vi.fn() }))
vi.mock('@/server/utils/cache/instances', () => ({
  listingStatsCache: { delete: vi.fn() },
  clearRatingCaches: vi.fn(),
  steamBatchQueryCache: { clear: vi.fn() },
  invalidateCatalogCompatibilityCacheForDevice: vi.fn(),
  invalidateReportVerdictsForGame: vi.fn(),
  invalidateBrowsedGames: vi.fn(),
}))

beforeEach(() => vi.resetAllMocks())

describe.each(['handheld', 'pc'] as const)('%s committed decision effects', (reportType) => {
  function input(before: ApprovalStatus, after: ApprovalStatus) {
    const common = {
      id: 'report-1',
      status: before,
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
    return { report, updated: { id: report.id, status: after, processedAt: null } }
  }

  it.each([
    [ApprovalStatus.APPROVED, ApprovalStatus.REJECTED],
    [ApprovalStatus.APPROVED, ApprovalStatus.PENDING],
    [ApprovalStatus.PENDING, ApprovalStatus.APPROVED],
  ])('refreshes public pages for %s to %s', async (before, after) => {
    await completeReportApproval(input(before, after))
    expect(invalidateReportsSeo).toHaveBeenCalledOnce()
    expect(invalidateReportVerdictsForGame).toHaveBeenCalledWith(reportType, 'game-1')
  })

  it('leaves public pages alone when the report was never public', async () => {
    await completeReportApproval(input(ApprovalStatus.PENDING, ApprovalStatus.REJECTED))
    expect(invalidateReportsSeo).not.toHaveBeenCalled()
  })
})
