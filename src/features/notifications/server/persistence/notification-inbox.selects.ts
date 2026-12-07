import { type Prisma } from '@orm'

export const NOTIFICATION_INBOX_SELECT = {
  id: true,
  type: true,
  category: true,
  params: true,
  actorIds: true,
  lastActor: { select: { name: true } },
  lastEventAt: true,
  title: true,
  message: true,
  actionUrl: true,
  metadata: true,
  isRead: true,
  createdAt: true,
} satisfies Prisma.NotificationSelect

export type NotificationInboxRecord = Prisma.NotificationGetPayload<{
  select: typeof NOTIFICATION_INBOX_SELECT
}>

// Legacy rows have no lastEventAt until the backfill runs; they are always older than new rows.
export const NOTIFICATION_INBOX_ORDER = [
  { lastEventAt: { sort: 'desc', nulls: 'last' } },
  { createdAt: 'desc' },
  { id: 'desc' },
] satisfies Prisma.NotificationOrderByWithRelationInput[]
