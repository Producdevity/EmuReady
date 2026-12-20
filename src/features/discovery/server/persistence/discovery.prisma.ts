import { ApprovalStatus, type Prisma } from '@orm/client'

export const APPROVED_STATUS_WHERE = { status: ApprovalStatus.APPROVED }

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

export function gameSuggestionWhere(query: string): Prisma.GameWhereInput {
  return {
    status: ApprovalStatus.APPROVED,
    title: { contains: query, mode: 'insensitive' },
  }
}

export function deviceSuggestionWhere(query: string): Prisma.DeviceWhereInput {
  return {
    OR: [
      { modelName: { contains: query, mode: 'insensitive' } },
      { brand: { name: { contains: query, mode: 'insensitive' } } },
    ],
  }
}

export function emulatorSuggestionWhere(query: string): Prisma.EmulatorWhereInput {
  return { name: { contains: query, mode: 'insensitive' } }
}
