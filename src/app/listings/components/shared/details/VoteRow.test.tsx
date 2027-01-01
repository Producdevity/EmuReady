import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { VoteRow } from './VoteRow'

function renderRow({
  value = true,
  nullifiedAt = null as Date | null,
  name = 'Alice' as string | null,
}) {
  const user = { id: 'user-1', name, trustScore: 50 }
  const createdAt = new Date('2026-01-01T00:00:00Z')
  render(
    <table>
      <tbody>
        <VoteRow vote={{ id: 'vote-1', value, nullifiedAt, createdAt, user }} />
      </tbody>
    </table>,
  )
}

it.each([
  { value: true, direction: 'Upvote' },
  { value: false, direction: 'Downvote' },
])('names an active $direction and links to the voter', ({ value, direction }) => {
  renderRow({ value })

  expect(screen.getByText(direction)).toBeInTheDocument()
  expect(screen.queryByText('Nullified')).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Alice' })).toHaveAttribute(
    'href',
    '/admin/users?userId=user-1',
  )
})

it('still names the direction of a nullified vote', () => {
  renderRow({ nullifiedAt: new Date('2026-01-02T00:00:00Z') })

  expect(screen.getByText('Nullified')).toBeInTheDocument()
  expect(screen.getByText('Upvote')).toBeInTheDocument()
})

it('has a name for a voter without one', () => {
  renderRow({ name: null })

  expect(screen.getByText('Unknown User')).toBeInTheDocument()
})
