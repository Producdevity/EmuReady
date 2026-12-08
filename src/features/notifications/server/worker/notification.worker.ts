import { AppError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import { notificationEventSchema } from '@/schemas/notification-events'
import { ms } from '@/utils/time'
import { NotificationEventType } from '@orm'
import { type PrismaClient } from '@orm/client'
import {
  type ClaimedNotificationEvent,
  NotificationEventRepository,
} from '../events/notification-event.repository'
import {
  isBroadcastEvent,
  NotificationRecipientsService,
} from '../recipients/notification-recipients.service'

const POLL_INTERVAL_MS = ms.seconds(2)
const BATCH_SIZE = 20
// Renewed before each event and each broadcast chunk, so it only has to outlast one delivery
// transaction (10 s timeout) or one chunk.
const LEASE_SECONDS = 60
export const MAX_ATTEMPTS = 6
const RETRY_DELAYS_SECONDS = [10, 60, 300, 1800, 7200]
// An older instance during a rolling deploy leaves unknown event types to the newer one.
const UNKNOWN_TYPE_DELAY_SECONDS = 60

export function retryDelaySeconds(attempts: number): number {
  const index = Math.min(Math.max(attempts, 1), RETRY_DELAYS_SECONDS.length) - 1
  return RETRY_DELAYS_SECONDS[index] ?? RETRY_DELAYS_SECONDS[RETRY_DELAYS_SECONDS.length - 1]
}

function isKnownEventType(type: string): boolean {
  return Object.values(NotificationEventType).some((known) => known === type)
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export class NotificationWorker {
  private timer: ReturnType<typeof setTimeout> | null = null
  private stopped = true

  constructor(private readonly prisma: PrismaClient) {}

  start(): void {
    if (!this.stopped) return
    this.stopped = false
    this.schedule(0)
  }

  stop(): void {
    this.stopped = true
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
  }

  // Claims and processes one batch. Returns the number of events claimed.
  async runOnce(): Promise<number> {
    const claimed = await new NotificationEventRepository(this.prisma).claim(
      BATCH_SIZE,
      LEASE_SECONDS,
    )
    for (const event of claimed) await this.handle(event)
    return claimed.length
  }

  private schedule(delayMs: number): void {
    if (this.stopped) return
    this.timer = setTimeout(() => void this.tick(), delayMs)
    this.timer.unref()
  }

  private async tick(): Promise<void> {
    let claimed = 0
    try {
      claimed = await this.runOnce()
    } catch (error) {
      logger.error('[notifications] Failed to claim notification events', error)
    }
    this.schedule(claimed === BATCH_SIZE ? 0 : POLL_INTERVAL_MS)
  }

  private async handle(claimed: ClaimedNotificationEvent): Promise<void> {
    const events = new NotificationEventRepository(this.prisma)
    // Another worker reclaimed the event after this batch's lease ran out.
    if (!(await events.renewLease(claimed.id, claimed.attempts, LEASE_SECONDS))) return

    if (!isKnownEventType(claimed.type)) {
      await events.reschedule(
        claimed.id,
        claimed.attempts,
        UNKNOWN_TYPE_DELAY_SECONDS,
        -1,
        `Unknown event type ${claimed.type}`,
      )
      return
    }

    const parsed = notificationEventSchema.safeParse({
      type: claimed.type,
      actorId: claimed.actorId,
      subjectType: claimed.subjectType,
      subjectId: claimed.subjectId,
      params: claimed.params,
    })
    if (!parsed.success) {
      await events.fail(claimed.id, claimed.attempts, parsed.error.message)
      logger.error('[notifications] Notification event has invalid params', parsed.error, {
        eventId: claimed.id,
      })
      return
    }

    try {
      if (isBroadcastEvent(parsed.data.type)) {
        const renew = async () => {
          if (!(await events.renewLease(claimed.id, claimed.attempts, LEASE_SECONDS))) {
            AppError.conflict(`Lost the claim on notification event ${claimed.id}`)
          }
        }
        // Chunks are idempotent per recipient, so a retry or another worker resumes safely.
        const count = await new NotificationRecipientsService(this.prisma, renew).deliver(
          claimed.id,
          parsed.data,
        )
        await events.complete(claimed.id, claimed.attempts, count)
        return
      }
      await this.prisma.$transaction(async (tx) => {
        const count = await new NotificationRecipientsService(tx).deliver(claimed.id, parsed.data)
        const completed = await new NotificationEventRepository(tx).complete(
          claimed.id,
          claimed.attempts,
          count,
        )
        // Roll the delivery back: the worker that reclaimed the event delivers it.
        if (!completed) AppError.conflict(`Lost the claim on notification event ${claimed.id}`)
      })
    } catch (error) {
      const message = errorMessage(error)
      if (claimed.attempts >= MAX_ATTEMPTS) {
        await events.fail(claimed.id, claimed.attempts, message)
        logger.error('[notifications] Notification event failed', error, { eventId: claimed.id })
        return
      }
      await events.reschedule(
        claimed.id,
        claimed.attempts,
        retryDelaySeconds(claimed.attempts),
        0,
        message,
      )
    }
  }
}

const globalForWorker = globalThis as unknown as { notificationWorker?: NotificationWorker }

export function startNotificationWorker(prisma: PrismaClient): void {
  if (process.env.NOTIFICATIONS_WORKER === 'off') return
  globalForWorker.notificationWorker ??= new NotificationWorker(prisma)
  globalForWorker.notificationWorker.start()
}
