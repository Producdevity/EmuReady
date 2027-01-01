import { expect, it } from 'vitest'
import { NotificationType, Role } from '@orm'
import { listNotificationPreferenceItems } from './notification-preference.policy'

it.each([
  [Role.DEVELOPER, false],
  [Role.MODERATOR, true],
])('offers staff notifications to %s: %s', (role, offered) => {
  const types = listNotificationPreferenceItems(role).map((item) => item.type)

  expect(types.includes(NotificationType.REPORT_CREATED)).toBe(offered)
  expect(types).toContain(NotificationType.LISTING_COMMENT)
})
