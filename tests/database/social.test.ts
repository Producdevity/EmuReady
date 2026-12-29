import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ActivityFeedOutputSchema, FriendsOutputSchema } from '@/schemas/social'
import { socialRouter } from '@/server/api/routers/social'
import { SocialRepository } from '@/server/repositories/social.repository'
import { UserBlockRepository } from '@/server/repositories/user-block.repository'
import { RelationshipStatus, RelationshipType, Role, type User } from '@orm'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('social')
const { db } = fixtures
const repository = new SocialRepository(db)
const blocks = new UserBlockRepository(db)

afterAll(fixtures.cleanup)

function minutesAgo(minutes: number) {
  return new Date(Date.now() - minutes * 60_000)
}

function hoursAgo(hours: number) {
  return minutesAgo(hours * 60)
}

function social(viewer?: User) {
  return socialRouter.createCaller({
    prisma: db,
    headers: new Headers(),
    session: viewer ? { user: { ...viewer, permissions: [], showNsfw: false } } : null,
  })
}

function followAt(follower: User, following: User, createdAt = new Date()) {
  return db.userFollow.create({
    data: { followerId: follower.id, followingId: following.id, createdAt },
  })
}

function relate(sender: User, receiver: User, status: RelationshipStatus, createdAt = new Date()) {
  return db.userRelationship.create({
    data: { senderId: sender.id, receiverId: receiver.id, status, createdAt },
  })
}

function isVisible<T extends { visibility: string }>(
  list: T,
): list is Extract<T, { visibility: 'visible' }> {
  return list.visibility === 'visible'
}

function visible<T extends { visibility: string }>(list: T) {
  if (!isVisible(list)) throw new Error('Expected a visible list')
  return list
}

// Users are created with a stable alphabetical name so search and order are predictable.
async function createUsers(count: number, name = 'user') {
  const users: User[] = []
  for (let index = 0; index < count; index += 1) {
    users.push(await fixtures.createUser({ name: `${name}-${index}` }))
  }
  return users
}

describe('following users', () => {
  it('records a follow once however often it is repeated and keeps the first date', async () => {
    const [follower, target] = await createUsers(2)

    const first = await repository.follow(follower.id, target.id)
    const second = await repository.follow(follower.id, target.id)

    expect(second.id).toBe(first.id)
    expect(second.createdAt).toEqual(first.createdAt)
    expect(await db.userFollow.count({ where: { followerId: follower.id } })).toBe(1)
    expect(await repository.isFollowing(follower.id, target.id)).toBe(true)
    expect(await repository.isFollowing(target.id, follower.id)).toBe(false)
  })

  it('rejects following yourself, a missing user and a user who disabled follows', async () => {
    const [follower, closed] = await createUsers(2)
    await db.userSettings.create({ data: { userId: closed.id, allowFollows: false } })

    await expect(repository.follow(follower.id, follower.id)).rejects.toMatchObject({
      kind: 'BAD_REQUEST',
    })
    await expect(repository.follow(follower.id, crypto.randomUUID())).rejects.toMatchObject({
      kind: 'NOT_FOUND',
    })
    await expect(repository.follow(follower.id, closed.id)).rejects.toMatchObject({
      kind: 'FORBIDDEN',
    })
    expect(await db.userFollow.count({ where: { followerId: follower.id } })).toBe(0)
  })

  it('allows following a user who has a settings row that accepts follows', async () => {
    const [follower, open] = await createUsers(2)
    await db.userSettings.create({ data: { userId: open.id, allowFollows: true } })

    await repository.follow(follower.id, open.id)

    expect(await repository.isFollowing(follower.id, open.id)).toBe(true)
  })

  it('rejects following across a block in either direction', async () => {
    const [blocker, blocked] = await createUsers(2)
    await blocks.block(blocker.id, blocked.id)

    await expect(repository.follow(blocker.id, blocked.id)).rejects.toMatchObject({
      kind: 'FORBIDDEN',
    })
    await expect(repository.follow(blocked.id, blocker.id)).rejects.toMatchObject({
      kind: 'FORBIDDEN',
    })
  })

  it('unfollows one direction only and tolerates repeating it', async () => {
    const [a, b] = await createUsers(2)
    await followAt(a, b)
    await followAt(b, a)

    await repository.unfollow(a.id, b.id)
    await repository.unfollow(a.id, b.id)

    expect(await repository.isFollowing(a.id, b.id)).toBe(false)
    expect(await repository.isFollowing(b.id, a.id)).toBe(true)
  })

  it('removes a follower without removing the follow the other way', async () => {
    const [owner, follower] = await createUsers(2)
    await followAt(follower, owner)
    await followAt(owner, follower)

    await repository.removeFollower(owner.id, follower.id)

    expect(await repository.isFollowing(follower.id, owner.id)).toBe(false)
    expect(await repository.isFollowing(owner.id, follower.id)).toBe(true)
  })

  it('answers follow status for many users and counts both directions', async () => {
    const [me, followed, stranger, fan] = await createUsers(4)
    await followAt(me, followed)
    await followAt(fan, me)

    const statuses = await repository.getBulkFollowStatuses(me.id, [followed.id, stranger.id])
    const counts = await social(me).getFollowCounts({ userId: me.id })

    expect(statuses).toEqual({ [followed.id]: true, [stranger.id]: false })
    expect(counts).toEqual({ followersCount: 1, followingCount: 1 })
  })
})

describe('listing followers and following', () => {
  it('lists the newest follower first and reports the pagination', async () => {
    const [owner, oldest, middle, newest] = await createUsers(4)
    await followAt(oldest, owner, minutesAgo(30))
    await followAt(newest, owner, minutesAgo(1))
    await followAt(middle, owner, minutesAgo(10))

    const firstPage = visible(await social().getFollowers({ userId: owner.id, limit: 2 }))
    const secondPage = visible(await social().getFollowers({ userId: owner.id, page: 2, limit: 2 }))
    const beyond = visible(await social().getFollowers({ userId: owner.id, page: 3, limit: 2 }))

    expect(firstPage.items.map((item) => item.follower.id)).toEqual([newest.id, middle.id])
    expect(secondPage.items.map((item) => item.follower.id)).toEqual([oldest.id])
    expect(firstPage.pagination).toMatchObject({ total: 3, pages: 2, hasNextPage: true })
    expect(secondPage.pagination).toMatchObject({ hasNextPage: false, hasPreviousPage: true })
    expect(beyond.items).toEqual([])
    expect(firstPage.items[0]?.follower).toEqual({
      id: newest.id,
      name: newest.name,
      profileImage: null,
      role: Role.USER,
      trustScore: 0,
    })
  })

  it('lists who a user follows, newest first', async () => {
    const [owner, first, second] = await createUsers(3)
    await followAt(owner, first, minutesAgo(10))
    await followAt(owner, second, minutesAgo(1))

    const result = visible(await social().getFollowing({ userId: owner.id }))

    expect(result.items.map((item) => item.following.id)).toEqual([second.id, first.id])
  })

  it('searches follower and followed names ignoring case', async () => {
    const owner = await fixtures.createUser()
    const alice = await fixtures.createUser({ name: 'Alice Wonder' })
    const bob = await fixtures.createUser({ name: 'Bob Builder' })
    await followAt(alice, owner)
    await followAt(bob, owner)
    await followAt(owner, alice)
    await followAt(owner, bob)

    const followers = visible(await social().getFollowers({ userId: owner.id, search: 'WONDER' }))
    const following = visible(await social().getFollowing({ userId: owner.id, search: 'builder' }))

    expect(followers.items.map((item) => item.follower.id)).toEqual([alice.id])
    expect(followers.pagination.total).toBe(1)
    expect(following.items.map((item) => item.following.id)).toEqual([bob.id])
  })

  it('hides a list the owner made private from everyone except the owner and moderators', async () => {
    const owner = await fixtures.createUser({
      settings: { followersVisible: false, followingVisible: false },
    })
    const [other, viewer] = await createUsers(2)
    const moderator = await fixtures.createUser({ role: Role.MODERATOR })
    await followAt(other, owner)
    await followAt(owner, other)

    const lists = [
      (viewer?: User) => social(viewer).getFollowers({ userId: owner.id }),
      (viewer?: User) => social(viewer).getFollowing({ userId: owner.id }),
    ]

    for (const list of lists) {
      expect(await list(viewer)).toEqual({ visibility: 'hidden' })
      expect(await list()).toEqual({ visibility: 'hidden' })
      expect(visible(await list(owner)).items).toHaveLength(1)
      expect(visible(await list(moderator)).items).toHaveLength(1)
    }
  })

  it('hides only the list that is private', async () => {
    const owner = await fixtures.createUser({ settings: { followersVisible: false } })
    const [other, viewer] = await createUsers(2)
    await followAt(owner, other)

    expect(await social(viewer).getFollowers({ userId: owner.id })).toEqual({
      visibility: 'hidden',
    })
    expect(visible(await social(viewer).getFollowing({ userId: owner.id })).items).toHaveLength(1)
  })

  it('leaves out users the viewer blocked or who blocked the viewer, and counts only the rest', async () => {
    const [owner, viewer, shown, blockedByViewer, blockingViewer] = await createUsers(5)
    for (const follower of [shown, blockedByViewer, blockingViewer]) await followAt(follower, owner)
    for (const followed of [shown, blockedByViewer, blockingViewer]) await followAt(owner, followed)
    await blocks.block(viewer.id, blockedByViewer.id)
    await blocks.block(blockingViewer.id, viewer.id)

    const followers = visible(await social(viewer).getFollowers({ userId: owner.id }))
    const following = visible(await social(viewer).getFollowing({ userId: owner.id }))
    const asOwner = visible(await social(owner).getFollowers({ userId: owner.id }))

    expect(followers.items.map((item) => item.follower.id)).toEqual([shown.id])
    expect(followers.pagination.total).toBe(1)
    expect(following.items.map((item) => item.following.id)).toEqual([shown.id])
    expect(asOwner.items).toHaveLength(3)
  })

  it('refuses to list the followers of a user the viewer cannot see', async () => {
    const [viewer, hiddenOwner, blockerOwner] = await createUsers(3)
    await blocks.block(viewer.id, hiddenOwner.id)
    await blocks.block(blockerOwner.id, viewer.id)

    for (const target of [hiddenOwner, blockerOwner]) {
      await expect(social(viewer).getFollowers({ userId: target.id })).rejects.toMatchObject({
        code: 'FORBIDDEN',
      })
      await expect(social(viewer).getFollowing({ userId: target.id })).rejects.toMatchObject({
        code: 'FORBIDDEN',
      })
    }
  })

  it('does not hide a user from a moderator the user blocked, unlike from a regular user', async () => {
    const owner = await fixtures.createUser()
    const moderator = await fixtures.createUser({ role: Role.MODERATOR })
    const regular = await fixtures.createUser()
    await followAt(moderator, owner)
    await followAt(regular, owner)
    await db.userBlock.createMany({
      data: [
        { blockerId: owner.id, blockedId: moderator.id },
        { blockerId: owner.id, blockedId: regular.id },
      ],
    })

    const asModerator = visible(await social(moderator).getFollowers({ userId: owner.id }))

    expect(asModerator.items.map((item) => item.follower.id)).toContain(moderator.id)
    await expect(social(regular).getFollowers({ userId: owner.id })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
  })
})

describe('friend requests', () => {
  it('creates a pending friend request that shows up as sent and received', async () => {
    const [sender, receiver] = await createUsers(2)

    const request = await repository.sendFriendRequest(sender.id, receiver.id)

    expect(request).toMatchObject({
      senderId: sender.id,
      receiverId: receiver.id,
      type: RelationshipType.FRIEND,
      status: RelationshipStatus.PENDING,
    })
    const sent = await social(sender).getFriendRequests({ direction: 'sent', page: 1, limit: 10 })
    const received = await social(receiver).getFriendRequests({
      direction: 'received',
      page: 1,
      limit: 10,
    })
    expect(sent.items.map((item) => item.id)).toEqual([request.id])
    expect(received.items.map((item) => item.sender.id)).toEqual([sender.id])
    expect(
      (await social(sender).getFriendRequests({ direction: 'received', page: 1, limit: 10 })).items,
    ).toEqual([])
    expect(
      (await social(receiver).getFriendRequests({ direction: 'sent', page: 1, limit: 10 })).items,
    ).toEqual([])
  })

  it('rejects requests to yourself, to a missing user and to a user who disabled them', async () => {
    const [sender, closed] = await createUsers(2)
    await db.userSettings.create({ data: { userId: closed.id, allowFriendRequests: false } })

    await expect(repository.sendFriendRequest(sender.id, sender.id)).rejects.toMatchObject({
      kind: 'BAD_REQUEST',
    })
    await expect(
      repository.sendFriendRequest(sender.id, crypto.randomUUID()),
    ).rejects.toMatchObject({ kind: 'NOT_FOUND' })
    await expect(repository.sendFriendRequest(sender.id, closed.id)).rejects.toMatchObject({
      kind: 'FORBIDDEN',
    })
  })

  it('rejects requests across a block in either direction', async () => {
    const [blocker, blocked] = await createUsers(2)
    await blocks.block(blocker.id, blocked.id)

    await expect(repository.sendFriendRequest(blocker.id, blocked.id)).rejects.toMatchObject({
      kind: 'FORBIDDEN',
    })
    await expect(repository.sendFriendRequest(blocked.id, blocker.id)).rejects.toMatchObject({
      kind: 'FORBIDDEN',
    })
  })

  it('rejects a second request while one is pending, from either side', async () => {
    const [sender, receiver] = await createUsers(2)
    await repository.sendFriendRequest(sender.id, receiver.id)

    await expect(repository.sendFriendRequest(sender.id, receiver.id)).rejects.toMatchObject({
      kind: 'CONFLICT',
      message: 'Friend request already pending',
    })
    await expect(repository.sendFriendRequest(receiver.id, sender.id)).rejects.toMatchObject({
      kind: 'CONFLICT',
      message: 'Friend request already pending',
    })
    expect(
      await db.userRelationship.count({ where: { senderId: { in: [sender.id, receiver.id] } } }),
    ).toBe(1)
  })

  it('rejects a request to someone who is already a friend, from either side', async () => {
    const [a, b] = await createUsers(2)
    await relate(a, b, RelationshipStatus.ACCEPTED)

    for (const [from, to] of [
      [a, b],
      [b, a],
    ]) {
      await expect(repository.sendFriendRequest(from.id, to.id)).rejects.toMatchObject({
        kind: 'CONFLICT',
        message: 'Already friends with this user',
      })
    }
  })

  it('lets the other user ask after a request was declined', async () => {
    const [sender, receiver] = await createUsers(2)
    await relate(sender, receiver, RelationshipStatus.DECLINED)

    await repository.sendFriendRequest(receiver.id, sender.id)

    expect(await repository.getRelationshipStatus(sender.id, receiver.id)).toMatchObject({
      isFriend: false,
      pendingRequest: { direction: 'received' },
    })
  })

  it('lists pending requests newest first and only pending ones', async () => {
    const [receiver, oldest, newest, declined, accepted] = await createUsers(5)
    await relate(oldest, receiver, RelationshipStatus.PENDING, minutesAgo(20))
    await relate(newest, receiver, RelationshipStatus.PENDING, minutesAgo(1))
    await relate(declined, receiver, RelationshipStatus.DECLINED)
    await relate(accepted, receiver, RelationshipStatus.ACCEPTED)

    const first = await social(receiver).getFriendRequests({
      direction: 'received',
      page: 1,
      limit: 1,
    })
    const second = await social(receiver).getFriendRequests({
      direction: 'received',
      page: 2,
      limit: 1,
    })

    expect(first.items.map((item) => item.sender.id)).toEqual([newest.id])
    expect(second.items.map((item) => item.sender.id)).toEqual([oldest.id])
    expect(first.pagination).toMatchObject({ total: 2, pages: 2, hasNextPage: true })
  })
})

describe('answering friend requests', () => {
  it('accepts a request and makes both users friends', async () => {
    const [sender, receiver] = await createUsers(2)
    const request = await repository.sendFriendRequest(sender.id, receiver.id)

    const answered = await repository.respondFriendRequest(receiver.id, request.id, true)

    expect(answered.status).toBe(RelationshipStatus.ACCEPTED)
    for (const [me, other] of [
      [sender, receiver],
      [receiver, sender],
    ]) {
      expect(await repository.getRelationshipStatus(me.id, other.id)).toEqual({
        isFriend: true,
        pendingRequest: null,
      })
    }
    expect(
      (await social(receiver).getFriendRequests({ direction: 'received', page: 1, limit: 10 }))
        .items,
    ).toEqual([])
  })

  it('declines a request without making users friends', async () => {
    const [sender, receiver] = await createUsers(2)
    const request = await repository.sendFriendRequest(sender.id, receiver.id)

    const answered = await repository.respondFriendRequest(receiver.id, request.id, false)

    expect(answered.status).toBe(RelationshipStatus.DECLINED)
    expect(await repository.getRelationshipStatus(sender.id, receiver.id)).toEqual({
      isFriend: false,
      pendingRequest: null,
    })
  })

  it('only lets the receiver answer a request, and only once', async () => {
    const [sender, receiver, stranger] = await createUsers(3)
    const request = await repository.sendFriendRequest(sender.id, receiver.id)

    await expect(
      repository.respondFriendRequest(sender.id, request.id, true),
    ).rejects.toMatchObject({ kind: 'FORBIDDEN' })
    await expect(
      repository.respondFriendRequest(stranger.id, request.id, true),
    ).rejects.toMatchObject({ kind: 'FORBIDDEN' })
    await expect(
      repository.respondFriendRequest(receiver.id, crypto.randomUUID(), true),
    ).rejects.toMatchObject({ kind: 'NOT_FOUND' })
    await repository.respondFriendRequest(receiver.id, request.id, true)
    await expect(
      repository.respondFriendRequest(receiver.id, request.id, false),
    ).rejects.toMatchObject({ kind: 'BAD_REQUEST' })
    expect(
      (await db.userRelationship.findUniqueOrThrow({ where: { id: request.id } })).status,
    ).toBe(RelationshipStatus.ACCEPTED)
  })

  it('cannot accept a request from a user who has since been blocked', async () => {
    const [sender, receiver] = await createUsers(2)
    const request = await relate(sender, receiver, RelationshipStatus.PENDING)
    await db.userBlock.create({ data: { blockerId: receiver.id, blockedId: sender.id } })

    await expect(
      repository.respondFriendRequest(receiver.id, request.id, true),
    ).rejects.toMatchObject({ kind: 'FORBIDDEN' })
    expect(
      (await db.userRelationship.findUniqueOrThrow({ where: { id: request.id } })).status,
    ).toBe(RelationshipStatus.PENDING)
  })

  it('reports the direction of a pending request from each side', async () => {
    const [sender, receiver, stranger] = await createUsers(3)
    const request = await repository.sendFriendRequest(sender.id, receiver.id)

    expect(await repository.getRelationshipStatus(sender.id, receiver.id)).toEqual({
      isFriend: false,
      pendingRequest: { id: request.id, direction: 'sent' },
    })
    expect(await repository.getRelationshipStatus(receiver.id, sender.id)).toEqual({
      isFriend: false,
      pendingRequest: { id: request.id, direction: 'received' },
    })
    expect(await repository.getRelationshipStatus(sender.id, stranger.id)).toEqual({
      isFriend: false,
      pendingRequest: null,
    })
  })
})

describe('removing friends', () => {
  it('ends the friendship for both users, whoever asked first, and nothing else', async () => {
    const [me, friend, other] = await createUsers(3)
    await relate(friend, me, RelationshipStatus.ACCEPTED)
    await relate(me, other, RelationshipStatus.ACCEPTED)
    await repository.follow(me.id, friend.id)

    await social(me).removeFriend({ userId: friend.id })

    for (const [viewer, target] of [
      [me, friend],
      [friend, me],
    ]) {
      expect(await repository.getRelationshipStatus(viewer.id, target.id)).toEqual({
        isFriend: false,
        pendingRequest: null,
      })
    }
    expect(
      (await social(me).getFriends({ userId: me.id, page: 1, limit: 10 })).pagination.total,
    ).toBe(1)
    expect(
      visible(await social(me).getFollowing({ userId: me.id, page: 1, limit: 10 })).pagination
        .total,
    ).toBe(1)
  })

  it('leaves a request that is still waiting', async () => {
    const [sender, receiver] = await createUsers(2)
    await repository.sendFriendRequest(sender.id, receiver.id)

    await social(receiver).removeFriend({ userId: sender.id })

    expect(
      (await social(receiver).getFriendRequests({ direction: 'received', page: 1, limit: 10 }))
        .items,
    ).toHaveLength(1)
  })
})

describe('listing friends', () => {
  it('lists accepted friends from both directions, newest first, with the other user', async () => {
    const [me, sentTo, receivedFrom, pending] = await createUsers(4)
    await relate(me, sentTo, RelationshipStatus.ACCEPTED, minutesAgo(10))
    await relate(receivedFrom, me, RelationshipStatus.ACCEPTED, minutesAgo(1))
    await relate(me, pending, RelationshipStatus.PENDING)

    const result = await social(me).getFriends({ userId: me.id })

    const friendIds = result.items.map((item) =>
      item.sender.id === me.id ? item.receiver.id : item.sender.id,
    )
    expect(friendIds).toEqual([receivedFrom.id, sentTo.id])
    expect(result.pagination.total).toBe(2)
  })

  it('returns a friends list that matches the published output', async () => {
    const [me, friend] = await createUsers(2)
    await relate(me, friend, RelationshipStatus.ACCEPTED)

    const result = await social(me).getFriends({ userId: me.id })

    expect(FriendsOutputSchema.parse(result).items).toHaveLength(1)
  })

  it('pages the friends', async () => {
    const [me, ...others] = await createUsers(4)
    for (const [index, other] of others.entries()) {
      await relate(me, other, RelationshipStatus.ACCEPTED, minutesAgo(index + 1))
    }

    const first = await social(me).getFriends({ userId: me.id, limit: 2 })
    const second = await social(me).getFriends({ userId: me.id, page: 2, limit: 2 })

    expect(first.items.map((item) => item.receiver.id)).toEqual([others[0]?.id, others[1]?.id])
    expect(second.items.map((item) => item.receiver.id)).toEqual([others[2]?.id])
    expect(first.pagination).toMatchObject({ total: 3, pages: 2, hasNextPage: true })
  })

  it('searches the name of the other user on either side of the friendship', async () => {
    const me = await fixtures.createUser()
    const carol = await fixtures.createUser({ name: 'Carol Danvers' })
    const dave = await fixtures.createUser({ name: 'Dave Carol' })
    const erin = await fixtures.createUser({ name: 'Erin' })
    await relate(me, carol, RelationshipStatus.ACCEPTED)
    await relate(dave, me, RelationshipStatus.ACCEPTED)
    await relate(me, erin, RelationshipStatus.ACCEPTED)

    const result = await social(me).getFriends({ userId: me.id, search: 'CAROL' })

    const friendIds = result.items.flatMap((item) => [item.sender.id, item.receiver.id])
    expect(friendIds).toContain(carol.id)
    expect(friendIds).toContain(dave.id)
    expect(friendIds).not.toContain(erin.id)
    expect(result.pagination.total).toBe(2)
  })

  it('leaves out friends the viewer blocked or who blocked the viewer', async () => {
    const [owner, shown, blockedByViewer, blockingViewer] = await createUsers(4)
    for (const friend of [shown, blockedByViewer, blockingViewer]) {
      await relate(owner, friend, RelationshipStatus.ACCEPTED)
    }
    await db.userBlock.createMany({
      data: [
        { blockerId: owner.id, blockedId: blockedByViewer.id },
        { blockerId: blockingViewer.id, blockedId: owner.id },
      ],
    })

    const result = await social(owner).getFriends({ userId: owner.id })

    expect(result.items.map((item) => item.receiver.id)).toEqual([shown.id])
    expect(result.pagination.total).toBe(1)
    await expect(social(owner).getFriends({ userId: blockingViewer.id })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
  })
})

describe('activity feed', () => {
  let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>
  let device: Awaited<ReturnType<typeof fixtures.createDevice>>
  let cpu: Awaited<ReturnType<typeof fixtures.createCpu>>

  beforeAll(async () => {
    catalog = await fixtures.createReportCatalog()
    device = await fixtures.createDevice()
    cpu = await fixtures.createCpu()
  })

  async function handheldReport(author: User, createdAt: Date, status?: 'PENDING') {
    const game = await fixtures.createGame()
    return fixtures.createListing(
      catalog,
      { gameId: game.id, deviceId: device.id },
      { authorId: author.id, createdAt, ...(status ? { status } : {}) },
    )
  }

  async function pcReport(author: User, createdAt: Date) {
    const game = await fixtures.createGame()
    return fixtures.createPcListing(
      catalog,
      { gameId: game.id, cpuId: cpu.id },
      { authorId: author.id, createdAt },
    )
  }

  function ids(feed: Awaited<ReturnType<ReturnType<typeof social>['getActivityFeed']>>) {
    return feed.items.map((item) => item.data.id)
  }

  it('shows approved reports of followed users only, mixing handheld and PC by date', async () => {
    const [viewer, followedA, followedB, stranger] = await createUsers(4)
    await followAt(viewer, followedA)
    await followAt(viewer, followedB)
    const oldHandheld = await handheldReport(followedA, minutesAgo(30))
    const pc = await pcReport(followedB, minutesAgo(20))
    const newHandheld = await handheldReport(followedA, minutesAgo(10))
    await handheldReport(stranger, minutesAgo(5))
    await handheldReport(followedA, minutesAgo(2), 'PENDING')

    const feed = await social(viewer).getActivityFeed({ page: 1, limit: 10 })

    expect(ids(feed)).toEqual([newHandheld.id, pc.id, oldHandheld.id])
    expect(feed.items.map((item) => item.type)).toEqual(['listing', 'pcListing', 'listing'])
    expect(feed.pagination.total).toBe(3)
    expect(feed.items[0]?.data.author).toMatchObject({ id: followedA.id })
  })

  it('exposes only the public identity of an author and matches the published output', async () => {
    const [viewer, author] = await createUsers(2)
    await followAt(viewer, author)
    await handheldReport(author, minutesAgo(2))
    await pcReport(author, minutesAgo(1))

    const feed = await social(viewer).getActivityFeed({ page: 1, limit: 10 })

    expect(feed.items.map((item) => Object.keys(item.data.author ?? {}).sort())).toEqual([
      ['id', 'name', 'profileImage'],
      ['id', 'name', 'profileImage'],
    ])
    expect(ActivityFeedOutputSchema.parse(feed).items).toHaveLength(2)
  })

  it('is empty when the viewer follows nobody', async () => {
    const [viewer, other] = await createUsers(2)
    await handheldReport(other, minutesAgo(1))

    const feed = await social(viewer).getActivityFeed({ page: 1, limit: 10 })

    expect(feed.items).toEqual([])
    expect(feed.pagination).toMatchObject({ total: 0, pages: 0, hasNextPage: false })
  })

  it('pages across handheld and PC reports in one date order', async () => {
    const [viewer, author] = await createUsers(2)
    await followAt(viewer, author)
    const newest = await pcReport(author, minutesAgo(1))
    const second = await handheldReport(author, minutesAgo(2))
    const third = await pcReport(author, minutesAgo(3))
    const fourth = await handheldReport(author, minutesAgo(4))
    const fifth = await pcReport(author, minutesAgo(5))

    const first = await social(viewer).getActivityFeed({ page: 1, limit: 2 })
    const middle = await social(viewer).getActivityFeed({ page: 2, limit: 2 })
    const last = await social(viewer).getActivityFeed({ page: 3, limit: 2 })

    expect(ids(first)).toEqual([newest.id, second.id])
    expect(ids(middle)).toEqual([third.id, fourth.id])
    expect(ids(last)).toEqual([fifth.id])
    expect(first.pagination).toMatchObject({ total: 5, pages: 3, hasNextPage: true })
  })

  it('can be limited to handheld or PC reports', async () => {
    const [viewer, author] = await createUsers(2)
    await followAt(viewer, author)
    const handheld = await handheldReport(author, minutesAgo(2))
    const pc = await pcReport(author, minutesAgo(1))

    const handheldOnly = await social(viewer).getActivityFeed({
      page: 1,
      limit: 10,
      type: 'listing',
    })
    const pcOnly = await social(viewer).getActivityFeed({ page: 1, limit: 10, type: 'pcListing' })

    expect(ids(handheldOnly)).toEqual([handheld.id])
    expect(handheldOnly.pagination.total).toBe(1)
    expect(ids(pcOnly)).toEqual([pc.id])
    expect(pcOnly.pagination.total).toBe(1)
  })

  it('can be limited to the devices and chips the viewer saved', async () => {
    const [viewer, author] = await createUsers(2)
    await followAt(viewer, author)
    const soc = await fixtures.createSoc()
    const [ownDevice, sameChip] = [
      await fixtures.createDevice(),
      await fixtures.createDevice({ socId: soc.id }),
    ]
    await db.userDevicePreference.create({
      data: { userId: viewer.id, deviceId: ownDevice.id },
    })
    await db.userSocPreference.create({ data: { userId: viewer.id, socId: soc.id } })
    const game = await fixtures.createGame()
    const reports = []
    for (const [index, { id: deviceId }] of [ownDevice, sameChip].entries()) {
      reports.push(
        await fixtures.createListing(
          catalog,
          { gameId: game.id, deviceId },
          { authorId: author.id, createdAt: minutesAgo(index + 1) },
        ),
      )
    }
    await handheldReport(author, minutesAgo(3))
    await pcReport(author, minutesAgo(4))

    const feed = await social(viewer).getActivityFeed({ page: 1, limit: 10, isOwnHardware: true })

    expect(ids(feed)).toEqual(reports.map((report) => report.id))
    expect(feed.items[0]?.data.game).toMatchObject({
      boxartUrl: game.boxartUrl,
      imageUrl: game.imageUrl,
      bannerUrl: game.bannerUrl,
    })
    expect(feed.items[1]?.data).toMatchObject({ device: { id: sameChip.id, socId: soc.id } })
    expect(feed.pagination.total).toBe(2)
  })

  it('leaves out reports of authors who opted out of the feed but keeps those without a settings row', async () => {
    const [viewer, withoutSettings] = await createUsers(2)
    const optedOut = await fixtures.createUser({ settings: { showActivityInFeed: false } })
    const optedIn = await fixtures.createUser({ settings: { showActivityInFeed: true } })
    for (const author of [withoutSettings, optedOut, optedIn]) await followAt(viewer, author)
    const fromNoSettings = await handheldReport(withoutSettings, minutesAgo(3))
    await handheldReport(optedOut, minutesAgo(2))
    const fromOptedIn = await pcReport(optedIn, minutesAgo(1))

    const feed = await social(viewer).getActivityFeed({ page: 1, limit: 10 })

    expect(ids(feed)).toEqual([fromOptedIn.id, fromNoSettings.id])
    expect(feed.pagination.total).toBe(2)
  })

  it('shows the whole community when the scope is community, minus blocked authors', async () => {
    const [viewer, visibleAuthor, blockedByViewer, blockingViewer] = await createUsers(4)
    const shown = await handheldReport(visibleAuthor, minutesAgo(1))
    const hiddenByViewer = await handheldReport(blockedByViewer, minutesAgo(2))
    const hiddenFromViewer = await pcReport(blockingViewer, minutesAgo(3))
    await blocks.block(viewer.id, blockedByViewer.id)
    await blocks.block(blockingViewer.id, viewer.id)

    const feed = await social(viewer).getActivityFeed({ page: 1, limit: 50, scope: 'community' })

    expect(ids(feed)).toContain(shown.id)
    expect(ids(feed)).not.toContain(hiddenByViewer.id)
    expect(ids(feed)).not.toContain(hiddenFromViewer.id)
  })
})

describe('admin social overview', () => {
  it('counts every relationship and block of a user with the recent activity windows', async () => {
    const [subject, follower, followed, friend, requested, requester, blocked, blocker] =
      await createUsers(8)
    await followAt(follower, subject, hoursAgo(2))
    await followAt(follower, followed, hoursAgo(1))
    await followAt(subject, followed, hoursAgo(2))
    await followAt(subject, friend, hoursAgo(24 * 3))
    await followAt(subject, requested, hoursAgo(24 * 10))
    await relate(subject, friend, RelationshipStatus.ACCEPTED)
    await relate(subject, requested, RelationshipStatus.PENDING, hoursAgo(3))
    await relate(subject, blocker, RelationshipStatus.PENDING, hoursAgo(24 * 3))
    await relate(requester, subject, RelationshipStatus.PENDING)
    await relate(subject, blocked, RelationshipStatus.DECLINED)
    await db.userBlock.create({ data: { blockerId: subject.id, blockedId: blocked.id } })
    await db.userBlock.create({ data: { blockerId: blocker.id, blockedId: subject.id } })

    const overview = await repository.adminGetSocialOverview(subject.id)

    expect(overview.counts).toEqual({
      followers: 1,
      following: 3,
      friends: 1,
      blocking: 1,
      blockedBy: 1,
      pendingFriendRequestsSent: 2,
      pendingFriendRequestsReceived: 1,
    })
    expect(overview.rateIndicators).toEqual({
      followsSentLast24h: 1,
      followsSentLast7d: 2,
      followsReceivedLast24h: 1,
      followsReceivedLast7d: 1,
      friendRequestsSentLast24h: 1,
      friendRequestsSentLast7d: 2,
    })
  })

  it('reports zeros for a user without any social activity', async () => {
    const [lonely] = await createUsers(1)

    const overview = await repository.adminGetSocialOverview(lonely.id)

    expect(Object.values(overview.counts).every((count) => count === 0)).toBe(true)
    expect(Object.values(overview.rateIndicators).every((count) => count === 0)).toBe(true)
  })
})

describe('admin social lists', () => {
  it('lists followers and following with the follow date, newest first, ignoring privacy settings', async () => {
    const subject = await fixtures.createUser({
      settings: { followersVisible: false, followingVisible: false },
    })
    const [older, newer, followed] = await createUsers(3)
    const olderFollow = await followAt(older, subject, minutesAgo(10))
    await followAt(newer, subject, minutesAgo(1))
    await followAt(subject, followed, minutesAgo(5))

    const followers = await repository.adminGetSocialList(subject.id, 'followers', 1, 10)
    const following = await repository.adminGetSocialList(subject.id, 'following', 1, 10)

    expect(followers.items.map((item) => item.user.id)).toEqual([newer.id, older.id])
    expect(followers.items[1]).toMatchObject({ id: olderFollow.id, date: olderFollow.createdAt })
    expect(following.items.map((item) => item.user.id)).toEqual([followed.id])
    expect(followers.pagination.total).toBe(2)
  })

  it('lists friends as the other user and filters them by name', async () => {
    const subject = await fixtures.createUser()
    const sentTo = await fixtures.createUser({ name: 'Frank Castle' })
    const receivedFrom = await fixtures.createUser({ name: 'Gina Castle' })
    const other = await fixtures.createUser({ name: 'Hank' })
    await relate(subject, sentTo, RelationshipStatus.ACCEPTED, minutesAgo(5))
    await relate(receivedFrom, subject, RelationshipStatus.ACCEPTED, minutesAgo(3))
    await relate(subject, other, RelationshipStatus.ACCEPTED, minutesAgo(1))
    await relate(subject, await fixtures.createUser(), RelationshipStatus.PENDING)

    const all = await repository.adminGetSocialList(subject.id, 'friends', 1, 10)
    const castles = await repository.adminGetSocialList(subject.id, 'friends', 1, 10, 'CASTLE')

    expect(all.items.map((item) => item.user.id)).toEqual([other.id, receivedFrom.id, sentTo.id])
    expect(castles.items.map((item) => item.user.id)).toEqual([receivedFrom.id, sentTo.id])
    expect(castles.pagination.total).toBe(2)
  })

  it('lists the users a user blocked, filters by name and pages', async () => {
    const subject = await fixtures.createUser()
    const first = await fixtures.createUser({ name: 'Ivy Blocked' })
    const second = await fixtures.createUser({ name: 'Jon Blocked' })
    const blocker = await fixtures.createUser()
    await db.userBlock.create({
      data: { blockerId: subject.id, blockedId: first.id, createdAt: minutesAgo(5) },
    })
    await db.userBlock.create({
      data: { blockerId: subject.id, blockedId: second.id, createdAt: minutesAgo(1) },
    })
    await db.userBlock.create({ data: { blockerId: blocker.id, blockedId: subject.id } })

    const all = await repository.adminGetSocialList(subject.id, 'blocked', 1, 1)
    const nextPage = await repository.adminGetSocialList(subject.id, 'blocked', 2, 1)
    const searched = await repository.adminGetSocialList(subject.id, 'blocked', 1, 10, 'ivy')

    expect(all.items.map((item) => item.user.id)).toEqual([second.id])
    expect(nextPage.items.map((item) => item.user.id)).toEqual([first.id])
    expect(all.pagination).toMatchObject({ total: 2, pages: 2 })
    expect(searched.items.map((item) => item.user.id)).toEqual([first.id])
  })
})
