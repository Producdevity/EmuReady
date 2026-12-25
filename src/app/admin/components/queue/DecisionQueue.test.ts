import { TRPCClientError } from '@trpc/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import toast from '@/lib/toast'
import { ApprovalStatus } from '@orm'
import { countDecidedSince, DecisionQueue, type QueueEntry } from './DecisionQueue'
import { type ReviewDecision } from './review-decision'

vi.mock('@/lib/toast', () => ({
  default: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), dismiss: vi.fn() },
}))

const [a, b, c] = ['a', 'b', 'c'].map((id) => ({ id, status: ApprovalStatus.PENDING }))
const approval: ReviewDecision = { status: ApprovalStatus.APPROVED }
const rejection: ReviewDecision = { status: ApprovalStatus.REJECTED, notes: 'Spam' }

const send =
  vi.fn<(entries: readonly QueueEntry[], decision: ReviewDecision) => Promise<string | undefined>>()
const getStatus = vi.fn<(entry: QueueEntry) => Promise<ApprovalStatus | null>>()
const refresh = vi.fn<() => Promise<unknown>>()
const onUndo = vi.fn<(entries: readonly QueueEntry[]) => void>()

let queue: DecisionQueue<QueueEntry>
let leavePage: () => void

const decidedIds = () => queue.getState().decided.map((item) => item.entry.id)
const failedIds = () => queue.getState().failed.map((item) => item.entry.id)
const pass = (ms = 0) => vi.advanceTimersByTimeAsync(ms)

beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
  send.mockReset().mockResolvedValue(undefined)
  getStatus.mockReset().mockResolvedValue(ApprovalStatus.PENDING)
  refresh.mockReset().mockResolvedValue(undefined)
  queue = new DecisionQueue()
  queue.setTasks({
    noun: 'report',
    getTitle: (entry) => `Game ${entry.id}`,
    send,
    getStatus,
    refresh,
    onUndo,
  })
  leavePage = queue.openPage()
})
afterEach(() => {
  leavePage()
  vi.useRealTimers()
})

describe('waiting to send', () => {
  it('sends a decision after six seconds and closes the toast', async () => {
    queue.decide([a], approval)
    expect(decidedIds()).toEqual(['a'])
    await pass(5900)
    expect(send).not.toHaveBeenCalled()

    await pass(200)
    expect(send).toHaveBeenCalledExactlyOnceWith([a], approval)
    expect(toast.dismiss).toHaveBeenCalledTimes(1)
    expect(decidedIds()).toEqual([])
  })

  it('never sends a group that was undone', async () => {
    queue.decide([a, b], approval)
    expect(toast.success).toHaveBeenCalledWith('2 reports approved', expect.anything())
    queue.undo()
    await pass(10_000)

    expect(send).not.toHaveBeenCalled()
    expect(onUndo).toHaveBeenCalledExactlyOnceWith([a, b])
    expect(decidedIds()).toEqual([])
  })

  it('sends the decision before when the next one is made', () => {
    queue.decide([a], approval)
    queue.decide([b], rejection)

    expect(send).toHaveBeenCalledExactlyOnceWith([a], approval)
  })

  it.each(['pagehide', 'visibilitychange'])('sends at once on %s', (event) => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    queue.decide([a], approval)
    const target = event === 'pagehide' ? window : document
    target.dispatchEvent(new Event(event))

    expect(send).toHaveBeenCalledExactlyOnceWith([a], approval)
    vi.restoreAllMocks()
  })
})

describe('a decision that was not sent', () => {
  it('returns to the list with the reason of the server', async () => {
    send.mockRejectedValueOnce(
      TRPCClientError.from({
        error: { message: 'You are not verified for this emulator.', code: -32603, data: {} },
      }),
    )
    queue.decide([a], rejection)
    await pass(6000)

    expect(decidedIds()).toEqual([])
    expect(queue.getState().failed).toEqual([
      { entry: a, decision: rejection, message: 'You are not verified for this emulator.' },
    ])

    await queue.sendAgain()
    expect(send).toHaveBeenLastCalledWith([a], rejection)
    expect(failedIds()).toEqual([])
  })

  it('counts only the reports of a group that still wait', async () => {
    send.mockRejectedValueOnce(new Error('Failed to fetch'))
    getStatus.mockImplementation((entry) =>
      Promise.resolve(entry.id === 'b' ? ApprovalStatus.APPROVED : ApprovalStatus.PENDING),
    )
    queue.decide([a, b, c], approval)
    await pass(6000)

    expect(failedIds()).toEqual(['a', 'c'])
    expect(queue.getState().failed[0]?.message).toBe('The server did not respond.')
    expect(queue.getState().reached).toEqual({ count: 1, status: ApprovalStatus.APPROVED })
  })

  it('does not return a report that arrived although the answer got lost', async () => {
    send.mockRejectedValueOnce(new Error('Failed to fetch'))
    getStatus.mockResolvedValue(ApprovalStatus.APPROVED)
    queue.decide([a], approval)
    await pass(6000)

    expect(failedIds()).toEqual([])
    expect(toast.warning).not.toHaveBeenCalled()
  })

  it('says when someone else decided in the meantime', async () => {
    send.mockRejectedValueOnce(new Error('Not pending'))
    getStatus.mockResolvedValue(ApprovalStatus.REJECTED)
    queue.decide([a], approval)
    await pass(6000)

    expect(failedIds()).toEqual([])
    expect(toast.warning).toHaveBeenCalledExactlyOnceWith('Game a was already rejected.')
  })

  it('gives the reason of the server when it decided differently', async () => {
    send.mockRejectedValueOnce(
      TRPCClientError.from({
        error: { code: -32600, message: 'Its author is banned', data: { code: 'BAD_REQUEST' } },
      }),
    )
    getStatus.mockResolvedValue(ApprovalStatus.REJECTED)
    queue.decide([a], approval)
    await pass(6000)

    expect(failedIds()).toEqual([])
    expect(toast.warning).toHaveBeenCalledExactlyOnceWith(
      'Game a was not approved. Its author is banned',
    )
  })

  it('keeps it as failed when the server cannot be asked either', async () => {
    send.mockRejectedValueOnce(new Error('Failed to fetch'))
    getStatus.mockRejectedValue(new Error('Failed to fetch'))
    queue.decide([a], approval)
    await pass(6000)

    expect(failedIds()).toEqual(['a'])
  })

  it('says it on another page and is still there on the next visit', async () => {
    send.mockRejectedValueOnce(new Error('Failed to fetch'))
    queue.decide([a], approval)
    leavePage()
    await pass()

    expect(toast.error).toHaveBeenCalledExactlyOnceWith('Approval not sent: Game a', {
      duration: 6000,
    })
    leavePage = queue.openPage()
    expect(failedIds()).toEqual(['a'])
  })

  it('goes away once the report is decided again', async () => {
    send.mockRejectedValueOnce(new Error('Failed to fetch'))
    queue.decide([a], approval)
    await pass(6000)
    queue.decide([a], rejection)

    expect(failedIds()).toEqual([])
  })

  it('sends different decisions apart', async () => {
    send.mockRejectedValueOnce(new Error('Failed to fetch'))
    send.mockRejectedValueOnce(new Error('Failed to fetch'))
    queue.decide([a, b], approval)
    queue.decide([c], rejection)
    await pass(6000)
    send.mockClear()

    await queue.sendAgain()
    expect(send.mock.calls).toEqual([
      [[a, b], approval],
      [[c], rejection],
    ])
  })
})

it('keeps a new decision that is made while the page still loads', async () => {
  send.mockRejectedValueOnce(new Error('Failed to fetch'))
  let finish = () => {}
  refresh.mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)))
  queue.decide([a], approval)
  await pass(6000)
  queue.decide([a], rejection)
  finish()
  await pass()

  expect(decidedIds()).toEqual(['a'])
})

it('counts a decision until the numbers of the server know it', () => {
  const all = () => true
  const decided = [
    { entry: a, sentAt: null },
    { entry: b, sentAt: 200 },
  ]
  expect(countDecidedSince(decided, 100, all)).toBe(2)
  expect(countDecidedSince(decided, 300, all)).toBe(1)
  expect(countDecidedSince(decided, 300, (entry) => entry.id === 'b')).toBe(0)
})
