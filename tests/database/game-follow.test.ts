import { afterAll, describe, expect, it } from 'vitest'
import { GameFollowRepository } from '@/server/repositories/game-follow.repository'
import { UserBlockRepository } from '@/server/repositories/user-block.repository'
import { ApprovalStatus, Role } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('game-follow')
const { db } = fixtures
const repository = new GameFollowRepository(db)
const blocks = new UserBlockRepository(db)

afterAll(fixtures.cleanup)

async function followWithDate(userId: string, gameId: string, createdAt: Date) {
  await db.gameFollow.create({ data: { userId, gameId, createdAt } })
}

function minutesAgo(minutes: number) {
  return new Date(Date.now() - minutes * 60_000)
}

function visibleItems(result: Awaited<ReturnType<typeof repository.list>>) {
  if (result.visibility === 'hidden') throw new Error('Expected a visible list')
  return result
}

describe('following a game', () => {
  it('follows an approved game once however often it is called', async () => {
    const user = await fixtures.createUser()
    const game = await fixtures.createGame()

    const first = await repository.follow(user.id, game.id)
    const second = await repository.follow(user.id, game.id)

    expect(second.id).toBe(first.id)
    expect(await db.gameFollow.count({ where: { userId: user.id, gameId: game.id } })).toBe(1)
    expect(await repository.isFollowing(user.id, game.id)).toBe(true)
  })

  it('refuses games that are pending, rejected or missing', async () => {
    const user = await fixtures.createUser()
    const pending = await fixtures.createGame({ status: ApprovalStatus.PENDING })
    const rejected = await fixtures.createGame({ status: ApprovalStatus.REJECTED })

    await expect(repository.follow(user.id, pending.id)).rejects.toMatchObject({
      kind: 'BAD_REQUEST',
    })
    await expect(repository.follow(user.id, rejected.id)).rejects.toMatchObject({
      kind: 'BAD_REQUEST',
    })
    await expect(repository.follow(user.id, crypto.randomUUID())).rejects.toMatchObject({
      kind: 'NOT_FOUND',
    })
    expect(await db.gameFollow.count({ where: { userId: user.id } })).toBe(0)
  })

  it('unfollows only the given game for the given user, and is harmless when not following', async () => {
    const user = await fixtures.createUser()
    const other = await fixtures.createUser()
    const game = await fixtures.createGame()
    const kept = await fixtures.createGame()
    await repository.follow(user.id, game.id)
    await repository.follow(user.id, kept.id)
    await repository.follow(other.id, game.id)

    await repository.unfollow(user.id, game.id)
    await repository.unfollow(user.id, game.id)

    expect(await repository.isFollowing(user.id, game.id)).toBe(false)
    expect(await repository.isFollowing(user.id, kept.id)).toBe(true)
    expect(await repository.isFollowing(other.id, game.id)).toBe(true)
  })

  it('answers follow status for many games at once', async () => {
    const user = await fixtures.createUser()
    const followed = await fixtures.createGame()
    const notFollowed = await fixtures.createGame()
    await repository.follow(user.id, followed.id)

    const statuses = await repository.getBulkFollowStatuses(user.id, [
      followed.id,
      notFollowed.id,
      'unknown-id',
    ])

    expect(statuses).toEqual({ [followed.id]: true, [notFollowed.id]: false, 'unknown-id': false })
    expect(await repository.getBulkFollowStatuses(user.id, [])).toEqual({})
  })
})

describe('listing followed games', () => {
  it('returns the newest follow first with the game, system and report counts', async () => {
    const owner = await fixtures.createUser()
    const system = await fixtures.createSystem()
    const older = await fixtures.createGame({ systemId: system.id })
    const newer = await fixtures.createGame({ systemId: system.id })
    await followWithDate(owner.id, older.id, minutesAgo(10))
    await followWithDate(owner.id, newer.id, minutesAgo(1))
    const device = await fixtures.createDevice()
    const catalog = await fixtures.createReportCatalog()
    const target = { gameId: newer.id, deviceId: device.id }
    await fixtures.createListing(catalog, target)
    await fixtures.createListing(catalog, target, { status: ApprovalStatus.REJECTED })
    const banned = await fixtures.createUser()
    await db.userBan.create({ data: { userId: banned.id, reason: 'test ban' } })
    await fixtures.createListing(catalog, target, { authorId: banned.id })

    const result = visibleItems(await repository.list(owner.id, 1, 10))

    expect(result.items.map((item) => item.game.id)).toEqual([newer.id, older.id])
    expect(result.items[0]?.game).toMatchObject({
      title: newer.title,
      system: { id: system.id, name: system.name },
      _count: { listings: 1, pcListings: 0 },
    })
    expect(result.pagination).toMatchObject({ total: 2, pages: 1, hasNextPage: false })
  })

  it('pages through the follows without repeating or skipping a game', async () => {
    const owner = await fixtures.createUser()
    const games = await Promise.all([1, 2, 3, 4, 5].map(() => fixtures.createGame()))
    await Promise.all(
      games.map((game, index) => followWithDate(owner.id, game.id, minutesAgo(index + 1))),
    )

    const first = visibleItems(await repository.list(owner.id, 1, 2))
    const second = visibleItems(await repository.list(owner.id, 2, 2))
    const last = visibleItems(await repository.list(owner.id, 3, 2))
    const beyond = visibleItems(await repository.list(owner.id, 4, 2))

    const ids = [first, second, last].flatMap((page) => page.items.map((item) => item.game.id))
    expect(ids).toEqual(games.map((game) => game.id))
    expect(first.pagination).toMatchObject({ total: 5, pages: 3, hasNextPage: true })
    expect(last.pagination).toMatchObject({ hasNextPage: false, hasPreviousPage: true })
    expect(beyond.items).toEqual([])
  })

  it('leaves out games that are no longer approved', async () => {
    const owner = await fixtures.createUser()
    const stays = await fixtures.createGame()
    const withdrawn = await fixtures.createGame()
    await repository.follow(owner.id, stays.id)
    await repository.follow(owner.id, withdrawn.id)
    await db.game.update({ where: { id: withdrawn.id }, data: { status: ApprovalStatus.REJECTED } })

    const result = visibleItems(await repository.list(owner.id, 1, 10))
    const counts = await repository.counts(owner.id)

    expect(result.items.map((item) => item.game.id)).toEqual([stays.id])
    expect(result.pagination.total).toBe(1)
    expect(counts).toEqual({ visibility: 'visible', counts: { followedGames: 1 } })
  })

  it('filters by title, ignoring case, and by system', async () => {
    const owner = await fixtures.createUser()
    const systemA = await fixtures.createSystem()
    const systemB = await fixtures.createSystem()
    const zelda = await fixtures.createGame({ systemId: systemA.id, title: 'The Zelda Game' })
    const mario = await fixtures.createGame({ systemId: systemB.id, title: 'Mario Game' })
    await repository.follow(owner.id, zelda.id)
    await repository.follow(owner.id, mario.id)

    const byTitle = visibleItems(await repository.list(owner.id, 1, 10, undefined, 'ZELDA'))
    const signs = visibleItems(await repository.list(owner.id, 1, 10, undefined, '!!!'))
    const bySystem = visibleItems(
      await repository.list(owner.id, 1, 10, undefined, undefined, systemB.id),
    )
    const both = visibleItems(
      await repository.list(owner.id, 1, 10, undefined, 'zelda', systemB.id),
    )

    expect(signs).toMatchObject({ items: [], pagination: { total: 0 } })
    expect(byTitle.items.map((item) => item.game.id)).toEqual([zelda.id])
    expect(bySystem.items.map((item) => item.game.id)).toEqual([mario.id])
    expect(both.items).toEqual([])
    expect(both.pagination.total).toBe(0)
  })
})

describe('who can see followed games', () => {
  async function ownerWhoHidesFollowedGames() {
    const owner = await fixtures.createUser({ settings: { followedGamesVisible: false } })
    const game = await fixtures.createGame()
    await repository.follow(owner.id, game.id)
    return { owner, game }
  }

  it('hides the list and the count from other users when the owner turned visibility off', async () => {
    const { owner } = await ownerWhoHidesFollowedGames()
    const viewer = await fixtures.createUser()
    const ctx = { requestingUserId: viewer.id, requestingUserRole: Role.USER }

    expect(await repository.list(owner.id, 1, 10, ctx)).toEqual({ visibility: 'hidden' })
    expect(await repository.counts(owner.id, ctx)).toEqual({ visibility: 'hidden' })
    expect(await repository.list(owner.id, 1, 10)).toEqual({ visibility: 'hidden' })
  })

  it('shows them to the owner and to moderators and above', async () => {
    const { owner, game } = await ownerWhoHidesFollowedGames()
    const moderator = await fixtures.createUser({ role: Role.MODERATOR })
    const admin = await fixtures.createUser({ role: Role.ADMIN })

    const asOwner = visibleItems(
      await repository.list(owner.id, 1, 10, {
        requestingUserId: owner.id,
        requestingUserRole: Role.USER,
      }),
    )
    const asModerator = visibleItems(
      await repository.list(owner.id, 1, 10, {
        requestingUserId: moderator.id,
        requestingUserRole: Role.MODERATOR,
      }),
    )
    const adminCounts = await repository.counts(owner.id, {
      requestingUserId: admin.id,
      requestingUserRole: Role.ADMIN,
    })

    expect(asOwner.items.map((item) => item.game.id)).toEqual([game.id])
    expect(asModerator.items.map((item) => item.game.id)).toEqual([game.id])
    expect(adminCounts).toEqual({ visibility: 'visible', counts: { followedGames: 1 } })
  })

  it('shows the list by default when the user has no settings row', async () => {
    const owner = await fixtures.createUser()
    const viewer = await fixtures.createUser()
    const game = await fixtures.createGame()
    await repository.follow(owner.id, game.id)

    const result = visibleItems(
      await repository.list(owner.id, 1, 10, {
        requestingUserId: viewer.id,
        requestingUserRole: Role.USER,
      }),
    )

    expect(result.items).toHaveLength(1)
  })

  it('hides them from a user who blocked the owner and from one the owner blocked', async () => {
    const owner = await fixtures.createUser()
    const blocker = await fixtures.createUser()
    const blocked = await fixtures.createUser()
    const bystander = await fixtures.createUser()
    const game = await fixtures.createGame()
    await repository.follow(owner.id, game.id)
    await blocks.block(blocker.id, owner.id)
    await blocks.block(owner.id, blocked.id)
    const as = (viewer: { id: string }) => ({
      requestingUserId: viewer.id,
      requestingUserRole: Role.USER,
    })

    expect(await repository.list(owner.id, 1, 10, as(blocker))).toEqual({ visibility: 'hidden' })
    expect(await repository.counts(owner.id, as(blocker))).toEqual({ visibility: 'hidden' })
    expect(await repository.list(owner.id, 1, 10, as(blocked))).toEqual({ visibility: 'hidden' })
    expect(await repository.counts(owner.id, as(blocked))).toEqual({ visibility: 'hidden' })
    expect(visibleItems(await repository.list(owner.id, 1, 10, as(bystander))).items).toHaveLength(
      1,
    )
  })

  it('does not let a block placed on a moderator hide anything from them', async () => {
    const owner = await fixtures.createUser()
    const moderator = await fixtures.createUser({ role: Role.MODERATOR })
    const game = await fixtures.createGame()
    await repository.follow(owner.id, game.id)
    await blocks.block(owner.id, moderator.id)

    const result = visibleItems(
      await repository.list(owner.id, 1, 10, {
        requestingUserId: moderator.id,
        requestingUserRole: Role.MODERATOR,
      }),
    )

    expect(result.items).toHaveLength(1)
  })
})

describe('counting followed games', () => {
  it('counts only approved games for the owner', async () => {
    const owner = await fixtures.createUser()
    const games = await Promise.all([1, 2, 3].map(() => fixtures.createGame()))
    for (const game of games) await repository.follow(owner.id, game.id)

    expect(await repository.counts(owner.id)).toEqual({
      visibility: 'visible',
      counts: { followedGames: 3 },
    })
    expect(await repository.counts(crypto.randomUUID())).toEqual({
      visibility: 'visible',
      counts: { followedGames: 0 },
    })
  })
})

describe('iterating a game followers', () => {
  async function createFollowers(gameId: string, count: number) {
    const users = await Promise.all(Array.from({ length: count }, () => fixtures.createUser()))
    await db.gameFollow.createMany({ data: users.map((user) => ({ userId: user.id, gameId })) })
    return users.map((user) => user.id)
  }

  async function collect(iterator: AsyncGenerator<string[], void, undefined>) {
    const batches: string[][] = []
    for await (const batch of iterator) batches.push(batch)
    return batches
  }

  it('yields every follower exactly once in batches of the requested size', async () => {
    const game = await fixtures.createGame()
    const followerIds = await createFollowers(game.id, 5)

    const batches = await collect(repository.iterateFollowerUserIds(game.id, 2))

    expect(batches.map((batch) => batch.length)).toEqual([2, 2, 1])
    expect(batches.flat().sort()).toEqual(followerIds.sort())
  })

  it('stops after a final full batch and yields nothing for a game without followers', async () => {
    const game = await fixtures.createGame()
    const followerIds = await createFollowers(game.id, 4)
    const lonely = await fixtures.createGame()

    const batches = await collect(repository.iterateFollowerUserIds(game.id, 2))

    expect(batches.map((batch) => batch.length)).toEqual([2, 2])
    expect(batches.flat().sort()).toEqual(followerIds.sort())
    expect(await collect(repository.iterateFollowerUserIds(lonely.id, 2))).toEqual([])
  })

  it('does not include followers of other games', async () => {
    const game = await fixtures.createGame()
    const other = await fixtures.createGame()
    const followerIds = await createFollowers(game.id, 1)
    await createFollowers(other.id, 2)

    const batches = await collect(repository.iterateFollowerUserIds(game.id))

    expect(batches.flat()).toEqual(followerIds)
  })
})
