import { chunk } from 'remeda'
import { type z } from 'zod'
import { AppError, ResourceError } from '@/lib/errors'
import { type ListingType } from '@/schemas/common'
import { VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import { ApprovalStatus } from '@orm'
import { type PrismaClient } from '@orm/client'
import { type ApprovalTrustRepository } from './approval-trust.repository'
import { ApprovalTrustService } from './approval-trust.service'
import { completeReportApproval } from './report-approval.effects'
import {
  assertCanChangeReportStatus,
  requiresEmulatorVerification,
  type ApprovalActor,
} from './report-approval.policy'
import { ReportApprovalRepository } from './report-approval.repository'
import {
  type BulkApprovalResultSchema,
  type BulkRejectionResultSchema,
} from '../shared/report-approval.schemas'

type ChangeStatusInput = {
  reportId: string
  reportType: ListingType
  actor: ApprovalActor
  notes?: string | null
} & (
  | { intent: 'override'; newStatus: ApprovalStatus }
  | { intent: 'reset'; newStatus: typeof ApprovalStatus.PENDING }
  | {
      intent: 'review' | 'permission-review'
      newStatus: typeof ApprovalStatus.APPROVED | typeof ApprovalStatus.REJECTED
    }
)

// Keeps each Serializable transaction short enough to finish within its timeout under load.
const REVIEW_BATCH_SIZE = 25

export class ReportApprovalService {
  constructor(
    private readonly repository: ReportApprovalRepository,
    private readonly developers: Pick<VerifiedDeveloperRepository, 'isVerified'>,
  ) {}

  async changeStatus(input: ChangeStatusInput) {
    assertCanChangeReportStatus(input.actor, input.intent, input.reportType, input.newStatus)
    const result = await this.repository.transaction(async (repository, trustRepository) => {
      const report = await repository.find(input)
      const errors = ResourceError.report(input.reportType)
      if (!report) return errors.notFound()
      return this.persistDecision(input, report, repository, trustRepository)
    })
    if (result.changed) {
      await completeReportApproval(result)
    }
    if (result.banReason !== null) {
      return ResourceError.report(input.reportType).cannotApproveBannedUser(result.banReason)
    }
    return {
      id: result.updated.id,
      status: result.updated.status,
      processedAt: result.updated.processedAt,
    }
  }

  async reviewPending(
    input: Omit<ChangeStatusInput, 'reportId' | 'intent' | 'newStatus'> & {
      reportIds: string[]
      newStatus: typeof ApprovalStatus.APPROVED | typeof ApprovalStatus.REJECTED
      notesById?: ReadonlyMap<string, string>
    },
  ) {
    assertCanChangeReportStatus(input.actor, 'review', input.reportType, input.newStatus)
    const reportIds = [...new Set(input.reportIds)].sort()
    const changes = []
    for (const batch of chunk(reportIds, REVIEW_BATCH_SIZE)) {
      changes.push(...(await this.reviewBatch(input, batch)))
    }
    return {
      approvedCount: changes.filter((change) => change.updated.status === ApprovalStatus.APPROVED)
        .length,
      rejectedCount: changes.filter((change) => change.updated.status === ApprovalStatus.REJECTED)
        .length,
      skippedCount: reportIds.length - changes.length,
    }
  }

  async bulkApprove(
    input: Omit<Parameters<ReportApprovalService['reviewPending']>[0], 'newStatus' | 'notes'>,
  ): Promise<z.output<typeof BulkApprovalResultSchema>> {
    const result = await this.reviewPending({ ...input, newStatus: ApprovalStatus.APPROVED })
    if (result.approvedCount + result.rejectedCount === 0)
      return AppError.badRequest(
        'No valid pending reports found to approve. The reports may have already been processed.',
      )
    const autoRejected =
      result.rejectedCount > 0
        ? ` ${result.rejectedCount} automatically rejected due to banned authors.`
        : ''
    return {
      success: true,
      ...result,
      message: `Successfully approved ${result.approvedCount} report(s).${autoRejected}${skippedMessage(result.skippedCount)}`,
      hasReportedUsers: result.rejectedCount > 0,
    }
  }

  async bulkReject(
    input: Omit<Parameters<ReportApprovalService['reviewPending']>[0], 'newStatus'>,
  ): Promise<z.output<typeof BulkRejectionResultSchema>> {
    const result = await this.reviewPending({ ...input, newStatus: ApprovalStatus.REJECTED })
    if (result.rejectedCount === 0)
      return AppError.badRequest(
        'No valid pending reports found to reject. The reports may have already been processed.',
      )
    return {
      success: true,
      rejectedCount: result.rejectedCount,
      skippedCount: result.skippedCount,
      message: `Successfully rejected ${result.rejectedCount} report(s).${skippedMessage(result.skippedCount)}`,
    }
  }

  private async reviewBatch(
    input: Parameters<ReportApprovalService['reviewPending']>[0],
    reportIds: string[],
  ) {
    const changes = await this.repository.transaction(async (repository, trustRepository) => {
      const decisions = []
      const reports = await repository.pending(reportIds, input.reportType)
      for (const report of reports) {
        const reportId = report.id
        decisions.push(
          await this.persistDecision(
            {
              ...input,
              reportId,
              intent: 'review',
              notes: input.notesById?.get(reportId) ?? input.notes,
            },
            report,
            repository,
            trustRepository,
          ),
        )
      }
      return decisions
    })
    for (const change of changes) {
      await completeReportApproval(change)
    }
    return changes
  }

  private async persistDecision(
    input: ChangeStatusInput,
    report: NonNullable<Awaited<ReturnType<ReportApprovalRepository['find']>>>,
    repository: ReportApprovalRepository,
    trustRepository: ApprovalTrustRepository,
  ) {
    const errors = ResourceError.report(input.reportType)
    const reviewing = input.intent === 'review' || input.intent === 'permission-review'
    if (reviewing && report.status !== ApprovalStatus.PENDING) return errors.notPending()
    if (input.intent === 'reset' && report.status === ApprovalStatus.PENDING)
      return errors.alreadyPending()
    if (requiresEmulatorVerification(input.actor, input.intent)) {
      const verified = await this.developers.isVerified(input.actor.id, report.emulatorId)
      if (!verified) {
        return input.newStatus === ApprovalStatus.APPROVED
          ? errors.mustBeVerifiedToApprove()
          : errors.mustBeVerifiedToReject()
      }
    }
    const now = new Date()
    const ban =
      reviewing && input.newStatus === ApprovalStatus.APPROVED
        ? report.author?.userBans.find((entry) => !entry.expiresAt || entry.expiresAt > now)
        : undefined
    const newStatus = ban ? ApprovalStatus.REJECTED : input.newStatus
    const notes = ban
      ? `Automatically rejected: User is currently banned (${ban.reason})`
      : (input.notes ?? (input.intent === 'override' ? report.processedNotes : null))
    if (report.status === newStatus) {
      const updated =
        input.intent === 'override' &&
        input.notes !== undefined &&
        input.notes !== report.processedNotes
          ? await repository.updateNotes(
              { reportId: input.reportId, reportType: input.reportType },
              input.notes,
              input.actor.id,
            )
          : report
      return { report, updated, changed: false, banReason: null, notes }
    }
    const updated = await repository.setStatus({
      ...input,
      status: newStatus,
      actorId: input.actor.id,
      processedAt: now,
      notes,
    })
    await new ApprovalTrustService(trustRepository).reconcile({
      reportId: input.reportId,
      reportType: input.reportType,
      authorId: report.authorId,
      actorId: input.actor.id,
      previousStatus: report.status,
      newStatus,
      reason: notes ?? 'Report status changed',
    })
    // The ban notice already told the author, and banned users get no notifications.
    if (!ban) {
      await repository.recordDecision({
        reportType: input.reportType,
        reportId: input.reportId,
        actorId: input.actor.id,
        status: newStatus,
        reason: notes,
      })
    }
    return { report, updated, changed: true, banReason: ban?.reason ?? null, notes }
  }
}

function skippedMessage(skippedCount: number): string {
  return skippedCount > 0 ? ` ${skippedCount} skipped because they were already processed.` : ''
}

export function createReportApprovalService(prisma: PrismaClient): ReportApprovalService {
  return new ReportApprovalService(
    new ReportApprovalRepository(prisma),
    new VerifiedDeveloperRepository(prisma),
  )
}
