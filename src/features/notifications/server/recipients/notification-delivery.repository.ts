import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { clearNotificationDeliveries } from '@orm/sql'

// The delivery records of events being processed. insertNotifications writes them.
export class NotificationDeliveryRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  // Every recipient of the event, including those written by an earlier attempt.
  async countForEvent(eventId: string): Promise<number> {
    return this.prisma.notificationDelivery.count({ where: { eventId } })
  }

  // Deletes the event's records in batches; returns the number deleted.
  async clear(eventId: string, batchSize: number): Promise<number> {
    let deleted = 0
    for (;;) {
      const [row] = await this.prisma.$queryRawTyped(
        clearNotificationDeliveries(eventId, batchSize),
      )
      const count = row?.count ?? 0
      deleted += count
      if (count < batchSize) return deleted
    }
  }
}
