import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { type NotificationCategory, type Prisma } from '@orm'
import { deleteReadNotifications, getNotificationActorSummaries } from '@orm/sql'
import {
  NOTIFICATION_INBOX_ORDER,
  NOTIFICATION_INBOX_SELECT,
  type NotificationInboxRecord,
} from '../persistence/notification-inbox.selects'

export interface InboxFilter {
  isRead?: boolean
  category?: NotificationCategory
}

function inboxWhere(userId: string, filter: InboxFilter): Prisma.NotificationWhereInput {
  return {
    userId,
    ...(filter.isRead === undefined ? {} : { isRead: filter.isRead }),
    ...(filter.category === undefined ? {} : { category: filter.category }),
  }
}

// Marking a row read closes its group, so the next event for that group starts a new row.
const READ_DATA = { isRead: true } satisfies Prisma.NotificationUpdateManyMutationInput

export class NotificationInboxRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async list(
    userId: string,
    filter: InboxFilter,
    page: { skip: number; take: number },
  ): Promise<NotificationInboxRecord[]> {
    const records = await this.prisma.notification.findMany({
      where: inboxWhere(userId, filter),
      select: NOTIFICATION_INBOX_SELECT,
      orderBy: NOTIFICATION_INBOX_ORDER,
      skip: page.skip,
      take: page.take,
    })
    if (records.length === 0) return []
    // A relation select of actors fetches every actor row of the page, so actors are read per
    // notification with a limit instead.
    const summaries = await this.prisma.$queryRawTyped(
      getNotificationActorSummaries(records.map((record) => record.id)),
    )
    const summaryById = new Map(summaries.map((summary) => [summary.notificationId, summary]))
    return records.map((record) => {
      const summary = summaryById.get(record.id)
      return {
        ...record,
        latestActorName: summary?.latestActorName ?? null,
        actorCount: summary?.actorCount ?? 0,
      }
    })
  }

  async count(userId: string, filter: InboxFilter): Promise<number> {
    return this.prisma.notification.count({ where: inboxWhere(userId, filter) })
  }

  async markRead(userId: string, id: string): Promise<number> {
    const result = await this.prisma.notification.updateMany({
      where: { id, userId },
      data: READ_DATA,
    })
    return result.count
  }

  async markAllRead(userId: string): Promise<number> {
    const result = await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: READ_DATA,
    })
    return result.count
  }

  async delete(userId: string, id: string): Promise<number> {
    const result = await this.prisma.notification.deleteMany({ where: { id, userId } })
    return result.count
  }

  async countByCategory(userId: string) {
    return this.prisma.notification.groupBy({
      by: ['category'],
      where: { userId },
      _count: { id: true },
    })
  }

  // Deletes one batch of read notifications past their retention; returns the number deleted.
  async deleteRead(retentionMonths: number, batchSize: number): Promise<number> {
    const [row] = await this.prisma.$queryRawTyped(
      deleteReadNotifications(retentionMonths, batchSize),
    )
    return row?.count ?? 0
  }
}
