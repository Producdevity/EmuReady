import { setTimeout } from 'node:timers/promises'
import { type Prisma, type PrismaClient } from '@orm/client'

export async function getBackendPid(tx: Prisma.TransactionClient) {
  const [row] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`
  if (!row) throw new Error('The database did not report a backend pid')
  return row.pid
}

/** Resolves with the pid of the session that waits for a lock held by blockingPid. */
export async function waitUntilBlockedBy(db: PrismaClient, blockingPid: number) {
  const deadline = Date.now() + 5_000
  while (Date.now() < deadline) {
    const [blocked] = await db.$queryRaw<{ pid: number }[]>`
      SELECT pid FROM pg_stat_activity
      WHERE ${blockingPid} = ANY(pg_blocking_pids(pid)) LIMIT 1
    `
    if (blocked) return blocked.pid
    await setTimeout(10)
  }
  throw new Error(`No statement waited for a lock held by ${blockingPid}`)
}
