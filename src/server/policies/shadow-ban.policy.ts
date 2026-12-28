import { AppError } from '@/lib/errors'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { isUserBanned } from '@/server/utils/query-builders'

export async function assertNotShadowBanned(
  prisma: PrismaRepositoryClient,
  userId: string,
): Promise<void> {
  if (await isUserBanned(prisma, userId)) AppError.shadowBanned()
}
