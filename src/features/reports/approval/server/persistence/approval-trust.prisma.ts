import {
  APPROVAL_TRUST_SOURCE,
  approvalReportIdKey,
  REPORT_DELETION_CAUSE,
  type ReportTrustTarget,
} from '@/features/reports/approval/shared/approval-trust.types'
import { TrustAction, type Prisma } from '@orm'

export function statusContributionWhere(
  authorId: string,
  target: Pick<ReportTrustTarget, 'reportId' | 'reportType'>,
): Prisma.TrustActionLogWhereInput {
  const reportKey = approvalReportIdKey(target.reportType)
  return {
    userId: authorId,
    AND: [
      { metadata: { path: [reportKey], equals: target.reportId } },
      {
        OR: [
          { action: { in: [TrustAction.LISTING_APPROVED, TrustAction.LISTING_REJECTED] } },
          {
            action: {
              in: [TrustAction.ADMIN_ADJUSTMENT_POSITIVE, TrustAction.ADMIN_ADJUSTMENT_NEGATIVE],
            },
            metadata: { path: ['source'], equals: APPROVAL_TRUST_SOURCE },
          },
        ],
      },
    ],
  }
}

export function deletionContributionWhere(
  authorId: string,
  target: Pick<ReportTrustTarget, 'reportId' | 'reportType'>,
): Prisma.TrustActionLogWhereInput {
  return {
    userId: authorId,
    AND: [
      { metadata: { path: [approvalReportIdKey(target.reportType)], equals: target.reportId } },
      { metadata: { path: ['cause'], equals: REPORT_DELETION_CAUSE } },
    ],
  }
}
