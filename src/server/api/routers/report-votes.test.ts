import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { recordReportVoted } from '@/server/notifications/events/report-events'
import { handleListingVoteTrustEffects } from '@/server/utils/vote-trust-effects'
import { Role } from '@orm'
import { listingsRouter } from './listings'
import { mobileListingsRouter } from './mobile/listings'
import { mobilePcListingsRouter } from './mobile/pcListings'
import { pcListingsRouter } from './pcListings'

vi.unmock('@orm')
vi.unmock('@orm/client')
vi.unmock('@/server/api/trpc')
vi.unmock('@/server/api/root')
vi.unmock('@/server/api/mobileContext')
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))
vi.mock('@/server/utils/vote-trust-effects', () => ({
  handleCommentVoteTrustEffects: vi.fn(),
  handleListingVoteTrustEffects: vi.fn(),
}))
vi.mock('@/server/notifications/events/report-events', () => ({ recordReportVoted: vi.fn() }))

const fixtures = vi.hoisted(() => ({
  REPORT_ID: '00000000-0000-4000-a000-000000000001',
  MISSING_REPORT_ID: '00000000-0000-4000-a000-000000000002',
  AUTHOR_ID: '00000000-0000-4000-a000-000000000010',
  VOTER_ID: '00000000-0000-4000-a000-000000000011',
}))

type Row = Record<string, unknown>

const state = vi.hoisted(() => ({
  users: new Set<string>(),
  bannedUserIds: new Set<string>(),
  blocks: [] as { blockerId: string; blockedId: string }[],
  reports: { handheld: new Map<string, Row>(), pc: new Map<string, Row>() },
  votes: { handheld: new Map<string, Row>(), pc: new Map<string, Row>() },
}))

const db = vi.hoisted(() => {
  type Kind = 'handheld' | 'pc'
  type Where = Record<string, unknown>
  const voteKey = { handheld: 'userId_listingId', pc: 'userId_pcListingId' } as const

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

  function reports(kind: Kind) {
    const rows = state.reports[kind]
    return {
      findUnique: vi.fn(async (args: { where: { id: string } }) => rows.get(args.where.id) ?? null),
      update: vi.fn(
        async (args: {
          where: { id: string }
          data: Record<string, { increment: number } | number>
        }) => {
          const row = { ...rows.get(args.where.id) }
          for (const [field, change] of Object.entries(args.data)) {
            row[field] =
              typeof change === 'object' ? (row[field] as number) + change.increment : change
          }
          rows.set(args.where.id, row)
          return row
        },
      ),
    }
  }

  function votes(kind: Kind) {
    const rows = state.votes[kind]
    const key = (where: Where) => {
      const unique = where[voteKey[kind]] as Record<string, string>
      return Object.values(unique).join(':')
    }
    return {
      findUnique: vi.fn(async (args: { where: Where }) => rows.get(key(args.where)) ?? null),
      create: vi.fn(async (args: { data: Row }) => {
        const where = {
          [voteKey[kind]]: {
            userId: args.data.userId,
            reportId: kind === 'handheld' ? args.data.listingId : args.data.pcListingId,
          },
        }
        rows.set(key(where), args.data)
        return args.data
      }),
      update: vi.fn(async (args: { where: Where; data: Row }) => {
        const vote = { ...rows.get(key(args.where)), ...args.data }
        rows.set(key(args.where), vote)
        return vote
      }),
      delete: vi.fn(async (args: { where: Where }) => {
        rows.delete(key(args.where))
      }),
    }
  }

  const client = {
    $queryRaw: vi.fn(async (query: { strings: string[]; values: string[] }) => {
      const kind: Kind = query.strings.join('').includes('pc_listings') ? 'pc' : 'handheld'
      const row = state.reports[kind].get(query.values[0] ?? '')
      return row ? [{ upvoteCount: row.upvoteCount, downvoteCount: row.downvoteCount }] : []
    }),
    user: {
      findUnique: vi.fn(async (args: { where: { id: string } }) =>
        state.users.has(args.where.id) ? { id: args.where.id } : null,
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
    listing: reports('handheld'),
    pcListing: reports('pc'),
    vote: votes('handheld'),
    pcListingVote: votes('pc'),
  }
  return {
    ...client,
    $transaction: async <T>(operation: (tx: typeof client) => Promise<T>) => operation(client),
  }
})
vi.mock('@/server/db', () => ({ prisma: db }))

type ReportType = 'handheld' | 'pc'
type Client = 'web' | 'mobile'

function context(userId: string) {
  return {
    prisma,
    headers: new Headers(),
    session: {
      user: {
        id: userId,
        role: Role.USER,
        name: 'Voter',
        email: 'voter@example.com',
        permissions: [],
        showNsfw: false,
      },
    },
    viewerId: userId,
    apiKey: null,
  }
}

function vote(kind: Client, reportType: ReportType, value: boolean, reportId = fixtures.REPORT_ID) {
  const caller = context(fixtures.VOTER_ID)
  if (reportType === 'handheld') {
    const router =
      kind === 'web'
        ? listingsRouter.createCaller(caller)
        : mobileListingsRouter.createCaller(caller)
    return router.vote({ listingId: reportId, value })
  }
  const router =
    kind === 'web'
      ? pcListingsRouter.createCaller(caller)
      : mobilePcListingsRouter.createCaller(caller)
  return router.vote({ pcListingId: reportId, value })
}

function report(reportType: ReportType) {
  return state.reports[reportType].get(fixtures.REPORT_ID)
}

function storedVote(reportType: ReportType) {
  return state.votes[reportType].get(`${fixtures.VOTER_ID}:${fixtures.REPORT_ID}`)?.value ?? null
}

beforeEach(() => {
  vi.clearAllMocks()
  state.users = new Set([fixtures.AUTHOR_ID, fixtures.VOTER_ID])
  state.bannedUserIds = new Set()
  state.blocks = []
  for (const reportType of ['handheld', 'pc'] as const) {
    state.reports[reportType].clear()
    state.reports[reportType].set(fixtures.REPORT_ID, {
      id: fixtures.REPORT_ID,
      authorId: fixtures.AUTHOR_ID,
      upvoteCount: 0,
      downvoteCount: 0,
      voteCount: 0,
      successRate: 0,
    })
    state.votes[reportType].clear()
  }
})

describe.each([
  ['web', 'handheld'],
  ['web', 'pc'],
  ['mobile', 'handheld'],
  ['mobile', 'pc'],
] as const)('%s %s report votes', (kind, reportType) => {
  it('adds a vote, counts it and records its effects', async () => {
    await expect(vote(kind, reportType, true)).resolves.toEqual({ userVote: true })

    expect(storedVote(reportType)).toBe(true)
    expect(report(reportType)).toMatchObject({ upvoteCount: 1, downvoteCount: 0, voteCount: 1 })
    expect(handleListingVoteTrustEffects).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'created',
        currentValue: true,
        previousValue: null,
        userId: fixtures.VOTER_ID,
        listingId: fixtures.REPORT_ID,
        listingType: reportType,
        authorId: fixtures.AUTHOR_ID,
      }),
    )
    expect(recordReportVoted).toHaveBeenCalledWith(expect.anything(), {
      listingId: fixtures.REPORT_ID,
      listingType: reportType,
      userId: fixtures.VOTER_ID,
      action: 'created',
      value: true,
    })
  })

  it('flips a vote', async () => {
    await vote(kind, reportType, true)

    await expect(vote(kind, reportType, false)).resolves.toEqual({ userVote: false })

    expect(storedVote(reportType)).toBe(false)
    expect(report(reportType)).toMatchObject({ upvoteCount: 0, downvoteCount: 1, voteCount: 1 })
    expect(handleListingVoteTrustEffects).toHaveBeenLastCalledWith(
      expect.objectContaining({ action: 'updated', currentValue: false, previousValue: true }),
    )
  })

  it('removes a vote that is cast again', async () => {
    await vote(kind, reportType, false)

    await expect(vote(kind, reportType, false)).resolves.toEqual({ userVote: null })

    expect(storedVote(reportType)).toBeNull()
    expect(report(reportType)).toMatchObject({ upvoteCount: 0, downvoteCount: 0, voteCount: 0 })
    expect(handleListingVoteTrustEffects).toHaveBeenLastCalledWith(
      expect.objectContaining({ action: 'deleted', previousValue: false }),
    )
  })

  it('refuses a shadow-banned voter before writing', async () => {
    state.bannedUserIds.add(fixtures.VOTER_ID)

    await expect(vote(kind, reportType, true)).rejects.toMatchObject({ code: 'FORBIDDEN' })

    expect(storedVote(reportType)).toBeNull()
    expect(handleListingVoteTrustEffects).not.toHaveBeenCalled()
  })

  it('refuses a vote on a missing report', async () => {
    await expect(vote(kind, reportType, true, fixtures.MISSING_REPORT_ID)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })

  it('refuses a new vote between block partners but lets an old vote be removed', async () => {
    await vote(kind, reportType, true)
    state.blocks.push({ blockerId: fixtures.AUTHOR_ID, blockedId: fixtures.VOTER_ID })

    await expect(vote(kind, reportType, false)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    expect(storedVote(reportType)).toBe(true)

    await expect(vote(kind, reportType, true)).resolves.toEqual({ userVote: null })
    expect(storedVote(reportType)).toBeNull()
  })
})

describe('mobile handheld userVote', () => {
  it("returns the caller's current vote", async () => {
    const caller = mobileListingsRouter.createCaller(context(fixtures.VOTER_ID))
    await expect(caller.userVote({ listingId: fixtures.REPORT_ID })).resolves.toBeNull()

    await vote('mobile', 'handheld', false)

    await expect(caller.userVote({ listingId: fixtures.REPORT_ID })).resolves.toBe(false)
  })
})
