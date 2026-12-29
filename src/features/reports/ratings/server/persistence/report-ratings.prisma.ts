import {
  type HandheldReportFilters,
  handheldReportListWhere,
  pcReportListWhere,
} from '@/features/reports/server/report-list-where'
import { ANONYMOUS_VIEWER } from '@/features/reports/server/report-visibility.policy'
import { WORST_GOOD_RANK } from '@/features/reports/shared/good-ratings'
import { ApprovalStatus, CustomFieldType, type Prisma } from '@orm/client'

/** Ratings are one public aggregate, the same for every viewer except for adult games. */
export function ratedReportsWhere(
  filters: Pick<
    HandheldReportFilters,
    'gameIds' | 'systemIds' | 'emulatorIds' | 'deviceIds' | 'socIds'
  >,
  showNsfw: boolean,
): Prisma.ListingWhereInput {
  return handheldReportListWhere({
    ...filters,
    approvalStatus: ApprovalStatus.APPROVED,
    viewer: ANONYMOUS_VIEWER,
    showNsfw,
  })
}

export function ratedPcReportsWhere(emulatorId: string, showNsfw: boolean, systemIds?: string[]) {
  return pcReportListWhere({
    emulatorIds: [emulatorId],
    systemIds,
    approvalStatus: ApprovalStatus.APPROVED,
    viewer: ANONYMOUS_VIEWER,
    showNsfw,
  })
}

export const GOOD_RATING_WHERE = {
  performance: { rank: { lte: WORST_GOOD_RANK } },
} satisfies Prisma.ListingWhereInput

/** Free text differs in every report, so no value of it is the most used one. */
export const COMPARABLE_FIELD_WHERE = {
  type: { in: [CustomFieldType.BOOLEAN, CustomFieldType.SELECT, CustomFieldType.RANGE] },
} satisfies Prisma.CustomFieldDefinitionWhereInput

export const COMPARABLE_FIELD_SELECT = {
  id: true,
  name: true,
  label: true,
  type: true,
  options: true,
  defaultValue: true,
  rangeUnit: true,
  rangeDecimals: true,
} satisfies Prisma.CustomFieldDefinitionSelect

export type ComparableField = Prisma.CustomFieldDefinitionGetPayload<{
  select: typeof COMPARABLE_FIELD_SELECT
}>
