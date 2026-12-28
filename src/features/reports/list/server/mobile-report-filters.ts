import { type z } from 'zod'
import { ApprovalStatus } from '@orm'
import type {
  GetHandheldFilterCountsSchema,
  GetPcFilterCountsSchema,
} from '@/features/reports/list/shared/report-filter-counts.schemas'

export function mobileHandheldFilters<T extends z.output<typeof GetHandheldFilterCountsSchema>>(
  input: T,
) {
  return { ...input, approvalStatus: ApprovalStatus.APPROVED }
}

export function mobilePcFilters<T extends z.output<typeof GetPcFilterCountsSchema>>({
  osList,
  ...input
}: T) {
  return { ...input, osFilter: osList, approvalStatus: ApprovalStatus.APPROVED }
}
