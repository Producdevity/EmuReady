import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { GameCatalogRepository } from '@/features/games/catalog/server/game-catalog.repository'
import { createGameCatalogService } from '@/features/games/catalog/server/game-catalog.service'
import { createGameModerationService } from '@/features/games/moderation/server/game-moderation.service'
import { GAME_STATS_CACHE_KEY } from '@/features/games/server/game-caches'
import { createBrowseGamesService } from '@/features/reports/games/server/browse-games.service'
import { createActorFromSession, requireUserActor } from '@/server/auth/actor'
import { gameStatsCache } from '@/server/utils/cache'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, Prisma, Role } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('@/server/cache/invalidation', () => ({
  invalidateGame: vi.fn(),
  invalidateGameRelatedContent: vi.fn(),
  invalidateListPages: vi.fn(),
  invalidateSitemap: vi.fn(),
  revalidateByTag: vi.fn(),
  withdrawGameFromPublicCaches: vi.fn(),
}))

const fixtures = createRepositoryFixtures('game-catalog')
const { db, prefix } = fixtures
const repository = new GameCatalogRepository(db)
const service = createGameCatalogService(db)

afterAll(fixtures.cleanup)

beforeEach(() => {
  gameStatsCache.set(GAME_STATS_CACHE_KEY, { pending: 1, approved: 1, rejected: 1, total: 3 })
})

const noImages = { imageUrl: null, boxartUrl: null, bannerUrl: null }

function actorFor(user: { id: string; role: Role }, permissions: string[] = []) {
  return createActorFromSession({ user: { id: user.id, role: user.role, permissions } })
}

describe('lookups', () => {
  it('finds games by tgdb id from the column and from legacy metadata', async () => {
    const system = await fixtures.createSystem()
    const byColumn = await fixtures.createGame({ systemId: system.id, tgdbGameId: 910001 })
    const byMetadata = await fixtures.createGame({
      systemId: system.id,
      metadata: { tgdbId: 910002 },
    })
    await fixtures.createGame({ systemId: system.id, tgdbGameId: 910003 })

    const found = await repository.findByTgdbIds([910001, 910002])

    expect(found.map((game) => game.id).sort()).toEqual([byColumn.id, byMetadata.id].sort())
    expect(found.find((game) => game.id === byColumn.id)?.system.name).toBe(system.name)
  })

  it('shows each viewer only the games they may see when matching titles and systems', async () => {
    const system = await fixtures.createSystem()
    const owner = await fixtures.createUser()
    const approved = await fixtures.createGame({ systemId: system.id })
    const ownPending = await fixtures.createGame({
      systemId: system.id,
      status: ApprovalStatus.PENDING,
      submittedBy: owner.id,
    })
    const otherPending = await fixtures.createGame({
      systemId: system.id,
      status: ApprovalStatus.PENDING,
    })
    const wanted = [approved, ownPending, otherPending].map((game) => ({
      title: game.title,
      systemId: system.id,
    }))
    const ids = async (viewer: Parameters<typeof repository.findByTitlesAndSystems>[1]) =>
      (await repository.findByTitlesAndSystems(wanted, viewer)).map((game) => game.id).sort()

    expect(await ids({ scope: 'approved' })).toEqual([approved.id])
    expect(await ids({ scope: 'approved-or-own-pending', userId: owner.id })).toEqual(
      [approved.id, ownPending.id].sort(),
    )
    expect(await ids({ scope: 'all' })).toEqual(
      [approved.id, ownPending.id, otherPending.id].sort(),
    )
  })

  it('finds a title conflict on a system except for the game itself', async () => {
    const system = await fixtures.createSystem()
    const game = await fixtures.createGame({ systemId: system.id })

    const target = { title: game.title, systemId: system.id }
    expect(await repository.findConflict({ ...target, excludeId: game.id })).toBeNull()
    expect(await repository.findConflict({ ...target, excludeId: crypto.randomUUID() })).toEqual({
      id: game.id,
      system: { name: system.name },
    })
  })
})

describe('listPending', () => {
  it('lists pending games only, filtered by title, system or submitter name', async () => {
    const system = await fixtures.createSystem()
    const submitter = await fixtures.createUser({ name: `${prefix}-Sam Submitter` })
    const byTitle = await fixtures.createGame({
      systemId: system.id,
      title: `${prefix}-Zelda needle`,
      status: ApprovalStatus.PENDING,
    })
    const bySubmitter = await fixtures.createGame({
      systemId: system.id,
      status: ApprovalStatus.PENDING,
      submittedBy: submitter.id,
    })
    await fixtures.createGame({ systemId: system.id, title: `${prefix}-Zelda needle approved` })
    const page = {
      sortField: 'submittedAt',
      sortDirection: Prisma.SortOrder.desc,
      pagination: { page: 1, skip: 0, take: 20 },
    } as const

    const titleMatch = await repository.listPending({ ...page, search: `${prefix}-zelda needle` })
    const submitterMatch = await repository.listPending({ ...page, search: 'Sam Submitter' })
    const systemMatch = await repository.listPending({ ...page, search: system.name })

    expect(titleMatch.games.map((game) => game.id)).toEqual([byTitle.id])
    expect(titleMatch.total).toBe(1)
    expect(submitterMatch.games.map((game) => game.id)).toEqual([bySubmitter.id])
    expect(submitterMatch.games[0].submitter).toMatchObject({ id: submitter.id })
    expect(systemMatch.games.map((game) => game.id).sort()).toEqual(
      [byTitle.id, bySubmitter.id].sort(),
    )
  })

  it('orders by title or system name and pages with the full total', async () => {
    const system = await fixtures.createSystem()
    const [a, b, c] = await Promise.all(
      ['a', 'b', 'c'].map((letter) =>
        fixtures.createGame({
          systemId: system.id,
          title: `${prefix}-order-${letter}`,
          status: ApprovalStatus.PENDING,
        }),
      ),
    )
    const query = {
      search: `${prefix}-order`,
      sortField: 'title',
      sortDirection: Prisma.SortOrder.desc,
    } as const

    const middle = await service.listPending({ ...query, page: 2, limit: 1, offset: 0 })
    const ascending = await repository.listPending({
      ...query,
      sortDirection: Prisma.SortOrder.asc,
      pagination: { page: 1, skip: 0, take: 3 },
    })

    expect(middle.pagination).toMatchObject({ total: 3, page: 2, pages: 3 })
    expect(middle.games.map((game) => game.id)).toEqual([b.id])
    expect(ascending.games.map((game) => game.id)).toEqual([a.id, b.id, c.id])
  })
})

describe('writes', () => {
  it('reports a duplicate title on create and update with the system name', async () => {
    const system = await fixtures.createSystem()
    const existing = await fixtures.createGame({ systemId: system.id })
    const other = await fixtures.createGame({ systemId: system.id })
    const context = { title: existing.title, systemName: system.name }

    await expect(
      repository.createSubmitted({ title: existing.title, systemId: system.id }, context),
    ).rejects.toMatchObject({ kind: 'CONFLICT' })
    await expect(
      repository.update(
        other.id,
        { title: existing.title, systemId: system.id, ...noImages },
        context,
      ),
    ).rejects.toMatchObject({ kind: 'CONFLICT' })
  })

  it('updates the normalized title on rename', async () => {
    const system = await fixtures.createSystem()
    const game = await fixtures.createGame({ systemId: system.id })

    await repository.update(
      game.id,
      { title: `${prefix} Él Niño`, systemId: system.id, ...noImages },
      { title: `${prefix} Él Niño`, systemName: system.name },
    )

    expect(await db.game.findUniqueOrThrow({ where: { id: game.id } })).toMatchObject({
      title: `${prefix} Él Niño`,
      normalizedTitle: expect.stringContaining('el nino'),
    })
  })
})

describe('service', () => {
  it('creates an approved game for an author and a pending one for a user', async () => {
    const system = await fixtures.createSystem()
    const author = await fixtures.createUser({ role: Role.AUTHOR })
    const member = await fixtures.createUser()

    const approved = await service.create(actorFor(author), {
      title: `${prefix} Pokémon Café`,
      systemId: system.id,
      ...noImages,
    })
    const pending = await service.create(actorFor(member), {
      title: `${prefix}-by-member`,
      systemId: system.id,
      ...noImages,
    })

    expect(await db.game.findUniqueOrThrow({ where: { id: approved.id } })).toMatchObject({
      normalizedTitle: expect.stringContaining('pokemon cafe'),
      status: ApprovalStatus.APPROVED,
      submittedBy: author.id,
      approvedBy: author.id,
    })
    expect(await db.game.findUniqueOrThrow({ where: { id: pending.id } })).toMatchObject({
      status: ApprovalStatus.PENDING,
      submittedBy: member.id,
      approvedBy: null,
    })
    expect(gameStatsCache.get(GAME_STATS_CACHE_KEY)).toBeUndefined()
  })

  it('refuses a duplicate title and an unknown system on create', async () => {
    const system = await fixtures.createSystem()
    const author = await fixtures.createUser({ role: Role.AUTHOR })
    const existing = await fixtures.createGame({ systemId: system.id })

    await expect(
      service.create(actorFor(author), { title: existing.title, systemId: system.id, ...noImages }),
    ).rejects.toMatchObject({ kind: 'CONFLICT' })
    await expect(
      service.create(actorFor(author), { title: 'x', systemId: crypto.randomUUID(), ...noImages }),
    ).rejects.toMatchObject({ kind: 'NOT_FOUND' })
  })

  it('refuses an update that collides with another game, on a renamed title or a moved system', async () => {
    const system = await fixtures.createSystem()
    const otherSystem = await fixtures.createSystem()
    const editor = await fixtures.createUser({ role: Role.ADMIN })
    const game = await fixtures.createGame({ systemId: system.id })
    const sameTitleElsewhere = await fixtures.createGame({
      systemId: otherSystem.id,
      title: `${prefix}-collide`,
    })
    const actor = actorFor(editor, [PERMISSIONS.EDIT_GAMES])

    await expect(
      service.update(actor, {
        id: game.id,
        title: sameTitleElsewhere.title,
        systemId: otherSystem.id,
        ...noImages,
      }),
    ).rejects.toMatchObject({ kind: 'CONFLICT' })
    await expect(
      service.update(actor, {
        id: crypto.randomUUID(),
        title: 'x',
        systemId: system.id,
        ...noImages,
      }),
    ).rejects.toMatchObject({ kind: 'NOT_FOUND' })
    expect((await db.game.findUniqueOrThrow({ where: { id: game.id } })).systemId).toBe(system.id)
  })

  it('lets a submitter edit only their own game, and only until it is approved', async () => {
    const system = await fixtures.createSystem()
    const owner = await fixtures.createUser()
    const stranger = await fixtures.createUser()
    const pending = await fixtures.createGame({
      systemId: system.id,
      status: ApprovalStatus.PENDING,
      submittedBy: owner.id,
    })
    const input = { id: pending.id, title: `${prefix}-edited`, systemId: system.id, ...noImages }

    await expect(service.updateOwnPending(actorFor(stranger), input)).rejects.toMatchObject({
      kind: 'FORBIDDEN',
    })
    const updated = await service.updateOwnPending(actorFor(owner), input)

    expect(updated).toMatchObject({ id: pending.id, title: `${prefix}-edited` })
    await db.game.update({ where: { id: pending.id }, data: { status: ApprovalStatus.APPROVED } })
    await expect(
      service.updateOwnPending(actorFor(owner), { ...input, title: `${prefix}-too-late` }),
    ).rejects.toMatchObject({ kind: 'FORBIDDEN' })
  })

  it('deletes an unused game and refuses one with Handheld or PC Reports', async () => {
    const system = await fixtures.createSystem()
    const catalog = await fixtures.createReportCatalog()
    const device = await fixtures.createDevice()
    const cpu = await fixtures.createCpu()
    const unused = await fixtures.createGame({ systemId: system.id })
    const handheldOnly = await fixtures.createGame({ systemId: system.id })
    const pcOnly = await fixtures.createGame({ systemId: system.id })
    await fixtures.createListing(catalog, { gameId: handheldOnly.id, deviceId: device.id })
    await fixtures.createPcListing(catalog, { gameId: pcOnly.id, cpuId: cpu.id })

    expect(await service.delete(unused.id)).toEqual({ success: true })
    for (const used of [handheldOnly, pcOnly]) {
      await expect(service.delete(used.id)).rejects.toMatchObject({ kind: 'BAD_REQUEST' })
      expect(await db.game.findUnique({ where: { id: used.id } })).not.toBeNull()
    }
    await expect(service.delete(crypto.randomUUID())).rejects.toMatchObject({ kind: 'NOT_FOUND' })
    expect(await db.game.findUnique({ where: { id: unused.id } })).toBeNull()
  })

  it('counts games by status and serves the counts from the cache until they are cleared', async () => {
    expect(await service.stats()).toEqual({ pending: 1, approved: 1, rejected: 1, total: 3 })

    gameStatsCache.delete(GAME_STATS_CACHE_KEY)
    const before = await service.stats()
    const { PENDING, APPROVED, REJECTED } = ApprovalStatus
    for (const status of [PENDING, APPROVED, APPROVED, REJECTED, REJECTED, REJECTED]) {
      await fixtures.createGame({ status })
    }
    expect(await service.stats()).toEqual(before)

    gameStatsCache.delete(GAME_STATS_CACHE_KEY)
    expect(await service.stats()).toEqual({
      pending: before.pending + 1,
      approved: before.approved + 2,
      rejected: before.rejected + 3,
      total: before.total + 6,
    })
  })
})

it('shows every change to a game in the game list of the app at once', async () => {
  const system = await fixtures.createSystem()
  const author = await fixtures.createUser({ role: Role.AUTHOR })
  const moderator = actorFor(await fixtures.createUser({ role: Role.ADMIN }), [
    PERMISSIONS.APPROVE_GAMES,
  ])
  const waiting = await fixtures.createGame({
    systemId: system.id,
    title: 'Waiting',
    status: ApprovalStatus.PENDING,
  })
  async function listedTitles() {
    const { games } = await createBrowseGamesService(db).titles({ systemIds: [system.id] }, false)
    return games.map(({ title }) => title).toSorted()
  }
  expect(await listedTitles()).toEqual([])

  const added = await service.submit(
    requireUserActor(actorFor(author)),
    { title: 'Added', systemId: system.id, isErotic: false },
    system.name,
  )
  expect(await listedTitles()).toEqual(['Added'])

  await createGameModerationService(db).review(moderator, {
    id: waiting.id,
    status: ApprovalStatus.APPROVED,
  })
  expect(await listedTitles()).toEqual(['Added', 'Waiting'])

  await service.update(moderator, {
    ...noImages,
    id: added.id,
    title: 'Renamed',
    systemId: system.id,
  })
  expect(await listedTitles()).toEqual(['Renamed', 'Waiting'])

  await service.delete(added.id)
  expect(await listedTitles()).toEqual(['Waiting'])
})
