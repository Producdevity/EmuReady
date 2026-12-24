import { AppError, ResourceError } from '@/lib/errors'
import { isPrismaError, PRISMA_ERROR_CODES } from '@/server/utils/prisma-errors'

export type PermissionWriteContext =
  { action: 'create'; key: string } | { action: 'update' | 'assign' | 'remove' }

export function translatePermissionWriteError(
  error: unknown,
  context: PermissionWriteContext,
): never {
  if (isPrismaError(error, PRISMA_ERROR_CODES.UNIQUE_CONSTRAINT_VIOLATION)) {
    if (context.action === 'create') throw ResourceError.permission.alreadyExists(context.key)
    if (context.action === 'assign') {
      throw AppError.conflict('Permission is already assigned to this role')
    }
  }

  if (isPrismaError(error, PRISMA_ERROR_CODES.RECORD_NOT_FOUND)) {
    if (context.action === 'update') throw ResourceError.permission.notFound()
    if (context.action === 'remove') throw AppError.notFound('Permission assignment')
  }

  if (
    isPrismaError(error, PRISMA_ERROR_CODES.FOREIGN_KEY_CONSTRAINT_VIOLATION) &&
    context.action === 'assign'
  ) {
    throw ResourceError.permission.notFound()
  }

  throw AppError.databaseError(`permission ${context.action}`)
}
