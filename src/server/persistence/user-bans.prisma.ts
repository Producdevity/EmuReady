import { Prisma } from '@orm/client'

export const USER_BAN_DETAILS_INCLUDE = {
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      profileImage: true,
      role: true,
      createdAt: true,
    },
  },
  bannedBy: { select: { id: true, name: true, email: true } },
  unbannedBy: { select: { id: true, name: true, email: true } },
} satisfies Prisma.UserBanInclude

export function activeBanWhere() {
  return {
    isActive: true,
    OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
  } satisfies Prisma.UserBanWhereInput
}

export function userBansWhere(filters: {
  search?: string
  isActive?: boolean
}): Prisma.UserBanWhereInput {
  const contains = { contains: filters.search, mode: Prisma.QueryMode.insensitive }
  return {
    ...(filters.isActive === undefined ? {} : { isActive: filters.isActive }),
    ...(filters.search
      ? {
          OR: [
            { user: { name: contains } },
            { user: { email: contains } },
            { reason: contains },
            { notes: contains },
          ],
        }
      : {}),
  }
}
