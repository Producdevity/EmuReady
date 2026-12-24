import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { adultGamesWhere } from '@/server/policies/game-visibility.policy'
import { ApprovalStatus, Prisma } from '@orm/client'

export const APPROVED_STATUS_WHERE = { status: ApprovalStatus.APPROVED }
export const APPROVED_REPORT_WHERE = { ...APPROVED_STATUS_WHERE, ...NOT_DELETED }

export const SYSTEM_SELECT = {
  id: true,
  name: true,
  key: true,
  tgdbPlatformId: true,
} satisfies Prisma.SystemSelect

export const PERFORMANCE_SCALE_SELECT = {
  id: true,
  label: true,
  rank: true,
} satisfies Prisma.PerformanceScaleSelect

export const GAME_SUGGESTION_SELECT = {
  id: true,
  title: true,
  system: { select: { name: true } },
} satisfies Prisma.GameSelect

export const DEVICE_SUGGESTION_SELECT = {
  id: true,
  modelName: true,
  brand: { select: { name: true } },
} satisfies Prisma.DeviceSelect

export const EMULATOR_SUGGESTION_SELECT = {
  id: true,
  name: true,
} satisfies Prisma.EmulatorSelect

export function gameSuggestionWhere(query: string, showNsfw: boolean): Prisma.GameWhereInput {
  return {
    status: ApprovalStatus.APPROVED,
    title: { contains: query, mode: Prisma.QueryMode.insensitive },
    ...adultGamesWhere(showNsfw),
  }
}

export const GAME_SUGGESTION_ORDER_BY = [
  { title: Prisma.SortOrder.asc },
  { id: Prisma.SortOrder.asc },
] satisfies Prisma.GameOrderByWithRelationInput[]

export const DEVICE_SUGGESTION_ORDER_BY = [
  { modelName: Prisma.SortOrder.asc },
  { id: Prisma.SortOrder.asc },
] satisfies Prisma.DeviceOrderByWithRelationInput[]

export const EMULATOR_SUGGESTION_ORDER_BY = [
  { name: Prisma.SortOrder.asc },
  { id: Prisma.SortOrder.asc },
] satisfies Prisma.EmulatorOrderByWithRelationInput[]

export function deviceSuggestionWhere(query: string): Prisma.DeviceWhereInput {
  return {
    OR: [
      { modelName: { contains: query, mode: Prisma.QueryMode.insensitive } },
      { brand: { name: { contains: query, mode: Prisma.QueryMode.insensitive } } },
    ],
  }
}

export function emulatorSuggestionWhere(query: string): Prisma.EmulatorWhereInput {
  return { name: { contains: query, mode: Prisma.QueryMode.insensitive } }
}
