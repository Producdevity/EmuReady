import {
  type InboxFilter,
  type NotificationInboxRecord,
} from '@/features/notifications/server/persistence/notification-inbox.prisma'
import { canonicalNotificationType } from '@/features/notifications/shared/notification-types'
import { type NotificationInboxItem } from '@/features/notifications/shared/notifications.schemas'
import { renderNotification } from '@/features/notifications/shared/render'
import { ResourceError } from '@/lib/errors'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { readNotificationDetails } from './notification-details'
import { NotificationInboxRepository } from './notification-inbox.repository'

// Pages only: an arbitrary offset could not be reported as a page position.
type InboxPageInput = InboxFilter & { limit: number; page?: number }

function toInboxItem(record: NotificationInboxRecord): NotificationInboxItem {
  const rendered =
    record.params === null
      ? { title: record.title ?? '', message: record.message ?? '', actionUrl: record.actionUrl }
      : renderNotification({
          type: record.type,
          params: record.params,
          actorName: record.latestActor?.name ?? null,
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

  async list(userId: string, input: InboxPageInput) {
    const { records, pagination } = await this.readPage(userId, input)
    return { notifications: records.map(toInboxItem), pagination }
  }

  async listWithDetails(userId: string, input: InboxPageInput) {
    const { records, pagination } = await this.readPage(userId, input)
    const details = await readNotificationDetails(this.repository, userId, records)
    return {
      notifications: records.flatMap((record, index) => {
        const detail = details[index]
        return detail ? [{ ...toInboxItem(record), details: detail }] : []
      }),
      pagination,
    }
  }

  private async readPage(userId: string, input: InboxPageInput) {
    const filter = { isRead: input.isRead, category: input.category, search: input.search }
    const pagination = resolvePagination({ page: input.page, limit: input.limit })
    const [records, total] = await Promise.all([
      this.repository.list(userId, filter, {
        skip: pagination.skip,
        take: pagination.take,
      }),
      this.repository.count(userId, filter),
    ])
    return { records, pagination: paginationResult(total, pagination) }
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

export function createNotificationInboxService(
  prisma: PrismaRepositoryClient,
): NotificationInboxService {
  return new NotificationInboxService(prisma)
}
