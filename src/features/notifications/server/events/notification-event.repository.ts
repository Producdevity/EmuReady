import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { NotificationEventStatus } from '@orm'
import {
  claimNotificationEvents,
  renewNotificationEventLease,
  rescheduleNotificationEvent,
} from '@orm/sql'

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

  // The writes below are fenced by the attempt count set at claim time. Once a lease expires and
  // another worker reclaims the event, the attempt count moves on and they change nothing.
  async renewLease(id: string, claimedAttempts: number, leaseSeconds: number): Promise<boolean> {
    const rows = await this.prisma.$queryRawTyped(
      renewNotificationEventLease(id, claimedAttempts, leaseSeconds),
    )
    return rows.length > 0
  }

  async complete(id: string, claimedAttempts: number, recipientCount: number): Promise<boolean> {
    const result = await this.prisma.notificationEvent.updateMany({
      where: { id, status: NotificationEventStatus.PROCESSING, attempts: claimedAttempts },
      data: {
        status: NotificationEventStatus.DONE,
        recipientCount,
        lockedUntil: null,
        lastError: null,
        processedAt: new Date(),
      },
    })
    return result.count > 0
  }

  async fail(id: string, claimedAttempts: number, lastError: string): Promise<void> {
    await this.prisma.notificationEvent.updateMany({
      where: { id, status: NotificationEventStatus.PROCESSING, attempts: claimedAttempts },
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
    claimedAttempts: number,
    delaySeconds: number,
    attemptsAdjustment: number,
    lastError: string,
  ): Promise<void> {
    await this.prisma.$queryRawTyped(
      rescheduleNotificationEvent(id, claimedAttempts, delaySeconds, attemptsAdjustment, lastError),
    )
  }
}
