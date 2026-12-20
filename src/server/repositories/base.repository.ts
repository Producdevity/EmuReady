import { BATCH_SIZES } from '@/data/constants'
import { AppError, ResourceError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import { bypassesSettingVisibility } from '@/server/policies/setting-visibility.policy'
import { Prisma, type PrismaClient } from '@orm/client'
import type { VisibilityContext } from './types'

export abstract class BaseRepository {
  protected readonly prisma: PrismaClient
  protected readonly mode: Prisma.QueryMode = Prisma.QueryMode.insensitive
  protected readonly sortOrder: Prisma.SortOrder = Prisma.SortOrder.asc

  constructor(prisma: PrismaClient | Prisma.TransactionClient) {
    this.prisma = prisma as PrismaClient
  }

  protected async *cursorBatchIterator<T extends { id: string }>(
    queryFn: (params: { cursor?: { id: string }; take: number; skip?: number }) => Promise<T[]>,
    batchSize: number = BATCH_SIZES.CURSOR_DEFAULT,
  ): AsyncGenerator<T[], void, undefined> {
    let cursor: string | undefined
    while (true) {
      const batch = await queryFn({
        take: batchSize,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      })
      if (batch.length === 0) break
      cursor = batch[batch.length - 1].id
      yield batch
      if (batch.length < batchSize) break
    }
  }

  protected async handleDatabaseOperation<T>(
    operation: () => Promise<T>,
    context?: string,
  ): Promise<T> {
    try {
      return await operation()
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        switch (error.code) {
          case 'P2002':
            throw AppError.alreadyExists(context)
          case 'P2025':
            throw AppError.notFound(context)
          case 'P2003':
            throw AppError.resourceInUse(context || 'Resource')
        }
      }
      if (error instanceof AppError || error instanceof ResourceError) {
        throw error
      }
      if (error instanceof Error && error.name === 'TRPCError') {
        throw error
      }
      // Provider codes and metadata must not become a public appError payload.
      const diagnosticError = new Error('Database operation failed', { cause: error })
      logger.error('[BaseRepository] Database error', diagnosticError, { context })
      throw AppError.databaseError(context, diagnosticError)
    }
  }

  protected async checkSettingVisibility(
    userId: string,
    ctx: VisibilityContext | undefined,
    fetchSetting: () => Promise<boolean | null | undefined>,
    defaultVisible: boolean = true,
  ): Promise<boolean> {
    if (bypassesSettingVisibility(userId, ctx)) return false

    const isVisible = await fetchSetting()
    return !(isVisible ?? defaultVisible)
  }
}
