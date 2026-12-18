import { render, screen } from '@testing-library/react'
import { type ComponentProps } from 'react'
import { describe, expect, it } from 'vitest'
import { ApprovalStatus } from '@orm'
import GameCard from './GameCard'

const game = {
  id: '00000000-0000-4000-a000-000000000001',
  title: 'Mario Kart World',
  imageUrl: null,
  boxartUrl: 'https://example.com/game-cover.webp',
  bannerUrl: null,
  status: ApprovalStatus.APPROVED,
  system: { name: 'Nintendo Switch 2' },
  _count: { listings: 1, pcListings: 1 },
} satisfies ComponentProps<typeof GameCard>['game']

describe('externally hosted game covers', () => {
  it.each([
    { eagerLoad: undefined, loading: 'lazy' },
    { eagerLoad: false, loading: 'lazy' },
    { eagerLoad: true, loading: 'eager' },
  ])('uses $loading loading when eagerLoad is $eagerLoad', (input) => {
    render(<GameCard game={game} eagerLoad={input.eagerLoad} />)
    const cover = screen.getByRole('img', { name: game.title })
    expect(cover).toHaveAttribute('src', game.boxartUrl)
    expect(cover).toHaveAttribute('referrerpolicy', 'no-referrer')
    expect(cover).toHaveAttribute('loading', input.loading)
  })
})
