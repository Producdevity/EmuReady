import {
  LegacyNotificationMetadataSchema,
  type NotificationInboxItem,
} from './notifications.schemas'

/** Older notifications name their subject in the metadata and have no address. */
export function getNotificationHref(
  notification: Pick<NotificationInboxItem, 'actionUrl' | 'metadata'>,
): string | null {
  if (notification.actionUrl) return notification.actionUrl

  const metadata = LegacyNotificationMetadataSchema.parse(notification.metadata)
  if (metadata.listingId !== undefined) return `/listings/${metadata.listingId}`
  if (metadata.gameId !== undefined) return `/games/${metadata.gameId}`
  if (metadata.userId !== undefined) return `/users/${metadata.userId}`
  return null
}
