import { createPrismaClient } from '@/server/prisma-client'
import type { PrismaClient } from '@orm/client'

declare global {
  var sharedPrismaClient: PrismaClient | undefined
}

// Production server bundles can evaluate this module independently in the same process.
globalThis.sharedPrismaClient ??= createPrismaClient({
  log:
    process.env.NODE_ENV === 'production'
      ? ['error']
      : process.env.PRISMA_DEBUG === 'true'
        ? ['query', 'error', 'warn']
        : ['error'],
  transactionOptions: {
    timeout: 10000,
  },
})

export const prisma: PrismaClient = globalThis.sharedPrismaClient
