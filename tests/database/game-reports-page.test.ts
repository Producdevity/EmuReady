import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { GameReportsRepository } from '@/features/reports/game-reports/server/game-reports.repository'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('game-reports-page')
const repository = new GameReportsRepository(fixtures.db)
const visitor = { id: null, role: null, permissions: null, showNsfw: null }

let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
})

afterAll(fixtures.cleanup)

type PageInput = Parameters<typeof repository.pageByGame>[0]

const kinds = [
  {
    kind: 'Handheld Reports',
    page: (input: PageInput) => repository.pageByGame(input),
    create: async (gameId: string, options: { authorId: string; createdAt: Date }) => {
      const device = await fixtures.createDevice()
      return fixtures.createListing(catalog, { gameId, deviceId: device.id }, options)
    },
  },
  {
    kind: 'PC Reports',
    page: (input: PageInput) => repository.pcPageByGame(input),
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

    const walked: string[] = []
    let after: PageInput['after']
    for (;;) {
      const records = await page({
        gameId: game.id,
        viewer: visitor,
        hiddenUserIds: [],
        after,
        take: 2,
      })
      walked.push(...records.map((record) => record.id))
      after = records.at(-1)
      if (!after) break
    }

    expect(walked).toEqual([newest, ...tied.toSorted().toReversed(), oldest])
  })

  it('leaves out authors the viewer does not see', async () => {
    const game = await fixtures.createGame()
    const [author, hidden] = [await fixtures.createUser(), await fixtures.createUser()]
    const createdAt = new Date('2026-06-01T12:00:00Z')
    const shown = await create(game.id, { authorId: author.id, createdAt })
    await create(game.id, { authorId: hidden.id, createdAt })

    const records = await page({
      gameId: game.id,
      viewer: visitor,
      hiddenUserIds: [hidden.id],
      after: undefined,
      take: 10,
    })

    expect(records.map((record) => record.id)).toEqual([shown.id])
  })
})
