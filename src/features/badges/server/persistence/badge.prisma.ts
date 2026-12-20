import { type z } from 'zod'
import { type GetBadgesSchema } from '@/schemas/badge'
import { Prisma } from '@orm/client'

const BADGE_USER_SELECT = { id: true, name: true, email: true } as const

export const BADGE_ID_SELECT = { id: true } satisfies Prisma.BadgeSelect

export const BADGE_RENAME_SELECT = { id: true, name: true } satisfies Prisma.BadgeSelect

export const BADGE_ACTIVATION_SELECT = {
  id: true,
  name: true,
  isActive: true,
} satisfies Prisma.BadgeSelect

export const BADGE_USAGE_SELECT = {
  id: true,
  _count: { select: { userBadges: true } },
} satisfies Prisma.BadgeSelect

export const BADGE_WITH_CREATOR_INCLUDE = {
  creator: { select: BADGE_USER_SELECT },
  _count: { select: { userBadges: true } },
} satisfies Prisma.BadgeInclude

export const BADGE_DETAIL_INCLUDE = {
  creator: { select: BADGE_USER_SELECT },
  userBadges: {
    include: {
      user: { select: BADGE_USER_SELECT },
      assignedByUser: { select: BADGE_USER_SELECT },
    },
    orderBy: { assignedAt: Prisma.SortOrder.desc },
  },
  _count: { select: { userBadges: true } },
} satisfies Prisma.BadgeInclude

export const USER_BADGE_ID_SELECT = { id: true } satisfies Prisma.UserBadgeSelect

export const USER_BADGE_OWNER_SELECT = { id: true, userId: true } satisfies Prisma.UserBadgeSelect

export const USER_BADGE_ASSIGNED_USER_SELECT = { userId: true } satisfies Prisma.UserBadgeSelect

export const USER_BADGE_ASSIGNMENT_INCLUDE = {
  badge: true,
  user: { select: BADGE_USER_SELECT },
  assignedByUser: { select: BADGE_USER_SELECT },
} satisfies Prisma.UserBadgeInclude

export const USER_BADGE_OF_USER_INCLUDE = {
  badge: true,
  assignedByUser: { select: { id: true, name: true } },
} satisfies Prisma.UserBadgeInclude

export const ASSIGNABLE_USER_SELECT = { id: true, name: true } satisfies Prisma.UserSelect

export type BadgeListFilter = Pick<z.output<typeof GetBadgesSchema>, 'search' | 'isActive'>

export function badgeListWhere(filter: BadgeListFilter): Prisma.BadgeWhereInput {
  const search = filter.search?.trim() ? filter.search : undefined
  return {
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: Prisma.QueryMode.insensitive } },
            { description: { contains: search, mode: Prisma.QueryMode.insensitive } },
          ],
        }
      : {}),
    ...(filter.isActive === undefined ? {} : { isActive: filter.isActive }),
  }
}

export type BadgeSortField = NonNullable<z.output<typeof GetBadgesSchema>['sortField']>

export function badgeListOrderBy(
  sortField: BadgeSortField,
  sortDirection: Prisma.SortOrder,
): Prisma.BadgeOrderByWithRelationInput {
  return { [sortField]: sortDirection }
}
