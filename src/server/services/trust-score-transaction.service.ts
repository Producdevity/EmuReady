import { withRetryTransaction } from '@/server/utils/transactions'
import { Prisma, type PrismaClient } from '@orm/client'

export function withTrustScoreTransaction<T>(
  prisma: PrismaClient,
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return withRetryTransaction(prisma, operation, {
    timeout: 120_000,
    isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
  })
}
