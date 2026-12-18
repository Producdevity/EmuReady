import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CHAR_LIMITS } from '@/data/constants'
import { handleCommentVoteTrustEffects } from '@/features/reports/server/vote-trust-effects'
import { prisma } from '@/server/db'
import {
  recordCommentCreated,
  recordCommentVoted,
} from '@/server/notifications/events/comment-events'
import { logAudit } from '@/server/services/audit.service'
import { checkSpamContent } from '@/server/utils/spam-check'
import { ApprovalStatus, AuditAction, Role } from '@orm'
import { listingsRouter } from './listings'
import { mobileListingsRouter } from './mobile/listings'
import { mobilePcListingsRouter } from './mobile/pcListings'
import { pcListingsRouter } from './pcListings'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))
vi.mock('@/server/utils/spam-check', () => ({ checkSpamContent: vi.fn() }))
vi.mock('@/server/services/audit.service', () => ({ logAudit: vi.fn() }))
vi.mock('@/features/reports/server/vote-trust-effects', () => ({
  handleCommentVoteTrustEffects: vi.fn(),
  handleListingVoteTrustEffects: vi.fn(),
}))
vi.mock('@/server/notifications/events/comment-events', () => ({
  recordCommentCreated: vi.fn(),
  recordCommentVoted: vi.fn(),
}))

const fixtures = vi.hoisted(() => ({
  REPORT_ID: '00000000-0000-4000-a000-000000000001',
  OTHER_REPORT_ID: '00000000-0000-4000-a000-000000000002',
  EMULATOR_ID: '00000000-0000-4000-a000-000000000003',
  AUTHOR_ID: '00000000-0000-4000-a000-000000000010',
  ALICE_ID: '00000000-0000-4000-a000-000000000011',
  BOB_ID: '00000000-0000-4000-a000-000000000012',
  MODERATOR_ID: '00000000-0000-4000-a000-000000000013',
  DEVELOPER_ID: '00000000-0000-4000-a000-000000000014',
}))

type Row = Record<string, unknown>

const state = vi.hoisted(() => ({
  users: new Map<string, Row>(),
  bannedUserIds: new Set<string>(),
  blocks: [] as { blockerId: string; blockedId: string }[],
  verifiedDevelopers: [] as { userId: string; emulatorId: string }[],
  reports: { handheld: new Map<string, Row>(), pc: new Map<string, Row>() },
  comments: { handheld: new Map<string, Row>(), pc: new Map<string, Row>() },
  votes: { handheld: new Map<string, Row>(), pc: new Map<string, Row>() },
  nextId: 100,
}))

const db = vi.hoisted(() => {
  type Kind = 'handheld' | 'pc'
  type Where = Record<string, unknown>
  const reportKey = { handheld: 'listingId', pc: 'pcListingId' } as const

  function matches(value: unknown, condition: unknown): boolean {
    if (condition && typeof condition === 'object' && 'in' in condition) {
      return (condition as { in: unknown[] }).in.includes(value)
    }
    return value === condition
  }

  function blockMatches(block: Row, where: Where): boolean {
    if (Array.isArray(where.OR))
      return where.OR.some((clause: Where) => blockMatches(block, clause))
    return ['blockerId', 'blockedId'].every(
      (field) => !(field in where) || matches(block[field], where[field]),
    )
  }

  // Evaluates the subset of Prisma filters that reportDetailWhere produces.
  function reportMatches(report: Row, where: Where): boolean {
    return Object.entries(where).every(([key, condition]) => {
      if (key === 'AND') return (condition as Where[]).every((part) => reportMatches(report, part))
      if (key === 'OR') return (condition as Where[]).some((part) => reportMatches(report, part))
      if (key === 'emulator') {
        const { userId } = (condition as { verifiedDevelopers: { some: { userId: string } } })
          .verifiedDevelopers.some
        return state.verifiedDevelopers.some(
          (entry) => entry.userId === userId && entry.emulatorId === report.emulatorId,
        )
      }
      if (key === 'author') return authorMatches(report.authorId as string, condition as Where)
      return matches(report[key], condition)
    })
  }

  function authorMatches(authorId: string, where: Where): boolean {
    if (Array.isArray(where.OR))
      return where.OR.some((clause: Where) => authorMatches(authorId, clause))
    if ('id' in where) return where.id === authorId
    if ('userBans' in where) return !state.bannedUserIds.has(authorId)
    throw new Error(`Unsupported author filter: ${JSON.stringify(where)}`)
  }

  function withUser(comment: Row) {
    const user = state.users.get(comment.userId as string)
    return { ...comment, user: user && { ...user } }
  }

  function newId() {
    state.nextId += 1
    return `00000000-0000-4000-a000-${String(state.nextId).padStart(12, '0')}`
  }

  function reports(kind: Kind) {
    const rows = state.reports[kind]
    function view(row: Row | undefined) {
      if (!row) return null
      const pinnedBy = row.pinnedByUserId ? state.users.get(row.pinnedByUserId as string) : null
      return { ...row, pinnedByUser: pinnedBy ?? null }
    }
    return {
      findUnique: vi.fn(async (args: { where: { id: string } }) => view(rows.get(args.where.id))),
      findFirst: vi.fn(async (args: { where: Where }) => {
        const row = [...rows.values()].find((candidate) => reportMatches(candidate, args.where))
        return view(row)
      }),
      update: vi.fn(async (args: { where: { id: string }; data: Row }) => {
        const row = { ...rows.get(args.where.id), ...args.data }
        rows.set(args.where.id, row)
        return view(row)
      }),
      updateMany: vi.fn(async (args: { where: { pinnedCommentId: string }; data: Row }) => {
        let count = 0
        for (const [id, row] of rows) {
          if (row.pinnedCommentId !== args.where.pinnedCommentId) continue
          rows.set(id, { ...row, ...args.data })
          count += 1
        }
        return { count }
      }),
    }
  }

  function comments(kind: Kind) {
    const rows = state.comments[kind]
    return {
      findUnique: vi.fn(async (args: { where: { id: string } }) => {
        const row = rows.get(args.where.id)
        return row ? withUser(row) : null
      }),
      findMany: vi.fn(async (args: { where: Where }) =>
        [...rows.values()]
          .filter((row) => row[reportKey[kind]] === args.where[reportKey[kind]])
          .filter((row) => !args.where.user || !state.bannedUserIds.has(row.userId as string))
          .map(withUser),
      ),
      create: vi.fn(async (args: { data: Row }) => {
        const row = {
          id: newId(),
          parentId: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
          isEdited: false,
          score: 0,
          ...args.data,
        }
        rows.set(row.id, row)
        return withUser(row)
      }),
      update: vi.fn(async (args: { where: { id: string }; data: Row }) => {
        const current = rows.get(args.where.id)
        if (!current) throw new Error('missing comment')
        const score = args.data.score as { increment: number } | undefined
        const row = {
          ...current,
          ...args.data,
          score: score ? (current.score as number) + score.increment : current.score,
        }
        rows.set(args.where.id, row)
        return withUser(row)
      }),
    }
  }

  function votes(kind: Kind) {
    const rows = state.votes[kind]
    const key = (where: { userId_commentId: { userId: string; commentId: string } }) =>
      `${where.userId_commentId.userId}:${where.userId_commentId.commentId}`
    return {
      findUnique: vi.fn(
        async (args: { where: { userId_commentId: { userId: string; commentId: string } } }) =>
          rows.get(key(args.where)) ?? null,
      ),
      findMany: vi.fn(
        async (args: {
          where: { userId: string; comment?: Where; commentId?: { in: string[] } }
        }) =>
          [...rows.values()].filter((vote) => {
            if (vote.userId !== args.where.userId) return false
            if (args.where.commentId)
              return args.where.commentId.in.includes(vote.commentId as string)
            const comment = state.comments[kind].get(vote.commentId as string)
            return comment?.[reportKey[kind]] === args.where.comment?.[reportKey[kind]]
          }),
      ),
      create: vi.fn(
        async (args: { data: { userId: string; commentId: string; value: boolean } }) => {
          rows.set(`${args.data.userId}:${args.data.commentId}`, args.data)
          return args.data
        },
      ),
      update: vi.fn(async (args: { where: never; data: Row }) => {
        const vote = { ...rows.get(key(args.where)), ...args.data }
        rows.set(key(args.where), vote)
        return vote
      }),
      delete: vi.fn(async (args: { where: never }) => {
        rows.delete(key(args.where))
      }),
    }
  }

  const client = {
    user: {
      findUnique: vi.fn(
        async (args: { where: { id: string } }) => state.users.get(args.where.id) ?? null,
      ),
    },
    userBan: {
      findFirst: vi.fn(async (args: { where: { userId: string } }) =>
        state.bannedUserIds.has(args.where.userId) ? { id: 'ban' } : null,
      ),
    },
    userBlock: {
      findMany: vi.fn(async (args: { where: Where }) =>
        state.blocks.filter((block) => blockMatches(block, args.where)),
      ),
      findFirst: vi.fn(
        async (args: { where: Where }) =>
          state.blocks.find((block) => blockMatches(block, args.where)) ?? null,
      ),
    },
    verifiedDeveloper: {
      findUnique: vi.fn(
        async (args: { where: { userId_emulatorId: { userId: string; emulatorId: string } } }) =>
          state.verifiedDevelopers.find(
            ({ userId, emulatorId }) =>
              userId === args.where.userId_emulatorId.userId &&
              emulatorId === args.where.userId_emulatorId.emulatorId,
          ) ?? null,
      ),
    },
    listing: reports('handheld'),
    pcListing: reports('pc'),
    comment: comments('handheld'),
    pcListingComment: comments('pc'),
    commentVote: votes('handheld'),
    pcListingCommentVote: votes('pc'),
  }
  return {
    ...client,
    $transaction: async <T>(operation: (tx: typeof client) => Promise<T>) => operation(client),
  }
})
vi.mock('@/server/db', () => ({ prisma: db }))

type ReportType = 'handheld' | 'pc'
type Client = 'web' | 'mobile'

interface Actor {
  id: string
  role: Role
}

const author: Actor = { id: fixtures.AUTHOR_ID, role: Role.USER }
const alice: Actor = { id: fixtures.ALICE_ID, role: Role.USER }
const bob: Actor = { id: fixtures.BOB_ID, role: Role.USER }
const moderator: Actor = { id: fixtures.MODERATOR_ID, role: Role.MODERATOR }
const developer: Actor = { id: fixtures.DEVELOPER_ID, role: Role.DEVELOPER }

function context(actor: Actor | null) {
  return {
    prisma,
    headers: new Headers(),
    session: actor
      ? {
          user: {
            id: actor.id,
            role: actor.role,
            name: 'Actor',
            email: 'actor@example.com',
            permissions: [],
            showNsfw: false,
          },
        }
      : null,
    viewerId: actor?.id ?? null,
    apiKey: null,
  }
}

interface ThreadNode {
  id: string
  content: string
  userVote: boolean | null
  replies?: ThreadNode[]
}

function flatten(nodes: ThreadNode[]): ThreadNode[] {
  return nodes.flatMap((node) => [node, ...flatten(node.replies ?? [])])
}

function client(kind: Client, reportType: ReportType) {
  const reportKey = reportType === 'handheld' ? 'listingId' : 'pcListingId'
  const ref = { [reportKey]: fixtures.REPORT_ID } as { listingId: string } & { pcListingId: string }

  return {
    create: (actor: Actor, input: { content: string; parentId?: string; reportId?: string }) => {
      const target = input.reportId ? ({ [reportKey]: input.reportId } as typeof ref) : ref
      const body = { ...target, content: input.content, parentId: input.parentId }
      if (kind === 'web') {
        return reportType === 'handheld'
          ? listingsRouter.createCaller(context(actor)).createComment(body)
          : pcListingsRouter.createCaller(context(actor)).createComment(body)
      }
      return reportType === 'handheld'
        ? mobileListingsRouter.createCaller(context(actor)).createComment(body)
        : mobilePcListingsRouter.createCaller(context(actor)).createComment(body)
    },
    edit: (actor: Actor, commentId: string, content: string) => {
      if (kind === 'web') {
        return reportType === 'handheld'
          ? listingsRouter.createCaller(context(actor)).editComment({ commentId, content })
          : pcListingsRouter.createCaller(context(actor)).updateComment({ commentId, content })
      }
      return reportType === 'handheld'
        ? mobileListingsRouter.createCaller(context(actor)).updateComment({ commentId, content })
        : mobilePcListingsRouter.createCaller(context(actor)).updateComment({ commentId, content })
    },
    remove: (actor: Actor, commentId: string) => {
      const caller =
        kind === 'web'
          ? reportType === 'handheld'
            ? listingsRouter.createCaller(context(actor))
            : pcListingsRouter.createCaller(context(actor))
          : reportType === 'handheld'
            ? mobileListingsRouter.createCaller(context(actor))
            : mobilePcListingsRouter.createCaller(context(actor))
      return caller.deleteComment({ commentId })
    },
    vote: (actor: Actor, commentId: string, value: boolean | null) => {
      const caller =
        kind === 'web'
          ? reportType === 'handheld'
            ? listingsRouter.createCaller(context(actor))
            : pcListingsRouter.createCaller(context(actor))
          : reportType === 'handheld'
            ? mobileListingsRouter.createCaller(context(actor))
            : mobilePcListingsRouter.createCaller(context(actor))
      return caller.voteComment({ commentId, value })
    },
    thread: async (
      viewer: Actor | null,
    ): Promise<{ comments: ThreadNode[]; pinnedId: string | null }> => {
      if (kind === 'web') {
        const thread =
          reportType === 'handheld'
            ? await listingsRouter.createCaller(context(viewer)).getSortedComments(ref)
            : await pcListingsRouter.createCaller(context(viewer)).getComments(ref)
        return {
          comments: flatten(thread.comments),
          pinnedId: thread.pinnedComment?.comment.id ?? null,
        }
      }
      const thread =
        reportType === 'handheld'
          ? await mobileListingsRouter.createCaller(context(viewer)).comments(ref)
          : await mobilePcListingsRouter.createCaller(context(viewer)).comments(ref)
      return {
        comments: thread.comments,
        pinnedId: thread.pinnedComment?.comment.id ?? null,
      }
    },
  }
}

function seedUsers() {
  for (const [actor, name] of [
    [author, 'author'],
    [alice, 'alice'],
    [bob, 'bob'],
    [moderator, 'moderator'],
    [developer, 'developer'],
  ] as const) {
    state.users.set(actor.id, { id: actor.id, name, profileImage: null, role: actor.role })
  }
}

function seedReport(reportType: ReportType, id = fixtures.REPORT_ID) {
  state.reports[reportType].set(id, {
    id,
    status: ApprovalStatus.APPROVED,
    authorId: fixtures.AUTHOR_ID,
    emulatorId: fixtures.EMULATOR_ID,
    pinnedCommentId: null,
    pinnedByUserId: null,
    pinnedAt: null,
  })
}

let minute = 0
function seedComment(
  reportType: ReportType,
  input: { id: string; userId: string; parentId?: string; score?: number; deleted?: boolean },
) {
  minute += 1
  const reportKey = reportType === 'handheld' ? 'listingId' : 'pcListingId'
  state.comments[reportType].set(input.id, {
    id: input.id,
    [reportKey]: fixtures.REPORT_ID,
    userId: input.userId,
    parentId: input.parentId ?? null,
    content: `Comment ${input.id}`,
    createdAt: new Date(Date.UTC(2026, 11, 1, 10, minute)),
    updatedAt: new Date(Date.UTC(2026, 11, 1, 10, minute)),
    deletedAt: input.deleted ? new Date() : null,
    isEdited: false,
    score: input.score ?? 0,
  })
}

const ROOT = '00000000-0000-4000-a000-000000000020'
const REPLY = '00000000-0000-4000-a000-000000000021'
const DEEP = '00000000-0000-4000-a000-000000000022'

function stored(reportType: ReportType, id: string) {
  return state.comments[reportType].get(id)
}

beforeEach(() => {
  vi.clearAllMocks()
  state.users.clear()
  state.bannedUserIds.clear()
  state.blocks.length = 0
  state.verifiedDevelopers.length = 0
  for (const reportType of ['handheld', 'pc'] as const) {
    state.reports[reportType].clear()
    state.comments[reportType].clear()
    state.votes[reportType].clear()
  }
  seedUsers()
})

describe.each(['web', 'mobile'] as const)('%s report comments', (kind) => {
  describe.each(['handheld', 'pc'] as const)('%s', (reportType) => {
    const comments = client(kind, reportType)

    beforeEach(() => {
      seedReport(reportType)
    })

    describe('create', () => {
      it('stores a trimmed comment and records it for notifications', async () => {
        const created = await comments.create(alice, { content: '  Runs at 60 FPS  ' })

        expect(created).toMatchObject({ content: 'Runs at 60 FPS', user: { id: alice.id } })
        expect(stored(reportType, created.id)).toMatchObject({ userId: alice.id })
        expect(recordCommentCreated).toHaveBeenCalledWith(expect.anything(), {
          listingType: reportType,
          reportId: fixtures.REPORT_ID,
          commentId: created.id,
          parentId: null,
          userId: alice.id,
        })
      })

      it(`accepts ${CHAR_LIMITS.COMMENT} characters and refuses more`, async () => {
        await expect(
          comments.create(alice, { content: 'a'.repeat(CHAR_LIMITS.COMMENT) }),
        ).resolves.toBeDefined()
        await expect(
          comments.create(alice, { content: 'a'.repeat(CHAR_LIMITS.COMMENT + 1) }),
        ).rejects.toThrow()
      })

      it('refuses a reply to a comment of another report', async () => {
        seedReport(reportType, fixtures.OTHER_REPORT_ID)
        seedComment(reportType, { id: ROOT, userId: bob.id })

        await expect(
          comments.create(alice, {
            content: 'Same here',
            parentId: ROOT,
            reportId: fixtures.OTHER_REPORT_ID,
          }),
        ).rejects.toThrow('Parent comment not found')
        expect(checkSpamContent).not.toHaveBeenCalled()
      })

      it('refuses a reply anywhere below a comment of a block partner', async () => {
        seedComment(reportType, { id: ROOT, userId: bob.id })
        seedComment(reportType, { id: REPLY, userId: author.id, parentId: ROOT })
        state.blocks.push({ blockerId: bob.id, blockedId: alice.id })

        await expect(
          comments.create(alice, { content: 'Same here', parentId: REPLY }),
        ).rejects.toThrow('Cannot interact with this user')
      })

      it('lets only the author and moderators comment on a pending report', async () => {
        state.reports[reportType].get(fixtures.REPORT_ID)!.status = ApprovalStatus.PENDING

        await expect(comments.create(alice, { content: 'Works' })).rejects.toMatchObject({
          code: 'NOT_FOUND',
        })
        expect(checkSpamContent).not.toHaveBeenCalled()
        await expect(comments.create(author, { content: 'Works' })).resolves.toBeDefined()
        await expect(comments.create(moderator, { content: 'Works' })).resolves.toBeDefined()
      })

      it('lets only moderators comment on a rejected report', async () => {
        state.reports[reportType].get(fixtures.REPORT_ID)!.status = ApprovalStatus.REJECTED

        for (const actor of [alice, author]) {
          await expect(comments.create(actor, { content: 'Works' })).rejects.toMatchObject({
            code: 'NOT_FOUND',
          })
        }
        await expect(comments.create(moderator, { content: 'Works' })).resolves.toBeDefined()
      })

      it('refuses a comment on a report that does not exist', async () => {
        state.reports[reportType].clear()

        await expect(comments.create(alice, { content: 'Works' })).rejects.toThrow('not found')
        expect(checkSpamContent).not.toHaveBeenCalled()
      })
    })

    describe('edit and delete', () => {
      beforeEach(() => seedComment(reportType, { id: ROOT, userId: alice.id }))

      it.each([alice, moderator])('marks a comment edited by %o', async (actor) => {
        await comments.edit(actor, ROOT, 'Runs at 30 FPS')

        expect(stored(reportType, ROOT)).toMatchObject({
          content: 'Runs at 30 FPS',
          isEdited: true,
        })
      })

      it('refuses changes by another user', async () => {
        await expect(comments.edit(bob, ROOT, 'Changed')).rejects.toThrow(
          'permission to edit this comment',
        )
        await expect(comments.remove(bob, ROOT)).rejects.toThrow(
          'permission to delete this comment',
        )
      })

      it('keeps a deleted comment as a placeholder and unpins it', async () => {
        state.reports[reportType].set(fixtures.REPORT_ID, {
          ...state.reports[reportType].get(fixtures.REPORT_ID),
          pinnedCommentId: ROOT,
          pinnedByUserId: moderator.id,
          pinnedAt: new Date(),
        })

        await expect(comments.remove(alice, ROOT)).resolves.toEqual({ id: ROOT })

        expect(stored(reportType, ROOT)?.deletedAt).toBeInstanceOf(Date)
        expect(state.reports[reportType].get(fixtures.REPORT_ID)?.pinnedCommentId).toBeNull()
        expect(logAudit).toHaveBeenCalledWith(
          expect.anything(),
          expect.objectContaining({ action: AuditAction.UNPIN, entityId: ROOT }),
        )
        await expect(comments.edit(alice, ROOT, 'Changed')).rejects.toThrow(
          'Cannot edit a deleted comment',
        )
        await expect(comments.remove(alice, ROOT)).rejects.toThrow('Comment is already deleted')
      })
    })

    describe('thread', () => {
      it('hides the text of deleted comments that still have replies', async () => {
        seedComment(reportType, { id: ROOT, userId: alice.id, deleted: true })
        seedComment(reportType, { id: REPLY, userId: bob.id, parentId: ROOT })

        const thread = await comments.thread(null)

        expect(thread.comments.map((comment) => [comment.id, comment.content])).toEqual([
          [ROOT, ''],
          [REPLY, `Comment ${REPLY}`],
        ])
      })

      it('drops the replies below a comment of someone the viewer blocked', async () => {
        seedComment(reportType, { id: ROOT, userId: author.id })
        seedComment(reportType, { id: REPLY, userId: bob.id, parentId: ROOT })
        seedComment(reportType, { id: DEEP, userId: alice.id, parentId: REPLY })
        state.blocks.push({ blockerId: moderator.id, blockedId: bob.id })

        const thread = await comments.thread(moderator)

        expect(thread.comments.map((comment) => comment.id)).toEqual([ROOT])
      })

      it('shows comments of banned users only to moderators', async () => {
        seedComment(reportType, { id: ROOT, userId: bob.id })
        state.bannedUserIds.add(bob.id)

        expect((await comments.thread(alice)).comments).toEqual([])
        expect((await comments.thread(moderator)).comments.map((comment) => comment.id)).toEqual([
          ROOT,
        ])
      })

      it('shows a pending report only to its author, verified developers and moderators', async () => {
        state.reports[reportType].get(fixtures.REPORT_ID)!.status = ApprovalStatus.PENDING
        seedComment(reportType, { id: ROOT, userId: author.id })
        state.verifiedDevelopers.push({ userId: developer.id, emulatorId: fixtures.EMULATOR_ID })

        await expect(comments.thread(null)).rejects.toMatchObject({ code: 'NOT_FOUND' })
        await expect(comments.thread(alice)).rejects.toMatchObject({ code: 'NOT_FOUND' })
        for (const viewer of [author, developer, moderator]) {
          expect((await comments.thread(viewer)).comments.map((comment) => comment.id)).toEqual([
            ROOT,
          ])
        }
      })

      it('refuses the thread to a viewer who blocked the report author', async () => {
        state.blocks.push({ blockerId: alice.id, blockedId: author.id })

        await expect(comments.thread(alice)).rejects.toThrow(
          'You blocked the author of this Compatibility Report',
        )
      })

      it('returns the pinned comment and the viewer vote', async () => {
        seedComment(reportType, { id: ROOT, userId: bob.id })
        state.reports[reportType].get(fixtures.REPORT_ID)!.pinnedCommentId = ROOT
        await comments.vote(alice, ROOT, true)

        const thread = await comments.thread(alice)

        expect(thread.pinnedId).toBe(ROOT)
        if (kind === 'mobile') expect(thread.comments[0]?.userVote).toBe(true)
      })
    })

    describe('vote', () => {
      beforeEach(() => seedComment(reportType, { id: ROOT, userId: bob.id, score: 4 }))

      it('adds, flips and removes a vote, keeping the score in step', async () => {
        await expect(comments.vote(alice, ROOT, true)).resolves.toEqual({
          userVote: true,
          score: 5,
        })
        await expect(comments.vote(alice, ROOT, false)).resolves.toEqual({
          userVote: false,
          score: 3,
        })
        await expect(comments.vote(alice, ROOT, false)).resolves.toEqual({
          userVote: null,
          score: 4,
        })
        await expect(comments.vote(alice, ROOT, null)).resolves.toEqual({
          userVote: null,
          score: 4,
        })

        expect(stored(reportType, ROOT)?.score).toBe(4)
        expect(state.votes[reportType].size).toBe(0)
        expect(handleCommentVoteTrustEffects).toHaveBeenCalledTimes(3)
        expect(recordCommentVoted).toHaveBeenCalledWith(expect.anything(), {
          listingType: reportType,
          commentId: ROOT,
          userId: alice.id,
          action: 'created',
          value: true,
        })
      })

      it('treats a comment on a report the voter may not open as missing', async () => {
        state.reports[reportType].get(fixtures.REPORT_ID)!.status = ApprovalStatus.REJECTED

        await expect(comments.vote(alice, ROOT, true)).rejects.toMatchObject({ code: 'NOT_FOUND' })
        expect(state.votes[reportType].size).toBe(0)
      })

      it('refuses a shadow-banned voter before writing', async () => {
        state.bannedUserIds.add(alice.id)

        await expect(comments.vote(alice, ROOT, true)).rejects.toThrow()
        expect(state.votes[reportType].size).toBe(0)
      })

      it('refuses a new vote between block partners but lets an old vote be removed', async () => {
        await comments.vote(alice, ROOT, true)
        state.blocks.push({ blockerId: bob.id, blockedId: alice.id })

        await expect(comments.vote(alice, ROOT, false)).rejects.toThrow(
          'Cannot interact with this user',
        )
        await expect(comments.vote(alice, ROOT, null)).resolves.toEqual({
          userVote: null,
          score: 4,
        })
      })
    })
  })
})

describe.each(['handheld', 'pc'] as const)('web %s comment pins and paging', (reportType) => {
  function callers(actor: Actor | null) {
    return reportType === 'handheld'
      ? {
          pin: (commentId: string, replaceExisting = false) =>
            listingsRouter
              .createCaller(context(actor))
              .pinComment({ listingId: fixtures.REPORT_ID, commentId, replaceExisting }),
          unpin: () =>
            listingsRouter
              .createCaller(context(actor))
              .unpinComment({ listingId: fixtures.REPORT_ID }),
          page: (input: {
            sortBy?: 'newest' | 'oldest' | 'popular'
            limit?: number
            offset?: number
          }) =>
            listingsRouter
              .createCaller(context(actor))
              .getSortedComments({ listingId: fixtures.REPORT_ID, ...input }),
        }
      : {
          pin: (commentId: string, replaceExisting = false) =>
            pcListingsRouter
              .createCaller(context(actor))
              .pinComment({ pcListingId: fixtures.REPORT_ID, commentId, replaceExisting }),
          unpin: () =>
            pcListingsRouter
              .createCaller(context(actor))
              .unpinComment({ pcListingId: fixtures.REPORT_ID }),
          page: (input: {
            sortBy?: 'newest' | 'oldest' | 'popular'
            limit?: number
            offset?: number
          }) =>
            pcListingsRouter
              .createCaller(context(actor))
              .getComments({ pcListingId: fixtures.REPORT_ID, ...input }),
        }
  }

  beforeEach(() => {
    seedReport(reportType)
    seedComment(reportType, { id: ROOT, userId: alice.id, score: 1 })
    seedComment(reportType, { id: REPLY, userId: bob.id, score: 5 })
  })

  it('lets moderators and verified developers of the emulator pin', async () => {
    await expect(callers(moderator).pin(ROOT)).resolves.toMatchObject({ pinnedCommentId: ROOT })

    state.verifiedDevelopers.push({ userId: developer.id, emulatorId: fixtures.EMULATOR_ID })
    await expect(callers(developer).pin(REPLY, true)).resolves.toMatchObject({
      pinnedCommentId: REPLY,
    })
    expect(logAudit).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ action: AuditAction.PIN, entityId: REPLY }),
    )
  })

  it('refuses pins by users and unverified developers', async () => {
    await expect(callers(alice).pin(ROOT)).rejects.toThrow('permission to pin this comment')
    await expect(callers(developer).pin(ROOT)).rejects.toThrow('permission to pin this comment')
  })

  it('keeps the pinned comment unless asked to replace it, and unpins', async () => {
    await callers(moderator).pin(ROOT)

    await expect(callers(moderator).pin(REPLY)).rejects.toThrow('already pinned')
    await expect(callers(moderator).unpin()).resolves.toEqual({ success: true })
    await expect(callers(moderator).unpin()).rejects.toThrow('no pinned comment')
  })

  it('pages top-level comments in the chosen order', async () => {
    const first = await callers(null).page({ sortBy: 'popular', limit: 1 })
    expect(first.comments.map((comment) => comment.id)).toEqual([REPLY])
    expect(first).toMatchObject({ total: 2, hasMore: true })

    const second = await callers(null).page({ sortBy: 'popular', limit: 1, offset: 1 })
    expect(second.comments.map((comment) => comment.id)).toEqual([ROOT])
    expect(second.hasMore).toBe(false)

    const all = await callers(null).page({ sortBy: 'oldest' })
    expect(all.comments.map((comment) => comment.id)).toEqual([ROOT, REPLY])
  })
})

describe('mobile handheld getUserCommentVotes', () => {
  it("maps each asked comment to the caller's vote", async () => {
    seedReport('handheld')
    seedComment('handheld', { id: ROOT, userId: bob.id })
    seedComment('handheld', { id: REPLY, userId: bob.id, parentId: ROOT })
    await mobileListingsRouter.createCaller(context(alice)).voteComment({
      commentId: ROOT,
      value: false,
    })

    await expect(
      mobileListingsRouter
        .createCaller(context(alice))
        .getUserCommentVotes({ commentIds: [ROOT, REPLY] }),
    ).resolves.toEqual({ [ROOT]: false, [REPLY]: null })
  })
})
