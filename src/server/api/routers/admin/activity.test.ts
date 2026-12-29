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
  it('refuses the dashboard without access to the admin panel', async () => {
    await expect(member.dashboard({})).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })
})
