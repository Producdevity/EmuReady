import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Role } from '@orm/client'

vi.unmock('@/server/api/mobileContext')

vi.mock('@/schemas/apiAccess', () => ({
  GetApiKeyUsageSchema: {},
  CreateApiKeySchema: {},
  UpdateApiKeySchema: {},
  RevokeApiKeySchema: {},
  ListApiKeysSchema: {},
}))

vi.mock('@/server/repositories/api-keys.repository', () => ({
  ApiKeysRepository: vi.fn().mockImplementation(function MockApiKeysRepository() {
    return {}
  }),
}))

const mocks = vi.hoisted(() => ({
  db: {
    userFollow: { findMany: vi.fn(), create: vi.fn() },
    userRelationship: { create: vi.fn() },
    userBlock: { findMany: vi.fn() },
    userBan: { findFirst: vi.fn() },
    listing: { findMany: vi.fn(), count: vi.fn() },
    pcListing: { findMany: vi.fn(), count: vi.fn() },
  },
}))

vi.mock('@/server/db', () => ({ prisma: mocks.db }))

const { prisma } = await import('@/server/db')
const { mobileSocialRouter } = await import('./social')

const VIEWER_ID = '00000000-0000-4000-a000-000000000002'
const BLOCKED_ID = '00000000-0000-4000-a000-000000000003'

function createCaller() {
  return mobileSocialRouter.createCaller({
    session: {
      user: {
        id: VIEWER_ID,
        email: 'user@example.com',
        name: 'User',
        role: Role.USER,
        permissions: [],
        showNsfw: false,
      },
    },
    viewerId: VIEWER_ID,
    prisma,
    headers: new Headers(),
    apiKey: null,
  })
}

describe('mobile social.getActivityFeed', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.db.userFollow.findMany.mockResolvedValue([])
    mocks.db.userBlock.findMany.mockResolvedValue([{ blockerId: VIEWER_ID, blockedId: BLOCKED_ID }])
    mocks.db.listing.findMany.mockResolvedValue([])
    mocks.db.listing.count.mockResolvedValue(0)
    mocks.db.pcListing.findMany.mockResolvedValue([])
    mocks.db.pcListing.count.mockResolvedValue(0)
  })

  it('hides block partners of the signed-in viewer', async () => {
    await createCaller().getActivityFeed({ scope: 'community', page: 1, limit: 10 })

    expect(mocks.db.userBlock.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { blockerId: VIEWER_ID },
            { blockedId: VIEWER_ID, blocked: { role: { notIn: expect.any(Array) } } },
          ],
        },
      }),
    )
    expect(mocks.db.listing.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ AND: [{ authorId: { notIn: [BLOCKED_ID] } }] }),
      }),
    )
  })
})

describe('mobile social actions for shadow-banned users', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.db.userBan.findFirst.mockResolvedValue({ id: 'ban-1' })
  })

  it.each([
    ['follow', () => createCaller().follow({ userId: BLOCKED_ID })],
    ['sendFriendRequest', () => createCaller().sendFriendRequest({ userId: BLOCKED_ID })],
  ])('refuses %s without writing', async (_name, action) => {
    await expect(action()).rejects.toMatchObject({ code: 'FORBIDDEN' })

    expect(mocks.db.userFollow.create).not.toHaveBeenCalled()
    expect(mocks.db.userRelationship.create).not.toHaveBeenCalled()
  })
})
