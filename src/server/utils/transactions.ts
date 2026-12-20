import { isRetryableTransactionError } from '@/server/utils/prisma-errors'
import type { Prisma, PrismaClient } from '@orm/client'

interface TransactionOptions {
  maxRetries?: number
  retryDelay?: number
  timeout?: number
  isolationLevel?: Prisma.TransactionIsolationLevel
}

interface BatchOptions {
  batchSize?: number
  parallel?: boolean
  stopOnError?: boolean
  delayBetweenBatches?: number
}

interface BatchResult<T> {
  successful: T[]
  failed: { index: number; error: unknown }[]
  totalProcessed: number
  successCount: number
  errorCount: number
}

export async function withRetryTransaction<T>(
  prisma: PrismaClient,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
  options?: TransactionOptions,
): Promise<T> {
  const maxRetries = options?.maxRetries ?? 3
  const retryDelay = options?.retryDelay ?? 100
  const timeout = options?.timeout ?? 30000

  let lastError: unknown

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await prisma.$transaction(fn, {
        maxWait: timeout,
        timeout,
        isolationLevel: options?.isolationLevel,
      })
    } catch (error) {
      lastError = error

      if (!isRetryableError(error) || attempt === maxRetries) {
        throw error
      }

      // Jitter keeps two transactions that conflicted from retrying in lockstep and conflicting again.
      const delay = retryDelay * Math.pow(2, attempt - 1) * (0.5 + Math.random())
      await new Promise((resolve) => setTimeout(resolve, delay))
    }
  }

  throw lastError
}

export async function batchOperations<T>(
  operations: (() => Promise<T>)[],
  options?: BatchOptions,
): Promise<BatchResult<T>> {
  const batchSize = options?.batchSize ?? 100
  const parallel = options?.parallel ?? false

  const results: T[] = []
  const errors: { index: number; error: unknown }[] = []

  if (parallel) {
    for (let i = 0; i < operations.length; i += batchSize) {
      const batch = operations.slice(i, i + batchSize)
      const batchResults = await Promise.allSettled(batch.map((op) => op()))

      batchResults.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          results.push(result.value)
        } else {
          errors.push({ index: i + index, error: result.reason })
        }
      })

      if (options?.delayBetweenBatches && i + batchSize < operations.length) {
        await new Promise((resolve) => setTimeout(resolve, options.delayBetweenBatches))
      }
    }
  } else {
    for (let i = 0; i < operations.length; i++) {
      try {
        const result = await operations[i]()
        results.push(result)
      } catch (error) {
        if (options?.stopOnError) throw error
        errors.push({ index: i, error })
      }
    }
  }

  return {
    successful: results,
    failed: errors,
    totalProcessed: operations.length,
    successCount: results.length,
    errorCount: errors.length,
  }
}

function isRetryableError(error: unknown): boolean {
  const seen = new Set<Error>()
  let cause = error
  while (cause instanceof Error && !seen.has(cause)) {
    if (isRetryableTransactionError(cause)) return true
    seen.add(cause)
    cause = cause.cause
  }
  if (error instanceof Error) {
    const message = error.message.toLowerCase()
    return (
      message.includes('deadlock') ||
      message.includes('timeout') ||
      message.includes('connection') ||
      message.includes('transaction')
    )
  }
  return false
}
