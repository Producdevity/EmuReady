import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { ApprovalStatus, PcOs, Role } from '@orm/client'
import { mobileUsersRouter } from './users'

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
    user: { findUnique: vi.fn() },
    userBlock: { findMany: vi.fn() },
    listing: { findMany: vi.fn(), count: vi.fn() },
    pcListing: { findMany: vi.fn(), count: vi.fn() },
  },
}))

vi.mock('@/server/db', () => ({ prisma: mocks.db }))

const VIEWER_ID = '00000000-0000-4000-a000-000000000001'
const OWNER_ID = '00000000-0000-4000-a000-000000000002'
const createdAt = new Date('2026-11-01T12:00:00.000Z')

const identity = {
  id: OWNER_ID,
  name: 'Contributor',
  bio: 'Handheld tester',
  profileImage: null,
  role: Role.AUTHOR,
  trustScore: 260,
  createdAt,
}
const report = {
  id: OWNER_ID,
  createdAt,
  status: ApprovalStatus.APPROVED,
  successRate: 100,
  voteCount: 3,
  game: {
    title: 'Mario Kart World',
    system: { id: OWNER_ID, name: 'Nintendo Switch 2', key: 'nintendo_switch_2' },
  },
  emulator: { name: 'Eden' },
  performance: { label: 'Perfect', rank: 1, description: null },
}

function accessRecord(settings: { profilePublic?: boolean } = {}, banned = false) {
  return {
    id: OWNER_ID,
    userBans: banned ? [{ id: OWNER_ID }] : [],
    settings: {
      profilePublic: true,
      showVotingActivity: true,
      allowFollows: true,
      allowFriendRequests: true,
      followersVisible: true,
      followingVisible: true,
      ...settings,
    },
  }
}

function createCaller(viewer: { id: string; role?: Role } | null) {
  return mobileUsersRouter.createCaller({
    session: viewer
      ? {
          user: {
            id: viewer.id,
            email: 'viewer@example.com',
            name: 'Viewer',
            role: viewer.role ?? Role.USER,
            permissions: [],
            showNsfw: false,
          },
        }
      : null,
    viewerId: viewer?.id ?? null,
    prisma,
    headers: new Headers(),
    apiKey: null,
  })
}

describe('mobile users.byId', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.db.userBlock.findMany.mockResolvedValue([])
    mocks.db.listing.findMany.mockResolvedValue([])
    mocks.db.listing.count.mockResolvedValue(0)
    mocks.db.pcListing.findMany.mockResolvedValue([])
    mocks.db.pcListing.count.mockResolvedValue(0)
  })

  it('returns Handheld and PC Reports with separate pagination', async () => {
    mocks.db.user.findUnique
      .mockResolvedValueOnce(accessRecord())
      .mockResolvedValueOnce({ ...identity, email: 'owner@example.com' })
    mocks.db.listing.findMany.mockResolvedValue([
      { ...report, device: { modelName: 'Odin 2', brand: { id: OWNER_ID, name: 'AYN' } } },
    ])
    mocks.db.listing.count.mockResolvedValue(25)
    mocks.db.pcListing.findMany.mockResolvedValue([
      {
        ...report,
        cpu: { modelName: 'Ryzen 7 7840U', brand: { name: 'AMD' } },
        gpu: null,
        memorySize: 32,
        os: PcOs.LINUX,
        osVersion: '6.12',
      },
    ])
    mocks.db.pcListing.count.mockResolvedValue(1)

    const result = await createCaller({ id: VIEWER_ID }).byId({
      userId: OWNER_ID,
      listingsPage: 2,
      listingsLimit: 10,
      pcListingsLimit: 5,
    })

    expect(result).toMatchObject({
      id: OWNER_ID,
      bio: 'Handheld tester',
      trustLevel: 'Trusted',
      limitedProfile: false,
      blockedByViewer: false,
    })
    expect(result).not.toHaveProperty('email')
    expect(result.listings.items[0]?.device.modelName).toBe('Odin 2')
    expect(result.listings.pagination).toMatchObject({ page: 2, total: 25, hasNextPage: true })
    expect(result.listings.items[0]).toMatchObject({ voteCount: 3, _count: { votes: 3 } })
    expect(result.pcListings.items[0]).toMatchObject({ voteCount: 3, _count: { votes: 3 } })
    expect(result.pcListings.items[0]?.gpu).toBeNull()
    expect(result.pcListings.pagination).toMatchObject({ page: 1, total: 1, hasNextPage: false })
    expect(mocks.db.listing.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ authorId: OWNER_ID, status: ApprovalStatus.APPROVED }),
        skip: 10,
        take: 10,
      }),
    )
    expect(mocks.db.pcListing.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ authorId: OWNER_ID, status: ApprovalStatus.APPROVED }),
        skip: 0,
        take: 5,
      }),
    )
  })

  it('shows the owner their approved and pending reports', async () => {
    mocks.db.user.findUnique
      .mockResolvedValueOnce(accessRecord({ profilePublic: false }))
      .mockResolvedValueOnce(identity)

    const result = await createCaller({ id: OWNER_ID }).byId({ userId: OWNER_ID })

    expect(result.limitedProfile).toBe(false)
    const pendingOrApproved = { in: [ApprovalStatus.APPROVED, ApprovalStatus.PENDING] }
    expect(mocks.db.listing.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ status: pendingOrApproved }) }),
    )
    expect(mocks.db.pcListing.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ status: pendingOrApproved }) }),
    )
  })

  it.each([null, { id: VIEWER_ID }])(
    'returns a limited private profile without reading reports (viewer: %o)',
    async (viewer) => {
      mocks.db.user.findUnique
        .mockResolvedValueOnce(accessRecord({ profilePublic: false }))
        .mockResolvedValueOnce(identity)

      const result = await createCaller(viewer).byId({ userId: OWNER_ID })

      expect(result).toMatchObject({ limitedProfile: true, blockedByViewer: false, bio: null })
      expect(result.listings.items).toEqual([])
      expect(result.pcListings.items).toEqual([])
      expect(mocks.db.listing.findMany).not.toHaveBeenCalled()
      expect(mocks.db.pcListing.findMany).not.toHaveBeenCalled()
    },
  )

  it('flags a limited profile when the viewer blocked its owner', async () => {
    mocks.db.user.findUnique.mockResolvedValueOnce(accessRecord()).mockResolvedValueOnce(identity)
    mocks.db.userBlock.findMany.mockResolvedValue([{ blockerId: VIEWER_ID, blockedId: OWNER_ID }])

    const result = await createCaller({ id: VIEWER_ID }).byId({ userId: OWNER_ID })

    expect(result).toMatchObject({ limitedProfile: true, blockedByViewer: true })
    expect(mocks.db.listing.findMany).not.toHaveBeenCalled()
  })

  it('refuses the profile when its owner blocked the viewer', async () => {
    mocks.db.user.findUnique.mockResolvedValueOnce(accessRecord())
    mocks.db.userBlock.findMany.mockResolvedValue([{ blockerId: OWNER_ID, blockedId: VIEWER_ID }])

    await expect(createCaller({ id: VIEWER_ID }).byId({ userId: OWNER_ID })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    expect(mocks.db.listing.findMany).not.toHaveBeenCalled()
  })

  it('refuses banned profiles to regular viewers but not to moderators', async () => {
    mocks.db.user.findUnique.mockResolvedValueOnce(accessRecord({}, true))
    await expect(createCaller({ id: VIEWER_ID }).byId({ userId: OWNER_ID })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })

    mocks.db.user.findUnique
      .mockResolvedValueOnce(accessRecord({}, true))
      .mockResolvedValueOnce(identity)
    const result = await createCaller({ id: VIEWER_ID, role: Role.MODERATOR }).byId({
      userId: OWNER_ID,
    })
    expect(result.limitedProfile).toBe(false)
  })

  it('reports a missing user as not found', async () => {
    mocks.db.user.findUnique.mockResolvedValueOnce(null)

    await expect(createCaller(null).byId({ userId: OWNER_ID })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })
})
