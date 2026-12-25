import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { getFirstGames, getFirstReports } from '@/server/api/first-pages'
import { ApprovalStatus } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'sec-fetch-mode': 'navigate' }),
}))

const fixtures = createRepositoryFixtures('first-pages')

let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>
let processor: { id: string }

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
  processor = await fixtures.createCpu()
})

afterAll(fixtures.cleanup)

const kinds = [
  {
    kind: 'handheld' as const,
    createReport: async (
      gameId: string,
      authorId: string,
      status: ApprovalStatus = ApprovalStatus.APPROVED,
    ) =>
      fixtures.createListing(
        catalog,
        { gameId, deviceId: (await fixtures.createDevice()).id },
        { authorId, status },
      ),
  },
  {
    kind: 'pc' as const,
    createReport: async (
      gameId: string,
      authorId: string,
      status: ApprovalStatus = ApprovalStatus.APPROVED,
    ) => fixtures.createPcListing(catalog, { gameId, cpuId: processor.id }, { authorId, status }),
  },
]

describe.each(kinds)('the first rows for a visitor, $kind', ({ kind, createReport }) => {
  it('hold only what everyone may see', async () => {
    const system = await fixtures.createSystem()
    const [author, game, hidden, erotic] = await Promise.all([
      fixtures.createUser(),
      fixtures.createGame({ systemId: system.id }),
      fixtures.createGame({ systemId: system.id }),
      fixtures.createGame({ systemId: system.id, isErotic: true }),
    ])
    const [approved] = await Promise.all([
      createReport(game.id, author.id),
      createReport(game.id, author.id, ApprovalStatus.PENDING),
      createReport(hidden.id, author.id, ApprovalStatus.REJECTED),
      createReport(erotic.id, author.id),
    ])
    const address = { systemIds: system.id }

    const reports = await getFirstReports(kind, Promise.resolve(address))
    const games = await getFirstGames(Promise.resolve({ ...address, type: kind }))

    expect(reports?.data.reports.map((report) => report.id)).toEqual([approved.id])
    expect(games?.data.games).toMatchObject([{ id: game.id, reportCount: 1 }])
  })
})
