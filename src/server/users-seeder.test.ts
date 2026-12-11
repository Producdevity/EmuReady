import { clerkClient } from '@clerk/nextjs/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import usersSeeder from '../../prisma/seeders/usersSeeder'

vi.mock('@clerk/nextjs/server', () => ({ clerkClient: vi.fn() }))
vi.mock('@/server/db', () => ({ prisma: {} }))

afterEach(() => vi.unstubAllEnvs())

describe('usersSeeder', () => {
  it.each([false, true])(
    'refuses a live Clerk key before touching any account (cleanup: %s)',
    async (shouldCleanup) => {
      vi.stubEnv('CLERK_SECRET_KEY', 'sk_live_fixture')
      await expect(usersSeeder(prisma, shouldCleanup)).rejects.toThrow('live key')
      expect(clerkClient).not.toHaveBeenCalled()
    },
  )
})
