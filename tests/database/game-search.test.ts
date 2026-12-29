import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { gamesRouter } from '@/server/api/routers/games'
import { normalizeString } from '@/utils/text'
import { ApprovalStatus, type Game } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('game-search')
const { db, prefix } = fixtures

let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>
let systemId: string
let deviceId: string
let cpuId: string
let authorId: string

const visitor = gamesRouter.createCaller({ prisma: db, headers: new Headers(), session: null })

async function createGame(title: string, data: Partial<Game> = {}) {
  const game = await fixtures.createGame({ systemId })
  return db.game.update({
    where: { id: game.id },
    data: { title, normalizedTitle: normalizeString(title), ...data, metadata: undefined },
  })
}

async function report(
  gameId: string,
  options: { authorId?: string; status?: ApprovalStatus } = {},
) {
  await fixtures.createListing(catalog, { gameId, deviceId }, { authorId, ...options })
}

async function pcReport(gameId: string) {
  await fixtures.createPcListing(catalog, { gameId, cpuId }, { authorId })
}

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
  systemId = (await fixtures.createSystem()).id
  deviceId = (await fixtures.createDevice()).id
  cpuId = (await fixtures.createCpu()).id
  authorId = (await fixtures.createUser()).id
})

afterAll(fixtures.cleanup)

describe('games.search', () => {
  it('counts Handheld and PC Reports together and lists the most reported game first', async () => {
    const quiet = await createGame(`${prefix} rank quiet`)
    const busy = await createGame(`${prefix} rank busy`)
    await report(quiet.id)
    await report(busy.id)
    await pcReport(busy.id)

    const { games } = await visitor.search({ query: `${prefix} rank` })

    expect(games.map((game) => [game.id, game.reportCount])).toEqual([
      [busy.id, 2],
      [quiet.id, 1],
    ])
  })

  it('puts the exact title before a game with more reports', async () => {
    const exact = await createGame(`${prefix} exact`)
    const sequel = await createGame(`${prefix} exact 2`)
    await report(sequel.id)

    const { games } = await visitor.search({ query: ` ${prefix.toUpperCase()}  exact ` })

    expect(games.map((game) => game.id)).toEqual([exact.id, sequel.id])
  })

  it('finds words in any order and ignores accents', async () => {
    const game = await createGame(`${prefix} Pokémon Édition`)

    const { games } = await visitor.search({ query: `edition ${prefix} pokemon` })

    expect(games.map((found) => found.id)).toEqual([game.id])
  })

  it('takes wildcard characters literally', async () => {
    await createGame(`${prefix} wild card`)

    expect(await visitor.search({ query: `${prefix} wild%card` })).toEqual({ games: [], total: 0 })
    expect(await visitor.search({ query: `${prefix} wild_card` })).toEqual({ games: [], total: 0 })
  })

  it('leaves out pending games, adult games, and reports the public cannot see', async () => {
    const banned = await fixtures.createUser()
    await db.userBan.create({ data: { userId: banned.id, reason: 'test' } })
    const visible = await createGame(`${prefix} public`)
    await report(visible.id)
    await report(visible.id, { status: ApprovalStatus.PENDING })
    await report(visible.id, { authorId: banned.id })
    await createGame(`${prefix} public pending`, { status: ApprovalStatus.PENDING })
    await createGame(`${prefix} public adult`, { isErotic: true })

    const { games } = await visitor.search({ query: `${prefix} public` })

    expect(games.map((game) => [game.id, game.reportCount])).toEqual([[visible.id, 1]])
  })

  it('returns at most six games and says how many match', async () => {
    for (const number of [1, 2, 3, 4, 5, 6, 7]) await createGame(`${prefix} many ${number}`)

    const { games, total } = await visitor.search({ query: `${prefix} many` })

    expect(games).toHaveLength(6)
    expect(total).toBe(7)
  })
})
