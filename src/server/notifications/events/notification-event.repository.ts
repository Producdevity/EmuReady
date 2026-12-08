import {
  notificationEventSchema,
  type NotificationEventInput,
} from '@/features/notifications/shared/notification-events.schemas'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import {
  NotificationEventStatus,
  type NotificationEventType,
  type NotificationSubjectType,
} from '@orm'
import {
  claimNotificationEvents,
  deleteProcessedNotificationEvents,
  lockNotificationRetention,
  renewNotificationEventLease,
  rescheduleNotificationEvent,
} from '@orm/sql'

export type ClaimedNotificationEvent = claimNotificationEvents.Result

// For actions a user can undo and repeat: the actor triggers at most one event of this type per
// subject for as long as the event row is kept.
export function oncePerActorAndSubject(event: {
  type: NotificationEventType
  subjectType: NotificationSubjectType
  subjectId: string
  actorId: string
}): { dedupeKey: string } {
  return { dedupeKey: [event.type, event.subjectType, event.subjectId, event.actorId].join(':') }
}

type FinalStatus = typeof NotificationEventStatus.DONE | typeof NotificationEventStatus.FAILED

// The notification outbox. Domain writes record events with the transaction client of the write
// they describe; the notification worker claims and processes them.
export class NotificationEventRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  // Returns whether a new event was recorded. Only an event with a dedupe key may be skipped: a
  // taken key is the expected outcome of a repeated action, not an error.
  async record(input: NotificationEventInput, options?: { dedupeKey: string }): Promise<boolean> {
    const event = notificationEventSchema.parse(input)
    const data = {
      type: event.type,
      actorId: event.actorId,
      subjectType: event.subjectType,
      subjectId: event.subjectId,
      params: event.params,
    }
    if (!options) {
      await this.prisma.notificationEvent.create({ data, select: { id: true } })
      return true
    }
    const result = await this.prisma.notificationEvent.createMany({
      data: { ...data, dedupeKey: options.dedupeKey },
      skipDuplicates: true,
    })
    return result.count > 0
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

  // Must run inside a transaction: the lock is released when it ends. Returns false when another
  // worker is running retention.
  async tryLockRetention(): Promise<boolean> {
    const [row] = await this.prisma.$queryRawTyped(lockNotificationRetention())
    return row?.locked === true
  }
}
