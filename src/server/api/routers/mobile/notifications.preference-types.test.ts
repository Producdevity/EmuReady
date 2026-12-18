import { describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { NotificationType, Role } from '@orm'
import { mobileNotificationsRouter } from './notifications'

vi.mock('@/server/db', () => ({ prisma: {} }))

function createCaller(role: Role) {
  return mobileNotificationsRouter.createCaller({
    session: {
      user: {
        id: '00000000-0000-4000-a000-000000000001',
        email: 'test@test.com',
        name: 'Test',
        role,
        permissions: [],
        showNsfw: false,
      },
    },
    viewerId: '00000000-0000-4000-a000-000000000001',
    prisma,
    headers: new Headers(),
    apiKey: null,
  })
}

describe('mobile notifications.preferences.types.get', () => {
  it('hides the moderator abuse report toggle from regular users', async () => {
    const types = await createCaller(Role.USER).preferences.types.get()

    expect(types.map((item) => item.type)).not.toContain(NotificationType.REPORT_CREATED)
    expect(types.map((item) => item.type)).toContain(NotificationType.LISTING_COMMENT)
  })

  it('lists the moderator abuse report toggle for moderators and above', async () => {
    for (const role of [Role.MODERATOR, Role.ADMIN, Role.SUPER_ADMIN]) {
      const types = await createCaller(role).preferences.types.get()
      expect(types.map((item) => item.type)).toContain(NotificationType.REPORT_CREATED)
    }
  })
})
