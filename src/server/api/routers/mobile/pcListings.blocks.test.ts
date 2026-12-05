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
    pcListing: { findFirst: vi.fn() },
    pcListingVote: { findUnique: vi.fn(), count: vi.fn() },
    userBlock: { findMany: vi.fn() },
  },
}))

vi.mock('@/server/db', () => ({ prisma: mocks.db }))

const { prisma } = await import('@/server/db')
const { mobilePcListingsRouter } = await import('./pcListings')

const PC_LISTING_ID = '00000000-0000-4000-a000-000000000010'
const VIEWER_ID = '00000000-0000-4000-a000-000000000002'
const AUTHOR_ID = '00000000-0000-4000-a000-000000000003'

function createCaller() {
  return mobilePcListingsRouter.createCaller({
    session: {
      user: {
        id: VIEWER_ID,
        email: 'viewer@example.com',
        name: 'Viewer',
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

const blockPairWhere = [
  expect.objectContaining({ blockerId: VIEWER_ID, blockedId: AUTHOR_ID }),
  expect.objectContaining({ blockerId: AUTHOR_ID, blockedId: VIEWER_ID }),
]

describe('mobile pcListings.byId with blocks', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.db.pcListing.findFirst.mockResolvedValue({ id: PC_LISTING_ID, authorId: AUTHOR_ID })
    mocks.db.userBlock.findMany.mockResolvedValue([])
  })

  it('rejects with the blocked-by-viewer error when the viewer blocked the author', async () => {
    mocks.db.userBlock.findMany.mockResolvedValue([{ blockerId: VIEWER_ID, blockedId: AUTHOR_ID }])

    await expect(createCaller().byId({ id: PC_LISTING_ID })).rejects.toMatchObject({
      message: 'You blocked the author of this Compatibility Report',
    })
    expect(mocks.db.pcListingVote.findUnique).not.toHaveBeenCalled()
    expect(mocks.db.userBlock.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { OR: blockPairWhere } }),
    )
  })

  it('rejects as unavailable when the author blocked the viewer', async () => {
    mocks.db.userBlock.findMany.mockResolvedValue([{ blockerId: AUTHOR_ID, blockedId: VIEWER_ID }])

    await expect(createCaller().byId({ id: PC_LISTING_ID })).rejects.toMatchObject({
      message: 'This Compatibility Report is not available',
    })
    expect(mocks.db.pcListingVote.findUnique).not.toHaveBeenCalled()
    expect(mocks.db.userBlock.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { OR: blockPairWhere } }),
    )
  })
})
