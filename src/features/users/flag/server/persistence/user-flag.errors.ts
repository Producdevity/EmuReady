import { AppError, ResourceError } from '@/lib/errors'
import { isPrismaError, PRISMA_ERROR_CODES } from '@/server/utils/prisma-errors'

export function duplicateUserFlag(): never {
  return AppError.conflict('You already have an open flag for this user.')
}

export function userFlagWriteError(error: unknown): never {
  if (isPrismaError(error, PRISMA_ERROR_CODES.UNIQUE_CONSTRAINT_VIOLATION)) {
    return duplicateUserFlag()
  }
  if (isPrismaError(error, PRISMA_ERROR_CODES.FOREIGN_KEY_CONSTRAINT_VIOLATION)) {
    return ResourceError.user.notFound()
  }
  if (isPrismaError(error, PRISMA_ERROR_CODES.RECORD_NOT_FOUND)) {
    return AppError.conflict('This flag has already been reviewed or removed.')
  }
  throw error
}
