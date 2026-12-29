import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { listingsRouter } from '@/server/api/routers/listings'
import { mobileListingsRouter } from '@/server/api/routers/mobile/listings'
import { mobilePcListingsRouter } from '@/server/api/routers/mobile/pcListings'
import { pcListingsRouter } from '@/server/api/routers/pcListings'
import { reportsRouter } from '@/server/api/routers/reports'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, Role, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('report-privacy')
const db = fixtures.db

const PRIVATE_NOTE = 'private moderator note'
const PRIVATE_KEYS = [
  'email',
  'processedNotes',
  'processedBy',
  'processedByUser',
  'processedByUserId',
  'submittedBy',
  'approvedBy',
  'verifiedBy',
  'userBans',
  'trustScore',
]

type ReportType = 'handheld' | 'pc'
type Transport = 'web' | 'app'

interface Reports {
  approved: string
  pending: string
  rejected: string
  bannedAuthor: string
}

let author: User
let otherUser: User
let moderator: User
let reviewer: User
let gameId: string
let gameTitle: string
const reports = {} as Record<ReportType, Reports>

function session(user: User) {
  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      permissions: user.id === reviewer?.id ? [PERMISSIONS.APPROVE_LISTINGS] : [],
      showNsfw: false,
    },
  }
}

function context(user: User | null) {
  return {
    prisma: db,
    headers: new Headers(),
    apiKey: null,
    viewerId: user?.id ?? null,
    session: user ? session(user) : null,
  }
}

function reportClient(transport: Transport, reportType: ReportType, user: User | null) {
  if (transport === 'web' && reportType === 'handheld') {
    const caller = listingsRouter.createCaller(context(user))
    return {
      list: async () => (await caller.get({ searchTerm: gameTitle, limit: 50 })).listings,
      byId: (id: string) => caller.byId({ id }),
    }
  }
  if (transport === 'web') {
    const caller = pcListingsRouter.createCaller(context(user))
    return {
      list: async () => (await caller.get({ searchTerm: gameTitle, limit: 50 })).pcListings,
      byId: (id: string) => caller.byId({ id }),
    }
  }
  if (reportType === 'handheld') {
    const caller = mobileListingsRouter.createCaller(context(user))
    return {
      list: async () => (await caller.get({ gameIds: [gameId], limit: 50 })).listings,
      byId: (id: string) => caller.byId({ id }),
    }
  }
  const caller = mobilePcListingsRouter.createCaller(context(user))
  return {
    list: async () => (await caller.get({ gameId, limit: 50 })).listings,
    byId: (id: string) => caller.byId({ id }),
  }
}

/** Every key anywhere in the value, so a nested leak is found too. */
function keysOf(value: unknown, keys = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value) keysOf(item, keys)
  } else if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    for (const [key, nested] of Object.entries(value)) {
      keys.add(key)
      keysOf(nested, keys)
    }
  }
  return keys
}

const PUBLIC_AUTHOR_KEYS = ['id', 'name', 'profileImage', 'isBanned']

function authorsIn(value: unknown, authors: object[] = []): object[] {
  if (Array.isArray(value)) {
    for (const item of value) authorsIn(item, authors)
  } else if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    for (const [key, nested] of Object.entries(value)) {
      if (key === 'author' && nested !== null && typeof nested === 'object') authors.push(nested)
      authorsIn(nested, authors)
    }
  }
  return authors
}

function expectNoPrivateData(response: unknown) {
  for (const author of authorsIn(response)) {
    expect(Object.keys(author).filter((key) => !PUBLIC_AUTHOR_KEYS.includes(key))).toEqual([])
  }
  const keys = keysOf(response)
  for (const key of PRIVATE_KEYS) expect(keys, key).not.toContain(key)
  const text = JSON.stringify(response)
  expect(text).not.toContain('@example.invalid')
  expect(text).not.toContain(PRIVATE_NOTE)
}

function voteKeys(report: object) {
  return Object.keys(report)
    .filter((key) => /votes?$/i.test(key) && key !== 'userVote')
    .sort()
}

beforeAll(async () => {
  author = await fixtures.createUser()
  otherUser = await fixtures.createUser()
  moderator = await fixtures.createUser({ role: Role.MODERATOR })
  reviewer = await fixtures.createUser()
  const banned = await fixtures.createUser()
  await db.user.update({ where: { id: author.id }, data: { trustScore: 42 } })
  await db.userBan.create({
    data: { userId: banned.id, bannedById: moderator.id, reason: 'test', notes: PRIVATE_NOTE },
  })

  const catalog = await fixtures.createReportCatalog()
  const game = await fixtures.createGame()
  const device = await fixtures.createDevice()
  const cpu = await fixtures.createCpu()
  gameId = game.id
  gameTitle = game.title

  const processed = {
    processedNotes: PRIVATE_NOTE,
    processedByUserId: moderator.id,
    processedAt: new Date(),
  }
  const handheld = (options: Parameters<typeof fixtures.createListing>[2]) =>
    fixtures.createListing(catalog, { gameId, deviceId: device.id }, options)
  const pc = (options: Parameters<typeof fixtures.createPcListing>[2]) =>
    fixtures.createPcListing(catalog, { gameId, cpuId: cpu.id }, options)

  reports.handheld = {
    approved: (await handheld({ authorId: author.id, ...processed })).id,
    pending: (await handheld({ authorId: author.id, status: ApprovalStatus.PENDING })).id,
    rejected: (
      await handheld({ authorId: author.id, status: ApprovalStatus.REJECTED, ...processed })
    ).id,
    bannedAuthor: (await handheld({ authorId: banned.id })).id,
  }
  reports.pc = {
    approved: (await pc({ authorId: author.id, ...processed })).id,
    pending: (await pc({ authorId: author.id, status: ApprovalStatus.PENDING })).id,
    rejected: (await pc({ authorId: author.id, status: ApprovalStatus.REJECTED, ...processed })).id,
    bannedAuthor: (await pc({ authorId: banned.id })).id,
  }
})

afterAll(async () => {
  await fixtures.cleanup()
})

describe.each(['web', 'app'] as const)('%s report responses', (transport) => {
  describe.each(['handheld', 'pc'] as const)('%s', (reportType) => {
    it('show signed-out visitors approved reports without private fields', async () => {
      const client = reportClient(transport, reportType, null)
      const ids = reports[reportType]

      const list = await client.list()
      expect(list.map((report) => report.id)).toEqual([ids.approved])
      expectNoPrivateData(list)

      const detail = await client.byId(ids.approved)
      expect(detail.id).toBe(ids.approved)
      expectNoPrivateData(detail)
    })

    it("open another user's pending report by link but keep it out of their lists", async () => {
      const ids = reports[reportType]
      for (const viewer of [null, otherUser]) {
        const client = reportClient(transport, reportType, viewer)
        const detail = await client.byId(ids.pending)
        expect(detail.id).toBe(ids.pending)
        expectNoPrivateData(detail)
        expect((await client.list()).map((report) => report.id)).not.toContain(ids.pending)
      }
    })

    it("keep another user's rejected report out of reach", async () => {
      const ids = reports[reportType]
      for (const viewer of [null, otherUser]) {
        await expect(
          reportClient(transport, reportType, viewer).byId(ids.rejected),
        ).rejects.toMatchObject({
          code: 'NOT_FOUND',
        })
      }
    })

    it('let authors open their own pending report', async () => {
      const ids = reports[reportType]
      const detail = await reportClient(transport, reportType, author).byId(ids.pending)
      expect(detail.id).toBe(ids.pending)
      expectNoPrivateData(detail)
    })

    it('hide reports of banned authors from everyone but moderators', async () => {
      const ids = reports[reportType]
      const visitor = reportClient(transport, reportType, otherUser)
      expect((await visitor.list()).map((report) => report.id)).not.toContain(ids.bannedAuthor)
    })
  })
})

describe('the edit form', () => {
  it.each(['handheld', 'pc'] as const)(
    'keeps the %s report author to the public fields, also for the author',
    async (reportType) => {
      const id = reports[reportType].pending
      const form =
        reportType === 'handheld'
          ? await listingsRouter.createCaller(context(author)).getForUserEdit({ id })
          : await pcListingsRouter.createCaller(context(author)).getForUserEdit({ id })
      expect(form.id).toBe(id)
      expectNoPrivateData(form)
    },
  )
})

describe.each([
  ['moderators', () => moderator],
  ['reviewers with the approval permission', () => reviewer],
] as const)('%s', (_, viewer) => {
  describe.each(['web', 'app'] as const)('on the %s', (transport) => {
    it.each(['handheld', 'pc'] as const)(
      'see which %s report authors are banned, without the ban records',
      async (reportType) => {
        const ids = reports[reportType]
        const client = reportClient(transport, reportType, viewer())
        const list = await client.list()
        const authorOf = (id: string) => list.find((report) => report.id === id)?.author
        expect(authorOf(ids.bannedAuthor)?.isBanned).toBe(true)
        expect(authorOf(ids.approved)?.isBanned).toBe(false)
        expect((await client.byId(ids.bannedAuthor)).author?.isBanned).toBe(true)
        expectNoPrivateData(list)
      },
    )
  })
})

describe.each(['web', 'app'] as const)('other viewers on the %s', (transport) => {
  it.each(['handheld', 'pc'] as const)(
    'see no %s report author flagged as banned',
    async (reportType) => {
      for (const viewer of [null, otherUser, author]) {
        const list = await reportClient(transport, reportType, viewer).list()
        expect(list.map((report) => report.id)).toContain(reports[reportType].approved)
        expect(list.every((report) => report.author?.isBanned === false)).toBe(true)
      }
    },
  )
})

describe('featured reports', () => {
  const featured = {
    web: () => reportsRouter.createCaller(context(moderator)).featured(),
    app: () => mobileListingsRouter.createCaller(context(moderator)).featured(),
  }

  it.each(['web', 'app'] as const)(
    'leave banned authors out on the %s even for moderators',
    async (transport) => {
      const { approved, bannedAuthor } = reports.handheld
      await db.listing.updateMany({
        where: { id: { in: [approved, bannedAuthor] } },
        data: { successRate: 1, voteCount: 1 },
      })

      const ids = (await featured[transport]()).map((report) => report.id)

      expect(ids).toContain(approved)
      expect(ids).not.toContain(bannedAuthor)
      if (transport === 'web') {
        expect(ids).toContain(reports.pc.approved)
        expect(ids).not.toContain(reports.pc.bannedAuthor)
      }
    },
  )
})

describe('vote fields', () => {
  it.each(['web', 'app'] as const)(
    'carry the same names for handheld and PC reports (%s)',
    async (transport) => {
      const handheld = reportClient(transport, 'handheld', null)
      const pc = reportClient(transport, 'pc', null)
      const [handheldList, pcList] = await Promise.all([handheld.list(), pc.list()])
      const [handheldDetail, pcDetail] = await Promise.all([
        handheld.byId(reports.handheld.approved),
        pc.byId(reports.pc.approved),
      ])

      expect(voteKeys(handheldDetail)).toEqual(['downVotes', 'totalVotes', 'upVotes'])
      expect(voteKeys(pcDetail)).toEqual(voteKeys(handheldDetail))
      expect(voteKeys(pcList[0] ?? {})).toEqual(voteKeys(handheldList[0] ?? {}))
      expect(voteKeys(handheldList[0] ?? {})).toEqual(
        expect.arrayContaining(['downVotes', 'upVotes']),
      )
    },
  )
})

describe('app Handheld Report lists by profile and game', () => {
  it("show a profile's approved reports only", async () => {
    const caller = mobileListingsRouter.createCaller(context(otherUser))
    const page = await caller.byUser({ userId: author.id })
    expect(page.listings.map((report) => report.id)).toEqual([reports.handheld.approved])
    expectNoPrivateData(page)
  })

  it("show a game's approved reports without banned authors", async () => {
    const caller = mobileListingsRouter.createCaller(context(null))
    const page = await caller.byGame({ gameId })
    expect(page.listings.map((report) => report.id)).toEqual([reports.handheld.approved])
    expectNoPrivateData(page)
  })
})

describe.each(['handheld', 'pc'] as const)('app %s game lists', (reportType) => {
  async function gameList(user: User | null) {
    const page =
      reportType === 'handheld'
        ? await mobileListingsRouter.createCaller(context(user)).byGamePaged({ gameId })
        : await mobilePcListingsRouter.createCaller(context(user)).byGamePaged({ gameId })
    return page.items.map((report) => report.id)
  }

  it('show the author their own pending report next to the approved ones', async () => {
    const ids = reports[reportType]
    const list = await gameList(author)
    expect(list).toEqual(expect.arrayContaining([ids.approved, ids.pending]))
    expect(list).not.toContain(ids.rejected)
  })

  it("show moderators no one else's pending or rejected reports", async () => {
    const ids = reports[reportType]
    const list = await gameList(moderator)
    expect(list).toContain(ids.approved)
    expect(list).not.toContain(ids.pending)
    expect(list).not.toContain(ids.rejected)
  })
})

it("app legacy game list shows moderators no one else's pending or rejected reports", async () => {
  const page = await mobileListingsRouter.createCaller(context(moderator)).byGame({ gameId })
  const ids = page.listings.map((report) => report.id)
  expect(ids).toContain(reports.handheld.approved)
  expect(ids).not.toContain(reports.handheld.pending)
  expect(ids).not.toContain(reports.handheld.rejected)
})
