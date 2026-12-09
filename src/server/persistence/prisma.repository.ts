import type { Prisma, PrismaClient } from '@orm/client'

export type PrismaRepositoryClient = PrismaClient | Prisma.TransactionClient

export abstract class PrismaRepository {
  protected constructor(protected readonly prisma: PrismaRepositoryClient) {}

  // A repository built on a transaction client joins that transaction instead of opening one.
  protected inTransaction<T>(
    operation: (tx: Prisma.TransactionClient) => Promise<T>,
    options?: { timeout?: number },
  ): Promise<T> {
    return '$transaction' in this.prisma
      ? this.prisma.$transaction(operation, options)
      : operation(this.prisma)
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
