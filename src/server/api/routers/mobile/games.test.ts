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
  lookupGamesBySteamAppIds: vi.fn(),
}))

vi.mock('@/server/services/steam-batch-lookup.service', () => ({
  lookupGamesBySteamAppIds: mocks.lookupGamesBySteamAppIds,
}))

vi.mock('@/server/db', () => ({ prisma: {} }))

const { prisma } = await import('@/server/db')
const { mobileGamesRouter } = await import('./games')

const KEY_OWNER_ID = '00000000-0000-4000-a000-000000000001'
const VIEWER_ID = '00000000-0000-4000-a000-000000000002'

function createCaller(viewerId: string | null) {
  return mobileGamesRouter.createCaller({
    session: {
      user: {
        id: viewerId ?? KEY_OWNER_ID,
        email: 'user@example.com',
        name: 'User',
        role: Role.USER,
        permissions: [],
        showNsfw: false,
      },
    },
    viewerId,
    prisma,
    headers: new Headers(),
    apiKey: null,
  })
}

describe('mobile games.batchBySteamAppIds', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.lookupGamesBySteamAppIds.mockResolvedValue({
      success: true,
      results: [],
      totalRequested: 1,
      totalFound: 0,
      totalNotFound: 1,
    })
  })

  it('passes the signed-in viewer to the lookup so their blocks apply', async () => {
    await createCaller(VIEWER_ID).batchBySteamAppIds({ steamAppIds: ['220'] })

    expect(mocks.lookupGamesBySteamAppIds).toHaveBeenCalledWith(
      expect.objectContaining({ steamAppIds: ['220'] }),
      expect.objectContaining({ viewerId: VIEWER_ID }),
    )
  })

  it("does not apply the API key owner's blocks when no user is signed in", async () => {
    await createCaller(null).batchBySteamAppIds({ steamAppIds: ['220'] })

    expect(mocks.lookupGamesBySteamAppIds).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ viewerId: undefined }),
    )
  })
})
