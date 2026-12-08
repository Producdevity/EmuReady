import { canonicalNotificationType } from '@/features/notifications/shared/notification-types'
import { type NotificationInboxItem } from '@/features/notifications/shared/notifications.schemas'
import { renderNotification } from '@/features/notifications/shared/render'
import { ResourceError } from '@/lib/errors'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { calculateOffset, paginate } from '@/server/utils/pagination'
import { type InboxFilter, NotificationInboxRepository } from './notification-inbox.repository'
import { type NotificationInboxRecord } from '../persistence/notification-inbox.selects'

function toInboxItem(record: NotificationInboxRecord): NotificationInboxItem {
  const rendered =
    record.params === null
      ? { title: record.title ?? '', message: record.message ?? '', actionUrl: record.actionUrl }
      : renderNotification({
          type: record.type,
          params: record.params,
          actorName: record.actors[0]?.user.name ?? null,
          actorCount: record.actorCount,
          eventCount: record.eventCount,
        })

  return {
    id: record.id,
    type: canonicalNotificationType(record.type),
    category: record.category,
    title: rendered.title,
    message: rendered.message,
    actionUrl: rendered.actionUrl,
    metadata: record.metadata,
    isRead: record.isRead,
    createdAt: record.lastEventAt,
  }
}

export class NotificationInboxService {
  private readonly repository: NotificationInboxRepository

  constructor(prisma: PrismaRepositoryClient) {
    this.repository = new NotificationInboxRepository(prisma)
  }

  async list(
    userId: string,
    input: InboxFilter & { limit: number; page?: number; offset?: number },
  ) {
    const filter = { isRead: input.isRead, category: input.category }
    const skip = calculateOffset({ page: input.page, offset: input.offset }, input.limit)
    const [records, total] = await Promise.all([
      this.repository.list(userId, filter, { skip, take: input.limit }),
      this.repository.count(userId, filter),
    ])
    return {
      notifications: records.map(toInboxItem),
      pagination: paginate({
        total,
        page: input.page ?? Math.floor(skip / input.limit) + 1,
        limit: input.limit,
      }),
    }
  }

  async unreadCount(userId: string): Promise<number> {
    return this.repository.count(userId, { isRead: false })
  }

  // Marking a read notification again succeeds. Another user's notification is reported as not
  // found, so ids cannot be probed.
  async markRead(userId: string, id: string): Promise<void> {
    if ((await this.repository.markRead(userId, id)) === 0) {
      return ResourceError.notification.notFound()
    }
  }

  async markAllRead(userId: string): Promise<void> {
    await this.repository.markAllRead(userId)
  }

  async delete(userId: string, id: string): Promise<void> {
    await this.repository.delete(userId, id)
  }

  async stats(userId: string) {
    const [total, unread, byCategory] = await Promise.all([
      this.repository.count(userId, {}),
      this.repository.count(userId, { isRead: false }),
      this.repository.countByCategory(userId),
    ])
    return {
      total,
      unread,
      byCategory: Object.fromEntries(byCategory.map((row) => [row.category, row._count.id])),
    }
  }
}
