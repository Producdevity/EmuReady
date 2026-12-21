import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { VoteRow } from './VoteRow'

function makeVote(
  overrides: Partial<{
    id: string
    value: boolean
    nullifiedAt: Date | null
    userName: string | null
  }> = {},
) {
  return {
    id: overrides.id ?? 'vote-1',
    value: overrides.value ?? true,
    nullifiedAt: overrides.nullifiedAt ?? null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    user: {
      id: 'user-1',
      name: 'userName' in overrides ? (overrides.userName ?? null) : 'Alice',
      trustScore: 50,
    },
  }
}

function renderRow(vote: ReturnType<typeof makeVote>) {
  return render(
    <table>
      <tbody>
        <VoteRow vote={vote} />
      </tbody>
    </table>,
  )
}

describe('VoteRow', () => {
  it('does not label an active vote as nullified', () => {
    renderRow(makeVote({ nullifiedAt: null }))

    expect(screen.queryByText('Nullified')).not.toBeInTheDocument()
  })

  it('labels a nullified vote and still names its direction', () => {
    renderRow(makeVote({ value: true, nullifiedAt: new Date('2026-01-02T00:00:00Z') }))

    expect(screen.getByText('Nullified')).toBeInTheDocument()
    expect(screen.getByText('Upvote')).toBeInTheDocument()
  })

  it('links to the voter user in admin', () => {
    const vote = makeVote({ userName: 'Alice' })
    renderRow(vote)

    expect(screen.getByRole('link', { name: 'Alice' })).toHaveAttribute(
      'href',
      '/admin/users?userId=user-1',
    )
  })

  it('falls back to "Unknown User" when voter name is null', () => {
    const vote = makeVote({ userName: null })
    renderRow(vote)

    expect(screen.getByText('Unknown User')).toBeInTheDocument()
  })

  it('names an upvote', () => {
    const vote = makeVote({ value: true })
    renderRow(vote)

    expect(screen.getByText('Upvote')).toBeInTheDocument()
  })

  it('names a downvote', () => {
    const vote = makeVote({ value: false })
    renderRow(vote)

    expect(screen.getByText('Downvote')).toBeInTheDocument()
  })
})
