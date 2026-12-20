import { Prisma } from '@orm/client'

export const USER_BAN_SUMMARY_INCLUDE = {
  user: { select: { id: true, name: true, email: true } },
  bannedBy: { select: { id: true, name: true } },
} satisfies Prisma.UserBanInclude

export const USER_BAN_TARGET_ROLE_INCLUDE = {
  user: { select: { role: true } },
} satisfies Prisma.UserBanInclude

export const USER_BANS_NEWEST_FIRST = {
  createdAt: Prisma.SortOrder.desc,
} satisfies Prisma.UserBanOrderByWithRelationInput

export function userBansWhere(isActive: boolean | undefined): Prisma.UserBanWhereInput {
  return isActive === undefined ? {} : { isActive }
}
