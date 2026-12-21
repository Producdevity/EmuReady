import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { SuccessRateBar } from './SuccessRateBar'

describe('SuccessRateBar', () => {
  it.each([
    { rate: 60, voteCount: 150, label: '60% (150 votes)', description: '60% based on 150 votes' },
    { rate: 100, voteCount: 1, label: '100% (1 vote)', description: '100% based on 1 vote' },
    { rate: 0, voteCount: 2, label: '0% (2 votes)', description: '0% based on 2 votes' },
    { rate: 67.89, voteCount: 0, label: '68%', description: '68%' },
  ])('shows $label', ({ rate, voteCount, label, description }) => {
    render(<SuccessRateBar rate={rate} voteCount={voteCount} />)

    expect(screen.getByText(label)).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Report success rate' })).toHaveAttribute(
      'aria-valuetext',
      description,
    )
  })

  it('keeps the rate available to screen readers when the vote count is hidden', () => {
    render(<SuccessRateBar rate={60} voteCount={150} hideVoteCount />)

    expect(screen.queryByText(/60%/)).not.toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuetext',
      '60% based on 150 votes',
    )
  })
})
