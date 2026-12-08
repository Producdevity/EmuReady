import {
  type NotificationEvent,
  notificationEventSchema,
} from '@/features/notifications/shared/notification-events.schemas'
import { AppError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import {
  type ClaimedNotificationEvent,
  NotificationEventRepository,
} from '@/server/notifications/events/notification-event.repository'
import { ms } from '@/utils/time'
import { NotificationEventStatus, NotificationEventType } from '@orm'
import { type PrismaClient, type Prisma } from '@orm/client'
import { NotificationInboxRepository } from '../inbox/notification-inbox.repository'
import { NotificationDeliveryRepository } from '../recipients/notification-delivery.repository'
import { NotificationFanoutRepository } from '../recipients/notification-fanout.repository'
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

// Announcements and releases reach every entitled user or every user, which takes minutes on a
// large user base. They are claimed in their own lane so that they never delay other notices.
const BULK_EVENT_TYPES: readonly NotificationEventType[] = [
  NotificationEventType.ANNOUNCEMENT,
  NotificationEventType.RELEASE_PUBLISHED,
]
const KNOWN_EVENT_TYPES = Object.values(NotificationEventType)
export const CLAIM_LANES = {
  standard: KNOWN_EVENT_TYPES.filter((type) => !BULK_EVENT_TYPES.includes(type)),
  bulk: KNOWN_EVENT_TYPES.filter((type) => BULK_EVENT_TYPES.includes(type)),
} as const satisfies Record<string, NotificationEventType[]>
type ClaimLane = keyof typeof CLAIM_LANES
type Loop = ClaimLane | 'retention'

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
  private readonly timers = new Map<Loop, ReturnType<typeof setTimeout>>()
  private readonly running = new Map<Loop, Promise<void>>()
  private readonly claimFailures: Record<ClaimLane, number> = { standard: 0, bulk: 0 }
  private started = false
  private stopRequested = false

  constructor(
    private readonly prisma: PrismaClient,
    private readonly now: () => number = Date.now,
  ) {}

  // Each claim lane polls on its own. Retention first runs one interval after the start, so
  // instances restarting together during a deploy do not all run it at once.
  start(): void {
    if (this.started) return
    this.started = true
    this.stopRequested = false
    for (const lane of Object.keys(CLAIM_LANES) as ClaimLane[]) {
      this.schedule(lane, 0, () => this.claimTick(lane))
    }
    this.schedule('retention', RETENTION_INTERVAL_MS, () => this.retentionTick())
  }

  // Stops claiming new batches and resolves once the batches in progress have finished.
  async stop(): Promise<void> {
    this.stopRequested = true
    this.started = false
    for (const timer of this.timers.values()) clearTimeout(timer)
    this.timers.clear()
    await Promise.all(this.running.values())
  }

  // Claims and processes one batch per lane. Returns the number of events claimed.
  async runOnce(): Promise<number> {
    let claimed = 0
    for (const lane of Object.keys(CLAIM_LANES) as ClaimLane[]) {
      claimed += await this.runLane(lane)
    }
    return claimed
  }

  // Deletes the fan-out claims of deleted reports and FAILED events, then processed events and
  // read notifications past their retention, one batch per transaction. Each batch takes the
  // retention lock first and the pass ends when another worker holds it, so a FAILED event is
  // deleted only after its claim. Returns the number of rows deleted.
  async deleteExpired(): Promise<number> {
    const batches: { size: number; run: (tx: Prisma.TransactionClient) => Promise<number> }[] = [
      {
        size: EVENT_RETENTION_BATCH_SIZE,
        run: (tx: Prisma.TransactionClient) =>
          new NotificationFanoutRepository(tx).deleteStale(EVENT_RETENTION_BATCH_SIZE),
      },
      ...(
        Object.entries(EVENT_RETENTION_DAYS) as [keyof typeof EVENT_RETENTION_DAYS, number][]
      ).map(([status, days]) => ({
        size: EVENT_RETENTION_BATCH_SIZE,
        run: (tx: Prisma.TransactionClient) =>
          new NotificationEventRepository(tx).deleteProcessed(
            status,
            days,
            EVENT_RETENTION_BATCH_SIZE,
          ),
      })),
      {
        size: NOTIFICATION_RETENTION_BATCH_SIZE,
        run: (tx: Prisma.TransactionClient) =>
          new NotificationInboxRepository(tx).deleteRead(
            READ_NOTIFICATION_RETENTION_MONTHS,
            NOTIFICATION_RETENTION_BATCH_SIZE,
          ),
      },
    ]
    let deleted = 0
    for (const batch of batches) {
      for (;;) {
        if (this.stopRequested) return deleted
        const count = await this.prisma.$transaction(async (tx) =>
          (await new NotificationEventRepository(tx).tryLockRetention()) ? batch.run(tx) : null,
        )
        if (count === null) return deleted
        deleted += count
        if (count < batch.size) break
      }
    }
    return deleted
  }

  private async runLane(lane: ClaimLane): Promise<number> {
    const claimed = await new NotificationEventRepository(this.prisma).claim({
      limit: BATCH_SIZE,
      leaseSeconds: LEASE_SECONDS,
      knownTypes: CLAIM_LANES[lane],
      maxAttempts: MAX_ATTEMPTS,
    })
    for (const event of claimed) {
      if (this.stopRequested) break
      await this.handle(event)
    }
    return claimed.length
  }

  // Runs tick after delayMs, then again after the delay it returns, until the worker stops.
  private schedule(loop: Loop, delayMs: number, tick: () => Promise<number>): void {
    if (this.stopRequested) return
    const timer = setTimeout(() => {
      this.timers.delete(loop)
      this.running.set(
        loop,
        tick()
          .then((nextDelayMs) => this.schedule(loop, nextDelayMs, tick))
          .finally(() => this.running.delete(loop)),
      )
    }, delayMs)
    timer.unref()
    this.timers.set(loop, timer)
  }

  // Returns the delay before the lane's next claim.
  private async claimTick(lane: ClaimLane): Promise<number> {
    try {
      const claimed = await this.runLane(lane)
      this.claimFailures[lane] = 0
      return claimed === BATCH_SIZE ? 0 : POLL_INTERVAL_MS
    } catch (error) {
      this.claimFailures[lane] += 1
      // Logged once per failure streak, so an unreachable database does not flood the logs.
      if (this.claimFailures[lane] === 1) {
        logger.error('[notifications] Failed to claim notification events', error, { lane })
      }
      return claimBackoffMs(this.claimFailures[lane])
    }
  }

  private async retentionTick(): Promise<number> {
    try {
      await this.deleteExpired()
    } catch (error) {
      logger.error('[notifications] Failed to delete expired notifications and events', error)
    }
    return RETENTION_INTERVAL_MS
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
