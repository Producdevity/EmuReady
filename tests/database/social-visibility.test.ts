import { afterAll, describe, expect, it } from 'vitest'
import { createUsersRouter } from '@/features/users/server/user.router'
import { mobileSocialRouter } from '@/server/api/routers/mobile/social'
import { socialRouter } from '@/server/api/routers/social'
import { createUserService } from '@/server/api/users-composition'
import { ApprovalStatus, RelationshipStatus, Role, type User } from '@orm'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('social-visibility')
const { db, createUser } = fixtures
const users = createUsersRouter(createUserService)
afterAll(fixtures.cleanup)

function caller(viewer: User | null, showNsfw = false) {
  const context = {
    prisma: db,
    headers: new Headers(),
    apiKey: null,
    viewerId: viewer?.id ?? null,
    session: viewer ? { user: { ...viewer, permissions: [], showNsfw } } : null,
  }
  return {
    web: socialRouter.createCaller(context),
    mobile: mobileSocialRouter.createCaller(context),
    users: users.createCaller(context),
  }
}

function follow(from: User, to: User) {
  return db.userFollow.create({ data: { followerId: from.id, followingId: to.id } })
}

function block(from: User, to: User) {
  return db.userBlock.create({ data: { blockerId: from.id, blockedId: to.id } })
}

function ban(user: User, expiresAt: Date | null = null) {
  return db.userBan.create({ data: { userId: user.id, reason: 'Spam', expiresAt } })
}

async function expectCounts(
  viewer: User | null,
  owner: User,
  followers: number | null,
  following: number | null,
) {
  const { web, mobile, users: profiles } = caller(viewer)
  const input = { userId: owner.id }
  const expected = { followersCount: followers, followingCount: following }
  expect.soft(await web.getFollowCounts(input)).toEqual(expected)
  expect.soft(await mobile.getFollowCounts(input)).toEqual(expected)
  expect.soft(await mobile.profile(input)).toMatchObject(expected)
  expect.soft((await profiles.getUserById(input))._count).toMatchObject({ followers, following })
  for (const api of [web, mobile]) {
    for (const [direction, total] of [
      ['getFollowers', followers],
      ['getFollowing', following],
    ] as const) {
      expect
        .soft(await api[direction]({ ...input, limit: 1 }))
        .toMatchObject(
          total === null
            ? { visibility: 'hidden' }
            : { visibility: 'visible', pagination: { total } },
        )
    }
  }
}

describe('follow counts match the people the viewer can see', () => {
  it('hides each list independently from strangers, followers and signed-out visitors, including on limited profiles', async () => {
    const owner = await createUser({ settings: { followersVisible: false } })
    const follower = await createUser()
    const stranger = await createUser()
    const moderator = await createUser({ role: Role.MODERATOR })
    await follow(follower, owner)
    for (const viewer of [stranger, follower, null]) await expectCounts(viewer, owner, null, 0)
    await follow(owner, stranger)
    const where = { userId: owner.id }
    await db.userSettings.update({
      where,
      data: { followersVisible: true, followingVisible: false },
    })
    await expectCounts(follower, owner, 1, null)
    await db.userSettings.update({ where, data: { profilePublic: false } })
    for (const viewer of [stranger, follower, null]) await expectCounts(viewer, owner, null, null)
    for (const viewer of [owner, moderator]) await expectCounts(viewer, owner, 1, 1)
  })

  it('keeps counts off a profile the viewer blocked and denies access to a blocked visitor', async () => {
    const owner = await createUser()
    const blocked = await createUser()
    const blocker = await createUser()
    await follow(await createUser(), owner)
    await block(owner, blocked)
    await block(blocker, owner)
    const input = { userId: owner.id }
    await expect(caller(blocked).users.getUserById(input)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    expect.soft(await caller(blocker).users.getUserById(input)).toMatchObject({
      limitedProfile: true,
      blockedByViewer: true,
      _count: { followers: null, following: null },
    })
    for (const viewer of [blocked, blocker]) {
      const { web, mobile } = caller(viewer)
      for (const api of [web, mobile]) {
        for (const read of [api.getFollowCounts, api.getFollowers, api.getFollowing]) {
          await expect(read(input)).rejects.toMatchObject({ code: 'FORBIDDEN' })
        }
      }
    }
  })

  it('excludes active bans, blocks, private profiles and hidden reciprocal lists before search and pagination', async () => {
    const owner = await createUser()
    const viewer = await createUser()
    const expired = await createUser({ name: 'Visible match' })
    const banned = await createUser({ name: 'Banned match' })
    const blocked = await createUser()
    const privatePeer = await createUser({ settings: { profilePublic: false } })
    const hidden = await createUser({ settings: { followingVisible: false } })
    for (const peer of [expired, banned, blocked, privatePeer, hidden]) {
      await follow(peer, owner)
      await follow(owner, peer)
    }
    await ban(banned)
    await ban(expired, new Date(0))
    await block(blocked, viewer)
    await expectCounts(viewer, owner, 1, 2)
    await expectCounts(null, owner, 2, 3)
    await expectCounts(owner, owner, 3, 3)
    await expectCounts(await createUser({ role: Role.MODERATOR }), owner, 5, 5)
    const { web, mobile } = caller(viewer)
    for (const api of [web, mobile]) {
      const input = { userId: owner.id, search: 'MATCH', limit: 1 }
      expect(await api.getFollowers(input)).toMatchObject({
        items: [{ follower: { id: expired.id } }],
        pagination: { total: 1 },
      })
      expect(await api.getFollowing(input)).toMatchObject({
        items: [{ following: { id: expired.id } }],
        pagination: { total: 1 },
      })
      await expect(api.getFollowCounts({ userId: banned.id })).rejects.toMatchObject({
        code: 'FORBIDDEN',
      })
    }
  })
})

describe('private connections', () => {
  it('only lets the owner read friends, even when the caller is a moderator', async () => {
    const owner = await createUser()
    const friend = await createUser()
    const follower = await createUser()
    const blocked = await createUser()
    await block(owner, blocked)
    await follow(follower, owner)
    await db.userRelationship.create({
      data: { senderId: friend.id, receiverId: owner.id, status: RelationshipStatus.ACCEPTED },
    })
    const input = { userId: owner.id }
    for (const viewer of [
      follower,
      blocked,
      await createUser(),
      await createUser({ role: Role.MODERATOR }),
    ]) {
      const { web, mobile } = caller(viewer)
      for (const api of [web, mobile])
        await expect(api.getFriends(input)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    }
    expect(await caller(owner).web.getFriends(input)).toMatchObject({
      items: [{ sender: { id: friend.id } }],
    })
  })

  it('denies signed-out visitors access to friends, requests, replies and the feed', async () => {
    const { web, mobile } = caller(null)
    for (const api of [web, mobile]) {
      for (const read of [
        () => api.getFriends({ userId: crypto.randomUUID() }),
        () => api.getFriendRequests({ direction: 'sent' }),
        () => api.getActivityFeed({}),
        () => api.respondFriendRequest({ requestId: crypto.randomUUID(), accept: true }),
      ])
        await expect(read()).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
    }
  })

  it.each(['sent', 'received'] as const)(
    'keeps private profiles in %s requests and friendships, but not blocked or banned people',
    async (direction) => {
      const reader = await createUser()
      for (const status of [RelationshipStatus.PENDING, RelationshipStatus.ACCEPTED]) {
        const blocked = await createUser()
        const blocker = await createUser()
        const banned = await createUser()
        const privatePeer = await createUser({ settings: { profilePublic: false } })
        const shown = await createUser()
        await block(reader, blocked)
        await block(blocker, reader)
        await ban(banned)
        await ban(shown, new Date(0))
        for (const [index, peer] of [privatePeer, shown, blocked, blocker, banned].entries()) {
          const [sender, receiver] = direction === 'sent' ? [reader, peer] : [peer, reader]
          await db.userRelationship.create({
            data: {
              senderId: sender.id,
              receiverId: receiver.id,
              status,
              createdAt: new Date(2026, 0, index + 1),
            },
          })
        }
        const { web, mobile } = caller(reader)
        for (const api of [web, mobile]) {
          const result =
            status === RelationshipStatus.PENDING
              ? await api.getFriendRequests({ direction })
              : await api.getFriends({ userId: reader.id })
          expect.soft(result).toMatchObject({
            items: [shown, privatePeer].map(({ id }) => ({
              [direction === 'sent' ? 'receiver' : 'sender']: { id },
            })),
            pagination: { total: 2 },
          })
        }
      }
    },
  )

  it.each([
    { action: 'accept', accept: true },
    { action: 'decline', accept: false },
  ])(
    'leaves a request pending when a shadow-banned recipient tries to $action it',
    async ({ accept }) => {
      const sender = await createUser()
      const receiver = await createUser()
      const request = await db.userRelationship.create({
        data: { senderId: sender.id, receiverId: receiver.id },
      })
      await ban(receiver)
      const { web, mobile } = caller(receiver)
      for (const api of [web, mobile]) {
        await expect(
          api.respondFriendRequest({ requestId: request.id, accept }),
        ).rejects.toMatchObject({ code: 'FORBIDDEN', message: 'Unable to perform this action' })
      }
      expect(await db.userRelationship.findUnique({ where: { id: request.id } })).toMatchObject({
        status: RelationshipStatus.PENDING,
      })
    },
  )
})

describe('activity visible in both feeds', () => {
  it.each(['listing', 'pcListing'] as const)(
    'respects approval, adult preferences and author visibility for %s',
    async (type) => {
      const author = await createUser()
      const banned = await createUser()
      const reader = await createUser()
      const moderator = await createUser({ role: Role.MODERATOR })
      await ban(banned)
      for (const viewer of [reader, moderator]) {
        await follow(viewer, author)
        await follow(viewer, banned)
      }
      const catalog = await fixtures.createReportCatalog()
      const deviceId = (await fixtures.createDevice()).id
      const cpuId = (await fixtures.createCpu()).id
      async function report(user: User, game: { id: string }) {
        const options = { authorId: user.id, createdAt: new Date('2100-01-01') }
        return type === 'listing'
          ? fixtures.createListing(catalog, { gameId: game.id, deviceId }, options)
          : fixtures.createPcListing(catalog, { gameId: game.id, cpuId }, options)
      }
      const shown = await report(author, await fixtures.createGame())
      const adult = await report(author, await fixtures.createGame({ isErotic: true }))
      const hidden = await report(banned, await fixtures.createGame())
      const pending = await report(
        author,
        await fixtures.createGame({ status: ApprovalStatus.PENDING }),
      )
      const ids = [shown.id, adult.id, hidden.id, pending.id]
      for (const [viewer, allowed] of [
        [caller(reader), [shown.id]],
        [caller(reader, true), [shown.id, adult.id]],
        [caller(moderator), [shown.id, adult.id, hidden.id]],
      ] as const) {
        for (const read of [
          viewer.web.getActivityFeed,
          viewer.mobile.getActivityFeed,
          viewer.mobile.feed,
        ]) {
          for (const scope of ['following', 'community'] as const) {
            const result = await read({ scope, type, limit: 50 })
            const visible = result.items
              .map((item) => item.data.id)
              .filter((id) => ids.includes(id))
            expect.soft(visible.sort()).toEqual([...allowed].sort())
            if (scope === 'following') expect.soft(result.pagination.total).toBe(allowed.length)
          }
        }
      }
    },
  )
})
