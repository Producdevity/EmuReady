import { DisplayNameSchema } from '@/features/users/shared/display-name'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { escapeLikePattern } from '@/server/utils/query-builders'
import { Prisma } from '@orm/client'

export function displayNameOwner(
  prisma: PrismaRepositoryClient,
  name: string,
  exceptUserId?: string,
) {
  return prisma.user.findFirst({
    where: {
      name: { equals: escapeLikePattern(name), mode: Prisma.QueryMode.insensitive },
      ...(exceptUserId && { id: { not: exceptUserId } }),
    },
    select: { id: true },
  })
}

// Clerk's username is for signing in. It only provides the first display name.
export async function firstDisplayName(
  prisma: PrismaRepositoryClient,
  username: string | null | undefined,
) {
  const name = DisplayNameSchema.safeParse(username)
  if (!name.success || (await displayNameOwner(prisma, name.data))) return null
  return name.data
}
