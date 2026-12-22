import { type ListingType } from '@/schemas/common'
import { type ApprovalStatus } from '@orm'

export const APPROVAL_TRUST_SOURCE = 'report_status_reconciliation'

export const REPORT_DELETION_CAUSE = 'report_deletion'

export interface ReportTrustTarget {
  reportId: string
  reportType: ListingType
  authorId: string | null
  actorId: string
}

export interface ApprovalTrustInput extends ReportTrustTarget {
  previousStatus: ApprovalStatus
  newStatus: ApprovalStatus
  reason?: string
}

export function approvalReportIdKey(reportType: ListingType) {
  return reportType === 'handheld' ? 'listingId' : 'pcListingId'
}
