import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { batchOperations } from '@/server/utils/transactions'
import permissionsSeeder from '../../prisma/seeders/permissionsSeeder'

vi.mock('@clerk/nextjs/server', () => ({ clerkClient: vi.fn() }))
vi.mock('@/server/prisma-client', () => ({
  createPrismaClient: () => ({ $disconnect: vi.fn() }),
}))
vi.mock('@/server/utils/transactions', () => ({ batchOperations: vi.fn() }))
vi.mock('../../prisma/seeders/permissionsSeeder', () => ({ default: vi.fn() }))

const originalArgv = process.argv

beforeEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
})

afterEach(() => {
  process.argv = originalArgv
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('full seed run', () => {
  it.each([[[]], [['--clear']]])(
    'stops on a live Clerk key before changing the database (arguments: %j)',
    async (args) => {
      vi.stubEnv('CLERK_SECRET_KEY', 'sk_live_fixture')
      process.argv = ['node', 'prisma/seed.ts', ...args]
      const exit = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never)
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
