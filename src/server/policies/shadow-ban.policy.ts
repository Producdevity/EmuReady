import { AppError } from '@/lib/errors'
import { isUserBanned } from '@/server/utils/query-builders'
import { type PrismaClient } from '@orm/client'

export async function assertNotShadowBanned(prisma: PrismaClient, userId: string): Promise<void> {
  if (await isUserBanned(prisma, userId)) AppError.shadowBanned()
}
