import {
  PC_HARDWARE_SELECT,
  REPORT_CUSTOM_FIELD_VALUE_SELECT,
  REPORT_DEVICE_SELECT,
} from '@/features/reports/server/persistence/report.prisma'
import {
  handheldReportListWhere,
  pcReportListWhere,
} from '@/features/reports/server/report-list-where'
import { ANONYMOUS_VIEWER } from '@/features/reports/server/report-visibility.policy'
import { ApprovalStatus, Prisma } from '@orm/client'

export interface AnswerScope {
  gameId: string
  showNsfw: boolean
  hiddenUserIds: readonly string[]
  emulatorId?: string
  deviceId?: string
  chipId?: string
}

const PUBLIC_REPORTS = { approvalStatus: ApprovalStatus.APPROVED, viewer: ANONYMOUS_VIEWER }

export function handheldAnswerWhere(scope: AnswerScope): Prisma.ListingWhereInput {
  return handheldReportListWhere(
    {
      ...PUBLIC_REPORTS,
      gameId: scope.gameId,
      showNsfw: scope.showNsfw,
      emulatorIds: scope.emulatorId ? [scope.emulatorId] : undefined,
      deviceIds: scope.deviceId ? [scope.deviceId] : undefined,
      socIds: scope.chipId ? [scope.chipId] : undefined,
    },
    scope.hiddenUserIds,
  )
}

export function pcAnswerWhere(scope: AnswerScope): Prisma.PcListingWhereInput {
  return pcReportListWhere(
    {
      ...PUBLIC_REPORTS,
      gameId: scope.gameId,
      showNsfw: scope.showNsfw,
      emulatorIds: scope.emulatorId ? [scope.emulatorId] : undefined,
      includeWindowsGames: true,
    },
    scope.hiddenUserIds,
  )
}

const BEST_REPORT_FIELDS = {
  id: true,
  author: { select: { name: true } },
  performance: { select: { rank: true, label: true } },
  customFieldValues: { select: REPORT_CUSTOM_FIELD_VALUE_SELECT },
} as const

export const BEST_HANDHELD_REPORT_SELECT = {
  ...BEST_REPORT_FIELDS,
  device: { select: REPORT_DEVICE_SELECT },
} satisfies Prisma.ListingSelect

export const BEST_PC_REPORT_SELECT = {
  ...BEST_REPORT_FIELDS,
  cpu: { select: PC_HARDWARE_SELECT },
  gpu: { select: PC_HARDWARE_SELECT },
} satisfies Prisma.PcListingSelect

export const BEST_REPORT_FIRST = [
  { performance: { rank: Prisma.SortOrder.asc } },
  { upvoteCount: Prisma.SortOrder.desc },
  { createdAt: Prisma.SortOrder.desc },
] satisfies Prisma.ListingOrderByWithRelationInput[] & Prisma.PcListingOrderByWithRelationInput[]
