import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { type GameWithImages } from './game-images'
import { GameImageViewer } from './GameImageViewer'

const game: GameWithImages = {
  title: 'Okami',
  boxartUrl: 'https://images.example.com/boxart.png',
  bannerUrl: 'https://images.example.com/banner.png',
  imageUrl: 'https://images.example.com/main.png',
}

describe('GameImageViewer', () => {
  it('switches between the images a game has and links to the full size', () => {
    render(<GameImageViewer game={game} />)

    expect(screen.getAllByRole('radio')).toHaveLength(3)
    expect(screen.getByRole('img', { name: 'Okami, box art' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: 'Banner' }))

    expect(screen.getByRole('img', { name: 'Okami, banner' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open banner in a new tab' })).toHaveAttribute(
      'href',
      game.bannerUrl,
    )
  })

  it('shows the only image without a choice, whichever one it is', () => {
    render(<GameImageViewer game={{ title: 'Okami', bannerUrl: game.bannerUrl }} />)

    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Okami, banner' })).toBeInTheDocument()
  })

  it('moves on to the next image when one cannot be loaded', () => {
    render(<GameImageViewer game={game} />)

    fireEvent.error(screen.getByRole('img', { name: 'Okami, box art' }))

    expect(screen.getByRole('img', { name: 'Okami, banner' })).toBeInTheDocument()
  })

  it('says so when a game has no images', () => {
    render(<GameImageViewer game={{ title: 'Okami' }} />)

    expect(screen.getByText('This game has no images')).toBeInTheDocument()
  })
})
