import { notificationEventSchema, type NotificationEventInput } from '@/schemas/notification-events'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { NotificationEventStatus, type NotificationEventType } from '@orm'
import {
  claimNotificationEvents,
  deleteProcessedNotificationEvents,
  renewNotificationEventLease,
  rescheduleNotificationEvent,
} from '@orm/sql'

export type ClaimedNotificationEvent = claimNotificationEvents.Result

type FinalStatus = typeof NotificationEventStatus.DONE | typeof NotificationEventStatus.FAILED

// The notification outbox. Domain writes record events with the transaction client of the write
// they describe; the notification worker claims and processes them.
export class NotificationEventRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async record(input: NotificationEventInput): Promise<string> {
    const event = notificationEventSchema.parse(input)
    const row = await this.prisma.notificationEvent.create({
      data: {
        type: event.type,
        actorId: event.actorId,
        subjectType: event.subjectType,
        subjectId: event.subjectId,
        params: event.params,
      },
      select: { id: true },
    })
    return row.id
  }

  async claim(input: {
    limit: number
    leaseSeconds: number
    knownTypes: NotificationEventType[]
    maxAttempts: number
  }): Promise<ClaimedNotificationEvent[]> {
    return this.prisma.$queryRawTyped(
      claimNotificationEvents(input.limit, input.leaseSeconds, input.knownTypes, input.maxAttempts),
    )
  }

  // The writes below are fenced by the attempt count set at claim time. Once a lease expires and
  // another worker reclaims the event, the attempt count moves on and they change nothing. Each
  // returns whether it changed the event.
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

  async fail(id: string, claimedAttempts: number, lastError: string): Promise<boolean> {
    const result = await this.prisma.notificationEvent.updateMany({
      where: { id, status: NotificationEventStatus.PROCESSING, attempts: claimedAttempts },
      data: {
        status: NotificationEventStatus.FAILED,
        lockedUntil: null,
        lastError,
        processedAt: new Date(),
      },
    })
    return result.count > 0
  }

  async reschedule(
    id: string,
    claimedAttempts: number,
    delaySeconds: number,
    lastError: string,
  ): Promise<boolean> {
    const rows = await this.prisma.$queryRawTyped(
      rescheduleNotificationEvent(id, claimedAttempts, delaySeconds, lastError),
    )
    return rows.length > 0
  }

  // Deletes one batch; returns the number of events deleted.
  async deleteProcessed(
    status: FinalStatus,
    retentionDays: number,
    batchSize: number,
  ): Promise<number> {
    const [row] = await this.prisma.$queryRawTyped(
      deleteProcessedNotificationEvents(status, retentionDays, batchSize),
    )
    return row?.count ?? 0
  }
}
