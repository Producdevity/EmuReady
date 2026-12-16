import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import toast from '@/lib/toast'
import { CommentVotes } from './CommentVotes'

vi.mock('@/lib/toast', () => ({ default: { error: vi.fn() } }))

function renderVotes() {
  const request = Promise.withResolvers<void>()
  const onVote = vi.fn(() => request.promise)
  const votes = (score: number, userVote: boolean | null) => (
    <CommentVotes score={score} userVote={userVote} isSignedIn onVote={onVote} />
  )
  const view = render(votes(3, null))
  return { request, onVote, showSaved: () => view.rerender(votes(4, true)) }
}

function upvote() {
  return screen.getByRole('button', { name: 'Upvote comment' })
}

describe('CommentVotes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows the vote before it is saved and sends it once', async () => {
    const { request, onVote, showSaved } = renderVotes()

    fireEvent.click(upvote())
    expect(await screen.findByText('4')).toBeInTheDocument()
    expect(upvote()).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(upvote())
    expect(onVote).toHaveBeenCalledExactlyOnceWith(true)

    await act(async () => {
      showSaved()
      request.resolve()
    })
    expect(screen.getByText('4')).toBeInTheDocument()
    expect(upvote()).toHaveAttribute('aria-pressed', 'true')
  })

  it('goes back to the saved vote and says so when saving fails', async () => {
    const { request } = renderVotes()

    fireEvent.click(upvote())
    expect(await screen.findByText('4')).toBeInTheDocument()

    await act(async () => request.reject(new Error('You are offline')))
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(upvote()).toHaveAttribute('aria-pressed', 'false')
    expect(toast.error).toHaveBeenCalledWith('Failed to vote: You are offline')
  })
})
