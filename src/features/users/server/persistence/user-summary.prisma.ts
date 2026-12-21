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
