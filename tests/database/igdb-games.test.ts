import axios, { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { GameCatalogRepository } from '@/features/games/catalog/server/game-catalog.repository'
import { igdbRequestLimit } from '@/features/games/catalog/server/igdb-game.service'
import { APP_ERROR_CODES } from '@/lib/errors'
import { MAX_GAME_TITLE_LENGTH } from '@/schemas/game'
import { mobileGamesRouter } from '@/server/api/routers/mobile/games'
import { igdbSearchCache } from '@/server/utils/cache'
import { normalizeString } from '@/utils/text'
import { ApprovalStatus, Role } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('@/server/cache/invalidation', () => ({
  invalidateListPages: vi.fn(async () => undefined),
  invalidateSitemap: vi.fn(async () => undefined),
  revalidateByTag: vi.fn(async () => undefined),
}))
vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }))

const DS = 20
const WII = 5
const EROTIC_THEME = { id: 42, name: 'Erotic' }
const BUFFER = 5

const fixtures = createRepositoryFixtures('igdb-games')
const { db, prefix } = fixtures
const post = vi.spyOn(axios, 'post')

let ds: { id: string; name: string }
let wii: { id: string; name: string }
let nextIgdbId = 900_000

beforeAll(async () => {
  ds = await db.system.create({ data: { name: `${prefix}-Nintendo DS` } })
  wii = await db.system.create({ data: { name: `${prefix}-Nintendo Wii` } })
})

afterAll(fixtures.cleanup)

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_IGDB_CLIENT_ID', 'client')
  vi.stubEnv('IGDB_CLIENT_KEY', 'secret')
  igdbRequestLimit.clear()
  igdbSearchCache.clear()
  post.mockReset()
})

function igdbGame(title: string, options: { platforms?: number[]; themes?: object[] } = {}) {
  nextIgdbId += 1
  return {
    id: nextIgdbId,
    name: `${prefix} ${title}`,
    first_release_date: Date.UTC(2006, 2, 20) / 1000,
    cover: { id: 1, image_id: 'cover', url: '//images.igdb.com/cover.jpg', width: 90, height: 128 },
    platforms: (options.platforms ?? [DS]).map((id) => ({ id, name: `Platform ${id}` })),
    themes: options.themes,
  }
}

function respondWith(result: unknown) {
  post.mockImplementation(async (url) => {
    if (url.includes('oauth2/token')) return { data: { access_token: 'token', expires_in: 3600 } }
    if (result instanceof Error) throw result
    return { data: result }
  })
}

function igdbRequests() {
  return post.mock.calls.filter(([url]) => url.includes('/games')).map(([, body]) => String(body))
}

function failure(status?: number) {
  const config = { headers: new AxiosHeaders() }
  const response = status
    ? ({ status, statusText: 'Failed', data: {}, headers: {}, config } satisfies AxiosResponse)
    : undefined
  return new AxiosError('failed', undefined, config, null, response)
}

async function signIn(options: { role?: Role; showNsfw?: boolean } = {}) {
  const user = await fixtures.createUser({ role: options.role })
  const caller = mobileGamesRouter.createCaller({
    prisma: db,
    headers: new Headers(),
    apiKey: null,
    viewerId: user.id,
    session: {
      user: {
        id: user.id,
        email: null,
        name: null,
        role: user.role,
        permissions: [],
        showNsfw: options.showNsfw ?? false,
      },
    },
  })
  return { user, caller }
}

function knownGame(title: string, options: Parameters<typeof fixtures.createGame>[0] = {}) {
  const fullTitle = `${prefix} ${title}`
  return fixtures.createGame({
    systemId: ds.id,
    title: fullTitle,
    normalizedTitle: normalizeString(fullTitle),
    ...options,
  })
}

function submittedGames(userId: string, count: number, status: ApprovalStatus) {
  return Promise.all(
    Array.from({ length: count }, () =>
      fixtures.createGame({ systemId: ds.id, submittedBy: userId, status }),
    ),
  )
}

describe('access', () => {
  it('refuses visitors', async () => {
    const visitor = mobileGamesRouter.createCaller({
      prisma: db,
      headers: new Headers(),
      apiKey: null,
      viewerId: null,
      session: null,
    })
    const unauthorized = { code: 'UNAUTHORIZED' }

    await expect(visitor.searchIgdb({ query: 'Metroid' })).rejects.toMatchObject(unauthorized)
    await expect(visitor.addFromIgdb({ igdbId: 1, systemId: ds.id })).rejects.toMatchObject(
      unauthorized,
    )
    await expect(visitor.submissionBalance()).rejects.toMatchObject(unauthorized)
    await expect(visitor.addedByMe()).rejects.toMatchObject(unauthorized)
    expect(post).not.toHaveBeenCalled()
  })
})

describe('searchIgdb', () => {
  it('gives a row for each system EmuReady has', async () => {
    const { caller } = await signIn()
    const game = igdbGame('Two systems', { platforms: [WII, DS, 99_999] })
    respondWith([game])

    const { games } = await caller.searchIgdb({ query: 'Two systems' })

    const ours = games.filter(({ system }) => [ds.id, wii.id].includes(system.id))
    expect(ours).toEqual([
      {
        igdbId: game.id,
        title: game.name,
        year: 2006,
        coverUrl: 'https://images.igdb.com/igdb/image/upload/t_cover_big/cover.jpg',
        system: { id: ds.id, key: null, name: ds.name },
        existing: null,
      },
      expect.objectContaining({ system: { id: wii.id, key: null, name: wii.name } }),
    ])
  })

  it('looks only for games of the chosen system', async () => {
    const { caller } = await signIn()
    respondWith([igdbGame('One system', { platforms: [WII, DS] })])

    const { games } = await caller.searchIgdb({ query: 'One system', systemId: ds.id })

    expect(games.map(({ system }) => system.id)).toEqual([ds.id])
    expect(igdbRequests()[0]).toContain(`platforms = (${DS})`)
  })

  it('finds nothing for a system that IGDB does not have', async () => {
    const { caller } = await signIn()
    const system = await fixtures.createSystem()

    expect(await caller.searchIgdb({ query: 'Celeste', systemId: system.id })).toEqual({
      games: [],
    })
    expect(post).not.toHaveBeenCalled()
  })

  it('knows a game by its IGDB ID, or else by its title without signs and accents', async () => {
    const { caller } = await signIn()
    const byId = igdbGame('Renamed by a moderator')
    const byTitle = igdbGame('Pokémon: Black™ Version')
    const other = igdbGame('N++')
    const onOtherSystem = igdbGame('Elsewhere')
    respondWith([byId, byTitle, other, onOtherSystem])
    const known = await knownGame('Another title', { metadata: { igdbId: byId.id } })
    const sameTitle = await knownGame('Pokemon - Black Version', { status: ApprovalStatus.PENDING })
    await knownGame('N+')
    await knownGame('Elsewhere', { systemId: wii.id })

    const { games } = await caller.searchIgdb({ query: 'Known', systemId: ds.id })

    expect(games.map(({ existing }) => existing)).toEqual([
      { id: known.id, status: ApprovalStatus.APPROVED },
      { id: sameTitle.id, status: ApprovalStatus.PENDING },
      null,
      null,
    ])
  })

  it('tells games with almost the same title apart by their IGDB ID', async () => {
    const { caller } = await signIn()
    const second = igdbGame('Puyo!!')
    const numeral = igdbGame('Fantasy Ⅲ')
    const circled = igdbGame('Quest ❷')
    respondWith([second, numeral, circled])
    await knownGame('Puyo', { metadata: { igdbId: igdbGame('Puyo').id } })
    await knownGame('Fantasy Ⅱ')
    await knownGame('Quest ❶')

    const { games } = await caller.searchIgdb({ query: 'Almost', systemId: ds.id })
    const added = await caller.addFromIgdb({ igdbId: second.id, systemId: ds.id })

    expect(games.map(({ existing }) => existing)).toEqual([null, null, null])
    expect(added.created).toBe(true)
  })

  it('finds an older game without a normalized title', async () => {
    const { caller } = await signIn()
    const game = igdbGame('Pokémon Écarlate')
    respondWith([game])
    const known = await knownGame('Pokémon: Écarlate', { normalizedTitle: null })

    const { games } = await caller.searchIgdb({ query: 'Older', systemId: ds.id })

    expect(games[0].existing?.id).toBe(known.id)
  })

  it('gives a year for a release at the start of 1970, and none without a date', async () => {
    const { caller } = await signIn()
    respondWith([
      { ...igdbGame('First second'), first_release_date: 0 },
      { ...igdbGame('No date'), first_release_date: undefined },
    ])

    const { games } = await caller.searchIgdb({ query: 'Years', systemId: ds.id })

    expect(games.map(({ year }) => year)).toEqual([1970, null])
  })

  it('prefers a game that can be used over a rejected one', async () => {
    const { caller } = await signIn()
    const game = igdbGame('Submitted twice')
    respondWith([game])
    await knownGame('Submitted twice!', {
      metadata: { igdbId: game.id },
      status: ApprovalStatus.REJECTED,
    })
    const approved = await knownGame('Submitted twice')

    const { games } = await caller.searchIgdb({ query: 'Submitted twice', systemId: ds.id })
    const added = await caller.addFromIgdb({ igdbId: game.id, systemId: ds.id })

    expect(games[0].existing?.id).toBe(approved.id)
    expect(added).toMatchObject({ created: false, game: { id: approved.id } })
  })

  it('shows adult games only to accounts that chose to see them', async () => {
    const { caller } = await signIn()
    const { caller: adultCaller } = await signIn({ showNsfw: true })
    const adult = igdbGame('Adult', { themes: [EROTIC_THEME] })
    const markedHere = igdbGame('Marked here')
    respondWith([adult, markedHere])
    await knownGame('Marked here', { isErotic: true })

    const hidden = await caller.searchIgdb({ query: 'Adult', systemId: ds.id })
    const shown = await adultCaller.searchIgdb({ query: 'Adult', systemId: ds.id })

    expect(hidden.games).toEqual([])
    expect(shown.games.map(({ igdbId }) => igdbId)).toEqual([adult.id, markedHere.id])
  })

  it('asks IGDB once for the same search', async () => {
    const { caller } = await signIn()
    const { caller: otherCaller } = await signIn()
    respondWith([igdbGame('Cached')])

    await caller.searchIgdb({ query: 'Cached  Game', systemId: ds.id })
    await otherCaller.searchIgdb({ query: ' cached game', systemId: ds.id })

    expect(igdbRequests()).toHaveLength(1)
  })

  it('limits how often one user makes the server ask IGDB', async () => {
    const { caller } = await signIn()
    const { caller: otherCaller } = await signIn()
    respondWith([])

    for (let search = 0; search < 30; search += 1) {
      await caller.searchIgdb({ query: `Search ${search}`, systemId: ds.id })
    }

    await expect(caller.searchIgdb({ query: 'One more', systemId: ds.id })).rejects.toMatchObject({
      code: 'TOO_MANY_REQUESTS',
    })
    await expect(caller.addFromIgdb({ igdbId: 1, systemId: ds.id })).rejects.toMatchObject({
      code: 'TOO_MANY_REQUESTS',
    })
    expect(igdbRequests()).toHaveLength(30)
    expect(await caller.searchIgdb({ query: 'Search 1', systemId: ds.id })).toEqual({ games: [] })
    expect(await otherCaller.searchIgdb({ query: 'One more', systemId: ds.id })).toEqual({
      games: [],
    })
  })

  it('tells a busy IGDB apart from one that is down, and keeps neither answer', async () => {
    const { caller } = await signIn()
    const search = () => caller.searchIgdb({ query: 'Unlucky', systemId: ds.id })

    respondWith(failure(429))
    await expect(search()).rejects.toMatchObject({
      code: 'TOO_MANY_REQUESTS',
      cause: { code: APP_ERROR_CODES.IGDB_BUSY },
    })
    respondWith(failure())
    await expect(search()).rejects.toMatchObject({ code: 'INTERNAL_SERVER_ERROR' })
    respondWith([igdbGame('Unlucky')])
    expect((await search()).games).toHaveLength(1)
  })
})

describe('addFromIgdb', () => {
  it('adds a waiting game with the title and pictures of IGDB', async () => {
    const { user, caller } = await signIn()
    const game = igdbGame('New')
    respondWith([game])

    const added = await caller.addFromIgdb({ igdbId: game.id, systemId: ds.id })

    expect(added).toMatchObject({
      created: true,
      game: {
        title: game.name,
        status: ApprovalStatus.PENDING,
        boxartUrl: 'https://images.igdb.com/igdb/image/upload/t_cover_big/cover.jpg',
        isErotic: false,
        metadata: { igdbId: game.id },
        system: { id: ds.id },
      },
    })
    expect(await db.game.findUniqueOrThrow({ where: { id: added.game.id } })).toMatchObject({
      submittedBy: user.id,
      normalizedTitle: normalizeString(game.name),
      approvedBy: null,
    })
    expect(await caller.byId({ id: added.game.id })).toMatchObject({
      status: ApprovalStatus.PENDING,
    })
    expect(await caller.addedByMe()).toEqual({
      games: [{ id: added.game.id, status: ApprovalStatus.PENDING }],
    })
  })

  it('shortens a title that is longer than a game may have', async () => {
    const { caller } = await signIn()
    const game = igdbGame('a'.repeat(MAX_GAME_TITLE_LENGTH))
    respondWith([game])

    const added = await caller.addFromIgdb({ igdbId: game.id, systemId: ds.id })

    expect(added.game.title).toBe(game.name.slice(0, MAX_GAME_TITLE_LENGTH))
  })

  it('approves the game of an author at once', async () => {
    const { caller } = await signIn({ role: Role.AUTHOR })
    const game = igdbGame('By an author')
    respondWith([game])

    const added = await caller.addFromIgdb({ igdbId: game.id, systemId: ds.id })

    expect(added.game.status).toBe(ApprovalStatus.APPROVED)
  })

  it('returns the same game for a second try without asking IGDB again', async () => {
    const { caller } = await signIn()
    const game = igdbGame('Lost connection')
    respondWith([game])

    const first = await caller.addFromIgdb({ igdbId: game.id, systemId: ds.id })
    const second = await caller.addFromIgdb({ igdbId: game.id, systemId: ds.id })

    expect(second).toMatchObject({ created: false, game: { id: first.game.id } })
    expect(igdbRequests()).toHaveLength(1)
  })

  it('creates one game when two people add it at the same moment', async () => {
    const [first, second] = [await signIn(), await signIn()]
    const game = igdbGame('Same moment')
    respondWith([game])
    const bothAsked = Promise.withResolvers<void>()
    const answer = post.getMockImplementation()
    let asked = 0
    post.mockImplementation(async (...request) => {
      if (request[0].includes('/games')) {
        asked += 1
        if (asked === 2) bothAsked.resolve()
        await bothAsked.promise
      }
      return answer?.(...request)
    })

    const answers = await Promise.all(
      [first, second].map(({ caller }) => caller.addFromIgdb({ igdbId: game.id, systemId: ds.id })),
    )

    expect(answers.filter(({ created }) => created)).toHaveLength(1)
    expect(answers[0].game.id).toBe(answers[1].game.id)
    expect(await db.game.count({ where: { title: game.name } })).toBe(1)
  })

  it('refuses a title that was rejected, with its own code', async () => {
    const { caller } = await signIn()
    const game = igdbGame('Rejected')
    respondWith([game])
    const rejected = await knownGame('Rejected', { status: ApprovalStatus.REJECTED })

    await expect(caller.addFromIgdb({ igdbId: game.id, systemId: ds.id })).rejects.toMatchObject({
      code: 'CONFLICT',
      cause: { code: APP_ERROR_CODES.GAME_REJECTED, gameId: rejected.id },
    })
    expect(await db.game.count({ where: { title: game.name } })).toBe(1)
  })

  it('does not add an adult game for an account that hides them', async () => {
    const { caller } = await signIn()
    const { caller: adultCaller } = await signIn({ showNsfw: true })
    const game = igdbGame('Adult to add', { themes: [EROTIC_THEME] })
    respondWith([game])
    const add = { igdbId: game.id, systemId: ds.id }

    await expect(caller.addFromIgdb(add)).rejects.toMatchObject({ code: 'NOT_FOUND' })
    expect(await adultCaller.addFromIgdb(add)).toMatchObject({
      created: true,
      game: { isErotic: true },
    })
    await expect(caller.addFromIgdb(add)).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('refuses a system the game was not released on, and a game IGDB does not have', async () => {
    const { caller } = await signIn()
    const game = igdbGame('Only on DS')
    respondWith([game])
    await expect(caller.addFromIgdb({ igdbId: game.id, systemId: wii.id })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })

    respondWith([])
    await expect(caller.addFromIgdb({ igdbId: 1, systemId: ds.id })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })

  it('adds nothing while IGDB is down', async () => {
    const { caller } = await signIn()
    respondWith(failure())

    await expect(caller.addFromIgdb({ igdbId: 1, systemId: ds.id })).rejects.toMatchObject({
      code: 'INTERNAL_SERVER_ERROR',
    })
    expect(await caller.addedByMe()).toEqual({ games: [] })
  })
})

describe('the limit for added games', () => {
  it('refuses the next game but still returns games EmuReady has', async () => {
    const { user, caller } = await signIn()
    const added = igdbGame('Over the limit')
    const known = await knownGame('Known at the limit')
    await submittedGames(user.id, BUFFER, ApprovalStatus.PENDING)

    respondWith([added])
    expect(await caller.submissionBalance()).toEqual({
      canAdd: false,
      buffer: BUFFER,
      reportsNeeded: 1,
    })
    await expect(caller.addFromIgdb({ igdbId: added.id, systemId: ds.id })).rejects.toMatchObject({
      code: 'BAD_REQUEST',
      cause: { code: APP_ERROR_CODES.GAME_SUBMISSION_LIMIT_EXCEEDED, reportsNeeded: 1 },
    })

    respondWith([{ ...added, name: known.title }])
    expect(await caller.addFromIgdb({ igdbId: added.id, systemId: ds.id })).toMatchObject({
      created: false,
      game: { id: known.id },
    })
  })

  it('returns the game when the same request took the last place just before', async () => {
    const { user, caller } = await signIn()
    const game = igdbGame('Last place')
    await submittedGames(user.id, BUFFER - 1, ApprovalStatus.PENDING)
    respondWith([game])
    const counts = vi.spyOn(GameCatalogRepository.prototype, 'submissionCounts')
    const first = Promise.withResolvers<{ id: string }>()
    counts.mockImplementationOnce(async function (this: GameCatalogRepository, userId) {
      first.resolve(await knownGame('Last place', { submittedBy: user.id }))
      return this.submissionCounts(userId)
    })

    const answer = await caller.addFromIgdb({ igdbId: game.id, systemId: ds.id })

    expect(answer).toMatchObject({ created: false, game: { id: (await first.promise).id } })
    counts.mockRestore()
  })

  it('does not count rejected games, and makes room for each report', async () => {
    const { user, caller } = await signIn()
    await submittedGames(user.id, 2, ApprovalStatus.REJECTED)
    const [game] = await submittedGames(user.id, BUFFER - 1, ApprovalStatus.APPROVED)
    expect(await caller.submissionBalance()).toMatchObject({ canAdd: true, reportsNeeded: 0 })

    await submittedGames(user.id, 1, ApprovalStatus.PENDING)
    expect(await caller.submissionBalance()).toMatchObject({ canAdd: false, reportsNeeded: 1 })

    const device = await fixtures.createDevice()
    await fixtures.createListing(
      await fixtures.createReportCatalog(),
      { gameId: game.id, deviceId: device.id },
      { authorId: user.id },
    )
    expect(await caller.submissionBalance()).toMatchObject({ canAdd: true, reportsNeeded: 0 })
  })

  it('does not apply to authors', async () => {
    const { user, caller } = await signIn({ role: Role.AUTHOR })
    await submittedGames(user.id, BUFFER + 1, ApprovalStatus.APPROVED)

    expect(await caller.submissionBalance()).toEqual({
      canAdd: true,
      buffer: BUFFER,
      reportsNeeded: 0,
    })
  })
})
