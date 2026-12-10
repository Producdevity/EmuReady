import { beforeEach, describe, expect, it, vi } from 'vitest'
import { invalidateListingSeo, invalidatePcListingSeo } from '@/server/cache/invalidation'
import { ApprovalStatus } from '@orm'
import { completeReportApproval } from './report-approval.effects'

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
})
