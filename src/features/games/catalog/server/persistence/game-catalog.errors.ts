import { ResourceError } from '@/lib/errors'
import { isPrismaError, PRISMA_ERROR_CODES } from '@/server/utils/prisma-errors'

export type GameWriteContext =
  { action: 'create' | 'update'; title: string; systemName: string } | { action: 'delete' }

export function translateGameWriteError(error: unknown, context: GameWriteContext): never {
  if (
    context.action !== 'delete' &&
    isPrismaError(error, PRISMA_ERROR_CODES.UNIQUE_CONSTRAINT_VIOLATION)
  ) {
    return ResourceError.game.alreadyExists(context.title, context.systemName)
  }

  if (
    context.action === 'delete' &&
    isPrismaError(error, PRISMA_ERROR_CODES.FOREIGN_KEY_CONSTRAINT_VIOLATION)
  ) {
    return ResourceError.game.inUse(0)
  }

  throw error
}
