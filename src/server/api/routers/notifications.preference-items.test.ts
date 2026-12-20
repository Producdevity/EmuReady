import { describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { NotificationType, Role } from '@orm'
import { notificationsRouter } from './notifications'

vi.mock('@/server/db', () => ({ prisma: {} }))

function createCaller(role: Role) {
  return notificationsRouter.createCaller({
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
    prisma,
    headers: new Headers(),
  })
}

describe('notifications.getPreferenceItems', () => {
  it('hides the moderator abuse report toggle from regular users', async () => {
    const items = await createCaller(Role.USER).getPreferenceItems()

    expect(items.map((item) => item.type)).not.toContain(NotificationType.REPORT_CREATED)
    expect(items.map((item) => item.type)).toContain(NotificationType.LISTING_COMMENT)
  })

  it('lists the moderator abuse report toggle for moderators', async () => {
    const items = await createCaller(Role.MODERATOR).getPreferenceItems()

    expect(items.map((item) => item.type)).toContain(NotificationType.REPORT_CREATED)
  })

  it('returns only the contract fields', async () => {
    const [item] = await createCaller(Role.USER).getPreferenceItems()

    expect(Object.keys(item).sort()).toEqual(['description', 'label', 'type'])
  })
})
