import { afterAll, describe, expect, it } from 'vitest'
import { createReportCommentService } from '@/features/reports/comments/server/report-comment.service'
import { createReportVoteService } from '@/features/reports/votes/server/report-vote.service'
import { createUserBlockService } from '@/features/user-blocks/server/user-block.service'
import { TRUST_ACTIONS, TRUST_CONFIG } from '@/lib/trust/config'
import { ApprovalStatus, Role, TrustAction } from '@orm'
import { createVoteFixtures } from './vote.fixtures'

const fixtures = createVoteFixtures('report-vote-trust')
const { db } = fixtures

afterAll(fixtures.cleanup)

function weight(action: TrustAction) {
  return TRUST_ACTIONS[action].weight
}

async function trustOf(userId: string) {
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { trustScore: true },
  })
  return user.trustScore
}

function historyOf(userId: string) {
  return db.trustActionLog.findMany({
    where: { userId },
    select: { action: true, weight: true, metadata: true },
  })
}

const kinds = [
  {
    kind: 'handheld' as const,
    reportKey: 'listingId',
    createReport: fixtures.createHandheldReport,
    setStatus: (authorId: string, status: ApprovalStatus) =>
      db.listing.updateMany({ where: { authorId }, data: { status } }),
    async createComment(reportId: string, userId: string, score: number) {
      const comment = await fixtures.createComment(reportId, userId)
      await db.comment.update({ where: { id: comment.id }, data: { score } })
      return comment.id
    },
    commentService: () => createReportCommentService(db, 'handheld', createUserBlockService(db)),
  },
  {
    kind: 'pc' as const,
    reportKey: 'pcListingId',
    createReport: fixtures.createPcReport,
    setStatus: (authorId: string, status: ApprovalStatus) =>
      db.pcListing.updateMany({ where: { authorId }, data: { status } }),
    async createComment(reportId: string, userId: string, score: number) {
      const comment = await fixtures.createPcComment(reportId, userId)
      await db.pcListingComment.update({ where: { id: comment.id }, data: { score } })
      return comment.id
    },
    commentService: () => createReportCommentService(db, 'pc', createUserBlockService(db)),
  },
]

describe.each(kinds)('$kind report vote trust', (report) => {
  async function reportVote() {
    const [voter, author] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const reportId = (await report.createReport(author.id)).id
    return { voter, author, reportId, vote: voteOn(reportId, voter.id) }
  }

  function voteOn(reportId: string, voterId: string) {
    const service = createReportVoteService(db, report.kind, createUserBlockService(db))
    return (value: boolean, userId = voterId) =>
      service.vote({ reportId, value }, { id: userId, role: Role.USER, permissions: [] })
  }

  it('rewards the voter and the author for an upvote', async () => {
    const { voter, author, vote } = await reportVote()

    await vote(true)

    expect(await trustOf(voter.id)).toBe(weight(TrustAction.UPVOTE))
    expect(await trustOf(author.id)).toBe(weight(TrustAction.LISTING_RECEIVED_UPVOTE))
  })

  it('rewards the voter and penalises the author for a downvote', async () => {
    const { voter, author, vote } = await reportVote()

    await vote(false)

    expect(await trustOf(voter.id)).toBe(weight(TrustAction.DOWNVOTE))
    expect(await trustOf(author.id)).toBe(weight(TrustAction.LISTING_RECEIVED_DOWNVOTE))
  })

  it.each([
    {
      from: 'an upvote',
      to: 'a downvote',
      value: false,
      voter: TrustAction.DOWNVOTE,
      author: TrustAction.LISTING_RECEIVED_DOWNVOTE,
    },
    {
      from: 'a downvote',
      to: 'an upvote',
      value: true,
      voter: TrustAction.UPVOTE,
      author: TrustAction.LISTING_RECEIVED_UPVOTE,
    },
  ])('replaces the effects when $from changes to $to', async (change) => {
    const { voter, author, vote } = await reportVote()

    await vote(!change.value)
    await vote(change.value)

    expect(await trustOf(voter.id)).toBe(weight(change.voter))
    expect(await trustOf(author.id)).toBe(weight(change.author))
  })

  it.each([true, false])('removes all effects when a vote of %s is withdrawn', async (value) => {
    const { voter, author, vote } = await reportVote()

    await vote(value)
    await vote(value)

    expect(await trustOf(voter.id)).toBe(0)
    expect(await trustOf(author.id)).toBe(0)
  })

  it('records which report and voter each change came from', async () => {
    const { voter, author, reportId, vote } = await reportVote()
    const received = { [report.reportKey]: reportId, voterId: voter.id }

    await vote(true)
    await vote(true)

    expect(await historyOf(voter.id)).toEqual(
      expect.arrayContaining([
        { action: TrustAction.UPVOTE, weight: 1, metadata: { [report.reportKey]: reportId } },
        {
          action: TrustAction.VOTE_CHANGE_REVERSAL,
          weight: -1,
          metadata: {
            [report.reportKey]: reportId,
            originalAction: TrustAction.UPVOTE,
            reversed: true,
          },
        },
      ]),
    )
    expect(await historyOf(author.id)).toEqual(
      expect.arrayContaining([
        { action: TrustAction.LISTING_RECEIVED_UPVOTE, weight: 2, metadata: received },
        {
          action: TrustAction.VOTE_CHANGE_REVERSAL,
          weight: -2,
          metadata: {
            ...received,
            originalAction: TrustAction.LISTING_RECEIVED_UPVOTE,
            reversed: true,
          },
        },
      ]),
    )
  })

  it('rewards only the voter when the report has no author', async () => {
    const voter = await fixtures.createUser()
    const reportId = (await report.createReport(null)).id

    await voteOn(reportId, voter.id)(true)

    expect(await trustOf(voter.id)).toBe(weight(TrustAction.UPVOTE))
  })

  it('gives no author effect for a vote on your own report', async () => {
    const { author, vote } = await reportVote()

    await vote(true, author.id)

    expect(await trustOf(author.id)).toBe(weight(TrustAction.UPVOTE))
  })

  it('refuses a vote on someone else’s rejected report', async () => {
    const { voter, author, vote } = await reportVote()
    await report.setStatus(author.id, ApprovalStatus.REJECTED)

    await expect(vote(true)).rejects.toMatchObject({ kind: 'NOT_FOUND' })

    expect(await trustOf(voter.id)).toBe(0)
    expect(await trustOf(author.id)).toBe(0)
  })

  it('accepts a vote on someone else’s pending report, which is public by link', async () => {
    const { voter, author, vote } = await reportVote()
    await report.setStatus(author.id, ApprovalStatus.PENDING)

    await vote(true)

    expect(await trustOf(voter.id)).toBe(weight(TrustAction.UPVOTE))
  })

  describe('comment votes', () => {
    async function commentVote(startScore = 0) {
      const [voter, author] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
      const reportId = (await report.createReport(author.id)).id
      const commentId = await report.createComment(reportId, author.id, startScore)
      const service = report.commentService()
      const vote = (value: boolean | null, userId = voter.id) =>
        service.vote({ commentId, value }, { id: userId, role: Role.USER, permissions: [] })
      return { voter, author, reportId, commentId, vote }
    }

    it('changes only the comment author’s trust', async () => {
      const { voter, author, vote } = await commentVote()

      await vote(true)

      expect(await trustOf(voter.id)).toBe(0)
      expect(await trustOf(author.id)).toBe(weight(TrustAction.COMMENT_RECEIVED_UPVOTE))
    })

    it.each([
      {
        from: 'an upvote',
        to: 'a downvote',
        value: false,
        action: TrustAction.COMMENT_RECEIVED_DOWNVOTE,
      },
      {
        from: 'a downvote',
        to: 'an upvote',
        value: true,
        action: TrustAction.COMMENT_RECEIVED_UPVOTE,
      },
    ])('replaces the effect when $from changes to $to', async ({ value, action }) => {
      const { author, vote } = await commentVote()

      await vote(!value)
      await vote(value)

      expect(await trustOf(author.id)).toBe(weight(action))
    })

    it.each([true, false])('removes the effect when a vote of %s is withdrawn', async (value) => {
      const { author, vote } = await commentVote()

      await vote(value)
      await vote(null)

      expect(await trustOf(author.id)).toBe(0)
    })

    it('gives no effect for a vote on your own comment', async () => {
      const { author, vote } = await commentVote()

      await vote(true, author.id)

      expect(await trustOf(author.id)).toBe(0)
    })

    it('rewards a comment once when its score reaches the helpful threshold', async () => {
      const threshold = TRUST_CONFIG.HELPFUL_COMMENT_THRESHOLD
      const { voter, author, reportId, commentId, vote } = await commentVote(threshold - 1)
      const other = await fixtures.createUser()
      const received = { commentId, [report.reportKey]: reportId }

      await vote(true)
      await vote(true, other.id)

      const history = await historyOf(author.id)
      expect(history).toHaveLength(3)
      expect(history).toEqual(
        expect.arrayContaining([
          {
            action: TrustAction.COMMENT_RECEIVED_UPVOTE,
            weight: 2,
            metadata: { ...received, voterId: voter.id },
          },
          {
            action: TrustAction.COMMENT_RECEIVED_UPVOTE,
            weight: 2,
            metadata: { ...received, voterId: other.id },
          },
          {
            action: TrustAction.HELPFUL_COMMENT,
            weight: 3,
            metadata: { ...received, score: threshold, threshold },
          },
        ]),
      )
    })

    it('gives no helpful reward when a comment drops below the threshold', async () => {
      const { author, vote } = await commentVote(TRUST_CONFIG.HELPFUL_COMMENT_THRESHOLD)

      await vote(false)

      expect(await trustOf(author.id)).toBe(weight(TrustAction.COMMENT_RECEIVED_DOWNVOTE))
    })
  })
})
