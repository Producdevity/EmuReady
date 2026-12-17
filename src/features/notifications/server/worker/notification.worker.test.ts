import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { logger } from '@/lib/logger'
import { createPrismaClient } from '@/server/prisma-client'
import { ms } from '@/utils/time'
import {
  NotificationWorker,
  retryDelaySeconds,
  startNotificationWorker,
} from './notification.worker'

vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn() } }))

// Delivery, retries and retention run against the database in
// tests/database/notification-worker.test.ts. These tests cover what needs the clock or an
// unreachable database.
function unreachableDatabase() {
  const prisma = createPrismaClient()
  const reads = vi.spyOn(prisma, '$queryRawTyped').mockRejectedValue(new Error('unreachable'))
  const transactions = vi.spyOn(prisma, '$transaction').mockRejectedValue(new Error('unreachable'))
  return { prisma, reads, transactions }
}

describe('retryDelaySeconds', () => {
  it('backs off 10 s, 1 min, 5 min, 30 min, then 2 h', () => {
    expect([1, 2, 3, 4, 5, 6, 9].map(retryDelaySeconds)).toEqual([
      10, 60, 300, 1800, 7200, 7200, 7200,
    ])
  })
})

describe('startNotificationWorker', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('does not start when NOTIFICATIONS_WORKER is off', () => {
    vi.stubEnv('NOTIFICATIONS_WORKER', 'off')

    expect(startNotificationWorker(createPrismaClient())).toBe(false)
  })
})

describe('worker loop timing', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('backs off after a claim error and logs once per failure streak', async () => {
    const { prisma, reads } = unreachableDatabase()
    const worker = new NotificationWorker(prisma)

    worker.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(reads).toHaveBeenCalledTimes(2)

    await vi.advanceTimersByTimeAsync(ms.seconds(3))
    expect(reads).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(ms.seconds(1))
    expect(reads).toHaveBeenCalledTimes(4)

    await vi.advanceTimersByTimeAsync(ms.seconds(8))
    expect(reads).toHaveBeenCalledTimes(6)
    expect(
      vi
        .mocked(logger.error)
        .mock.calls.filter(
          ([message]) => message === '[notifications] Failed to claim notification events',
        ),
    ).toHaveLength(2)

    await worker.stop()
  })

  it('runs retention once an hour, starting an hour after the start', async () => {
    const { prisma, transactions } = unreachableDatabase()
    const worker = new NotificationWorker(prisma)

    worker.start()
    await vi.advanceTimersByTimeAsync(ms.minutes(59))
    expect(transactions).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(ms.minutes(1))
    expect(transactions).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(ms.hours(1))
    expect(transactions).toHaveBeenCalledTimes(2)

    await worker.stop()
  })
})
