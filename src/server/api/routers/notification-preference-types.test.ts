import { expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { NotificationType, Role } from '@orm'
import { mobileNotificationsRouter } from './mobile/notifications'
import { notificationsRouter } from './notifications'

vi.mock('@/server/db', () => ({ prisma: {} }))

const viewerId = '00000000-0000-4000-a000-000000000001'

function context(role: Role) {
  return {
    prisma,
    headers: new Headers(),
    apiKey: null,
    viewerId,
    session: {
      user: { id: viewerId, email: null, name: null, role, permissions: [], showNsfw: false },
    },
  }
}

it.each([
  {
    client: 'website',
    read: (role: Role) => notificationsRouter.createCaller(context(role)).getPreferenceItems(),
  },
  {
    client: 'app',
    read: (role: Role) =>
      mobileNotificationsRouter.createCaller(context(role)).preferences.types.get(),
  },
])('offers the abuse report notification on the $client to moderators only', async ({ read }) => {
  const types = async (role: Role) => (await read(role)).map((item) => item.type)

  expect(await types(Role.USER)).toContain(NotificationType.LISTING_COMMENT)
  expect(await types(Role.USER)).not.toContain(NotificationType.REPORT_CREATED)
  expect(await types(Role.MODERATOR)).toContain(NotificationType.REPORT_CREATED)
})

it('sends the website only the fields of a preference', async () => {
  const [item] = await notificationsRouter.createCaller(context(Role.USER)).getPreferenceItems()

  expect(Object.keys(item).sort()).toEqual(['description', 'label', 'type'])
})
