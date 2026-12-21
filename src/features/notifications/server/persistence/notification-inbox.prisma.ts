import { Prisma } from '@orm'

export const NOTIFICATION_INBOX_SELECT = {
  id: true,
  type: true,
  category: true,
  params: true,
  eventCount: true,
  lastEventAt: true,
  title: true,
  message: true,
  actionUrl: true,
  metadata: true,
  isRead: true,
} satisfies Prisma.NotificationSelect

export type NotificationInboxRecord = Prisma.NotificationGetPayload<{
  select: typeof NOTIFICATION_INBOX_SELECT
}> & { latestActorName: string | null; actorCount: number }

export const NOTIFICATION_INBOX_ORDER = [
  { lastEventAt: Prisma.SortOrder.desc },
  { id: Prisma.SortOrder.desc },
] satisfies Prisma.NotificationOrderByWithRelationInput[]
