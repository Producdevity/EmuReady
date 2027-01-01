import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { Role } from '@orm'
import { mobileSocialRouter } from './social'

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), findMany: vi.fn(), count: vi.fn() },
  userBan: { findFirst: vi.fn() },
  userBlock: { findMany: vi.fn(), findFirst: vi.fn() },
  userFollow: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
  },
  userRelationship: {
    findFirst: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
  },
  listing: { findMany: vi.fn(), count: vi.fn() },
  pcListing: {
    findMany: vi.fn(),
    count: vi.fn(),
  },
}))
vi.mock('@/server/db', () => ({ prisma: db }))

const reader = crypto.randomUUID()
const userId = crypto.randomUUID()
const requestId = crypto.randomUUID()
const person = { id: userId, name: 'Sam', profileImage: null }
const extra = { ...person, email: 'private@example.invalid', trustScore: 10, role: Role.USER }
const createdAt = new Date()

function caller(id: string | null = reader, role: Role = Role.USER) {
  return mobileSocialRouter.createCaller({
    prisma,
    apiKey: null,
    viewerId: id,
    headers: new Headers(),
    session: id
      ? { user: { id, role, email: null, name: null, permissions: [], showNsfw: false } }
      : null,
  })
}

beforeEach(() => {
  vi.resetAllMocks()
  db.user.findUnique.mockResolvedValue({ id: userId, userBans: [], settings: null })
  db.userBlock.findMany.mockResolvedValue([])
  db.userBlock.findFirst.mockResolvedValue(null)
  db.userBan.findFirst.mockResolvedValue(null)
  db.userRelationship.findFirst.mockResolvedValue(null)
  db.userRelationship.count.mockResolvedValue(0)
  db.userFollow.findUnique.mockResolvedValue(null)
  db.userFollow.count.mockResolvedValue(0)
})

describe('mobile social profiles', () => {
  it('gives a visitor every field but the friend status', async () => {
    expect(await caller(null).profile({ userId })).toEqual({
      followersVisible: true,
      followingVisible: true,
      followersCount: 0,
      followingCount: 0,
      isFollowing: false,
      canFollow: false,
      canSendFriendRequest: false,
    })
  })

  it('offers a signed-out reader no action in a list', async () => {
    db.userFollow.findMany.mockResolvedValue([{ following: extra }])
    db.userFollow.count.mockResolvedValue(1)
    expect(await caller(null).following({ userId })).toMatchObject({
      visibility: 'visible',
      items: [{ ...person, isFollowing: false, canFollow: false }],
    })
  })
})

describe('mobile connections and activity', () => {
  it('returns the other person only', async () => {
    const api = caller()
    db.user.findMany.mockResolvedValue([extra])
    db.user.count.mockResolvedValue(1)
    db.userRelationship.findMany.mockResolvedValue([{ id: requestId, createdAt, sender: extra }])
    db.userRelationship.count.mockResolvedValue(1)
    expect((await api.friends()).items).toEqual([person])
    expect((await api.friendRequests({ direction: 'received' })).items).toEqual([
      { id: requestId, createdAt, user: person },
    ])
    db.userRelationship.findMany.mockResolvedValue([{ id: requestId, createdAt, receiver: extra }])
    expect((await api.friendRequests({ direction: 'sent' })).items).toEqual([
      { id: requestId, createdAt, user: person },
    ])
  })

  it('hides actions disabled in settings', async () => {
    db.user.findUnique.mockResolvedValue({
      userBans: [],
      settings: { allowFollows: false, allowFriendRequests: false },
    })
    const api = caller()
    expect(await api.profile({ userId })).toMatchObject({
      canFollow: false,
      canSendFriendRequest: false,
    })
  })

  it('only offers new actions to an eligible reader', async () => {
    expect(await caller().profile({ userId })).toMatchObject({
      canFollow: true,
      canSendFriendRequest: true,
    })
    expect(await caller(userId).profile({ userId })).toMatchObject({
      canFollow: false,
      canSendFriendRequest: false,
    })
    db.userBan.findFirst.mockResolvedValue({ id: 'ban' })
    expect(await caller().profile({ userId })).toMatchObject({
      canFollow: false,
      canSendFriendRequest: false,
    })
  })

  it('keeps staff profile access separate from interaction permissions', async () => {
    db.userBlock.findFirst.mockResolvedValue({ id: 'block' })
    expect(await caller(reader, Role.MODERATOR).profile({ userId })).toMatchObject({
      followersVisible: true,
      canFollow: false,
      canSendFriendRequest: false,
    })
  })

  it('keeps navigation and display fields for both kinds of report', async () => {
    const hardware = { modelName: 'Model', brand: { name: 'Brand' } }
    const data = {
      id: crypto.randomUUID(),
      createdAt,
      author: person,
      game: { id: crypto.randomUUID(), title: 'Title', system: { name: 'System', key: null } },
      emulator: { name: 'Emulator' },
      performance: { label: 'Good', rank: 2 },
    }
    const source = {
      ...data,
      author: extra,
      notes: 'private',
      performance: { ...data.performance, description: 'detail' },
    }
    db.listing.findMany.mockResolvedValue([{ ...source, device: hardware }])
    db.pcListing.findMany.mockResolvedValue([{ ...source, cpu: hardware, gpu: null }])
    db.listing.count.mockResolvedValue(1)
    db.pcListing.count.mockResolvedValue(1)
    expect((await caller().feed()).items).toEqual([
      { type: 'listing', data: { ...data, device: hardware } },
      { type: 'pcListing', data: { ...data, cpu: hardware, gpu: null } },
    ])
  })

  it('limits how many friends one page lists', async () => {
    await expect(caller().friends({ limit: 101 })).rejects.toMatchObject({ code: 'BAD_REQUEST' })
  })
})
