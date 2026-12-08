import { AppError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import { type NotificationEvent, notificationEventSchema } from '@/schemas/notification-events'
import {
  type ClaimedNotificationEvent,
  NotificationEventRepository,
} from '@/server/notifications/events/notification-event.repository'
import { ms } from '@/utils/time'
import { NotificationEventStatus, NotificationEventType } from '@orm'
import { type PrismaClient } from '@orm/client'
import { NotificationInboxRepository } from '../inbox/notification-inbox.repository'
import { NotificationDeliveryRepository } from '../recipients/notification-delivery.repository'
import {
  isBulkAudience,
  NotificationRecipientRepository,
} from '../recipients/notification-recipient.repository'
import { NotificationRecipientsService } from '../recipients/notification-recipients.service'

const POLL_INTERVAL_MS = ms.seconds(2)
const MAX_CLAIM_BACKOFF_MS = ms.minutes(1)
const BATCH_SIZE = 20
// Renewed before each event and each chunk, so it only has to outlast one delivery transaction
// (10 s timeout) or one chunk.
const LEASE_SECONDS = 60
export const MAX_ATTEMPTS = 6
const RETRY_DELAYS_SECONDS = [10, 60, 300, 1800, 7200]
// Params this build cannot parse come from a newer build during a rolling deploy, which ends well
// within this window. Older events with bad params are failed.
export const PARAMS_SKEW_MAX_AGE_MS = ms.hours(6)
const DELIVERY_CHUNK_SIZE = 1000
const DELIVERY_CLEAR_BATCH_SIZE = 5000
const RETENTION_INTERVAL_MS = ms.hours(1)
const EVENT_RETENTION_BATCH_SIZE = 1000
const EVENT_RETENTION_DAYS = {
  [NotificationEventStatus.DONE]: 30,
  [NotificationEventStatus.FAILED]: 90,
} as const
// Read notifications are deleted this long after their last event; unread ones are kept.
const READ_NOTIFICATION_RETENTION_MONTHS = 6
const NOTIFICATION_RETENTION_BATCH_SIZE = 5000

const KNOWN_EVENT_TYPES = Object.values(NotificationEventType)

export function retryDelaySeconds(attempts: number): number {
  const index = Math.min(Math.max(attempts, 1), RETRY_DELAYS_SECONDS.length) - 1
  return RETRY_DELAYS_SECONDS[index] ?? RETRY_DELAYS_SECONDS[RETRY_DELAYS_SECONDS.length - 1]
}

function claimBackoffMs(consecutiveFailures: number): number {
  return Math.min(POLL_INTERVAL_MS * 2 ** consecutiveFailures, MAX_CLAIM_BACKOFF_MS)
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function lostClaim(eventId: string): never {
  return AppError.conflict(`Lost the claim on notification event ${eventId}`)
}

export class NotificationWorker {
  private timer: ReturnType<typeof setTimeout> | null = null
  private started = false
  private stopRequested = false
  private running: Promise<void> | null = null
  private claimFailures = 0
  private lastRetentionAt = 0

  constructor(
    private readonly prisma: PrismaClient,
    private readonly now: () => number = Date.now,
  ) {}

  start(): void {
    if (this.started) return
    this.started = true
    this.stopRequested = false
    this.schedule(0)
  }

  // Stops claiming new batches and resolves once the batch in progress has finished.
  async stop(): Promise<void> {
    this.stopRequested = true
    this.started = false
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
    await this.running
  }

  // Claims and processes one batch. Returns the number of events claimed.
  async runOnce(): Promise<number> {
    const claimed = await new NotificationEventRepository(this.prisma).claim({
      limit: BATCH_SIZE,
      leaseSeconds: LEASE_SECONDS,
      knownTypes: KNOWN_EVENT_TYPES,
      maxAttempts: MAX_ATTEMPTS,
    })
    for (const event of claimed) {
      if (this.stopRequested) break
      await this.handle(event)
    }
    return claimed.length
  }

  // Deletes processed events and read notifications past their retention, one batch at a time.
  // Returns the number of rows deleted.
  async deleteExpired(): Promise<number> {
    const events = new NotificationEventRepository(this.prisma)
    const notifications = new NotificationInboxRepository(this.prisma)
    const batches: { size: number; run: () => Promise<number> }[] = [
      ...(
        Object.entries(EVENT_RETENTION_DAYS) as [keyof typeof EVENT_RETENTION_DAYS, number][]
      ).map(([status, days]) => ({
        size: EVENT_RETENTION_BATCH_SIZE,
        run: () => events.deleteProcessed(status, days, EVENT_RETENTION_BATCH_SIZE),
      })),
      {
        size: NOTIFICATION_RETENTION_BATCH_SIZE,
        run: () =>
          notifications.deleteRead(
            READ_NOTIFICATION_RETENTION_MONTHS,
            NOTIFICATION_RETENTION_BATCH_SIZE,
          ),
      },
    ]
    let deleted = 0
    for (const batch of batches) {
      for (;;) {
        if (this.stopRequested) return deleted
        const count = await batch.run()
        deleted += count
        if (count < batch.size) break
      }
    }
    return deleted
  }

  private schedule(delayMs: number): void {
    if (this.stopRequested) return
    this.timer = setTimeout(() => {
      this.running = this.tick().finally(() => {
        this.running = null
      })
    }, delayMs)
    this.timer.unref()
  }

  private async tick(): Promise<void> {
    let claimed = 0
    try {
      claimed = await this.runOnce()
      this.claimFailures = 0
    } catch (error) {
      this.claimFailures += 1
      // Logged once per failure streak, so an unreachable database does not flood the logs.
      if (this.claimFailures === 1) {
        logger.error('[notifications] Failed to claim notification events', error)
      }
    }
    await this.runRetentionIfDue()

    if (this.claimFailures > 0) this.schedule(claimBackoffMs(this.claimFailures))
    else this.schedule(claimed === BATCH_SIZE ? 0 : POLL_INTERVAL_MS)
  }

  private async runRetentionIfDue(): Promise<void> {
    if (this.now() - this.lastRetentionAt < RETENTION_INTERVAL_MS) return
    this.lastRetentionAt = this.now()
    try {
      await this.deleteExpired()
    } catch (error) {
      logger.error('[notifications] Failed to delete expired notifications and events', error)
    }
  }

  // Never throws: a failure to record the outcome leaves the event to be reclaimed after its
  // lease, and the rest of the batch continues.
  private async handle(claimed: ClaimedNotificationEvent): Promise<void> {
    try {
      await this.process(claimed)
    } catch (error) {
      logger.error('[notifications] Failed to record a notification event outcome', error, {
        eventId: claimed.id,
      })
    }
  }

  private async process(claimed: ClaimedNotificationEvent): Promise<void> {
    const events = new NotificationEventRepository(this.prisma)
    // Another worker reclaimed the event after this batch's lease ran out.
    if (!(await events.renewLease(claimed.id, claimed.attempts, LEASE_SECONDS))) return

    const parsed = notificationEventSchema.safeParse({
      type: claimed.type,
      actorId: claimed.actorId,
      subjectType: claimed.subjectType,
      subjectId: claimed.subjectId,
      params: claimed.params,
    })
    if (!parsed.success) {
      const message = `Invalid params: ${parsed.error.message}`
      if (this.now() - claimed.createdAt.getTime() < PARAMS_SKEW_MAX_AGE_MS) {
        await events.reschedule(
          claimed.id,
          claimed.attempts,
          retryDelaySeconds(claimed.attempts),
          message,
        )
        return
      }
      if (await events.fail(claimed.id, claimed.attempts, message)) {
        logger.error('[notifications] Notification event has invalid params', parsed.error, {
          eventId: claimed.id,
        })
      }
      return
    }

    let completed: boolean
    try {
      completed = await this.deliver(claimed, parsed.data)
    } catch (error) {
      const message = errorMessage(error)
      if (claimed.attempts >= MAX_ATTEMPTS) {
        if (await events.fail(claimed.id, claimed.attempts, message)) {
          logger.error('[notifications] Notification event failed', error, { eventId: claimed.id })
        }
        return
      }
      await events.reschedule(
        claimed.id,
        claimed.attempts,
        retryDelaySeconds(claimed.attempts),
        message,
      )
      return
    }
    if (!completed) return
    try {
      await new NotificationDeliveryRepository(this.prisma).clear(
        claimed.id,
        DELIVERY_CLEAR_BATCH_SIZE,
      )
    } catch (error) {
      // Left for the event's retention, which deletes them with it.
      logger.error('[notifications] Failed to clear notification deliveries', error, {
        eventId: claimed.id,
      })
    }
  }

  // Writes the event's notifications and completes it. Returns whether this claim completed it.
  // Explicit users are written in one transaction, which also completes the event when they are
  // the whole audience. Query-defined audiences follow in separately committed chunks, with the
  // lease renewed before each. Every write is fenced by the claim and recorded per recipient, so
  // a retry, or a worker that reclaimed the event, skips the recipients already written.
  private async deliver(
    claimed: ClaimedNotificationEvent,
    event: NotificationEvent,
  ): Promise<boolean> {
    const drafts = await new NotificationRecipientsService(this.prisma).plan(claimed.id, event)
    const direct = drafts.filter((draft) => !isBulkAudience(draft.audience))
    const bulk = drafts.filter((draft) => isBulkAudience(draft.audience))

    if (direct.length > 0 || bulk.length === 0) {
      await this.prisma.$transaction(async (tx) => {
        const recipients = new NotificationRecipientRepository(tx)
        for (const draft of direct) await recipients.insert(draft, claimed.attempts)
        if (bulk.length > 0) return
        const count = await new NotificationDeliveryRepository(tx).countForEvent(claimed.id)
        const completed = await new NotificationEventRepository(tx).complete(
          claimed.id,
          claimed.attempts,
          count,
        )
        // Roll the delivery back: the worker that reclaimed the event delivers it.
        if (!completed) lostClaim(claimed.id)
      })
      if (bulk.length === 0) return true
    }

    const events = new NotificationEventRepository(this.prisma)
    const recipients = new NotificationRecipientRepository(this.prisma)
    const renew = async () => {
      if (!(await events.renewLease(claimed.id, claimed.attempts, LEASE_SECONDS))) {
        lostClaim(claimed.id)
      }
    }
    for (const draft of bulk) {
      await recipients.insertInChunks(draft, claimed.attempts, DELIVERY_CHUNK_SIZE, renew)
    }
    const count = await new NotificationDeliveryRepository(this.prisma).countForEvent(claimed.id)
    return events.complete(claimed.id, claimed.attempts, count)
  }
}

const globalForWorker = globalThis as unknown as { notificationWorker?: NotificationWorker }

// Starts the worker unless NOTIFICATIONS_WORKER is "off". Returns whether it runs.
export function startNotificationWorker(prisma: PrismaClient): boolean {
  if (process.env.NOTIFICATIONS_WORKER === 'off') return false
  if (!globalForWorker.notificationWorker) {
    const worker = new NotificationWorker(prisma)
    globalForWorker.notificationWorker = worker
    // Next.js exits on these signals once its HTTP server has closed; stopping keeps the worker
    // from claiming new events meanwhile, and an event cut off by the exit is reclaimed after its
    // lease. When nothing else handles the signal, the default exit runs after the worker stops.
    for (const signal of ['SIGTERM', 'SIGINT'] as const) {
      process.once(signal, () => {
        const handledElsewhere = process.listenerCount(signal) > 0
        void worker.stop().then(() => {
          if (!handledElsewhere) process.kill(process.pid, signal)
        })
      })
    }
  }
  globalForWorker.notificationWorker.start()
  return true
}
