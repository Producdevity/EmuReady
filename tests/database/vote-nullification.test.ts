import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it } from 'vitest'
import {
  nullifyUserVotes,
  restoreUserVotes,
} from '@/features/reports/votes/server/vote-nullification.service'
import { ListingType } from '@/schemas/common'
import { voteInvestigationRouter } from '@/server/api/routers/voteInvestigation'
import { PERMISSIONS } from '@/utils/permission-system'
import { calculateWilsonScore } from '@/utils/wilson-score'
import { AuditAction, AuditEntityType, Role, type User } from '@orm/client'
import { createVoteFixtures } from './vote.fixtures'

const fixtures = createVoteFixtures('vote-nullification')
const { db, createComment: handheldComment, createPcComment: pcComment } = fixtures

afterAll(fixtures.cleanup)

async function createActors() {
  const [voter, admin, authorA, authorB, other] = await Promise.all([
    fixtures.createUser(),
    fixtures.createUser({ role: Role.ADMIN, name: 'Admin Moderator' }),
    fixtures.createUser(),
    fixtures.createUser(),
    fixtures.createUser(),
  ])
  return { voter, admin, authorA, authorB, other }
}

function nullify(voter: User, admin: User, includeCommentVotes = true) {
  return db.$transaction((tx) =>
    nullifyUserVotes(tx, {
      userId: voter.id,
      actorId: admin.id,
      reason: 'Spam voting',
      includeCommentVotes,
    }),
  )
}

function restore(voter: User, admin: User) {
  return db.$transaction((tx) =>
    restoreUserVotes(tx, { userId: voter.id, actorId: admin.id, reason: 'Ban lifted' }),
  )
}

function staffCaller(staff: User) {
  return voteInvestigationRouter.createCaller({
    prisma: db,
    headers: new Headers(),
    session: {
      user: {
        id: staff.id,
        name: staff.name,
        email: staff.email,
        role: staff.role,
        permissions: [PERMISSIONS.MANAGE_USER_BANS],
        showNsfw: false,
      },
    },
  })
}

async function trustOf(user: User) {
  const row = await db.user.findUniqueOrThrow({
    where: { id: user.id },
    select: { trustScore: true },
  })
  return row.trustScore
}

async function auditOf(action: AuditAction, voter: User) {
  return db.auditLog.findFirstOrThrow({ where: { action, targetUserId: voter.id } })
}

describe('staff changing votes', () => {
  it('changes the votes of a user with a lower role', async () => {
    const moderator = await fixtures.createUser({ role: Role.MODERATOR })
    const voter = await fixtures.createUser({ role: Role.DEVELOPER })
    await fixtures.castHandheldVotes(voter.id, null, [{ value: true }])
    const staff = staffCaller(moderator)

    expect(await staff.nullifyVotes({ userId: voter.id, reason: 'Spam' })).toMatchObject({
      handheldVotesNullified: 1,
    })
    expect(await staff.restoreVotes({ userId: voter.id, reason: 'Appeal' })).toMatchObject({
      handheldVotesRestored: 1,
    })
  })

  it.each([Role.MODERATOR, Role.ADMIN, Role.SUPER_ADMIN])(
    'refuses a moderator for the votes of a %s',
    async (role) => {
      const moderator = await fixtures.createUser({ role: Role.MODERATOR })
      const voter = await fixtures.createUser({ role })
      await fixtures.castHandheldVotes(voter.id, null, [{ value: true }, { value: true }])
      const first = await db.vote.findFirstOrThrow({ where: { userId: voter.id } })
      await db.vote.update({ where: { id: first.id }, data: { nullifiedAt: new Date() } })
      const input = { userId: voter.id, reason: 'Not allowed' }

      const staff = staffCaller(moderator)
      await expect(staff.nullifyVotes(input)).rejects.toMatchObject({ code: 'FORBIDDEN' })
      await expect(staff.restoreVotes(input)).rejects.toMatchObject({ code: 'FORBIDDEN' })

      expect(await db.vote.count({ where: { userId: voter.id, nullifiedAt: null } })).toBe(1)
    },
  )

  it('refuses a moderator for their own votes', async () => {
    const moderator = await fixtures.createUser({ role: Role.MODERATOR })
    await fixtures.castHandheldVotes(moderator.id, null, [{ value: true }])
    await db.vote.updateMany({ where: { userId: moderator.id }, data: { nullifiedAt: new Date() } })

    await expect(
      staffCaller(moderator).restoreVotes({ userId: moderator.id, reason: 'Mine' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })

    expect(await db.vote.count({ where: { userId: moderator.id, nullifiedAt: null } })).toBe(0)
  })

  it('reports an unknown user', async () => {
    const admin = await fixtures.createUser({ role: Role.ADMIN })
    await expect(
      staffCaller(admin).nullifyVotes({ userId: randomUUID(), reason: 'Spam' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })
})

describe('nullifying a user’s votes', () => {
  it('does nothing for a user without active votes', async () => {
    const { voter, admin } = await createActors()

    const result = await nullify(voter, admin)

    expect(result).toEqual({
      handheldVotesNullified: 0,
      pcVotesNullified: 0,
      commentVotesNullified: 0,
      pcCommentVotesNullified: 0,
      listingsRecalculated: 0,
      commentsRecalculated: 0,
      trustAdjustments: 0,
    })
    expect(await db.auditLog.count({ where: { targetUserId: voter.id } })).toBe(0)
    expect(await trustOf(voter)).toBe(0)
  })

  it('marks handheld votes nullified and recounts the report from the remaining votes', async () => {
    const { voter, admin, authorA, other } = await createActors()
    const [reportId] = await fixtures.castHandheldVotes(voter.id, authorA.id, [{ value: false }])
    if (!reportId) throw new Error('No report was created')
    await db.vote.create({ data: { userId: other.id, listingId: reportId, value: true } })

    const result = await nullify(voter, admin)

    expect(result).toMatchObject({ handheldVotesNullified: 1, listingsRecalculated: 1 })
    const vote = await db.vote.findUniqueOrThrow({
      where: { userId_listingId: { userId: voter.id, listingId: reportId } },
    })
    expect(vote.nullifiedAt).toBeInstanceOf(Date)
    const report = await db.listing.findUniqueOrThrow({ where: { id: reportId } })
    expect(report).toMatchObject({ upvoteCount: 1, downvoteCount: 0, voteCount: 1 })
    expect(report.successRate).toBeCloseTo(calculateWilsonScore(1, 0))
  })

  it('does the same for PC votes', async () => {
    const { voter, admin, authorA, other } = await createActors()
    const [reportId] = await fixtures.castPcVotes(voter.id, authorA.id, [{ value: true }])
    if (!reportId) throw new Error('No report was created')
    await db.pcListingVote.create({
      data: { userId: other.id, pcListingId: reportId, value: false },
    })

    const result = await nullify(voter, admin)

    expect(result).toMatchObject({ pcVotesNullified: 1, listingsRecalculated: 1 })
    const vote = await db.pcListingVote.findUniqueOrThrow({
      where: { userId_pcListingId: { userId: voter.id, pcListingId: reportId } },
    })
    expect(vote.nullifiedAt).toBeInstanceOf(Date)
    const report = await db.pcListing.findUniqueOrThrow({ where: { id: reportId } })
    expect(report).toMatchObject({ upvoteCount: 0, downvoteCount: 1, voteCount: 1 })
    expect(report.successRate).toBeCloseTo(calculateWilsonScore(0, 1))
  })

  it('nullifies comment votes and recounts comment scores as upvotes minus downvotes', async () => {
    const { voter, admin, authorA, other } = await createActors()
    const handheld = await fixtures.createHandheldReport(authorA.id)
    const pc = await fixtures.createPcReport(authorA.id)
    const comment = await handheldComment(handheld.id, authorA.id)
    const pcCommentRow = await pcComment(pc.id, authorA.id)
    await db.commentVote.createMany({
      data: [
        { userId: voter.id, commentId: comment.id, value: false },
        { userId: other.id, commentId: comment.id, value: false },
      ],
    })
    await db.pcListingCommentVote.createMany({
      data: [
        { userId: voter.id, commentId: pcCommentRow.id, value: true },
        { userId: other.id, commentId: pcCommentRow.id, value: true },
      ],
    })

    const result = await nullify(voter, admin)

    expect(result).toMatchObject({
      commentVotesNullified: 1,
      pcCommentVotesNullified: 1,
      commentsRecalculated: 2,
    })
    expect((await db.comment.findUniqueOrThrow({ where: { id: comment.id } })).score).toBe(-1)
    expect(
      (await db.pcListingComment.findUniqueOrThrow({ where: { id: pcCommentRow.id } })).score,
    ).toBe(1)
  })

  it('reverses the voter’s trust for each vote and the author’s trust by vote direction', async () => {
    const { voter, admin, authorA, authorB } = await createActors()
    await fixtures.castHandheldVotes(voter.id, authorA.id, [{ value: true }])
    await fixtures.castPcVotes(voter.id, authorB.id, [{ value: false }])

    const result = await nullify(voter, admin)

    expect(await trustOf(voter)).toBe(-2)
    expect(await trustOf(authorA)).toBe(-2)
    expect(await trustOf(authorB)).toBe(1)
    expect(result.trustAdjustments).toBe(3)
    const logs = await db.trustActionLog.findMany({ where: { userId: authorA.id } })
    expect(logs).toHaveLength(1)
    expect(logs[0]?.metadata).toMatchObject({ reason: 'Vote nullification: Spam voting' })
    const pcLogs = await db.trustActionLog.findMany({ where: { userId: authorB.id } })
    expect(pcLogs).toHaveLength(1)
    expect(pcLogs[0]?.metadata).toMatchObject({ reason: 'Vote nullification: Spam voting' })
  })

  it('does not adjust an author’s trust for votes on their own report', async () => {
    const { voter, admin } = await createActors()
    await fixtures.castHandheldVotes(voter.id, voter.id, [{ value: true }])
    await fixtures.castPcVotes(voter.id, voter.id, [{ value: false }])

    await nullify(voter, admin)

    expect(await trustOf(voter)).toBe(-2)
  })

  it('reverses comment author trust for handheld and PC comment votes, except on own comments', async () => {
    const { voter, admin, authorA, authorB } = await createActors()
    const handheld = await fixtures.createHandheldReport(authorA.id)
    const pc = await fixtures.createPcReport(authorA.id)
    const [up, down, own] = await Promise.all([
      handheldComment(handheld.id, authorA.id),
      pcComment(pc.id, authorB.id),
      handheldComment(handheld.id, voter.id),
    ])
    await db.commentVote.createMany({
      data: [
        { userId: voter.id, commentId: up.id, value: true },
        { userId: voter.id, commentId: own.id, value: true },
      ],
    })
    await db.pcListingCommentVote.create({
      data: { userId: voter.id, commentId: down.id, value: false },
    })

    await nullify(voter, admin)

    expect(await trustOf(authorA)).toBe(-2)
    expect(await trustOf(authorB)).toBe(1)
    expect(await trustOf(voter)).toBe(0)
  })

  it('writes one audit entry with the counts and the reason', async () => {
    const { voter, admin, authorA } = await createActors()
    await fixtures.castHandheldVotes(voter.id, authorA.id, [{ value: true }, { value: false }])
    await fixtures.castPcVotes(voter.id, authorA.id, [{ value: true }])

    await nullify(voter, admin)

    const entry = await auditOf(AuditAction.NULLIFY_VOTES, voter)
    expect(entry).toMatchObject({ actorId: admin.id, entityType: AuditEntityType.VOTE })
    expect(entry.metadata).toMatchObject({
      reason: 'Spam voting',
      handheldVotes: 2,
      pcVotes: 1,
      commentVotes: 0,
      pcCommentVotes: 0,
      listingsRecalculated: 3,
      trustAdjustments: 2,
    })
  })

  it('handles handheld, PC and comment votes in one run', async () => {
    const { voter, admin, authorA, authorB } = await createActors()
    await fixtures.castHandheldVotes(voter.id, authorA.id, [{ value: true }, { value: true }])
    await fixtures.castPcVotes(voter.id, authorB.id, [{ value: false }])
    const handheld = await fixtures.createHandheldReport(authorA.id)
    const pc = await fixtures.createPcReport(authorB.id)
    const comment = await handheldComment(handheld.id, authorA.id)
    const pcCommentRow = await pcComment(pc.id, authorB.id)
    await db.commentVote.create({ data: { userId: voter.id, commentId: comment.id, value: true } })
    await db.pcListingCommentVote.create({
      data: { userId: voter.id, commentId: pcCommentRow.id, value: false },
    })

    const result = await nullify(voter, admin)

    expect(result).toEqual({
      handheldVotesNullified: 2,
      pcVotesNullified: 1,
      commentVotesNullified: 1,
      pcCommentVotesNullified: 1,
      listingsRecalculated: 3,
      commentsRecalculated: 2,
      trustAdjustments: 3,
    })
  })
})

describe('restoring a user’s votes', () => {
  it('clears nullification on every vote type and recounts reports and comments', async () => {
    const { voter, admin, authorA } = await createActors()
    const [handheldId] = await fixtures.castHandheldVotes(voter.id, authorA.id, [{ value: true }])
    const [pcId] = await fixtures.castPcVotes(voter.id, authorA.id, [{ value: false }])
    const handheld = await fixtures.createHandheldReport(authorA.id)
    const pc = await fixtures.createPcReport(authorA.id)
    const comment = await handheldComment(handheld.id, authorA.id)
    const pcCommentRow = await pcComment(pc.id, authorA.id)
    await db.commentVote.create({ data: { userId: voter.id, commentId: comment.id, value: true } })
    await db.pcListingCommentVote.create({
      data: { userId: voter.id, commentId: pcCommentRow.id, value: false },
    })
    await nullify(voter, admin)

    const result = await restore(voter, admin)

    expect(result).toMatchObject({
      handheldVotesRestored: 1,
      pcVotesRestored: 1,
      commentVotesRestored: 1,
      pcCommentVotesRestored: 1,
      listingsRecalculated: 2,
      commentsRecalculated: 2,
    })
    expect(await db.vote.count({ where: { userId: voter.id, nullifiedAt: { not: null } } })).toBe(0)
    expect(
      await db.pcListingVote.count({ where: { userId: voter.id, nullifiedAt: { not: null } } }),
    ).toBe(0)
    expect(
      await db.commentVote.count({ where: { userId: voter.id, nullifiedAt: { not: null } } }),
    ).toBe(0)
    expect(
      await db.pcListingCommentVote.count({
        where: { userId: voter.id, nullifiedAt: { not: null } },
      }),
    ).toBe(0)
    const handheldReport = await db.listing.findUniqueOrThrow({ where: { id: handheldId } })
    expect(handheldReport).toMatchObject({ upvoteCount: 1, downvoteCount: 0, voteCount: 1 })
    expect(handheldReport.successRate).toBeCloseTo(calculateWilsonScore(1, 0))
    const pcReport = await db.pcListing.findUniqueOrThrow({ where: { id: pcId } })
    expect(pcReport.successRate).toBeCloseTo(calculateWilsonScore(0, 1))
    expect(pcReport).toMatchObject({
      voteCount: 1,
      upvoteCount: 0,
      downvoteCount: 1,
    })
    expect((await db.comment.findUniqueOrThrow({ where: { id: comment.id } })).score).toBe(1)
    expect(
      (await db.pcListingComment.findUniqueOrThrow({ where: { id: pcCommentRow.id } })).score,
    ).toBe(-1)
  })

  it('returns the trust that nullification took, except for own reports and own comments', async () => {
    const { voter, admin, authorA, authorB } = await createActors()
    await fixtures.castHandheldVotes(voter.id, authorA.id, [{ value: true }])
    await fixtures.castPcVotes(voter.id, authorB.id, [{ value: false }])
    await fixtures.castHandheldVotes(voter.id, voter.id, [{ value: true }])
    const report = await fixtures.createHandheldReport(authorA.id)
    const own = await handheldComment(report.id, voter.id)
    const foreign = await handheldComment(report.id, authorB.id)
    await db.commentVote.createMany({
      data: [
        { userId: voter.id, commentId: own.id, value: true },
        { userId: voter.id, commentId: foreign.id, value: true },
      ],
    })
    await nullify(voter, admin)
    expect(await trustOf(voter)).toBe(-3)

    const result = await restore(voter, admin)

    expect(result.trustAdjustments).toBe(3)
    expect(await trustOf(voter)).toBe(0)
    expect(await trustOf(authorA)).toBe(0)
    expect(await trustOf(authorB)).toBe(0)
    const entry = await auditOf(AuditAction.RESTORE_VOTES, voter)
    expect(entry).toMatchObject({ actorId: admin.id, entityType: AuditEntityType.VOTE })
    expect(entry.metadata).toMatchObject({
      reason: 'Ban lifted',
      handheldVotes: 2,
      pcVotes: 1,
      commentVotes: 2,
    })
  })

  it('leaves reports exactly as before after nullify and restore, with votes from others intact', async () => {
    const { voter, admin, authorA, authorB, other } = await createActors()
    const [handheldId] = await fixtures.castHandheldVotes(voter.id, authorA.id, [{ value: true }])
    const [pcId] = await fixtures.castPcVotes(voter.id, authorB.id, [{ value: false }])
    if (!handheldId || !pcId) throw new Error('No report was created')
    await db.vote.create({ data: { userId: other.id, listingId: handheldId, value: false } })
    await db.pcListingVote.create({ data: { userId: other.id, pcListingId: pcId, value: true } })
    const before = await Promise.all([
      trustOf(voter),
      trustOf(authorA),
      trustOf(authorB),
      trustOf(other),
    ])

    await nullify(voter, admin)
    await restore(voter, admin)

    expect(
      await Promise.all([trustOf(voter), trustOf(authorA), trustOf(authorB), trustOf(other)]),
    ).toEqual(before)
    const report = await db.listing.findUniqueOrThrow({ where: { id: handheldId } })
    expect(report).toMatchObject({ upvoteCount: 1, downvoteCount: 1, voteCount: 2 })
    expect(report.successRate).toBeCloseTo(calculateWilsonScore(1, 1))
    const pcReport = await db.pcListing.findUniqueOrThrow({ where: { id: pcId } })
    expect(pcReport).toMatchObject({ upvoteCount: 1, downvoteCount: 1, voteCount: 2 })
    expect(pcReport.successRate).toBeCloseTo(calculateWilsonScore(1, 1))
    expect(await db.vote.count({ where: { userId: voter.id, nullifiedAt: null } })).toBe(1)
    expect(await db.pcListingVote.count({ where: { userId: voter.id, nullifiedAt: null } })).toBe(1)
  })
})

describe.each(ListingType.options)('%s vote nullification and restoration', (kind) => {
  const pc = kind === 'pc'
  const castVotes = pc ? fixtures.castPcVotes : fixtures.castHandheldVotes
  const createReport = pc ? fixtures.createPcReport : fixtures.createHandheldReport
  const createComment = pc ? pcComment : handheldComment
  const nullified = pc ? 'pcVotesNullified' : 'handheldVotesNullified'
  const restored = pc ? 'pcVotesRestored' : 'handheldVotesRestored'

  function countVotes(userId: string, nullifiedAt: null | { not: null }) {
    const where = { userId, nullifiedAt }
    return pc ? db.pcListingVote.count({ where }) : db.vote.count({ where })
  }

  function voteComment(userId: string, commentId: string, value: boolean) {
    const data = { userId, commentId, value }
    return pc ? db.pcListingCommentVote.create({ data }) : db.commentVote.create({ data })
  }

  it('leaves a report without remaining votes at the neutral score', async () => {
    const { voter, admin, authorA } = await createActors()
    const [reportId] = await castVotes(voter.id, authorA.id, [{ value: true }])

    await nullify(voter, admin)

    const where = { id: reportId }
    const report = pc
      ? await db.pcListing.findUniqueOrThrow({ where })
      : await db.listing.findUniqueOrThrow({ where })
    expect(report).toMatchObject({
      upvoteCount: 0,
      downvoteCount: 0,
      voteCount: 0,
      successRate: calculateWilsonScore(0, 0),
    })
  })

  it('keeps comment votes when they are excluded', async () => {
    const { voter, admin, authorA } = await createActors()
    const report = await createReport(authorA.id)
    const comment = await createComment(report.id, authorA.id)
    await voteComment(voter.id, comment.id, true)

    const result = await nullify(voter, admin, false)

    expect(result[pc ? 'pcCommentVotesNullified' : 'commentVotesNullified']).toBe(0)
    const where = { userId: voter.id }
    const vote = pc
      ? await db.pcListingCommentVote.findFirstOrThrow({ where })
      : await db.commentVote.findFirstOrThrow({ where })
    expect(vote.nullifiedAt).toBeNull()
    expect(await trustOf(authorA)).toBe(0)
  })

  it('does not adjust trust for votes on reports without an author', async () => {
    const { voter, admin } = await createActors()
    await castVotes(voter.id, null, [{ value: true }])

    const result = await nullify(voter, admin)

    expect(result.trustAdjustments).toBe(1)
    expect(await trustOf(voter)).toBe(-1)
  })

  it('nullifies more votes than one batch holds', async () => {
    const { voter, admin, authorA } = await createActors()
    await castVotes(
      voter.id,
      authorA.id,
      Array.from({ length: 230 }, () => ({ value: true })),
    )

    const result = await nullify(voter, admin)

    expect(result[nullified]).toBe(230)
    expect(await countVotes(voter.id, null)).toBe(0)
    expect(await trustOf(voter)).toBe(-230)
    expect(await trustOf(authorA)).toBe(-460)
  })

  it('ignores votes that are already nullified', async () => {
    const { voter, admin, authorA } = await createActors()
    await castVotes(voter.id, authorA.id, [{ value: true }])
    await nullify(voter, admin)

    const second = await nullify(voter, admin)

    expect(second[nullified]).toBe(0)
    expect(await trustOf(voter)).toBe(-1)
  })

  it('leaves votes that were nullified earlier untouched', async () => {
    const { voter, admin, authorA } = await createActors()
    const [reportId] = await castVotes(voter.id, authorA.id, [{ value: true }])
    const earlier = new Date('2026-01-01T00:00:00.000Z')
    const update = { where: { userId: voter.id }, data: { nullifiedAt: earlier } }
    if (pc) await db.pcListingVote.updateMany(update)
    else await db.vote.updateMany(update)

    const result = await nullify(voter, admin)

    expect(result[nullified]).toBe(0)
    const vote = pc
      ? await db.pcListingVote.findUniqueOrThrow({
          where: { userId_pcListingId: { userId: voter.id, pcListingId: reportId } },
        })
      : await db.vote.findUniqueOrThrow({
          where: { userId_listingId: { userId: voter.id, listingId: reportId } },
        })
    expect(vote.nullifiedAt?.getTime()).toBe(earlier.getTime())
  })

  it('changes nothing when the surrounding transaction fails', async () => {
    const { voter, admin, authorA } = await createActors()
    await castVotes(voter.id, authorA.id, [{ value: true }])

    await expect(
      db.$transaction(async (tx) => {
        await nullifyUserVotes(tx, {
          userId: voter.id,
          actorId: admin.id,
          reason: 'Spam voting',
          includeCommentVotes: false,
        })
        throw new Error('rollback')
      }),
    ).rejects.toThrow('rollback')

    expect(await countVotes(voter.id, null)).toBe(1)
    expect(await trustOf(voter)).toBe(0)
    expect(await db.auditLog.count({ where: { targetUserId: voter.id } })).toBe(0)
  })

  it('does nothing for a user without nullified votes', async () => {
    const { voter, admin, authorA } = await createActors()
    await castVotes(voter.id, authorA.id, [{ value: true }])

    const result = await restore(voter, admin)

    expect(result).toEqual({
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

  it('restores more votes than one batch holds', async () => {
    const { voter, admin, authorA } = await createActors()
    await castVotes(
      voter.id,
      authorA.id,
      Array.from({ length: 230 }, () => ({ value: false })),
    )
    await nullify(voter, admin)

    const result = await restore(voter, admin)

    expect(result[restored]).toBe(230)
    expect(await countVotes(voter.id, null)).toBe(230)
    expect(await trustOf(voter)).toBe(0)
    expect(await trustOf(authorA)).toBe(0)
  })

  it('restores only the restored user’s votes and leaves other users’ nullified votes', async () => {
    const { voter, admin, authorA, other } = await createActors()
    await castVotes(voter.id, authorA.id, [{ value: true }])
    await castVotes(other.id, authorA.id, [{ value: true }])
    await nullify(voter, admin)
    await nullify(other, admin)

    const result = await restore(voter, admin)

    expect(result[restored]).toBe(1)
    expect(await countVotes(other.id, { not: null })).toBe(1)
    expect(await trustOf(other)).toBe(-1)
  })

  it.each([
    { value: true, adjustment: -2 },
    { value: false, adjustment: 1 },
  ])(
    'restores report and comment trust for a vote of $value, skipping own authorship',
    async ({ value, adjustment }) => {
      const { voter, admin, authorA, authorB } = await createActors()
      await castVotes(voter.id, voter.id, [{ value: false }])
      await castVotes(voter.id, authorA.id, [{ value }])
      const report = await createReport(authorA.id)
      const own = await createComment(report.id, voter.id)
      const other = await createComment(report.id, authorB.id)
      await voteComment(voter.id, own.id, true)
      await voteComment(voter.id, other.id, value)

      await nullify(voter, admin)
      expect(await trustOf(voter)).toBe(-2)
      expect(await trustOf(authorA)).toBe(adjustment)
      expect(await trustOf(authorB)).toBe(adjustment)

      const result = await restore(voter, admin)

      expect(result.trustAdjustments).toBe(3)
      expect(await trustOf(voter)).toBe(0)
      expect(await trustOf(authorA)).toBe(0)
      expect(await trustOf(authorB)).toBe(0)
      const entry = await auditOf(AuditAction.RESTORE_VOTES, voter)
      expect(entry.metadata).toMatchObject({
        reason: 'Ban lifted',
        [pc ? 'pcVotes' : 'handheldVotes']: 2,
        [pc ? 'pcCommentVotes' : 'commentVotes']: 2,
      })
    },
  )
})
