import { describe, expect, it } from 'vitest'
import { NOTIFICATION_PREFERENCE_ITEMS } from '@/features/notifications/shared/notification-types'
import { NotificationType, Role } from '@orm'
import {
  isNotificationStaff,
  listNotificationPreferenceItems,
} from './notification-preference.policy'

function types(role: Role) {
  return listNotificationPreferenceItems(role).map((item) => item.type)
}

describe('isNotificationStaff', () => {
  it.each([
    [Role.USER, false],
    [Role.AUTHOR, false],
    [Role.DEVELOPER, false],
    [Role.MODERATOR, true],
    [Role.ADMIN, true],
    [Role.SUPER_ADMIN, true],
  ])('%s -> %s', (role, expected) => {
    expect(isNotificationStaff(role)).toBe(expected)
  })
})

describe('listNotificationPreferenceItems', () => {
  it.each([Role.USER, Role.AUTHOR, Role.DEVELOPER])('hides staff-only items from %s', (role) => {
    expect(types(role)).toEqual(
      NOTIFICATION_PREFERENCE_ITEMS.filter((item) => item.audience !== 'staff').map(
        (item) => item.type,
      ),
    )
    expect(types(role)).not.toContain(NotificationType.REPORT_CREATED)
  })

  it.each([Role.MODERATOR, Role.ADMIN, Role.SUPER_ADMIN])('lists every item for %s', (role) => {
    expect(types(role)).toEqual(NOTIFICATION_PREFERENCE_ITEMS.map((item) => item.type))
    expect(types(role)).toContain(NotificationType.REPORT_CREATED)
  })
})
