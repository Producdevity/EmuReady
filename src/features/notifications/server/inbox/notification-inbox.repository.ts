import {
  type InboxFilter,
  NOTIFICATION_COMMENT_SELECT,
  NOTIFICATION_GAME_SELECT,
  NOTIFICATION_INBOX_ORDER,
  NOTIFICATION_INBOX_SELECT,
  type NotificationInboxRecord,
  notificationInboxWhere,
  visibleCommentWhere,
} from '@/features/notifications/server/persistence/notification-inbox.prisma'
import { TYPES_NAMING_ACTOR } from '@/features/notifications/shared/notification-types'
import { type ListingType } from '@/schemas/common'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { type Prisma } from '@orm'
import { deleteReadNotifications, getNotificationActorSummaries } from '@orm/sql'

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
      where: notificationInboxWhere(userId, filter),
      select: NOTIFICATION_INBOX_SELECT,
      orderBy: NOTIFICATION_INBOX_ORDER,
      skip: page.skip,
      take: page.take,
    })
    if (records.length === 0) return []
    // A relation select of actors fetches every actor row of the page, so actors are read per
    // notification with a limit instead.
    const summaries = await this.prisma.$queryRawTyped(
      getNotificationActorSummaries(
        records
          .filter((record) => TYPES_NAMING_ACTOR.includes(record.type))
          .map((record) => record.id),
      ),
    )
    const summaryById = new Map(summaries.map((summary) => [summary.notificationId, summary]))
    return records.map((record) => {
      const summary = summaryById.get(record.id)
      return {
        ...record,
        latestActor: summary?.latestActorId
          ? {
              id: summary.latestActorId,
              name: summary.latestActorName,
              profileImage: summary.latestActorImage,
            }
          : null,
        actorCount: summary?.actorCount ?? 0,
      }
    })
  }

  async gamesOfReports(reportType: ListingType, reportIds: string[]) {
    if (reportIds.length === 0) return []
    const query = {
      where: { id: { in: reportIds } },
      select: { id: true, game: { select: NOTIFICATION_GAME_SELECT } },
    }
    return reportType === 'handheld'
      ? this.prisma.listing.findMany(query)
      : this.prisma.pcListing.findMany(query)
  }

  async games(ids: string[]) {
    if (ids.length === 0) return []
    return this.prisma.game.findMany({
      where: { id: { in: ids } },
      select: NOTIFICATION_GAME_SELECT,
    })
  }

  async comments(reportType: ListingType, readerId: string, ids: string[]) {
    if (ids.length === 0) return []
    const query = {
      where: { id: { in: ids }, ...visibleCommentWhere(readerId) },
      select: NOTIFICATION_COMMENT_SELECT,
    }
    return reportType === 'handheld'
      ? this.prisma.comment.findMany(query)
      : this.prisma.pcListingComment.findMany(query)
  }

  async count(userId: string, filter: InboxFilter): Promise<number> {
    return this.prisma.notification.count({ where: notificationInboxWhere(userId, filter) })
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

  async deleteRead(retentionMonths: number, batchSize: number): Promise<number> {
    const [row] = await this.prisma.$queryRawTyped(
      deleteReadNotifications(retentionMonths, batchSize),
    )
    return row?.count ?? 0
  }
}
