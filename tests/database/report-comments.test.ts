import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { listingsRouter } from '@/server/api/routers/listings'
import { pcListingsRouter } from '@/server/api/routers/pcListings'
import { ApprovalStatus, Role, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('report-comments')
const db = fixtures.db
const reportIds: string[] = []

let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>

function context(user: User) {
  return {
    prisma: db,
    headers: new Headers(),
    session: {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        permissions: [],
        showNsfw: false,
      },
    },
  }
}

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
})

afterAll(async () => {
  await db.notificationEvent.deleteMany({ where: { subjectId: { in: reportIds } } })
  await fixtures.cleanup()
})

const kinds = [
  {
    kind: 'handheld',
    createReport: async (authorId: string, status: ApprovalStatus) => {
      const [game, device] = await Promise.all([fixtures.createGame(), fixtures.createDevice()])
      const report = await fixtures.createListing(
        catalog,
        { gameId: game.id, deviceId: device.id },
        { authorId, status },
      )
      reportIds.push(report.id)
      return report.id
    },
    comment: (user: User, reportId: string) =>
      listingsRouter
        .createCaller(context(user))
        .createComment({ listingId: reportId, content: 'Runs well at 2x.' }),
    voteComment: (user: User, commentId: string, value: boolean) =>
      listingsRouter.createCaller(context(user)).voteComment({ commentId, value }),
    nullifyVotes: (userId: string) =>
      db.commentVote.updateMany({ where: { userId }, data: { nullifiedAt: new Date() } }),
  },
  {
    kind: 'pc',
    createReport: async (authorId: string, status: ApprovalStatus) => {
      const [game, cpu] = await Promise.all([fixtures.createGame(), fixtures.createCpu()])
      const report = await fixtures.createPcListing(
        catalog,
        { gameId: game.id, cpuId: cpu.id },
        { authorId, status },
      )
      reportIds.push(report.id)
      return report.id
    },
    comment: (user: User, reportId: string) =>
      pcListingsRouter
        .createCaller(context(user))
        .createComment({ pcListingId: reportId, content: 'Runs well at 2x.' }),
    voteComment: (user: User, commentId: string, value: boolean) =>
      pcListingsRouter.createCaller(context(user)).voteComment({ commentId, value }),
    nullifyVotes: (userId: string) =>
      db.pcListingCommentVote.updateMany({ where: { userId }, data: { nullifiedAt: new Date() } }),
  },
]

describe.each(kinds)('$kind report comments', (kind) => {
  it('adds a comment to an approved report', async () => {
    const [author, commenter] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const reportId = await kind.createReport(author.id, ApprovalStatus.APPROVED)

    await expect(kind.comment(commenter, reportId)).resolves.toMatchObject({
      content: 'Runs well at 2x.',
    })
  })

  it('accepts a comment on someone else’s pending report, which is public by link', async () => {
    const [author, commenter] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const reportId = await kind.createReport(author.id, ApprovalStatus.PENDING)

    await expect(kind.comment(commenter, reportId)).resolves.toMatchObject({
      content: 'Runs well at 2x.',
    })
  })

  it('refuses a comment on someone else’s rejected report', async () => {
    const [author, commenter] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const reportId = await kind.createReport(author.id, ApprovalStatus.REJECTED)

    await expect(kind.comment(commenter, reportId)).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('refuses a comment on a report whose author is banned, as if it did not exist', async () => {
    const [author, commenter] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const reportId = await kind.createReport(author.id, ApprovalStatus.APPROVED)
    await db.userBan.create({ data: { userId: author.id, reason: 'Spam' } })

    await expect(kind.comment(commenter, reportId)).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('lets moderators comment on a report whose author is banned', async () => {
    const [author, moderator] = await Promise.all([
      fixtures.createUser(),
      fixtures.createUser({ role: Role.MODERATOR }),
    ])
    const reportId = await kind.createReport(author.id, ApprovalStatus.APPROVED)
    await db.userBan.create({ data: { userId: author.id, reason: 'Spam' } })

    await expect(kind.comment(moderator, reportId)).resolves.toMatchObject({
      content: 'Runs well at 2x.',
    })
  })

  it('refuses to change a nullified comment vote', async () => {
    const [author, commenter, voter] = await Promise.all([
      fixtures.createUser(),
      fixtures.createUser(),
      fixtures.createUser(),
    ])
    const reportId = await kind.createReport(author.id, ApprovalStatus.APPROVED)
    const comment = await kind.comment(commenter, reportId)
    await kind.voteComment(voter, comment.id, true)
    await kind.nullifyVotes(voter.id)

    await expect(kind.voteComment(voter, comment.id, false)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    await expect(kind.voteComment(voter, comment.id, true)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
  })
})
