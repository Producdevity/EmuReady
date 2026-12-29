import { NOT_DELETED } from './soft-delete.prisma'

export function reportCounts<Where>(where: Where) {
  return { listings: { where }, pcListings: { where } }
}

export const ADMIN_REPORT_COUNTS = reportCounts(NOT_DELETED)
