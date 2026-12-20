import { type Prisma } from '@orm/client'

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

export const USER_PROFILE_WITH_COUNTS_SELECT = {
  id: true,
  name: true,
  bio: true,
  createdAt: true,
  _count: { select: { listings: true, votes: true, comments: true } },
} satisfies Prisma.UserSelect
