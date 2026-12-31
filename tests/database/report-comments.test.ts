import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { listingsRouter } from '@/server/api/routers/listings'
import { mobileListingsRouter } from '@/server/api/routers/mobile/listings'
import { mobilePcListingsRouter } from '@/server/api/routers/mobile/pcListings'
import { pcListingsRouter } from '@/server/api/routers/pcListings'
import {
  ApprovalStatus,
  AuditAction,
  NotificationEventType,
  type Prisma,
  Role,
  type User,
} from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('report-comments')
const db = fixtures.db
const TEXT = 'Runs well at 2x.'

let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>

function context(user: User | null) {
  return {
    prisma: db,
    headers: new Headers(),
    apiKey: null,
    viewerId: user?.id ?? null,
    session: user && {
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

afterAll(fixtures.cleanup)

type CommentSeed = Pick<
  Prisma.CommentUncheckedCreateInput,
  'parentId' | 'score' | 'deletedAt' | 'createdAt'
>

const COMMENT_FIELDS = {
  userId: true,
  content: true,
  isEdited: true,
  deletedAt: true,
  score: true,
}

const handheldReports = {
  createReport: async (authorId: string, status: ApprovalStatus) => {
    const [game, device] = await Promise.all([fixtures.createGame(), fixtures.createDevice()])
    const hardware = { gameId: game.id, deviceId: device.id }
    return (await fixtures.createListing(catalog, hardware, { authorId, status })).id
  },
  addComment: async (listingId: string, userId: string, seed: CommentSeed = {}) => {
    const data = { listingId, userId, content: TEXT, ...seed }
    return (await db.comment.create({ data })).id
  },
  storedComment: async (id: string) => {
    const where = { id }
    return await db.comment.findUniqueOrThrow({ where, select: COMMENT_FIELDS })
  },
  setPinned: async (id: string, pinnedCommentId: string) => {
    await db.listing.update({ where: { id }, data: { pinnedCommentId, pinnedAt: new Date() } })
  },
  pinnedCommentId: async (id: string) =>
    (await db.listing.findUniqueOrThrow({ where: { id } })).pinnedCommentId,
  countVotes: (commentId: string) => db.commentVote.count({ where: { commentId } }),
  nullifyVotes: (userId: string) =>
    db.commentVote.updateMany({ where: { userId }, data: { nullifiedAt: new Date() } }),
}

const pcReports: typeof handheldReports = {
  createReport: async (authorId, status) => {
    const [game, cpu] = await Promise.all([fixtures.createGame(), fixtures.createCpu()])
    const hardware = { gameId: game.id, cpuId: cpu.id }
    return (await fixtures.createPcListing(catalog, hardware, { authorId, status })).id
  },
  addComment: async (pcListingId, userId, seed = {}) => {
    const data = { pcListingId, userId, content: TEXT, ...seed }
    return (await db.pcListingComment.create({ data })).id
  },
  storedComment: async (id) => {
    const where = { id }
    return await db.pcListingComment.findUniqueOrThrow({ where, select: COMMENT_FIELDS })
  },
  setPinned: async (id, pinnedCommentId) => {
    await db.pcListing.update({ where: { id }, data: { pinnedCommentId, pinnedAt: new Date() } })
  },
  pinnedCommentId: async (id) =>
    (await db.pcListing.findUniqueOrThrow({ where: { id } })).pinnedCommentId,
  countVotes: (commentId) => db.pcListingCommentVote.count({ where: { commentId } }),
  nullifyVotes: (userId) =>
    db.pcListingCommentVote.updateMany({ where: { userId }, data: { nullifiedAt: new Date() } }),
}

interface ThreadNode {
  id: string
  content: string
  replies?: ThreadNode[]
}

function flatten(nodes: ThreadNode[]): ThreadNode[] {
  return nodes.flatMap((node) => [node, ...flatten(node.replies ?? [])])
}

const web = (user: User | null) => listingsRouter.createCaller(context(user))
const webPc = (user: User | null) => pcListingsRouter.createCaller(context(user))
const mobile = (user: User | null) => mobileListingsRouter.createCaller(context(user))
const mobilePc = (user: User | null) => mobilePcListingsRouter.createCaller(context(user))

const endpoints = [
  {
    name: 'website, handheld',
    reports: handheldReports,
    caller: web,
    create: (user: User, reportId: string, content: string, parentId?: string) =>
      web(user).createComment({ reportId, content, parentId }),
    thread: async (viewer: User | null, reportId: string) => {
      const thread = await web(viewer).getComments({ reportId })
      return { ...thread, comments: flatten(thread.comments) }
    },
  },
  {
    name: 'mobile API, handheld',
    reports: handheldReports,
    caller: mobile,
    create: (user: User, listingId: string, content: string, parentId?: string) =>
      mobile(user).createComment({ listingId, content, parentId }),
    thread: (viewer: User | null, listingId: string) => mobile(viewer).comments({ listingId }),
  },
  {
    name: 'website, PC',
    reports: pcReports,
    caller: webPc,
    create: (user: User, reportId: string, content: string, parentId?: string) =>
      webPc(user).createComment({ reportId, content, parentId }),
    thread: async (viewer: User | null, reportId: string) => {
      const thread = await webPc(viewer).getComments({ reportId })
      return { ...thread, comments: flatten(thread.comments) }
    },
  },
  {
    name: 'mobile API, PC',
    reports: pcReports,
    caller: mobilePc,
    create: (user: User, pcListingId: string, content: string, parentId?: string) =>
      mobilePc(user).createComment({ pcListingId, content, parentId }),
    thread: (viewer: User | null, pcListingId: string) =>
      mobilePc(viewer).comments({ pcListingId }),
  },
]

async function createUsers() {
  const [author, alice, bob, moderator] = await Promise.all([
    fixtures.createUser(),
    fixtures.createUser(),
    fixtures.createUser(),
    fixtures.createUser({ role: Role.MODERATOR }),
  ])
  return { author, alice, bob, moderator }
}

function ban(userId: string) {
  return db.userBan.create({ data: { userId, reason: 'Spam' } })
}

function block(blockerId: string, blockedId: string) {
  return db.userBlock.create({ data: { blockerId, blockedId } })
}

function textOfLength(length: number) {
  const settings = Array.from({ length }, (_, index) => `Setting ${index} runs well.`)
  return `${settings.join(' ').slice(0, length - 1)}.`
}

describe.each(endpoints)('report comments: $name', ({ reports, caller, create, thread }) => {
  async function scene(status: ApprovalStatus = ApprovalStatus.APPROVED) {
    const users = await createUsers()
    return { ...users, reportId: await reports.createReport(users.author.id, status) }
  }

  async function threadIds(viewer: User | null, reportId: string) {
    return (await thread(viewer, reportId)).comments.map((comment) => comment.id)
  }

  describe('create', () => {
    it('stores a trimmed comment and records it for notifications', async () => {
      const { alice, reportId } = await scene()

      const created = await create(alice, reportId, `  ${TEXT}  `)

      expect(created).toMatchObject({ content: TEXT, user: { id: alice.id } })
      expect(await reports.storedComment(created.id)).toMatchObject({
        userId: alice.id,
        content: TEXT,
      })
      const events = await db.notificationEvent.findMany({ where: { subjectId: reportId } })
      expect(events).toEqual([
        expect.objectContaining({
          type: NotificationEventType.LISTING_COMMENTED,
          actorId: alice.id,
          params: { commentId: created.id },
        }),
      ])
    })

    it('stores a reply below its parent', async () => {
      const { alice, bob, reportId } = await scene()
      const parentId = await reports.addComment(reportId, bob.id)

      const { id } = await create(alice, reportId, TEXT, parentId)

      const { comments } = await thread(alice, reportId)
      expect(comments.find((comment) => comment.id === id)).toMatchObject({ parentId })
    })

    it('refuses a reply to a comment of another report', async () => {
      const { alice, author, bob, reportId } = await scene()
      const otherReportId = await reports.createReport(author.id, ApprovalStatus.APPROVED)
      const parentId = await reports.addComment(reportId, bob.id)

      await expect(create(alice, otherReportId, TEXT, parentId)).rejects.toThrow(
        'Parent comment not found',
      )
    })

    it('refuses a reply anywhere below a comment of a block partner', async () => {
      const { alice, author, bob, reportId } = await scene()
      const rootId = await reports.addComment(reportId, bob.id)
      const replyId = await reports.addComment(reportId, author.id, { parentId: rootId })
      await block(bob.id, alice.id)

      await expect(create(alice, reportId, TEXT, replyId)).rejects.toThrow(
        'Cannot interact with this user',
      )
    })

    it('lets anyone comment on a pending report, which is public by link', async () => {
      const { alice, author, moderator, reportId } = await scene(ApprovalStatus.PENDING)

      for (const user of [alice, author, moderator]) {
        await expect(create(user, reportId, TEXT)).resolves.toMatchObject({ content: TEXT })
      }
    })

    it('lets only moderators comment on a rejected report', async () => {
      const { alice, author, moderator, reportId } = await scene(ApprovalStatus.REJECTED)

      for (const user of [alice, author]) {
        await expect(create(user, reportId, TEXT)).rejects.toMatchObject({ code: 'NOT_FOUND' })
      }
      await expect(create(moderator, reportId, TEXT)).resolves.toMatchObject({ content: TEXT })
    })

    it('lets only moderators comment on a report whose author is banned', async () => {
      const { alice, author, moderator, reportId } = await scene()
      await ban(author.id)

      await expect(create(alice, reportId, TEXT)).rejects.toMatchObject({ code: 'NOT_FOUND' })
      await expect(create(moderator, reportId, TEXT)).resolves.toMatchObject({ content: TEXT })
    })

    it('refuses a comment on a report that does not exist', async () => {
      const { alice } = await createUsers()

      await expect(create(alice, crypto.randomUUID(), TEXT)).rejects.toMatchObject({
        code: 'NOT_FOUND',
      })
    })
  })

  describe('edit and delete', () => {
    it.each(['alice', 'moderator'] as const)('marks a comment edited by %s', async (editor) => {
      const { reportId, ...users } = await scene()
      const commentId = await reports.addComment(reportId, users.alice.id)

      await caller(users[editor]).updateComment({ commentId, content: 'Runs at 30 FPS.' })

      expect(await reports.storedComment(commentId)).toMatchObject({
        content: 'Runs at 30 FPS.',
        isEdited: true,
      })
    })

    it('refuses changes by another user', async () => {
      const { alice, bob, reportId } = await scene()
      const commentId = await reports.addComment(reportId, alice.id)

      await expect(caller(bob).updateComment({ commentId, content: TEXT })).rejects.toThrow(
        'permission to edit this comment',
      )
      await expect(caller(bob).deleteComment({ commentId })).rejects.toThrow(
        'permission to delete this comment',
      )
    })

    it('keeps a deleted comment, unpins it and records that', async () => {
      const { alice, reportId } = await scene()
      const commentId = await reports.addComment(reportId, alice.id)
      await reports.setPinned(reportId, commentId)

      await expect(caller(alice).deleteComment({ commentId })).resolves.toEqual({ id: commentId })

      expect((await reports.storedComment(commentId)).deletedAt).toBeInstanceOf(Date)
      expect(await reports.pinnedCommentId(reportId)).toBeNull()
      expect(await db.auditLog.findMany({ where: { entityId: commentId } })).toEqual([
        expect.objectContaining({ action: AuditAction.UNPIN, actorId: alice.id }),
      ])
    })

    it('refuses to change a deleted comment', async () => {
      const { alice, reportId } = await scene()
      const commentId = await reports.addComment(reportId, alice.id, { deletedAt: new Date() })

      await expect(caller(alice).updateComment({ commentId, content: TEXT })).rejects.toThrow(
        'Cannot edit a deleted comment',
      )
      await expect(caller(alice).deleteComment({ commentId })).rejects.toThrow(
        'Comment is already deleted',
      )
    })
  })

  describe('thread', () => {
    it('hides the text of deleted comments that still have replies', async () => {
      const { alice, bob, reportId } = await scene()
      const rootId = await reports.addComment(reportId, alice.id, { deletedAt: new Date() })
      const replyId = await reports.addComment(reportId, bob.id, { parentId: rootId })

      const { comments } = await thread(null, reportId)

      expect(comments.map(({ id, content }) => [id, content])).toEqual([
        [rootId, ''],
        [replyId, TEXT],
      ])
    })

    it('drops the replies below a comment of someone the viewer blocked', async () => {
      const { alice, author, bob, moderator, reportId } = await scene()
      const rootId = await reports.addComment(reportId, author.id)
      const replyId = await reports.addComment(reportId, bob.id, { parentId: rootId })
      const deepId = await reports.addComment(reportId, alice.id, { parentId: replyId })
      await block(moderator.id, bob.id)

      expect(await threadIds(moderator, reportId)).toEqual([rootId])
      expect((await threadIds(author, reportId)).sort()).toEqual([rootId, replyId, deepId].sort())
    })

    it('shows comments of banned users only to moderators', async () => {
      const { alice, bob, moderator, reportId } = await scene()
      const commentId = await reports.addComment(reportId, bob.id)
      await ban(bob.id)

      expect(await threadIds(alice, reportId)).toEqual([])
      expect(await threadIds(moderator, reportId)).toEqual([commentId])
    })

    it('shows the thread of a pending report to anyone with the link', async () => {
      const { alice, author, moderator, reportId } = await scene(ApprovalStatus.PENDING)
      const commentId = await reports.addComment(reportId, author.id)

      for (const viewer of [null, alice, author, moderator]) {
        expect(await threadIds(viewer, reportId)).toEqual([commentId])
      }
    })

    it('refuses the thread to a viewer who blocked the report author', async () => {
      const { alice, author, reportId } = await scene()
      await block(alice.id, author.id)

      await expect(thread(alice, reportId)).rejects.toThrow(
        'You blocked the author of this Compatibility Report',
      )
    })

    it('returns the pinned comment and the vote of the viewer', async () => {
      const { alice, bob, reportId } = await scene()
      const commentId = await reports.addComment(reportId, bob.id)
      await reports.setPinned(reportId, commentId)
      await caller(alice).voteComment({ commentId, value: true })

      const own = (await thread(alice, reportId)).pinnedComment?.comment
      const others = (await thread(bob, reportId)).pinnedComment?.comment

      expect(own).toMatchObject({ id: commentId, userVote: true })
      expect(others).toMatchObject({ id: commentId, userVote: null })
    })
  })

  describe('vote', () => {
    it('adds, flips and removes a vote, keeping the score in step', async () => {
      const { alice, bob, reportId } = await scene()
      const commentId = await reports.addComment(reportId, bob.id, { score: 4 })
      const vote = (value: boolean | null) => caller(alice).voteComment({ commentId, value })

      await expect(vote(true)).resolves.toEqual({ userVote: true, score: 5 })
      await expect(vote(false)).resolves.toEqual({ userVote: false, score: 3 })
      await expect(vote(false)).resolves.toEqual({ userVote: null, score: 4 })
      await expect(vote(null)).resolves.toEqual({ userVote: null, score: 4 })

      expect((await reports.storedComment(commentId)).score).toBe(4)
      expect(await reports.countVotes(commentId)).toBe(0)
      expect(await db.notificationEvent.findMany({ where: { subjectId: commentId } })).toEqual([
        expect.objectContaining({
          type: NotificationEventType.COMMENT_VOTED,
          actorId: alice.id,
          params: { value: true },
        }),
      ])
    })

    it('treats a comment on a report the voter may not open as missing', async () => {
      const { alice, bob, reportId } = await scene(ApprovalStatus.REJECTED)
      const commentId = await reports.addComment(reportId, bob.id)

      await expect(caller(alice).voteComment({ commentId, value: true })).rejects.toMatchObject({
        code: 'NOT_FOUND',
      })
      expect(await reports.countVotes(commentId)).toBe(0)
    })

    it('refuses a banned voter', async () => {
      const { alice, bob, reportId } = await scene()
      const commentId = await reports.addComment(reportId, bob.id)
      await ban(alice.id)

      await expect(caller(alice).voteComment({ commentId, value: true })).rejects.toMatchObject({
        code: 'FORBIDDEN',
      })
      expect(await reports.countVotes(commentId)).toBe(0)
    })

    it('refuses a new vote between block partners but lets an old vote be removed', async () => {
      const { alice, bob, reportId } = await scene()
      const commentId = await reports.addComment(reportId, bob.id)
      const vote = (value: boolean | null) => caller(alice).voteComment({ commentId, value })
      await vote(true)
      await block(bob.id, alice.id)

      await expect(vote(false)).rejects.toThrow('Cannot interact with this user')
      await expect(vote(null)).resolves.toEqual({ userVote: null, score: 0 })
    })

    it('refuses to change a nullified vote', async () => {
      const { alice, bob, reportId } = await scene()
      const commentId = await reports.addComment(reportId, bob.id)
      const vote = (value: boolean) => caller(alice).voteComment({ commentId, value })
      await vote(true)
      await reports.nullifyVotes(alice.id)

      await expect(vote(false)).rejects.toMatchObject({ code: 'FORBIDDEN' })
      await expect(vote(true)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    })
  })

  it('accepts 2,000 characters and refuses more, for new and edited comments', async () => {
    const { alice, reportId } = await scene()
    const edit = (commentId: string, content: string) =>
      caller(alice).updateComment({ commentId, content })
    const longest = textOfLength(2000)
    const tooLong = textOfLength(2001)

    await expect(create(alice, reportId, tooLong)).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    })
    const comment = await create(alice, reportId, longest)
    expect(comment.content).toBe(longest)

    await expect(edit(comment.id, tooLong)).rejects.toMatchObject({
      code: 'BAD_REQUEST',
    })
    const edited = longest.replace('Setting', 'Profile')
    await expect(edit(comment.id, edited)).resolves.toMatchObject({
      content: edited,
    })
  })
})

describe.each([
  { name: 'handheld', reports: handheldReports, caller: web },
  { name: 'PC', reports: pcReports, caller: webPc },
])('website $name comment pins and paging', ({ reports, caller }) => {
  async function scene() {
    const users = await createUsers()
    const reportId = await reports.createReport(users.author.id, ApprovalStatus.APPROVED)
    const older = await reports.addComment(reportId, users.alice.id, {
      score: 1,
      createdAt: new Date('2026-12-01T10:00:00Z'),
    })
    const newer = await reports.addComment(reportId, users.bob.id, {
      score: 5,
      createdAt: new Date('2026-12-01T11:00:00Z'),
    })
    return { ...users, reportId, older, newer }
  }

  it('lets moderators and verified developers of the emulator pin', async () => {
    const { moderator, reportId, older, newer } = await scene()
    const developer = await fixtures.createUser({ role: Role.DEVELOPER })
    await db.verifiedDeveloper.create({
      data: { userId: developer.id, emulatorId: catalog.emulator.id, verifiedBy: moderator.id },
    })

    await caller(moderator).pinComment({ reportId, commentId: older })
    expect(await reports.pinnedCommentId(reportId)).toBe(older)
    await caller(developer).pinComment({ reportId, commentId: newer, replaceExisting: true })
    expect(await reports.pinnedCommentId(reportId)).toBe(newer)

    expect(await db.auditLog.findMany({ where: { entityId: newer } })).toEqual([
      expect.objectContaining({ action: AuditAction.PIN, actorId: developer.id }),
    ])
  })

  it('refuses pins by users and unverified developers', async () => {
    const { alice, reportId, older } = await scene()
    const developer = await fixtures.createUser({ role: Role.DEVELOPER })

    for (const user of [alice, developer]) {
      await expect(caller(user).pinComment({ reportId, commentId: older })).rejects.toThrow(
        'permission to pin this comment',
      )
    }
    expect(await reports.pinnedCommentId(reportId)).toBeNull()
  })

  it('keeps the pinned comment unless asked to replace it, and unpins', async () => {
    const { moderator, reportId, older, newer } = await scene()
    await caller(moderator).pinComment({ reportId, commentId: older })

    await expect(caller(moderator).pinComment({ reportId, commentId: newer })).rejects.toThrow(
      'already pinned',
    )
    expect(await reports.pinnedCommentId(reportId)).toBe(older)
    await expect(caller(moderator).unpinComment({ reportId })).resolves.toEqual({ success: true })
    expect(await reports.pinnedCommentId(reportId)).toBeNull()
    await expect(caller(moderator).unpinComment({ reportId })).rejects.toThrow('no pinned comment')
  })

  it('pages top-level comments in the chosen order', async () => {
    const { reportId, older, newer } = await scene()
    const page = (input: { sortBy: 'oldest' | 'popular'; limit?: number; offset?: number }) =>
      caller(null).getComments({ reportId, ...input })

    const first = await page({ sortBy: 'popular', limit: 1 })
    expect(first.comments.map((comment) => comment.id)).toEqual([newer])
    expect(first).toMatchObject({ total: 2, hasMore: true })

    const second = await page({ sortBy: 'popular', limit: 1, offset: 1 })
    expect(second.comments.map((comment) => comment.id)).toEqual([older])
    expect(second.hasMore).toBe(false)

    const all = await page({ sortBy: 'oldest' })
    expect(all.comments.map((comment) => comment.id)).toEqual([older, newer])
  })
})

it("maps each comment the app asks for to the caller's vote", async () => {
  const { alice, author, bob } = await createUsers()
  const reportId = await handheldReports.createReport(author.id, ApprovalStatus.APPROVED)
  const [voted, other] = await Promise.all([
    handheldReports.addComment(reportId, bob.id),
    handheldReports.addComment(reportId, bob.id),
  ])
  await mobile(alice).voteComment({ commentId: voted, value: false })
  await mobile(author).voteComment({ commentId: other, value: true })

  await expect(mobile(alice).getUserCommentVotes({ commentIds: [voted, other] })).resolves.toEqual({
    [voted]: false,
    [other]: null,
  })
})
