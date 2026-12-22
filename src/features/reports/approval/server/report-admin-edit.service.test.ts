import { beforeEach, describe, expect, it, vi } from 'vitest'
import { invalidateReportsSeo } from '@/server/cache/invalidation'
import { prisma } from '@/server/db'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, PcOs, Role, type UserBan } from '@orm'
import { ApprovalTrustRepository } from './approval-trust.repository'
import { ReportAdminEditService } from './report-admin-edit.service'
import { type ApprovalActor } from './report-approval.policy'
import { ReportApprovalRepository } from './report-approval.repository'

vi.mock('@/server/db', () => ({ prisma: {} }))
vi.mock('@/server/cache/invalidation', () => ({
  invalidateReportsSeo: vi.fn(),
}))
vi.mock('@/server/utils/cache/instances', () => ({
  listingStatsCache: { delete: vi.fn() },
  steamBatchQueryCache: { clear: vi.fn() },
  invalidateCatalogCompatibilityCacheForDevice: vi.fn(),
  invalidateReportVerdictsForGame: vi.fn(),
}))

function setup(status: ApprovalStatus = ApprovalStatus.REJECTED) {
  const userBans: Pick<UserBan, 'reason' | 'expiresAt'>[] = []
  const common = {
    id: 'report-1',
    status,
    authorId: 'author-1',
    gameId: 'old-game',
    emulatorId: 'emulator-1',
    author: { userBans },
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
    repository,
    bound,
    recordDecision,
    trust,
    transaction,
    userBans,
    updateHandheld,
    updatePc,
    append,
    actor,
    input,
  }
}

beforeEach(() => vi.clearAllMocks())

describe('admin report edits', () => {
  it.each(['handheld', 'pc'] as const)(
    'blocks approval of a banned author through the %s editor',
    async (reportType) => {
      const run = setup()
      run.userBans.push({ reason: 'Spam', expiresAt: null })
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
      await expect(edit).rejects.toThrow(/banned/)
      expect(run.updateHandheld).not.toHaveBeenCalled()
      expect(run.updatePc).not.toHaveBeenCalled()
      expect(run.append).not.toHaveBeenCalled()
    },
  )

  it.each(['handheld', 'pc'] as const)(
    'keeps %s trust and edits inside the transaction and effects after commit',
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

  it('reconciles handheld status and invalidates its new public hardware targets', async () => {
    const run = setup()
    await run.service.updateHandheld({ ...run.input, deviceId: 'new-device' }, run.actor)
    expect(run.append).toHaveBeenCalledWith(
      'author-1',
      expect.arrayContaining([
        expect.objectContaining({ weight: 8 }),
        expect.objectContaining({ weight: 6 }),
      ]),
    )
    expect(invalidateReportsSeo).toHaveBeenCalledWith([
      expect.objectContaining({ gameId: 'new-game', deviceId: 'new-device' }),
    ])
  })

  it('reconciles PC status within the edit transaction', async () => {
    const run = setup()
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
    expect(run.append).toHaveBeenCalledWith(
      'author-1',
      expect.arrayContaining([
        expect.objectContaining({ weight: 8 }),
        expect.objectContaining({ weight: 6 }),
      ]),
    )
    expect(invalidateReportsSeo).toHaveBeenCalledWith([
      expect.objectContaining({ gameId: 'new-game', cpuId: 'new-cpu' }),
    ])
  })

  it('does not change trust when the report status is unchanged', async () => {
    const run = setup()
    await run.service.updateHandheld(
      { ...run.input, status: ApprovalStatus.REJECTED, deviceId: 'new-device' },
      run.actor,
    )
    expect(run.append).not.toHaveBeenCalled()
  })

  it('does not record trust or emit committed effects when editing fails', async () => {
    const run = setup()
    run.updateHandheld.mockRejectedValueOnce(new Error('Invalid custom field'))
    await expect(
      run.service.updateHandheld({ ...run.input, deviceId: 'new-device' }, run.actor),
    ).rejects.toThrow('Invalid custom field')
    expect(run.append).not.toHaveBeenCalled()
    expect(invalidateReportsSeo).not.toHaveBeenCalled()
    expect(run.recordDecision).not.toHaveBeenCalled()
  })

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
      expect(run.recordDecision).not.toHaveBeenCalled()
    },
  )

  it.each(['handheld', 'pc'] as const)(
    'records each committed %s status change in the edit transaction',
    async (reportType) => {
      const run = setup(ApprovalStatus.APPROVED)
      const statuses = [ApprovalStatus.REJECTED, ApprovalStatus.PENDING]
      for (const status of statuses) {
        if (reportType === 'handheld') {
          await run.service.updateHandheld(
            { ...run.input, status, deviceId: 'new-device' },
            run.actor,
          )
        } else {
          await run.service.updatePc(
            {
              ...run.input,
              status,
              cpuId: 'new-cpu',
              gpuId: null,
              os: PcOs.WINDOWS,
              osVersion: '11',
              memorySize: 16,
            },
            run.actor,
          )
        }
      }
      expect(run.recordDecision.mock.calls.map(([call]) => call)).toEqual([
        expect.objectContaining({
          reportType,
          reportId: 'report-1',
          actorId: run.actor.id,
          status: ApprovalStatus.REJECTED,
        }),
        expect.objectContaining({ status: ApprovalStatus.PENDING }),
      ])
    },
  )

  it.each([
    [
      'handheld',
      (run: ReturnType<typeof setup>, actor: ApprovalActor) =>
        run.service.updateHandheld({ ...run.input, deviceId: 'device-1' }, actor),
      'updateHandheld',
    ],
    [
      'pc',
      (run: ReturnType<typeof setup>, actor: ApprovalActor) =>
        run.service.updatePc(
          {
            ...run.input,
            cpuId: 'cpu-1',
            gpuId: null,
            os: PcOs.WINDOWS,
            osVersion: '11',
            memorySize: 16,
          },
          actor,
        ),
      'updatePc',
    ],
  ] as const)(
    'requires APPROVE_LISTINGS for %s edits, whatever the role',
    async (_, update, write) => {
      const run = setup()
      await expect(update(run, { id: 'user-1', role: Role.SUPER_ADMIN })).rejects.toThrow(
        /permission/i,
      )
      expect(run[write]).not.toHaveBeenCalled()
    },
  )
})
