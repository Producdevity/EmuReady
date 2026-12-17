import { ResourceError } from '@/lib/errors'
import { type ListingType } from '@/schemas/common'
import { calculateWilsonScore } from '@/utils/wilson-score'
import { Prisma } from '@orm/client'

export type VoteCountChange =
  | { operation: 'create'; value: boolean }
  | { operation: 'update'; value: boolean; previous: boolean }
  | { operation: 'delete'; previous: boolean }

interface VoteCounts {
  upvoteCount: number
  downvoteCount: number
}

function voteDeltas(change: VoteCountChange) {
  switch (change.operation) {
    case 'create':
      return { up: change.value ? 1 : 0, down: change.value ? 0 : 1, total: 1 }
    case 'delete':
      return { up: change.previous ? -1 : 0, down: change.previous ? 0 : -1, total: -1 }
    case 'update':
      if (change.value === change.previous) return { up: 0, down: 0, total: 0 }
      return { up: change.value ? 1 : -1, down: change.value ? -1 : 1, total: 0 }
  }
}

/**
 * Keeps a report's stored vote counts and Wilson score in step with one vote change. Counts never
 * drop below zero.
 */
export async function updateReportVoteCounts(
  tx: Prisma.TransactionClient,
  reportType: ListingType,
  reportId: string,
  change: VoteCountChange,
): Promise<void> {
  const delta = voteDeltas(change)
  if (delta.up === 0 && delta.down === 0 && delta.total === 0) return

  const table = reportType === 'handheld' ? Prisma.sql`"Listing"` : Prisma.sql`"pc_listings"`
  // Serialize counter changes without conflicting with vote-insert foreign key locks.
  const [current] = await tx.$queryRaw<VoteCounts[]>(Prisma.sql`
    SELECT "upvoteCount", "downvoteCount" FROM ${table}
    WHERE "id" = ${reportId} FOR NO KEY UPDATE
  `)
  if (!current) return ResourceError.report(reportType).notFound()

  const upvoteCount = Math.max(0, current.upvoteCount + delta.up)
  const downvoteCount = Math.max(0, current.downvoteCount + delta.down)
  const countsChanged =
    upvoteCount !== current.upvoteCount || downvoteCount !== current.downvoteCount
  const data = {
    upvoteCount,
    downvoteCount,
    voteCount: { increment: delta.total < 0 && !countsChanged ? 0 : delta.total },
    successRate: calculateWilsonScore(upvoteCount, downvoteCount),
  }

  if (reportType === 'handheld') {
    await tx.listing.update({ where: { id: reportId }, data })
  } else {
    await tx.pcListing.update({ where: { id: reportId }, data })
  }
}
