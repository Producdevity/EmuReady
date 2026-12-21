import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { mobileListingsRouter } from '@/server/api/routers/mobile/listings'
import { mobilePcListingsRouter } from '@/server/api/routers/mobile/pcListings'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('game-reports-page')
const visitor = {
  prisma: fixtures.db,
  headers: new Headers(),
  apiKey: null,
  viewerId: null,
  session: null,
}
const handheldReports = mobileListingsRouter.createCaller(visitor)
const pcReports = mobilePcListingsRouter.createCaller(visitor)

let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
})

afterAll(fixtures.cleanup)

interface PageInput {
  gameId: string
  limit: number
  cursor?: string
}

const kinds = [
  {
    kind: 'Handheld Reports',
    page: (input: PageInput) => handheldReports.byGamePaged(input),
    create: async (gameId: string, options: { authorId: string; createdAt: Date }) => {
      const device = await fixtures.createDevice()
      return fixtures.createListing(catalog, { gameId, deviceId: device.id }, options)
    },
  },
  {
    kind: 'PC Reports',
    page: (input: PageInput) => pcReports.byGamePaged(input),
    create: async (gameId: string, options: { authorId: string; createdAt: Date }) => {
      const cpu = await fixtures.createCpu()
      return fixtures.createPcListing(catalog, { gameId, cpuId: cpu.id }, options)
    },
  },
]

describe.each(kinds)('cursor pages of $kind', ({ page, create }) => {
  it('walks every report once, newest first, also when several share a time', async () => {
    const game = await fixtures.createGame()
    const author = await fixtures.createUser()
    const shared = new Date('2026-06-01T12:00:00Z')
    const createAt = async (createdAt: Date) =>
      (await create(game.id, { authorId: author.id, createdAt })).id
    const oldest = await createAt(new Date('2026-05-01T12:00:00Z'))
    const tied = [await createAt(shared), await createAt(shared), await createAt(shared)]
    const newest = await createAt(new Date('2026-07-01T12:00:00Z'))
    const expected = [newest, ...tied.toSorted().toReversed(), oldest]

    for (const limit of [1, 2, 3, 5, 50]) {
      const pages: string[][] = []
      let cursor: string | undefined
      do {
        const { items, nextCursor } = await page({ gameId: game.id, limit, cursor })
        pages.push(items.map((item) => item.id))
        cursor = nextCursor ?? undefined
      } while (cursor && pages.length <= expected.length)

      expect(pages.flat()).toEqual(expected)
      expect(pages).toHaveLength(Math.ceil(expected.length / limit))
    }
  })

  it('returns an empty page for a game without reports', async () => {
    const game = await fixtures.createGame()

    await expect(page({ gameId: game.id, limit: 20 })).resolves.toEqual({
      items: [],
      nextCursor: null,
    })
  })
})
