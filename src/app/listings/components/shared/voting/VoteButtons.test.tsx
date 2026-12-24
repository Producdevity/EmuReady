import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { trackEvent } from '@/lib/analytics'
import { VoteButtons } from './VoteButtons'

const clerk = vi.hoisted(() => ({ user: { id: 'user-1' } as { id: string } | null }))
vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({ isLoaded: true, user: clerk.user }),
  SignInButton: (props: React.PropsWithChildren) => props.children,
}))
vi.mock('@/lib/analytics', () => ({ trackEvent: vi.fn() }))

const report = { currentVote: null, upVoteCount: 2, totalVotes: 3, isLoading: false } as const

function yesButton() {
  return screen.getByRole('button', { name: 'Yes' })
}

describe('VoteButtons', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    clerk.user = { id: 'user-1' }
  })

  it('shows a vote before the server has answered', async () => {
    const saved = Promise.withResolvers<void>()
    const onVote = vi.fn(() => saved.promise)
    render(<VoteButtons {...report} reportType="handheld" onVote={onVote} />)

    await userEvent.click(yesButton())

    expect(onVote).toHaveBeenCalledExactlyOnceWith(true)
    expect(yesButton()).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('3 of 4 users found it helpful.')).toBeVisible()
    expect(trackEvent).not.toHaveBeenCalled()
    saved.resolve()
  })

  it('takes a vote back when saving it fails', async () => {
    const onVote = vi.fn().mockRejectedValue(new Error('Offline'))
    render(<VoteButtons {...report} reportType="pc" onVote={onVote} />)

    await userEvent.click(yesButton())

    expect(await screen.findByText('2 of 3 users found it helpful.')).toBeVisible()
    expect(yesButton()).toHaveAttribute('aria-pressed', 'false')
    expect(trackEvent).not.toHaveBeenCalled()
  })

  it('shows a vote that was given elsewhere on the page', () => {
    const view = render(<VoteButtons {...report} reportType="handheld" onVote={vi.fn()} />)

    view.rerender(
      <VoteButtons
        {...report}
        reportType="handheld"
        onVote={vi.fn()}
        currentVote={true}
        upVoteCount={3}
        totalVotes={4}
      />,
    )

    expect(yesButton()).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('3 of 4 users found it helpful.')).toBeVisible()
  })

  it('asks signed-out visitors to sign in', () => {
    clerk.user = null
    render(<VoteButtons {...report} reportType="handheld" onVote={vi.fn()} />)

    expect(yesButton()).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled()
  })
})
