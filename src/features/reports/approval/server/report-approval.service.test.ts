import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, Role, type TrustAction, type UserBan } from '@orm'
import { ApprovalTrustRepository } from './approval-trust.repository'
import { completeReportApproval } from './report-approval.effects'
import { ReportApprovalRepository } from './report-approval.repository'
import { ReportApprovalService } from './report-approval.service'

vi.mock('@/server/db', () => ({ prisma: {} }))
vi.mock('./report-approval.effects', () => ({ completeReportApproval: vi.fn() }))

function setup(
  reportType: 'handheld' | 'pc',
  initialStatus: ApprovalStatus,
  initialContribution = initialStatus === ApprovalStatus.APPROVED
    ? 6
    : initialStatus === ApprovalStatus.REJECTED
      ? -8
      : 0,
) {
  const userBans: Pick<UserBan, 'reason' | 'expiresAt'>[] = []
  const common = {
    id: 'report-1',
    status: initialStatus,
    authorId: 'author-1',
    gameId: 'game-1',
    emulatorId: 'emulator-1',
    processedAt: new Date('2026-01-01'),
    processedNotes: 'Old notes',
    author: { userBans },
  }
  const record =
    reportType === 'handheld'
      ? { ...common, reportType, deviceId: 'device-1' }
      : { ...common, reportType, cpuId: 'cpu-1', gpuId: null }
  const repository = new ReportApprovalRepository(prisma)
  const trust = new ApprovalTrustRepository(prisma)
  const transaction = vi
    .spyOn(repository, 'transaction')
    .mockImplementation((operation) => operation(repository, trust))
  const find = vi.spyOn(repository, 'find').mockImplementation(async () => ({ ...record }))
  const statuses = new Map<string, ApprovalStatus>()
  const statusOf = (reportId: string) =>
    reportId === record.id ? record.status : (statuses.get(reportId) ?? initialStatus)
  const pending = vi.spyOn(repository, 'pending').mockImplementation(async (reportIds) => {
    const ids = reportIds.filter((reportId) => statusOf(reportId) === ApprovalStatus.PENDING)
    if (record.reportType === 'handheld') {
      return ids.map((reportId) => ({ ...record, id: reportId, status: statusOf(reportId) }))
    }
    return ids.map((reportId) => ({ ...record, id: reportId, status: statusOf(reportId) }))
  })
  const developers = { isVerified: vi.fn(async () => true) }
  const verified = developers.isVerified
  const recordDecision = vi.spyOn(repository, 'recordDecision').mockResolvedValue()
  const update = vi.spyOn(repository, 'setStatus').mockImplementation(async (input) => {
    if (input.reportId === record.id) record.status = input.status
    else statuses.set(input.reportId, input.status)
    return {
      id: input.reportId,
      status: input.status,
      processedAt: input.status === ApprovalStatus.PENDING ? null : input.processedAt,
    }
  })
  let contribution = initialContribution
  const history: { action: TrustAction; weight: number }[] = []
  const statusContribution = vi
    .spyOn(trust, 'statusContribution')
    .mockImplementation(async () => contribution)
  const append = vi
    .spyOn(trust, 'appendReconciliation')
    .mockImplementation(async (_author, entries) => {
      history.push(...entries.map((entry) => ({ action: entry.action, weight: entry.weight })))
      contribution += entries.reduce((sum, entry) => sum + entry.weight, 0)
    })
  return {
    service: new ReportApprovalService(repository, developers),
    repository,
    trust,
    transaction,
    record,
    find,
    pending,
    verified,
    update,
    recordDecision,
    append,
    statusContribution,
    history,
    contribution: () => contribution,
    input: {
      reportId: record.id,
      reportType,
      actor: { id: 'reviewer-1', role: Role.SUPER_ADMIN },
      intent: 'override' as const,
    },
  }
}

beforeEach(() => vi.clearAllMocks())

for (const reportType of ['handheld', 'pc'] as const) {
  describe(`${reportType} decision workflow`, () => {
    for (const from of Object.values(ApprovalStatus)) {
      for (const to of Object.values(ApprovalStatus)) {
        it(`commits ${from} → ${to} with its trust contribution`, async () => {
          const run = setup(reportType, from)
          await run.service.changeStatus({ ...run.input, newStatus: to })
          expect(run.record.status).toBe(to)
          expect(run.contribution()).toBe(
            to === ApprovalStatus.APPROVED ? 6 : to === ApprovalStatus.REJECTED ? -8 : 0,
          )
          expect(run.transaction).toHaveBeenCalledOnce()
          expect(completeReportApproval).toHaveBeenCalledTimes(from === to ? 0 : 1)
          expect(run.recordDecision).toHaveBeenCalledTimes(from === to ? 0 : 1)
          if (from !== to) {
            expect(run.recordDecision).toHaveBeenCalledWith(
              expect.objectContaining({
                reportType,
                reportId: run.record.id,
                actorId: 'reviewer-1',
                status: to,
              }),
            )
          }
          if (from === to) expect(run.append).not.toHaveBeenCalled()
        })
      }
    }

    it('approves a retained anonymous report without awarding author trust', async () => {
      const run = setup(reportType, ApprovalStatus.PENDING)
      run.find.mockResolvedValue({ ...run.record, authorId: null, author: null })
      await expect(
        run.service.changeStatus({
          ...run.input,
          intent: 'review',
          newStatus: ApprovalStatus.APPROVED,
        }),
      ).resolves.toMatchObject({ status: ApprovalStatus.APPROVED })
      expect(run.update).toHaveBeenCalledOnce()
      expect(run.append).not.toHaveBeenCalled()
      expect(run.statusContribution).not.toHaveBeenCalled()
      expect(completeReportApproval).toHaveBeenCalledWith(
        expect.objectContaining({ report: expect.objectContaining({ authorId: null }) }),
      )
    })

    it('approves a retained anonymous report in a bulk decision without author trust', async () => {
      const run = setup(reportType, ApprovalStatus.PENDING)
      run.pending.mockImplementation(async () => {
        const report = { ...run.record, authorId: null, author: null }
        return report.reportType === 'handheld' ? [report] : [report]
      })
      await expect(
        run.service.reviewPending({
          reportIds: [run.record.id],
          reportType,
          newStatus: ApprovalStatus.APPROVED,
          actor: run.input.actor,
        }),
      ).resolves.toEqual({ approvedCount: 1, rejectedCount: 0, skippedCount: 0 })
      expect(run.update).toHaveBeenCalledOnce()
      expect(run.append).not.toHaveBeenCalled()
      expect(run.statusContribution).not.toHaveBeenCalled()
    })

    it.each([ApprovalStatus.PENDING, ApprovalStatus.REJECTED])(
      'does not reverse a nonexistent auto-approval reward when moving to %s',
      async (newStatus) => {
        const run = setup(reportType, ApprovalStatus.APPROVED, 0)
        await run.service.changeStatus({ ...run.input, newStatus })
        expect(run.history.map((entry) => entry.weight)).toEqual(
          newStatus === ApprovalStatus.REJECTED ? [-8] : [],
        )
        expect(run.contribution()).toBe(newStatus === ApprovalStatus.REJECTED ? -8 : 0)
      },
    )

    it('persists same-status override notes without repeated trust or notifications', async () => {
      const run = setup(reportType, ApprovalStatus.REJECTED)
      const notes = vi.spyOn(run.repository, 'updateNotes').mockResolvedValue({
        id: run.record.id,
        status: run.record.status,
        processedAt: run.record.processedAt,
      })
      await run.service.changeStatus({
        ...run.input,
        newStatus: ApprovalStatus.REJECTED,
        notes: 'Corrected explanation',
      })
      expect(notes).toHaveBeenCalledWith(
        { reportId: 'report-1', reportType },
        'Corrected explanation',
        run.input.actor.id,
      )
      expect(run.append).not.toHaveBeenCalled()
      expect(run.update).not.toHaveBeenCalled()
      expect(completeReportApproval).not.toHaveBeenCalled()
    })

    it('rejects an automated batch if its trust write fails instead of committing inconsistent status', async () => {
      const run = setup(reportType, ApprovalStatus.PENDING)
      run.append.mockRejectedValueOnce(new Error('trust write failed'))
      await expect(
        run.service.reviewPending({
          reportIds: ['report-1'],
          reportType,
          newStatus: ApprovalStatus.REJECTED,
          actor: run.input.actor,
        }),
      ).rejects.toThrow('trust write failed')
      expect(run.transaction).toHaveBeenCalledOnce()
      expect(completeReportApproval).not.toHaveBeenCalled()
    })

    it('uses a reject-specific authorization error before opening a transaction', async () => {
      const run = setup(reportType, ApprovalStatus.PENDING)
      await expect(
        run.service.changeStatus({
          ...run.input,
          intent: 'review',
          newStatus: ApprovalStatus.REJECTED,
          actor: { id: 'user-1', role: Role.USER },
        }),
      ).rejects.toThrow(/reject/)
      expect(run.transaction).not.toHaveBeenCalled()
    })

    it('does not repeat a correction on a retried request', async () => {
      const run = setup(reportType, ApprovalStatus.REJECTED)
      await run.service.changeStatus({ ...run.input, newStatus: ApprovalStatus.APPROVED })
      await run.service.changeStatus({ ...run.input, newStatus: ApprovalStatus.APPROVED })
      expect(run.contribution()).toBe(6)
      expect(run.history.map((entry) => entry.weight)).toEqual([8, 6])
      expect(run.append).toHaveBeenCalledOnce()
      expect(completeReportApproval).toHaveBeenCalledOnce()
    })

    it('does not emit effects when trust persistence fails', async () => {
      const run = setup(reportType, ApprovalStatus.REJECTED)
      run.append.mockRejectedValueOnce(new Error('database unavailable'))
      await expect(
        run.service.changeStatus({ ...run.input, newStatus: ApprovalStatus.APPROVED }),
      ).rejects.toThrow('database unavailable')
      expect(completeReportApproval).not.toHaveBeenCalled()
    })

    it('requires verified emulator ownership for developer decisions', async () => {
      const run = setup(reportType, ApprovalStatus.PENDING)
      run.verified.mockResolvedValue(false)
      await expect(
        run.service.changeStatus({
          ...run.input,
          intent: 'review',
          newStatus: ApprovalStatus.APPROVED,
          actor: { id: 'developer-1', role: Role.DEVELOPER },
        }),
      ).rejects.toThrow(/verified/)
      expect(run.update).not.toHaveBeenCalled()
      expect(run.append).not.toHaveBeenCalled()
    })

    it('rejects the report of a banned author like any other rejection', async () => {
      const run = setup(reportType, ApprovalStatus.PENDING)
      run.record.author.userBans.push({ reason: 'Spam', expiresAt: null })
      const result = await run.service.changeStatus({
        ...run.input,
        intent: 'review',
        newStatus: ApprovalStatus.APPROVED,
      })
      expect(result.status).toBe(ApprovalStatus.REJECTED)
      expect(run.record.status).toBe(ApprovalStatus.REJECTED)
      expect(run.contribution()).toBe(-8)
      expect(completeReportApproval).toHaveBeenCalledOnce()
      expect(run.recordDecision).toHaveBeenCalledWith(
        expect.objectContaining({
          status: ApprovalStatus.REJECTED,
          reason: 'Automatically rejected: User is currently banned (Spam)',
        }),
      )
    })

    it('ignores expired bans', async () => {
      const run = setup(reportType, ApprovalStatus.PENDING)
      run.record.author.userBans.push({ reason: 'Expired', expiresAt: new Date('2020-01-01') })
      await run.service.changeStatus({
        ...run.input,
        intent: 'review',
        newStatus: ApprovalStatus.APPROVED,
      })
      expect(run.record.status).toBe(ApprovalStatus.APPROVED)
    })

    it('rejects reset attempts below Moderator before opening a transaction', async () => {
      const run = setup(reportType, ApprovalStatus.REJECTED)
      await expect(
        run.service.changeStatus({
          ...run.input,
          intent: 'reset',
          newStatus: ApprovalStatus.PENDING,
          actor: { id: 'developer-1', role: Role.DEVELOPER },
        }),
      ).rejects.toThrow()
      expect(run.transaction).not.toHaveBeenCalled()
    })

    it('restricts status overrides to Super Admins', async () => {
      const run = setup(reportType, ApprovalStatus.REJECTED)
      await expect(
        run.service.changeStatus({
          ...run.input,
          newStatus: ApprovalStatus.APPROVED,
          actor: { id: 'moderator-1', role: Role.MODERATOR },
        }),
      ).rejects.toThrow()
      expect(run.transaction).not.toHaveBeenCalled()
    })

    it('requires the explicit permission for mobile review', async () => {
      const run = setup(reportType, ApprovalStatus.PENDING)
      await expect(
        run.service.changeStatus({
          ...run.input,
          intent: 'permission-review',
          newStatus: ApprovalStatus.APPROVED,
          actor: { id: 'user-1', role: Role.USER, permissions: [] },
        }),
      ).rejects.toThrow()
      expect(run.transaction).not.toHaveBeenCalled()
    })

    it('preserves explicitly granted mobile moderation access', async () => {
      const run = setup(reportType, ApprovalStatus.PENDING)
      await run.service.changeStatus({
        ...run.input,
        intent: 'permission-review',
        newStatus: ApprovalStatus.APPROVED,
        actor: { id: 'user-1', role: Role.USER, permissions: [PERMISSIONS.APPROVE_LISTINGS] },
      })
      expect(run.verified).not.toHaveBeenCalled()
      expect(run.contribution()).toBe(6)
    })

    it('de-duplicates bulk IDs and skips reports already processed', async () => {
      const run = setup(reportType, ApprovalStatus.PENDING)
      const result = await run.service.reviewPending({
        reportIds: ['report-1', 'report-1'],
        reportType,
        newStatus: ApprovalStatus.APPROVED,
        actor: run.input.actor,
      })
      expect(result).toEqual({ approvedCount: 1, rejectedCount: 0, skippedCount: 0 })
      expect(run.append).toHaveBeenCalledOnce()
      const retry = await run.service.reviewPending({
        reportIds: ['report-1'],
        reportType,
        newStatus: ApprovalStatus.APPROVED,
        actor: run.input.actor,
      })
      expect(retry).toEqual({ approvedCount: 0, rejectedCount: 0, skippedCount: 1 })
      expect(run.append).toHaveBeenCalledOnce()
    })

    it('commits large bulk decisions in bounded transactions', async () => {
      const run = setup(reportType, ApprovalStatus.PENDING)
      const reportIds = Array.from({ length: 60 }, (_, index) => `report-${index}`)
      const result = await run.service.reviewPending({
        reportIds,
        reportType,
        newStatus: ApprovalStatus.APPROVED,
        actor: run.input.actor,
      })
      const sorted = [...reportIds].sort()
      expect(run.transaction).toHaveBeenCalledTimes(3)
      expect(run.pending.mock.calls.map((call) => call[0])).toEqual([
        sorted.slice(0, 25),
        sorted.slice(25, 50),
        sorted.slice(50),
      ])
      expect(run.update).toHaveBeenCalledTimes(60)
      expect(completeReportApproval).toHaveBeenCalledTimes(60)
      expect(
        run.recordDecision.mock.calls.map(([decision]) => [
          decision.reportType,
          decision.reportId,
          decision.status,
        ]),
      ).toEqual(sorted.map((reportId) => [reportType, reportId, ApprovalStatus.APPROVED]))
      expect(result).toEqual({ approvedCount: 60, rejectedCount: 0, skippedCount: 0 })
    })

    it('preserves individual rejection notes in automated bulk decisions', async () => {
      const run = setup(reportType, ApprovalStatus.PENDING)
      await run.service.reviewPending({
        reportIds: ['report-1'],
        reportType,
        newStatus: ApprovalStatus.REJECTED,
        actor: run.input.actor,
        notesById: new Map([['report-1', 'Verified risk signals']]),
      })
      expect(run.update).toHaveBeenCalledWith(
        expect.objectContaining({ notes: 'Verified risk signals' }),
      )
      expect(run.recordDecision).toHaveBeenCalledWith(
        expect.objectContaining({
          status: ApprovalStatus.REJECTED,
          reason: 'Verified risk signals',
        }),
      )
    })
  })
}
