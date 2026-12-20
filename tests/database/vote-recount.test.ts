import { afterAll, describe, expect, it, vi } from 'vitest'
import {
  nullifyUserVotes,
  restoreUserVotes,
} from '@/features/reports/votes/server/vote-nullification.service'
import { listingsRouter } from '@/server/api/routers/listings'
import { pcListingsRouter } from '@/server/api/routers/pcListings'
import { createAccountDeletionRepository } from '@/server/api/users-composition'
import { calculateWilsonScore } from '@/utils/wilson-score'
import { Role, type User } from '@orm/client'
import { createVoteFixtures } from './vote.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createVoteFixtures('vote-recount')
const { db } = fixtures
const accounts = createAccountDeletionRepository(db)

afterAll(fixtures.cleanup)

function context(user: User) {
  return {
    prisma: db,
    headers: new Headers(),
    apiKey: null,
    viewerId: user.id,
    session: {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: Role.USER,
        permissions: [],
        showNsfw: false,
      },
    },
  }
}

const COUNTS = {
  upvoteCount: true,
  downvoteCount: true,
  voteCount: true,
  successRate: true,
} as const

function tally(votes: { value: boolean }[]) {
  const up = votes.filter((vote) => vote.value).length
  const down = votes.length - up
  return { up, down }
}

const kinds = [
  {
    kind: 'handheld',
    createReport: fixtures.createHandheldReport,
    createComment: (reportId: string, userId: string) =>
      db.comment.create({ data: { listingId: reportId, userId, content: 'recount' } }),
    vote: (user: User, reportId: string, value: boolean) =>
      listingsRouter.createCaller(context(user)).vote({ listingId: reportId, value }),
    voteComment: (user: User, commentId: string, value: boolean) =>
      listingsRouter.createCaller(context(user)).voteComment({ commentId, value }),
    stored: async (reportId: string, commentId: string) => ({
      report: await db.listing.findUniqueOrThrow({ where: { id: reportId }, select: COUNTS }),
      score: (await db.comment.findUniqueOrThrow({ where: { id: commentId } })).score,
    }),
    counted: async (reportId: string, commentId: string) => ({
      report: tally(await db.vote.findMany({ where: { listingId: reportId, nullifiedAt: null } })),
      comment: tally(await db.commentVote.findMany({ where: { commentId, nullifiedAt: null } })),
    }),
  },
  {
    kind: 'pc',
    createReport: fixtures.createPcReport,
    createComment: (reportId: string, userId: string) =>
      db.pcListingComment.create({ data: { pcListingId: reportId, userId, content: 'recount' } }),
    vote: (user: User, reportId: string, value: boolean) =>
      pcListingsRouter.createCaller(context(user)).vote({ pcListingId: reportId, value }),
    voteComment: (user: User, commentId: string, value: boolean) =>
      pcListingsRouter.createCaller(context(user)).voteComment({ commentId, value }),
    stored: async (reportId: string, commentId: string) => ({
      report: await db.pcListing.findUniqueOrThrow({ where: { id: reportId }, select: COUNTS }),
      score: (await db.pcListingComment.findUniqueOrThrow({ where: { id: commentId } })).score,
    }),
    counted: async (reportId: string, commentId: string) => ({
      report: tally(
        await db.pcListingVote.findMany({ where: { pcListingId: reportId, nullifiedAt: null } }),
      ),
      comment: tally(
        await db.pcListingCommentVote.findMany({ where: { commentId, nullifiedAt: null } }),
      ),
    }),
  },
]

describe.each(kinds)('$kind vote counts', (subject) => {
  it('match a recount after voting, nullifying, restoring and deleting an account', async () => {
    const [author, admin, spammer, deleted, ...others] = await Promise.all(
      Array.from({ length: 6 }, () => fixtures.createUser()),
    )
    const reportId = (await subject.createReport(author.id)).id
    const commentId = (await subject.createComment(reportId, author.id)).id

    async function expectRecounted() {
      const { report, comment } = await subject.counted(reportId, commentId)
      expect(await subject.stored(reportId, commentId)).toEqual({
        report: {
          upvoteCount: report.up,
          downvoteCount: report.down,
          voteCount: report.up + report.down,
          successRate: calculateWilsonScore(report.up, report.down),
        },
        score: comment.up - comment.down,
      })
    }

    const votes: [User, boolean][] = [
      [spammer, false],
      [deleted, true],
      [others[0], true],
      [others[1], false],
    ]
    for (const [user, value] of votes) {
      await subject.vote(user, reportId, value)
      await subject.voteComment(user, commentId, value)
    }
    await subject.vote(others[1], reportId, true)
    await expectRecounted()

    await db.$transaction((tx) =>
      nullifyUserVotes(tx, {
        userId: spammer.id,
        adminUserId: admin.id,
        reason: 'Spam voting',
        includeCommentVotes: true,
      }),
    )
    await expectRecounted()

    await db.$transaction((tx) =>
      restoreUserVotes(tx, { userId: spammer.id, adminUserId: admin.id, reason: 'Cleared' }),
    )
    await expectRecounted()

    await accounts.deleteAccount({ id: deleted.id })
    await expectRecounted()
    expect((await subject.counted(reportId, commentId)).report).toEqual({ up: 2, down: 1 })
  })
})
