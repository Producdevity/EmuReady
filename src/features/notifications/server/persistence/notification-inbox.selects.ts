import { type Prisma } from '@orm'

export const NOTIFICATION_INBOX_SELECT = {
  id: true,
  type: true,
  category: true,
  params: true,
  eventCount: true,
  // The most recent actor who still has an account.
  actors: {
    select: { user: { select: { name: true } } },
    orderBy: { createdAt: 'desc' },
    take: 1,
  },
  lastEventAt: true,
  title: true,
  message: true,
  actionUrl: true,
  metadata: true,
  isRead: true,
} satisfies Prisma.NotificationSelect

export type NotificationInboxRecord = Prisma.NotificationGetPayload<{
  select: typeof NOTIFICATION_INBOX_SELECT
}> & { actorCount: number }

export const NOTIFICATION_INBOX_ORDER = [
  { lastEventAt: 'desc' },
  { id: 'desc' },
] satisfies Prisma.NotificationOrderByWithRelationInput[]
