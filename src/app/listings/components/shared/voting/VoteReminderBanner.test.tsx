import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { trackEvent } from '@/lib/analytics'
import { VoteReminderBanner } from './VoteReminderBanner'

const clerk = vi.hoisted(() => ({
  user: { id: 'user-1' } as { id: string } | null,
  openSignIn: vi.fn(),
}))
vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({ user: clerk.user }),
  useClerk: () => ({ openSignIn: clerk.openSignIn }),
}))
vi.mock('./voteReminderMessages', () => {
  const Icon = () => null
  return {
    default: [
      {
        label: 'Still testing?',
        text: 'Tell us',
        upVote: { Icon, label: 'Works!' },
        downVote: { Icon, label: 'Broken' },
        dismiss: { label: 'No thanks' },
      },
    ],
  }
})
vi.mock('@/hooks', () => ({ useLocalStorage: () => [false, vi.fn(), true] }))
vi.mock('@/lib/analytics', () => ({ trackEvent: vi.fn() }))
vi.mock('./VotingHelpModal', () => ({ default: () => null }))

describe('VoteReminderBanner timing', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
  })

  afterEach(() => vi.useRealTimers())

  it('keeps the original timer across rerenders', () => {
    const props = {
      listingId: 'report-1',
      currentVote: null,
      onVote: vi.fn(),
      isLoading: false,
    }
    const view = render(<VoteReminderBanner {...props} />)
    act(() => vi.advanceTimersByTime(30_000))
    view.rerender(<VoteReminderBanner {...props} />)
    act(() => vi.advanceTimersByTime(30_000))

    expect(trackEvent).toHaveBeenCalledExactlyOnceWith('vote_reminder_view', {})
  })

  it('starts a new delay when an external vote is removed', () => {
    const props = { listingId: 'report-1', onVote: vi.fn(), isLoading: false }
    const view = render(<VoteReminderBanner {...props} currentVote={null} />)
    act(() => vi.advanceTimersByTime(60_000))
    view.rerender(<VoteReminderBanner {...props} currentVote={true} />)
    view.rerender(<VoteReminderBanner {...props} currentVote={null} />)
    act(() => vi.advanceTimersByTime(59_000))
    expect(trackEvent).toHaveBeenCalledTimes(1)
    act(() => vi.advanceTimersByTime(1_000))
    expect(trackEvent).toHaveBeenCalledTimes(2)
  })
})

describe('VoteReminderBanner answers', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
  })

  afterEach(() => {
    clerk.user = { id: 'user-1' }
    vi.useRealTimers()
  })

  it('passes the vote of a signed-in person on', () => {
    const onVote = vi.fn()
    render(
      <VoteReminderBanner
        listingId="report-1"
        currentVote={null}
        onVote={onVote}
        isLoading={false}
      />,
    )
    act(() => vi.advanceTimersByTime(60_000))
    fireEvent.click(screen.getByRole('button', { name: 'Broken' }))

    expect(onVote).toHaveBeenCalledExactlyOnceWith(false)
    expect(clerk.openSignIn).not.toHaveBeenCalled()
  })

  it('opens the sign-in dialog for a signed-out visitor and keeps the question open', () => {
    clerk.user = null
    const onVote = vi.fn()
    render(
      <VoteReminderBanner
        listingId="report-1"
        currentVote={null}
        onVote={onVote}
        isLoading={false}
      />,
    )
    act(() => vi.advanceTimersByTime(60_000))
    fireEvent.click(screen.getByRole('button', { name: 'Works!' }))

    expect(clerk.openSignIn).toHaveBeenCalledOnce()
    expect(onVote).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Works!' })).toBeInTheDocument()
  })

  it('takes no second vote while one is being saved', () => {
    const onVote = vi.fn()
    render(<VoteReminderBanner listingId="report-1" currentVote={null} onVote={onVote} isLoading />)
    act(() => vi.advanceTimersByTime(60_000))
    fireEvent.click(screen.getByRole('button', { name: 'Works!' }))
    fireEvent.click(screen.getByRole('button', { name: 'Broken' }))

    expect(onVote).not.toHaveBeenCalled()
  })
})
