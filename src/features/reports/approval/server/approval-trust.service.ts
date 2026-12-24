import {
  APPROVAL_TRUST_SOURCE,
  approvalReportIdKey,
  type ApprovalTrustInput,
  REPORT_DELETION_CAUSE,
  type ReportTrustTarget,
} from '@/features/reports/approval/shared/approval-trust.types'
import { TRUST_ACTIONS } from '@/lib/trust/config'
import { ApprovalStatus, TrustAction, type Prisma } from '@orm'
import { type ApprovalTrustRepository } from './approval-trust.repository'

function approvalAction(status: ApprovalStatus) {
  if (status === ApprovalStatus.APPROVED) return TrustAction.LISTING_APPROVED
  if (status === ApprovalStatus.REJECTED) return TrustAction.LISTING_REJECTED
  return null
}

export class ApprovalTrustService {
  constructor(private readonly repository: ApprovalTrustRepository) {}

  // The repository must share the transaction that writes the report status.
  async reconcile(input: ApprovalTrustInput): Promise<void> {
    if (!input.authorId || input.previousStatus === input.newStatus) return

    // Automatic approval can produce an approved report without an approval trust action.
    const previousContribution = await this.repository.statusContribution(input.authorId, input)
    const action = approvalAction(input.newStatus)
    const reportKey = approvalReportIdKey(input.reportType)
    const metadata = {
      [reportKey]: input.reportId,
      source: APPROVAL_TRUST_SOURCE,
      adminUserId: input.actorId,
      previousStatus: input.previousStatus,
      newStatus: input.newStatus,
      reason: input.reason ?? 'Report status changed',
    }
    const entries: Omit<Prisma.TrustActionLogCreateManyInput, 'userId'>[] = []

    if (previousContribution !== 0) {
      entries.push({
        action:
          previousContribution < 0
            ? TrustAction.ADMIN_ADJUSTMENT_POSITIVE
            : TrustAction.ADMIN_ADJUSTMENT_NEGATIVE,
        weight: -previousContribution,
        metadata: { ...metadata, reversedContribution: previousContribution },
      })
    }
    if (action) {
      entries.push({
        action,
        weight: TRUST_ACTIONS[action].weight,
        metadata,
      })
    }
    if (entries.length === 0) return

    await this.repository.appendReconciliation(input.authorId, entries)
  }

  /** Takes back what an approval earned. The penalty for a rejected report stays. */
  async withdrawForDeletion(target: ReportTrustTarget): Promise<void> {
    if (!target.authorId) return
    const earned = await this.repository.statusContribution(target.authorId, target)
    if (earned > 0) await this.adjustForDeletion(target, target.authorId, -earned)
  }

  async returnForRestore(target: ReportTrustTarget): Promise<void> {
    if (!target.authorId) return
    const withdrawn = await this.repository.deletionContribution(target.authorId, target)
    if (withdrawn < 0) await this.adjustForDeletion(target, target.authorId, -withdrawn)
  }

  private adjustForDeletion(
    target: ReportTrustTarget,
    authorId: string,
    weight: number,
  ): Promise<void> {
    const isReturned = weight > 0
    return this.repository.appendReconciliation(authorId, [
      {
        action: isReturned
          ? TrustAction.ADMIN_ADJUSTMENT_POSITIVE
          : TrustAction.ADMIN_ADJUSTMENT_NEGATIVE,
        weight,
        metadata: {
          [approvalReportIdKey(target.reportType)]: target.reportId,
          source: APPROVAL_TRUST_SOURCE,
          cause: REPORT_DELETION_CAUSE,
          adminUserId: target.actorId,
          reason: isReturned ? 'Report restored' : 'Report deleted',
        },
      },
    ])
  }
}
