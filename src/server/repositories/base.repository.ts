import { AppError, DomainError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import { bypassesSettingVisibility } from '@/server/policies/setting-visibility.policy'
import { Prisma } from '@orm/client'
import type { VisibilityContext } from './types'

export abstract class BaseRepository {
  protected readonly mode: Prisma.QueryMode = Prisma.QueryMode.insensitive
  protected readonly sortOrder: Prisma.SortOrder = Prisma.SortOrder.asc

  constructor(protected readonly prisma: Prisma.TransactionClient) {}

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
      if (error instanceof DomainError) throw error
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
