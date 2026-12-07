import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { type NotificationCategory, type Prisma } from '@orm'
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
const READ_DATA = {
  isRead: true,
  openGroupKey: null,
} satisfies Prisma.NotificationUpdateManyMutationInput

export class NotificationInboxRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async list(
    userId: string,
    filter: InboxFilter,
    page: { skip: number; take: number },
  ): Promise<NotificationInboxRecord[]> {
    return this.prisma.notification.findMany({
      where: inboxWhere(userId, filter),
      select: NOTIFICATION_INBOX_SELECT,
      orderBy: NOTIFICATION_INBOX_ORDER,
      skip: page.skip,
      take: page.take,
    })
  }

  async count(userId: string, filter: InboxFilter): Promise<number> {
    return this.prisma.notification.count({ where: inboxWhere(userId, filter) })
  }

  async findOwnerId(id: string): Promise<string | null> {
    const row = await this.prisma.notification.findUnique({
      where: { id },
      select: { userId: true },
    })
    return row?.userId ?? null
  }

  async markRead(userId: string, id: string): Promise<number> {
    const result = await this.prisma.notification.updateMany({
      where: { id, userId, isRead: false },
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
}
