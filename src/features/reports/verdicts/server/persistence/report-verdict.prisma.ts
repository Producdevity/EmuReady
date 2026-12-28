import { DRIVER_VERSION_FIELD_NAME } from '@/constants/customFields'
import {
  handheldReportListWhere,
  pcReportListWhere,
} from '@/features/reports/server/report-list-where'
import { ANONYMOUS_VIEWER } from '@/features/reports/server/report-visibility.policy'
import { ApprovalStatus, CustomFieldType, type Prisma } from '@orm/client'
import type {
  DriverResultsInput,
  VerdictScope,
} from '@/features/reports/verdicts/shared/report-verdict.schemas'

export interface HandheldVerdictHardware {
  deviceId?: string
  socId?: string | null
}

export interface VerdictTally {
  gameId: string
  scope: VerdictScope
  emulatorId: string
  performanceId: number
  count: number
  latestReportAt: Date | null
}

interface TallyGroup {
  gameId: string
  emulatorId: string
  performanceId: number
  _count: { _all: number }
  _max: { createdAt: Date | null }
}

export const DEVICE_SOC_SELECT = { socId: true } satisfies Prisma.DeviceSelect

export type DeviceSocRecord = Prisma.DeviceGetPayload<{ select: typeof DEVICE_SOC_SELECT }>

export const PERFORMANCE_RANK_SELECT = {
  id: true,
  rank: true,
} satisfies Prisma.PerformanceScaleSelect

export type PerformanceRankRecord = Prisma.PerformanceScaleGetPayload<{
  select: typeof PERFORMANCE_RANK_SELECT
}>

export const EMULATOR_NAME_SELECT = { id: true, name: true } satisfies Prisma.EmulatorSelect

export type EmulatorNameRecord = Prisma.EmulatorGetPayload<{ select: typeof EMULATOR_NAME_SELECT }>

// Moderators get the same public results as everyone else.
const PUBLIC_APPROVED = { approvalStatus: ApprovalStatus.APPROVED, viewer: ANONYMOUS_VIEWER }

export function handheldVerdictWhere(
  filters: HandheldVerdictHardware & { gameIds?: readonly string[]; emulatorId?: string },
  showAdultGames: boolean,
  hiddenUserIds: readonly string[] = [],
): Prisma.ListingWhereInput {
  return handheldReportListWhere(
    {
      ...PUBLIC_APPROVED,
      gameIds: filters.gameIds,
      showNsfw: showAdultGames,
      deviceIds: filters.deviceId ? [filters.deviceId] : undefined,
      socIds: filters.socId ? [filters.socId] : undefined,
      emulatorIds: filters.emulatorId ? [filters.emulatorId] : undefined,
    },
    hiddenUserIds,
  )
}

export function driverReportSelect({ emulatorId }: DriverResultsInput) {
  return {
    authorId: true,
    performanceId: true,
    customFieldValues: {
      where: {
        customFieldDefinition: {
          emulatorId,
          name: DRIVER_VERSION_FIELD_NAME,
          type: CustomFieldType.TEXT,
        },
      },
      select: { value: true },
    },
  } satisfies Prisma.ListingSelect
}

export function pcVerdictWhere(
  gameIds: readonly string[],
  cpuId: string | undefined,
  showAdultGames: boolean,
): Prisma.PcListingWhereInput {
  return pcReportListWhere({
    ...PUBLIC_APPROVED,
    gameIds,
    showNsfw: showAdultGames,
    includeWindowsGames: true,
    cpuIds: cpuId ? [cpuId] : undefined,
  })
}

export const VERDICT_TALLY_AGGREGATES = {
  _count: { _all: true },
  _max: { createdAt: true },
} as const

export function toVerdictTally(group: TallyGroup, scope: VerdictScope): VerdictTally {
  return {
    gameId: group.gameId,
    scope,
    emulatorId: group.emulatorId,
    performanceId: group.performanceId,
    count: group._count._all,
    latestReportAt: group._max.createdAt,
  }
}
