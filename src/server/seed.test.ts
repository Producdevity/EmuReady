import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { batchOperations } from '@/server/utils/transactions'
import { seedDevices } from '../../prisma/seeders/hardware/seed'
import permissionsSeeder from '../../prisma/seeders/permissionsSeeder'

vi.mock('@clerk/nextjs/server', () => ({ clerkClient: vi.fn() }))
vi.mock('@/server/prisma-client', () => ({
  createPrismaClient: () => ({ $disconnect: vi.fn() }),
}))
vi.mock('@/server/utils/transactions', () => ({ batchOperations: vi.fn() }))
vi.mock('../../prisma/seeders/permissionsSeeder', () => ({ default: vi.fn() }))
vi.mock('../../prisma/seeders/hardware/seed', () => ({
  seedSocs: vi.fn(),
  seedDevices: vi.fn(),
  seedCpus: vi.fn(),
  seedGpus: vi.fn(),
}))

const REMOTE_DATABASE_URL = 'postgresql://postgres.project:secret@pooler.example.com:5432/postgres'

async function runSeed(args: string[]) {
  const exit = vi.fn()
  vi.stubGlobal('process', { ...process, argv: ['node', 'prisma/seed.ts', ...args], exit })
  await import('../../prisma/seed')
  return exit
}

beforeEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
  vi.stubEnv('DATABASE_URL', 'postgresql://emuready:password@localhost:5432/emuready')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('full seed run', () => {
  it.each([[[]], [['--clear']]])(
    'stops on a live Clerk key before changing the database (arguments: %j)',
    async (args) => {
      vi.stubEnv('CLERK_SECRET_KEY', 'sk_live_fixture')
      const exit = vi.fn()
      vi.stubGlobal('process', { ...process, argv: ['node', 'prisma/seed.ts', ...args], exit })
      const error = vi.spyOn(console, 'error').mockImplementation(() => {})

      await import('../../prisma/seed')
      await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(1))

      expect(error).toHaveBeenCalledWith(
        expect.objectContaining({ message: expect.stringContaining('live key') }),
      )
      expect(batchOperations).not.toHaveBeenCalled()
      expect(permissionsSeeder).not.toHaveBeenCalled()
    },
  )
})

describe('seed target', () => {
  it.each([[['--devices-only']], [['--clear']], [[]]])(
    'refuses a remote database before changing it (arguments: %j)',
    async (args) => {
      vi.stubEnv('DATABASE_URL', REMOTE_DATABASE_URL)
      const error = vi.spyOn(console, 'error').mockImplementation(() => {})

      const exit = await runSeed(args)
      await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(1))

      expect(error).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining(
            'Refusing to seed postgres.project@pooler.example.com:5432/postgres',
          ),
        }),
      )
      expect(error).not.toHaveBeenCalledWith(
        expect.objectContaining({ message: expect.stringContaining('secret') }),
      )
      expect(seedDevices).not.toHaveBeenCalled()
      expect(batchOperations).not.toHaveBeenCalled()
    },
  )

  it('seeds a remote database that SEED_REMOTE_DATABASE names exactly', async () => {
    vi.stubEnv('DATABASE_URL', REMOTE_DATABASE_URL)
    vi.stubEnv('SEED_REMOTE_DATABASE', 'postgres.project@pooler.example.com:5432/postgres')
    vi.spyOn(console, 'info').mockImplementation(() => {})

    await runSeed(['--devices-only'])

    await vi.waitFor(() => expect(seedDevices).toHaveBeenCalledOnce())
  })

  it('refuses when SEED_REMOTE_DATABASE names another project on the same host', async () => {
    vi.stubEnv('DATABASE_URL', REMOTE_DATABASE_URL)
    vi.stubEnv('SEED_REMOTE_DATABASE', 'postgres.other@pooler.example.com:5432/postgres')
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const exit = await runSeed(['--devices-only'])

    await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(1))
    expect(seedDevices).not.toHaveBeenCalled()
  })
})

it('rejects an unknown option before changing the database', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})

  const exit = await runSeed(['--xendroid-custom-fields-only'])
  await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(1))

  expect(error).toHaveBeenCalledWith(
    expect.objectContaining({
      message: expect.stringContaining('Unknown seed option: --xendroid-custom-fields-only'),
    }),
  )
  expect(batchOperations).not.toHaveBeenCalled()
  expect(permissionsSeeder).not.toHaveBeenCalled()
})
