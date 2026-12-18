export const PRISMA_ERROR_CODES = {
  UNIQUE_CONSTRAINT_VIOLATION: 'P2002',
  FOREIGN_KEY_CONSTRAINT_VIOLATION: 'P2003',

  RECORD_NOT_FOUND: 'P2025',

  TRANSACTION_FAILED: 'P2034',
  RAW_QUERY_FAILED: 'P2010',

  CONNECTION_ERROR: 'P1000',
  CONNECTION_TIMEOUT: 'P1008',

  FIELD_NOT_FOUND: 'P2009',
  MISSING_REQUIRED_VALUE: 'P2012',
  INVALID_VALUE: 'P2007',
} as const

export type PrismaErrorCode = (typeof PRISMA_ERROR_CODES)[keyof typeof PRISMA_ERROR_CODES]

export function isPrismaError(error: unknown, code: PrismaErrorCode): boolean {
  return error instanceof Error && 'code' in error && error.code === code
}

const POSTGRES_RETRYABLE_CODES = new Set(['40001', '40P01'])

/**
 * PostgreSQL serialization failures and deadlocks reach us in three shapes: P2034, P2010 from the
 * raw-query path, or a bare DriverAdapterError when the conflict shows up at commit.
 */
export function isRetryableTransactionError(error: unknown): boolean {
  if (isPrismaError(error, PRISMA_ERROR_CODES.TRANSACTION_FAILED)) return true
  if (!(error instanceof Error)) return false
  if (error.name === 'DriverAdapterError') return isRetryablePostgresCause(error.cause)
  if (!isPrismaError(error, PRISMA_ERROR_CODES.RAW_QUERY_FAILED) || !('meta' in error)) {
    return false
  }
  const { meta } = error
  if (typeof meta !== 'object' || meta === null || !('driverAdapterError' in meta)) return false
  const adapterError = meta.driverAdapterError
  if (typeof adapterError !== 'object' || adapterError === null || !('cause' in adapterError)) {
    return false
  }
  return isRetryablePostgresCause(adapterError.cause)
}

function isRetryablePostgresCause(cause: unknown): boolean {
  return (
    typeof cause === 'object' &&
    cause !== null &&
    'originalCode' in cause &&
    typeof cause.originalCode === 'string' &&
    POSTGRES_RETRYABLE_CODES.has(cause.originalCode)
  )
}
