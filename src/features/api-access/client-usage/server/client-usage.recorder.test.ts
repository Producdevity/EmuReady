import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { logger } from '@/lib/logger'
import { prisma } from '@/server/db'
import { ApiKeyUsageRepository } from '@/server/repositories/api-keys.repository'
import { ms } from '@/utils/time'
import { ClientUsageRecorder } from './client-usage.recorder'
import { ClientUsageRepository } from './client-usage.repository'

vi.mock('@/server/db', () => ({ prisma: {} }))
vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn() } }))

const ENDPOINT = '/api/mobile/trpc/games.get'
const APP = new Headers({ 'user-agent': 'GameNative/1.4.2' })

function createRecorder() {
  const repository = new ClientUsageRepository(prisma)
  const keyUsage = new ApiKeyUsageRepository(prisma)
  return {
    recorder: new ClientUsageRecorder(repository, keyUsage),
    deleteExpiredMinutes: vi.spyOn(keyUsage, 'deleteExpiredMinutes').mockResolvedValue(),
    addCalls: vi.spyOn(repository, 'addCalls').mockResolvedValue(),
    deleteBefore: vi.spyOn(repository, 'deleteBefore').mockResolvedValue(),
  }
}

function counted(calls: number, day = '2026-12-21') {
  return [{ day, client: 'GameNative', version: '1.4.2', endpoint: ENDPOINT, calls }]
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-21T12:00:00Z') })
})

afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
})

describe('ClientUsageRecorder', () => {
  it('writes all calls of a minute at once', async () => {
    const { recorder, addCalls } = createRecorder()
    recorder.record(APP, [ENDPOINT])
    await vi.advanceTimersByTimeAsync(ms.seconds(59))
    recorder.record(APP, [ENDPOINT])
    expect(addCalls).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(ms.seconds(1))
    expect(addCalls).toHaveBeenCalledExactlyOnceWith(counted(2))
  })

  it('stays idle without calls', async () => {
    const { recorder, addCalls } = createRecorder()
    recorder.record(APP, [])
    await vi.advanceTimersByTimeAsync(ms.minutes(5))

    expect(addCalls).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })

  it("does not count the website's own requests", async () => {
    const { recorder, addCalls } = createRecorder()
    recorder.record(new Headers({ 'sec-fetch-site': 'same-origin' }), [ENDPOINT])
    await vi.advanceTimersByTimeAsync(ms.minutes(1))

    expect(addCalls).not.toHaveBeenCalled()
  })

  it('keeps the day on which a call was made', async () => {
    vi.setSystemTime(new Date('2026-12-21T23:59:30Z'))
    const { recorder, addCalls } = createRecorder()
    recorder.record(APP, [ENDPOINT])
    await vi.advanceTimersByTimeAsync(ms.minutes(1))

    expect(addCalls).toHaveBeenCalledExactlyOnceWith(counted(1, '2026-12-21'))
  })

  it('tries again a minute after a failed write, with the newer calls added', async () => {
    const { recorder, addCalls, deleteBefore } = createRecorder()
    const failure = new Error('database unavailable')
    addCalls.mockRejectedValueOnce(failure)
    recorder.record(APP, [ENDPOINT])
    await vi.advanceTimersByTimeAsync(ms.minutes(1))
    expect(logger.error).toHaveBeenCalledExactlyOnceWith(expect.any(String), failure)
    expect(deleteBefore).not.toHaveBeenCalled()

    recorder.record(APP, [ENDPOINT])
    await vi.advanceTimersByTimeAsync(ms.minutes(1))
    expect(addCalls).toHaveBeenLastCalledWith(counted(2))
  })

  it('never starts a second write while one is still running', async () => {
    const { recorder, addCalls } = createRecorder()
    const firstWrite = Promise.withResolvers<void>()
    addCalls.mockReturnValueOnce(firstWrite.promise)
    recorder.record(APP, [ENDPOINT])
    await vi.advanceTimersByTimeAsync(ms.minutes(1))
    recorder.record(APP, [ENDPOINT])
    await vi.advanceTimersByTimeAsync(ms.minutes(5))
    expect(addCalls).toHaveBeenCalledTimes(1)

    firstWrite.resolve()
    await vi.advanceTimersByTimeAsync(ms.minutes(1))
    expect(addCalls).toHaveBeenCalledTimes(2)
    expect(addCalls).toHaveBeenLastCalledWith(counted(1))
  })

  it('deletes counts older than a year and the expired minutes of API keys once a day', async () => {
    const { recorder, deleteBefore, deleteExpiredMinutes } = createRecorder()
    recorder.record(APP, [ENDPOINT])
    await vi.advanceTimersByTimeAsync(ms.minutes(1))
    recorder.record(APP, [ENDPOINT])
    await vi.advanceTimersByTimeAsync(ms.minutes(1))
    expect(deleteBefore).toHaveBeenCalledExactlyOnceWith(new Date('2025-12-21'))
    expect(deleteExpiredMinutes).toHaveBeenCalledOnce()

    await vi.advanceTimersByTimeAsync(ms.days(1))
    recorder.record(APP, [ENDPOINT])
    await vi.advanceTimersByTimeAsync(ms.minutes(1))
    expect(deleteBefore).toHaveBeenLastCalledWith(new Date('2025-12-22'))
    expect(deleteExpiredMinutes).toHaveBeenCalledTimes(2)
  })
})
