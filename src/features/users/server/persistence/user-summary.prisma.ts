import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { type Prisma } from '@orm/client'
import { USER_OWN_PROFILE_SELECT } from './user.prisma'

export const USER_TRUST_SELECT = { trustScore: true } satisfies Prisma.UserSelect

export const USER_TRUST_WITH_NAME_SELECT = {
  trustScore: true,
  name: true,
} satisfies Prisma.UserSelect

export const USER_BASIC_PROFILE_SELECT = {
  id: true,
  name: true,
  createdAt: true,
} satisfies Prisma.UserSelect

export const USER_MOBILE_OWN_PROFILE_SELECT = {
  ...USER_OWN_PROFILE_SELECT,
  _count: {
    select: {
      listings: { where: NOT_DELETED },
      votes: { where: { nullifiedAt: null } },
      comments: true,
      submittedGames: true,
      pcListings: { where: NOT_DELETED },
    },
  },
} satisfies Prisma.UserSelect
