import { type z } from 'zod'
import { ListingsRepository } from '@/server/repositories/listings.repository'
import { buildPcListingListWhere } from '@/server/repositories/pc-listings.repository'
import { roleIncludesRole } from '@/utils/permission-system'
import { ApprovalStatus, Prisma, Role } from '@orm/client'
import type {
  GameHandheldReportSchema,
  GamePcReportSchema,
  GameReportSort,
  GetGameHandheldReportsSchema,
  GetGamePcReportsSchema,
} from '../../shared/game-report-list.schemas'

export interface GameReportViewer {
  userId: string | null
  role: Role | null
  showNsfw: boolean
  hiddenUserIds: readonly string[]
}

export type HandheldFilters = Pick<
  z.output<typeof GetGameHandheldReportsSchema>,
  'gameId' | 'deviceIds' | 'emulatorIds' | 'performanceIds'
>

export type PcFilters = Pick<
  z.output<typeof GetGamePcReportsSchema>,
  'gameId' | 'cpuIds' | 'gpuIds' | 'osList' | 'emulatorIds' | 'performanceIds'
>

// The game page shows approved reports only, with the list pages' author and NSFW rules.
export function handheldReportsWhere(
  filters: HandheldFilters,
  viewer: GameReportViewer,
): Prisma.ListingWhereInput {
  return ListingsRepository.buildListWhere(
    {
      gameId: filters.gameId,
      deviceIds: filters.deviceIds,
      emulatorIds: filters.emulatorIds,
      performanceIds: filters.performanceIds,
      approvalStatus: ApprovalStatus.APPROVED,
      userId: viewer.userId ?? undefined,
      userRole: viewer.role ?? undefined,
      showNsfw: viewer.showNsfw,
    },
    viewer.hiddenUserIds,
  )
}

export function pcReportsWhere(
  filters: PcFilters,
  viewer: GameReportViewer,
): Prisma.PcListingWhereInput {
  return buildPcListingListWhere(
    {
      gameId: filters.gameId,
      cpuIds: filters.cpuIds,
      gpuIds: filters.gpuIds,
      osFilter: filters.osList,
      emulatorIds: filters.emulatorIds,
      performanceIds: filters.performanceIds,
      approvalStatus: ApprovalStatus.APPROVED,
      userId: viewer.userId ?? undefined,
      userRole: viewer.role ?? undefined,
      showNsfw: viewer.showNsfw,
      canSeeBannedUsers: canSeeBannedAuthors(viewer),
      includeWindowsGames: true,
    },
    Prisma.QueryMode.insensitive,
    viewer.hiddenUserIds,
  )
}

export function canSeeBannedAuthors(viewer: Pick<GameReportViewer, 'role'>): boolean {
  return roleIncludesRole(viewer.role, Role.MODERATOR)
}

type ReportOrderBy = Pick<
  Prisma.ListingOrderByWithRelationInput,
  'createdAt' | 'id' | 'successRate' | 'voteCount'
> & { performance?: { rank: Prisma.SortOrder } }

// Every order ends on id, so a page boundary never repeats or skips a report.
export function reportOrderBy(sort: GameReportSort): ReportOrderBy[] {
  const { asc, desc } = Prisma.SortOrder
  const newest: ReportOrderBy[] = [{ createdAt: desc }, { id: desc }]
  switch (sort) {
    case 'successRate':
      return [{ successRate: desc }, { voteCount: desc }, ...newest]
    case 'performance':
      return [{ performance: { rank: asc } }, { successRate: desc }, ...newest]
    case 'newest':
      return newest
  }
}

export const BRANDED_HARDWARE_SELECT = {
  id: true,
  modelName: true,
  brand: { select: { name: true } },
} as const satisfies Prisma.DeviceSelect & Prisma.CpuSelect & Prisma.GpuSelect

function reportRowSelect() {
  return {
    id: true,
    createdAt: true,
    successRate: true,
    voteCount: true,
    emulator: { select: { id: true, name: true, logo: true } },
    performance: { select: { id: true, label: true, rank: true, description: true } },
    author: {
      select: {
        id: true,
        name: true,
        userBans: {
          where: { isActive: true, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
          select: { id: true },
          take: 1,
        },
      },
    },
    _count: { select: { comments: true } },
  } satisfies Prisma.ListingSelect & Prisma.PcListingSelect
}

export function handheldReportSelect() {
  return {
    ...reportRowSelect(),
    device: { select: { ...BRANDED_HARDWARE_SELECT, soc: { select: { name: true } } } },
  } satisfies Prisma.ListingSelect
}

export function pcReportSelect() {
  return {
    ...reportRowSelect(),
    cpu: { select: BRANDED_HARDWARE_SELECT },
    gpu: { select: BRANDED_HARDWARE_SELECT },
    memorySize: true,
    os: true,
    osVersion: true,
  } satisfies Prisma.PcListingSelect
}

export type HandheldReportRecord = Prisma.ListingGetPayload<{
  select: ReturnType<typeof handheldReportSelect>
}>
export type PcReportRecord = Prisma.PcListingGetPayload<{
  select: ReturnType<typeof pcReportSelect>
}>

export const DEVICE_FACET_SELECT = {
  ...BRANDED_HARDWARE_SELECT,
  soc: { select: { id: true, name: true } },
} satisfies Prisma.DeviceSelect

export const EMULATOR_FACET_SELECT = { id: true, name: true } satisfies Prisma.EmulatorSelect

export const PERFORMANCE_FACET_SELECT = {
  id: true,
  label: true,
  rank: true,
} satisfies Prisma.PerformanceScaleSelect

interface RowContext {
  canSeeBannedAuthors: boolean
  verifiedDeveloperKeys: ReadonlySet<string>
}

export function verifiedDeveloperKey(userId: string, emulatorId: string): string {
  return `${userId}:${emulatorId}`
}

function mapReportRow(
  record: HandheldReportRecord | PcReportRecord,
  context: RowContext,
): Omit<z.output<typeof GameHandheldReportSchema>, 'device'> {
  return {
    id: record.id,
    createdAt: record.createdAt,
    emulator: record.emulator,
    performance: record.performance,
    author: record.author && {
      id: record.author.id,
      name: record.author.name,
      isBanned: context.canSeeBannedAuthors && record.author.userBans.length > 0,
    },
    isVerifiedDeveloper:
      record.author !== null &&
      context.verifiedDeveloperKeys.has(verifiedDeveloperKey(record.author.id, record.emulator.id)),
    successRate: record.successRate,
    voteCount: record.voteCount,
    commentCount: record._count.comments,
  }
}

export function mapHandheldReport(
  record: HandheldReportRecord,
  context: RowContext,
): z.output<typeof GameHandheldReportSchema> {
  return { ...mapReportRow(record, context), device: record.device }
}

export function mapPcReport(
  record: PcReportRecord,
  context: RowContext,
): z.output<typeof GamePcReportSchema> {
  return {
    ...mapReportRow(record, context),
    cpu: record.cpu,
    gpu: record.gpu,
    memorySize: record.memorySize,
    os: record.os,
    osVersion: record.osVersion,
  }
}
