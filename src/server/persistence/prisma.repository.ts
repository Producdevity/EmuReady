import { AppError } from '@/lib/errors'
import type { Prisma, PrismaClient } from '@orm/client'

export type PrismaRepositoryClient = PrismaClient | Prisma.TransactionClient

/** Refuses the plain client, so what takes it can only run inside a transaction. */
export type TransactionOnlyClient = Prisma.TransactionClient & { $connect?: never }

export function isTransactionClient(
  prisma: PrismaRepositoryClient,
): prisma is TransactionOnlyClient {
  return !('$connect' in prisma)
}

export abstract class PrismaRepository {
  protected constructor(protected readonly prisma: PrismaRepositoryClient) {}

  // A repository built on a transaction client joins that transaction instead of opening one.
  protected inTransaction<T>(
    operation: (tx: TransactionOnlyClient) => Promise<T>,
    options?: { timeout?: number },
  ): Promise<T> {
    return isTransactionClient(this.prisma)
      ? operation(this.prisma)
      : this.prisma.$transaction(operation, options)
  }

  protected requireTransaction(): TransactionOnlyClient {
    return isTransactionClient(this.prisma)
      ? this.prisma
      : AppError.internalError('This write must be part of a transaction')
  }
}

export abstract class PrismaWriteRepository<WriteContext> extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  protected async executeWrite<T>(operation: () => Promise<T>, context: WriteContext): Promise<T> {
    try {
      return await operation()
    } catch (error) {
      this.translateWriteError(error, context)
    }
  }

  protected abstract translateWriteError(error: unknown, context: WriteContext): never
}
