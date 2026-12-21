import { type Prisma } from '@orm/client'

export const ACCOUNT_CLERK_IDENTITY_SELECT = { clerkId: true } satisfies Prisma.UserSelect
