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

const kinds = [
  {
    kind: 'handheld' as const,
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
    const service = createReportVoteService(db, report.kind, createUserBlockService(db))
    const vote = (value: boolean, userId = voter.id) =>
      service.vote({ reportId, value }, { id: userId, role: Role.USER, permissions: [] })
    return { voter, author, vote }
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

  it('replaces the upvote effects when the vote changes to a downvote', async () => {
    const { voter, author, vote } = await reportVote()

    await vote(true)
    await vote(false)

    expect(await trustOf(voter.id)).toBe(weight(TrustAction.DOWNVOTE))
    expect(await trustOf(author.id)).toBe(weight(TrustAction.LISTING_RECEIVED_DOWNVOTE))
  })

  it('removes all effects when the vote is withdrawn', async () => {
    const { voter, author, vote } = await reportVote()

    await vote(true)
    await vote(true)

    expect(await trustOf(voter.id)).toBe(0)
    expect(await trustOf(author.id)).toBe(0)
  })

  it('gives no author effect for a vote on your own report', async () => {
    const { author, vote } = await reportVote()

    await vote(true, author.id)

    expect(await trustOf(author.id)).toBe(weight(TrustAction.UPVOTE))
  })

  it('refuses a vote on someone else’s rejected report', async () => {
    const { voter, author, vote } = await reportVote()
    await report.setStatus(author.id, ApprovalStatus.REJECTED)

    await expect(vote(true)).rejects.toThrow()

    expect(await trustOf(voter.id)).toBe(0)
    expect(await trustOf(author.id)).toBe(0)
  })

  it('accepts a vote on someone else’s pending report, which is public by link', async () => {
    const { author, vote } = await reportVote()
    await report.setStatus(author.id, ApprovalStatus.PENDING)

    await expect(vote(true)).resolves.toBeDefined()
  })

  describe('comment votes', () => {
    async function commentVote(startScore = 0) {
      const [voter, author] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
      const reportId = (await report.createReport(author.id)).id
      const commentId = await report.createComment(reportId, author.id, startScore)
      const service = report.commentService()
      const vote = (value: boolean | null, userId = voter.id) =>
        service.vote({ commentId, value }, { id: userId, role: Role.USER, permissions: [] })
      return { voter, author, vote }
    }

    it('changes only the comment author’s trust', async () => {
      const { voter, author, vote } = await commentVote()

      await vote(true)

      expect(await trustOf(voter.id)).toBe(0)
      expect(await trustOf(author.id)).toBe(weight(TrustAction.COMMENT_RECEIVED_UPVOTE))
    })

    it('replaces the upvote effect when the vote changes to a downvote', async () => {
      const { author, vote } = await commentVote()

      await vote(true)
      await vote(false)

      expect(await trustOf(author.id)).toBe(weight(TrustAction.COMMENT_RECEIVED_DOWNVOTE))
    })

    it('removes the effect when the vote is withdrawn', async () => {
      const { author, vote } = await commentVote()

      await vote(false)
      await vote(null)

      expect(await trustOf(author.id)).toBe(0)
    })

    it('gives no effect for a vote on your own comment', async () => {
      const { author, vote } = await commentVote()

      await vote(true, author.id)

      expect(await trustOf(author.id)).toBe(0)
    })

    it('rewards a comment once when its score reaches the helpful threshold', async () => {
      const { author, vote } = await commentVote(TRUST_CONFIG.HELPFUL_COMMENT_THRESHOLD - 1)
      const other = await fixtures.createUser()

      await vote(true)
      await vote(true, other.id)

      expect(await trustOf(author.id)).toBe(
        2 * weight(TrustAction.COMMENT_RECEIVED_UPVOTE) + weight(TrustAction.HELPFUL_COMMENT),
      )
    })
  })
})
