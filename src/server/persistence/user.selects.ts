import { type Prisma } from '@orm/client'

export const USER_PUBLIC_IDENTITY_SELECT = {
  id: true,
  name: true,
  profileImage: true,
} satisfies Prisma.UserSelect
