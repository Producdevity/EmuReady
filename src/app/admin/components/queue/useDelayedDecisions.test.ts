import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import toast from '@/lib/toast'
import { ApprovalStatus } from '@orm'
import { type ReviewDecision } from './review-decision'
import { useDelayedDecisions } from './useDelayedDecisions'

vi.mock('@/lib/toast', () => ({
  default: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), dismiss: vi.fn() },
}))

interface Entry {
  id: string
}

const approval = { status: ApprovalStatus.APPROVED }
const send = vi.fn<(entry: Entry, decision: ReviewDecision) => Promise<string | undefined>>()
const onUndo = vi.fn<(entry: Entry) => void>()

function show() {
  return renderHook(() =>
    useDelayedDecisions<Entry>({
      getTitle: (entry) => `Game ${entry.id}`,
      send,
      refresh: () => Promise.resolve(),
      onUndo,
    }),
  )
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
  send.mockReset().mockResolvedValue(undefined)
})
afterEach(() => vi.useRealTimers())

describe('useDelayedDecisions', () => {
  it('sends a decision after six seconds and closes the toast', async () => {
    const { result } = show()
    act(() => result.current.decide({ id: 'a' }, approval))
    expect(result.current.decidedIds).toEqual(['a'])
    await act(() => vi.advanceTimersByTimeAsync(5900))
    expect(send).not.toHaveBeenCalled()

    await act(() => vi.advanceTimersByTimeAsync(200))
    expect(send).toHaveBeenCalledExactlyOnceWith({ id: 'a' }, approval)
    expect(toast.dismiss).toHaveBeenCalledTimes(1)
    expect(result.current.decidedIds).toEqual([])
  })

  it('never sends a decision that was undone', async () => {
    const { result } = show()
    act(() => result.current.decide({ id: 'a' }, approval))
    act(() => result.current.undo())
    await act(() => vi.advanceTimersByTimeAsync(10_000))

    expect(send).not.toHaveBeenCalled()
    expect(onUndo).toHaveBeenCalledExactlyOnceWith({ id: 'a' })
    expect(result.current.decidedIds).toEqual([])
  })

  it('sends the decision when the page closes, and says it when that fails', async () => {
    send.mockRejectedValue(new Error('No connection'))
    const { result, unmount } = show()
    act(() => result.current.decide({ id: 'a' }, approval))
    unmount()
    await vi.advanceTimersByTimeAsync(0)

    expect(send).toHaveBeenCalledTimes(1)
    expect(toast.error).toHaveBeenCalledExactlyOnceWith('Approval not sent: Game a. No connection')
  })
})
