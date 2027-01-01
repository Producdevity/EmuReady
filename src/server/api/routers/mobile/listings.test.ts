import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma as database } from '@/server/db'
import { Role } from '@orm/client'
import { mobileListingsRouter } from './listings'

vi.mock('@/server/repositories/api-keys.repository', () => ({
  ApiKeysRepository: vi.fn().mockImplementation(function MockApiKeysRepository() {
    return {}
  }),
}))

const models = vi.hoisted(() => ({
  listing: { findFirst: vi.fn(), findMany: vi.fn() },
  userBlock: { findMany: vi.fn(), findFirst: vi.fn() },
}))
vi.mock('@/server/db', () => ({ prisma: models }))

const USER_ID = '00000000-0000-4000-a000-000000000001'
const AUTHOR_ID = '00000000-0000-4000-a000-000000000002'
const LISTING_ID = '00000000-0000-4000-a000-000000000010'
const EMULATOR_ID = '00000000-0000-4000-a000-000000000020'
function createCaller(viewerId: string | null = USER_ID) {
  return {
    caller: mobileListingsRouter.createCaller({
      session: viewerId
        ? {
            user: {
              id: viewerId,
              email: 'test@test.com',
              name: 'Test User',
              role: Role.USER,
              permissions: [],
              showNsfw: false,
            },
          }
        : null,
      prisma: database,
      headers: new Headers(),
      apiKey: null,
      viewerId,
    }),
    prisma: models,
  }
}

describe('mobile handheld report router', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    models.userBlock.findMany.mockReset().mockResolvedValue([])
    models.userBlock.findFirst.mockReset().mockResolvedValue(null)
  })

  describe('getEmulatorConfig Eden driver path', () => {
    const driver = '[Mr. Purple Turnip] turnip_mrpurple_T30|||turnip_mrpurple_T30.adpkg.zip'

    beforeEach(() => {
      models.userBlock.findMany.mockResolvedValue([])
      models.listing.findFirst.mockReset().mockResolvedValue({
        id: LISTING_ID,
        authorId: AUTHOR_ID,
        emulatorId: EMULATOR_ID,
        emulator: { name: 'Eden' },
        game: { title: 'Game', system: { name: 'System' } },
        customFieldValues: [
          {
            customFieldDefinition: { name: 'dynamic_driver_version' },
            value: driver,
          },
        ],
      })
    })

    it.each([
      { packageName: undefined, folder: 'dev.eden.eden_emulator' },
      {
        packageName: 'dev.eden.eden_emulator.nightly',
        folder: 'dev.eden.eden_emulator.nightly',
      },
    ])('uses the $folder folder when the app sends $packageName', async (example) => {
      const { caller } = createCaller()

      const config = await caller.getEmulatorConfig({
        listingId: LISTING_ID,
        packageName: example.packageName,
      })

      expect(config.content).toContain(
        `driver_path=/storage/emulated/0/Android/data/${example.folder}/files/gpu_drivers/turnip_mrpurple_T30.adpkg.zip`,
      )
    })

    it.each(['../../secret', 'dev.eden\nuse_global=true', 'eden'])(
      'refuses the package name %j',
      async (packageName) => {
        const { caller } = createCaller()

        await expect(
          caller.getEmulatorConfig({ listingId: LISTING_ID, packageName }),
        ).rejects.toMatchObject({ code: 'BAD_REQUEST' })
      },
    )
  })

  it('asks for a sign-in before listing a profile', async () => {
    const { caller } = createCaller(null)

    await expect(caller.byUser({ userId: AUTHOR_ID })).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    })
    expect(models.listing.findMany).not.toHaveBeenCalled()
  })
})
