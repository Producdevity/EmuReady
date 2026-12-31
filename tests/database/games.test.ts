import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createBrowseGamesService } from '@/features/reports/games/server/browse-games.service'
import { gamesRouter } from '@/server/api/routers/games'
import { mobileGamesRouter } from '@/server/api/routers/mobile/games'
import { type GameFilters, GamesRepository } from '@/server/repositories/games.repository'
import { browsedGamesCache } from '@/server/utils/cache/instances'
import { PERMISSIONS } from '@/utils/permission-system'
import { normalizeString } from '@/utils/text'
import { ApprovalStatus, Role } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('games')
const { db, prefix } = fixtures
const repository = new GamesRepository(db)

function listGames(filters: Partial<GameFilters>) {
  return repository.list({ limit: 20, ...filters })
}

function mobile(showNsfw = false) {
  return mobileGamesRouter.createCaller({
    prisma: db,
    headers: new Headers(),
    apiKey: null,
    viewerId: null,
    session: showNsfw
      ? {
          user: {
            id: 'viewer',
            email: null,
            name: null,
            role: Role.USER,
            permissions: [],
            showNsfw,
          },
        }
      : null,
  })
}

let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>
let device: Awaited<ReturnType<typeof fixtures.createDevice>>
let cpu: Awaited<ReturnType<typeof fixtures.createCpu>>

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
  device = await fixtures.createDevice()
  cpu = await fixtures.createCpu()
})

afterAll(fixtures.cleanup)

function createGame(title: string, options: Parameters<typeof fixtures.createGame>[0] = {}) {
  return fixtures.createGame({ title, normalizedTitle: normalizeString(title), ...options })
}

async function addHandheldReport(gameId: string, options = {}) {
  return fixtures.createListing(catalog, { gameId, deviceId: device.id }, options)
}

async function addPcReport(gameId: string) {
  return fixtures.createPcListing(catalog, { gameId, cpuId: cpu.id })
}

function titles(games: { title: string }[]) {
  return games.map((game) => game.title.replace(`${prefix}-`, '').replace(`${prefix} `, ''))
}

describe('listing games', () => {
  it('shows the public only approved games, sorted by title by default', async () => {
    const system = await fixtures.createSystem()
    await createGame(`${prefix}-b`, { systemId: system.id })
    await createGame(`${prefix}-a`, { systemId: system.id })
    await createGame(`${prefix}-pending`, { systemId: system.id, status: ApprovalStatus.PENDING })
    await createGame(`${prefix}-rejected`, {
      systemId: system.id,
      status: ApprovalStatus.REJECTED,
    })

    const result = await listGames({ systemId: system.id })

    expect(titles(result.games)).toEqual(['a', 'b'])
    expect(result.pagination.total).toBe(2)
  })

  it('shows a signed-in user approved games and their own pending ones, not other pending ones', async () => {
    const system = await fixtures.createSystem()
    const user = await fixtures.createUser()
    const other = await fixtures.createUser()
    await createGame(`${prefix}-approved`, { systemId: system.id })
    await createGame(`${prefix}-mine`, {
      systemId: system.id,
      status: ApprovalStatus.PENDING,
      submittedBy: user.id,
    })
    await createGame(`${prefix}-theirs`, {
      systemId: system.id,
      status: ApprovalStatus.PENDING,
      submittedBy: other.id,
    })
    await createGame(`${prefix}-mine-rejected`, {
      systemId: system.id,
      status: ApprovalStatus.REJECTED,
      submittedBy: user.id,
    })

    const all = await listGames({ systemId: system.id, userId: user.id })
    const onlyPending = await listGames({
      systemId: system.id,
      userId: user.id,
      status: ApprovalStatus.PENDING,
    })

    expect(titles(all.games)).toEqual(['approved', 'mine'])
    expect(titles(onlyPending.games)).toEqual(['mine'])
  })

  it('lets admins see every game and filter by status and submitter, with the submitter id and name', async () => {
    const system = await fixtures.createSystem()
    const admin = await fixtures.createUser({ role: Role.ADMIN })
    const submitter = await fixtures.createUser({ name: 'Submitter' })
    await createGame(`${prefix}-approved`, { systemId: system.id })
    await createGame(`${prefix}-pending`, {
      systemId: system.id,
      status: ApprovalStatus.PENDING,
      submittedBy: submitter.id,
    })
    await createGame(`${prefix}-rejected`, {
      systemId: system.id,
      status: ApprovalStatus.REJECTED,
    })
    const asAdmin = { systemId: system.id, userId: admin.id, userRole: Role.ADMIN }

    const all = await listGames(asAdmin)
    const rejected = await listGames({ ...asAdmin, status: ApprovalStatus.REJECTED })
    const bySubmitter = await listGames({ ...asAdmin, submittedBy: submitter.id })

    expect(titles(all.games)).toEqual(['approved', 'pending', 'rejected'])
    expect(titles(rejected.games)).toEqual(['rejected'])
    expect(titles(bySubmitter.games)).toEqual(['pending'])
    expect(bySubmitter.games[0]).toHaveProperty('submitter', {
      id: submitter.id,
      name: 'Submitter',
    })
  })

  it('does not expose submitters to moderators or regular users', async () => {
    const system = await fixtures.createSystem()
    await createGame(`${prefix}-game`, { systemId: system.id })

    const moderator = await listGames({ systemId: system.id, userRole: Role.MODERATOR })

    expect(moderator.games[0]).not.toHaveProperty('submitter')
  })

  it('requires every searched word to be in the title, ignoring case and accents', async () => {
    const system = await fixtures.createSystem()
    await createGame(`${prefix} Pokémon Légends`, { systemId: system.id })
    await createGame(`${prefix} Pokémon Snap`, { systemId: system.id })

    const both = await listGames({ systemId: system.id, search: 'POKEMON legends' })
    const shared = await listGames({ systemId: system.id, search: 'pokemon' })
    const none = await listGames({ systemId: system.id, search: 'pokemon zelda' })
    const blank = await listGames({ systemId: system.id, search: '   ' })
    const signs = await listGames({ systemId: system.id, search: '!!!' })

    expect(titles(both.games)).toEqual(['Pokémon Légends'])
    expect(shared.games).toHaveLength(2)
    expect(none.games).toEqual([])
    expect(blank.games).toHaveLength(2)
    expect(signs).toMatchObject({ games: [], pagination: { total: 0 } })
  })

  it('filters by whether a game has handheld or PC reports', async () => {
    const system = await fixtures.createSystem()
    const handheld = await createGame(`${prefix}-handheld`, { systemId: system.id })
    const pc = await createGame(`${prefix}-pc`, { systemId: system.id })
    await createGame(`${prefix}-none`, { systemId: system.id })
    await addHandheldReport(handheld.id)
    await addPcReport(pc.id)

    const withReports = await listGames({
      systemId: system.id,
      listingFilter: 'withListings',
    })
    const withoutReports = await listGames({
      systemId: system.id,
      listingFilter: 'noListings',
    })
    const everything = await listGames({ systemId: system.id, listingFilter: 'all' })

    expect(titles(withReports.games)).toEqual(['handheld', 'pc'])
    expect(titles(withoutReports.games)).toEqual(['none'])
    expect(everything.games).toHaveLength(3)
  })

  it('applies the report filter together with the visibility rules of a signed-in user', async () => {
    const system = await fixtures.createSystem()
    const user = await fixtures.createUser()
    const withReport = await createGame(`${prefix}-with-report`, { systemId: system.id })
    await createGame(`${prefix}-without-report`, { systemId: system.id })
    const pendingWithReport = await createGame(`${prefix}-pending-with-report`, {
      systemId: system.id,
      status: ApprovalStatus.PENDING,
      submittedBy: user.id,
    })
    await createGame(`${prefix}-pending-without-report`, {
      systemId: system.id,
      status: ApprovalStatus.PENDING,
      submittedBy: user.id,
    })
    await addHandheldReport(withReport.id)
    await addHandheldReport(pendingWithReport.id)

    const withReports = await listGames({
      systemId: system.id,
      userId: user.id,
      listingFilter: 'withListings',
    })
    const withoutReports = await listGames({
      systemId: system.id,
      userId: user.id,
      listingFilter: 'noListings',
    })

    expect(titles(withReports.games)).toEqual(['pending-with-report', 'with-report'])
    expect(titles(withoutReports.games)).toEqual(['pending-without-report', 'without-report'])
  })

  it('applies the report filter together with a search', async () => {
    const system = await fixtures.createSystem()
    const reported = await createGame(`${prefix} Zelda Reported`, { systemId: system.id })
    await createGame(`${prefix} Zelda Unreported`, { systemId: system.id })
    await createGame(`${prefix} Mario Unreported`, { systemId: system.id })
    await addHandheldReport(reported.id)

    const withoutReports = await listGames({
      systemId: system.id,
      search: 'zelda',
      listingFilter: 'noListings',
    })
    const withReports = await listGames({
      systemId: system.id,
      search: 'zelda',
      listingFilter: 'withListings',
    })

    expect(titles(withoutReports.games)).toEqual(['Zelda Unreported'])
    expect(titles(withReports.games)).toEqual(['Zelda Reported'])
  })

  it('sorts by title, report count, status and system name in either direction', async () => {
    const systemB = await db.system.create({ data: { name: `${prefix}-sort-b` } })
    const systemA = await db.system.create({ data: { name: `${prefix}-sort-a` } })
    const systemC = await db.system.create({ data: { name: `${prefix}-sort-c` } })
    const admin = { userRole: Role.ADMIN, search: `${prefix}-sort` }
    const few = await createGame(`${prefix}-sort-few`, { systemId: systemB.id })
    const many = await createGame(`${prefix}-sort-many`, {
      systemId: systemA.id,
      status: ApprovalStatus.PENDING,
    })
    await createGame(`${prefix}-sort-none`, {
      systemId: systemC.id,
      status: ApprovalStatus.REJECTED,
    })
    await addHandheldReport(few.id)
    await addPcReport(many.id)
    await addPcReport(many.id)

    const sorted = async (sortField: string, sortDirection: 'asc' | 'desc') =>
      titles((await listGames({ ...admin, sortField, sortDirection })).games)

    expect(await sorted('title', 'desc')).toEqual(['sort-none', 'sort-many', 'sort-few'])
    expect(await sorted('listingsCount', 'desc')).toEqual(['sort-many', 'sort-few', 'sort-none'])
    expect(await sorted('listingsCount', 'asc')).toEqual(['sort-none', 'sort-few', 'sort-many'])
    expect(await sorted('system.name', 'desc')).toEqual(['sort-none', 'sort-few', 'sort-many'])
    expect(await sorted('status', 'asc')).toEqual(['sort-many', 'sort-few', 'sort-none'])
    expect(titles((await listGames({ ...admin, sortField: 'unknown' })).games)).toEqual([
      'sort-few',
      'sort-many',
      'sort-none',
    ])
  })

  it('pages by page number and by offset without repeating or skipping a game', async () => {
    const system = await fixtures.createSystem()
    for (const letter of ['a', 'b', 'c', 'd', 'e']) {
      await createGame(`${prefix}-${letter}`, { systemId: system.id })
    }

    const first = await listGames({ systemId: system.id, page: 1, limit: 2 })
    const second = await listGames({ systemId: system.id, page: 2, limit: 2 })
    const last = await listGames({ systemId: system.id, page: 3, limit: 2 })
    const byOffset = await listGames({ systemId: system.id, offset: 3, limit: 2 })

    expect(titles(first.games)).toEqual(['a', 'b'])
    expect(titles(second.games)).toEqual(['c', 'd'])
    expect(titles(last.games)).toEqual(['e'])
    expect(titles(byOffset.games)).toEqual(['d', 'e'])
    expect(first.pagination).toMatchObject({ total: 5, pages: 3, hasNextPage: true })
    expect(last.pagination).toMatchObject({ hasNextPage: false, hasPreviousPage: true })
    expect(byOffset.pagination.page).toBe(2)
  })

  it('keeps pages stable when several games share a title on different systems', async () => {
    const systems = await Promise.all([1, 2, 3, 4].map(() => fixtures.createSystem()))
    const title = `${prefix}-shared`
    for (const system of systems) await createGame(title, { systemId: system.id })
    const query = { search: title, sortField: 'title', limit: 2 }

    const first = await listGames({ ...query, page: 1 })
    const second = await listGames({ ...query, page: 2 })

    const seen = [...first.games, ...second.games].map((game) => game.id)
    expect(new Set(seen).size).toBe(4)
  })

  it('reports the number of handheld and PC reports of each game', async () => {
    const system = await fixtures.createSystem()
    const game = await createGame(`${prefix}-counted`, { systemId: system.id })
    await addHandheldReport(game.id)
    await addHandheldReport(game.id)
    await addPcReport(game.id)

    const result = await listGames({ systemId: system.id })

    expect(result.games[0]).toMatchObject({
      system: { id: system.id, name: system.name },
      _count: { listings: 2, pcListings: 1 },
    })
  })
})

describe('mobile game lists', () => {
  beforeEach(() => {
    browsedGamesCache.clear()
  })
  it('lists approved games of a system, hiding adult games unless asked, ranked by reports', async () => {
    const system = await fixtures.createSystem()
    const popular = await createGame(`${prefix}-popular`, { systemId: system.id })
    await createGame(`${prefix}-quiet`, { systemId: system.id })
    const adult = await createGame(`${prefix}-adult`, { systemId: system.id, isErotic: true })
    await createGame(`${prefix}-pending`, { systemId: system.id, status: ApprovalStatus.PENDING })
    await addHandheldReport(popular.id)
    await addHandheldReport(popular.id)
    await addHandheldReport(adult.id)

    const safe = await mobile().get({ systemId: system.id })
    const everything = await mobile(true).get({ systemId: system.id })

    expect(titles(safe.games)).toEqual(['popular', 'quiet'])
    expect(safe.games[0]).toMatchObject({
      system: { id: system.id, name: system.name, key: null },
      _count: { listings: 2 },
    })
    expect(titles(everything.games)).toEqual(['popular', 'adult', 'quiet'])
    expect(safe.pagination.total).toBe(2)
  })

  it('counts only approved reports in the displayed count', async () => {
    const system = await fixtures.createSystem()
    const game = await createGame(`${prefix}-mixed`, { systemId: system.id })
    await addHandheldReport(game.id)
    await addHandheldReport(game.id, { status: ApprovalStatus.PENDING })
    await addPcReport(game.id)
    await fixtures.createPcListing(
      catalog,
      { gameId: game.id, cpuId: cpu.id },
      { deletedAt: new Date() },
    )

    const result = await mobile().get({ systemId: system.id })

    expect(result.games[0]?._count).toEqual({ listings: 1, pcListings: 1 })
  })

  it('excludes banned authors from both mobile report counts and browse totals', async () => {
    const { id: systemId } = await fixtures.createSystem()
    const { id: gameId } = await createGame(`${prefix}-hidden`, { systemId })
    const { id: authorId } = await fixtures.createUser()
    await db.userBan.create({ data: { userId: authorId, reason: 'Spam' } })
    await addHandheldReport(gameId, { authorId })
    await fixtures.createPcListing(catalog, { gameId, cpuId: cpu.id }, { authorId })
    const visitor = mobile()
    expect((await visitor.get({ systemId })).games[0]?._count).toEqual({
      listings: 0,
      pcListings: 0,
    })
    expect((await visitor.browse({ systemIds: [systemId] })).games[0]?.reportCount).toBe(0)
  })

  it('searches by every word and pages the results', async () => {
    const system = await fixtures.createSystem()
    await createGame(`${prefix} Super Mario Odyssey`, { systemId: system.id })
    await createGame(`${prefix} Super Mario Galaxy`, { systemId: system.id })
    await createGame(`${prefix} Metroid`, { systemId: system.id })

    const matching = await mobile().get({ systemId: system.id, search: 'MARIO super' })
    const firstPage = await mobile().get({ systemId: system.id, page: 1, limit: 2 })
    const secondPage = await mobile().get({ systemId: system.id, page: 2, limit: 2 })

    const offset = await mobile().get({ systemId: system.id, offset: 1, limit: 2 })
    expect(offset.games).toEqual([firstPage.games[1], secondPage.games[0]])
    expect(offset.pagination).toMatchObject({
      offset: 1,
      hasNextPage: false,
      hasPreviousPage: true,
    })
    expect(matching.games).toHaveLength(2)
    expect(firstPage.games).toHaveLength(2)
    expect(secondPage.games).toHaveLength(1)
    expect(firstPage.pagination).toMatchObject({ total: 3, pages: 2 })
  })

  it('searches across systems, hides adult games by default and ranks by reports', async () => {
    const system = await fixtures.createSystem()
    const popular = await createGame(`${prefix} Findable Popular`, { systemId: system.id })
    await createGame(`${prefix} Findable Quiet`, { systemId: system.id })
    await createGame(`${prefix} Findable Adult`, { systemId: system.id, isErotic: true })
    await addHandheldReport(popular.id)

    const safe = await mobile().searchGames({ query: `${prefix} findable` })
    const everything = await mobile(true).searchGames({ query: `${prefix} FINDABLE` })
    const unfiltered = await mobile().searchGames({ query: '   ' })

    expect(titles(safe)).toEqual(['Findable Popular', 'Findable Quiet'])
    expect(everything).toHaveLength(3)
    expect(unfiltered.length).toBeGreaterThan(0)
    expect(unfiltered.length).toBeLessThanOrEqual(20)
  })

  it('lists games with the most reports first and hides adult games by default', async () => {
    const system = await fixtures.createSystem()
    const top = await createGame(`${prefix}-top`, { systemId: system.id })
    const second = await createGame(`${prefix}-second`, { systemId: system.id })
    const adult = await createGame(`${prefix}-top-adult`, { systemId: system.id, isErotic: true })
    for (let index = 0; index < 4; index += 1) await addPcReport(top.id)
    for (let index = 0; index < 3; index += 1) await addHandheldReport(second.id)
    for (let index = 0; index < 5; index += 1) await addHandheldReport(adult.id)

    await fixtures.rollback(async (tx) => {
      await tx.game.updateMany({
        where: { systemId: { not: system.id } },
        data: { status: ApprovalStatus.PENDING },
      })
      const games = createBrowseGamesService(tx)

      expect(titles((await games.mobilePage({ limit: 20 }, false)).games)).toEqual([
        'top',
        'second',
      ])
      expect(titles((await games.mobilePage({ limit: 20 }, true)).games)).toEqual([
        'top-adult',
        'top',
        'second',
      ])
    })
  })

  it('loads one game for mobile and returns null for an unknown id', async () => {
    const system = await fixtures.createSystem()
    const game = await createGame(`${prefix}-mobile-one`, { systemId: system.id })

    const found = await repository.byIdMobile(game.id, false)

    expect(found).toMatchObject({ id: game.id, title: game.title, _count: { listings: 0 } })
    expect(await repository.byIdMobile(crypto.randomUUID(), false)).toBeNull()
  })

  it('loads an adult game for mobile only when adult games are shown', async () => {
    const system = await fixtures.createSystem()
    const adult = await createGame(`${prefix}-mobile-adult`, {
      systemId: system.id,
      isErotic: true,
    })

    expect(await repository.byIdMobile(adult.id, false)).toBeNull()
    expect(await repository.byIdMobile(adult.id, true)).toMatchObject({ id: adult.id })
  })
})

describe('reading, writing and counting games', () => {
  it('loads a game with its system, the system emulators and the submitter', async () => {
    const submitter = await fixtures.createUser()
    const system = await fixtures.createSystem()
    const emulator = await db.emulator.create({
      data: { name: `${prefix}-emu`, systems: { connect: { id: system.id } } },
    })
    const game = await createGame(`${prefix}-full`, {
      systemId: system.id,
      submittedBy: submitter.id,
    })

    const found = await repository.byId(game.id)

    expect(found?.system.emulators.map((entry) => entry.id)).toEqual([emulator.id])
    expect(found?.submitter).toEqual({ id: submitter.id, name: submitter.name })
    expect(await repository.byId(crypto.randomUUID())).toBeNull()
  })

  it('knows whether a title exists on a system', async () => {
    const system = await fixtures.createSystem()
    const other = await fixtures.createSystem()
    await createGame(`${prefix}-exists`, { systemId: system.id })

    expect(await repository.exists(`${prefix}-exists`, system.id)).toBe(true)
    expect(await repository.exists(`${prefix}-exists`, other.id)).toBe(false)
    expect(await repository.exists(`${prefix}-EXISTS`, system.id)).toBe(false)
  })

  it('creates, updates and deletes a game', async () => {
    const system = await fixtures.createSystem()

    const created = await repository.create({
      title: `${prefix}-crud`,
      system: { connect: { id: system.id } },
    })
    const updated = await repository.update(created.id, { title: `${prefix}-crud-renamed` })
    await repository.delete(created.id)

    expect(created.system).toEqual({ id: system.id, name: system.name })
    expect(updated.title).toBe(`${prefix}-crud-renamed`)
    expect(await db.game.findUnique({ where: { id: created.id } })).toBeNull()
  })

  it('stores the searchable title on create and rename', async () => {
    const system = await fixtures.createSystem()

    const created = await repository.create({
      title: `${prefix} Pokémon Café`,
      system: { connect: { id: system.id } },
    })
    const afterCreate = await db.game.findUniqueOrThrow({ where: { id: created.id } })
    await repository.update(created.id, { title: `${prefix} Él Niño` })
    const afterRename = await db.game.findUniqueOrThrow({ where: { id: created.id } })

    expect(afterCreate.normalizedTitle).toContain('pokemon cafe')
    expect(afterRename.normalizedTitle).toContain('el nino')
  })

  it('rejects a second game with the same title on the same system', async () => {
    const system = await fixtures.createSystem()
    await createGame(`${prefix}-twin`, { systemId: system.id })

    await expect(
      repository.create({ title: `${prefix}-twin`, system: { connect: { id: system.id } } }),
    ).rejects.toMatchObject({ kind: 'CONFLICT' })
  })

  it('reports an unknown game on update and delete, and refuses to delete one with reports', async () => {
    const system = await fixtures.createSystem()
    const reported = await createGame(`${prefix}-reported`, { systemId: system.id })
    await addHandheldReport(reported.id)

    await expect(repository.update(crypto.randomUUID(), { title: 'x' })).rejects.toMatchObject({
      kind: 'NOT_FOUND',
    })
    await expect(repository.delete(crypto.randomUUID())).rejects.toMatchObject({
      kind: 'NOT_FOUND',
    })
    await expect(repository.delete(reported.id)).rejects.toMatchObject({ kind: 'BAD_REQUEST' })
    expect(await db.game.findUnique({ where: { id: reported.id } })).not.toBeNull()
  })
})

describe('looking up games by Steam app', () => {
  async function createSteamGame(title: string, systemId: string, steamAppId?: string) {
    return createGame(title, {
      systemId,
      ...(steamAppId ? { metadata: { steamAppId } } : {}),
    })
  }

  it('matches by exact title and reports apps without a game as not found', async () => {
    const system = await fixtures.createSystem()
    const game = await createSteamGame(`${prefix} Half-Life 2`, system.id)

    const results = await repository.batchBySteamAppIds(
      new Map([
        ['220', `${prefix} Half-Life 2`],
        ['999', `${prefix} Unknown Game`],
      ]),
    )

    expect(results.map((result) => [result.steamAppId, result.matchStrategy])).toEqual([
      ['220', 'exact'],
      ['999', 'not_found'],
    ])
    expect(results[0]?.game?.id).toBe(game.id)
    expect(results[1]?.game).toBeNull()
  })

  it('picks the game that carries the Steam app id when a title exists on several systems', async () => {
    const [pc, other] = await Promise.all([fixtures.createSystem(), fixtures.createSystem()])
    await createSteamGame(`${prefix} Doom`, other.id)
    const steamGame = await createSteamGame(`${prefix} Doom`, pc.id, '379720')

    const results = await repository.batchBySteamAppIds(new Map([['379720', `${prefix} Doom`]]))

    expect(results).toHaveLength(1)
    expect(results[0]).toMatchObject({ matchStrategy: 'metadata' })
    expect(results[0]?.game?.id).toBe(steamGame.id)
  })

  it('finds a game whose title is punctuated differently from the Steam name', async () => {
    const system = await fixtures.createSystem()
    const game = await createSteamGame(`${prefix} Portal: 2`, system.id)

    const results = await repository.batchBySteamAppIds(new Map([['620', `${prefix} Portal 2`]]))

    expect(results[0]).toMatchObject({ steamAppId: '620', matchStrategy: 'normalized' })
    expect(results[0]?.game?.id).toBe(game.id)
  })

  it('finds a game by the Steam app id in its metadata when the title differs entirely', async () => {
    const system = await fixtures.createSystem()
    const game = await createSteamGame(`${prefix} Renamed Title`, system.id, '4242')

    const results = await repository.batchBySteamAppIds(new Map([['4242', `${prefix} Steam Name`]]))

    expect(results[0]).toMatchObject({ matchStrategy: 'metadata' })
    expect(results[0]?.game?.id).toBe(game.id)
  })

  it('prefers an exact title over a punctuation-insensitive one', async () => {
    const system = await fixtures.createSystem()
    await createSteamGame(`${prefix} Doom: Eternal`, system.id)
    const exact = await createSteamGame(`${prefix} Doom Eternal`, system.id)

    const results = await repository.batchBySteamAppIds(
      new Map([['782330', `${prefix} Doom Eternal`]]),
    )

    expect(results[0]).toMatchObject({ matchStrategy: 'exact' })
    expect(results[0]?.game?.id).toBe(exact.id)
  })

  it('returns nothing for an empty batch', async () => {
    expect(await repository.batchBySteamAppIds(new Map())).toEqual([])
  })

  it('ignores games that are not approved and hides adult games unless asked', async () => {
    const system = await fixtures.createSystem()
    await createSteamGame(`${prefix} Pending Game`, system.id).then((game) =>
      db.game.update({ where: { id: game.id }, data: { status: ApprovalStatus.PENDING } }),
    )
    const adult = await createGame(`${prefix} Adult Game`, { systemId: system.id, isErotic: true })
    const batch = new Map([
      ['1', `${prefix} Pending Game`],
      ['2', `${prefix} Adult Game`],
    ])

    const hidden = await repository.batchBySteamAppIds(batch)
    const shown = await repository.batchBySteamAppIds(batch, { showNsfw: true })

    expect(hidden.map((result) => result.matchStrategy)).toEqual(['not_found', 'not_found'])
    expect(shown.map((result) => result.matchStrategy)).toEqual(['not_found', 'exact'])
    expect(shown[1]?.game?.id).toBe(adult.id)
  })

  it('returns the best approved report first and at most the requested number per game', async () => {
    const system = await fixtures.createSystem()
    const game = await createSteamGame(`${prefix} Reported Game`, system.id)
    const lowRate = await addHandheldReport(game.id, { successRate: 0.4, voteCount: 50 })
    const highRate = await addHandheldReport(game.id, { successRate: 0.9, voteCount: 2 })
    const sameRateMoreVotes = await addHandheldReport(game.id, { successRate: 0.9, voteCount: 8 })
    await addHandheldReport(game.id, {
      successRate: 1,
      voteCount: 100,
      status: ApprovalStatus.PENDING,
    })
    const batch = new Map([['5', `${prefix} Reported Game`]])

    const best = await repository.batchBySteamAppIds(batch)
    const top3 = await repository.batchBySteamAppIds(batch, { maxListingsPerGame: 3 })

    expect(best[0]?.game?.listings.map((listing) => listing.id)).toEqual([sameRateMoreVotes.id])
    expect(top3[0]?.game?.listings.map((listing) => listing.id)).toEqual([
      sameRateMoreVotes.id,
      highRate.id,
      lowRate.id,
    ])
  })

  it('only returns reports for the requested emulator, ignoring case', async () => {
    const system = await fixtures.createSystem()
    const game = await createSteamGame(`${prefix} Emulated Game`, system.id)
    const otherCatalog = await fixtures.createReportCatalog()
    const wanted = await addHandheldReport(game.id)
    await fixtures.createListing(otherCatalog, { gameId: game.id, deviceId: device.id })

    const results = await repository.batchBySteamAppIds(
      new Map([['6', `${prefix} Emulated Game`]]),
      { emulatorName: catalog.emulator.name.toUpperCase(), maxListingsPerGame: 5 },
    )

    expect(results[0]?.game?.listings.map((listing) => listing.id)).toEqual([wanted.id])
    expect(results[0]?.game?.listings[0]?.emulator.name).toBe(catalog.emulator.name)
  })

  it('leaves out reports by hidden authors but keeps reports without an author', async () => {
    const system = await fixtures.createSystem()
    const game = await createSteamGame(`${prefix} Social Game`, system.id)
    const hiddenAuthor = await fixtures.createUser()
    const shownAuthor = await fixtures.createUser()
    await addHandheldReport(game.id, { authorId: hiddenAuthor.id, successRate: 0.9 })
    const fromShown = await addHandheldReport(game.id, {
      authorId: shownAuthor.id,
      successRate: 0.8,
    })
    const anonymous = await addHandheldReport(game.id, { successRate: 0.7 })

    const results = await repository.batchBySteamAppIds(new Map([['7', `${prefix} Social Game`]]), {
      hiddenUserIds: [hiddenAuthor.id],
      maxListingsPerGame: 5,
    })

    expect(results[0]?.game?.listings.map((listing) => listing.id)).toEqual([
      fromShown.id,
      anonymous.id,
    ])
  })
})

describe('renaming a game through the API', () => {
  it('keeps the searchable title in step with the new title', async () => {
    const system = await fixtures.createSystem()
    const editor = await fixtures.createUser({ role: Role.ADMIN })
    const game = await createGame(`${prefix} Old Name`, { systemId: system.id })
    const caller = gamesRouter.createCaller({
      prisma: db,
      headers: new Headers(),
      session: {
        user: {
          id: editor.id,
          name: 'Editor',
          email: 'editor@example.invalid',
          role: Role.ADMIN,
          permissions: [PERMISSIONS.EDIT_GAMES],
          showNsfw: false,
        },
      },
    })

    await caller.update({ id: game.id, title: `${prefix} Pokémon Café`, systemId: system.id })

    const results = await listGames({ search: 'pokemon cafe', limit: 10 })
    expect(results.games.map((found) => found.id)).toContain(game.id)
  })
})
