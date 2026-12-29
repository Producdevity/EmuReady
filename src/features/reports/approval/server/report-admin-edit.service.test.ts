import { beforeEach, describe, expect, it, vi } from 'vitest'
import { invalidateReportsSeo } from '@/server/cache/invalidation'
import { prisma } from '@/server/db'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, PcOs, Role } from '@orm'
import { ApprovalTrustRepository } from './approval-trust.repository'
import { ReportAdminEditService } from './report-admin-edit.service'
import { ReportApprovalRepository } from './report-approval.repository'

vi.mock('@/server/db', () => ({ prisma: {} }))
vi.mock('@/server/cache/invalidation', () => ({
  invalidateReportsSeo: vi.fn(),
}))
vi.mock('@/server/utils/cache/instances', () => ({
  listingStatsCache: { delete: vi.fn() },
  clearRatingCaches: vi.fn(),
  steamBatchQueryCache: { clear: vi.fn() },
  invalidateCatalogCompatibilityCacheForDevice: vi.fn(),
  invalidateReportVerdictsForGame: vi.fn(),
  invalidateBrowsedGames: vi.fn(),
}))

function setup(status: ApprovalStatus = ApprovalStatus.REJECTED) {
  const common = {
    id: 'report-1',
    status,
    authorId: 'author-1',
    gameId: 'old-game',
    emulatorId: 'emulator-1',
    author: { userBans: [] },
    processedAt: null,
    processedNotes: null,
  }
  const handheld = { ...common, reportType: 'handheld' as const, deviceId: 'old-device' }
  const pc = { ...common, reportType: 'pc' as const, cpuId: 'old-cpu', gpuId: null }
  const repository = new ReportApprovalRepository(prisma)
  const bound = new ReportApprovalRepository(prisma, prisma)
  const trust = new ApprovalTrustRepository(prisma)
  const transaction = vi
    .spyOn(repository, 'transaction')
    .mockImplementation((operation) => operation(bound, trust))
  vi.spyOn(bound, 'find').mockImplementation(async (input) =>
    input.reportType === 'handheld' ? handheld : pc,
  )
  const updateHandheld = vi.spyOn(bound, 'updateHandheld').mockImplementation(async (input) => ({
    ...handheld,
    ...input,
    author: handheld.author,
    authorId: handheld.authorId,
    reportType: 'handheld',
    processedAt: new Date(),
    processedNotes: null,
  }))
  const updatePc = vi.spyOn(bound, 'updatePc').mockImplementation(async (input) => ({
    ...pc,
    ...input,
    gpuId: input.gpuId ?? null,
    author: pc.author,
    authorId: pc.authorId,
    reportType: 'pc',
    processedAt: new Date(),
    processedNotes: null,
  }))
  const recordDecision = vi.spyOn(bound, 'recordDecision').mockResolvedValue()
  vi.spyOn(trust, 'statusContribution').mockResolvedValue(-8)
  const append = vi.spyOn(trust, 'appendReconciliation').mockResolvedValue()
  const actor = {
    id: 'reviewer-1',
    role: Role.MODERATOR,
    permissions: [PERMISSIONS.APPROVE_LISTINGS],
  }
  const input = {
    id: 'report-1',
    gameId: 'new-game',
    emulatorId: 'emulator-1',
    performanceId: 1,
    status: ApprovalStatus.APPROVED,
  }
  return {
    service: new ReportAdminEditService(repository),
    bound,
    recordDecision,
    trust,
    transaction,
    updateHandheld,
    updatePc,
    append,
    actor,
    input,
  }
}

beforeEach(() => vi.clearAllMocks())

describe('caches after an admin report edit', () => {
  it.each(['handheld', 'pc'] as const)(
    'refreshes the caches of a %s report only after the edit is committed',
    async (reportType) => {
      const run = setup()
      const commit = Promise.withResolvers<void>()
      run.transaction.mockImplementation(async (operation) => {
        const result = await operation(run.bound, run.trust)
        await commit.promise
        return result
      })
      const edit =
        reportType === 'handheld'
          ? run.service.updateHandheld({ ...run.input, deviceId: 'new-device' }, run.actor)
          : run.service.updatePc(
              {
                ...run.input,
                cpuId: 'new-cpu',
                gpuId: null,
                os: PcOs.WINDOWS,
                osVersion: '11',
                memorySize: 16,
              },
              run.actor,
            )
      try {
        await vi.waitFor(() => expect(run.append).toHaveBeenCalledOnce())
        expect(invalidateReportsSeo).not.toHaveBeenCalled()
        expect(run.recordDecision).toHaveBeenCalledOnce()
      } finally {
        commit.resolve()
      }
      await edit
      expect(run.transaction).toHaveBeenCalledOnce()
      expect(reportType === 'handheld' ? run.updateHandheld : run.updatePc).toHaveBeenCalledOnce()
    },
  )

  it.each(['handheld', 'pc'] as const)(
    'deduplicates public %s revalidation while retaining old and new targets',
    async (reportType) => {
      const run = setup(ApprovalStatus.APPROVED)
      if (reportType === 'handheld') {
        await run.service.updateHandheld({ ...run.input, deviceId: 'new-device' }, run.actor)
        expect(invalidateReportsSeo).toHaveBeenCalledExactlyOnceWith([
          expect.objectContaining({ gameId: 'old-game', deviceId: 'old-device' }),
          expect.objectContaining({ gameId: 'new-game', deviceId: 'new-device' }),
        ])
      } else {
        await run.service.updatePc(
          {
            ...run.input,
            cpuId: 'new-cpu',
            gpuId: null,
            os: PcOs.WINDOWS,
            osVersion: '11',
            memorySize: 16,
          },
          run.actor,
        )
        expect(invalidateReportsSeo).toHaveBeenCalledExactlyOnceWith([
          expect.objectContaining({ gameId: 'old-game', cpuId: 'old-cpu' }),
          expect.objectContaining({ gameId: 'new-game', cpuId: 'new-cpu' }),
        ])
      }
    },
  )
})
