import {
  ANONYMOUS_VIEWER,
  approvedOrOwnPendingWhere,
  reportAuthorVisibilityWhere,
  reportStatusWhere,
  type ReportViewer,
} from '@/features/reports/server/report-visibility.policy'
import { gameTitleWhere } from '@/server/persistence/game-title.prisma'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { adultGamesWhere } from '@/server/policies/game-visibility.policy'
import { type toPrismaCustomFieldValue } from '@/server/utils/prisma-json'
import { hiddenAuthorsWhere } from '@/server/utils/user-block-filters'
import { ApprovalStatus, type PcOs, type Prisma } from '@orm/client'
import { handheldReportSearchWhere, pcReportSearchWhere } from './report-search'

interface SettingAnswers {
  fieldId: string
  /** The stored answers to look for; none matches no report. */
  values: ReturnType<typeof toPrismaCustomFieldValue>[]
}

interface ReportListFilters {
  gameId?: string
  gameIds?: readonly string[] | null
  systemIds?: string[] | null
  emulatorIds?: string[] | null
  performanceIds?: number[] | null
  /** Leaves out ratings below this rank. */
  worstRank?: number
  settings?: SettingAnswers[]
  /** Words of the game's title; `search` also looks at the emulator, hardware and notes. */
  gameTitle?: string
  search?: string | null
  approvalStatus?: ApprovalStatus | null
  /** For lists that cannot show a report's status. Ignores `approvalStatus`. */
  approvedOrOwnPending?: boolean
  myListings?: boolean | null
  authorId?: string
  viewer: ReportViewer
  showNsfw?: boolean
}

export interface HandheldReportFilters extends ReportListFilters {
  deviceIds?: string[] | null
  socIds?: string[] | null
}

export interface PcReportFilters extends ReportListFilters {
  cpuIds?: string[] | null
  gpuIds?: string[] | null
  integratedGraphics?: boolean
  osFilter?: PcOs[] | null
  memoryMin?: number | null
  memoryMax?: number | null
  /** Lists leave Windows games out; a game's own page shows all of its reports. */
  includeWindowsGames?: boolean
}

// PC Reports are about emulation, so Windows games are left out. A system without a key is
// not Windows, and `not` alone would drop it because SQL never matches NULL.
export const NOT_WINDOWS_SYSTEM = {
  OR: [{ key: null }, { key: { not: 'microsoft_windows' } }],
} satisfies Prisma.SystemWhereInput

function nonEmpty<T, List extends readonly T[]>(values: List | null | undefined): values is List {
  return Boolean(values?.length)
}

function authorScope(filters: ReportListFilters): string | undefined {
  if (filters.authorId) return filters.authorId
  return filters.myListings ? (filters.viewer.id ?? undefined) : undefined
}

function sharedConditions(filters: ReportListFilters, hiddenUserIds: readonly string[]) {
  const authorId = authorScope(filters)
  return [
    NOT_DELETED,
    filters.gameId ? { gameId: filters.gameId } : undefined,
    nonEmpty(filters.gameIds) ? { gameId: { in: [...filters.gameIds] } } : undefined,
    authorId ? { authorId } : undefined,
    nonEmpty(filters.emulatorIds) ? { emulatorId: { in: filters.emulatorIds } } : undefined,
    nonEmpty(filters.performanceIds)
      ? { performanceId: { in: filters.performanceIds } }
      : undefined,
    filters.worstRank ? { performance: { rank: { lte: filters.worstRank } } } : undefined,
    ...(filters.settings ?? []).map(({ fieldId, values }) => ({
      customFieldValues: {
        some: {
          customFieldDefinitionId: fieldId,
          OR: values.map((value) => ({ value: { equals: value } })),
        },
      },
    })),
    filters.approvedOrOwnPending
      ? approvedOrOwnPendingWhere(filters.viewer)
      : reportStatusWhere(filters.viewer, filters.approvalStatus),
    reportAuthorVisibilityWhere(filters.viewer),
    hiddenAuthorsWhere(hiddenUserIds),
  ].filter((condition) => condition !== undefined)
}

function gameWhere(filters: ReportListFilters) {
  return {
    status: ApprovalStatus.APPROVED,
    ...adultGamesWhere(filters.showNsfw),
    ...(nonEmpty(filters.systemIds) ? { systemId: { in: filters.systemIds } } : {}),
    ...gameTitleWhere(filters.gameTitle),
  }
}

export function handheldReportListWhere(
  filters: HandheldReportFilters,
  hiddenUserIds: readonly string[] = [],
): Prisma.ListingWhereInput {
  const hardware: Prisma.ListingWhereInput[] = [
    ...(nonEmpty(filters.deviceIds) ? [{ deviceId: { in: filters.deviceIds } }] : []),
    ...(nonEmpty(filters.socIds) ? [{ device: { socId: { in: filters.socIds } } }] : []),
  ]
  const search = handheldReportSearchWhere(filters.search)
  return {
    game: gameWhere(filters),
    AND: [
      ...sharedConditions(filters, hiddenUserIds),
      ...(hardware.length > 0 ? [{ OR: hardware }] : []),
      ...(search ? [search] : []),
    ],
  }
}

const PUBLIC_REPORTS = { approvalStatus: ApprovalStatus.APPROVED, viewer: ANONYMOUS_VIEWER }

/** The reports a visitor finds on the public Handheld Reports list. */
export function publicHandheldReportsWhere(showNsfw?: boolean): Prisma.ListingWhereInput {
  return handheldReportListWhere({ ...PUBLIC_REPORTS, showNsfw })
}

function gpuWhere(filters: PcReportFilters): Prisma.PcListingWhereInput {
  const listed = nonEmpty(filters.gpuIds) ? { gpuId: { in: filters.gpuIds } } : null
  if (!filters.integratedGraphics) return listed ?? {}
  return listed ? { OR: [{ gpuId: null }, listed] } : { gpuId: null }
}

export function pcReportListWhere(
  filters: PcReportFilters,
  hiddenUserIds: readonly string[] = [],
): Prisma.PcListingWhereInput {
  const search = pcReportSearchWhere(filters.search)
  return {
    game: {
      ...gameWhere(filters),
      ...(filters.includeWindowsGames ? {} : { system: NOT_WINDOWS_SYSTEM }),
    },
    ...(nonEmpty(filters.cpuIds) ? { cpuId: { in: filters.cpuIds } } : {}),
    ...gpuWhere(filters),
    ...(nonEmpty(filters.osFilter) ? { os: { in: filters.osFilter } } : {}),
    ...(filters.memoryMin || filters.memoryMax
      ? {
          memorySize: {
            ...(filters.memoryMin ? { gte: filters.memoryMin } : {}),
            ...(filters.memoryMax ? { lte: filters.memoryMax } : {}),
          },
        }
      : {}),
    AND: [...sharedConditions(filters, hiddenUserIds), ...(search ? [search] : [])],
  }
}

/** The reports a visitor finds on the public PC Reports list, which leaves out Windows games. */
export function publicPcReportsWhere(
  options: Pick<PcReportFilters, 'showNsfw' | 'includeWindowsGames'> = {},
): Prisma.PcListingWhereInput {
  return pcReportListWhere({ ...PUBLIC_REPORTS, ...options })
}
