import { beforeEach, expect, it, vi } from 'vitest'
import { listingsRouter as handheldReports } from '@/server/api/routers/listings'
import { pcListingsRouter as pcReports } from '@/server/api/routers/pcListings'
import { prisma } from '@/server/db'
import { ApprovalStatus, Role, type Prisma } from '@orm/client'
import type * as QueryBuilders from '@/server/utils/query-builders'

const transaction = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), update: vi.fn() },
  vote: { findUnique: vi.fn(), create: vi.fn() },
  pcListingVote: { findUnique: vi.fn(), create: vi.fn() },
  comment: { findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn() },
  pcListingComment: { findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn() },
  commentVote: { findUnique: vi.fn(), create: vi.fn() },
  pcListingCommentVote: { findUnique: vi.fn(), create: vi.fn() },
  trustActionLog: { create: vi.fn() },
  userBlock: { findFirst: vi.fn() },
}))
// Has no write methods, so a write outside the transaction fails.
const database = vi.hoisted(() => ({
  $connect: vi.fn(),
  $transaction: vi.fn(),
  user: { findUnique: transaction.user.findUnique },
  listing: { findFirst: vi.fn() },
  pcListing: { findFirst: vi.fn() },
  comment: {
    findUnique: transaction.comment.findUnique,
    findMany: transaction.comment.findMany,
  },
  pcListingComment: {
    findUnique: transaction.pcListingComment.findUnique,
    findMany: transaction.pcListingComment.findMany,
  },
  userBlock: transaction.userBlock,
}))
vi.mock('@/server/db', () => ({ prisma: database }))
vi.mock('@/server/utils/query-builders', async (importOriginal) => ({
  ...(await importOriginal<typeof QueryBuilders>()),
  isUserBanned: vi.fn().mockResolvedValue(false),
}))
vi.mock('@/features/reports/votes/server/vote-counts', () => ({ updateReportVoteCounts: vi.fn() }))
vi.mock('@/server/notifications/events/report-events', () => ({
  recordReportVoted: vi.fn(),
}))
vi.mock('@/server/notifications/events/comment-events', () => ({
  recordCommentVoted: vi.fn(),
  recordCommentCreated: vi.fn(),
}))

const voterId = '00000000-0000-4000-a000-000000000001'
const authorId = '00000000-0000-4000-a000-000000000002'
const reportId = '00000000-0000-4000-a000-000000000010'
const commentId = '00000000-0000-4000-a000-000000000020'
const context = {
  prisma,
  apiKey: null,
  viewerId: voterId,
  session: {
    user: {
      id: voterId,
      name: 'Voter',
      email: 'voter@example.com',
      role: Role.USER,
      permissions: [],
      showNsfw: false,
    },
  },
  headers: new Headers(),
}
const cases = [
  {
    name: 'handheld report',
    request: () => handheldReports.createCaller(context).vote({ reportId, value: true }),
  },
  {
    name: 'PC report',
    request: () => pcReports.createCaller(context).vote({ reportId, value: true }),
  },
  {
    name: 'handheld comment',
    request: () => handheldReports.createCaller(context).voteComment({ commentId, value: true }),
  },
  {
    name: 'PC comment',
    request: () => pcReports.createCaller(context).voteComment({ commentId, value: true }),
  },
]

beforeEach(() => {
  vi.clearAllMocks()
  const scores = new Map<string, number>()
  database.$transaction.mockImplementation(
    (operation: (tx: typeof transaction) => Promise<unknown>) => operation(transaction),
  )
  transaction.user.findUnique.mockResolvedValue({ id: voterId })
  transaction.userBlock.findFirst.mockResolvedValue(null)
  transaction.user.update.mockImplementation(async (input: Prisma.UserUpdateArgs) => {
    const id = input.where.id
    const score = input.data.trustScore
    if (!id || typeof score !== 'object' || typeof score.increment !== 'number')
      throw new Error('Expected atomic score increment')
    const trustScore = (scores.get(id) ?? 100) + score.increment
    scores.set(id, trustScore)
    return { trustScore }
  })
  const report = { id: reportId, authorId, status: ApprovalStatus.APPROVED }
  database.listing.findFirst.mockResolvedValue(report)
  database.pcListing.findFirst.mockResolvedValue(report)
  const comment = {
    id: commentId,
    userId: authorId,
    listingId: reportId,
    pcListingId: reportId,
    score: 0,
    listing: { authorId },
    pcListing: { authorId },
  }
  transaction.comment.findUnique.mockResolvedValue(comment)
  transaction.pcListingComment.findUnique.mockResolvedValue(comment)
  transaction.comment.findMany.mockResolvedValue([
    { id: commentId, parentId: null, userId: authorId },
  ])
  transaction.pcListingComment.findMany.mockResolvedValue([
    { id: commentId, parentId: null, userId: authorId },
  ])
  transaction.comment.update.mockResolvedValue({ ...comment, score: 1 })
  transaction.pcListingComment.update.mockResolvedValue({ ...comment, score: 1 })
  for (const model of [
    transaction.vote,
    transaction.pcListingVote,
    transaction.commentVote,
    transaction.pcListingCommentVote,
  ]) {
    model.findUnique.mockResolvedValue(null)
    model.create.mockResolvedValue({
      id: 'vote-1',
      userId: voterId,
      listingId: reportId,
      pcListingId: reportId,
      commentId,
      value: true,
    })
  }
  transaction.trustActionLog.create.mockResolvedValue({})
})

it.each(cases)('writes a $name vote and its trust in one transaction', async ({ request }) => {
  await request()

  expect(database.$transaction).toHaveBeenCalledOnce()
  expect(transaction.trustActionLog.create).toHaveBeenCalled()
})
