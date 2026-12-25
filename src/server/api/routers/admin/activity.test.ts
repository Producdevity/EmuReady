import { describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { Role } from '@orm'
import { activityRouter } from './activity'

vi.mock('@/server/db', () => ({ prisma: {} }))

const member = activityRouter.createCaller({
  prisma,
  headers: new Headers(),
  session: {
    user: {
      id: 'member',
      name: null,
      email: null,
      role: Role.USER,
      permissions: [],
      showNsfw: false,
    },
  },
})

describe('admin activity', () => {
  it.each([
    ['dashboard', () => member.dashboard({})],
    ['platformStats', () => member.platformStats({ timeRange: '24h' })],
    ['criticalActions', () => member.criticalActions()],
    ['recentListings', () => member.recentListings({ timeRange: '24h' })],
    ['recentComments', () => member.recentComments({ timeRange: '24h' })],
  ])('refuses %s without access to the admin panel', async (_name, read) => {
    await expect(read()).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })
})
