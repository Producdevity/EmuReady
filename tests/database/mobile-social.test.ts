import { afterAll, assert, describe, expect, it } from 'vitest'
import { mobileSocialRouter } from '@/server/api/routers/mobile/social'
import { ApprovalStatus, RelationshipStatus, Role, type User } from '@orm'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('mobile-social')
const { db, createUser } = fixtures
afterAll(fixtures.cleanup)

function context(user: User | null) {
  return {
    prisma: db,
    headers: new Headers(),
    apiKey: null,
    viewerId: user?.id ?? null,
    session: user ? { user: { ...user, permissions: [], showNsfw: false } } : null,
  }
}

function social(user: User | null) {
  return mobileSocialRouter.createCaller(context(user))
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

describe('mobile social profiles and lists', () => {
  it('distinguishes hidden counts from zero and applies owner and moderator exceptions', async () => {
    const owner = await createUser({ settings: { followersVisible: false } })
    const reader = await createUser()
    const moderator = await createUser({ role: Role.MODERATOR })
    await follow(reader, owner)
    const input = { userId: owner.id }
    for (const viewer of [null, reader]) {
      const api = social(viewer)
      expect(await api.profile(input)).toMatchObject({
        followersVisible: false,
        followersCount: null,
        followingVisible: true,
        followingCount: 0,
        isFollowing: !!viewer,
      })
      expect(await api.followers(input)).toEqual({ visibility: 'hidden' })
    }
    for (const viewer of [owner, moderator]) {
      expect(await social(viewer).profile(input)).toMatchObject({
        followersCount: 1,
        followersVisible: true,
      })
      expect(await social(viewer).followers(input)).toMatchObject({ items: [{ id: reader.id }] })
    }
    await db.userSettings.update({ where: input, data: { profilePublic: false } })
    expect(await social(reader).following(input)).toEqual({ visibility: 'hidden' })
  })

  it('filters both lists and counts before pagination, including search and expired bans', async () => {
    const owner = await createUser()
    const reader = await createUser()
    const shown = await createUser({ name: 'Alice' })
    const expired = await createUser({ name: 'Alex' })
    const banned = await createUser({ name: 'Alice' })
    const blocker = await createUser({ name: 'Alice' })
    const blocked = await createUser({ name: 'Alice' })
    for (const peer of [shown, expired, banned, blocker, blocked]) {
      await follow(peer, owner)
      await follow(owner, peer)
    }
    await follow(reader, shown)
    await ban(banned)
    await ban(expired, new Date(0))
    await block(blocker, reader)
    await block(reader, blocked)
    const api = social(reader)
    const input = { userId: owner.id }
    expect(await api.profile(input)).toMatchObject({ followersCount: 2, followingCount: 2 })
    for (const read of [api.followers, api.following]) {
      expect(await read({ ...input, limit: 1 })).toMatchObject({
        pagination: { total: 2, pages: 2 },
      })
      const result = await read({ ...input, search: 'ALICE' })
      assert(result.visibility === 'visible')
      expect(result.items).toEqual([
        {
          id: shown.id,
          name: shown.name,
          profileImage: null,
          isFollowing: true,
          canFollow: true,
        },
      ])
      expect(result.pagination.total).toBe(1)
    }
    for (const peer of [blocker, blocked, banned]) {
      await expect(api.profile({ userId: peer.id })).rejects.toMatchObject({ code: 'FORBIDDEN' })
      await expect(api.following({ userId: peer.id })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    }
  })

  it('marks who the reader can follow, as the follow endpoint decides it', async () => {
    const owner = await createUser()
    const reader = await createUser({ role: Role.MODERATOR })
    const open = await createUser()
    const closed = await createUser({ settings: { allowFollows: false } })
    const blocker = await createUser()
    for (const peer of [reader, open, closed, blocker]) await follow(peer, owner)
    await block(blocker, reader)
    const api = social(reader)
    const list = await api.followers({ userId: owner.id })
    assert(list.visibility === 'visible')
    expect(list.items).toHaveLength(4)
    expect(list.items.filter((item) => item.canFollow).map((item) => item.id)).toEqual([open.id])
    await expect(api.follow({ userId: open.id })).resolves.toEqual({ success: true })
    for (const peer of [reader, closed, blocker]) {
      await expect(api.follow({ userId: peer.id })).rejects.toThrow()
    }
    await ban(reader)
    const banned = await api.followers({ userId: owner.id })
    assert(banned.visibility === 'visible')
    expect(banned.items.some((item) => item.canFollow)).toBe(false)
  })

  it('does not disclose a hidden relationship through the opposite public list or count', async () => {
    const owner = await createUser()
    const peer = await createUser({
      settings: { followersVisible: false, followingVisible: false },
    })
    await follow(peer, owner)
    await follow(owner, peer)
    const input = { userId: owner.id }
    for (const viewer of [null, await createUser()]) {
      const reader = social(viewer)
      expect(await reader.profile(input)).toMatchObject({ followersCount: 0, followingCount: 0 })
      for (const read of [reader.followers, reader.following]) {
        expect(await read(input)).toMatchObject({ items: [], pagination: { total: 0 } })
      }
    }
    for (const viewer of [owner, peer, await createUser({ role: Role.MODERATOR })]) {
      expect(await social(viewer).profile(input)).toMatchObject({
        followersCount: 1,
        followingCount: 1,
      })
    }
  })

  it('hides private profiles from third-party lists and counts', async () => {
    const owner = await createUser()
    const peer = await createUser({ settings: { profilePublic: false } })
    await follow(peer, owner)
    await follow(owner, peer)
    const api = social(await createUser())
    expect(await api.profile({ userId: peer.id })).toMatchObject({
      canFollow: false,
      canSendFriendRequest: false,
      followersCount: null,
      followingCount: null,
    })
    expect(await api.profile({ userId: owner.id })).toMatchObject({
      followersCount: 0,
      followingCount: 0,
    })
    for (const read of [api.followers, api.following]) {
      expect(await read({ userId: owner.id })).toMatchObject({
        items: [],
        pagination: { total: 0 },
      })
    }
  })
})

describe('mobile friendships', () => {
  it.each([RelationshipStatus.ACCEPTED, RelationshipStatus.DECLINED])(
    'reports both directions of a request and its %s result',
    async (status) => {
      const sender = await createUser()
      const recipient = await createUser()
      const from = social(sender)
      const to = social(recipient)
      const request = await db.userRelationship.create({
        data: { senderId: sender.id, receiverId: recipient.id },
      })
      expect((await to.friendRequests({ direction: 'received' })).items).toEqual([
        {
          id: request.id,
          createdAt: request.createdAt,
          user: { id: sender.id, name: sender.name, profileImage: null },
        },
      ])
      expect((await from.friendRequests({ direction: 'sent' })).items).toMatchObject([
        { id: request.id, user: { id: recipient.id } },
      ])
      expect((await from.profile({ userId: recipient.id })).friendStatus).toEqual({
        status: 'sent',
      })
      expect((await to.profile({ userId: sender.id })).friendStatus).toEqual({
        status: 'received',
        requestId: request.id,
      })
      await db.userRelationship.update({ where: { id: request.id }, data: { status } })
      const accepted = status === RelationshipStatus.ACCEPTED
      expect(await from.profile({ userId: recipient.id })).toMatchObject({
        friendStatus: { status: accepted ? 'friends' : 'none' },
        canSendFriendRequest: false,
      })
      expect((await to.profile({ userId: sender.id })).canSendFriendRequest).toBe(!accepted)
      expect((await from.friendRequests({ direction: 'sent' })).items).toEqual([])
      expect((await from.friends()).items.map((row) => row.id)).toEqual(
        accepted ? [recipient.id] : [],
      )
      expect((await to.friends()).items.map((row) => row.id)).toEqual(accepted ? [sender.id] : [])
    },
  )

  it('hides blocked and banned peers but keeps private profiles in friends and requests', async () => {
    const reader = await createUser()
    const api = social(reader)
    async function connect(status: RelationshipStatus, incoming: boolean) {
      const peer = await createUser()
      const [sender, receiver] = incoming ? [peer, reader] : [reader, peer]
      await db.userRelationship.create({
        data: { senderId: sender.id, receiverId: receiver.id, status },
      })
      return peer
    }
    async function connectAll(status: RelationshipStatus, incoming: boolean) {
      await block(await connect(status, incoming), reader)
      await block(reader, await connect(status, incoming))
      await ban(await connect(status, incoming))
      const { id } = await connect(status, incoming)
      await db.userSettings.create({ data: { userId: id, profilePublic: false } })
      return id
    }
    const received = await connectAll(RelationshipStatus.PENDING, true)
    const sent = await connectAll(RelationshipStatus.PENDING, false)
    const friends = [
      await connectAll(RelationshipStatus.ACCEPTED, true),
      await connectAll(RelationshipStatus.ACCEPTED, false),
    ]

    for (const [direction, id] of [
      ['received', received],
      ['sent', sent],
    ] as const) {
      expect(await api.friendRequests({ direction })).toMatchObject({
        items: [{ user: { id } }],
        pagination: { total: 1 },
      })
    }
    const page = await api.friends()
    expect(page.items.map((friend) => friend.id).toSorted()).toEqual(friends.toSorted())
    expect(page.pagination.total).toBe(2)
  })
})

describe('mobile activity feed', () => {
  it('excludes reports with deleted authors from the community feed', async () => {
    const reader = await createUser()
    const author = await createUser()
    const gameId = (await fixtures.createGame()).id
    const catalog = await fixtures.createReportCatalog()
    const report = await fixtures.createListing(
      catalog,
      { gameId, deviceId: (await fixtures.createDevice()).id },
      { authorId: author.id, createdAt: new Date('2100-01-01') },
    )
    const api = social(reader)
    const input = { scope: 'community', limit: 1 } satisfies Parameters<typeof api.feed>[0]
    expect((await api.feed(input)).items[0].data.id).toBe(report.id)
    await db.user.delete({ where: { id: author.id } })
    await expect(api.profile({ userId: author.id })).rejects.toMatchObject({ code: 'NOT_FOUND' })
    expect((await api.feed(input)).items[0]?.data.id).not.toBe(report.id)
  })

  it('keeps both kinds on separate pages even when their timestamps and IDs match', async () => {
    const reader = await createUser()
    const author = await createUser()
    await follow(reader, author)
    const catalog = await fixtures.createReportCatalog()
    const gameId = (await fixtures.createGame()).id
    const options = { id: crypto.randomUUID(), createdAt: new Date(), authorId: author.id }
    await fixtures.createListing(
      catalog,
      { gameId, deviceId: (await fixtures.createDevice()).id },
      options,
    )
    await fixtures.createPcListing(
      catalog,
      { gameId, cpuId: (await fixtures.createCpu()).id },
      options,
    )
    const read = social(reader).feed
    expect(await read({ limit: 1 })).toMatchObject({
      items: [{ type: 'listing', data: { id: options.id } }],
      pagination: { total: 2, pages: 2 },
    })
    expect((await read({ page: 2, limit: 1 })).items).toMatchObject([
      { type: 'pcListing', data: { id: options.id } },
    ])
    expect((await read({ page: 3, limit: 1 })).items).toEqual([])
  })

  it.each<'listing' | 'pcListing'>(['listing', 'pcListing'])(
    'shows only visible approved %s rows with game and report IDs',
    async (type) => {
      const reader = await createUser()
      const author = await createUser()
      const catalog = await fixtures.createReportCatalog()
      const deviceId = (await fixtures.createDevice()).id
      const cpuId = (await fixtures.createCpu()).id
      const gameId = (await fixtures.createGame()).id
      const report = (
        user: User,
        status: ApprovalStatus = ApprovalStatus.APPROVED,
        game = gameId,
        deletedAt: Date | null = null,
      ) => {
        const options = { authorId: user.id, status, deletedAt }
        return type === 'listing'
          ? fixtures.createListing(catalog, { gameId: game, deviceId }, options)
          : fixtures.createPcListing(catalog, { gameId: game, cpuId }, options)
      }
      await follow(reader, author)
      const shown = await report(author)
      await report(author, ApprovalStatus.PENDING)
      await report(author, ApprovalStatus.REJECTED)
      await report(author, ApprovalStatus.APPROVED, gameId, new Date())
      await report(
        author,
        ApprovalStatus.APPROVED,
        (await fixtures.createGame({ isErotic: true })).id,
      )
      await report(
        author,
        ApprovalStatus.APPROVED,
        (await fixtures.createGame({ status: ApprovalStatus.PENDING })).id,
      )
      const banned = await createUser()
      const privateAuthor = await createUser({ settings: { profilePublic: false } })
      const optedOut = await createUser({ settings: { showActivityInFeed: false } })
      const blocker = await createUser()
      const blocked = await createUser()
      await ban(banned)
      await block(blocker, reader)
      await block(reader, blocked)
      for (const peer of [banned, optedOut, privateAuthor, blocker, blocked]) {
        await follow(reader, peer)
        await report(peer)
      }
      const api = social(reader)
      const page = await api.feed({ type, scope: 'following' })
      expect(page.pagination.total).toBe(1)
      expect(page.items).toMatchObject([
        { type, data: { id: shown.id, game: { id: gameId }, author: { id: author.id } } },
      ])
      expect(page.items[0].data.author).not.toHaveProperty('email')
    },
  )
})
