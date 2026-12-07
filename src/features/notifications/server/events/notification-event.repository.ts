import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { NotificationEventStatus } from '@orm'
import { claimNotificationEvents, rescheduleNotificationEvent } from '@orm/sql'

// During a rolling deploy the table can hold event types this build does not know yet.
export type ClaimedNotificationEvent = Omit<claimNotificationEvents.Result, 'type'> & {
  type: string
}

export class NotificationEventRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async claim(limit: number, leaseSeconds: number): Promise<ClaimedNotificationEvent[]> {
    return this.prisma.$queryRawTyped(claimNotificationEvents(limit, leaseSeconds))
  }

  async complete(id: string, recipientCount: number): Promise<void> {
    await this.prisma.notificationEvent.updateMany({
      where: { id, status: NotificationEventStatus.PROCESSING },
      data: {
        status: NotificationEventStatus.DONE,
        recipientCount,
        lockedUntil: null,
        lastError: null,
        processedAt: new Date(),
      },
    })
  }

  async fail(id: string, lastError: string): Promise<void> {
    await this.prisma.notificationEvent.update({
      where: { id },
      data: {
        status: NotificationEventStatus.FAILED,
        lockedUntil: null,
        lastError,
        processedAt: new Date(),
      },
    })
  }

  async reschedule(
    id: string,
    delaySeconds: number,
    attemptsAdjustment: number,
    lastError: string,
  ): Promise<void> {
    await this.prisma.$queryRawTyped(
      rescheduleNotificationEvent(id, delaySeconds, attemptsAdjustment, lastError),
    )
  }
}
