import {
  NOTIFICATION_PREFERENCE_ITEMS,
  type NotificationPreferenceItem,
} from '@/features/notifications/shared/notification-types'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm'

// Same definition as the staff audience of the recipient plan: moderators and above.
export function isNotificationStaff(role: Role): boolean {
  return roleIncludesRole(role, Role.MODERATOR)
}

export function listNotificationPreferenceItems(role: Role): NotificationPreferenceItem[] {
  const isStaff = isNotificationStaff(role)
  return NOTIFICATION_PREFERENCE_ITEMS.filter((item) => item.audience !== 'staff' || isStaff)
}
