import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { VoteDirectionIcon } from './VoteDirectionIcon'

describe('VoteDirectionIcon', () => {
  it('names an upvote', () => {
    render(<VoteDirectionIcon value={true} />)

    expect(screen.getByText('Upvote')).toBeInTheDocument()
    expect(screen.queryByText('Downvote')).not.toBeInTheDocument()
  })

  it('names a downvote', () => {
    render(<VoteDirectionIcon value={false} />)

    expect(screen.getByText('Downvote')).toBeInTheDocument()
    expect(screen.queryByText('Upvote')).not.toBeInTheDocument()
  })
})
