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

async function advance(ms: number) {
  await act(async () => {
    vi.advanceTimersByTime(ms)
    await vi.dynamicImportSettled()
  })
}

describe('VoteReminderBanner timing', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
  })

  afterEach(() => vi.useRealTimers())

  it('keeps the original timer across rerenders', async () => {
    const props = {
      reportId: 'report-1',
      currentVote: null,
      onVote: vi.fn(),
      isLoading: false,
    }
    const view = render(<VoteReminderBanner {...props} />)
    await advance(30_000)
    view.rerender(<VoteReminderBanner {...props} />)
    await advance(30_000)

    expect(trackEvent).toHaveBeenCalledExactlyOnceWith('vote_reminder_view', {})
  })

  it('starts a new delay when an external vote is removed', async () => {
    const props = { reportId: 'report-1', onVote: vi.fn(), isLoading: false }
    const view = render(<VoteReminderBanner {...props} currentVote={null} />)
    await advance(60_000)
    view.rerender(<VoteReminderBanner {...props} currentVote={true} />)
    view.rerender(<VoteReminderBanner {...props} currentVote={null} />)
    await advance(59_000)
    expect(trackEvent).toHaveBeenCalledTimes(1)
    await advance(1_000)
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

  it('passes the vote of a signed-in person on', async () => {
    const onVote = vi.fn()
    render(
      <VoteReminderBanner
        reportId="report-1"
        currentVote={null}
        onVote={onVote}
        isLoading={false}
      />,
    )
    await advance(60_000)
    fireEvent.click(screen.getByRole('button', { name: 'Broken' }))

    expect(onVote).toHaveBeenCalledExactlyOnceWith(false)
    expect(clerk.openSignIn).not.toHaveBeenCalled()
  })

  it('opens the sign-in dialog for a signed-out visitor and keeps the question open', async () => {
    clerk.user = null
    const onVote = vi.fn()
    render(
      <VoteReminderBanner
        reportId="report-1"
        currentVote={null}
        onVote={onVote}
        isLoading={false}
      />,
    )
    await advance(60_000)
    fireEvent.click(screen.getByRole('button', { name: 'Works!' }))

    expect(clerk.openSignIn).toHaveBeenCalledOnce()
    expect(onVote).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Works!' })).toBeInTheDocument()
  })

  it('takes no second vote while one is being saved', async () => {
    const onVote = vi.fn()
    render(<VoteReminderBanner reportId="report-1" currentVote={null} onVote={onVote} isLoading />)
    await advance(60_000)
    fireEvent.click(screen.getByRole('button', { name: 'Works!' }))
    fireEvent.click(screen.getByRole('button', { name: 'Broken' }))

    expect(onVote).not.toHaveBeenCalled()
  })
})
