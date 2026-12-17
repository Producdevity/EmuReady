import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { gamesRouter } from './games'
import { coreRouter } from './listings/core'
import type * as ReportReads from '@/server/api/utils/report-reads'

vi.unmock('@orm')
vi.unmock('@orm/client')
vi.unmock('@/server/api/trpc')
vi.unmock('@/server/api/root')
const queries = vi.hoisted(() => ({ games: vi.fn(), reports: vi.fn() }))
vi.mock('@/server/repositories/games.repository', () => ({
  GamesRepository: class {
    list = queries.games
  },
}))
vi.mock('@/server/api/utils/report-reads', async (importOriginal) => ({
  ...(await importOriginal<typeof ReportReads>()),
  reportLists: () => ({ handheldPage: queries.reports }),
}))
const emptyPagination = {
  total: 0,
  pages: 0,
  page: 1,
  offset: 0,
  limit: 20,
  hasNextPage: false,
  hasPreviousPage: false,
}
const context = { prisma, session: null, headers: new Headers() }

beforeEach(() => {
  vi.clearAllMocks()
  queries.games.mockResolvedValue({ games: [], pagination: emptyPagination })
  queries.reports.mockResolvedValue({ listings: [], pagination: emptyPagination })
})

describe.each(['games', 'handheld reports'] as const)('%s search input', (kind) => {
  it.each(['resolution=1080', '1 < 2', 'javascript: 日本語'])(
    'passes the text %s to the parameterized repository query',
    async (search) => {
      if (kind === 'games') await gamesRouter.createCaller(context).get({ search: ` ${search} ` })
      else await coreRouter.createCaller(context).get({ searchTerm: ` ${search} ` })
      const query = kind === 'games' ? queries.games : queries.reports
      const filters = expect.objectContaining({ search: expect.stringContaining(search) })
      if (kind === 'games') expect(query).toHaveBeenCalledWith(filters)
      else expect(query).toHaveBeenCalledWith(filters, expect.anything())
    },
  )
})
