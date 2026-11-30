import { buildShadowBanFilter } from '@/server/utils/query-builders'
import { andWhere, hiddenAuthorsWhere } from '@/server/utils/user-block-filters'
import type { Prisma, Role } from '@orm/client'

/**
 * Common include for PC listings queries
 */
export const pcListingInclude = {
  game: { include: { system: true } },
  cpu: { include: { brand: true } },
  gpu: { include: { brand: true } },
  emulator: true,
  performance: true,
  author: true,
  _count: {
    select: {
      reports: true,
      votes: true,
      comments: { where: { deletedAt: null } },
    },
  },
} as const

/**
 * PC listing include with custom field values for detailed views
 */
export const pcListingDetailInclude = {
  ...pcListingInclude,
  emulator: {
    include: { customFieldDefinitions: { orderBy: { displayOrder: 'asc' } } },
  },
  developerVerifications: {
    include: { developer: { select: { id: true, name: true } } },
  },
  customFieldValues: { include: { customFieldDefinition: true } },
} as const

/**
 * PC listing include for admin views (with processed user info)
 */
export const pcListingAdminInclude = {
  ...pcListingInclude,
  processedByUser: true,
} as const

/**
 * Builds orderBy array for PC listings based on sort field and direction
 */
export function buildPcListingOrderBy(
  sortField?: string,
  sortDirection?: 'asc' | 'desc',
): Prisma.PcListingOrderByWithRelationInput[] {
  const orderBy: Prisma.PcListingOrderByWithRelationInput[] = []

  if (sortField && sortDirection) {
    switch (sortField) {
      case 'game.title':
        orderBy.push({ game: { title: sortDirection } })
        break
      case 'game.system.name':
        orderBy.push({ game: { system: { name: sortDirection } } })
        break
      case 'cpu':
        orderBy.push({ cpu: { modelName: sortDirection } })
        break
      case 'gpu':
        orderBy.push({ gpu: { modelName: sortDirection } })
        break
      case 'emulator.name':
        orderBy.push({ emulator: { name: sortDirection } })
        break
      case 'performance.rank':
        orderBy.push({ performance: { rank: sortDirection } })
        break
      case 'author.name':
        orderBy.push({ author: { name: sortDirection } })
        break
      case 'memorySize':
        orderBy.push({ memorySize: sortDirection })
        break
      case 'status':
        orderBy.push({ status: sortDirection })
        break
      case 'createdAt':
        orderBy.push({ createdAt: sortDirection })
        break
      case 'successRate':
        orderBy.push({ successRate: sortDirection })
        orderBy.push({ createdAt: 'desc' }) // Secondary sort for consistent ordering
        break
    }
  }

  if (!orderBy.length) orderBy.push({ createdAt: 'desc' })

  return orderBy
}

export type ProcessedPcListingSortField =
  | 'processedAt'
  | 'createdAt'
  | 'status'
  | 'game.title'
  | 'game.system.name'
  | 'cpu'
  | 'gpu'
  | 'emulator.name'
  | 'author.name'

export function buildProcessedPcListingOrderBy(
  sortField: ProcessedPcListingSortField | null | undefined,
  sortDirection: 'asc' | 'desc' | null | undefined,
): Prisma.PcListingOrderByWithRelationInput | Prisma.PcListingOrderByWithRelationInput[] {
  const direction: Prisma.SortOrder = sortDirection ?? 'desc'

  switch (sortField) {
    case 'createdAt':
      return { createdAt: direction }
    case 'status':
      return { status: direction }
    case 'game.title':
      return { game: { title: direction } }
    case 'game.system.name':
      return { game: { system: { name: direction } } }
    case 'cpu':
      return [{ cpu: { brand: { name: direction } } }, { cpu: { modelName: direction } }]
    case 'gpu':
      return [{ gpu: { brand: { name: direction } } }, { gpu: { modelName: direction } }]
    case 'emulator.name':
      return { emulator: { name: direction } }
    case 'author.name':
      return { author: { name: direction } }
    case 'processedAt':
    case null:
    case undefined:
      return { processedAt: direction }
  }
}

/**
 * Builds where clause for PC listings with banned user filtering
 */
export function buildPcListingWhere(
  baseWhere: Prisma.PcListingWhereInput,
  canSeeBannedUsers: boolean = false,
  userRole?: Role | null,
  userId?: string | null,
  hiddenUserIds: readonly string[] = [],
): Prisma.PcListingWhereInput {
  const where = { ...baseWhere }

  const shadowBanFilter = canSeeBannedUsers ? undefined : buildShadowBanFilter(userRole, userId)
  if (shadowBanFilter) where.author = shadowBanFilter

  return andWhere(where, hiddenAuthorsWhere(hiddenUserIds))
}
