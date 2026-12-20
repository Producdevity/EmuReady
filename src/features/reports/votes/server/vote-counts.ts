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

const RECOUNT_BATCH_SIZE = 500

interface VoteTally {
  id: string
  value: boolean
  _count: { _all: number }
}

function tallyRows(
  ids: string[],
  tallies: VoteTally[],
  toRow: (id: string, up: number, down: number) => Prisma.Sql,
) {
  const counts = new Map(ids.map((id) => [id, { up: 0, down: 0 }]))
  for (const tally of tallies) {
    const entry = counts.get(tally.id)
    if (!entry) continue
    if (tally.value) entry.up = tally._count._all
    else entry.down = tally._count._all
  }
  return [...counts].map(([id, { up, down }]) => toRow(id, up, down))
}

function recountBatches(ids: Iterable<string>): string[][] {
  // Sorted so concurrent recounts lock rows in the same order.
  const sorted = [...new Set(ids)].sort()
  const batches: string[][] = []
  for (let offset = 0; offset < sorted.length; offset += RECOUNT_BATCH_SIZE) {
    batches.push(sorted.slice(offset, offset + RECOUNT_BATCH_SIZE))
  }
  return batches
}

async function lockRows(tx: Prisma.TransactionClient, table: Prisma.Sql, ids: string[]) {
  await tx.$queryRaw(Prisma.sql`
    SELECT "id" FROM ${table} WHERE "id" IN (${Prisma.join(ids)}) ORDER BY "id" FOR NO KEY UPDATE
  `)
}

async function reportVoteTallies(
  tx: Prisma.TransactionClient,
  reportType: ListingType,
  ids: string[],
): Promise<VoteTally[]> {
  if (reportType === 'handheld') {
    const rows = await tx.vote.groupBy({
      by: ['listingId', 'value'],
      where: { listingId: { in: ids }, nullifiedAt: null },
      _count: { _all: true },
    })
    return rows.map((row) => ({ id: row.listingId, value: row.value, _count: row._count }))
  }
  const rows = await tx.pcListingVote.groupBy({
    by: ['pcListingId', 'value'],
    where: { pcListingId: { in: ids }, nullifiedAt: null },
    _count: { _all: true },
  })
  return rows.map((row) => ({ id: row.pcListingId, value: row.value, _count: row._count }))
}

async function commentVoteTallies(
  tx: Prisma.TransactionClient,
  reportType: ListingType,
  ids: string[],
): Promise<VoteTally[]> {
  const where = { commentId: { in: ids }, nullifiedAt: null }
  const rows =
    reportType === 'handheld'
      ? await tx.commentVote.groupBy({ by: ['commentId', 'value'], where, _count: { _all: true } })
      : await tx.pcListingCommentVote.groupBy({
          by: ['commentId', 'value'],
          where,
          _count: { _all: true },
        })
  return rows.map((row) => ({ id: row.commentId, value: row.value, _count: row._count }))
}

/** Sets each report's counts and success rate from its counted votes. Returns how many reports it recounted. */
export async function recountReportVotes(
  tx: Prisma.TransactionClient,
  reportType: ListingType,
  reportIds: Iterable<string>,
): Promise<number> {
  const table = reportType === 'handheld' ? Prisma.sql`"Listing"` : Prisma.sql`"pc_listings"`
  const timestamp = reportType === 'pc' ? Prisma.sql`, "updatedAt" = NOW()` : Prisma.empty
  let recounted = 0
  for (const ids of recountBatches(reportIds)) {
    await lockRows(tx, table, ids)
    const rows = tallyRows(
      ids,
      await reportVoteTallies(tx, reportType, ids),
      (id, up, down) =>
        Prisma.sql`(${id}, ${up}::int, ${down}::int, ${calculateWilsonScore(up, down)}::double precision)`,
    )
    await tx.$executeRaw(Prisma.sql`
      UPDATE ${table} AS report
      SET "upvoteCount" = counts.up, "downvoteCount" = counts.down,
          "voteCount" = counts.up + counts.down, "successRate" = counts.score ${timestamp}
      FROM (VALUES ${Prisma.join(rows)}) AS counts(id, up, down, score)
      WHERE report."id" = counts.id
    `)
    recounted += ids.length
  }
  return recounted
}

/** Sets each comment's score from its counted votes. Returns how many comments it recounted. */
export async function recountCommentScores(
  tx: Prisma.TransactionClient,
  reportType: ListingType,
  commentIds: Iterable<string>,
): Promise<number> {
  const table =
    reportType === 'handheld' ? Prisma.sql`"Comment"` : Prisma.sql`"pc_listing_comments"`
  let recounted = 0
  for (const ids of recountBatches(commentIds)) {
    await lockRows(tx, table, ids)
    const rows = tallyRows(
      ids,
      await commentVoteTallies(tx, reportType, ids),
      (id, up, down) => Prisma.sql`(${id}, ${up - down}::int)`,
    )
    await tx.$executeRaw(Prisma.sql`
      UPDATE ${table} AS comment
      SET "score" = counts.score, "updatedAt" = NOW()
      FROM (VALUES ${Prisma.join(rows)}) AS counts(id, score)
      WHERE comment."id" = counts.id
    `)
    recounted += ids.length
  }
  return recounted
}
