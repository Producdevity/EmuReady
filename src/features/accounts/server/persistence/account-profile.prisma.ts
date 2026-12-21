import { type Prisma } from '@orm/client'

export const ACCOUNT_SESSION_DETAILS_SELECT = {
  trustScore: true,
  profileImage: true,
} satisfies Prisma.UserSelect

export const ACCOUNT_SUMMARY_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
} satisfies Prisma.UserSelect
