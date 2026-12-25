import { type UserBanStatus } from '@/schemas/userBan'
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

function banStatusWhere(status: UserBanStatus): Prisma.UserBanWhereInput {
  switch (status) {
    case 'active':
      return activeBanWhere()
    case 'permanent':
      return { isActive: true, expiresAt: null }
    case 'temporary':
      return { isActive: true, expiresAt: { gt: new Date() } }
    case 'expired':
      return { isActive: true, expiresAt: { lte: new Date() } }
    case 'lifted':
      return { isActive: false }
  }
}

export function userBansWhere(filters: {
  search?: string
  isActive?: boolean
  status?: UserBanStatus
}): Prisma.UserBanWhereInput {
  const contains = { contains: filters.search, mode: Prisma.QueryMode.insensitive }
  return {
    ...(filters.isActive === undefined ? {} : { isActive: filters.isActive }),
    ...(filters.status ? { AND: banStatusWhere(filters.status) } : {}),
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
