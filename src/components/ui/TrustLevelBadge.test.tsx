import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { TrustLevelBadge } from './TrustLevelBadge'

describe('TrustLevelBadge', () => {
  it.each([
    { trustScore: -50, level: 'Newcomer' },
    { trustScore: 99, level: 'Newcomer' },
    { trustScore: 100, level: 'Contributor' },
    { trustScore: 249, level: 'Contributor' },
    { trustScore: 250, level: 'Trusted' },
  ])('calls a score of $trustScore $level', ({ trustScore, level }) => {
    render(<TrustLevelBadge trustScore={trustScore} />)
    expect(screen.getByText(level)).toBeInTheDocument()
  })

  it.each([
    { trustScore: -10, progress: '0%', needed: '110 points needed' },
    { trustScore: 50, progress: '50%', needed: '50 points needed' },
  ])('shows the way to the next level from $trustScore', ({ trustScore, progress, needed }) => {
    render(<TrustLevelBadge trustScore={trustScore} showProgress />)
    expect(screen.getByText('Progress to Contributor')).toBeInTheDocument()
    expect(screen.getByText(progress)).toBeInTheDocument()
    expect(screen.getByText(needed)).toBeInTheDocument()
  })

  it('shows no progress at the highest level', () => {
    render(<TrustLevelBadge trustScore={2000} showProgress />)
    expect(screen.getByText('Trusted+++')).toBeInTheDocument()
    expect(screen.queryByText(/Progress to/)).not.toBeInTheDocument()
  })
})
