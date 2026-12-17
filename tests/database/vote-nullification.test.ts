import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type ListingType } from '@/schemas/common'
import { nullifyUserVotes, restoreUserVotes } from '@/server/services/vote-nullification.service'
import { calculateWilsonScore } from '@/utils/wilson-score'
import { ApprovalStatus, AuditAction, PcOs, Role } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('vote-nullification')
const db = fixtures.db

let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>
let gameId: string
let deviceId: string
let cpuId: string
let admin: Awaited<ReturnType<typeof fixtures.createUser>>

const STALE_COUNTS = { upvoteCount: 9, downvoteCount: 9, voteCount: 18 }

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
  gameId = (await fixtures.createGame()).id
  deviceId = (await fixtures.createDevice()).id
  cpuId = (await fixtures.createCpu()).id
  admin = await fixtures.createUser({ role: Role.ADMIN })
})

afterAll(async () => {
  const users = await db.user.findMany({
    where: { clerkId: { startsWith: fixtures.prefix } },
    select: { id: true },
  })
  const ids = users.map((user) => user.id)
  await db.auditLog.deleteMany({
    where: { OR: [{ actorId: { in: ids } }, { targetUserId: { in: ids } }] },
  })
  await fixtures.cleanup()
})

function trustOf(userId: string) {
  return db.user.findUniqueOrThrow({ where: { id: userId }, select: { trustScore: true } })
}

const kinds = [
  {
    name: 'Handheld Report',
    type: 'handheld' as ListingType,
    async createReports(authorId: string, count: number) {
      const ids = Array.from({ length: count }, () => randomUUID())
      await db.listing.createMany({
        data: ids.map((id) => ({
          id,
          gameId,
          deviceId,
          authorId,
          emulatorId: catalog.emulator.id,
          performanceId: catalog.performance.id,
          status: ApprovalStatus.APPROVED,
          ...STALE_COUNTS,
        })),
      })
      return ids
    },
    async vote(userId: string, reportId: string, value: boolean, nullifiedAt: Date | null = null) {
      return (await db.vote.create({ data: { userId, listingId: reportId, value, nullifiedAt } }))
        .id
    },
    async voteMany(userId: string, reportIds: string[]) {
      await db.vote.createMany({
        data: reportIds.map((listingId) => ({ userId, listingId, value: true })),
      })
    },
    readVotes: (userId: string) =>
      db.vote.findMany({
        where: { userId },
        select: { id: true, nullifiedAt: true },
      }),
    readReport: (id: string) =>
      db.listing.findUniqueOrThrow({
        where: { id },
        select: { upvoteCount: true, downvoteCount: true, voteCount: true, successRate: true },
      }),
    async comment(reportId: string, userId: string) {
      return (await fixtures.createComment(reportId, userId)).id
    },
    async commentVote(
      userId: string,
      commentId: string,
      value: boolean,
      nullifiedAt: Date | null = null,
    ) {
      return (await db.commentVote.create({ data: { userId, commentId, value, nullifiedAt } })).id
    },
    readCommentVote: (id: string) =>
      db.commentVote.findUniqueOrThrow({ where: { id }, select: { nullifiedAt: true } }),
    async readCommentScore(id: string) {
      return (await db.comment.findUniqueOrThrow({ where: { id }, select: { score: true } })).score
    },
    async setCommentScore(ids: string[], score: number) {
      await db.comment.updateMany({ where: { id: { in: ids } }, data: { score } })
    },
    votesNullified: (result: Awaited<ReturnType<typeof nullifyUserVotes>>) =>
      result.handheldVotesNullified,
    commentVotesNullified: (result: Awaited<ReturnType<typeof nullifyUserVotes>>) =>
      result.commentVotesNullified,
    votesRestored: (result: Awaited<ReturnType<typeof restoreUserVotes>>) =>
      result.handheldVotesRestored,
    commentVotesRestored: (result: Awaited<ReturnType<typeof restoreUserVotes>>) =>
      result.commentVotesRestored,
  },
  {
    name: 'PC Report',
    type: 'pc' as ListingType,
    async createReports(authorId: string, count: number) {
      const ids = Array.from({ length: count }, () => randomUUID())
      await db.pcListing.createMany({
        data: ids.map((id) => ({
          id,
          gameId,
          cpuId,
          authorId,
          emulatorId: catalog.emulator.id,
          performanceId: catalog.performance.id,
          status: ApprovalStatus.APPROVED,
          memorySize: 16,
          os: PcOs.LINUX,
          osVersion: 'test',
          ...STALE_COUNTS,
        })),
      })
      return ids
    },
    async vote(userId: string, reportId: string, value: boolean, nullifiedAt: Date | null = null) {
      return (
        await db.pcListingVote.create({
          data: { userId, pcListingId: reportId, value, nullifiedAt },
        })
      ).id
    },
    async voteMany(userId: string, reportIds: string[]) {
      await db.pcListingVote.createMany({
        data: reportIds.map((pcListingId) => ({ userId, pcListingId, value: true })),
      })
    },
    readVotes: (userId: string) =>
      db.pcListingVote.findMany({
        where: { userId },
        select: { id: true, nullifiedAt: true },
      }),
    readReport: (id: string) =>
      db.pcListing.findUniqueOrThrow({
        where: { id },
        select: { upvoteCount: true, downvoteCount: true, voteCount: true, successRate: true },
      }),
    async comment(reportId: string, userId: string) {
      return (await fixtures.createPcComment(reportId, userId)).id
    },
    async commentVote(
      userId: string,
      commentId: string,
      value: boolean,
      nullifiedAt: Date | null = null,
    ) {
      return (
        await db.pcListingCommentVote.create({ data: { userId, commentId, value, nullifiedAt } })
      ).id
    },
    readCommentVote: (id: string) =>
      db.pcListingCommentVote.findUniqueOrThrow({ where: { id }, select: { nullifiedAt: true } }),
    async readCommentScore(id: string) {
      return (
        await db.pcListingComment.findUniqueOrThrow({ where: { id }, select: { score: true } })
      ).score
    },
    async setCommentScore(ids: string[], score: number) {
      await db.pcListingComment.updateMany({ where: { id: { in: ids } }, data: { score } })
    },
    votesNullified: (result: Awaited<ReturnType<typeof nullifyUserVotes>>) =>
      result.pcVotesNullified,
    commentVotesNullified: (result: Awaited<ReturnType<typeof nullifyUserVotes>>) =>
      result.pcCommentVotesNullified,
    votesRestored: (result: Awaited<ReturnType<typeof restoreUserVotes>>) => result.pcVotesRestored,
    commentVotesRestored: (result: Awaited<ReturnType<typeof restoreUserVotes>>) =>
      result.pcCommentVotesRestored,
  },
]

function nullify(userId: string, includeCommentVotes: boolean) {
  return db.$transaction((tx) =>
    nullifyUserVotes(tx, {
      userId,
      adminUserId: admin.id,
      reason: 'Spam voting',
      includeCommentVotes,
    }),
  )
}

function restore(userId: string) {
  return db.$transaction((tx) =>
    restoreUserVotes(tx, { userId, adminUserId: admin.id, reason: 'Ban lifted' }),
  )
}

describe('with no votes to change', () => {
  it('nullifies and restores nothing and leaves no audit trail', async () => {
    const voter = await fixtures.createUser()

    expect(await nullify(voter.id, true)).toEqual({
      handheldVotesNullified: 0,
      pcVotesNullified: 0,
      commentVotesNullified: 0,
      pcCommentVotesNullified: 0,
      listingsRecalculated: 0,
      commentsRecalculated: 0,
      trustAdjustments: 0,
    })
    expect(await restore(voter.id)).toEqual({
      handheldVotesRestored: 0,
      pcVotesRestored: 0,
      commentVotesRestored: 0,
      pcCommentVotesRestored: 0,
      listingsRecalculated: 0,
      commentsRecalculated: 0,
      trustAdjustments: 0,
    })
    expect(await db.auditLog.count({ where: { targetUserId: voter.id } })).toBe(0)
  })
})

describe.each(kinds)('$name votes', (kind) => {
  async function castVotes() {
    const [voter, otherVoter, authorA, authorB] = await Promise.all([
      fixtures.createUser(),
      fixtures.createUser(),
      fixtures.createUser(),
      fixtures.createUser(),
    ])
    const [reportA] = await kind.createReports(authorA.id, 1)
    const [reportB] = await kind.createReports(authorB.id, 1)
    const [ownReport] = await kind.createReports(voter.id, 1)
    if (!reportA || !reportB || !ownReport) throw new Error('reports not created')
    const upOnA = await kind.vote(voter.id, reportA, true)
    const downOnB = await kind.vote(voter.id, reportB, false)
    const onOwn = await kind.vote(voter.id, ownReport, true)
    const otherOnA = await kind.vote(otherVoter.id, reportA, true)
    return {
      voter,
      otherVoter,
      authorA,
      authorB,
      reportA,
      reportB,
      ownReport,
      upOnA,
      downOnB,
      onOwn,
      otherOnA,
    }
  }

  it('nullifies only the voter’s active votes and recomputes the counts from the rest', async () => {
    const setup = await castVotes()
    const earlier = new Date('2026-01-01T00:00:00.000Z')
    const [earlierReport] = await kind.createReports(setup.authorA.id, 1)
    if (!earlierReport) throw new Error('report not created')
    await kind.vote(setup.voter.id, earlierReport, true, earlier)

    const result = await nullify(setup.voter.id, false)

    expect(kind.votesNullified(result)).toBe(3)
    expect(result.listingsRecalculated).toBe(3)
    const votes = await kind.readVotes(setup.voter.id)
    const byId = new Map(votes.map((vote) => [vote.id, vote.nullifiedAt]))
    expect(byId.get(setup.upOnA)).toBeInstanceOf(Date)
    expect(byId.get(setup.downOnB)).toBeInstanceOf(Date)
    expect(byId.get(setup.onOwn)).toBeInstanceOf(Date)
    expect([...byId.values()].filter((at) => at?.getTime() === earlier.getTime())).toHaveLength(1)
    const [otherVote] = await kind.readVotes(setup.otherVoter.id)
    expect(otherVote?.nullifiedAt).toBeNull()

    expect(await kind.readReport(setup.reportA)).toMatchObject({
      upvoteCount: 1,
      downvoteCount: 0,
      voteCount: 1,
    })
    expect((await kind.readReport(setup.reportA)).successRate).toBeCloseTo(
      calculateWilsonScore(1, 0),
      10,
    )
    expect(await kind.readReport(setup.reportB)).toMatchObject({
      upvoteCount: 0,
      downvoteCount: 0,
      voteCount: 0,
    })
    expect((await kind.readReport(setup.reportB)).successRate).toBeCloseTo(
      calculateWilsonScore(0, 0),
      10,
    )
  })

  it('reverses the voter’s trust per vote and the authors’ trust by vote direction, never for a self-vote', async () => {
    const setup = await castVotes()

    const result = await nullify(setup.voter.id, false)

    expect((await trustOf(setup.voter.id)).trustScore).toBe(-3)
    expect((await trustOf(setup.authorA.id)).trustScore).toBe(-2)
    expect((await trustOf(setup.authorB.id)).trustScore).toBe(1)
    expect((await trustOf(setup.otherVoter.id)).trustScore).toBe(0)
    expect(result.trustAdjustments).toBe(3)
    const log = await db.trustActionLog.findMany({
      where: { userId: setup.voter.id },
      select: { weight: true, metadata: true },
    })
    expect(log).toEqual([
      {
        weight: -3,
        metadata: expect.objectContaining({ reason: 'Vote nullification: Spam voting' }),
      },
    ])
  })

  it('leaves comment votes alone unless asked, and recomputes comment scores when asked', async () => {
    const [voter, otherVoter, commenter] = await Promise.all([
      fixtures.createUser(),
      fixtures.createUser(),
      fixtures.createUser(),
    ])
    const [reportId] = await kind.createReports(commenter.id, 1)
    if (!reportId) throw new Error('report not created')
    const comment = await kind.comment(reportId, commenter.id)
    const ownComment = await kind.comment(reportId, voter.id)
    const downOnComment = await kind.commentVote(voter.id, comment, false)
    const selfVote = await kind.commentVote(voter.id, ownComment, true)
    await kind.commentVote(otherVoter.id, comment, true)
    await kind.commentVote(otherVoter.id, ownComment, true)
    await kind.setCommentScore([comment, ownComment], 7)

    const skipped = await nullify(voter.id, false)

    expect(kind.commentVotesNullified(skipped)).toBe(0)
    expect((await kind.readCommentVote(downOnComment)).nullifiedAt).toBeNull()
    expect(await kind.readCommentScore(comment)).toBe(7)

    const result = await nullify(voter.id, true)

    expect(kind.commentVotesNullified(result)).toBe(2)
    expect(result.commentsRecalculated).toBe(2)
    expect((await kind.readCommentVote(downOnComment)).nullifiedAt).toBeInstanceOf(Date)
    expect((await kind.readCommentVote(selfVote)).nullifiedAt).toBeInstanceOf(Date)
    expect(await kind.readCommentScore(comment)).toBe(1)
    expect(await kind.readCommentScore(ownComment)).toBe(1)
    // The downvote on the comment cost its author 1; the self-vote cost nobody anything.
    expect((await trustOf(commenter.id)).trustScore).toBe(1)
    expect((await trustOf(voter.id)).trustScore).toBe(0)
  })

  it('processes more votes than one batch holds', async () => {
    const [voter, author] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const reportIds = await kind.createReports(author.id, 101)
    await kind.voteMany(voter.id, reportIds)

    const result = await nullify(voter.id, false)

    expect(kind.votesNullified(result)).toBe(101)
    expect(result.listingsRecalculated).toBe(101)
    const votes = await kind.readVotes(voter.id)
    expect(votes).toHaveLength(101)
    expect(votes.every((vote) => vote.nullifiedAt instanceof Date)).toBe(true)
    expect((await trustOf(voter.id)).trustScore).toBe(-101)
    expect((await trustOf(author.id)).trustScore).toBe(-202)

    const restored = await restore(voter.id)

    expect(kind.votesRestored(restored)).toBe(101)
    expect((await kind.readVotes(voter.id)).every((vote) => vote.nullifiedAt === null)).toBe(true)
    expect((await trustOf(voter.id)).trustScore).toBe(0)
  }, 120_000)

  it('writes an audit entry that counts what changed', async () => {
    const setup = await castVotes()

    await nullify(setup.voter.id, true)
    await restore(setup.voter.id)

    const entries = await db.auditLog.findMany({
      where: { targetUserId: setup.voter.id },
      select: { action: true, actorId: true, metadata: true },
    })
    const byAction = new Map(entries.map((entry) => [entry.action, entry]))
    expect(entries).toHaveLength(2)
    expect(byAction.get(AuditAction.NULLIFY_VOTES)).toMatchObject({
      actorId: admin.id,
      metadata: expect.objectContaining({
        reason: 'Spam voting',
        listingsRecalculated: 3,
        trustAdjustments: 3,
      }),
    })
    expect(byAction.get(AuditAction.RESTORE_VOTES)).toMatchObject({
      actorId: admin.id,
      metadata: expect.objectContaining({ reason: 'Ban lifted', listingsRecalculated: 3 }),
    })
  })

  it('restores the votes, counts and trust that nullification took away', async () => {
    const setup = await castVotes()
    await nullify(setup.voter.id, false)
    const earlier = new Date('2026-01-01T00:00:00.000Z')
    const [keptNullified] = await kind.createReports(setup.authorB.id, 1)
    if (!keptNullified) throw new Error('report not created')
    await kind.vote(setup.otherVoter.id, keptNullified, true, earlier)

    const result = await restore(setup.voter.id)

    expect(kind.votesRestored(result)).toBe(3)
    expect((await kind.readVotes(setup.voter.id)).every((vote) => vote.nullifiedAt === null)).toBe(
      true,
    )
    expect(await kind.readReport(setup.reportA)).toMatchObject({
      upvoteCount: 2,
      downvoteCount: 0,
      voteCount: 2,
    })
    expect(await kind.readReport(setup.reportB)).toMatchObject({
      upvoteCount: 0,
      downvoteCount: 1,
      voteCount: 1,
    })
    expect((await kind.readReport(setup.reportB)).successRate).toBeCloseTo(
      calculateWilsonScore(0, 1),
      10,
    )
    expect([
      (await trustOf(setup.voter.id)).trustScore,
      (await trustOf(setup.authorA.id)).trustScore,
      (await trustOf(setup.authorB.id)).trustScore,
    ]).toEqual([0, 0, 0])
    const nullifiedVotes = (await kind.readVotes(setup.otherVoter.id)).filter(
      (vote) => vote.nullifiedAt !== null,
    )
    expect(nullifiedVotes).toHaveLength(1)
  })

  it('restores comment votes and their scores', async () => {
    const [voter, commenter] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const [reportId] = await kind.createReports(commenter.id, 1)
    if (!reportId) throw new Error('report not created')
    const comment = await kind.comment(reportId, commenter.id)
    const upvote = await kind.commentVote(voter.id, comment, true)
    await nullify(voter.id, true)
    expect(await kind.readCommentScore(comment)).toBe(0)
    expect((await trustOf(commenter.id)).trustScore).toBe(-2)

    const result = await restore(voter.id)

    expect(kind.commentVotesRestored(result)).toBe(1)
    expect((await kind.readCommentVote(upvote)).nullifiedAt).toBeNull()
    expect(await kind.readCommentScore(comment)).toBe(1)
    expect((await trustOf(commenter.id)).trustScore).toBe(0)
  })

  it('changes nothing when the surrounding transaction fails', async () => {
    const setup = await castVotes()

    await expect(
      db.$transaction(async (tx) => {
        await nullifyUserVotes(tx, {
          userId: setup.voter.id,
          adminUserId: admin.id,
          reason: 'Spam voting',
          includeCommentVotes: false,
        })
        throw new Error('rollback')
      }),
    ).rejects.toThrow('rollback')

    expect((await kind.readVotes(setup.voter.id)).every((vote) => vote.nullifiedAt === null)).toBe(
      true,
    )
    expect((await trustOf(setup.voter.id)).trustScore).toBe(0)
    expect(await db.auditLog.count({ where: { targetUserId: setup.voter.id } })).toBe(0)
  })
})
