import { ApprovalStatus } from '@orm'
import { NOT_DELETED } from './soft-delete.prisma'

export const APPROVED_REPORT = { status: ApprovalStatus.APPROVED, ...NOT_DELETED }

export function reportCounts<Where>(where: Where) {
  return { listings: { where }, pcListings: { where } }
}

export const APPROVED_REPORT_COUNTS = reportCounts(APPROVED_REPORT)
export const ADMIN_REPORT_COUNTS = reportCounts(NOT_DELETED)
