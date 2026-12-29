import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { mobileListingsRouter } from '@/server/api/routers/mobile/listings'
import { mobilePcListingsRouter } from '@/server/api/routers/mobile/pcListings'
import { ApprovalStatus, PcOs, Role, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('report-own-list')
const { db } = fixtures

let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>
let deviceId: string
let cpuId: string

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
  deviceId = (await fixtures.createDevice()).id
  cpuId = (await fixtures.createCpu()).id
})

afterAll(fixtures.cleanup)

function context(user: User | null) {
  return {
    prisma: db,
    headers: new Headers(),
    apiKey: null,
    viewerId: user?.id ?? null,
    session: user ? { user: { ...user, permissions: [], showNsfw: false } } : null,
  }
}

interface ReportOptions {
  id?: string
  authorId: string
  status?: ApprovalStatus
  createdAt?: Date
  deletedAt?: Date
  upvoteCount?: number
  downvoteCount?: number
  processedNotes?: string
}

const kinds = [
  {
    kind: 'handheld',
    caller: (user: User | null) => mobileListingsRouter.createCaller(context(user)),
    create: (gameId: string, options: ReportOptions) =>
      fixtures.createListing(catalog, { gameId, deviceId }, options),
    hardware: async () => ({
      device: await db.device.findUniqueOrThrow({
        where: { id: deviceId },
        select: {
          id: true,
          modelName: true,
          brand: { select: { id: true, name: true } },
          soc: true,
        },
      }),
    }),
  },
  {
    kind: 'pc',
    caller: (user: User | null) => mobilePcListingsRouter.createCaller(context(user)),
    create: (gameId: string, options: ReportOptions) =>
      fixtures.createPcListing(catalog, { gameId, cpuId }, options),
    hardware: async () => ({
      cpu: await db.cpu.findUniqueOrThrow({
        where: { id: cpuId },
        select: { id: true, modelName: true, brand: { select: { id: true, name: true } } },
      }),
      gpu: null,
      os: PcOs.LINUX,
      osVersion: 'test',
      memorySize: 16,
    }),
  },
]

function idsOf(reports: { id: string }[]) {
  return reports.map((report) => report.id)
}

describe.each(kinds)('own $kind reports in the app', ({ caller, create, hardware }) => {
  async function readAll(user: User, limit: number) {
    const pages: string[][] = []
    let cursor: string | undefined
    do {
      const page = await caller(user).mine({ limit, cursor })
      pages.push(idsOf(page.items))
      cursor = page.nextCursor ?? undefined
    } while (cursor !== undefined && pages.length < 20)
    return pages
  }

  it('returns pending, approved and rejected reports of the author, newest first', async () => {
    const [author, other] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const game = await fixtures.createGame()
    const add = async (day: number, user: User, status: ApprovalStatus) =>
      (
        await create(game.id, {
          authorId: user.id,
          status,
          createdAt: new Date(Date.UTC(2026, 5, day)),
        })
      ).id
    const approved = await add(1, author, ApprovalStatus.APPROVED)
    const rejected = await add(2, author, ApprovalStatus.REJECTED)
    const pending = await add(3, author, ApprovalStatus.PENDING)
    for (const status of Object.values(ApprovalStatus)) await add(4, other, status)

    const page = await caller(author).mine()

    expect(page.items.map(({ id, status }) => ({ id, status }))).toEqual([
      { id: pending, status: ApprovalStatus.PENDING },
      { id: rejected, status: ApprovalStatus.REJECTED },
      { id: approved, status: ApprovalStatus.APPROVED },
    ])
    expect(page.nextCursor).toBeNull()
    expect(idsOf((await caller(author).mine({ status: ApprovalStatus.REJECTED })).items)).toEqual([
      rejected,
    ])
  })

  it("never returns someone else's reports, not even to a moderator or for a user ID in the input", async () => {
    const [author, moderator] = await Promise.all([
      fixtures.createUser(),
      fixtures.createUser({ role: Role.SUPER_ADMIN }),
    ])
    const game = await fixtures.createGame()
    for (const status of Object.values(ApprovalStatus)) {
      await create(game.id, { authorId: author.id, status })
    }
    const input = { limit: 50, userId: author.id, authorId: author.id }

    await expect(caller(moderator).mine(input)).resolves.toEqual({
      items: [],
      nextCursor: null,
      total: 0,
    })
    for (const status of Object.values(ApprovalStatus)) {
      expect((await caller(moderator).mine({ ...input, status })).items).toEqual([])
    }
  })

  it("does not reach someone else's reports with a cursor from their list", async () => {
    const [author, other] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const game = await fixtures.createGame()
    for (let day = 1; day <= 3; day += 1) {
      const createdAt = new Date(Date.UTC(2026, 5, day))
      await create(game.id, { authorId: author.id, status: ApprovalStatus.PENDING, createdAt })
    }
    const cursor = (await caller(author).mine({ limit: 1 })).nextCursor
    if (!cursor) throw new Error('The author has a second page')

    expect((await caller(author).mine({ cursor })).items).toHaveLength(2)
    expect((await caller(other).mine({ cursor })).items).toEqual([])
  })

  it('leaves out deleted reports', async () => {
    const author = await fixtures.createUser()
    const game = await fixtures.createGame()
    const kept = await create(game.id, { authorId: author.id })
    for (const status of Object.values(ApprovalStatus)) {
      await create(game.id, { authorId: author.id, status, deletedAt: new Date() })
    }

    expect(idsOf((await caller(author).mine()).items)).toEqual([kept.id])
  })

  it('includes reports for adult games and for games that wait for approval', async () => {
    const author = await fixtures.createUser()
    const adult = await fixtures.createGame({ isErotic: true })
    const waiting = await fixtures.createGame({ status: ApprovalStatus.PENDING })
    const reports = [
      await create(adult.id, { authorId: author.id }),
      await create(waiting.id, { authorId: author.id, status: ApprovalStatus.PENDING }),
    ]

    expect(idsOf((await caller(author).mine()).items).sort()).toEqual(idsOf(reports).sort())
  })

  it('pages without duplicates or gaps when reports share a creation time', async () => {
    const author = await fixtures.createUser()
    const game = await fixtures.createGame()
    const createdAt = new Date('2026-06-01T12:00:00.123Z')
    const ids: string[] = []
    for (let index = 0; index < 7; index += 1) {
      ids.push((await create(game.id, { authorId: author.id, createdAt })).id)
    }
    const newestFirst = ids.sort().reverse()

    const pages = await readAll(author, 2)

    expect(pages.map((page) => page.length)).toEqual([2, 2, 2, 1])
    expect(pages.flat()).toEqual(newestFirst)
    expect(await readAll(author, 7)).toEqual([newestFirst])
  })

  it('pages oldest first when asked, and counts the reports on all pages', async () => {
    const author = await fixtures.createUser()
    const game = await fixtures.createGame()
    const shared = new Date(Date.UTC(2026, 5, 1))
    const sameDay = [
      await create(game.id, { authorId: author.id, createdAt: shared }),
      await create(game.id, { authorId: author.id, createdAt: shared }),
    ]
    const later = await create(game.id, {
      authorId: author.id,
      status: ApprovalStatus.PENDING,
      createdAt: new Date(Date.UTC(2026, 5, 2)),
    })
    const oldestFirst = [...idsOf(sameDay).sort(), later.id]

    const input = { limit: 1, sortDirection: 'asc' } as const
    const ids: string[] = []
    let cursor: string | undefined
    for (let page = 0; page < oldestFirst.length; page += 1) {
      const result = await caller(author).mine({ ...input, cursor })
      expect(result.total).toBe(3)
      ids.push(...idsOf(result.items))
      cursor = result.nextCursor ?? undefined
    }

    expect(ids).toEqual(oldestFirst)
    expect(cursor).toBeUndefined()
    expect((await caller(author).mine({ status: ApprovalStatus.PENDING })).total).toBe(1)
  })

  it('keeps its place when a report is added between two pages', async () => {
    const author = await fixtures.createUser()
    const game = await fixtures.createGame()
    const newestFirst: string[] = []
    for (let day = 1; day <= 4; day += 1) {
      const createdAt = new Date(Date.UTC(2026, 5, day))
      newestFirst.unshift((await create(game.id, { authorId: author.id, createdAt })).id)
    }

    const first = await caller(author).mine({ limit: 2 })
    await create(game.id, { authorId: author.id, createdAt: new Date(Date.UTC(2026, 5, 9)) })
    const second = await caller(author).mine({ limit: 2, cursor: first.nextCursor ?? undefined })

    expect([...idsOf(first.items), ...idsOf(second.items)]).toEqual(newestFirst)
    expect(second.nextCursor).toBeNull()
  })

  it('returns 20 reports unless asked, and refuses more than 50', async () => {
    const author = await fixtures.createUser()
    const game = await fixtures.createGame()
    for (let index = 0; index < 21; index += 1) await create(game.id, { authorId: author.id })

    const page = await caller(author).mine()
    expect(page.items).toHaveLength(20)
    expect(page.nextCursor).not.toBeNull()
    expect((await caller(author).mine({ limit: 50 })).items).toHaveLength(21)
    await expect(caller(author).mine({ limit: 51 })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
  })

  it('refuses a signed-out caller', async () => {
    await expect(caller(null).mine()).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
  })

  it('returns exactly the fields of a list row, without the reviewer notes', async () => {
    const author = await fixtures.createUser()
    const game = await fixtures.createGame()
    const system = await db.system.findUniqueOrThrow({
      where: { id: game.systemId },
      select: { id: true, name: true, key: true },
    })
    const createdAt = new Date('2026-06-01T12:00:00Z')
    const report = await create(game.id, {
      authorId: author.id,
      status: ApprovalStatus.REJECTED,
      processedNotes: 'Reviewer note',
      createdAt,
      upvoteCount: 3,
      downvoteCount: 1,
    })

    const { items } = await caller(author).mine()

    expect(items).toEqual([
      {
        id: report.id,
        status: ApprovalStatus.REJECTED,
        createdAt,
        upVotes: 3,
        downVotes: 1,
        game: {
          id: game.id,
          title: game.title,
          imageUrl: null,
          boxartUrl: null,
          bannerUrl: null,
          system,
        },
        emulator: { id: catalog.emulator.id, name: catalog.emulator.name, logo: null },
        performance: {
          id: catalog.performance.id,
          label: catalog.performance.label,
          rank: 1,
          description: null,
        },
        ...(await hardware()),
      },
    ])
  })
})
