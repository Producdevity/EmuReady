import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { mobileListingsRouter } from '@/server/api/routers/mobile/listings'
import { mobilePcListingsRouter } from '@/server/api/routers/mobile/pcListings'
import { calculateWilsonScore } from '@/utils/wilson-score'
import { ApprovalStatus, type Prisma, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('mobile-game-reports')
const { db } = fixtures

function contextFor(user: User | null) {
  return {
    prisma: db,
    headers: new Headers(),
    apiKey: null,
    viewerId: user?.id ?? null,
    session: user
      ? {
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            permissions: [],
            showNsfw: false,
          },
        }
      : null,
  }
}

type Options = Pick<
  Prisma.ListingUncheckedCreateInput,
  'authorId' | 'createdAt' | 'status' | 'notes' | 'upvoteCount' | 'downvoteCount'
>
type Catalog = Awaited<ReturnType<typeof fixtures.createReportCatalog>>
interface PageInput {
  gameId: string
  limit?: number
  cursor?: string
}

const lists = [
  {
    kind: 'Handheld',
    hardware: { device: { modelName: expect.any(String), brand: { name: expect.any(String) } } },
    create: async (catalog: Catalog, gameId: string, options: Options) => {
      const deviceId = (await fixtures.createDevice()).id
      return (await fixtures.createListing(catalog, { gameId, deviceId }, options)).id
    },
    page: (user: User | null, input: PageInput) =>
      mobileListingsRouter.createCaller(contextFor(user)).byGamePaged(input),
  },
  {
    kind: 'PC',
    hardware: { cpu: { modelName: expect.any(String), brand: { name: expect.any(String) } } },
    create: async (catalog: Catalog, gameId: string, options: Options) => {
      const cpuId = (await fixtures.createCpu()).id
      return (await fixtures.createPcListing(catalog, { gameId, cpuId }, options)).id
    },
    page: (user: User | null, input: PageInput) =>
      mobilePcListingsRouter.createCaller(contextFor(user)).byGamePaged(input),
  },
]

afterAll(fixtures.cleanup)

describe.each(lists)('$kind Reports of a game in the app', ({ hardware, create, page }) => {
  let gameId: string
  let viewer: User
  let blockedReportId: string
  let newestFirst: string[]

  beforeAll(async () => {
    const author = await fixtures.createUser()
    const blocked = await fixtures.createUser()
    viewer = await fixtures.createUser()
    await db.userBlock.create({ data: { blockerId: viewer.id, blockedId: blocked.id } })
    const catalog = await fixtures.createReportCatalog()
    gameId = (await fixtures.createGame()).id

    const add = (day: number, options: Options = {}, target = gameId) =>
      create(catalog, target, {
        authorId: author.id,
        createdAt: new Date(Date.UTC(2026, 0, day)),
        ...options,
      })

    const oldest = await add(1)
    const sameDay = [await add(2), await add(2)].sort().reverse()
    const newest = await add(3, { notes: 'Runs at full speed', upvoteCount: 4, downvoteCount: 1 })
    blockedReportId = await add(4, { authorId: blocked.id })
    await add(5, { status: ApprovalStatus.REJECTED })
    await add(6, {}, (await fixtures.createGame()).id)
    newestFirst = [newest, ...sameDay, oldest]
  })

  async function readAllPages(user: User | null, limit: number) {
    const ids: string[] = []
    let cursor: string | undefined
    do {
      const { items, nextCursor } = await page(user, { gameId, limit, cursor })
      expect(items.length).toBeLessThanOrEqual(limit)
      ids.push(...items.map((report) => report.id))
      cursor = nextCursor ?? undefined
    } while (cursor)
    return ids
  }

  it('come newest first, page by page, without a repeat or a gap', async () => {
    for (const limit of [1, 2, 3, 50]) {
      expect(await readAllPages(null, limit)).toEqual([blockedReportId, ...newestFirst])
    }
  })

  it('leave out authors the viewer blocked', async () => {
    expect(await readAllPages(viewer, 2)).toEqual(newestFirst)
  })

  it('are an empty page for a game without reports', async () => {
    const empty = await fixtures.createGame()

    expect(await page(null, { gameId: empty.id })).toEqual({ items: [], nextCursor: null })
  })

  it('carry the votes, notes and names the app shows', async () => {
    const { items } = await page(viewer, { gameId, limit: 1 })

    expect(items[0]).toMatchObject({
      id: newestFirst[0],
      notes: 'Runs at full speed',
      upVotes: 4,
      downVotes: 1,
      successRate: calculateWilsonScore(4, 1),
      emulator: { name: expect.any(String) },
      performance: { label: expect.any(String), rank: 1 },
      ...hardware,
    })
  })

  it.each([{ limit: 51 }, { limit: 0 }, { cursor: 'not-a-cursor' }])(
    'cannot be read with %j',
    async (input) => {
      await expect(page(null, { gameId, ...input })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
    },
  )
})
