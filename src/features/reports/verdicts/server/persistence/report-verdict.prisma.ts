import {
  handheldReportListWhere,
  pcReportListWhere,
} from '@/features/reports/server/report-list-where'
import { ANONYMOUS_VIEWER } from '@/features/reports/server/report-visibility.policy'
import { ApprovalStatus, type Prisma } from '@orm/client'
import type { VerdictScope } from '@/features/reports/verdicts/shared/report-verdict.schemas'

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

// Verdicts are one public aggregate per game: approved reports without banned authors, the same
// for every viewer except for adult games.
const PUBLIC_APPROVED = { approvalStatus: ApprovalStatus.APPROVED, viewer: ANONYMOUS_VIEWER }

export function handheldVerdictWhere(
  gameIds: readonly string[],
  hardware: HandheldVerdictHardware,
  showAdultGames: boolean,
): Prisma.ListingWhereInput {
  return handheldReportListWhere({
    ...PUBLIC_APPROVED,
    gameIds,
    showNsfw: showAdultGames,
    deviceIds: hardware.deviceId ? [hardware.deviceId] : undefined,
    socIds: hardware.socId ? [hardware.socId] : undefined,
  })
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
