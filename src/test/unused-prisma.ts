import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@orm/client'

/** A real client that never connects unless a query runs, which fails on the unreachable host. */
export function createUnusedPrismaClient() {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: 'postgresql://unused:unused@127.0.0.1:1/unused' }),
  })
}
